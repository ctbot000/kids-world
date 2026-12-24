// The bodies of the people of a Real Island (render/avatar.js's joints and
// measurements, BUILDS there): a T-shirt, trousers, arms, hands and shoes each
// of one piece that bends at the joints, instead of a doll's hollow limbs.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, toyMaterial } from '../toon.js';
import { Blob, clamp, Cone, noise, smooth } from '../dog-sculpt.js';
import { bunch, crease, Cut, edgeOf, Hole, onto, outOf, rimOf, Sewing, through, Trunk, V } from './cloth.js';
import { make } from './finish.js';

// ---------------------------------------------------------------- the joints

export const BONE = { torso: 0, armL: 1, elbowL: 2, armR: 3, elbowR: 4, legL: 5, kneeL: 6, legR: 7, kneeR: 8, head: 9 };
// How far out the arms are held, and the legs apart, while clothes are cut
// for them (radians).
export const OUT = 0.78;
export const APART = 0.13;
const IDENTITY = new THREE.Matrix4();
const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const turnZ = (a) => new THREE.Matrix4().makeRotationZ(a);

// Where each joint is, on a body standing with its arms out.
export function bindings(B, pivot) {
  const torso = move(0, B.hip, 0);
  const out = [torso];
  for (const s of [-1, 1]) {
    const arm = torso.clone().multiply(move(s * B.shoulder[1], B.shoulder[0], 0)).multiply(turnZ(s * OUT));
    out.push(arm, arm.clone().multiply(move(0, -B.arm[0], 0)));
  }
  for (const s of [-1, 1]) {
    const leg = move(s * B.hipX, B.hip, 0).multiply(turnZ(s * APART));
    out.push(leg, leg.clone().multiply(move(0, B.knee - B.hip, 0)));
  }
  out.push(torso.clone().multiply(move(0, pivot, 0)));
  return out;
}

// An avatar's joints as the bones of all it wears.
export function rig(av, B, pivot) {
  const [a, b] = av.arms;
  const [e, f] = av.elbows;
  const [l, r] = av.legs;
  const [k, j] = av.knees;
  return new THREE.Skeleton([av.torso, a, e, b, f, l, k, r, j, av.head], bindings(B, pivot).map((m) => m.invert()));
}

const nothing = () => {};
// Something of cloth or skin, put on.
export function wear(av, geometry, material) {
  const m = new THREE.SkinnedMesh(geometry, material);
  m.bind(av.bones, IDENTITY);
  // (Wherever its limbs go, they are near.)
  m.boundingSphere = new THREE.Sphere(V(0, av.build.hip, 0), av.build.hip * 1.9);
  m.boundingBox = new THREE.Box3().setFromCenterAndSize(V(0, av.build.hip, 0), V(1.6, 2, 1.2));
  m.castShadow = true;
  m.receiveShadow = true;
  m.raycast = nothing;
  av.body.add(m);
  return m;
}

// ---------------------------------------------------------------- materials

const stuffs = new Map();
// A material of its own (finish.js), its shapes' own shades on it.
export function stuff(color, name, o = {}) {
  const key = `${color}|${name}|${JSON.stringify(o)}`;
  let m = stuffs.get(key);
  if (!m) {
    const { painted = true, glow = 0, ...rest } = o;
    m = make(toyMaterial({ color, vertexColors: painted, ...rest }), name);
    if (glow) {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = glow;
    }
    stuffs.set(key, m);
  }
  return m;
}

// ---------------------------------------------------------------- the shirt

const rand = (seed) => {
  let s = seed * 7919 + 13;
  return () => {
    s = (s * 16807 + 11) % 2147483647;
    return s / 2147483647;
  };
};
const mix3 = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// The t-shirt's rings, hanging from the chest rather than nipped in at the
// waist; low: how far down it comes; ease: how roomy it is.
export function hangs(B, { ease = 1, low = -0.014, loose = 0.62, flare = 0 } = {}) {
  const k = B.hip / 0.71;
  const R = B.shirt;
  const chest = R.reduce((m, r, i) => (r[1] > R[m][1] ? i : m), 0);
  const rings = R.map((r, i) => {
    if (i === 0 || i >= chest) return [...r];
    const t = (r[0] - R[0][0]) / (R[chest][0] - R[0][0]);
    return [r[0], ...mix3(r.slice(1), mix3(R[0].slice(1), R[chest].slice(1), t), loose)];
  });
  // (Over the hips and the seat of the trousers, and clear of them.)
  const seat = B.seat.reduce((m, r) => m.map((v, i) => Math.max(v, r[i + 1])), [0, 0, 0]);
  const over = [Math.max(seat[0], B.hipX + B.thigh[0] * 0.92) + 0.008 * k, seat[1] + 0.012 * k, seat[2] + 0.021 * k];
  if (low * k < rings[0][0]) {
    rings[0] = [rings[0][0], ...rings[0].slice(1).map((v, i) => Math.max(v, over[i] * 0.985))];
    rings.unshift([low * k, ...over.map((v) => v * (1 + flare))]);
  }
  return rings.map(([y, w, f, b], i) => {
    const e = i >= rings.length - 2 ? 1 + (ease - 1) * 0.4 : ease;
    return [y, w * e, f * e, b * e];
  });
}

// How much each point of something on the upper body moves with the arms (and
// the front of a hem, a little, with the legs as you sit).
export function upper(B, { wide = 1, elbow = true, hem = 0.3 } = {}) {
  const k = B.hip / 0.71;
  const [sy, sx] = B.shoulder;
  const R = B.arm[2] * 1.45 * wide;
  return (x, y, z) => {
    const s = x < 0 ? -1 : 1;
    const px = x - s * sx;
    const py = y - sy;
    const along = px * s * Math.sin(OUT) - py * Math.cos(OUT);
    const perp = Math.hypot(px - s * Math.sin(OUT) * along, py + Math.cos(OUT) * along, z);
    const arm = smooth(-0.03 * k, 0.07 * k, along) * smooth(R * 2.3, R * 1.15, perp);
    const fore = elbow ? smooth(-0.03 * k, 0.03 * k, along - B.arm[0]) * arm : 0;
    const leg = hem * smooth(0.055 * k, -0.02 * k, y) * smooth(-0.02 * k, 0.03 * k, z) * (1 - arm);
    const right = smooth(-0.03 * k, 0.03 * k, x);
    return [
      [BONE.torso, 1 - arm - leg],
      [s < 0 ? BONE.armL : BONE.armR, arm - fore],
      [s < 0 ? BONE.elbowL : BONE.elbowR, fore],
      [BONE.legL, leg * (1 - right)],
      [BONE.legR, leg * right],
    ];
  };
}

