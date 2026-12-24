// The leaves of a Real Island (render/life/): twigs of every kind of tree and
// bush, ferns and herbs, each painted leaf by leaf by the GPU as a cut-out
// picture (its colour, its shape, which way each leaf faces, how deep in
// shade it lies), and the material that shows them, moving in the wind with
// the sun coming through them.
import * as THREE from '../../../vendor/three.module.js';
import { life, living, solidEdges } from './light.js';
import { brush, later, NOISE_GLSL, paint } from './paint.js';
import { SURFACE_GLSL } from './textures.js';

const KIT = /* glsl */ `
  ${NOISE_GLSL}
  struct L { vec3 c; float a; vec2 n; float ao; };
  uniform float uPx;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  vec3 hex(int v) {
    vec3 s = vec3(float((v >> 16) & 255), float((v >> 8) & 255), float(v & 255)) / 255.0;
    return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  }
  // How wide a leaf is at u along it, of each kind: 0 oval, 1 oak, 2 birch,
  // 3 long and narrow, 4 heart, 5 toothed like a comb (a fern's).
  float outline(int k, float u) {
    if (u <= 0.0 || u >= 1.0) return 0.0;
    if (k == 0) return pow(sin(3.14159 * pow(u, 0.88)), 0.8) * (1.0 + 0.035 * (abs(fract(u * 17.0) * 2.0 - 1.0) * 2.0 - 1.0));
    if (k == 1) return pow(sin(3.14159 * pow(u, 1.4)), 0.72) * (0.58 + 0.42 * sqrt(abs(sin(u * 14.0 + 0.5))));
    if (k == 2) return min(1.0, sqrt(u * 6.0)) * pow(1.0 - u, 0.85) * 1.25 * (1.0 + 0.09 * (abs(fract(u * 12.0) * 2.0 - 1.0) * 2.0 - 1.0));
    if (k == 3) return sin(3.14159 * pow(u, 0.72));
    if (k == 4) return min(1.0, sqrt(u * 9.0)) * pow(1.0 - u, 0.55) * 1.1 * (1.0 + 0.03 * sin(u * 40.0));
    return min(1.0, u * 9.0 + 0.4) * (1.0 - u * 0.92) * (0.42 + 0.58 * pow(abs(sin(u * 28.0)), 0.6));
  }
  // One leaf laid over what is there: from at, turned, len long.
  void leaf(inout L l, vec2 p, vec2 at, float turn, float len, float wide, int k, vec3 col, float own) {
    vec2 d = p - at;
    if (dot(d, d) > len * len * 1.35) return;
    float s = sin(turn);
    float c = cos(turn);
    vec2 q = vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
    float u = q.x / len;
    if (u < -0.1 || u > 1.1) return;
    float v = q.y / len - (own - 0.5) * 0.55 * u * (1.2 - u);
    float hw = outline(k, u) * wide;
    float e = (hw - abs(v)) * len;
    // The shade it throws on those under it.
    l.ao *= 1.0 - 0.42 * smoothstep(-0.02, 0.004, e) * step(0.0, u) * step(u, 1.0);
    float a = smoothstep(-uPx, uPx, e);
    if (a <= 0.0) return;
    float x = v / max(hw, 1e-3);
    float rib = smoothstep(0.045, 0.01, abs(v) / wide);
    float side = abs(fract((u * 0.95 - abs(x) * wide * 0.62) * 7.0) - 0.5) * 2.0;
    float vein = smoothstep(0.8, 1.0, side) * (1.0 - rib);
    float r2 = fract(own * 37.7);
    vec3 g = col * (0.68 + 0.64 * r2) * (1.0 + 0.4 * rib + 0.12 * vein) * (0.9 + 0.22 * x * sign(own - 0.5));
    // (Now and then one turning.)
    g = mix(g, g * vec3(2.3, 1.45, 0.7), step(0.93, fract(own * 91.3)) * 0.8);
    vec2 n = vec2((u - 0.42) * -1.1 + (fract(own * 17.1) - 0.5) * 1.1, sign(v) * 0.34 * (1.0 - rib) + (fract(own * 53.9) - 0.5) * 1.1 + (side - 0.5) * 0.12);
    n = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
    l.c = mix(l.c, g, a);
    l.n = mix(l.n, n, a);
    l.ao = mix(l.ao, 1.0, a);
    l.a = max(l.a, a);
  }
  // A stalk from a to b, thinning.
  void stick(inout L l, vec2 p, vec2 a, vec2 b, float w0, float w1, vec3 col) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    vec2 d = p - a - ab * t;
    float w = mix(w0, w1, t);
    float e = w - length(d);
    float k = smoothstep(-uPx, uPx, e);
    if (k <= 0.0) return;
    vec2 n = normalize(d + 1e-5) * smoothstep(0.0, w, length(d));
    l.c = mix(l.c, col * (0.7 + 0.5 * sat(e / w)), k);
    l.n = mix(l.n, n, k);
    l.ao = mix(l.ao, 1.0, k);
    l.a = max(l.a, k);
  }
  void needle(inout L l, vec2 p, vec2 a, float turn, float len, float w, vec3 col, float own) {
    vec2 q = p - a;
    if (dot(q, q) > len * len * 1.1) return;
    vec2 way = vec2(cos(turn), sin(turn));
    float t = dot(q, way) / len;
    if (t < 0.0 || t > 1.0) return;
    float v = dot(q, vec2(-way.y, way.x)) - (own - 0.5) * 0.12 * len * t * t;
    float e = w * (1.0 - t * t * 0.6) - abs(v);
    l.ao *= 1.0 - 0.2 * smoothstep(-0.008, 0.0, e);
    float k = smoothstep(-uPx * 0.8, uPx * 0.8, e);
    if (k <= 0.0) return;
    l.c = mix(l.c, col * (0.7 + 0.6 * fract(own * 7.7)) * (0.8 + 0.4 * t), k);
    l.n = mix(l.n, vec2(-way.y, way.x) * (v / w) * 0.8 + (fract(own * 31.0) - 0.5) * 0.6, k);
    l.ao = mix(l.ao, 1.0, k);
    l.a = max(l.a, k);
  }
  const vec3 BARK = vec3(0.075, 0.052, 0.034);
`;

