// What grows low on a Real Island (render/life/), and what lies about on it:
// flowers petal by petal, ferns, reeds, mushrooms, everything in the garden,
// the crowns of trees made of leaf blocks, boulders, driftwood and rails. A
// chunk of it at a time: in full near you, plainer further off.
import * as B from '../../shared/blocks.js';
import { isCrown, isTreeWood, isWood } from './kinds.js';
import { LEAF } from './leaves.js';
import { HALF, MATTER } from './matter.js';
import { curve, made } from './solids.js';
import { add, branch, cross, Growth, hash, mass, norm, seeded, side, taper } from './trees.js';

const { PI, cos, max, min, sin } = Math;
const GOLD = 2.399963;

// ---------------------------------------------------------------- pieces

const GREEN = [150, 178, 92];
const vary = (c, r, k = 0.16) => {
  const t = 1 - k / 2 + k * r();
  return c.map((v) => min(255, v * t));
};

export function stem(g, path, r0, r1, tint, sway, phase, sides = 4) {
  const n = path.length;
  g.limb(path, taper(n, r0, r1), sides, { layer: MATTER.stalk, tint, sway: path.map((_, i) => sway * (i / (n - 1)) ** 1.6), phase, round: 1 });
}
// Leaves or petals round a middle c, facing along `axis`: n of them, `long`,
// `wide` (half), lifted from flat by `open` (radians), curling back at their
// tips by `curl`.
function ring(g, c, axis, n, long, wide, tint, { open = 0.2, curl = 0.3, start = 0, which = LEAF.petal, sway = 0, phase = 0, shape = [0.45, 1, 0.9, 0.35], from = 0.01, r = null, shade = 1, fold = 0.12 }) {
  const u = side(axis);
  const v = cross(axis, u);
  const K = shape.length;
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * PI * 2 + (r ? (r() - 0.5) * 0.18 : 0);
    const o = [u[0] * cos(a) + v[0] * sin(a), u[1] * cos(a) + v[1] * sin(a), u[2] * cos(a) + v[2] * sin(a)];
    const path = [];
    let p = add(c, o, from);
    let lift = open + (r ? (r() - 0.5) * 0.16 : 0);
    path.push(p);
    for (let k = 1; k < K; k++) {
      p = add(add(p, o, (cos(lift) * long) / (K - 1)), axis, (sin(lift) * long) / (K - 1));
      lift -= curl / (K - 1);
      path.push(p);
    }
    g.blade(path, shape.map((s) => s * wide), axis, { tint: r ? vary(tint, r, 0.1) : tint, which, sway, phase, flutter: 0.35, shade, fold, up: axis });
  }
}
// Long thin leaves out of the ground, arching over.
function tuft(g, r, at, n, tall, wide, tint, { spread = 0.12, arch = 0.5, sway = 0.12, joints = 4, shade = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + r();
    const o = [cos(a), 0, sin(a)];
    const h = tall * (0.65 + 0.5 * r());
    const w = arch * (0.5 + r());
    const p0 = add(at, o, spread * r());
    const path = Array.from({ length: joints + 1 }, (_, k) => {
      const t = k / joints;
      return [p0[0] + o[0] * h * w * t * t, p0[1] + h * (t - w * 0.42 * t * t * t) - 0.03, p0[2] + o[2] * h * w * t * t];
    });
    g.blade(path, path.map((_, k) => wide * (k === joints ? 0 : [0.7, 1, 0.95, 0.7, 0.4, 0.3][k])), o, { tint: vary(tint, r, 0.3), sway: sway, phase: r(), flutter: 0.7, shade, up: [0, 1, 0] });
  }
}

// Where each of a few stand in a block, spread out.
function spots(r, n, reach = 0.4) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + r() * 1.2;
    const d = reach * Math.sqrt((i + 0.4) / n) * (0.8 + 0.3 * r());
    out.push([cos(a) * d, sin(a) * d]);
  }
  return out;
}

// ---------------------------------------------------------------- flowers