// The creases of a loose top: from the armpits across the chest and the back,
// down from the shoulders, and gathered at the waist. big: how deep they are.
export function topCreases(B, sc, { big = 1, seed = 1, low = 0, sleeve = 0.12 } = {}) {
  const k = B.hip / 0.71;
  const r = rand(seed);
  const [sy, sx] = B.shoulder;
  const out = [];
  const front = (x, y, way = 1) => onto(sc, [x, y, way * 0.5], [0, 0, -way]).p;
  for (const way of [1, -1]) {
    for (const s of [-1, 1]) {
      // From the armpit: fanning out down and across.
      for (let i = 0; i < 4; i++) {
        const a = -0.35 - i * 0.36 + (r() - 0.5) * 0.2;
        const l = (0.075 + r() * 0.05 + (i === 3 ? 0.04 : 0)) * k;
        const [x0, y0] = [s * (sx * 0.93), sy - 0.068 * k - i * 0.012 * k];
        out.push(crease(front(x0, y0, way), front(x0 - s * Math.cos(a) * l, y0 + Math.sin(a) * l, way), (0.0092 + r() * 0.004) * k, (0.0032 + r() * 0.0016) * k * big, [0, -0.008 * k * r(), 0]));
      }
      // Hanging from the chest (or the shoulder blades) to the hem.
      for (let i = 0; i < 3; i++) {
        const x = s * (0.03 + i * 0.033 + (r() - 0.5) * 0.02) * k;
        const top = sy - (0.17 + r() * 0.05) * k;
        out.push(crease(front(x, top, way), front(x * 1.08 + (r() - 0.5) * 0.02 * k, low + 0.012 * k, way), (0.011 + r() * 0.006) * k, (0.0024 + r() * 0.0022) * k * big));
      }
      // Slack at the waist: short ones, slanting in from the side.
      for (let i = 0; i < 3; i++) {
        const y = low + (0.05 + i * 0.034 + r() * 0.015) * k;
        const x = s * (0.108 - r() * 0.012) * k;
        out.push(crease(front(x, y + 0.012 * k, way), front(x - s * (0.045 + r() * 0.03) * k, y - 0.01 * k * r(), way), (0.0086 + r() * 0.003) * k, (0.0023 + r() * 0.0014) * k * big, [0, -0.006 * k, 0]));
      }
    }
    // From the shoulders down to the middle, across the top of the chest.
    for (const s of [-1, 1]) out.push(crease(front(s * 0.075 * k, sy + 0.012 * k, way), front(s * 0.02 * k, sy - 0.085 * k, way), 0.012 * k, 0.002 * k * big, [0, -0.01 * k, 0]));
  }
  // Round each sleeve.
  for (const s of [-1, 1]) {
    const u = [s * Math.sin(OUT), -Math.cos(OUT), 0];
    const o = [s * sx, sy, 0];
    for (const [at, mx, mz, tilt] of [[0.3, -s * 0.8, 1, 0.014], [0.36, -s * 0.8, -1, 0.016], [0.6, s * 0.5, 0.7, -0.012], [0.72, -s, 0.4, 0.01]]) {
      out.push(bunch(o, u, at * sleeve * k + 0.02 * k, [mx, mx * s * 0.6, mz], (0.0088 + r() * 0.003) * k, (0.0022 + r() * 0.0013) * k * big, { tilt: tilt * k, span: 1.5, r: 0.09 * k }));
    }
  }
  return out;
}

// Where a sleeve goes: from the shoulder, len along the arm, r0 to r1 wide.
export const along = (B, s, d, up = 0, fwd = 0) => {
  const [sy, sx] = B.shoulder;
  return [s * (sx + Math.sin(OUT) * d + Math.cos(OUT) * up), sy - Math.cos(OUT) * d + Math.sin(OUT) * up, fwd];
};

// A hem turned over, all round an opening: h tall, up the garment (up).
export const hemOf = (h, t = 0.0014) => [
  [0, -t],
  [0, t * 0.9],
  [h * 0.12, t * 1.5],
  [h * 0.88, t * 1.5],
  [h, t * 0.7],
  [h * 1.05, -t],
];
// The rib of a neckline: thicker, and rounded over.
export const ribOf = (h, t = 0.0036) => [
  [-h * 0.42, -t * 0.9],
  [-h * 0.5, t * 0.1],
  [-h * 0.42, t * 1.1],
  [0, t * 1.5],
  [h * 0.4, t * 1.25],
  [h * 0.52, t * 0.2],
  [h * 0.4, -t],
];

// Where a neck comes up through a collar: how thick, and where. (What a head
// is in the measure of, B.head.k, and how thick its neck: face.js.)
export const neckOf = (B, wild = 0) => ({ r: wild || B.head.k * (B.key.startsWith('grown') ? 0.15 : 0.121), z: B.head.z - 0.054 * B.head.k });
// wild: how thick an animal's neck is instead.
export function neckline(B, { ease = 0.011, front = 0.02, back = 0.005, up = 0, lean = 0.32, deep = 0.06, wild = 0 } = {}) {
  const k = B.hip / 0.71;
  const { r, z } = neckOf(B, wild);
  return new Hole([0, B.shirt.at(-1)[0] + (up - 0.006) * k, z + ((front - back) * k) / 2], [r + ease * k, r + ((front + back) * k) / 2], { deep: deep * k, lean });
}
// The rings of a top carried on up into the neck, narrower and narrower.
export function slope(rings, B, wild = 0) {
  const k = B.hip / 0.71;
  const { r, z } = neckOf(B, wild);
  const top = rings.at(-1);
  // (Behind it, over the muscles that go down to the shoulder blades.)
  [0.01, 0.019, 0.021, 0.018].forEach((d, i) => {
    const ring = rings.at(-1 - i);
    ring[3] = Math.max(ring[3], r - z + d * k);
  });
  rings.push([top[0] + 0.012 * k, top[1] * 0.8, top[2] * 0.82, top[3] * 0.82]);
}

// The clay of a top: ease, how roomy its body is; long, how far down the arms
// its sleeves go (of the upper arm; over 1, on down the forearm); slack, how
// wide they are; low, how far down it comes, and flare, how it widens there.
// wild: how thick an animal's neck is in it.
export function topClay(B, wild = 0, { ease = 1, long = 0.52, slack = 1.5, low = -0.03, flare = 0, cuff = 0 } = {}) {
  const id = `${B.key}|${wild}|${ease}|${long}|${slack}|${low}|${flare}|${cuff}`;
  if (!tops.has(id)) {
    const k = B.hip / 0.71;
    const [sy, sx] = B.shoulder;
    const len = B.arm[0] * long;
    const [L, F, rs, re, rw] = B.arm;
    const rings = hangs(B, { low, ease, flare });
    // Sloping up into the neck, where the collar is cut.
    slope(rings, B, wild);
    const parts = [new Trunk(rings, { k: 0.03 * k, tag: 'trunk' })];
    for (const s of [-1, 1]) {
      // The shoulder, sloping down from the neck, and the sleeve.
      parts.push(new Cone([s * 0.05 * k, sy + 0.028 * k, -0.006 * k], along(B, s, 0.012 * k, 0, -0.002 * k), 0.024 * k, rs * 1.02, { k: 0.03 * k, side: s, tag: 'sleeve' }));
      if (long <= 1) parts.push(new Cone(along(B, s, 0.004 * k), along(B, s, len + 0.02 * k), rs * 1.1 * ease, rs * slack, { k: 0.034 * k, side: s, tag: 'sleeve' }));
      else {
        parts.push(new Cone(along(B, s, 0.004 * k), along(B, s, L), rs * 1.1 * ease, re * slack, { k: 0.034 * k, side: s, tag: 'sleeve' }));
        parts.push(new Cone(along(B, s, L), along(B, s, L + F * (long - 1) + 0.012 * k), re * slack, cuff || rw * slack, { k: 0.03 * k, side: s, tag: 'sleeve' }));
      }
      // Shoulder blades and chest, just told through the cloth.
      parts.push(new Blob([s * 0.052 * k, sy - 0.075 * k, -0.03 * k], [0.05 * k, 0.062 * k, 0.05 * k], { k: 0.04 * k, side: s, tag: 'trunk' }));
      parts.push(new Blob([s * 0.05 * k, sy - 0.066 * k, rings[4][2] * 0.42], [0.052 * k, 0.05 * k, 0.045 * k], { k: 0.04 * k, side: s, tag: 'trunk' }));
    }
    // (trunk: without its sleeves.)
    tops.set(id, { parts, clay: new Whole(parts), trunk: new Whole(parts.filter((p) => p.tag === 'trunk')), len: long <= 1 ? len : L + F * (long - 1) });
  }
  return tops.get(id);
}
const tops = new Map();

