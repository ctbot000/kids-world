// How the people of a Real Island wear their hair (render/avatar.js's styles,
// shared/words.js HAIRS): hundreds of locks (hair.js), each grown from its own
// place on the head, combed the way the style goes and lying on what is under
// it, over a thinner layer that hides the skin.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, toyMaterial } from '../toon.js';
import { Blob, clamp, Cone, noise, normalAt, Sculpture, smooth } from '../dog-sculpt.js';
import { clayOf } from './face.js';
import { onto, outOf } from './cloth.js';
import { hairMaterial, rand, ribbons } from './hair.js';
import { make } from './finish.js';

const CENTRE = [0, 0.02, -0.02];
const dirOf = (up, turn) => [Math.sin(up) * Math.sin(turn), Math.cos(up), Math.sin(up) * Math.cos(turn)];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lerp3 = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// Where hair stops growing, turn round from the face (0) to the back (π): how
// far down from the top (radians).
const ramp = (a, a0, a1, v0, v1) => v0 + clamp((a - a0) / (a1 - a0)) * (v1 - v0);
const hairline = (turn) => {
  const a = Math.abs(turn);
  if (a < 0.5) return 0.99 - 0.05 * Math.cos(a * 5);
  if (a < 0.86) return ramp(a, 0.5, 0.86, 1.03, 1.12);
  if (a < 1.22) return ramp(a, 0.86, 1.22, 1.12, 1.62);
  if (a < 1.42) return 1.66;
  if (a < 1.56) return ramp(a, 1.42, 1.56, 1.66, 1.34);
  if (a < 1.95) return 1.36;
  if (a < 2.3) return ramp(a, 1.95, 2.3, 1.36, 2.02);
  return ramp(a, 2.3, Math.PI, 2.02, 2.12);
};

// What hair lies on: the head, and for long hair the shoulders and the back
// under it.
const beds = new Map();
function bedOf(f, B) {
  const key = `${f.key}|${B.key}`;
  if (!beds.has(key)) {
    const head = clayOf(f).parts.filter((p) => !p.cut && ['skull', 'face', 'jaw', 'neck', 'brow'].includes(p.tag));
    // (The shoulders and the back, as the clothes on them are.)
    const H = B.head;
    const sy = (B.shoulder[0] - H.y) / H.k;
    const [wide, , deep] = B.shirt[5].slice(1).map((v) => (v + 0.012) / H.k);
    const r = (B.arm[2] * 1.12 + 0.008) / H.k;
    const back = [
      new Cone([-B.shoulder[1] / H.k, sy, -H.z / H.k], [B.shoulder[1] / H.k, sy, -H.z / H.k], r, r, { k: 0.08 }),
      new Blob([0, sy - 0.1, -H.z / H.k], [wide * 0.8, 0.26, deep], { k: 0.08 }),
      new Blob([0, sy - 0.45, -H.z / H.k], [wide, 0.7, deep * 1.02], { k: 0.1 }),
    ];
    beds.set(key, { head: new Sculpture(head), all: new Sculpture([...head, ...back]) });
  }
  return beds.get(key);
}
// A place on the scalp.
function spot(bed, up, turn) {
  return outOf(bed.head, CENTRE, dirOf(up, turn));
}

// Places for n locks, spread evenly over the head as far as line(turn).
function roots(n, line, r, from = 0) {
  const out = [];
  const total = Math.round(n * 1.62);
  for (let i = 0; i < total; i++) {
    const y = 1 - (1.62 * (i + 0.5)) / total;
    const up = Math.acos(y) + (r() - 0.5) * 0.05;
    let turn = (i * 2.39996 + (r() - 0.5) * 0.1) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (up < line(turn) && up >= from) out.push([up, turn]);
  }
  return out;
}

