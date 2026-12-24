// The baked sweets (shared/sweets.js): donuts, cupcakes, macarons, cookies
// with a glass of milk, two cakes with a quarter of them gone already, and a
// gingerbread house. Each takes a tray to mix itself into (index.js Tray):
// tray.solid for all that is not see-through, tray.gel for what light shines
// through, tray.clear for glass, tray.rng to vary it by, and tray.piece()
// before each bite.
import * as THREE from '../../../vendor/three.module.js';
import { Batter, blend, clamp, drips, fbm, ink, lerp, LOOKS, noise, place, ridge, smooth, TAU, times } from './batter.js';
import { cakeStand, cherry, dollop, pearl, plate, sprinkle, strawberry, strew, swirl } from './tableware.js';

// ----------------------------------------------------------------- donuts

// A ring of dough: how far its middle runs from the hole's, and how wide and
// high it is there.
const RING = { R: 0.107, a: 0.077, h: 0.063 };

// Where a donut's skin is at angle s round it and angle th up from its outside
// (over its top at a quarter turn), and the way out there.
function ringAt(s, th, seed, out = 0) {
  const { R, a, h } = RING;
  const c = Math.cos(th);
  const k = Math.sin(th);
  const lump = 1 + 0.05 * noise(Math.sin(s) * 1.5 + seed * 9, k * 0.8, Math.cos(s) * 1.5) + 0.025 * noise(Math.sin(s) * 4 + seed, k * 2, Math.cos(s) * 4);
  // Flat where it sat in the pan, and a little fuller outside than in.
  const low = k < 0 ? 0.86 : 1;
  const x = R + (a * lump + out) * c * (c > 0 ? 1.04 : 0.94);
  const y = (h * lump + out) * k * low;
  return [Math.sin(s) * x, y, Math.cos(s) * x, c, k];
}

const DOUGH = ink('#c07f38');
const BROWN = ink('#94531d');
const BELT = ink('#ecc078');

function donut(b, { m, seed, glaze, look = LOOKS.glaze, thin = false, top = null }) {
  // The dough: browned above and below, pale round the middle where it floated.
  b.surface({
    u: b.n(44, 14),
    v: b.n(20, 8),
    closeU: true,
    closeV: true,
    at: (s, t) => ringAt(s * TAU, t * TAU, seed),
    m,
    look: LOOKS.dough,
    shade: (v) => {
      const th = v.t * TAU;
      const k = Math.sin(th);
      const wave = 0.1 * noise(Math.sin(v.s * TAU) * 2.4 + seed * 3, 5, Math.cos(v.s * TAU) * 2.4);
      const belt = Math.exp(-(((k + 0.16 + wave) / 0.24) ** 2)) * (Math.cos(th) > -0.2 ? 1 : 0.55);
      v.color.copy(DOUGH).lerp(BROWN, clamp(0.35 + 0.65 * Math.abs(k) + 0.3 * fbm(v.x * 22 + seed, v.y * 22, v.z * 22, 2)) * 0.75);
      v.color.lerp(BELT, belt * 0.9);
    },
  });
  if (glaze) {
    // Poured over its top, run a little down its sides, thickest at its edge.
    const run = drips(seed + 3, 9, 0.24);
    const rim = (s, side) => 0.16 * noise(Math.sin(s) * 1.9 + seed * 7 + side * 31, 1, Math.cos(s) * 1.9) + (side ? 0.3 : 0.62) * run(s + side * 2);
    const T = thin ? 0.0035 : 0.0068;
    const c = ink(glaze);
    b.surface({
      u: b.n(88, 18),
      v: b.n(20, 8),
      closeU: true,
      at: (s, t) => {
        const a = s * TAU;
        const lo = 0.14 - rim(a, 0);
        const hi = Math.PI - 0.12 + rim(a, 1) * 0.75;
        // Rows close together at both edges, where it rounds off.
        const w = 0.5 - 0.5 * Math.cos(t * Math.PI);
        const e = Math.min(w, 1 - w) * (hi - lo) * 0.07;
        const lip = Math.sqrt(clamp(1 - (1 - clamp(e / 0.0075)) ** 2));
        const d = -0.003 + (T + 0.003) * lip * (1 + 0.22 * Math.exp(-(((e - 0.013) / 0.007) ** 2)));
        const p = ringAt(a, lerp(lo, hi, w), seed, d);
        return [p[0], p[1], p[2]];
      },
      m,
      look,
      color: c,
    });
  }
  top?.(m, seed);
}

// A spot on top of a donut's glaze: anywhere up there, or by its own angles.
const ringTop = (seed, rng, out = 0.0065) => () => {
  const s = rng.next() * TAU;
  const th = Math.PI / 2 + (rng.next() * 2 - 1) * 1.05 * (0.4 + 0.6 * rng.next());
  const p = ringAt(s, th, seed, out);
  const c = p[3];
  return { p: [p[0], p[1], p[2]], n: [Math.sin(s) * c, p[4] * 1.15, Math.cos(s) * c] };
};

// Icing run back and forth over a donut from a spoon, falling into its hole
// and down its sides where it comes to them.
function drizzle(b, m, seed, color, { lines = 9, r = 0.0042, turn = 0.5, look = LOOKS.glaze } = {}) {
  const { R, a, h } = RING;
  const high = (x, z) => {
    const d = (Math.hypot(x, z) - R) / a;
    return Math.abs(d) < 0.93 ? h * Math.sqrt(1 - d * d) + 0.0072 : null;
  };
  let run = [];
  const done = () => {
    if (run.length > 6) b.tube(run, { r: (t) => r * (0.8 + 0.4 * Math.abs(Math.sin(t * 9 + seed))), sides: b.q > 0.7 ? 6 : 4, m, look, color });
    run = [];
  };
  const span = R + a;
  const steps = b.n(26, 9);
  for (let i = 0; i <= lines * steps; i++) {
    const t = i / (lines * steps);
    const w = t * lines;
    const back = Math.floor(w) % 2 ? 1 - (w % 1) : w % 1;
    const u = (0.5 - 0.5 * Math.cos(back * Math.PI)) * 2 - 1;
    const x0 = u * span * 0.98;
    const z0 = lerp(-span, span, t) + 0.01 * noise(i * 0.05, seed, 0);
    const x = x0 * Math.cos(turn) - z0 * Math.sin(turn);
    const z = x0 * Math.sin(turn) + z0 * Math.cos(turn);
    const y = high(x, z);
    if (y === null) done();
    else run.push([x, y, z]);
  }
  done();
}

export function donuts(tray) {
  const { solid: b, rng } = tray;
  const top = plate(b, 0.43, { band: '#f2a7c3' });
  const fine = b.q > 0.7;
  const nut = new Batter(b.q);
  nut.box(0.012, 0.008, 0.01, { r: 0.002, segs: 1, look: LOOKS.crust });
  const dark = { ...LOOKS.ganache, soft: 0.08 };
  const over = (what, n, out, o) => (m, seed) => strew(b, what, fine ? n : Math.round(n / 3), rng, ringTop(seed, rng, out), { m, ...o });
  const KINDS = [
    { glaze: '#5b2c18', look: dark, top: (m, seed) => drizzle(b, m, seed, '#f3e3cd', { lines: 10, turn: 0.6 }) },
    { glaze: '#d9d0c2', top: over(pearl(b), 120, 0.0078, { colors: ['#ff8fc0', '#8fd3ff', '#ffe27a', '#c9a6ff', '#a5e59a'], up: 0.001 }) },
    { glaze: '#e7c9a0', thin: true, look: { ...LOOKS.glaze, rough: 0.2, soft: 0.5 } },
    { glaze: '#4a2413', look: dark, top: over(nut, 90, 0.0075, { colors: ['#c98d4b', '#b87a3a', '#dba765', '#e2b87c'] }) },
    { glaze: '#e77ba4', top: over(sprinkle(b), 92, 0.0068, { up: 0.0022 }) },
  ];
  // Four side by side and one on top of them.
  const D = 0.262;
  KINDS.forEach((kind, i) => {
    tray.piece();
    const a = (i / 4) * TAU + Math.PI / 4;
    const m = i === 4
      ? place(0.012, top + 0.176, -0.006, 0.1, 0.6, -0.06)
      : place(Math.sin(a) * D, top + 0.056, Math.cos(a) * D, 0.03 * noise(i, 1, 2), rng.next() * TAU, 0.03 * noise(i, 4, 2));
    donut(b, { m, seed: i + 1, ...kind });
  });
}

