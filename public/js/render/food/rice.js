// The real dishes of rice, noodles and dough (shared/food.js): sushi, bibimbap,
// gimbap, tteokbokki, ramen, curry and rice, dumplings in their steamer and
// spaghetti. Each takes a tray to mix itself into (render/sweets/recipes.js
// Tray), a piece of it before each tray.piece().
import { board, dollop, stamp } from '../sweets/tableware.js';
import { basil, bent, blend, bowl, chopsticks, clamp, die, eggHalf, fbm, fine, friedEgg, heights, ink, inRound, lerp, LOOKS, lots, noise, noodles, pile, place, platter, rice, roundBoard, scallion, sesame, sheet, slice, smooth, some, strands, TAU, times } from './larder.js';
import { frill } from './dishes.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;

const NORI = { look: { ...LOOKS.paper, rough: 0.45, coat: 0.3, grain: 0.5, fine: 0.85, soft: 0.05 }, color: '#141d13', pale: '#2c3a22' };
const RICE = '#d9d3c4';
const nori = (v) => v.color.copy(ink(NORI.color)).lerp(ink(NORI.pale), clamp(0.25 + 0.7 * noise(v.x * 60, v.y * 60, v.z * 60)));

// A mound of cooked rice, R across and H high, its foot at y0: a lumpy heap
// with grains of it lying all over it.
export function mound(b, { m, R, H, y0 = 0, n = 260, rng, color = RICE, steep = 0.5 }) {
  const c = ink(color);
  const d = blend(color, '#b5a98c', 0.55);
  b.surface({ u: b.n(46, 20), v: b.n(14, 7), closeU: true, poles: [false, true], m, look: { ...LOOKS.rice, grain: 0.6, fine: 0.8 }, at: (s, t) => { const a = s * TAU; const k = cos((t * PI) / 2); return [sin(a) * R * k, y0 + H * (1 - k * k) ** steep, cos(a) * R * k]; }, push: (o) => 0.0042 * noise(o.x * 70, o.y * 70, o.z * 70) + 0.006 * noise(o.x * 16, o.y * 16, o.z * 16), shade: (v) => v.color.copy(c).lerp(d, clamp(0.35 + 0.6 * noise(v.x * 70, v.y * 70, v.z * 70))) });
  rice(b, some(b, n, 60), (g) => {
    const a = g.next() * TAU;
    const k = sqrt(g.next()) * 0.99;
    const y = H * (1 - k * k) ** steep;
    return { p: [sin(a) * k * R, y0 + y + 0.0015, cos(a) * k * R], n: [sin(a) * k * (H / R) * 1.4, 1 - 0.75 * k ** 4, cos(a) * k * (H / R) * 1.4] };
  }, rng, { m, color });
}

// ----------------------------------------------------------------- sushi

