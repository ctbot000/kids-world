// The candy (shared/sweets.js): a box of chocolates, swirly lollipops, a jar
// of jelly beans, gummy bears, tanghulu (fruit in a shell of sugar on sticks)
// and candy canes. Each takes a tray to mix itself into, as in bakery.js.
import * as THREE from '../../../vendor/three.module.js';
import { Blob, Cone, Sculpture } from '../dog-sculpt.js';
import { curl, stripes } from './bakery.js';
import { Batter, blend, clamp, fbm, heap, ink, lerp, LOOKS, noise, place, smooth, standing, TAU, times } from './batter.js';
import { board, plate, strawberry, strew, swirl } from './tableware.js';

// ----------------------------------------------------- a box of chocolates

// The pleated paper cup a chocolate sits in, r across and h high.
function paperCup(b, { m, r = 0.066, h = 0.03, color = '#3a2016', pale = '#6b4530', gold = false }) {
  const fine = b.q > 0.7;
  const N = 26;
  const fold = (s) => Math.abs(((s * N) % 1) * 2 - 1);
  const c1 = ink(color);
  const c2 = ink(pale);
  for (const inside of [false, true]) {
    b.surface({
      u: fine ? N * 3 : 16,
      v: 1,
      closeU: true,
      flip: inside,
      at: (s, t) => {
        const a = s * TAU;
        const rr = r * (0.84 + 0.2 * t) * (fine ? 1 + 0.07 * (fold(s) - 0.5) : 1) - (inside ? 0.0015 : 0);
        return [Math.sin(a) * rr, t * h, Math.cos(a) * rr];
      },
      m,
      look: gold ? LOOKS.foil : LOOKS.paper,
      shade: (v) => v.color.copy(c1).lerp(c2, fine ? fold(v.s) : 0.4),
    });
  }
}

const MILK = '#6f3d1f';
const DARK = '#34170c';
const WHITE = '#dccbaa';
const RUBY = '#c0566f';

// Lines of another chocolate run across the top of one: over the dome or flat
// top that is high(x, z) there (null off its edge).
function lines(b, m, high, color, { n = 5, turn = 0.6, r = 0.0028, span = 0.055 } = {}) {
  for (let k = 0; k < n; k++) {
    const off = ((k + 0.5) / n - 0.5) * span * 2;
    const run = [];
    const steps = b.n(12, 5);
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps - 0.5) * span * 2;
      const x = u * Math.cos(turn) - off * Math.sin(turn);
      const z = u * Math.sin(turn) + off * Math.cos(turn);
      const y = high(x, z);
      if (y !== null) run.push([x, y + r * 0.3, z]);
    }
    if (run.length > 2) b.tube(run, { r, sides: b.q > 0.7 ? 5 : 3, caps: 1, m, look: LOOKS.chocolate, color });
  }
}

const domeAt = (r, h) => (x, z) => {
  const d = Math.hypot(x, z) / r;
  return d < 0.94 ? h * Math.sqrt(1 - d ** 2.6) : null;
};
function dome(b, { m, r = 0.055, h = 0.046, color, look = LOOKS.chocolate, ripple = null, shade = null, segs = 28 }) {
  b.turned([[0, 0], ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [i === 8 ? 0 : r * Math.cos(a) ** 0.72, h * Math.sin(a)]; })], { segs, m, look, color, ripple, shade });
}