// --------------------------------------------------------------- cupcakes

const CUP = { foot: 0.094, rim: 0.13, h: 0.12 };

// A cupcake in its pleated paper, its foot at y = 0: the cake just showing
// over the paper, and cream piped up on it. top(m): what goes on the cream,
// m being where its peak is.
function cupcake(b, { m, seed, paper, pale, crumb, cream, look, ridges = 7, peak = 0.136, top }) {
  const { foot, rim, h } = CUP;
  const PLEATS = 34;
  const fine = b.q > 0.7;
  const a1 = ink(paper);
  const a2 = ink(pale);
  const fold = (s) => Math.abs(((s * PLEATS) % 1) * 2 - 1);
  b.surface({
    u: fine ? PLEATS * 4 : 24,
    v: 3,
    closeU: true,
    at: (s, t) => {
      const r = lerp(foot, rim + 0.004, t) * (fine ? 1 + 0.05 * (fold(s) - 0.5) * (0.6 + 0.4 * t) : 1);
      const a = s * TAU;
      return [Math.sin(a) * r, t * h + (fine ? 0.0025 * fold(s) * t : 0), Math.cos(a) * r];
    },
    m,
    look: LOOKS.paper,
    shade: (v) => v.color.copy(a1).lerp(a2, fine ? 0.25 + 0.6 * fold(v.s) : 0.5),
  });
  const gold = ink(crumb);
  b.turned(
    [
      [rim - 0.006, h - 0.012],
      [rim - 0.001, h - 0.003],
      [rim + 0.001, h + 0.007],
      [rim - 0.006, h + 0.017],
      [rim - 0.03, h + 0.026],
      [0, h + 0.034],
    ],
    {
      segs: 40,
      m,
      look: { ...LOOKS.crumb, pores: 0.7, soft: 0.25 },
      push: (o) => 0.003 * fbm(o.x * 40 + seed, o.y * 40, o.z * 40, 2),
      shade: (v) => v.color.copy(gold).multiplyScalar(0.88 + 0.3 * noise(v.x * 30, v.y * 30 + seed, v.z * 30)),
    },
  );
  const foot0 = h + 0.012;
  swirl(b, { m: times(m, place(0, foot0, 0, 0, seed * 1.7, 0)), r: 0.081, h: peak, turns: 3.1, rope: 0.047, ridges, color: cream, look });
  top?.(times(m, place(0, foot0 + peak + 0.004, 0)));
}

// Somewhere on the side of a swirl of cream standing at m (m being its peak).
const onSwirl = (rng, peak = 0.136) => () => {
  const a = rng.next() * TAU;
  const t = 0.12 + 0.72 * rng.next();
  const r = 0.122 * (1 - t) ** 0.85 + 0.008;
  return { p: [Math.sin(a) * r, -peak * (1 - t) + 0.014, Math.cos(a) * r], n: [Math.sin(a), 0.9, Math.cos(a)] };
};

export function cupcakes(tray) {
  const { solid: b, rng } = tray;
  const top = cakeStand(b, 0.395, { h: 0.11, color: '#9fc6bc', band: '#dfeae6' });
  const fine = b.q > 0.7;
  const some = (n) => (fine ? n : Math.round(n / 3));
  const shard = new Batter(b.q);
  shard.box(0.03, 0.004, 0.016, { r: 0.0015, segs: 1, look: LOOKS.chocolate });
  const KINDS = [
    { paper: '#7a4a2e', pale: '#a87850', crumb: '#54301c', cream: '#5a3320', look: { ...LOOKS.cream, soft: 0.16, coat: 0.35 }, top: (m) => strew(b, shard, some(22), rng, onSwirl(rng), { m, colors: ['#3b1c0e', '#4f2a17', '#e4d3b8'], up: 0.003 }) },
    { paper: '#e2708f', pale: '#f7b6c8', crumb: '#d9a35c', cream: '#e58aa8', top: (m) => strawberry(b, { m: times(m, place(0.004, 0.018, 0, 0.35, 0.4, 0.1, 0.075)), seed: 3 }) },
    { paper: '#5a8fc4', pale: '#a9cbe8', crumb: '#d9a35c', cream: '#a9c9dd', top: (m) => strew(b, pearl(b), some(70), rng, onSwirl(rng), { m, colors: ['#e8e4dc', '#e8e4dc', '#e9c0d2', '#f0d889'], s: 1.25 }) },
    { paper: '#d8443f', pale: '#f3e9da', crumb: '#dca55e', cream: '#ddd2bf', top: (m) => { cherry(b, { m: times(m, place(0, -0.012, 0, 0.1, 2, 0)), r: 0.033 }); strew(b, sprinkle(b), some(44), rng, onSwirl(rng), { m, up: 0.002 }); } },
  ];
  KINDS.forEach((k, i) => {
    tray.piece();
    const a = (i / 4) * TAU + 0.5;
    cupcake(b, { m: place(Math.sin(a) * 0.205, top, Math.cos(a) * 0.205, 0, rng.next() * TAU, 0), seed: i + 1, ...k });
  });
}

// --------------------------------------------------------------- macarons

const MACARON = { R: 0.1, dome: 0.035, foot: 0.014, gap: 0.019 };

// Half a macaron, its ruffled foot at y = 0 and its smooth dome over that.
function macaronShell(b, { m, seed, color }) {
  const { R, dome, foot } = MACARON;
  const c = ink(color);
  const light = blend(color, '#fff4e2', 0.4);
  const deep = blend(color, '#5a3a20', 0.16);
  b.turned(
    Array.from({ length: 11 }, (_, i) => {
      const a = (i / 10) * (Math.PI / 2);
      return [i === 10 ? 0 : R * Math.cos(a) ** 0.62, foot - 0.001 + dome * Math.sin(a) ** 0.86];
    }),
    {
      segs: 44,
      m,
      look: LOOKS.shell,
      push: (o) => 0.0011 * noise(o.x * 26 + seed, o.y * 26, o.z * 26),
      shade: (v) => v.color.copy(c).lerp(deep, 0.35 * Math.max(0, noise(v.x * 60, seed, v.z * 60)) + 0.25 * smooth(0.6, 1, 1 - v.ny)),
    },
  );
  b.turned(
    [
      [R * 0.9, 0],
      [R * 1.0, 0.0012],
      [R * 1.035, foot * 0.3],
      [R * 1.03, foot * 0.62],
      [R * 1.012, foot * 0.9],
      [R * 0.985, foot * 1.08],
    ],
    {
      segs: 88,
      m,
      look: { ...LOOKS.crumb, fine: 1, pores: 0.8, grain: 0.7 },
      push: (o) => {
        const a = Math.atan2(o.x, o.z);
        return 0.0032 * noise(Math.sin(a) * 11 + seed, o.y * 90, Math.cos(a) * 11) + 0.0022 * noise(Math.sin(a) * 26, o.y * 160 + seed, Math.cos(a) * 26);
      },
      shade: (v) => v.color.copy(light).lerp(deep, 0.3 + 0.4 * noise(v.x * 90, v.y * 120, v.z * 90 + seed)),
    },
  );
}

function macaron(b, { m, seed, color, filling = '#f0e2cc', look = LOOKS.cream }) {
  const { R, gap, foot, dome } = MACARON;
  const half = foot + dome;
  macaronShell(b, { m: times(m, place(0, half, 0, 0, 0, 0, 1, -1, 1)), seed, color });
  b.turned(
    [
      [R * 0.6, half - 0.001],
      [R * 0.94, half],
      [R * 0.985, half + gap * 0.5],
      [R * 0.94, half + gap],
      [R * 0.6, half + gap + 0.001],
    ],
    { segs: 40, m, look, color: filling, push: (o) => 0.0025 * noise(o.x * 30, o.y * 30 + seed, o.z * 30) },
  );
  macaronShell(b, { m: times(m, place(0, half + gap, 0, 0, seed, 0)), seed: seed + 5, color });
}

