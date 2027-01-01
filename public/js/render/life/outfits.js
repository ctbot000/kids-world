// The clothes from the shop as they really are (render/avatar.js dressUp, on a
// Real Island): a hoodie, a firefighter's coat, a tuxedo, a party dress and
// Santa's suit cut like the t-shirt they are worn in place of (body.js), and a
// scarf, capes, dungarees and a knight's plate over it.
import * as THREE from '../../../vendor/three.module.js';
import { geo } from '../toon.js';
import { noise, normalAt } from '../dog-sculpt.js';
import { along, BONE, hemOf, lower, neckline, OUT, ribOf, stuff, topClay, topCreases, upper, wear } from './body.js';
import { bunch, Cut, edgeOf, onto, rimOf, Sewing, through } from './cloth.js';
import { cling } from './extras.js';
import { band, joined, limber, picture, sheet } from './forms.js';
import { satinBow } from './hats.js';
import { coated, worn } from './pelt.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, PI, sign } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const ss = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const M = () => new THREE.Matrix4();
const NOWHERE = M();
const V3 = (p) => new THREE.Vector3(...p);
const ringOf = (r, n) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r]);
const flat = (w, t) => [[-w, -t], [-w * 1.03, 0], [-w, t], [-w * 0.6, t * 1.15], [w * 0.6, t * 1.15], [w, t], [w * 1.03, 0], [w, -t]];
const facing = (p, n, spin = 0, k = 1) =>
  M()
    .compose(V3(p), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(n).normalize()), new THREE.Vector3(k, k, k))
    .multiply(M().makeRotationZ(spin));
const K = (B) => B.hip / 0.71;
const lift = (B) => M().makeTranslation(0, B.hip, 0);
const put = (to, g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  o.receiveShadow = true;
  to.add(o);
  return o;
};
// p, but no nearer to some clay than out.
function clear(clay, p, out) {
  const h = clay.at(...p);
  if (h >= out) return p;
  const n = normalAt(clay, ...p, 0.004);
  return p.map((v, i) => v + n[i] * (out - h));
}

// Which clothes are worn instead of the t-shirt, and which come down to the
// wrists. (mail: the shirt under a breastplate is of rings.)
const COVERS = { hoodie: 1, firesuit: 1, tuxedo: 1, dress: 1, santa: 1 };
export const covers = (kind) => Boolean(COVERS[kind]);
export const longSleeves = (kind) => kind === 'hoodie' || kind === 'firesuit' || kind === 'tuxedo' || kind === 'santa';

// ---------------------------------------------------------------- tops

// Where a neck comes up through a top, an animal's thicker one too.
const holeOf = (B, wild, o = {}) => neckline(B, wild ? { wild, lean: 0.1, back: 0.001, deep: 0.035, ...o } : o);
// The creases of a long sleeve: at the elbow, and pushed up at the wrist.
function sleeveCreases(B, big = 1) {
  const k = K(B);
  const [L, F] = B.arm;
  const out = [];
  for (const s of [-1, 1]) {
    const u = [s * sin(OUT), -cos(OUT), 0];
    const o = along(B, s, 0);
    for (const [d, mx, mz, h, tilt] of [[L - 0.05 * k, 0.4, 1, 0.0032, 0.012], [L - 0.022 * k, -0.3, 1, 0.0046, -0.008], [L + 0.006 * k, 0.3, 1, 0.005, 0.01], [L + 0.034 * k, -0.4, 1, 0.0036, -0.012], [L + F * 0.36, 1, -0.4, 0.0026, 0.012], [L + F * 0.56, -0.7, 0.6, 0.0034, -0.01], [L + F * 0.7, 0.8, 0.5, 0.0038, 0.006], [L + F * 0.8, -0.6, -0.8, 0.0032, -0.006]]) {
      out.push(bunch(o, u, d, [mx * s * 0.7, mx * 0.7, mz], 0.0098 * k, h * k * big, { tilt: tilt * k, span: 1.7, r: 0.08 * k }));
    }
  }
  return out;
}

// A top of any kind. shape: its clay (body.js topClay); hem: how high its edge
// is; neck: its opening; more(sew, { clay, hole, weigh, k, len, edge }) sews on
// what else belongs to it.
function top(key, B, wild, { shape, hem, neck = {}, seed = 9, big = 1, paint = null, cell = 0.0092, wide = 1.15, open = 0.3 }, more) {
  return geo(`outfit-${key}|${B.key}|${wild}`, () => {
    const k = K(B);
    const sew = new Sewing();
    const { parts, clay, len } = topClay(B, wild, shape);
    const weigh = upper(B, { wide, elbow: shape.long > 1, hem: open });
    const hole = holeOf(B, wild, neck);
    const cuts = [
      new Cut([0, hem * k, 0], [0, -1, 0], { radius: 0.4 * k }),
      hole,
      ...[-1, 1].map((s) => new Cut(along(B, s, len), [s * sin(OUT), -cos(OUT), 0], { radius: 0.09 * k })),
    ];
    const creases = [...topCreases(B, clay, { seed, low: hem * k, sleeve: min(len, B.arm[0]) / k, big }), ...(shape.long > 1 ? sleeveCreases(B, big) : [])];
    sew.skin(parts, cell * k, { cuts, weigh, creases, paint: paint && ((x, y, z, n) => paint(x / k, y / k, z / k, n)), deep: 0.03 * k });
    // The edge all round it at a height, and round a sleeve.
    const edge = (y, N = 72) => edgeOf(clay, [0, y * k, 0], [1, 0, 0], [0, 0, 1], N);
    const cuff = (s, d, N = 32) => edgeOf(clay, along(B, s, d), [cos(OUT), s * sin(OUT), 0], [0, 0, 1], N);
    more?.(sew, { clay, hole, weigh, k, len, edge, cuff });
    return sew.done(lift(B));
  });
}
// A band of rib, h tall, on an edge; way: up the garment.
const ribbed = (sew, line, h, t, way, weigh, tone = 1) => sew.sweep(line, hemOf(h, t), (i, j) => (i % 2 ? 0.78 : 1) * tone * (j === 0 || j === 5 ? 0.6 : 1), weigh, { closed: true, across: way });
const upSleeve = (s) => [-s * sin(OUT), cos(OUT), 0];
const UP = [0, 1, 0];
// A strip laid on the front of a top, from one height to another.
const strip = (clay, k, x, y0, y1, n) => Array.from({ length: n + 1 }, (_, i) => onto(clay, [x * k, lerp(y0, y1, i / n) * k, 0.5], [0, 0, -1]));

// A round collar standing up round the neck, h high, leaning out: open in
// front by gap. (line: the rim, from the right, round by the front.)
function standing(line, h, lean, { gap = 0.2, th = 0.004, out = 0.004, tint = null } = {}) {
  const N = line.length;
  const at = (u) => {
    const q = (((u % 1) + 1) % 1) * N;
    const i = Math.floor(q);
    const [a, b] = [line[i % N], line[(i + 1) % N]];
    const mix = (key) => a[key].map((v, k) => lerp(v, b[key][k], q - i));
    return { p: mix('p'), a: mix('a') };
  };
  return sheet(56, 8, (u, v) => {
    const w = 0.25 + gap / 2 + u * (1 - gap);
    const { p, a } = at(w);
    const o = out + lean * v * v;
    return [p[0] + a[0] * o, p[1] + h * v * (1 - 0.15 * ss(0.12, 0, min(u, 1 - u))), p[2] + a[2] * o];
  }, { th, tint });
}