function daisy(g, r, on, fine) {
  for (const [ox, oz] of spots(r, fine ? 7 : 4)) {
    const f = on(ox, oz);
    const h = 0.2 + 0.16 * r();
    const l = [(r() - 0.5) * 0.12, h, (r() - 0.5) * 0.12];
    const top = add(f, l);
    const ph = r();
    stem(g, [add(f, [0, -0.03, 0]), add(f, [l[0] * 0.35, h * 0.5, l[2] * 0.35]), top], 0.0065, 0.005, GREEN, 0.05, ph, 3);
    const axis = norm([l[0] * 2 + (r() - 0.5) * 0.5, 1, l[2] * 2 + (r() - 0.5) * 0.5]);
    const n = fine ? 17 : 8;
    ring(g, top, axis, n, 0.056, fine ? 0.0085 : 0.018, [246, 246, 240], { open: 0.16, curl: 0.45, sway: 0.05, phase: ph, r: fine ? r : null, shape: fine ? [0.6, 1, 0.9, 0.45] : [0.8, 1, 0.5] });
    dome(g, add(top, axis, 0.002), axis, 0.019, [238, 178, 34], 0.05, ph, fine ? 8 : 5);
    if (fine) tuft(g, r, f, 6, 0.09, 0.012, [116, 150, 66], { arch: 1.5, joints: 2, sway: 0 });
  }
}
// A flower's middle: a little dome facing along axis.
function dome(g, c, axis, rad, tint, sway, phase, sides = 7, high = 0.55, layer = 'crumb') {
  const u = side(axis);
  const v = cross(axis, u);
  const m = made(layer, tint, { sway, phase });
  const rows = [[1, 0], [0.8, high * 0.62], [0.42, high * 0.95], [0, high]];
  const v0 = g.wood.pos.length / 3;
  for (const [a, b] of rows) {
    for (let k = 0; k <= sides; k++) {
      const t = (k / sides) * PI * 2;
      const o = [u[0] * cos(t) + v[0] * sin(t), u[1] * cos(t) + v[1] * sin(t), u[2] * cos(t) + v[2] * sin(t)];
      const p = add(add(c, o, a * rad), axis, b * rad);
      const n = norm(add([o[0] * a, o[1] * a, o[2] * a], axis, 0.25 + b * 1.4));
      g.v(p[0], p[1], p[2], n[0], n[1], n[2], (k / sides) * rad * 6, b * rad * 2, m);
    }
  }
  const w = sides + 1;
  for (let i = 0; i < 3; i++) for (let k = 0; k < sides; k++) g.quad(v0 + i * w + k, v0 + i * w + k + 1, v0 + (i + 1) * w + k + 1, v0 + (i + 1) * w + k);
}
const TULIPS = [[214, 40, 38], [214, 40, 38], [230, 66, 92], [244, 190, 52], [240, 128, 60]];
function tulip(g, r, on, fine, x, z) {
  const tint = TULIPS[Math.floor(hash(x >> 1, z >> 1, 31) * TULIPS.length)];
  for (const [ox, oz] of spots(r, fine ? 5 : 4, 0.36)) {
    const f = on(ox, oz);
    const h = 0.34 + 0.12 * r();
    const l = [(r() - 0.5) * 0.08, h, (r() - 0.5) * 0.08];
    const top = add(f, l);
    const ph = r();
    stem(g, [add(f, [0, -0.03, 0]), add(f, [l[0] * 0.2, h * 0.5, l[2] * 0.2]), top], 0.011, 0.009, GREEN, 0.05, ph, fine ? 5 : 3);
    const axis = norm([l[0] * 2, 1, l[2] * 2]);
    const s = fine ? [0.5, 1, 1.02, 0.72, 0.12] : [0.6, 1, 0.3];
    ring(g, top, axis, 3, 0.115, 0.034, tint, { open: 1.0, curl: -0.85, sway: 0.05, phase: ph, shape: s, r, fold: -0.35 });
    ring(g, top, axis, 3, 0.11, 0.034, tint.map((v) => v * 0.9), { open: 1.12, curl: -0.8, start: PI / 3, sway: 0.05, phase: ph, shape: s, r, fold: -0.35 });
    tuft(g, r, f, fine ? 3 : 2, 0.34, 0.034, [128, 158, 104], { arch: 0.45, spread: 0.02, joints: fine ? 4 : 2, sway: 0.02 });
  }
}
function bluebell(g, r, on, fine) {
  for (const [ox, oz] of spots(r, fine ? 5 : 4)) {
    const f = on(ox, oz);
    const h = 0.32 + 0.12 * r();
    const a = r() * 6.28;
    const o = [cos(a), 0, sin(a)];
    const ph = r();
    const path = curve([add(f, [0, -0.03, 0]), add(f, [0, h * 0.6, 0]), add(add(f, o, 0.05), [0, h * 0.95, 0]), add(add(f, o, 0.15), [0, h, 0])], fine ? 7 : 4);
    stem(g, path, 0.007, 0.003, [126, 146, 96], 0.06, ph, 3);
    const n = fine ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const p = path[Math.round((path.length - 1) * (0.5 + (0.5 * i) / (n - 1)))];
      const s = i & 1 ? 1 : -1;
      const q = add(add(p, [-o[2], 0, o[0]], s * 0.018), o, 0.012 * i * 0.4);
      ring(g, add(q, [0, -0.004, 0]), [0, -1, 0], fine ? 6 : 4, 0.042, fine ? 0.0085 : 0.014, [98, 104, 214], { open: 1.25, curl: 0.95, from: 0.004, sway: 0.06, phase: ph, shape: fine ? [0.8, 1, 0.9, 0.3] : [1, 0.9, 0.3] });
    }
    tuft(g, r, f, fine ? 6 : 3, 0.24, 0.011, [112, 148, 72], { arch: 0.9, spread: 0.03, joints: fine ? 4 : 2, sway: 0.03 });
  }
}
function cosmos(g, r, on, fine) {
  const pinks = [[232, 118, 176], [240, 160, 200], [206, 64, 132], [246, 214, 228]];
  for (const [ox, oz] of spots(r, fine ? 5 : 4)) {
    const f = on(ox, oz);
    const h = 0.46 + 0.26 * r();
    const l = [(r() - 0.5) * 0.24, h, (r() - 0.5) * 0.24];
    const top = add(f, l);
    const ph = r();
    stem(g, [add(f, [0, -0.03, 0]), add(f, [l[0] * 0.2, h * 0.45, l[2] * 0.2]), add(f, [l[0] * 0.7, h * 0.85, l[2] * 0.7]), top], 0.0065, 0.004, GREEN, 0.12, ph, 3);
    const axis = norm([l[0] * 1.2 + (r() - 0.5) * 0.6, 0.8, l[2] * 1.2 + (r() - 0.5) * 0.6]);
    ring(g, top, axis, 8, 0.07, 0.023, pinks[Math.floor(r() * 4)], { open: 0.16, curl: 0.3, sway: 0.12, phase: ph, r, shape: fine ? [0.3, 0.8, 1, 0.75] : [0.4, 1, 0.8] });
    dome(g, top, axis, 0.017, [236, 176, 40], 0.12, ph, fine ? 7 : 4);
    if (fine) for (let k = 0; k < 5; k++) g.spray(add(f, [l[0] * 0.3, h * (0.08 + 0.13 * k), l[2] * 0.3]), norm([cos(k * GOLD), 0.7, sin(k * GOLD)]), [0, 1, 0], 0.17, 0.12, LEAF.fern, { sway: 0.05, phase: ph, tint: [170, 190, 150] });
  }
}
function sunflower(g, r, on, fine) {
  const f = on((r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
  const h = 1.36 + 0.2 * r();
  const a = -0.6 + (r() - 0.5) * 0.7;
  const face = [cos(a), 0, sin(a)];
  const ph = r();
  const neck = add(add(f, [0, h, 0]), face, 0.05);
  const path = curve([add(f, [0, -0.04, 0]), add(f, [0.02, h * 0.5, 0.01]), add(f, [0, h * 0.93, 0]), neck], 7);
  stem(g, path, 0.026, 0.017, [136, 160, 84], 0.12, ph, 6);
  for (let k = 0; k < 8; k++) {
    const p = path[1 + Math.floor((k / 8) * 5)];
    const b = k * GOLD;
    const o = [cos(b), 0, sin(b)];
    const L = 0.34 - 0.018 * k;
    const w = 0.115 - 0.006 * k;
    g.blade([add(p, o, 0.02), add(add(p, o, L * 0.3), [0, 0.07, 0]), add(add(p, o, L * 0.62), [0, 0.06, 0]), add(add(p, o, L * 0.9), [0, -0.02, 0]), add(add(p, o, L), [0, -0.1, 0])], [0.01, w * 0.8, w, w * 0.5, 0], [0, 1, 0], { tint: vary([112, 150, 62], r, 0.2), sway: 0.08, phase: ph, flutter: 0.5, up: [0, 1, 0] });
  }
  const axis = norm(add(face, [0, 0.28, 0]));
  const c = add(neck, axis, 0.03);
  ring(g, c, axis, 17, 0.17, 0.027, [250, 190, 24], { open: 0.16, curl: 0.3, from: 0.085, sway: 0.12, phase: ph, r, shape: [0.6, 1, 0.8, 0] });
  if (fine) ring(g, add(c, axis, 0.008), axis, 17, 0.145, 0.025, [255, 208, 48], { open: 0.32, curl: 0.4, start: 0.18, from: 0.08, sway: 0.12, phase: ph, r, shape: [0.6, 1, 0.8, 0] });
  dome(g, add(c, axis, 0.004), axis, 0.1, [92, 62, 34], 0.12, ph, fine ? 16 : 9, 0.32);
  dome(g, add(c, axis, 0.02), axis, 0.045, [124, 112, 50], 0.12, ph, fine ? 10 : 6, 0.32);
  dome(g, add(c, axis, -0.012), axis.map((v) => -v), 0.1, [112, 140, 70], 0.12, ph, 9, 0.35, 'stalk');
}

// ---------------------------------------------------------------- green things

function tallGrass(g, r, on, fine) {
  for (const [ox, oz] of spots(r, 3, 0.3)) tuft(g, r, on(ox, oz), fine ? 14 : 6, 0.62, fine ? 0.009 : 0.018, [152, 172, 88], { arch: 0.55, spread: 0.1, joints: fine ? 4 : 2, sway: 0.16 });
  if (!fine) return;
  for (let i = 0; i < 4; i++) {
    const f = on((r() - 0.5) * 0.6, (r() - 0.5) * 0.6);
    const l = [(r() - 0.5) * 0.3, 0.7 + 0.2 * r(), (r() - 0.5) * 0.3];
    const ph = r();
    stem(g, [f, add(f, [l[0] * 0.3, l[1] * 0.55, l[2] * 0.3]), add(f, l)], 0.0045, 0.003, [196, 178, 118], 0.2, ph, 3);
    for (let k = 0; k < 7; k++) g.blade([add(f, [l[0] * (0.72 + k * 0.045), l[1] * (0.76 + k * 0.04), l[2] * (0.72 + k * 0.045)]), add(f, [l[0] * (0.78 + k * 0.045) + cos(k * GOLD) * 0.02, l[1] * (0.82 + k * 0.04), l[2] * (0.78 + k * 0.045) + sin(k * GOLD) * 0.02])], [0.0065, 0.001], [cos(k), 0, sin(k)], { tint: [206, 182, 122], sway: 0.2, phase: ph });
  }
}
function fern(g, r, on, fine) {
  const f = on(0, 0);
  const n = fine ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + r() * 0.4;
    const o = [cos(a), 0, sin(a)];
    const long = 0.62 + 0.24 * r();
    const rise = 1.05 - 0.55 * (i / n);
    g.spray(add(f, o, 0.03), norm([o[0] * cos(rise), sin(rise), o[2] * cos(rise)]), norm([-o[0] * sin(rise), cos(rise), -o[2] * sin(rise)]), long, long * 0.52, LEAF.fern, { sway: 0.07, phase: r(), rows: fine ? 6 : 3, droop: 0.62, bulge: 0.02, tint: vary([HALF, HALF, HALF], r, 0.3), shade: 0.75 + 0.25 * r(), flutter: 0.6 });
  }
}
function bush(g, r, on, fine) {
  const f = on(0, 0);
  const s = 0.42 + 0.14 * r();
  const o = { which: LEAF.bush, long: 0.5, crown: [f[0], f[1] - 0.05, f[2]], reach: [0.72, 0.9, 0.72], tint: vary([228, 232, 200], r, 0.3), sway: 0.05, squash: 0.95, upright: 0.35 };
  mass(g, r, add(f, [0, 0.34, 0]), s, 30, fine ? 0 : 1, o);
  mass(g, r, add(f, [(r() - 0.5) * 0.4, 0.2, (r() - 0.5) * 0.4]), s * 0.8, 18, fine ? 0 : 1, o);
}
function reeds(g, r, on, fine) {
  for (const [ox, oz] of spots(r, 3, 0.36)) tuft(g, r, on(ox, oz), fine ? 9 : 5, 1.32, fine ? 0.012 : 0.02, [146, 168, 88], { arch: 0.3, spread: 0.12, joints: fine ? 5 : 3, sway: 0.22 });
  for (let i = 0; i < (fine ? 3 : 1); i++) {
    const f = on((r() - 0.5) * 0.7, (r() - 0.5) * 0.7);
    const h = 1.25 + 0.4 * r();
    const l = [(r() - 0.5) * 0.12, h, (r() - 0.5) * 0.12];
    const ph = r();
    stem(g, [f, add(f, [l[0] * 0.3, h * 0.5, l[2] * 0.3]), add(f, l)], 0.0065, 0.004, [160, 160, 92], 0.24, ph, 3);
    const c = add(f, [l[0] * 0.95, h * 0.82, l[2] * 0.95]);
    g.place(c[0], c[1], c[2]);
    g.lathe([[0, 0], [0.017, 0.012], [0.019, 0.1], [0.017, 0.15], [0, 0.165]], made('wool', [112, 72, 42], { sway: 0.2, phase: ph }), { sides: fine ? 7 : 4, hard: -1 });
    g.back();
  }
}
function mushroom(g, r, on, fine) {
  for (const [ox, oz] of spots(r, 4, 0.3)) {
    const f = on(ox, oz);
    const s = 0.55 + 0.75 * r();
    const white = made('stalk', [232, 222, 202]);
    g.place(f[0], f[1] - 0.02, f[2], r() * 6, { lean: (r() - 0.5) * 0.3, tip: (r() - 0.5) * 0.3, size: s });
    const sides = fine ? 14 : 7;
    g.lathe([[0.036, 0], [0.026, 0.05], [0.021, 0.12], [0.022, 0.17]], white, { sides: fine ? 9 : 5 });
    if (fine) g.lathe([[0.046, 0.105], [0.022, 0.125]], white, { sides: 9 });
    const cap = s > 0.72 ? [[0.02, 0.165], [0.092, 0.15], [0.104, 0.158], [0.098, 0.185], [0.07, 0.22], [0.03, 0.238], [0, 0.241]] : [[0.02, 0.16], [0.056, 0.15], [0.066, 0.165], [0.062, 0.2], [0.04, 0.23], [0, 0.242]];
    const red = made('plain', [198, 40, 28], { rough: 0.32 });
    g.lathe(cap, red, { sides, mats: cap.map((_, i) => (i < 2 ? made('petal', [236, 226, 204]) : red)), hard: -0.2 });
    if (fine) {
      const wart = made('crumb', [244, 238, 224]);
      for (let k = 0; k < 13; k++) {
        const a = k * GOLD;
        const t = Math.sqrt((k + 0.3) / 13);
        const R = (s > 0.72 ? 0.095 : 0.06) * t;
        // (On top of the cap, wherever that is so far out.)
        let i = cap.length - 1;
        while (i > 2 && cap[i - 1][0] < R) i--;
        const [r1, y1] = cap[i];
        const [r0, y0] = cap[i - 1];
        const h = y1 + ((y0 - y1) * (R - r1)) / max(1e-4, r0 - r1);
        g.ball(cos(a) * R, h + 0.001, sin(a) * R, 0.0095 - 0.004 * t * r(), wart, { ry: 0.006, sides: 5, rows: 3 });
      }
    }
    g.back();
  }
}
// A young tree: a stem and a few sprays.
const sprout = (which, tall, tint) => (g, r, on, fine) => {
  const f = on(0, 0);
  const h = tall * (0.85 + 0.3 * r());
  const path = curve([add(f, [0, -0.03, 0]), add(f, [0.02, h * 0.5, -0.02]), add(f, [(r() - 0.5) * 0.08, h, (r() - 0.5) * 0.08])], 5);
  stem(g, path, 0.014, 0.005, [142, 112, 82], 0.08, 0.3, 5);
  const n = fine ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (0.7 * i) / (n - 1);
    const p = path[Math.min(5, Math.round(t * 5))];
    const a = i * GOLD;
    const o = norm([cos(a) * (1.1 - t), 0.35 + t, sin(a) * (1.1 - t)]);
    g.spray(p, o, norm([-o[0] * o[1], 1 - o[1] * o[1], -o[2] * o[1]]), 0.3 - 0.1 * t, 0.28 - 0.1 * t, which, { tint: vary(tint, r, 0.2), sway: 0.08 * t, phase: 0.3 });
  }
};

