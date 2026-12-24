// The toy weapons (render/avatar.js weapon) as somebody would really make
// them: a sword of foam, a mallet of padded leather on a turned handle, a
// slingshot cut from a branch, a blade of rock with lava in its cracks. Each
// has its grip at the origin and points up +y, as long as the toy is.
import * as THREE from '../../../vendor/three.module.js';
import { geo, toyMaterial } from '../toon.js';
import { Blob, Cone, noise } from '../dog-sculpt.js';
import { stuff } from './body.js';
import { Sewing, through } from './cloth.js';
import { pillow } from './extras.js';
import { make } from './finish.js';
import { band, joined, lathe, picture, sheet } from './forms.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, PI, sign, sqrt, floor } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const ss = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const M = () => new THREE.Matrix4();
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => M().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const ball = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
const hoop = (R, r, n = 40, m = 10) => new THREE.TorusGeometry(R, r, m, n).rotateX(PI / 2);
const ringOf = (r, n) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r]);
const flat = (w, t) => [[-w, -t], [-w * 1.03, 0], [-w, t], [-w * 0.6, t * 1.12], [w * 0.6, t * 1.12], [w, t], [w * 1.03, 0], [w, -t]];
const tube = (pts, r, n = 40, o = {}) => band(through(pts, n).map((p, i) => ({ p, n: o.n ?? [0, 0, 1], wide: o.thin ? 1 - o.thin * (i / n) : 1, thick: o.thin ? 1 - o.thin * (i / n) : 1 })), ringOf(r, o.m ?? 10));
// A piece of a weapon: [what it is made of, its shapes].
const piece = (g, key, material, shapes) => {
  const m = new THREE.Mesh(geo(`arm|${key}`, () => {
    const made = shapes();
    if (Array.isArray(made)) return joined(made);
    if (!made.attributes.color) made.setAttribute('color', new THREE.BufferAttribute(new Float32Array(made.attributes.position.count * 3).fill(1), 3));
    return made;
  }), material);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
};
const tipAt = (g, y, z = 0) => {
  const tip = new THREE.Object3D();
  tip.name = 'tip';
  tip.position.set(0, y, z);
  g.add(tip);
};
// A handle wound with a strip of leather or tape, from y0 to y1.
const wound = (y0, y1, r, turns, deep = 0.0016) => sheet(30, turns * 6, (u, v) => {
  const a = u * TAU;
  const q = (v * turns + u) % 1;
  const d = r + deep * (1 - 0.9 * (2 * q - 1) ** 6) * (0.6 + 0.4 * q);
  return [sin(a) * d, lerp(y0, y1, v), cos(a) * d];
}, { round: true, tint: (u, v) => 0.72 + 0.28 * ss(0.02, 0.2, (v * turns + u) % 1) });
// What glows, in a colour, so bright.
const glow = (color, hot = 2.4) => stuff(color, 'plastic', { glow: hot, painted: false });
const points = (pts, depth, bevel) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, steps: 1, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const star = (n, r, inner) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / n) * PI + PI / 2;
  const d = i % 2 ? inner : r;
  return [cos(a) * d, sin(a) * d];
});
// A blade: how wide it is at y (0 to 1 up it), how thick, and which way across
// its faces are hollowed.
const blade = (y0, y1, wide, thick, { rows = 60, uv = null, tint = null, bend = null } = {}) => sheet(24, rows, (u, v) => {
  const a = -u * TAU;
  const w = wide(v);
  const [c, s] = [cos(a), sin(a)];
  // A long lens, its edges sharp.
  const x = sign(c) * abs(c) ** 0.8 * w;
  const z = s * abs(s) ** 0.3 * thick * min(1, w / 0.02);
  const o = bend?.(v) ?? 0;
  return [x + o, lerp(y0, y1, v), z];
}, { round: true, uv, tint });

// ---------------------------------------------------------------- pictures