export function sushi(tray) {
  const { solid: b, gel, rng } = tray;
  // A wooden board on two feet.
  const Y = 0.064;
  board(b, 0.95, 0.5, { h: 0.024, color: '#c99d66', dark: '#97693a', m: place(0, Y - 0.012, 0.03) });
  for (const x of [-0.28, 0.28]) board(b, 0.42, 0.05, { h: Y - 0.022, color: '#b98a54', dark: '#855a2f', fill: [6, 2, 6], m: place(x, (Y - 0.022) / 2, 0.03, 0, PI / 2, 0) });
  const grains = (m, n, spot) => rice(b, some(b, n, 10), spot, rng, { m, s: 0.92 });
  // Rice pressed into a block along x, what is on it draped over it.
  const block = (m, { long = 0.152, wide = 0.074, h = 0.046 } = {}) => {
    b.box(long, h, wide, { r: 0.02, segs: 3, fill: [6, 1, 3], m: times(m, place(0, h / 2, 0)), look: LOOKS.rice, color: '#cfc8b7', bend: (p) => { for (let i = 0; i < 3; i++) p[i] += 0.0016 * noise(p[0] * 60 + i * 9, p[1] * 60, p[2] * 60); } });
    grains(m, 58, (g) => {
      const a = g.next() * TAU;
      const f = 1 / (abs(cos(a)) ** 4 + abs(sin(a)) ** 4) ** 0.25;
      return { p: [cos(a) * f * (long / 2 - 0.001), 0.004 + (h - 0.006) * g.next(), sin(a) * f * (wide / 2 - 0.001)], n: [cos(a) * abs(cos(a)) * 1.4, 0.15, sin(a)] };
    });
  };
  const draped = (m, { long = 0.186, wide = 0.088, h = 0.018, y = 0.05, thin = 0, look = LOOKS.flesh, shade, fill = [54, 1, 9], sag = 0.018 }) => b.box(long, h, wide, { r: h * 0.46, segs: 2, fill, m: times(m, place(0, y, 0)), look, bend: (p) => {
    const [kx, kz] = [p[0] / (long / 2), p[2] / (wide / 2)];
    p[2] *= 1 - thin * smooth(-0.4, 1, kx);
    p[1] -= sag * kx ** 4 + 0.013 * abs(kz) ** 3 - 0.002 * noise(p[0] * 26, 1, p[2] * 26);
  }, shade });
  const flesh = { ...LOOKS.flesh, rough: 0.2, coat: 0.85, grain: 0.1 };
  const salmon = (m) => {
    block(m);
    draped(m, { look: flesh, shade: (v) => {
      const at = (((v.x * 0.9 + v.z * 0.75 + 0.004 * noise(v.x * 22, 1, v.z * 22)) / 0.0205) % 1 + 1) % 1;
      v.color.copy(ink('#de6322')).lerp(ink('#c9500f'), 0.4 * smooth(0, 0.6, noise(v.x * 9, 3, v.z * 9))).lerp(ink('#eab792'), 0.9 * smooth(0.2, 0.08, abs(at - 0.5)));
    } });
  };
  const tuna = (m) => {
    block(m);
    draped(m, { look: flesh, shade: (v) => {
      const at = (((v.x * 0.7 - v.z * 0.8 + 0.006 * noise(v.x * 20, 1, v.z * 20)) / 0.03) % 1 + 1) % 1;
      v.color.copy(ink('#9d1a28')).lerp(ink('#6b0d1a'), clamp(0.3 + 0.6 * noise(v.x * 12, 2, v.z * 12))).lerp(ink('#c0505a'), 0.4 * smooth(0.16, 0.04, abs(at - 0.5)));
    } });
  };
  const shrimp = (m) => {
    block(m);
    draped(m, { long: 0.18, wide: 0.094, thin: 0.5, h: 0.02, look: { ...flesh, soft: 0.6 }, shade: (v) => {
      const k = abs(v.z) / 0.047;
      const at = (((v.x - 0.018 * k * k) / 0.027) % 1 + 1) % 1;
      const band = smooth(0.36, 0.12, abs(at - 0.5)) * smooth(0.08, 0.35, k);
      v.color.copy(ink('#ddd2c4')).lerp(ink('#d4582c'), clamp(0.92 * band + 0.35 * smooth(0.6, 1, k))).lerp(ink('#c9a08a'), 0.5 * exp(-((v.z / 0.003) ** 2)));
    } });
    for (const s of [-1, 1]) sheet(b, { u: b.n(10, 5), v: b.n(8, 4), m: times(m, place(0.086, 0.036, s * 0.008, 0, -s * 0.38, -0.12)), thick: 0.0024, flip: true, look: { ...LOOKS.skin, rough: 0.25 }, at: (p, t) => { const w = 0.017 * sin(PI * (0.12 + 0.8 * p)) ** 0.7; return [p * 0.05, 0.004 * sin(p * 5), (t - 0.5) * 2 * w]; }, shade: (v) => v.color.copy(ink('#d4582c')).lerp(ink('#9a2410'), smooth(0.02, 0.05, v.x)) });
  };
  const omelette = (m) => {
    block(m);
    draped(m, { h: 0.034, y: 0.056, wide: 0.08, long: 0.172, sag: 0.006, fill: [10, 9, 5], look: { ...LOOKS.icing, rough: 0.45, grain: 0.2, pores: 0.1 }, shade: (v) => { const l = (((v.y + 0.002 * noise(v.x * 20, 1, v.z * 30)) / 0.0085) % 1 + 1) % 1; v.color.copy(ink('#e0b144')).lerp(ink('#b87d1e'), 0.55 * smooth(0.2, 0.05, abs(l - 0.5)) * smooth(0.85, 0.4, abs(v.ny))).lerp(ink('#c98f2a'), 0.35 * smooth(0.2, 0.7, noise(v.x * 24, 4, v.z * 24))); } });
    b.box(0.024, 0.0775, 0.0865, { r: 0.016, segs: 3, fill: [2, 5, 5], m: times(m, place(0, 0.0365, 0)), look: NORI.look, shade: nori });
  };
  // A little boat of seaweed full of salmon roe.
  const boat = (m) => {
    const [L, W, H] = [0.082, 0.043, 0.066];
    const oval = (k, y) => (s) => { const a = s * TAU; return [sin(a) * L * k, y, cos(a) * W * k]; };
    const rows = [oval(1, 0), oval(1.01, H * 0.5), oval(1, H), oval(0.975, H), oval(0.97, H - 0.02)];
    b.surface({ u: b.n(50, 22), v: rows.length - 1, closeU: true, m, at: (s, t) => rows[Math.round(t * (rows.length - 1))](s), look: NORI.look, shade: nori });
    b.surface({ u: b.n(30, 14), v: 5, closeU: true, poles: [false, true], m, at: (s, t) => oval(0.975 * (1 - t), H - 0.018)(s), look: LOOKS.rice, color: RICE });
    const egg = stamp('roe', b.q, (s) => s.ball({ r: 1, w: 12, h: 8, look: { ...LOOKS.gummy, rough: 0.08, coat: 1, soft: 0.8 }, shade: (v) => v.color.copy(ink('#e2490a')).lerp(ink('#a52204'), 0.5 * smooth(0.2, -0.9, v.y)) }));
    const list = pile(some(b, 44, 26), fine(b) ? 0.0118 : 0.0145, (g) => { const a = g.next() * TAU; const d = sqrt(g.next()) * 0.84; return [sin(a) * L * d, cos(a) * W * d]; }, rng, { floor: () => H - 0.018, sink: 0.9, mid: 0.3 });
    for (const [x, y, z, r] of list) gel.again(egg, { m: times(m, place(x, y, z, 0, 0, 0, r)) });
  };
  // Rolls, their cut ends up.
  const roll = (m, kind) => {
    const [r, h] = [0.049, 0.062];
    b.turned([[0, 0], [r * 0.94, 0], [r, 0.003], [r * 1.005, h * 0.5], [r, h - 0.002], [r * 0.975, h], [r * 0.945, h - 0.001], [r * 0.8, h - 0.002], [r * 0.5, h - 0.002], [0, h - 0.002]], { segs: 34, least: 18, m, look: NORI.look, shade: (v) => {
      if (v.t * 9 > 5.5) { v.color.copy(ink('#cfc8b7')); [v.rough, v.coat, v.soft, v.grain] = [0.4, 0.35, 0.55, 0.4]; } else nori(v);
    } });
    grains(m, 34, (g) => { const a = g.next() * TAU; const d = r * lerp(0.5, 0.86, g.next()); return { p: [sin(a) * d, h - 0.0005, cos(a) * d], n: [0.2 * (g.next() - 0.5), 1, 0.2 * (g.next() - 0.5)] }; });
    const fill = (x, z, w, d, turn, color, look, shade = null) => b.box(w, 0.02, d, { r: 0.0045, segs: 2, fill: [3, 1, 3], m: times(m, place(x, h - 0.0075, z, 0, turn, 0)), look, color, shade });
    if (kind === 'fish') fill(0, 0, 0.04, 0.034, 0.4, '#dc6424', flesh, (v) => { const at = (((v.x + v.z * 0.4) / 0.013) % 1 + 1) % 1; v.color.lerp(ink('#eab792'), 0.8 * smooth(0.22, 0.08, abs(at - 0.5))); });
    else if (kind === 'green') fill(0, 0, 0.034, 0.034, 0.8, '#b3c884', { ...LOOKS.flesh, soft: 0.6 }, (v) => v.color.lerp(ink('#2c5a20'), smooth(0.0125, 0.0165, max(v.x, v.z))));
    else {
      fill(-0.011, 0.004, 0.019, 0.03, 0.2, '#a01a28', flesh);
      fill(0.0105, -0.002, 0.018, 0.026, -0.2, '#a9c25a', LOOKS.icing);
    }
  };
  const slant = 0.32;
  const at = (x, z) => place(x, Y, z, 0, PI / 2 + slant, 0, 1.24);
  const stood = (x, z, turn) => place(x, Y, z, 0, turn, 0, 1.17);
  // Pickled ginger and a lump of wasabi: these stay.
  b.ball({ r: [0.034, 0.025, 0.03], w: 26, h: 16, m: place(-0.4, Y + 0.018, -0.13), push: (o) => 0.0035 * noise(o.x * 60, o.y * 60, o.z * 60) + 0.003 * noise(o.x * 160, o.y * 30, o.z * 160), look: { ...LOOKS.icing, rough: 0.55, grain: 0.35 }, color: '#8ba53c' });
  for (let i = 0; i < 5; i++) frill(b, { m: times(place(-0.315 + 0.008 * i, Y + 0.012 + 0.007 * i, -0.135, 0.3 * noise(i, 1, 1), i * 1.3, 0.3 * noise(i, 4, 1))), arc: 4.4, r0: 0.004, r1: 0.046 - 0.006 * i, waves: 4 + i, droop: -0.012, over: 0.02, seed: i, edge: ink('#dd9f92'), pale: ink('#e8c6b4'), back: ink('#e0ab9c'), look: { ...LOOKS.flesh, soft: 0.8 } });
  const set = [
    [roll, stood(0.405, -0.062, 1), 'green'],
    [roll, stood(0.345, -0.168, 2.2), 'fish'],
    [roll, stood(0.285, -0.062, 0.3), 'fish'],
    [boat, at(-0.39, 0.135)],
    [salmon, at(-0.235, 0.135)],
    [omelette, at(-0.082, 0.135)],
    [roll, stood(0.225, -0.168, 3), 'mixed'],
    [tuna, at(0.07, 0.135)],
    [roll, stood(0.165, -0.062, 5), 'green'],
    [shrimp, at(0.222, 0.135)],
    [salmon, at(0.375, 0.135)],
    [roll, stood(0.105, -0.168, 0.8), 'mixed'],
  ];
  for (const [make, m, kind] of set) {
    tray.piece();
    make(m, kind);
  }
  chopsticks(b, { m: place(0.02, 0.01, -0.33, 0, 0.03, 0), long: 0.74, color: '#7a2418', tip: '#2c100c' });
}