// ---------------------------------------------------------------- the garden

const LEAFY = [122, 160, 66];
const heap = (g, f, rad = 0.2) => {
  g.place(f[0], f[1] - 0.03, f[2]);
  g.lathe([[rad, 0], [rad * 0.7, 0.05], [rad * 0.3, 0.085], [0, 0.092]], made('crumb', [96, 72, 50]), { sides: 9, hard: -1 });
  g.back();
};
// Broad garden leaves on stalks, standing up round a middle.
function leafy(g, r, f, n, tall, wide, tint, { sway = 0.05, arch = 0.5, joints = 3 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + r() * 0.5;
    const o = [cos(a), 0, sin(a)];
    const h = tall * (0.7 + 0.45 * r());
    const at = add(add(f, o, h * arch * 0.7), [0, h * 0.72, 0]);
    const ph = r();
    stem(g, [f, add(add(f, o, h * arch * 0.25), [0, h * 0.45, 0]), at], 0.007, 0.004, tint, sway, ph, 3);
    const path = [at, add(add(at, o, wide * 0.8), [0, 0.03, 0]), add(add(at, o, wide * 1.7), [0, 0.005, 0]), add(add(at, o, wide * 2.5), [0, -0.05, 0])].slice(0, joints + 1);
    g.blade(path, [0.012, wide, wide * 0.92, 0], [0, 1, 0], { tint: vary(tint, r, 0.24), sway, phase: ph, flutter: 0.4, up: [0, 1, 0] });
  }
}
const RED = [206, 34, 28];
const berry = (g, x, y, z, s, k, ripe = true) => {
  g.place(x, y, z, k * 2.1, { tip: 0.4 * sin(k * 3), size: s });
  g.lathe([[0, 0], [0.016, 0.008], [0.031, 0.034], [0.034, 0.055], [0.022, 0.07], [0, 0.072]], made('rind', ripe ? [212, 30, 36] : [206, 216, 150], { rough: 0.42 }), { sides: 9, hard: -1 });
  g.back();
  ring(g, [x, y + 0.071 * s, z], [0, 1, 0], 5, 0.022 * s, 0.006 * s, LEAFY, { open: 0.2, curl: 0.6 });
};
const CROPS = {
  carrot(g, r, on, stage, fine) {
    for (const [ox, oz] of spots(r, 4, 0.33)) {
      const f = on(ox, oz);
      const h = [0, 0.16, 0.3, 0.38][stage];
      for (let i = 0; i < (fine ? 7 : 4); i++) {
        const a = i * GOLD;
        const w = norm([cos(a) * 0.45, 1, sin(a) * 0.45]);
        g.spray(f, w, norm([-w[0] * w[1], 1 - w[1] * w[1], -w[2] * w[1]]), h * (0.8 + 0.4 * r()), h * 0.42, LEAF.fern, { tint: [170, 196, 150], sway: 0.06, phase: r(), droop: 0.3, rows: 3 });
      }
      if (stage === 3) {
        g.place(f[0], f[1] - 0.05, f[2]);
        g.lathe([[0.03, 0], [0.035, 0.05], [0.032, 0.075], [0.014, 0.088], [0, 0.09]], made('rind', [236, 118, 30], { rough: 0.6 }), { sides: 9, hard: -1 });
        g.back();
      }
    }
  },
  strawberry(g, r, on, stage, fine) {
    for (const [ox, oz] of spots(r, 3, 0.3)) {
      const f = on(ox, oz);
      leafy(g, r, f, [0, 5, 8, 9][stage] - (fine ? 0 : 2), [0, 0.1, 0.17, 0.2][stage], [0, 0.03, 0.048, 0.055][stage], [104, 150, 62], { arch: 0.9 });
      if (stage === 2) ring(g, add(f, [0.05, 0.2, 0.02]), [0, 1, 0], 5, 0.03, 0.014, [248, 248, 244], { open: 0.2 });
      if (stage === 3) for (let i = 0; i < 5; i++) berry(g, f[0] + cos(i * GOLD) * 0.13, f[1] + 0.005 + 0.05 * r(), f[2] + sin(i * GOLD) * 0.13, 0.9 + 0.3 * r(), i, i !== 4);
    }
  },
  tomato(g, r, on, stage, fine) {
    const f = on(0, 0);
    const h = [0, 0.24, 0.58, 0.86][stage];
    if (stage > 1) {
      g.place(f[0], f[1], f[2]);
      g.lathe([[0.012, -0.05], [0.011, h + 0.12], [0, h + 0.125]], made('wood', [196, 160, 110]), { sides: 6 });
      g.back();
    }
    const path = curve([f, add(f, [0.05, h * 0.4, 0.02]), add(f, [-0.03, h * 0.7, 0.05]), add(f, [0.02, h, 0])], 6);
    stem(g, path, 0.014, 0.006, LEAFY, 0.03, 0.2, 5);
    const n = [0, 5, 11, 15][stage];
    for (let i = 0; i < n; i++) {
      const p = path[1 + Math.floor((i / n) * 5.4)];
      const a = i * GOLD;
      const w = norm([cos(a), 0.35, sin(a)]);
      g.spray(p, w, norm([-w[0] * w[1], 1 - w[1] * w[1], -w[2] * w[1]]), 0.26, 0.2, LEAF.broad, { tint: [168, 186, 156], sway: 0.04, phase: r(), droop: 0.5 });
    }
    if (stage === 3) {
      for (let i = 0; i < 8; i++) {
        const p = path[1 + (i % 5)];
        const a = i * GOLD + 1;
        const [x, y, z] = [p[0] + cos(a) * 0.12, p[1] - 0.05, p[2] + sin(a) * 0.12];
        g.ball(x, y, z, 0.044, made('rind', i % 4 === 3 ? [226, 130, 44] : RED, { rough: 0.24 }), { ry: 0.038, sides: fine ? 11 : 6, rows: fine ? 7 : 4 });
        ring(g, [x, y + 0.036, z], [0, 1, 0], 5, 0.03, 0.005, LEAFY, { open: 0.3, curl: 0.9 });
      }
    }
  },
  corn(g, r, on, stage, fine) {
    for (const [ox, oz] of spots(r, 3, 0.3)) {
      const f = on(ox, oz);
      const h = [0, 0.4, 1.05, 1.5][stage] * (0.9 + 0.2 * r());
      const ph = r();
      const path = curve([add(f, [0, -0.03, 0]), add(f, [0.01, h * 0.5, 0]), add(f, [(r() - 0.5) * 0.08, h, (r() - 0.5) * 0.08])], 6);
      stem(g, path, 0.019, 0.008, [150, 172, 92], 0.14, ph, 5);
      const n = [0, 4, 8, 10][stage];
      for (let i = 0; i < n; i++) {
        const p = path[Math.min(6, 1 + Math.floor((i / n) * 5.4))];
        const a = i * PI + r() * 0.5 + ph * 3;
        const o = [cos(a), 0, sin(a)];
        const L = h * 0.42 * (0.8 + 0.3 * r());
        g.blade([p, add(add(p, o, L * 0.25), [0, L * 0.3, 0]), add(add(p, o, L * 0.55), [0, L * 0.38, 0]), add(add(p, o, L * 0.85), [0, L * 0.15, 0]), add(add(p, o, L), [0, -L * 0.2, 0])], [0.014, 0.034, 0.034, 0.022, 0], [0, 1, 0], { tint: vary([128, 166, 72], r, 0.2), sway: 0.12, phase: ph, flutter: 0.8, up: [0, 1, 0] });
      }
      if (stage === 3) {
        for (let k = 0; k < 6; k++) g.blade([path[6], add(path[6], [cos(k) * 0.05, 0.12, sin(k) * 0.05]), add(path[6], [cos(k) * 0.1, 0.17, sin(k) * 0.1])], [0.004, 0.005, 0], [0, 0, 1], { tint: [212, 184, 116], sway: 0.18, phase: ph });
        const p = path[3];
        const a = ph * 6;
        g.place(p[0] + cos(a) * 0.03, p[1], p[2] + sin(a) * 0.03, -a, { tip: -0.35, size: 1.15 });
        cob(g, fine, 0.55);
        g.back();
      }
    }
  },
  pumpkin: (g, r, on, stage, fine) => gourds(g, r, on, stage, fine, (gg, s) => pumpkin(gg, s, fine)),
  watermelon: (g, r, on, stage, fine) => gourds(g, r, on, stage, fine, (gg, s) => melon(gg, s, fine)),
};
// An ear of maize standing up, its husk open so far.
export function cob(g, fine, husk = 0.5) {
  const corn = made('crumb', [246, 200, 62], { rough: 0.5 });
  const h = 0.2;
  const rows = 11;
  g.lathe(Array.from({ length: rows + 1 }, (_, i) => [0.036 * Math.sqrt(max(0, 1 - (i / rows) ** 3)) + 0.002, 0.02 + (h * i) / rows]), corn, { sides: fine ? 18 : 8, ribs: fine ? 9 : 0, deep: 0.07, hard: -1 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28;
    const o = [cos(a), 0, sin(a)];
    const m = g.world(0, 0, 0);
    const at = (d, y) => g.world(o[0] * d, y, o[2] * d);
    const q = g.world(o[0], 0, o[2]);
    g.blade([at(0.012, 0), at(0.043, 0.06), at(0.046, 0.12 * husk + 0.05), at(0.05 + 0.03 * husk, 0.2 * husk + 0.06)], [0.012, 0.03, 0.024, 0], [q[0] - m[0], q[1] - m[1], q[2] - m[2]], { tint: [174, 194, 108], sway: 0, fold: -0.2 });
  }
}
export function pumpkin(g, s, fine = true, tint = [222, 112, 28]) {
  g.place(0, 0, 0, 0, { size: s });
  // Its ribs, round and full, and the dark seams between them.
  const rib = (a) => Math.abs(sin(a * 5.5));
  g.skin((t, a) => {
    const f = t * PI;
    const dip = 0.036 * Math.exp(-(((1 - t) / 0.14) ** 2)) + 0.03 * Math.exp(-((t / 0.12) ** 2)) * -1;
    const k = 0.84 + 0.16 * rib(a) ** 0.55;
    return [0.24 * sin(f) ** 0.72 * k, 0.165 - 0.165 * cos(f) * (0.94 + 0.06 * k) - dip];
  }, (t, a) => {
    const seam = 0.7 + 0.3 * min(1, rib(a) * 1.9);
    return tint.map((v, i) => min(255, v * seam * (0.95 + 0.07 * sin(a * 31 + t * 9)) + (i === 1 ? 10 * t : 0)));
  }, { layer: 'plain', rough: 0.38, sides: fine ? 99 : 33, rows: fine ? 16 : 8 });
  g.back();
  g.limb([g.world(0, 0.27 * s, 0), g.world(0.01 * s, 0.34 * s, 0.01 * s), g.world(0.05 * s, 0.4 * s, 0.02 * s)], [0.034 * s, 0.018 * s, 0.022 * s], 7, { layer: MATTER.stalk, tint: [138, 132, 78], round: 1, cap: true });
}
export function melon(g, s, fine = true) {
  const n = 9;
  const sides = fine ? 40 : 16;
  g.place(0, 0, 0, 0, { size: s });
  const v0 = g.wood.pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * PI;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * PI * 2;
      const wob = sin(t * 9 + sin(a * 3)) * 0.1;
      const stripe = cos(a * 10 + wob * 6) > 0.15 ? 1 : 0;
      const c = stripe ? [52, 96, 42] : [142, 178, 92];
      g.v(sin(t) * cos(a) * 0.25, 0.2 - cos(t) * 0.205, sin(t) * sin(a) * 0.21, sin(t) * cos(a), -cos(t), sin(t) * sin(a) * 1.1, a * 0.25, t * 0.2, made('rind', c, { rough: 0.36 }));
    }
  }
  const w = sides + 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) g.quad(v0 + i * w + k, v0 + (i + 1) * w + k, v0 + (i + 1) * w + k + 1, v0 + i * w + k + 1);
  g.back();
}
function gourds(g, r, on, stage, fine, fruit) {
  const f = on(0, 0);
  const arms = [0, 2, 4, 5][stage];
  for (let i = 0; i < arms; i++) {
    const a = i * GOLD + r();
    const path = curve([f, add(f, [cos(a) * 0.16, 0.05, sin(a) * 0.16]), on(cos(a + 0.5) * 0.3, sin(a + 0.5) * 0.3), on(cos(a + 0.8) * 0.42, sin(a + 0.8) * 0.42)], 6);
    stem(g, path, 0.011, 0.005, LEAFY, 0, 0, 4);
    for (let k = 1; k < 6; k += 2) leafy(g, r, path[k], 1, 0.16 + 0.03 * stage, 0.07 + 0.012 * stage, [104, 148, 66], { arch: 0.4 });
  }
  if (stage === 1) leafy(g, r, f, 4, 0.14, 0.05, LEAFY, {});
  if (stage === 2) ring(g, add(f, [0.1, 0.12, 0.05]), norm([0.2, 1, 0]), 5, 0.07, 0.026, [246, 186, 44], { open: 0.7, curl: 0.5 });
  if (stage < 3) return;
  g.place(f[0] + 0.05, f[1] - 0.02, f[2] + 0.03, r() * 6.28, { tip: (r() - 0.5) * 0.2 });
  fruit(g, 1);
  g.back();
}
function crop(id) {
  const key = B.cropOf(id)?.key;
  const stage = B.STAGE_OF[id];
  return (g, r, on, fine) => {
    if (stage === 0) {
      for (const [ox, oz] of spots(r, 4, 0.32)) {
        const f = on(ox, oz);
        heap(g, f, 0.09);
        ring(g, add(f, [0, 0.05, 0]), [0, 1, 0], 2, 0.05, 0.014, LEAFY, { open: 0.8, curl: 0.6, start: r() * 3 });
      }
      return;
    }
    CROPS[key]?.(g, r, on, stage, fine);
  };
}

