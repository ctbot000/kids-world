// What every sweet (render/sweets/) is mixed in: a Batter takes surfaces,
// tubes, turned shapes, lumps and sculpted skins, each with the colour and the
// look of what it is made of at every corner, and comes out as one shape, so a
// whole plate of cakes is one draw. It is mixed in pieces, first what stays
// (the plate), then each bite, so the same shape shows however many are left.
//
// A corner's look (LOOKS) is what glaze.js reads to draw it: how rough and how
// glazed it is, how far light goes into it, and the small things on it too
// fine to model: grain, the holes of a crumb, sugar. How much light gets down
// to it between everything else (`ao`) is worked out here, once it is all
// laid out: dark under a cookie and in the folds of cream.
import * as THREE from '../../../vendor/three.module.js';
import { SimplexNoise } from '../../../vendor/three-addons/math/SimplexNoise.js';
import { Rng } from '../../shared/rng.js';
import { normalAt, skinOver } from '../dog-sculpt.js';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

const simplex = new SimplexNoise({ random: ((rng) => () => rng.next())(new Rng(11)) });
// Smooth noise at a point, -1 to 1; the same in a few finer and finer layers;
// and with sharp ridges where it crosses 0 (0 to 1), as cracks run.
export const noise = (x, y, z) => simplex.noise3d(x, y, z);
export const fbm = (x, y, z, octaves = 3) => {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * simplex.noise3d(x, y, z);
    x = x * 2.03 + 11.7;
    y = y * 2.03 - 4.1;
    z = z * 2.03 + 7.9;
    amp *= 0.5;
  }
  return sum;
};
export const ridge = (x, y, z) => 1 - Math.abs(simplex.noise3d(x, y, z));