// -------------------------------------------------------------- bibimbap

export function bibimbap(tray) {
  const { solid: b, rng } = tray;
  const T = roundBoard(b, 0.42, { h: 0.032, color: '#8a5932', dark: '#4d2e18' });
  const at = place(0, T, 0);
  // A bowl of black stone, hot from the fire.
  bowl(b, { m: at, r: 0.375, h: 0.2, foot: 0.66, thick: 0.03, open: 1.5, look: { ...LOOKS.stone, rough: 0.55, coat: 0.25, grain: 0.3 }, color: '#2d2b2c', inside: '#262425' });
  const R = 0.335;
  const hill = (x, z) => 0.135 + 0.045 * (1 - (x * x + z * z) / (R * R));
  tray.piece();
  mound(b, { m: at, R, H: 0.03, y0: 0.085, n: 330, rng, steep: 0.8 });
  tray.piece();
  mound(b, { m: at, R, H: 0.045, y0: 0.132, n: 380, rng, steep: 1 });
  const W = TAU / 6;
  // Heaped up in the middle of its share of the bowl.
  const spot = (i, { near = 0.13, far = 0.245, wild = 0.5 } = {}) => (g) => {
    const a = (i + 0.5) * W + (g.next() - 0.5) * W * 0.82;
    const d = lerp(near, far, sqrt(g.next()));
    return [sin(a) * d, cos(a) * d, a + (g.next() - 0.5) * wild];
  };
  const top = (i) => (x, z) => { const a = atan2(x, z) - (i + 0.5) * W; const k = abs(((a + PI) % TAU + TAU) % TAU - PI) / (W / 2); const d = hypot(x, z); return hill(x, z) + 0.026 * max(0, 1 - k * k) * smooth(0.36, 0.2, d); };
  const veg = { ...LOOKS.flesh, rough: 0.3, coat: 0.55 };
  const lay = (i, o) => strands(b, { rng, m: at, spot: spot(i, o), floor: top(i), heap: 0.034, long: 0.15, look: veg, ...o });
  const parts = [
    () => lay(0, { n: 62, r: 0.0062, colors: ['#d8620c', '#e07a1c', '#c95408'], curl: 0.5 }),
    // Spinach, dark and soft.
    () => {
      lay(1, { n: 40, r: 0.0125, flat: 0.32, long: 0.13, colors: ['#24491a', '#315c20', '#1b3a14'], look: { ...LOOKS.leaf, rough: 0.32, coat: 0.6, grain: 0.5 }, curl: 1.4, wild: 1.6 });
      lay(1, { n: 18, r: 0.0052, long: 0.12, colors: ['#7f9f4a', '#5f8a35'], curl: 0.8, wild: 1.2 });
    },
    // Bean sprouts with their yellow heads.
    () => {
      lay(2, { n: 46, r: 0.0058, long: 0.15, colors: ['#d9d2b0', '#cdc59c', '#e0d9bd'], curl: 1.2, wild: 1.6, look: { ...LOOKS.flesh, soft: 0.65, rough: 0.2, coat: 0.8 } });
      const head = stamp('sprout', b.q, (s) => s.ball({ r: [0.0125, 0.0075, 0.0085], w: 10, h: 7, look: LOOKS.skin }));
      for (let k = 0; k < some(b, 22, 9); k++) { const [x, z] = spot(2)(rng); b.again(head, { m: times(at, place(x, top(2)(x, z) + 0.022 + 0.018 * rng.next(), z, rng.next() * 3, rng.next() * 6, rng.next())), color: k % 3 ? '#d5a82a' : '#c9b64c' }); }
    },
    () => lay(3, { n: 38, r: 0.0125, flat: 0.42, long: 0.095, colors: ['#8a5d38', '#6b4224', '#a5764a'], look: { ...LOOKS.meat, rough: 0.3, coat: 0.65 }, curl: 1.0, wild: 2 }),
    // Beef, minced and fried with soy sauce.
    () => {
      const bit = die(b, 'beef', { ...LOOKS.meat, grain: 1, rough: 0.36, coat: 0.6 }, { r: 0.3, uneven: 0.34 });
      for (let k = 0; k < some(b, 120, 46); k++) { const [x, z] = spot(4)(rng); b.again(bit, { m: times(at, place(x, top(4)(x, z) + 0.006 + 0.026 * rng.next(), z, rng.next() * 3, rng.next() * 6, 0, 0.019 + 0.011 * rng.next())), color: ['#6a351a', '#4a200e', '#7d4524'][k % 3] }); }
    },
    () => lay(5, { n: 52, r: 0.0072, long: 0.14, colors: ['#c3d190', '#a9c06c', '#4f7f2c', '#d3dcaa'], look: { ...veg, soft: 0.65 }, curl: 0.4 }),
  ];
  for (const pair of [[3, 5], [1, 4], [0, 2]]) {
    tray.piece();
    for (const i of pair) parts[i]();
  }
  // Red pepper paste, and an egg on it all.
  tray.piece();
  const Yt = 0.212;
  dollop(b, { m: times(at, place(-0.085, Yt - 0.012, -0.095)), r: 0.055, h: 0.036, wavy: 0.12, lumps: 0.008, seed: 5, look: { ...LOOKS.sauce, rough: 0.22 }, color: '#7f1206' });
  friedEgg(b, { m: times(at, place(0.015, Yt - 0.003, 0.015)), r: 0.135, seed: 3, yolk: 0.38, floor: (x, z) => -0.9 * (x * x + z * z) });
  for (let i = 0; i < some(b, 46, 16); i++) { const a = rng.next() * TAU; const d = 0.17 * sqrt(rng.next()); const [x, z] = [sin(a) * d, cos(a) * d]; b.again(sesame(b), { m: times(at, place(x, Yt + 0.0165 + (d < 0.05 ? 0.024 : 0) - 0.9 * d * d - (d > 0.125 ? 0.012 : 0), z, 0.3, a * 7, 0.2)), color: i % 4 ? '#dcc792' : '#2c241c' }); }
}