// ---------------------------------------------------------------- sweets that grow

function gumdrop(g, r, on, fine) {
  const tints = [[232, 60, 74], [250, 176, 46], [96, 190, 84], [90, 140, 232], [186, 96, 214]];
  spots(r, 3, 0.26).forEach(([ox, oz], i) => {
    const f = on(ox, oz);
    g.place(f[0], f[1] - 0.005, f[2]);
    g.lathe([[0.1, 0], [0.118, 0.02], [0.112, 0.09], [0.082, 0.16], [0.04, 0.19], [0, 0.196]], made('crumb', tints[Math.floor(r() * 5 + i) % 5], { rough: 0.35 }), { sides: fine ? 16 : 8, hard: -1 });
    g.back();
  });
}
function lollipop(g, r, on, fine) {
  const f = on(0, 0);
  g.place(f[0], f[1], f[2], r() * 3);
  g.lathe([[0.014, -0.05], [0.014, 0.62], [0, 0.625]], made('paper', [246, 244, 238]), { sides: 8 });
  g.place(0, 0.78, 0, 0, { lean: PI / 2 });
  const [a, b] = [[230, 62, 86], [250, 246, 240]];
  const n = fine ? 36 : 14;
  const rows = [[0, 0.034], [0.05, 0.034], [0.1, 0.033], [0.15, 0.028], [0.176, 0.014], [0.18, 0], [0.176, -0.014], [0.15, -0.028], [0.1, -0.033], [0.05, -0.034], [0, -0.034]];
  const v0 = g.wood.pos.length / 3;
  rows.forEach(([rad, y], i) => {
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * PI * 2;
      const swirl = Math.floor(((t / (PI * 2)) * 6 + rad * 9 + 20) % 2);
      g.v(cos(t) * rad, y, sin(t) * rad, cos(t) * (i > 2 && i < 8 ? 1 : 0.2), y * 40, sin(t) * (i > 2 && i < 8 ? 1 : 0.2), t * rad, rad, made('plain', swirl ? a : b, { rough: 0.16 }));
    }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n; k++) g.quad(v0 + i * (n + 1) + k, v0 + i * (n + 1) + k + 1, v0 + (i + 1) * (n + 1) + k + 1, v0 + (i + 1) * (n + 1) + k);
  g.back();
  g.back();
}
function floss(g, r, c, size, tint, fine) {
  const m = made('wool', tint, { rough: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = i * GOLD;
    const k = i ? size * 0.42 : 0;
    g.ball(c[0] + cos(a) * k, c[1] + (i % 3) * size * 0.16, c[2] + sin(a) * k, size * (i ? 0.62 : 0.8), m, { sides: fine ? 14 : 8, rows: fine ? 9 : 5, bump: (x, y, z) => 1 + 0.06 * sin(x * 9 + i) * sin(y * 8) * sin(z * 9) });
  }
}
function candySprout(g, r, on, fine) {
  const f = on(0, 0);
  stem(g, [f, add(f, [0, 0.3, 0])], 0.016, 0.012, [240, 236, 230], 0, 0, 6);
  floss(g, r, add(f, [0, 0.38, 0]), 0.13, [248, 176, 206], fine);
}

// ---------------------------------------------------------------- things lying about

// A boulder: a ball knocked flat here and there.
function boulder(g, r, on, fine) {
  const f = on(0, 0);
  const cuts = Array.from({ length: 13 }, () => [norm([r() - 0.5, r() - 0.4, r() - 0.5]), 0.66 + 0.26 * r()]);
  const shape = (x, y, z) => {
    let k = 1;
    for (const [n, d] of cuts) {
      const c = x * n[0] + y * n[1] + z * n[2];
      if (c * k > d) k += (d / c - k) * 0.86;
    }
    return k * (1 + 0.035 * sin(x * 9 + z * 7) * sin(y * 11));
  };
  const s = 0.5 + 0.14 * r();
  g.place(f[0], f[1] + s * 0.42, f[2], r() * 6.28);
  rocky(g, s * 1.1, s * 0.86, s, shape, fine ? 22 : 11, fine ? 15 : 7);
  g.back();
  for (let i = 0; i < (fine ? 4 : 0); i++) {
    const a = r() * 6.28;
    const p = on(cos(a) * 0.62, sin(a) * 0.62);
    g.place(p[0], p[1] + 0.03, p[2], r() * 6);
    rocky(g, 0.09 + 0.06 * r(), 0.07, 0.08, shape, 8, 5);
    g.back();
  }
}
// A ball of stone shaped by `shape`, each corner facing the way its faces do.
function rocky(g, rx, ry, rz, shape, sides, rows) {
  const P = [];
  for (let i = 0; i <= rows; i++) {
    const t = (i / rows) * PI;
    for (let k = 0; k <= sides; k++) {
      const a = ((k % sides) / sides) * PI * 2;
      const n = [sin(t) * cos(a), -cos(t), sin(t) * sin(a)];
      const s = shape(...n);
      P.push([n[0] * rx * s, n[1] * ry * s, n[2] * rz * s]);
    }
  }
  const w = sides + 1;
  const N = P.map(() => [0, 0, 0]);
  const T = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * w + k;
      if (i) T.push([a, a + w, a + 1]);
      if (i < rows - 1) T.push([a + 1, a + w, a + w + 1]);
    }
  }
  for (const t of T) {
    const [a, b, c] = t.map((i) => P[i]);
    const n = cross(add(b, a, -1), add(c, a, -1));
    for (const i of t) for (let q = 0; q < 3; q++) N[i][q] += n[q];
  }
  for (let i = 0; i <= rows; i++) {
    const a = N[i * w];
    const b = N[i * w + sides];
    for (let q = 0; q < 3; q++) a[q] = b[q] = a[q] + b[q];
  }
  const m = made('stone', [112, 107, 99]);
  const v0 = g.wood.pos.length / 3;
  P.forEach((p, i) => {
    const n = norm(N[i]);
    // (Laid on from whichever side it faces most.)
    const uv = Math.abs(n[1]) > 0.6 ? [p[0], p[2]] : Math.abs(n[0]) > Math.abs(n[2]) ? [p[2], p[1]] : [p[0], p[1]];
    const moss = max(0, n[1] - 0.55) * 1.4;
    g.v(p[0], p[1], p[2], n[0], n[1], n[2], uv[0] + 0.3, uv[1] + 0.2, { ...m, tint: [m.tint[0] - 26 * moss, m.tint[1] - 4 * moss, m.tint[2] - 58 * moss] });
  });
  for (const t of T) g.tri(v0 + t[0], v0 + t[1], v0 + t[2]);
}
// Logs: a trunk lying along the row it is in.
function logs(world, x, y, z, g, r, on, fine) {
  const same = (a, b) => world.get(x + a, y, z + b) === B.LOGS;
  const alongX = same(1, 0) || same(-1, 0) || !(same(0, 1) || same(0, -1));
  const f = on(0, 0);
  const from = same(alongX ? -1 : 0, alongX ? 0 : -1) ? -0.5 : -0.44;
  const to = same(alongX ? 1 : 0, alongX ? 0 : 1) ? 0.5 : 0.44;
  const R = 0.21;
  // (Level with the ground at each end, for the next one to meet it there.)
  const [y0, y1] = [-0.5, 0.5].map((t) => max(f[1] - 0.2, on(alongX ? t : 0, alongX ? 0 : t)[1]));
  const at = (t) => {
    const h = y0 + (y1 - y0) * (t + 0.5) + R - 0.05;
    return alongX ? [x + 0.5 + t, h, z + 0.5 + sin((x + t) * 1.3) * 0.03] : [x + 0.5 + sin((z + t) * 1.3) * 0.03, h, z + 0.5 + t];
  };
  g.limb([0, 0.25, 0.5, 0.75, 1].map((t) => at(from + (to - from) * t)), [R, R * 1.02, R, R * 0.98, R], fine ? 14 : 8, { layer: MATTER.deadwood, round: 2 });
  for (const [t, s] of [[from, -1], [to, 1]]) {
    if (Math.abs(t) > 0.45) continue;
    const c = at(t);
    const v0 = g.wood.pos.length / 3;
    const m = made('rings', [200, 190, 172]);
    const n = alongX ? [s, 0, 0] : [0, 0, s];
    g.v(...c, ...n, 0.47, 0.53, m);
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * PI * 2;
      g.v(c[0] + (alongX ? 0 : cos(a) * R), c[1] + sin(a) * R, c[2] + (alongX ? cos(a) * R : 0), ...n, 0.47 + cos(a) * 0.42, 0.53 + sin(a) * 0.42, m);
    }
    for (let k = 1; k <= 12; k++) (alongX ? s < 0 : s > 0) ? g.tri(v0, v0 + k, v0 + k + 1) : g.tri(v0, v0 + k + 1, v0 + k);
  }
}
function bramble(g, r, on, fine) {
  const f = on(0, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * GOLD;
    const p = curve([add(f, [cos(a) * 0.1, -0.03, sin(a) * 0.1]), add(f, [cos(a) * 0.3, 0.75, sin(a) * 0.3]), add(f, [cos(a + 0.7) * 0.62, 0.55, sin(a + 0.7) * 0.62]), add(f, [cos(a + 1.1) * 0.6, 0.05, sin(a + 1.1) * 0.6])], 8);
    g.limb(p, taper(9, 0.017, 0.006), 5, { layer: MATTER.stalk, tint: [140, 96, 88], round: 1 });
  }
  const o = { which: LEAF.vine, long: 0.56, crown: add(f, [0, 0.3, 0]), reach: [0.7, 0.8, 0.7], tint: [168, 180, 172], sway: 0.03, squash: 0.85 };
  mass(g, r, add(f, [0, 0.42, 0]), 0.52, 34, fine ? 0 : 1, o);
}

