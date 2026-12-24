// The trees of a Real Island (render/life/): oaks, birches, pines, palms and
// dead ones, each grown limb by limb by the rules its kind grows by, a few of
// every kind, and each tree on the island one of them, turned and sized its
// own way. Near you in full; plainer the further off (thousands of leaves
// become a few big sprays of them).
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { LEAF } from './leaves.js';
import { HALF, MATTER } from './matter.js';
import { Solids } from './solids.js';

const { PI, cos, hypot, max, min, sin } = Math;
const GOLD = 2.399963;

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- vectors
// (Plain arrays: a tree is thousands of small sums.)
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => {
  const l = hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const side = (d) => norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));

// ---------------------------------------------------------------- shapes

// Something growing, being drawn: its wood (matter.js) and its leaves
// (leaves.js), corner by corner. Shared with plants.js.
export class Growth extends Solids {
  constructor() {
    super();
    this.leaf = { pos: [], nor: [], leaf: [], tint: [], sway: [], idx: [] };
  }

  // A branch along a path of points, each as thick as radii says; sway: how
  // far each gives in the wind.
  limb(path, radii, sides, { layer, tint = [HALF, HALF, HALF], tints = null, rough = 0.5, sway = null, phase = 0, round = null, cap = false, flute = 0 }) {
    const w = this.wood;
    const n = path.length;
    const v0 = w.pos.length / 3;
    let u = side(norm(add(path[1], path[0], -1)));
    let along = 0;
    const turns = round ?? max(1, Math.round(radii[0] * 2 * PI));
    for (let i = 0; i < n; i++) {
      const d = norm(add(path[min(n - 1, i + 1)], path[max(0, i - 1)], -1));
      u = norm(add(u, d, -dot(u, d)));
      const v = cross(d, u);
      if (i) along += hypot(...add(path[i], path[i - 1], -1));
      const t = tints ? tints[i] : tint;
      const slope = i < n - 1 ? (radii[i] - radii[i + 1]) / max(1e-3, hypot(...add(path[i + 1], path[i], -1))) : 0;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * PI * 2;
        const r = radii[i] * (1 + flute * sin(a * 5 + phase * 9) * max(0, 1 - i / (n * 0.4)));
        const o = [u[0] * cos(a) + v[0] * sin(a), u[1] * cos(a) + v[1] * sin(a), u[2] * cos(a) + v[2] * sin(a)];
        w.pos.push(path[i][0] + o[0] * r, path[i][1] + o[1] * r, path[i][2] + o[2] * r);
        const nn = norm(add(o, d, min(1, slope)));
        w.nor.push(nn[0], nn[1], nn[2]);
        w.map.push((k / sides) * turns, along);
        w.tint.push(t[0], t[1], t[2], 0);
        w.surf.push(layer, rough * 255, 0, 0);
        w.sway.push(sway ? sway[i] : 0, phase, 0);
      }
    }
    const ring = sides + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = v0 + i * ring + k;
        w.idx.push(a, a + 1, a + ring, a + 1, a + ring + 1, a + ring);
      }
    }
    if (cap) {
      const last = v0 + (n - 1) * ring;
      for (let k = 1; k < sides - 1; k++) w.idx.push(last, last + k, last + k + 1);
    }
  }

  // A twig's picture: from its foot, growing along `way`, facing `face`,
  // drooping at its tip. shade: how much light reaches it; from: the middle
  // of the mass it is part of, which it is lit as a piece of.
  spray(foot, way, face, long, wide, which, { shade = 1, tint = [HALF, HALF, HALF], sway = 0, phase = 0, flutter = 1, from = null, soft = 0.7, droop = 0.12, rows = 2, bulge = 0.1 }) {
    const w = this.leaf;
    const v0 = w.pos.length / 3;
    const across = norm(cross(way, face));
    const out = norm(cross(across, way));
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const c = add(add(foot, way, long * t), out, bulge * long * sin(t * PI) - 0);
      c[1] -= droop * long * t * t;
      for (const s of [-1, 1]) {
        const p = add(c, across, (s * wide) / 2);
        w.pos.push(p[0], p[1], p[2]);
        let nn = out;
        if (from) nn = norm(mix3(dot(out, add(p, from, -1)) < 0 ? [-out[0], -out[1], -out[2]] : out, norm(add(p, from, -1)), soft));
        w.nor.push(nn[0], nn[1], nn[2]);
        w.leaf.push(s < 0 ? 0 : 1, t, which);
        w.tint.push(tint[0], tint[1], tint[2], shade * 255);
        w.sway.push(sway, phase, flutter * (0.4 + 0.6 * t));
      }
    }
    for (let i = 0; i < rows; i++) {
      const a = v0 + i * 2;
      w.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }

  // A long leaf of its own shape (a palm's leaflet, a reed, a blade of
  // maize): along a path, as wide as widths says, folded along its middle.
  blade(path, widths, face, { tint, shade = 1, sway = 0, phase = 0, flutter = 0.6, which = LEAF.blade, fold = 0.25, up = null }) {
    const w = this.leaf;
    const v0 = w.pos.length / 3;
    const n = path.length;
    for (let i = 0; i < n; i++) {
      const d = norm(add(path[min(n - 1, i + 1)], path[max(0, i - 1)], -1));
      const a = norm(cross(d, face));
      const o = norm(cross(a, d));
      const t = i / (n - 1);
      for (const s of i === n - 1 && widths[i] < 0.004 ? [0] : [-1, 1]) {
        const p = add(add(path[i], a, s * widths[i]), o, fold * widths[i]);
        w.pos.push(p[0], p[1], p[2]);
        const nn = up ? norm(mix3(o, up, 0.4)) : o;
        w.nor.push(nn[0], nn[1], nn[2]);
        w.leaf.push(s === 0 ? 0.5 : s < 0 ? 0 : 1, t, which);
        w.tint.push(tint[0], tint[1], tint[2], shade * 255);
        w.sway.push(sway, phase, flutter * t);
      }
    }
    const count = w.pos.length / 3 - v0;
    for (let i = 0; i + 1 < n; i++) {
      const a = v0 + i * 2;
      if (a + 3 - v0 < count) w.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      else w.idx.push(a, a + 1, a + 2);
    }
  }

  // As geometry: { wood, leaf }, either null if there is none.
  geometry() {
    return { wood: toWood(this.wood), leaf: toLeaf(this.leaf) };
  }
}

