// The small things the people of a Real Island wear besides their clothes
// (shared/words.js ACCESSORIES and FACES): glasses, a string of pearls, a silk
// tie, a school bag, a watch. What lies on a shirt lies on that very shirt's
// clay (life/body.js).
import * as THREE from '../../../vendor/three.module.js';
import { geo } from '../toon.js';
import { normalAt } from '../dog-sculpt.js';
import { neckline, stuff, topClay } from './body.js';
import { onto, rimOf, through } from './cloth.js';
import { clayOf } from './face.js';
import { band, joined, picture, sheet } from './forms.js';
import { glassMaterial } from './glass.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, PI, sign } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const ss = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const M = () => new THREE.Matrix4();
const V3 = (p) => new THREE.Vector3(...p);
const ringOf = (r, n) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r]);
const flat = (w, t) => [[-w, -t], [-w * 1.03, 0], [-w, t], [-w * 0.6, t * 1.15], [w * 0.6, t * 1.15], [w, t], [w * 1.03, 0], [w, -t]];
const facing = (p, n, spin = 0, k = 1) =>
  M()
    .compose(V3(p), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(n).normalize()), new THREE.Vector3(k, k, k))
    .multiply(M().makeRotationZ(spin));
// The place on some clay nearest to p, and out from it by out.
export function cling(clay, p, out = 0) {
  let q = [...p];
  let n = [0, 0, 1];
  for (let i = 0; i < 6; i++) {
    const h = clay.at(...q);
    n = normalAt(clay, ...q, 0.004);
    if (abs(h) < 2e-5) break;
    q = q.map((v, k) => v - n[k] * h * 0.95);
  }
  return { p: q.map((v, k) => v + n[k] * out), n };
}
const put = (to, g, m, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  to.add(o);
  return o;
};

// ---------------------------------------------------------------- glasses

let lens = null;
// Glasses on a face: thin round ones, or sunglasses, bigger and dark.
export function putGlasses(skull, f, shades = false) {
  const [wide, high, thick, bow] = shades ? [0.079, 0.06, 0.0085, 2.7] : [0.068, 0.058, 0.0055, 2.15];
  const [cx, cy] = [f.apart + (shades ? 0.004 : 0), f.eyeY - (shades ? 0.004 : 0.006)];
  const cz = f.eyeZ + f.eyeR + 0.037;
  const curve = (v) => sign(v) * abs(v) ** (2 / bow);
  // A point of a lens, u across and v up of its middle, on the way it is bent.
  const at = (s, u, v) => {
    const x = cx + u * (u < 0 ? 0.96 : 1);
    return [s * x, cy + v * (1 + (shades ? 0.35 * u : 0)), cz - 0.42 * max(0, x - 0.05) ** 1.5 * 3 - 0.12 * v * v];
  };
  const rim = (s, a, k = 1) => at(s, curve(cos(a)) * wide * k, curve(sin(a)) * high * k);
  const key = `${f.key}|${shades}`;
  const frame = geo(`glasses|${key}`, () => {
    const list = [];
    const clay = clayOf(f).smoothed;
    for (const s of [-1, 1]) {
      const line = Array.from({ length: 48 }, (_, i) => ({ p: rim(s, (i / 48) * TAU), n: [0, 0, 1] }));
      list.push([band(line, ringOf(thick, 8).map(([x, y]) => [x, y * (shades ? 1.3 : 1)]), { closed: true }), null, 1]);
      // Its arm: a hinge at the corner, back past the temple, and down behind the ear.
      const hinge = rim(s, shades ? 0.62 : 0.32);
      const side = (y, z) => onto(clay, [s * 0.5, y, z], [-s, 0, 0]).p[0] + s * 0.011;
      const y0 = f.eyeY + 0.03;
      const arm = through([hinge, [s * max(abs(hinge[0]) + 0.022, abs(side(y0, 0.13))), y0, hinge[2] - 0.045], [side(y0, 0.05), y0, 0.05], [side(y0, -0.03), y0 - 0.004, -0.045], [side(-0.04, -0.09) + s * 0.004, -0.06, -0.095]], 20);
      list.push([band(arm.map((p) => ({ p, n: [s, 0, 0] })), ringOf(1, 8).map(([x, y]) => [x * thick * (shades ? 1.5 : 1), y * thick * 0.62])), null, 1]);
    }
    const [a, b] = [rim(-1, PI - 0.5), rim(1, PI - 0.5)];
    const over = through([a, [0, a[1] + 0.012, a[2] + 0.014], b], 10);
    list.push([band(over.map((p) => ({ p, n: [0, 0, 1] })), ringOf(thick * 0.95, 8)), null, 1]);
    return joined(list);
  });
  // (Tortoiseshell, or black.)
  put(skull, frame, shades ? stuff('#17151a', 'plastic') : stuff('#4b2f1d', 'plastic'));
  const panes = geo(`lenses|${key}`, () => {
    const g = joined([-1, 1].map((s) => [sheet(40, 6, (u, v) => {
      const p = rim(s, s * u * TAU, 1 - v);
      return [p[0], p[1], p[2] + 0.012 * (1 - (1 - v) ** 2)];
    }, { round: true })]));
    const n = g.attributes.position.count;
    const tint = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = (g.attributes.position.getY(i) - cy) / high;
      tint.set(shades ? [0.16, 0.13, 0.12, 0.93 - 0.2 * ss(0.2, -1, y)] : [0.9, 0.95, 0.96, 0.035], i * 4);
    }
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4));
    return g;
  });
  lens ??= glassMaterial();
  put(skull, panes, lens, false);
}

