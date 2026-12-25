// What the golden brick and the jewel bricks are made of (render/special/).
//
// Gold: a metal, so all that is to be seen of it is what shines back off it.
// Its sides are a hair rounded, as anything cast is, and struck with a mint's
// stamp and a number of its own; it is scratched as finely as gold always is.
//
// A jewel: light goes in where you look at it, bent as it goes; is thrown
// about inside from facet to facet, each time losing some of every colour but
// the jewel's own; and comes out again somewhere else, where what is there
// is what you see. The shader follows it all the way (gemLeave: the facets
// are those the jewel is cut with, shapes.js), so it glitters as you walk
// round it, as a real one does.
import * as THREE from '../../../vendor/three.module.js';
import { Rng } from '../../shared/rng.js';
import { litByStudio, ToyMaterial, toyFinish } from '../toon.js';
import { asBricks, swap } from './brick.js';
import { CUTS } from './shapes.js';

// ---------------------------------------------------------------- pictures

const wrap = (v, n) => ((v % n) + n) % n;

// Heights (0: flat, down to -1), W by H, bottom row first, as a texture: how
// steep it is along and up in red and green (`deep`: how deep -1 is, for its
// breadth), how deep in blue; and alpha as given.
function relief(height, W, H, deep, alpha = null, tiled = false) {
  const out = new Uint8Array(W * H * 4);
  const at = (x, y) => (tiled ? height[wrap(y, H) * W + wrap(x, W)] : height[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      out[i] = byte(127.5 + 63.75 * (at(x + 1, y) - at(x - 1, y)) * 0.5 * deep * W);
      out[i + 1] = byte(127.5 + 63.75 * (at(x, y + 1) - at(x, y - 1)) * 0.5 * deep * W);
      out[i + 2] = byte(-255 * at(x, y));
      out[i + 3] = alpha ? byte(255 * alpha[y * W + x]) : 255;
    }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  t.wrapS = t.wrapT = tiled ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// What `draw` paints in black on white, struck into metal: as heights, their
// edges `soft` pixels round.
function struck(W, H, soft, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = '#000';
  draw(ctx);
  const { data } = ctx.getImageData(0, 0, W, H);
  let a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[(H - 1 - y) * W + x] = data[(y * W + x) * 4] / 255 - 1;
  // (Blurred along, then up, twice over.)
  for (let k = 0; k < 4; k++) {
    const b = new Float32Array(W * H);
    const [dx, dy] = k % 2 ? [0, 1] : [1, 0];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let i = -soft; i <= soft; i++) sum += a[Math.min(H - 1, Math.max(0, y + dy * i)) * W + Math.min(W - 1, Math.max(0, x + dx * i))];
        b[y * W + x] = sum / (soft * 2 + 1);
      }
    }
    a = b;
  }
  return a;
}

const FONT = 'Georgia, "Times New Roman", serif';
const pictures = new Map();
const picture = (name, make) => {
  if (!pictures.has(name)) pictures.set(name, make());
  return pictures.get(name);
};

// The stamp on each side of a golden brick.
const stamp = () =>
  picture('stamp', () => {
    const S = 512;
    const h = struck(S, S, 1, (ctx) => {
      ctx.lineJoin = 'round';
      // A frame round it, one line in the other.
      for (const [m, w, r] of [[58, 7, 30], [72, 2.6, 20]]) {
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.roundRect(m, m, S - m * 2, S - m * 2, r);
        ctx.stroke();
      }
      // A crown over the words.
      ctx.beginPath();
      ctx.moveTo(196, 176);
      for (const [x, y] of [[184, 118], [222, 146], [256, 100], [290, 146], [328, 118], [316, 176]]) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
      for (const [x, y] of [[184, 112], [256, 94], [328, 112]]) {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 7);
        ctx.fill();
      }
      ctx.fillRect(196, 184, 120, 9);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 62px ${FONT}`;
      ctx.fillText('FINE GOLD', 256, 240, 344);
      ctx.font = `bold 82px ${FONT}`;
      ctx.fillText('999.9', 256, 313, 260);
      // (Its number goes under them: digits, in the shader.)
      ctx.fillRect(120, 362, 272, 3);
    });
    return relief(h, S, S, 0.0075);
  });
// 0 to 9, side by side.
const digits = () =>
  picture('digits', () => {
    const [W, H] = [640, 96];
    const h = struck(W, H, 2, (ctx) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 84px ${FONT}`;
      for (let i = 0; i < 10; i++) ctx.fillText(String(i), i * 64 + 32, 50, 56);
    });
    return relief(h, W, H, 0.0048);
  });

