// What everything on a Real Island is made of (render/life/): grass, sand,
// rock, brick, wood, cloth — every surface painted by the GPU once, from
// formulas, as a photograph of the real thing would be: its colour, how high
// each point of it stands, which way it faces, how rough it is and how deep
// in shade. Each set is a stack of pictures (a texture array) that repeat
// without a seam, a layer to a surface.
import * as THREE from '../../../vendor/three.module.js';
import { brush, later, NOISE_GLSL, paint, rehearsing } from './paint.js';

// What a recipe may use: strokes and stones scattered over the picture.
const KIT = /* glsl */ `
  ${NOISE_GLSL}
  struct M { vec3 c; float h; float r; float m; };
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  vec3 hex(int v) {
    vec3 s = vec3(float((v >> 16) & 255), float((v >> 8) & 255), float(v & 255)) / 255.0;
    return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  }
  vec3 tone(vec3 a, vec3 b, vec3 c, float t) { return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); }
  float fb(vec2 uv, float n, int o) { return fbm(uv, n, o) * 0.5 + 0.5; }
  mat2 rot(float a) { float s = sin(a); float c = cos(a); return mat2(c, -s, s, c); }
  // Long thin things lying about (blades, straw, twigs, needles), n cells
  // across, one or two in each: x: how high here (0: none), y: a number of its
  // own, z: along it (-1 to 1), w: across it.
  vec4 strokes(vec2 uv, float n, float len, float wide, float bend, float seed) {
    vec2 p = uv * n;
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec4 best = vec4(0.0);
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 id = mod(i + g, n) + seed;
      vec2 r1 = hash22(id);
      vec2 r2 = hash22(id + 71.7);
      vec2 d = rot(r1.x * 6.2831853) * (f - g - r2);
      float t = d.x / (len * (0.6 + 0.4 * r1.y));
      if (abs(t) > 1.0) continue;
      float w = wide * (1.0 - t * t * 0.7);
      float a = (d.y - bend * (r2.x - 0.5) * (1.0 - t * t)) / w;
      if (abs(a) > 1.0) continue;
      float z = r1.y * 0.65 + 0.35 * sqrt(1.0 - a * a);
      if (z > best.x) best = vec4(z, r2.y, t, a);
    }
    return best;
  }
  // Rounded stones packed side by side: x: how high, y: a number of its
  // own, z: how near its edge (0 at the edge).
  vec3 stones(vec2 uv, float n, float jitter, float seed) {
    vec2 p = uv * n;
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d1 = 9.0;
    float d2 = 9.0;
    vec2 id = vec2(0.0);
    vec2 to = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = mod(i + g, n) + seed;
      vec2 r = g + 0.5 + (hash22(c) - 0.5) * jitter - f;
      float s = 0.8 + 0.4 * hash12(c + 3.3);
      float d = length(rot(hash12(c + 9.1) * 6.28) * r * vec2(1.0, 1.35)) * s;
      if (d < d1) { d2 = d1; d1 = d; id = c; to = r; } else if (d < d2) d2 = d;
    }
    // (Worn round: an egg's shape where there is room, flatter where they
    // press on one another.)
    float e = sat((d2 - d1) * 1.5);
    float egg = sat(1.0 - pow(d1 / (0.5 + 0.16 * hash12(id + 5.1)), 2.4));
    float k = min(e * 1.3, egg);
    return vec3(sqrt(sat(1.0 - pow(1.0 - sat(k * 1.15), 2.2))), hash12(id + 0.7), k);
  }
  // Broken stone: flat faces every way, each tilted its own way; x: how
  // high, y: a number of the face's own, z: how far from the break beside it.
  vec3 facets(vec2 uv, float n, float tilt, float seed) {
    vec2 p = uv * n;
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d1 = 9.0;
    float d2 = 9.0;
    vec2 id = vec2(0.0);
    vec2 to = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = mod(i + g, n) + seed;
      vec2 r = g + hash22(c) - f;
      float d = max(abs(dot(r, vec2(0.92, 0.39))), abs(dot(r, vec2(-0.39, 0.92)))) * 0.55 + length(r) * 0.45;
      if (d < d1) { d2 = d1; d1 = d; id = c; to = r; } else if (d < d2) d2 = d;
    }
    vec2 g = hash22(id + 4.4) - 0.5;
    return vec3(0.5 + dot(to, g) * tilt + (hash12(id + 1.9) - 0.5) * 0.45, hash12(id + 0.7), d2 - d1);
  }
`;