// A t-shirt, cut for a build: short sleeves, a ribbed neck and turned-up hems.
export const tee = (B, wild = 0) =>
  geo(`life-tee|${B.key}|${wild}`, () => {
    const k = B.hip / 0.71;
    const sew = new Sewing();
    const weigh = upper(B, { elbow: false });
    const low = -0.012 * k;
    const { parts, clay, len } = topClay(B, wild);
    const neck = neckline(B, wild ? { wild, lean: 0.1, back: 0.001, deep: 0.035 } : {});
    const cuts = [
      new Cut([0, low, 0], [0, -1, 0], { radius: 0.3 * k }),
      neck,
      ...[-1, 1].map((s) => new Cut(along(B, s, len), [s * Math.sin(OUT), -Math.cos(OUT), 0], { radius: 0.09 * k })),
    ];
    const cell = 0.0088 * k;
    // (The clay without its openings, to find its edges on.)
    sew.skin(parts, cell, { cuts, weigh, creases: topCreases(B, clay, { seed: 4, low, sleeve: len / k }), deep: 0.03 * k });
    // The hems and the neck.
    const hem = edgeOf(clay, [0, low + 0.001, 0], [1, 0, 0], [0, 0, 1], 56);
    sew.sweep(hem, hemOf(0.014 * k, 0.0015 * k), (i, j) => (j === 4 || j === 1 ? 0.62 : 0.94), weigh, { closed: true, across: [0, 1, 0] });
    for (const s of [-1, 1]) {
      const u = [s * Math.sin(OUT), -Math.cos(OUT), 0];
      const e = edgeOf(clay, along(B, s, len - 0.001), [-u[1], u[0], 0], [0, 0, 1], 32);
      sew.sweep(e, hemOf(0.012 * k, 0.0014 * k), (i, j) => (j === 4 || j === 1 ? 0.62 : 0.94), weigh, { closed: true, across: [-u[0], -u[1], 0] });
    }
    sew.sweep(rimOf(clay, neck, 72), ribOf(0.017 * k, 0.0022 * k), (i, j) => (j === 0 || j === 6 ? 0.5 : i % 2 ? 0.88 : 1), weigh, { closed: true });
    return sew.done(move(0, B.hip, 0));
  });
export class Whole {
  constructor(parts) {
    this.parts = parts;
  }

  at(x, y, z) {
    let d = 1e3;
    for (const p of this.parts) {
      const q = p.at(x, y, z);
      const { k } = p;
      const h = Math.max(k - Math.abs(d - q), 0) / (k || 1);
      d = Math.min(d, q) - h * h * k * 0.25;
    }
    return d;
  }
}

// The star printed on its chest.
const starAt = (u, v) => {
  // (A square's points drawn in to a star's, ring by ring.)
  const [x, y] = [u * 2 - 1, v * 2 - 1];
  const r = Math.max(Math.abs(x), Math.abs(y));
  const a = Math.atan2(y, x);
  const p = ((((a - Math.PI / 2) / ((Math.PI * 2) / 5)) % 1) + 1) % 1;
  const t = Math.abs(p - 0.5) * 2;
  // (Straight from a point to a notch.)
  const [ro, ri] = [1, 0.42];
  const w = Math.PI / 5;
  const edge = (ro * ri * Math.sin(w)) / (ri * Math.sin(w * t) + ro * Math.sin(w * (1 - t)) || 1);
  return [Math.cos(a) * r * edge, Math.sin(a) * r * edge];
};
export const print = (B) =>
  geo(`life-print|${B.key}`, () => {
    const k = B.hip / 0.71;
    const sew = new Sewing();
    const weigh = upper(B, { elbow: false });
    const [sy] = B.shoulder;
    const trunk = new Trunk(hangs(B, { low: -0.03 }), { k: 0.03 * k });
    const parts = [trunk];
    for (const s of [-1, 1]) parts.push(new Blob([s * 0.05 * k, sy - 0.066 * k, hangs(B, { low: -0.03 })[4][2] * 0.42], [0.052 * k, 0.05 * k, 0.045 * k], { k: 0.04 * k }));
    const clay = new Whole(parts);
    const [y0, size] = B.badge;
    const r = 0.052 * size;
    const creases = topCreases(B, clay, { seed: 4, low: -0.012 * k, sleeve: (B.arm[0] * 0.52) / k });
    const out = { h: 0, x: 0, y: 0, z: 0 };
    sew.patch(16, 16, (u, v) => {
      const [x, y] = starAt(u, v);
      const { p, n } = onto(clay, [x * r, y0 + y * r, 0.5], [0, 0, -1]);
      out.h = out.x = out.y = out.z = 0;
      for (const c of creases) c(...p, n, out);
      return { p: p.map((q, i) => q + n[i] * (out.h + 0.0011 * k)), n: [n[0] - out.x, n[1] - out.y, n[2] - out.z] };
    }, 0, 1, weigh);
    return sew.done(move(0, B.hip, 0));
  });

// ---------------------------------------------------------------- trousers

// How much each point of the trousers moves with each leg, and below the knee
// with the shin.
export function lower(B) {
  const k = B.hip / 0.71;
  const L = B.hip - B.knee;
  return (x, y, z) => {
    const right = smooth(-0.022 * k, 0.022 * k, x);
    const out = [];
    let sum = 0;
    for (const [s, share, leg, knee] of [[-1, 1 - right, BONE.legL, BONE.kneeL], [1, right, BONE.legR, BONE.kneeR]]) {
      if (share < 0.01) continue;
      const d = (x - s * B.hipX) * s * Math.sin(APART) - (y - B.hip) * Math.cos(APART);
      const of = smooth(-0.055 * k, 0.075 * k, d + Math.max(0, z) * 0.35) * share;
      const low = smooth(-0.045 * k, 0.045 * k, d - L) * of;
      out.push([leg, of - low], [knee, low]);
      sum += of;
    }
    out.push([BONE.torso, 1 - sum]);
    return out;
  };
}