// One lock, laid: from its root, seg steps of the way flow(p, n, t) wants, no
// nearer to what is under it than lift(t), and held to that by hug(t).
function lay(bed, root, { len, seg = 6, flow, lift, hug = () => 1, all = false }) {
  const clay = all ? bed.all : bed.head;
  let { p, n } = root;
  p = add(p, n, lift(0));
  const pts = [p];
  const nor = [n];
  const step = len / seg;
  let d = unit(flow(p, n, 0));
  for (let i = 1; i <= seg; i++) {
    const t = i / seg;
    const want = unit(flow(p, n, t));
    d = unit(lerp3(d, want, 0.55));
    let q = add(p, d, step);
    const h = clay.at(...q);
    const m = h < 0.3 ? normalAt(clay, ...q, 0.02) : n;
    const L = lift(t);
    if (h < L) q = add(q, m, L - h);
    else if (h < 0.3) q = add(q, m, (L - h) * clamp(hug(t)));
    p = q;
    n = m;
    pts.push(q);
    nor.push(m);
  }
  return { pts, nor };
}

// Along the skin at n, whichever way v goes.
const flatTo = (v, n) => add(v, n, -dot(v, n));

// The thin layer under it all: two sheets of hair over the scalp, combed from
// `from` (a place on the head) out, thinning at the hairline.
function under(bed, line, { lift = 0.007, tiles = 16, list, tone = 0.62 }) {
  const cols = 56;
  const rows = 10;
  for (const [sheet, off] of [[-1, 0.25], [0, 0], [1, 0.5]]) {
    const pts = [];
    for (let i = 0; i <= cols; i++) {
      const turn = (i / cols) * Math.PI * 2 - Math.PI;
      const reach = line(turn) + (sheet < 0 ? -0.07 : 0.05);
      const row = [];
      for (let j = 0; j <= rows; j++) {
        const { p, n } = spot(bed, 0.02 + (j / rows) * reach, turn);
        row.push({ p: add(p, n, lift + sheet * 0.004), n });
      }
      pts.push(row);
    }
    list.push({ sheet: pts, tiles, off, tone: sheet < 0 ? tone * 0.8 : tone, full: sheet < 0 });
  }
}

const TIE_RED = '#c9476f';
const bands = new Map();
const band = (color) => {
  if (!bands.has(color)) bands.set(color, make(toyMaterial({ color }), 'wool'));
  return bands.get(color);
};