// Each of the twelve: its base at y = 0 of m.
const CHOCOLATES = [
  // A milk chocolate dome with dark lines over it.
  (b, m) => {
    dome(b, { m, color: MILK });
    lines(b, m, domeAt(0.055, 0.046), DARK, { n: 6 });
  },
  // Dark, square, with white lines across.
  (b, m) => {
    b.box(0.098, 0.042, 0.098, { r: 0.011, segs: 3, m: times(m, place(0, 0.021, 0)), look: LOOKS.chocolate, color: DARK });
    lines(b, m, (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 0.043 ? 0.042 : null), WHITE, { n: 5, turn: 0.8 });
  },
  // A ruby heart.
  (b, m) => {
    b.surface({
      u: b.n(44, 14),
      v: b.n(9, 4),
      closeU: true,
      flip: true,
      poles: [false, true],
      at: (s, t) => {
        const a = s * TAU;
        const x = 0.0037 * 16 * Math.sin(a) ** 3;
        const z = -0.0037 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 1.5);
        const k = Math.cos(t * (Math.PI / 2)) ** 0.62;
        return [x * k, 0.044 * Math.sin(t * (Math.PI / 2)) ** 0.9, z * k];
      },
      m,
      look: LOOKS.chocolate,
      color: RUBY,
    });
  },
  // A truffle rolled in cocoa.
  (b, m) => {
    const c = ink('#5a3219');
    const d = ink('#2c140a');
    b.ball({ r: 0.05, w: 24, h: 16, m: times(m, place(0, 0.045, 0)), push: (o) => 0.004 * fbm(o.x * 34, o.y * 34, o.z * 34, 3), look: LOOKS.cocoa, shade: (v) => v.color.copy(c).lerp(d, 0.5 + 0.8 * fbm(v.x * 50, v.y * 50, v.z * 50, 2)) });
  },
  // White, with a swirl of dark on it.
  (b, m) => {
    dome(b, { m, color: WHITE, look: { ...LOOKS.chocolate, soft: 0.35 } });
    const high = domeAt(0.055, 0.046);
    const n = b.n(56, 16);
    b.tube(Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const a = t * TAU * 2.6; const r = 0.047 * (1 - t) + 0.002; const x = Math.sin(a) * r; const z = Math.cos(a) * r; return [x, high(x, z) + 0.001, z]; }), { r: 0.0031, sides: 5, caps: 1, m, look: LOOKS.chocolate, color: DARK });
  },
  // An almond on a bar.
  (b, m) => {
    b.box(0.108, 0.034, 0.07, { r: 0.011, segs: 3, m: times(m, place(0, 0.017, 0, 0, 0.5, 0)), look: LOOKS.chocolate, color: MILK });
    const c = ink('#b87a42');
    const d = ink('#7d4a22');
    b.ball({ r: 1, w: 18, h: 14, m: times(m, place(0, 0.042, 0, 0, 0.5 + Math.PI / 2, Math.PI / 2, 0.019, 0.037, 0.011)), push: (o) => -0.22 * o.y * (Math.abs(o.x) + Math.abs(o.z)) * 0.6, look: { ...LOOKS.crust, rough: 0.5, pores: 0, coat: 0.15 }, shade: (v) => v.color.copy(c).lerp(d, 0.45 + 0.45 * Math.sin(Math.atan2(v.x, v.z) * 9 + noise(v.x * 3, v.y * 2, v.z * 3))) });
  },
  // A fluted shell of milk and white marbled together.
  (b, m) => {
    const a = ink(MILK);
    const c = ink(WHITE);
    dome(b, { m, r: 0.057, h: 0.044, segs: 60, ripple: (g, t) => 0.075 * Math.cos(g * 10) * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.5, look: { ...LOOKS.chocolate, soft: 0.2 }, shade: (v) => v.color.copy(a).lerp(c, smooth(-0.15, 0.25, noise(v.x * 26, v.y * 26, v.z * 26 + 0.6 * Math.sin(v.x * 40)))) });
  },
  // Gold foil round a hazelnut one, in a gold cup.
  (b, m) => {
    b.ball({ r: 0.05, w: 26, h: 18, m: times(m, place(0, 0.047, 0)), push: (o) => 0.0045 * Math.abs(noise(o.x * 34, o.y * 34, o.z * 34)) + 0.002 * noise(o.x * 90, o.y * 90, o.z * 90), look: LOOKS.foil, color: '#d6a23c' });
    b.turned([[0, 0.0985], [0.017, 0.0975], [0.019, 0.096]].reverse(), { segs: 16, m, look: LOOKS.paper, color: '#e6dcc8' });
  },
  // Dark, with chopped pistachios.
  (b, m, rng) => {
    dome(b, { m, color: DARK, look: LOOKS.ganache });
    const high = domeAt(0.055, 0.046);
    const bit = new Batter(b.q);
    bit.box(0.009, 0.006, 0.007, { r: 0.002, segs: 1, look: LOOKS.crust });
    strew(b, bit, b.q > 0.7 ? 34 : 12, rng, () => {
      const a = rng.next() * TAU;
      const r = 0.034 * Math.sqrt(rng.next());
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      return { p: [x, high(x, z), z], n: [x * 14, 1, z * 14] };
    }, { m, colors: ['#8fae4a', '#a9c266', '#6f8d35', '#c3ca86'], up: 0.001 });
  },
  // Caramel, with flakes of salt.
  (b, m, rng) => {
    b.box(0.092, 0.046, 0.092, { r: 0.013, segs: 3, m: times(m, place(0, 0.023, 0, 0, 0.35, 0)), look: { ...LOOKS.candy, soft: 0.72, rough: 0.2 }, color: '#b8651f' });
    const flake = new Batter(b.q);
    flake.box(0.006, 0.004, 0.006, { r: 0.001, segs: 1, look: LOOKS.candy });
    strew(b, flake, b.q > 0.7 ? 14 : 6, rng, () => ({ p: [(rng.next() - 0.5) * 0.06, 0.0465, (rng.next() - 0.5) * 0.06], n: [0.2 * rng.next(), 1, 0.2 * rng.next()] }), { m, colors: ['#e9e6df'], up: 0.001 });
  },
  // A rosette of ruby chocolate cream on a dark coin.
  (b, m) => {
    dome(b, { m, r: 0.055, h: 0.018, color: DARK });
    swirl(b, { m: times(m, place(0, 0.01, 0)), r: 0.026, h: 0.042, turns: 2, rope: 0.021, ridges: 6, color: '#b9657c', look: { ...LOOKS.chocolate, soft: 0.3, rough: 0.42 } });
  },
  // A drum of milk chocolate with a curl of white on it.
  (b, m) => {
    b.turned([[0, 0], [0.046, 0], [0.05, 0.004], [0.049, 0.034], [0.045, 0.039], [0.038, 0.0395], [0.036, 0.0365], [0, 0.0365]], { segs: 30, m, look: LOOKS.chocolate, color: MILK });
    curl(b, { m: times(m, place(0, 0.044, 0, 0, 0.7, 0)), len: 0.052, r: 0.011, color: WHITE });
  },
];

