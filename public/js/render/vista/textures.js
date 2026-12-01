// The pictures the Lost Kingdom is painted with (render/vista/), made here on
// the CPU once and kept: no files to load, and nothing the WebGPU renderer
// cannot read.
//
// groundPatterns: the ground's eight materials (real-ground.js SPLATS: grass,
// forest floor, dirt, sand, rock, paving, snow, moss) as patterns of light and
// shade, not colours — each island's colours come from its look (themes.js)
// — four channels each: how light (R), how much of the material's second
// colour (G: dry grass, fallen leaves, mortar, lichen), how rough (B) and how
// high (A, for blending and bumps); and a picture of their bumps (normals).
// (The normals' fourth channel is the height again.) leafAtlas: cards of leaves, fronds and needles for the plants, with their
// own normals; barkTexture: bark; stoneTexture: the old dressed stone.
import * as THREE from '../../../vendor/three.webgpu.js';

const SIZE = 256;
export const GROUND_LAYERS = 8;

// ---------------------------------------------------------------- noise

// A seeded random number from integers, 0 to 1.
function hashi(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise that tiles every `period` cells across a picture SIZE wide.
function tileNoise(x, y, period, seed) {
  const fx = (x / SIZE) * period;
  const fy = (y / SIZE) * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = fx - x0;
  const v = fy - y0;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const w = (a) => ((a % period) + period) % period;
  const a = hashi(w(x0), w(y0), seed);
  const b = hashi(w(x0 + 1), w(y0), seed);
  const c = hashi(w(x0), w(y0 + 1), seed);
  const d = hashi(w(x0 + 1), w(y0 + 1), seed);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

function fbm(x, y, period, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise(x, y, period << o, seed + o * 17) * amp;
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}

// Cells (Voronoi) that tile: the distance to the nearest point and the one
// after it, and which point is nearest, for `count` points a side.
function cells(x, y, count, seed) {
  const fx = (x / SIZE) * count;
  const fy = (y / SIZE) * count;
  const cx = Math.floor(fx);
  const cy = Math.floor(fy);
  let d1 = Infinity;
  let d2 = Infinity;
  let id = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const gx = cx + ox;
      const gy = cy + oy;
      const wx = ((gx % count) + count) % count;
      const wy = ((gy % count) + count) % count;
      const px = gx + 0.15 + 0.7 * hashi(wx, wy, seed);
      const py = gy + 0.15 + 0.7 * hashi(wx, wy, seed + 1);
      const d = Math.hypot(px - fx, py - fy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = wx * 131 + wy;
      } else if (d < d2) d2 = d;
    }
  }
  return { d1, d2, id };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- the ground

// Each material: (x, y) → [light, second colour, rough, high], each 0 to 1.
const PATTERNS = [
  // Grass: blades in clumps, drier patches.
  (x, y) => {
    const base = fbm(x, y, 8, 11, 4);
    const blades = tileNoise(x * 1, y * 0.25, 64, 13) * 0.6 + tileNoise(x, y, 128, 14) * 0.4;
    const dry = smooth(0.55, 0.75, fbm(x, y, 4, 15, 3));
    return [0.3 + base * 0.35 + blades * 0.35, dry * 0.8 + blades * 0.2, 0.82 + blades * 0.1, 0.35 + blades * 0.5 + base * 0.15];
  },
  // Forest floor: dark earth under fallen leaves and twigs.
  (x, y) => {
    const soil = fbm(x, y, 8, 21, 4);
    const leaf = cells(x, y, 14, 23);
    const leaves = smooth(0.42, 0.18, leaf.d1) * (hashi(leaf.id, 0, 25) < 0.7 ? 1 : 0);
    const twig = smooth(0.06, 0, Math.abs(tileNoise(x, y, 16, 27) - 0.5)) * 0.6;
    return [0.25 + soil * 0.35 + leaves * 0.3 - twig * 0.2, leaves * (0.5 + 0.5 * hashi(leaf.id, 1, 26)), 0.9 - leaves * 0.15, 0.3 + leaves * 0.45 + soil * 0.2];
  },
  // Dirt: earth with pebbles and little cracks.
  (x, y) => {
    const soil = fbm(x, y, 8, 31, 5);
    const p = cells(x, y, 22, 33);
    const pebble = smooth(0.32, 0.12, p.d1) * (hashi(p.id, 0, 35) < 0.35 ? 1 : 0);
    const crack = smooth(0.04, 0, p.d2 - p.d1) * 0.5;
    return [0.35 + soil * 0.3 + pebble * 0.25 - crack * 0.3, pebble, 0.88 - pebble * 0.2, 0.35 + soil * 0.25 + pebble * 0.4 - crack * 0.3];
  },
  // Sand: fine grains in ripples.
  (x, y) => {
    const grain = tileNoise(x, y, 128, 41);
    const warp = fbm(x, y, 4, 43, 3) * 3;
    const ripple = 0.5 + 0.5 * Math.sin((y / SIZE) * Math.PI * 2 * 7 + warp * 2.5);
    const shell = tileNoise(x, y, 64, 45) > 0.93 ? 1 : 0;
    return [0.55 + grain * 0.2 + ripple * 0.08, shell * 0.35, 0.92, 0.3 + ripple * 0.3 + grain * 0.1];
  },
  // Rock: stone in layers, cracked, with darker streaks and lichen.
  (x, y) => {
    const n = fbm(x, y, 4, 51, 5);
    const c = cells(x + n * 30, y + n * 30, 6, 53);
    const crack = smooth(0.05, 0, c.d2 - c.d1);
    const band = 0.5 + 0.5 * Math.sin((y / SIZE) * Math.PI * 2 * 4 + n * 6);
    const lichen = smooth(0.62, 0.78, fbm(x, y, 8, 57, 3));
    return [0.35 + n * 0.4 + band * 0.12 - crack * 0.35, lichen, 0.78 + crack * 0.15, 0.45 + n * 0.4 - crack * 0.45 + band * 0.08];
  },
  // Paving: old flagstones, worn, with mortar and grass between them.
  (x, y) => {
    const c = cells(x, y, 5, 61);
    const edge = smooth(0.0, 0.12, c.d2 - c.d1);
    const wear = fbm(x, y, 16, 63, 3);
    const tone = hashi(c.id, 0, 65);
    return [0.3 + tone * 0.3 + wear * 0.25 - (1 - edge) * 0.25, 1 - edge, 0.7 + (1 - edge) * 0.25, 0.25 + edge * 0.6 + wear * 0.15];
  },
  // Snow: soft drifts that sparkle.
  (x, y) => {
    const drift = fbm(x, y, 4, 71, 4);
    const sparkle = tileNoise(x, y, 128, 73) > 0.94 ? 1 : 0;
    return [0.82 + drift * 0.15 + sparkle * 0.1, smooth(0.45, 0.3, drift), 0.6 - sparkle * 0.4, 0.35 + drift * 0.55];
  },
  // Moss: soft and deep.
  (x, y) => {
    const m = fbm(x, y, 16, 81, 4);
    return [0.3 + m * 0.5, smooth(0.6, 0.8, m), 0.95, 0.3 + m * 0.6];
  },
];

// How strong each material's bumps are.
const BUMP = [2.2, 3, 3, 1.6, 5, 6, 1.4, 2];

// The ground's patterns and normals: two DataArrayTextures of
// GROUND_LAYERS layers, SIZE square, repeating.
export function groundPatterns() {
  const n = SIZE * SIZE;
  const pattern = new Uint8Array(n * 4 * GROUND_LAYERS);
  const normal = new Uint8Array(n * 4 * GROUND_LAYERS);
  const high = new Float32Array(n);
  for (let l = 0; l < GROUND_LAYERS; l++) {
    const fn = PATTERNS[l];
    const base = l * n * 4;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const [a, b, c, d] = fn(x, y);
        const i = base + (y * SIZE + x) * 4;
        pattern[i] = clamp01(a) * 255;
        pattern[i + 1] = clamp01(b) * 255;
        pattern[i + 2] = clamp01(c) * 255;
        pattern[i + 3] = clamp01(d) * 255;
        high[y * SIZE + x] = clamp01(d);
      }
    }
    const s = BUMP[l];
    const at = (x, y) => high[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * s;
        const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * s;
        const len = Math.hypot(dx, dy, 1);
        const i = base + (y * SIZE + x) * 4;
        normal[i] = (-dx / len) * 127.5 + 127.5;
        normal[i + 1] = (-dy / len) * 127.5 + 127.5;
        normal[i + 2] = (1 / len) * 127.5 + 127.5;
        // (Its height again, so the bumps can be blended by it alone.)
        normal[i + 3] = at(x, y) * 255;
      }
    }
  }
  const make = (data) => {
    const t = new THREE.DataArrayTexture(data, SIZE, SIZE, GROUND_LAYERS);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { pattern: make(pattern), normal: make(normal) };
}

