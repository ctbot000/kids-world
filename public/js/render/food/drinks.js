// The real drinks (shared/food.js): juice from a jug, lemonade over ice, bubble
// tea, a pot of tea and more. Each takes a tray to mix itself into
// (render/sweets/recipes.js Tray). They are drunk down a sip at a time: how
// high the drink still stands is mixed in for each (sips), and all else stays.
//
// A drink nothing is seen through (milk, a smoothie) is of what is solid; one
// that is clear (lemonade, cola) is a gel, with its ice and its slices of lemon
// seen in it. The glass is drawn round them last.
import { board, dollop, plate, stamp, strawberry, swirl } from '../sweets/tableware.js';
import { bent, blend, citrus, clamp, die, filled, fine, iceCube, ink, inRound, leaf, lerp, LOOKS, noise, pile, place, sheet, smooth, some, spoon, TAU, times, tumbler } from './larder.js';
import { berry, halfCitrus, kiwiFace, lemon, LEMON, MELON, melonRind, orange, PEEL } from './fruits.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;

const ORANGE = { rind: PEEL.color, pith: '#e9d9b0', pulp: '#ea8f1e', deep: '#d2690a' };
const YELLOW = { rind: LEMON.color, pith: LEMON.pith, pulp: LEMON.pulp, deep: LEMON.juice };
const LIME = { rind: '#4f8a24', pith: '#d3dba6', pulp: '#b4c964', deep: '#86a63a' };

// A drink in so many glasses, so many sips in each, the last glass drunk first:
// make(i, k) mixes in what is in the i'th with k of it left, from 1 (full)
// down to 0 (gone).
function sips(tray, glasses, each, make) {
  const all = glasses * each;
  for (let i = 0; i < glasses; i++) {
    for (let j = 0; j <= each; j++) tray.only(j ? i * each + j : 0, j < each ? i * each + j : all, () => make(i, j / each));
  }
  tray.pieces += all;
}

// A straw from a up to c, bent at `knee` on the way, striped round.
function straw(b, { m, pts, r = 0.0088, colors = ['#c9202c', '#ddd8ce'], n = 8, look = LOOKS.paper }) {
  const N = fine(b) ? n : 4;
  const line = [];
  for (let i = 0; i < pts.length - 1; i++) { const k = b.n(20, 7); for (let j = 0; j < k; j++) line.push([0, 1, 2].map((a) => lerp(pts[i][a], pts[i + 1][a], j / k))); }
  line.push(pts.at(-1));
  const long = line.reduce((s, p, i) => s + (i ? hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1], p[2] - line[i - 1][2]) : 0), 0);
  b.tube(line, { r, sides: N, twist: colors.length > 1 ? long * 7 : 0, open: true, m, look: { ...look, coat: 0.3 }, ...(colors.length > 1 ? { paint: (i) => colors[Math.floor((i / N) * 4) % 2 ? 1 : 0] } : { color: colors[0] }) });
  // (Its inside, seen at the top.)
  const [p, q] = [line.at(-1), line.at(-3)];
  b.tube([q, p], { r: r * 0.82, sides: N, open: true, m, flip: true, look: LOOKS.paper, color: blend(colors.at(-1), '#2a2018', 0.45) });
}

// A sprig of mint from m upwards, about s across.
function mint(b, { m, s = 0.055, seed = 1 }) {
  for (let i = 0; i < 6; i++) {
    const top = i > 3;
    leaf(b, { m: times(m, place(0, top ? s * 0.3 : 0, 0, 0, i * (PI / 2) + (top ? 0.8 : i > 1 ? 0.2 : 0) + seed, top ? 0.9 : 0.32 + 0.2 * noise(i, seed, 1))), long: s * (top ? 0.6 : 1), wide: s * (top ? 0.4 : 0.66), fold: 0.3, bend: 0.4, wave: 0.6, rows: 10, cols: 8, half: (t) => sin(PI * min(1, 0.05 + 0.92 * t ** 0.85)) ** 0.7 * (1 - 0.06 * abs(sin(t * 26))), veins: 8, color: '#2f7327', pale: '#7fb556', back: '#5f9a44', seed: seed + i });
  }
}

// A slice of a fruit on the rim of a glass: r across, hung over it at angle a.
const onRim = (b, { m, wide, h, a, r, ...cut }) => citrus(b, { m: times(m, place(sin(a) * wide, h + r * 0.35, cos(a) * wide, 0, a - PI / 2, 0), place(0, 0, 0, -PI / 2, 0, 0), place(0, 0.004, 0)), r, thick: 0.008, ...cut });

// Ice in a glass: so many cubes, from a level down (level: how high the drink
// stands; they float, a little out of it).
function ice(b, { m, wide, level, n, w = 0.05, seed = 1 }) {
  for (let i = 0; i < n; i++) {
    const y = level + w * 0.12 - Math.floor(i / 2) * w * 0.82 - (i % 2) * w * 0.2;
    if (y < w * 0.8) break;
    const a = i * 2.6 + seed;
    const d = max(0, wide(y) - w * 0.74);
    b.again(iceCube(b, w), { m: times(m, place(sin(a) * d, y, cos(a) * d, 0.7 * noise(i, seed, 1), a + noise(i, seed, 4), 0.7 * noise(i, seed, 7))) });
  }
}

// ----------------------------------------------------------- orange juice

export function orangeJuice(tray) {
  const { solid: b, clear: g } = tray;
  const juice = { ...LOOKS.milk, rough: 0.14, soft: 0.6, grain: 0.14, fine: 0.6 };
  const pulp = (v) => v.color.copy(ink('#e58a0c')).lerp(ink('#d06d04'), clamp(0.35 + 0.5 * noise(v.x * 24, v.y * 24, v.z * 24)));
  // A jug, its lip drawn out to pour from, and its handle behind.
  const jug = place(0.17, 0, 0.12, 0, 2.5, 0);
  const H = 0.46;
  const wide = (y) => { const k = clamp(y / H); return 0.125 + 0.026 * sin(min(1, k * 1.9) * PI) - 0.044 * smooth(0.42, 0.76, k) + 0.022 * smooth(0.8, 1, k); };
  const rows = [0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2, 0.23, 0.26, 0.29, 0.315, 0.34, 0.36, 0.38, 0.4, 0.42, 0.445];
  const lip = (a, k) => 1 + 0.3 * smooth(0.5, 1, k) * exp(-(((((a + PI) % TAU + TAU) % TAU - PI) / 0.4) ** 2));
  const pts = [[0, 0.004], [0.1, 0.004], [0.112, 0], [0.12, 0.003], ...rows.map((y) => [wide(y), y]), [wide(H), H - 0.002], [wide(H) - 0.003, H], [wide(H) - 0.007, H - 0.002], ...rows.slice(1).reverse().map((y) => [wide(y) - 0.007, y]), [0.1, 0.026], [0, 0.022]];
  g.turned(pts, { segs: 60, least: 26, m: jug, look: LOOKS.glass, ripple: (a, t) => { const y = pts[Math.round(t * (pts.length - 1))][1]; return lip(a, clamp((y - 0.34) / 0.12)) - 1; } });
  g.tube(Array.from({ length: b.n(22, 10) + 1 }, (_, i, n = b.n(22, 10)) => { const t = i / n; return [0, lerp(0.4, 0.1, t) + 0.03 * sin(t * PI), -(wide(lerp(0.4, 0.1, t)) - 0.004 + 0.088 * sin(t * PI) ** 0.62)]; }), { r: (t, a) => 0.0125 * (1 - 0.18 * cos(a * 2)), sides: b.n(12, 7), open: true, m: jug, look: LOOKS.glass });
  // A glass poured out of it, a slice on its rim.
  const at = place(-0.2, 0, -0.08);
  const T = tumbler(g, { m: at, r0: 0.082, r1: 0.1, h: 0.3 });
  sips(tray, 2, 3, (i, k) => {
    if (!k) return;
    if (!i) filled(b, { m: jug, wide: (y) => wide(y) + 0.0024, ys: rows, segs: 60, y0: 0.0235, y1: lerp(0.03, 0.345, k), look: juice, color: '#e58a0c', shade: pulp, rows: 14 });
    else filled(b, { m: at, wide: T.full, ys: T.ys, y0: T.floor + 0.001, y1: lerp(T.floor + 0.015, 0.255, k), look: juice, color: '#e58a0c', shade: pulp });
  });
  onRim(b, { m: at, wide: 0.097, h: T.h, a: 2.35, r: 0.068, ...ORANGE, seed: 3 });
  straw(b, { m: at, pts: [[0.045, 0.035, 0.03], [-0.045, 0.37, -0.02], [-0.105, 0.42, -0.045]], colors: ['#4f8f3a', '#ddd8ce'] });
  orange(b, { m: place(-0.35, 0.091, 0.24, 0.3, 1, 0.2), r: 0.095, seed: 3, leafy: true });
  halfCitrus(b, { m: place(0.02, 0.0865, -0.29, -0.8, -0.2, 0), r: 0.088, ...ORANGE, color: ORANGE.rind, juice: ORANGE.deep, seed: 5 });
  halfCitrus(b, { m: place(0.255, 0.0865, -0.25, -0.55, 0.5, 0), r: 0.088, ...ORANGE, color: ORANGE.rind, juice: ORANGE.deep, seed: 9 });
}