export function chocolates(tray) {
  const { solid: b, rng } = tray;
  const W = 0.86;
  const D = 0.54;
  const H = 0.062;
  const zc = -0.085;
  const card = '#7c1026';
  const gold = '#d1a247';
  const t = 0.013;
  // The box: its floor and four sides, gold along the top.
  b.box(W, 0.012, D, { r: 0.004, segs: 1, m: place(0, 0.006, zc), look: LOOKS.card, color: card });
  for (const [x, z, w, d] of [[0, -D / 2 + t / 2, W, t], [0, D / 2 - t / 2, W, t], [-W / 2 + t / 2, 0, t, D], [W / 2 - t / 2, 0, t, D]]) {
    b.box(w, H, d, { r: 0.004, segs: 1, m: place(x, H / 2, z + zc), look: LOOKS.card, color: card });
    b.box(w - 0.001, 0.004, d - 0.001, { r: 0.0015, segs: 1, m: place(x, H + 0.001, z + zc), look: LOOKS.gold, color: gold });
  }
  // What they lie in, with a wall between one and the next.
  b.box(W - t * 2, 0.004, D - t * 2, { r: 0.001, segs: 1, m: place(0, 0.0135, zc), look: LOOKS.gold, color: '#b98a3c' });
  const xs = [-0.312, -0.104, 0.104, 0.312];
  const zs = [-0.17, 0, 0.17];
  for (const x of [-0.208, 0, 0.208]) b.box(0.004, 0.034, D - t * 2, { r: 0.001, segs: 1, m: place(x, 0.031, zc), look: LOOKS.card, color: '#cdb58a' });
  for (const z of [-0.085, 0.085]) b.box(W - t * 2, 0.034, 0.004, { r: 0.001, segs: 1, m: place(0, 0.031, zc + z), look: LOOKS.card, color: '#cdb58a' });
  // Its lid, open at the back, lined with cream satin and a gold heart.
  const lid = times(place(0, H + 0.002, zc + D / 2 + 0.004, 0.2, 0, 0), place(0, D * 0.47, 0));
  const Lh = D * 0.94;
  b.box(W, Lh, 0.012, { r: 0.004, segs: 1, m: times(lid, place(0, 0, 0.012)), look: LOOKS.card, color: card });
  for (const [x, y, w, h] of [[0, Lh / 2 - 0.006, W, 0.012], [0, -Lh / 2 + 0.006, W, 0.012], [-W / 2 + 0.006, 0, 0.012, Lh], [W / 2 - 0.006, 0, 0.012, Lh]]) {
    b.box(w, h, 0.034, { r: 0.004, segs: 1, m: times(lid, place(x, y, -0.005)), look: LOOKS.card, color: card });
    b.box(w, h, 0.004, { r: 0.0015, segs: 1, m: times(lid, place(x, y, -0.0225)), look: LOOKS.gold, color: gold });
  }
  b.surface({
    u: b.n(26, 8),
    v: b.n(16, 6),
    flip: true,
    at: (s, u) => {
      const e = Math.min(s, 1 - s, u, 1 - u);
      const x = (s - 0.5) * (W - 0.028);
      const y = (u - 0.5) * (Lh - 0.028);
      // Quilted: puffed up between its stitches.
      const q = Math.abs(Math.sin((x + y) * 26) * Math.sin((x - y) * 26));
      return [x, y, 0.004 - 0.013 * smooth(0, 0.08, e) * (0.45 + 0.55 * q ** 0.5)];
    },
    m: lid,
    look: { ...LOOKS.paper, rough: 0.42, coat: 0.25 },
    color: '#dcc8a0',
  });
  const heart = Array.from({ length: b.n(44, 16) }, (_, i, l = b.n(44, 16)) => {
    const a = (i / l) * TAU;
    return [0.0072 * 16 * Math.sin(a) ** 3, 0.0072 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), -0.013];
  });
  b.tube(heart, { r: 0.0052, sides: b.q > 0.7 ? 7 : 4, closed: true, m: lid, look: LOOKS.gold, color: gold });
  // The chocolates, each in its paper cup.
  let k = 0;
  for (const z of [zs[2], zs[1], zs[0]]) {
    for (const x of xs) {
      tray.piece();
      const m = place(x, 0.0165, z + zc, 0, 0, 0);
      const i = (k * 5) % 12;
      const golden = i === 7;
      paperCup(b, { m, r: 0.071, h: 0.03, ...(golden && { color: '#c08c2c', pale: '#e8c266', gold: true }) });
      CHOCOLATES[i](b, times(m, place(0, 0.004, 0, 0, i === 2 ? 0 : (rng.next() - 0.5) * 0.5, 0, 1.12)), rng);
      k++;
    }
  }
}