const down = (B, s, d, up = 0, fwd = 0) => [s * (B.hipX + Math.sin(APART) * d + Math.cos(APART) * up), B.hip - Math.cos(APART) * d + Math.sin(APART) * up, fwd];

// Trousers cut for a build: jeans (washed pale where they wear, with pockets
// and seams sewn in thread), or plain ones.
export const trousers = (B, kind = 'jeans') =>
  geo(`life-trousers|${kind}|${B.key}`, () => {
    const k = B.hip / 0.71;
    const L = B.hip - B.knee;
    const S = B.knee - B.hem;
    const jeans = kind === 'jeans';
    const sew = new Sewing();
    const weigh = lower(B);
    const [t0, t1, t2] = B.thigh;
    const [s0, s1, s2] = B.shin;
    const seat = B.seat.map(([y, w, f, b]) => [y + B.hip, w, f, b]);
    const parts = [new Trunk(seat.slice(1), { k: 0.03 * k, end: 0.02 * k, tag: 'seat' })];
    for (const s of [-1, 1]) {
      parts.push(new Cone(down(B, s, 0), down(B, s, L * 0.52), t0 * 0.93, t1 * 1.05, { k: 0.034 * k, side: s, tag: 'thigh' }));
      parts.push(new Cone(down(B, s, L * 0.5), down(B, s, L), t1 * 1.05, t2 * 1.12, { k: 0.02 * k, side: s, tag: 'thigh' }));
      parts.push(new Cone(down(B, s, L), down(B, s, L + S * 0.5), s0 * 1.12, s1 * 1.13, { k: 0.02 * k, side: s, tag: 'shin' }));
      parts.push(new Cone(down(B, s, L + S * 0.48), down(B, s, L + S * 1.06), s1 * 1.13, s2 * 1.17, { k: 0.02 * k, side: s, tag: 'shin' }));
      // Buttocks, knees and calves.
      parts.push(new Blob([s * B.hipX * 0.86, B.hip - 0.026 * k, -B.seat[3][3] * 0.52], [0.058 * k * (B.hipX / (0.068 * k)), 0.07 * k, 0.05 * k], { k: 0.03 * k, side: s, tag: 'seat' }));
      parts.push(new Blob(down(B, s, L * 0.99, 0, t2 * 0.42), [t2 * 0.78, 0.042 * k, t2 * 0.78], { k: 0.025 * k, side: s, tag: 'knee' }));
      parts.push(new Blob(down(B, s, L + S * 0.24, 0, -s0 * 0.36), [s0 * 0.86, S * 0.24, s0 * 0.86], { k: 0.03 * k, side: s, tag: 'shin' }));
    }
    const clay = new Whole(parts);
    const r = rand(jeans ? 7 : 11);
    const creases = [];
    const big = jeans ? 1 : 0.85;
    const front = (x, y, way = 1) => onto(clay, [x, y, way * 0.5], [0, 0, -way]).p;
    for (const s of [-1, 1]) {
      // Whiskers: from the crotch up and out across the front of the hip.
      for (let i = 0; i < 4; i++) {
        const y = B.hip - (0.1 - i * 0.011) * k;
        creases.push(crease(front(s * (0.016 + r() * 0.01) * k, y), front(s * (0.085 + r() * 0.025) * k, y + (0.012 + i * 0.016 + r() * 0.01) * k), (0.0088 + r() * 0.003) * k, (0.0024 + r() * 0.0013) * k * big, [0, -0.007 * k, 0]));
      }
      // Under the seat, behind.
      for (let i = 0; i < 3; i++) {
        const y = B.hip - (0.094 + i * 0.017) * k;
        creases.push(crease(front(s * 0.018 * k, y, -1), front(s * (0.095 + r() * 0.015) * k, y + (0.004 + r() * 0.012) * k, -1), (0.009 + r() * 0.002) * k, (0.003 + r() * 0.001) * k * big, [0, -0.008 * k, 0]));
      }
      const u = [s * Math.sin(APART), -Math.cos(APART), 0];
      const o = down(B, s, 0);
      const put = (d, mx, mz, w, h, tilt, span = 1.5) => creases.push(bunch(o, u, d, [mx, 0, mz], w * k, h * k * big, { tilt: tilt * k, span, r: 0.11 * k }));
      // Behind the knee, and beside it.
      put(L - 0.026 * k, 0.3 * s, -1, 0.0092, 0.0038, 0.012, 1.7);
      put(L - 0.004 * k, -0.4 * s, -1, 0.0088, 0.0044, -0.008, 1.9);
      put(L + 0.02 * k, 0.2 * s, -1, 0.0095, 0.0036, 0.012, 1.6);
      put(L - 0.05 * k, -s, 0.3, 0.0095, 0.0022, 0.016, 1.2);
      put(L + 0.045 * k, s, 0.5, 0.0098, 0.0022, -0.016, 1.3);
      // Down the thigh, long and faint.
      creases.push(crease(front(s * (B.hipX + 0.03 * k), B.hip - 0.1 * k), front(s * (B.hipX + 0.028 * k), B.hip - L * 0.8), 0.013 * k, 0.0022 * k * big, [s * 0.008 * k, 0, 0]));
      creases.push(crease(front(s * (B.hipX - 0.005 * k), B.hip - 0.14 * k, -1), front(s * (B.hipX + 0.02 * k), B.hip - L * 0.86, -1), 0.012 * k, 0.0024 * k * big, [-s * 0.008 * k, 0, 0]));
      // Bunched up over the shoe.
      const E = L + S;
      put(E - 0.022 * k, 0.5 * s, 1, 0.009, 0.0046, 0.008, 1.9);
      put(E - 0.044 * k, -0.7 * s, -1, 0.0094, 0.0044, -0.009, 1.8);
      put(E - 0.066 * k, 0.8 * s, 0.7, 0.0096, 0.0036, 0.011, 1.6);
      put(E - 0.094 * k, -0.4 * s, 1, 0.01, 0.0026, -0.012, 1.4);
      put(E - 0.13 * k, 0.6 * s, -1, 0.0105, 0.0022, 0.014, 1.3);
    }
    const E = L + S;
    const cuts = [-1, 1].map((s) => new Cut(down(B, s, E), [s * Math.sin(APART), -Math.cos(APART), 0], { radius: 0.1 * k }));
    // Paler where they wear: along the front of the thighs, on the knees and
    // the seat; dark at the seams.
    const worn = (x, y, z, n) => {
      const s = x < 0 ? -1 : 1;
      const d = (x - s * B.hipX) * s * Math.sin(APART) - (y - B.hip) * Math.cos(APART);
      const [ux, uy] = [s * Math.cos(APART), Math.sin(APART)];
      const side = Math.abs((x - s * B.hipX) * ux + (y - B.hip) * uy) / (0.055 * k);
      const mottle = noise(x * 34, y * 9, z * 34) - 0.5;
      if (!jeans) return 0.98 + mottle * 0.06;
      const f = Math.max(0, n[2]);
      const thigh = f * smooth(0.06 * k, 0.15 * k, d) * smooth(L * 0.98, L * 0.62, d) * smooth(1.05, 0.25, side);
      const knee = f * smooth(0.055 * k, 0.01 * k, Math.abs(d - L)) * smooth(1.1, 0.3, side);
      const seatOf = Math.max(0, -n[2]) * smooth(0.075 * k, 0.03 * k, Math.abs(d - 0.02 * k));
      const shin = f * smooth(L, L + 0.08 * k, d) * smooth(E, E - 0.1 * k, d) * smooth(1, 0.2, side);
      const w = clamp(thigh * 0.85 + knee * 0.7 + seatOf * 0.46 + shin * 0.36 + mottle * 0.36 * (0.3 + thigh + knee));
      return [0.88 + w * 1.35, 0.9 + w * 1.15, 0.94 + w * 0.8];
    };
    sew.skin(parts, 0.0092 * k, { cuts, weigh, creases, paint: worn, deep: 0.03 * k });
    const out = { h: 0, x: 0, y: 0, z: 0 };
    // On the cloth itself, creases and all.
    const lay = ({ p, n }, up = 0) => {
      out.h = out.x = out.y = out.z = 0;
      for (const c of creases) c(...p, n, out);
      return { p: p.map((q, i) => q + n[i] * (out.h + up)), n };
    };
    const thread = jeans ? [2.6, 1.42, 0.5] : 0.72;
    const t = 0.0009 * k;
    const stitch = (line, two = 0.0032 * k) => {
      for (const o of two ? [-two / 2, two / 2] : [0]) {
        sew.sweep(line, [[o - t, 0], [o - t * 0.6, t * 0.8], [o + t * 0.6, t * 0.8], [o + t, 0]], thread, weigh);
      }
    };
    for (const s of [-1, 1]) {
      const [cx, sx] = [Math.cos(APART), Math.sin(APART)];
      // The seam down the outside of each leg, and the inside.
      for (const way of [1, -1]) {
        const line = [];
        const from = way > 0 ? -0.01 * k : 0.12 * k;
        for (let i = 0; i <= 34; i++) {
          const d = from + ((E - 0.004 * k - from) * i) / 34;
          line.push(lay(onto(clay, down(B, s, d, way * 0.16 * k, -0.004 * k), [-s * way * cx, -way * sx, 0])));
        }
        const h = 0.0032 * k;
        sew.sweep(line, [[-h, -0.0004], [-h * 0.7, 0.0007 * k], [h * 0.7, 0.0007 * k], [h, -0.0004]], jeans ? [0.62, 0.64, 0.7] : 0.72, weigh);
        if (way > 0 && jeans) stitch(line.map(({ p, n }) => ({ p: p.map((q, i) => q + n[i] * 0.0006 * k), n })), 0.0026 * k);
      }
      // The hem.
      const u = [s * Math.sin(APART), -Math.cos(APART), 0];
      const e = edgeOf(clay, down(B, s, E - 0.001), [-u[1], u[0], 0], [0, 0, 1], 34);
      sew.sweep(e, hemOf(0.013 * k, 0.0017 * k), (i, j) => (j === 1 || j === 4 ? (jeans ? thread : 0.6) : jeans ? [0.8, 0.82, 0.88] : 0.92), weigh, { closed: true, across: [-u[0], -u[1], 0] });
      // A pocket behind.
      const [px, py] = [s * 0.056 * k * (B.hipX / (0.068 * k)), B.hip - 0.018 * k];
      const [pw, ph] = [0.03 * k, 0.034 * k];
      const pocket = (a, b) => {
        // (Pointed at the bottom, and tilted with the seat.)
        const y = b < 0 ? b * ph * (1 + 0.24 * (1 - Math.abs(a))) : b * ph;
        const x = a * pw * (1 + 0.07 * b);
        return [px + x * 0.99 - s * y * 0.09, py + y + s * x * 0.09];
      };
      const behind = ([x, y], up) => lay(onto(clay, [x, y, -0.5], [0, 0, 1]), up);
      sew.patch(10, 10, (a, b) => behind(pocket(a * 2 - 1, b * 2 - 1), 0), 0.0022 * k, jeans ? [1.08, 1.06, 1.02] : 1.02, weigh);
      const round = [[-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1]].map(([a, b]) => pocket(a * 0.88, b * 0.9));
      const line = [];
      for (let i = 0; i < round.length - 1; i++) for (let j = 0; j < 5; j++) line.push(behind(mix3(round[i], round[i + 1], j / 5), 0.002 * k));
      line.push(behind(round.at(-1), 0.002 * k));
      stitch(line);
      stitch(Array.from({ length: 11 }, (_, i) => behind(pocket((i / 10) * 1.9 - 0.95, 0.78), 0.0021 * k)));
      // (Two curves across it, as makers sew.)
      if (jeans) for (const w of [-1, 1]) stitch(Array.from({ length: 9 }, (_, i) => behind(pocket(w * (i / 8) * 0.84, -0.08 + 0.34 * Math.sin((i / 8) * Math.PI) * 0.8), 0.0021 * k)), 0);
      // The front pocket's mouth.
      const mouth = through([[s * 0.062 * k, B.hip + 0.05 * k, 0], [s * 0.072 * k, B.hip + 0.008 * k, 0], [s * 0.112 * k * (B.hipX / (0.068 * k)), B.hip - 0.016 * k, 0]], 14).map(([x, y]) => lay(onto(clay, [x, y, 0.5], [0, 0, -1])));
      const h = 0.0026 * k;
      sew.sweep(mouth, [[-h, 0], [-h * 0.6, 0.0014 * k], [h * 0.6, 0.0014 * k], [h, 0]], jeans ? [0.7, 0.72, 0.78] : 0.8, weigh);
      stitch(mouth.map(({ p, n }) => ({ p: p.map((q, i) => q + n[i] * 0.0012 * k), n })), 0.0036 * k);
    }
    if (jeans) stitch(through([[0.012 * k, B.hip + 0.03 * k, 0], [0.013 * k, B.hip - 0.035 * k, 0], [0.002 * k, B.hip - 0.062 * k, 0]], 12).map(([x, y]) => lay(onto(clay, [x, y, 0.5], [0, 0, -1]), 0.0006 * k)));
    return sew.done();
  });

