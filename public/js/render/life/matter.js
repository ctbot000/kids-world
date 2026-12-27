// What everything on a Real Island that is not the land or a leaf is made of
// (render/life/): brick and cut stone, planks and polished wood, cloth, wool,
// leather, metal, bark, paper, petals. One stack of pictures (textures.js)
// and one material for all of it: each corner of a shape says which surface
// it has, in what colour, how glossy and how metallic, and whether it glows,
// so a whole room can be drawn in one go.
//
// Most surfaces are painted in neutral greys about one half, to be coloured
// (`tint`) by whatever is made of them; a few (oak planks, red brick) have
// their own colour, and are left as they are by a tint of HALF.
import * as THREE from '../../../vendor/three.module.js';
import { life, living } from './light.js';
import { surfaces, SURFACE_GLSL } from './textures.js';

// A tint that leaves a surface's own colour as it is.
export const HALF = 188;

const KIT = /* glsl */ `
  // Noise drawn out along the picture's height (or its width).
  float drawn(vec2 uv, vec2 n, int o) {
    float s = 0.0;
    float a = 0.5;
    float w = 0.0;
    vec2 f = n;
    for (int i = 0; i < 6; i++) {
      if (i >= o) break;
      s += a * gnoise(uv * f + float(i) * 11.7, f);
      w += a;
      a *= 0.55;
      f *= 2.0;
    }
    return s / w;
  }
  // Plates with gaps between them, n.x across and n.y up: x: how far from the
  // gap, y: a number of its own, zw: where in it.
  vec4 plates(vec2 uv, vec2 n, float jitter, float seed) {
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
      float d = length(r);
      if (d < d1) { d2 = d1; d1 = d; id = c; to = r; } else if (d < d2) d2 = d;
    }
    return vec4(d2 - d1, hash12(id + 0.7), to);
  }
  // Bricks laid in courses, n.x to a course, n.y courses: x: how far in from
  // the mortar, y: a number of its own, zw: where in it (0 to 1).
  vec4 courses(vec2 uv, vec2 n, float joint, float shift, float seed) {
    float row = floor(uv.y * n.y);
    vec2 p = vec2(uv.x * n.x + mod(row, 2.0) * shift, uv.y * n.y);
    vec2 id = vec2(mod(floor(p.x), n.x), row) + seed;
    vec2 f = fract(p);
    vec2 d = min(f, 1.0 - f) / n;
    return vec4(min(d.x, d.y) - joint * 0.5, hash12(id), f);
  }
`;