// ------------------------------------------------------- swirly lollipops

// A lollipop: a rope of twisted colours wound up flat round its middle, facing
// z, on a stick down from it. r: how far across the swirl.
function lollipop(b, { m, r = 0.125, stick = 0.34, colors, twist = 13 }) {
  const fine = b.q > 0.7;
  const rope = 0.0168;
  const turns = r / (rope * 1.86);
  // (Each ring of the rope turned on from the last by one side of it.)
  const sides = fine ? 10 : 5;
  const n = twist * sides;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (0.3 / turns + (1 - 0.3 / turns) * (i / n)) ** 0.62;
    const a = t * turns * TAU;
    const rr = t * (r - rope);
    pts.push([Math.sin(a) * rr, Math.cos(a) * rr, 0]);
  }
  const list = Array.from({ length: sides }, (_, i) => colors[Math.floor((i / sides) * colors.length)]);
  // (Lit from one end of the rope to the other as one piece of boiled sugar.)
  b.tube(pts, { r: (t) => rope * (t > 0.985 ? 1 - (t - 0.985) * 24 : 1), sides, twist, caps: 2, m, look: { ...LOOKS.candy, soft: 0.5 }, paint: (i) => list[i] });
  b.ball({ r: [rope * 1.1, rope * 1.1, rope * 0.8], w: 10, h: 7, m, look: LOOKS.candy, color: list[0] });
  b.tube([[0, -r * 0.55, 0], [0, -r - stick * 0.5, 0], [0, -r - stick, 0]], { r: 0.0088, sides: fine ? 9 : 5, caps: 1, m, look: LOOKS.paper, color: '#d9d3c8' });
}

export function lollipops(tray) {
  const { solid: b, rng } = tray;
  const fine = b.q > 0.7;
  // A little pail of sugar pearls to stand them in.
  const H = 0.2;
  const R = (y) => 0.135 + 0.032 * (y / H);
  const c1 = ink('#d9d2c6');
  b.turned([[0, 0], [R(0) - 0.004, 0], [R(0), 0.004], [R(0.03), 0.03], [R(H - 0.02), H - 0.02], [R(H) + 0.005, H - 0.01], [R(H) + 0.0055, H - 0.003], [R(H), H], [R(H) - 0.007, H - 0.004], [R(H) - 0.01, H * 0.6]], { segs: 48, look: LOOKS.china, color: c1 });
  // Bands of colour round it.
  for (const [y, h, c] of [[0.055, 0.02, '#e0637f'], [0.088, 0.008, '#e9b83f'], [0.112, 0.02, '#4fa9c9']]) b.turned([[R(y), y], [R(y) + 0.0012, y + 0.001], [R(y + h) + 0.0012, y + h - 0.001], [R(y + h), y + h]], { segs: 48, look: LOOKS.china, color: c });
  const COLORS = ['#e8637f', '#f0b642', '#5cb8d8', '#8fce6b', '#b98ad8', '#e4ded2'];
  for (const [x, y, z] of heap(fine ? 90 : 30, fine ? 0.0135 : 0.021, R(H * 0.8) - 0.012, rng, { tries: 5 })) b.ball({ r: fine ? 0.0135 : 0.021, w: 8, h: 6, m: place(x, H * 0.78 + y * 0.6, z), look: LOOKS.candy, color: COLORS[Math.floor(rng.next() * 6)] });
  b.turned([[R(H * 0.8) - 0.01, H * 0.79], [0, H * 0.8]], { segs: 24, look: LOOKS.candy, color: '#8a6f78' });
  const POPS = [
    { colors: ['#e23a55', '#e23a55', '#e6dfd3', '#f3a13a', '#f3a13a', '#e6dfd3'] },
    { colors: ['#3f9fe0', '#3f9fe0', '#e6dfd3', '#5cc06a', '#5cc06a', '#e6dfd3'] },
    { colors: ['#9a5fd0', '#9a5fd0', '#f2a4c6', '#e6dfd3', '#f2a4c6'] },
    { colors: ['#e23a55', '#f58f2e', '#f6cf3c', '#58b95f', '#3f93dc', '#8f5bc9'] },
    { colors: ['#ee6fa5', '#ee6fa5', '#e6dfd3', '#f8d04a', '#e6dfd3'] },
  ];
  const lean = [[-0.36, 0.08], [0.36, 0.1], [-0.13, 0.42], [0.2, 0.36], [0.02, -0.14]];
  POPS.forEach((p, i) => {
    tray.piece();
    const [x, z] = lean[i];
    const far = i === 4 ? 0.42 : 0.4;
    const up = new THREE.Vector3(x, 1, z).normalize();
    const m = times(standing(x * 0.09, H * 0.72, z * 0.09, up.toArray()), place(0, far, 0, 0, Math.PI + x * 0.9, 0));
    lollipop(b, { m, r: i === 3 ? 0.142 : 0.128, stick: far - 0.13, ...p });
  });
}