// -------------------------------------------------------------- lemonade

export function lemonade(tray) {
  const { solid: b, gel, clear: g } = tray;
  const at = [place(0.19, 0, 0.09), place(-0.18, 0, -0.06)];
  const H = 0.42;
  const T = at.map((m) => tumbler(g, { m, r0: 0.098, r1: 0.122, h: H, base: 0.026 }));
  sips(tray, 2, 3, (i, k) => {
    const m = at[i];
    const { wide, floor } = T[i];
    const level = lerp(floor + 0.012, 0.35, k);
    if (k) filled(gel, { m, wide, y0: floor + 0.001, y1: level, look: { ...LOOKS.gummy, rough: 0.06, coat: 0.8, grain: 0, soft: 1 }, color: '#e6d98e', top: '#e9dfa2' });
    // (The ice is left a little longer than the drink.)
    ice(b, { m, wide, level: max(level, floor + 0.03), n: k ? 6 : 2, w: 0.062, seed: i * 2 + 1 });
    // Slices of lemon against the glass.
    if (k) for (const [a, y, j] of [[3.5, 0.13, 0], [2.4, 0.24, 1], [4.6, 0.27, 2], [0.4, 0.18, 3]]) if (y + 0.02 < level) citrus(b, { m: times(m, place(sin(a + i) * (wide(y) - 0.016), y, cos(a + i) * (wide(y) - 0.016), 0, a + i, 0), place(0, 0, 0, PI / 2, j, 0)), r: 0.056, thick: 0.006, ...(j === 1 ? LIME : YELLOW), seed: j + i * 5 });
    if (k === 1) mint(b, { m: times(m, place(i ? -0.055 : 0.05, 0.372, 0.02)), s: 0.09, seed: i * 3 + 1 });
  });
  at.forEach((m, i) => {
    onRim(b, { m, wide: 0.119, h: H, a: i ? 3.9 : 2.5, r: 0.068, ...YELLOW, seed: 3 + i * 4 });
    straw(b, { m, pts: [[0.05 - 0.09 * i, 0.04, 0.03], [i ? 0.05 : -0.06, 0.49, -0.02], [i ? 0.105 : -0.125, 0.535, -0.04]], colors: i ? ['#d0a512', '#ddd8ce'] : ['#c9202c', '#ddd8ce'], r: 0.0098 });
  });
  lemon(b, { m: times(place(-0.33, 0.0765, 0.26, 0, 0.5, 0), place(0, 0, 0, 0, 0, 1.45)), r: 0.074, seed: 2 });
  halfCitrus(b, { m: place(0.12, 0.072, -0.27, -0.8, -0.3, 0), r: 0.073, color: LEMON.color, deep: LEMON.deep, pith: LEMON.pith, pulp: LEMON.pulp, juice: LEMON.juice, seed: 4 });
  halfCitrus(b, { m: place(0.325, 0.072, -0.22, -0.55, 0.45, 0), r: 0.073, color: LEMON.color, deep: LEMON.deep, pith: LEMON.pith, pulp: LEMON.pulp, juice: LEMON.juice, seed: 8 });
}

// ------------------------------------------------------------------ cola

export function cola(tray) {
  const { solid: b, clear: g } = tray;
  // A bottle of it at the back, and a tall glass with ice.
  const bottle = place(0.2, 0, 0.1);
  const TOP = 0.72;
  const wide = (y) => lerp(0.104, 0.034, smooth(0.36, 0.62, y)) - 0.007 * exp(-(((y - 0.13) / 0.05) ** 2));
  const rows = [0.012, 0.04, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.2, 0.24, 0.32, 0.36, 0.39, 0.42, 0.45, 0.48, 0.51, 0.54, 0.57, 0.6, 0.63, 0.66];
  g.turned([[0, 0.012], [0.07, 0.008], [0.086, 0], [0.098, 0.003], ...rows.map((y) => [wide(y), y]), [0.034, 0.675], [0.0395, 0.68], [0.0395, 0.69], [0.034, 0.695], [0.034, 0.71]], { segs: 48, least: 22, m: bottle, look: LOOKS.glass });
  // Its cap, crimped, and a plain paper label with a star on it.
  b.turned([[0.0395, 0.698], [0.0425, 0.7], [0.041, 0.716], [0.036, 0.7225], [0.02, 0.724], [0, 0.724]], { segs: 63, least: 30, ripple: (a, t) => 0.05 * cos(a * 21) * smooth(0.5, 0.1, t), m: bottle, look: { ...LOOKS.steel, rough: 0.35, metal: 0.5, coat: 0.5 }, color: '#b01c20' });
  const label = (y0, y1, out, color) => b.surface({ u: b.n(72, 28), v: b.n(8, 4), closeU: true, m: bottle, look: { ...LOOKS.paper, coat: 0.2, rough: 0.5 }, color, at: (s, t) => { const a = s * TAU; const y = lerp(y0, y1, t); const r = wide(y) + out; return [sin(a) * r, y, cos(a) * r]; } });
  label(0.2, 0.335, 0.0036, '#d3c6a6');
  for (const [y, h] of [[0.208, 0.009], [0.221, 0.003], [0.311, 0.003], [0.318, 0.009]]) label(y, y + h, 0.0042, '#6b3a1c');
  for (let i = 0; i < 4; i++) b.slab(Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * TAU; const r = k % 2 ? 0.0105 : 0.026; return [r * sin(-a), r * cos(a)]; }), 0.0022, { bevel: 0.0005, steps: 1, m: times(bottle, place(0, 0, 0, 0, (i / 4) * TAU + 0.45, 0), place(0, 0.267, -wide(0.267) - 0.0046)), look: LOOKS.paper, color: '#6b3a1c' });
  const at = place(-0.19, 0, -0.07);
  const H = 0.42;
  const T = tumbler(g, { m: at, r0: 0.09, r1: 0.128, h: H, base: 0.03, bulge: 0.01 });
  const brown = { ...LOOKS.broth, rough: 0.06, soft: 0.5 };
  const [c, d] = [ink('#4c1404'), ink('#240802')];
  // (Redder where it is thin, up by the glass.)
  const deep = (v) => v.color.copy(d).lerp(c, smooth(0.0, 0.5, v.y) * 0.8 + 0.2);
  sips(tray, 2, 3, (i, k) => {
    if (!i) {
      if (k) filled(b, { m: bottle, wide: (y) => wide(y) + 0.0024, ys: rows, segs: 48, y0: 0.013, y1: lerp(0.03, 0.56, k), look: brown, color: '#4c1404', shade: deep });
      return;
    }
    const level = lerp(T.floor + 0.012, 0.355, k);
    ice(b, { m: at, wide: T.wide, level: max(level, T.floor + 0.035), n: k ? 7 : 2, w: 0.066, seed: 4 });
    if (!k) return;
    const R = T.wide(level);
    filled(b, { m: at, wide: T.full, ys: T.ys, segs: 48, y0: T.floor + 0.001, y1: level, look: brown, color: '#4c1404', shade: (v) => { deep(v); if (v.y > level - 0.004) v.color.lerp(ink('#a87c50'), 0.85 * smooth(R * 0.9, R * 0.99, hypot(v.x, v.z))); } });
    // Bubbles of its fizz, round the glass.
    const bubble = stamp('bubble', b.q, (s) => s.ball({ r: 1, w: 7, h: 5, look: { ...LOOKS.candy, soft: 0.5 } }));
    for (let i = 0; i < some(b, 150, 50); i++) {
      const a = i * 2.39996;
      const far = (R - 0.004) * (1 - 0.13 * ((i * 0.37) % 1) ** 2);
      b.again(bubble, { m: times(at, place(sin(a) * far, level - 0.001, cos(a) * far, 0, 0, 0, 0.0036 * (0.6 + 0.8 * ((i * 0.77) % 1)))), color: '#c4a27a' });
    }
  });
  onRim(b, { m: at, wide: 0.125, h: H, a: 2.7, r: 0.066, ...YELLOW, seed: 2 });
  straw(b, { m: at, pts: [[-0.05, 0.045, 0.02], [0.06, 0.5, -0.03], [0.128, 0.545, -0.05]], r: 0.0105 });
}