// ---------------------------------------------------------------- on the shirt

// The shirt's collar all the way round, and out along the cloth from it.
function collar(B, wild, N) {
  const { clay } = topClay(B, wild);
  return { clay, line: rimOf(clay, neckline(B, wild ? { wild, lean: 0.1, back: 0.001, deep: 0.035 } : {}), N) };
}

// A string of pearls with a rose-coloured one hanging from it.
function necklace(to, B, wild) {
  const k = B.hip / 0.71;
  const spot = (N) => {
    const { clay, line } = collar(B, wild, N);
    return line.map(({ p, n, a }) => {
      const front = ss(-0.1, 1, a[2]);
      const out = (0.017 + 0.05 * front * front) * k;
      return cling(clay, p.map((v, i) => v + a[i] * out + n[i] * 0.01), 0.0052 * k);
    });
  };
  put(to, geo(`life-pearls|${B.key}|${wild}`, () => {
    const pearl = new THREE.SphereGeometry(0.0072 * k, 12, 9);
    // (Evenly along it, one against the next.)
    const c = new THREE.CatmullRomCurve3(spot(40).map(({ p }) => V3(p)), true, 'centripetal');
    const n = Math.round(c.getLength() / (0.0138 * k));
    return joined(c.getSpacedPoints(n).slice(0, n).map((p) => [pearl, M().makeTranslation(p.x, p.y, p.z)]));
  }), stuff('#efe7db', 'pearl'));
  const low = () => spot(40).reduce((m, q) => (q.p[1] < m.p[1] ? q : m));
  put(to, geo(`life-pendant|${B.key}|${wild}`, () => {
    const { p, n } = low();
    return joined([[new THREE.SphereGeometry(0.0125 * k, 18, 14), M().makeTranslation(p[0] + n[0] * 0.006 * k, p[1] - 0.021 * k, p[2] + n[2] * 0.006 * k)]]);
  }), stuff('#e5a9b4', 'pearl'));
  put(to, geo(`life-bail|${B.key}|${wild}`, () => {
    const { p } = low();
    return joined([[new THREE.TorusGeometry(0.0046 * k, 0.0013 * k, 6, 14), M().makeTranslation(p[0], p[1] - 0.0082 * k, p[2] + 0.002 * k)]]);
  }), stuff('#e8bd62', 'gold'));
}

