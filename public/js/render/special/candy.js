// What the candy bricks are made of (render/special/): the sweets' own
// material (render/sweets/glaze.js), painted here dot by dot, all through, so
// that a bite shows what is inside: praline in a shell of chocolate, the
// stripes of a peppermint running on down into it, the layers of a rainbow.
//
// Each has a painter: given where on the brick a dot is (p, the middle of the
// brick at 0), how far in from the outside of it (deep) and which way it faces
// (n), it says what is there: its colour, how rough and glazed it is, how far
// light goes in, and what is on it too fine to be in the shape (batter.js
// LOOKS); and how high it is there (relief), for what is pressed into it.
import { FORMS } from './candy-shapes.js';
import { STUD_H, STUD_R } from './shapes.js';
import { ink } from '../sweets/batter.js';
import { FOOD, GEL, ROLL_OFF, SweetMaterial } from '../sweets/glaze.js';
import { litByStudio, toyFinish } from '../toon.js';
import { asBricks, swap } from './brick.js';

const rgb = (hex) => `vec3(${ink(hex).toArray().map((v) => v.toFixed(5)).join(', ')})`;
const num = (v) => v.toFixed(5);

const TOOLS = /* glsl */ `
  float candyNoise(vec3 p) { return texture(uGrain, p / 6.0).a * 2.0 - 1.0; }
  float candyBox(vec3 p, float h, float r) {
    vec3 q = abs(p) - h + r;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }
  // 0 to 1 and back as v goes on by 1; soft: how blurred its edges are.
  float candyBand(float v, float wide, float soft) {
    float d = abs(fract(v) - 0.5) * 2.0;
    return smoothstep(1.0 - wide - soft, 1.0 - wide + soft, d);
  }
  float candyHeart(vec2 p) {
    p.x = abs(p.x);
    p.y += 0.5;
    if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.35355;
    vec2 a = p - vec2(0.0, 1.0);
    vec2 b = p - 0.5 * max(p.x + p.y, 0.0);
    return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
  }
`;

// How far out of the whole of each a dot is, as its shape has it.
const outside = ({ r, squares, swell }) => (swell ? `vec3 q = pow(abs(p), vec3(${num(swell)})); float d = pow(q.x + q.y + q.z, ${num(1 / swell)}) - 0.5;` : squares ? `float d = candyBox(abs(p) - 0.25, 0.25, ${num(r)});` : `float d = candyBox(p, 0.5, ${num(r)});`);