// Bare legs, from under a skirt into the shoes.
export const legs = (B) =>
  geo(`life-legs|${B.key}`, () => {
    const k = B.hip / 0.71;
    const L = B.hip - B.knee;
    const S = B.knee - 0.045 * k;
    const [t0, t1, t2] = B.thigh;
    const [s0, s1, s2] = B.shin;
    const sew = new Sewing();
    for (const s of [-1, 1]) {
      const at = (d, up = 0, fwd = 0) => down(B, s, d, up, fwd * k);
      const o = (q, tag = 'leg') => ({ k: q * k, side: s, tag });
      sew.skin([
        new Cone(at(-0.02 * k), at(L * 0.55, 0, 0.004), t0 * 0.92, t1 * 0.9, o(0.03)),
        new Cone(at(L * 0.5, 0, 0.004), at(L, 0, 0.002), t1 * 0.9, t2 * 0.82, o(0.03)),
        // The kneecap, the calf behind and the shin in front.
        new Blob(at(L * 0.985, 0, 0.019), [t2 * 0.52, 0.026 * k, t2 * 0.5], o(0.02)),
        new Cone(at(L, 0, -0.002), at(L + S * 0.55, 0, -0.006), s0 * 0.76, s1 * 0.72, o(0.03)),
        new Blob(at(L + S * 0.3, s * 0.002, -0.014), [s0 * 0.78, S * 0.26, s0 * 0.74], o(0.03)),
        new Cone(at(L + S * 0.5, 0, -0.007), at(L + S, 0, -0.006), s1 * 0.72, s2 * 0.52, o(0.03)),
        ...[-1, 1].map((q) => new Blob(at(L + S * 0.965, q * 0.017 * k, -0.004), [0.012 * k, 0.014 * k, 0.014 * k], o(0.012))),
      ], 0.0095 * k, {
        weigh: lower(B),
        // Redder at the knees.
        paint: (x, y, z) => mix3([1, 1, 1], [1.05, 0.86, 0.82], smooth(0.05 * k, 0.01 * k, Math.hypot(y - B.knee, Math.max(0, 0.03 * k - z))) * 0.7),
      });
    }
    return sew.done();
  });