// ---------------------------------------------------------------- canvases

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// A seeded random number generator, for the pictures that are drawn.
function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

// Bark: grey-brown, ridged up and down, in light and shade (the plant's own
// colour multiplies it): the picture and its bumps.
export function barkTexture() {
  const W = 256;
  const H = 512;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ridge = Math.abs(Math.sin((x / W) * Math.PI * 2 * 9 + tileNoise(x, y * 0.25, 8, 91) * 5));
      const n = tileNoise(x, y * 0.5, 32, 93);
      const v = clamp01(0.35 + ridge * 0.45 + n * 0.25);
      hgt[y * W + x] = v;
      const i = (y * W + x) * 4;
      img.data[i] = v * 205;
      img.data[i + 1] = v * 190;
      img.data[i + 2] = v * 170;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const nc = canvas(W, H);
  const ng = nc.getContext('2d');
  const nimg = ng.createImageData(W, H);
  const at = (x, y) => hgt[((y + H) % H) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 3;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * W + x) * 4;
      nimg.data[i] = (-dx / l) * 127.5 + 127.5;
      nimg.data[i + 1] = (-dy / l) * 127.5 + 127.5;
      nimg.data[i + 2] = (1 / l) * 127.5 + 127.5;
      nimg.data[i + 3] = 255;
    }
  }
  ng.putImageData(nimg, 0, 0);
  return { map: canvasTexture(c), normalMap: canvasTexture(nc, false) };
}