const HOODIE = { ease: 1.09, long: 1.84, slack: 1.72, low: -0.075 };
function hoodie(av, B, wild) {
  const g = top('hoodie', B, wild, { shape: HOODIE, hem: -0.035, seed: 21, big: 1.35, neck: { ease: 0.016, front: 0.03 } }, (sew, { clay, hole, weigh, k, len, edge, cuff }) => {
    ribbed(sew, edge(-0.034, 150), 0.038 * k, 0.0022 * k, UP, weigh, 0.95);
    for (const s of [-1, 1]) ribbed(sew, cuff(s, len - 0.002, 60), 0.034 * k, 0.002 * k, upSleeve(s), weigh, 0.95);
    // The pouch in front, open at both sides.
    sew.patch(22, 12, (u, v) => {
      const side = u * 2 - 1;
      const half = 0.098 - 0.034 * ss(0.35, 0.95, v);
      const { p, n } = onto(clay, [side * half * k, (0.018 + 0.085 * v) * k, 0.5], [0, 0, -1]);
      return { p: p.map((q, i) => q + n[i] * 0.004 * k), n };
    }, 0.005 * k, (u, v) => (min(u, 1 - u) < 0.06 || v > 0.92 || v < 0.05 ? 0.8 : 1), weigh);
    // The hood, down: gathered round the neck and lying on the shoulders.
    const line = rimOf(clay, hole, 72);
    const N = line.length;
    const hood = sheet(72, 22, (u, v) => {
      const { p, a } = line[Math.round((0.25 + u) * N) % N];
      const back = ss(0.35, -0.85, a[2]);
      const front = ss(0.5, 1, a[2]);
      // Up from the collar, out over, and down the back.
      const t = v * PI * (0.86 + 0.18 * back);
      const wide = (0.017 + 0.036 * back) * k;
      const high = (0.02 + 0.012 * back - 0.008 * front) * k;
      const o = wide * (1 - cos(t));
      const y = high * sin(min(t, PI / 2) + max(0, t - PI / 2)) - (0.022 + 0.1 * back) * k * ss(0.45, 1, v) ** 1.2;
      const fold = 0.006 * k * back * sin(v * 13 + 4 * abs(a[0])) * ss(0.25, 0.5, v);
      const q = [p[0] + a[0] * (o + fold), p[1] + y + 0.004 * k, p[2] + a[2] * (o + fold)];
      return clear(clay, q, (0.004 + 0.012 * (1 - v)) * k);
    }, { round: true, th: 0.006 * k, tint: (u, v, back) => (back ? 0.62 : 0.86 + 0.14 * cos(v * 13)) });
    sew.add(hood, NOWHERE, 1, weigh);
  });
  wear(av, g, stuff('#5f8fb5', 'jersey'));
  // Its two cords, tipped with metal.
  const { clay } = topClay(B, wild, HOODIE);
  const k = K(B);
  const cord = (s) => {
    const y0 = B.shirt.at(-1)[0] / k - 0.028;
    return strip(clay, k, s * 0.024, y0, y0 - 0.115 - 0.012 * s, 14).map(({ p, n }, i) => ({ p: p.map((v, q) => v + n[q] * 0.004 * k + (q === 0 ? s * sin(i * 0.5) * 0.0024 * k : 0)), n }));
  };
  put(av.torso, geo(`outfit-cords|${B.key}|${wild}`, () => joined([-1, 1].map((s) => [band(cord(s), ringOf(0.0026 * k, 7))]))), stuff('#e8e6e0', 'wool'));
  put(av.torso, geo(`outfit-tips|${B.key}|${wild}`, () => joined([-1, 1].map((s) => [new THREE.CylinderGeometry(0.003 * k, 0.003 * k, 0.013 * k, 10), M().makeTranslation(...cord(s).at(-1).p)]))), stuff('#c9ccd2', 'steel'));
  return null;
}

const COAT = { ease: 1.15, long: 1.82, slack: 1.95, low: -0.2, flare: 0.05 };
function firesuit(av, B, wild) {
  const canvas = top('firesuit', B, wild, { shape: COAT, hem: -0.15, seed: 33, big: 1.5, open: 0.55, cell: 0.0102, neck: { ease: 0.02, front: 0.024 } }, (sew, { clay, hole, weigh, k, len, edge, cuff }) => {
    sew.sweep(edge(-0.149, 80), hemOf(0.022 * k, 0.0016 * k), (i, j) => (j === 4 || j === 1 ? 0.6 : 0.95), weigh, { closed: true, across: UP });
    for (const s of [-1, 1]) sew.sweep(cuff(s, len - 0.002), hemOf(0.018 * k, 0.0016 * k), (i, j) => (j === 4 || j === 1 ? 0.6 : 0.95), weigh, { closed: true, across: upSleeve(s) });
    // The flap down the front, over its fastenings, and a pocket either side.
    sew.patch(5, 36, (u, v) => {
      const { p, n } = onto(clay, [(-0.018 + 0.04 * u) * k, lerp(-0.146, B.shirt.at(-1)[0] / k - 0.03, v) * k, 0.5], [0, 0, -1]);
      return { p, n };
    }, 0.0055 * k, (u) => (u < 0.05 || u > 0.95 ? 0.72 : 1), weigh);
    for (const s of [-1, 1]) {
      for (const [y0, y1, o, tone] of [[-0.125, -0.035, 0.007, 0.96], [-0.055, -0.03, 0.011, 1]]) {
        sew.patch(10, 8, (u, v) => {
          const { p, n } = onto(clay, [s * (0.05 + 0.062 * u) * k, lerp(y0, y1, v) * k, 0.5], [0, 0, -1]);
          return { p, n };
        }, o * k, (u, v) => (min(u, 1 - u) < 0.06 || v < 0.05 ? 0.7 : tone), weigh);
      }
    }
    sew.add(standing(rimOf(clay, hole, 64), 0.046 * k, 0.009 * k, { th: 0.007 * k, gap: 0.03, out: 0.003 * k, tint: (u, v, back) => (back ? 0.5 : 0.95) }), NOWHERE, 1, weigh);
  });
  wear(av, canvas, stuff('#b98f45', 'twill'));
  // What shines in a headlight: a broad lime band with a silver one along it.
  const bands = geo(`outfit-shine|${B.key}|${wild}`, () => {
    const k = K(B);
    const sew = new Sewing();
    const { clay } = topClay(B, wild, COAT);
    const weigh = upper(B, { wide: 1.15, hem: 0.55 });
    const LIME = [0.62, 0.92, 0.1];
    const GREY = [0.86, 0.88, 0.9];
    const lay = (edge, h, way) => {
      // (Over the flap in front, and the creases.)
      const line = edge.map((q) => ({ ...q, p: q.p.map((v, i) => v + q.n[i] * (q.p[2] > 0 && abs(q.p[0]) < 0.034 * k ? 0.0065 : 0.0022) * k) }));
      const t = 0.0052 * k;
      const s = [[0, 0], [0, t], [h * 0.3, t], [h * 0.31, t * 1.16], [h * 0.69, t * 1.16], [h * 0.7, t], [h, t], [h, 0]];
      sew.sweep(line, s, (i, j) => (j >= 3 && j <= 4 ? GREY : LIME), weigh, { closed: true, across: way });
    };
    for (const y of [-0.115, 0.2]) lay(edgeOf(clay, [0, y * k, 0], [1, 0, 0], [0, 0, 1], 72), 0.036 * k, UP);
    for (const s of [-1, 1]) for (const d of [B.arm[0] * 0.62, B.arm[0] + B.arm[1] * 0.58]) lay(edgeOf(clay, along(B, s, d), [cos(OUT), s * sin(OUT), 0], [0, 0, 1], 36), 0.03 * k, upSleeve(s));
    return sew.done(lift(B));
  });
  wear(av, bands, stuff('#ffffff', 'card', { glow: 0 }));
  const { clay } = topClay(B, wild, COAT);
  const k = K(B);
  put(av.torso, geo(`outfit-clasps|${B.key}|${wild}`, () => {
    const list = [];
    for (const y of [-0.08, 0.03, 0.13, 0.27]) {
      const { p, n } = onto(clay, [0.004 * k, y * k, 0.5], [0, 0, -1]);
      const m = facing(p.map((v, i) => v + n[i] * 0.0085 * k), n);
      list.push([new THREE.TorusGeometry(0.0085 * k, 0.0018 * k, 7, 18), m.clone().multiply(M().makeTranslation(0.012 * k, 0, 0))]);
      list.push([new THREE.BoxGeometry(0.03 * k, 0.0075 * k, 0.003 * k), m.clone().multiply(M().makeTranslation(-0.008 * k, 0, 0))]);
      list.push([new THREE.TorusGeometry(0.0065 * k, 0.0016 * k, 6, 14, PI * 1.4), m.clone().multiply(M().makeTranslation(0.012 * k, 0, 0.001 * k))]);
    }
    return joined(list);
  }), stuff('#c9ccd2', 'steel'));
  return null;
}