// ---------------------------------------------------------------- gimbap

export function gimbap(tray) {
  const { solid: b } = tray;
  const Y = platter(b, 0.94, 0.52, { round: 6, lip: 0.026, color: '#cfc9bc', band: '#5b6d72' });
  const R = 0.082;
  const H = 0.052;
  const veg = { ...LOOKS.flesh, rough: 0.26, coat: 0.6, soft: 0.5 };
  const piece = stamp('gimbap', b.q, (s) => {
    // Both its ends, as either may show: seaweed round it, rice, and in its
    // middle all the rest.
    const side = [[0, 0.001], [R * 0.6, 0.001], [R * 0.95, 0], [R * 0.985, 0.0004], [R, 0.004], [R * 1.004, H * 0.5], [R, H - 0.004], [R * 0.985, H - 0.0004], [R * 0.95, H], [R * 0.6, H - 0.001], [0, H - 0.001]];
    s.turned(side, { segs: 44, least: 22, ripple: (a) => 0.014 * noise(sin(a) * 1.7, 1, cos(a) * 1.7), look: { ...NORI.look, rough: 0.34, coat: 0.6 }, shade: (v) => {
      if (hypot(v.x, v.z) < R * 0.963) { v.color.copy(ink('#cbc4b2')); [v.rough, v.coat, v.soft, v.grain] = [0.4, 0.35, 0.55, 0.45]; } else nori(v);
    } });
    const middle = [[-0.021, 0.022, 0.034, 0.033, 0.15, '#dfb51a'], [0.018, 0.0265, 0.042, 0.025, -0.12, '#e2bb52'], [0.034, -0.0045, 0.025, 0.037, 0.08, '#d65f0a'], [0.012, -0.0285, 0.037, 0.026, 0.12, '#d08577'], [-0.0245, -0.0155, 0.037, 0.04, -0.15, '#2f6120'], [0.0055, -0.0015, 0.028, 0.026, 0.3, '#74492a']];
    for (const [x, z, w, d, turn, color] of middle) s.box(w + 0.002, H + 0.007, d + 0.002, { r: 0.0075, segs: 2, fill: fine(s) ? [2, 1, 2] : 1, m: place(x, H / 2, z, 0, turn, 0), look: color === '#2f6120' ? { ...LOOKS.leaf, coat: 0.5, grain: 0.7 } : color === '#e2bb52' ? { ...LOOKS.icing, pores: 0.2 } : veg, bend: (p) => { p[0] += 0.0016 * noise(p[2] * 90, x * 50, 1); p[2] += 0.0016 * noise(p[0] * 90, z * 50, 5); }, shade: (v) => v.color.copy(ink(color)).multiplyScalar(1 + 0.16 * noise(v.x * 120, v.z * 120, x * 40)) });
    const g = { next: ((k) => () => (k = (k * 16807) % 2147483647) / 2147483647)(77) };
    for (const [y, up, n] of [[H - 0.0006, 1, 62], [0.0006, -1, 26]]) rice(s, some(s, n, 18), () => {
      let p;
      do { const a = g.next() * TAU; const d = R * 0.93 * sqrt(g.next()); p = [sin(a) * d, y, cos(a) * d]; } while (middle.some(([x, z, w, d]) => abs(p[0] - x) < w / 2 + 0.0055 && abs(p[2] - z) < d / 2 + 0.0055));
      return { p, n: [0.3 * (g.next() - 0.5), up, 0.3 * (g.next() - 0.5)] };
    }, g);
  });
  // Four side by side with three on them, their cut ends to the front, and
  // three more fallen flat before them.
  const up = R * sqrt(3) * 1.0;
  const set = [];
  for (let i = 0; i < 4; i++) set.push(place((i - 1.5) * R * 2.03, Y + R, 0.105 + 0.006 * noise(i, 1, 1), -PI / 2, 0, 0));
  const front = [[-0.215, 0], [0.01, 1], [0.235, 2]].map(([x, i]) => times(place(x, Y + 0.001 + [0, 0, 0][i], -0.12 + 0.012 * noise(i, 4, 4), 0, 0, 0)));
  const high = [0, 1, 2].map((i) => place((i - 1) * R * 2.03, Y + R + up, 0.1 + 0.008 * noise(i, 6, 1), -PI / 2, 0, 0));
  const all = [set[3], set[0], set[2], set[1], front[1], front[0], front[2], high[2], high[0], high[1]];
  all.forEach((m, i) => {
    tray.piece();
    b.again(piece, { m: times(m, place(0, all.indexOf(m) > 3 && i < 7 ? 0 : -H / 2, 0, 0, i * 1.9 + 0.4, 0)) });
  });
  // (Sesame seeds on the seaweed.)
  for (let i = 0; i < some(b, 40, 14); i++) {
    const top = high[i % 3];
    const a = 0.75 * noise(i * 3.3, 1, 1);
    b.again(sesame(b), { m: times(top, place(sin(a) * R * 1.004, (H - 0.012) * (((i * 0.618) % 1) - 0.5), cos(a) * R * 1.004), place(0, 0, 0, PI / 2, a, i)), color: '#ddca9a' });
  }
}

// ------------------------------------------------------------ tteokbokki