export function macarons(tray) {
  const { solid: b, rng } = tray;
  const top = plate(b, 0.4, { band: '#c9a24a' });
  const tall = (MACARON.foot + MACARON.dome) * 2 + MACARON.gap;
  const KINDS = [
    { color: '#e4799a', filling: '#c2314f', look: LOOKS.berry },
    { color: '#a9bf72', filling: '#e9dfc2' },
    { color: '#ecc95c', filling: '#f0e3bd' },
    { color: '#b295cf', filling: '#e4d8e6' },
    { color: '#8fc3d6', filling: '#efe6d3' },
    { color: '#7a4a30', filling: '#3a1b0f', look: LOOKS.ganache },
    { color: '#e79a63', filling: '#f0dfc4' },
  ];
  let k = 0;
  const lay = (x, y, z, rx = 0, rz = 0) => {
    tray.piece();
    macaron(b, { m: place(x, y, z, rx, rng.next() * TAU, rz), seed: k + 1, ...KINDS[k % KINDS.length] });
    k++;
  };
  lay(0, top, 0);
  for (let i = 0; i < 6; i++) lay(Math.sin((i / 6) * TAU + 0.2) * 0.225, top, Math.cos((i / 6) * TAU + 0.2) * 0.225);
  for (let i = 0; i < 3; i++) lay(Math.sin((i / 3) * TAU + 0.75) * 0.128, top + tall + 0.002, Math.cos((i / 3) * TAU + 0.75) * 0.128, 0.03 * noise(i, 0, 5), 0.03 * noise(i, 3, 5));
  lay(0.006, top + tall * 2 + 0.004, 0.004, 0.05, -0.04);
}

// ------------------------------------------------------- cookies and milk

function cookie(b, { m, seed, r = 0.146, chips = 13, rng }) {
  const fine = b.q > 0.7;
  const pale = ink('#cf9450');
  const brown = ink('#96571f');
  const deep = ink('#6e3a12');
  const H = 0.03;
  const edge = (a) => r * (1 + 0.035 * noise(Math.sin(a) * 1.3 + seed, Math.cos(a) * 1.3, seed) + 0.012 * noise(Math.sin(a) * 5, Math.cos(a) * 5, seed));
  // Cracks where it spread, more of them towards the edge.
  const crack = (x, z) => smooth(0.8, 0.97, ridge(x * 13 + seed * 3, seed, z * 13)) * smooth(0.2, 0.75, Math.hypot(x, z) / r);
  const lift = (x, z) => 0.0055 * fbm(x * 17 + seed * 2, 1, z * 17, 3) - 0.0065 * crack(x, z);
  const high = (x, z) => {
    const d = clamp(Math.hypot(x, z) / r);
    return H * (1 - d ** 5) ** 0.5 * (1 - 0.12 * (1 - d * d)) + lift(x, z);
  };
  b.surface({
    u: b.n(60, 14),
    v: b.n(22, 7),
    closeU: true,
    poles: [true, true],
    at: (s, t) => {
      const a = s * TAU;
      const R = edge(a);
      if (t < 0.22) return [Math.sin(a) * R * (t / 0.22) * 0.96, 0.001, Math.cos(a) * R * (t / 0.22) * 0.96];
      const u = 1 - (t - 0.22) / 0.78;
      const d = Math.sin(u * (Math.PI / 2)) ** 0.9;
      const x = Math.sin(a) * R * d;
      const z = Math.cos(a) * R * d;
      return [x, Math.max(0.001, high((x / R) * r, (z / R) * r)), z];
    },
    m,
    look: { ...LOOKS.crust, pores: 0.45, soft: 0.22 },
    shade: (v) => {
      const d = Math.hypot(v.x, v.z) / r;
      v.color.copy(pale).lerp(brown, clamp(0.12 + 0.85 * smooth(0.55, 1.02, d) + 0.35 * fbm(v.x * 20, seed, v.z * 20, 2)));
      v.color.lerp(deep, 0.55 * crack(v.x, v.z) + (v.ny < -0.5 ? 0.35 : 0));
    },
  });
  // Chunks of chocolate, half sunk in it and a little melted.
  for (let k = 0; k < chips; k++) {
    const a = k * 2.4 + seed;
    const d = r * 0.84 * Math.sqrt((k + 0.5) / chips);
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d;
    const s = 0.012 + rng.next() * 0.0085;
    b.ball({
      r: [s, s * 0.62, s * (0.75 + rng.next() * 0.4)],
      w: fine ? 12 : 8,
      h: fine ? 8 : 5,
      m: times(m, place(x, high(x, z) + 0.001, z, rng.next() * 0.5, rng.next() * TAU, rng.next() * 0.5)),
      push: (o) => 0.003 * noise(o.x * 90 + k, o.y * 90 + seed, o.z * 90),
      look: LOOKS.chocolate,
      color: k % 4 === 3 ? '#5a2f18' : '#3a1b0e',
    });
  }
}

// A glass of milk, r across its foot and h high.
export function milk(tray, { x = 0, z = 0, r = 0.074, h = 0.24, full = 0.8, color = '#dcd6c9' }) {
  const { solid: b, clear: g } = tray;
  const m = place(x, 0, z);
  const wide = (y) => r * (1 + 0.2 * (y / h));
  const inside = (y) => wide(y) - 0.0055;
  const top = h * full;
  b.turned(
    [
      [0, 0.016],
      [inside(0) * 0.9, 0.0165],
      [inside(0.02), 0.022],
      [inside(0.03), 0.03],
      [inside(top * 0.5), top * 0.5],
      [inside(top) - 0.0005, top - 0.006],
      [inside(top), top],
      [inside(top) - 0.003, top - 0.0022],
      [inside(top) - 0.007, top - 0.0028],
      [inside(top) * 0.8, top - 0.003],
      [0, top - 0.003],
    ],
    { segs: 40, m, look: LOOKS.milk, color },
  );
  g.turned([[0, 0.001], [r * 0.93, 0.001], [r, 0.006], [wide(h * 0.5), h * 0.5], [wide(h) - 0.001, h - 0.002], [wide(h) - 0.003, h], [inside(h), h - 0.002], [inside(h * 0.5), h * 0.5], [inside(0) * 0.96, 0.019], [0, 0.015]], { segs: 40, m, look: LOOKS.glass });
}

export function cookies(tray) {
  const { solid: b, rng } = tray;
  const cx = -0.09;
  const cz = 0.03;
  const p = new Batter(b.q);
  const top = plate(p, 0.34, { band: '#7fb2d4' });
  b.again(p, { m: place(cx, 0, cz) });
  milk(tray, { x: 0.335, z: -0.29, r: 0.08, h: 0.26 });
  const lay = (x, y, z, rx, ry, rz) => {
    tray.piece();
    cookie(b, { m: place(cx + x, top + y, cz + z, rx, ry, rz), seed: tray.pieces * 1.7, rng });
  };
  lay(-0.13, 0, 0.11, 0, 0.3, 0);
  lay(0.14, 0, 0.1, 0.02, 2, 0.02);
  lay(-0.02, 0.004, -0.14, 0.03, 4, -0.02);
  lay(0.015, 0.035, 0.05, 0.05, 1.2, 0.03);
  lay(-0.05, 0.068, 0.07, -0.06, 3.1, 0.05);
  lay(0.06, 0.07, -0.09, -0.42, 0.45, 0.1);
}

// ------------------------------------------------------------------ cakes

const SLICE = TAU / 8;
const CAKE = { R: 0.325, H: 0.205 };

// The flat side of a slice at angle phi: a strip of it from r0 to r1 out and
// y0 to y1 up, facing the way its angle grows (side 1) or the other (-1).
function cutStrip(b, m, phi, side, r0, r1, y0, y1, { u = 20, v = 4, push, ...rest }) {
  b.surface({
    u: b.n(u, 3),
    v: b.n(v, 2),
    flip: side > 0,
    at: (s, t) => {
      const r = lerp(r0, r1, s);
      return [Math.sin(phi) * r, lerp(y0, y1, t), Math.cos(phi) * r];
    },
    push,
    m,
    ...rest,
  });
}

