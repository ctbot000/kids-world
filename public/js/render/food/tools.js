// The real kitchen tools (shared/food.js): pots and pans, knives, a mixer, a
// toaster and more. Each takes a tray to mix itself into (render/sweets/
// recipes.js Tray). There is nothing to eat on them, so none has any pieces.
import { board, stamp, strawberry } from '../sweets/tableware.js';
import { bent, blend, bowl, clamp, die, filled, fine, flow, fork, iceCube, ink, inRound, lerp, loft, LOOKS, noise, pile, place, rice, smooth, some, spoon, STEEL, strands, tableKnife, TAU, times, tumbler } from './larder.js';
import { apple } from './fruits.js';
import { cucumberSlice, tomato } from './vegetables.js';
import { tomatoSlice } from './dishes.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;

const BLACK = '#1a1a1c';
const GRIP = { ...LOOKS.plastic, rough: 0.5, coat: 0.12, grain: 0.18 };
const POLISHED = { ...LOOKS.steel, rough: 0.16 };
const GRANITE = { ...LOOKS.stone, rough: 0.7, grain: 0.7 };

// The grain of a turned or carved piece of wood, along its y (or x) axis.
const grain = (color, dark, { along = 'y', seed = 1, fine: f = 60 } = {}) => {
  const [p, d] = [ink(color), ink(dark)];
  return (v) => {
    const [l, a, c] = along === 'y' ? [v.y, v.x, v.z] : along === 'x' ? [v.x, v.y, v.z] : [v.z, v.x, v.y];
    const ring = 0.5 + 0.5 * sin(hypot(a * 1.3 + 0.09 + 0.02 * noise(l * 3, seed, 1), c) * 260 + 2 * noise(l * 2, seed, 3));
    v.color.copy(p).lerp(d, clamp(0.14 + 0.42 * ring ** 3 + 0.26 * noise(a * f, l * 3 + seed, c * f)));
  };
};

const rivet = (b) => stamp('rivet', b.q, (s) => s.ball({ r: [1, 0.35, 1], w: 14, h: 6, look: POLISHED, color: '#c3c6c8' }));
// A ring to hang something up by, standing in its x-y plane.
const ring = (b, m, r, thick = 0.003, color = STEEL) => b.tube(Array.from({ length: b.n(24, 12) }, (_, i, n = b.n(24, 12)) => [sin((i / n) * TAU) * r, cos((i / n) * TAU) * r, 0]), { r: thick, sides: b.n(8, 5), closed: true, m, look: POLISHED, color });

// ---------------------------------------------------------- pans and pots

export function fryingPan(tray) {
  const { solid: b } = tray;
  const at = place(0.165, 0, 0.09, 0, 2.77, 0);
  const [red, steel, dark, worn] = [ink('#8f1717'), ink('#b0b3b5'), ink('#1c1c1f'), ink('#2f2f33')];
  const base = Array.from({ length: 26 }, (_, i) => { const k = 1 - i / 25; return [0.204 * k, 0.0112 + 0.0006 * (i % 2)]; });
  const pts = [[0, 0.003], [0.19, 0.003], [0.196, 0], [0.206, 0.003], [0.226, 0.022], [0.25, 0.05], [0.268, 0.082], [0.274, 0.0925], [0.2745, 0.096], [0.271, 0.0975], [0.267, 0.0955], [0.258, 0.076], [0.24, 0.048], [0.22, 0.0235], [0.21, 0.0145], ...base];
  b.turned(pts, { segs: 96, least: 36, m: at, look: { ...LOOKS.enamel, rough: 0.16 }, shade: (v) => {
    const i = v.t * (pts.length - 1);
    if (i < 7.5) v.color.copy(red);
    else if (i < 9.5) { v.color.copy(steel); v.metal = 1; v.coat = 0; }
    else { v.color.copy(dark).lerp(worn, clamp(0.4 + 0.5 * noise(v.x * 9, 1, v.z * 9))); v.rough = 0.34; v.coat = 0.35; v.grain = 0.16; v.fine = 0.9; }
  } });
  // Its handle: a steel fork riveted on, then a grip with a ring to hang it by.
  for (const s of [-1, 1]) {
    b.tube(bent([0.252, 0.074, s * 0.03], [0.3, 0.082, s * 0.024], [0.352, 0.094, s * 0.006], 8), { r: (t, a) => 1 / hypot(cos(a) / 0.0035, sin(a) / 0.0085), sides: b.n(12, 6), m: at, look: POLISHED, color: STEEL });
    b.again(rivet(b), { m: times(at, place(0.2535, 0.077, s * 0.03, 0, 0, 1.05), place(0, 0, 0, 0, 0, 0, 0.0085)) });
  }
  const line = flow([[0.335, 0.091, 0], [0.42, 0.104, 0], [0.53, 0.117, 0], [0.648, 0.12, 0]], b.n(20, 9));
  b.tube(line, { r: (t, a) => 1 / hypot(cos(a) / lerp(0.0105, 0.0125, smooth(0, 0.5, t)), sin(a) / (lerp(0.0135, 0.0195, smooth(0, 0.55, t)) - 0.003 * smooth(0.8, 1, t))), sides: b.n(20, 10), caps: 5, round: 0.8, m: at, look: GRIP, color: BLACK });
  ring(b, times(at, place(0.662, 0.112, 0, 0.9, 0, 0)), 0.0165, 0.0026);
}

export function cookingPot(tray) {
  const { solid: b } = tray;
  // A pot of enamelled iron, deeper in colour towards its foot, its lid on.
  const [teal, deep, cream] = [ink('#1f6b74'), ink('#0c3a44'), ink('#d3cbb8')];
  const tone = (v, k) => v.color.copy(teal).lerp(deep, clamp(k + 0.06 * noise(v.x * 7, v.y * 7, v.z * 7)));
  const body = [[0, 0.004], [0.27, 0.004], [0.278, 0], [0.292, 0.003], [0.312, 0.022], [0.324, 0.06], [0.329, 0.12], [0.331, 0.2], [0.333, 0.262], [0.337, 0.272], [0.337, 0.28], [0.332, 0.284], [0.322, 0.283]];
  b.turned(body, { segs: 96, least: 40, look: LOOKS.enamel, shade: (v) => { if (v.y > 0.281) v.color.copy(cream); else tone(v, 0.75 * smooth(0.13, 0.0, v.y) + 0.4 * smooth(0.25, 0.28, v.y)); } });
  const lid = [[0.32, 0.284], [0.338, 0.287], [0.341, 0.293], [0.338, 0.3], [0.318, 0.307], [0.304, 0.313], [0.296, 0.311], [0.27, 0.324], [0.24, 0.335], [0.21, 0.3435], [0.203, 0.3475], [0.194, 0.3465], [0.15, 0.356], [0.1, 0.363], [0.05, 0.3665], [0, 0.367]];
  b.turned(lid, { segs: 96, least: 40, look: LOOKS.enamel, shade: (v) => tone(v, 0.8 * smooth(0.3, 0.29, v.y) + 0.55 * exp(-(((hypot(v.x, v.z) - 0.297) / 0.009) ** 2)) + 0.45 * exp(-(((hypot(v.x, v.z) - 0.206) / 0.008) ** 2))) });
  b.turned([[0.022, 0.364], [0.017, 0.37], [0.0155, 0.38], [0.02, 0.389], [0.036, 0.396], [0.0425, 0.405], [0.041, 0.414], [0.032, 0.42], [0.016, 0.4225], [0, 0.423]], { segs: 40, least: 18, look: POLISHED, color: '#c2b287' });
  for (const s of [-1, 1]) {
    // A loop to lift it by on either side, of a piece with it.
    const line = flow([[s * 0.322, 0.222, -0.088], [s * 0.352, 0.23, -0.084], [s * 0.398, 0.236, -0.058], [s * 0.412, 0.238, 0], [s * 0.398, 0.236, 0.058], [s * 0.352, 0.23, 0.084], [s * 0.322, 0.222, 0.088]], b.n(34, 14));
    b.tube(line, { r: (t, a) => (1 + 0.35 * (2 * t - 1) ** 6) / hypot(cos(a) / 0.0125, sin(a) / 0.0165), sides: b.n(16, 8), look: LOOKS.enamel, shade: (v) => tone(v, 0.12 + 0.5 * smooth(0.355, 0.33, abs(v.x))) });
  }
}

export function kettle(tray) {
  const { solid: b } = tray;
  // Polished steel with a black grip over it, and a whistle on its spout.
  const body = flow([[0.262, 0.006], [0.3, 0.03], [0.312, 0.07], [0.302, 0.12], [0.27, 0.18], [0.215, 0.232], [0.15, 0.262], [0.118, 0.27]], b.n(30, 14));
  b.turned([[0, 0.004], [0.25, 0.004], [0.255, 0], [0.262, 0.001], ...body, [0.114, 0.274], [0.106, 0.274]], { segs: 88, least: 36, look: POLISHED, color: '#bdc0c2' });
  b.turned([[0.258, 0.0085], [0.305, 0.0105], [0.309, 0.014], [0.306, 0.0185], [0.29, 0.02]], { segs: 88, least: 36, look: { ...LOOKS.steel, rough: 0.3 }, color: '#8f9294' });
  b.turned([[0.112, 0.27], [0.1155, 0.276], [0.112, 0.281], [0.095, 0.288], [0.06, 0.2975], [0.025, 0.302], [0.014, 0.303]], { segs: 56, least: 24, look: POLISHED, color: '#c1c4c6' });
  b.turned([[0.012, 0.3], [0.0115, 0.314], [0.022, 0.321], [0.029, 0.332], [0.027, 0.344], [0.016, 0.352], [0, 0.354]], { segs: 32, least: 14, look: GRIP, color: BLACK });
  // The spout, to the left as you look at it.
  const spout = flow([[0.235, 0.135, 0], [0.31, 0.175, 0], [0.365, 0.235, 0], [0.405, 0.3, 0]], b.n(18, 8));
  b.tube(spout, { r: (t) => lerp(0.066, 0.031, t ** 0.75), sides: b.n(28, 12), open: true, look: POLISHED, color: '#bdc0c2' });
  const tip = times(place(0.4, 0.292, 0), place(0, 0, 0, 0, 0, -0.55));
  b.turned([[0.034, 0], [0.0385, 0.004], [0.0395, 0.02], [0.039, 0.044], [0.034, 0.052], [0.016, 0.0545], [0.013, 0.051], [0, 0.05]], { segs: 32, least: 16, m: tip, look: GRIP, color: BLACK });
  for (let i = 0; i < 5; i++) b.again(rivet(b), { m: times(tip, place(sin(i * TAU / 5) * 0.024, 0.0545, cos(i * TAU / 5) * 0.024, 0, 0, 0, 0.0035)), color: '#55585a' });
  // (A lever to tip the whistle up by.)
  b.tube([[0.372, 0.334, 0], [0.345, 0.372, 0], [0.315, 0.392, 0]], { r: (t, a) => 1 / hypot(cos(a) / 0.005, sin(a) / 0.012), sides: b.n(10, 6), look: GRIP, color: BLACK });
  const hoop = flow([[-0.245, 0.205, 0], [-0.268, 0.3, 0], [-0.262, 0.4, 0], [-0.21, 0.495, 0], [-0.115, 0.552, 0], [0, 0.57, 0], [0.115, 0.552, 0], [0.2, 0.5, 0], [0.243, 0.42, 0], [0.245, 0.31, 0], [0.212, 0.232, 0]], b.n(60, 26));
  b.tube(hoop, { r: (t, a) => 1 / hypot(cos(a) / 0.013, sin(a) / 0.0045), sides: b.n(12, 6), look: POLISHED, color: STEEL });
  b.tube(hoop.slice(Math.round(hoop.length * 0.27), Math.round(hoop.length * 0.74)), { r: (t, a) => (1 + 0.1 * cos(t * TAU * 4) * 0.4) / hypot(cos(a) / 0.0215, sin(a) / 0.0175), sides: b.n(20, 10), caps: 4, look: GRIP, color: BLACK });
  for (const [x, y, t] of [[-0.247, 0.218, 1.2], [0.214, 0.242, -0.95]]) b.again(rivet(b), { m: times(place(x + (x < 0 ? -0.006 : 0.008), y + 0.004, 0, 0, 0, t), place(0, 0, 0, 0, 0, 0, 0.0085)) });
}