// A silk tie, striped, its knot at the collar.
function tie(to, B, wild) {
  const k = B.hip / 0.71;
  const g = geo(`life-tie|${B.key}|${wild}`, () => {
    const { clay, line } = collar(B, wild, 48);
    const front = line.reduce((m, q) => (q.p[2] > m.p[2] ? q : m));
    const y1 = front.p[1] - 0.012 * k;
    const y0 = 0.045 * k;
    const z = (x, y) => onto(clay, [x, y, 0.5], [0, 0, -1]).p[2];
    const stripe = (x, y) => {
      const q = (((x + y * 0.8) / (0.026 * k)) % 1 + 1) % 1;
      return q < 0.16 ? [1.9, 1.75, 1.3] : q < 0.24 || q > 0.92 ? 0.5 : 1;
    };
    const half = (v) => (v < 0.88 ? 0.0105 + 0.0165 * v : (0.025 * (1 - v)) / 0.12) * k;
    const blade = sheet(12, 76, (u, v) => {
      const s = 1 - v;
      const y = y1 - (y1 - y0) * s;
      const x = (u * 2 - 1) * half(s);
      // (It hangs, from the most of the chest, and does not follow every hollow.)
      let d = z(x * 0.4, y);
      for (const up of [0.03, 0.06, 0.09]) if (y + up * k < y1) d = max(d, z(0, y + up * k) - 0.004 * k * (up / 0.03));
      return [x, y, d + 0.0062 * k - abs(u * 2 - 1) ** 3 * 0.002 * k + 0.002 * k * sin(s * 9)];
    }, { th: 0.0022 * k, tint: (u, v) => stripe((u * 2 - 1) * half(1 - v), (1 - v) * (y1 - y0)) });
    // The knot, wider at its top.
    const [kx, ky, kz] = [0, y1 + 0.004 * k, z(0, y1) + 0.008 * k];
    const knot = sheet(20, 10, (u, v) => {
      const a = u * TAU;
      const w = (0.0115 + 0.0065 * v) * k * sin(PI * clamp(0.12 + v * 0.76)) ** 0.35;
      return [kx + sin(a) * w, ky + (v - 0.55) * 0.031 * k, kz + cos(a) * w * 0.62 - (v - 0.5) * 0.007 * k];
    }, { round: true, tint: (u, v) => stripe(sin(u * TAU) * 0.012 * k, -v * 0.03 * k) });
    // And round under the collar.
    const about = band(line.map(({ p, n, a }) => ({ p: p.map((q, i) => q + a[i] * 0.011 * k + n[i] * 0.0025 * k), n })), flat(0.0056 * k, 0.0016 * k), { closed: true, tint: (u) => stripe(0, u * 0.5 * k) });
    return joined([[blade], [knot], [about]]);
  });
  put(to, g, stuff('#8f2231', 'satin'));
}

// ---------------------------------------------------------------- a bag

// A block with every edge rounded, half its size each way, its corners as
// round as r.
export function pillow(hx, hy, hz, r = 0.4, puff = 0, seg = 18) {
  const g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg);
  const p = g.attributes.position;
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const box = q.clone().clamp(new THREE.Vector3(-1 + r, -1 + r, -1 + r), new THREE.Vector3(1 - r, 1 - r, 1 - r));
    const d = q.clone().sub(box);
    if (d.lengthSq() > 1e-9) q.copy(box).addScaledVector(d.normalize(), r);
    // (Fuller in the middle of each side.)
    const [x, y, z] = [q.x, q.y, q.z];
    q.z *= 1 + puff * (1 - x * x) * (1 - y * y);
    q.y *= 1 + puff * 0.35 * (1 - x * x) * (1 - z * z);
    q.x *= 1 + puff * 0.35 * (1 - y * y) * (1 - z * z);
    p.setXYZ(i, q.x * hx, q.y * hy, q.z * hz);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return smoothed(g);
}
// One shape of a box's six sides, lit as one.
function smoothed(g) {
  const p = g.attributes.position;
  const at = new Map();
  const position = [];
  const to = [];
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e5)).join();
    if (!at.has(key)) {
      at.set(key, position.length / 3);
      position.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    to.push(at.get(key));
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  o.setIndex(Array.from(g.index.array, (i) => to[i]));
  o.computeVertexNormals();
  return o;
}