// One slice of a layered cake: the icing round it, its two cut sides with
// each layer showing, and what is on top. spec: its `layers` from the bottom
// up, { h, cream } each in a colour (the last is the icing over it all).
function cakeSlice(b, m, i, spec) {
  const { R, H } = CAKE;
  const phi = i * SLICE;
  const seed = i + spec.seed;
  const coat = 0.012;
  const icing = ink(spec.icing);
  const deep = blend(spec.icing, spec.shadow, 0.35);
  // The icing, smoothed round with a knife, or combed into ridges: up its
  // side, over the edge and in to the middle.
  const rows = b.q > 0.7 ? (spec.comb ? 25 : 7) : 2;
  const outside = [
    [R - 0.002, 0],
    [R, 0.01],
    ...Array.from({ length: rows }, (_, k) => [R - (spec.comb && rows > 2 && k % 2 ? 0.0032 : 0), lerp(0.016, H - 0.03, k / (rows - 1))]),
    [R - 0.001, H - 0.016],
    [R - 0.006, H - 0.006],
    [R - 0.016, H - 0.0005],
    [R - 0.035, H + 0.0005],
    [R * 0.66, H],
    [R * 0.33, H + 0.001],
    [0, H],
  ];
  const wave = (x, y, z, up) => 0.0018 * (up ? noise(x * 12, 3, z * 12) : noise(x * 7, y * 26, z * 7));
  b.turned(outside, {
    segs: 9,
    from: phi,
    arc: SLICE,
    m,
    look: spec.icingLook ?? LOOKS.cream,
    push: (o) => wave(o.x, o.y, o.z, o.ny >= 0.6),
    shade: (v) => v.color.copy(icing).lerp(deep, 0.25 * Math.max(0, noise(v.x * 9, v.y * 30, v.z * 9))),
  });
  for (const side of [-1, 1]) {
    const a = side > 0 ? phi + SLICE : phi;
    let y = 0.002;
    for (const [k, layer] of spec.layers.entries()) {
      const y1 = y + layer.h;
      const c = ink(layer.color);
      const dark = blend(layer.color, spec.shadow, 0.3);
      cutStrip(b, m, a, side, 0, R - coat + 0.001, y - 0.001, y1 + 0.001, {
        u: layer.cream ? 12 : 18,
        v: layer.cream ? 3 : 5,
        look: layer.cream ? LOOKS.cream : { ...LOOKS.crumb, soft: 0.3 },
        push: layer.cream
          ? (o) => 0.003 * Math.sin(o.t * Math.PI) + 0.002 * noise(o.x * 20 + seed, o.y * 20, o.z * 20 + k)
          : (o) => 0.0042 * fbm(o.x * 46 + seed, o.y * 46, o.z * 46 + side, 3) - 0.0012,
        shade: (v) => {
          v.color.copy(c);
          if (!layer.cream) v.color.lerp(dark, 0.4 + 0.75 * fbm(v.x * 34, v.y * 34 + seed, v.z * 34, 3));
        },
      });
      if (layer.fruit) {
        // Fruit cut through with the cake, in the cream.
        const n = 4;
        for (let f = 0; f < n; f++) {
          const r = lerp(0.05, R - 0.055, (f + 0.25 + 0.5 * (0.5 + 0.5 * noise(f * 3.3, seed * 1.9, side + k))) / n);
          const rx = 0.03 + 0.006 * noise(f, seed, k);
          const ry = layer.h * 0.62;
          const edge = ink(layer.fruit);
          const heart = blend(layer.fruit, '#ffe3d6', 0.72);
          b.ball({
            r: [rx, ry, 0.0045],
            w: 12,
            h: 4,
            m: times(m, place(Math.sin(a) * r, y + layer.h / 2, Math.cos(a) * r, 0, a - Math.PI / 2, 0.25 * noise(f, 7, seed))),
            look: LOOKS.berry,
            shade: (v) => {
              const d = Math.hypot(v.x / rx, v.y / ry);
              v.color.copy(heart).lerp(edge, smooth(0.25, 0.95, d));
            },
          });
        }
      }
      y = y1;
    }
    // The icing cut through: down the outside and over the layers.
    b.surface({
      u: outside.length - 1,
      v: 1,
      flip: side < 0,
      at: (s, t) => {
        // (A hair inside its outside, so it never shows where slices meet.)
        const [r, h] = outside[Math.round(s * (outside.length - 1))];
        const up = r < R - 0.01;
        const out = wave(Math.sin(a) * r, h, Math.cos(a) * r, up) - 0.0006;
        const [q, g] = t ? [Math.max(0, up ? r : r + out), Math.max(0, up ? h + out : h)] : [Math.min(r, R - coat), Math.min(h, y)];
        return [Math.sin(a) * q, g, Math.cos(a) * q];
      },
      m,
      look: spec.icingLook ?? LOOKS.cream,
      color: icing,
    });
    spec.cut?.(b, m, a, side);
  }
  spec.dress(b, m, phi, seed);
}

// A shell of cream piped along x, its fat end at 0 and its tail at -len.
function piped(b, { m, r = 0.023, len = 0.056, color, look = LOOKS.cream }) {
  const fine = b.q > 0.7;
  const n = fine ? 10 : 4;
  const fat = (t) => (t < 0.22 ? lerp(0.78, 1, Math.sin((t / 0.22) * (Math.PI / 2))) : lerp(1, 0.2, smooth(0.22, 1.05, t)));
  b.tube(
    Array.from({ length: n + 1 }, (_, i) => [r * 0.3 - (len + r * 0.3) * (i / n), r * (0.84 - 0.56 * smooth(0.1, 1, i / n)), 0]),
    {
      r: (t, a) => r * fat(t) * (1 - 0.26 * (0.5 - 0.5 * Math.cos(a * 5))),
      sides: fine ? 15 : 5,
      caps: fine ? 2 : 1,
      m,
      look,
      color,
    },
  );
}

function layerCake(tray, spec, stand) {
  const { solid: b } = tray;
  const y = cakeStand(b, 0.405, { h: 0.115, ...stand });
  // A quarter of it has gone already, from the side that faces you (-z), a
  // little to your right.
  const m = place(0, y, 0, 0, Math.PI - 0.2, 0);
  for (let i = 0; i < 6; i++) {
    tray.piece();
    // The last two are the ones beside the gap, so it is they that go next.
    const at = [2, 3, 4, 5, 6, 7][[2, 3, 1, 4, 0, 5][i]];
    cakeSlice(b, m, at, spec);
  }
}

export function shortcake(tray) {
  const { rng } = tray;
  const sponge = { h: 0.044, color: '#e2b569' };
  const cream = { h: 0.03, color: '#ddd3c1', cream: true, fruit: '#cf1f35' };
  layerCake(
    tray,
    {
      seed: 1,
      icing: '#ded5c4',
      shadow: '#b98d5c',
      layers: [sponge, cream, sponge, cream, sponge],
      dress: (b, m, phi, seed) => {
        const { R, H } = CAKE;
        const at = (a, r, y = H) => times(m, place(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0));
        // A rosette with a berry on it, and half a one lying by it.
        swirl(b, { m: at(phi + SLICE / 2, R - 0.062), r: 0.03, h: 0.035, turns: 1.6, rope: 0.026, ridges: 6, color: '#ddd3c2' });
        strawberry(b, { m: times(at(phi + SLICE / 2, R - 0.062, H + 0.062), place(0, 0.008, 0, 0.12 * noise(seed, 1, 1), seed * 2, 0.12 * noise(seed, 5, 1), 0.088)), seed });
        strawberry(b, { m: times(at(phi + SLICE * 0.5, 0.115, H + 0.028), place(0, 0, 0, 1.25, 0, 0.2, 0.07)), seed: seed + 9, leaf: false });
        // Shells of cream piped round its foot, each tailing off under the next.
        for (let k = 0; k < 4; k++) piped(b, { m: at(phi + 0.165 + k * 0.183, R + 0.005, 0), color: '#ddd3c2' });
        strew(b, pearl(b), 4, rng, () => {
          const a = phi + SLICE * rng.next();
          const r = 0.03 + 0.13 * rng.next();
          return { p: [Math.sin(a) * r, H, Math.cos(a) * r], n: [0, 1, 0] };
        }, { m, colors: ['#d9b24f', '#e8e2d6'], up: 0.003, s: 1.1 });
      },
    },
    { color: '#ddd8d0', band: '#d9b24f' },
  );
}