// Each: how wide its picture is in blocks, how high it stands, and its paint.
const LIST = {
  // Paint, plastic, glaze: smooth, the faintest unevenness.
  plain: { wide: 1, deep: 0.0016, glsl: `
    M m;
    float n = fb(uv, 6.0, 5);
    m.h = 0.5 + 0.5 * fbm(uv, 36.0, 4);
    m.c = vec3(0.5) * (0.97 + 0.06 * n);
    m.r = 0.92 + 0.16 * n;
    m.m = 0.0;
    return m;` },
  // Planed wood, its grain running up the picture.
  wood: { wide: 0.8, deep: 0.0022, glsl: `
    M m;
    float flow = drawn(uv, vec2(2.0, 1.0), 3);
    float rings = sin((uv.x * 9.0 + flow * 5.5) * 6.2831853) * 0.5 + 0.5;
    float fine = drawn(uv + 0.3, vec2(64.0, 2.0), 3) * 0.5 + 0.5;
    float pores = smoothstep(0.62, 0.8, drawn(uv + 0.7, vec2(128.0, 9.0), 2) * 0.5 + 0.5);
    float g = rings * 0.5 + fine * 0.5;
    m.c = vec3(0.5) * mix(vec3(0.78, 0.71, 0.63), vec3(1.2, 1.16, 1.1), g) * (1.0 - 0.3 * pores);
    m.h = 0.5 + 0.3 * fine - 0.5 * pores;
    m.r = 1.0 - 0.16 * g + 0.2 * pores;
    m.m = 0.0;
    return m;` },
  // Floor boards, along the picture's width.
  planks: { wide: 2, deep: 0.006, glsl: `
    M m;
    float n = 8.0;
    float row = floor(uv.y * n);
    float own = hash12(vec2(row, 3.7));
    float along = uv.x + own;
    float cut = min(fract(along), 1.0 - fract(along));
    // (One board to a row, on from this picture into the next.)
    float own2 = hash12(vec2(row, 9.0));
    float f = fract(uv.y * n);
    float gap = min(min(f, 1.0 - f) / n, cut);
    vec2 g = vec2(uv.y + own * 0.37, uv.x + own2 * 0.61);
    float flow = drawn(g, vec2(5.0, 1.0), 3);
    float rings = sin((g.x * 34.0 + flow * 6.0) * 6.2831853) * 0.5 + 0.5;
    float fine = drawn(g + 0.3, vec2(150.0, 4.0), 3) * 0.5 + 0.5;
    float k = rings * 0.42 + fine * 0.58;
    vec3 a = tone(hex(0x7f5a37), hex(0xa57c50), hex(0xc49d6d), sat(k * 0.85 + (own2 - 0.5) * 0.5));
    float worn = smoothstep(0.0022, 0.006, gap);
    m.c = a * mix(0.25, 1.0, worn) * (0.9 + 0.2 * fb(uv, 4.0, 3));
    m.h = 0.62 * smoothstep(0.0, 0.0045, gap) + 0.12 * fine + 0.14 * own2;
    m.r = 0.62 + 0.18 * (1.0 - k);
    m.m = 0.0;
    vec2 nail = vec2(cut - 0.018, abs(f - 0.5) / n - 0.036);
    float head = smoothstep(0.0042, 0.003, length(nail));
    m.c = mix(m.c, vec3(0.05, 0.045, 0.04), head);
    m.h -= head * 0.1;
    return m;` },
  // Hewn timber: beams side by side, their grain up the picture, checked.
  timber: { wide: 1, deep: 0.014, glsl: `
    M m;
    float n = 2.0;
    float own = hash12(vec2(floor(uv.x * n), 5.1));
    float f = fract(uv.x * n);
    float gap = min(f, 1.0 - f) / n;
    vec2 g = uv + vec2(0.0, own * 0.4);
    float flow = drawn(g, vec2(4.0, 1.0), 3);
    float fine = drawn(g + 0.3, vec2(80.0, 2.0), 4) * 0.5 + 0.5;
    float rings = sin((uv.x * 16.0 + flow * 5.0) * 6.2831853) * 0.5 + 0.5;
    float crack = smoothstep(0.05, 0.0, abs(drawn(g + 0.11, vec2(10.0, 1.0), 3))) * smoothstep(0.5, 0.62, fb(g + 0.6, 4.0, 2));
    float adze = fb(uv * vec2(1.0, 1.0) + 0.2, 9.0, 3);
    m.c = tone(hex(0x5d4229), hex(0x83613f), hex(0xa07b53), sat(fine * 0.6 + rings * 0.35 + (own - 0.5) * 0.3)) * (1.0 - 0.7 * crack) * (0.85 + 0.3 * adze);
    m.c *= mix(0.35, 1.0, smoothstep(0.002, 0.012, gap));
    m.h = (0.5 + 0.22 * fine + 0.2 * adze - 0.5 * crack) * sqrt(sat(gap / 0.03));
    m.r = 0.82;
    m.m = 0.0;
    return m;` },
  // The sawn end of a log, one to a block.
  rings: { wide: 1, deep: 0.006, glsl: `
    M m;
    vec2 p = uv - vec2(0.47, 0.53);
    float a = atan(p.y, p.x);
    float w = 0.025 * gnoise3(vec3(cos(a), sin(a), 0.0) * 1.7 + 4.0, 64.0) + 0.02 * fbm(uv, 5.0, 3);
    float r = length(p) + w;
    float ring = pow(abs(sin(r * 82.0)), 0.6);
    float ray = drawn(vec2(a / 6.2831853 + 0.5, r), vec2(90.0, 3.0), 2) * 0.5 + 0.5;
    float k = 0.0;
    for (int i = 0; i < 5; i++) {
      float b = float(i) * 1.31 + 0.4;
      float d = abs(sin(a - b)) * length(p);
      k = max(k, smoothstep(0.006, 0.0, d - 0.004 * (1.0 - r * 2.0)) * step(0.0, cos(a - b)) * smoothstep(0.02, 0.1, r) * smoothstep(0.3 + 0.15 * hash12(vec2(b, 1.0)), 0.2, r));
    }
    m.c = tone(hex(0x8a6542), hex(0xb48e62), hex(0xcdab7e), sat(ring * 0.55 + ray * 0.4)) * (1.0 - 0.75 * k) * (1.0 - 0.35 * smoothstep(0.38, 0.55, r));
    m.h = 0.6 + 0.2 * ring + 0.12 * ray - 0.6 * k;
    m.r = 0.86;
    m.m = 0.0;
    return m;` },
  // Red brick, laid in mortar.
  brick: { wide: 1, deep: 0.012, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 24.0, 2), fbm(uv + 0.4, 24.0, 2)) * 0.0022;
    vec4 b = courses(q, vec2(4.0, 12.0), 0.011, 0.5, 2.0);
    float grit = fb(uv, 40.0, 4);
    float pits = smoothstep(0.7, 0.8, fb(uv + 0.31, 28.0, 3));
    float in_ = smoothstep(-0.0012, 0.0035, b.x - 0.0016 * grit);
    vec3 c = tone(hex(0x7a3a28), hex(0x9c4f36), hex(0xb56a48), sat(b.y * 0.85 + (grit - 0.5) * 0.6));
    c = mix(c, hex(0x5a3630), step(0.88, b.y) * 0.75);
    c *= 0.82 + 0.3 * fb(uv + 0.2, 9.0, 3) + 0.1 * b.w;
    vec3 mortar = hex(0xa79d8c) * (0.75 + 0.4 * grit);
    m.c = mix(mortar, c * (1.0 - 0.4 * pits), in_);
    m.h = mix(0.1 + 0.16 * grit, 0.62 + 0.14 * grit + 0.12 * (b.y - 0.5) - 0.3 * pits, in_);
    m.r = 0.9;
    m.m = 0.0;
    return m;` },
  // The same, painted: any colour, a little chalky and worn at the edges.
  painted: { wide: 1, deep: 0.0085, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 24.0, 2), fbm(uv + 0.4, 24.0, 2)) * 0.0022;
    vec4 b = courses(q, vec2(4.0, 12.0), 0.011, 0.5, 2.0);
    float grit = fb(uv, 34.0, 4);
    float in_ = smoothstep(-0.0025, 0.0045, b.x);
    float wear = fb(uv + 0.6, 5.0, 5);
    m.c = vec3(0.5) * (0.84 + 0.2 * wear + 0.08 * grit + 0.05 * (b.y - 0.5)) * mix(0.8, 1.0, in_);
    m.h = mix(0.26, 0.7 + 0.1 * (b.y - 0.5), in_) + 0.09 * grit;
    m.r = 1.0 + 0.2 * (1.0 - wear);
    m.m = 0.0;
    return m;` },
  // Cut stone, laid dry and tight.
  masonry: { wide: 2, deep: 0.016, glsl: `
    M m;
    float row = floor(uv.y * 6.0);
    float own = hash12(vec2(row, 8.0));
    vec2 q = uv + vec2(fbm(uv, 10.0, 3), fbm(uv + 0.4, 10.0, 3)) * 0.007;
    vec4 b = courses(q + vec2(own * 0.31, 0.0), vec2(4.0, 6.0), 0.012, 0.5, 21.0);
    float grit = fb(uv, 26.0, 5);
    float broad = fb(uv + 0.27, 7.0, 4);
    float in_ = smoothstep(-0.001, 0.012, b.x - 0.004 * broad);
    vec3 c = tone(hex(0x6f6a62), hex(0x918b80), hex(0xaba598), sat(b.y * 0.7 + (broad - 0.5) * 0.7 + 0.12));
    c = mix(c, hex(0x8d7a60), smoothstep(0.55, 0.8, hash12(vec2(b.y, 2.0))) * 0.35);
    c *= 0.76 + 0.44 * grit;
    float lichen = smoothstep(0.64, 0.72, fb(uv + 0.77, 11.0, 5));
    c = mix(c, hex(0x9a9a78), lichen * 0.35);
    m.c = mix(hex(0x4c473f) * (0.7 + 0.5 * grit), c, in_);
    m.h = in_ * (0.5 + 0.2 * b.y + 0.2 * broad) + 0.14 * grit;
    m.r = 0.88;
    m.m = 0.0;
    return m;` },
  // A plastered wall.
  plaster: { wide: 2, deep: 0.004, glsl: `
    M m;
    float a = fb(uv, 5.0, 5);
    float b = fb(uv + 0.4, 40.0, 3);
    float trowel = drawn(uv + 0.1, vec2(5.0, 9.0), 4) * 0.5 + 0.5;
    m.c = vec3(0.5) * (0.92 + 0.12 * a + 0.05 * b);
    m.h = 0.4 * a + 0.35 * trowel + 0.2 * b;
    m.r = 1.12;
    m.m = 0.0;
    return m;` },
  // Woven cloth: linen, a thread over and a thread under.
  cloth: { wide: 0.4, deep: 0.007, glsl: `
    M m;
    float n = 44.0;
    vec2 q = uv + vec2(fbm(uv, 8.0, 2), fbm(uv + 0.5, 8.0, 2)) * 0.0045;
    vec2 p = q * n;
    vec2 i = mod(floor(p), n);
    vec2 f = fract(p) - 0.5;
    float over = mod(i.x + i.y, 2.0);
    float a = over > 0.5 ? f.x : f.y;
    float l = over > 0.5 ? f.y : f.x;
    float own = hash12(over > 0.5 ? vec2(i.x, 1.0) : vec2(i.y, 7.0));
    float hump = sqrt(max(0.0, 1.0 - a * a * 4.4)) * (0.62 + 0.38 * cos(l * 3.14159));
    float fuzz = fb(uv, 90.0, 2);
    m.h = hump * (0.8 + 0.25 * own);
    m.c = vec3(0.5) * (0.62 + 0.42 * hump) * (0.92 + 0.16 * own) * (0.94 + 0.12 * fuzz);
    m.r = 1.3;
    m.m = 0.0;
    return m;` },
  // Wool: carpet, plush, felt.
  wool: { wide: 0.5, deep: 0.016, glsl: `
    M m;
    vec3 t = stones(uv + vec2(fbm(uv, 14.0, 2), fbm(uv + 0.3, 14.0, 2)) * 0.02, 40.0, 1.0, 3.0);
    float f = fb(uv, 72.0, 3);
    float big = fb(uv + 0.2, 4.0, 3);
    m.h = t.x * 0.7 + f * 0.3;
    m.c = vec3(0.5) * (0.56 + 0.44 * t.x + 0.12 * (t.y - 0.5) + 0.2 * (f - 0.5)) * (0.9 + 0.2 * big);
    m.r = 1.4;
    m.m = 0.0;
    return m;` },
  // Denim and other twill: its threads step up to the right, and pale ones
  // show between the dyed.
  denim: { wide: 0.06, deep: 0.0011, glsl: `
    M m;
    float n = 72.0;
    vec2 q = uv + vec2(fbm(uv, 10.0, 2), fbm(uv + 0.5, 10.0, 2)) * 0.0016;
    vec2 p = q * vec2(n, n);
    float row = floor(p.y);
    float x = p.x - row * 1.0;
    float cell = mod(floor(x), 4.0);
    float thread = hash12(vec2(mod(floor(p.x), n), 3.0));
    float across = fract(p.x) - 0.5;
    float up = 1.0 - smoothstep(0.0, 1.0, abs(mod(x, 4.0) - 1.6) - 0.9);
    float hump = up * sqrt(max(0.0, 1.0 - across * across * 3.2));
    float slub = drawn(uv, vec2(60.0, 3.0), 3) * 0.5 + 0.5;
    m.h = 0.25 + 0.6 * hump + 0.15 * thread;
    vec3 dyed = vec3(0.46) * (0.74 + 0.3 * hump) * (0.86 + 0.28 * thread * slub);
    m.c = mix(vec3(0.72, 0.71, 0.68), dyed, smoothstep(0.08, 0.5, hump));
    m.r = 1.3;
    m.m = 0.0;
    return m;` },
  // Plain twill, all one colour: chinos and work clothes.
  twill: { wide: 0.06, deep: 0.0011, glsl: `
    M m;
    float n = 72.0;
    vec2 q = uv + vec2(fbm(uv, 10.0, 2), fbm(uv + 0.5, 10.0, 2)) * 0.0016;
    vec2 p = q * vec2(n, n);
    float row = floor(p.y);
    float x = p.x - row * 1.0;
    float cell = mod(floor(x), 4.0);
    float thread = hash12(vec2(mod(floor(p.x), n), 3.0));
    float across = fract(p.x) - 0.5;
    float up = 1.0 - smoothstep(0.0, 1.0, abs(mod(x, 4.0) - 1.6) - 0.9);
    float hump = up * sqrt(max(0.0, 1.0 - across * across * 3.2));
    float slub = drawn(uv, vec2(60.0, 3.0), 3) * 0.5 + 0.5;
    m.h = 0.25 + 0.6 * hump + 0.15 * thread;
    vec3 dyed = vec3(0.47) * (0.86 + 0.16 * hump) * (0.94 + 0.12 * thread * slub);
    m.c = mix(vec3(0.4), dyed * 1.06, smoothstep(0.08, 0.5, hump));
    m.r = 1.3;
    m.m = 0.0;
    return m;` },
  // The fine knit of a T-shirt: rows of little loops, each a V.
  jersey: { wide: 0.08, deep: 0.001, glsl: `
    M m;
    vec2 n = vec2(64.0, 84.0);
    vec2 q = uv + vec2(fbm(uv, 9.0, 2), fbm(uv + 0.5, 9.0, 2)) * 0.002;
    vec2 p = q * n;
    float side = fract(p.x) - 0.5;
    float v = fract(p.y + abs(side) * 1.1);
    float loop_ = smoothstep(0.0, 0.3, v) * smoothstep(1.0, 0.65, v) * (1.0 - smoothstep(0.34, 0.5, abs(side))) * smoothstep(0.02, 0.12, abs(side));
    float own = hash12(mod(floor(p), n));
    float slub = drawn(uv.yx, vec2(40.0, 2.0), 3) * 0.5 + 0.5;
    m.h = loop_ * (0.8 + 0.2 * own);
    m.c = vec3(0.5) * (0.84 + 0.2 * loop_) * (0.95 + 0.06 * own + 0.05 * slub);
    m.r = 1.35;
    m.m = 0.0;
    return m;` },
  leather: { wide: 0.5, deep: 0.004, glsl: `
    M m;
    vec4 c = plates(uv + fbm(uv, 12.0, 2) * 0.01, vec2(52.0), 1.0, 5.0);
    float crease = smoothstep(0.03, 0.0, abs(fbm(uv + 0.2, 5.0, 3))) * 0.4;
    float up = smoothstep(0.0, 0.35, c.x);
    m.h = up * 0.7 - crease * 0.5 + 0.3;
    m.c = vec3(0.5) * (0.78 + 0.2 * up + 0.12 * fb(uv, 4.0, 4) - 0.2 * crease);
    m.r = 0.92 + 0.3 * (1.0 - up);
    m.m = 0.0;
    return m;` },
  // Metal, drawn and a little scratched.
  metal: { wide: 0.7, deep: 0.0012, glsl: `
    M m;
    float line = drawn(uv, vec2(160.0, 2.0), 3) * 0.5 + 0.5;
    float blot = fb(uv, 5.0, 5);
    vec4 s = strokes(uv, 5.0, 1.4, 0.006, 0.6, 3.0);
    m.h = 0.5 + 0.3 * line - (s.x > 0.0 ? 0.3 : 0.0);
    m.c = vec3(0.5) * (0.92 + 0.1 * line + 0.08 * blot);
    m.r = 0.8 + 0.3 * blot + 0.2 * line + (s.x > 0.0 ? 0.25 : 0.0);
    m.m = 1.0;
    return m;` },
  marble: { wide: 2, deep: 0.0004, glsl: `
    M m;
    float a = fbm(uv, 3.0, 6);
    float v = smoothstep(0.1, 0.0, abs(fbm(uv + a * 0.16 + 0.3, 3.0, 5)));
    float v2 = smoothstep(0.04, 0.0, abs(fbm(uv + a * 0.1 + 0.7, 6.0, 5)));
    m.c = vec3(0.5) * (1.08 - 0.32 * v - 0.26 * v2 + 0.12 * a);
    m.h = 0.5;
    m.r = 0.9;
    m.m = 0.0;
    return m;` },
  // Ice: clear depths, white cracks, bubbles.
  ice: { wide: 2, deep: 0.004, glsl: `
    M m;
    vec2 q = uv + fbm(uv, 5.0, 4) * 0.03;
    vec4 c = plates(q, vec2(5.0), 1.0, 9.0);
    vec4 d = plates(q + 0.31, vec2(13.0), 1.0, 4.0);
    float crack = smoothstep(0.03, 0.0, c.x) * smoothstep(0.35, 0.6, fb(uv + 0.5, 4.0, 3)) + 0.5 * smoothstep(0.03, 0.0, d.x) * smoothstep(0.5, 0.65, fb(uv, 6.0, 3));
    float cloud = fb(uv + 0.2, 3.0, 6);
    m.c = mix(hex(0x5f93ab), hex(0xb9dbe6), sat(cloud * 1.3 - 0.25 + c.y * 0.15));
    m.c = mix(m.c, vec3(0.86, 0.93, 0.97), sat(crack * 0.8));
    m.h = 0.5 + 0.35 * cloud - 0.3 * crack;
    m.r = 0.12 + 0.5 * crack + 0.12 * cloud;
    m.m = 0.0;
    return m;` },
  // Barks, up the picture. Oak: long rough ridges, deep furrows.
  oakbark: { wide: 1, deep: 0.05, glsl: `
    M m;
    vec2 q = uv + vec2(drawn(uv, vec2(6.0, 3.0), 3) * 0.035, 0.0);
    vec4 c = plates(q, vec2(11.0, 3.0), 0.95, 2.0);
    vec4 d = plates(q + 0.37, vec2(19.0, 8.0), 1.0, 7.0);
    float grit = drawn(uv + 0.2, vec2(48.0, 20.0), 3) * 0.5 + 0.5;
    float up = smoothstep(0.02, 0.34, c.x) * 0.75 + smoothstep(0.0, 0.25, d.x) * 0.25;
    m.h = up * 0.8 + 0.2 * grit;
    m.c = tone(hex(0x2a221a), hex(0x5f5243), hex(0x897b68), sat(up * 0.75 + (grit - 0.5) * 0.5 + (c.y - 0.5) * 0.22));
    m.c = mix(m.c, hex(0x6c7352), smoothstep(0.6, 0.75, fb(uv + 0.4, 6.0, 4)) * 0.35 * up);
    m.r = 0.95;
    m.m = 0.0;
    return m;` },
  // Birch: white, with short dark lines round it and black scars.
  birchbark: { wide: 1, deep: 0.012, glsl: `
    M m;
    float a = drawn(uv, vec2(3.0, 24.0), 4) * 0.5 + 0.5;
    float peel = smoothstep(0.03, 0.0, abs(drawn(uv + 0.3, vec2(2.0, 13.0), 3))) * 0.7;
    vec3 white = tone(hex(0xb9ac9a), hex(0xddd7cb), hex(0xefece4), a);
    float dash = 0.0;
    vec2 p = uv * vec2(7.0, 46.0);
    vec2 i = floor(p);
    for (int x = -1; x <= 1; x++) {
      vec2 c = vec2(mod(i.x + float(x), 7.0), i.y);
      vec2 r = hash22(c + 3.0);
      if (r.x > 0.5) continue;
      float hx = 0.12 + 0.5 * r.y * r.y;
      dash = max(dash, smoothstep(hx, hx * 0.7, abs(fract(p.x) - float(x) - 0.5 - (r.y - 0.5) * 0.6)) * smoothstep(0.42, 0.2, abs(fract(p.y) - 0.5)));
    }
    float scar = 0.0;
    vec2 s = uv * vec2(2.0, 3.0);
    vec2 si = floor(s);
    vec2 sr = hash22(mod(si, vec2(2.0, 3.0)) + 9.0);
    vec2 sd = (fract(s) - 0.35 - sr * 0.3) * vec2(1.0, 2.1 + 2.0 * abs(fract(s.x) - 0.35 - sr.x * 0.3));
    scar = smoothstep(0.26, 0.17, length(sd) + 0.12 * fbm(uv, 24.0, 3)) * step(0.4, sr.y);
    m.c = mix(white, hex(0x4e443a), dash * 0.85);
    m.c = mix(m.c, hex(0x2a2622), scar);
    m.c = mix(m.c, hex(0xcf9f78), peel * (1.0 - scar) * 0.6);
    m.h = 0.6 + 0.12 * a - 0.2 * dash - 0.35 * scar + 0.25 * peel;
    m.r = 0.72 + 0.2 * scar;
    m.m = 0.0;
    return m;` },
  // Pine: thick plates, scale on scale, redder in the cracks.
  pinebark: { wide: 1, deep: 0.045, glsl: `
    M m;
    vec2 q = uv + vec2(drawn(uv, vec2(5.0, 3.0), 3) * 0.04, fbm(uv, 5.0, 3) * 0.02);
    vec4 c = plates(q, vec2(7.0, 4.0), 0.95, 6.0);
    float leaf = fb(q + c.y, 22.0, 4);
    float up = smoothstep(0.015, 0.2, c.x);
    float step_ = floor(sat(up + (leaf - 0.5) * 0.5) * 5.0) / 5.0;
    m.h = 0.7 * up + 0.24 * step_ + 0.08 * leaf;
    m.c = tone(hex(0x3a2119), hex(0x7b5340), hex(0x9e8371), sat(up * 0.7 + (leaf - 0.5) * 0.55 + (c.y - 0.5) * 0.2));
    m.r = 0.93;
    m.m = 0.0;
    return m;` },
  // Palm: ringed with the scars of old leaves, fibrous.
  palmbark: { wide: 1, deep: 0.035, glsl: `
    M m;
    float w = drawn(uv, vec2(3.0, 5.0), 3) * 0.025 + fbm(uv, 24.0, 2) * 0.006;
    float r = (uv.y + w) * 11.0;
    float f = fract(r);
    float own = hash12(vec2(mod(floor(r), 11.0), 4.0));
    float ring = smoothstep(0.0, 0.16, f) * (1.0 - 0.75 * f);
    float fibre = drawn(uv + own, vec2(60.0, 6.0), 3) * 0.5 + 0.5;
    m.h = ring * 0.8 + 0.2 * fibre;
    m.c = tone(hex(0x4b4136), hex(0x82745f), hex(0xa89a84), sat(ring * 0.65 + (fibre - 0.5) * 0.6 + own * 0.15));
    m.r = 0.92;
    m.m = 0.0;
    return m;` },
  // Dead wood: bleached silver, split along its grain.
  deadwood: { wide: 1, deep: 0.03, glsl: `
    M m;
    float flow = drawn(uv, vec2(4.0, 1.0), 3);
    vec2 q = uv + vec2(flow * 0.04, 0.0);
    float fine = drawn(q, vec2(56.0, 2.0), 4) * 0.5 + 0.5;
    float crack = smoothstep(0.07, 0.0, abs(drawn(q + 0.21, vec2(9.0, 1.0), 3))) * smoothstep(0.42, 0.6, drawn(q + 0.6, vec2(7.0, 3.0), 2) * 0.5 + 0.5);
    m.h = 0.55 + 0.3 * fine - 0.6 * crack;
    m.c = tone(hex(0x665c50), hex(0x968c7e), hex(0xbab2a4), sat(fine + 0.05)) * (1.0 - 0.75 * crack);
    m.r = 0.88;
    m.m = 0.0;
    return m;` },
  // Straw: hay, thatch, wicker.
  straw: { wide: 0.9, deep: 0.03, glsl: `
    M m;
    m.c = hex(0x5a4420);
    m.h = 0.1;
    m.r = 0.86;
    m.m = 0.0;
    for (int k = 0; k < 4; k++) {
      vec4 s = strokes(uv, 15.0 + float(k) * 4.0, 2.0, 0.07, 0.4, float(k) * 9.0);
      if (s.x <= 0.0) continue;
      float z = 0.15 + float(k) * 0.16 + s.x * 0.3;
      if (z < m.h) continue;
      m.h = z;
      m.c = tone(hex(0x8f7238), hex(0xc7a658), hex(0xe2cb86), s.y) * (0.55 + 0.13 * float(k) + 0.2 * s.x);
      m.r = 0.68;
    }
    return m;` },
  // Fruit's and vegetables' skin: fine pores, a bloom.
  rind: { wide: 0.3, deep: 0.004, glsl: `
    M m;
    vec3 p = stones(uv, 46.0, 1.0, 5.0);
    float a = fb(uv, 6.0, 5);
    float dots = step(0.8, p.y) * smoothstep(0.5, 0.8, p.x);
    m.h = 0.5 - 0.35 * p.x * step(0.4, p.y);
    m.c = vec3(0.5) * (0.9 + 0.2 * a) + dots * 0.07;
    m.r = 0.94 + 0.2 * a;
    m.m = 0.0;
    return m;` },
  // Bread and cake: crumb.
  crumb: { wide: 0.35, deep: 0.02, glsl: `
    M m;
    vec3 a = stones(uv + fbm(uv, 9.0, 2) * 0.02, 20.0, 1.0, 5.0);
    vec3 b = stones(uv + 0.3, 48.0, 1.0, 8.0);
    float hole = a.x * step(0.55, a.y) * 0.7 + b.x * step(0.5, b.y) * 0.5;
    float f = fb(uv, 40.0, 3);
    m.h = 0.8 - hole * 0.7 + 0.15 * f;
    m.c = vec3(0.5) * (1.08 - 0.34 * hole) * (0.9 + 0.2 * f);
    m.r = 1.35;
    m.m = 0.0;
    return m;` },
  // Asphalt, concrete: small stones set in it.
  grit: { wide: 1.2, deep: 0.006, glsl: `
    M m;
    vec3 a = stones(uv, 90.0, 1.0, 5.0);
    float f = fb(uv, 5.0, 5);
    m.h = 0.5 * a.x + 0.4 * fb(uv, 30.0, 3);
    m.c = vec3(0.5) * (0.74 + 0.3 * a.y * a.x + 0.24 * f);
    m.r = 1.25;
    m.m = 0.0;
    return m;` },
  paper: { wide: 0.6, deep: 0.0016, glsl: `
    M m;
    vec4 s = strokes(uv, 40.0, 1.0, 0.04, 0.8, 2.0);
    float f = fb(uv, 60.0, 3);
    m.h = 0.4 * f + 0.3 * s.x;
    m.c = vec3(0.5) * (0.98 + 0.05 * f - (s.x > 0.0 ? 0.03 * s.y : 0.0));
    m.r = 1.25;
    m.m = 0.0;
    return m;` },
  // Petals: fine veins running up them.
  petal: { wide: 1, deep: 0.02, glsl: `
    M m;
    float v = drawn(uv, vec2(26.0, 1.0), 3) * 0.5 + 0.5;
    m.h = v;
    m.c = vec3(0.5) * (0.8 + 0.3 * v) * (0.92 + 0.14 * uv.y);
    m.r = 1.0;
    m.m = 0.0;
    return m;` },
  // Stalks and thick leaves.
  stalk: { wide: 0.5, deep: 0.01, glsl: `
    M m;
    float v = drawn(uv, vec2(18.0, 1.0), 3) * 0.5 + 0.5;
    float f = fb(uv, 14.0, 4);
    m.h = v;
    m.c = vec3(0.5) * (0.74 + 0.34 * v + 0.14 * f);
    m.r = 0.95;
    m.m = 0.0;
    return m;` },
  // Rough natural stone: gems' rock, statues, boulders' like.
  stone: { wide: 2, deep: 0.03, glsl: `
    M m;
    float a = fb(uv, 4.0, 6);
    vec3 fa = facets(uv + fbm(uv, 7.0, 3) * 0.03, 7.0, 1.1, 5.0);
    float grit = fb(uv + 0.4, 38.0, 4);
    m.h = 0.4 * fa.x + 0.4 * a + 0.12 * grit;
    m.c = vec3(0.5) * (0.62 + 0.42 * a + 0.3 * (grit - 0.5) + 0.2 * (fa.y - 0.5));
    m.r = 1.15;
    m.m = 0.0;
    return m;` },
};