// What years of being handled do to gold: fine scratches every way (red and
// green: how steep), and smears of fingers and cloths (alpha: how dull).
const wear = () =>
  picture('wear', () => {
    const S = 512;
    const rng = new Rng(31);
    const h = new Float32Array(S * S);
    for (let k = 0; k < 420; k++) {
      let [x, y] = [rng.next() * S, rng.next() * S];
      let a = rng.next() * Math.PI * 2;
      const bend = (rng.next() - 0.5) * 0.012;
      const long = 14 + rng.next() ** 3 * 330;
      const deep = 0.12 + rng.next() ** 4 * 0.88;
      for (let i = 0; i < long; i++) {
        const fade = Math.min(1, Math.min(i, long - i) / 9);
        const [ix, iy] = [Math.floor(x), Math.floor(y)];
        const [fx, fy] = [x - ix, y - iy];
        for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
          const j = wrap(iy + dy, S) * S + wrap(ix + dx, S);
          h[j] = Math.min(h[j], -deep * fade * w);
        }
        a += bend;
        x += Math.cos(a);
        y += Math.sin(a);
      }
    }
    // Little knocks.
    for (let k = 0; k < 46; k++) {
      const [cx, cy, r] = [Math.floor(rng.next() * S), Math.floor(rng.next() * S), 2 + rng.next() ** 2 * 6];
      const deep = 0.25 + rng.next() * 0.5;
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
        const d = Math.hypot(x, y * 1.3) / r;
        if (d < 1) h[wrap(cy + y, S) * S + wrap(cx + x, S)] -= deep * (1 - d * d) ** 2;
      }
    }
    const smear = new Float32Array(S * S);
    for (const [cx, cy, amp] of [[4, 4, 0.5], [7, 11, 0.3], [23, 9, 0.2]]) {
      const dots = Float32Array.from({ length: cx * cy }, () => rng.next());
      const ease = (t) => t * t * (3 - 2 * t);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const [u, v] = [(x / S) * cx, (y / S) * cy];
        const [i, j, a, b] = [Math.floor(u), Math.floor(v), ease(u % 1), ease(v % 1)];
        const at = (p, q) => dots[(q % cy) * cx + (p % cx)];
        smear[y * S + x] += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    return relief(h, S, S, 0.0011, smear, true);
  });

// ---------------------------------------------------------------- gold