// ----------------------------------------------------- a jar of jelly beans

const BEAN_COLORS = ['#d92b3e', '#f08a24', '#f5cb33', '#57b04b', '#3b8fd9', '#8a55c4', '#ea6fa3', '#e3dccf', '#4a2616', '#a7d15a'];

// One jelly bean, along x.
function bean(b) {
  b.ball({
    r: 1,
    w: 10,
    h: 7,
    m: place(0, 0, 0, 0, 0, Math.PI / 2, 0.0205, 0.0335, 0.0205),
    // Bent a little, as a bean is.
    push: (o) => 0.32 * (0.5 - o.y * o.y) * (o.x > 0 ? 0.55 : -0.55) * Math.abs(o.x),
    look: { ...LOOKS.candy, soft: 0.55 },
  });
}

export function candyJar(tray) {
  const { solid: b, clear: g, rng } = tray;
  const fine = b.q > 0.7;
  const R = 0.27;
  const H = 0.46;
  const thick = 0.009;
  // The glass: a round-shouldered jar with a rolled lip.
  const wide = (y) => R * (1 - 0.32 * smooth(0.3, 0.44, y)) * (0.93 + 0.07 * smooth(0, 0.06, y));
  const outer = [[0, 0.002], [R * 0.86, 0.002], [R * 0.92, 0.008], ...[0.03, 0.06, 0.12, 0.2, 0.28, 0.32, 0.35, 0.38, 0.41, 0.435].map((y) => [wide(y), y]), [wide(H) + 0.004, 0.447], [wide(H) + 0.012, 0.453], [wide(H) + 0.012, 0.46], [wide(H) + 0.002, H + 0.004]];
  const inner = [[wide(H) - thick, H], ...[0.41, 0.38, 0.35, 0.32, 0.28, 0.2, 0.12, 0.06, 0.035].map((y) => [wide(y) - thick, y]), [R * 0.82, 0.02], [0, 0.02]];
  g.turned([...outer, ...inner], { segs: 56, least: 32, look: LOOKS.glass });
  // A china lid with a round knob, pink as a sweet.
  const L = wide(H) + 0.016;
  b.turned([[0, H + 0.002], [L - 0.004, H + 0.002], [L, H + 0.006], [L, H + 0.016], [L - 0.006, H + 0.022], [L * 0.86, H + 0.032], [L * 0.6, H + 0.05], [L * 0.28, H + 0.062], [0.026, H + 0.067], [0.02, H + 0.074], [0.024, H + 0.083], [0.036, H + 0.096], [0.038, H + 0.108], [0.03, H + 0.122], [0.015, H + 0.13], [0, H + 0.132]], { segs: 48, least: 36, look: LOOKS.china, color: '#d9788f' });

  const one = new Batter(b.q);
  bean(one);
  const lay = (x, y, z) => b.again(one, { m: place(x, y, z, rng.next() * TAU, rng.next() * TAU, (rng.next() - 0.5) * 1.6, 1), color: BEAN_COLORS[Math.floor(rng.next() * BEAN_COLORS.length)] });
  // Beans against the glass and heaped on top, round a heart of shadow; a
  // third of them to a handful.
  const levels = [[0.032, 0.125], [0.125, 0.215], [0.215, 0.305]];
  const step = fine ? 0.038 : 0.05;
  for (const [from, to] of levels) {
    tray.piece();
    b.turned([[0, from], [wide(from) * 0.8, from], [wide(to) * 0.8, to - 0.02], [0, to - 0.012]], { segs: 20, look: LOOKS.gummy, color: '#5d2a34' });
    for (let y = from; y < to - 0.006; y += step) {
      const rr = wide(y) - thick - 0.025;
      const n = Math.floor((TAU * rr) / (step * 1.42));
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.4 * rng.next()) / n) * TAU + y * 40;
        lay(Math.sin(a) * rr, y + 0.006 * (rng.next() - 0.5), Math.cos(a) * rr);
      }
    }
    // The top of them, uneven.
    const top = wide(to) - thick - 0.03;
    const n = fine ? 42 : 24;
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996;
      const d = Math.sqrt((k + 0.5) / n) * top;
      lay(Math.sin(a) * d, to - 0.008 + 0.018 * (1 - d / top) + 0.008 * noise(k, to * 9, 2), Math.cos(a) * d);
    }
  }
  // Three sweets in twists of paper at its foot.
  const wraps = [[-0.3, -0.33, 0.5, '#d8374f', '#e6dfd2'], [0.06, -0.39, -0.25, '#3f97d6', '#e6dfd2'], [0.34, -0.27, 0.9, '#efb62f', '#e6dfd2']];
  for (const [x, z, turn, c1, c2] of wraps) {
    tray.piece();
    wrapped(b, { m: place(x, 0.043, z, 0, turn, 0), colors: [c1, c2] });
  }
}