// A school bag of canvas and leather on padded straps.
function backpack(to, B, wild) {
  const k = B.hip / 0.71;
  const y = B.shoulder[0] - 0.125 * k;
  const make = () => {
    const { clay } = topClay(B, wild);
    const back = [0.1, 0.05, 0, -0.05].reduce((m, d) => min(m, onto(clay, [0, y + d * k, -0.5], [0, 0, 1]).p[2]), 0);
    return { clay, z: back - 0.052 * k };
  };
  const cloth = geo(`life-bag|${B.key}|${wild}`, () => {
    const { z } = make();
    const at = (x, dy, dz) => M().makeTranslation(x * k, y + dy * k, z + dz * k);
    return joined([
      [pillow(0.098 * k, 0.128 * k, 0.05 * k, 0.55, 0.12), at(0, 0, 0)],
      [pillow(0.075 * k, 0.058 * k, 0.022 * k, 0.5, 0.25), at(0, -0.055, -0.056), 0.94],
      ...[-1, 1].map((s) => [pillow(0.02 * k, 0.05 * k, 0.034 * k, 0.6, 0.2), at(s * 0.1, -0.06, 0.002), 0.9]),
    ]);
  });
  put(to, cloth, stuff('#c08a3c', 'cloth'));
  const hide = geo(`life-bag-hide|${B.key}|${wild}`, () => {
    const { clay, z } = make();
    const at = (x, dy, dz) => M().makeTranslation(x * k, y + dy * k, z + dz * k);
    const list = [];
    // The flap over its top, and its two straps with buckles.
    list.push([sheet(24, 26, (u, v) => {
      const x = (u * 2 - 1) * 0.1;
      const t = 1 - v;
      const round = 0.012 * abs(u * 2 - 1) ** 4;
      const a = t * 2.05;
      const [dy, dz] = t < 0.5 ? [0.128 + 0.012 * sin((t / 0.5) * PI * 0.5), 0.046 - 0.1 * (t / 0.5)] : [0.14 - 0.115 * ((t - 0.5) / 0.5) ** 1.15 + round * 2, -0.054 - 0.011 * sin(((t - 0.5) / 0.5) * PI)];
      void a;
      return [x * k * (1 - round * 0.6), y + dy * k - round * 0.4 * k * (t < 0.5 ? 1 : 0), z + dz * k + round * k * 0.6];
    }, { th: 0.004 * k })]);
    for (const s of [-1, 1]) {
      const strap = through([[s * 0.045, 0.09, -0.069], [s * 0.045, 0.03, -0.0735], [s * 0.045, -0.02, -0.084], [s * 0.045, -0.055, -0.0865]].map(([a, b, c]) => [a * k, y + b * k, z + c * k]), 12);
      list.push([band(strap.map((p) => ({ p, n: [0, 0.1, -1] })), flat(0.0095 * k, 0.0022 * k)), null, 0.8]);
    }
    // A loop to hang it up by.
    list.push([band(through([[-0.02, 0.135, 0.03], [-0.018, 0.165, 0.026], [0, 0.175, 0.024], [0.018, 0.165, 0.026], [0.02, 0.135, 0.03]].map(([a, b, c]) => [a * k, y + b * k, z + c * k]), 16).map((p) => ({ p, n: [0, 0, -1] })), flat(0.006 * k, 0.002 * k)), null, 0.8]);
    // The straps over the shoulders, under the arms and back.
    const deep = -z - 0.052 * k;
    for (const s of [-1, 1]) {
      const x = s * B.shoulder[1] * 0.56;
      const line = through([[x * 0.8, y + 0.1 * k, -deep], [x * 0.95, B.shoulder[0] + 0.02 * k, -deep * 0.8], [x, B.shoulder[0] + 0.06 * k, 0], [x * 1.05, B.shoulder[0] - 0.01 * k, 0.07 * k], [x * 1.22, y + 0.03 * k, 0.09 * k], [x * 1.55, y - 0.045 * k, 0.055 * k], [x * 1.62, y - 0.085 * k, 0], [x * 1.2, y - 0.1 * k, -deep]], 40);
      list.push([band(line.map((p, i) => ({ ...cling(clay, p, 0.0052 * k), wide: 1 - 0.45 * ss(22, 29, i) })), flat(0.0145 * k, 0.0048 * k)), null, 0.92]);
    }
    return joined(list);
  });
  put(to, hide, stuff('#6b4324', 'leather'));
  const brass = geo(`life-bag-brass|${B.key}|${wild}`, () => {
    const { z } = make();
    const list = [];
    for (const s of [-1, 1]) {
      const m = M().makeTranslation(s * 0.045 * k, y - 0.024 * k, z - 0.0885 * k);
      const buckle = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ p: [a * 0.0125 * k, b * 0.0095 * k, 0], n: [0, 0, -1] }));
      const line = through([...buckle.map((q) => q.p), buckle[0].p], 24).slice(0, 24).map((p) => ({ p, n: [0, 0, -1] }));
      list.push([band(line, ringOf(0.0019 * k, 6), { closed: true }), m]);
      list.push([new THREE.CylinderGeometry(0.0013 * k, 0.0013 * k, 0.02 * k, 6), m]);
    }
    // The zip of the pocket.
    for (let i = 0; i < 30; i++) list.push([new THREE.BoxGeometry(0.0026 * k, 0.0022 * k, 0.003 * k), M().makeTranslation((i / 29 - 0.5) * 0.12 * k, y - 0.008 * k, z - 0.0695 * k - 0.004 * k * (1 - ((i / 29 - 0.5) * 2) ** 2))]);
    return joined(list);
  });
  put(to, brass, stuff('#c9a357', 'gold'));
}