const JACKET = { ease: 1.07, long: 1.86, slack: 1.62, low: -0.13, flare: 0.02 };
function tuxedo(av, B, wild) {
  // The V it is open to, half as wide as this at each height (up from the hip).
  const k = K(B);
  const neckY = B.shirt.at(-1)[0] / k;
  const low = 0.105;
  const vee = (y) => (y <= low ? 0 : 0.054 * ((y - low) / (neckY - low)) ** 0.82);
  const g = top('tuxedo', B, wild, {
    shape: JACKET,
    hem: -0.085,
    seed: 27,
    big: 0.8,
    neck: { ease: 0.012, front: 0.014 },
    paint: (x, y, z) => (z > 0 && abs(x) < vee(y) ? 0.92 : z > 0 && y < 0.09 && abs(x) < 0.0035 + 0.12 * max(0, 0.03 - y) ** 1.6 * 8 ? 0.004 : 0.022),
  }, (sew, { clay, hole, weigh, len, edge, cuff }) => {
    sew.sweep(edge(-0.084, 80), hemOf(0.012 * k, 0.0014 * k), 0.022, weigh, { closed: true, across: UP });
    for (const s of [-1, 1]) {
      // The shirt's white cuff showing under the jacket's.
      const u = [-s * sin(OUT), cos(OUT), 0];
      const e = cuff(s, len - 0.002);
      sew.sweep(e, hemOf(0.014 * k, 0.0016 * k), 0.022, weigh, { closed: true, across: u });
      sew.sweep(e.map(({ p, n }) => ({ p: p.map((v, i) => v - u[i] * 0.013 * k - n[i] * 0.003 * k), n })), hemOf(0.016 * k, 0.0012 * k), 0.9, weigh, { closed: true, across: u });
    }
    // Pleats down the shirt front.
    for (const s of [-1, 1]) {
      for (let i = 1; i < 6; i++) {
        const x = i * 0.0075;
        const y0 = low + (neckY - low) * (x / 0.054) ** (1 / 0.82) + 0.012;
        if (y0 > neckY - 0.04) continue;
        sew.sweep(strip(clay, k, s * x, y0, neckY - 0.03, 14), flat(0.0032 * k, 0.0011 * k), 0.86, weigh);
      }
    }
    // The wing collar.
    sew.add(standing(rimOf(clay, hole, 64), 0.03 * k, 0.004 * k, { th: 0.003 * k, gap: 0.06, out: 0.002 * k }), NOWHERE, 0.92, weigh);
    // A pocket square.
    sew.patch(5, 4, (u, v) => onto(clay, [(0.062 + 0.028 * u) * k, (0.262 + (0.012 + 0.008 * abs(sin(u * PI * 2))) * v) * k, 0.5], [0, 0, -1]), 0.003 * k, 0.9, weigh);
  });
  wear(av, g, stuff('#ffffff', 'jersey'));
  const satin = geo(`outfit-lapels|${B.key}|${wild}`, () => {
    const { clay } = topClay(B, wild, JACKET);
    const line = rimOf(clay, holeOf(B, wild, { ease: 0.012, front: 0.014 }), 72);
    const list = [];
    for (const s of [-1, 1]) {
      // From where it is buttoned up the edge of the V, over the shoulder and
      // round behind the neck.
      const front = Array.from({ length: 22 }, (_, i) => {
        const y = lerp(low - 0.004, neckY - 0.03, i / 21);
        return { x: s * vee(y), y, on: i / 21 };
      });
      const round = line.filter(({ a }) => a[0] * s > 0.02 && a[2] < 0.72).sort((a, b) => b.a[2] - a.a[2]);
      const wide = (t) => (0.004 + 0.036 * ss(0, 0.62, t) * (1 - 0.32 * ss(0.8, 1, t))) * (abs(t - 0.79) < 0.02 ? 0.62 : 1);
      const lapel = sheet(8, 21, (u, v) => {
        const { x, y, on } = front[Math.round(v * 21)];
        const o = onto(clay, [(x + s * wide(on) * u - s * 0.003) * k, (y + 0.006 * u * ss(0.5, 0.8, on)) * k, 0.5], [0, 0, -1]);
        return o.p.map((q, i) => q + o.n[i] * (0.003 + 0.004 * sin(u * PI * 0.8) * ss(0, 0.3, on)) * k);
      }, { th: 0.0022 * k });
      list.push([lapel]);
      const last = front.at(-1);
      const start = onto(clay, [last.x * k, last.y * k, 0.5], [0, 0, -1]);
      const path = [{ p: start.p, a: [s, 0.2, 0.4], n: start.n }, ...round];
      list.push([sheet(8, path.length - 1, (u, v) => {
        const { p, a, n } = path[Math.round(v * (path.length - 1))];
        const w = lerp(0.03, 0.022, ss(0, 0.6, v)) * u;
        return clear(clay, p.map((q, i) => q + (a[i] * (0.004 + w) + n[i] * (0.006 + 0.006 * sin(u * PI))) * k), 0.0035 * k);
      }, { th: 0.0022 * k })]);
    }
    // The bow tie.
    const f = line.reduce((m, q) => (q.p[2] > m.p[2] ? q : m));
    const c = [0, f.p[1] - 0.001 * k, f.p[2] + 0.009 * k];
    for (const s of [-1, 1]) {
      list.push([sheet(12, 8, (u, v) => {
        const w = lerp(0.006, 0.0165, ss(0, 0.7, u)) * (v * 2 - 1);
        return [c[0] + s * (0.003 + 0.036 * u) * k, c[1] + w * k, c[2] + (0.006 * sin(u * PI) * cos((v - 0.5) * 2.2) - 0.012 * u * u + 0.0012 * sin(v * 14) * (1 - u)) * k];
      }, { th: 0.003 * k })]);
    }
    list.push([new THREE.SphereGeometry(1, 14, 10), M().makeScale(0.0068 * k, 0.0088 * k, 0.0062 * k).setPosition(c[0], c[1], c[2] + 0.003 * k)]);
    const b = onto(clay, [0, (low - 0.012) * k, 0.5], [0, 0, -1]);
    list.push([new THREE.SphereGeometry(1, 16, 10), facing(b.p, b.n).multiply(M().makeScale(0.0085 * k, 0.0085 * k, 0.0035 * k))]);
    for (const y of [0.2, 0.265, 0.33]) {
      const q = onto(clay, [0, y * k, 0.5], [0, 0, -1]);
      list.push([new THREE.SphereGeometry(0.0036 * k, 10, 8), M().makeTranslation(...q.p.map((v, i) => v + q.n[i] * 0.001 * k))]);
    }
    return joined(list);
  });
  put(av.torso, satin, stuff('#17161b', 'satin'));
  // A rosebud on the lapel.
  const rose = geo(`outfit-rose|${B.key}|${wild}`, () => {
    const { clay } = topClay(B, wild, JACKET);
    const { p, n } = onto(clay, [-0.058 * k, 0.29 * k, 0.5], [0, 0, -1]);
    const m = facing(p.map((v, i) => v + n[i] * 0.009 * k), n, 0, k);
    const list = [];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = 0.002 + i * 0.00095;
      list.push([sheet(6, 5, (u, v) => {
        const t = a + (u - 0.5) * (2.6 - i * 0.08);
        const q = r * (0.7 + 0.5 * v) + 0.0016 * v * v;
        return [cos(t) * q, sin(t) * q, 0.006 + 0.011 * v * (1 - i * 0.045) - i * 0.0004];
      }, { th: 0.0007 }), m, 0.72 + 0.28 * (i / 13)]);
    }
    return joined(list);
  });
  put(av.torso, rose, stuff('#a31224', 'petal'));
  return null;
}