// ---------------------------------------------------------------- arms

// Bare arms, from inside the sleeves to the wrists.
export const arms = (B) =>
  geo(`life-arms|${B.key}`, () => {
    const k = B.hip / 0.71;
    const [L, F, rs, re, rw] = B.arm;
    const sew = new Sewing();
    const bind = bindings(B, 0);
    for (const s of [-1, 1]) {
      const [arm, fore] = s < 0 ? [BONE.armL, BONE.elbowL] : [BONE.armR, BONE.elbowR];
      const parts = [
        new Cone([0, -L * 0.1, 0], [0, -L * 0.62, 0], rs * 0.95, rs * 0.9, { k: 0.014 * k }),
        new Cone([0, -L * 0.56, 0], [0, -L, 0], rs * 0.88, re * 0.97, { k: 0.014 * k }),
        new Blob([0, -L * 0.58, rs * 0.26], [rs * 0.7, L * 0.24, rs * 0.72], { k: 0.014 * k }),
        new Blob([0, -L * 0.48, -rs * 0.28], [rs * 0.7, L * 0.28, rs * 0.7], { k: 0.014 * k }),
        new Blob([0, -L - re * 0.05, -re * 0.42], [re * 0.62, re * 0.85, re * 0.66], { k: 0.012 * k }),
        new Cone([0, -L, 0], [0, -L - F * 0.42, 0], re * 0.98, re * 0.93, { k: 0.014 * k }),
        new Cone([0, -L - F * 0.38, 0], [0, -L - F * 1.02, 0], re * 0.94, rw * 1.04, { k: 0.014 * k, flat: 0.84 }),
        // The muscles of the forearm, on its outside and its inside, and the
        // knob of bone at the wrist.
        new Blob([s * re * 0.32, -L - F * 0.2, re * 0.24], [re * 0.78, F * 0.27, re * 0.86], { k: 0.014 * k }),
        new Blob([-s * re * 0.22, -L - F * 0.24, -re * 0.18], [re * 0.76, F * 0.28, re * 0.82], { k: 0.014 * k }),
        new Blob([s * rw * 0.42, -L - F * 0.95, -rw * 0.62], [rw * 0.36, rw * 0.42, rw * 0.36], { k: 0.007 * k }),
      ];
      const at = sew.count;
      sew.skin(parts, 0.0072 * k, {
        shade: 0.55,
        weigh: (x, y) => {
          const w = smooth(0.026 * k, -0.026 * k, y + L);
          return [[arm, 1 - w], [fore, w]];
        },
        // Rosier at the elbow.
        paint: (x, y, z, n) => {
          const e = smooth(0.034 * k, 0.006 * k, Math.hypot(y + L, Math.max(0, z + re * 0.5)));
          return mix3([1, 1, 1], [1.04, 0.88, 0.84], e * 0.8 * (n[2] < 0 ? 1 : 0.3));
        },
      });
      // (Sculpted hanging straight down, and put where it is held.)
      const m = bind[arm];
      const q = new THREE.Matrix3().getNormalMatrix(m);
      const v = new THREE.Vector3();
      for (let i = at; i < sew.count; i++) {
        v.fromArray(sew.position, i * 3).applyMatrix4(m).toArray(sew.position, i * 3);
        v.fromArray(sew.normal, i * 3).applyMatrix3(q).normalize().toArray(sew.normal, i * 3);
      }
    }
    return sew.done();
  });

// ---------------------------------------------------------------- hands