export function tteokbokki(tray) {
  const { solid: b, rng } = tray;
  // On the green dish of every snack bar.
  bowl(b, { r: 0.43, h: 0.105, foot: 0.62, thick: 0.013, open: 1.15, look: { ...LOOKS.plastic, rough: 0.24, coat: 0.8, grain: 0.5, fine: 0.9 }, color: '#7f9c70', band: '#6b8a5c' });
  const [red, deep, oil] = [ink('#b2300a'), ink('#8a1d06'), ink('#cf5c1a')];
  const Y = 0.058;
  const S = { ...LOOKS.sauce, rough: 0.27, coat: 0.45, grain: 0.1 };
  b.surface({ u: b.n(64, 26), v: b.n(16, 8), closeU: true, poles: [false, true], look: S, at: (s, t) => { const a = s * TAU; const d = 0.352 * (1 - t) * (1 + 0.012 * noise(sin(a) * 4, 1, cos(a) * 4)); const [x, z] = [sin(a) * d, cos(a) * d]; return [x, Y + 0.005 * noise(x * 11, 1, z * 11) + (t < 0.02 ? -0.006 : 0), z]; }, shade: (v) => v.color.copy(red).lerp(deep, clamp(0.35 + 0.6 * noise(v.x * 9, 2, v.z * 9))).lerp(oil, 0.6 * smooth(0.35, 0.6, noise(v.x * 20, 5, v.z * 20))) });
  const [cake0, coat0, cutEnd] = [ink('#dd8c4e'), ink('#c4470f'), ink('#e6cda8')];
  const coated = (seed) => (v) => {
    v.color.copy(cake0).lerp(coat0, clamp(0.62 + 0.5 * noise(v.x * 11 + seed, v.y * 16, v.z * 11))).lerp(red, 0.4 * smooth(0.2, 0.7, noise(v.x * 24, v.y * 24, v.z * 24 + seed)));
    // (Paler where it was cut.)
    v.color.lerp(cutEnd, 0.6 * smooth(0.17, 0.05, min(v.t, 1 - v.t)));
  };
  // Rice cakes: thick white sticks, red with sauce.
  const sticks = pile(19, 0.034, (g) => { const a = g.next() * TAU; const d = 0.265 * sqrt(g.next()); return [sin(a) * d, cos(a) * d]; }, rng, { floor: () => Y - 0.022, sink: 0.86, tries: 60, mid: 0.02 });
  const turns = sticks.map(() => [rng.next() * PI, (rng.next() - 0.5) * 0.22]);
  const order = sticks.map((p, i) => [...p, i]);
  const cake = ([x, y, z, , i]) => {
    const [turn, tip] = turns[i];
    const N = b.n(12, 6);
    b.tube(Array.from({ length: N + 1 }, (_, k) => { const t = k / N - 0.5; return [t * 0.165, 0.006 * (1 - 4 * t * t), 0.014 * noise(i, t * 2, 1)]; }), { r: 0.031, sides: b.n(24, 11), caps: 4, round: 0.2, m: place(x, y, z, 0, turn, tip), look: { ...S, rough: 0.24, coat: 0.6, soft: 0.4 }, shade: coated(i) });
  };
  lots(order, 4, (lot) => {
    tray.piece();
    lot.forEach(cake);
  });
  // Fish cake, in floppy triangles.
  tray.piece();
  [[0.17, 0.17, 0.4], [-0.21, 0.12, 2.1], [-0.06, 0.235, 1.1], [0.23, -0.05, 3.6]].forEach(([x, z, turn], i) => sheet(b, { u: b.n(20, 9), v: b.n(16, 7), thick: 0.011, flip: true, m: place(x, Y + 0.05 + 0.018 * (i % 2), z, 0.25 * noise(i, 1, 1), turn, 0.22 * noise(i, 3, 1)), look: { ...LOOKS.meat, rough: 0.28, coat: 0.75, grain: 0.35 }, at: (s, t) => { const k = 1 - t * 0.97; const [px, pz] = [(s - 0.5) * 0.17 * k, (t - 0.42) * 0.16]; return [px, 0.018 * sin(px * 26 + i) + 0.016 * noise(px * 9, i, pz * 9), pz]; }, shade: (v, under) => v.color.copy(ink(under ? '#d3a866' : '#b9762f')).lerp(ink('#7a3f14'), clamp(0.2 + 0.6 * noise(v.x * 30, 1, v.z * 30))).lerp(red, 0.75 * smooth(0.05, 0.45, noise(v.x * 14 + i, 4, v.z * 14))) }));
  // Boiled eggs.
  const lie = heights(b, 0.03, Y);
  tray.piece();
  eggHalf(b, { m: place(0.125, lie(0.125, -0.17) + 0.024, -0.175, -0.42, 0.35, 0.1), r: 0.06, soft: false });
  tray.piece();
  eggHalf(b, { m: place(-0.11, lie(-0.11, -0.16) + 0.024, -0.165, -0.36, -0.45, -0.1), r: 0.06, soft: false });
  // Spring onion and sesame over it.
  const heap = heights(b, 0.018, Y);
  for (let i = 0; i < some(b, 34, 14); i++) { const [x, z] = inRound(0.27)(rng); if (z < -0.08 && abs(x) < 0.19) continue; b.again(scallion(b), { m: place(x, heap(x, z) + 0.004, z, 0.7 * (rng.next() - 0.5), rng.next() * 6, 0.7 * (rng.next() - 0.5), 1.35) }); }
  for (let i = 0; i < some(b, 50, 16); i++) { const [x, z] = inRound(0.27)(rng); if (z < -0.08 && abs(x) < 0.19) continue; b.again(sesame(b), { m: place(x, heap(x, z) + 0.002, z, 0.4, rng.next() * 6, 0.3), color: '#dcc78f' }); }
}

// ----------------------------------------------------------------- ramen