// ------------------------------------------------------------------ milk

export function milkBottle(tray) {
  const { solid: b, clear: g } = tray;
  const bottle = place(0.16, 0, 0.1);
  const wide = (y) => lerp(0.13, 0.058, smooth(0.27, 0.45, y)) + 0.012 * smooth(0.5, 0.55, y);
  const rows = [0.014, 0.05, 0.12, 0.2, 0.27, 0.29, 0.31, 0.33, 0.35, 0.37, 0.39, 0.41, 0.43, 0.45, 0.49, 0.52, 0.55];
  g.turned([[0, 0.012], [0.09, 0.008], [0.11, 0], [0.124, 0.004], ...rows.map((y) => [wide(y), y]), [0.074, 0.562], [0.0745, 0.575], [0.071, 0.582], [0.066, 0.58], ...[0.55, 0.49, 0.45, 0.42, 0.39, 0.36].map((y) => [wide(y) - 0.0065, y])], { segs: 52, least: 24, m: bottle, look: LOOKS.glass });
  // String round its neck, tied in a bow, with a paper tag.
  b.tube(Array.from({ length: b.n(80, 34) }, (_, i, n = b.n(80, 34)) => { const t = i / (n - 1); const a = t * TAU * 3; return [sin(a) * 0.0612, 0.462 + t * 0.014, cos(a) * 0.0612]; }), { r: 0.0036, sides: 5, m: bottle, look: LOOKS.cloth, color: '#a08050' });
  const knot = times(bottle, place(-0.012, 0.468, -0.063));
  for (const s of [-1, 1]) {
    b.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * TAU; return [s * (0.026 - 0.026 * cos(a)), 0.016 * sin(a) - 0.006 * (1 - cos(a)), -0.004 - 0.004 * (1 - cos(a))]; }), { r: 0.0034, sides: 5, m: knot, look: LOOKS.cloth, color: '#a08050' });
    b.tube(bent([0, 0, -0.004], [s * 0.012, -0.02, -0.016], [s * 0.026, -0.062, -0.03], 6), { r: 0.0032, sides: 5, m: knot, look: LOOKS.cloth, color: '#a08050' });
  }
  b.slab([[-0.034, 0], [0.034, 0], [0.034, 0.062], [0.018, 0.08], [-0.018, 0.08], [-0.034, 0.062]], 0.002, { bevel: 0.0006, steps: 1, holes: [Array.from({ length: 9 }, (_, i) => [0.005 * cos((-i / 9) * TAU), 0.066 + 0.005 * sin((-i / 9) * TAU)])], m: times(bottle, place(0.02, 0.36, -0.122, -0.2, 0.1, -0.12)), look: LOOKS.paper, color: '#bfa273' });
  // (A heart on it.)
  b.slab(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return [0.00088 * 16 * sin(a) ** 3 * -1, 0.00088 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]; }), 0.0032, { bevel: 0.0006, steps: 1, m: times(bottle, place(0.02, 0.36, -0.122, -0.2, 0.1, -0.12), place(0, 0.032, 0)), look: LOOKS.card, color: '#a8323a' });
  const at = place(-0.2, 0, -0.08);
  const T = tumbler(g, { m: at, r0: 0.09, r1: 0.112, h: 0.31 });
  const white = '#d9d3c7';
  sips(tray, 2, 3, (i, k) => {
    if (!k) return;
    if (!i) filled(b, { m: bottle, wide: (y) => wide(y) + 0.0024, ys: rows, segs: 52, y0: 0.0135, y1: lerp(0.03, 0.5, k), look: LOOKS.milk, color: white });
    else filled(b, { m: at, wide: T.full, ys: T.ys, segs: 48, y0: T.floor + 0.001, y1: lerp(T.floor + 0.014, 0.262, k), look: LOOKS.milk, color: white });
  });
  straw(b, { m: at, pts: [[0.05, 0.04, 0.03], [-0.05, 0.38, -0.02], [-0.115, 0.425, -0.04]], colors: ['#3a78a8', '#ddd8ce'], r: 0.0098 });
}

// -------------------------------------------------------------- smoothies