export function mixingBowl(tray) {
  const { solid: b } = tray;
  // A steel bowl of batter with a whisk in it, and the eggs that did not go in.
  const at = place(0.08, 0, 0.06);
  bowl(b, { r: 0.375, h: 0.235, foot: 0.4, thick: 0.006, open: 1.3, m: at, look: { ...LOOKS.brushed, rough: 0.24 }, color: '#b9bcbe', segs: 90 });
  b.tube(Array.from({ length: b.n(80, 36) }, (_, i, n = b.n(80, 36)) => [sin((i / n) * TAU) * 0.378, 0.236, cos((i / n) * TAU) * 0.378]), { r: 0.0065, sides: b.n(9, 5), closed: true, m: at, look: POLISHED, color: '#c1c4c6' });
  const [c, d] = [ink('#e2c47c'), ink('#cfa54e')];
  b.surface({ u: b.n(80, 36), v: b.n(26, 11), closeU: true, poles: [false, true], m: at, look: { ...LOOKS.cream, rough: 0.28, coat: 0.65, soft: 0.5 }, at: (s, t) => {
    const a = s * TAU;
    const r = 0.337 * (1 - t);
    // Trails of the whisk, round and round in it.
    const trail = sin(r * 130 - a) * smooth(0.0, 0.1, r) * smooth(0.337, 0.27, r);
    return [sin(a) * r, 0.142 + 0.0045 * trail + 0.006 * noise(sin(a) * r * 9, 1, cos(a) * r * 9), cos(a) * r];
  }, shade: (v) => v.color.copy(c).lerp(d, clamp(0.3 + 0.6 * noise(v.x * 11, 2, v.z * 11) + 0.25 * smooth(0.3, 0.337, hypot(v.x + 0, v.z)))) });
  whisk(b, { m: times(at, place(-0.045, 0.1, 0.02, 0.5, 0.75, -0.72)), size: 0.92 });
  egg(b, { m: place(-0.37, 0.056, -0.13, 0, 0.6, 1.45), r: 0.054, seed: 2 });
  egg(b, { m: place(-0.255, 0.054, -0.27, 0, 2.2, 1.5), r: 0.054, seed: 5, color: '#d3b48e' });
  // (One of them open and empty.)
  for (const [x, z, turn, tip, up] of [[0.05, -0.405, 0.4, 2.7, 0.03], [0.17, -0.4, 1.9, 0.5, 0.0572]]) {
    const m = place(x, up, z, tip, turn, 0.2);
    const edge = (s) => 0.1 * noise(sin(s * TAU) * 3 + x * 30, 1, cos(s * TAU) * 3) + 0.05 * noise(sin(s * TAU) * 9, x * 9, cos(s * TAU) * 9);
    for (const under of [false, true]) b.surface({ u: b.n(40, 18), v: b.n(10, 5), closeU: true, poles: [true, false], flip: under, m, look: { ...LOOKS.shell, rough: under ? 0.4 : 0.5 }, at: (s, t) => { const a = s * TAU; const p = t * (1.45 + edge(s)); const r = under ? 0.0505 : 0.052; return [sin(a) * sin(p) * r, -cos(p) * r * 1.1, cos(a) * sin(p) * r]; }, color: under ? '#d8d0c2' : '#b98558' });
  }
}
// An egg, its blunt end down, r across.
export function egg(b, { m, r = 0.05, color = '#b98558', seed = 1 }) {
  const [c, d] = [ink(color), blend(color, '#8a5a34', 0.4)];
  b.surface({ u: b.n(36, 16), v: b.n(24, 10), closeU: true, poles: [true, true], m, look: { ...LOOKS.shell, rough: 0.5, coat: 0.2 }, at: (s, t) => { const a = s * TAU; const p = t * PI; const y = -cos(p); const x = sin(p) * (1 - 0.13 * y - 0.04 * y * y); return [sin(a) * x * r, y * r * 1.28, cos(a) * x * r]; }, shade: (v) => v.color.copy(c).lerp(d, clamp(0.2 + 0.35 * noise(v.x * 12 + seed, v.y * 12, v.z * 12) + 0.6 * smooth(0.42, 0.7, noise(v.x * 95, v.y * 95, v.z * 95 + seed)))) });
}
// A whisk, its wires' tip at the origin and its handle up +y.
export function whisk(b, { m, size = 1, color = STEEL }) {
  const mm = times(m, place(0, 0, 0, 0, 0, 0, size));
  const N = 6;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI + 0.1;
    const n = b.n(34, 14);
    b.tube(Array.from({ length: n + 1 }, (_, k) => { const t = (k / n) * 2 - 1; const u = abs(t); const x = Math.sign(t) * (u < 0.5 ? 0.062 * sin((u / 0.5) * (PI / 2)) : lerp(0.0085, 0.062, cos(((u - 0.5) / 0.5) * (PI / 2)) ** 1.25)); const y = u < 0.5 ? 0.075 * (1 - cos((u / 0.5) * (PI / 2))) + 0.0018 * i : 0.075 + 0.155 * sin(((u - 0.5) / 0.5) * (PI / 2)) ** 1.1; return [sin(a) * x, y, cos(a) * x]; }), { r: 0.0021, sides: b.n(6, 4), open: true, m: mm, look: POLISHED, color });
  }
  b.turned([[0, 0.212], [0.0105, 0.214], [0.0125, 0.222], [0.0115, 0.25], [0.0095, 0.262], [0.0115, 0.29], [0.0145, 0.34], [0.0145, 0.4], [0.0115, 0.44], [0.0105, 0.452], [0.006, 0.4575], [0, 0.4585]], { segs: 24, least: 10, m: mm, look: { ...LOOKS.brushed, rough: 0.28 }, color });
  ring(b, times(mm, place(0, 0.468, 0)), 0.012, 0.0022, color);
}

// -------------------------------------------------------- knives and boards

// A cook's knife lying along x on its side, its handle to -x and its edge to +z;
// `long` is how long the blade is.
function cooksKnife(b, { m, long = 0.36, tall = 0.075 }) {
  const mm = times(m, place(0, 0, 0, PI / 2, 0, 0));
  const edge = (t) => -tall * (1 - smooth(0.25, 1.08, t) ** 1.7);
  const N = 18;
  const bottom = Array.from({ length: N + 1 }, (_, i) => [long * (i / N), edge(i / N)]);
  const spine = Array.from({ length: 9 }, (_, i) => { const t = 1 - i / 8; return [long * t * 0.985, 0.006 - 0.0085 * smooth(0.55, 1, t)]; });
  b.slab([...bottom, ...spine], 0.0055, { bevel: 0.0018, steps: 1, m: mm, look: { ...LOOKS.brushed, rough: 0.26 }, color: '#b7babd' });
  // (Ground brighter along its edge.)
  b.slab([...bottom.map(([x, y]) => [x + 0.001, y + 0.0008]), ...bottom.map(([x, y]) => [x + 0.001, min(0.001, y + 0.0125)]).reverse()], 0.0061, { bevel: 0.0004, steps: 1, m: mm, look: POLISHED, color: '#d3d6d8' });
  loft(b, [[-0.03, 0.0001, 0.0001], [-0.0285, 0.012, 0.007], [0.0, 0.0135, 0.0085], [0.004, 0.0135, 0.0082]].map(([y, w, d]) => [y, w, d, 0.0, 0]), { square: 3, u: 24, least: 12, m: times(mm, place(-0.0, -0.008, 0, 0, 0, -PI / 2)), look: POLISHED, color: '#c3c6c8' });
  const grip = flow([[0, 0.0155, 0.0095, 0], [0.03, 0.0145, 0.0105, 0], [0.09, 0.0165, 0.0115, 0.002], [0.145, 0.0155, 0.0105, 0.001], [0.178, 0.0185, 0.0105, -0.004], [0.19, 0.0135, 0.0075, -0.005]], b.n(16, 8));
  loft(b, [[0, 0, 0], ...grip.map(([y, w, d, x]) => [y, w, d, x, 0]), [0.193, 0, 0, -0.005]], { square: 3.4, u: 28, least: 12, m: times(mm, place(-0.024, -0.008, 0, 0, 0, PI / 2)), look: GRIP, color: BLACK });
  for (const x of [-0.06, -0.115, -0.17]) for (const s of [-1, 1]) b.again(rivet(b), { m: times(mm, place(x, -0.008, s * 0.0102, s * (PI / 2), 0, 0), place(0, 0, 0, 0, 0, 0, 0.0052)) });
}
// A board of strips of wood glued side by side: how high its top is.
function butcherBoard(b, W, D, H, { n = 9, color = '#b27a45', dark = '#7a4a24' } = {}) {
  for (let i = 0; i < n; i++) {
    const tone = 0.5 + 0.5 * noise(i * 2.7, 1, 1);
    const [p, d] = [blend(color, '#d3a56c', 0.6 * tone), blend(dark, '#a56f3e', 0.6 * tone)];
    b.box(W, H, D / n - 0.0006, { r: 0.0035, segs: 1, fill: [16, 1, 5], m: place(0, H / 2, ((i + 0.5) / n - 0.5) * D), look: LOOKS.wood, shade: (v) => {
      const lines = sin((v.z + 0.004 * noise(v.x * 2.2 + i * 7, 1, 2)) * (420 + 160 * tone) + i * 2);
      v.color.copy(p).lerp(d, clamp(0.2 + 0.26 * lines + 0.3 * noise(v.x * 3 + i * 9, v.y * 30, v.z * 120)));
    } });
  }
  return H;
}
export function cuttingBoard(tray) {
  const { solid: b } = tray;
  const Y = butcherBoard(b, 0.94, 0.64, 0.04);
  cooksKnife(b, { m: place(-0.1, Y + 0.0125, -0.215, 0, 0.12, 0), long: 0.44, tall: 0.085 });
  // Half cut up: a cucumber in slices, a tomato.
  const cuke = [];
  for (let i = 0; i < 9; i++) cuke.push([0.36 - i * 0.03, i]);
  for (const [x, i] of cuke) cucumberSlice(b, { m: place(x, Y + 0.036, 0.02 + 0.008 * noise(i, 2, 1), 0, 0, 1.05 + 0.1 * noise(i, 1, 1)), r: 0.05, h: 0.009, seed: i });
  for (const [x, z, turn] of [[0.2, -0.105, 1], [0.105, -0.09, 2.4]]) cucumberSlice(b, { m: place(x, Y + 0.0006, z, 0, turn, 0), r: 0.05, h: 0.009, seed: turn });
  tomato(b, { m: place(-0.32, Y + 0.075, 0.19, 0.1, 0.6, -0.12), r: 0.092, seed: 4 });
  for (const [x, z, up, tip] of [[-0.13, 0.19, 0, 0], [-0.075, 0.165, 0.011, 0.14], [-0.02, 0.185, 0.022, 0.16]]) b.again(tomatoSlice(b, 0.08), { m: place(x, Y + up, z, 0, x * 9, tip) });
  for (let i = 0; i < 3; i++) b.tube(flow([[0.05 + 0.012 * i, Y + 0.008, 0.25 - 0.02 * i], [0.2, Y + 0.008, 0.262 - 0.022 * i], [0.4, Y + 0.008, 0.24 - 0.03 * i]], 8), { r: 0.0068, sides: b.n(10, 5), look: { ...LOOKS.leaf, coat: 0.5 }, shade: (v) => v.color.copy(ink('#d8dcc0')).lerp(ink('#4c8a2c'), smooth(0.08, 0.35, v.t)) });
}
export function knifeBlock(tray) {
  const { solid: b } = tray;
  // A block of walnut leaning towards you, the knives in it by their handles.
  const [A, B, C, D] = [[-0.12, 0], [0.24, 0], [0.12, 0.5], [-0.24, 0.27]];
  const wood = grain('#8a5a34', '#4a2a14', { along: 'x', seed: 3, fine: 46 });
  const W = 0.36;
  b.box(1, 1, W, { r: 0.012, segs: 2, fill: [10, 12, 8], look: LOOKS.wood, bend: (p) => {
    const [s, t] = [p[0] + 0.5, p[1] + 0.5];
    const z = p[2];
    const at = (k) => lerp(lerp(A[k], B[k], s), lerp(D[k], C[k], s), t);
    [p[0], p[1], p[2]] = [-z, at(1), at(0)];
  }, m: place(0, 0, 0.02), shade: (v) => wood(v) });
  // Which way the knives lean out: square to the top of it.
  const lean = atan2(C[1] - D[1], C[0] - D[0]);
  const top = (x, k) => times(place(x, lerp(D[1], C[1], k), lerp(D[0], C[0], k) + 0.02), place(0, 0, 0, -lean, 0, 0));
  const hold = (x, k, long, w, d) => {
    const m = top(x, k);
    b.box(w * 1.5, 0.002, d * 0.75, { r: 0.0008, segs: 1, m: times(m, place(0, 0.0008, 0)), look: LOOKS.wood, color: '#1d120a' });
    loft(b, [[-0.01, w * 0.36, d * 0.5], [0.012, w * 0.4, d * 0.52], [0.02, w * 0.42, d * 0.52]], { square: 3, u: 20, least: 10, m, look: POLISHED, color: '#c3c6c8' });
    loft(b, [[0.018, 0, 0], ...flow([[0.018, w * 0.45, d * 0.5, 0, 0], [long * 0.4, w * 0.5, d * 0.54, 0, 0.002], [long * 0.75, w * 0.48, d * 0.5, 0, 0], [long * 0.97, w * 0.45, d * 0.62, 0, -0.004], [long, w * 0.36, d * 0.5, 0, -0.005]], b.n(12, 6)), [long + 0.003, 0, 0, 0, -0.005]], { square: 3.4, u: 24, least: 10, m, look: GRIP, color: BLACK });
    for (const t of [0.3, 0.55, 0.8]) for (const s of [-1, 1]) b.again(rivet(b), { m: times(m, place(s * w * 0.47, long * t, 0, 0, 0, -s * (PI / 2)), place(0, 0, 0, 0, 0, 0, 0.0055)) });
  };
  for (const [x, k, long, w, d] of [[0.115, 0.8, 0.2, 0.03, 0.046], [0.04, 0.8, 0.19, 0.029, 0.043], [-0.04, 0.8, 0.185, 0.028, 0.04], [0.115, 0.42, 0.155, 0.025, 0.034], [0.055, 0.42, 0.15, 0.025, 0.033], [-0.005, 0.42, 0.145, 0.025, 0.032]]) hold(x, k, long, w, d);
  // A steel to sharpen them on, and a pair of scissors.
  {
    const m = top(-0.12, 0.8);
    b.turned([[0.009, -0.01], [0.009, 0.01], [0.0165, 0.013], [0.0165, 0.02], [0.013, 0.03], [0.0155, 0.09], [0.016, 0.15], [0.0125, 0.178], [0, 0.182]], { segs: 24, least: 10, m, look: GRIP, color: BLACK });
    ring(b, times(m, place(0, 0.19, 0)), 0.0125, 0.0024);
    const s = top(-0.105, 0.4);
    b.box(0.052, 0.002, 0.014, { r: 0.0008, segs: 1, m: times(s, place(0, 0.0008, 0)), look: LOOKS.wood, color: '#1d120a' });
    for (const k of [-1, 1]) {
      b.box(0.012, 0.05, 0.004, { r: 0.0015, segs: 1, m: times(s, place(k * 0.007, 0.014, k * 0.0022, 0, 0, -k * 0.16)), look: POLISHED, color: '#c3c6c8' });
      b.tube(Array.from({ length: b.n(28, 14) }, (_, i, n = b.n(28, 14)) => { const a = (i / n) * TAU; return [k * (0.0345 + 0.021 * sin(a)), 0.076 + 0.034 * cos(a), k * 0.002]; }), { r: 0.0068, sides: b.n(10, 6), closed: true, m: s, look: GRIP, color: '#9a1d1d' });
      b.tube([[k * 0.009, 0.03, k * 0.002], [k * 0.017, 0.045, k * 0.002], [k * 0.023, 0.052, k * 0.002]], { r: 0.0075, sides: b.n(10, 6), m: s, look: GRIP, color: '#9a1d1d' });
    }
  }
}
export function grater(tray) {
  const { solid: b, rng } = tray;
  const Y = board(b, 0.9, 0.66, { h: 0.028, color: '#bf925f', dark: '#8a5c34' });
  const at = place(-0.15, Y, 0.06, 0, 0.42, 0);
  const H = 0.5;
  const half = (y) => lerp(0.142, 0.1, y / H);
  const skin = { ...LOOKS.brushed, rough: 0.24 };
  loft(b, Array.from({ length: 11 }, (_, i) => { const y = (i / 10) * H; return [y, half(y), half(y) * 0.82]; }), { square: 9, u: 56, least: 28, m: at, look: skin, color: '#b9bcbe' });
  loft(b, [[H, half(H), half(H) * 0.82], [H + 0.006, half(H) - 0.006, half(H) * 0.82 - 0.006], [H + 0.007, 0, 0]], { square: 9, u: 56, least: 28, m: at, look: skin, color: '#a5a8aa' });
  loft(b, [[-0.0, 0.147, 0.1215], [0.01, 0.1475, 0.122], [0.016, 0.145, 0.12]], { square: 8, u: 56, least: 28, m: at, look: GRIP, color: BLACK });
  loft(b, [[H - 0.012, half(H) + 0.004, half(H) * 0.82 + 0.004], [H + 0.008, half(H) + 0.004, half(H) * 0.82 + 0.004], [H + 0.012, half(H) - 0.002, half(H) * 0.82 - 0.002], [H + 0.012, 0, 0]], { square: 8, u: 56, least: 28, m: at, look: GRIP, color: BLACK });
  b.tube(flow([[-0.082, H, 0], [-0.084, H + 0.05, 0], [-0.06, H + 0.095, 0], [0, H + 0.108, 0], [0.06, H + 0.095, 0], [0.084, H + 0.05, 0], [0.082, H, 0]], b.n(30, 14)), { r: (t, a) => 1 / hypot(cos(a) / 0.013, sin(a) / 0.0175), sides: b.n(16, 8), m: at, look: GRIP, color: BLACK });
  // Its teeth: a hole with a lip pushed out over it, coarse on the front, finer
  // round the sides.
  const tooth = stamp('grater tooth', b.q, (s) => {
    s.surface({ u: 14, v: 1, closeU: true, poles: [false, true], look: { ...LOOKS.iron, rough: 0.8 }, color: '#1b1c1d', at: (u, t) => { const a = u * TAU; return [sin(a) * (1 - t), 0.05, cos(a) * 0.8 * (1 - t)]; }, flip: false });
    s.surface({ u: 12, v: 5, look: POLISHED, color: '#d0d3d5', at: (u, t) => { const a = lerp(-PI / 2, PI / 2, u) * 1.08; const r = lerp(1.32, 0.86, t); return [sin(a) * r, 0.62 * sin(t * PI * 0.62) * max(0, cos(a)) ** 0.6 * (t < 1 ? 1 : 0.92) + 0.02, cos(a) * r * 0.9 - 0.05]; } });
  });
  for (const [side, r, cols, rows] of [[0, 0.0135, 5, 9], [1, 0.0085, 6, 14], [2, 0.0135, 5, 9], [3, 0.0085, 6, 14]]) {
    if (!fine(b) && side > 1) continue;
    const deep = side % 2 ? 1 : 0.82;
    const wide = side % 2 ? 0.82 : 1;
    const R = fine(b) ? rows : Math.ceil(rows * 0.7);
    for (let j = 0; j < R; j++) for (let i = 0; i < cols; i++) {
      const y = lerp(0.055, H - 0.05, j / (R - 1));
      const w = half(y) * wide * 0.72;
      const x = ((i + (j % 2 ? 0.75 : 0.25)) / cols - 0.5) * 2 * w;
      const tilt = atan2(0.042 * deep, H);
      // (Front is -z: the first side.)
      const m = times(at, place(0, 0, 0, 0, side * (PI / 2) + PI, 0), place(x, y, half(y) * deep, PI / 2 - tilt, 0, 0), place(0, 0, 0, 0, PI, 0, r));
      b.again(tooth, { m });
    }
  }
  // A wedge of cheese, and what has been grated off it.
  const [c, d] = [ink('#dfa52e'), ink('#c98a18')];
  const out = [[0, 0], [0.27, -0.085], [0.27, 0.085]];
  b.slab(out, 0.12, { bevel: 0.006, steps: 2, m: times(place(0.13, Y + 0.0605, -0.145, 0, -0.5, 0), place(0, 0, 0, -PI / 2, 0, 0)), look: { ...LOOKS.icing, rough: 0.4, coat: 0.3, soft: 0.6 }, shade: (v) => v.color.copy(c).lerp(d, clamp(0.25 + 0.5 * noise(v.x * 12, v.y * 12, v.z * 12))) });
  b.slab([[0.268, -0.0868], [0.274, -0.0868], [0.274, 0.0868], [0.268, 0.0868]], 0.1215, { bevel: 0.001, steps: 1, m: times(place(0.13, Y + 0.0605, -0.145, 0, -0.5, 0), place(0, 0, 0, -PI / 2, 0, 0)), look: { ...LOOKS.skin, rough: 0.35 }, color: '#a4331c' });
  strands(b, { n: 150, rng, m: place(-0.11, 0, -0.225), long: 0.055, r: 0.0036, flat: 0.6, curl: 1.4, heap: 0.012, sides: 4, colors: ['#dfa52e', '#e5b448', '#d3951e'], look: { ...LOOKS.icing, soft: 0.6 }, spot: (g) => { const a = g.next() * TAU; const k = 0.13 * sqrt(g.next()); return [sin(a) * k * 1.25, cos(a) * k * 0.62]; }, floor: (x, z) => Y + 0.045 * max(0, 1 - hypot(x / 0.165, z / 0.082)) });
}