// The locks of each style: gives { on: what stays on the head, hung: [{ at,
// side, list }] what swings }.
function cut(style, f, B, covered, fall) {
  const bed = bedOf(f, B);
  const r = rand(style.length * 7 + 3);
  const list = [];
  const hung = [];
  const extra = [];
  const shade = () => 0.72 + r() * 0.42;
  const wob = (p, q, k) => [(noise(p[0] * q, p[1] * q, p[2] * q + 3) - 0.5) * k, (noise(p[0] * q + 9, p[1] * q, p[2] * q) - 0.5) * k, (noise(p[0] * q, p[1] * q + 5, p[2] * q) - 0.5) * k];
  // (Under a hat, only what comes out below it, and close to the head.)
  const shut = covered ? 0.72 : 0;
  const push = (path, w, o = {}) => list.push({ ...path, w, tone: shade(), taper: 0.35, ...o });
  const brow = f.eyeY + 0.1;

  // A bunch hanging from a tie: long, thick, starting out this way.
  const tail = (at, side, long, thick, n = 80) => {
    const own = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const q = Math.sqrt(r());
      const out = side ? [side * 0.9, 0.35, -0.1] : [0, 0.5, -0.85];
      let p = [Math.cos(a) * 0.024 * q * thick, Math.sin(a) * 0.024 * q * thick, side ? 0 : -0.01];
      const pts = [p];
      const nor = [unit([Math.cos(a), 0.2, Math.sin(a) - (side ? 0 : 0.4)])];
      const seg = 9;
      const len = long * (0.74 + 0.3 * r());
      let d = unit(add(out, [Math.cos(a) * 0.75, Math.sin(a) * 0.5, Math.sin(a) * 0.6], q));
      for (let j = 1; j <= seg; j++) {
        const t = j / seg;
        // (Full in the middle, drawn in to its tip.)
        const wide = 0.085 * thick * Math.sin(Math.PI * (0.12 + 0.8 * t) ** 0.8) * (0.4 + 0.6 * q);
        const goal = [Math.cos(a) * wide, 0, Math.sin(a) * wide - (side ? 0 : 0.045)];
        d = unit(lerp3(d, [(goal[0] - p[0]) * 5, -1, (goal[2] - p[2]) * 5], 0.42));
        p = add(p, d, len / seg);
        pts.push(p);
        nor.push(unit([Math.cos(a), 0.1, Math.sin(a)]));
      }
      own.push({ pts, nor, w: (0.042 + r() * 0.02) * Math.sqrt(thick), tone: shade(), taper: 0.3 });
    }
    hung.push({ at, side, list: own });
  };

  switch (style) {
    case 'spiky': {
      under(bed, hairline, { list });
      // Tufts, stood up with wax: every lock leans to the tip of its own.
      const tufts = roots(120, hairline, r, shut).map(([up, turn]) => {
        const { p, n } = spot(bed, up, turn);
        const top = smooth(1.35, 0.55, up);
        const front = smooth(1.0, 0.2, Math.abs(turn)) * smooth(0.15, 0.7, up);
        const d = unit(add(add([p[0] * 0.5, -0.55 * (1 - top), 0.45 * front - 0.12], n, 0.4 + 0.75 * top), wob(p, 11, 1.1)));
        return { p, tip: add(p, d, (0.05 + 0.105 * top * (0.7 + 0.6 * r())) * (covered ? 0.6 : 1)), top };
      });
      for (const [up, turn] of roots(720, hairline, r, shut)) {
        const { p, n } = spot(bed, up, turn);
        let t0 = tufts[0];
        let best = 9;
        for (const t of tufts) {
          const q = Math.hypot(t.p[0] - p[0], t.p[1] - p[1], t.p[2] - p[2]);
          if (q < best) [best, t0] = [q, t];
        }
        const to = [0, 1, 2].map((k) => t0.tip[k] + (r() - 0.5) * 0.03 + (p[k] - t0.p[k]) * 0.35);
        const pts = [];
        const nor = [];
        const lit = [];
        for (let i = 0; i <= 4; i++) {
          const t = i / 4;
          pts.push(add(add(p, [to[0] - p[0], to[1] - p[1], to[2] - p[2]], t), n, 0.004 + 0.016 * Math.sin(Math.PI * t) * (0.4 + t0.top)));
          const o = unit(add([p[0] - t0.p[0], p[1] - t0.p[1], p[2] - t0.p[2]], n, 0.05));
          nor.push(o);
          lit.push(unit(add(n, o, 0.5)));
        }
        push({ pts, nor, lit }, 0.025 + r() * 0.012, { taper: 0.62 });
      }
      break;
    }
    case 'curly': {
      under(bed, (t) => hairline(t) + 0.02, { list, lift: 0.014 });
      for (const [up, turn] of roots(430, (t) => hairline(t) + 0.03, r, shut)) {
        const { p, n } = spot(bed, up, turn);
        const long = (0.1 + r() * 0.055) * (covered ? 0.6 : 1);
        const turns = 1.9 + r() * 1.2;
        const R = 0.0135 + r() * 0.0065;
        const phase = r() * 6.28;
        const hand = r() < 0.5 ? -1 : 1;
        // Out from the head, and drooping.
        const d = unit(add(add(n, [0, -0.6 - 0.6 * smooth(0.7, 1.6, up), 0]), wob(p, 9, 1.1)));
        const a = unit(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]]);
        const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
        const pts = [];
        const nor = [];
        const lit = [];
        const seg = 15;
        for (let j = 0; j <= seg; j++) {
          const t = j / seg;
          const q = phase + hand * t * turns * Math.PI * 2;
          const rr = R * Math.min(1, t * 4) * (1 - 0.35 * t);
          const c = add(add(p, n, 0.004), d, long * t);
          const o = add([a[0] * Math.cos(q), a[1] * Math.cos(q), a[2] * Math.cos(q)], b, Math.sin(q));
          pts.push(add(add(c, o, rr), n, 0.012 * t));
          nor.push(unit(add(o, n, 0.35)));
          lit.push(unit(add(n, o, 0.75)));
        }
        push({ pts, nor, lit }, 0.0175 + r() * 0.006, { taper: 0.3 });
      }
      break;
    }
    case 'bob':
    case 'long': {
      const long = style === 'long';
      const line = (t) => (Math.abs(t) < 1.0 ? hairline(t) : Math.max(hairline(t), 1.75));
      under(bed, line, { list, lift: 0.012 });
      // Parted a little to one side.
      const part = 0.06;
      for (const [up, turn] of roots(long ? 480 : 430, line, r, shut)) {
        const root = spot(bed, up, turn);
        const fringe = Math.abs(turn) < 0.95 && up > 0.42 && root.p[2] > 0.08;
        const s = root.p[0] > part ? 1 : -1;
        if (fringe) {
          // A fringe, down over the forehead to the brows.
          const to = Math.max(0.05, root.p[1] - brow + 0.045 + r() * 0.02);
          push(lay(bed, root, {
            len: Math.min(0.36, to * 1.12), seg: 6,
            flow: (p, n) => add(flatTo([(p[0] - part) * 0.5, -1, 0.5], n), wob(p, 12, 0.22)),
            lift: (t) => 0.018 + 0.026 * Math.sin(Math.PI * Math.min(1, t * 0.9)) + r() * 0.004,
          }), 0.042 + r() * 0.014, { taper: 0.3 });
          continue;
        }
        const end = long ? -0.62 - fall * 0.42 - r() * 0.14 : -0.27 - r() * 0.05;
        const len = root.p[1] - end + 0.16 * smooth(1.3, 0.2, up);
        const face = smooth(1.5, 1.05, Math.abs(turn));
        const thick = 0.02 + r() * 0.035;
        push(lay(bed, root, {
          all: long,
          len, seg: long ? 12 : 9,
          flow: (p, n, t) => {
            const over = smooth(0.34, 0.12, p[1]);
            // Out from the parting, then straight down, and long hair back over the shoulders.
            const back = long ? smooth(-0.12, -0.42, p[1]) * (p[2] > -0.22 ? 1.1 : 0.12) : face * 0.1;
            // (At the back of the head, from the crown down.)
            const behind = smooth(-0.02, -0.2, p[2]);
            const v = [s * (0.9 - over * 0.72) * (1 - behind) + p[0] * (1.6 - over * 1.9) * behind, -0.35 - over * 1.1 - behind * 0.4, -0.12 - back];
            const w = p[1] > -0.1 ? flatTo(v, n) : v;
            // The ends of a bob turn in.
            const curl = long ? 0 : smooth(0.8, 1, t) * 0.9;
            return add(add(w, [-p[0] * curl * 3, 0, -(p[2] + 0.05) * curl * 2.4]), wob(p, long ? 5 : 8, 0.2));
          },
          lift: (t) => 0.016 + thick * smooth(0, 0.35, t) * (covered ? 0.5 : 1),
          hug: (t) => (long ? 0.5 * smooth(0.95, 0.5, t) : 0.55 * smooth(0.75, 0.3, t)),
        }), 0.04 + r() * 0.018, { taper: long ? 0.35 : 0.2 });
      }
      break;
    }
    case 'ponytail':
    case 'pigtails':
    case 'bun': {
      const ties = style === 'ponytail' ? [[0, 0.17, -0.318]] : style === 'bun' ? [[0, 0.3, -0.165]] : [[-0.262, 0.05, -0.08], [0.262, 0.05, -0.08]];
      under(bed, hairline, { list, lift: 0.009 });
      // Everything combed to the tie from the hairline, from a parting for two.
      const n = 300;
      for (const [up, turn] of roots(n, hairline, r, covered ? 0.5 : 0)) {
        const root = spot(bed, up, turn);
        const tie = ties.length === 1 ? ties[0] : ties[root.p[0] + (r() - 0.5) * 0.012 > 0 ? 1 : 0];
        const far = Math.hypot(...add(tie, root.p, -1));
        if (far < 0.05) continue;
        push(lay(bed, root, {
          len: far * 1.18, seg: 8,
          flow: (p, m) => {
            const to = add(tie, p, -1);
            const near = Math.hypot(...to);
            if (near < 0.03) return add(to, m, 0.01);
            return add(flatTo(to, m), wob(p, 12, near * 0.35));
          },
          lift: (t) => 0.01 + 0.012 * Math.sin(Math.PI * t) + 0.004 * r(),
        }), 0.044 + r() * 0.014, { taper: 0.55 });
      }
      if (style !== 'pigtails') {
        // A few hairs that will not stay: at the temples and the nape.
        for (const [up, turn] of [[1.2, 1.05], [1.26, -1.05], [1.5, 1.16], [1.45, -1.18], [2.02, 2.7], [2.05, -2.6], [2.06, 3.1]]) {
          const root = spot(bed, up, turn);
          push(lay(bed, root, { len: 0.12 + r() * 0.07, seg: 6, flow: (p) => add([p[0] * 0.7, -1, 0.14], wob(p, 9, 0.9)), lift: (t) => 0.008 + t * 0.02, hug: () => 0.3 }), 0.02, { taper: 0.6 });
        }
      }
      if (style === 'ponytail') tail([0, 0.17, -0.328], 0, 0.76, 1.05, 90);
      if (style === 'pigtails') for (const s of [-1, 1]) tail([s * 0.29, 0.05, -0.08], s, 0.56, 0.95, 64);
      if (style === 'bun' && !covered) {
        // Wound round and round into a knot.
        const c = [0, 0.375, -0.2];
        const R = 0.112;
        const ax = unit([0, 0.86, -0.5]);
        const e1 = [1, 0, 0];
        const e2 = [ax[1] * e1[2] - ax[2] * e1[1], ax[2] * e1[0] - ax[0] * e1[2], ax[0] * e1[1] - ax[1] * e1[0]];
        for (let i = 0; i < 84; i++) {
          const lat = -0.75 + (i / 84) * 1.95 + (r() - 0.5) * 0.2;
          const from = r() * 6.28;
          const pts = [];
          const nor = [];
          for (let j = 0; j <= 8; j++) {
            const a = from + (j / 8) * 1.9;
            const l = lat + (j / 8) * 0.34 * Math.sin(from * 3);
            const o = unit(add(add([e1[0] * Math.cos(a) * Math.cos(l), e1[1] * Math.cos(a) * Math.cos(l), e1[2] * Math.cos(a) * Math.cos(l)], e2, Math.sin(a) * Math.cos(l)), ax, Math.sin(l) * 0.82));
            pts.push(add(c, o, R * (0.98 + 0.06 * r() + 0.03 * Math.sin(lat * 14))));
            nor.push(o);
          }
          push({ pts, nor }, 0.04 + r() * 0.012, { taper: 0.4 });
        }
        extra.push({ ball: c, r: R * 0.95 });
        extra.push({ ring: add(c, ax, -0.088), way: ax, r: 0.064 });
      }
      break;
    }
    default: {
      // Short: from the crown forwards into a fringe swept to one side, and down
      // the back and the sides, shorter there.
      under(bed, hairline, { list });
      const whorl = [0.04, 0.31, -0.13];
      for (const [up, turn] of roots(560, hairline, r, shut)) {
        const root = spot(bed, up, turn);
        const front = smooth(-0.05, 0.12, root.p[2]) * smooth(0.12, 0.24, root.p[1]);
        const side = smooth(0.16, 0.05, root.p[1]);
        const len = (0.155 + 0.075 * front - 0.05 * side + r() * 0.045) * (covered ? 0.75 : 1);
        const hang = Math.max(0.03, root.p[1] - brow + 0.02);
        const high = (0.022 + 0.024 * smooth(0.1, 0.3, root.p[1]) + r() * 0.018) * (covered ? 0.4 : 1);
        push(lay(bed, root, {
          len: front > 0.5 ? Math.min(len, 0.1 + hang * 1.15) : len, seg: 6,
          flow: (p, n) => {
            const away = add(p, whorl, -1);
            const fwd = smooth(-0.1, 0.16, p[2]);
            const v = [away[0] * 2 + 0.62 * fwd, away[1] * 1.4 - 0.5 - 0.35 * smooth(0.24, 0.05, p[1]), away[2] * 2 + 0.35 * fwd * smooth(0.12, 0.28, p[1]) - 0.2 * smooth(0.1, -0.05, p[1])];
            return add(flatTo(v, n), wob(p, 11, 0.55));
          },
          lift: (t) => 0.008 + high * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)),
          hug: (t) => 0.85 - 0.3 * t,
        }), 0.032 + r() * 0.014, { taper: 0.5 });
      }
    }
  }
  return { list, hung, extra };
}