export function smoothies(tray) {
  const { solid: b, clear: g } = tray;
  // Three of them on a board: strawberry, mango and blueberry.
  const Y = board(b, 0.9, 0.36, { h: 0.028, color: '#a87a4a', dark: '#6f4626' });
  const kinds = [
    { x: 0.29, color: '#d0637e', deep: '#a83252', bits: '#e6a0b0' },
    { x: 0, color: '#e2a024', deep: '#c97c10', bits: '#ecc566' },
    { x: -0.29, color: '#7d5a9a', deep: '#4c2f6e', bits: '#a88cc0' },
  ];
  const H = 0.36;
  const at = kinds.map(({ x }, i) => place(x, Y, 0.02 - 0.02 * (i % 2)));
  const T = at.map((m) => tumbler(g, { m, r0: 0.072, r1: 0.118, h: H, base: 0.028, bulge: 0.012 }));
  const thick = { ...LOOKS.cream, rough: 0.3, coat: 0.5, soft: 0.5, grain: 0.3, fine: 0.6 };
  // What each is made of, on top of it: a strawberry, mango and blueberries.
  const top = H - 0.002;
  const mango = die(b, 'mango', { ...LOOKS.flesh, rough: 0.2, coat: 0.8, soft: 0.6 }, { r: 0.22, uneven: 0.14, segs: 2 });
  const onTop = [
    () => {
      strawberry(b, { m: times(at[0], place(-0.03, top + 0.042, -0.035, -0.5, 0.3, 0.35, 0.115)), seed: 4 });
      mint(b, { m: times(at[0], place(-0.065, top + 0.01, 0.03)), s: 0.05, seed: 2 });
    },
    () => {
      for (const [x, y, z, i] of [[0.0, 0.02, -0.04, 0], [0.045, 0.02, -0.01, 1], [-0.03, 0.02, 0.0, 2], [0.012, 0.055, -0.015, 3]]) b.again(mango, { m: times(at[1], place(x, top + y, z, 0.5 * noise(i, 1, 1), i * 1.3, 0.4 * noise(i, 2, 1), 0.044)), color: i % 2 ? '#e0941a' : '#e6a628' });
      mint(b, { m: times(at[1], place(0.025, top + 0.066, 0.02)), s: 0.05, seed: 4 });
    },
    () => {
      for (const [x, y, z, i] of [[0.0, 0.016, -0.045, 0], [-0.04, 0.016, -0.01, 1], [0.035, 0.016, -0.005, 2], [-0.005, 0.02, 0.022, 3], [-0.004, 0.048, -0.014, 4]]) b.again(berry(b), { m: times(at[2], place(x, top + y, z, 0.8 * noise(i, 1, 1), i, 0.8 * noise(i, 4, 1), 0.026)) });
      mint(b, { m: times(at[2], place(-0.045, top + 0.02, 0.03)), s: 0.05, seed: 6 });
    },
  ];
  sips(tray, 3, 2, (i, k) => {
    if (!k) return;
    const { color, deep, bits } = kinds[i];
    const [c, d, p] = [ink(color), ink(deep), ink(bits)];
    const y1 = lerp(T[i].floor + 0.02, 0.335, k);
    const shade = (v) => v.color.copy(c).lerp(d, clamp(0.25 + 0.55 * noise(v.x * 18 + i * 9, v.y * 12, v.z * 18))).lerp(p, 0.75 * smooth(0.42, 0.62, noise(v.x * 70, v.y * 70 + i * 9, v.z * 70)));
    filled(b, { m: at[i], wide: T[i].full, ys: T[i].ys.flatMap((y, k, all) => (k ? [(all[k - 1] + y) / 2, y] : [y])), segs: 48, y0: T[i].floor + 0.001, y1, look: { ...thick, coat: 0.85, rough: 0.2 }, color, shade });
    if (k < 1) return;
    // Poured, it stands up a little in the middle.
    dollop(b, { m: times(at[i], place(0, y1 - 0.004, 0)), r: 0.085, h: 0.026, wavy: 0.12, lumps: 0.008, seed: i + 2, look: thick, color, shade });
    onTop[i]();
  });
  straw(b, { m: at[0], pts: [[0.03, 0.06, 0], [0.055, 0.46, 0.03]], r: 0.0135, colors: ['#c2283a', '#ddd8ce'] });
  straw(b, { m: at[1], pts: [[-0.02, 0.06, 0], [-0.055, 0.46, 0.03]], r: 0.0135, colors: ['#d0861a', '#ddd8ce'] });
  straw(b, { m: at[2], pts: [[0.03, 0.06, 0], [0.055, 0.46, 0.03]], r: 0.0135, colors: ['#5c3f86', '#ddd8ce'] });
}

// ------------------------------------------------------------ bubble tea

export function bubbleTea(tray) {
  const { solid: b, clear: g } = tray;
  const at = [place(0.2, 0, 0.07, 0, 0.6, 0), place(-0.19, 0, -0.06, 0, 2, 0)];
  const H = 0.46;
  const wide = (y) => lerp(0.106, 0.148, clamp(y / H));
  // Cups of thin clear plastic, a dome on each with a hole for the straw.
  at.forEach((m) => {
    g.turned([[0, 0.006], [0.085, 0.006], [0.098, 0], [0.105, 0.002], ...[0.02, 0.08, 0.16, 0.24, 0.32, 0.4].map((y) => [wide(y), y]), [wide(H), H], [wide(H) + 0.006, H + 0.002], [wide(H) + 0.007, H + 0.008], [wide(H) + 0.002, H + 0.011]], { segs: 52, least: 24, m, look: LOOKS.glass });
    g.turned([[wide(H) + 0.009, H + 0.002], [wide(H) + 0.01, H + 0.012], [wide(H) + 0.002, H + 0.016], [wide(H) - 0.004, H + 0.03], [0.137, H + 0.062], [0.112, H + 0.095], [0.072, H + 0.117], [0.036, H + 0.125], [0.034, H + 0.121]], { segs: 52, least: 24, m, look: LOOKS.glass });
  });
  const pearl = stamp('tapioca', b.q, (s) => s.ball({ r: 1, w: 14, h: 9, look: { ...LOOKS.gummy, rough: 0.12, coat: 1, soft: 0.7, grain: 0 }, shade: (v) => v.color.copy(ink('#2c1208')).lerp(ink('#6b3012'), 0.6 * smooth(0.5, 1, abs(v.z))) }));
  const kinds = [
    // Milk tea with brown sugar run down the inside of the cup; and taro.
    { tea: ink('#bd8f64'), top: ink('#d5b593'), run: ink('#5b2a0e'), much: 0.95 },
    { tea: ink('#a98bbd'), top: ink('#cbb8d4'), run: ink('#dcd2de'), much: 0.6 },
  ];
  sips(tray, 2, 3, (i, k) => {
    if (!k) return;
    const m = at[i];
    const { tea, top, run, much } = kinds[i];
    const y1 = lerp(0.1, 0.425, k);
    filled(b, { m, wide: (y) => wide(y) - 0.003, y0: 0.008, y1, look: { ...LOOKS.milk, rough: 0.2, soft: 0.5 }, color: tea, segs: 84, rows: 26, shade: (v) => {
      const a = atan2(v.x, v.z);
      if (hypot(v.x, v.z) < wide(v.y) - 0.012) { v.color.copy(tea).lerp(top, 0.4); return; }
      v.color.copy(tea).lerp(top, smooth(0.18, 0.42, v.y + 0.04 * noise(sin(a) * 2, i, cos(a) * 2)));
      const streak = smooth(0.12, 0.5, noise(sin(a) * 4.2 + i * 7, v.y * 2.1, cos(a) * 4.2) + 0.35 * noise(sin(a) * 9, v.y * 5, cos(a) * 9 + i));
      v.color.lerp(run, much * streak * smooth(0.0, 0.14, v.y)).lerp(run, 0.55 * smooth(0.1, 0.05, v.y) * (i ? 0.2 : 1));
    } });
    // Pearls of tapioca at the bottom, up against the side.
    const n = Math.round(some(b, 58, 40) * lerp(0.5, 1, k));
    for (let j = 0; j < n; j++) {
      const a = j * 2.39996 + i;
      const y = 0.0305 + 0.1 * (j / 58) + 0.012 * noise(j * 3, i, 1);
      const R = wide(y) - 0.0052;
      b.again(pearl, { m: times(m, place(sin(a) * R, y, cos(a) * R, 0, a, 0, 0.0185, 0.0185, 0.0032)) });
    }
    // And its foam on top.
    if (k === 1) dollop(b, { m: times(m, place(0, y1 - 0.006, 0)), r: 0.13, h: 0.022, wavy: 0.03, lumps: 0.004, seed: i + 4, look: { ...LOOKS.cream, pores: 0.2 }, color: i ? '#cdbcd6' : '#d8c2a2' });
  });
  straw(b, { m: at[0], pts: [[0.05, 0.03, 0.02], [-0.012, 0.76, -0.006]], r: 0.0215, n: 14, colors: ['#1f1b1c'], look: LOOKS.plastic });
  straw(b, { m: at[1], pts: [[-0.05, 0.03, -0.02], [0.012, 0.76, 0.006]], r: 0.0215, n: 14, colors: ['#7d4fa0'], look: LOOKS.plastic });
}

// ----------------------------------------------------------- hot chocolate