const GOLD_PARS = /* glsl */ `
  uniform sampler2D tStamp;
  uniform sampler2D tDigits;
  uniform sampler2D tWear;
  uniform mat3 normalMatrix;
  vec3 goldLean = vec3(0.0);
  float goldDeep = 0.0;
  float goldDull = 0.0;
`;
const GOLD_SURFACE = /* glsl */ `
  #include <color_fragment>
  {
    vec3 n = normalize(vBrickN);
    vec3 way = abs(n);
    int i = way.y >= way.x && way.y >= way.z ? 1 : way.x >= way.z ? 0 : 2;
    vec3 out_ = vec3(0.0);
    out_[i] = n[i] < 0.0 ? -1.0 : 1.0;
    // Along the side and up it, as you see it.
    vec3 u = i == 1 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), out_);
    vec3 v = cross(out_, u);
    vec2 at = vec2(dot(vBrick, u), dot(vBrick, v)) + 0.5;
    vec3 px = dFdx(vBrick);
    vec3 py = dFdy(vBrick);
    vec2 gx = vec2(dot(px, u), dot(px, v));
    vec2 gy = vec2(dot(py, u), dot(py, v));
    // (Scratched and smeared each in its own way.)
    vec2 far = vec2(vBrickOwn * 7.3 + float(i) * 0.31, vBrickOwn * 3.7 + out_[i] * 0.17);
    vec4 worn = textureGrad(tWear, at * 0.9 + far, gx * 0.9, gy * 0.9);
    vec2 lean = (worn.rg * 2.0 - 1.0) * 1.6;
    // Not quite flat: it sank a little as it cooled, and set in waves.
    vec2 mid = (at - 0.5) * 2.0;
    lean += mid * mid * mid * 0.09 - mid * 0.022 + (vec2(sin(at.y * 9.0 + far.x * 5.0), sin(at.x * 8.0 + far.y * 9.0))) * 0.011;
    if (i != 1) {
      vec4 struck = textureGrad(tStamp, at, gx, gy);
      lean += (struck.rg * 4.0 - 2.0);
      goldDeep = struck.b;
      // Its own number.
      vec2 cell = vec2(0.067, 0.098);
      vec2 q = (at - vec2(0.5 - cell.x * 3.0, 0.172)) / cell;
      vec2 dx = gx / cell;
      vec2 dy = gy / cell;
      if (q.x > 0.0 && q.x < 6.0 && q.y > 0.0 && q.y < 1.0) {
        float k = floor(q.x);
        float digit = floor(fract(vBrickOwn * pow(10.0, k)) * 10.0);
        vec4 one = textureGrad(tDigits, vec2((digit + q.x - k) / 10.0, q.y), dx * vec2(0.1, 1.0), dy * vec2(0.1, 1.0));
        lean += (one.rg * 4.0 - 2.0);
        goldDeep = max(goldDeep, one.b);
      }
    }
    goldLean = -(u * lean.x + v * lean.y);
    goldDull = worn.a;
    // Down in the stamp gold shines on gold, and is the deeper for it.
    diffuseColor.rgb *= mix(vec3(1.0), diffuseColor.rgb * vec3(0.78, 0.7, 0.62), goldDeep * 0.8);
  }
`;

class GoldMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    super.onBeforeCompile(shader);
    Object.assign(shader.uniforms, { tStamp: { value: stamp() }, tDigits: { value: digits() }, tWear: { value: wear() } });
    let f = shader.fragmentShader;
    f = swap(f, '#include <map_pars_fragment>', `#include <map_pars_fragment>\n${GOLD_PARS}`);
    f = swap(f, '#include <color_fragment>', GOLD_SURFACE);
    f = swap(f, '#include <roughnessmap_fragment>', /* glsl */ `
      float goldPixel = length(fwidth(vBrick));
      float roughnessFactor = clamp(roughness + (goldDull - 0.45) * 0.2 + goldDeep * 0.16 + smoothstep(0.004, 0.05, goldPixel) * 0.1, 0.06, 1.0);`);
    f = swap(f, '#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      normal = normalize(normalMatrix * normalize(normalize(vBrickN) + goldLean));`);
    f = swap(f, 'uRimColor * uRim * toyRim', 'uRimColor * uRim * 0.5 * vBrickLit.x * toyRim');
    // (The brightest of it rolled off, not cut off flat: on a Real Island the
    // camera sees to that.)
    if (!toyFinish.key) {
      f = swap(f, '#include <opaque_fragment>', /* glsl */ `
        {
          vec3 over = max(outgoingLight - 0.7, 0.0);
          outgoingLight = min(outgoingLight, vec3(0.7)) + 0.3 * (1.0 - exp(-over / 0.42));
        }
        #include <opaque_fragment>`);
    }
    shader.fragmentShader = f;
  }

  customProgramCacheKey() {
    return `${super.customProgramCacheKey()}|gold`;
  }
}