const bytes4 = (a) => new THREE.BufferAttribute(new Uint8Array(a), 4, true);
const nor4 = (a) => {
  const out = new Int8Array((a.length / 3) * 4);
  for (let i = 0; i < a.length / 3; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(a[i * 3 + k] * 127);
  return new THREE.BufferAttribute(out, 4, true);
};
const index = (idx, count) => new THREE.BufferAttribute(count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1);

export function toWood(w) {
  if (!w.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(w.pos, 3));
  g.setAttribute('normal', nor4(w.nor));
  g.setAttribute('aMap', new THREE.Float32BufferAttribute(w.map, 2));
  g.setAttribute('aTint', bytes4(w.tint));
  g.setAttribute('aSurf', bytes4(w.surf));
  if (w.sway) g.setAttribute('aSway', new THREE.Float32BufferAttribute(w.sway, 3));
  g.setIndex(index(w.idx, w.pos.length / 3));
  return g;
}
export function toLeaf(w) {
  if (!w.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(w.pos, 3));
  g.setAttribute('normal', nor4(w.nor));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(w.leaf, 3));
  g.setAttribute('aTint', bytes4(w.tint));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(w.sway, 3));
  g.setIndex(index(w.idx, w.pos.length / 3));
  return g;
}

// ---------------------------------------------------------------- growing

// A branch's path: from a point, out one way, bent little by little towards
// `pull` and wandering as it goes.
export function branch(r, from, way, long, steps, { pull = [0, 1, 0], bend = 0.12, wander = 0.16 }) {
  const path = [from];
  let d = norm(way);
  let p = from;
  for (let i = 0; i < steps; i++) {
    d = norm(add(add(d, pull, bend), [r() - 0.5, r() - 0.5, r() - 0.5], wander * 2));
    p = add(p, d, long / steps);
    path.push(p);
  }
  return path;
}
const along = (path, t) => {
  const x = max(0, min(0.9999, t)) * (path.length - 1);
  const i = Math.floor(x);
  return { p: mix3(path[i], path[i + 1], x - i), d: norm(add(path[i + 1], path[i], -1)) };
};
export const taper = (n, a, b, k = 1) => Array.from({ length: n }, (_, i) => a + (b - a) * (i / (n - 1)) ** k);

// How finely each of the three pictures of a tree is made: how many sprays
// of leaves to a mass, how much bigger they are for it, how round its limbs.
const LOD = [
  { sprays: 1, size: 1, sides: 9, twigs: true, rows: 2 },
  { sprays: 0.36, size: 1.62, sides: 5, twigs: false, rows: 1 },
  { sprays: 0.13, size: 2.55, sides: 4, twigs: false, rows: 1 },
];