// A mug, r across and h high, with its handle to +x.
export function mug(b, { m, r = 0.16, h = 0.3, color = '#8f2f24', inside = '#d6cebf', look = LOOKS.china, paint = null }) {
  const [c, i] = [ink(color), ink(inside)];
  const pts = [[0, 0.006], [r * 0.78, 0.006], [r * 0.82, 0], [r * 0.9, 0.002], [r * 0.97, 0.016], [r, 0.05], [r, h * 0.5], [r, h * 0.85], [r * 1.005, h - 0.006], [r * 0.995, h], [r * 0.965, h + 0.001], [r * 0.935, h - 0.006], [r * 0.925, h * 0.85], [r * 0.925, h * 0.6], [r * 0.925, h * 0.35], [r * 0.915, 0.05], [r * 0.84, 0.026], [0, 0.022]];
  b.turned(pts, { segs: 64, least: 30, m, look, shade: (v) => { const at = v.t * (pts.length - 1); v.color.copy(at > 8.5 ? i : c); paint?.(v, at > 8.5); } });
  b.tube(Array.from({ length: b.n(24, 11) + 1 }, (_, k, n = b.n(24, 11)) => { const t = k / n; return [r - 0.004 + r * 0.6 * sin(t * PI) ** 0.62, lerp(h * 0.82, h * 0.2, t), 0]; }), { r: (t, a) => r * 0.105 * (1 + 0.22 * cos(a * 2 + PI)), sides: b.n(16, 8), open: true, m, look, color });
  return { wide: () => r * 0.924 };
}
export function hotChocolate(tray) {
  const { solid: b, rng } = tray;
  const Y = plate(b, 0.43, { lip: 0.026, color: '#cfc6b6', band: '#8f2f24' });
  const at = place(-0.02, Y, 0.09, 0, 0.35, 0);
  const H = 0.35;
  const R0 = 0.195;
  const { wide } = mug(b, { m: at, r: R0, h: H, color: '#96261f' });
  // Snowflakes painted round it, white on red.
  const steps = fine(b) ? 3 : 1;
  const on = (a, u, y) => [sin(a + u / R0) * (R0 + 0.0002), y, cos(a + u / R0) * (R0 + 0.0002)];
  for (let i = 0; i < 14; i++) {
    const [a, y, size] = [(i / 14) * TAU + 0.12, H * (i % 2 ? 0.66 : 0.32), i % 2 ? 0.036 : 0.045];
    const line = (u0, v0, u1, v1) => b.tube(Array.from({ length: steps + 1 }, (_, k) => { const t = k / steps; return on(a, lerp(u0, u1, t), y + lerp(v0, v1, t)); }), { r: 0.0021, sides: 4, caps: 1, m: at, look: { ...LOOKS.enamel, rough: 0.3 }, color: '#d9d3c7' });
    for (let k = 0; k < 6; k++) {
      const [c, d] = [cos((k / 6) * TAU), sin((k / 6) * TAU)];
      if (fine(b) || k < 3) line(fine(b) ? 0 : -d * size, fine(b) ? 0 : -c * size, d * size, c * size);
      if (fine(b)) for (const t of [0.42, 0.7]) for (const s of [-1, 1]) { const w = (k / 6) * TAU + s * 0.85; const l = size * (t < 0.5 ? 0.34 : 0.24); line(d * size * t, c * size * t, d * size * t + sin(w) * l, c * size * t + cos(w) * l); }
    }
  }
  const mallow = stamp('marshmallow', b.q, (s) => s.turned([[0, -0.5], [0.36, -0.5], [0.46, -0.45], [0.5, -0.32], [0.505, 0], [0.5, 0.32], [0.46, 0.45], [0.36, 0.5], [0, 0.5]], { segs: 18, least: 9, look: { ...LOOKS.dough, rough: 0.8, coat: 0, soft: 0.6, grain: 0.08, pores: 0 } }));
  const R = wide(0) - 0.003;
  sips(tray, 1, 5, (_, k) => {
    if (!k) { b.turned([[0, 0.0235], [R * 0.7, 0.0232], [R * 0.8, 0.0228]].reverse(), { segs: 40, m: at, look: LOOKS.ganache, color: '#54290f' }); return; }
    const level = lerp(0.08, H - 0.035, k);
    b.surface({ u: b.n(48, 24), v: b.n(12, 6), closeU: true, poles: [false, true], m: at, look: { ...LOOKS.milk, rough: 0.14, soft: 0.3 }, at: (s, t) => { const a = s * TAU; const d = R * (1 - t); return [sin(a) * d, level + 0.004 * smooth(0.12, 0, t), cos(a) * d]; }, shade: (v) => v.color.copy(ink('#5c2d12')).lerp(ink('#8a5230'), clamp(0.8 * smooth(0.72, 1, hypot(v.x, v.z) / R) + 0.3 * noise(v.x * 12, 1, v.z * 12))) });
    // Whipped cream melting into it, less and less of it, and marshmallows.
    if (k > 0.5) swirl(b, { m: times(at, place(0.012, level - 0.012, 0.018)), r: 0.092 * k, h: 0.155 * k, turns: 3, rope: 0.058 * k, ridges: 7, color: '#d8cdbb' });
    else dollop(b, { m: times(at, place(0.012, level - 0.004, 0.018)), r: 0.09 * (k + 0.35), h: 0.03, wavy: 0.25, lumps: 0.01, seed: 3, color: '#cdbb9f' });
    const n = Math.round(9 * k);
    for (let i = 0; i < n; i++) { const a = i * 2.39996 + 2.2; const d = R * (0.72 + 0.1 * noise(i, 2, 2)); b.again(mallow, { m: times(at, place(sin(a) * d, level + 0.014, cos(a) * d, 1.3 * noise(i, 1, 1), i, 1.1 * noise(i, 3, 1), 0.052, 0.046, 0.052)), color: i % 3 === 1 ? '#d9a9ae' : '#d9d2c6' }); }
    if (k === 1) {
      // Cocoa dusted over it, and shavings of chocolate.
      const chip = die(b, 'shaving', LOOKS.chocolate, { w: 0.016, h: 0.003, d: 0.007, uneven: 0.3 });
      for (let i = 0; i < some(b, 34, 12); i++) { const a = rng.next() * TAU; const t = 0.12 + 0.7 * rng.next(); const d = 0.105 * (1 - t) ** 0.85 + 0.016; b.again(chip, { m: times(at, place(0.012 + sin(a) * d, level + 0.155 * t + 0.022, 0.018 + cos(a) * d, rng.next() - 0.5, rng.next() * 6, rng.next() - 0.5)), color: i % 2 ? '#4a2412' : '#33170a' }); }
    }
  });
  // A stick of cinnamon in it, and a biscuit and a spoon beside it.
  const stick = times(at, place(-0.078, 0.275, -0.034, -0.2, 0.3, 0.34));
  for (const s of [-1, 1]) b.surface({ u: b.n(26, 10), v: b.n(16, 6), m: stick, flip: true, look: { ...LOOKS.wood, rough: 0.75, grain: 0.5 }, at: (u, t) => { const a = u * 5.6; const r = 0.0165 * (1 - 0.13 * a / 1.6 * 0.5); return [s * (0.0135 - cos(a) * r * 0.8), (t - 0.5) * 0.5, sin(a) * r]; }, shade: (v) => v.color.copy(ink('#8a4a20')).lerp(ink('#5c2c10'), clamp(0.4 + 0.7 * noise(v.x * 80, v.y * 9, v.z * 80))) });
  for (const [x, z, turn, up] of [[0.27, -0.13, 0.4, 0], [0.19, -0.235, 1.1, 0]]) b.box(0.13, 0.024, 0.085, { r: 0.008, segs: 2, fill: [9, 1, 6], m: place(x, Y + 0.016 + up, z, 0, turn, 0), look: { ...LOOKS.dough, rough: 0.7, pores: 0.3 }, bend: (p) => { if (p[1] > 0) for (const px of [-0.044, -0.0147, 0.0147, 0.044]) for (const pz of [-0.018, 0.018]) p[1] -= 0.007 * exp(-((hypot(p[0] - px, p[2] - pz) / 0.0055) ** 2)); p[0] += 0.003 * Math.sign(p[0]) * abs(sin(p[2] * 74)) * smooth(0.055, 0.065, abs(p[0])); p[2] += 0.003 * Math.sign(p[2]) * abs(sin(p[0] * 74)) * smooth(0.034, 0.042, abs(p[2])); }, shade: (v) => v.color.copy(ink('#c98f45')).lerp(ink('#94591f'), clamp(0.2 + 0.5 * noise(v.x * 30, v.y * 30, v.z * 30) + 0.5 * smooth(0.03, 0.042, abs(v.z)) + 0.4 * smooth(0.05, 0.065, abs(v.x)))) });
  spoon(b, { m: place(-0.2, Y + 0.012, -0.215, 0, 0.12, 0, 0.95) });
}