// ------------------------------------------------- to stir and roll with

// A spoon, a spatula or the like of wood up +y, its handle's end at the origin.
function woodenSpoon(b, { m, long = 0.6, w = 0.043, h = 0.064, flat = false, color = '#b98a54', dark = '#80552c', seed = 1 }) {
  const wood = grain(color, dark, { seed });
  b.tube(flow([[0, 0, 0], [0, long * 0.35, 0.001], [0, long - h * 1.6, 0]], b.n(12, 6)), { r: (t) => lerp(0.0105, 0.0088, t), sides: b.n(14, 7), caps: 4, m, look: LOOKS.wood, shade: wood });
  b.surface({ u: b.n(34, 16), v: b.n(22, 11), closeU: true, poles: [true, true], m, look: LOOKS.wood, at: (s, t) => {
    const a = s * TAU;
    const p = t * PI;
    // From the handle's width out to the bowl's.
    const y = long - h - cos(p) * h * (t < 0.5 ? 1.5 : 1);
    const k = t < 0.5 ? max(sin(p) ** 1.7, 0.2 * smooth(0, 0.06, t)) : flat ? min(1, sin(p) * 2.4) ** 0.6 : sin(p) ** 0.9;
    const hollow = flat ? 0 : 0.0125 * max(0, 1 - (sin(a) * k) ** 2 * 1.25 - ((t - 0.56) / 0.34) ** 2);
    return [sin(a) * w * k, y, cos(a) * lerp(0.0105, flat ? 0.0055 : 0.0125, smooth(0.1, 0.5, t)) * min(1, k * 1.5 + 0.1) * (t === 0 || t === 1 ? 0 : 1) + (cos(a) < 0 ? hollow : hollow * 0.45)];
  }, shade: wood });
}
export function utensils(tray) {
  const { solid: b } = tray;
  // A crock of them, glazed cream over bare clay.
  const [cream, clay, blue] = [ink('#d3c8b0'), ink('#a5714a'), ink('#3f6484')];
  const H = 0.38;
  const pts = [[0, 0.006], [0.15, 0.006], [0.156, 0], [0.168, 0.004], [0.176, 0.02], [0.18, 0.05], [0.183, 0.07], [0.186, 0.13], [0.187, 0.2], [0.185, 0.27], [0.18, 0.32], [0.18, 0.345], [0.189, 0.36], [0.19, H - 0.008], [0.184, H], [0.176, H - 0.004], [0.168, 0.35], [0.168, 0.26], [0.168, 0.14], [0.162, 0.05], [0, 0.03]];
  b.turned(pts, { segs: 72, least: 32, look: { ...LOOKS.china, grain: 0.14, fine: 0.4 }, ripple: (a, t) => 0.006 * noise(sin(a) * 2, t * 5, cos(a) * 2), shade: (v) => {
    const drip = 0.062 + 0.012 * noise(atan2(v.x, v.z) * 2.2, 1, 1);
    if (v.y < drip && v.t < 0.5) { v.color.copy(clay); v.rough = 0.8; v.coat = 0; } else {
      v.color.copy(cream).lerp(ink('#b39a72'), 0.35 * smooth(0.36, 0.375, v.y) + 0.2 * clamp(noise(v.x * 9, v.y * 9, v.z * 9)));
      if (v.t < 0.62 && abs(v.y - 0.285) < 0.016) v.color.lerp(blue, 0.85);
    }
  } });
  // Each stands on the bottom of it and leans on its rim.
  const lean = (a, tilt) => times(place(-sin(a) * 0.09, 0.04, -cos(a) * 0.09), place(0, 0, 0, 0, a, 0), place(0, 0, 0, tilt, 0, 0));
  woodenSpoon(b, { m: times(lean(0.7, 0.36), place(0, 0, 0, 0, 2.2, 0)), long: 0.76, seed: 2, w: 0.05, h: 0.07 });
  woodenSpoon(b, { m: times(lean(4.9, 0.4), place(0, 0, 0, 0, 1.3, 0)), long: 0.7, seed: 5, flat: true, w: 0.046, h: 0.082, color: '#9a6636', dark: '#5f3818' });
  whisk(b, { m: times(lean(2.6, 0.27), place(0, 0.79, 0, PI, 0, 0)), size: 1.35 });
  // A spatula with a head of red rubber.
  {
    const m = times(lean(3.7, 0.34), place(0, 0, 0, 0, -0.6, 0));
    b.tube([[0, 0, 0], [0, 0.3, 0], [0, 0.56, 0]], { r: 0.0095, sides: b.n(14, 7), caps: 4, m, look: LOOKS.wood, shade: grain('#b98a54', '#80552c', { seed: 8 }) });
    b.box(0.1, 0.16, 0.016, { r: 0.0075, segs: 3, fill: [4, 6, 1], m: times(m, place(0, 0.625, 0)), look: { ...LOOKS.plastic, rough: 0.48, soft: 0.3 }, color: '#b3221f', bend: (p) => { p[2] *= lerp(1.25, 0.6, smooth(-0.08, 0.08, p[1])); if (p[1] > 0) p[1] -= 0.028 * smooth(-0.02, 0.05, p[0]) ** 2; } });
  }
  // A ladle and a slotted turner of steel.
  {
    const m = times(lean(5.9, 0.3), place(0, 0, 0, 0, 0.5, 0));
    b.tube(flow([[0, 0, 0], [0, 0.35, 0], [0, 0.66, 0], [0, 0.72, 0.012]], b.n(16, 8)), { r: (t, a) => 1 / hypot(cos(a) / 0.0034, sin(a) / 0.0105), sides: b.n(12, 6), m, look: { ...LOOKS.brushed, rough: 0.26 }, color: STEEL });
    const cup = times(m, place(0, 0.735, 0.062, -0.35, 0, 0));
    for (const under of [false, true]) b.surface({ u: b.n(36, 16), v: b.n(12, 6), closeU: true, poles: [true, false], flip: under, m: cup, look: POLISHED, color: STEEL, at: (s, t) => { const a = s * TAU; const p = t * (PI / 2); const r = under ? 0.061 : 0.0635; return [sin(a) * sin(p) * r, -cos(p) * r * 0.8, cos(a) * sin(p) * r]; } });
  }
  {
    const m = times(lean(1.75, 0.38), place(0, 0, 0, 0, 1.75, 0));
    b.tube([[0, 0, 0], [0, 0.3, 0], [0, 0.56, 0]], { r: (t, a) => 1 / hypot(cos(a) / 0.0034, sin(a) / lerp(0.0125, 0.0085, t)), sides: b.n(12, 6), m, look: { ...LOOKS.brushed, rough: 0.26 }, color: STEEL });
    const slot = (x) => { const [w, h] = [0.0045, 0.042]; return [[x - w, -h], [x - w, h], [x, h + 0.004], [x + w, h], [x + w, -h], [x, -h - 0.004]]; };
    b.slab([[-0.036, -0.068], [0.036, -0.068], [0.046, 0.05], [0.042, 0.062], [-0.042, 0.062], [-0.046, 0.05]], 0.004, { bevel: 0.0012, steps: 1, holes: [-0.026, -0.009, 0.009, 0.026].map(slot), m: times(m, place(0, 0.622, 0.004, 0.12, 0, 0)), look: { ...LOOKS.brushed, rough: 0.26 }, color: STEEL });
  }
}
export function rollingPin(tray) {
  const { solid: b } = tray;
  // Dough rolled out on a floury board, with cutters to press shapes out of it.
  const flour = (x, z) => clamp(0.55 * fbmOf(x * 5, z * 5) + 0.75 * exp(-((hypot(x * 0.8, z) / 0.36) ** 4)));
  const [pale, deep, dust] = [ink('#b98552'), ink('#8a5a30'), ink('#d9d3c6')];
  const Y = 0.032;
  b.box(0.96, Y, 0.72, { r: 0.01, segs: 2, fill: [40, 1, 52], m: place(0, Y / 2, 0), look: { ...LOOKS.wood, rough: 0.75 }, shade: (v) => {
    const ringed = 0.5 + 0.5 * sin(hypot(v.z * 1.4 - 0.1 + 0.035 * noise(v.x * 1.7, 4, v.z * 2), v.y - 0.24) * 190 + 1.5 * noise(v.x * 1.2, 7, v.z * 3));
    v.color.copy(pale).lerp(deep, clamp(0.12 + 0.5 * ringed ** 3 + 0.2 * noise(v.x * 1.5, v.y * 70, v.z * 110)));
    if (v.y > Y * 0.6) v.color.lerp(dust, 0.8 * clamp(flour(v.x, v.z) + 0.35 * noise(v.x * 40, 1, v.z * 40) - 0.05));
  } });
  const [c, d] = [ink('#d9bf8e'), ink('#c5a263')];
  const round = (a) => 1 + 0.05 * noise(sin(a) * 1.4, 3, cos(a) * 1.4) + 0.025 * noise(sin(a) * 4, 5, cos(a) * 4);
  b.surface({ u: b.n(80, 34), v: b.n(20, 9), closeU: true, poles: [false, true], m: place(0.02, 0, 0.02), look: { ...LOOKS.dough, rough: 0.7, soft: 0.5, pores: 0 }, at: (s, t) => {
    const a = s * TAU;
    const k = t < 0.1 ? 1 : 1 - (t - 0.1) / 0.9;
    const r = round(a) * k;
    return [sin(a) * r * 0.405, Y + (t === 0 ? 0 : 0.0145 * smooth(0, 0.16, t) + 0.0015 * noise(sin(a) * r * 5, 1, cos(a) * r * 5)), cos(a) * r * 0.29];
  }, shade: (v) => v.color.copy(c).lerp(d, clamp(0.25 + 0.5 * noise(v.x * 9, 1, v.z * 9))).lerp(dust, 0.6 * clamp(0.1 + noise(v.x * 16, 3, v.z * 16) + 0.3 * noise(v.x * 60, 3, v.z * 60))) });
  const T = Y + 0.0152;
  // The pin, lying across the back of it.
  const pin = times(place(0.0, T + 0.0545, 0.12, 0, 0.2, 0), place(0, 0, 0, 0, 0, PI / 2));
  const wood = grain('#c29a63', '#8d6133', { seed: 4, fine: 40 });
  const barrel = [[0, -0.27], [0.044, -0.27], [0.052, -0.264], [0.054, -0.25], [0.055, -0.15], [0.055, 0], [0.055, 0.15], [0.054, 0.25], [0.052, 0.264], [0.044, 0.27], [0, 0.27]];
  b.turned(barrel.flatMap(([r, y], i) => (i > 3 && i < 7 ? [[r, y], [r, y + 0.075]] : [[r, y]])), { segs: 52, least: 22, m: pin, look: LOOKS.wood, shade: (v) => { wood(v); v.color.lerp(dust, 0.45 * clamp(noise(v.x * 26, v.y * 14, v.z * 26) + 0.05)); } });
  for (const s of [-1, 1]) b.turned([[0.012, 0.268], [0.012, 0.284], [0.0205, 0.289], [0.0225, 0.31], [0.0195, 0.345], [0.0215, 0.38], [0.0225, 0.395], [0.017, 0.408], [0, 0.412]], { segs: 28, least: 12, m: times(pin, place(0, 0, 0, s > 0 ? 0 : PI, 0, 0)), look: { ...LOOKS.wood, coat: 0.6 }, shade: grain('#8f2a1e', '#5f150f', { seed: s }) });
  // A star and a heart of tin, and one of each cut out already.
  const star = (r, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU; const k = i % 2 ? 0.52 : 1; return [sin(a) * r * k, cos(a) * r * k]; });
  const heart = (s) => Array.from({ length: 30 }, (_, i) => { const a = -(i / 30) * TAU; return [s * 16 * sin(a) ** 3 * -1, s * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]; });
  // (Rounded where it bends, with points between.)
  const soften = (pts, n) => { const loop = [...pts, pts[0], pts[1]]; return flow(loop, n * loop.length).slice(n, -n); };
  const cutter = (pts, m, h = 0.05) => {
    const N = pts.length;
    for (const under of [false, true]) b.surface({ u: N, v: 1, closeU: true, flip: under, m, look: POLISHED, color: '#c6c9cb', at: (s, t) => { const [x, z] = pts[Math.round(s * N) % N]; const k = under ? 0.965 : 1; return [x * k, t * h, z * k]; } });
    b.tube(pts.map(([x, z]) => [x, h, z]), { r: 0.0032, sides: b.n(7, 4), closed: true, m, look: POLISHED, color: '#d0d3d5' });
  };
  const S = soften(star(0.068), fine(b) ? 4 : 2);
  const Hh = heart(0.0042);
  cutter(S, place(0.17, T - 0.004, -0.13, 0, 0.3, 0));
  cutter(Hh, place(-0.17, T - 0.004, -0.115, 0, PI + 0.25, 0));
  const cookie = (pts, m) => b.slab([...pts].reverse().map(([x, z]) => [x, -z]).reverse().map(([x, y]) => [x * 0.95, y * 0.95]), 0.015, { bevel: 0.004, steps: 2, m: times(m, place(0, 0.0075, 0, -PI / 2, 0, 0)), look: { ...LOOKS.dough, rough: 0.7, soft: 0.5, pores: 0 }, color: '#d8bd8b' });
  cookie(S.map(([x, z]) => [-x, z]).reverse(), place(0.4, Y, -0.27, 0, 0.8, 0));
  cookie(Hh, place(-0.395, Y, -0.265, 0, PI - 0.4, 0));
}
const fbmOf = (x, z) => noise(x, 5, z) + 0.5 * noise(x * 2.1, 6, z * 2.1);