// (c: the colour, already white; f: rough, glazed, how far light goes in, how
// much a metal; m: grain, how fine, holes, sugar.)
const PAINT = {
  // Milk chocolate, each of its squares with a heart pressed in it, round a
  // praline of hazelnuts.
  'chocolate-brick': /* glsl */ `
    float candyRelief(vec3 p, vec3 n) {
      vec3 a = abs(n);
      vec2 u = a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
      if (a.y > a.x && a.y > a.z) {
        if (length(p.xz) < 0.27 && p.y > 0.52) return smoothstep(-0.006, 0.05, -candyHeart(vec2(p.x, -p.z) / 0.26) * 0.26) * 0.015;
        u.y = -u.y;
      }
      if (length(p.xz) < 0.27 && p.y > 0.47) return 0.0;
      vec2 q = (fract(u * 2.0) - 0.5) * 0.5;
      float edge = length(max(abs(q) - 0.13, 0.0)) - 0.035;
      return smoothstep(-0.013, 0.013, edge) * 0.009 + smoothstep(-0.006, 0.045, -candyHeart(q / 0.19) * 0.19) * 0.015;
    }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      float wave = 0.012 * candyNoise(p * 5.0);
      float shell = 1.0 - smoothstep(0.062, 0.068, deep + wave);
      float skin = 1.0 - smoothstep(0.012, 0.026, deep);
      // (Tempered chocolate is never one brown all over.)
      vec3 choc = mix(${rgb('#663619')}, ${rgb('#552b13')}, 0.5 + 0.5 * candyNoise(p * 1.6 + own * 9.0));
      vec3 nut = mix(${rgb('#c08e56')}, ${rgb('#a87440')}, 0.5 + 0.5 * candyNoise(p * 4.0 + 3.0));
      // Bits of hazelnut in it, pale with a brown skin, and crumbs of wafer.
      float bit = candyNoise(p * 11.0 + own * 5.0);
      nut = mix(nut, ${rgb('#6f3f1e')}, smoothstep(0.26, 0.32, bit) * (1.0 - smoothstep(0.34, 0.4, bit)));
      nut = mix(nut, ${rgb('#f0d6a8')}, smoothstep(0.36, 0.44, bit));
      c = mix(nut, choc, shell);
      f = mix(vec4(0.62, 0.05, 0.3, 0.0), mix(vec4(0.55, 0.1, 0.08, 0.0), vec4(0.36, 0.42, 0.07, 0.0), skin), shell);
      m = mix(vec4(0.7, 0.5, 0.3, 0.0), mix(vec4(0.35, 0.6, 0.05, 0.0), vec4(0.06, 0.25, 0.0, 0.0), skin), shell);
      // The grooves between its squares.
      vec3 g = abs(p);
      float groove = min(g.x, min(g.y, g.z));
      c *= mix(1.0, smoothstep(-0.004, 0.03, groove) * 0.55 + 0.45, skin * step(max(g.x, max(g.y, g.z)), 0.494));
    }`,
  // Strawberry jelly you can see into, with bubbles caught in it.
  'gummy-brick': /* glsl */ `
    float candyRelief(vec3 p, vec3 n) { return 0.004 * candyNoise(p * 2.4); }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      // (The further through it you look, the deeper its colour.)
      // (Followed in from where it is looked at, a little at a time.)
      vec3 way = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz);
      way = -normalize(way * 0.75 + n * 0.4);
      vec3 out3 = (0.5 * sign(way) - p) / way;
      float thick = clamp(min(out3.x, min(out3.y, out3.z)), 0.0, 1.0);
      c = mix(${rgb('#ff4a52')}, ${rgb('#c80a1c')}, smoothstep(0.0, 0.85, thick + 0.12 * candyNoise(p * 1.3 + own * 7.0)));
      float seen = 0.0;
      for (int i = 1; i <= 4; i++) {
        vec3 q = (p + way * float(i) * 0.075) * 7.0 + own * 31.0;
        vec3 cell = floor(q);
        vec3 h = sweetDice(cell);
        if (h.x < 0.7) continue;
        float r = 0.08 + 0.16 * h.y;
        float d = length(q - cell - 0.5 - (h - 0.5) * 0.5) / r;
        seen += (smoothstep(1.0, 0.85, d) * (0.25 + 0.75 * smoothstep(0.5, 0.95, d))) * (1.0 - 0.18 * float(i));
      }
      c = mix(c, ${rgb('#ffb3a8')}, min(seen, 1.0) * 0.38);
      float raw = smoothstep(0.012, 0.03, deep);
      f = vec4(mix(0.17, 0.34, raw), mix(0.75, 0.3, raw), 1.0, 0.0);
      m = vec4(mix(0.03, 0.2, raw), 0.2, 0.0, 0.0);
    }`,
  // Pulled sugar, white, a broad red stripe and two thin ones turn and turn
  // about winding up its sides and in to the middle of its top.
  'peppermint-brick': /* glsl */ `
    float candyWind(vec3 p) {
      float r = max(abs(p.x), abs(p.z)) * 2.0;
      if (p.y > 0.505) r = length(p.xz) * 4.0;
      return atan(p.z, p.x) / 6.2831853 * 6.0 + p.y * 1.7 - (1.0 - min(r, 1.0)) * 1.5 * clamp(p.y * 2.0, -1.0, 1.0);
    }
    float candyRelief(vec3 p, vec3 n) { return 0.0022 * sin(candyWind(p) * 6.2831853 * 3.0); }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      float raw = smoothstep(0.012, 0.03, deep);
      float v = candyWind(p) + 0.03 * candyNoise(p * 3.0);
      float soft = 0.03 + 0.05 * raw;
      float red = candyBand(v, 0.42, soft);
      red = max(red, candyBand(v + 0.5 + 0.08, 0.06, soft * 0.7));
      red = max(red, candyBand(v + 0.5 - 0.08, 0.06, soft * 0.7));
      c = mix(${rgb('#fbf4ef')}, mix(${rgb('#c9081f')}, ${rgb('#d8324a')}, raw), red);
      f = mix(vec4(0.11, 1.0, 0.42, 0.0), vec4(0.55, 0.1, 0.55, 0.0), raw);
      m = mix(vec4(0.03, 0.12, 0.0, 0.0), vec4(0.55, 0.65, 0.35, 0.35), raw);
    }`,
  // Whipped sugar, pink wound into white, dusted with starch; foam inside.
  'marshmallow-brick': /* glsl */ `
    float candyRelief(vec3 p, vec3 n) { return 0.009 * candyNoise(p * 1.5) + 0.0025 * candyNoise(p * 7.0); }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      float raw = smoothstep(0.012, 0.035, deep);
      float a = atan(p.z, p.x) / 6.2831853 * 4.0 + p.y * 1.5 + 0.12 * candyNoise(p * 1.8 + own * 5.0);
      a -= (1.0 - min(length(p.xz) * 2.0, 1.0)) * 0.9 * step(0.0, p.y);
      float pink = candyBand(a, 0.5, 0.1 + 0.1 * raw);
      c = mix(${rgb('#fffaf5')}, ${rgb('#f795b3')}, pink);
      // (Powder lies thicker in places.)
      c = mix(c, vec3(0.93), (0.2 + 0.25 * candyNoise(p * 3.1 + own * 3.0)) * (1.0 - raw));
      f = mix(vec4(0.95, 0.0, 0.6, 0.0), vec4(0.7, 0.05, 0.6, 0.0), raw);
      m = mix(vec4(0.2, 0.85, 0.0, 0.0), vec4(0.35, 0.6, 0.75, 0.0), raw);
    }`,
  // Soft butter caramel, streaked where it was folded, with flakes of sea
  // salt on its top.
  'caramel-brick': /* glsl */ `
    float candyRelief(vec3 p, vec3 n) { return 0.007 * candyNoise(p * 1.7) + 0.0015 * candyNoise(p * 6.0); }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      float raw = smoothstep(0.012, 0.03, deep);
      float fold = sin(dot(p, vec3(4.0, 7.0, 5.0)) + 7.0 * candyNoise(p * 0.9 + own * 7.0));
      c = mix(${rgb('#a9560f')}, ${rgb('#bd6a1c')}, 0.5 + 0.5 * fold);
      c = mix(c, ${rgb('#823b08')}, 0.5 * smoothstep(0.1, 0.8, candyNoise(p * 1.5 + own * 11.0)) * (1.0 - raw));
      c = mix(c, ${rgb('#dd9a48')}, raw * (0.35 + 0.2 * fold));
      f = mix(vec4(0.2, 0.8, 0.56, 0.0), vec4(0.34, 0.25, 0.6, 0.0), raw);
      m = mix(vec4(0.05, 0.2, 0.0, 0.0), vec4(0.3, 0.35, 0.18, 0.0), raw);
      // Flakes, square and flat, each lying its own way.
      vec2 u = p.xz * 15.0 + own * 23.0;
      vec3 h = sweetDice(vec3(floor(u), 3.0));
      vec2 q = fract(u) - 0.5 - (h.xy - 0.5) * 0.35;
      float turn = h.z * 6.2831853;
      q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q;
      float flake = step(max(abs(q.x), abs(q.y)), 0.13 + 0.17 * h.x) * step(0.6, h.y) * smoothstep(0.6, 0.85, n.y) * (1.0 - raw) * step(0.4, p.y);
      c = mix(c, vec3(0.9, 0.91, 0.93), flake * 0.9);
      f = mix(f, vec4(0.25, 0.4, 0.5, 0.0), flake);
      m = mix(m, vec4(0.5, 0.8, 0.0, 0.0), flake);
    }`,
  // Seven layers of fruit jelly, rolled in sugar.
  'rainbow-brick': /* glsl */ `
    float candyRelief(vec3 p, vec3 n) { return 0.005 * candyNoise(p * 3.0) - 0.004 * smoothstep(0.1, 0.0, abs(fract((p.y + 0.5) * 7.0 + 0.5) - 0.5)); }
    void candyPaint(vec3 p, vec3 n, float deep, float own, inout vec3 c, inout vec4 f, inout vec4 m) {
      float raw = smoothstep(0.01, 0.024, deep);
      float at = (min(p.y, 0.499) + 0.5 + 0.007 * candyNoise(p * 2.2 + own * 9.0)) * 7.0;
      vec3 of[7] = vec3[7](${['#6a22b8', '#1c44d0', '#0c96cf', '#16a032', '#f5c400', '#f56a08', '#dc1020'].map(rgb).join(', ')});
      int i = clamp(int(floor(at)), 0, 6);
      float up = smoothstep(0.93, 1.0, fract(at));
      c = mix(of[i], of[min(i + 1, 6)], up);
      f = mix(vec4(0.5, 0.0, 0.66, 0.0), vec4(0.26, 0.3, 0.82, 0.0), raw);
      m = mix(vec4(0.16, 0.5, 0.0, 0.5), vec4(0.1, 0.3, 0.0, 0.0), raw);
    }`,
};