// -------------------------------------------------------------- tea set

export function teaSet(tray) {
  const { solid: b } = tray;
  const china = LOOKS.china;
  const [white, blue, deep] = [ink('#d3cec4'), ink('#2f5a8c'), ink('#1c3a66')];
  // A flower with two leaves, in blue, to paint round it: flat on x-z, 1 across.
  const flower = stamp('china flower', b.q, (s) => {
    const paint = { ...china, rough: 0.26 };
    // (From further off, its petals are three long ones laid across each other.)
    if (fine(s)) for (let i = 0; i < 6; i++) s.ball({ r: [0.17, 0.05, 0.24], w: 10, h: 5, m: times(place(0, 0, 0, 0, (i / 6) * TAU, 0), place(0, 0, 0.27)), look: paint, shade: (v) => v.color.copy(blue).lerp(deep, smooth(0.1, -0.2, v.z) * 0.7) });
    else for (let i = 0; i < 3; i++) s.ball({ r: [0.17, 0.05, 0.5], w: 6, h: 3, least: [6, 3], m: place(0, 0, 0, 0, (i / 3) * PI, 0), look: paint, color: blue });
    s.ball({ r: [0.1, 0.075, 0.1], w: 9, h: 5, least: [5, 3], look: paint, color: '#c79a3a' });
    for (const a of [1.2, -1.2, PI - 0.9, PI + 0.9]) s.ball({ r: [0.09, 0.035, 0.22], w: 8, h: 4, least: [4, 3], m: times(place(0, 0, 0, 0, a, 0), place(0, 0, 0.66)), look: paint, color: deep });
  });
  // One on the side of a round thing: r out, y up, at angle a, `lean` back.
  const painted = (m, a, r, y, size, lean = 0) => b.again(flower, { m: times(m, place(sin(a) * r, y, cos(a) * r, 0, a, 0), place(0, 0, 0, PI / 2 - lean, 0, 0), place(0, 0, 0, 0, a * 3, 0, size, size * 0.4, size)) });
  const gold = ink('#b98f3c');
  // The pot: a round belly, a lid with a knob, a spout and a handle.
  const pot = place(0.12, 0, 0.13, 0, 0.45, 0);
  const R = 0.185;
  const belly = [[0, 0.01], [0.09, 0.01], [0.094, 0], [0.108, 0.002], [0.106, 0.016], [0.13, 0.034], [0.163, 0.07], [0.181, 0.115], [R, 0.16], [0.179, 0.205], [0.16, 0.245], [0.133, 0.274], [0.106, 0.288], [0.1, 0.294], [0.094, 0.29]];
  b.turned(belly, { segs: 96, least: 36, m: pot, look: china, shade: (v) => { v.color.copy(white); if (v.y > 0.283 || v.y < 0.008) v.color.copy(gold); } });
  // (None where the spout and the handle are.)
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (abs(abs(sin(a)) - 1) > 0.05) painted(pot, a, i % 2 ? 0.1765 : 0.1838, i % 2 ? 0.215 : 0.148, i % 2 ? 0.034 : 0.066, i % 2 ? 0.32 : 0); }
  b.turned([[0.099, 0.29], [0.103, 0.296], [0.097, 0.303], [0.075, 0.319], [0.045, 0.331], [0.02, 0.336], [0.0145, 0.342], [0.0145, 0.35], [0.024, 0.361], [0.027, 0.373], [0.02, 0.386], [0, 0.39]], { segs: 60, least: 28, m: pot, look: china, shade: (v) => { v.color.copy(white); if (v.y > 0.34 || v.y < 0.299) v.color.copy(gold); } });
  const spout = [[-0.15, 0.105, 0], [-0.205, 0.12, 0], [-0.24, 0.165, 0], [-0.262, 0.225, 0], [-0.292, 0.27, 0], [-0.312, 0.285, 0]];
  b.tube(spout.flatMap((p, i) => (i < spout.length - 1 ? [p, p.map((v, k) => (v + spout[i + 1][k]) / 2)] : [p])), { r: (t) => lerp(0.05, 0.0185, t ** 0.7) + 0.003 * smooth(0.92, 1, t), sides: b.n(20, 10), open: true, m: pot, look: china, shade: (v) => { v.color.copy(white); if (v.t > 0.93) v.color.copy(gold); } });
  b.tube([[-0.29, 0.268, 0], [-0.311, 0.284, 0]], { r: 0.0155, sides: b.n(16, 8), open: true, flip: true, m: pot, look: china, color: '#8d867a' });
  b.tube(Array.from({ length: b.n(26, 12) + 1 }, (_, i, n = b.n(26, 12)) => { const t = i / n; const a = lerp(-0.62, 0.72, t); return [0.158 + 0.128 * cos(a * 1.7) ** 0.8 - 0.02 * t, 0.165 - 0.098 * sin(a * 1.7) - 0.006, 0]; }), { r: (t, a) => 0.0145 * (1 + 0.16 * cos(a * 2)), sides: b.n(14, 7), caps: 3, m: pot, look: china, color: white });
  // Two cups on their saucers.
  const cups = [place(-0.24, 0, 0.17, 0, 2.2, 0), place(-0.1, 0, -0.24, 0, 0.5, 0)];
  cups.forEach((m) => {
    b.turned([[0, 0.004], [0.075, 0.004], [0.08, 0], [0.09, 0.002], [0.12, 0.012], [0.155, 0.026], [0.1575, 0.029], [0.153, 0.031], [0.118, 0.0185], [0.08, 0.0115], [0.062, 0.0115], [0.058, 0.0095], [0, 0.0095]], { segs: 60, least: 30, m, look: china, shade: (v) => { v.color.copy(white); const d = hypot(v.x, v.z); if (d > 0.15) v.color.copy(gold); } });
    b.turned([[0, 0.0145], [0.044, 0.0145], [0.047, 0.01], [0.052, 0.011], [0.053, 0.02], [0.074, 0.038], [0.092, 0.07], [0.0995, 0.105], [0.104, 0.137], [0.1035, 0.14], [0.1, 0.139], [0.094, 0.105], [0.086, 0.07], [0.068, 0.042], [0.044, 0.028], [0, 0.026]], { segs: 72, least: 30, m, look: china, shade: (v) => { v.color.copy(white); if (v.y > 0.1355) v.color.copy(gold); } });
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; if (abs(sin(a) - 1) > 0.09) painted(m, a, 0.0982, 0.1, 0.036, -0.16); }
    for (let i = 0; i < 9; i++) painted(times(m, place(0, 0.0215, 0)), (i / 9) * TAU, 0.128, 0, 0.026, PI / 2 - 0.3);
    b.tube(Array.from({ length: b.n(20, 10) + 1 }, (_, i, n = b.n(20, 10)) => { const t = i / n; return [0.094 + 0.052 * sin(t * PI) ** 0.7 - 0.012 * t, lerp(0.118, 0.052, t), 0]; }), { r: 0.0078, sides: b.n(10, 6), open: true, m, look: china, color: white });
  });
  sips(tray, 2, 2, (i, k) => {
    if (!k) return;
    const m = cups[i];
    const y = k === 1 ? 0.112 : 0.066;
    const r = k === 1 ? 0.0952 : 0.0835;
    b.surface({ u: b.n(40, 20), v: b.n(9, 5), closeU: true, poles: [false, true], m, look: { ...LOOKS.broth, soft: 0.4 }, at: (s, t) => { const a = s * TAU; return [sin(a) * r * (1 - t), y + 0.0015 * smooth(0.15, 0, t), cos(a) * r * (1 - t)]; }, shade: (v) => v.color.copy(ink('#6b2f0a')).lerp(ink('#b8691a'), smooth(0.55, 1, 1 - v.t)) });
  });
  // Lumps of sugar in a bowl, and a spoon.
  const pots = place(0.33, 0, -0.18);
  b.turned([[0, 0.006], [0.04, 0.006], [0.044, 0], [0.05, 0.002], [0.072, 0.026], [0.083, 0.055], [0.084, 0.078], [0.08, 0.08], [0.076, 0.056], [0.06, 0.026], [0, 0.018]], { segs: 48, least: 24, m: pots, look: china, shade: (v) => { v.color.copy(white); if (v.y > 0.0745) v.color.copy(gold); else if (v.t < 0.55 && abs(v.y - 0.05) < 0.006) v.color.lerp(blue, 0.8); } });
  const lump = die(b, 'sugar lump', { ...LOOKS.sugared, soft: 0.5 }, { r: 0.1, uneven: 0.05 });
  for (const [x, y, z, i] of [[-0.03, 0.044, 0.01, 0], [0.022, 0.044, 0.028, 1], [0.018, 0.044, -0.028, 2], [-0.024, 0.05, -0.036, 3], [0.0, 0.078, 0.0, 4], [-0.012, 0.08, 0.042, 5], [0.036, 0.076, 0.0, 6]]) b.again(lump, { m: times(pots, place(x, y, z, 0.5 * noise(i, 1, 1), i * 1.7, 0.5 * noise(i, 4, 4), 0.033)), color: i % 3 === 2 ? '#b98a55' : '#d9d4ca' });
  spoon(b, { m: place(0.2, 0.0005, -0.36, 0, 0.1, 0, 0.72) });
}