// A mass of leaves round a branch's end: sprays growing out from the middle
// of it, lying over one another as shingles do.
export function mass(g, r, at, size, count, lod, { which, long, crown, reach, tint, sway, squash = 0.8, hang = 0, upright = 0.3, phase = r() }) {
  const l = LOD[lod];
  const n = max(1, Math.round(count * l.sprays));
  for (let i = 0; i < n; i++) {
    // Evenly round a ball, most of them on its upper half.
    const y = 1 - ((i + 0.5) / n) * 1.62;
    const a = i * GOLD + phase * 6.28;
    const k = Math.sqrt(max(0, 1 - y * y));
    const out = [cos(a) * k, y, sin(a) * k];
    const far = 0.55 + 0.45 * r();
    const p = [at[0] + out[0] * size * far, at[1] + out[1] * size * squash * far, at[2] + out[2] * size * far];
    const turn = norm(cross(out, [r() - 0.5, r() - 0.5, r() - 0.5]));
    const way = norm(add(add(add([0, 0, 0], out, 0.55), turn, 0.75), [0, 1, 0], upright - hang));
    const face = norm(add(add(out, way, -dot(out, way)), [r() - 0.5, r() - 0.5, r() - 0.5], 0.5));
    const s = long * l.size * (0.8 + 0.4 * r());
    // The deeper in the crown, and the lower in the mass, the darker.
    const c = add(p, crown, -1);
    const deep = hypot(c[0] / reach[0], c[1] / reach[1], c[2] / reach[2]);
    const shade = max(0.16, min(1, (deep - 0.25) * 1.15)) * (0.62 + 0.38 * (y * 0.5 + 0.5)) * (0.7 + 0.3 * far);
    const t = 0.9 + 0.2 * r();
    g.spray(add(p, way, -s * 0.42), way, face, s, s, which, {
      shade,
      tint: [tint[0] * t, tint[1] * t, tint[2] * t].map((v) => min(255, v)),
      sway: sway * (0.7 + 0.5 * deep),
      phase,
      from: mix3(at, [crown[0], crown[1] - reach[1] * 0.5, crown[2]], 0.45),
      rows: l.rows,
      droop: 0.1 + hang * 0.2,
    });
  }
}

function oak(r, lod) {
  const g = new Growth();
  const l = LOD[lod];
  const H = 7.6 + r() * 1.6;
  const crown = [0, H * 0.62, 0];
  const reach = [3.9, H * 0.4, 3.9];
  const fork = 2.7 + r() * 0.5;
  const lean = [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5];
  const trunk = [[0, -0.5, 0], [0, 0.1, 0], [lean[0] * 0.2, 0.7, lean[2] * 0.2], [lean[0] * 0.6, fork * 0.62, lean[2] * 0.6], [lean[0], fork, lean[2]], [lean[0] * 1.6 + 0.1, fork + 1.3, lean[2] * 1.6], [lean[0] * 1.9, fork + 2.6, lean[2] * 2.2 + 0.1], [lean[0] * 1.5, H * 0.86, lean[2] * 1.5]];
  const give = (p) => 0.26 * max(0, p[1] / H) ** 1.8 + 0.012 * hypot(p[0], p[2]);
  g.limb(trunk, [0.62, 0.44, 0.35, 0.31, 0.28, 0.18, 0.12, 0.04], l.sides + 2, { layer: MATTER.oakbark, sway: trunk.map(give), round: 2, flute: 0.09, phase: 0.2 });
  const leaves = { which: LEAF.oak, long: 0.98, crown, reach, tint: [HALF, HALF, HALF] };
  const limbs = 7;
  for (let i = 0; i < limbs; i++) {
    const t = i / (limbs - 1);
    const from = along(trunk, 0.5 + 0.36 * t).p;
    const a = i * GOLD + (r() - 0.5) * 0.6;
    const rise = 0.42 + 0.75 * t + (r() - 0.5) * 0.25;
    const long = (3.1 - 1.1 * t) * (0.85 + 0.3 * r());
    const limb = branch(r, from, [cos(a) * cos(rise), sin(rise), sin(a) * cos(rise)], long, 6, { bend: 0.1, wander: 0.13 });
    const thick = 0.17 - 0.07 * t;
    g.limb(limb, taper(7, thick, 0.035), l.sides, { layer: MATTER.oakbark, sway: limb.map(give), phase: a % 1, round: 1 });
    const own = a % 1;
    mass(g, r, limb[6], 1.15 + 0.2 * r(), 25, lod, { ...leaves, sway: give(limb[6]), phase: own });
    for (let k = 0; k < 4; k++) {
      const s = along(limb, 0.36 + 0.17 * k);
      const sd = k & 1 ? 1 : -1;
      const w = norm(add(add(s.d, side(s.d), sd * (0.75 + 0.3 * r())), [0, 1, 0], 0.12 + 0.4 * r()));
      const sub = branch(r, s.p, w, (1.5 - 0.17 * k) * (0.8 + 0.4 * r()), 4, { bend: 0.16, wander: 0.2 });
      if (lod < 2) g.limb(sub, taper(5, thick * 0.42, 0.018), max(3, l.sides - 4), { layer: MATTER.oakbark, sway: sub.map(give), phase: own, round: 1 });
      mass(g, r, sub[4], 0.92 + 0.25 * r(), 17, lod, { ...leaves, sway: give(sub[4]), phase: own });
    }
  }
  mass(g, r, trunk[7], 1.25, 26, lod, { ...leaves, sway: give(trunk[7]), phase: 0.2 });
  return g.geometry();
}