export const MATTER = Object.fromEntries(Object.keys(LIST).map((k, i) => [k, i]));
// How wide each one's picture lies, in blocks.
export const WIDE = Object.values(LIST).map((r) => r.wide);

export function matterPictures(gl, size) {
  const set = surfaces(gl, Object.values(LIST).map((r) => ({ deep: r.deep, glsl: `${r.glsl}` })), size, KIT);
  set.size = size;
  return set;
}

const N = Object.keys(LIST).length;
const VERT_PARS = /* glsl */ `
  attribute vec4 aTint;
  attribute vec4 aSurf;
  attribute vec2 aMap;
  varying vec4 vTint;
  varying vec3 vSurf;
  flat varying int vLayer;
  varying vec2 vMap;
  #ifdef EDGES
    flat varying int vEdge;
  #endif
`;
const VERT = /* glsl */ `
  vTint = aTint;
  vSurf = vec3(aSurf.y * 2.0, aSurf.z, aSurf.w);
  vLayer = int(aSurf.x * 255.0 + 0.5);
  #ifdef EDGES
    vEdge = int(aSurf.w * 255.0 + 0.5);
  #endif
  vMap = aMap;
`;
const FRAG_PARS = /* glsl */ `
  ${SURFACE_GLSL}
  uniform sampler2DArray tMatter;
  uniform sampler2DArray tMatterRelief;
  const float MWIDE[${N}] = float[${N}](${Object.values(LIST).map((r) => r.wide.toFixed(2)).join(', ')});
  varying vec4 vTint;
  varying vec3 vSurf;
  flat varying int vLayer;
  varying vec2 vMap;
  #ifdef EDGES
    flat varying int vEdge;
  #endif
  vec4 mColour;
  vec4 mRelief;
`;
const MAP = /* glsl */ `
  {
    vec2 at = vMap / MWIDE[vLayer];
    mColour = texture(tMatter, vec3(at, float(vLayer)));
    mRelief = texture(tMatterRelief, vec3(at, float(vLayer)));
    diffuseColor.rgb = fromS(mColour.rgb) * fromS(vTint.rgb) * 2.0;
  }
`;
// Which way the surface's own relief leans, by how its picture lies on it.
const NORMAL = /* glsl */ `
  {
    vec3 px = dFdx(-vViewPosition);
    vec3 py = dFdy(-vViewPosition);
    vec2 tx = dFdx(vMap);
    vec2 ty = dFdy(vMap);
    vec3 cx = cross(py, normal);
    vec3 cy = cross(normal, px);
    vec3 T = cx * tx.x + cy * ty.x;
    vec3 Bt = cx * tx.y + cy * ty.y;
    float big = max(dot(T, T), dot(Bt, Bt));
    vec2 r = mRelief.xy * 2.0 - 1.0;
    #ifdef EDGES
      // A block's edges, worn round: which of its four are free is in vEdge.
      vec3 wn = abs(inverseTransformDirection(normal, viewMatrix));
      vec2 f = wn.y > 0.5 ? fract(vLife.xz) : wn.x > 0.5 ? fract(vLife.zy) : fract(vLife.xy);
      vec3 ax = wn.x > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      vec3 ay = wn.y > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      float R = 0.028;
      vec4 e = max(1.0 - vec4(f.x, 1.0 - f.x, f.y, 1.0 - f.y) / R, 0.0) * vec4(float(vEdge & 1), float((vEdge >> 1) & 1), float((vEdge >> 2) & 1), float((vEdge >> 3) & 1));
      vec3 round_ = ax * (e.y - e.x) + ay * (e.w - e.z);
      normal = normalize(normal + (viewMatrix * vec4(round_ * 0.85, 0.0)).xyz);
      float worn = max(max(e.x, e.y), max(e.z, e.w));
      diffuseColor.rgb *= 1.0 + 0.14 * worn;
    #endif
    if (big > 0.0) normal = normalize(normal + (T * r.x + Bt * r.y) / sqrt(big));
  }
`;