// The cracks in cooling lava, white on black: what glows of it.
function cracks(key, n = 46, wide = 5) {
  return picture(key, 256, 512, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    const at = (i) => [((i * 0.618034) % 1) * w, ((i + 0.5) / n) * h];
    const cells = Array.from({ length: n }, (_, i) => at(i));
    const img = c.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let [a, b] = [1e9, 1e9];
        const [px, py] = [x + 9 * sin(y * 0.09) + 5 * sin(y * 0.23 + 1), y + 8 * sin(x * 0.11 + 2)];
        for (const [cx, cy] of cells) {
          const dx = min(abs(px - cx), w - abs(px - cx));
          const d = sqrt(dx * dx + (py - cy) ** 2);
          if (d < a) [a, b] = [d, a];
          else if (d < b) b = d;
        }
        const e = 1 - clamp((b - a) / wide);
        const halo = 0.16 * (1 - clamp((b - a) / (wide * 4)));
        const q = (y * w + x) * 4;
        img.data[q] = 255 * min(1, e ** 0.7 + halo);
        img.data[q + 1] = 255 * min(1, e ** 1.7 * 0.62 + halo * 0.14);
        img.data[q + 2] = 255 * min(1, e ** 4 * 0.3);
        img.data[q + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }, { repeat: true });
}
// A night sky, with clouds of light in it.
const sky = () => picture('galaxy-sky', 256, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w * 0.4, h);
  for (const [t, v] of [[0, '#070a2a'], [0.35, '#1b0f4a'], [0.7, '#0b1240'], [1, '#05061c']]) g.addColorStop(t, v);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    const [x, y] = [w * (0.5 + 0.22 * sin(t * 9) + 0.16 * sin(i * 7.7)), h * (t + 0.02 * sin(i * 3.1))];
    const r = 26 + 34 * abs(sin(i * 1.9));
    const cloud = c.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, ['rgba(196,64,190,0.2)', 'rgba(56,120,230,0.22)', 'rgba(120,70,220,0.2)'][i % 3]);
    cloud.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = cloud;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 520; i++) {
    const [x, y] = [((i * 0.754877) % 1) * w, ((i * 0.56984) % 1) * h];
    const r = 0.5 + 2.1 * ((i * 0.317) % 1) ** 7;
    c.fillStyle = ['#ffffff', '#cfe0ff', '#ffe6c4'][i % 3];
    c.globalAlpha = 0.4 + 0.6 * ((i * 0.77) % 1);
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
});
const pictured = new Map();
function printed(key, make_) {
  if (!pictured.has(key)) pictured.set(key, make_());
  return pictured.get(key);
}
const lavaStuff = () => printed('lava', () => {
  const m = make(toyMaterial({ color: '#2b2422', emissiveMap: cracks('lava-cracks'), vertexColors: true }), 'stone');
  m.emissive = new THREE.Color('#ffffff');
  m.emissiveIntensity = 3.2;
  return m;
});
const nightStuff = () => printed('night', () => {
  const m = toyMaterial({ color: '#ffffff', map: sky(), emissiveMap: sky(), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.emissive = new THREE.Color('#ffffff');
  m.emissiveIntensity = 1.5;
  m.userData.real = true;
  return m;
});
const clear = (color, opacity, o = {}) => stuff(color, 'gem', { transparent: true, opacity, painted: false, side: THREE.DoubleSide, depthWrite: false, ...o });
// A film of soap, in every colour.
const soap = () => printed('soap', () => {
  const m = toyMaterial({ color: '#ffffff', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 1, iridescenceIOR: 1.4, iridescenceThicknessRange: [220, 640] });
  m.userData.real = true;
  return m;
});

// ---------------------------------------------------------------- each of them

const WOOD = '#8a5c34';
const ARMS = {
  // Cut from a slab of foam, its core wound with tape for a grip.
  sword(g) {
    piece(g, 'sword-blade', stuff('#2f7fc4', 'foam'), () => blade(0.115, 0.615, (v) => 0.044 * sqrt(1 - ss(0.86, 1.0, v) ** 2 * 0.995), 0.0185, { tint: (u, v) => 1 - 0.22 * Math.exp(-((cos(u * TAU) / 0.2) ** 2)) * ss(1, 0.9, v) }));
    piece(g, 'sword-guard', stuff('#c2405f', 'foam'), () => [
      [band(through([[-0.092, 0.112, 0], [-0.05, 0.1, 0], [0, 0.098, 0], [0.05, 0.1, 0], [0.092, 0.112, 0]], 26).map((p, i) => ({ p, n: [0, 0, 1], wide: 1 - 0.5 * abs(i / 13 - 1) ** 3, thick: 1 - 0.55 * abs(i / 13 - 1) ** 6 })), [...Array(16)].map((_, i) => [cos((i / 16) * TAU) * 0.0185, sin((i / 16) * TAU) * 0.024]))],
      [ball(1), at(0.092, 0.113, 0, 0, 0, 0, [0.012, 0.0125, 0.014])],
      [ball(1), at(-0.092, 0.113, 0, 0, 0, 0, [0.012, 0.0125, 0.014])],
      [ball(1), at(0, -0.066, 0, 0, 0, 0, [0.034, 0.03, 0.034])],
    ]);
    piece(g, 'sword-grip', stuff('#26262b', 'cloth'), () => wound(-0.05, 0.09, 0.0205, 9));
  },
  // A bubble gun: two halves of coloured plastic screwed together, a bottle
  // of soapy water under it, and a film of it across the ring.
  blaster(g) {
    const purple = stuff('#6a4bb0', 'plastic');
    piece(g, 'blaster-shell', purple, () => [
      [lathe([[0, -0.045], [0.022, -0.043], [0.04, -0.03], [0.05, -0.005], [0.053, 0.04], [0.053, 0.15], [0.048, 0.2], [0.036, 0.232], [0.034, 0.25], [0.03, 0.25]], 44), at(0, 0.03, 0)],
      [pillow(0.021, 0.026, 0.062, 0.6), at(0, -0.02, -0.075, 0.28)],
      // A rib where the halves meet, and a sight.
      [pillow(0.0035, 0.15, 0.0575, 0.6), at(0, 0.115, 0)],
      [pillow(0.008, 0.03, 0.012, 0.6), at(0, 0.19, -0.05)],
    ]);
    piece(g, 'blaster-trim', stuff('#d99a1f', 'plastic'), () => [
      [lathe([[0.03, 0.26], [0.034, 0.262], [0.042, 0.29], [0.051, 0.318], [0.0535, 0.322], [0.051, 0.325], [0.0465, 0.316], [0.037, 0.285], [0.03, 0.27]], 44), null],
      [lathe([[0.0545, 0.06], [0.0575, 0.063], [0.0575, 0.077], [0.0545, 0.08]], 44), null],
      [pillow(0.007, 0.012, 0.018, 0.7), at(0, 0.018, -0.052, -0.4)],
    ]);
    piece(g, 'blaster-screws', stuff('#b9bdc4', 'steel'), () => [-1, 1].flatMap((s) => [[0.02, 0], [0.14, 0.012], [0.09, -0.024], [-0.018, -0.09]].map(([y, z]) => [new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 12), at(s * (z < -0.05 ? 0.0205 : 0.0525 * cos(z / 0.053)), y + 0.02, z, 0, 0, PI / 2)])));
    piece(g, 'blaster-cap', stuff('#c2405f', 'plastic'), () => [
      [lathe([[0.017, 0], [0.0215, 0.001], [0.0215, 0.02], [0.017, 0.022]], 30), at(0, 0.11, 0.052, PI / 2)],
      [hoop(0.05, 0.0042, 44), at(0, 0.332, 0)],
    ]);
    // (The bottle hangs from it: +z is down, held level.)
    const water = piece(g, 'blaster-water', clear('#3d9cc0', 0.72), () => [[lathe([[0, 0.045], [0.034, 0.045], [0.0345, 0.08], [0.033, 0.12], [0.026, 0.135], [0, 0.136]], 30), at(0, 0.11, 0.05, PI / 2)]]);
    const bottle = piece(g, 'blaster-bottle', clear('#d8eef5', 0.3), () => [[lathe([[0.015, 0.018], [0.018, 0.024], [0.032, 0.036], [0.0365, 0.05], [0.0365, 0.12], [0.034, 0.134], [0.026, 0.14], [0, 0.138]], 36), at(0, 0.11, 0.05, PI / 2)]]);
    const film = piece(g, 'blaster-film', soap(), () => new THREE.CircleGeometry(0.048, 32).rotateX(-PI / 2).translate(0, 0.333, 0));
    for (const m of [water, bottle, film]) m.castShadow = false;
    [water, bottle, film].forEach((m, i) => (m.renderOrder = 1 + i));
  },
  // A big soft mallet: padded leather, piped and stitched, on a turned handle.
  hammer(g) {
    const lay = at(0, 0.4, 0, 0, 0, PI / 2);
    piece(g, 'hammer-head', stuff('#c65e86', 'leather'), () => [[sheet(60, 28, (u, v) => {
      const a = u * TAU;
      // Eight panels, each a little full.
      const full = 0.0024 * abs(sin(a * 4)) ** 0.6 + 0.004 * sin(v * PI);
      const r = 0.0975 + full;
      return [sin(a) * r, (v - 0.5) * 0.252, cos(a) * r];
    }, { round: true, tint: (u) => 0.75 + 0.25 * min(1, abs(sin(u * TAU * 4)) * 5) }), lay]]);
    piece(g, 'hammer-ends', stuff('#e8e1d4', 'leather'), () => [-1, 1].map((s) => [lathe([[0, 0.142], [0.03, 0.1415], [0.06, 0.139], [0.085, 0.1345], [0.097, 0.128], [0.0985, 0.122]], 60), M().copy(lay).multiply(at(0, 0, 0, s < 0 ? PI : 0))]));
    piece(g, 'hammer-piping', stuff('#8f2f55', 'rubber'), () => [-1, 1].map((s) => [hoop(0.0995, 0.0042, 64, 8), M().copy(lay).multiply(at(0, s * 0.124, 0))]));
    piece(g, 'hammer-star', stuff('#d9a742', 'gilt'), () => [-1, 1].map((s) => [points(star(5, 0.058, 0.026), 0.004, 0.0035), at(0, 0.4, s * 0.1035, 0, s < 0 ? PI : 0)]));
    piece(g, 'hammer-handle', stuff(WOOD, 'wood'), () => lathe([[0, -0.07], [0.016, -0.069], [0.0245, -0.06], [0.0255, -0.05], [0.0205, -0.035], [0.0195, 0.0], [0.0215, 0.05], [0.0205, 0.1], [0.018, 0.16], [0.019, 0.25], [0.0215, 0.285], [0.0215, 0.31]]));
    piece(g, 'hammer-collar', stuff('#c9ccd1', 'steel'), () => [[lathe([[0.0215, 0.282], [0.0262, 0.284], [0.0275, 0.3], [0.0275, 0.312]]), null]]);
  },
  // A forked branch, two strips of rubber and a pouch of leather.
  slingshot(g) {
    const bark = (n) => (u, j) => (0.7 + 0.5 * noise(u * 13, j * 1.3, n)) * 1;
    const limb = (pts, r0, r1, n) => band(through(pts, 26).map((p, i) => ({ p, n: [0, 0, 1], wide: lerp(r0, r1, i / 26) * (1 + 0.1 * sin(i * 0.9 + n)), thick: lerp(r0, r1, i / 26) * (1 + 0.08 * sin(i * 1.3 + n * 2)) })), ringOf(1, 12), { tint: bark(n) });
    piece(g, 'sling-wood', stuff('#6f5136', 'bark'), () => [
      [limb([[0.002, -0.072, 0], [-0.002, 0, 0.002], [0, 0.07, 0], [0, 0.125, 0]], 0.0215, 0.0205, 1)],
      ...[-1, 1].map((s) => [limb([[0, 0.105, 0], [s * 0.022, 0.155, 0], [s * 0.066, 0.215, 0.002], [s * 0.098, 0.265, 0], [s * 0.111, 0.316, 0]], 0.019, 0.0135, 2 + s)]),
    ]);
    piece(g, 'sling-cut', stuff('#d3ab74', 'cut'), () => [
      [lathe([[0, 0.0022], [0.0155, 0.0015], [0.018, -0.003]], 20), at(0.002, -0.0735, 0, PI)],
      ...[-1, 1].map((s) => [lathe([[0, 0.0022], [0.0112, 0.0015], [0.0128, -0.003]], 20), at(s * 0.1112, 0.3175, 0, 0, 0, -s * 0.15)]),
    ]);
    piece(g, 'sling-grip', stuff('#8c6a45', 'wool'), () => wound(-0.045, 0.055, 0.0222, 14, 0.0022));
    piece(g, 'sling-bands', stuff('#a8432f', 'rubber'), () => [
      ...[-1, 1].map((s) => [band(through([[s * 0.108, 0.302, -0.014], [s * 0.068, 0.301, -0.031], [s * 0.024, 0.3, -0.045]], 14).map((p) => ({ p, n: [0, 0, -1] })), flat(0.0075, 0.0014), { across: [0, 1, 0] })]),
      ...[-1, 1].flatMap((s) => [0.296, 0.302, 0.308].map((y) => [hoop(0.0142, 0.0017, 24, 6), at(s * 0.1095, y, 0, 0, 0, -s * 0.15)])),
    ]);
    piece(g, 'sling-pouch', stuff('#5c3820', 'leather'), () => sheet(16, 10, (u, v) => {
      const [x, y] = [(u - 0.5) * 0.058, (v - 0.5) * 0.034 * (1 - 0.3 * (2 * u - 1) ** 2)];
      return [x, 0.3 + y, -0.0625 + 9 * x * x + 16 * y * y];
    }, { th: 0.0022 }));
    piece(g, 'sling-pebble', stuff('#8d8f92', 'stone'), () => ball(1, 20, 14).scale(0.0185, 0.0165, 0.0155).translate(0, 0.3, -0.043));
    tipAt(g, 0.32);
  },
  // Laminated maple and walnut, its grip wound in leather.
  bow(g) {
    const [R, A] = [0.36, 0.98];
    const back = -R * (1 - cos(A));
    const tip = R * sin(A);
    const N = 64;
    // Along it, from the lower tip to the upper, curling forward at each.
    const line = Array.from({ length: N + 1 }, (_, i) => {
      const s = (i / N) * 2 - 1;
      const t = s * (A + 0.06);
      const curl = ss(0.8, 1, abs(s));
      return { p: [0, -R + R * cos(t) + 0.034 * curl * curl, R * sin(t) * (1 + 0.015 * curl)], n: [0, 1, 0], wide: lerp(1, 0.52, abs(s) ** 1.6), thick: lerp(1, 0.62, abs(s)) };
    });
    piece(g, 'bow-wood', stuff('#b9824a', 'wood'), () => band(line, flat(0.0195, 0.0088), { across: [1, 0, 0], tint: (u, j) => (j >= 2 && j <= 5 ? [0.42, 0.3, 0.22] : 1) }));
    piece(g, 'bow-riser', stuff('#5a3821', 'wood'), () => [[pillow(0.0155, 0.0185, 0.075, 0.7), at(0, -0.004, 0)]]);
    piece(g, 'bow-grip', stuff('#3b2417', 'leather'), () => [[wound(-0.052, 0.052, 0.0225, 11), at(0, -0.003, 0, PI / 2, 0, 0, [0.86, 1, 1])]]);
    piece(g, 'bow-string', stuff('#e6ddc6', 'wool'), () => [
      [new THREE.CylinderGeometry(0.0022, 0.0022, tip * 2, 8), at(0, back, 0, PI / 2)],
      [new THREE.CylinderGeometry(0.0032, 0.0032, 0.07, 8), at(0, back, 0, PI / 2), 0.35],
      ...[-1, 1].map((s) => [hoop(0.0115, 0.0024, 20, 6), at(0, back + 0.004, s * tip, PI / 2)]),
    ]);
    const a = realArrow();
    a.position.y = back - 0.01;
    g.add(a);
  },
  // A round bomb of cast iron on a turned stick, its fuse lit.
  bombrod(g) {
    piece(g, 'bomb-stick', stuff(WOOD, 'wood'), () => lathe([[0, -0.085], [0.014, -0.083], [0.022, -0.072], [0.023, -0.06], [0.0165, -0.046], [0.018, 0.05], [0.0165, 0.12], [0.02, 0.13], [0.02, 0.14], [0.0155, 0.15], [0.0145, 0.3], [0.017, 0.4], [0.017, 0.42]]));
    piece(g, 'bomb-grip', stuff('#7a2f2a', 'leather'), () => wound(-0.04, 0.09, 0.0195, 10));
    piece(g, 'bomb-iron', stuff('#565a61', 'iron'), () => [
      [ball(0.09, 48, 32), at(0, 0.5, 0)],
      [hoop(0.0903, 0.0018, 64, 6), at(0, 0.5, 0, 0, 0, PI / 2)],
      [lathe([[0.034, 0.574], [0.031, 0.584], [0.031, 0.602], [0.028, 0.606], [0.016, 0.606], [0.014, 0.598]]), null],
      [lathe([[0.017, 0.4], [0.024, 0.402], [0.03, 0.412], [0.034, 0.42]]), null],
    ]);
    piece(g, 'bomb-brass', stuff('#c9984a', 'gold'), () => [0.375, 0.155, 0.11].map((y) => [lathe([[0.0165, y - 0.006], [0.0205, y - 0.005], [0.0205, y + 0.005], [0.0165, y + 0.006]]), null]));
    piece(g, 'bomb-fuse', stuff('#c7ab7c', 'wool'), () => [[tube([[0, 0.596, 0], [0.002, 0.62, 0], [0.012, 0.638, 0.004], [0.006, 0.654, 0.002], [0, 0.66, 0]], 0.0048, 24, { m: 8 })]]);
    piece(g, 'bomb-spark', glow('#ff9a3c', 7), () => [[ball(0.0068, 12, 8), at(0, 0.6625, 0)]]);
  },
  // A blade of black rock, still molten inside.
  lavablade(g) {
    const wide = (v) => 0.057 * (0.82 + 0.3 * v) * sqrt(max(0, 1 - ss(0.84, 1, v) ** 1.6)) + 0.001 + 0.0035 * noise(v * 14, 3, 1) - 0.0017;
    piece(g, 'lava-blade', lavaStuff(), () => blade(0.13, 0.67, wide, 0.0165, { rows: 84, uv: (u, v) => [u * 2, v * 2], bend: (v) => 0.012 * v * v }));
    piece(g, 'lava-edge', glow('#ff5a14', 3.4), () => [[blade(0.14, 0.677, (v) => wide(v) + 0.0032, 0.0032, { bend: (v) => 0.012 * v * v })]]);
    piece(g, 'lava-guard', stuff('#3a3331', 'stone'), () => [[sheet(28, 18, (u, v) => {
      const [a, e] = [u * TAU, (v - 0.5) * PI];
      const n = [sin(a) * cos(e), sin(e), cos(a) * cos(e)];
      const q = 1 + 0.32 * (noise(n[0] * 2.4 + 3, n[1] * 2.4, n[2] * 2.4) - 0.5);
      return [n[0] * 0.062 * q, 0.108 + n[1] * 0.026 * q, n[2] * 0.034 * q];
    }, { round: true })]]);
    piece(g, 'lava-grip', stuff('#4b2a1a', 'leather'), () => wound(-0.055, 0.085, 0.0215, 10, 0.0024));
    piece(g, 'lava-pommel', stuff('#b98a3e', 'gold'), () => lathe([[0, -0.088], [0.018, -0.086], [0.028, -0.074], [0.0285, -0.066], [0.023, -0.055], [0.0185, -0.052]]));
  },
  // An ash spear wound with copper, charged; its head a bolt of brass.
  thunderspear(g) {
    piece(g, 'spear-shaft', stuff('#4b3323', 'wood'), () => lathe([[0.0165, -0.27], [0.018, -0.2], [0.0195, 0], [0.019, 0.4], [0.0165, 0.7]]));
    piece(g, 'spear-grip', stuff('#23344f', 'leather'), () => wound(-0.09, 0.11, 0.0205, 15));
    piece(g, 'spear-brass', stuff('#cf9f4d', 'gilt'), () => [
      [lathe([[0, -0.355], [0.004, -0.345], [0.012, -0.31], [0.021, -0.278], [0.0225, -0.266], [0.019, -0.262]]), null],
      ...[-0.1, 0.12].map((y) => [lathe([[0.02, y - 0.009], [0.0245, y - 0.007], [0.0262, y], [0.0245, y + 0.007], [0.02, y + 0.009]]), null]),
      [lathe([[0.0165, 0.655], [0.0215, 0.66], [0.0215, 0.69], [0.028, 0.702], [0.041, 0.712], [0.044, 0.724], [0.036, 0.735], [0.02, 0.742]]), null],
      ...[0.255, 0.585].map((y) => [lathe([[0.017, y - 0.008], [0.0225, y - 0.006], [0.0225, y + 0.006], [0.017, y + 0.008]]), null]),
    ]);
    piece(g, 'spear-copper', stuff('#b5673b', 'gilt'), () => [[band(Array.from({ length: 420 }, (_, i) => {
      const t = i / 419;
      const a = t * TAU * 26;
      return { p: [sin(a) * 0.0225, lerp(0.265, 0.575, t), cos(a) * 0.0225], n: [sin(a), 0, cos(a)] };
    }), ringOf(0.0036, 7))]]);
    const lit = glow('#8fdcff', 4.2);
    piece(g, 'spear-rings', lit, () => [0.3, 0.42, 0.54].map((y) => [hoop(0.0335, 0.0046, 40, 10), at(0, y, 0)]));
    const head = new THREE.Group();
    head.rotation.y = PI / 2;
    g.add(head);
    const BOLT = [[-0.052, 0], [0.046, 0], [0.018, 0.142], [0.088, 0.142], [-0.02, 0.43], [0.004, 0.2], [-0.074, 0.2]];
    piece(head, 'spear-bolt', stuff('#d8a748', 'gilt'), () => [[points(BOLT, 0.014, 0.011), at(0, 0.735, 0)]]);
    piece(head, 'spear-fire', glow('#ffe9a0', 4.5), () => [[points(BOLT.map(([x, y]) => [x * 0.45 + 0.002, y * 0.66 + 0.045]), 0.032, 0.0035), at(0, 0.735, 0)]]);
    tipAt(g, 1.14);
  },
  // A cannon for the hand, blued steel bound in brass.
  starcannon(g) {
    piece(g, 'cannon-barrel', stuff('#2c3a63', 'armour'), () => lathe([[0, -0.03], [0.03, -0.026], [0.058, -0.012], [0.074, 0.012], [0.0765, 0.03], [0.073, 0.05], [0.0705, 0.2], [0.066, 0.36], [0.066, 0.4], [0.052, 0.4], [0.05, 0.3]], 52));
    piece(g, 'cannon-brass', stuff('#cf9f4d', 'gilt'), () => [
      [lathe([[0.066, 0.385], [0.078, 0.39], [0.086, 0.402], [0.088, 0.425], [0.084, 0.444], [0.076, 0.45], [0.062, 0.448], [0.054, 0.436], [0.052, 0.4]], 52), null],
      ...[0.045, 0.24].map((y) => [lathe([[0.07, y - 0.017], [0.0795, y - 0.014], [0.081, y - 0.006], [0.0775, y], [0.081, y + 0.006], [0.0795, y + 0.014], [0.07, y + 0.017]], 52), null]),
      ...[-1, 1].flatMap((s) => [[points(star(5, 0.045, 0.019), 0.005, 0.004), at(s * 0.0745, 0.145, 0, 0, s * (PI / 2))], [ball(0.007, 12, 8), at(s * 0.08, 0.145, 0)]]),
      ...Array.from({ length: 10 }, (_, i) => [ball(0.0042, 10, 7), at(sin((i / 10) * TAU) * 0.081, 0.24, cos((i / 10) * TAU) * 0.081)]),
      [ball(0.014, 18, 12), at(0, -0.04, 0)],
    ]);
    piece(g, 'cannon-grip', stuff('#4a2d1b', 'wood'), () => [[pillow(0.02, 0.0275, 0.06, 0.7), at(0, -0.02, -0.105, 0.3)]]);
    piece(g, 'cannon-star', glow('#fff0b0', 5), () => [[new THREE.IcosahedronGeometry(0.036, 3), at(0, 0.432, 0)]]);
    piece(g, 'cannon-halo', clear('#9fc4ff', 0.28), () => [[ball(0.05, 28, 18), at(0, 0.43, 0)]]).castShadow = false;
    tipAt(g, 0.47);
  },
  // A crystal as big as a fist, cut like a gem and clawed in silver.
  diamondhammer(g) {
    const lay = at(0, 0.4, 0, 0, 0, PI / 2);
    const cut = (inset, sparkle = false) => {
      const k = 1 - inset;
      // The middle, two rounds of facets and a table at each end.
      const rows = [[0, -0.178], [0.062, -0.176], [0.094, -0.142], [0.116, -0.088], [0.116, 0.088], [0.094, 0.142], [0.062, 0.176], [0, 0.178]].map(([r, y]) => [r * k, y * k]);
      const G = lathe(rows, 10).toNonIndexed();
      G.computeVertexNormals();
      // (Every facet with a light of its own, as what shines out of a cut stone.)
      const n = G.attributes.position.count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const f = floor(i / 6);
        const q = sparkle ? 0.12 + 1.5 * ((f * 0.618034 + 0.21) % 1) ** 2.2 : 1;
        c.set([q * (0.72 + 0.4 * ((f * 0.37) % 1)), q * 0.98, q * (1.1 - 0.15 * ((f * 0.71) % 1))], i * 3);
      }
      G.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return G;
    };
    piece(g, 'diamond-heart', stuff('#8fd6f2', 'gem', { side: THREE.BackSide }), () => [[cut(0.02, true), lay]]);
    piece(g, 'diamond-core', stuff('#8fd6f2', 'gem', {}), () => [[cut(0.5, true), M().copy(lay).multiply(at(0, 0, 0, 0, 0.31))]]);
    const skin = piece(g, 'diamond-cut', clear('#d9f4ff', 0.3, { side: THREE.FrontSide, iridescence: 0.6, iridescenceIOR: 1.9, iridescenceThicknessRange: [160, 520] }), () => [[cut(0), lay]]);
    skin.renderOrder = 2;
    piece(g, 'diamond-silver', stuff('#d5d9de', 'gilt'), () => [
      ...[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * TAU + PI / 4;
        return [tube([[sin(a) * 0.02, 0.275, cos(a) * 0.02], [sin(a) * 0.06, 0.28, cos(a) * 0.095], [sin(a) * 0.062, 0.32, cos(a) * 0.124], [sin(a) * 0.05, 0.42, cos(a) * 0.119], [sin(a) * 0.045, 0.45, cos(a) * 0.105]], 0.0075, 22, { n: [1, 0, 0], thin: 0.45 })];
      }),
      [lathe([[0.017, 0.2], [0.022, 0.215], [0.02, 0.23], [0.03, 0.262], [0.045, 0.276], [0.048, 0.284], [0.03, 0.29], [0, 0.29]]), null],
      [lathe([[0, -0.09], [0.012, -0.088], [0.0265, -0.074], [0.029, -0.064], [0.024, -0.052], [0.018, -0.046], [0.0175, 0], [0.0175, 0.21]]), null],
    ]);
    piece(g, 'diamond-grip', stuff('#22314a', 'leather'), () => wound(-0.04, 0.13, 0.0195, 13));
  },
  // A long blade of dark crystal with the night sky in it.
  galaxyblade(g) {
    const turned = new THREE.Group();
    turned.rotation.y = PI / 2;
    g.add(turned);
    const wide = (v) => (0.07 + 0.026 * ss(0, 0.42, v) - 0.012 * ss(0.42, 0.72, v)) * (v < 0.7 ? 1 : 1 - ss(0.7, 1.02, v) ** 1.25 * 0.985);
    piece(turned, 'galaxy-blade', nightStuff(), () => blade(0.13, 1.025, wide, 0.0165, { rows: 72, uv: (u, v) => [0.5 + 0.46 * cos(u * TAU), v] }));
    piece(turned, 'galaxy-edge', glow('#9cc7ff', 2.6), () => [[blade(0.135, 1.032, (v) => wide(v) + 0.0026, 0.0026, { rows: 72 })]]);
    piece(g, 'galaxy-gold', stuff('#d3a24c', 'gilt'), () => [
      [band(through([[0, 0.146, -0.142], [0, 0.118, -0.128], [0, 0.103, -0.08], [0, 0.108, 0], [0, 0.103, 0.08], [0, 0.118, 0.128], [0, 0.146, 0.142]], 44).map((p, i) => ({ p, n: [1, 0, 0], wide: 1 - 0.55 * abs(i / 22 - 1) ** 2, thick: 1 - 0.5 * abs(i / 22 - 1) ** 2 })), ringOf(1, 14).map(([x, y]) => [x * 0.0155, y * 0.017]))],
      ...[-1, 1].map((s) => [ball(0.0125, 18, 12), at(0, 0.15, s * 0.142)]),
      [lathe([[0.017, 0.082], [0.026, 0.088], [0.03, 0.1], [0.028, 0.115], [0.024, 0.126]]), null],
      [lathe([[0.018, -0.066], [0.0225, -0.07], [0.0225, -0.078], [0.017, -0.083]]), null],
      ...[-1, 1].map((s) => [points(star(5, 0.03, 0.0135), 0.004, 0.0035), at(s * 0.0205, 0.108, 0, 0, s * (PI / 2))]),
    ]);
    piece(g, 'galaxy-grip', stuff('#1f2350', 'leather'), () => wound(-0.066, 0.084, 0.0205, 11));
    piece(g, 'galaxy-pommel', nightStuff(), () => new THREE.SphereGeometry(0.029, 28, 18).translate(0, -0.106, 0));
  },
  // A ray gun out of brushed metal, a ring for each colour of the rainbow.
  // (Held level, -z is up.)
  rainbowray(g) {
    const top = -0.085;
    const on = (l) => [l, at(0, 0, top)];
    piece(g, 'ray-metal', stuff('#c5c9cf', 'steel'), () => [
      on(lathe([[0, -0.085], [0.02, -0.083], [0.045, -0.07], [0.063, -0.045], [0.0695, -0.015], [0.0695, 0.235], [0.064, 0.25], [0.05, 0.258], [0.046, 0.27], [0.046, 0.335], [0.05, 0.342]], 52)),
      on(lathe([[0.05, 0.335], [0.066, 0.35], [0.082, 0.372], [0.0875, 0.392], [0.0875, 0.408], [0.082, 0.412], [0.074, 0.404]], 52)),
      ...[-1, 1].map((s) => [new THREE.CylinderGeometry(0.0052, 0.0052, 0.12, 12), at(s * 0.03, 0.292, top - 0.043)]),
      [pillow(0.009, 0.06, 0.013, 0.5), at(0, 0.19, top - 0.078)],
      [pillow(0.0065, 0.024, 0.012, 0.6), at(0, 0.05, -0.022, 0.4)],
      ...[-1, 1].flatMap((s) => [[0.02, -0.02], [-0.02, 0.01]].map(([y, z]) => [new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 12), at(s * 0.024, y - 0.01, z + 0.01, 0, 0, PI / 2)])),
    ]);
    ['#c22f36', '#d2742a', '#d3b133', '#3f9a4d', '#2f6fc0', '#7447b3'].forEach((color, i) => piece(g, `ray-ring-${i}`, stuff(color, 'armour', { glow: 0.5 }), () => [on(lathe([[0.069, -0.012 + i * 0.041], [0.0775, -0.009 + i * 0.041], [0.0795, i * 0.041], [0.0775, 0.009 + i * 0.041], [0.069, 0.012 + i * 0.041]], 52))]));
    piece(g, 'ray-grip', stuff('#33241b', 'wood'), () => [[pillow(0.0215, 0.0285, 0.066, 0.7), at(0, -0.012, 0.014, 0.28)]]);
    piece(g, 'ray-lens', glow('#eef6ff', 3.4), () => [on(ball(1, 40, 20).scale(0.074, 0.016, 0.074).translate(0, 0.4, 0))]);
    piece(g, 'ray-core', glow('#ffffff', 4), () => [[new THREE.CylinderGeometry(0.0055, 0.0055, 0.075, 12), at(0, 0.055, top - 0.092)]]);
    piece(g, 'ray-tank', clear('#bfe6f5', 0.32), () => [[new THREE.CapsuleGeometry(0.03, 0.075, 10, 28), at(0, 0.055, top - 0.092)]]).castShadow = false;
    piece(g, 'ray-caps', stuff('#cf9f4d', 'gilt'), () => [-1, 1].map((s) => [lathe([[0, 0.0], [0.02, 0.0], [0.0265, 0.006], [0.0315, 0.016], [0.0315, 0.026], [0.029, 0.026]], 32), at(0, 0.055 + s * 0.07, top - 0.092, s > 0 ? PI : 0)]));
    tipAt(g, 0.43, top);
  },
  // A length of driftwood, a stone out of the sky held in its claw.
  meteorstaff(g) {
    const way = through([[0.004, -0.31, 0], [-0.004, -0.1, 0.003], [0.002, 0.1, 0], [0.007, 0.35, -0.005], [-0.006, 0.6, 0.004], [0.003, 0.83, 0]], 60);
    piece(g, 'staff-wood', stuff('#6b4a2e', 'wood'), () => band(way.map((p, i) => {
      const knot = 0.0045 * Math.exp(-(((i - 41) / 2.6) ** 2)) + 0.0035 * Math.exp(-(((i - 16) / 2.2) ** 2));
      const r = lerp(0.0225, 0.0265, i / 60) + knot + 0.0012 * sin(i * 0.7);
      return { p, n: [0, 0, 1], wide: r, thick: r * (1 + 0.08 * sin(i * 0.31)) };
    }), ringOf(1, 18).map(([x, y], i) => [x * (1 + 0.05 * sin(i * 2.4)), y * (1 + 0.05 * sin(i * 2.4))]), { tint: (u, j) => 0.75 + 0.35 * noise(u * 30, j * 0.9, 2) }));
    piece(g, 'staff-grip', stuff('#3a2416', 'leather'), () => wound(-0.075, 0.095, 0.0275, 11, 0.0024));
    piece(g, 'staff-gold', stuff('#cf9f4d', 'gilt'), () => [
      [lathe([[0, -0.345], [0.016, -0.342], [0.03, -0.325], [0.0315, -0.3], [0.027, -0.285], [0.022, -0.28]]), at(0.004, 0, 0)],
      ...[-0.085, 0.105].map((y) => [lathe([[0.024, y - 0.009], [0.0315, y - 0.007], [0.0335, y], [0.0315, y + 0.007], [0.024, y + 0.009]]), null]),
      [lathe([[0.026, 0.755], [0.031, 0.765], [0.029, 0.8], [0.036, 0.822], [0.05, 0.834], [0.054, 0.842], [0.044, 0.85], [0, 0.853]]), null],
      // Three talons, round it.
      ...[0, 1, 2].map((i) => {
        const a = (i / 3) * TAU + 0.4;
        const [x, z] = [sin(a), cos(a)];
        return [tube([[x * 0.03, 0.838, z * 0.03], [x * 0.092, 0.862, z * 0.092], [x * 0.142, 0.93, z * 0.142], [x * 0.137, 1.012, z * 0.137], [x * 0.092, 1.082, z * 0.092]], 0.0125, 30, { n: [z, 0, -x], thin: 0.82 })];
      }),
    ]);
    const rock = piece(g, 'staff-rock', lavaStuff(), () => sheet(56, 34, (u, v) => {
      const [a, e] = [u * TAU, (v - 0.5) * PI];
      const n = [sin(a) * cos(e), sin(e), cos(a) * cos(e)];
      const q = 0.112 * (1 + 0.34 * (noise(n[0] * 1.7 + 4, n[1] * 1.7, n[2] * 1.7) - 0.5) + 0.14 * (noise(n[0] * 5, n[1] * 5 + 7, n[2] * 5) - 0.5));
      return n.map((c) => c * q);
    }, { round: true, uv: (u, v) => [u * 3, v * 1.5] }));
    rock.position.y = 0.975;
    piece(g, 'staff-sparks', glow('#ffb347', 6), () => [[0.17, 1.1, 0.03, 0.0062], [-0.14, 1.14, -0.03, 0.005], [0.03, 1.2, 0.02, 0.0045], [0.09, 1.16, -0.06, 0.0038], [-0.07, 1.09, 0.09, 0.0042]].map(([x, y, z, r]) => [ball(r, 8, 6), at(x, y, z)]));
    tipAt(g, 1);
  },
  // A champion's glove of golden leather, laced at the wrist.
  punchglove(g) {
    const parts = () => [
      new Blob([0, 0.185, -0.006], [0.098, 0.112, 0.094], { k: 0.04 }),
      new Blob([0, 0.245, 0.03], [0.094, 0.07, 0.075], { k: 0.05 }),
      new Cone([0, 0.09, -0.004], [0, 0.15, -0.004], 0.062, 0.082, { k: 0.05 }),
      // The thumb, folded in beside the palm.
      new Cone([0.075, 0.125, 0.045], [0.058, 0.215, 0.092], 0.036, 0.031, { k: 0.014 }),
    ];
    piece(g, 'glove-leather', stuff('#d79a2b', 'leather'), () => {
      const sew = new Sewing();
      const seam = (p, n, o, w, d) => {
        // (The seam over the knuckles, and round the thumb.)
        const h = -d * Math.exp(-((w / 0.0032) ** 2));
        o.h += h;
        void p;
        void n;
      };
      sew.skin(parts(), 0.0088, {
        weigh: () => [[0, 1]],
        creases: [(x, y, z, n, o) => seam(null, n, o, y - 0.262 + 0.5 * (z - 0.03) ** 2 * 10 - x * x * 1.2, 0.0024), (x, y, z, n, o) => seam(null, n, o, z - 0.02 + 0.3 * (y - 0.1), 0.0012)],
        paint: (x, y, z) => 0.86 + 0.22 * noise(x * 40, y * 40, z * 40),
      });
      return sew.done();
    });
    piece(g, 'glove-cuff', stuff('#a3202c', 'leather'), () => [
      [lathe([[0.05, -0.05], [0.0605, -0.048], [0.0635, -0.04], [0.062, 0.01], [0.0635, 0.07], [0.0675, 0.092], [0.066, 0.1], [0.058, 0.1]], 44), null],
      [points([[-0.036, 0], [0.036, 0], [0.038, 0.04], [0.019, 0.025], [0, 0.047], [-0.019, 0.025], [-0.038, 0.04]], 0.004, 0.0028), at(0, 0.165, -0.0985, 0.05, PI, 0)],
    ]);
    piece(g, 'glove-trim', stuff('#efe7d6', 'leather'), () => [
      [hoop(0.0625, 0.0052, 48, 10), at(0, -0.049, 0)],
      [hoop(0.067, 0.0042, 48, 10), at(0, 0.098, 0)],
      ...[-0.028, -0.006, 0.016, 0.038, 0.06].flatMap((y) => [-1, 1].map((s) => [tube([[-s * 0.017, y - 0.009, 0.0605], [0, y, 0.0675], [s * 0.017, y + 0.009, 0.0605]], 0.0027, 10, { m: 7 })])),
    ]);
  },
};