// ------------------------------------------------------------ fruit punch

export function fruitPunch(tray) {
  const { solid: b, rng } = tray;
  // Half a watermelon for a bowl, its edge cut in points.
  const Y = board(b, 0.94, 0.94, { h: 0.026, color: '#b58a58', dark: '#7d5530' });
  const R = 0.42;
  const H = 0.33;
  const POINTS = 22;
  const zig = (a) => 0.034 * (1 - abs((((a / TAU) * POINTS) % 1 + 1) % 1 * 2 - 1) * 2) * 0.5;
  const shell = (k, a) => { const f = k * 1.32; return [R * sin(f) ** 0.86, H * 1.02 * (1 - cos(f)) / (1 - cos(1.32)) + (k > 0.72 ? zig(a) * smooth(0.72, 1, k) : 0)]; };
  const at = place(0, Y, 0);
  b.surface({ u: b.n(176, 88), v: b.n(18, 9), closeU: true, poles: [true, false], m: at, look: LOOKS.skin, at: (s, t) => { const a = s * TAU; const [r, y] = shell(t, a); return [sin(a) * r, max(0.0, y), cos(a) * r]; }, shade: (v) => melonRind(v, atan2(v.x, v.z), v.y * 3 - 1, 4) });
  const T = 0.052;
  b.surface({ u: b.n(176, 88), v: 5, closeU: true, m: at, look: LOOKS.flesh, at: (s, t) => { const a = s * TAU; const [r, y] = shell(1, a); return [sin(a) * (r - T * t), y - 0.004 * sin(t * PI) * -1, cos(a) * (r - T * t)]; }, shade: (v) => v.color.copy(MELON.lime).lerp(MELON.white, smooth(0.08, 0.3, v.t)).lerp(MELON.pink, smooth(0.55, 0.75, v.t)).lerp(MELON.red, smooth(0.8, 1, v.t)) });
  b.surface({ u: b.n(88, 44), v: b.n(12, 7), closeU: true, poles: [false, true], m: at, look: LOOKS.flesh, at: (s, t) => { const a = s * TAU; const [r, y] = shell(1 - t * 0.999, a); return [sin(a) * max(0, r - T), max(0.045, y - 0.002), cos(a) * max(0, r - T)]; }, shade: (v) => v.color.copy(MELON.red).lerp(MELON.pink, clamp(0.3 + 0.6 * noise(v.x * 30, v.y * 30, v.z * 30))) });
  const inner = (y) => { for (let i = 40; i > 0; i--) { const [r, yy] = shell(i / 40, 0.0714); if (yy <= y) return r - T; } return 0; };
  const [red, green, melon] = ['melon red', 'melon green', 'melon orange'].map((name, i) => stamp(name, b.q, (s) => s.ball({ r: 1, w: 18, h: 12, push: (o) => 0.03 * noise(o.x * 3, o.y * 3, o.z * 3 + i), look: { ...LOOKS.flesh, rough: 0.18, coat: 0.9, soft: 0.6 }, shade: (v) => v.color.copy(ink(['#c8202c', '#b9cc7e', '#e0924a'][i])).lerp(ink(['#dc5a50', '#dbe2b0', '#eab87c'][i]), clamp(0.3 + 0.7 * noise(v.x * 5, v.y * 5, v.z * 5 + i))) })));
  // Always the same fruit in the same places, whichever is left to see.
  const balls = pile(34, (i) => (i % 5 === 3 ? 0.036 : 0.047), inRound(0.29), rng, { floor: () => 0, sink: 0.98, tries: 40, mid: 0.0 });
  sips(tray, 1, 6, (_, k) => {
    if (!k) return;
    const level = lerp(0.07, 0.262, k);
    const r = inner(level);
    b.surface({ u: b.n(60, 30), v: b.n(14, 7), closeU: true, poles: [false, true], m: at, look: { ...LOOKS.milk, rough: 0.08, coat: 1, soft: 0.6 }, at: (s, t) => { const a = s * TAU; return [sin(a) * r * (1 - t), level, cos(a) * r * (1 - t)]; }, shade: (v) => v.color.copy(ink('#d98f90')).lerp(ink('#e3b3ae'), clamp(0.4 + 0.6 * noise(v.x * 7, 1, v.z * 7))) });
    const n = Math.round(34 * lerp(0.3, 1, k));
    const f = r / 0.33;
    balls.slice(0, n).forEach(([x, , z, br], i) => {
      const y = level + 0.012 * noise(i * 3.1, 1, 1) + 0.006;
      if (hypot(x, z) * f + br > r) return;
      if (i % 5 === 3) { b.again(berry(b), { m: times(at, place(x * f, y + 0.008, z * f, 0.8 * noise(i, 1, 1), i, 0.8 * noise(i, 2, 1), 0.031)) }); return; }
      if (i % 9 === 4) { b.again(iceCube(b, 0.07), { m: times(at, place(x * f, y, z * f, noise(i, 1, 1), i, noise(i, 2, 1))) }); return; }
      b.again([red, green, red, null, melon][i % 5], { m: times(at, place(x * f, y, z * f, i, i * 2, 0, 0.047)) });
    });
    // Rounds of kiwi floating on it.
    for (const [x, z, i] of [[0.13, -0.17, 0], [-0.18, -0.07, 1], [0.05, 0.19, 2]]) if (hypot(x, z) * f + 0.05 < r && k > 0.2) { const m = times(at, place(x * f, level + 0.02, z * f, -0.2 * noise(i, 1, 1) - 0.15, i, 0.2 * noise(i, 2, 1))); kiwiFace(b, m, 0.056, i * 3); b.turned([[0.05, -0.012], [0.056, -0.01], [0.056, 0]], { segs: 26, m, look: LOOKS.fuzz, color: '#6f9a1f' }); }
    mint(b, { m: times(at, place(-0.03, level + 0.05, -0.02)), s: 0.085, seed: 3 });
  });
}