export function ramen(tray) {
  const { solid: b, rng } = tray;
  bowl(b, { r: 0.4, h: 0.205, foot: 0.42, thick: 0.014, open: 1.3, color: '#1c1b1e', inside: '#7c150f', band: '#1c1b1e', look: { ...LOOKS.enamel, rough: 0.16 } });
  const Y = 0.158;
  const wide = 0.368;
  tray.piece();
  // Broth, with little rounds of oil on it.
  const drops = Array.from({ length: 46 }, () => { const a = rng.next() * TAU; const d = sqrt(rng.next()) * wide * 0.94; return [sin(a) * d, cos(a) * d, 0.008 + 0.017 * rng.next() ** 2]; });
  b.surface({ u: b.n(60, 30), v: b.n(18, 9), closeU: true, poles: [false, true], look: { ...LOOKS.broth, rough: 0.46, coat: 0.14 }, at: (s, t) => { const a = s * TAU; const d = wide * (1 - t); return [sin(a) * d, Y - 0.0015 * smooth(0.06, 0, t), cos(a) * d]; }, shade: (v) => {
    v.color.copy(ink('#a5601f')).lerp(ink('#7c3f10'), clamp(0.4 + 0.6 * noise(v.x * 6, 1, v.z * 6)));
  } });
  const oil = stamp('oil', b.q, (s) => s.turned([[1, 0], [0.8, 0.05], [0, 0.07]], { segs: 16, least: 9, look: { ...LOOKS.broth, rough: 0.2, coat: 0.6, soft: 0.6 }, shade: (v) => v.color.copy(ink('#cf8a34')).lerp(ink('#a5601f'), smooth(0.7, 1, hypot(v.x, v.z)) * 0.5) }));
  for (const [x, z, r] of drops) b.again(oil, { m: place(x, Y + 0.0004, z, 0, 0, 0, r, 0.01, r) });
  for (const [y0, H, n, R] of [[Y - 0.026, 0.024, 26, 0.27], [Y - 0.022, 0.034, 30, 0.24]]) {
    tray.piece();
    noodles(b, { n, r: 0.0088, R, H, y0, turns: 0.7, rng, color: '#dcb765', loose: 1.1, layers: 2, look: { ...LOOKS.noodle, rough: 0.2, coat: 0.85 } });
  }
  const top = heights(b, 0.03, Y);
  // Seaweed stood up at the back, bamboo shoots.
  tray.piece();
  for (const [x, turn, i] of [[-0.05, 0.1, 0], [0.07, -0.12, 1]]) sheet(b, { u: b.n(12, 5), v: b.n(14, 6), thick: 0.0022, flip: true, m: times(place(x, Y - 0.04, 0.27 + 0.02 * i, 0.2, turn, 0.06 * (i ? 1 : -1))), look: NORI.look, at: (s, t) => [(s - 0.5) * 0.17, t * 0.24, 0.012 * sin(s * 3 + i) + 0.02 * t * t], shade: nori });
  for (let i = 0; i < 6; i++) b.box(0.13, 0.011, 0.024, { r: 0.004, segs: 1, fill: [5, 1, 2], m: place(0.215 - 0.004 * i, top(0.2, 0.05) + 0.004 + 0.007 * (i % 3), 0.115 - 0.026 * i, 0.2 * noise(i, 1, 1), 0.35 + 0.22 * noise(i, 2, 2), -0.14), look: { ...LOOKS.flesh, rough: 0.24, coat: 0.8 }, bend: (p) => { p[1] += 0.004 * sin(p[0] * 22 + i); }, shade: (v) => v.color.copy(ink('#b98a48')).lerp(ink('#7d5122'), clamp(0.3 + 0.7 * noise(v.x * 8, v.y * 60, v.z * 120))) });
  // Two rounds of pork, rolled up, their fat between.
  tray.piece();
  for (const [x, z, tip, turn, i] of [[-0.165, 0.09, 0.2, 0.4, 0], [-0.145, -0.055, 0.12, 1.9, 1]]) slice(b, { m: times(place(x, top(x, z) - 0.004 + 0.016 * i, z, -0.16, turn, 0), place(0, 0, 0, 0, 0, tip * 0.5)), r: 0.105, h: 0.015, segs: 56, rings: [0.965, 0.92, 0.86, 0.8, 0.73, 0.66, 0.59, 0.52, 0.45, 0.38, 0.3, 0.2, 0.1], look: { ...LOOKS.meat, rough: 0.6, coat: 0.08, grain: 0.35, soft: 0.3 }, side: '#5c2c12', shade: (v, d) => {
    const a = atan2(v.x, v.z) / TAU;
    const wind = d * 2.6 + a + 0.12 * noise(v.x * 16, i, v.z * 16);
    const fat = exp(-((((((wind % 1) + 1) % 1) - 0.5) / 0.17) ** 2));
    v.color.copy(ink('#8f5236')).lerp(ink('#6b3520'), clamp(0.3 + 0.7 * noise(v.x * 34, i, v.z * 34))).lerp(ink('#c4a07c'), 0.85 * fat * smooth(0.98, 0.85, d)).lerp(ink('#5c2c12'), smooth(0.9, 0.99, d));
  } });
  tray.piece();
  eggHalf(b, { m: place(0.05, top(0.05, -0.16) + 0.03, -0.175, -0.34, 0.2, 0), r: 0.062, skin: '#c99a62' });
  eggHalf(b, { m: place(0.185, top(0.18, -0.1) + 0.03, -0.1, -0.28, 0.75, -0.08), r: 0.062, skin: '#c99a62' });
  // Fish cake with a pink swirl, and spring onion in the middle.
  tray.piece();
  for (const [x, z, i] of [[-0.055, -0.25, 0], [-0.15, -0.195, 1]]) b.turned([[0, 0], [0.048, 0], [0.05, 0.004], [0.05, 0.011], [0.0475, 0.0145], ...[0.9, 0.78, 0.66, 0.54, 0.42, 0.3, 0.2, 0.1, 0].map((k) => [0.0475 * k, 0.0145])], { segs: 60, least: 24, ripple: (a, t) => 0.06 * cos(a * 14) * smooth(0.9, 1, 1 - abs(t - 0.25)), m: times(place(x, top(x, z) + 0.002 + 0.006 * i, z, -0.24, i * 2, 0)), look: { ...LOOKS.icing, rough: 0.5, coat: 0.2 }, shade: (v) => {
    const d = hypot(v.x, v.z) / 0.0475;
    const w = d * 1.9 - atan2(v.x, v.z) / TAU;
    const line = v.ny > 0.5 ? exp(-((((((w % 1) + 1) % 1) - 0.5) / 0.15) ** 2)) * smooth(0.86, 0.76, d) : 0;
    v.color.copy(ink('#dcd7cd')).lerp(ink('#cc4a72'), line);
  } });
  const crown = heights(b, 0.018, Y);
  for (let i = 0; i < some(b, 70, 28); i++) { const a = rng.next() * TAU; const d = 0.085 * sqrt(rng.next()); const [x, z] = [0.03 + sin(a) * d, 0.02 + cos(a) * d]; b.again(scallion(b), { m: place(x, crown(x, z) + 0.002 + 0.016 * (1 - d / 0.085) * rng.next(), z, 1.2 * (rng.next() - 0.5), rng.next() * 6, 1.2 * (rng.next() - 0.5), 1.25) }); }
  chopsticks(b, { m: times(place(0.27, 0.214, -0.02, 0, 1.25, 0)), long: 0.78, color: '#8a5a34', tip: '#6b4224' });
}

// ----------------------------------------------------------------- curry