function birch(r, lod) {
  const g = new Growth();
  const l = LOD[lod];
  const H = 8.4 + r() * 1.8;
  const crown = [0, H * 0.62, 0];
  const reach = [2.1, H * 0.42, 2.1];
  const bow = [(r() - 0.5) * 0.9, (r() - 0.5) * 0.9];
  const trunk = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [bow[0] * t * t + sin(t * 7 + bow[1]) * 0.05, -0.4 + (H + 0.3) * t, bow[1] * t * t + cos(t * 6) * 0.05];
  });
  const give = (p) => 0.42 * max(0, p[1] / H) ** 1.7 + 0.03 * hypot(p[0], p[2]);
  g.limb(trunk, taper(9, 0.17, 0.02, 0.85), l.sides + 1, { layer: MATTER.birchbark, sway: trunk.map(give), round: 1, phase: 0.1 });
  const leaves = { which: LEAF.birch, long: 0.86, crown, reach, tint: [HALF, HALF, HALF], hang: 0.75, upright: 0.05, squash: 1.15 };
  const n = 17;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const from = along(trunk, 0.32 + 0.6 * t).p;
    const a = i * GOLD + r() * 0.5;
    const rise = 0.75 + 0.35 * t;
    const long = (1.95 - 1.25 * t) * (0.75 + 0.4 * r());
    const b = branch(r, from, [cos(a) * cos(rise), sin(rise), sin(a) * cos(rise)], long, 5, { pull: [0, -1, 0], bend: 0.15, wander: 0.12 });
    if (lod < 2) g.limb(b, taper(6, 0.042 - 0.022 * t, 0.008), max(3, l.sides - 4), { layer: MATTER.birchbark, tint: [122, 108, 98], sway: b.map(give), phase: a % 1, round: 1 });
    mass(g, r, b[5], 0.62 + 0.14 * r(), 15, lod, { ...leaves, sway: give(b[5]), phase: a % 1 });
    if (t < 0.75) mass(g, r, b[3], 0.5 + 0.12 * r(), 9, lod, { ...leaves, sway: give(b[3]), phase: a % 1 });
  }
  mass(g, r, trunk[8], 0.55, 12, lod, { ...leaves, hang: 0.3, sway: give(trunk[8]), phase: 0.1 });
  return g.geometry();
}

// A pine by the sea: a crooked trunk, red above, its needles in flat clouds
// at the ends of bare limbs.
function pine(r, lod) {
  const g = new Growth();
  const l = LOD[lod];
  const H = 8.6 + r() * 2.4;
  const crown = [0, H * 0.66, 0];
  const reach = [3.1, H * 0.38, 3.1];
  const sweep = r() * 6.28;
  const how = 0.35 + 0.8 * r();
  const trunk = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    const o = how * sin(t * 3.4) * 0.8 + how * 0.5 * t * t;
    return [cos(sweep) * o + sin(t * 9) * 0.07, -0.4 + (H + 0.1) * t, sin(sweep) * o + cos(t * 8) * 0.07 - 0.07];
  });
  const give = (p) => 0.24 * max(0, p[1] / H) ** 1.9 + 0.016 * hypot(p[0], p[2]);
  const low = [150, 142, 140];
  const high = [226, 170, 138];
  const red = (p) => mix3(low, high, max(0, min(1, (p[1] / H - 0.35) * 2.2)));
  g.limb(trunk, taper(10, 0.31, 0.04, 0.8), l.sides + 1, { layer: MATTER.pinebark, tints: trunk.map(red), sway: trunk.map(give), round: 2, phase: 0.3 });
  const leaves = { which: LEAF.pine, long: 0.82, crown, reach, tint: [HALF, HALF, HALF], squash: 0.42, upright: 0.95 };
  const rings = 6;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const n = 3 + (i < 4 ? 1 : 0);
    const start = r() * 6.28;
    for (let k = 0; k < n; k++) {
      if (r() < 0.1) continue;
      const from = along(trunk, 0.42 + 0.5 * t + (r() - 0.5) * 0.05).p;
      const a = start + (k / n) * 6.28 + (r() - 0.5) * 0.7;
      const rise = 0.12 + 0.5 * t + (r() - 0.5) * 0.3;
      const long = (2.9 - 1.9 * t) * (0.62 + 0.55 * r());
      const b = branch(r, from, [cos(a) * cos(rise), sin(rise), sin(a) * cos(rise)], long, 5, { bend: 0.11, wander: 0.22 });
      g.limb(b, taper(6, 0.088 - 0.045 * t, 0.018), max(3, l.sides - 3), { layer: MATTER.pinebark, tints: b.map(red), sway: b.map(give), phase: a % 1, round: 1 });
      const own = a % 1;
      mass(g, r, add(b[5], [0, 0.12, 0]), 0.78 + 0.25 * r(), 20, lod, { ...leaves, sway: give(b[5]), phase: own });
      if (long > 1.2) {
        for (const sd of [-1, 1]) {
          const s = along(b, 0.5 + 0.2 * r());
          const end = add(add(s.p, side(s.d), sd * (0.5 + 0.35 * r())), [0, 0.22, 0]);
          if (lod < 2) g.limb([s.p, mix3(s.p, end, 0.5), end], [0.03, 0.022, 0.012], 3, { layer: MATTER.pinebark, tint: high, sway: [give(s.p), give(end), give(end)], phase: own, round: 1 });
          mass(g, r, end, 0.6 + 0.2 * r(), 13, lod, { ...leaves, sway: give(end), phase: own });
        }
      }
    }
  }
  mass(g, r, add(trunk[9], [0, 0.1, 0]), 0.85, 20, lod, { ...leaves, squash: 0.6, sway: give(trunk[9]), phase: 0.3 });
  return g.geometry();
}