export function colander(tray) {
  const { solid: b } = tray;
  // White enamel with a blue rim, full of holes, on three feet.
  const [R, H, FOOT, OPEN, Y] = [0.37, 0.235, 0.42, 1.35, 0.055];
  const at = place(0, Y, 0);
  bowl(b, { r: R, h: H, foot: FOOT, thick: 0.007, open: OPEN, m: at, look: LOOKS.enamel, color: '#d3cfc6', band: '#1f3f78', segs: 90 });
  const rf = R * FOOT;
  const out = (k) => [rf + ((R - rf) * sin(k * OPEN)) / sin(OPEN), 0.012 + ((H - 0.012) * (1 - cos(k * OPEN))) / (1 - cos(OPEN))];
  // A hole: dark, with an edge where the enamel dips into it.
  const hole = stamp('colander hole', b.q, (s) => {
    s.surface({ u: s.n(14, 8), v: 2, closeU: true, poles: [false, true], look: { ...LOOKS.enamel, rough: 0.5 }, at: (u, t) => { const a = u * TAU; const r = [1, 0.8, 0][Math.round(t * 2)]; return [sin(a) * r, 0.06, cos(a) * r]; }, shade: (v) => v.color.copy(ink('#4a4a4c')).lerp(ink('#1a1a1b'), smooth(0.2, 0.5, v.t)) });
  });
  const ringOf = (r, y, nx, ny, n, turn, size) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; for (const s of [1, -1]) { const [x, yy] = [r - (s < 0 ? 0.0074 * nx : -0.0002), y - (s < 0 ? 0.0074 * ny : -0.0002)]; b.again(hole, { m: times(at, place(0, 0, 0, 0, a, 0), place(0, yy, x, s > 0 ? PI / 2 + atan2(-ny, nx) : atan2(-ny, nx) - PI / 2, 0, 0), place(0, 0, 0, 0, 0, 0, size)) }); } } };
  const rows = fine(b) ? 9 : 6;
  for (let j = 0; j < rows; j++) {
    const k = lerp(0.2, 0.86, j / (rows - 1));
    const [r, y] = out(k);
    const [r1, y1] = out(k + 0.01);
    const l = hypot(r1 - r, y1 - y);
    // (Out of the wall: down and away.)
    const [nx, ny] = [(y1 - y) / l, -(r1 - r) / l];
    const n = Math.round((fine(b) ? 6 : 4) * 6 * lerp(0.6, 1, k));
    ringOf(r, y, nx, ny, n, (j % 2) * (PI / n), 0.0088);
  }
  // Holes in its bottom too, seen from above.
  for (const [r, n] of [[0, 1], [0.04, 6], [0.08, 12], [0.12, 18]]) for (let i = 0; i < n; i++) b.again(hole, { m: times(at, place(sin((i / n) * TAU) * r, 0.0125, cos((i / n) * TAU) * r, 0, 0, 0, 0.0088)) });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; b.tube(flow([[sin(a) * 0.17, Y + 0.02, cos(a) * 0.17], [sin(a) * 0.2, 0.026, cos(a) * 0.2], [sin(a) * 0.205, 0.0118, cos(a) * 0.205]], 6), { r: 0.0115, sides: b.n(12, 6), caps: 4, look: LOOKS.enamel, color: '#1f3f78' }); }
  for (const s of [-1, 1]) b.tube(flow([[s * (R - 0.012), Y + H - 0.03, -0.075], [s * (R + 0.035), Y + H - 0.012, -0.066], [s * (R + 0.066), Y + H - 0.006, -0.036], [s * (R + 0.072), Y + H - 0.005, 0], [s * (R + 0.066), Y + H - 0.006, 0.036], [s * (R + 0.035), Y + H - 0.012, 0.066], [s * (R - 0.012), Y + H - 0.03, 0.075]], b.n(30, 13)), { r: 0.0092, sides: b.n(12, 6), look: LOOKS.enamel, color: '#1f3f78' });
}

// -------------------------------------------------- to weigh and measure