const BODICE = { ease: 1.03, long: 0.36, slack: 2.05, low: -0.03 };
function dress(av, B, wild) {
  const k = K(B);
  const waist = 0.085;
  const g = top('dress', B, wild, { shape: BODICE, hem: 0.03, seed: 15, big: 0.55, neck: { ease: 0.022, front: 0.034 } }, (sew, { clay, hole, weigh, len, cuff }) => {
    for (const s of [-1, 1]) sew.sweep(cuff(s, len - 0.001, 40), hemOf(0.012 * k, 0.0022 * k), (i) => (i % 2 ? 0.8 : 1), weigh, { closed: true, across: upSleeve(s) });
    sew.sweep(rimOf(clay, hole, 72), ribOf(0.01 * k, 0.0018 * k), 1, weigh, { closed: true });
  });
  wear(av, g, stuff('#d76a97', 'cloth'));
  const { clay } = topClay(B, wild, BODICE);
  const ring = (a, y) => onto(clay, [sin(a) * 0.5, y * k, cos(a) * 0.5], [-sin(a), 0, -cos(a)]);
  // The skirt: gathered at the waist, falling in soft folds.
  const L = 0.3;
  const skirt = geo(`outfit-skirt|${B.key}|${wild}`, () => {
    const seat = max(...B.seat.map(([, w]) => w)) / k;
    const fall = (a, v) => {
      const y = lerp(waist, -L, v);
      const { p } = ring(a, waist);
      const r0 = Math.hypot(p[0], p[2]) / k;
      const r = lerp(r0, (seat + 0.105) * (0.93 + 0.07 * abs(sin(a))), ss(-0.25, 1, v) ** 0.9 * 1.0);
      const deep = 0.017 * ss(0.05, 0.9, v) + 0.0022;
      const q = r + deep * sin(a * 13 + 0.9 * sin(a * 3)) + 0.4 * deep * sin(a * 29 + 2) * (1 - v * 0.6);
      return [sin(a) * q * k, (y - 0.006 * cos(a * 13 + 0.9 * sin(a * 3)) * v) * k, cos(a) * q * k];
    };
    const s = sheet(156, 26, (u, v) => fall(u * TAU, 1 - v), { round: true, th: 0.0035 * k, tint: (u, v, back) => (back ? 0.6 : 0.84 + 0.16 * sin(u * TAU * 13 + 0.9 * sin(u * TAU * 3))), uv: (u, v) => [u * 5, v * 1.6] });
    // (It goes with the legs, more the lower down.)
    const own = lower(B);
    const p = s.attributes.position;
    const [ids, w] = [new Uint16Array(p.count * 4), new Float32Array(p.count * 4)];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i) + B.hip, p.getZ(i)];
      const low = ss(0.02 * k, -L * k, y - B.hip) * 0.62;
      const right = ss(-0.09 * k, 0.09 * k, x);
      void own;
      void z;
      ids.set([BONE.torso, BONE.legL, BONE.legR, 0], i * 4);
      w.set([1 - low, low * (1 - right), low * right, 0], i * 4);
      p.setY(i, y);
    }
    s.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4));
    s.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    return s;
  });
  const dots = picture('dress-dots', 256, 256, (c, w, h) => {
    c.fillStyle = '#d76a97';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f6eef0';
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
      c.beginPath();
      c.arc(x * w, y * h, 17, 0, TAU);
      c.fill();
    }
  }, { repeat: true });
  wear(av, skirt, stuff('#ffffff', 'cloth', { map: dots }));
  // A satin sash, tied behind.
  const sash = geo(`outfit-sash|${B.key}|${wild}`, () => {
    const s = new Sewing();
    const line = Array.from({ length: 72 }, (_, i) => ring((i / 72) * TAU, waist - 0.004)).map(({ p, n }) => ({ p: p.map((v, i) => v + n[i] * 0.003 * k), n }));
    s.sweep(line, [[0, -0.001], [0, 0.0035], [0.012, 0.0062], [0.018, 0.0048], [0.026, 0.0066], [0.038, 0.0035], [0.038, -0.001]].map(([a, b]) => [a * k, b * k]), (i, j) => (j === 3 ? 0.8 : 1), upper(B), { closed: true, across: UP });
    return s.done(lift(B));
  });
  wear(av, sash, stuff('#efe6e4', 'satin'));
  const bow = satinBow('#efe6e4', 0.42 * k);
  const back = ring(PI, waist + 0.014);
  bow.position.set(...back.p.map((v, i) => v + back.n[i] * 0.004 * k));
  bow.rotation.y = PI;
  bow.castShadow = true;
  av.torso.add(bow);
  return null;
}

// ---------------------------------------------------------------- Santa's

const ERMINE = { cell: 0.0062, stretch: 3.2, locks: 0.3, rough: 0.9, fine: 0.7 };
const SNOW = ['#efeae0', '#fbf8f1', '#dcd5c8', '#26221f'];
// A trim of white fur (with an ermine's black tips, if spots).
function trim(key, shape, long, spots = false) {
  return coated(key, shape(), {
    palette: SNOW,
    dither: spots ? 0.2 : 0.5,
    fur: ERMINE,
    lie: 0.45,
    droop: 0.25,
    swirl: 0.9,
    way: (v) => [v.nx * 0.2, v.ny * 0.2 - 0.05, v.nz * 0.2],
    long: () => long,
    colour: (v, set) => {
      set(1, ss(0.35, 0.65, v.noise(26)) * 0.8);
      set(2, ss(0.6, 0.8, v.noise(34, 5)) * 0.7);
      if (spots) set(3, ss(0.72, 0.76, v.noise(38, 2)));
    },
  });
}
const wearFur = (av, p, size = 0.5) => av.body.add(worn(p, size, (g, m) => wear(av, g, m)));