// A boiled sweet in a twist of shiny striped paper, along x, r across.
export function wrapped(b, { m, r = 0.034, colors }) {
  const fine = b.q > 0.7;
  const n = fine ? 24 : 10;
  const L = 0.036;
  const rows = [[-L - 0.052, 1.02], [-L - 0.03, 0.62], [-L - 0.012, 0.24], [-L, 0.3], [-L * 0.82, 0.78], [-L * 0.45, 0.98], [0, 1.03], [L * 0.45, 0.98], [L * 0.82, 0.78], [L, 0.3], [L + 0.012, 0.24], [L + 0.03, 0.62], [L + 0.052, 1.02]];
  const list = colors.map(ink);
  for (const flip of [false, true]) {
    b.surface({
      u: n,
      v: rows.length - 1,
      closeU: true,
      flip: !flip,
      at: (s, t) => {
        const j = Math.round(t * (rows.length - 1));
        const [x, k] = rows[j];
        const a = s * TAU + 0.25 * noise(x * 30, 3, 3);
        // Its twisted ends are pleated.
        const end = Math.abs(x) > L ? smooth(L, L + 0.04, Math.abs(x)) : 0;
        const rr = r * k * (1 + end * 0.42 * Math.cos(a * 6) + 0.03 * noise(x * 60, Math.sin(a) * 3, Math.cos(a) * 3)) - (flip ? 0.0012 : 0);
        return [x + end * 0.008 * Math.cos(a * 6 + 1), Math.sin(a) * rr, Math.cos(a) * rr];
      },
      m,
      look: { ...LOOKS.foil, metal: 0.25, rough: 0.22, coat: 0.9, grain: 0.25 },
      paint: (i) => list[Math.floor((i / n) * 8) % 2],
    });
  }
}

// ------------------------------------------------------------ gummy bears

// A bear, one tall, his feet at 0 and his face to -z: sat up with his paws on
// his tummy.
const BEAR = new Sculpture([
  new Blob([0, 0.34, 0], [0.245, 0.3, 0.2], { k: 0.05 }),
  new Blob([0, 0.33, -0.12], [0.16, 0.17, 0.12], { k: 0.06 }),
  new Blob([0, 0.745, -0.01], [0.215, 0.195, 0.18], { k: 0.045 }),
  new Blob([0, 0.69, -0.17], [0.1, 0.075, 0.08], { k: 0.03 }),
  new Blob([0, 0.725, -0.245], [0.034, 0.026, 0.022], { k: 0.012 }),
  new Blob([0.165, 0.915, 0.01], [0.09, 0.09, 0.062], { k: 0.025 }),
  new Blob([-0.165, 0.915, 0.01], [0.09, 0.09, 0.062], { k: 0.025 }),
  new Cone([0.215, 0.5, -0.05], [0.12, 0.42, -0.225], 0.08, 0.07, { k: 0.025 }),
  new Cone([-0.215, 0.5, -0.05], [-0.12, 0.42, -0.225], 0.08, 0.07, { k: 0.025 }),
  new Cone([0.15, 0.12, -0.03], [0.175, 0.1, -0.235], 0.11, 0.098, { k: 0.03 }),
  new Cone([-0.15, 0.12, -0.03], [-0.175, 0.1, -0.235], 0.11, 0.098, { k: 0.03 }),
  new Blob([0.09, 0.79, -0.185], [0.028, 0.03, 0.035], { k: 0.012, cut: true }),
  new Blob([-0.09, 0.79, -0.185], [0.028, 0.03, 0.035], { k: 0.012, cut: true }),
  new Blob([0.17, 0.92, -0.06], [0.045, 0.045, 0.035], { k: 0.015, cut: true }),
  new Blob([-0.17, 0.92, -0.06], [0.045, 0.045, 0.035], { k: 0.015, cut: true }),
  new Blob([0.18, 0.1, -0.345], [0.05, 0.05, 0.025], { k: 0.015, cut: true }),
  new Blob([-0.18, 0.1, -0.345], [0.05, 0.05, 0.025], { k: 0.015, cut: true }),
]);
const GUMMIES = ['#d40f20', '#f0690c', '#f5b90c', '#2f9a2c', '#dccfa4', '#e8396b'];