// A cactus: a ribbed column with its arms, spines along its ribs.
function cactus(world, x, y, z, g, r, on, fine) {
  const is = (a, b, c) => world.get(x + a, y + b, z + c) === B.CACTUS;
  const c = [x + 0.5, y + 0.5, z + 0.5];
  const m = { layer: MATTER.stalk, tint: [104, 146, 84], round: 2, rough: 0.5 };
  const [up, down] = [is(0, 1, 0), is(0, -1, 0)];
  const sides = fine ? 48 : 16;
  const R = 0.3;
  if (up || down || !(is(1, 0, 0) || is(-1, 0, 0) || is(0, 0, 1) || is(0, 0, -1))) {
    const y0 = down ? y : (on(0, 0)[1] ?? y) - 0.05;
    const top = up ? [[y + 1, R]] : [[y + 0.72, R], [y + 0.86, R * 0.86], [y + 0.96, R * 0.5], [y + 1, 0.02]];
    const foot = down || world.get(x, y - 1, z) ? [[y0, R]] : [[y + 0.1, 0.02], [y + 0.14, R * 0.7], [y + 0.3, R]];
    const pts = [...foot, ...(down ? [] : [[y + 0.4, R]]), ...top];
    ribbed(g, pts.map((p) => [c[0], p[0], c[2]]), pts.map((p) => p[1]), sides, m);
  }
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!is(a, 0, b)) continue;
    ribbed(g, [[c[0], c[1], c[2]], [c[0] + a * 0.25, c[1], c[2] + b * 0.25], [c[0] + a * 0.5, c[1], c[2] + b * 0.5]], [0.2, 0.22, 0.23], sides, m);
  }
}
function ribbed(g, path, radii, sides, m) {
  const v0 = g.wood.pos.length / 3;
  const mat = made(m.layer, m.tint, { rough: 1 });
  let u = null;
  path.forEach((p, i) => {
    const d = norm(add(path[min(path.length - 1, i + 1)], path[max(0, i - 1)], -1));
    u ??= side(d);
    const v = cross(d, u);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * PI * 2;
      const rib = cos(a * 12);
      const R = radii[i] * (1 + 0.1 * rib);
      const o = [u[0] * cos(a) + v[0] * sin(a), u[1] * cos(a) + v[1] * sin(a), u[2] * cos(a) + v[2] * sin(a)];
      const t = [v[0] * cos(a) - u[0] * sin(a), v[1] * cos(a) - u[1] * sin(a), v[2] * cos(a) - u[2] * sin(a)];
      const tip = i && radii[i] < radii[i - 1] ? 0.8 : i < path.length - 1 && radii[i] < radii[i + 1] ? -0.8 : 0;
      const n = norm(add(add(o, t, 1.1 * sin(a * 12)), d, tip));
      g.v(p[0] + o[0] * R, p[1] + o[1] * R, p[2] + o[2] * R, n[0], n[1], n[2], (k / sides) * 1.6, i * 0.2, rib > 0.9 ? { ...mat, tint: [176, 178, 122] } : mat);
    }
  });
  const w = sides + 1;
  for (let i = 0; i + 1 < path.length; i++) for (let k = 0; k < sides; k++) g.quad(v0 + i * w + k, v0 + i * w + k + 1, v0 + (i + 1) * w + k + 1, v0 + (i + 1) * w + k);
}