const SUIT = { ease: 1.17, long: 1.84, slack: 2, low: -0.24, flare: 0.1 };
function santa(av, B, wild) {
  const k = K(B);
  const red = '#a81722';
  const g = top('santa', B, wild, { shape: SUIT, hem: -0.17, seed: 45, big: 1.45, open: 0.6, cell: 0.0105, neck: { ease: 0.016, front: 0.02 } });
  wear(av, g, stuff(red, 'plush'));
  const waist = 0.075;
  wearFur(av, trim(`santa-coat|${B.key}|${wild}`, () => {
    const { clay, len } = topClay(B, wild, SUIT);
    const sew = new Sewing();
    const weigh = upper(B, { wide: 1.15, hem: 0.6 });
    const roll = (a, b) => ringOf(1, 10).map(([x, y]) => [x * a * k, (y * 0.8 + 0.35) * b * k]);
    sew.sweep(edgeOf(clay, [0, -0.163 * k, 0], [1, 0, 0], [0, 0, 1], 84), roll(0.021, 0.011), 1, weigh, { closed: true, across: UP });
    for (const s of [-1, 1]) sew.sweep(edgeOf(clay, along(B, s, len - 0.008 * k), [cos(OUT), s * sin(OUT), 0], [0, 0, 1], 36), roll(0.019, 0.009), 1, weigh, { closed: true, across: upSleeve(s) });
    const hole = holeOf(B, wild, { ease: 0.016, front: 0.02 });
    sew.sweep(rimOf(clay, hole, 64).map(({ p, n, a }) => ({ p: p.map((v, i) => v + a[i] * 0.012 * k), n, a })), roll(0.021, 0.011), 1, weigh, { closed: true });
    // Down the front, above the belt and below it.
    const y1 = B.shirt.at(-1)[0] / k - 0.03;
    for (const [a, b] of [[-0.155, waist - 0.024], [waist + 0.024, y1]]) sew.sweep(strip(clay, k, 0, a, b, 26), roll(0.016, 0.008), 1, weigh, { across: [1, 0, 0] });
    return sew.done(lift(B));
  }, 0.0145 * k));
  // The belt and its buckle.
  const line = (out) => {
    const { clay } = topClay(B, wild, SUIT);
    return edgeOf(clay, [0, waist * k, 0], [1, 0, 0], [0, 0, 1], 84).map(({ p, n }) => ({ p: p.map((v, i) => v + n[i] * out * k), n }));
  };
  put(av.torso, geo(`santa-belt|${B.key}|${wild}`, () => band(line(0.0035), flat(0.022 * k, 0.0062 * k), { closed: true, across: UP, tint: (u, j) => (j === 0 || j === 7 ? 0.5 : 1) })), stuff('#1c191d', 'leather'));
  put(av.torso, geo(`santa-buckle|${B.key}|${wild}`, () => {
    const f = line(0).reduce((m, q) => (q.p[2] > m.p[2] ? q : m));
    const c = [0, waist * k, f.p[2] + 0.0135 * k];
    const corner = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([a, b]) => [c[0] + a * 0.032 * k, c[1] + b * 0.029 * k, c[2] - abs(a) * 0.002 * k]);
    const loop = [];
    corner.forEach((p, i) => {
      const q = corner[(i + 1) % 8];
      for (let j = 0; j < 5; j++) loop.push({ p: p.map((v, n) => lerp(v, q[n], j / 5)), n: [0, 0, 1] });
    });
    return joined([[band(loop, flat(0.0052 * k, 0.0026 * k), { closed: true })], [new THREE.CylinderGeometry(0.0022 * k, 0.0022 * k, 0.036 * k, 8), M().makeRotationZ(PI / 2).setPosition(c[0] + 0.013 * k, c[1], c[2] + 0.003 * k)]]);
  }), stuff('#e8bd62', 'gold'));
  // Boots over the trousers, with fur round their tops.
  const S = B.knee - B.hem;
  const [knee, calf, ankle] = B.shin;
  void knee;
  const shaft = geo(`santa-shaft|${B.key}`, () => sheet(36, 18, (u, v) => {
    const a = u * TAU;
    const y = -lerp(B.knee - 0.05 * k, S * 0.4, v);
    const r = lerp(ankle * 1.24, calf * 1.42, ss(0, 0.75, v)) + 0.0022 * k * sin(v * 19 + 1.5 * sin(a)) * (1 - ss(0.6, 0.9, v));
    return [sin(a) * r, y, cos(a) * r * 1.03 + 0.004 * k * (1 - v)];
  }, { round: true, th: 0.004 * k, tint: (u, v, back) => (back ? 0.4 : 1) }));
  const cuffs = trim(`santa-boot|${B.key}`, () => band(Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * TAU;
    return { p: [sin(a) * calf * 1.42, -S * 0.42, cos(a) * calf * 1.46], n: [sin(a), 0, cos(a)] };
  }), ringOf(1, 10).map(([x, y]) => [x * 0.018 * k, y * 0.01 * k]), { closed: true, across: UP }), 0.0145 * k);
  for (const leg of av.knees) {
    put(leg, shaft, stuff('#1c191d', 'leather'));
    leg.add(worn(cuffs, 0.3));
  }
  return null;
}

// ---------------------------------------------------------------- over the t-shirt

function dungarees(av, B, wild) {
  const k = K(B);
  const { clay, trunk } = topClay(B, wild);
  const ring = (a, y) => onto(trunk, [sin(a) * 0.5, y * k, cos(a) * 0.5], [-sin(a), 0, -cos(a)]);
  const neckY = B.shirt.at(-1)[0] / k;
  const [bib, side, back] = [neckY - 0.115, 0.045, 0.13];
  // Round from the back: how high it comes, and more places where it changes.
  const E = 0.62;
  const topAt = (a) => {
    const f = abs(a);
    if (f <= E) return bib;
    if (f < 2.1) return side + 0.012 * sin(((f - E) / (2.1 - E)) * PI) * -1;
    return lerp(side, back, ss(2.1, 2.95, f));
  };
  const angles = [];
  for (let i = 0; i <= 26; i++) angles.push(-PI + ((PI - E - 0.02) * i) / 26);
  for (let i = 0; i <= 16; i++) angles.push(-E + (2 * E * i) / 16);
  for (let i = 0; i <= 26; i++) angles.push(E + 0.02 + ((PI - E - 0.02) * i) / 26);
  const N = angles.length - 1;
  const denim = geo(`outfit-dungarees|${B.key}|${wild}`, () => {
    const sew = new Sewing();
    const weigh = upper(B, { elbow: false, hem: 0.3 });
    const at = (u, v) => {
      const a = angles[Math.round(u * N)];
      const y = lerp(-0.045, topAt(a), v);
      const q = ring(a * (1 - 0.0 * v), y);
      return q.p.map((p, i) => p + q.n[i] * 0.0052 * k);
    };
    const worn = (a, v) => 0.86 + 0.24 * ss(0.4, 0.75, noise(a * 3, v * 6, 2)) - (min(v, 1 - v) < 0.025 ? 0.25 : 0);
    sew.add(sheet(N, 30, at, { round: true, th: 0.0035 * k, tint: (u, v) => worn(angles[Math.round(u * N)], v) }), NOWHERE, 1, weigh);
    const patch = (x0, x1, y0, y1, o, tone = 1) => sew.patch(12, 10, (u, v) => {
      const { p, n } = onto(clay, [lerp(x0, x1, u) * k, lerp(y0, y1, v) * k, 0.5], [0, 0, -1]);
      return { p: p.map((q, i) => q + n[i] * 0.006 * k), n };
    }, o * k, (u, v) => tone * (min(u, 1 - u, v, 1 - v) < 0.06 ? 0.7 : 1), weigh);
    patch(-0.042, 0.042, bib - 0.105, bib - 0.028, 0.0028);
    patch(-0.045, 0.045, bib - 0.045, bib - 0.028, 0.0045, 1.08);
    // The waistband.
    sew.sweep(Array.from({ length: 80 }, (_, i) => ring((i / 80) * TAU, 0.012)).map(({ p, n }) => ({ p: p.map((q, i) => q + n[i] * 0.0062 * k), n })), hemOf(0.028 * k, 0.0022 * k), (i, j) => (j === 4 || j === 1 ? 0.6 : 1), weigh, { closed: true, across: UP });
    // The straps, over the shoulders and crossed behind.
    for (const s of [-1, 1]) {
      const sy = B.shoulder[0] / k;
      const line = through([[s * 0.05, bib - 0.03, 0.12], [s * 0.056, bib + 0.05, 0.1], [s * 0.066, sy + 0.05, 0.03], [s * 0.062, sy + 0.045, -0.04], [s * 0.03, sy - 0.05, -0.1], [-s * 0.012, 0.2, -0.1], [-s * 0.03, back - 0.02, -0.1]].map((p) => p.map((q) => q * k)), 44);
      sew.sweep(line.map((p) => cling(clay, p, 0.0068 * k)), flat(0.0125 * k, 0.0022 * k), (i, j) => (j === 1 || j === 6 ? 0.68 : 1), weigh);
    }
    return sew.done(lift(B));
  });
  wear(av, denim, stuff('#4d6388', 'denim'));
  put(av.torso, geo(`outfit-buckles|${B.key}|${wild}`, () => {
    const list = [];
    for (const s of [-1, 1]) {
      const q = onto(clay, [s * 0.05 * k, (bib - 0.02) * k, 0.5], [0, 0, -1]);
      const m = facing(q.p.map((v, i) => v + q.n[i] * 0.0115 * k), q.n);
      list.push([new THREE.CylinderGeometry(0.0082 * k, 0.0082 * k, 0.0026 * k, 20), m.clone().multiply(M().makeRotationX(PI / 2))]);
      const loop = through([[-0.013, 0.036, 0], [0.013, 0.036, 0], [0.013, 0.014, 0], [0.0095, -0.002, 0], [0, -0.0085, 0], [-0.0095, -0.002, 0], [-0.013, 0.014, 0], [-0.013, 0.036, 0]].map((p) => p.map((v) => v * k)), 36).slice(0, 36).map((p) => ({ p, n: [0, 0, 1] }));
      list.push([band(loop, ringOf(0.0016 * k, 7), { closed: true }), m]);
    }
    for (const a of [0.95, -0.95]) for (const y of [0.026]) {
      const q = ring(a, y);
      list.push([new THREE.SphereGeometry(1, 14, 8), facing(q.p.map((v, i) => v + q.n[i] * 0.0105 * k), q.n).multiply(M().makeScale(0.0062 * k, 0.0062 * k, 0.0026 * k))]);
    }
    return joined(list);
  }), stuff('#c79a55', 'gold'));
  return null;
}