// Hair on a person's head: puts it on the skull, and gives the bunches that
// swing (as render/avatar.js wants them).
// The hair under a hat pressed flat by it.
function pressed(list, head) {
  for (const l of list) {
    if (l.sheet) continue;
    l.pts = l.pts.map((p, i) => {
      const k = smooth(0.1, 0.17, p[1]);
      const over = k ? head.at(...p) - 0.006 : 0;
      return over > 0 ? add(p, l.nor[i], -over * k) : p;
    });
  }
}

export function putHair(skull, f, B, style = 'short', color, { covered = false, fall = 1 } = {}) {
  const key = `${f.key}|${B.key}|${style}|${covered}|${fall}`;
  const made = cuts.get(key) ?? cut(style, f, B, covered, fall);
  if (!cuts.has(key)) {
    if (covered) pressed(made.list, bedOf(f, B).head);
    made.shape = ribbons(made.list);
    for (const h of made.hung) h.shape = ribbons(h.list);
    cuts.set(key, made);
  }
  const m = hairMaterial(color);
  const put = (to, g) => {
    const o = mesh(g, m);
    o.castShadow = true;
    o.receiveShadow = true;
    to.add(o);
    return o;
  };
  put(skull, made.shape);
  const sway = [];
  for (const e of made.extra) {
    if (e.ball) {
      const c = new THREE.Color(color).multiplyScalar(0.5);
      skull.add(mesh(geo('life-bun', () => new THREE.SphereGeometry(1, 20, 14)), make2(`#${c.getHexString()}`), ...e.ball, e.r));
    } else {
      const ring = mesh(geo(`life-tie|${e.r}`, () => scrunch(e.r, 0.02)), band(TIE_RED), ...e.ring);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...e.way));
      skull.add(ring);
    }
  }
  for (const h of made.hung) {
    const g = new THREE.Group();
    g.position.set(...h.at);
    put(g, h.shape);
    const tie = mesh(geo('life-tie|0.03', () => scrunch(0.03, 0.0125)), band(TIE_RED));
    tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...unit(h.side ? [h.side, 0.3, 0] : [0, 0.45, -0.9])));
    g.add(tie);
    g.userData = { side: h.side, rest: h.side ? h.side * 0.12 : 0.16 };
    if (h.side) g.rotation.z = g.userData.rest;
    else g.rotation.x = g.userData.rest;
    sway.push(g);
    skull.add(g);
  }
  return sway;
}
// A beard and a moustache of short hairs, on a grown-up's face. beard, lip:
// which of them.
export function putBeard(skull, f, B, color, { beard = true, lip = true } = {}) {
  const key = `${f.key}|${beard}|${lip}`;
  if (!beards.has(key)) {
    const bed = { head: clayOf(f).smoothed };
    const r = rand(23);
    const list = [];
    const wob = () => (r() - 0.5) * 0.6;
    const place = (turn, y) => {
      const d = unit([Math.sin(turn), 0, Math.cos(turn)]);
      return outOf(bed.head, [0, y, 0.02 * Math.cos(turn)], d);
    };
    const grow = (root, d, len, w, high) => list.push({ ...lay(bed, root, { len, seg: 4, flow: () => d, lift: (t) => 0.002 + high * t, hug: () => 0.5 }), w, tone: 0.72 + r() * 0.42, taper: 0.55 });
    if (beard) {
      // From in front of the ears down the jaw, up to the corners of the
      // mouth and under the lower lip.
      const mouth = f.mouth;
      const edge = (a) => {
        if (a < 0.24) return mouth - 0.062;
        if (a < 0.44) return ramp(a, 0.24, 0.44, mouth - 0.062, mouth + 0.012);
        if (a < 1.05) return ramp(a, 0.44, 1.05, mouth + 0.012, mouth + 0.035);
        return ramp(a, 1.05, 1.5, mouth + 0.035, f.eyeY + 0.01);
      };
      for (let i = 0; i < 1500; i++) {
        const turn = (r() * 2 - 1) * 1.62;
        const a = Math.abs(turn);
        const top = edge(a);
        const low = f.chin - 0.012 + 0.13 * smooth(0.5, 1.5, a);
        if (top <= low) continue;
        const v = r();
        const y = top + (low - top) * v - 0.004;
        const root = place(turn, y);
        const thick = smooth(0, 0.16, v);
        grow(root, unit([Math.sin(turn) * 0.35 + wob() * 0.6, -1, Math.cos(turn) * 0.45 + wob() * 0.6]), 0.026 + 0.022 * thick + 0.012 * r(), 0.017 + r() * 0.008, 0.004 + 0.013 * thick);
      }
      // Under the jaw, back to the neck.
      for (let i = 0; i < 320; i++) {
        const turn = (r() * 2 - 1) * 1.15;
        const el = -0.95 - r() * 0.32;
        const d = unit([Math.sin(turn) * Math.cos(el), Math.sin(el), Math.cos(turn) * Math.cos(el)]);
        grow(outOf(bed.head, [0, -0.1, 0.02], d), unit([wob(), -1, 0.4 + wob()]), 0.034, 0.02, 0.012);
      }
    }
    if (lip) {
      // Both ways from under the nose, over the upper lip and round its ends.
      for (let i = 0; i < 420; i++) {
        const s = i % 2 ? 1 : -1;
        const x = r();
        const y = f.mouth + 0.021 + (0.034 - 0.022 * x) * r() - 0.012 * x;
        const root = onto(bed.head, [s * (0.006 + 0.078 * x), y, 0.5], [0, 0, -1]);
        grow(root, unit([s * (0.75 + 0.35 * x), -0.62 - 0.75 * x + wob() * 0.4, 0.12]), 0.03 + 0.018 * r(), 0.015 + r() * 0.007, 0.012);
      }
    }
    beards.set(key, ribbons(list));
  }
  const m = mesh(beards.get(key), hairMaterial(color));
  m.castShadow = true;
  m.receiveShadow = true;
  skull.add(m);
  return m;
}
const beards = new Map();
const cuts = new Map();
const plains = new Map();
const make2 = (hex) => {
  if (!plains.has(hex)) plains.set(hex, toyMaterial({ color: hex, roughness: 0.8 }));
  return plains.get(hex);
};