// Where the knuckles are across the hand, how long each finger is and how
// thick (render/avatar.js pianoHand, which holds their joints): from the
// thumb's side.
const FINGERS = [[0.0215, 0.038, 0.0064], [0.0072, 0.043, 0.0066], [-0.0072, 0.04, 0.0064], [-0.0215, 0.032, 0.0058]];
const THUMB = { at: [0.028, -0.03, -0.004], lean: 0.35, len: 0.0385, r: 0.0072 };
// A hand, flat, fingers together, for a hand of size 1, its joints: 0 the
// palm; 1, 2 the first finger's knuckle and joint, and so on; 9 the thumb.
const flatHand = (side) =>
  geo(`life-hand|${side}`, () => {
    const x = (v) => -side * v;
    const parts = [
      // The wrist and the palm, thick at the thumb's side and the heel.
      new Cone([0, 0.006, 0], [0, -0.016, 0], 0.0135, 0.015, { k: 0.01, flat: 1.28, tag: 'palm' }),
      new Blob([x(0.013), -0.03, -0.0065], [0.0135, 0.021, 0.0105], { k: 0.01, tag: 'palm' }),
      new Blob([x(-0.017), -0.032, -0.0045], [0.0105, 0.023, 0.0098], { k: 0.01, tag: 'palm' }),
    ];
    const bones = [];
    FINGERS.forEach(([fx, len, r], i) => {
      const z = fx * 3;
      const [dx, dy] = [Math.sin(-side * z), -Math.cos(z)];
      const o = [x(fx), -0.064, 0.002];
      const P = (d, up = 0) => [o[0] + dx * d, o[1] + dy * d, o[2] + up];
      const a = len * 0.55;
      parts.push(new Cone([x(fx * 0.55), -0.016, 0.0015], [o[0], o[1], 0.0005], 0.0088, r * 1.34, { k: 0.008, tag: 'palm' }));
      parts.push(new Blob([o[0], o[1] + 0.001, 0.004], [r * 1.16, r * 1.3, r * 1.0], { k: 0.005, tag: 'palm' }));
      parts.push(new Cone(P(0), P(a), r * 1.13, r * 1.0, { k: 0.0025, tag: `f${i}` }));
      parts.push(new Blob(P(a, 0.0006), [r * 1.05, r * 1.0, r * 1.05], { k: 0.003, tag: `f${i}` }));
      parts.push(new Cone(P(a), P(len), r * 0.98, r * 0.84, { k: 0.0025, tag: `f${i}` }));
      bones.push({ o, d: [dx, dy], a, len, r, z: -side * z });
    });
    const [tx, ty, tz] = THUMB.at;
    const to = [x(tx), ty, tz];
    const [dx, dy] = [Math.sin(side * THUMB.lean), -Math.cos(THUMB.lean)];
    const T = (d, up = 0) => [to[0] + dx * d, to[1] + dy * d, to[2] + up];
    parts.push(new Cone([x(0.011), -0.008, -0.004], T(0), 0.0105, 0.0084, { k: 0.009, tag: 'thumb0' }));
    parts.push(new Cone(T(0), T(THUMB.len * 0.52), 0.0083, 0.0072, { k: 0.004, tag: 'thumb' }));
    parts.push(new Cone(T(THUMB.len * 0.5), T(THUMB.len), 0.0078, 0.0064, { k: 0.003, tag: 'thumb' }));
    const sew = new Sewing();
    // Between the fingers the clay must not run together: each point goes with
    // the finger it is nearest to.
    const near = (px, py) => {
      let best = null;
      let far = Infinity;
      bones.forEach((b, i) => {
        const s = (px - b.o[0]) * b.d[0] + (py - b.o[1]) * b.d[1];
        const w = Math.abs((px - b.o[0]) * b.d[1] - (py - b.o[1]) * b.d[0]);
        if (s > -0.012 && w < far) {
          far = w;
          best = { i, s, b };
        }
      });
      return best;
    };
    const thumbAt = (px, py, pz) => {
      const s = (px - to[0]) * dx + (py - to[1]) * dy;
      const w = Math.hypot((px - to[0]) * dy - (py - to[1]) * dx, pz - to[2]);
      return { s, w };
    };
    sew.skin(parts, 0.0027, {
      grid: { margin: 0.006 },
      shade: 0,
      weigh: (px, py, pz) => {
        const t = thumbAt(px, py, pz);
        const inThumb = smooth(-0.007, 0.007, t.s) * smooth(0.0125, 0.0085, t.w);
        const f = near(px, py);
        const a = f ? smooth(-0.006, 0.006, f.s) * (1 - inThumb) : 0;
        const b = f ? smooth(-0.005, 0.005, f.s - f.b.a) * a : 0;
        return [[0, 1 - a - inThumb], [9, inThumb], ...(f ? [[1 + f.i * 2, a - b], [2 + f.i * 2, b]] : [])];
      },
      paint: (px, py, pz, n) => {
        const t = thumbAt(px, py, pz);
        const f = near(px, py);
        const back = n[2] > 0;
        let c = [1, 1, 1];
        // The palm and the finger tips are rosier; the knuckles darker.
        if (!back) c = mix3(c, [1.08, 0.94, 0.9], 0.8);
        const [s, len, r, w] = t.w < 0.0105 && t.s > 0 ? [t.s, THUMB.len, 0.0066, Math.abs((px - to[0]) * dy - (py - to[1]) * dx)] : f ? [f.s, f.b.len, f.b.r, Math.abs((px - f.b.o[0]) * f.b.d[1] - (py - f.b.o[1]) * f.b.d[0])] : [-1, 1, 1, 1];
        if (s > 0) {
          c = mix3(c, [1.07, 0.88, 0.84], 0.55 * smooth(len * 0.6, len, s));
          if (back && f) c = mix3(c, [0.9, 0.78, 0.74], 0.6 * smooth(0.0035, 0.0008, Math.abs(s - (f.b.a ?? 0))));
          // Nails.
          const nail = back && n[2] > 0.45 && w < r * 0.68 && s > len - r * 0.55 && s < len + r * 0.62;
          if (nail) c = [1.2, 1.02, 0.98];
        } else if (back && f && Math.abs(f.s) < 0.006) c = mix3(c, [0.96, 0.83, 0.78], 0.6);
        return c;
      },
    });
    const g = sew.done();
    return g;
  });
const handBones = (() => {
  const made = new Map();
  return (side) => {
    if (!made.has(side)) {
      const out = [new THREE.Matrix4()];
      for (const [fx, len] of FINGERS) {
        const m = move(-side * fx, -0.064, 0.002).multiply(turnZ(-side * fx * 3));
        out.push(m.clone().invert(), m.clone().multiply(move(0, -len * 0.55, 0)).invert());
      }
      out.push(move(-side * THUMB.at[0], THUMB.at[1], THUMB.at[2]).multiply(turnZ(side * THUMB.lean)).invert());
      made.set(side, out);
    }
    return made.get(side);
  };
})();

// Flesh on a jointed hand (render/avatar.js pianoHand), in place of its rods.
export function fleshHand(hand, side, skin) {
  const { group, fingers, thumb } = hand;
  group.traverse((o) => {
    if (o.isMesh) o.visible = false;
  });
  const bones = [group, ...fingers.flatMap(({ knuckle, joint }) => [knuckle, joint]), thumb];
  const m = new THREE.SkinnedMesh(flatHand(side), skin);
  m.bind(new THREE.Skeleton(bones, handBones(side)), IDENTITY);
  m.boundingSphere = new THREE.Sphere(V(0, -0.05, 0), 0.12);
  m.boundingBox = new THREE.Box3().setFromCenterAndSize(V(0, -0.05, 0), V(0.1, 0.12, 0.1));
  m.castShadow = true;
  m.receiveShadow = true;
  m.raycast = nothing;
  group.add(m);
  return m;
}

// A hand hanging at rest, its fingers a little curled: the palm to the body
// and the thumb forward, size times a small one.
export const restHand = (size, side) =>
  geo(`life-rest-hand|${size}|${side}`, () => {
    const flat = flatHand(side);
    const inv = handBones(side);
    const turn = (m, x, z = 0) => m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, 0, z, 'ZXY')));
    const pose = [new THREE.Matrix4()];
    FINGERS.forEach(([fx, len], i) => {
      const curl = 0.34 + i * 0.1;
      const m = turn(move(-side * fx, -0.064, 0.002), curl, -side * fx * 3 * 0.45);
      pose.push(m, turn(m.clone().multiply(move(0, -len * 0.55, 0)), 0.42 + i * 0.09));
    });
    pose.push(turn(move(-side * THUMB.at[0], THUMB.at[1], THUMB.at[2]), 0.32, side * 0.02));
    const all = pose.map((m, i) => m.clone().multiply(inv[i]));
    const g = flat.clone();
    const { position, normal, skinIndex, skinWeight } = g.attributes;
    const face = new THREE.Matrix4().makeRotationY((side * Math.PI) / 2).multiply(new THREE.Matrix4().makeScale(size, size, size));
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const q = new THREE.Vector3();
    const r3 = new THREE.Matrix3();
    for (let i = 0; i < position.count; i++) {
      const [sp, sn] = [new THREE.Vector3(), new THREE.Vector3()];
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.getComponent(i, j);
        if (!w) continue;
        const m = all[skinIndex.getComponent(i, j)];
        sp.addScaledVector(q.copy(p).applyMatrix4(m), w);
        sn.addScaledVector(q.copy(n).applyMatrix3(r3.setFromMatrix4(m)), w);
      }
      sp.applyMatrix4(face);
      sn.applyMatrix3(r3.setFromMatrix4(face)).normalize();
      position.setXYZ(i, sp.x, sp.y, sp.z);
      normal.setXYZ(i, sn.x, sn.y, sn.z);
    }
    g.deleteAttribute('skinIndex');
    g.deleteAttribute('skinWeight');
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  });