export function chocolateCake(tray) {
  const { rng } = tray;
  const sponge = { h: 0.044, color: '#4b2512' };
  const mousse = { h: 0.03, color: '#8a5a3a', cream: true };
  const run = drips(5, 15, 0.17, 0.3);
  layerCake(
    tray,
    {
      seed: 21,
      icing: '#6a3c22',
      comb: true,
      shadow: '#1d0b04',
      icingLook: { ...LOOKS.cream, soft: 0.14, rough: 0.46, coat: 0.35 },
      layers: [sponge, mousse, sponge, { ...mousse, color: '#a8172f', fruit: null }, sponge],
      // The ganache cut through, on top.
      cut: (b, m, a, side) => cutStrip(b, m, a, side, 0, CAKE.R - 0.004, CAKE.H - 0.001, CAKE.H + 0.0063, { u: 3, v: 1, look: LOOKS.ganache, color: '#2c130a' }),
      dress: (b, m, phi, seed) => {
        const { R, H } = CAKE;
        const at = (a, r, y = H) => times(m, place(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0));
        // Ganache poured over it, down over its edge in tongues.
        b.surface({
          u: b.n(26, 6),
          v: b.n(14, 6),
          arc: SLICE,
          m,
          at: (s, t) => {
            const a = phi + s * SLICE;
            const down = 0.012 + 0.088 * run(a);
            // From its lowest edge up the side, over the corner and in to the middle.
            const wall = 0.45;
            if (t < wall) {
              const k = t / wall;
              const out = 0.0062 * Math.sqrt(clamp(1 - (1 - clamp(k * 5)) ** 2)) * (1 + 0.5 * Math.exp(-(((k - 0.16) / 0.12) ** 2)) * run(a));
              return [Math.sin(a) * (R - 0.001 + out), H - 0.012 - down * (1 - k), Math.cos(a) * (R - 0.001 + out)];
            }
            const k = (t - wall) / (1 - wall);
            const bend = Math.min(1, k / 0.3) * (Math.PI / 2);
            const r = k < 0.3 ? R - 0.016 + 0.021 * Math.cos(bend) : lerp(R - 0.016, 0, (k - 0.3) / 0.7);
            return [Math.sin(a) * r, H - 0.012 + 0.0185 * (k < 0.3 ? Math.sin(bend) : 1), Math.cos(a) * r];
          },
          look: LOOKS.ganache,
          color: '#2c130a',
        });
        const y = H + 0.006;
        swirl(b, { m: at(phi + SLICE / 2, R - 0.066, y), r: 0.032, h: 0.045, turns: 1.8, rope: 0.027, ridges: 7, color: '#5e331d', look: { ...LOOKS.cream, soft: 0.12, coat: 0.35 } });
        if (seed % 2) cherry(b, { m: at(phi + SLICE / 2, R - 0.066, y + 0.052), r: 0.03 });
        else raspberry(b, { m: at(phi + SLICE / 2, R - 0.066, y + 0.05), r: 0.034, seed });
        // Curls shaved off a bar, heaped in the middle.
        for (let k = 0; k < 7; k++) {
          const a = phi + SLICE * rng.next();
          const r = 0.03 + 0.14 * rng.next();
          curl(b, { m: times(at(a, r, y + 0.006 + 0.014 * rng.next()), place(0, 0, 0, (rng.next() - 0.5) * 0.7, rng.next() * TAU, (rng.next() - 0.5) * 0.5)), len: 0.03 + 0.03 * rng.next(), color: k % 4 === 0 ? '#dccbb0' : k % 2 ? '#4b2613' : '#6d3d22' });
        }
      },
    },
    { color: '#d9b9a8', band: '#8a4a34' },
  );
}

// A raspberry, r across, sitting at y = 0: little beads all over a cone.
export function raspberry(b, { m, r = 0.034, seed = 1, tint = '#b5162f' }) {
  const fine = b.q > 0.7;
  const c = ink(tint);
  const rows = fine ? 6 : 4;
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1);
    const rr = r * Math.cos(t * 1.32) ** 0.75;
    const n = Math.max(1, Math.round((TAU * rr) / (r * 0.52)));
    for (let k = 0; k < n; k++) {
      const a = ((k + (j % 2) * 0.5) / n) * TAU + seed;
      b.ball({
        r: r * 0.31,
        w: fine ? 9 : 5,
        h: fine ? 6 : 4,
        m: times(m, place(Math.sin(a) * rr * 0.78, r * (0.28 + 1.18 * t), Math.cos(a) * rr * 0.78)),
        look: { ...LOOKS.berry, soft: 0.68 },
        color: c,
      });
    }
  }
}

// A curl of chocolate shaved off a bar: a thin sheet rolled up.
export function curl(b, { m, len = 0.05, r = 0.009, color = '#4b2613' }) {
  b.surface({
    u: b.n(14, 6),
    v: 1,
    at: (s, t) => {
      const a = s * TAU * 1.35;
      const rr = r * (0.55 + 0.45 * s);
      return [(t - 0.5) * len, Math.sin(a) * rr, Math.cos(a) * rr];
    },
    m,
    look: LOOKS.chocolate,
    color,
  });
  b.surface({
    u: b.n(14, 6),
    v: 1,
    flip: true,
    at: (s, t) => {
      const a = s * TAU * 1.35;
      const rr = r * (0.55 + 0.45 * s) - 0.0012;
      return [(t - 0.5) * len, Math.sin(a) * rr, Math.cos(a) * rr];
    },
    m,
    look: LOOKS.chocolate,
    color,
  });
}

// --------------------------------------------------------------- pancakes