export function gummyBears(tray) {
  const { solid: b, gel, rng } = tray;
  const fine = b.q > 0.7;
  const bear = (cell) => {
    const one = new Batter(b.q);
    one.skin(BEAR, { lo: [-0.38, -0.03, -0.4], hi: [0.38, 1.04, 0.26], cell, look: LOOKS.gummy });
    return one;
  };
  const lying = bear(fine ? 0.074 : 0.054);
  const sitting = bear(fine ? 0.045 : 0.048);
  const top = plate(b, 0.42, { band: '#8fc48a', lip: 0.045 });
  const size = 0.165;
  // A heap of them every which way, and a row in front sat up to be counted.
  const pile = heap(24, size * 0.36, 0.28, rng, { tries: 18 }).sort((p, q) => p[1] - q[1]);
  pile.forEach(([x, y, z], k) => {
    if (k % 4 === 0) tray.piece();
    gel.again(lying, { m: times(place(x, top + y, z + 0.07, rng.next() * TAU, rng.next() * TAU, rng.next() * TAU, size), place(0, -0.45, 0.06)), color: GUMMIES[(k * 5) % 6] });
  });
  for (let i = 0; i < 5; i++) {
    tray.piece();
    const a = (i - 2) * 0.4;
    gel.again(sitting, { m: place(Math.sin(a) * 0.3, top - 0.002, 0.02 - Math.cos(a) * 0.3, 0, -a * 0.8, 0, size * 1.12), color: GUMMIES[[0, 2, 3, 1, 5][i]] });
  }
}

// --------------------------------------------------------------- tanghulu

export function tanghulu(tray) {
  const { solid: b, gel, clear: g, rng } = tray;
  const fine = b.q > 0.7;
  // Sticks of fruit standing in a block of wood, each fruit in a thin shell of
  // clear hard sugar that ran down the stick a little and set.
  board(b, 0.78, 0.34, { h: 0.075 });
  const wet = { rough: 0.05, coat: 1 };
  const shell = (m, r) => g.ball({ r: r.map((v) => v + 0.0016), w: 22, h: 16, m, look: LOOKS.glass });
  const berry = (m, seed) => strawberry(b, { m: times(m, place(0, 0.004, 0, Math.PI, seed, 0, 0.112)), seed, leaf: false, coat: wet, over: g });
  const grape = (color) => (m, seed) => {
    const c = ink(color);
    const d = blend(color, '#e9f0b0', 0.35);
    gel.ball({ r: [0.044, 0.0505, 0.044], w: 24, h: 16, m, look: { ...LOOKS.gummy, ...wet, soft: 0.86 }, shade: (v) => v.color.copy(c).lerp(d, clamp(0.3 + 0.9 * fbm(v.x * 26 + seed, v.y * 26, v.z * 26, 2))) });
    shell(m, [0.044, 0.0505, 0.044]);
  };
  // A mandarin with its peel off, the lines between its segments showing.
  const orange = (m, seed) => {
    const c = ink('#ee7d12');
    const d = ink('#f7b968');
    const line = (a) => Math.abs(Math.sin(a * 4.5 + seed));
    b.ball({
      r: 1,
      w: 36,
      h: 14,
      m: times(m, place(0, 0, 0, 0, seed, 0, 0.0505, 0.0445, 0.0505)),
      look: { ...LOOKS.candy, ...wet, soft: 0.72 },
      push: (o) => -0.07 * smooth(0.45, 0, line(Math.atan2(o.x, o.z))) * (1 - o.y * o.y) - 0.16 * Math.exp(-((Math.hypot(o.x, o.z) / 0.3) ** 2)),
      shade: (v) => v.color.copy(c).lerp(d, clamp(0.75 * smooth(0.5, 0, line(Math.atan2(v.x, v.z))) + 0.6 * smooth(0.45, 0.1, Math.hypot(v.x, v.z)) + 0.25 * noise(v.x * 9, v.y * 22, v.z * 9 + seed))),
    });
    shell(m, [0.0505, 0.0445, 0.0505]);
  };
  const green = grape('#93b833');
  const purple = grape('#4b1c4c');
  const STICKS = [
    { x: -0.29, lean: -0.07, fruit: [berry, berry, berry, berry] },
    { x: -0.1, lean: 0.03, fruit: [green, green, green, green, green] },
    { x: 0.1, lean: -0.03, fruit: [orange, orange, orange, orange, orange] },
    { x: 0.29, lean: 0.07, fruit: [berry, green, orange, purple, berry] },
  ];
  STICKS.forEach(({ x, lean, fruit }, i) => {
    tray.piece();
    const base = place(x, 0.02, 0.02 * (i % 2 ? 1 : -1), -0.05, 0, -lean);
    let y = 0.215;
    const tall = fruit.map((f) => (f === berry ? 0.113 : f === orange ? 0.088 : 0.099));
    const total = tall.reduce((a, v) => a + v, 0);
    b.tube([[0, 0, 0], [0, 0.3, 0], [0, y + total - 0.02, 0], [0, y + total + 0.032, 0]], { r: (t) => (t > 0.9 ? 0.0062 * (1 - (t - 0.9) * 7) : 0.0062), sides: fine ? 7 : 4, caps: 1, m: base, look: LOOKS.wood, color: '#cfa468' });
    // Where the sugar ran down the stick and set in a drop.
    g.turned([[0, 0.152], [0.007, 0.155], [0.0105, 0.164], [0.0088, 0.176], [0.0095, 0.19], [0.014, 0.206], [0.024, 0.222]], { segs: 12, m: base, look: LOOKS.glass });
    fruit.forEach((f, k) => {
      f(times(base, place(0, y + tall[k] / 2, 0, 0, rng.next() * TAU, 0)), i * 7 + k + 1);
      y += tall[k];
    });
  });
}