// Figures as a clock or a scale shows them, h high, in the x-y plane from the
// origin on along +x: bars, seven to a figure.
const BARS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function figures(b, { m, text, h = 0.04, color, look = LOOKS.candy }) {
  const w = h * 0.5;
  const t = h * 0.11;
  let x = 0;
  for (const c of String(text)) {
    if (c === ':') { for (const y of [0.3, 0.7]) b.box(t, t, 0.0012, { r: 0.0002, segs: 1, m: times(m, place(x + t, h * y, 0)), look, color }); x += t * 3.2; continue; }
    const bar = { a: [w / 2, h, 1], b: [w, h * 0.75, 0], c: [w, h * 0.25, 0], d: [w / 2, 0, 1], e: [0, h * 0.25, 0], f: [0, h * 0.75, 0], g: [w / 2, h / 2, 1] };
    for (const k of BARS[c]) { const [bx, by, flat] = bar[k]; b.box(flat ? w - t * 0.9 : t, flat ? t : h / 2 - t * 0.9, 0.0012, { r: 0.0002, segs: 1, m: times(m, place(x + bx, by, 0)), look, color }); }
    x += w + h * 0.24;
  }
}
export function measuringCups(tray) {
  const { solid: b, clear: g } = tray;
  // A glass jug with its marks in red, half full of milk.
  const jug = place(0.19, 0, 0.13, 0, -0.35, 0);
  const H = 0.34;
  const wide = (y) => lerp(0.142, 0.17, clamp(y / H));
  const rows = [0.024, 0.06, 0.11, 0.16, 0.21, 0.26, 0.3, 0.325];
  const pts = [[0, 0.004], [0.12, 0.004], [0.132, 0], [0.141, 0.004], ...rows.map((y) => [wide(y), y]), [wide(H) + 0.003, H - 0.004], [wide(H) + 0.002, H], [wide(H) - 0.004, H + 0.001], [wide(H) - 0.007, H - 0.004], ...rows.slice(1).reverse().map((y) => [wide(y) - 0.0075, y]), [0.124, 0.02], [0, 0.017]];
  const lip = (a) => exp(-((((((a - PI * 0.5) + PI) % TAU + TAU) % TAU - PI) / 0.3) ** 2));
  g.turned(pts, { segs: 60, least: 26, m: jug, look: LOOKS.glass, ripple: (a, t) => 0.2 * lip(a) * smooth(0.27, H, pts[Math.round(t * (pts.length - 1))][1]) });
  g.tube(flow([[-0.158, 0.3, 0], [-0.225, 0.3, 0], [-0.25, 0.25, 0], [-0.24, 0.15, 0], [-0.205, 0.095, 0], [-0.15, 0.09, 0]], b.n(24, 11)), { r: (t, a) => 1 / hypot(cos(a) / 0.011, sin(a) / 0.0165), sides: b.n(14, 7), open: true, m: jug, look: LOOKS.glass });
  filled(b, { m: jug, wide: (y) => wide(y) - 0.0075, y0: 0.019, y1: 0.19, look: LOOKS.milk, color: '#d9d3c7' });
  const red = '#b01a1a';
  for (let i = 0; i < 9; i++) {
    const y = 0.07 + i * 0.026;
    const arc = i % 2 ? 0.16 : 0.3;
    const a0 = PI + 0.34;
    b.tube(Array.from({ length: 7 }, (_, k) => { const a = a0 - (k / 6) * arc; return [sin(a) * (wide(y) + 0.0012), y, cos(a) * (wide(y) + 0.0012)]; }), { r: (t, a) => 1 / hypot(cos(a) / 0.0022, sin(a) / 0.0009), sides: 6, caps: 1, m: jug, look: LOOKS.enamel, color: red });
    if (i % 2 === 0) { const a = PI - 0.12; figures(b, { m: times(jug, place(sin(a) * (wide(y) + 0.0016), y - 0.0085, cos(a) * (wide(y) + 0.0016), 0, a, 0)), text: `${(i / 2 + 1) * 100}`.slice(0, 3), h: 0.017, color: red, look: LOOKS.enamel }); }
  }
  // Steel cups, one inside the next, and spoons on a ring.
  const cup = (m, r, h) => {
    b.turned([[0, 0.002], [r * 0.86, 0.002], [r * 0.94, 0.006], [r, h * 0.5], [r * 1.03, h - 0.002], [r * 1.045, h], [r * 1.02, h + 0.001], [r * 0.985, h - 0.003], [r * 0.955, h * 0.5], [r * 0.9, 0.0095], [r * 0.8, 0.006], [0, 0.006]], { segs: 48, least: 22, m, look: { ...LOOKS.brushed, rough: 0.25 }, color: '#bdc0c2' });
    b.tube(flow([[-r * 0.98, h - 0.006, 0], [-r - 0.03, h - 0.002, 0], [-r - 0.09, h + 0.002, 0], [-r - 0.15, h - 0.004, 0]], b.n(12, 6)), { r: (t, a) => 1 / hypot(cos(a) / 0.0024, sin(a) / lerp(0.0165, 0.0125, t)), sides: b.n(12, 6), m, look: { ...LOOKS.brushed, rough: 0.25 }, color: '#bdc0c2' });
  };
  const nest = place(-0.19, 0, 0.12, 0, 0.5, 0);
  cup(nest, 0.115, 0.105);
  cup(times(nest, place(0, 0.032, 0, 0, 0.22, 0)), 0.095, 0.09);
  cup(times(nest, place(0, 0.062, 0, 0, 0.46, 0)), 0.076, 0.074);
  const loop = [-0.02, -0.2];
  ring(b, place(loop[0], 0.0075, loop[1], PI / 2, 0, 0), 0.0225, 0.0028);
  [[0.95, 0.036, 0.2], [0.35, 0.031, 0.185], [-0.25, 0.026, 0.17], [-0.85, 0.021, 0.155]].forEach(([a, r, long], i) => {
    const m = place(loop[0], 0.004 + 0.0045 * i, loop[1], 0, a, 0);
    b.tube([[0.015, 0.002, 0], [0.06, 0.003, 0], [long - r * 0.9, r * 0.52, 0]], { r: (t, k) => 1 / hypot(cos(k) / 0.0018, sin(k) / 0.0078), sides: b.n(10, 6), m, look: POLISHED, color: '#c1c4c6' });
    for (const under of [false, true]) b.surface({ u: b.n(28, 14), v: b.n(8, 4), closeU: true, poles: [true, false], flip: under, m: times(m, place(long, r * 0.55, 0)), look: POLISHED, color: '#c1c4c6', at: (s, t) => { const k = s * TAU; const p = t * (PI / 2); const rr = under ? r - 0.0022 : r; return [sin(k) * sin(p) * rr, -cos(p) * rr * 0.55, cos(k) * sin(p) * rr]; } });
  });
}
export function kitchenScale(tray) {
  const { solid: b } = tray;
  const [mint, deep] = [ink('#7fae9d'), ink('#5f8f80')];
  // A body that widens to its foot, a round dial on the front of it.
  loft(b, [[0, 0, 0], [0.002, 0.2, 0.15], [0.012, 0.212, 0.162], [0.03, 0.212, 0.162], ...flow([[0.045, 0.2, 0.15], [0.12, 0.178, 0.132], [0.24, 0.158, 0.118], [0.315, 0.148, 0.112]], b.n(9, 5)), [0.332, 0.138, 0.103], [0.338, 0.12, 0.088], [0.338, 0, 0]], { square: 4.2, u: 72, least: 32, look: LOOKS.enamel, shade: (v) => v.color.copy(mint).lerp(deep, 0.8 * smooth(0.034, 0.028, v.y)) });
  const dial = place(0, 0.178, -0.129, -PI / 2 + 0.12, 0, 0);
  const R = 0.122;
  b.turned([[R + 0.012, -0.012], [R + 0.014, 0.002], [R + 0.01, 0.009], [R + 0.002, 0.0095], [R - 0.002, 0.005]], { segs: 72, least: 32, m: dial, look: POLISHED, color: '#c6c9cb' });
  b.turned([[R, 0.0045], [R * 0.8, 0.0045], [R * 0.4, 0.0045], [0, 0.0045]], { segs: 60, least: 28, m: dial, look: { ...LOOKS.card, rough: 0.4 }, color: '#d8d2c2' });
  // Its marks, clockwise from the top.
  const spot = (k) => -k * TAU;
  const N = fine(b) ? 50 : 25;
  const on = (a, r) => times(dial, place(0, 0, 0, 0, a, 0), place(0, 0.0056, r));
  for (let i = 0; i < N; i++) {
    const big = i % (N / 5) === 0;
    b.box(big ? 0.0032 : 0.0016, 0.0008, big ? 0.018 : 0.0105, { r: 0.0002, segs: 1, m: on(spot(i / N), big ? R - 0.017 : R - 0.0135), look: LOOKS.card, color: big ? '#2a2422' : '#4a4240' });
  }
  // (Read from the front: across is -x, and up is the dial's z.)
  for (let i = 0; i < 5; i++) { const a = spot(i / 5); figures(b, { m: times(dial, place(sin(a) * (R - 0.039), 0.0056, cos(a) * (R - 0.039)), place(0, 0, 0, PI / 2, 0, 0), place(0, 0, 0, 0, PI, 0), place(-0.0058, -0.0115, 0)), text: i, h: 0.023, color: '#2a2422', look: LOOKS.card }); }
  const hand = times(dial, place(0, 0.0085, 0, 0, spot(0.15), 0));
  b.box(0.0044, 0.0016, R * 0.98, { r: 0.0006, segs: 1, m: times(hand, place(0, 0, R * 0.32)), look: LOOKS.enamel, color: '#a51c1c', bend: (p) => { p[0] *= lerp(1.6, 0.35, smooth(-0.04, 0.06, p[2])); } });
  b.turned([[0.011, 0], [0.0115, 0.003], [0.007, 0.005], [0, 0.0055]], { segs: 20, least: 10, m: hand, look: POLISHED, color: '#c6c9cb' });
  // The bowl on top of it, with apples to weigh.
  b.turned([[0.055, 0.336], [0.05, 0.343], [0.05, 0.352], [0.085, 0.358]], { segs: 40, least: 18, look: POLISHED, color: '#b3b6b8' });
  const at = place(0, 0.35, 0);
  bowl(b, { r: 0.285, h: 0.115, foot: 0.45, thick: 0.005, open: 1.2, m: at, look: { ...LOOKS.brushed, rough: 0.24 }, color: '#bdc0c2', segs: 80 });
  [[0.1, 0.03, 1, '#a8141b'], [-0.08, -0.07, 4, '#a01a1c'], [-0.06, 0.11, 7, '#ad1d18']].forEach(([x, z, seed, red], i) => apple(b, { m: times(at, place(x, 0.108 + 0.008 * i, z, 0.14 * noise(seed, 1, 1), seed, 0.14)), r: 0.093, seed, red, leafy: i === 0 }));
}

// ------------------------------------------------------------ seasoning

export function mortar(tray) {
  const { solid: b, rng } = tray;
  // Of granite, and very heavy.
  const speck = (v, seed = 0) => {
    const n = noise(v.x * 120 + seed, v.y * 120, v.z * 120);
    const g2 = noise(v.x * 60 + 9, v.y * 60 + seed, v.z * 60);
    v.color.copy(ink('#77756f')).lerp(ink('#c2beb4'), 0.75 * smooth(0.1, 0.5, n)).lerp(ink('#2a2a2b'), 0.8 * smooth(0.25, 0.55, g2));
  };
  const pts = [[0, 0.006], [0.16, 0.006], [0.17, 0], [0.19, 0.004], [0.2, 0.02], [0.192, 0.045], [0.186, 0.06], [0.215, 0.09], [0.252, 0.135], [0.278, 0.19], [0.29, 0.25], [0.292, 0.3], [0.287, 0.312], [0.27, 0.316], [0.248, 0.312], [0.238, 0.298], [0.232, 0.25], [0.212, 0.19], [0.175, 0.14], [0.12, 0.108], [0.06, 0.096], [0, 0.093]];
  const more = pts.flatMap((p, i) => (i && i < pts.length - 1 && hypot(p[0] - pts[i + 1][0], p[1] - pts[i + 1][1]) > 0.03 ? [p, [(p[0] + pts[i + 1][0]) / 2, (p[1] + pts[i + 1][1]) / 2]] : [p]));
  b.turned(more, { segs: 110, least: 40, look: GRANITE, shade: (v) => speck(v) });
  const pestle = times(place(0.03, 0.128, -0.01), place(0, 0, 0, 0.32, 0, -0.62));
  b.turned(flow([[0, -0.03], [0.036, -0.024], [0.052, 0.0], [0.05, 0.035], [0.037, 0.09], [0.031, 0.18], [0.033, 0.28], [0.039, 0.35], [0.038, 0.385], [0.024, 0.4], [0, 0.404]], b.n(34, 14)).map(([r, y], i, all) => [i === 0 || i === all.length - 1 ? 0 : max(0.001, r), y]), { segs: 44, least: 18, m: pestle, look: GRANITE, shade: (v) => speck(v, 5) });
  // Peppercorns, whole and crushed.
  const corn = stamp('peppercorn', b.q, (s) => s.ball({ r: 1, w: 10, h: 7, push: (o) => 0.16 * noise(o.x * 3, o.y * 3, o.z * 3), look: { ...LOOKS.crust, grain: 0.7, rough: 0.8 }, shade: (v) => v.color.copy(ink('#2c211a')).lerp(ink('#5f4a38'), clamp(0.3 + 0.8 * noise(v.x * 4, v.y * 4, v.z * 4))) }));
  const floor = (d) => 0.093 + 0.1 * (d / 0.2) ** 2.4;
  for (const [x, y, z, r] of pile(some(b, 74, 34), 0.0125, inRound(0.17), rng, { floor: (x, z) => floor(hypot(x, z)), sink: 0.9, tries: 10, mid: 0.1 })) b.again(corn, { m: place(x, y, z, x * 90, z * 70, 0, r) });
  const bit = die(b, 'crushed pepper', { ...LOOKS.crust, grain: 0.5 }, { uneven: 0.4 });
  for (let i = 0; i < some(b, 130, 30); i++) { const a = rng.next() * TAU; const d = 0.16 * sqrt(rng.next()); b.again(bit, { m: place(sin(a) * d, floor(d) + 0.006 + 0.012 * rng.next(), cos(a) * d, a * 3, a * 5, a, 0.0075 * (0.5 + rng.next())), color: ['#3a2c22', '#8a7358', '#5f4a36', '#1f1712'][i % 4] }); }
  for (const [x, z] of [[-0.36, -0.12], [-0.33, -0.19], [-0.4, -0.2], [0.3, -0.3], [0.24, -0.35]]) b.again(corn, { m: place(x, 0.0145, z, x * 40, z * 50, 0, 0.0125) });
}
export function saltAndPepper(tray) {
  const { solid: b, rng } = tray;
  // Two mills of turned wood, one dark, one pale.
  const mill = (m, wood, h) => {
    const k = h / 0.6;
    const body = [[0, 0.004], [0.088, 0.004], [0.094, 0], [0.1, 0.006], [0.1, 0.03], [0.094, 0.044], [0.085, 0.05], [0.09, 0.062], [0.088, 0.09], [0.07, 0.15], [0.056, 0.22], [0.056, 0.27], [0.068, 0.33], [0.078, 0.37], [0.076, 0.398], [0.06, 0.404]].map(([r, y]) => [r, y * k]);
    b.turned(body, { segs: 56, least: 24, m, look: { ...LOOKS.wood, coat: 0.75, rough: 0.35 }, shade: wood });
    b.turned([[0.058, 0.4], [0.061, 0.404], [0.061, 0.412], [0.057, 0.415]].map(([r, y]) => [r, y * k]), { segs: 48, least: 22, m, look: POLISHED, color: '#c6c9cb' });
    b.turned([[0.055, 0.413], [0.072, 0.418], [0.079, 0.44], [0.076, 0.472], [0.062, 0.505], [0.044, 0.527], [0.032, 0.535], [0.022, 0.537]].map(([r, y]) => [r, y * k]), { segs: 56, least: 24, m, look: { ...LOOKS.wood, coat: 0.75, rough: 0.35 }, shade: wood });
    b.turned([[0.016, 0.535], [0.014, 0.545], [0.019, 0.553], [0.0205, 0.564], [0.015, 0.575], [0, 0.578]].map(([r, y]) => [r, y * k]), { segs: 28, least: 14, m, look: POLISHED, color: '#c6c9cb' });
  };
  mill(place(0.17, 0, 0.12), grain('#5f3a20', '#2a170c', { seed: 2, fine: 34 }), 0.66);
  mill(place(-0.13, 0, 0.17), grain('#c9a26a', '#94683a', { seed: 6, fine: 34 }), 0.5);
  // Flakes of salt in a dish, and some peppercorns.
  const dish = place(-0.17, 0, -0.17);
  bowl(b, { r: 0.13, h: 0.066, foot: 0.5, thick: 0.009, m: dish, look: { ...LOOKS.china, grain: 0.2 }, color: '#4c6a7c', inside: '#6d8a98' });
  b.surface({ u: b.n(40, 18), v: b.n(12, 6), closeU: true, poles: [false, true], m: dish, look: { ...LOOKS.sugared, soft: 0.5 }, at: (s, t) => { const a = s * TAU; const d = 0.108 * (1 - t); return [sin(a) * d, 0.042 + 0.034 * (1 - (d / 0.112) ** 2) + 0.0045 * noise(sin(a) * d * 60, 1, cos(a) * d * 60), cos(a) * d]; }, color: '#d3d1cb' });
  const flake = die(b, 'salt flake', { ...LOOKS.sugared, soft: 0.6 }, { w: 0.011, h: 0.0042, d: 0.009, r: 0.1, uneven: 0.3 });
  for (let i = 0; i < some(b, 150, 40); i++) { const a = rng.next() * TAU; const d = 0.1 * sqrt(rng.next()); b.again(flake, { m: times(dish, place(sin(a) * d, 0.044 + 0.034 * (1 - (d / 0.112) ** 2) + 0.004 * rng.next(), cos(a) * d, rng.next() * 1.2, a * 3, rng.next() * 1.2, 0.7 + 0.7 * rng.next())), color: '#d9d8d3' }); }
  const corn = stamp('peppercorn', b.q, (s) => s.ball({ r: 1, w: 10, h: 7, push: (o) => 0.16 * noise(o.x * 3, o.y * 3, o.z * 3), look: { ...LOOKS.crust, grain: 0.7, rough: 0.8 }, shade: (v) => v.color.copy(ink('#2c211a')).lerp(ink('#5f4a38'), clamp(0.3 + 0.8 * noise(v.x * 4, v.y * 4, v.z * 4))) }));
  for (let i = 0; i < 16; i++) { const a = i * 2.39996; const d = 0.024 * sqrt(i) + 0.004; b.again(corn, { m: place(0.16 + sin(a) * d, 0.0146, -0.19 + cos(a) * d * 0.8, i, i * 2, 0, 0.0128) }); }
}
export function spiceRack(tray) {
  const { solid: b, clear: g, rng } = tray;
  // Two shelves of jars with corks in them.
  const wood = grain('#a5703c', '#6d4422', { along: 'x', seed: 4, fine: 50 });
  const upright = grain('#a5703c', '#6d4422', { along: 'y', seed: 7, fine: 50 });
  const [W, D] = [0.88, 0.26];
  for (const [y, z] of [[0.05, -0.02], [0.44, 0.08]]) {
    b.box(W, 0.022, D, { r: 0.004, segs: 1, fill: [12, 1, 16], m: place(0, y, z), look: LOOKS.wood, shade: wood });
    b.box(W, 0.02, 0.012, { r: 0.003, segs: 1, fill: [12, 1, 1], m: place(0, y + 0.075, z - D / 2 + 0.006), look: LOOKS.wood, shade: wood });
  }
  for (const s of [-1, 1]) b.box(0.024, 0.62, 0.4, { r: 0.005, segs: 1, fill: [1, 14, 14], m: place(s * (W / 2 + 0.01), 0.31, 0.02), look: LOOKS.wood, bend: (p) => { if (p[1] > 0.1 && p[2] < 0) p[2] *= lerp(1, 0.42, smooth(0.1, 0.24, p[1])); }, shade: upright });
  const SPICES = [['#a8300e', 'powder'], ['#c98a10', 'powder'], ['#5a3a1e', 'corn'], ['#6f4a26', 'powder'], ['#5c6b2c', 'leaf'], ['#b8461a', 'flake'], ['#c9b48a', 'seed'], ['#7a2413', 'powder']];
  const jar = (m, [color, kind], i) => {
    const wide = (y) => lerp(0.079, 0.052, smooth(0.165, 0.205, y));
    const rows = [0.012, 0.05, 0.1, 0.15, 0.175, 0.19, 0.205, 0.222];
    g.turned([[0, 0.004], [0.062, 0.004], [0.069, 0], [0.076, 0.003], ...rows.map((y) => [wide(y), y]), [0.058, 0.226], [0.058, 0.236], [0.053, 0.239], [0.047, 0.236]], { segs: 36, least: 18, m, look: LOOKS.glass });
    const [c, d] = [ink(color), blend(color, '#2a1608', 0.4)];
    const top = 0.15 + 0.022 * noise(i * 3, 1, 1);
    const f = kind === 'powder' ? 60 : 110;
    filled(b, { m, wide: (y) => wide(y) - 0.0035, y0: 0.0075, y1: top, look: { ...LOOKS.crust, rough: 0.95, grain: 0.7 }, color, rows: 14, segs: 48, lumps: kind === 'powder' ? null : (o) => 0.0014 * noise(o.x * 160, o.y * 160, o.z * 160), shade: (v) => v.color.copy(c).lerp(d, clamp(0.25 + (kind === 'powder' ? 0.35 : 0.9) * noise(v.x * f, v.y * f, v.z * f + i))) });
    if (kind !== 'powder' && fine(b)) { const bit = kind === 'corn' ? stamp('spice corn', b.q, (s) => s.ball({ r: 0.5, w: 8, h: 6, look: LOOKS.crust })) : die(b, 'spice', LOOKS.crust, { w: 1, h: 0.5, d: 0.6, uneven: 0.3 }); for (let k = 0; k < 36; k++) { const a = rng.next() * TAU; const r = 0.068 * sqrt(rng.next()); b.again(bit, { m: times(m, place(sin(a) * r, top + 0.002, cos(a) * r, a, a * 3, a * 7, kind === 'corn' ? 0.014 : 0.0115)), color: k % 3 ? c : d }); } }
    b.turned([[0, 0.205], [0.043, 0.205], [0.0475, 0.23], [0.051, 0.262], [0.048, 0.268], [0.03, 0.27], [0, 0.27]], { segs: 30, least: 14, m, look: { ...LOOKS.crumb, rough: 0.85, pores: 0.6 }, shade: (v) => v.color.copy(ink('#b8895a')).lerp(ink('#7d5530'), clamp(0.15 + 0.8 * noise(v.x * 90, v.y * 90, v.z * 90))) });
    // A label round the front.
    b.surface({ u: b.n(14, 7), v: 6, m, look: LOOKS.paper, at: (s, t) => { const a = PI + (s - 0.5) * 1.35; return [sin(a) * 0.0802, lerp(0.045, 0.105, t), cos(a) * 0.0802]; }, shade: (v) => { v.color.copy(ink('#d3c8ae')); if (v.t < 0.1 || v.t > 0.9) v.color.copy(ink('#8a7450')); } });
    for (let k = 0; k < 2; k++) b.surface({ u: b.n(8, 4), v: 1, m, look: LOOKS.paper, color: '#4a3a26', at: (s, t) => { const a = PI + (s - 0.5) * [0.8, 0.5][k]; return [sin(a) * 0.0808, [0.083, 0.064][k] + t * 0.006, cos(a) * 0.0808]; } });
  };
  for (let i = 0; i < 8; i++) { const low = i < 4; jar(place((((i % 4) + 0.5) / 4 - 0.5) * (W - 0.06), low ? 0.061 : 0.451, (low ? -0.02 : 0.08) + 0.012, 0, 0.12 * noise(i * 5, 1, 1), 0), SPICES[i], i); }
}