export function pancakes(tray) {
  const { solid: b, gel, rng } = tray;
  const top = plate(b, 0.42, { band: '#5f8fb8' });
  const H = 0.043;
  const N = 5;
  const R = (i, a) => 0.222 + 0.004 * noise(i * 3, 1, 1) + 0.006 * noise(Math.sin(a) * 1.4 + i * 5, Math.cos(a) * 1.4, i);
  const off = Array.from({ length: N }, (_, i) => [0.012 * noise(i * 2.7, 3, 0), 0.012 * noise(i * 2.7, 0, 9)]);
  const pale = ink('#e6bd77');
  const gold = ink('#c98639');
  const brown = ink('#8d4c19');
  const rim = (i, y) => Math.sqrt(clamp(1 - Math.abs((y / H) * 2 - 1) ** 2.6));
  const amber = '#7a4102';
  const syrup = { ...LOOKS.gummy, rough: 0.06, coat: 1, grain: 0, soft: 0.86 };
  for (let i = 0; i < N; i++) {
    tray.piece();
    const m = place(off[i][0], top + i * (H - 0.002), off[i][1]);
    b.surface({
      u: b.n(64, 16),
      v: b.n(22, 8),
      closeU: true,
      poles: [true, true],
      at: (s, t) => {
        // Under it, up its soft side and in over its top.
        const a = s * TAU;
        const r = R(i, a);
        if (t < 0.25) return [Math.sin(a) * r * (t / 0.25) * 0.86, 0, Math.cos(a) * r * (t / 0.25) * 0.86];
        if (t > 0.6) {
          const k = (1 - t) / 0.4;
          return [Math.sin(a) * r * k * 0.86, H + 0.002 * noise(Math.sin(a) * k * 2, i, Math.cos(a) * k * 2), Math.cos(a) * r * k * 0.86];
        }
        const h = ((t - 0.25) / 0.35) * Math.PI;
        return [Math.sin(a) * r * (0.86 + 0.14 * Math.sin(h) ** 0.8), (0.5 - 0.5 * Math.cos(h)) * H, Math.cos(a) * r * (0.86 + 0.14 * Math.sin(h) ** 0.8)];
      },
      m,
      look: { ...LOOKS.crumb, rough: 0.8, pores: 0.55, soft: 0.4 },
      shade: (v) => {
        // Browned on the pan above and below, pale and spongy round its side.
        const d = Math.hypot(v.x, v.z) / 0.222;
        const flat = Math.abs(v.ny);
        const face = smooth(0.35, 0.8, flat);
        const ringed = smooth(0.7, 0.86, d + 0.05 * noise(v.x * 16, i, v.z * 16));
        const lace = fbm(v.x * 20 + i * 4, i, v.z * 20, 3);
        v.color.copy(pale).lerp(gold, face * clamp(0.85 + 0.5 * lace)).lerp(brown, face * clamp(0.42 + 0.9 * lace + 0.35 * ringed * (1 - smooth(0.93, 1, d))));
        v.pores = lerp(0.75, 0.12, face);
        v.rough = lerp(0.85, 0.55, face);
        v.coat = 0.15 * face;
      },
    });
    // Syrup soaking into each, for when it is on top.
    if (i < N - 1) gel.surface({ u: b.n(36, 12), v: 2, closeU: true, poles: [false, true], at: (s, t) => { const a = s * TAU; const r = 0.12 * (1 + 0.3 * noise(Math.sin(a) * 1.6 + i, Math.cos(a) * 1.6, i)) * (1 - t); return [Math.sin(a) * r, H + 0.0015 + 0.001 * t, Math.cos(a) * r]; }, m, look: syrup, color: amber });
  }
  // Syrup poured over them all, down their sides in tongues, and butter
  // melting into it.
  const Y = top + N * (H - 0.002) + 0.002;
  const run = drips(14, 7, 0.3, 0.3);
  const side = (a, y) => {
    const i = Math.min(N - 1, Math.max(0, Math.floor((y - top) / (H - 0.002))));
    const h = y - top - i * (H - 0.002);
    return R(i, a) * (0.87 + 0.13 * rim(i, h)) + off[i][0] * Math.sin(a) + off[i][1] * Math.cos(a);
  };
  gel.surface({
    u: b.n(120, 24),
    v: b.n(30, 10),
    closeU: true,
    poles: [false, true],
    at: (s, t) => {
      const a = s * TAU;
      const pour = smooth(0, 0.6, run(a));
      const down = 0.19 * smooth(0.12, 1, run(a)) ** 1.3;
      const flat = lerp(0.158 + 0.016 * noise(Math.sin(a) * 1.7, 5, Math.cos(a) * 1.7), side(a, Y - 0.018) - 0.012, pour);
      const T = 0.0042;
      if (t < 0.5) {
        const k = t / 0.5;
        const y = Y - 0.012 - down * (1 - k);
        const lip = Math.sqrt(clamp(1 - (1 - clamp(k * 6)) ** 2));
        const r = lerp(flat, side(a, Math.max(top + 0.002, y)) + T * lip * (1 + 0.8 * Math.exp(-(((k - 0.14) / 0.1) ** 2))), pour);
        return [Math.sin(a) * r, lerp(Y - 0.001 + T * lip * k, y, pour), Math.cos(a) * r];
      }
      const k = (t - 0.5) / 0.5;
      const bend = Math.sin(Math.min(1, k / 0.25) * (Math.PI / 2));
      const r = k < 0.25 ? flat : flat * (1 - (k - 0.25) / 0.75);
      return [Math.sin(a) * r, lerp(lerp(Y - 0.001 + T * 0.5, Y - 0.012, pour), Y + T, bend), Math.cos(a) * r];
    },
    look: syrup,
    color: amber,
  });
  tray.piece();
  b.box(0.082, 0.03, 0.07, { r: 0.009, segs: 3, m: place(0.02, Y + 0.018, -0.03, 0.08, 0.5, -0.06), look: { ...LOOKS.cream, rough: 0.28, coat: 0.6, soft: 0.6 }, color: '#edc95f', bend: (p) => { p[0] *= 1 + 0.14 * smooth(0.01, -0.016, p[1]); p[2] *= 1 + 0.14 * smooth(0.01, -0.016, p[1]); } });
  const blue = ink('#2c3560');
  const dusk = ink('#5e6c9c');
  const blueberry = (x, y, z) => b.turned([[0, -1], [0.5, -0.86], [0.86, -0.5], [1, 0], [0.88, 0.48], [0.6, 0.78], [0.42, 0.86], [0.36, 0.95], [0.26, 0.8], [0, 0.72]], { segs: 18, m: place(x, y, z, rng.next() - 0.5, rng.next() * TAU, rng.next() - 0.5, 0.024), look: { ...LOOKS.berry, rough: 0.5, coat: 0.2, soft: 0.2 }, ripple: (a, t) => (t > 0.72 && t < 0.95 ? 0.18 * Math.cos(a * 5) : 0), shade: (v) => v.color.copy(blue).lerp(dusk, clamp(0.35 + 0.7 * noise(v.x * 1.6, v.y * 1.6 + x * 30, v.z * 1.6))) });
  strawberry(b, { m: place(-0.055, Y + 0.036, 0.055, 1.35, 0.8, 0.2, 0.088), seed: 4 });
  for (const [x, z] of [[-0.075, -0.035], [0.055, 0.06], [0.1, 0.02], [-0.02, -0.105]]) blueberry(x, Y + 0.022, z);
  raspberry(b, { m: place(0.02, Y + 0.003, 0.095, 0.2, 1, 0.1), r: 0.026, seed: 2 });
  tray.piece();
  // And more of them on the plate.
  strawberry(b, { m: place(-0.29, top + 0.044, -0.13, 1.3, 2.2, 0, 0.09), seed: 7 });
  for (const [x, z] of [[-0.22, -0.23], [-0.17, -0.27], [0.25, -0.2]]) blueberry(x, top + 0.024, z);
  raspberry(b, { m: place(0.19, top + 0.002, -0.25, 0, 2, 0), r: 0.028, seed: 5 });
}

// ------------------------------------------------------ gingerbread house

// Something cut out of rolled dough: how far a point is from it, given how far
// it is from its outline (flat(x, y)), `half` thick either side of z = 0, its
// edges rounded by r.
class Cutout {
  constructor(flat, half, r) {
    this.flat = flat;
    this.half = half;
    this.r = r;
  }

  at(x, y, z) {
    const a = this.flat(x, y) + this.r;
    const c = Math.abs(z) - this.half + this.r;
    return Math.min(Math.max(a, c), 0) + Math.hypot(Math.max(a, 0), Math.max(c, 0)) - this.r;
  }
}

const rod2 = (ax, ay, bx, by, r) => (x, y) => {
  const dx = bx - ax;
  const dy = by - ay;
  const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - ax - dx * k, y - ay - dy * k) - r;
};
const melt = (parts, k) => (x, y) => {
  let d = 9;
  for (const p of parts) {
    const e = p(x, y);
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
// A gingerbread man's outline, one tall, his feet at 0; and hers, in a skirt.
const MAN = melt([rod2(0, 0.79, 0, 0.8, 0.185), rod2(0, 0.52, 0, 0.4, 0.165), rod2(0.08, 0.55, 0.34, 0.5, 0.085), rod2(-0.08, 0.55, -0.34, 0.5, 0.085), rod2(0.08, 0.34, 0.17, 0.1, 0.1), rod2(-0.08, 0.34, -0.17, 0.1, 0.1)], 0.07);
const WOMAN = melt([rod2(0, 0.79, 0, 0.8, 0.185), rod2(0, 0.55, 0, 0.46, 0.13), rod2(0.06, 0.55, 0.32, 0.47, 0.08), rod2(-0.06, 0.55, -0.32, 0.47, 0.08), rod2(-0.15, 0.27, 0.15, 0.27, 0.1), rod2(0, 0.4, 0, 0.3, 0.17), rod2(0.09, 0.2, 0.1, 0.09, 0.088), rod2(-0.09, 0.2, -0.1, 0.09, 0.088)], 0.07);

const GINGER = '#a9632c';
// What gingerbread looks like: browner at its edges, and here and there on
// something small enough to show it (`patchy`).
const gingery = (seed = 0, color = GINGER, patchy = 0) => {
  const c = ink(color);
  const dark = blend(color, '#4d220a', 0.6);
  return (v) => v.color.copy(c).lerp(dark, clamp(0.18 + patchy * fbm(v.x * 9 + seed, v.y * 9, v.z * 9, 3) + (Math.abs(v.nz) < 0.6 ? 0.25 : 0)));
};
const BAKED = { ...LOOKS.crust, pores: 0.3, grain: 0.5 };
const ICING = '#d9d4cb';

function gingerPerson(b, { m, size = 0.19, her = false, seed = 1 }) {
  const half = 0.075;
  const flat = her ? WOMAN : MAN;
  b.skin(new Cutout(flat, half, 0.05), { lo: [-0.46, -0.03, -0.1], hi: [0.46, 1.02, 0.1], cell: 0.042, m: times(m, place(0, 0, 0, 0, 0, 0, size)), look: BAKED, shade: gingery(seed, GINGER, 0.6) });
  const on = times(m, place(0, 0, 0, 0, 0, 0, size));
  const line = (pts, r = 0.02, color = ICING) => b.tube(pts.map(([x, y]) => [x, y, -half - 0.004]), { r, sides: 5, caps: 2, m: on, look: LOOKS.icing, color });
  const dot = (x, y, r, color, look = LOOKS.candy) => b.ball({ r: [r, r, r * 0.6], w: 9, h: 6, m: times(on, place(x, y, -half - r * 0.2)), look, color });
  dot(0.065, 0.84, 0.026, '#23120a');
  dot(-0.065, 0.84, 0.026, '#23120a');
  line(Array.from({ length: 7 }, (_, i) => [0.085 * Math.sin((i / 6 - 0.5) * 2.4), 0.77 - 0.055 * Math.cos((i / 6 - 0.5) * 2.4)]), 0.014);
  dot(0.12, 0.775, 0.024, '#e2707e');
  dot(-0.12, 0.775, 0.024, '#e2707e');
  const zig = (ax, ay, bx, by, n, amp) => line(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const k = i % 2 ? amp : -amp; const l = Math.hypot(bx - ax, by - ay); return [lerp(ax, bx, t) - ((by - ay) / l) * k, lerp(ay, by, t) + ((bx - ax) / l) * k]; }), 0.015);
  if (her) {
    zig(-0.215, 0.235, 0.215, 0.235, 10, 0.02);
    dot(0, 0.52, 0.03, '#55b35c');
    dot(0, 0.42, 0.03, '#55b35c');
    // A bow in her hair.
    for (const k of [-1, 1]) b.ball({ r: [0.065, 0.05, 0.03], w: 9, h: 6, m: times(on, place(0.09 + k * 0.05, 0.965, -half * 0.6, 0, 0, k * 0.5)), look: LOOKS.icing, color: '#d94b6a' });
  } else {
    dot(0, 0.55, 0.032, '#d8333f');
    dot(0, 0.45, 0.032, '#d8333f');
    dot(0, 0.35, 0.032, '#d8333f');
    zig(0.095, 0.09, 0.25, 0.14, 4, 0.016);
    zig(-0.095, 0.09, -0.25, 0.14, 4, 0.016);
  }
  zig(0.31, 0.42, 0.35, 0.565, 4, 0.016);
  zig(-0.31, 0.42, -0.35, 0.565, 4, 0.016);
}