// How far something poured over an edge has run down it at angle a: n tongues
// of it round the whole edge, each about `wide` to either side (radians) and
// up to 1 long, rounded at the end and where they leave the edge.
export function drips(seed, n, wide = 0.2, least = 0.25) {
  const rng = new Rng(seed * 131 + n);
  const list = Array.from({ length: n }, (_, i) => ({ a: ((i + 0.2 + 0.6 * rng.next()) / n) * TAU, w: wide * (0.75 + 0.5 * rng.next()), l: lerp(least, 1, rng.next()) }));
  return (a) => {
    let best = 0;
    for (const d of list) {
      const x = Math.abs(((((a - d.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI) / d.w;
      if (x < 1) best = Math.max(best, d.l * (1 - smooth(0.12, 1, x)));
    }
    return best;
  };
}

// Balls of radius r dropped one by one into a round dish (R across inside), or
// a heap on a plate, each settling as low as it finds: [x, y, z] of each, y up
// from the floor. tries: how hard each looks for the lowest place.
export function heap(n, r, R, rng, { tries = 14, floor = null } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let k = 0; k < tries; k++) {
      const a = rng.next() * TAU;
      const d = Math.sqrt(rng.next()) * (R - r);
      const x = Math.sin(a) * d;
      const z = Math.cos(a) * d;
      let y = r + (floor ? floor(x, z) : 0);
      for (const [px, py, pz] of out) {
        const q = (px - x) ** 2 + (pz - z) ** 2;
        if (q < 4 * r * r) y = Math.max(y, py + Math.sqrt(4 * r * r - q));
      }
      // Heaped in the middle: low there counts for more.
      const cost = y + d * 0.25;
      if (!best || cost < best[3]) best = [x, y, z, cost];
    }
    out.push(best.slice(0, 3));
  }
  return out;
}

// What things are made of. rough: 0 a mirror, 1 chalk; coat: a clear shiny
// layer over it; soft: how far light goes in and comes out again (from 0.6 up
// it also shines through, as a gummy does); metal: foil and steel; grain: how
// uneven it is, `fine` how small those bumps are; pores: the little holes of
// a crumb; sugar: crystals on it.
const look = (rough, coat, soft, more = {}) => ({ rough, coat, soft, metal: 0, grain: 0, fine: 0.4, pores: 0, sugar: 0, ...more });
export const LOOKS = {
  china: look(0.22, 1, 0.1),
  glass: look(0.04, 1, 0),
  steel: look(0.22, 0, 0, { metal: 1 }),
  gold: look(0.3, 0, 0, { metal: 1, grain: 0.05 }),
  foil: look(0.24, 0.3, 0, { metal: 0.9, grain: 0.5, fine: 0.3 }),
  paper: look(0.85, 0, 0.3, { grain: 0.12, fine: 0.9 }),
  card: look(0.55, 0.35, 0.05, { grain: 0.04, fine: 0.8 }),
  wood: look(0.6, 0.12, 0.05, { grain: 0.06, fine: 0.9 }),
  dough: look(0.62, 0.12, 0.3, { grain: 0.3, fine: 0.5, pores: 0.12 }),
  crust: look(0.72, 0, 0.18, { grain: 0.6, fine: 0.45, pores: 0.25 }),
  crumb: look(0.95, 0, 0.35, { grain: 0.5, fine: 0.55, pores: 1 }),
  glaze: look(0.28, 1, 0.35, { grain: 0.05, fine: 0.12 }),
  icing: look(0.42, 0.45, 0.4, { grain: 0.08, fine: 0.3 }),
  cream: look(0.5, 0.25, 0.55, { grain: 0.1, fine: 0.3 }),
  chocolate: look(0.34, 0.5, 0.06, { grain: 0.07, fine: 0.2 }),
  ganache: look(0.2, 0.9, 0.05, { grain: 0.03, fine: 0.12 }),
  cocoa: look(0.98, 0, 0.1, { grain: 0.7, fine: 0.85 }),
  shell: look(0.52, 0.18, 0.3, { grain: 0.12, fine: 0.8 }),
  candy: look(0.12, 1, 0.45, { grain: 0.03, fine: 0.1 }),
  gummy: look(0.3, 0.12, 1, { grain: 0.05, fine: 0.25 }),
  sugared: look(0.6, 0, 0.6, { grain: 0.15, fine: 0.5, sugar: 1 }),
  berry: look(0.24, 0.85, 0.5, { grain: 0.1, fine: 0.35 }),
  leaf: look(0.55, 0.2, 0.35, { grain: 0.3, fine: 0.4 }),
  ice: look(0.45, 0.3, 0.6, { grain: 0.55, fine: 0.4, pores: 0.12 }),
  milk: look(0.12, 0.8, 0.6),
  // Of food and kitchens (render/food): a waxy skin, a citrus peel, a fuzzy
  // skin, juicy flesh, rice, noodles, broth and sauce, meat, what is fried crisp.
  skin: look(0.3, 0.7, 0.24, { grain: 0.1, fine: 0.35 }),
  peel: look(0.42, 0.45, 0.32, { grain: 0.16, fine: 0.8, pores: 0.3 }),
  fuzz: look(0.92, 0, 0.5, { grain: 0.22, fine: 0.95 }),
  flesh: look(0.26, 0.6, 0.55, { grain: 0.24, fine: 0.5 }),
  root: look(0.62, 0.1, 0.25, { grain: 0.4, fine: 0.55 }),
  rice: look(0.4, 0.35, 0.55, { grain: 0.05, fine: 0.6 }),
  noodle: look(0.26, 0.6, 0.5, { grain: 0.05, fine: 0.5 }),
  sauce: look(0.16, 0.95, 0.25, { grain: 0.12, fine: 0.35 }),
  broth: look(0.05, 1, 0.2),
  meat: look(0.5, 0.35, 0.22, { grain: 0.65, fine: 0.5 }),
  fried: look(0.62, 0.22, 0.2, { grain: 1, fine: 0.5, pores: 0.25 }),
  enamel: look(0.1, 1, 0.04),
  plastic: look(0.38, 0.3, 0.1, { grain: 0.03, fine: 0.9 }),
  brushed: look(0.34, 0, 0, { metal: 1, grain: 0.05, fine: 0.9 }),
  iron: look(0.52, 0.12, 0, { metal: 0.35, grain: 0.4, fine: 0.9 }),
  stone: look(0.8, 0.05, 0.05, { grain: 0.5, fine: 0.8 }),
  cloth: look(0.95, 0, 0.3, { grain: 0.35, fine: 1 }),
};
const KEYS = ['rough', 'coat', 'soft', 'metal', 'grain', 'fine', 'pores', 'sugar'];

const tmpColor = new THREE.Color();
const tmpV = new THREE.Vector3();
const tmpN3 = new THREE.Matrix3();
const IDENTITY = new THREE.Matrix4();
const cached = new Map();
// A colour in the light's own numbers, once for each name.
export const ink = (c) => {
  if (c?.isColor) return c;
  let k = cached.get(c);
  if (!k) cached.set(c, (k = new THREE.Color(c)));
  return k;
};
export const blend = (a, b, t) => new THREE.Color().copy(ink(a)).lerp(ink(b), t);

// Where a part goes: turned (radians), sized and put at x, y, z.
export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, sy, sz));
// The same, its own up along `up`, turned `spin` round that.
export const standing = (x, y, z, up, spin = 0, s = 1, sy = s, sz = s) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmpV.set(...up).normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, sy, sz));
};
export const times = (...ms) => ms.reduce((a, m) => a.multiply(m), new THREE.Matrix4());