// A knight's: breast and back plates, hoops below them, and three plates over
// each shoulder, edged with brass.
function armor(av, B, wild) {
  const k = K(B);
  const { clay, trunk } = topClay(B, wild);
  const ring = (a, y) => onto(trunk, [sin(a) * 0.5, y * k, cos(a) * 0.5], [-sin(a), 0, -cos(a)]);
  const neckY = B.shirt.at(-1)[0] / k;
  const arm = B.shoulder[0] / k - 0.085;
  const topAt = (a) => {
    const f = abs(a);
    // Low in front of the neck, up on either side of it, cut away under the arms.
    const neck = neckY - 0.05 + 0.02 * ss(0.1, 0.5, f) - 0.006 * ss(PI - 0.6, PI, f);
    const under = arm;
    const at = f > PI / 2 ? PI - f : f;
    return lerp(neck, under, ss(0.66, 1.12, at));
  };
  const shape = (a, y, out) => {
    const { p, n } = ring(a, y);
    // Fuller over the chest, with a ridge down its middle.
    const front = max(0, cos(a));
    const full = 0.011 + 0.014 * front * sin(PI * clamp((y - 0.02) / (neckY - 0.06))) + 0.0075 * Math.exp(-((a / 0.09) ** 2)) * ss(0.02, 0.12, y) * ss(neckY - 0.05, neckY - 0.12, y);
    const flat = [sin(a), 0.12 * n[1], cos(a)];
    return p.map((v, i) => v + flat[i] * (full + out) * k);
  };
  const N = 96;
  put(av.torso, geo(`outfit-plate|${B.key}|${wild}`, () => {
    const dent = (a, y) => 0.0011 * (noise(a * 5, y * 40, 3) - 0.5);
    const list = [[sheet(N, 32, (u, v) => {
      const a = -PI + u * TAU;
      const y = lerp(0.055, topAt(a), v);
      return shape(a, y, dent(a, y));
    }, { round: true, th: 0.0035 * k, tint: (u, v, back) => (back ? 0.4 : 1) })]];
    // Hoops from the waist down over the hips.
    for (let i = 0; i < 3; i++) {
      const y0 = 0.062 - i * 0.034;
      list.push([sheet(N, 6, (u, v) => {
        const a = -PI + u * TAU;
        const q = ring(a, max(-0.028, y0 - 0.02));
        const o = 0.012 + 0.01 * i + 0.011 * (1 - v) + 0.0025 * sin(v * PI);
        return [q.p[0] + sin(a) * o * k, (y0 - 0.042 * (1 - v)) * k, q.p[2] + cos(a) * o * k];
      }, { round: true, th: 0.0032 * k, tint: (u, v, back) => (back ? 0.4 : 1) })]);
    }
    return joined(list);
  }), stuff('#a9afb8', 'armour'));
  put(av.torso, geo(`outfit-brass|${B.key}|${wild}`, () => {
    const list = [];
    const edge = Array.from({ length: N }, (_, i) => {
      const a = -PI + (i / N) * TAU;
      return { p: shape(a, topAt(a), 0.0012), n: [sin(a), 0.1, cos(a)] };
    });
    list.push([band(edge, ringOf(0.0042 * k, 8), { closed: true })]);
    const rivet = new THREE.SphereGeometry(0.0034 * k, 8, 6);
    for (let i = 0; i < 26; i++) {
      const a = -PI + ((i + 0.5) / 26) * TAU;
      list.push([rivet, M().makeTranslation(...shape(a, 0.066, 0.002))]);
      list.push([rivet, M().makeTranslation(...shape(a, topAt(a) - 0.014, 0.002))]);
    }
    return joined(list);
  }), stuff('#c79a45', 'gold'));
  // A red cross on the chest, in enamel.
  put(av.torso, geo(`outfit-cross|${B.key}|${wild}`, () => {
    const y0 = neckY - 0.16;
    const arms = [[0.0095, 0.052], [0.04, 0.0095]];
    return joined(arms.map(([w, h], i) => [sheet(16, 16, (u, v) => {
      const [x, y] = [(u * 2 - 1) * w, (v * 2 - 1) * h];
      // (Broader at the end of each arm.)
      const flare = i ? 1 + 0.55 * (abs(x) / w) ** 2 : 1;
      const wide = i ? 1 : 1 + 0.55 * (abs(y) / h) ** 2;
      const a = Math.atan2(x * wide, 0.12);
      return shape(a, y0 + y * flare + (i ? 0.012 : 0), 0.0045 + i * 0.0003);
    }, { th: 0.002 * k })]));
  }), stuff('#8f1722', 'paint'));
  // Leather straps over the shoulders and at the sides.
  put(av.torso, geo(`outfit-straps|${B.key}|${wild}`, () => joined([-1, 1].map((s) => [band(through([[s * 0.062, neckY - 0.05, 0.12], [s * 0.072, B.shoulder[0] / k + 0.05, 0.02], [s * 0.066, neckY - 0.04, -0.12]].map((p) => p.map((q) => q * k)), 16).map((p) => cling(clay, p, 0.0075 * k)), flat(0.012 * k, 0.002 * k))]))), stuff('#5a3520', 'leather'));
  // The shoulders: a cap, and two plates under it, on the arm.
  const R = B.arm[2] * 1.62;
  const lame = (s) => geo(`outfit-lames|${B.key}|${s}`, () => joined([0, 1, 2].map((i) => [sheet(30, 10, (u, v) => {
    const a = (u - 0.5) * PI * 1.36;
    // From the top of the shoulder round to outside, each lower than the last.
    const el = lerp(i ? 0.5 - i * 0.34 : 0.1, i ? 0.98 - i * 0.36 : PI / 2 - 0.12, v);
    const r = R * (1.04 - 0.05 * i) + (i ? 0.004 : 0.002) * k * (1 - v);
    return [s * cos(a) * cos(el) * r, sin(el) * r * 0.95 + 0.004 * k - i * 0.016 * k, sin(a) * cos(el) * r * 1.02];
  }, { th: 0.003 * k, tint: (u, v, back) => (back ? 0.45 : 1) })])));
  const rim = (s) => geo(`outfit-lame-rims|${B.key}|${s}`, () => joined([0].map(() => [band(Array.from({ length: 30 }, (_, j) => {
    const a = (j / 29 - 0.5) * PI * 1.36;
    const r = R * 1.05;
    return { p: [s * cos(a) * cos(0.1) * r, sin(0.1) * r * 0.95 + 0.004 * k, sin(a) * cos(0.1) * r * 1.02], n: [s * cos(a), 0, sin(a)] };
  }), ringOf(0.0034 * k, 7))])));
  av.arms.forEach((g, i) => {
    const s = i ? 1 : -1;
    put(g, lame(s), stuff('#a9afb8', 'armour'));
    put(g, rim(s), stuff('#c79a45', 'gold'));
  });
  return null;
}