// A gumdrop, rolled in sugar, r across its foot.
export function gumdrop(b, { m, r = 0.022, color }) {
  b.turned([[0, 0], [r * 0.92, 0], [r, r * 0.12], [r * 0.93, r * 0.7], [r * 0.72, r * 1.22], [r * 0.4, r * 1.5], [0, r * 1.58]], { segs: 12, m, look: LOOKS.sugared, color });
}

// A candy cane along a curve through points, its stripes winding round it
// `twist` times: the colours of the `sides` strips of it, in turn.
export function stripes(b, points, { r = 0.012, twist = 6, m, colors = [RED, RED, RED, RED, WHITE, WHITE, RED, WHITE, WHITE, WHITE], look = LOOKS.candy }) {
  const fine = b.q > 0.7;
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const list = fine ? colors : colors.filter((_, i) => i % 2 === 0);
  // (Each ring of it turned on from the last by just one side, so it is as
  // round from any side as if it were not twisted.)
  const n = Math.round(twist * list.length);
  b.tube(curve.getSpacedPoints(n).map((p) => p.toArray()), { r, sides: list.length, twist, caps: 2, m, look, paint: (i) => list[i] });
}
const RED = '#c41b2b';
const WHITE = '#e2dcd2';

// Icing hanging off an edge: from edge(s) (a point, s 0 to 1 along it) down by
// hang(s), `thick` through towards `out` ([x, z]) and back.
function curtain(b, edge, hang, out, { thick = 0.006, n = 60, color = ICING } = {}) {
  b.surface({
    u: b.n(n, 14),
    v: b.n(8, 4),
    at: (s, t) => {
      const [x, y, z] = edge(s);
      const k = 1 - Math.abs(t * 2 - 1);
      const side = Math.cos(t * Math.PI) * thick * Math.sqrt(clamp(1 - k ** 4)) * (1 - 0.3 * k);
      return [x + out[0] * side, y - hang(s) * k ** 0.85, z + out[1] * side];
    },
    look: LOOKS.icing,
    color,
  });
}