function palm(r, lod) {
  const g = new Growth();
  const l = LOD[lod];
  const H = 5.6 + r() * 2;
  const a0 = r() * 6.28;
  const lean = 0.7 + r() * 1.3;
  const trunk = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const o = lean * (t ** 1.7);
    return [cos(a0) * o, -0.4 + (H + 0.4) * t - lean * 0.12 * t * t, sin(a0) * o];
  });
  const give = (p) => 0.34 * max(0, p[1] / H) ** 1.8;
  g.limb(trunk, [0.33, 0.24, 0.19, 0.17, 0.16, 0.15, 0.145, 0.14, 0.13], l.sides + 1, { layer: MATTER.palmbark, sway: trunk.map(give), round: 1, phase: 0.1 });
  const top = trunk[8];
  const n = 21;
  const pairs = [30, 15, 8][lod];
  for (let i = 0; i < n; i++) {
    const age = (i + r() * 0.6) / n;
    const a = i * GOLD;
    const rise = 1.35 - 1.75 * age;
    const long = 2.7 + 0.7 * r() - 0.5 * Math.abs(age - 0.5);
    const rib = [top];
    let d = [cos(a) * cos(rise), sin(rise), sin(a) * cos(rise)];
    const K = lod === 2 ? 5 : 8;
    for (let k = 0; k < K; k++) {
      d = norm(add(d, [0, -1, 0], (0.1 + 0.18 * (k / K)) * (8 / K)));
      rib.push(add(rib[k], d, long / K));
    }
    const phase = (a * 0.37) % 1;
    const sway = give(top);
    const dry = age > 0.88;
    const green = dry ? [196, 168, 110] : mix3([172, 196, 92], [128, 160, 74], age);
    if (lod < 2) g.limb(rib, taper(K + 1, 0.034, 0.006), 4, { layer: MATTER.stalk, tint: dry ? [150, 120, 80] : [150, 150, 78], sway: rib.map((_, k) => sway + 0.16 * (k / K) ** 2), phase, round: 1 });
    for (let k = 0; k < pairs; k++) {
      const t = 0.12 + (0.88 * (k + 0.5)) / pairs;
      const s = along(rib, t);
      const len = 0.66 * sin(PI * min(1, t * 0.88 + 0.1)) ** 0.75;
      const acr = norm(cross(s.d, [0, 1, 0]));
      const upw = norm(cross(acr, s.d));
      const wide = ([0.021, 0.036, 0.062][lod]) * (1.15 - 0.5 * t);
      for (const sd of [-1, 1]) {
        const w = norm(add(add(add([0, 0, 0], acr, sd * 0.86), s.d, 0.62 + 0.3 * t), upw, 0.2 - 0.25 * age + (r() - 0.5) * 0.14));
        const p1 = add(add(s.p, w, len * 0.52), [0, -1, 0], len * 0.06);
        const p2 = add(add(s.p, w, len * 0.95), [0, -1, 0], len * (0.24 + 0.2 * age));
        const path = lod ? [s.p, p1, p2] : [s.p, mix3(s.p, p1, 0.5), p1, mix3(p1, p2, 0.55), p2];
        const widths = lod ? [wide * 0.7, wide, 0] : [wide * 0.6, wide, wide * 0.95, wide * 0.6, 0];
        g.blade(path, widths, upw, { tint: green.map((v) => v * (0.88 + 0.24 * r())), shade: 0.42 + 0.58 * (1 - age * 0.7) * (0.5 + 0.5 * min(1, t * 2.5)), sway: sway + 0.16 * t * t, phase, flutter: 0.5, up: [0, 1, 0] });
      }
    }
  }
  // A few coconuts under them.
  const nuts = 3 + Math.floor(r() * 5);
  for (let i = 0; i < nuts && lod < 2; i++) {
    const a = i * GOLD;
    const c = [top[0] + cos(a) * 0.21, top[1] - 0.16 - 0.08 * r(), top[2] + sin(a) * 0.21];
    g.limb([add(c, [0, 0.13, 0]), add(c, [0, 0.07, 0]), c, add(c, [0, -0.08, 0]), add(c, [0, -0.14, 0])], [0.01, 0.09, 0.115, 0.08, 0.005], 7, { layer: MATTER.stalk, tint: i % 3 ? [122, 140, 60] : [132, 98, 62], sway: [0, 1, 2, 3, 4].map(() => give(top)), round: 1 });
  }
  return g.geometry();
}