export function curryRice(tray) {
  const { solid: b, rng } = tray;
  const Y = platter(b, 0.95, 0.72, { round: 2.15, lip: 0.045, color: '#d0cabd', band: '#37567a' });
  const N = 6;
  // Rice on one side, a spoonful less of it with each piece gone; curry on the
  // other, run up against it.
  const hill = place(0.17, Y, 0.015, 0, 0.1, 0);
  const pool = (k) => {
    // k: how much of it is left.
    const edge = (a) => (0.225 + 0.06 * k) * (1 + 0.07 * noise(sin(a) * 1.4 + 3, k, cos(a) * 1.4) + 0.03 * noise(sin(a) * 4, 2, cos(a) * 4)) * (sin(a) > 0 ? 1.12 : 0.92) * (0.6 + 0.4 * k);
    b.surface({ u: b.n(70, 28), v: b.n(16, 8), closeU: true, poles: [false, true], m: place(-0.115 - 0.05 * (1 - k), Y, 0.0), look: { ...LOOKS.sauce, rough: 0.14, coat: 1, grain: 0.2 }, at: (s, t) => { const a = s * TAU; const f = cos((t * PI) / 2); const d = edge(a) * f; const [x, z] = [sin(a) * d, cos(a) * d * 0.98]; return [x, 0.02 * (1 - f ** 5) + 0.005 * noise(x * 14, 3, z * 14) * (1 - f), z]; }, shade: (v) => v.color.copy(ink('#8a480f')).lerp(ink('#5f2c08'), clamp(0.35 + 0.6 * noise(v.x * 9, 1, v.z * 9))).lerp(ink('#c0761f'), 0.35 * smooth(0.25, 0.6, noise(v.x * 26, 4, v.z * 26))) });
  };
  const dice = [];
  const g = [[-0.08, 0.1], [-0.2, 0.05], [-0.14, -0.1], [-0.03, -0.02], [-0.25, -0.07], [-0.09, 0.19], [-0.19, 0.16], [-0.05, -0.17], [-0.3, 0.05], [-0.15, 0.02], [-0.22, -0.16], [0.0, 0.1], [-0.12, -0.2], [-0.27, 0.14], [-0.02, -0.1], [-0.33, -0.03]];
  g.forEach(([x, z], i) => dice.push([x, z, i % 3, i]));
  const potato = die(b, 'curry potato', { ...LOOKS.flesh, rough: 0.3, coat: 0.6, grain: 0.35 }, { r: 0.24, uneven: 0.16, segs: 2 });
  const carrot = die(b, 'curry carrot', { ...LOOKS.flesh, rough: 0.2, coat: 0.85 }, { r: 0.22, uneven: 0.18, segs: 2 });
  const beef = die(b, 'curry beef', { ...LOOKS.meat, rough: 0.3, coat: 0.7, grain: 1 }, { r: 0.24, uneven: 0.24, segs: 2 });
  const sauced = (v) => v.color.lerp(ink('#8a480f'), clamp(0.75 * smooth(0.15, -0.35, v.y) + 0.45 * smooth(0.1, 0.5, noise(v.x * 3, v.y * 3, v.z * 3))));
  for (let k = 0; k < N; k++) {
    tray.piece();
    const left = k + 1;
    tray.only(left, left, () => pool(left / N));
    // Its rice, heap on heap.
    if (k % 2 === 0) { const j = k / 2; mound(b, { m: hill, R: [0.2, 0.222, 0.235][j], H: [0.05, 0.085, 0.125][j], y0: 0, n: [260, 330, 950][j], rng, steep: 0.55 }); }
    for (const [x, z, kind, i] of dice.slice(...[[0, 3], [3, 5], [5, 8], [8, 11], [11, 13], [13, 16]][k])) b.again([potato, carrot, beef][kind], { m: times(place(x, Y + 0.028, z, 0.6 * noise(i, 1, 1), i * 1.9, 0.6 * noise(i, 2, 2)), place(0, 0, 0, 0, 0, 0, [0.058, 0.05, 0.06][kind] * (1 + 0.12 * noise(i, 3, 3)), [0.044, 0.036, 0.046][kind])), color: ['#dcae52', '#d4600c', '#5c2f15'][kind], shade: sauced });
  }
  // Red pickles, a little heap of them, and parsley on the rice.
  const pickle = die(b, 'pickle', { ...LOOKS.flesh, rough: 0.2, coat: 0.9, soft: 0.6 }, { w: 0.022, h: 0.012, d: 0.015, uneven: 0.2 });
  for (let i = 0; i < some(b, 34, 16); i++) { const a = rng.next() * TAU; const d = 0.05 * sqrt(rng.next()); b.again(pickle, { m: place(0.24 + sin(a) * d, Y + 0.008 + 0.024 * (1 - d / 0.05) * rng.next(), -0.245 + cos(a) * d * 0.7, rng.next(), rng.next() * 6, rng.next()), color: ['#a8162a', '#c22c34', '#8a1024'][i % 3] }); }
}

// ------------------------------------------------------------- dumplings

export function dumplings(tray) {
  const { solid: b } = tray;
  // A steamer of bamboo: a hoop, another round its foot, and slats to stand on.
  const R = 0.455;
  const H = 0.15;
  const cane = { ...LOOKS.wood, rough: 0.45, coat: 0.25 };
  const [pale, deep] = [ink('#c9a261'), ink('#8f6530')];
  const wood = (v) => { const a = atan2(v.x, v.z); v.color.copy(pale).lerp(deep, clamp(0.2 + 0.4 * noise(a * 2.2, v.y * 120, 1) + 0.25 * noise(a * 9, v.y * 300, 5))); };
  b.turned([[R - 0.034, 0.0], [R - 0.006, 0], [R, 0.004], [R, 0.05], [R - 0.004, 0.0535], [R - 0.012, 0.0545], [R - 0.012, H - 0.006], [R - 0.016, H], [R - 0.03, H], [R - 0.034, H - 0.006], [R - 0.034, 0.03]], { segs: 96, least: 40, look: cane, shade: wood });
  b.turned([[R - 0.012, H - 0.045], [R - 0.003, H - 0.044], [R - 0.002, H - 0.012], [R - 0.012, H - 0.01]], { segs: 96, least: 40, look: cane, shade: wood });
  // Where the hoops are sewn together.
  for (const a of [0.5, 2.6, 4.4]) for (let i = 0; i < 5; i++) b.tube(bent([sin(a + i * 0.022) * (R + 0.0005), 0.008, cos(a + i * 0.022) * (R + 0.0005)], [sin(a + i * 0.022) * (R + 0.004), 0.028, cos(a + i * 0.022) * (R + 0.004)], [sin(a + i * 0.022 + 0.02) * (R + 0.0005), 0.047, cos(a + i * 0.022 + 0.02) * (R + 0.0005)], 4), { r: 0.0036, sides: 5, look: cane, color: '#a77c40' });
  const base = 0.052;
  for (let i = 0; i < 15; i++) {
    const z = ((i + 0.5) / 15 - 0.5) * (R - 0.036) * 2;
    const long = 2 * sqrt(max(0, (R - 0.034) ** 2 - z * z));
    if (long > 0.12) board(b, long, 0.045, { h: 0.008, color: '#c39a58', dark: '#8a602c', fill: [6, 1, 3], m: place(0, base - 0.004, z) });
  }
  // Paper with holes in it under them.
  sheet(b, { u: b.n(60, 30), v: b.n(5, 3), closeU: true, poles: [false, true], flip: true, thick: 0.001, look: LOOKS.paper, color: '#cfc3a6', at: (s, t) => { const a = s * TAU; const d = 0.39 * (1 - t); return [sin(a) * d, base + 0.003 + 0.004 * smooth(0.3, 0, t) * noise(sin(a) * 5, 1, cos(a) * 5), cos(a) * d]; } });
  const [dough, shade, wet] = [ink('#d9d1bf'), ink('#b3a68c'), ink('#e0dacb')];
  const FOLDS = 17;
  const bun = (m, seed) => {
    const r = 0.128;
    const pleat = (a, k) => { const g = a * FOLDS + 5.5 * smooth(0.25, 1, k) + seed; const saw = ((g / TAU) % 1 + 1) % 1; return saw < 0.72 ? saw / 0.72 : (1 - saw) / 0.28; };
    const side = (k) => { // up its side from the paper: fat, drawn together at the top
      const f = k * PI * 0.5;
      const x = k < 0.12 ? 0.8 + 0.2 * sin((k / 0.12) * (PI / 2)) : cos(((k - 0.12) / 0.88) * (PI / 2)) ** 0.62;
      return [x, 0.86 * sin(f) ** 1.25 * 0.8 + 0.1 * smooth(0.82, 1, k)];
    };
    b.surface({ u: b.n(FOLDS * 8, 68), v: b.n(26, 11), closeU: true, m, look: { ...LOOKS.dough, rough: 0.36, coat: 0.4, soft: 0.6, grain: 0.06, pores: 0 }, at: (s, t) => {
      const a = s * TAU;
      const [x, y] = side(t);
      const p = pleat(a, t);
      const deepIn = 0.17 * smooth(0.3, 0.75, t) * smooth(1.02, 0.86, t);
      const w = r * max(0.07, x) * (1 - deepIn * (1 - p)) * (1 + 0.02 * noise(sin(a) + seed, 1, cos(a)));
      const turn = 0.9 * smooth(0.6, 1, t);
      return [sin(a + turn) * w, r * y * (1 + 0.03 * p * smooth(0.5, 0.9, t)), cos(a + turn) * w];
    }, shade: (v) => {
      const p = pleat(v.s * TAU, v.t);
      v.color.copy(dough).lerp(shade, 0.65 * (1 - smooth(0, 0.35, p)) * smooth(0.32, 0.7, v.t)).lerp(wet, 0.4 * smooth(0.3, 0, v.t)).lerp(ink('#c2a88a'), 0.22 * smooth(0.0, 0.5, noise(v.x * 9, v.y * 9, v.z * 9 + seed)) * smooth(0.5, 0.1, v.t));
    } });
    // The little twist on top.
    b.ball({ r: [0.0145, 0.012, 0.0145], w: 16, h: 9, m: times(m, place(0, r * 0.795, 0)), push: (o) => 0.0022 * sin(atan2(o.x, o.z) * 6 + o.y * 260), look: { ...LOOKS.dough, rough: 0.4, soft: 0.6, grain: 0.05, pores: 0 }, color: '#d5ccb9' });
  };
  for (const i of [3, 2, 4, 1, 5, 0, 6]) {
    tray.piece();
    const a = (i / 6) * TAU + 0.5;
    const d = i === 6 ? 0 : 0.272;
    bun(place(sin(a) * d, base + 0.004, cos(a) * d, 0, i * 2.1, 0, 1 + 0.03 * noise(i, 1, 1)), i * 1.7);
  }
}