// ------------------------------------------------------- to eat and serve on

// A plate with two rings of blue round it: r across, its foot at y.
function ringed(b, r, y, lip, { m, whole = true } = {}) {
  const [white, blue] = [ink('#d3cec4'), ink('#2f5a86')];
  const well = r * 0.64;
  const up = (d) => y + 0.0125 + (lip - 0.0105) * clamp((d - well) / (r - well)) ** 1.35;
  const lines = [[r - 0.0075, r], [r - 0.036, r - 0.0285]];
  const rows = [r - 0.0075, r - 0.0078, r - 0.0282, r - 0.0285, r - 0.036, r - 0.0363, lerp(well, r, 0.35)];
  const pts = [...(whole ? [[0, y + 0.004]] : []), [well * 0.9, y + 0.004], [well * 0.96, y], [well, y + 0.006], [lerp(well, r, 0.5), y + 0.004 + lip * 0.34], [r - 0.004, y + lip * 0.86], [r, y + lip * 0.95], [r - 0.002, y + lip + 0.002], ...rows.map((d) => [d, up(d)]), ...(whole ? [[well, y + 0.0128], [well * 0.8, y + 0.0125], [well * 0.55, y + 0.0125], [well * 0.3, y + 0.0125], [0, y + 0.0125]] : [])];
  b.turned(pts, { segs: 84, least: 36, m, look: LOOKS.china, shade: (v) => { const d = hypot(v.x, v.z); v.color.copy(white); if (v.t > 0.3 && lines.some(([a, c]) => d > a - 0.0001 && d < c + 0.0001)) v.color.lerp(blue, 0.9); } });
}
export function plates(tray) {
  const { solid: b } = tray;
  // A stack of plates and bowls, just washed.
  const blue = ink('#2f5a86');
  const dish = (r, y, lip, whole, seed) => ringed(b, r, y, lip, { whole, m: place(0.0025 * noise(seed, 1, 1), 0, 0.0025 * noise(seed, 5, 1)) });
  let y = 0;
  for (let i = 0; i < 5; i++) { dish(0.42, y, 0.034, i === 4, i); y += 0.0175; }
  y += 0.0005;
  for (let i = 0; i < 4; i++) { dish(0.3, y, 0.027, i === 3, i + 9); y += 0.0165; }
  y += 0.0005;
  // The bowls go one in the next.
  for (let i = 0; i < 4; i++) bowl(b, { r: 0.205, h: 0.115, foot: 0.5, thick: 0.009, y: y + i * 0.034, m: place(0.003 * noise(i, 7, 1), 0, 0.003 * noise(i, 9, 1)), color: '#d3cec4', band: '#2f5a86', segs: 64, paint: (v, inner) => { if (!inner && abs(v.y - (y + i * 0.034 + 0.088)) < 0.0055) v.color.lerp(blue, 0.9); } });
}
export function placeSetting(tray) {
  const { solid: b, gel, clear: g } = tray;
  // A mat of woven cloth, with a hem.
  const [linen, stripe] = [ink('#8fa3a0'), ink('#d0c8b4')];
  b.box(0.98, 0.008, 0.72, { r: 0.003, segs: 1, fill: [64, 1, 48], m: place(0, 0.004, 0), look: LOOKS.cloth, shade: (v) => {
    v.color.copy(linen).lerp(stripe, 0.16 + 0.12 * noise(v.x * 200, 1, v.z * 30) + 0.12 * noise(v.x * 30, 2, v.z * 200));
    const x = abs(v.x);
    if ((x > 0.4 && x < 0.418) || (x > 0.43 && x < 0.44) || x > 0.476) v.color.lerp(stripe, 0.8);
  } });
  const Y = 0.0085;
  // A big plate with a small one on it.
  ringed(b, 0.275, Y, 0.024);
  ringed(b, 0.205, Y + 0.0135, 0.02);
  // A napkin folded into a fan standing in a ring.
  const nap = place(0.0, Y + 0.03, 0.0);
  const FOLDS = 11;
  for (const under of [false, true]) b.surface({ u: FOLDS * (fine(b) ? 6 : 3), v: b.n(14, 7), flip: under, m: nap, look: { ...LOOKS.cloth, soft: 0.4 }, at: (s, t) => {
    const a = (s - 0.5) * 2.3;
    const pleat = 0.016 * (abs(((s * FOLDS) % 1) * 2 - 1) * 2 - 1) * smooth(0.0, 0.45, t);
    const r = lerp(0.012, 0.2, t);
    return [sin(a) * r, 0.0 + cos(a) * r * 0.86 + 0.012, pleat + 0.012 * sin(s * 40) * (1 - t) + 0.012];
  }, shade: (v) => v.color.copy(ink('#a8323a')).lerp(ink('#7a1d26'), clamp(0.25 + 0.5 * noise(v.x * 30, v.y * 30, v.s * 40))) });
  b.tube(Array.from({ length: b.n(32, 16) }, (_, i, n = b.n(32, 16)) => { const a = (i / n) * TAU; return [sin(a) * 0.036, 0.034, cos(a) * 0.022 + 0.012]; }), { r: (t, a) => 1 / hypot(cos(a) / 0.0135, sin(a) / 0.003), sides: b.n(10, 6), closed: true, m: nap, look: LOOKS.gold, color: '#b98f3c' });
  // The fork to the left of whoever sits here, the knife and spoon to the right.
  fork(b, { m: place(0.335, Y, 0.02, 0, -PI / 2, 0, 0.98) });
  tableKnife(b, { m: place(-0.325, Y, 0.02, 0, -PI / 2, 0, 0.98) });
  spoon(b, { m: place(-0.4, Y, 0.0, 0, -PI / 2, 0, 0.98) });
  // And a glass of water.
  const at = place(-0.31, Y, 0.27);
  const T = tumbler(g, { m: at, r0: 0.062, r1: 0.076, h: 0.23, base: 0.018 });
  filled(gel, { m: at, wide: T.wide, y0: T.floor + 0.001, y1: 0.17, look: { ...LOOKS.gummy, rough: 0.05, coat: 0.9, grain: 0, soft: 1 }, color: '#c3d6da', top: '#cfdfe2' });
  b.again(iceCube(b, 0.05), { m: times(at, place(0.012, 0.156, 0.01, 0.4, 0.5, 0.3)) });
  b.again(iceCube(b, 0.05), { m: times(at, place(-0.022, 0.12, -0.02, 0.2, 1.4, 0.5)) });
}

// ------------------------------------------------------- what is plugged in