// Each twig grows up the picture from the middle of its foot. under: the
// colour behind it all, that shows as a leaf's edge from far off.
const LIST = {
  oak: { under: 0x4c6528, glsl: `
    float seed = 3.0;
    vec3 g = hex(0x55752c);
    for (int pass = 0; pass < 2; pass++) {
      if (pass == 1) stick(l, p, vec2(0.5, 0.0), vec2(0.5, 0.66), 0.011, 0.005, BARK);
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        vec2 r = hash22(vec2(fi + 20.0 * float(pass), seed));
        float sd = (i & 1) == 0 ? 1.0 : -1.0;
        float h = 0.16 + 0.6 * fi / 8.0;
        vec2 from = vec2(0.5, h * 0.72);
        vec2 tip = vec2(0.5 + sd * (0.27 - 0.2 * h * h) * (0.6 + 0.6 * r.x), h + 0.05 * (r.y - 0.5));
        if (i == 8) tip = vec2(0.5, 0.74);
        if (pass == 1) stick(l, p, from, tip, 0.006, 0.0035, BARK);
        vec2 way = tip - from;
        float turn = atan(way.y, way.x);
        for (int j = 0; j < 6; j++) {
          vec2 q = hash22(vec2(fi * 7.0 + float(j) + 90.0 * float(pass), seed + 3.0));
          leaf(l, p, tip - way * 0.12 * q.x, turn + (float(j) - 2.5) * 0.72 + (q.x - 0.5) * 0.7, 0.15 + 0.06 * q.y, 0.29, 1, g * (0.74 + 0.26 * float(pass)), q.x);
        }
      }
    }` },
  birch: { under: 0x6d8a3a, glsl: `
    vec3 g = hex(0x7d9b41);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 5.0));
      vec2 a = vec2(0.5, 0.02 + 0.1 * fi);
      vec2 b = vec2(0.5 + (fi - 2.0) * 0.16 + (r.x - 0.5) * 0.12, 0.62 + 0.34 * r.y - abs(fi - 2.0) * 0.06);
      stick(l, p, a, b, 0.004, 0.0018, BARK * 1.3);
      vec2 way = b - a;
      float turn = atan(way.y, way.x);
      for (int j = 0; j < 17; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 31.0, 8.0));
        float t = 0.1 + 0.92 * float(j) / 16.0;
        float sd = (j & 1) == 0 ? 1.0 : -1.0;
        leaf(l, p, a + way * t + (q - 0.5) * 0.03, turn + sd * (0.75 + 0.7 * q.x), 0.075 + 0.04 * q.y, 0.4, 2, g, q.x);
      }
    }` },
  pine: { under: 0x3c5630, glsl: `
    vec3 g = hex(0x4a6b3a);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 2.0));
      vec2 a = vec2(0.5, 0.04 + 0.07 * fi);
      vec2 b = i == 3 ? vec2(0.5, 0.72) : vec2(0.5 + (fi - 1.0) * 0.27, 0.5 + 0.12 * r.x);
      vec2 way = b - a;
      float turn = atan(way.y, way.x);
      for (int j = 0; j < 58; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 61.0, 4.0));
        float t = 0.34 + 0.68 * float(j) / 57.0;
        needle(l, p, a + way * t, turn + (q.x - 0.5) * 2.5 * (1.15 - 0.45 * t), 0.17 + 0.09 * q.y, 0.0034, g * (0.62 + 0.38 * t), q.x);
      }
      stick(l, p, a, a + way * 0.9, 0.009, 0.005, BARK * 1.4);
      for (int j = 0; j < 14; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 17.0, 14.0));
        needle(l, p, a + way * (0.66 + 0.36 * q.y), turn + (q.x - 0.5) * 1.5, 0.15 + 0.08 * q.y, 0.0034, g * 1.12, q.x);
      }
    }` },
  // Fruit trees, garden trees: broad oval leaves.
  broad: { under: 0x4a6b2c, glsl: `
    vec3 g = hex(0x55802f);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 15.0));
      float sd = (i & 1) == 0 ? 1.0 : -1.0;
      vec2 a = vec2(0.5, 0.06 + 0.09 * fi);
      vec2 b = i == 5 ? vec2(0.5, 0.86) : vec2(0.5 + sd * (0.36 - 0.03 * fi) * (0.8 + 0.3 * r.x), 0.3 + 0.12 * fi + 0.06 * r.y);
      stick(l, p, a, b, 0.006, 0.003, BARK);
      vec2 way = b - a;
      float turn = atan(way.y, way.x);
      for (int j = 0; j < 11; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 23.0, 18.0));
        float t = 0.16 + 0.9 * float(j) / 10.0;
        float s2 = (j & 1) == 0 ? 1.0 : -1.0;
        leaf(l, p, a + way * t, turn + s2 * (0.65 + 0.75 * q.x) * (1.0 - 0.6 * step(9.5, float(j))), 0.125 + 0.05 * q.y, 0.29, 0, g, q.x);
      }
    }` },
  // Katsura: round heart-shaped leaves in pairs.
  heart: { under: 0xc08a3a, glsl: `
    vec3 g = hex(0xc9913c);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 25.0));
      vec2 a = vec2(0.5, 0.03 + 0.1 * fi);
      vec2 b = vec2(0.5 + (fi - 2.0) * 0.17, 0.7 + 0.22 * r.y - abs(fi - 2.0) * 0.08);
      stick(l, p, a, b, 0.005, 0.0025, BARK);
      vec2 way = b - a;
      float turn = atan(way.y, way.x);
      for (int j = 0; j < 12; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 13.0, 28.0));
        float t = 0.2 + 0.8 * floor(float(j) * 0.5) / 5.0;
        float s2 = (j & 1) == 0 ? 1.0 : -1.0;
        leaf(l, p, a + way * t, turn + s2 * (0.9 + 0.4 * q.x), 0.1 + 0.035 * q.y, 0.46, 4, mix(g, hex(0xd8ac52), q.y), q.x * 0.9);
      }
    }` },
  // A bush's: small leaves, close together.
  bush: { under: 0x47602c, glsl: `
    vec3 g = hex(0x5a7a35);
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 35.0));
      vec2 a = vec2(0.5, 0.02 + 0.045 * fi);
      vec2 b = vec2(0.5 + (r.x - 0.5) * 0.86, 0.42 + 0.5 * r.y);
      stick(l, p, a, b, 0.005, 0.002, BARK);
      vec2 way = b - a;
      float turn = atan(way.y, way.x);
      for (int j = 0; j < 13; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 19.0, 38.0));
        float t = 0.24 + 0.8 * float(j) / 12.0;
        float s2 = (j & 1) == 0 ? 1.0 : -1.0;
        leaf(l, p, a + way * t, turn + s2 * (0.5 + 0.9 * q.x), 0.066 + 0.03 * q.y, 0.34, 0, g, q.x);
      }
    }` },
  // A fern's frond, from its foot to its tip.
  fern: { under: 0x55792f, glsl: `
    vec3 g = hex(0x628a36);
    for (int j = 0; j < 27; j++) {
      float t = float(j) / 26.0;
      float h = 0.07 + 0.9 * t;
      float len = 0.47 * pow(sin(3.14159 * pow(t * 0.97 + 0.02, 0.6)), 0.85);
      for (int s = 0; s < 2; s++) {
        float sd = s == 0 ? 1.0 : -1.0;
        float own = hash12(vec2(float(j), float(s) + 3.0));
        float turn = 1.5708 - sd * (1.32 - 0.42 * t + (own - 0.5) * 0.12);
        leaf(l, p, vec2(0.5, h), turn, len * (0.94 + 0.1 * own), 0.135 + 0.05 * (1.0 - t), 5, g * (0.84 + 0.3 * t), own * 0.9);
      }
    }
    stick(l, p, vec2(0.5, 0.0), vec2(0.5, 0.97), 0.008, 0.002, hex(0x7a7a38));` },
  // Herbs of the meadow: clover, plantain, a rosette seen from above.
  herb: { under: 0x4d6e2c, glsl: `
    vec3 g = hex(0x5f8636);
    for (int j = 0; j < 26; j++) {
      vec2 q = hash22(vec2(float(j), 48.0));
      float turn = float(j) * 2.39996;
      float len = 0.44 - 0.011 * float(j);
      leaf(l, p, vec2(0.5) + vec2(cos(turn), sin(turn)) * 0.02, turn + (q.x - 0.5) * 0.4, len * (0.8 + 0.3 * q.y), 0.17, 0, g * (0.72 + 0.012 * float(j)), q.x);
    }` },
  // Vines and brambles: three-cornered leaves along a stem.
  vine: { under: 0x496230, glsl: `
    vec3 g = hex(0x557536);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 r = hash22(vec2(fi, 55.0));
      vec2 a = vec2(0.14 + 0.24 * fi, 0.0);
      vec2 b = vec2(0.14 + 0.24 * fi + (r.x - 0.5) * 0.22, 0.98);
      stick(l, p, a, b, 0.006, 0.004, BARK * vec3(1.6, 1.2, 1.0));
      for (int j = 0; j < 15; j++) {
        vec2 q = hash22(vec2(float(j) + fi * 21.0, 58.0));
        float t = float(j) / 14.0;
        float s2 = (j & 1) == 0 ? 1.0 : -1.0;
        leaf(l, p, mix(a, b, t), 1.5708 + s2 * (0.9 + 0.6 * q.x), 0.11 + 0.04 * q.y, 0.36, 2, g, q.x);
      }
    }` },
  // A single long leaf that fills the picture: palms' leaflets, reeds,
  // maize. (Cut out by its shape itself, not by this.)
  blade: { under: 0x7a9a48, solid: true, glsl: `
    float x = abs(p.x - 0.5) * 2.0;
    float v = 0.0;
    for (int i = 0; i < 3; i++) v += gnoise(vec2(p.x * 14.0 * exp2(float(i)), p.y * 2.0), vec2(14.0 * exp2(float(i)), 2.0)) / exp2(float(i));
    l.c = vec3(0.5) * (0.86 + 0.22 * v) * (1.0 + 0.5 * smoothstep(0.1, 0.03, x));
    l.n = vec2(sign(p.x - 0.5) * 0.25 * smoothstep(0.0, 0.12, x), 0.0) + vec2(v * 0.3, 0.0);
    l.a = 1.0;
    l.ao = 1.0;` },
  // Petals: the same, finer.
  petal: { under: 0x808080, solid: true, glsl: `
    float v = 0.0;
    for (int i = 0; i < 3; i++) v += gnoise(vec2(p.x * 22.0 * exp2(float(i)), p.y * 2.0), vec2(22.0 * exp2(float(i)), 2.0)) / exp2(float(i));
    l.c = vec3(0.5) * (0.94 + 0.12 * v);
    l.n = vec2(v * 0.35, 0.0);
    l.a = 1.0;
    l.ao = 1.0;` },
};