// A hair band of gathered cloth, round z.
// Santa's (render/santa-model.js): long white waves from ear to ear, down over
// his chest to a round point, thick and full (a bed of its own for the outer
// ones to lie on), and a great moustache swept out and up at its ends.
export function putSantaBeard(skull, f, B, color) {
  const key = `santa|${f.key}|${B.key}`;
  if (!beards.has(key)) {
    const r = rand(41);
    const H = B.head;
    const face = clayOf(f).parts.filter((p) => !p.cut && ['skull', 'face', 'jaw', 'neck', 'brow'].includes(p.tag));
    const head = new Sculpture(face);
    // How far out his chest is, y up from the middle of his head.
    const chest = (y) => {
      const at = H.y + y * H.k;
      const i = Math.max(1, B.shirt.findIndex((ring) => ring[0] >= at));
      const [a, b] = [B.shirt[i - 1], B.shirt[i]];
      return ((at >= B.shirt.at(-1)[0] ? B.shirt.at(-1)[2] : a[2] + (b[2] - a[2]) * clamp((at - a[0]) / (b[0] - a[0]))) - H.z) / H.k;
    };
    const C = f.chin;
    const low = C - 0.56;
    const mid = [C - 0.04, C - 0.24, C - 0.42];
    const out = mid.map((y, i) => Math.max([0.14, 0.17, 0.2][i], chest(y) + [0.0, 0.02, 0.01][i]));
    const shape = new Sculpture([
      ...face,
      new Blob([0, mid[0], out[0]], [0.255, 0.16, 0.15], { k: 0.09 }),
      new Blob([0, mid[1], out[1]], [0.25, 0.19, 0.135], { k: 0.1 }),
      new Blob([0, mid[2], out[2]], [0.15, 0.15, 0.1], { k: 0.1 }),
    ]);
    const bed = { head: shape };
    const list = [];
    const edge = (a) => {
      if (a < 0.24) return f.mouth - 0.05;
      if (a < 0.44) return ramp(a, 0.24, 0.44, f.mouth - 0.05, f.mouth + 0.01);
      if (a < 1.05) return ramp(a, 0.44, 1.05, f.mouth + 0.01, f.mouth + 0.06);
      return ramp(a, 1.05, 1.5, f.mouth + 0.06, f.eyeY + 0.02);
    };
    // Where it ends, x across: round, in a point.
    const end = (x) => low + 3.1 * x * x + 0.05 * Math.abs(x);
    const grow = (deep, n) => {
      for (let i = 0; i < n; i++) {
        const turn = (r() * 2 - 1) * 1.6;
        const a = Math.abs(turn);
        const top = edge(a);
        const y = top + (C - 0.03 + 0.15 * smooth(0.5, 1.5, a) - top) * r() ** 0.8;
        const d = unit([Math.sin(turn), 0, Math.cos(turn)]);
        const root = outOf(head, [0, y, 0.02 * Math.cos(turn)], d);
        const h0 = shape.at(...root.p);
        // Locks beside each other wave together.
        const own = noise(root.p[0] * 7, root.p[1] * 7, 4.2) * 9 + r() * 1.1;
        const x = root.p[0];
        const to = x * (0.95 + 0.12 * smooth(0.6, 1.5, a));
        const len = Math.max(0.1, (y - end(to)) * (0.7 + 0.36 * r()) * (deep ? 0.86 : 1));
        const high = deep ? -0.035 * r() : 0.004 + 0.03 * r();
        list.push({
          ...lay(bed, root, {
            len,
            seg: 10,
            flow: (p, n, t) => [(to - p[0]) * 1.9 + Math.sin(own + t * (4 + len * 9)) * (0.16 + 0.5 * t), -1 + 0.5 * (1 - smooth(0, 0.2, t)), 0.16 + 0.5 * (1 - smooth(0, 0.25, t)) + Math.cos(own * 1.3 + t * (4 + len * 9)) * 0.22 * t],
            lift: (t) => h0 + (high - h0) * smooth(0, 0.3, t),
            hug: (t) => 0.6 * (1 - 0.5 * t),
          }),
          w: (deep ? 0.05 : 0.034) + r() * 0.012,
          tone: deep ? 0.5 + r() * 0.12 : 0.8 + r() * 0.3,
          taper: 0.55,
        });
      }
    };
    grow(true, 700);
    grow(false, 1700);
    // The moustache, from under his nose.
    const lobes = new Sculpture([...shape.parts, ...[-1, 1].map((s) => new Blob([s * 0.08, f.mouth + 0.006, 0.225], [0.115, 0.046, 0.062], { k: 0.03 }))]);
    for (let i = 0; i < 900; i++) {
      const s = i % 2 ? 1 : -1;
      const x = r() ** 1.2;
      const root = onto(head, [s * (0.004 + 0.07 * x), f.mouth + 0.022 + (0.036 - 0.02 * x) * r(), 0.5], [0, 0, -1]);
      const h0 = lobes.at(...root.p);
      const high = 0.002 + 0.016 * r();
      const len = 0.16 + 0.1 * r();
      const wob = (r() - 0.5) * 0.7;
      list.push({
        ...lay({ head: lobes }, root, {
          len,
          seg: 9,
          flow: (p, n, t) => [s * (0.72 + 0.4 * t), -0.85 + 2.3 * smooth(0.35, 1, t) + wob * (1 - t * 0.6), 0.45 * (1 - t)],
          lift: (t) => h0 + (high - h0) * smooth(0, 0.3, t),
          hug: (t) => 0.55 * (1 - t),
        }),
        w: 0.018 + r() * 0.01,
        tone: 0.84 + r() * 0.28,
        taper: 0.7,
      });
    }
    beards.set(key, ribbons(list));
  }
  const m = mesh(beards.get(key), hairMaterial(color));
  m.castShadow = true;
  m.receiveShadow = true;
  skull.add(m);
  return m;
}

function scrunch(R, t) {
  const g = new THREE.TorusGeometry(R, t, 10, 60);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(y, x);
    const [cx, cy] = [Math.cos(a) * R, Math.sin(a) * R];
    const k = 1 + 0.22 * Math.sin(a * 17) + 0.12 * Math.sin(a * 29 + 1);
    p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}