class CandyMaterial extends SweetMaterial {
  constructor(key, params) {
    super(params);
    this.of = key;
  }

  onBeforeCompile(shader, gl) {
    super.onBeforeCompile(shader, gl);
    const form = FORMS[this.of];
    // (No studs on a Real Island.)
    const studs = toyFinish.key !== 'life';
    // (No two with the same grain.)
    shader.vertexShader = swap(shader.vertexShader, 'vSweetAt = position;', 'vSweetAt = position + spot.w * vec3(7.0, 3.0, 5.0);');
    // What the painter says, in place of what came with the shape.
    let f = shader.fragmentShader.replaceAll('vFinish', 'candyFinish').replaceAll('vMicro', 'candyMicro');
    f = f.replace(/varying vec4 candy(Finish|Micro);/g, 'vec4 candy$1;');
    f = swap(f, '#include <color_fragment>', /* glsl */ `#include <color_fragment>
      vec3 candyN = normalize(vBrickN);
      float candyDeep = 0.0;
      {
        vec3 p = vBrick;
        ${outside(form)}
        ${studs ? `vec2 s = vec2(length(p.xz) - ${num(STUD_R)}, p.y - ${num(0.5 + STUD_H)});
        if (p.y > 0.3) d = min(d, max(s.x, s.y));` : ''}
        candyDeep = max(-d, 0.0);
        candyPaint(p, candyN, candyDeep, vBrickOwn, diffuseColor.rgb, candyFinish, candyMicro);
      }`);
    f = swap(f, '#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      // What is pressed into it: how steep that is, across and up the side.
      vec3 candyPressed = normal;
      if (candyDeep < 0.02) {
        vec3 a = abs(candyN);
        vec3 t = a.y > a.x && a.y > a.z ? vec3(1.0, 0.0, 0.0) : a.x > a.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
        vec3 b = a.y > a.x && a.y > a.z ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        float e = max(0.002, length(fwidth(vBrick)) * 0.6);
        float h = candyRelief(vBrick, candyN);
        vec3 slope = (t * (candyRelief(vBrick + t * e, candyN) - h) + b * (candyRelief(vBrick + b * e, candyN) - h)) / e;
        slope = normalMatrix * slope;
        slope -= normal * dot(slope, normal);
        candyPressed = normal = normalize(normal - slope);
      }`);
    // (On a Real Island bright light is rolled off for all there is, at the end.)
    if (!studs) f = swap(f, ROLL_OFF, '');
    // (Its glaze lies in it too.)
    f = swap(f, '#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nclearcoatNormal = candyPressed;');
    shader.fragmentShader = swap(f, 'void main() {', `${TOOLS}\n${PAINT[this.of]}\nvoid main() {`);
  }

  customProgramCacheKey() {
    return `${super.customProgramCacheKey()}|${this.of}`;
  }
}

// What the candy brick of this kind is drawn in.
export const candyMaterial = (key) => litByStudio(asBricks(new CandyMaterial(key, key === 'gummy-brick' ? GEL : FOOD)));