// --------------------------------------------------------- coconut drink

export function coconut(tray) {
  const { solid: b } = tray;
  // It stands in a ring of plaited straw.
  for (const [y, k] of [[0.0298, 0], [0.062, 1]]) b.tube(Array.from({ length: b.n(120, 44) }, (_, i, n = b.n(120, 44)) => { const a = (i / n) * TAU; return [sin(a) * (0.235 + 0.006 * cos(a * 26 + k * PI)), y + 0.005 * sin(a * 26 + k * PI), cos(a) * (0.235 + 0.006 * cos(a * 26 + k * PI))]; }), { r: 0.0245, sides: b.n(12, 6), closed: true, look: { ...LOOKS.wood, rough: 0.8, grain: 0.5 }, shade: (v) => v.color.copy(ink('#b58a4e')).lerp(ink('#7a5324'), clamp(0.35 + 0.6 * sin(v.s * TAU * 2 + atan2(v.x, v.z) * 40))) });
  const at = place(0, 0.03, 0, 0, 0.3, 0);
  const R = 0.3;
  const TOP = 0.5;
  const HOLE = 0.115;
  // A young green one: three-sided, its top cut off flat.
  const wide = (y) => R * sqrt(max(0, 1 - ((y - 0.27) / 0.34) ** 2));
  const three = (a, y) => 1 + 0.035 * cos(a * 3) * smooth(0.6, 0.1, abs(y - 0.27));
  const flat = TOP;
  b.surface({ u: b.n(64, 28), v: b.n(28, 12), closeU: true, poles: [true, false], m: at, look: { ...LOOKS.skin, rough: 0.36, coat: 0.45 }, at: (s, t) => { const a = s * TAU; const y = lerp(-0.0, 1, t) * (flat - 0.02) + 0.0; const r = t === 0 ? 0 : wide(max(0.02, y)) * three(a, y); return [sin(a) * r, y, cos(a) * r]; }, shade: (v) => { const a = atan2(v.x, v.z); v.color.copy(ink('#5f8f2c')).lerp(ink('#3f6a1c'), clamp(0.3 + 0.6 * noise(sin(a) * 5, v.y * 2.4, cos(a) * 5))).lerp(ink('#a3a352'), 0.4 * smooth(0.25, 0.7, noise(sin(a) * 3 + 4, v.y * 5, cos(a) * 3))).lerp(ink('#6b5a2c'), 0.4 * smooth(0.5, 0.75, noise(v.x * 22, v.y * 22, v.z * 22))); } });
  // Where the knife went: husk, shell and white flesh round the hole.
  const rim = wide(flat - 0.02);
  const facets = (a) => 1 + 0.03 * abs(sin(a * 4 + 0.4));
  b.surface({ u: b.n(64, 28), v: 9, closeU: true, m: at, look: { ...LOOKS.dough, rough: 0.6, pores: 0.1, grain: 0.35 }, at: (s, t) => { const a = s * TAU; const k = [0, 0.03, 0.12, 0.3, 0.5, 0.68, 0.8, 0.88, 0.95, 1][Math.round(t * 9)]; const r = lerp(rim, HOLE, k) * (k < 0.05 ? three(a, 0.48) : lerp(facets(a), 1, k)); return [sin(a) * r, flat - 0.02 + 0.02 * smooth(0, 0.12, k) + 0.003 * noise(sin(a) * 6, k * 4, cos(a) * 6) * (1 - k), cos(a) * r]; }, shade: (v) => { const k = [0, 0.03, 0.12, 0.3, 0.5, 0.68, 0.8, 0.88, 0.95, 1][Math.round(v.t * 9)]; v.color.copy(ink('#8fae4c')).lerp(ink('#cdc79a'), smooth(0.05, 0.3, k)).lerp(ink('#b08a58'), smooth(0.5, 0.66, k)).lerp(ink('#ddd9d0'), smooth(0.72, 0.84, k)); } });
  b.turned([[0, 0.12], [HOLE * 1.2, 0.2], [HOLE * 1.28, 0.32], [HOLE * 1.12, 0.44], [HOLE, flat]].reverse(), { segs: 40, least: 20, m: at, look: { ...LOOKS.icing, soft: 0.6 }, color: '#d8d4cb' });
  sips(tray, 1, 4, (_, k) => {
    if (!k) return;
    const y = lerp(0.24, flat - 0.035, k);
    b.turned([[HOLE * 1.27, y], [HOLE * 0.8, y - 0.001], [HOLE * 0.4, y - 0.001], [0, y - 0.001]], { segs: 36, least: 18, m: at, look: { ...LOOKS.broth, soft: 0.6 }, color: '#bfc4b4' });
  });
  straw(b, { m: at, pts: [[0.05, 0.3, 0.03], [-0.045, 0.66, -0.01], [-0.125, 0.71, -0.03]], r: 0.0115, colors: ['#c9202c', '#ddd8ce'] });
  // A paper parasol, and a flower tucked in.
  const shade = times(at, place(0.105, flat - 0.02, 0.055, 0.32, 0.5, -0.3));
  b.tube([[0, 0, 0], [0, 0.3, 0]], { r: 0.0038, sides: 6, m: shade, look: LOOKS.wood, color: '#c9a468' });
  const RIBS = 8;
  sheet(b, { u: RIBS * (fine(b) ? 6 : 3), v: 5, closeU: true, poles: [false, true], m: shade, flip: true, thick: 0.002, look: { ...LOOKS.paper, rough: 0.7, soft: 0.5 }, at: (s, t) => { const a = s * TAU; const d = 0.128 * (1 - t); const rib = abs(cos(a * RIBS * 0.5)); return [sin(a) * d * (0.95 + 0.05 * rib), 0.286 - 0.052 * (1 - t) ** 1.15 - 0.007 * (1 - rib) * (1 - t), cos(a) * d * (0.95 + 0.05 * rib)]; }, shade: (v) => { const k = 1 - v.t; const a = atan2(v.x, v.z); v.color.copy(ink('#cc3a5c')).lerp(ink('#e6c05a'), smooth(0.06, 0.03, abs(k - 0.62 - 0.06 * cos(a * RIBS)))).lerp(ink('#e08a9c'), 0.6 * smooth(0.4, 0.1, k)); } });
  b.ball({ r: 0.0075, w: 8, h: 6, m: times(shade, place(0, 0.292, 0)), look: LOOKS.wood, color: '#c9a468' });
  const bloom = times(at, place(-0.13, flat + 0.012, -0.1, -0.75, 0.5, 0.35));
  for (let i = 0; i < 5; i++) sheet(b, { u: b.n(12, 6), v: b.n(10, 5), m: times(bloom, place(0, 0, 0, 0, (i / 5) * TAU, 0.28)), thick: 0.002, look: { ...LOOKS.leaf, rough: 0.5, soft: 0.6, grain: 0.1 }, at: (s, t) => { const c = s * 2 - 1; const w = 0.036 * sin(PI * min(1, 0.12 + 0.72 * t)) ** 0.8; return [t * 0.082, 0.012 * sin(t * 2.6) - 0.02 * t * t + 0.004 * sin(c * 9 + i) * t + 0.01 * c * c * t, c * w]; }, shade: (v) => v.color.copy(ink('#dcd2ca')).lerp(ink('#e0b030'), smooth(0.45, 0.05, v.t)).lerp(ink('#d98aa0'), 0.6 * smooth(0.7, 1, v.t)) });
}