// ---------------------------------------------------------------- a watch

// A watch on the left wrist: a leather strap, a steel case, and hands that
// stand at ten past ten, as they do in the shop.
function watch(elbow, B, fur) {
  const k = B.hip / 0.71;
  const r = B.arm[4] * 1.03 + (fur ? 0.009 : 0.0012);
  const g = new THREE.Group();
  g.position.y = -B.arm[1] * 0.87;
  elbow.add(g);
  const [a, b] = [r * 0.86, r * 1.06];
  put(g, geo(`watch-strap|${B.key}|${fur}`, () => band(Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * TAU;
    return { p: [cos(t) * a, 0, sin(t) * b], n: [cos(t), 0, sin(t)] };
  }), flat(0.0082 * k, 0.0014 * k), { closed: true })), stuff('#3b2417', 'leather'));
  const face = M().makeTranslation(-a - 0.002 * k, 0, 0).multiply(M().makeRotationZ(PI / 2));
  put(g, geo(`watch-case|${B.key}|${fur}`, () => joined([
    [new THREE.LatheGeometry([[0, 0], [0.0142, 0], [0.0156, 0.0016], [0.0156, 0.0042], [0.0142, 0.0056], [0.0128, 0.0058], [0.0126, 0.0046]].map(([x, y]) => new THREE.Vector2(x * k, y * k)), 32), face],
    [new THREE.CylinderGeometry(0.0017 * k, 0.0017 * k, 0.003 * k, 10), face.clone().multiply(M().makeTranslation(0, 0.003 * k, -0.017 * k)).multiply(M().makeRotationX(PI / 2))],
  ])), stuff('#cfd2d6', 'steel'));
  const dial = picture('watch-dial', 128, 128, (c, w) => {
    c.fillStyle = '#f4f1e8';
    c.fillRect(0, 0, w, w);
    c.translate(w / 2, w / 2);
    c.fillStyle = '#1d1d22';
    for (let i = 0; i < 60; i++) {
      c.save();
      c.rotate((i / 60) * TAU);
      c.fillRect(i % 5 ? -0.5 : -1.6, -58, i % 5 ? 1 : 3.2, i % 5 ? 4 : 10);
      c.restore();
    }
    for (const [turn, long, wide, hex] of [[-0.95, 30, 5, '#1d1d22'], [1.05, 46, 3.6, '#1d1d22'], [3.4, 50, 1.4, '#b3202c']]) {
      c.save();
      c.rotate(turn);
      c.fillStyle = hex;
      c.fillRect(-wide / 2, -long, wide, long + 6);
      c.restore();
    }
  });
  put(g, geo(`watch-dial|${B.key}|${fur}`, () => new THREE.CircleGeometry(0.0129 * k, 28).applyMatrix4(face.clone().multiply(M().makeTranslation(0, 0.0045 * k, 0)).multiply(M().makeRotationX(-PI / 2)).multiply(M().makeRotationZ(PI / 2)))), stuff('#ffffff', 'card', { map: dial, painted: false }), false);
}

// ---------------------------------------------------------------- on

// An accessory on (sunglasses go on with the face: realHead). wild: how thick
// an animal's neck is in its shirt; fur: whether its arms are furry.
export function putExtra(av, kind, B, look, wild, fur) {
  switch (kind) {
    case 'necklace':
      necklace(av.torso, B, wild);
      break;
    case 'tie':
      tie(av.torso, B, wild);
      break;
    case 'backpack':
      if (!look.wings && look.outfit !== 'cape' && look.outfit !== 'robe') backpack(av.torso, B, wild);
      break;
    case 'watch':
      watch(av.elbows[0], B, fur);
      break;
    default:
  }
}