const PAINT = (recipes, more) => /* glsl */ `
  varying vec2 vUv;
  layout(location = 0) out vec4 outA;
  layout(location = 1) out vec4 outB;
  uniform int uLayer;
  ${KIT}
  ${more}
  ${recipes.map((r, i) => `M paint${i}(vec2 uv) { ${r} }`).join('\n')}
  void main() {
    M m;
    ${recipes.map((r, i) => `${i ? 'else ' : ''}if (uLayer == ${i}) m = paint${i}(vUv);`).join('\n    ')}
    outA = vec4(max(m.c, 0.0), m.h);
    outB = vec4(m.r, m.m, 0.0, 1.0);
  }
`;

// The colour and the height, as they are.
const COLOUR = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tA;
  void main() {
    vec4 a = texture2D(tA, vUv);
    gl_FragColor = vec4(mix(12.92 * a.rgb, 1.055 * pow(a.rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a.rgb)), a.a);
  }
`;
// Which way it faces, from the heights beside it; how rough; and how much
// shade it lies in, from the heights round about.
const RELIEF = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tA;
  uniform sampler2D tB;
  uniform float uDeep;
  uniform vec2 uTexel;
  float H(vec2 o) { return texture2D(tA, vUv + o * uTexel).a; }
  void main() {
    float dx = (H(vec2(1, 0)) - H(vec2(-1, 0))) * 0.5 + (H(vec2(1, 1)) - H(vec2(-1, 1)) + H(vec2(1, -1)) - H(vec2(-1, -1))) * 0.125;
    float dy = (H(vec2(0, 1)) - H(vec2(0, -1))) * 0.5 + (H(vec2(1, 1)) - H(vec2(1, -1)) + H(vec2(-1, 1)) - H(vec2(-1, -1))) * 0.125;
    vec3 n = normalize(vec3(-vec2(dx, dy) * 0.66 * uDeep / uTexel, 1.0));
    float h = H(vec2(0.0));
    float shade = 0.0;
    for (int i = 0; i < 24; i++) {
      float r = sqrt((float(i) + 0.5) / 24.0) * 0.03 / uTexel.x;
      float a = float(i) * 2.39996;
      shade += max(0.0, H(vec2(cos(a), sin(a)) * r) - h - r * uTexel.x * 1.5);
    }
    float ao = 1.0 / (1.0 + shade / 24.0 * uDeep * 90.0);
    vec4 b = texture2D(tB, vUv);
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, b.r, b.g > 0.5 ? 0.5 + ao * 0.5 : ao * 0.498);
  }
`;

// A stack of surfaces painted from recipes ({ glsl, deep: how high its
// highest point stands, as a share of its width }), size pixels across; more:
// GLSL they all use.
export function surfaces(gl, recipes, size, more = '') {
  const make = (srgb) => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, recipes.length, { depthBuffer: false });
    Object.assign(t.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, anisotropy: 8 });
    t.srgb = srgb;
    return t;
  };
  const colour = make(true);
  const relief = make(false);
  later(() => {
    const draft = new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
    for (const t of draft.textures) Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    // (A few recipes to a program: one with them all would take long to make.)
    const PACK = 3;
    const col = brush(COLOUR, { tA: { value: draft.textures[0] } });
    const rel = brush(RELIEF, { tA: { value: draft.textures[0] }, tB: { value: draft.textures[1] }, uDeep: { value: 1 }, uTexel: { value: new THREE.Vector2(1 / size, 1 / size) } });
    for (let p = 0; p < recipes.length; p += PACK) {
      const pack = recipes.slice(p, p + PACK);
      const b = brush(PAINT(pack.map((r) => r.glsl), more), { uLayer: { value: 0 } }, { glslVersion: THREE.GLSL3 });
      pack.forEach((r, i) => {
        const layer = p + i;
        const last = layer === recipes.length - 1;
        b.uniforms.uLayer.value = i;
        paint(gl, b, draft);
        rel.uniforms.uDeep.value = r.deep ?? 0.02;
        colour.texture.generateMipmaps = relief.texture.generateMipmaps = last;
        paint(gl, col, colour, { layer });
        paint(gl, rel, relief, { layer });
      });
      b.dispose();
    }
    col.dispose();
    rel.dispose();
    draft.dispose();
  });
  return {
    colour: colour.texture,
    relief: relief.texture,
    dispose() {
      colour.dispose();
      relief.dispose();
    },
  };
}