// ------------------------------------------------------------- spaghetti

export function spaghetti(tray) {
  const { solid: b, rng } = tray;
  const floor = bowl(b, { r: 0.45, h: 0.1, foot: 0.52, thick: 0.013, open: 0.95, color: '#d2ccc0', band: '#7d5a3c' });
  const y = floor(0, 0);
  for (const [n, R, H, y0] of [[30, 0.25, 0.05, 0], [34, 0.262, 0.085, 0.006], [40, 0.25, 0.115, 0.014]]) {
    tray.piece();
    noodles(b, { n, r: 0.0094, R, H, y0: y + y0, turns: 0.95, rng, color: '#dcb25c', loose: 0.75, layers: 3, floor, look: { ...LOOKS.noodle, rough: 0.3, coat: 0.55 } });
  }
  const nest = heights(b, 0.03, y);
  const top = (x, z) => max(y + 0.15 * sqrt(max(0.02, 1 - (x * x + z * z) / 0.0625)), nest(x, z) - 0.012);
  const [red, deep, oil] = [ink('#ab2a0e'), ink('#6e1507'), ink('#d8702a')];
  const ragu = { ...LOOKS.sauce, rough: 0.2, coat: 0.85, grain: 0.35 };
  tray.piece();
  // Its sauce, with bits of tomato and meat in it, run down between them.
  b.surface({ u: b.n(76, 28), v: b.n(24, 10), closeU: true, poles: [false, true], look: ragu, at: (s, t) => { const a = s * TAU; const f = 1 - t; const d = 0.2 * (1 + 0.16 * noise(sin(a) * 1.6, 2, cos(a) * 1.6) + 0.1 * noise(sin(a) * 4.4, 6, cos(a) * 4.4)) * f; const [x, z] = [sin(a) * d, cos(a) * d]; return [x, top(x, z) + 0.016 * (1 - f ** 6) - 0.012 * f ** 8, z]; }, push: (o) => 0.008 * fbm(o.x * 24, o.y * 24, o.z * 24, 2), shade: (v) => v.color.copy(red).lerp(deep, clamp(0.35 + 0.8 * noise(v.x * 22, v.y * 22, v.z * 22))).lerp(oil, 0.5 * smooth(0.3, 0.65, noise(v.x * 34, 8, v.z * 34))) });
  const bit = die(b, 'ragu', { ...LOOKS.meat, grain: 1, rough: 0.34, coat: 0.6 }, { r: 0.3, uneven: 0.3 });
  for (let i = 0; i < some(b, 46, 18); i++) { const [x, z] = inRound(0.17)(rng); b.again(bit, { m: place(x, top(x, z) + 0.016, z, rng.next() * 3, rng.next() * 6, 0, 0.012 + 0.012 * rng.next()), color: ['#6a2a12', '#8a3414', '#b3300f'][i % 3] }); }
  // Meatballs, two at a time.
  const ball = (x, z, up, seed) => {
    const r = 0.056;
    b.ball({ r, w: 34, h: 22, m: place(x, top(x, z) + r * 0.75 + up, z, seed, seed * 2, 0), push: (o) => 0.0075 * fbm(o.x * 26 + seed, o.y * 26, o.z * 26, 3), look: { ...LOOKS.meat, rough: 0.4, coat: 0.5, grain: 0.9 }, shade: (v) => v.color.copy(ink('#75391a')).lerp(ink('#421a0a'), clamp(0.4 + 0.9 * noise(v.x * 30 + seed, v.y * 30, v.z * 30))).lerp(red, 0.8 * smooth(0.0, 0.35, noise(v.x * 13 + seed, v.y * 13, v.z * 13))) });
  };
  tray.piece();
  ball(-0.115, 0.055, 0, 2);
  ball(0.115, 0.075, 0, 6);
  tray.piece();
  ball(0.085, -0.1, 0, 4);
  ball(-0.08, -0.09, 0, 9);
  ball(0.0, 0.01, 0.024, 12);
  // Cheese grated over it, and basil.
  strands(b, { n: 70, rng, long: 0.015, r: 0.0019, sides: 4, steps: 3, curl: 1.6, heap: 0.004, spot: (g) => inRound(0.17)(g), floor: heights(b, 0.02, y), colors: ['#e0d3ac', '#d9c78f', '#e6dcbd'], look: { ...LOOKS.icing, soft: 0.5 } });
  const peak = heights(b, 0.02, y)(0, 0);
  basil(b, { m: place(-0.006, peak, 0.0, 0, 0.5, 0.28), long: 0.1, seed: 2 });
  basil(b, { m: place(-0.004, peak, -0.004, 0, 2.9, 0.24), long: 0.085, seed: 5 });
  basil(b, { m: place(0, peak + 0.002, -0.006, 0, 4.6, 0.36), long: 0.07, seed: 8 });
}