// Rails: sleepers and two steel rails, joined to those beside them (as
// render/mesher.js works out which way they go).
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function rails(world, x, y, z, g, fine) {
  const at = (a, b, c) => world.get(a, b, c);
  const ways = [];
  let up = -1;
  for (let d = 0; d < 4; d++) {
    const [dx, dz] = DIRS[d];
    if (at(x + dx, y + 1, z + dz) === B.RAIL) {
      if (up < 0) up = d;
      ways.push(d);
    } else if (at(x + dx, y, z + dz) === B.RAIL || at(x + dx, y - 1, z + dz) === B.RAIL) ways.push(d);
  }
  const has = (d) => ways.includes(d);
  let way = 1;
  let turn = -1;
  if (up >= 0) way = up;
  else if (has(0) && has(2)) way = 0;
  else if (has(1) && has(3)) way = 1;
  else if (ways.length >= 2) {
    way = ways[0];
    turn = ways.find((d) => d % 2 !== way % 2);
  } else if (ways.length === 1) way = ways[0] % 2;
  const steel = made('metal', [176, 172, 168], { rough: 0.42, metal: 0.95 });
  const rust = made('metal', [126, 92, 70], { rough: 0.8, metal: 0.5 });
  const wood = made('timber', [150, 142, 132]);
  const [ax, az] = DIRS[way];
  const G = 0.3;
  if (turn < 0) {
    // Straight: laid along z, then turned the way it goes.
    g.place(x + 0.5, y, z + 0.5, Math.atan2(ax, az), { lean: up >= 0 ? -PI / 4 : 0 });
    const L = up >= 0 ? 0.7071 : 0.5;
    if (up >= 0) g.place(0, 0.7071 / 2 + 0.355, 0);
    for (const t of [-0.75, -0.25, 0.25, 0.75]) g.box(-0.44, -0.02, t * L - 0.075, 0.44, 0.045, t * L + 0.075, wood, { r: 0.012, shift: t });
    for (const s of [-1, 1]) {
      g.box(s * G - 0.014, 0.05, -L, s * G + 0.014, 0.085, L, rust, { r: 0.003 });
      g.box(s * G - 0.026, 0.085, -L, s * G + 0.026, 0.108, L, steel, { r: 0.007 });
      g.box(s * G - 0.05, 0.043, -L, s * G + 0.05, 0.054, L, rust, { r: 0.002 });
    }
    if (up >= 0) g.back();
    g.back();
    return;
  }
  // A bend: round the corner the two ways share.
  const [bx, bz] = DIRS[turn];
  const o = [x + 0.5 + (ax + bx) * 0.5, y, z + 0.5 + (az + bz) * 0.5];
  const arc = (rad, h, n) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * (PI / 2);
    return [o[0] - ax * rad * sin(t) - bx * rad * cos(t), o[1] + h, o[2] - az * rad * sin(t) - bz * rad * cos(t)];
  });
  const N = fine ? 8 : 4;
  for (const s of [-1, 1]) {
    g.tube(arc(0.5 + s * G, 0.09, N), 0.025, steel, { sides: 6, cap: false, flat: 0.8 });
    g.tube(arc(0.5 + s * G, 0.055, N), 0.03, rust, { sides: 4, cap: false });
  }
  for (const t of [0.12, 0.5, 0.88]) {
    const a = t * (PI / 2);
    const d = [-(ax * sin(a) + bx * cos(a)), -(az * sin(a) + bz * cos(a))];
    g.place(o[0] + d[0] * 0.5, y, o[2] + d[1] * 0.5, Math.atan2(-d[1], d[0]));
    g.box(-0.44, -0.02, -0.075, 0.44, 0.045, 0.075, wood, { r: 0.012, shift: t });
    g.back();
  }
}
function firework(g, r, on, fine) {
  const f = on(0, 0);
  g.place(f[0], f[1], f[2], r() * 6, { tip: 0.05 });
  g.box(-0.012, -0.05, -0.012, 0.012, 0.62, 0.012, made('wood', [214, 180, 130]), { r: 0.003 });
  g.cyl(0.05, 0.3, 0.66, 0, 0.05, made('paper', [206, 44, 48], { rough: 0.6 }), { sides: fine ? 16 : 8, r: 0.004 });
  for (const h of [0.35, 0.48, 0.61]) g.cyl(0.05, h, h + 0.03, 0, 0.0515, made('paper', [244, 204, 74], { rough: 0.35, metal: 0 }), { sides: fine ? 16 : 8, r: 0.001 });
  g.place(0.05, 0.66, 0);
  g.lathe([[0.06, 0], [0.002, 0.13], [0, 0.131]], made('paper', [46, 86, 176], { rough: 0.6 }), { sides: fine ? 16 : 8 });
  g.back();
  g.tube([[0.05, 0.3, 0], [0.055, 0.26, 0.01], [0.075, 0.23, 0.02]], 0.005, made('cloth', [120, 110, 100]), { sides: 4 });
  g.back();
}