export const LEAF = Object.fromEntries(Object.keys(LIST).map((k, i) => [k, i]));

const PAINT = (r) => /* glsl */ `
  varying vec2 vUv;
  layout(location = 0) out vec4 outA;
  layout(location = 1) out vec4 outB;
  ${KIT}
  void main() {
    vec2 p = vUv;
    L l = L(hex(0x${r.under.toString(16).padStart(6, '0')}), 0.0, vec2(0.0), 1.0);
    vec3 under = l.c;
    { ${r.glsl} }
    vec3 c = max(mix(under, l.c, smoothstep(0.0, 0.5, l.a)), 0.0);
    outA = vec4(mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), l.a);
    vec2 n = l.n / sqrt(1.0 + dot(l.n, l.n));
    outB = vec4(n * 0.5 + 0.5, l.ao, 1.0);
  }
`;
const COPY = 'varying vec2 vUv; uniform sampler2D tA; void main() { gl_FragColor = texture2D(tA, vUv); }';

export function leafPictures(gl, size) {
  const list = Object.values(LIST);
  const make = () => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, list.length, { depthBuffer: false });
    Object.assign(t.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false, anisotropy: 4 });
    return t;
  };
  const colour = make();
  const relief = make();
  later(() => {
    const draft = new THREE.WebGLRenderTarget(size, size, { count: 2, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const copy = brush(COPY, { tA: { value: null } });
    list.forEach((r, i) => {
      const b = brush(PAINT(r), { uPx: { value: 0.75 / size } }, { glslVersion: THREE.GLSL3 });
      paint(gl, b, draft);
      b.dispose();
      colour.texture.generateMipmaps = relief.texture.generateMipmaps = i === list.length - 1;
      copy.uniforms.tA.value = draft.textures[0];
      paint(gl, copy, colour, { layer: i });
      copy.uniforms.tA.value = draft.textures[1];
      paint(gl, copy, relief, { layer: i });
    });
    copy.dispose();
    draft.dispose();
  });
  return {
    size,
    colour: colour.texture,
    relief: relief.texture,
    dispose() {
      colour.dispose();
      relief.dispose();
    },
  };
}

// ---------------------------------------------------------------- the wind

// What grows leans and shivers in the wind. aSway: how far it gives (blocks,
// in a stiff breeze), how it keeps time with the rest of its plant, and how
// much it flutters on its own.
export const SWAY = {
  uniforms: { uWindy: life.uWindy, tGust: { value: null } },
  pars: /* glsl */ `
    attribute vec3 aSway;
    uniform vec4 uWindy;
    uniform sampler2D tGust;
    vec3 swayed(vec3 p, vec3 sway) {
      #ifdef USE_INSTANCING
        vec3 root = instanceMatrix[3].xyz;
      #else
        vec3 root = p;
      #endif
      float t = uWindy.w;
      float gust = textureLod(tGust, root.xz / 47.0 - uWindy.xy * t * 0.045 * (0.6 + 0.4 * uWindy.z), 0.0).g * 1.6 - 0.35;
      float ph = sway.y * 6.2831853 + dot(root.xz, vec2(0.37, 0.53));
      float lean = (0.35 + max(gust, 0.0) + 0.22 * sin(t * 1.25 + ph) + 0.1 * sin(t * 2.7 + ph * 1.7)) * uWindy.z;
      vec3 off = vec3(uWindy.x, -0.12 * lean, uWindy.y) * lean * sway.x;
      float f = sway.z * uWindy.z * (0.5 + max(gust, 0.0));
      off += vec3(sin(t * 6.1 + ph * 3.0 + p.y * 4.0), sin(t * 7.3 + ph * 5.0 + p.x * 4.0), cos(t * 5.3 + ph * 4.0 + p.z * 4.0)) * f * 0.045;
      #ifdef USE_INSTANCING
        mat3 m = mat3(instanceMatrix);
        off = (off * m) / dot(m[0], m[0]);
      #endif
      return off;
    }
  `,
  vert: 'transformed += swayed(transformed, aSway);',
};

const LEAF_VERT = /* glsl */ `
  attribute vec3 aLeaf;
  attribute vec4 aTint;
  varying vec3 vLeaf;
  varying vec4 vLeafTint;
`;
const LEAF_FRAG = /* glsl */ `
  ${SURFACE_GLSL}
  uniform sampler2DArray tLeaf;
  uniform sampler2DArray tLeafRelief;
  varying vec3 vLeaf;
  varying vec4 vLeafTint;
  vec4 lRelief;
  float leafAlpha(float a) {
    // (Far off, its picture blurs and would thin away: kept as thick.)
    vec2 s = vec2(textureSize(tLeaf, 0).xy);
    vec2 dx = dFdx(vLeaf.xy) * s;
    vec2 dy = dFdy(vLeaf.xy) * s;
    float lod = 0.25 * log2(dot(dx, dx) * dot(dy, dy));
    a *= 1.0 + max(lod, 0.0) * 0.22;
    // (A spray seen from its edge is a comb of streaks: it is let go, but
    // for blades, which are as narrow as that.)
    if (vLeaf.z == ${LEAF.blade}.0) return a;
    vec3 flat_ = cross(dFdx(vViewPosition), dFdy(vViewPosition));
    return a * smoothstep(0.1, 0.46, abs(dot(normalize(flat_ + 1e-9), normalize(vViewPosition))));
  }
`;

// The leaves' material. Each corner has its picture (aLeaf: u, v, which),
// its tint (aTint: a colour, and how deep in the crown's shade it is).
export function leafMaterial(pictures) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42 });
  solidEdges(m);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SWAY.uniforms, { tLeaf: { value: pictures.colour }, tLeafRelief: { value: pictures.relief } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SWAY.pars}\n${LEAF_VERT}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY.vert}\nvLeaf = aLeaf;\nvLeafTint = aTint;\n#ifdef USE_INSTANCING_COLOR\nvLeafTint.rgb *= instanceColor.rgb;\n#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LEAF_FRAG}`)
      .replace('#include <map_fragment>', `
        vec4 lColour = texture(tLeaf, vLeaf);
        lRelief = texture(tLeafRelief, vLeaf);
        diffuseColor = vec4(fromS(lColour.rgb) * fromS(vLeafTint.rgb) * 2.0, leafAlpha(lColour.a));`)
      .replace('#include <color_fragment>', '')
      // (Lit the same from either side: a leaf's own light comes through it.)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;\nfloat faceDirection = 1.0;')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 px = dFdx(-vViewPosition);
          vec3 py = dFdy(-vViewPosition);
          vec2 tx = dFdx(vLeaf.xy);
          vec2 ty = dFdy(vLeaf.xy);
          vec3 flat_ = cross(px, py);
          vec3 cx = cross(py, flat_);
          vec3 cy = cross(flat_, px);
          vec3 T = cx * tx.x + cy * ty.x;
          vec3 Bt = cx * tx.y + cy * ty.y;
          float big = max(dot(T, T), dot(Bt, Bt));
          vec2 r = lRelief.xy * 2.0 - 1.0;
          if (big > 0.0) normal = normalize(normal + (T * r.x + Bt * r.y) / sqrt(big) * 0.85);
        }`)
      .replace('#include <aomap_fragment>', `
        {
          float shade = vLeafTint.a * (0.35 + 0.65 * lRelief.b);
          reflectedLight.indirectDiffuse *= shade;
          reflectedLight.indirectSpecular *= shade * shade;
          reflectedLight.directDiffuse *= mix(1.0, shade, 0.55);
          reflectedLight.directSpecular *= shade;
        }`);
  };
  m.customProgramCacheKey = () => 'life leaf';
  living(m, { defines: { LIFE_THIN: 1 } });
  return m;
}

// What throws the shadows of leaves (and of what sways with them).
export function swayDepth(pictures, { cut = true } = {}) {
  // (alphaTest: as three sets it for what is as softly cut out as leaves
  // are, so that it is one program from the start.)
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: cut ? 0.5 : 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SWAY.uniforms, { tLeaf: { value: pictures?.colour ?? null } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SWAY.pars}\nattribute vec3 aLeaf;\nvarying vec3 vLeaf;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY.vert}\n${cut ? 'vLeaf = aLeaf;' : ''}`);
    if (!cut) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray tLeaf;\nvarying vec3 vLeaf;')
      .replace('#include <map_fragment>', 'if (texture(tLeaf, vLeaf).a < 0.36) discard;');
  };
  m.customProgramCacheKey = () => `sway depth ${cut}`;
  return m;
}