// ------------------------------------------------------------ candy canes

export function candyCanes(tray) {
  const { solid: b, clear: g } = tray;
  const fine = b.q > 0.7;
  // A glass tumbler with a red ribbon tied round it.
  const H = 0.27;
  const R = (y) => 0.125 + 0.022 * (y / H);
  g.turned([[0, 0.002], [R(0) - 0.008, 0.002], [R(0), 0.01], [R(H / 2), H / 2], [R(H) - 0.001, H - 0.003], [R(H) - 0.004, H], [R(H) - 0.008, H - 0.003], [R(H / 2) - 0.008, H / 2], [R(0) - 0.01, 0.03], [0, 0.026]], { segs: 48, look: LOOKS.glass });
  const y0 = 0.115;
  const satin = { ...LOOKS.card, rough: 0.34, coat: 0.3, soft: 0.2 };
  const red = '#b3152a';
  b.turned([[R(y0), y0], [R(y0) + 0.003, y0 + 0.003], [R(y0 + 0.02) + 0.0035, y0 + 0.02], [R(y0 + 0.037) + 0.003, y0 + 0.037], [R(y0 + 0.04), y0 + 0.04]], { segs: 48, look: satin, color: red });
  const bow = place(0, y0 + 0.02, -R(y0) - 0.008);
  for (const k of [-1, 1]) {
    // A loop of ribbon either side of the knot, and its tail below.
    for (const flip of [false, true]) {
      b.surface({
        u: b.n(20, 8),
        v: 3,
        flip,
        at: (s, t) => {
          const a = s * TAU;
          const w = 0.021 * (0.35 + 0.65 * Math.sin(Math.min(1, Math.abs(s - 0.5) < 0.5 ? Math.sin(s * Math.PI) : 0) * (Math.PI / 2)));
          const x = 0.05 * (1 - Math.cos(a)) * 0.9;
          return [k * x, 0.026 * Math.sin(a) * (0.5 + x * 9) + (t - 0.5) * 0.006, (t - 0.5) * 2 * w * 0.6 - 0.008 + 0.012 * Math.sin(a * 0.5) + (flip === k > 0 ? 0.0009 : 0)];
        },
        m: bow,
        look: satin,
        color: red,
      });
      b.surface({
        u: 2,
        v: b.n(8, 4),
        flip,
        at: (s, t) => [k * (0.008 + 0.042 * t ** 0.8) + (s - 0.5) * 0.026, -0.012 - 0.1 * t + (t > 0.98 ? 0.012 * Math.abs(s - 0.5) : 0), -0.004 + 0.007 * Math.sin(t * 5 + k) + (flip ? 0.0009 : 0)],
        m: bow,
        look: satin,
        color: red,
      });
    }
  }
  b.ball({ r: [0.015, 0.016, 0.011], w: 12, h: 8, m: bow, look: satin, color: red });
  // Six canes hooked over its rim, each leaning its own way.
  const KINDS = [
    undefined,
    ['#c41b2b', '#c41b2b', '#c41b2b', '#c41b2b', '#e2dcd2', '#e2dcd2', '#e2dcd2', '#e2dcd2', '#e2dcd2', '#e2dcd2'],
    ['#2f9448', '#2f9448', '#2f9448', '#e2dcd2', '#e2dcd2', '#c41b2b', '#c41b2b', '#e2dcd2', '#e2dcd2', '#e2dcd2'],
  ];
  for (let i = 0; i < 6; i++) {
    tray.piece();
    const a = (i / 6) * TAU + 0.35;
    const r = 0.0165;
    const hook = 0.062;
    const tall = 0.56 + 0.035 * Math.sin(i * 2.3);
    const pts = [[0, 0, 0], [0, tall * 0.35, 0], [0, tall * 0.7, 0], [0, tall, 0]];
    for (let k = 1; k <= 8; k++) {
      const h = (k / 8) * 3.5;
      pts.push([0, tall + hook * Math.sin(h), hook * (1 - Math.cos(h))]);
    }
    const m = times(place(Math.sin(a) * 0.035, 0.032, Math.cos(a) * 0.035, 0, a, 0), place(0, 0, 0, 0.17 + 0.03 * Math.sin(i * 3), 0.5 * Math.sin(i * 1.7), 0));
    stripes(b, pts, { r, twist: fine ? 11 : 9, m, ...(KINDS[i % 3] && { colors: KINDS[i % 3] }) });
  }
}