function snag(r, lod) {
  const g = new Growth();
  const l = LOD[lod];
  const H = 5.2 + r() * 1.8;
  const bow = (r() - 0.5) * 1.1;
  const trunk = Array.from({ length: 8 }, (_, i) => {
    const t = i / 7;
    return [bow * t * t + sin(t * 8) * 0.06, -0.4 + (H + 0.4) * t, cos(t * 7) * 0.08 - 0.08];
  });
  const still = (p) => 0.05 * max(0, p[1] / H) ** 2;
  g.limb(trunk, [0.46, 0.34, 0.27, 0.24, 0.2, 0.16, 0.12, 0.06], l.sides + 2, { layer: MATTER.deadwood, sway: trunk.map(still), round: 2, flute: 0.14, phase: 0.4 });
  for (let i = 0; i < 8; i++) {
    const from = along(trunk, 0.36 + 0.075 * i).p;
    const a = i * GOLD + r();
    const rise = 0.3 + 0.5 * r();
    const long = (1.9 - 0.13 * i) * (0.35 + 0.8 * r());
    const b = branch(r, from, [cos(a) * cos(rise), sin(rise), sin(a) * cos(rise)], long, 5, { bend: 0.08, wander: 0.3 });
    g.limb(b, taper(6, 0.085, 0.014), max(3, l.sides - 3), { layer: MATTER.deadwood, sway: b.map(still), phase: 0.2, round: 1 });
    if (lod < 2) {
      for (let k = 0; k < 2; k++) {
        const s = along(b, 0.4 + 0.3 * k);
        const t = branch(r, s.p, add(s.d, side(s.d), k ? 1 : -1), 0.5 + 0.4 * r(), 3, { bend: 0.1, wander: 0.35 });
        g.limb(t, taper(4, 0.028, 0.006), 3, { layer: MATTER.deadwood, sway: t.map(still), phase: 0.2, round: 1 });
      }
    }
  }
  return g.geometry();
}

// A katsura: several stems from one foot, reaching up, its round leaves in
// tiers, gold in autumn.
const katsura = (big) => (r, lod) => {
  const g = new Growth();
  const l = LOD[lod];
  const k = big ? 1.55 : 1;
  const H = (8 + r() * 1.4) * k;
  const crown = [0, H * 0.58, 0];
  const reach = [2.9 * k, H * 0.44, 2.9 * k];
  const give = (p) => 0.26 * max(0, p[1] / H) ** 1.8 + 0.012 * hypot(p[0], p[2]);
  const stems = big ? 6 : 4;
  const leaves = { which: LEAF.heart, long: 0.92, crown, reach, squash: 0.72, upright: 0.15, hang: 0.2 };
  for (let i = 0; i < stems; i++) {
    const a = i * GOLD + r() * 0.4;
    const out = i ? 0.16 + 0.1 * r() : 0.03;
    const stem = branch(r, [cos(a) * (i ? 0.2 * k : 0), -0.4, sin(a) * (i ? 0.2 * k : 0)], [cos(a) * out, 1, sin(a) * out], H * (i ? 0.8 + 0.14 * r() : 1), 8, { bend: 0.05, wander: 0.05 });
    g.limb(stem, taper(9, (i ? 0.2 : 0.27) * k, 0.03, 0.9), l.sides, { layer: MATTER.oakbark, tint: [198, 186, 170], sway: stem.map(give), phase: a % 1, round: 1, flute: 0.06 });
    for (let j = 0; j < 7; j++) {
      const s = along(stem, 0.34 + 0.1 * j);
      const b = a + j * GOLD;
      const long = (1.9 - 0.2 * j) * k * (0.7 + 0.4 * r());
      const w = branch(r, s.p, [cos(b), 0.35, sin(b)], long, 4, { pull: [0, -1, 0], bend: 0.05, wander: 0.14 });
      if (lod < 2) g.limb(w, taper(5, 0.05 * k, 0.012), max(3, l.sides - 4), { layer: MATTER.oakbark, tint: [190, 176, 160], sway: w.map(give), phase: a % 1, round: 1 });
      const t = 0.5 + 0.5 * r();
      mass(g, r, w[4], (0.8 + 0.25 * r()) * k, 15, lod, { ...leaves, tint: [HALF, 150 + 50 * t, 150 + 40 * t], sway: give(w[4]), phase: a % 1 });
    }
    mass(g, r, stem[8], 0.95 * k, 18, lod, { ...leaves, tint: [HALF, 172, 160], sway: give(stem[8]), phase: a % 1 });
  }
  return g.geometry();
};

const KINDS = {
  [B.KATSURA_TREE]: { grow: katsura(false), sorts: 2, size: [0.9, 1.1], tall: 9, wide: 3.6 },
  [B.KATSURA_GIANT]: { grow: katsura(true), sorts: 1, size: [0.95, 1.08], tall: 14, wide: 5.6 },
  [B.WILD_OAK]: { grow: oak, sorts: 3, size: [0.86, 1.14], tall: 9, wide: 4.6 },
  [B.WILD_BIRCH]: { grow: birch, sorts: 3, size: [0.84, 1.12], tall: 10, wide: 2.8 },
  [B.WILD_PINE]: { grow: pine, sorts: 3, size: [0.82, 1.14], tall: 11, wide: 3.8 },
  [B.WILD_PALM]: { grow: palm, sorts: 3, size: [0.9, 1.12], tall: 8, wide: 4 },
  [B.WILD_SNAG]: { grow: snag, sorts: 2, size: [0.9, 1.1], tall: 7, wide: 2.4 },
};