// The old dressed stone of the kingdom's ruins: a block's face, worn at its
// edges, pitted, with darker weathering running down it (light and shade;
// its colour comes from the island's look) and its bumps.
export function stoneTexture() {
  const W = 256;
  const c = canvas(W);
  const g = c.getContext('2d');
  const img = g.createImageData(W, W);
  const hgt = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const n = fbm(x, y, 8, 101, 5);
      const pit = smooth(0.12, 0.02, cells(x, y, 18, 103).d1) * 0.5;
      const streak = fbm(x * 0.15, y, 16, 105, 3);
      const v = clamp01(0.52 + n * 0.35 - pit * 0.4 - (streak - 0.5) * 0.25);
      hgt[y * W + x] = clamp01(0.5 + n * 0.5 - pit);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const nc = canvas(W);
  const ng = nc.getContext('2d');
  const nimg = ng.createImageData(W, W);
  const at = (x, y) => hgt[((y + W) % W) * W + ((x + W) % W)];
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.5;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.5;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * W + x) * 4;
      nimg.data[i] = (-dx / l) * 127.5 + 127.5;
      nimg.data[i + 1] = (-dy / l) * 127.5 + 127.5;
      nimg.data[i + 2] = (1 / l) * 127.5 + 127.5;
      nimg.data[i + 3] = 255;
    }
  }
  ng.putImageData(nimg, 0, 0);
  return { map: canvasTexture(c, false), normalMap: canvasTexture(nc, false) };
}