// A long scarf, wound twice, one end down behind.
function scarf(av, B, wild) {
  const k = K(B);
  const { clay } = topClay(B, wild);
  const g = new THREE.Group();
  av.torso.add(g);
  const RED = [0.42, 0.03, 0.035];
  const WHITE = [0.8, 0.77, 0.7];
  const stripe = (d) => (((d / (0.05 * k)) % 1) + 1) % 1 < 0.5;
  put(g, geo(`outfit-scarf|${B.key}|${wild}`, () => {
    const line = rimOf(clay, holeOf(B, wild), 88);
    const list = [];
    const mid = line.reduce((m, { p }) => m.map((v, i) => v + p[i] / line.length), [0, 0, 0]);
    for (const [up, out, thick, turn] of [[0.008, 0.017, 1.05, 0], [0.037, 0.01, 0.95, 2.1]]) {
      const loop = line.map(({ p }, i) => {
        const t = (i / line.length) * TAU;
        // (Straight out from the middle of the neck, all round it.)
        const far = Math.hypot(p[0] - mid[0], p[2] - mid[2]);
        const [x, z] = [(p[0] - mid[0]) / far, (p[2] - mid[2]) / far];
        const o = far + out * k;
        const y = lerp(p[1], mid[1], 0.35) + (up - 0.008 * max(0, z) + 0.004 * sin(t * 2 + turn)) * k;
        return { p: [mid[0] + x * o, y, mid[2] + z * o], n: [x * 0.93, 0.36, z * 0.93], wide: thick * (1 + 0.12 * sin(t * 5 + turn)), thick: 1 + 0.12 * sin(t * 7 + turn) };
      });
      list.push([band(loop, ringOf(1, 14).map(([x, y]) => [x * 0.026 * k, y * 0.021 * k]), { closed: true, tint: (u, j) => {
        const c = stripe(u * 0.5 * k + turn) ? RED : WHITE;
        return c.map((v) => v * (j % 2 ? 0.76 : 1));
      } })]);
    }
    return joined(list);
  }), stuff('#ffffff', 'knit'));
  const [w, long] = [0.031, 0.24];
  const y0 = B.shirt.at(-1)[0] - 0.004 * k;
  const back = onto(clay, [-0.05 * k, y0 - 0.06 * k, -0.5], [0, 0, 1]).p[2];
  const end = geo(`outfit-scarf-end|${B.key}`, () => {
    const list = [[sheet(16, 44, (u, v) => {
      const s = u * 2 - 1;
      const d = 1 - v;
      return [s * w * k * (0.72 + 0.28 * ss(0, 0.25, d)), -d * long * k, (-0.009 * sin(d * 7) * d - 0.004 * cos(s * 4) * (1 - d)) * k];
    }, { th: 0.0085 * k, tint: (u, v) => (stripe((1 - v) * long * k) ? RED : WHITE).map((q) => q * (Math.round(u * 16) % 2 ? 0.78 : 1)) })]];
    for (let i = 0; i < 14; i++) {
      const x = (i / 13 - 0.5) * 2 * w * 0.94 * k;
      const lean = 0.006 * sin(i * 2.3) * k;
      list.push([band([0, 0.4, 0.75, 1].map((t) => ({ p: [x + lean * t, (-long - 0.03 * t) * k, -0.006 * k * sin(7) + 0.003 * k * sin(i * 1.7) * t], n: [0, 0, 1] })), ringOf(0.0024 * k, 5)), null, i % 2 ? WHITE : RED]);
    }
    return joined(list);
  });
  const joints = [0, 1, 2, 3, 4].map((i) => [0, (-i * long * k) / 4, 0]);
  const m = limber(end, stuff('#ffffff', 'knit'), joints, (x, y) => (-y / (long * k)) * 4);
  m.position.set(-0.05 * k, y0, back - 0.012 * k);
  g.add(m);
  return flowing(m, { flap: 1.1, rest: 0.05 }, [0.5, 0.25, 0.2, 0.15, 0.1]);
}

// Something hung from its top that swings as you go (render/avatar.js moves
// part.rotation.x): its joints share the swing, shares of it each, and ripple.
function flowing(m, { flap, rest }, shares) {
  const part = new THREE.Object3D();
  part.rotation.x = rest;
  const { bones } = m.userData;
  return {
    part,
    flap,
    rest,
    bend(x, t) {
      const go = clamp((x - rest) * 1.4);
      bones.forEach((b, i) => {
        b.rotation.x = x * (shares[i] ?? 0) + sin(t * (2 + 5 * go) - i * 1.1) * (0.012 + 0.05 * go) * min(1, i * 0.5);
        b.rotation.z = sin(t * (1.3 + 3 * go) - i * 0.8 + 1) * (0.006 + 0.02 * go) * min(1, i * 0.4);
      });
    },
  };
}