// The material itself. sway: for what grows and leans in the wind (aSway);
// edges: for blocks, their free edges worn round; thin: light shows through.
export function matterMaterial(pictures, { sway = null, edges = false, thin = false, double = false, dissolve = false, dry = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: double ? THREE.DoubleSide : THREE.FrontSide });
  const uniforms = { tMatter: { value: pictures.colour }, tMatterRelief: { value: pictures.relief } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, sway?.uniforms ?? {});
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}\n${sway?.pars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}\n${sway?.vert ?? ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mRelief.b * vSurf.x, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mRelief.a >= 0.499 ? vSurf.y : 0.0;')
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = fromS(vTint.rgb) * vTint.a * vTint.a * uGlow;')
      .replace('#include <aomap_fragment>', `
        {
          float shade = mRelief.a >= 0.499 ? (mRelief.a - 0.5) * 2.0 : mRelief.a * 2.008;
          reflectedLight.indirectDiffuse *= shade;
          reflectedLight.indirectSpecular *= shade;
          reflectedLight.directDiffuse *= mix(1.0, shade, 0.4);
        }`)
      .replace('#include <common>', '#include <common>\nuniform float uGlow;');
    shader.uniforms.uGlow = glow;
  };
  m.customProgramCacheKey = () => `matter ${sway ? 1 : 0}${edges ? 1 : 0}`;
  return living(m, { defines: { ...(edges ? { EDGES: 1 } : {}), ...(thin ? { LIFE_THIN: 1 } : {}), ...(dissolve ? { LIFE_DISSOLVE: 1 } : {}), ...(dry ? { LIFE_DRY: 1 } : {}) } });
}

// How bright what glows is: this much, or less for an eye used to the dark
// (index.js shine).
export const GLOW = 9;
export const glow = { value: GLOW };

const srgb = new THREE.Color();
const HEX = new Map();
// A colour ('#rrggbb', or [r, g, b] in bytes) as three bytes of sRGB.
export function bytes(colour) {
  if (Array.isArray(colour)) return colour;
  let v = HEX.get(colour);
  if (!v) {
    srgb.set(colour);
    const n = srgb.getHex(THREE.SRGBColorSpace);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    HEX.set(colour, v);
  }
  return v;
}

export { life };