// How far each picture of a tree is used to, by the picture quality.
const REACH = { high: [38, 95], medium: [24, 60], low: [12, 34] };

const grown = new Map();
// A kind of tree's shape, one of its sorts, at one of three finenesses; null
// if it has not been grown yet and there is no time left to (`until`).
function shapeOf(id, sort, lod, until = Infinity) {
  const key = `${id}|${sort}|${lod}`;
  let s = grown.get(key);
  if (!s && performance.now() > until) return null;
  if (!s) grown.set(key, (s = KINDS[id].grow(seeded(id * 977 + sort * 131 + 5), lod)));
  return s;
}

export const hash = (x, z, k) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// The tree whose foot is at [x, y, z, id]: its size, turn and tint, its own.
function standAt(ground, [x, y, z, id]) {
  const k = KINDS[id];
  const s = k.size[0] + (k.size[1] - k.size[0]) * hash(x, z, 1);
  const px = x + 0.5;
  const pz = z + 0.5;
  const on = ground.surfaceIn(x, z, px, pz);
  const h = Math.abs(on - y) < 2 ? on : y;
  const m = new THREE.Matrix4().compose(tmpV.set(px, h, pz), tmpQ.setFromAxisAngle(UP, hash(x, z, 2) * 6.2832), tmpS.set(s, s * (0.94 + 0.14 * hash(x, z, 3)), s));
  const warm = hash(x, z, 4);
  const light = 0.9 + 0.2 * hash(x, z, 5);
  return { id, sort: Math.floor(hash(x, z, 6) * k.sorts), m, x: px, y: h, z: pz, r: k.wide * s, tall: k.tall * s, tint: [light * (0.92 + 0.2 * warm), light, light * (1.02 - 0.14 * warm)], lod: -1 };
}

// One tree on its own, for a picture of it (photo.js): its meshes.
export function treeAlone(ground, mats, foot) {
  if (!KINDS[foot[3]]) return [];
  const t = standAt(ground, foot);
  const shape = shapeOf(t.id, t.sort, 1);
  return ['wood', 'leaf'].filter((part) => shape[part]).map((part) => {
    const m = new THREE.Mesh(shape[part], mats[part]);
    m.applyMatrix4(t.m);
    return m;
  });
}

export class Trees {
  // mats: { wood, leaf, woodDepth, leafDepth }; far: the island's far shadows.
  constructor(world, ground, mats, far, quality) {
    this.world = world;
    this.ground = ground;
    this.mats = mats;
    this.far = far;
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'trees';
    this.beds = new Map();
    this.list = [];
    this.casts = [];
    this.eye = new THREE.Vector3(1e9, 0, 0);
    this.look = new THREE.Vector3();
  }

  // Where they stand: feet, [x, y, z, block] each (index.js findTrees).
  plant(feet) {
    this.list = feet.filter((f) => KINDS[f[3]]).map((f) => standAt(this.ground, f));
    for (const bed of this.beds.values()) bed.clear();
    this.eye.x = 1e9;
    this.uncast = true;
  }