export const goldMaterial = () => asBricks(litByStudio(new GoldMaterial({ color: new THREE.Color(1, 0.615, 0.135), metalness: 1, roughness: 0.17, clearcoat: 0, envMapIntensity: 1.9 })));

// ---------------------------------------------------------------- jewels

const MOST = Math.max(...Object.values(CUTS).map((c) => c.length));
// How much each bends the light; what it swallows of red, green and blue in
// going a brick's breadth; how much of the light that falls on it wanders
// about in it and comes out in its own colour; and whether it splits white
// light into colours that can be seen (fire).
const GEMS = {
  ruby: { bend: 1.77, body: [0.14, 2.4, 1.7], milk: [0.09, 0.003, 0.01], star: [0.78, 0.2, 0.5] },
  sapphire: { bend: 1.77, body: [2.1, 1.2, 0.14], milk: [0.003, 0.014, 0.1], star: [0.62, 0.17, 0.86] },
  emerald: { bend: 1.58, body: [2.1, 0.17, 0.95], milk: [0.003, 0.07, 0.026], star: [0.9, 0.24, 0.6] },
  amethyst: { bend: 1.55, body: [0.6, 1.7, 0.16], milk: [0.04, 0.008, 0.08], star: [0.85, 0.15, 0.95] },
  diamond: { bend: 2.3, body: [0.06, 0.045, 0.03], milk: [0.004, 0.005, 0.007], star: [0.82, 0.18, 0.42], fire: true },
};