// ---------------------------------------------------------------- leaf blocks

const CROWNS = {
  [B.LEAVES]: { which: LEAF.broad, tint: [HALF, HALF, HALF] },
  [B.PINE_LEAVES]: { which: LEAF.pine, tint: [HALF, HALF, HALF], long: 1.02 },
  [B.SNOWY_LEAVES]: { which: LEAF.pine, tint: [222, 226, 236], long: 1.02 },
  [B.KATSURA_LEAVES]: { which: LEAF.heart, tint: [HALF, HALF, HALF] },
  [B.PALM_LEAVES]: { which: LEAF.fern, tint: [186, 192, 160], long: 1.15 },
};
const NEAR6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function crown(world, x, y, z, id, g, r, fine) {
  const out = [0, 0, 0];
  let open = 0;
  for (const [a, b, c] of NEAR6) {
    const o = world.get(x + a, y + b, z + c);
    if (isCrown(o) || (B.OPAQUE[o] && !isTreeWood(world, x + a, y + b, z + c))) continue;
    open++;
    out[0] += a;
    out[1] += b;
    out[2] += c;
  }
  if (!open) return;
  const c = [x + 0.5, y + 0.5, z + 0.5];
  if (id === B.COTTON_CANDY) {
    floss(g, r, c, 0.5, [250, 178, 208], fine);
    return;
  }
  const k = CROWNS[id];
  const way = norm(Math.hypot(...out) > 0.1 ? out : [r() - 0.5, 0.6, r() - 0.5]);
  const n = (fine ? 5 : 2) + open;
  const under = [c[0] - way[0] * 0.8, c[1] - 0.3 - way[1] * 0.8, c[2] - way[2] * 0.8];
  // More leaves deep inside it, in its own shade: it is not seen through.
  const turn = r() * 6.28;
  for (let i = 0; i < (fine ? 4 : 3); i++) {
    const a = turn + i * GOLD;
    const w = norm([cos(a), i % 2 ? 0.45 : -0.3, sin(a)]);
    const face = norm(cross(w, [-sin(a), 0.6 * (i % 3) - 0.5, cos(a)]));
    g.spray(add(c, w, -0.48), w, face, 0.96, 0.96, k.which, { shade: 0.36, tint: k.tint.map((v) => v * 0.9), sway: 0.05, phase: (x * 0.13 + z * 0.17) % 1, from: under, bulge: 0.2 });
  }
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + r();
    const u = side(way);
    const v = cross(way, u);
    const s = 0.28 + 0.24 * r();
    const p = i % 3 === 1 ? add(c, way, 0.34 + 0.16 * r()) : add(add(add(c, way, 0.06 + 0.2 * r()), u, cos(a) * s), v, sin(a) * s);
    // (Some reach out all round, some lie across the middle.)
    const b = i % 3 === 1 ? r() * 6.28 : a;
    const out_ = i % 3 === 1 ? 0.12 : 0.5;
    const w = norm(add(add(add([0, 0, 0], way, out_), u, cos(b) * 0.75), v, sin(b) * 0.75));
    const face = norm(add(add(way, w, -(way[0] * w[0] + way[1] * w[1] + way[2] * w[2])), [r() - 0.5, r() - 0.5, r() - 0.5], 0.7));
    const long = (k.long ?? 0.92) * (0.85 + 0.35 * r()) * (fine ? 1 : 1.35);
    g.spray(add(p, w, -long * 0.42), w, face, long, long, k.which, { shade: 0.6 + 0.4 * max(0, way[1] * 0.6 + 0.5), tint: vary(k.tint, r, 0.2), sway: 0.05, phase: (x * 0.13 + z * 0.17) % 1, from: under });
  }
}