  // Each kind's and sort's trees, all of them, for the far shadows: once
  // every shape has been grown.
  castFar(until) {
    for (const t of this.list) if (!shapeOf(t.id, t.sort, 1, until)) return;
    this.uncast = false;
    for (const c of this.casts) {
      this.far.remove(c);
      c.dispose();
    }
    this.casts = [];
    this.group.updateWorldMatrix(true, false);
    const by = new Map();
    for (const t of this.list) {
      const key = `${t.id}|${t.sort}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(t);
    }
    for (const trees of by.values()) {
      const shape = shapeOf(trees[0].id, trees[0].sort, 1);
      for (const part of ['wood', 'leaf']) {
        if (!shape[part]) continue;
        const mesh = new THREE.InstancedMesh(shape[part], this.mats[`${part}Depth`], trees.length);
        trees.forEach((t, i) => mesh.setMatrixAt(i, t.m));
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(this.group.matrixWorld);
        this.far.add(mesh, { material: this.mats[`${part}Depth`] });
        this.casts.push(mesh);
      }
    }
  }

  setQuality(quality) {
    this.quality = quality;
    this.eye.x = 1e9;
  }

  // Which trees to draw, and how finely, from where the camera is.
  update(camera, shadowReach, budget = 5) {
    const until = performance.now() + budget;
    camera.getWorldDirection(tmpD);
    if (this.uncast && !this.stale) this.castFar(until);
    if (this.eye.distanceToSquared(camera.position) < 0.36 && tmpD.dot(this.look) > 0.9985 && !this.stale) return;
    this.stale = false;
    this.eye.copy(camera.position);
    this.look.copy(tmpD);
    frustum.setFromProjectionMatrix(tmpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const [near, mid] = REACH[this.quality] ?? REACH.low;
    const show = new Map();
    for (const t of this.list) {
      const d = hypot(t.x - this.eye.x, t.z - this.eye.z);
      if (d > shadowReach + 10) {
        sphere.center.set(t.x, t.y + t.tall * 0.5, t.z);
        sphere.radius = t.tall * 0.62 + 2.5;
        if (!frustum.intersectsSphere(sphere)) continue;
      }
      // (A little slack either way, so none flickers between two.)
      let lod = d < near ? 0 : d < mid ? 1 : 2;
      if (t.lod >= 0 && t.lod !== lod && Math.abs(d - (min(t.lod, lod) === 0 ? near : mid)) < 2.5) lod = t.lod;
      // (Not grown yet: as another of its pictures meanwhile, or not at all.)
      if (!shapeOf(t.id, t.sort, lod, until)) {
        this.stale = true;
        lod = [1, 0, 2].find((o) => shapeOf(t.id, t.sort, o, 0));
        if (lod === undefined) continue;
      }
      t.lod = lod;
      const key = `${t.id}|${t.sort}|${lod}`;
      let l = show.get(key);
      if (!l) show.set(key, (l = []));
      l.push(t);
    }
    for (const [key, bed] of this.beds) if (!show.has(key)) bed.clear();
    for (const [key, trees] of show) {
      let bed = this.beds.get(key);
      if (!bed) this.beds.set(key, (bed = new Bed(this, trees[0])));
      bed.fill(trees);
    }
  }

  // Whether some are still to be grown.
  get busy() {
    return Boolean(this.stale || this.uncast);
  }

  dispose() {
    this.group.removeFromParent();
    for (const bed of this.beds.values()) bed.dispose();
    for (const c of this.casts) c.dispose();
    this.beds.clear();
  }
}

// All the trees of one shape there are to draw now.
class Bed {
  constructor(owner, { id, sort, lod }) {
    this.owner = owner;
    this.shape = shapeOf(id, sort, lod);
    this.lod = lod;
    this.room = 0;
    this.meshes = [];
  }

  make(n) {
    this.dispose();
    this.room = Math.ceil(n * 1.4) + 4;
    const { group, mats } = this.owner;
    for (const part of ['wood', 'leaf']) {
      if (!this.shape[part]) continue;
      const m = new THREE.InstancedMesh(this.shape[part], mats[part], this.room);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (part === 'leaf') m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.room * 3).fill(1), 3);
      m.customDepthMaterial = mats[`${part}Depth`];
      m.castShadow = this.lod < 2;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.matrixWorldNeedsUpdate = true;
      m.name = `tree ${part}`;
      group.add(m);
      this.meshes.push(m);
    }
  }

  fill(trees) {
    if (trees.length > this.room) this.make(trees.length);
    for (const m of this.meshes) {
      m.count = trees.length;
      m.visible = true;
      for (let i = 0; i < trees.length; i++) {
        m.setMatrixAt(i, trees[i].m);
        if (m.instanceColor) m.instanceColor.setXYZ(i, ...trees[i].tint);
      }
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, trees.length * 16);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  clear() {
    for (const m of this.meshes) m.visible = false;
  }

  dispose() {
    for (const m of this.meshes) {
      this.owner.group.remove(m);
      // (Its shape is kept, for the next island.)
      m.dispose();
    }
    this.meshes = [];
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpD = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpM = new THREE.Matrix4();
const frustum = new THREE.Frustum();
const sphere = new THREE.Sphere();

// Where an island's trees stand (feet: [x, y, z, block] each), and how much
// of the forest's floor is under them (litter: 0 to 1, column by column).
export function treesOf(world) {
  const { W, D, H, blocks } = world;
  const feet = [];
  const litter = new Float32Array(W * D);
  for (let i = 0; i < blocks.length; i++) {
    if (!B.isTreeFoot(blocks[i])) continue;
    const y = i % H;
    const c = (i - y) / H;
    feet.push([Math.floor(c / D), y, c % D, blocks[i]]);
  }
  for (const [x, , z, id] of feet) {
    const [reach, most] = LITTER[id] ?? [0, 0];
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        const d = Math.hypot(dx, dz) / (reach + 0.5);
        if (d > 1 || x + dx < 0 || z + dz < 0 || x + dx >= W || z + dz >= D) continue;
        const c = (x + dx) * D + z + dz;
        litter[c] = Math.min(0.92, Math.max(litter[c], most * (1 - d * d)) + 0.15 * most * (1 - d));
      }
    }
  }
  return { feet, litter };
}

// How far round each kind of tree its leaves lie, and how thick.
const LITTER = {
  [B.WILD_OAK]: [5, 0.8],
  [B.WILD_PINE]: [4, 0.95],
  [B.WILD_BIRCH]: [3, 0.45],
  [B.WILD_SNAG]: [2, 0.4],
};