export function toaster(tray) {
  const { solid: b } = tray;
  // Chrome, round-shouldered, with two slices just popped up.
  const chrome = { ...LOOKS.steel, rough: 0.1 };
  const Y = 0.03;
  loft(b, [[0, 0, 0], [0, 0.26, 0.135], [0.006, 0.285, 0.158], [0.03, 0.288, 0.162], [0.038, 0.284, 0.158]], { square: 5, u: 72, least: 32, look: GRIP, color: BLACK });
  const wall = [[Y + 0.004, 0.268, 0.146], [Y + 0.014, 0.274, 0.15], [0.12, 0.276, 0.152], [0.21, 0.274, 0.15], [0.262, 0.268, 0.142], [0.296, 0.255, 0.126], [0.316, 0.236, 0.104], [0.3225, 0.215, 0.084], [0.3235, 0.19, 0.07], [0.3235, 0, 0]];
  loft(b, [...wall.slice(0, 2), ...flow(wall.slice(1, 8), b.n(24, 10)).slice(1), ...wall.slice(8)], { square: 5, u: 96, least: 40, look: chrome, color: '#c3c6c8' });
  for (const z of [-0.043, 0.043]) {
    // (The slot, dark inside, with a rim.)
    b.box(0.35, 0.002, 0.052, { r: 0.0009, segs: 1, m: place(0, 0.3242, z), look: LOOKS.iron, color: '#121213' });
    for (const s of [-1, 1]) b.box(0.362, 0.006, 0.005, { r: 0.002, segs: 1, m: place(0, 0.325, z + s * 0.0275), look: chrome, color: '#c9ccce' });
    const [crumb, brown, dark] = [ink('#d0a05c'), ink('#a5622a'), ink('#5f2f12')];
    const seed = z * 90;
    b.box(0.27, 0.27, 0.036, { r: 0.012, segs: 3, fill: [18, 18, 1], m: place(0.004 * Math.sign(z), 0.326 + (z < 0 ? 0.0 : 0.022), z, 0, 0, 0.015 * Math.sign(z)), look: { ...LOOKS.crumb, pores: 0.9 }, bend: (p) => {
      // A loaf's outline: two round shoulders over a narrower waist.
      const up = smooth(0.02, 0.135, p[1]);
      p[0] *= 1 - 0.07 * exp(-(((p[1] - 0.035) / 0.035) ** 2)) + 0.03 * up;
      p[1] -= 0.028 * up * abs(p[0] / 0.135) ** 4 + 0.007 * up * exp(-((p[0] / 0.03) ** 2));
    }, shade: (v) => {
      const e = max(abs(v.x) / 0.135, abs(v.y) / 0.135);
      const n = noise(v.x * 14 + seed, v.y * 14, v.z * 14);
      v.color.copy(crumb).lerp(brown, clamp(0.5 * smooth(0.5, 0.95, e) + 0.35 + 0.65 * n)).lerp(dark, 0.7 * smooth(0.97, 1.0, e) + 0.35 * smooth(0.45, 0.75, n));
      if (abs(v.z) < 0.014) { v.color.copy(brown).lerp(dark, 0.45); v.pores = 0.1; v.rough = 0.6; }
    } });
  }
  // The lever and the knob on the end of it, and a cord.
  b.box(0.003, 0.17, 0.014, { r: 0.001, segs: 1, m: place(-0.2765, 0.17, -0.035), look: LOOKS.iron, color: '#121213' });
  b.box(0.045, 0.024, 0.062, { r: 0.009, segs: 3, m: place(-0.298, 0.235, -0.035), look: GRIP, color: BLACK });
  const knob = times(place(-0.275, 0.105, 0.055), place(0, 0, 0, 0, 0, PI / 2));
  b.turned([[0.034, 0], [0.034, 0.004], [0.027, 0.006], [0.026, 0.024], [0.022, 0.028], [0, 0.029]], { segs: 40, least: 18, m: knob, ripple: (a, t) => (t > 0.3 && t < 0.8 ? 0.025 * cos(a * 14) : 0), look: GRIP, color: BLACK });
  b.box(0.0035, 0.002, 0.02, { r: 0.0005, segs: 1, m: times(knob, place(0, 0.0295, 0.011)), look: LOOKS.enamel, color: '#d0cbc0' });
  // Lines pressed into its side.
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.box(0.34 - 0.0 * i, 0.0055, 0.004, { r: 0.0018, segs: 1, m: place(0, 0.118 + i * 0.017, z * 0.1522), look: chrome, color: '#d0d3d5' });
  b.tube(flow([[0.27, 0.03, 0.09], [0.33, 0.012, 0.12], [0.38, 0.0085, 0.2], [0.33, 0.0085, 0.28], [0.22, 0.0085, 0.3], [0.17, 0.0085, 0.36], [0.24, 0.0085, 0.43]], b.n(40, 16)), { r: 0.0072, sides: b.n(10, 5), look: GRIP, color: BLACK });
}
export function blender(tray) {
  const { solid: b, clear: g, rng } = tray;
  // The motor, its knob and buttons, and a tall glass jug of fruit on it.
  loft(b, [[0, 0, 0], [0.002, 0.165, 0.165], [0.01, 0.176, 0.176], ...flow([[0.02, 0.177, 0.177], [0.09, 0.165, 0.165], [0.17, 0.142, 0.142], [0.215, 0.128, 0.128]], b.n(10, 5)), [0.228, 0.118, 0.118], [0.232, 0.1, 0.1], [0.232, 0, 0]], { square: 4, u: 72, least: 32, look: { ...LOOKS.enamel, rough: 0.2 }, color: '#a01c1c' });
  loft(b, [[-0.0, 0.171, 0.171], [0.014, 0.179, 0.179], [0.02, 0.179, 0.179], [0.022, 0.17, 0.17]], { square: 4, u: 72, least: 32, look: POLISHED, color: '#b9bcbe' });
  const face = times(place(0, 0.098, -0.163, -0.13, 0, 0), place(0, 0, 0, -PI / 2, 0, 0));
  b.turned([[0.052, -0.006], [0.053, 0.003], [0.049, 0.006], [0.04, 0.0065]], { segs: 48, least: 22, m: face, look: POLISHED, color: '#c9ccce' });
  b.turned([[0.04, 0.004], [0.0395, 0.022], [0.035, 0.027], [0, 0.0275]], { segs: 48, least: 22, m: face, ripple: (a, t) => (t < 0.7 ? 0.02 * cos(a * 18) : 0), look: GRIP, color: BLACK });
  b.box(0.004, 0.002, 0.028, { r: 0.0006, segs: 1, m: times(face, place(0, 0.0278, 0, 0, 0.6, 0), place(0, 0, -0.018)), look: LOOKS.enamel, color: '#d6d1c7' });
  for (const s of [-1, 1]) b.turned([[0.0125, -0.002], [0.0125, 0.007], [0.01, 0.009], [0, 0.0095]], { segs: 24, least: 12, m: times(face, place(s * 0.088, 0, 0)), look: POLISHED, color: '#c9ccce' });
  // The collar and the blades in the bottom of the jug.
  b.turned([[0.118, 0.23], [0.118, 0.262], [0.112, 0.27], [0.104, 0.272]], { segs: 56, least: 26, ripple: (a, t) => (t > 0.1 && t < 0.5 ? 0.012 * cos(a * 30) : 0), look: GRIP, color: BLACK });
  b.turned([[0, 0.272], [0.1, 0.272]].reverse(), { segs: 40, least: 20, look: { ...LOOKS.steel, rough: 0.3 }, color: '#8f9294' });
  b.turned([[0.016, 0.272], [0.014, 0.292], [0.01, 0.296], [0, 0.297]], { segs: 20, least: 10, look: POLISHED, color: '#c9ccce' });
  for (let i = 0; i < 4; i++) b.box(0.055, 0.003, 0.015, { r: 0.001, segs: 1, m: times(place(0, 0.292, 0, 0, i * (PI / 2) + 0.4, 0), place(0.036, 0.007 * (i % 2 ? 1 : -1) + 0.004, 0, 0.1, 0, i % 2 ? 0.35 : -0.25)), look: POLISHED, color: '#c9ccce', bend: (p) => { p[2] *= lerp(1, 0.35, smooth(-0.02, 0.027, p[0])); } });
  const [Y0, H] = [0.268, 0.4];
  const wide = (y) => lerp(0.104, 0.146, clamp((y - Y0) / H));
  const flute = (a, t) => 0.012 * cos(a * 8) * smooth(0, 0.1, t) * smooth(1, 0.85, t);
  const ups = [0, 0.03, 0.09, 0.15, 0.21, 0.27, 0.33, 0.37, 0.4].map((k) => Y0 + k);
  g.turned(ups.map((y) => [wide(y), y]), { segs: 72, least: 32, ripple: flute, look: LOOKS.glass });
  g.tube(flow([[-0.118, 0.33, 0], [-0.19, 0.345, 0], [-0.222, 0.4, 0], [-0.232, 0.5, 0], [-0.222, 0.59, 0], [-0.19, 0.628, 0], [-0.138, 0.632, 0]], b.n(28, 12)), { r: (t, a) => 1 / hypot(cos(a) / 0.0105, sin(a) / 0.019), sides: b.n(14, 7), open: true, look: LOOKS.glass });
  for (let i = 0; i < 6; i++) { const y = Y0 + 0.09 + i * 0.045; b.tube(Array.from({ length: 6 }, (_, k) => { const a = PI - 0.32 + (k / 5) * (i % 2 ? 0.14 : 0.24); const r = wide(y) * (1 + 0.012 * cos(a * 8)) + 0.0014; return [sin(a) * r, y, cos(a) * r]; }), { r: (t, a) => 1 / hypot(cos(a) / 0.002, sin(a) / 0.0009), sides: 5, caps: 1, look: LOOKS.enamel, color: '#d3cfc6' }); }
  b.turned([[0.138, 0.664], [0.153, 0.667], [0.156, 0.676], [0.154, 0.696], [0.146, 0.703], [0.09, 0.705], [0.07, 0.706], [0.066, 0.712], [0.066, 0.728], [0.06, 0.734], [0, 0.735]], { segs: 60, least: 28, look: GRIP, color: BLACK });
  // Milk with strawberries, banana and blueberries, about to be a smoothie.
  filled(b, { wide: (y) => wide(y) - 0.006, y0: 0.2985, y1: 0.4, look: LOOKS.milk, color: '#dbbfc0', rows: 6 });
  const coin = stamp('banana coin', b.q, (s) => s.turned([[0, -0.3], [0.94, -0.3], [1, -0.2], [1, 0.2], [0.94, 0.3], [0.6, 0.3], [0.28, 0.3], [0, 0.3]], { segs: 24, least: 12, look: { ...LOOKS.flesh, rough: 0.5, soft: 0.5 }, shade: (v) => { const d = hypot(v.x, v.z); v.color.copy(ink('#dccb8c')).lerp(ink('#c9ab5c'), smooth(0.9, 1, d) * 0.7 + 0.5 * smooth(0.3, 0.1, d)); } }));
  const blue = stamp('blender blueberry', b.q, (s) => s.ball({ r: 1, w: 12, h: 9, look: { ...LOOKS.fuzz, rough: 0.6 }, color: '#2f3a63' }));
  const put = pile(some(b, 30, 22), (i) => [0.034, 0.03, 0.017][i % 3], (r) => { const a = r.next() * TAU; const d = 0.11 * sqrt(r.next()); return [sin(a) * d, cos(a) * d]; }, rng, { floor: () => 0.392, sink: 0.86, tries: 24, mid: 0.0 });
  put.forEach(([x, y, z, r], i) => { const k = min(1, (wide(y) - 0.01 - r) / max(1e-4, hypot(x, z))); const at = [x * k, min(y, 0.63), z * k, 1.3 * noise(i, 1, 1), i * 1.7, 1.3 * noise(i, 4, 2)]; if (i % 3) b.again([null, coin, blue][i % 3], { m: place(...at, r * (i % 3 === 1 ? 1.15 : 1)) }); else strawberry(b, { m: place(...at, 0.092), leaf: false, seed: i + 1 }); });
}
export function standMixer(tray) {
  const { solid: b } = tray;
  // Side on: its stand to the right, its head out to the left over a steel bowl.
  const paint = { ...LOOKS.enamel, rough: 0.12 };
  const color = '#a3161b';
  const N = b.n(20, 9);
  // The foot, long and flat.
  loft(b, [[0, 0, 0, 0, 0], [0.0, 0.36, 0.15, 0.02, 0], [0.008, 0.378, 0.17, 0.02, 0], [0.03, 0.38, 0.172, 0.02, 0], [0.046, 0.372, 0.165, 0.02, 0], [0.054, 0.35, 0.145, 0.02, 0], [0.056, 0, 0, 0.02, 0]], { square: 3.2, u: 88, least: 36, look: paint, color });
  // The neck, up from the back of it.
  loft(b, flow([[0.03, 0.115, 0.125, -0.24, 0], [0.09, 0.098, 0.098, -0.25, 0], [0.2, 0.084, 0.08, -0.25, 0], [0.32, 0.084, 0.078, -0.242, 0], [0.42, 0.096, 0.086, -0.225, 0], [0.5, 0.11, 0.092, -0.2, 0]], N), { square: 2.7, u: 56, least: 24, look: paint, color });
  // The head: a bullet along x.
  const head = times(place(0, 0.565, 0), place(0, 0, 0, 0, 0, -PI / 2));
  loft(b, [[-0.375, 0, 0], ...flow([[-0.374, 0.03, 0.03, 0, 0], [-0.362, 0.068, 0.066, 0, 0], [-0.32, 0.098, 0.09, 0, 0], [-0.22, 0.112, 0.103, 0, 0], [-0.05, 0.115, 0.108, 0, 0], [0.12, 0.106, 0.102, 0, 0], [0.26, 0.09, 0.088, 0, 0], [0.32, 0.078, 0.078, 0, 0]], b.n(30, 13)), [0.327, 0.07, 0.07], [0.327, 0, 0]], { square: 2.4, u: 64, least: 28, m: head, look: paint, color });
  // A band of steel round it, and the hub at its end.
  loft(b, [[0.075, 0.1115, 0.1065], [0.078, 0.1135, 0.1085], [0.094, 0.1125, 0.1075], [0.097, 0.1095, 0.105]], { square: 2.4, u: 64, least: 28, m: head, look: POLISHED, color: '#c9ccce' });
  b.turned([[0.05, 0.322], [0.052, 0.33], [0.05, 0.343], [0.04, 0.347], [0.03, 0.346], [0.028, 0.35], [0.0, 0.351]], { segs: 40, least: 18, m: head, look: POLISHED, color: '#c9ccce' });
  for (const s of [-1, 1]) {
    // A lever for its speed on one side, a lock on the other.
    b.turned([[0.017, 0], [0.017, 0.006], [0.012, 0.009], [0, 0.0095]], { segs: 24, least: 12, m: place(-0.2, 0.53, s * 0.0955, s * (PI / 2), 0, 0), look: POLISHED, color: '#c9ccce' });
    b.tube([[-0.2, 0.53, s * 0.104], [-0.155, 0.534, s * 0.112]], { r: 0.0045, sides: b.n(8, 5), look: POLISHED, color: '#c9ccce' });
    b.ball({ r: 0.0115, w: 16, h: 10, m: place(-0.148, 0.5345, s * 0.113), look: GRIP, color: BLACK });
  }
  // What turns under the head, and the whisk on it.
  b.turned([[0.042, 0.482], [0.043, 0.452], [0.038, 0.44], [0.018, 0.438], [0.016, 0.4]].reverse(), { segs: 36, least: 16, m: place(0.17, 0, 0), look: POLISHED, color: '#c1c4c6' });
  whisk(b, { m: times(place(0.17, 0.118, 0), place(0, 0, 0, 0, 0.3, 0)), size: 0.92 * 1.02, color: '#c6c9cb' });
  // The bowl, with its handle, on a plate screwed to the foot.
  b.turned([[0.115, 0.053], [0.115, 0.062], [0.108, 0.065], [0.09, 0.066]], { segs: 48, least: 22, m: place(0.17, 0, 0), look: POLISHED, color: '#b3b6b8' });
  const at = place(0.17, 0.062, 0);
  const steel = { ...LOOKS.steel, rough: 0.14 };
  const wall = flow([[0.078, 0.006], [0.112, 0.03], [0.14, 0.075], [0.156, 0.13], [0.162, 0.19], [0.164, 0.232]], b.n(16, 8));
  b.turned([[0.085, 0], [0.08, 0.004], ...wall, [0.17, 0.236], [0.171, 0.241], [0.166, 0.243], [0.16, 0.238], ...wall.slice(1).reverse().map(([r, y]) => [r - 0.005, y + 0.002]), [0.06, 0.013], [0, 0.012]], { segs: 72, least: 32, m: at, look: steel, color: '#c3c6c8' });
  b.tube(flow([[0.03, 0.205, -0.158], [0.04, 0.212, -0.205], [0.045, 0.17, -0.232], [0.043, 0.105, -0.222], [0.034, 0.075, -0.18], [0.028, 0.075, -0.135]], b.n(22, 10)), { r: (t, a) => 1 / hypot(cos(a) / 0.0048, sin(a) / 0.013), sides: b.n(12, 6), m: at, look: steel, color: '#c3c6c8' });
  // Cream in it, whipped.
  b.surface({ u: b.n(48, 22), v: b.n(14, 7), closeU: true, poles: [false, true], m: at, look: LOOKS.cream, at: (s, t) => { const a = s * TAU; const r = 0.1545 * (1 - t); return [sin(a) * r, 0.15 + 0.008 * sin(r * 170 - a) * smooth(0, 0.04, r) * smooth(0.154, 0.12, r) + 0.006 * noise(sin(a) * r * 20, 1, cos(a) * r * 20), cos(a) * r]; }, color: '#d8cfbf' });
}
export function riceCooker(tray) {
  const { solid: b, rng } = tray;
  // Open, the rice in it just done.
  const [white, grey] = [ink('#cfcbc3'), ink('#3a3b3e')];
  const body = [[0, 0, 0], [0, 0.25, 0.25], [0.008, 0.272, 0.272], [0.02, 0.28, 0.28], ...flow([[0.03, 0.283, 0.283], [0.12, 0.3, 0.3], [0.22, 0.303, 0.303], [0.3, 0.292, 0.292]], b.n(12, 6)), [0.318, 0.28, 0.28], [0.324, 0.262, 0.262]];
  const at = place(0, 0, -0.04);
  loft(b, body, { square: 3, u: 88, least: 36, m: at, look: { ...LOOKS.enamel, rough: 0.2 }, shade: (v) => { v.color.copy(white); if (v.y < 0.027) v.color.copy(grey); } });
  b.surface({ u: b.n(88, 36), v: 3, closeU: true, m: at, look: LOOKS.brushed, color: '#a5a8aa', at: (s, t) => { const a = s * TAU; const k = 2 / 3; const [w, r] = [0.262, 0.212]; const [x, z] = [Math.sign(sin(a)) * abs(sin(a)) ** k * w, Math.sign(cos(a)) * abs(cos(a)) ** k * w]; return [lerp(x, sin(a) * r, t), 0.324 - 0.004 * t, lerp(z, cos(a) * r, t)]; } });
  // The pot in it, and its rice.
  b.turned([[0.225, 0.322], [0.226, 0.331], [0.219, 0.334], [0.211, 0.331], [0.208, 0.3], [0.207, 0.24]], { segs: 72, least: 32, m: at, look: { ...LOOKS.iron, coat: 0.4 }, color: '#2f3033' });
  const c = ink('#d6d1c4');
  b.surface({ u: b.n(60, 28), v: b.n(16, 8), closeU: true, poles: [false, true], m: at, look: { ...LOOKS.rice, grain: 0.5 }, at: (s, t) => { const a = s * TAU; const r = 0.2065 * (1 - t); return [sin(a) * r, 0.272 + 0.026 * (1 - (r / 0.2065) ** 2) + 0.006 * noise(sin(a) * r * 26, 1, cos(a) * r * 26), cos(a) * r]; }, shade: (v) => v.color.copy(c).lerp(ink('#c0b69c'), clamp(0.3 + 0.5 * noise(v.x * 70, 1, v.z * 70))) });
  rice(b, some(b, 560, 150), (r) => { const a = r.next() * TAU; const d = 0.203 * sqrt(r.next()); return { p: [sin(a) * d, 0.2745 + 0.026 * (1 - (d / 0.2065) ** 2) + 0.004 * r.next(), cos(a) * d - 0.04], n: [0.3 * (r.next() - 0.5), 1, 0.3 * (r.next() - 0.5)] }; }, rng, { s: 1.15 });
  // The paddle stood in it.
  {
    const m = times(place(-0.07, 0.27, -0.09), place(0, 0, 0, -0.35, 0.5, 0.62));
    loft(b, [[-0.02, 0, 0], ...flow([[-0.02, 0.03, 0.004, 0, 0], [0.02, 0.042, 0.0055, 0, 0], [0.07, 0.04, 0.006, 0, 0], [0.12, 0.018, 0.0062, 0, 0], [0.2, 0.0125, 0.0065, 0, 0], [0.27, 0.0165, 0.0065, 0, 0], [0.29, 0.012, 0.005, 0, 0]], b.n(20, 10)), [0.293, 0, 0]], { square: 2.3, u: 28, least: 14, m, look: LOOKS.plastic, color: '#d3cec4' });
  }
  // Its lid, tipped up behind.
  const lid = times(place(0, 0.338, 0.215), place(0, 0, 0, 1.36, 0, 0), place(0, 0, -0.262));
  loft(b, [[0, 0, 0], [0, 0.255, 0.255], [0.006, 0.272, 0.272], ...flow([[0.014, 0.28, 0.28], [0.045, 0.276, 0.276], [0.075, 0.245, 0.245], [0.09, 0.19, 0.19]], b.n(9, 5)), [0.097, 0.1, 0.1], [0.098, 0, 0]], { square: 3, u: 80, least: 36, m: lid, look: { ...LOOKS.enamel, rough: 0.2 }, color: '#cfcbc3' });
  b.turned([[0, -0.012], [0.15, -0.011], [0.2, -0.008], [0.21, -0.003], [0.212, 0.004]], { segs: 64, least: 30, m: lid, look: { ...LOOKS.steel, rough: 0.24 }, color: '#bfc2c4' });
  b.turned([[0, -0.0175], [0.03, -0.0175], [0.036, -0.0135], [0.037, -0.008]], { segs: 28, least: 14, m: lid, look: GRIP, color: '#54565a' });
  // The buttons on its front, and a clock.
  const face = place(0, 0.17, -0.3405, 0.035, PI, 0);
  b.box(0.27, 0.115, 0.012, { r: 0.006, segs: 2, m: face, look: { ...LOOKS.glass, rough: 0.12 }, color: '#17181a' });
  figures(b, { m: times(face, place(-0.045, 0.004, 0.0068)), text: '12:25', h: 0.032, color: '#e08a3a' });
  for (let i = 0; i < 5; i++) b.turned([[0.0115, 0], [0.0115, 0.004], [0.009, 0.0055], [0, 0.006]], { segs: 20, least: 10, m: times(face, place(-0.096 + i * 0.048, -0.031, 0.005), place(0, 0, 0, PI / 2, 0, 0)), look: LOOKS.plastic, color: i === 2 ? '#c9502a' : '#a9a7a2' });
}
export function microwave(tray) {
  const { solid: b, gel } = tray;
  const [W, H, D] = [0.94, 0.53, 0.62];
  const y0 = 0.018;
  const shell = { ...LOOKS.brushed, rough: 0.36, metal: 0.8 };
  const front = -D / 2;
  // A shell round a lit oven: its walls, then what is inside.
  const slabOf = (w, h, d, x, y, z, more = {}) => b.box(w, h, d, { r: 0.01, segs: 2, m: place(x, y0 + y, z), look: shell, color: '#a5a8ab', ...more });
  const T = 0.03;
  slabOf(W, T, D, 0, T / 2, 0);
  slabOf(W, T, D, 0, H - T / 2, 0);
  slabOf(T, H, D, W / 2 - T / 2, H / 2, 0);
  slabOf(0.25, H, D, -W / 2 + 0.125, H / 2, 0);
  slabOf(W, H, T, 0, H / 2, D / 2 - T / 2);
  // (Left as you look at it is +x: the door's side.)
  const [x0, x1] = [-W / 2 + 0.25, W / 2 - T];
  const cx = (x0 + x1) / 2;
  const cw = x1 - x0;
  const cream = { look: { ...LOOKS.enamel, rough: 0.3 }, color: '#d9cda6' };
  b.box(cw + 0.004, 0.004, D - 0.05, { r: 0.001, segs: 1, fill: [6, 1, 6], m: place(cx, y0 + T + 0.002, 0), ...cream });
  b.box(cw + 0.004, 0.004, D - 0.05, { r: 0.001, segs: 1, m: place(cx, y0 + H - T - 0.002, 0), ...cream });
  b.box(cw + 0.004, H - 2 * T, 0.004, { r: 0.001, segs: 1, fill: [6, 4, 1], m: place(cx, y0 + H / 2, D / 2 - T - 0.002), ...cream });
  for (const x of [x0 + 0.002, x1 - 0.002]) b.box(0.004, H - 2 * T, D - 0.05, { r: 0.001, segs: 1, m: place(x, y0 + H / 2, 0), ...cream });
  // A mug of cocoa going round on its glass plate.
  b.turned([[0, 0], [0.18, 0], [0.205, 0.004], [0.22, 0.013], [0.216, 0.015], [0.2, 0.008], [0, 0.006]], { segs: 48, least: 24, m: place(cx, y0 + T + 0.012, 0.0), look: { ...LOOKS.glass, rough: 0.1 }, color: '#b8c4c2' });
  const mug = place(cx + 0.03, y0 + T + 0.019, -0.04, 0, 0.6, 0);
  b.turned([[0, 0], [0.07, 0], [0.078, 0.008], [0.08, 0.05], [0.08, 0.15], [0.077, 0.153], [0.073, 0.15], [0.073, 0.128], [0, 0.128]], { segs: 40, least: 20, m: mug, look: LOOKS.china, shade: (v) => { v.color.copy(ink('#3f7a9a')); if (v.t > 0.68) v.color.copy(ink('#d3cec4')); if (v.t > 0.95) v.color.copy(ink('#5c2d12')); } });
  b.tube(flow([[-0.078, 0.125, 0], [-0.125, 0.12, 0], [-0.135, 0.075, 0], [-0.115, 0.035, 0], [-0.078, 0.035, 0]], 12), { r: 0.0095, sides: b.n(10, 6), open: true, m: mug, look: LOOKS.china, color: '#3f7a9a' });
  // The door: a frame round dark glass, and its handle.
  const [dx, dw] = [(x0 + W / 2) / 2 + 0.0, W / 2 - x0];
  const z = front - 0.012;
  const frame = { look: { ...LOOKS.enamel, rough: 0.16 }, color: '#1b1c1e' };
  const rail = 0.062;
  b.box(dw, rail, 0.026, { r: 0.006, segs: 2, m: place(dx, y0 + rail / 2 + 0.006, z), ...frame });
  b.box(dw, rail, 0.026, { r: 0.006, segs: 2, m: place(dx, y0 + H - rail / 2 - 0.006, z), ...frame });
  for (const s of [-1, 1]) b.box(rail + 0.02, H - 0.012, 0.026, { r: 0.006, segs: 2, m: place(dx + s * (dw / 2 - (rail + 0.02) / 2), y0 + H / 2, z), ...frame });
  gel.box(dw - 2 * rail - 0.03, H - 2 * rail, 0.006, { r: 0.001, segs: 1, m: place(dx, y0 + H / 2, z), look: { ...LOOKS.gummy, rough: 0.05, coat: 1, grain: 0, soft: 1 }, color: '#8d8a86' });
  b.box(0.03, H - 0.012, 0.01, { r: 0.002, segs: 1, m: place(x0, y0 + H / 2, front - 0.002), look: GRIP, color: BLACK });
  const bar = x0 + 0.032;
  b.tube([[bar, y0 + 0.09, z - 0.036], [bar, y0 + H / 2, z - 0.036], [bar, y0 + H - 0.09, z - 0.036]], { r: 0.0105, sides: b.n(14, 7), caps: 3, look: POLISHED, color: '#c6c9cb' });
  for (const y of [0.12, H - 0.12]) b.tube([[bar, y0 + y, z - 0.034], [bar, y0 + y, z - 0.004]], { r: 0.008, sides: b.n(10, 6), look: POLISHED, color: '#b3b6b8' });
  // The buttons, and the time.
  const px = -W / 2 + 0.118;
  const pane = place(px, y0, front - 0.004, 0, PI, 0);
  b.box(0.2, H - 0.05, 0.012, { r: 0.004, segs: 2, m: times(pane, place(0, H / 2, 0)), look: { ...LOOKS.enamel, rough: 0.2 }, color: '#1b1c1e' });
  b.box(0.156, 0.062, 0.004, { r: 0.0015, segs: 1, m: times(pane, place(0, H - 0.075, 0.0065)), look: { ...LOOKS.glass, rough: 0.1 }, color: '#07100c' });
  figures(b, { m: times(pane, place(-0.047, H - 0.092, 0.0092)), text: '12:25', h: 0.034, color: '#57d98a' });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) b.box(0.043, 0.036, 0.006, { r: 0.0025, segs: 1, m: times(pane, place(-0.053 + i * 0.053, H - 0.16 - j * 0.049, 0.007)), look: LOOKS.plastic, color: '#8f9194' });
  for (const [x, c] of [[-0.04, '#8f9194'], [0.04, '#3f9a5a']]) b.box(0.07, 0.044, 0.007, { r: 0.003, segs: 1, m: times(pane, place(x, 0.075, 0.007)), look: LOOKS.plastic, color: c });
  for (const [fx, fz] of [[-0.4, -0.24], [0.4, -0.24], [-0.4, 0.24], [0.4, 0.24]]) b.turned([[0, 0], [0.02, 0], [0.022, 0.004], [0.02, 0.022]], { segs: 16, least: 8, m: place(fx, 0, fz), look: GRIP, color: BLACK });
  // Slits along its side for the air.
  for (let i = 0; i < 7; i++) b.box(0.002, 0.14, 0.008, { r: 0.0008, segs: 1, m: place(-W / 2 - 0.0002, y0 + H * 0.62, 0.02 + i * 0.026), look: LOOKS.iron, color: '#161718' });
}