const JEWEL_VERT_PARS = /* glsl */ `
  // Where the camera is, seen from the middle of the brick; and how much of
  // the sky's light and the lamps' there is at each side of it.
  flat varying vec3 vEye;
  flat varying vec3 vSkyUp;
  flat varying vec3 vSkyDown;
  flat varying vec3 vLampUp;
  flat varying vec3 vLampDown;
`;
const JEWEL_VERT = /* glsl */ `
  // (Divided by how much it is grown or shrunk, twice: once for turning it
  // back by its own turn, once to measure in bricks.)
  vEye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) / dot(modelMatrix[0].xyz, modelMatrix[0].xyz) - spot.xyz;
  for (int i = 0; i < 3; i++) {
    vec3 a = brickSide(i * 2, vec2(0.5));
    vec3 b = brickSide(i * 2 + 1, vec2(0.5));
    // (Nothing much to be seen through a side against a block.)
    a.xy *= mix(0.75, 1.0, a.z);
    b.xy *= mix(0.75, 1.0, b.z);
    vSkyUp[i] = a.x;
    vSkyDown[i] = b.x;
    vLampUp[i] = a.y;
    vLampDown[i] = b.y;
  }
`;
const JEWEL_PARS = /* glsl */ `
  uniform mat3 normalMatrix;
  uniform vec4 uCut[${MOST}];
  uniform vec3 uBody;
  uniform vec3 uMilk;
  uniform float uBend;
  uniform int uTurns;
  // The star's facets: how steep near its middle, how far out they change, and
  // how steep from there.
  uniform vec3 uStar;
  flat varying vec3 vEye;
  flat varying vec3 vSkyUp;
  flat varying vec3 vSkyDown;
  flat varying vec3 vLampUp;
  flat varying vec3 vLampDown;
  // From p inside it going d, how far it is to where it leaves, and which way
  // the facet there faces. Of all a kind of facet's signs only one can be it:
  // that of the eighth of the brick it leaves from, which is as good as where
  // it would leave a cube.
  float gemLeave(vec3 p, vec3 d, out vec3 n) {
    vec3 s = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
    vec3 k = (0.5 * s - p) / (abs(d) + 1e-5) * s;
    vec3 q = p + d * max(min(k.x, min(k.y, k.z)) - 0.03, 0.0);
    s = vec3(q.x < 0.0 ? -1.0 : 1.0, q.y < 0.0 ? -1.0 : 1.0, q.z < 0.0 ? -1.0 : 1.0);
    float best = 9.0;
    int at = 0;
    n = -d;
    for (int i = 0; i < ${MOST}; i++) {
      vec3 m = uCut[i].xyz * s;
      float c = dot(m, d);
      if (c < 1e-4) continue;
      float t = (uCut[i].w - dot(m, p)) / c;
      if (t < best) {
        best = t;
        n = m;
        at = i;
      }
    }
    best = max(best, 0.0);
    // The three flat sides (the first of the cut) would be as clear as windows.
    // Seen through the jewel each is cut in a star instead, steep enough to
    // send the light back, as the underside of a real one is.
    if (at < 3) {
      vec3 h = (p + d * best) * (1.0 - abs(n));
      vec3 a = abs(h);
      float far = max(a.x, max(a.y, a.z));
      vec3 long_ = step(far - 1e-6, a);
      // (Of eight points, each a facet to one side of its middle.)
      vec3 way = normalize(long_ * 0.924 + (1.0 - long_) * (1.0 - abs(n)) * 0.383) * (step(0.0, h) * 2.0 - 1.0);
      float out_ = dot(way, h);
      float lean = out_ > uStar.y ? uStar.z : uStar.x;
      n = normalize(n + way * lean);
    }
    return best;
  }
  // How much is thrown back where it goes from one to the other (c: how
  // straight on, out in the air).
  float gemBack(float c) {
    float f = (uBend - 1.0) / (uBend + 1.0);
    f *= f;
    return f + (1.0 - f) * pow(1.0 - c, 5.0);
  }
`;
// What is to be seen out there, going d (in the brick's own axes).
// (gemSun: how bright the sun is in it, and all round it.)
const TOY_ROUND = /* glsl */ `
  const vec2 gemSun = vec2(12.0, 0.25);
  vec3 gemLevels(vec3 d) {
    vec3 w = d * d;
    vec3 up = step(0.0, d);
    float sky = dot(w, mix(vSkyDown, vSkyUp, up));
    float lamp = dot(w, mix(vLampDown, vLampUp, up));
    return brickDay(sky) + brickGlow(sky, lamp);
  }
  vec3 gemRound(vec3 d, float rough) {
    vec3 v = normalize(normalMatrix * d);
    return getIBLRadiance(v, v, rough) / max(uStudio, 0.001) * gemLevels(d);
  }
`;
const LIFE_ROUND = /* glsl */ `
  const vec2 gemSun = vec2(5.0, 0.06);
  vec3 gemRound(vec3 d, float rough) {
    vec3 v = normalize(normalMatrix * d);
    vec3 far = inverseTransformDirection(v, viewMatrix);
    vec2 l = levelsAt(vLife + far * 0.9);
    // (Light and dark set further apart than they are, as a jewel's setting is
    // chosen to: it is what makes it sparkle.)
    float lit = brickScene(far, rough);
    return getIBLRadiance(v, v, rough) * skyShare(l.x) * lit * lit * 1.25 + lampShare(l.y) * brickRoom(far, rough);
  }
`;
const JEWEL_INSIDE = /* glsl */ `
  {
    vec3 come = normalize(vBrick - vEye);
    vec3 face = normalize(vBrickN);
    // (Too small to make out its facets, they are all one.)
    float pixel = length(fwidth(vBrick));
    float rough = clamp(0.02 + pixel * 4.0, 0.02, 0.8);
    vec3 d = refract(come, face, 1.0 / uBend);
    vec3 p = vBrick;
    float left = 1.0 - gemBack(saturate(-dot(come, face)));
    float path = 0.0;
    vec3 got = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      if (i >= uTurns || left < 0.01) break;
      vec3 n;
      float t = gemLeave(p, d, n);
      p += d * t;
      path += t;
      float c = dot(d, n);
      float k = 1.0 - uBend * uBend * (1.0 - c * c);
      if (k > 0.0) {
        float gone = 1.0 - gemBack(sqrt(k));
        vec3 through = left * gone * exp(-uBody * path);
        vec3 o = refract(d, -n, uBend);
        #ifdef GEM_FIRE
          // Each colour bent a little more than the last.
          vec3 red = refract(d, -n, uBend * 0.978);
          vec3 blue = refract(d, -n, uBend * 1.022);
          red = dot(red, red) > 0.1 ? red : o;
          blue = dot(blue, blue) > 0.1 ? blue : o;
          got += through * vec3(gemRound(red, rough).r, gemRound(o, rough).g, gemRound(blue, rough).b);
        #else
          got += through * gemRound(o, rough);
        #endif
        #if NUM_DIR_LIGHTS > 0
          // The sun itself, flashing in it.
          float sun = saturate(dot(normalize(normalMatrix * o), directLight.direction));
          got += through * directLight.color * brickRound * (gemSun.x * pow(sun, 500.0) + gemSun.y * pow(sun, 24.0)) * smoothstep(0.03, 0.006, pixel);
        #endif
        left *= 1.0 - gone;
      }
      d = reflect(d, n);
    }
    // What is still going round in it, and the light that wanders about.
    vec3 all = gemRound(face, 1.0);
    got += left * exp(-uBody * path) * all;
    totalEmissiveRadiance += got + uMilk * all;
  }
`;

class JewelMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    super.onBeforeCompile(shader);
    Object.assign(shader.uniforms, this.userData.gem);
    let f = shader.fragmentShader;
    f = swap(f, '#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${JEWEL_PARS}\n${toyFinish.key === 'life' ? LIFE_ROUND : TOY_ROUND}`);
    f = swap(f, 'uRimColor * uRim * toyRim', 'uRimColor * uRim * 0.3 * vBrickLit.x * toyRim');
    if (!toyFinish.key) {
      f = swap(f, '#include <opaque_fragment>', /* glsl */ `
        {
          vec3 over = max(outgoingLight - 0.72, 0.0);
          outgoingLight = min(outgoingLight, vec3(0.72)) + 0.28 * (1.0 - exp(-over / 0.5));
        }
        #include <opaque_fragment>`);
    }
    shader.fragmentShader = f;
    shader.vertexShader = swap(shader.vertexShader, '#include <clipping_planes_pars_vertex>', `#include <clipping_planes_pars_vertex>\n${JEWEL_VERT_PARS}`);
    shader.vertexShader = swap(shader.vertexShader, '#include <fog_vertex>', `#include <fog_vertex>\n${JEWEL_VERT}`);
  }

  customProgramCacheKey() {
    return `${super.customProgramCacheKey()}|jewel`;
  }
}

// How many times the light is followed from facet to facet, by the picture's
// quality (Renderer.setQuality).
export const gemTurns = { value: 5 };

export function jewelMaterial(kind) {
  const { bend, body, fire, milk, star } = GEMS[kind];
  const cut = CUTS[kind].map((c) => new THREE.Vector4(...c));
  while (cut.length < MOST) cut.push(new THREE.Vector4(0, 0, 0, 9));
  const m = new JewelMaterial({ color: '#000000', metalness: 0, roughness: 0.03, ior: Math.min(2.333, bend), specularIntensity: fire ? 0.9 : 0.6, clearcoat: 0, envMapIntensity: 1, defines: { ...new THREE.MeshPhysicalMaterial().defines, ...(fire ? { GEM_FIRE: '' } : {}) } });
  m.userData.gem = { uCut: { value: cut }, uBody: { value: new THREE.Vector3(...body) }, uMilk: { value: new THREE.Vector3(...milk) }, uBend: { value: bend }, uStar: { value: new THREE.Vector3(...star) }, uTurns: gemTurns };
  return asBricks(litByStudio(m), { inside: JEWEL_INSIDE });
}