export function gingerbreadHouse(tray) {
  const { solid: b, rng } = tray;
  const fine = b.q > 0.7;
  const some = (n) => (fine ? n : Math.ceil(n / 2.5));
  const Y = 0.022;
  const W = 0.4;
  const D = 0.4;
  const wall = 0.225;
  const peak = 0.42;
  const thick = 0.022;
  const tilt = Math.atan2(peak - wall, W / 2);
  // A board iced over like a field of snow, drifted up against the house.
  b.turned([[0, 0], [0.455, 0], [0.466, 0.004], [0.466, 0.012], [0.458, 0.016]], { segs: 48, least: 38, look: LOOKS.card, color: '#8c1f2d' });
  const drift = (x, z) => {
    const d = Math.max(Math.abs(x) - W / 2, Math.abs(z) - D / 2);
    return 0.012 * smooth(0.06, 0, Math.max(0, d)) + 0.004 * noise(x * 7, 1, z * 7);
  };
  b.surface({
    u: b.n(56, 16),
    v: b.n(14, 6),
    closeU: true,
    poles: [false, true],
    at: (s, t) => {
      const a = s * TAU;
      const r = 0.455 * (1 + 0.012 * noise(Math.sin(a) * 3, 2, Math.cos(a) * 3)) * Math.cos(t * (Math.PI / 2)) ** 0.8;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      return [x, 0.014 + 0.009 * smooth(0, 0.12, t) + (t > 0.1 ? drift(x, z) : 0), z];
    },
    look: { ...LOOKS.icing, sugar: 0.55, coat: 0.1 },
    color: ICING,
  });

  // ---- the house: its walls, with a door, windows and icing in every corner
  tray.piece();
  const front = [[-W / 2, 0], [W / 2, 0], [W / 2, wall], [0, peak], [-W / 2, wall]];
  const arch = (w, h, n = 8) => [[-w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [-Math.cos((i / n) * Math.PI) * (w / 2), h - w / 2 + Math.sin((i / n) * Math.PI) * (w / 2)]), [w / 2, 0]];
  const round = (r, y, n = 14) => Array.from({ length: n }, (_, i) => [Math.sin((-i / n) * TAU) * r, y + Math.cos((i / n) * TAU) * r]);
  const pane = { ...LOOKS.candy, soft: 0.95, rough: 0.2 };
  for (const z of [-1, 1]) {
    const m = place(0, Y, z * (D / 2 - thick / 2), 0, z > 0 ? 0 : Math.PI, 0);
    b.slab(front, thick, { bevel: 0.003, steps: 1, holes: [round(0.036, wall + 0.07)], m, look: BAKED, shade: gingery(z) });
    b.ball({ r: [0.037, 0.037, 0.004], w: 14, h: 6, m: times(m, place(0, wall + 0.07, 0)), look: pane, color: '#f0a92c' });
    ring(b, times(m, place(0, wall + 0.07, thick / 2)), 0.037);
  }
  for (const x of [-1, 1]) {
    const m = place(x * (W / 2 - thick / 2), Y, 0, 0, (x * Math.PI) / 2, 0);
    const d = D - thick * 2;
    b.slab([[-d / 2, 0], [d / 2, 0], [d / 2, wall], [-d / 2, wall]], thick, { bevel: 0.003, steps: 1, m, look: BAKED, shade: gingery(x + 5) });
    for (const k of [-1, 1]) shutters(b, times(m, place(k * 0.09, 0.075, thick / 2 + 0.002)), pane);
  }
  const door = place(0, Y, -D / 2 - 0.002, 0, Math.PI, 0);
  b.slab(arch(0.1, 0.155), 0.014, { bevel: 0.003, steps: 1, m: times(door, place(0, 0.004, 0.004)), look: BAKED, shade: gingery(9, '#7b3f1b') });
  piping(b, arch(0.108, 0.162, 12).map(([x, y]) => [x, y + 0.004, 0.006]), door, 0.0062);
  b.ball({ r: 0.0085, w: 9, h: 6, m: times(door, place(0.03, 0.075, 0.014)), look: LOOKS.candy, color: '#ffcf3a' });
  // A wreath of green icing on it, with berries.
  ring(b, times(door, place(0, 0.112, 0.012)), 0.017, '#3f8a45', 0.0055);
  for (let k = 0; k < 3; k++) b.ball({ r: 0.0042, w: 6, h: 5, m: times(door, place(Math.sin(k * 2.1) * 0.017, 0.112 + Math.cos(k * 2.1) * 0.017, 0.018)), look: LOOKS.candy, color: '#d8232f' });
  for (const k of [-1, 1]) shutters(b, times(door, place(k * 0.128, 0.085, 0.004)), pane, 0.8);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) piping(b, [[x * W / 2, Y + 0.004, (z * D) / 2], [x * W / 2, Y + wall, (z * D) / 2]], null, 0.0085, 12);
    // A candy cane on each side of the door.
    const cane = [];
    for (let i = 0; i <= 10; i++) cane.push([x * 0.076, Y + 0.13 * (i / 10), -D / 2 - 0.018]);
    for (let i = 1; i <= 8; i++) cane.push([x * (0.076 - 0.022 * (1 - Math.cos((i / 8) * 2.7))), Y + 0.13 + 0.022 * Math.sin((i / 8) * 2.7), -D / 2 - 0.018]);
    stripes(b, cane, { r: 0.0088, twist: 6 });
  }

  // ---- each side of its roof, iced, with candy in rows on it
  const long = Math.hypot(W / 2, peak - wall) + 0.052;
  const deep = D + 0.075;
  for (const x of [-1, 1]) {
    tray.piece();
    // Down the roof along -y from its ridge, z out of it.
    const m = times(place(0, Y + peak + 0.014, 0, 0, (x * Math.PI) / 2, 0), place(0, 0, 0, tilt - Math.PI / 2, 0, 0));
    b.slab([[-deep / 2, -long], [deep / 2, -long], [deep / 2, 0], [-deep / 2, 0]], thick, { bevel: 0.003, steps: 1, m, look: BAKED, shade: gingery(x * 3) });
    // Icing over all of it, and hanging off its edges.
    b.surface({
      u: b.n(36, 12),
      v: b.n(14, 5),
      at: (s, t) => {
        const px = (s - 0.5) * (deep + 0.012);
        const end = Math.min(s, 1 - s) * deep;
        const low = t * long;
        const lip = Math.sqrt(clamp(1 - (1 - clamp(end / 0.012)) ** 2)) * Math.sqrt(clamp(1 - (1 - clamp(low / 0.012)) ** 2));
        return [px, -long - 0.004 + low, thick / 2 + (0.001 + 0.0095 * lip) * (1 + 0.16 * noise(px * 14, t * 7, x))];
      },
      m,
      look: { ...LOOKS.icing, sugar: 0.2 },
      color: ICING,
    });
    const spot = (px, py, pz) => new THREE.Vector3(px, py, pz).applyMatrix4(m).toArray();
    const eave = drips(x + 7, 13, 0.3, 0.25);
    curtain(b, (s) => spot((s - 0.5) * (deep + 0.01), -long - 0.002, thick / 2 + 0.004), (s) => 0.014 + 0.034 * eave(s * TAU), [x, 0]);
    for (const z of [-1, 1]) {
      const rake = drips(x * 3 + z + 9, 10, 0.34, 0.2);
      curtain(b, (s) => spot((z * -x * (deep + 0.004)) / 2, -long * s, thick / 2 + 0.005), (s) => 0.012 + 0.024 * rake(s * TAU), [0, z], { n: 44, thick: 0.005 });
    }
    const COLORS = ['#e2354a', '#ff9d2b', '#ffd43a', '#4db95a', '#3f9fe6', '#a562d4'];
    const rows = 4;
    const per = some(8);
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < per - (j % 2); k++) {
        const px = ((k + 0.5 + (j % 2) * 0.5) / per - 0.5) * (deep - 0.03);
        const py = -long * ((j + 0.62) / (rows + 0.35));
        // (Not where the chimney stands.)
        if (x > 0 && Math.abs(px + 0.09) < 0.05 && j === 1) continue;
        b.ball({ r: [0.0165, 0.0165, 0.0085], w: 12, h: 7, m: times(m, place(px, py, thick / 2 + 0.013)), look: LOOKS.candy, color: COLORS[(k + j * 2 + (x > 0 ? 3 : 0)) % COLORS.length] });
      }
    }
    // Along the ridge, gumdrops, half of them on either side.
    if (x > 0) for (let k = 0; k < some(9); k++) gumdrop(b, { m: place(0, Y + peak + 0.03, ((k + 0.5) / some(9) - 0.5) * (deep - 0.02), 0, rng.next() * 6, 0), r: 0.02, color: ['#d92f45', '#3fa650', '#f0b429', '#dd6a9c'][k % 4] });
  }

  // ---- its chimney, snow on top
  tray.piece();
  b.box(0.062, 0.15, 0.062, { r: 0.004, segs: 1, m: place(0.115, Y + peak - 0.035, 0.09), look: BAKED, shade: gingery(4) });
  dollop(b, { m: place(0.115, Y + peak + 0.036, 0.09), r: 0.045, h: 0.028, wavy: 0.25, w: 24, rows: 8, seed: 3, look: LOOKS.icing, color: ICING });

  // ---- two fir trees of piped icing, and someone at home
  for (const [x, z, h] of [[0.335, -0.17, 0.235], [-0.345, -0.1, 0.2]]) {
    tray.piece();
    swirl(b, { m: place(x, Y - 0.004, z), r: 0.062, h, turns: 5.2, rope: 0.03, ridges: 6, color: '#4c8c4a', look: { ...LOOKS.icing, soft: 0.3 }, deep: 0.4 });
    strew(b, pearl(b), some(26), rng, () => {
      const a = rng.next() * TAU;
      const t = 0.08 + 0.82 * rng.next();
      const r = 0.085 * (1 - t) ** 0.85 + 0.006;
      return { p: [x + Math.sin(a) * r, Y + h * t + 0.016, z + Math.cos(a) * r], n: [Math.sin(a), 0.5, Math.cos(a)] };
    }, { colors: ['#e23a4c', '#ffd648', '#e9e4da', '#4aa3e4'], s: 1.5 });
    b.ball({ r: 0.013, w: 9, h: 7, m: place(x, Y + h + 0.026, z), look: LOOKS.candy, color: '#ffd12e' });
  }
  tray.piece();
  gingerPerson(b, { m: place(0.155, Y - 0.002, -0.335, 0.12, 0.25, 0), her: true, seed: 4 });
  tray.piece();
  gingerPerson(b, { m: place(-0.15, Y - 0.002, -0.345, 0.12, -0.25, 0), seed: 2 });
}

// Icing piped along points, in beads if it is told how many times to swell.
function piping(b, points, m, r = 0.006, beads = 0, color = ICING) {
  const fine = b.q > 0.7;
  const n = beads && fine ? beads * 4 : points.length > 2 ? 0 : 2;
  const pts = n ? Array.from({ length: n + 1 }, (_, i) => points[0].map((v, k) => lerp(v, points.at(-1)[k], i / n))) : points;
  b.tube(pts, { r: beads && fine ? (t) => r * (0.72 + 0.4 * Math.abs(Math.sin(t * beads * Math.PI))) : r, sides: fine ? 7 : 4, caps: 2, ...(m && { m }), look: LOOKS.icing, color });
}

// A ring of icing round a hole.
function ring(b, m, r, color = ICING, thick = 0.006) {
  const n = b.q > 0.7 ? 20 : 8;
  b.tube(Array.from({ length: n }, (_, i) => [Math.sin((i / n) * TAU) * r, Math.cos((i / n) * TAU) * r, 0]), { r: thick, sides: b.q > 0.7 ? 6 : 4, closed: true, m, look: LOOKS.icing, color });
}

// A little window: a pane of yellow sugar with icing round it and across it,
// and snow on its sill.
function shutters(b, m, pane, k = 1) {
  const w = 0.03 * k;
  const h = 0.036 * k;
  b.box(w * 2, h * 2, 0.006, { r: 0.002, segs: 1, m: times(m, place(0, h, 0)), look: pane, color: '#f0a92c' });
  const z = 0.004;
  piping(b, [[-w, 0, z], [w, 0, z]], m, 0.0068);
  piping(b, [[-w, h * 2, z], [w, h * 2, z]], m, 0.0055);
  piping(b, [[-w, 0, z], [-w, h * 2, z]], m, 0.0055);
  piping(b, [[w, 0, z], [w, h * 2, z]], m, 0.0055);
  piping(b, [[0, 0, z], [0, h * 2, z]], m, 0.003);
  piping(b, [[-w, h, z], [w, h, z]], m, 0.003);
}