// The cards plants are made of, four across and two down, each LEAF wide:
// a spray of broad leaves, a palm frond, a fir branch, a fern frond, a clump
// of grass blades, a twig of round leaves, a spray of pine needles and a
// cluster of flowers (white: tinted by the plant). Each cell's leaves are
// drawn in white with shade, so a plant's own colour paints them.
export const LEAF = 256;
export const CARDS = { broad: 0, frond: 1, fir: 2, fern: 3, blades: 4, round: 5, needles: 6, petals: 7 };
export function leafAtlas() {
  const c = canvas(LEAF * 4, LEAF * 2);
  const g = c.getContext('2d');
  const R = rand(7);
  const cell = (k) => [(k % 4) * LEAF, Math.floor(k / 4) * LEAF];
  // A leaf: an almond shape along (x0, y0) → (x1, y1), width w, with a vein.
  const leaf = (x0, y0, x1, y1, w, shade = 1) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * w;
    const ny = (dx / l) * w;
    const v = Math.round(150 + 105 * shade * (0.8 + R() * 0.2));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + nx, (y0 + y1) / 2 + ny, x1, y1);
    g.quadraticCurveTo((x0 + x1) / 2 - nx, (y0 + y1) / 2 - ny, x0, y0);
    g.fill();
    g.strokeStyle = `rgba(90,90,90,0.5)`;
    g.lineWidth = Math.max(1, w * 0.12);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  const stem = (x0, y0, x1, y1, w) => {
    g.strokeStyle = 'rgb(120,120,120)';
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  // Broad leaves: a spray of big leaves out from the middle.
  {
    const [ox, oy] = cell(CARDS.broad);
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2;
      const r = 20 + R() * 85;
      const x = ox + 128 + Math.cos(a) * r * 0.6;
      const y = oy + 128 + Math.sin(a) * r * 0.6;
      const b = a + (R() - 0.5) * 0.8;
      const len = 30 + R() * 34;
      leaf(x, y, x + Math.cos(b) * len, y + Math.sin(b) * len, 10 + R() * 8, 0.55 + 0.45 * (1 - r / 105));
    }
  }
  // A palm frond: a long rib from the bottom, leaflets down both sides.
  {
    const [ox, oy] = cell(CARDS.frond);
    stem(ox + 128, oy + 250, ox + 128, oy + 6, 5);
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      const y = oy + 246 - t * 236;
      const len = 26 + Math.sin(t * Math.PI) * 70;
      for (const s of [-1, 1]) leaf(ox + 128, y, ox + 128 + s * len, y - 22 - len * 0.2, 4 + Math.sin(t * Math.PI) * 3, 0.7 + R() * 0.3);
    }
  }
  // A fir branch: a twig with short needles all along its sprigs.
  {
    const [ox, oy] = cell(CARDS.fir);
    stem(ox + 128, oy + 250, ox + 128, oy + 10, 4);
    for (let i = 0; i < 9; i++) {
      const y = oy + 220 - i * 24;
      for (const s of [-1, 1]) {
        const len = 90 - i * 8;
        stem(ox + 128, y, ox + 128 + s * len, y - 26, 2);
        for (let k = 0; k < 18; k++) {
          const t = k / 18;
          const x = ox + 128 + s * len * t;
          const yy = y - 26 * t;
          for (const d of [-1, 1]) leaf(x, yy, x + s * 6 + d * 3, yy + d * 12, 2.2, 0.6 + R() * 0.4);
        }
      }
    }
  }
  // A fern frond: a curving rib, its leaflets getting smaller towards the tip.
  {
    const [ox, oy] = cell(CARDS.fern);
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      const x = ox + 128 + Math.sin(t * 2.2) * 30;
      const y = oy + 248 - t * 236;
      const len = (1 - t) * 70 + 8;
      for (const s of [-1, 1]) leaf(x, y, x + s * len, y - 10, 5 * (1 - t) + 2, 0.65 + R() * 0.35);
    }
    stem(ox + 128, oy + 250, ox + 128 + Math.sin(2.2) * 30, oy + 12, 3);
  }
  // Grass blades: a clump of thin blades up from the bottom.
  {
    const [ox, oy] = cell(CARDS.blades);
    for (let i = 0; i < 40; i++) {
      const x = ox + 30 + R() * 196;
      const h = 120 + R() * 120;
      const lean = (R() - 0.5) * 80;
      const v = Math.round(160 + R() * 95);
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 3 + R() * 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, oy + 255);
      g.quadraticCurveTo(x + lean * 0.3, oy + 255 - h * 0.6, x + lean, oy + 255 - h);
      g.stroke();
    }
  }
  // Round leaves on twigs (bushes, ivy).
  {
    const [ox, oy] = cell(CARDS.round);
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2;
      const r = R() * 100;
      const x = ox + 128 + Math.cos(a) * r;
      const y = oy + 128 + Math.sin(a) * r;
      const b = R() * Math.PI * 2;
      leaf(x, y, x + Math.cos(b) * 26, y + Math.sin(b) * 26, 11, 0.55 + 0.45 * (1 - r / 100));
    }
  }
  // Pine needles: long needles in bunches.
  {
    const [ox, oy] = cell(CARDS.needles);
    for (let i = 0; i < 16; i++) {
      const x = ox + 40 + R() * 176;
      const y = oy + 40 + R() * 176;
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        const v = Math.round(150 + R() * 105);
        g.strokeStyle = `rgb(${v},${v},${v})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40);
        g.stroke();
      }
    }
  }
  // Flowers: five-petalled, with a darker middle.
  {
    const [ox, oy] = cell(CARDS.petals);
    for (let i = 0; i < 9; i++) {
      const x = ox + 40 + (i % 3) * 88;
      const y = oy + 40 + Math.floor(i / 3) * 88;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + i;
        leaf(x, y, x + Math.cos(a) * 34, y + Math.sin(a) * 34, 12, 1);
      }
      g.fillStyle = 'rgb(90,80,60)';
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = canvasTexture(c, true, false);
  t.premultiplyAlpha = false;
  t.generateMipmaps = true;
  return t;
}