function trunk(world, x, y, z, id, g, r, on, fine) {
  if (world.get(x, y - 1, z) === id) return;
  let y1 = y;
  while (world.get(x, y1 + 1, z) === id) y1++;
  const h = y1 - y + 1;
  const pale = id === B.TOY_BRICKS[11];
  const f = on(0, 0);
  const top = y1 + 1.35;
  const n = 6;
  const path = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [x + 0.5 + sin(t * 5 + x) * 0.05 * t, f[1] - 0.25 + (top - f[1] + 0.25) * t, z + 0.5 + cos(t * 4 + z) * 0.05 * t];
  });
  const R = min(0.34, 0.16 + h * 0.028);
  const mat = { layer: pale ? MATTER.plain : id === B.KATSURA_WOOD ? MATTER.oakbark : MATTER.oakbark, tint: pale ? [240, 236, 230] : [196, 184, 168], round: 1, flute: 0.05 };
  g.limb(path, [R * 1.5, R * 1.05, R * 0.95, R * 0.86, R * 0.72, R * 0.5, R * 0.2], fine ? 11 : 6, mat);
  for (let i = 0; i < 6; i++) {
    const a = i * GOLD + r();
    const p = path[4 + (i % 2)];
    const b = branch(r, p, [cos(a), 0.55, sin(a)], 1.25, 4, { bend: 0.1 });
    g.limb(b, taper(5, R * 0.34, 0.015), fine ? 6 : 4, { ...mat, flute: 0 });
  }
}

// ---------------------------------------------------------------- a chunk of it

const GROW = {
  [B.DAISY]: daisy,
  [B.TULIP]: tulip,
  [B.BLUEBELL]: bluebell,
  [B.COSMOS]: cosmos,
  [B.SUNFLOWER]: sunflower,
  [B.TALL_GRASS]: tallGrass,
  [B.FERN]: fern,
  [B.BUSH]: bush,
  [B.REEDS]: reeds,
  [B.MUSHROOM]: mushroom,
  [B.OAK_SPROUT]: sprout(LEAF.oak, 0.42, [HALF, HALF, HALF]),
  [B.PINE_SPROUT]: sprout(LEAF.pine, 0.4, [HALF, HALF, HALF]),
  [B.KATSURA_SPROUT]: sprout(LEAF.heart, 0.42, [170, 190, 130]),
  [B.GUMDROP]: gumdrop,
  [B.LOLLIPOP]: lollipop,
  [B.CANDY_SPROUT]: candySprout,
  [B.BOULDER]: boulder,
  [B.BRAMBLE]: bramble,
  [B.FIREWORK]: firework,
};
for (let id = 1; id < B.BLOCK_IDS; id++) {
  if (B.isCrop(id)) GROW[id] = crop(id);
  else if (/^fruit-/.test(B.BLOCKS[id]?.grows ?? '')) GROW[id] ??= sprout(LEAF.broad, 0.4, [HALF, HALF, HALF]);
}
export const grows = (id) => Boolean(GROW[id]) || id === B.RAIL || id === B.LOGS || id === B.CACTUS || isCrown(id);

// What grows in the columns [x0, x1) by [z0, z1), in full, or plainer for far
// off: { big, small }, a Growth each; what is small cannot be seen from afar.
// green: a set to put the cells they are in.
export function plantsIn(world, ground, x0, z0, x1, z1, fine, green = null) {
  green?.clear();
  const big = new Growth();
  const small = new Growth();
  const { D, H, blocks } = world;
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      const base = (x * D + z) * H;
      for (let y = 1; y < H; y++) {
        const id = blocks[base + y];
        if (!id) continue;
        const wood = isWood(id) || id === B.TOY_BRICKS[11];
        if (!wood && !GROW[id] && id !== B.RAIL && id !== B.LOGS && id !== B.CACTUS && !isCrown(id)) continue;
        if (wood && !isTreeWood(world, x, y, z)) continue;
        green?.add(base + y);
        const g = wood || id === B.CACTUS || id === B.BOULDER || id === B.LOGS || id === B.BRAMBLE || id === B.SUNFLOWER || isCrown(id) ? big : small;
        const r = seeded(Math.floor(hash(x, z, y + 17) * 4294967295));
        const soil = B.TERRAIN[blocks[base + y - 1]] && ground.top[x * D + z] === y - 1;
        const on = (ox, oz) => {
          const px = x + 0.5 + ox;
          const pz = z + 0.5 + oz;
          return [px, soil ? ground.surfaceIn(x, z, px, pz) : y, pz];
        };
        if (wood) trunk(world, x, y, z, id, g, r, on, fine);
        else if (id === B.RAIL) rails(world, x, y, z, g, fine);
        else if (id === B.LOGS) logs(world, x, y, z, g, r, on, fine);
        else if (id === B.CACTUS) cactus(world, x, y, z, g, r, on, fine);
        else if (isCrown(id)) crown(world, x, y, z, id, g, r, fine);
        else GROW[id](g, r, on, fine, x, z);
      }
    }
  }
  return { big, small };
}