// In a shader: a layer's colour (linear) and height, and its relief.
export const SURFACE_GLSL = /* glsl */ `
  precision highp sampler2DArray;
  vec3 fromS(vec3 s) { return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s)); }
`;

// ---------------------------------------------------------------- the ground

export const GROUND = ['turf', 'dirt', 'sand', 'rock', 'pebbles', 'snow', 'litter', 'tilled'];
const GROUND_RECIPES = [
  // Turf: blades of grass lying every way over one another, clover and a
  // little thatch between them.
  { deep: 0.022, glsl: `
    M m;
    float damp = fb(uv, 5.0, 4);
    m.c = mix(hex(0x3a3420), hex(0x2c2c16), damp);
    m.h = 0.12 * fb(uv + 0.3, 24.0, 3);
    m.r = 0.95;
    m.m = 0.0;
    for (int k = 0; k < 5; k++) {
      float n = 26.0 + float(k) * 7.0;
      vec4 s = strokes(uv, n, 1.9, 0.075 + 0.012 * float(k), 0.8, float(k) * 13.0);
      if (s.x > 0.0) {
        float z = 0.14 + float(k) * 0.12 + s.x * 0.3;
        if (z > m.h) {
          m.h = z;
          vec3 g = tone(hex(0x465a26), hex(0x67803a), hex(0x8c9c52), s.y);
          if (hash12(vec2(s.y * 91.0, float(k))) > 0.9) g = tone(hex(0x8f8450), hex(0xb0a06a), hex(0x6e6236), s.y);
          m.c = g * (0.5 + 0.12 * float(k) + 0.3 * s.x) * (0.86 + 0.2 * s.z);
          m.r = 0.74;
        }
      }
    }
    return m;` },
  // Bare earth, trodden: crumbs and clods, small stones pressed into it.
  { deep: 0.035, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 16.0, 3), fbm(uv + 0.4, 16.0, 3)) * 0.02;
    float big = fb(uv, 4.0, 6);
    float fine = fb(uv + 0.37, 34.0, 5);
    vec3 crumbs = stones(q, 58.0, 1.0, 3.0);
    vec3 clods = stones(q + 0.3, 24.0, 1.0, 11.0);
    float loose = smoothstep(0.42, 0.62, fb(uv + 0.83, 5.0, 4));
    m.h = 0.22 + big * 0.36 + fine * 0.2 + loose * (crumbs.x * 0.12 * step(0.45, crumbs.y) + clods.x * 0.2 * step(0.66, clods.y));
    m.c = tone(hex(0x4a3c2e), hex(0x6e5a45), hex(0x937b60), sat(big * 0.55 + fine * 0.65 - 0.1 + loose * (clods.x * 0.12)));
    m.c *= 0.74 + 0.4 * fine;
    m.r = 0.94;
    m.m = 0.0;
    for (int k = 0; k < 2; k++) {
      vec3 st = stones(uv + 0.21 + float(k) * 0.3, k == 0 ? 44.0 : 23.0, 1.0, 29.0 + float(k));
      float there = step(k == 0 ? 0.8 : 0.9, st.y) * smoothstep(0.06, 0.2, st.z);
      if (there <= 0.0) continue;
      vec3 g = tone(hex(0x776b5b), hex(0x9a8c77), hex(0x57504a), fract(st.y * 37.0));
      m.c = mix(m.c, g * (0.8 + 0.3 * fine) * (0.7 + 0.3 * st.x), there);
      m.h = mix(m.h, 0.44 + st.x * 0.3, there);
      m.r = mix(m.r, 0.8, there);
    }
    return m;` },
  // Beach sand: grains of every colour, ripples the wind has left, a few
  // bits of shell.
  { deep: 0.018, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 3.0, 3), fbm(uv + 0.5, 3.0, 3)) * 0.035;
    float w = sin((q.y * 11.0 + q.x * 2.0) * 6.2831853) * 0.5 + 0.5;
    w = pow(w, 1.6) * smoothstep(0.2, 0.7, fb(uv + 0.71, 3.0, 3));
    float fine = fb(uv, 90.0, 3);
    float grain_ = hash12(floor(uv * 640.0));
    float big = fb(uv + 0.13, 4.0, 5);
    m.h = 0.25 + w * 0.42 + big * 0.22 + fine * 0.09;
    m.c = tone(hex(0xc7a779), hex(0xdcc196), hex(0xeddcba), sat(big * 0.55 + fine * 0.35 + w * 0.12));
    m.c *= 0.9 + 0.18 * grain_;
    m.c = mix(m.c, m.c * hex(0xb39a80) * 1.7, step(0.93, grain_) * 0.6);
    m.r = 0.93;
    m.m = 0.0;
    vec3 st = stones(uv + 0.4, 26.0, 1.0, 5.0);
    float there = step(0.965, st.y) * smoothstep(0.45, 0.6, st.z);
    m.c = mix(m.c, tone(hex(0xf2eadb), hex(0xd9b9a4), hex(0xa3988c), fract(st.y * 77.0)), there);
    m.h += there * st.x * 0.25;
    m.r = mix(m.r, 0.55, there);
    return m;` },
  // Basalt, as cliffs by the sea are: broken into faces and ledges, pitted
  // with little holes, cracked here and there, lichen on it.
  { deep: 0.15, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 6.0, 4), fbm(uv + 0.31, 6.0, 4)) * 0.03;
    vec3 a = facets(q, 4.0, 2.6, 0.0);
    vec3 b = facets(q + 0.17, 9.0, 2.4, 40.0);
    vec3 c = facets(q + fbm(uv + 0.6, 20.0, 3) * 0.01, 22.0, 1.3, 90.0);
    float big = fb(uv, 4.0, 6);
    float rough = ridged(uv + 0.23, 14.0, 6);
    float fine = fb(uv + 0.77, 64.0, 4);
    float lines = smoothstep(0.32, 0.6, fb(uv + 0.05, 5.0, 3));
    float crack = max((1.0 - smoothstep(0.0, 0.04, a.z)) * smoothstep(0.35, 0.55, fb(uv + 0.62, 4.0, 3)), (1.0 - smoothstep(0.0, 0.03, b.z)) * lines * 0.5);
    m.h = 0.5 + (a.x - 0.5) * 0.4 + (b.x - 0.5) * 0.24 + (c.x - 0.5) * 0.1 + (big - 0.5) * 0.24 + (rough - 0.5) * 0.18 + (fine - 0.5) * 0.09;
    m.h -= crack * 0.08;
    vec3 pores = worley(uv, 84.0, 1.0);
    float pit = smoothstep(0.32, 0.14, pores.x) * step(0.55, pores.z) * smoothstep(0.42, 0.62, fb(uv + 0.45, 6.0, 3));
    m.h -= pit * 0.025;
    float up = sat((m.h - 0.25) * 1.7);
    m.c = tone(hex(0x3d3a36), hex(0x625d56), hex(0x8b8377), sat(up * 0.62 + fine * 0.42 - 0.12 + (b.y - 0.5) * 0.16 + (a.y - 0.5) * 0.12));
    m.c = mix(m.c, m.c * vec3(1.22, 0.98, 0.74), smoothstep(0.48, 0.78, fb(uv + 0.9, 7.0, 5)) * 0.65);
    m.c *= (1.0 - crack * 0.4) * (1.0 - pit * 0.45);
    m.r = 0.88 - 0.12 * fine;
    m.m = 0.0;
    // Lichen: pale grey-green crusts, a few of them ochre.
    float l = smoothstep(0.57, 0.66, fb(uv + 0.55, 11.0, 6)) * smoothstep(0.3, 0.6, m.h) * smoothstep(0.35, 0.6, fb(uv + 0.72, 4.0, 3));
    vec3 crust = mix(hex(0xa3a48f), hex(0xb79f5c), step(0.62, fb(uv + 0.15, 5.0, 2)));
    m.c = mix(m.c, crust * (0.62 + 0.55 * fine), l * 0.6);
    return m;` },
  // Shingle: stones worn round by the sea, big ones and small ones.
  { deep: 0.06, glsl: `
    M m;
    float fine = fb(uv, 70.0, 3);
    m.c = tone(hex(0x5e5140), hex(0x7f6e58), hex(0x9d8b72), fine);
    m.h = 0.1 * fine;
    m.r = 0.93;
    m.m = 0.0;
    for (int k = 0; k < 3; k++) {
      float n = k == 0 ? 34.0 : k == 1 ? 21.0 : 11.0;
      vec3 s = stones(uv + float(k) * 0.37, n, 1.0, float(k) * 19.0);
      float there = smoothstep(0.03, 0.12, s.z) * (k == 0 ? 1.0 : step(k == 1 ? 0.3 : 0.55, s.y));
      float z = (k == 0 ? 0.16 : k == 1 ? 0.32 : 0.5) * s.x + float(k) * 0.12 + fract(s.y * 13.0) * 0.1;
      if (there > 0.02 && z > m.h) {
        float t = fract(s.y * 57.0);
        vec3 g = t < 0.3 ? hex(0x6f6b65) : t < 0.55 ? hex(0x8f8880) : t < 0.72 ? hex(0x55524f) : t < 0.86 ? hex(0x9c876f) : t < 0.94 ? hex(0xb9b0a1) : hex(0x80685a);
        g *= 0.82 + 0.32 * fb(uv * 1.0 + s.y, 30.0, 4);
        // (A vein through a few of them, speckles on more.)
        g = mix(g, hex(0xcfc8ba), step(0.9, fract(s.y * 7.0)) * smoothstep(0.965, 0.99, 1.0 - abs(fbm(uv + s.y, 5.0, 2))) * 0.8);
        g *= 1.0 - 0.3 * step(0.62, fb(uv + s.y, 90.0, 2)) * step(0.5, fract(s.y * 17.0));
        m.c = mix(m.c, g, there);
        m.h = mix(m.h, z, there);
        m.r = mix(m.r, 0.62, there);
      }
    }
    return m;` },
  // Snow: wind-packed, soft.
  { deep: 0.02, glsl: `
    M m;
    float big = fb(uv, 4.0, 5);
    float fine = fb(uv + 0.5, 80.0, 3);
    m.h = big * 0.8 + fine * 0.1;
    m.c = mix(vec3(0.8, 0.86, 0.94), vec3(0.93, 0.95, 0.97), big * 0.7 + fine * 0.3);
    m.r = 0.62 + 0.2 * fine;
    m.m = 0.0;
    return m;` },
  // The forest floor: last year's leaves and needles, twigs, moss between.
  { deep: 0.035, glsl: `
    M m;
    float big = fb(uv, 5.0, 5);
    float fine = fb(uv + 0.2, 50.0, 4);
    m.c = tone(hex(0x2a2016), hex(0x3d2f1f), hex(0x54432c), sat(big * 0.6 + fine * 0.5));
    m.h = 0.16 * big + 0.08 * fine;
    m.r = 0.95;
    m.m = 0.0;
    float moss = smoothstep(0.54, 0.68, fb(uv + 0.63, 6.0, 5));
    m.c = mix(m.c, tone(hex(0x3b4719), hex(0x566527), hex(0x75803a), fine), moss * 0.85);
    m.h += moss * 0.14 * fine;
    for (int k = 0; k < 4; k++) {
      float n = 12.0 + float(k) * 3.0;
      vec4 s = strokes(uv + fbm(uv, 24.0, 2) * 0.006, n, 0.66, 0.3, 0.3, 31.0 + float(k) * 17.0);
      if (s.x > 0.0 && s.y > 0.3) {
        float z = 0.2 + float(k) * 0.12 + s.x * 0.22;
        if (z > m.h) {
          float t = fract(s.y * 43.0);
          vec3 g = t < 0.35 ? hex(0x6e5236) : t < 0.6 ? hex(0x856843) : t < 0.85 ? hex(0x523c28) : t < 0.96 ? hex(0x9c8052) : hex(0x7a4a2e);
          float vein = 1.0 - smoothstep(0.0, 0.1, abs(s.w)) * 0.22;
          m.c = g * (0.6 + 0.45 * s.x) * (0.75 + 0.35 * vein) * (0.85 + 0.3 * fine);
          m.h = z - abs(s.w) * 0.04;
          m.r = 0.78;
        }
      }
    }
    vec4 t = strokes(uv, 7.0, 1.3, 0.035, 0.5, 201.0);
    if (t.x > 0.0 && t.y > 0.45) { m.c = hex(0x5a4733) * (0.6 + 0.6 * t.x); m.h = 0.78 + t.x * 0.15; m.r = 0.85; }
    vec4 nd = strokes(uv, 40.0, 1.5, 0.05, 0.1, 99.0);
    if (nd.x > 0.0 && m.h < 0.62) { m.c = mix(m.c, hex(0x8a6236) * (0.6 + 0.5 * nd.x), 0.75); m.h += 0.05; }
    return m;` },
  // A tilled field: furrows, a block to a row, crumbly along the top.
  { deep: 0.11, glsl: `
    M m;
    float wob = fbm(uv, 6.0, 3) * 0.02;
    float f = 0.5 + 0.5 * cos((uv.x + wob) * 6.2831853 * 4.0);
    float fine = fb(uv, 42.0, 5);
    vec3 clods = stones(uv + 0.3, 24.0, 1.0, 7.0);
    m.h = 0.12 + pow(f, 0.8) * 0.6 + fine * 0.1 + clods.x * 0.13 * step(0.4, clods.y);
    m.c = tone(hex(0x3a2a1c), hex(0x5b432c), hex(0x7a5d3f), sat(fine * 0.6 + f * 0.35 + (clods.y - 0.5) * 0.25));
    m.r = 0.95;
    m.m = 0.0;
    return m;` },
];

let ground = null;
export function groundSurfaces(gl, size) {
  if (rehearsing()) return surfaces(gl, GROUND_RECIPES, size);
  if (ground?.size === size && ground.gl === gl) return ground;
  ground?.dispose();
  ground = Object.assign(surfaces(gl, GROUND_RECIPES, size), { size, gl });
  return ground;
}

// ---------------------------------------------------------------- noise

// A picture of plain noise, repeating, for what is worked out in a shader:
// four of them, at 4, 8, 16 and 32 across; and bright webs of light, as the
// sun throws through ripples onto the sea bed.
let noise = null;
export function noisePictures(gl) {
  if (noise?.gl === gl && !rehearsing()) return noise;
  const make = (size, frag) => {
    const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
    Object.assign(t.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true });
    later(() => {
      const b = brush(`varying vec2 vUv;\n${NOISE_GLSL}\n${frag}`);
      paint(gl, b, t);
      b.dispose();
    });
    return t;
  };
  const made = {
    gl,
    soft: make(256, 'void main() { gl_FragColor = vec4(fbm(vUv, 4.0, 5), fbm(vUv + 0.3, 8.0, 5), fbm(vUv + 0.6, 16.0, 4), fbm(vUv + 0.9, 32.0, 3)) * 0.5 + 0.5; }').texture,
    web: make(512, `void main() {
      vec2 q = vUv + vec2(fbm(vUv, 5.0, 3), fbm(vUv + 0.4, 5.0, 3)) * 0.05;
      vec3 a = worley(q, 7.0, 0.9);
      vec3 b = worley(q + 0.13, 15.0, 0.9);
      float w = pow(1.0 - clamp((a.y - a.x) * 1.9, 0.0, 1.0), 3.2) + 0.45 * pow(1.0 - clamp((b.y - b.x) * 1.9, 0.0, 1.0), 3.0);
      gl_FragColor = vec4(w, fbm(vUv, 9.0, 5) * 0.5 + 0.5, 0.0, 1.0);
    }`).texture,
  };
  if (!rehearsing()) noise = made;
  return made;
}