// Each corner's way out: the triangles round it added up, bigger ones more.
function normalsOf(pos, idx) {
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      nor[k] += nx;
      nor[k + 1] += ny;
      nor[k + 2] += nz;
    }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l;
    nor[i + 1] /= l;
    nor[i + 2] /= l;
  }
  return nor;
}

export class Batter {
  // q: how finely it is all made, 1 for close up and less for far off.
  constructor(q = 1) {
    this.q = q;
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.fin = [];
    this.mic = [];
    this.idx = [];
    // Where each piece ends among the triangles, the plate's end first.
    this.cuts = [];
    // Those that are there only while from lo to hi pieces are left:
    // [lo, hi, from, to], where among the triangles (Tray.only).
    this.spells = [];
  }

  // A count of segments, as fine as this one is made.
  n(count, least = 3) {
    return Math.max(least, Math.round(count * this.q));
  }

  // What comes after this is the next piece.
  piece() {
    this.cuts.push(this.idx.length);
  }

  // Corners and triangles of any shape mixed in: put where m says, each corner
  // in the colour and look given, or as shade(v) changes it. v is the corner:
  // where it is before it is put (x, y, z), its way out (nx, ny, nz), its
  // colour (v.color, to change in place) and its look's numbers; extra(v, i)
  // tells it whatever else the caller knows of corner i.
  mix({ pos, nor, idx, m = IDENTITY, look: l = LOOKS.china, color = '#ffffff', shade = null, extra = null }) {
    const base = this.pos.length / 3;
    const n = pos.length / 3;
    const e = m.elements;
    tmpN3.getNormalMatrix(m);
    const f = tmpN3.elements;
    const c = ink(color);
    const v = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, s: 0, t: 0, color: tmpColor };
    for (const k of KEYS) v[k] = l[k];
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3];
      const y = pos[i * 3 + 1];
      const z = pos[i * 3 + 2];
      const nx = nor[i * 3];
      const ny = nor[i * 3 + 1];
      const nz = nor[i * 3 + 2];
      tmpColor.copy(c);
      if (shade) {
        for (const k of KEYS) v[k] = l[k];
        v.x = x;
        v.y = y;
        v.z = z;
        v.nx = nx;
        v.ny = ny;
        v.nz = nz;
        extra?.(v, i);
        shade(v, i);
      }
      this.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const ax = f[0] * nx + f[3] * ny + f[6] * nz;
      const ay = f[1] * nx + f[4] * ny + f[7] * nz;
      const az = f[2] * nx + f[5] * ny + f[8] * nz;
      const len = Math.hypot(ax, ay, az) || 1;
      this.nor.push(ax / len, ay / len, az / len);
      this.col.push(tmpColor.r, tmpColor.g, tmpColor.b);
      this.fin.push(v.rough, v.coat, v.soft, v.metal);
      this.mic.push(v.grain, v.fine, v.pores, v.sugar);
    }
    // (Turned inside out by a mirroring matrix: the triangles the other way.)
    const mirrored = m.determinant() < 0;
    for (let i = 0; i < idx.length; i += 3) {
      if (mirrored) this.idx.push(base + idx[i], base + idx[i + 2], base + idx[i + 1]);
      else this.idx.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]);
    }
    return this;
  }

  // A surface: at(s, t) says where it goes, s round (or along) it and t up it,
  // both 0 to 1, in u and v segments. closeU, closeV: whether its ends meet;
  // poles: whether its first and last rows are each one point. It faces the
  // way s x t does (up the side of a turned shape, s going round from +z to
  // +x: outwards), or the other way (flip). push(v): then moved out along its
  // own way out by so much, for lumps. shade(v): as in mix, with v.s and v.t.
  // paint(i, j): the colour of patch i round and j up, sharp at its edges, for
  // stripes. arc: it is part of something turned, this many radians of it, and
  // meets the next part at its ends without a crease. lean: its patches are
  // split across the other way, for rows that turn as they go.
  surface({ u, v, at, closeU = false, closeV = false, poles = [false, false], flip = false, push = null, paint = null, arc = 0, lean = false, ...rest }) {
    const nu = closeU ? u : u + 1;
    const nv = closeV ? v : v + 1;
    const start = new Int32Array(nv);
    const ss = [];
    const ts = [];
    const pos = [];
    for (let j = 0; j < nv; j++) {
      const t = j / v;
      start[j] = ss.length;
      const pole = (j === 0 && poles[0]) || (j === nv - 1 && poles[1]);
      for (let i = 0; i < (pole ? 1 : nu); i++) {
        const s = pole ? 0.5 : i / u;
        const p = at(s, t);
        pos.push(p[0], p[1], p[2]);
        ss.push(s);
        ts.push(t);
      }
    }
    let idx = [];
    // Which patch each triangle is of, to paint it by.
    const patch = [];
    const tri = (a, b, c) => (flip ? idx.push(a, c, b) : idx.push(a, b, c));
    for (let j = 0; j < v; j++) {
      const k = (j + 1) % nv;
      const low = j === 0 && poles[0];
      const high = k === nv - 1 && poles[1];
      for (let i = 0; i < u; i++) {
        const i1 = (i + 1) % nu;
        const a = start[j] + (low ? 0 : i);
        const b = start[j] + (low ? 0 : i1);
        const c = start[k] + (high ? 0 : i1);
        const d = start[k] + (high ? 0 : i);
        if (lean && !low && !high) {
          tri(a, b, d);
          tri(b, c, d);
        } else {
          if (!low) tri(a, b, c);
          if (!high) tri(a, c, d);
        }
        if (paint) {
          const p = paint(i, j);
          if (!low) patch.push(p);
          if (!high) patch.push(p);
        }
      }
    }
    // At the ends of an arc, the way out is that of the corner beside it,
    // turned on by a segment.
    const meet = (list) => {
      if (!arc) return list;
      const c = Math.cos(arc / u);
      const k = Math.sin(arc / u);
      for (let j = 0; j < nv; j++) {
        const row = start[j];
        if ((start[j + 1] ?? ss.length) - row < 3) continue;
        for (const [to, from, way] of [[row, row + 1, -1], [row + u, row + u - 1, 1]]) {
          const [x, y, z] = [list[from * 3], list[from * 3 + 1], list[from * 3 + 2]];
          list[to * 3] = x * c + z * k * way;
          list[to * 3 + 1] = y;
          list[to * 3 + 2] = z * c - x * k * way;
        }
      }
      return list;
    };
    let nor = meet(normalsOf(pos, idx));
    const extra = (o, i) => {
      o.s = ss[i];
      o.t = ts[i];
    };
    if (push) {
      const o = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, s: 0, t: 0 };
      for (let i = 0; i < ss.length; i++) {
        extra(o, i);
        [o.x, o.y, o.z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
        [o.nx, o.ny, o.nz] = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
        const d = push(o);
        pos[i * 3] += o.nx * d;
        pos[i * 3 + 1] += o.ny * d;
        pos[i * 3 + 2] += o.nz * d;
      }
      nor = meet(normalsOf(pos, idx));
    }
    if (paint) {
      // Each corner again for every colour that meets there.
      const seen = new Map();
      const from = [];
      const inks = [];
      idx = idx.map((a, k) => {
        const p = patch[Math.floor(k / 3)];
        const key = `${a}|${p}`;
        let q = seen.get(key);
        if (q === undefined) {
          seen.set(key, (q = from.length));
          from.push(a);
          inks.push(ink(p));
        }
        return q;
      });
      const pick = (list) => Float32Array.from({ length: from.length * 3 }, (_, k) => list[from[Math.floor(k / 3)] * 3 + (k % 3)]);
      const { shade } = rest;
      return this.mix({
        ...rest,
        pos: pick(pos),
        nor: pick(nor),
        idx,
        extra: (o, i) => {
          extra(o, from[i]);
          o.color.copy(inks[i]);
        },
        shade: shade ?? (() => {}),
      });
    }
    return this.mix({ pos, nor, idx, extra, ...rest });
  }

  // A shape turned on a wheel: points [r, y] from the bottom up (an r of 0 at
  // either end closes it), rounded between them or not (hard: an edge at each).
  // ripple(a, t): how much further out it is at angle a, a share of r. segs:
  // how many flat sides go round it, and least: at least, however coarse.
  turned(points, { segs = 40, least = 8, hard = false, ripple = null, arc = TAU, from = 0, ...rest } = {}) {
    const rows = hard ? points.flatMap((p, i) => (i === 0 || i === points.length - 1 ? [p] : [p, p])) : points;
    const u = this.n(segs, least);
    const whole = arc >= TAU - 1e-6;
    const poles = [rows[0][0] === 0, rows.at(-1)[0] === 0];
    const at = (s, t) => {
      const [r, y] = rows[Math.round(t * (rows.length - 1))];
      const a = from + s * arc;
      const rr = ripple ? r * (1 + ripple(a, t)) : r;
      return [Math.sin(a) * rr, y, Math.cos(a) * rr];
    };
    if (!hard) return this.surface({ u, v: rows.length - 1, at, closeU: whole, poles, arc: whole ? 0 : arc, ...rest });
    // Hard edges: each band between two points on its own.
    for (let j = 0; j < points.length - 1; j++) {
      const [a, b] = [points[j], points[j + 1]];
      this.surface({
        u,
        v: 1,
        closeU: whole,
        poles: [a[0] === 0, b[0] === 0],
        at: (s, t) => {
          const r = lerp(a[0], b[0], t);
          const g = from + s * arc;
          const rr = ripple ? r * (1 + ripple(g, (j + t) / (points.length - 1))) : r;
          return [Math.sin(g) * rr, lerp(a[1], b[1], t), Math.cos(g) * rr];
        },
        ...rest,
      });
    }
    return this;
  }

  // A ball, w by h segments, of radius r (or [rx, ry, rz]).
  ball({ r = 1, w = 24, h = 16, least = [6, 4], ...rest }) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    return this.surface({
      u: this.n(w, least[0]),
      v: this.n(h, least[1]),
      closeU: true,
      poles: [true, true],
      at: (s, t) => {
        const a = s * TAU;
        const b = (t - 0.5) * Math.PI;
        const c = Math.cos(b);
        return [Math.sin(a) * c * rx, Math.sin(b) * ry, Math.cos(a) * c * rz];
      },
      ...rest,
    });
  }

  // A tube along points ([x, y, z]s), r thick, or r(t, a) at a share t along
  // it and an angle a round it. twist: how many times it turns on the way
  // (its shade's v.s turning with it, so stripes along s wind round it);
  // closed: its ends meet; round: how far its ends are rounded off (a share
  // of r) in how many steps (caps), or no ends at all with `open`.
  tube(points, { r = 0.02, sides = 8, twist = 0, closed = false, open = false, round = 1, caps = 3, ...rest } = {}) {
    const n = points.length;
    const P = points.map((p) => new THREE.Vector3(...p));
    const way = P.map((p, i) => {
      const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      return new THREE.Vector3().subVectors(b, a).normalize();
    });
    // A frame carried along it without turning.
    const side = [];
    let s0 = Math.abs(way[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    s0 = s0.sub(tmpV.copy(way[0]).multiplyScalar(s0.dot(way[0]))).normalize();
    for (let i = 0; i < n; i++) {
      if (i) s0 = s0.clone().sub(tmpV.copy(way[i]).multiplyScalar(s0.dot(way[i]))).normalize();
      side.push(s0);
    }
    const up = way.map((w, i) => new THREE.Vector3().crossVectors(w, side[i]));
    const fn = typeof r === 'function' ? r : () => r;
    // Rows: its rings, with a few smaller ones and a point over each end.
    const CAP = open || closed ? 0 : caps;
    const rows = [];
    if (CAP) for (let k = 0; k < CAP; k++) rows.push([0, (k / CAP) * (Math.PI / 2), -1]);
    for (let i = 0; i < n; i++) rows.push([i, Math.PI / 2, 0]);
    if (CAP) for (let k = CAP - 1; k >= 0; k--) rows.push([n - 1, (k / CAP) * (Math.PI / 2), 1]);
    const u = Math.max(3, sides);
    return this.surface({
      u,
      v: closed ? n : rows.length - 1,
      closeU: true,
      closeV: closed,
      poles: [CAP > 0, CAP > 0],
      lean: twist > 0,
      at: (s, t) => {
        const [i, b, end] = closed ? [Math.round(t * n) % n, Math.PI / 2, 0] : rows[Math.round(t * (rows.length - 1))];
        const along = closed ? i / n : i / (n - 1);
        const a = s * TAU + twist * TAU * along;
        const rr = fn(along, s * TAU);
        const k = rr * Math.sin(b);
        const out = end * rr * round * Math.cos(b);
        const c = Math.cos(a) * k;
        const d = Math.sin(a) * k;
        const [p, x, y, w] = [P[i], side[i], up[i], way[i]];
        return [p.x + x.x * c + y.x * d + w.x * out, p.y + x.y * c + y.y * d + w.y * out, p.z + x.z * c + y.z * d + w.z * out];
      },
      ...rest,
    });
  }

  // A box w by h by d about the origin, its edges and corners rounded by r, its
  // sides in `fill` strips (or so many along x, y and z). bend(p): moves each
  // corner of it first ([x, y, z] in place).
  box(w, h, d, { r = Math.min(w, h, d) * 0.2, segs = 3, fill = 1, bend = null, ...rest } = {}) {
    const k = this.n(segs, 1);
    const pos = [];
    const idx = [];
    const half = [w / 2, h / 2, d / 2];
    const inner = half.map((x) => Math.max(0, x - r));
    // Lines across a side: close together at its rounded edges.
    const lines = (i) => {
      const out = [];
      for (let j = 0; j <= k; j++) out.push(-half[i] + r * (1 - Math.cos((j / k) * (Math.PI / 2))) * 1);
      const steps = this.n(Array.isArray(fill) ? fill[i] : fill, 1);
      for (let j = 1; j < steps; j++) out.push(lerp(-inner[i], inner[i], j / steps));
      for (let j = k; j >= 0; j--) out.push(half[i] - r * (1 - Math.cos((j / k) * (Math.PI / 2))) * 1);
      return out;
    };
    const L = [lines(0), lines(1), lines(2)];
    // Every corner on the outside once, found again by its lines.
    const seen = new Map();
    const corner = (i, j, l) => {
      const key = (i * 256 + j) * 256 + l;
      let q = seen.get(key);
      if (q !== undefined) return q;
      const p = [L[0][i], L[1][j], L[2][l]];
      const c = p.map((x, a) => clamp(x, -inner[a], inner[a]));
      const o = p.map((x, a) => x - c[a]);
      const len = Math.hypot(...o) || 1;
      q = pos.length / 3;
      const out = p.map((x, a) => c[a] + (o[a] / len) * r);
      if (bend) bend(out);
      pos.push(...out);
      seen.set(key, q);
      return q;
    };
    const [nx, ny, nz] = L.map((l) => l.length - 1);
    const quad = (a, b, c, e) => idx.push(a, b, c, a, c, e);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        quad(corner(i, j, nz), corner(i + 1, j, nz), corner(i + 1, j + 1, nz), corner(i, j + 1, nz));
        quad(corner(i + 1, j, 0), corner(i, j, 0), corner(i, j + 1, 0), corner(i + 1, j + 1, 0));
      }
    }
    for (let l = 0; l < nz; l++) {
      for (let j = 0; j < ny; j++) {
        quad(corner(nx, j, l + 1), corner(nx, j, l), corner(nx, j + 1, l), corner(nx, j + 1, l + 1));
        quad(corner(0, j, l), corner(0, j, l + 1), corner(0, j + 1, l + 1), corner(0, j + 1, l));
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let l = 0; l < nz; l++) {
        quad(corner(i, ny, l + 1), corner(i + 1, ny, l + 1), corner(i + 1, ny, l), corner(i, ny, l));
        quad(corner(i, 0, l), corner(i + 1, 0, l), corner(i + 1, 0, l + 1), corner(i, 0, l + 1));
      }
    }
    return this.mix({ pos, nor: normalsOf(pos, idx), idx, ...rest });
  }

  // A skin over something sculpted (dog-sculpt.js Sculpture, or anything with
  // at(x, y, z), how far a point is from it), measured every `cell` between
  // lo and hi.
  skin(sculpture, { lo, hi, cell, ...rest }) {
    const step = cell / Math.max(0.35, this.q);
    const lines = lo.map((a, i) => {
      const n = Math.max(2, Math.ceil((hi[i] - a) / step));
      return Array.from({ length: n + 1 }, (_, k) => a + ((hi[i] - a) * k) / n);
    });
    const { points, tris } = skinOver(sculpture, ...lines);
    const nor = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 3) nor.set(normalAt(sculpture, points[i], points[i + 1], points[i + 2], step * 0.5), i);
    return this.mix({ pos: points, nor, idx: tris, ...rest });
  }

  // A flat outline ([x, y]s, going round to the left) made thick, depth along
  // z with its middle at 0, its edges bevelled; holes: outlines cut out of it.
  slab(outline, depth, { bevel = 0.004, steps = 2, holes = [], curve = 6, ...rest } = {}) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: this.n(steps, 1), curveSegments: curve });
    g.translate(0, 0, -depth / 2 + bevel);
    const pos = g.attributes.position.array;
    const nor = g.attributes.normal.array;
    const idx = Array.from({ length: pos.length / 3 }, (_, i) => i);
    g.dispose();
    return this.mix({ pos, nor, idx, ...rest });
  }

  // Something made once, mixed in again and again, each where it is put (m),
  // in its own colour or as it was made.
  again(stamp, { m, color = null, shade = null }) {
    const c = color && ink(color);
    return this.mix({
      pos: stamp.pos,
      nor: stamp.nor,
      idx: stamp.idx,
      m,
      shade: (v, i) => {
        if (c) v.color.copy(c);
        else v.color.setRGB(stamp.col[i * 3], stamp.col[i * 3 + 1], stamp.col[i * 3 + 2]);
        [v.rough, v.coat, v.soft, v.metal] = [stamp.fin[i * 4], stamp.fin[i * 4 + 1], stamp.fin[i * 4 + 2], stamp.fin[i * 4 + 3]];
        [v.grain, v.fine, v.pores, v.sugar] = [stamp.mic[i * 4], stamp.mic[i * 4 + 1], stamp.mic[i * 4 + 2], stamp.mic[i * 4 + 3]];
        shade?.(v, i);
      },
    });
  }

  get empty() {
    return this.idx.length === 0;
  }

  // How many pieces were cut, and where the triangles end with `left` of them.
  get pieces() {
    return Math.max(0, this.cuts.length);
  }

  end(left) {
    return left >= this.cuts.length ? this.idx.length : this.cuts[left];
  }

  // Where among the triangles those are that there are with `left` of them
  // there, a stretch at a time: [from, to].
  spans(left) {
    const end = this.end(left);
    const out = [];
    const add = (from, to) => {
      if (from >= to) return;
      if (out.at(-1)?.[1] === from) out.at(-1)[1] = to;
      else out.push([from, to]);
    };
    let at = 0;
    for (const [lo, hi, from, to] of this.spells) {
      add(at, Math.min(from, end));
      if (left >= lo && left <= hi) add(from, to);
      at = to;
    }
    add(at, end);
    return out;
  }

  // The corners of those triangles.
  shown(left) {
    const spans = this.spans(left);
    if (spans.length === 1 && spans[0][1] - spans[0][0] === this.idx.length) return this.idx;
    return spans.flatMap(([from, to]) => this.idx.slice(from, to));
  }

  // Its triangles in one list, and the one stretch of it that is there with
  // none, one, two and so on of `pieces` left: [first, how many corners].
  // (What is not in one stretch as it was mixed is in the list once more.)
  runs(pieces) {
    const spans = Array.from({ length: pieces + 1 }, (_, left) => this.spans(left));
    if (spans.every((s) => s.length < 2)) return { idx: this.idx, runs: spans.map(([s = [0, 0]]) => [s[0], s[1] - s[0]]) };
    const idx = spans.some((s) => s.length === 1) ? [...this.idx] : [];
    const runs = spans.map((s, left) => {
      if (s.length < 2) return s.length ? [s[0][0], s[0][1] - s[0][0]] : [0, 0];
      const from = idx.length;
      for (const i of this.shown(left)) idx.push(i);
      return [from, idx.length - from];
    });
    return { idx, runs };
  }

  // Everything in it, as numbers for the GPU, cut into so many pieces.
  buffers(pieces = this.pieces) {
    const bytes = (list) => {
      const out = new Uint8Array(list.length);
      for (let i = 0; i < list.length; i++) out[i] = Math.round(clamp(list[i]) * 255);
      return out;
    };
    const { idx, runs } = this.runs(pieces);
    return {
      position: new Float32Array(this.pos),
      normal: new Float32Array(this.nor),
      color: new Float32Array(this.col),
      finish: bytes(this.fin),
      micro: bytes(this.mic),
      index: this.pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
      runs,
    };
  }
}