// ---------------------------------------------------------------- shoes

// A canvas shoe: its sole at y 0 under the ankle and its toe forward (+z), size
// times a kid's. One shape for each of what it is made of.
const FOOT = [[-0.03, 0.031, 0], [0.02, 0.029, 0.001], [0.07, 0.034, 0.002], [0.1, 0.037, 0.003], [0.128, 0.03, 0.004]];
class Sole extends Trunk {
  constructor(y0, y1, grow, o = {}) {
    super([[0, 1, 1, 1], [1, 1, 1, 1]], o);
    this.lo = y0;
    this.hi = y1;
    this.grow = grow;
    this.soft = o.soft ?? 0.005;
    this.c = [0, (y0 + y1) / 2, 0.05];
    this.r = 0.13;
  }

  at(x, y, z) {
    // (Round the foot: circles from heel to toe.)
    let d = 1e3;
    for (let i = 0; i < FOOT.length - 1; i++) {
      const [z0, r0, x0] = FOOT[i];
      const [z1, r1, x1] = FOOT[i + 1];
      const t = clamp((z - z0) / (z1 - z0));
      const q = Math.hypot(x - (x0 + (x1 - x0) * t) * this.side_, z - (z0 + (z1 - z0) * t)) - (r0 + (r1 - r0) * t) - this.grow;
      const h = Math.max(0.012 - Math.abs(d - q), 0) / 0.012;
      d = Math.min(d, q) - h * h * 0.003;
    }
    // The toe turned up a little.
    const up = Math.max(0, z - 0.09) ** 2 * 2.6;
    const yy = y - up;
    const e = Math.max(this.lo - yy, yy - this.hi);
    const h = Math.max(this.soft - Math.abs(d - e), 0) / this.soft;
    return Math.max(d, e) + h * h * this.soft * 0.25;
  }
}
export function shoe(size, side) {
  const one = (name, make_) => geo(`life-shoe|${name}|${side}`, make_);
  const upperParts = () => {
    const vamp = new Sole(0.012, 0.04, -0.002, { soft: 0.03, k: 0.012, tag: 'vamp' });
    vamp.side_ = side;
    return [
      vamp,
      new Cone([0, 0.032, -0.014], [0, 0.084, -0.004], 0.0325, 0.031, { k: 0.02, flat: 0.92, tag: 'heel' }),
      new Cone([0, 0.052, 0.004], [side * 0.001, 0.028, 0.082], 0.03, 0.021, { k: 0.02, tag: 'vamp' }),
      new Blob([side * 0.003, 0.021, 0.108], [0.033, 0.021, 0.036], { k: 0.016, tag: 'toe' }),
    ];
  };
  const still = () => [[0, 1]];
  const canvas = one('canvas', () => {
    const sew = new Sewing();
    const parts = upperParts();
    const mouth = new Cut([0, 0.076, -0.002], [0, 1, -0.12], { radius: 0.06 });
    sew.skin(parts, 0.0062, {
      cuts: [mouth],
      weigh: still,
      deep: 0.028,
      creases: [crease([-0.03, 0.04, 0.07], [0.03, 0.04, 0.074], 0.004, 0.0014, [0, 0.012, 0]), crease([-0.028, 0.045, 0.055], [0.028, 0.044, 0.06], 0.004, 0.0011, [0, 0.013, 0])],
    });
    const clay = new Whole(parts);
    // Its padded top edge, and the stay the laces go through, either side.
    const e = edgeOf(clay, [0, 0.075, -0.002], [1, 0, 0], [0, 0.1, 1], 30);
    sew.sweep(e, ribOf(0.009, 0.0026), 0.86, still, { closed: true, across: [0, -1, 0] });
    return sew.done();
  });
  const white = one('white', () => {
    const sew = new Sewing();
    const sole = new Sole(0, 0.021, 0.0035, { soft: 0.007, k: 0.003 });
    sole.side_ = side;
    // (A groove round it, and the tread.)
    sew.skin([sole], 0.0058, {
      weigh: still,
      paint: (x, y, z) => {
        const up = Math.max(0, z - 0.09) ** 2 * 2.6;
        const h = y - up;
        return h < 0.0045 ? 0.5 : Math.abs(h - 0.0145) < 0.0016 ? 0.55 : 0.98 - 0.08 * noise(x * 60, y * 60, z * 60);
      },
    });
    // The rubber toe cap.
    const toe = new Sole(0.01, 0.041, 0.0, { soft: 0.03, k: 0.01 });
    toe.side_ = side;
    const clay = new Whole([toe, new Blob([side * 0.003, 0.0215, 0.108], [0.0345, 0.0225, 0.037], { k: 0.016 })]);
    sew.patch(14, 10, (u, v) => {
      const a = (u - 0.5) * 2.7;
      const b = 0.05 + v * 1.2;
      return outOf(clay, [side * 0.003, 0.012, 0.098], [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]);
    }, 0.0012, (u, v) => (v > 0.96 ? 0.6 : 0.96), still);
    // Laces, criss-cross over the tongue, and their bow.
    const spot = (x, z) => onto(new Whole(upperParts()), [x, 0.12, z], [0, -1, 0]);
    const lace = (pts, r = 0.0021) => sew.sweep(pts, [[-r, 0], [-r * 0.7, r * 0.8], [r * 0.7, r * 0.8], [r, 0]], 0.96, still);
    for (let i = 0; i < 4; i++) {
      const z = 0.032 + i * 0.0125;
      for (const w of [-1, 1]) {
        lace(Array.from({ length: 7 }, (_, j) => {
          const t = j / 6;
          const { p, n } = spot(w * (0.0125 - 0.025 * t), z + 0.0125 * t);
          return { p: p.map((v, q) => v + n[q] * (0.0012 + 0.0016 * Math.sin(Math.PI * t) + (w > 0 ? 0.0008 : 0))), n };
        }));
      }
    }
    for (const w of [-1, 1]) {
      const loop = through([[0, 0.064, 0.027], [w * 0.014, 0.068, 0.036], [w * 0.026, 0.058, 0.042], [w * 0.02, 0.057, 0.032], [0, 0.063, 0.028]], 14);
      lace(loop.map((p) => ({ p, n: [0, 0.8, 0.6] })), 0.0019);
      lace(through([[0, 0.064, 0.028], [w * 0.01, 0.062, 0.043], [w * 0.017, 0.05, 0.058]], 8).map((p) => ({ p, n: [0, 0.8, 0.6] })), 0.0019);
    }
    return sew.done();
  });
  return { canvas, white };
}

// A shoe on a foot (a knee's group, its sole at -knee), in its colours.
export function putShoe(knee, B, side, { upper: over, sole, trim }, stuffOf = 'cloth') {
  const { canvas, white } = shoe(B.foot, side);
  const a = mesh(canvas, stuff(over, stuffOf), 0, -B.knee, 0, B.foot);
  const b = mesh(white, stuff(sole, 'rubber'), 0, -B.knee, 0, B.foot);
  void trim;
  for (const m of [a, b]) {
    m.castShadow = true;
    m.receiveShadow = true;
    knee.add(m);
  }
}