// A cloak from the shoulders: cloth outside, lining inside, falling in folds.
// o: { len, wide (at its foot, of the shoulders), cloth, lining, edge }.
function cloak(av, kind, B, wild, o) {
  const k = K(B);
  const { clay } = topClay(B, wild);
  const [sy, sx] = [B.shoulder[0] / k, B.shoulder[1] / k];
  const neckY = B.shirt.at(-1)[0] / k;
  const deep = max(...B.shirt.map(([, , , b]) => b)) / k;
  const len = o.len / k;
  // (Rows closer together over the shoulders, where it turns.)
  const spread = (v) => v ** 1.35;
  const drape = (u, v0) => {
    const s = u * 2 - 1;
    const v = spread(v0);
    const over = ss(0.42, 0.7, abs(s));
    const t = clamp((v * len) / 0.16);
    const half = lerp(sx * 1.02, lerp(sx * 1.3, sx * o.wide, ss(0.1, 1, v)), ss(0, 0.6, t));
    const folds = sin(s * 15 + 1.2 * sin(s * 4)) * 0.6 + sin(s * 31 + 2) * 0.22;
    const fold = folds * 0.026 * ss(0.08, 0.75, v) * (0.5 + 0.5 * o.full);
    // From the front of the shoulders over their tops; behind the neck, from under it.
    const y0 = lerp(neckY - 0.004, sy + 0.012, over);
    const z0 = lerp(-0.062, 0.052, over);
    const rise = lerp(0.004, 0.052, over) * sin(PI * min(1, t * 1.05));
    // (Its foot is level, wherever its top starts.)
    const y = y0 + rise - (y0 - (sy + 0.05 - len)) * v + 0.02 * v * s * s;
    const back = -(deep + 0.018 + 0.03 * v * o.full);
    const z = lerp(z0, back - 0.02 * cos(s * PI * 0.5) * (1 - v), ss(0, 0.85, t)) - fold - 0.012 * v;
    const p = [s * half * k, y * k, (z + 0.035 * s * s * ss(0.2, 1, v)) * k];
    return v * len < 0.55 ? clear(clay, p, 0.0085 * k) : p;
  };
  const [cols, rows] = [72, 44];
  const joints = [0, 1, 2, 3, 4, 5].map((i) => [0, (sy + 0.02 - (i * len) / 5) * k, (-deep - 0.02) * k]);
  const along = (x, y) => clamp((sy + 0.02 - y / k) / len, 0, 1) * 5;
  const cloth = geo(`cloak|${kind}|${B.key}|${wild}`, () => sheet(cols, rows, (u, v) => drape(1 - u, 1 - v), { tint: (u, v) => 0.8 + 0.2 * sin((1 - u * 2) * 15 + 1.2 * sin((1 - u * 2) * 4) + PI) * ss(1, 0.6, v) }));
  const lining = geo(`cloak-lining|${kind}|${B.key}|${wild}`, () => sheet(cols, rows, (u, v) => {
    const p = drape(u, 1 - v);
    const [a, b] = [drape(min(1, u + 0.01), 1 - v), drape(max(0, u - 0.01), 1 - v)];
    // (A hair's breadth inside it.)
    const n = V3([a[0] - b[0], a[1] - b[1], a[2] - b[2]]).cross(new THREE.Vector3(0, 1, 0)).normalize();
    return [p[0] + n.x * 0.003 * k, p[1], p[2] + n.z * 0.003 * k * (n.z < 0 ? -1 : 1)];
  }, { tint: () => 0.9 }));
  const root = new THREE.Group();
  av.torso.add(root);
  const m = limber(cloth, stuff(o.cloth, o.weave), joints, along);
  root.add(m);
  // (All of it on the same joints.)
  const more = (g, mat) => {
    limber(g, mat, joints, along);
    const e = new THREE.SkinnedMesh(g, mat);
    e.bind(m.skeleton, NOWHERE);
    e.castShadow = true;
    e.receiveShadow = true;
    e.raycast = () => {};
    e.boundingBox = m.boundingBox;
    e.boundingSphere = m.boundingSphere;
    root.add(e);
    return e;
  };
  more(lining, stuff(o.lining, 'satin'));
  if (o.edge) {
    const fur = trim(`cloak-edge|${kind}|${B.key}|${wild}`, () => {
      // Up one side, and along the foot.
      const line = [];
      for (let i = 0; i <= 30; i++) line.push(drape(0, 0.1 + 0.9 * (i / 30)));
      for (let i = 1; i <= 50; i++) line.push(drape(i / 50, 1));
      for (let i = 1; i <= 30; i++) line.push(drape(1, 1 - 0.9 * (i / 30)));
      const g = band(line.map((p) => ({ p: [p[0], p[1], p[2] - 0.006 * k], n: [0, 0, -1] })), ringOf(1, 10).map(([x, y]) => [x * 0.026 * k, y * 0.012 * k]));
      limber(g, stuff(o.cloth, o.weave), joints, along);
      return g;
    }, 0.016 * k, true);
    root.add(worn(fur, 0.6, (g, mat) => more(g, mat)));
  }
  // What holds it: a clasp on each shoulder, and a chain across.
  put(av.torso, geo(`cloak-clasps|${B.key}|${wild}`, () => {
    const list = [];
    const ends = [-1, 1].map((s) => cling(clay, [s * sx * 0.72 * k, (sy + 0.004) * k, 0.12 * k], 0.013 * k));
    for (const { p, n } of ends) {
      list.push([new THREE.CylinderGeometry(0.0155 * k, 0.0165 * k, 0.005 * k, 26), facing(p, n).multiply(M().makeRotationX(PI / 2))]);
      list.push([new THREE.TorusGeometry(0.0125 * k, 0.0022 * k, 7, 26), facing(p.map((v, i) => v + n[i] * 0.003 * k), n)]);
      list.push([new THREE.SphereGeometry(0.0058 * k, 12, 9), M().makeTranslation(...p.map((v, i) => v + n[i] * 0.003 * k))]);
    }
    const [a, b] = ends.map((e) => e.p);
    for (let i = 1; i < 26; i++) {
      const t = i / 26;
      const x = lerp(a[0], b[0], t);
      const y = lerp(a[1], b[1], t) - 0.035 * k * sin(PI * t);
      const { p, n } = onto(clay, [x, y, 0.5], [0, 0, -1]);
      list.push([new THREE.TorusGeometry(0.0048 * k, 0.0013 * k, 5, 10), facing(p.map((v, q) => v + n[q] * 0.004 * k), n).multiply(M().makeRotationY(i % 2 ? 1.1 : 0)).multiply(M().makeScale(1.25, 0.8, 1))]);
    }
    return joined(list);
  }), stuff('#e8bd62', 'gold'));
  // (Its joints, and how far it reaches to either side at its top and its foot.)
  return { ...flowing(m, o, [0.25, 0.25, 0.2, 0.18, 0.14, 0.1]), cloak: { joints: m.userData.bones, half: [sx * 1.3 * k, sx * o.wide * k] } };
}
const cape = (av, B, wild) => cloak(av, 'cape', B, wild, { len: B.shoulder[0] + B.hip - 0.25 * K(B), wide: 1.75, full: 1, cloth: '#a3161f', weave: 'plush', lining: '#c99a35', flap: 0.6, rest: 0.04 });
function robe(av, B, wild) {
  const k = K(B);
  const { clay } = topClay(B, wild);
  // A deep collar of ermine lying on the shoulders.
  wearFur(av, trim(`robe-collar|${B.key}|${wild}`, () => {
    const sew = new Sewing();
    const line = rimOf(clay, holeOf(B, wild), 72);
    const g = sheet(72, 12, (u, v) => {
      const { p, a, n } = line[Math.round(u * 72) % 72];
      const o = (0.004 + 0.092 * (1 - v)) * k;
      return cling(clay, p.map((q, i) => q + a[i] * o + n[i] * 0.02 * k), (0.012 + 0.008 * sin(v * PI)) * k).p;
    }, { round: true, th: 0.006 * k });
    // (Whichever way its rim runs, its front is out.)
    sew.add(g, NOWHERE, 1, upper(B, { elbow: false }));
    return sew.done(lift(B));
  }, 0.0175 * k, true));
  return cloak(av, 'robe', B, wild, { len: B.shoulder[0] + B.hip - 0.055 * k, wide: 2.05, full: 1, cloth: '#5b1f70', weave: 'plush', lining: '#c99a35', edge: true, flap: 0.22, rest: 0.03 });
}

const WORN = { hoodie, firesuit, tuxedo, dress, santa, dungarees, armor, scarf, cape, robe };
// Clothes from the shop on. Gives what of them swings ({ part, flap, rest,
// bend }), as render/avatar.js moves it, or null.
export function putOutfit(av, kind, B, wild) {
  return WORN[kind]?.(av, B, wild) ?? null;
}