// ----------------------------------------------------------- light between

// Ways to look from a corner for what is in the way, all round.
const WAYS = Array.from({ length: 46 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 46) * 2;
  const r = Math.sqrt(1 - y * y);
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

// How much light gets to each corner of some Batters laid out together, with
// `left` pieces of them there: 255 in the open, towards 0 deep in a crease or
// under something. All of it is marked in a box of little cells, and from each
// corner the ways out of its surface are followed until something is in one.
// What is `through` (which of the batters light shines through) keeps out less
// of it. The table it all stands on is dark below, as light as `bounce` for
// what it throws back.
export function openness(batters, left, { cells = 46, reach = 0.3, bounce = 0.45, floor = 0, through = -1 } = {}) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const { pos } of batters) {
    for (let i = 0; i < pos.length; i++) {
      const a = i % 3;
      if (pos[i] < lo[a]) lo[a] = pos[i];
      if (pos[i] > hi[a]) hi[a] = pos[i];
    }
  }
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / cells || 1;
  const dim = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / size) + 3);
  const org = lo.map((v) => v - size);
  const [nx, ny, nz] = dim;
  const full = new Uint8Array(nx * ny * nz);
  let kind = 1;
  const mark = (x, y, z) => {
    full[Math.floor((x - org[0]) / size) + nx * (Math.floor((y - org[1]) / size) + ny * Math.floor((z - org[2]) / size))] = kind;
  };
  for (const [k, b] of batters.entries()) {
    kind = k === through ? 2 : 1;
    const { pos } = b;
    const idx = b.shown(left);
    const end = idx.length;
    for (let i = 0; i < end; i += 3) {
      const a = idx[i] * 3;
      const p = idx[i + 1] * 3;
      const q = idx[i + 2] * 3;
      const long = Math.max(
        Math.abs(pos[a] - pos[p]) + Math.abs(pos[a + 1] - pos[p + 1]) + Math.abs(pos[a + 2] - pos[p + 2]),
        Math.abs(pos[a] - pos[q]) + Math.abs(pos[a + 1] - pos[q + 1]) + Math.abs(pos[a + 2] - pos[q + 2]),
        Math.abs(pos[p] - pos[q]) + Math.abs(pos[p + 1] - pos[q + 1]) + Math.abs(pos[p + 2] - pos[q + 2]),
      );
      const n = Math.min(24, Math.ceil(long / (size * 0.8)));
      for (let j = 0; j <= n; j++) {
        for (let k = 0; k <= n - j; k++) {
          const u = n ? j / n : 0;
          const v = n ? k / n : 0;
          const w = 1 - u - v;
          mark(pos[a] * w + pos[p] * u + pos[q] * v, pos[a + 1] * w + pos[p + 1] * u + pos[q + 1] * v, pos[a + 2] * w + pos[p + 2] * u + pos[q + 2] * v);
        }
      }
    }
  }
  const steps = [];
  for (let d = size * 1.9; d < reach; d *= 1.32) steps.push(d);
  return batters.map((b) => {
    const { pos, nor } = b;
    const idx = b.shown(left);
    const n = pos.length / 3;
    const end = idx.length;
    const used = new Uint8Array(n);
    for (let i = 0; i < end; i++) used[idx[i]] = 1;
    let open = new Float32Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      if (!used[i]) continue;
      const nxi = nor[i * 3];
      const nyi = nor[i * 3 + 1];
      const nzi = nor[i * 3 + 2];
      const x = pos[i * 3] + nxi * size * 0.6;
      const y = pos[i * 3 + 1] + nyi * size * 0.6;
      const z = pos[i * 3 + 2] + nzi * size * 0.6;
      let sum = 0;
      let all = 0;
      for (const [dx, dy, dz] of WAYS) {
        const w = nxi * dx + nyi * dy + nzi * dz;
        if (w <= 0.05) continue;
        all += w;
        let light = 1;
        for (const d of steps) {
          const py = y + dy * d;
          if (py < floor) {
            light = bounce + (1 - bounce) * Math.min(1, d / (reach * 1.5));
            break;
          }
          const cx = Math.floor((x + dx * d - org[0]) / size);
          const cy = Math.floor((py - org[1]) / size);
          const cz = Math.floor((z + dz * d - org[2]) / size);
          if (cx < 0 || cy < 0 || cz < 0 || cx >= nx || cy >= ny || cz >= nz) {
            // Out of the box: on to the table, if that is where it goes.
            if (dy < 0) light = bounce + (1 - bounce) * Math.min(1, ((y - floor) / -dy) / reach);
            break;
          }
          const hit = full[cx + nx * (cy + ny * cz)];
          if (hit) {
            light = (hit === 2 ? 0.42 : 0.12) + (hit === 2 ? 0.45 : 0.6) * (d / reach) ** 1.3;
            break;
          }
        }
        sum += w * light;
      }
      open[i] = all ? sum / all : 1;
    }
    // Evened out between neighbours, so the cells do not show.
    for (let pass = 0; pass < 2; pass++) {
      const next = open.slice();
      const count = new Float32Array(n).fill(1);
      for (let i = 0; i < end; i += 3) {
        const [a, p, q] = [idx[i], idx[i + 1], idx[i + 2]];
        next[a] += open[p] + open[q];
        next[p] += open[a] + open[q];
        next[q] += open[a] + open[p];
        count[a] += 2;
        count[p] += 2;
        count[q] += 2;
      }
      for (let i = 0; i < n; i++) next[i] /= count[i];
      open = next;
    }
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = Math.round(clamp(open[i]) * 255);
    return out;
  });
}