// The arrow: a dowel, a rubber cup at its end and three real feathers.
export function realArrow() {
  const g = new THREE.Group();
  g.name = 'arrow';
  piece(g, 'arrow-shaft', stuff('#b98d58', 'wood'), () => lathe([[0, 0.012], [0.0058, 0.012], [0.0062, 0.03], [0.0062, 0.452]], 14));
  piece(g, 'arrow-cup', stuff('#a8242c', 'rubber'), () => lathe([[0.0062, 0.434], [0.0115, 0.436], [0.0125, 0.445], [0.0105, 0.455], [0.0125, 0.463], [0.0245, 0.474], [0.0365, 0.4895], [0.0372, 0.4915], [0.0355, 0.4915], [0.02, 0.4795], [0, 0.474]], 30));
  piece(g, 'arrow-vanes', stuff('#ffffff', 'petal', { side: THREE.DoubleSide }), () => [0, 1, 2].map((i) => {
    const m = at(0, 0, 0, 0, (i / 3) * TAU, 0);
    return [sheet(22, 6, (u, v) => {
      // (Cut like a shield, split a little along the barbs.)
      const h = 0.024 * sin(min(1, u * 1.15) * PI * 0.5) * (1 - ss(0.82, 1, u) ** 2);
      return [0.0012 * sin(v * 3 + u * 5), 0.022 + u * 0.085 - v * 0.012, 0.0055 + h * v];
    }, { tint: (u) => (i ? [0.86, 0.84, 0.78] : [0.6, 0.11, 0.13]).map((c) => c * (0.85 + 0.15 * sin(u * 90))) }), m];
  }));
  return g;
}

// A weapon for a player on a Real Island, or null (one of the soul weapons,
// which are their own: soul-models.js).
export function realArm(kind) {
  if (!ARMS[kind]) return null;
  const g = new THREE.Group();
  g.name = `weapon ${kind}`;
  g.rotation.x = PI / 2;
  ARMS[kind](g);
  return g;
}
