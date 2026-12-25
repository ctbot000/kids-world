// The real dishes that come on a plate or a board (shared/food.js): pizza,
// burgers, steak and the like. Those of rice and noodles are in rice.js. Each
// takes a tray to mix itself into (render/sweets/recipes.js Tray), a piece of it
// before each tray.piece().
import * as THREE from '../../../vendor/three.module.js';
import { board, dollop, lying, plate, stamp } from '../sweets/tableware.js';
import { basil, basket, bent, bowl, clamp, cut, die, fbm, fine, friedEgg, heights, ink, leaf, lerp, lettuce, LOOKS, noise, place, roundBoard, sesame, sheet, slice, smooth, some, stalk, standing, strands, TAU, times, wedge } from './larder.js';
import { cucumberSlice } from './vegetables.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const mixed = new THREE.Color();

// ----------------------------------------------------------------- pizza

export function pizza(tray) {
  const { solid: b, rng } = tray;
  const Y = roundBoard(b, 0.485, { h: 0.024, color: '#a87444', dark: '#6d4322' });
  const R = 0.445;
  const N = 8;
  const W = TAU / N;
  const IN = R - 0.066;
  const [cheese, gold, blister, sauce] = [ink('#e2c68a'), ink('#d3932f'), ink('#8f4a1c'), ink('#a62c0c')];
  const [dough, brown, char] = [ink('#d09a50'), ink('#a8622a'), ink('#4f2811')];
  // Up from the board, over its crust and in to the middle.
  const side = [[R - 0.03, 0], [R - 0.008, 0.006], [R, 0.02], [R - 0.004, 0.034], [R - 0.016, 0.045], [R - 0.032, 0.046], [R - 0.047, 0.036], [R - 0.058, 0.025], [IN, 0.021], ...[0.94, 0.88, 0.82, 0.76, 0.7, 0.63, 0.56, 0.48, 0.4, 0.31, 0.2, 0.1, 0].map((k) => [IN * k, 0.0205])];
  const top = (d) => { for (let i = side.length - 1; i > 3; i--) if (side[i - 1][0] >= d) return lerp(side[i][1], side[i - 1][1], clamp((d - side[i][0]) / (side[i - 1][0] - side[i][0] || 1))); return 0.03; };
  const bump = (x, z) => { const rim = smooth(IN, IN + 0.02, hypot(x, z)); return lerp(0.003 * noise(x * 13, 2, z * 13) + 0.0016 * noise(x * 40, 5, z * 40), 0.007 * noise(x * 9, 6, z * 9) + 0.004 * smooth(0.2, 0.6, noise(x * 26, 3, z * 26)), rim); };
  const slab = (v) => {
    const d = hypot(v.x, v.z);
    const rim = smooth(IN - 0.004, IN + 0.014, d + 0.012 * noise(v.x * 11, 3, v.z * 11));
    const melt = fbm(v.x * 7, 1, v.z * 7, 3);
    v.color.copy(cheese).lerp(gold, clamp(0.35 + 1.1 * melt)).lerp(sauce, 0.6 * smooth(0.12, 0.5, noise(v.x * 10, 9, v.z * 10)));
    v.color.lerp(blister, 0.75 * smooth(0.42, 0.75, noise(v.x * 21, 5, v.z * 21)));
    v.color.lerp(sauce, 0.85 * exp(-(((d - IN - 0.002 + 0.008 * noise(v.x * 14, 1, v.z * 14)) / 0.012) ** 2)));
    mixed.copy(dough).lerp(brown, clamp(0.1 + 0.75 * smooth(0.02, 0.046, v.y) + 0.45 * noise(v.x * 8, v.y * 20, v.z * 8))).lerp(char, 0.8 * smooth(0.38, 0.75, noise(v.x * 15, 8, v.z * 15)) * smooth(0.025, 0.042, v.y));
    v.color.lerp(mixed, rim);
    v.rough = lerp(0.34, 0.72, rim);
    v.coat = lerp(0.6, 0, rim);
    v.grain = lerp(0.35, 0.5, rim);
    v.pores = lerp(0, 0.22, rim);
  };
  const meat = stamp('pepperoni', b.q, (s) => {
    const r = 0.047;
    s.turned([[r * 0.96, 0], [r, 0.003], [r * 0.985, 0.0066], [r * 0.93, 0.0064], [r * 0.8, 0.0046], [r * 0.55, 0.0036], [r * 0.28, 0.0034], [0, 0.0034]], { segs: 26, least: 11, look: { ...LOOKS.meat, rough: 0.3, coat: 0.65, grain: 0.5, fine: 0.6 }, shade: (v) => {
      const d = hypot(v.x, v.z) / r;
      v.color.copy(ink('#a52d16')).lerp(ink('#d07a50'), 0.6 * smooth(0.2, 0.65, noise(v.x * 110, 3, v.z * 110))).lerp(ink('#5c120a'), 0.8 * smooth(0.8, 1, d));
    } });
  });
  const olive = stamp('olive ring', b.q, (s) => s.tube(Array.from({ length: s.n(16, 8) }, (_, i) => { const a = (i / s.n(16, 8)) * TAU; return [sin(a) * 0.0155, 0.004, cos(a) * 0.0155]; }), { r: (t, a) => 0.0052 * (1 + 0.15 * cos(a)), sides: fine(s) ? 7 : 4, closed: true, look: { ...LOOKS.skin, rough: 0.25 }, color: '#1d1620' }));
  for (let i = 0; i < N; i++) {
    tray.piece();
    const from = [4, 3, 5, 2, 6, 1, 7, 0][i] * W + PI + 0.12;
    const mid = from + W / 2;
    // The one at the front is pulled out a little already.
    const out = i === N - 1 ? 0.028 : 0.004;
    const m = place(sin(mid) * out, Y, cos(mid) * out);
    b.turned(side, { segs: 18, least: 6, from, arc: W, m, look: LOOKS.crust, push: (o) => (o.y > 0.012 ? bump(o.x, o.z) : 0), shade: slab });
    cut(b, { a0: from, a1: from + W, r: R - 0.004, m, u: 22, v: 5, high: (k, a) => top(k * R) + bump(sin(a) * k * R, cos(a) * k * R) - 0.0004, look: { ...LOOKS.crumb, coat: 0.05 }, shade: (v) => {
      const h = top(min(hypot(v.x, v.z), IN));
      const flat = smooth(IN + 0.01, IN - 0.005, hypot(v.x, v.z));
      v.color.copy(ink('#dbc08c')).lerp(ink('#a8642c'), 0.7 * smooth(0.004, 0, v.y)).lerp(sauce, 0.85 * flat * smooth(h * 0.5, h * 0.66, v.y)).lerp(cheese, flat * smooth(h * 0.76, h * 0.86, v.y));
    } });
    const on = (d, a) => times(m, place(sin(mid + a) * d, 0.0222, cos(mid + a) * d, 0.06 * (rng.next() - 0.5), rng.next() * TAU, 0.06 * (rng.next() - 0.5)));
    const flipped = i % 2 ? 1 : -1;
    b.again(meat, { m: on(0.31, 0.19 * flipped) });
    b.again(meat, { m: on(0.265, -0.185 * flipped) });
    b.again(meat, { m: on(0.158, 0.05 * flipped) });
    b.again(olive, { m: on(0.345, -0.13 * flipped) });
    b.again(olive, { m: on(0.215, 0.2 * flipped) });
    if (i % 2) basil(b, { m: times(on(0.225, 0), place(0, 0.004, 0, 0, 0, 0.12)), long: 0.075, seed: i });
    else b.again(olive, { m: on(0.095, 0.1) });
  }
}

// ---------------------------------------------------------------- burger

const BUN = { crust: ink('#b0611d'), pale: ink('#d39a52'), dark: ink('#7c3b10'), crumb: ink('#dfcb9c') };
const LETTUCE = { edge: ink('#6d9c2f'), pale: ink('#bccf82'), back: ink('#93b254') };
// A frill of lettuce round from angle a0 for arc, out of a bun at y, r0 to r1.
export function frill(b, { m, a0 = 0, arc = TAU, r0 = 0.12, r1 = 0.225, y = 0, seed = 1, waves = 15, droop = 0.03, over = 0.19, edge = LETTUCE.edge, pale = LETTUCE.pale, back = LETTUCE.back, look = {} }) {
  const n = b.n((150 * arc) / TAU, (56 * arc) / TAU);
  sheet(b, { u: n, v: b.n(7, 4), m, flip: true, thick: 0.0016, look: { ...LOOKS.leaf, rough: 0.4, coat: 0.4, soft: 0.6, ...look }, at: (s, t) => {
    const a = a0 + s * arc;
    const k = smooth(0.15, 1, t);
    const w = sin(a * waves + 2.4 * noise(sin(a) * 1.3, seed, cos(a) * 1.3));
    const r = lerp(r0, r1 * (1 + 0.06 * noise(sin(a) * 2.2, seed + 4, cos(a) * 2.2)), t) - 0.012 * k * abs(w);
    // (It lies on what is under it as far as `over`, and only then hangs down.)
    const off = smooth(over - 0.02, over + 0.03, r);
    return [sin(a) * r, y + k * (0.017 * w + 0.007 * sin(a * waves * 2.7 + seed)) * (0.35 + 0.65 * off) - droop * off, cos(a) * r];
  }, shade: (v, under) => v.color.copy(under ? back : edge).lerp(pale, clamp(0.85 - 0.85 * v.t + 0.25 * noise(v.x * 26, v.y * 40, v.z * 26))) });
}
// A thin round of tomato with its pips, r across.
// A slice of tomato, r across, lying at the origin: a wall round five rooms of
// wet pulp with pips in them.
const WALL = { red: ink('#ae1d12'), pale: ink('#c44a36'), wet: ink('#8a2208'), pip: ink('#d0a35e') };
export const tomatoSlice = (b, r = 0.08) => stamp(`tomato slice ${r}`, b.q, (s) => {
  const room = (a, d) => smooth(0.3, 0.52, abs(sin(a * 2.5 + 0.3))) * smooth(0.27, 0.36, d) * smooth(0.86, 0.78, d);
  slice(s, { r, h: 0.012, segs: 50, side: '#ab1a12', look: { ...LOOKS.flesh, rough: 0.56, coat: 0.12, grain: 0.12, soft: 0.4 }, rings: [0.96, 0.9, 0.84, 0.77, 0.68, 0.58, 0.48, 0.39, 0.31, 0.23, 0.12], shade: (v, d) => v.color.copy(WALL.red).lerp(WALL.pale, 0.75 * smooth(0.3, 0.05, d) + 0.35 * smooth(0.5, 0.1, abs(sin(atan2(v.x, v.z) * 2.5 + 0.3))) * smooth(0.85, 0.6, d)).lerp(WALL.wet, 0.9 * room(atan2(v.x, v.z), d)) });
  if (!fine(s)) return;
  for (let i = 0; i < 30; i++) {
    const a = ((Math.floor(i / 6) + 0.5) / 5) * TAU - 0.12 + 0.36 * noise(i * 3.7, 1, r * 90);
    const d = r * (0.57 + 0.19 * noise(i * 5.3, 4, r * 90));
    s.ball({ r: [0.0021, 0.0011, 0.0036], w: 6, h: 4, m: place(sin(a) * d, 0.0121, cos(a) * d, 0, a + 0.7 * noise(i, 7, 1), 0), look: { ...LOOKS.flesh, soft: 0.6, coat: 0.9 }, color: WALL.pip });
  }
});
export function burger(tray) {
  const { solid: b, rng } = tray;
  const Y = board(b, 0.94, 0.64, { h: 0.03, color: '#8a5c38', dark: '#4f2f1a' });
  const at = place(0.17, Y, 0.02);
  // A sheet of paper under it.
  sheet(b, { u: b.n(26, 8), v: b.n(26, 8), m: times(at, place(0, 0.002, 0, 0, 0.5, 0)), flip: true, thick: 0.0008, look: LOOKS.paper, at: (s, t) => { const [x, z] = [(s - 0.5) * 0.46, (t - 0.5) * 0.46]; return [x, 0.002 + 0.007 * abs(noise(x * 7, 1, z * 7)) * smooth(0.12, 0.24, hypot(x, z)), z]; }, shade: (v) => v.color.copy(ink('#cdbb9a')).lerp(ink('#a48a62'), clamp(0.2 + 0.5 * noise(v.x * 30, 4, v.z * 30))) });
  const Rp = 0.2;
  const low = [[0, 0.002], [0.166, 0.002], [0.187, 0.008], [0.197, 0.024], [0.195, 0.04], [0.186, 0.052], [0.17, 0.055], [0, 0.055]];
  const T = 0.158;
  const high = [[0, T], [0.18, T], [0.198, T + 0.006], [0.207, T + 0.022], [0.205, T + 0.044], [0.194, T + 0.07], [0.172, T + 0.095], [0.142, T + 0.115], [0.106, T + 0.13], [0.068, T + 0.139], [0.032, T + 0.143], [0, T + 0.144]];
  const beef = [[0, 0.09], [0.17, 0.09], [0.193, 0.097], [Rp, 0.112], [Rp - 0.004, 0.128], [0.18, 0.14], [0, 0.141]];
  const bread = { ...LOOKS.crust, rough: 0.4, coat: 0.4, grain: 0.14, pores: 0.04, soft: 0.3 };
  const crumb = (v) => v.color.copy(BUN.crumb).lerp(BUN.pale, 0.25 + 0.3 * noise(v.x * 20, v.y * 20, v.z * 20));
  const skinOf = (v0, v1) => (v) => { v.color.copy(BUN.pale).lerp(BUN.crust, smooth(v0, v1, v.y + 0.012 * noise(v.x * 6, 1, v.z * 6))).lerp(BUN.dark, 0.35 * smooth(0.1, 0.7, noise(v.x * 5, v.y * 5, v.z * 5))); if (v.ny < -0.6) v.color.copy(BUN.crumb); };
  for (let k = 0; k < 4; k++) {
    tray.piece();
    const from = ([1, 2, 0, 3][k] * PI) / 2 + 0.6;
    const arc = PI / 2;
    const mid = from + arc / 2;
    const m = at;
    wedge(b, { pts: low, from, arc, m, look: bread, inner: LOOKS.crumb, shade: (v) => { v.color.copy(BUN.crust).lerp(BUN.pale, smooth(0.025, 0.052, v.y)); if (v.ny > 0.7) v.color.copy(BUN.crumb); }, cutShade: crumb });
    frill(b, { m, a0: from, arc, y: 0.066, seed: 1, r0: 0.02, r1: 0.232, over: 0.196 });
    b.again(tomatoSlice(b, 0.086), { m: times(m, place(sin(mid) * 0.128, 0.074, cos(mid) * 0.128, 0, k, 0)) });
    // The meat, its edge rough and charred.
    wedge(b, { pts: beef, from, arc, segs: 30, across: 10, m, look: { ...LOOKS.meat, rough: 0.55, grain: 1, pores: 0.35 }, inner: { ...LOOKS.meat, pores: 0.6, grain: 0.9 }, ripple: (a) => 0.025 * noise(sin(a) * 5, 1, cos(a) * 5) + 0.018 * noise(sin(a) * 15, 4, cos(a) * 15), shade: (v) => v.color.copy(ink('#5a3019')).lerp(ink('#2a140a'), clamp(0.4 + 0.8 * noise(v.x * 26, v.y * 26, v.z * 26))), cutShade: (v) => v.color.copy(ink('#7a4028')).lerp(ink('#44210f'), clamp(0.3 + 0.7 * noise(v.x * 40, v.y * 40, v.z * 40) + 0.6 * smooth(0.012, 0, min(v.y - 0.09, 0.141 - v.y)))) });
    // A corner of the cheese, melted down over it.
    const w = 0.176;
    b.surface({ u: b.n(16, 7), v: 13, arc, m, look: { ...LOOKS.icing, rough: 0.3, coat: 0.55, soft: 0.5, grain: 0.03 }, at: (s, t) => {
      const th = s * arc;
      const [k0, down] = [min(1, (1 - t) * 13 / 11), max(0, 2 - t * 13)];
      const edge = w / max(cos(th), sin(th));
      const d = edge * min(1, k0);
      const over = max(0, d - Rp + 0.012);
      const a = from + th;
      const r = min(d, Rp - 0.012) + 0.02 * sin(min(1, over / 0.03) * (PI / 2)) - 0.006 * smooth(0.03, 0.08, over);
      return [sin(a) * (r - 0.004 * down), 0.1475 - max(0, over - 0.008) * 1.05 - 0.005 * down * 0.5, cos(a) * (r - 0.004 * down)];
    }, shade: (v) => v.color.copy(ink('#e09a17')).lerp(ink('#c97a0c'), 0.4 * smooth(0.14, 0.09, v.y)) });
    // Rings of red onion on it.
    for (const [d, a, r] of [[0.12, 0.45, 0.056], [0.105, 1.1, 0.044]]) b.tube(Array.from({ length: 21 }, (_, i) => { const g = (i / 20) * TAU; const [x, z] = [sin(from + a) * d + sin(g) * r, cos(from + a) * d + cos(g) * r]; const an = atan2(x, z) - from; return an > -0.02 && an < arc + 0.02 || an + TAU < arc ? [x, 0.1535, z] : null; }).filter(Boolean), { r: 0.0042, sides: 5, m, look: LOOKS.flesh, color: '#a8577a' });
    wedge(b, { pts: high, from, arc, segs: 18, m, look: bread, inner: LOOKS.crumb, ripple: (a) => 0.012 * noise(sin(a) * 1.5, 2, cos(a) * 1.5), shade: skinOf(T + 0.004, T + 0.04), cutShade: crumb });
    for (let i = 0; i < some(b, 34, 11); i++) {
      const a = from + arc * (0.04 + 0.92 * rng.next());
      const f = sqrt(rng.next()) * 8.6;
      const j = high.length - 1 - Math.floor(f);
      const [p, q] = [high[j], high[max(3, j - 1)]];
      const [r, y] = [lerp(p[0], q[0], f % 1), lerp(p[1], q[1], f % 1)];
      const n = [sin(a) * (p[1] - q[1]), q[0] - p[0], cos(a) * (p[1] - q[1])];
      b.again(sesame(b), { m: times(m, lying([sin(a) * r, y, cos(a) * r], n, rng.next() * TAU, { up: 0.0012, s: 1.25 })), color: rng.next() < 0.7 ? '#e0cd9c' : '#cfae6c' });
    }
  }
  // Fries in a steel cup, and ketchup to dip them in.
  const cup = place(-0.255, Y, 0.09);
  b.turned([[0, 0.004], [0.066, 0.004], [0.07, 0], [0.074, 0.004], [0.09, 0.118], [0.093, 0.121], [0.093, 0.127], [0.089, 0.129], [0.086, 0.126], [0.07, 0.012], [0, 0.01]], { segs: 44, least: 20, m: cup, look: LOOKS.brushed, color: '#b7b9bb' });
  const dip = place(-0.27, Y, -0.17);
  const floor = bowl(b, { m: dip, r: 0.074, h: 0.05, foot: 0.62, thick: 0.007, open: 1.3, segs: 36 });
  dollop(b, { m: times(dip, place(0, floor(0, 0) + 0.004, 0)), r: 0.062, h: 0.026, wavy: 0.03, lumps: 0.006, seed: 3, look: LOOKS.sauce, color: '#93130c' });
  const chip = stamp('fry', b.q, (s) => s.box(0.0165, 0.17, 0.0165, { r: 0.0036, segs: 2, fill: [1, fine(s) ? 6 : 1, 1], look: { ...LOOKS.fried, rough: 0.5, coat: 0.25, grain: 0.35, fine: 0.6, pores: 0.06 }, bend: (p) => { p[0] += 0.007 * sin((p[1] / 0.17) * PI + 0.6) + 0.0012 * noise(p[1] * 40, p[0] * 60, 1); p[2] += 0.0012 * noise(p[1] * 40, 4, p[2] * 60); }, shade: (v) => v.color.copy(ink('#dda53c')).lerp(ink('#b06a18'), clamp(0.12 + 0.6 * smooth(0.055, 0.085, abs(v.y)) + 0.35 * noise(v.x * 90, v.y * 16, v.z * 90))) }));
  const chips = [];
  for (let i = 0; i < 40; i++) {
    const a = i * 2.39996;
    const d = 0.066 * sqrt((i + 0.5) / 40);
    chips.push([sin(a) * d, 0.1 + 0.055 * rng.next() - d * 0.35, cos(a) * d, 0.42 * (d / 0.066) * (0.4 + rng.next()), a, rng.next() * 3]);
  }
  chips.sort((p, q) => p[1] - q[1]);
  for (let k = 0; k < 3; k++) {
    tray.piece();
    for (const [x, y, z, lean, a, spin] of chips.slice(...[[0, 16], [16, 28], [28, 40]][k])) b.again(chip, { m: times(cup, place(x, y, z, 0, a, 0), place(0, 0, 0, lean, 0, 0), place(0, 0, 0, 0, spin, 0)) });
  }
  // (Two of them fell beside it.)
  b.again(chip, { m: place(-0.12, Y + 0.009, -0.215, PI / 2, 1.1, 0) });
  b.again(chip, { m: place(-0.15, Y + 0.024, -0.2, PI / 2 - 0.1, 0.2, 0.3) });
}

// ----------------------------------------------------------------- steak

export function steak(tray) {
  const { solid: b, rng } = tray;
  // On a hot iron plate, in its wooden tray.
  const H = board(b, 0.96, 0.66, { h: 0.034, color: '#7c4e2c', dark: '#3f2513' });
  const iron = { ...LOOKS.iron, rough: 0.42, coat: 0.2, grain: 0.05 };
  const pan = [[0, 0], [0.9, 0], [0.96, 0.006], [1, 0.03], [0.985, 0.034], [0.965, 0.03], [0.93, 0.012], [0.9, 0.01], ...[0.78, 0.6, 0.4, 0.2, 0].map((k) => [k, 0.01])];
  b.surface({ u: b.n(84, 40), v: pan.length - 1, closeU: true, poles: [true, true], m: place(0, H, 0), look: iron, color: '#23211f', at: (s, t) => { const a = s * TAU; const [k, y] = pan[Math.round(t * (pan.length - 1))]; return [sin(a) * k * 0.445, y, cos(a) * k * 0.295]; } });
  const Y = H + 0.01;
  const [crust, dark, sear] = [ink('#5b2f17'), ink('#2c140a'), ink('#120805')];
  const [rare, pink, grey] = [ink('#b0403a'), ink('#b86a58'), ink('#7c5138')];
  // A thick steak, along x, cut across into slices from its right end.
  const deep = (x) => 0.118 * (1 - abs(x / 0.24) ** 3.2) ** 0.5 * (1 + 0.16 * sin(x * 9 + 0.6) + 0.05 * noise(x * 14, 1, 1));
  const at = place(-0.09, Y, 0.045, 0, 0.1, 0);
  const slices = [[-0.21, -0.128], [-0.128, -0.07], [-0.07, -0.012], [-0.012, 0.044], [0.044, 0.1], [0.1, 0.158]];
  slices.forEach(([x0, x1], i) => {
    tray.piece();
    const w = x1 - x0;
    const T = 0.066;
    // The last few have fallen over a little, showing their pink insides.
    const lean = [0, 0, -0.03, -0.34, -0.5, -0.62][i];
    const m = times(at, place(x0 + w / 2 + [0, 0, 0.004, 0.032, 0.062, 0.1][i], 0, 0), place(-w / 2, 0, 0), place(0, 0, 0, 0, 0, lean), place(w / 2, T / 2 + [0, 0, 0, 0.002, 0.004, 0.006][i], 0));
    const wide = (x) => deep(x0 + w / 2 + x);
    b.box(w - 0.0015, T, 2, { r: 0.011, segs: 2, fill: [4, 4, 22], m, look: { ...LOOKS.meat, rough: 0.42, coat: 0.45, grain: 0.7 }, bend: (p) => {
      const e = wide(p[0]);
      const k = p[2];
      p[2] = k * max(0.012, e);
      // Rounded over at its sides, and not quite flat.
      p[1] *= 1 - 0.32 * smooth(0.72, 1, abs(k)) * (1 - 0.4 * abs(p[1]) / T);
      p[1] += 0.004 * noise((p[0] + x0) * 16, p[1] * 8, p[2] * 16);
    }, shade: (v) => {
      const end = smooth(0.6, 0.85, abs(v.nx));
      const X = v.x + x0 + w / 2;
      const e = max(0.012, wide(v.x));
      // Outside: seared, with the bars of the grill across it.
      const across = (((X * 0.8 + v.z * 0.62) / 0.052) % 1 + 1) % 1;
      const bar = exp(-(((across - 0.5) / 0.13) ** 2));
      v.color.copy(crust).lerp(dark, clamp(0.35 + 0.8 * noise(X * 18, v.y * 24, v.z * 18))).lerp(sear, 0.92 * bar * smooth(0.5, 0.9, v.ny));
      if (end > 0 && !(i === 0 && v.nx < 0)) {
        const depth = min((T / 2 - abs(v.y)) / 0.024, (e - abs(v.z)) / 0.03);
        mixed.copy(dark).lerp(grey, smooth(0.0, 0.22, depth)).lerp(pink, smooth(0.25, 0.6, depth)).lerp(rare, smooth(0.6, 1.15, depth + 0.2 * noise(v.y * 40, v.z * 20, i)));
        v.color.lerp(mixed, end);
        v.rough = 0.28;
        v.coat = 0.7;
        v.soft = 0.5;
      }
    } });
  });
  // Butter with herbs, melting on it.
  dollop(b, { m: times(at, place(-0.1, 0.0685, 0.0)), r: 0.05, h: 0.004, wavy: 0.16, seed: 2, w: 60, look: { ...LOOKS.sauce, rough: 0.08 }, color: '#c08a2a' });
  b.box(0.05, 0.02, 0.044, { r: 0.007, segs: 2, m: times(at, place(-0.105, 0.079, 0.004, 0.05, 0.5, 0.06)), look: { ...LOOKS.icing, soft: 0.6 }, color: '#dfc266' });
  for (let i = 0; i < some(b, 16, 6); i++) b.again(die(b, 'herb', LOOKS.leaf, { w: 0.0055, h: 0.002 }), { m: times(at, place(-0.105 + 0.05 * (rng.next() - 0.5), 0.0885 - 0.002 * rng.next(), 0.044 * (rng.next() - 0.5), 0, rng.next() * 3, 0)), color: i % 2 ? '#3f6f22' : '#5c8a35' });
  // Little potatoes, cut in half and roasted.
  tray.piece();
  [[0.27, 0.13], [0.2, 0.19], [0.33, 0.06], [0.25, 0.02], [0.34, 0.16]].forEach(([x, z], i) => {
    const r = 0.047;
    const m = place(x, Y + 0.03, z, 0.5 * noise(i * 3, 1, 1), i * 2.1, 0.5 * noise(i * 5, 2, 2));
    b.surface({ u: b.n(28, 12), v: b.n(9, 5), closeU: true, poles: [true, false], m, look: LOOKS.root, at: (s, t) => { const a = s * TAU; const k = sin((t * PI) / 2); return [sin(a) * r * 1.22 * k, -r * 0.8 * cos((t * PI) / 2), cos(a) * r * k]; }, shade: (v) => v.color.copy(ink('#a5743a')).lerp(ink('#6d421c'), clamp(0.3 + 0.7 * noise(v.x * 40, v.y * 40, v.z * 40))) });
    b.surface({ u: b.n(28, 12), v: b.n(7, 4), closeU: true, poles: [false, true], m, look: { ...LOOKS.fried, rough: 0.45, coat: 0.35, grain: 0.5 }, at: (s, t) => { const a = s * TAU; const k = 1 - t; return [sin(a) * r * 1.22 * k, 0.004 * (1 - k ** 6), cos(a) * r * k]; }, shade: (v) => v.color.copy(ink('#dcb052')).lerp(ink('#a8641c'), clamp(0.8 * smooth(0.6, 1, 1 - v.t) + 0.6 * noise(v.x * 45, i, v.z * 45))) });
  });
  // Asparagus, side by side.
  tray.piece();
  for (let i = 0; i < 6; i++) spear(b, { m: place(-0.22 + 0.01 * noise(i * 3, 1, 1), Y + 0.013 + (i === 5 ? 0.02 : 0), -0.135 - 0.024 * (i === 5 ? 1.6 : i), 0, 0.06 * noise(i * 2, 4, 4) + (i === 5 ? 0.16 : 0), 0), long: 0.36, seed: i });
  // Rosemary.
  sprig(b, { m: place(0.12, Y + 0.012, -0.12, 0.2, 0.75, 0.05), long: 0.2 });
}
// A spear of asparagus along +x, its tip at the far end.
function spear(b, { m, long = 0.34, seed = 1 }) {
  const N = b.n(20, 8);
  b.tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [t * long, 0, 0.012 * sin(t * 2.4 + seed)]; }), { r: (t) => 0.0128 * (0.92 + 0.12 * smooth(0.68, 0.84, t)) * (1 - 0.72 * smooth(0.86, 1, t)), sides: b.n(12, 7), caps: 2, m, look: { ...LOOKS.skin, rough: 0.3, coat: 0.5 }, shade: (v) => v.color.copy(ink('#5d8a2c')).lerp(ink('#a7b873'), 0.75 * smooth(0.28, 0, v.t)).lerp(ink('#35521f'), 0.75 * smooth(0.72, 0.92, v.t)).lerp(ink('#3a4a16'), 0.35 * smooth(0.3, 0.7, noise(v.x * 30, v.y * 60, v.z * 60 + seed))) });
  // Its scales, close together at the tip.
  for (let i = 0; i < 15; i++) {
    const k = i < 3 ? 0.34 + i * 0.15 : 0.74 + ((i - 3) / 12) * 0.22;
    const a = i * 2.39996 + seed;
    const r = 0.0125 * (1 - 0.72 * smooth(0.86, 1, k));
    leaf(b, { m: times(m, place(k * long, sin(a) * r, cos(a) * r + 0.012 * sin(k * 2.4 + seed), a - PI / 2 + PI, 0, 0.05)), long: 0.024, wide: 0.014, bend: 0.02, fold: -0.5, rows: 4, cols: 4, veins: 0.01, half: (t) => (1 - t) ** 0.7, color: i < 3 ? '#6f9138' : '#4a6428', pale: '#7d9a4a', back: '#4a6428', thick: 0.001 });
  }
}
// A sprig of rosemary along +x.
export function sprig(b, { m, long = 0.2 }) {
  stalk(b, bent([0, 0, 0], [long * 0.5, 0.012, 0.01], [long, 0, -0.004], 8), { r: 0.0036, r1: 0.0018, m, color: '#6b5a34' });
  const needle = stamp('needle', b.q, (s) => s.ball({ r: [0.5, 0.045, 0.06], w: 6, h: 5, m: place(0.5, 0, 0), look: { ...LOOKS.leaf, rough: 0.5 } }));
  const n = some(b, 64, 26);
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (0.9 * i) / n;
    const a = i * 2.39996;
    b.again(needle, { m: times(m, place(t * long, 0.012 * 2 * t * (1 - t) + 0.002, 0.01 * 2 * t * (1 - t) - 0.004 * t * t, a, 0, 0), place(0, 0, 0, 0, 0, 0.85), place(0, 0, 0, 0, 0, 0, 0.03 * (1 - 0.35 * t))), color: i % 3 ? '#41602c' : '#6d8a4a' });
  }
}

// ---------------------------------------------------------- fried chicken

export function friedChicken(tray) {
  const { solid: b, rng } = tray;
  basket(b, { w: 0.86, d: 0.66, h: 0.12, rows: 7, round: 3.4, flare: 0.05, color: '#b58a52', dark: '#6b4826' });
  // Paper in it, its edges standing up out of it all round.
  const edge = (a) => { const [c, s] = [abs(cos(a)), abs(sin(a))]; return 1 / (c ** 3.4 + s ** 3.4) ** (1 / 3.4); };
  sheet(b, { u: b.n(96, 34), v: b.n(16, 7), closeU: true, poles: [false, true], thick: 0.0012, look: { ...LOOKS.paper, coat: 0.12 }, at: (s, t) => {
    const a = s * TAU;
    const k = 1 - t;
    const fold = noise(sin(a) * 3.2, 2, cos(a) * 3.2);
    const f = edge(a);
    const up = smooth(0.7, 1, k);
    const w = lerp(0.95 * k, 0.9 + 0.12 * k, smooth(0.5, 0.85, k));
    return [cos(a) * f * 0.375 * w * (1 + 0.05 * fold * up), 0.02 + up * (0.108 + 0.034 * fold + 0.02 * noise(sin(a) * 9, 5, cos(a) * 9)) + 0.004 * noise(sin(a) * k * 9, 1, cos(a) * k * 9), -sin(a) * f * 0.275 * w * (1 + 0.06 * fold * up)];
  }, flip: true, shade: (v) => v.color.copy(ink('#d3c5a8')).lerp(ink('#ab8f5e'), clamp(0.25 * smooth(0.5, 1, v.t) + 0.35 * noise(v.x * 14, v.y * 10, v.z * 14))) });
  const [gold, brown, deep, pale] = [ink('#bd6d1f'), ink('#8a4512'), ink('#4c2209'), ink('#dba250')];
  const crisp = (seed) => (o) => 0.011 * fbm(o.x * 24 + seed, o.y * 24, o.z * 24, 3) + 0.009 * smooth(0.15, 0.6, noise(o.x * 42, o.y * 42 + seed, o.z * 42)) - 0.004;
  const coat = (seed) => (v) => {
    const n = fbm(v.x * 24 + seed, v.y * 24, v.z * 24, 3);
    v.color.copy(gold).lerp(brown, clamp(0.45 - 1.2 * n)).lerp(pale, 0.75 * smooth(0.15, 0.6, noise(v.x * 42, v.y * 42 + seed, v.z * 42))).lerp(deep, 0.6 * smooth(0.25, 0.6, -n));
  };
  const crunchy = { ...LOOKS.fried, rough: 0.56, coat: 0.3 };
  // A drumstick along +x, its bone at the far end.
  const leg = (m, seed) => {
    const N = b.n(36, 14);
    b.tube(Array.from({ length: N + 1 }, (_, i) => [(i / N) * 0.24, 0, 0.012 * sin((i / N) * 3)]), { r: (t, a) => 0.077 * (0.42 + 0.58 * exp(-(((t - 0.24) / 0.3) ** 2))) * (1 + 0.06 * cos(a * 2 + seed)), sides: b.n(34, 13), caps: 6, round: 0.8, push: crisp(seed), m, look: crunchy, shade: coat(seed) });
    b.tube([[0.235, 0, 0.002], [0.28, 0, 0], [0.31, 0, 0]], { r: 0.0135, sides: b.n(10, 6), open: true, m, look: LOOKS.root, color: '#c9b592' });
    for (const z of [-0.0095, 0.0095]) b.ball({ r: [0.015, 0.0145, 0.0155], w: 12, h: 8, m: times(m, place(0.313, 0, z)), look: LOOKS.root, color: '#d3c2a2' });
  };
  // And a piece with no shape to speak of.
  const lump = (m, seed) => b.ball({ r: [0.105, 0.062, 0.078], w: 42, h: 28, m, push: (o) => 0.024 * noise(o.x * 9 + seed, o.y * 9, o.z * 9) + crisp(seed)(o), look: crunchy, shade: coat(seed) });
  const Y = 0.035;
  const set = [
    () => lump(place(-0.2, Y + 0.062, 0.1, 0.1, 0.4, 0.1), 3),
    () => lump(place(0.05, Y + 0.052, -0.11, 0, 2.2, 0), 8),
    () => leg(place(0.08, Y + 0.068, 0.12, 0, 0.35, 0.02), 1),
    () => leg(place(-0.05, Y + 0.066, -0.09, 0, PI - 0.3, 0.02), 5),
    () => leg(place(0.2, Y + 0.105, -0.12, 0.3, 1.9, 0.22), 9),
    () => leg(place(-0.17, Y + 0.155, 0.075, 0, -0.42, 0.1), 13),
    () => lump(place(0.115, Y + 0.17, 0.06, 0.2, 1.0, -0.2), 17),
  ];
  for (const make of set) {
    tray.piece();
    make();
  }
}

// ------------------------------------------------------------- breakfast

// Toast w across, lying at the origin, its crust all round it.
function toast(b, { m, w = 0.24, h = 0.026, outline = null }) {
  const o = outline ?? [[-0.5, -0.46], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.46], [0.5, 0.26], [0.53, 0.34], [0.5, 0.44], [0.4, 0.5], [0.2, 0.52], [0, 0.525], [-0.2, 0.52], [-0.4, 0.5], [-0.5, 0.44], [-0.53, 0.34], [-0.5, 0.26]];
  const pts = o.map(([x, y]) => [x * w, y * w]);
  const c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  // Its faces in rings, so that they can be browner towards the middle.
  const n = pts.length;
  const at = (s, k) => { const f = s * n; const i = Math.floor(f) % n; const [p, q] = [pts[i], pts[(i + 1) % n]]; const x = lerp(p[0], q[0], f - Math.floor(f)); const y = lerp(p[1], q[1], f - Math.floor(f)); return [lerp(c[0], x, k), lerp(c[1], y, k)]; };
  const rows = [[0, 0], [0.5, 0], [0.9, 0], [0.97, 0.002], [1, h * 0.3], [1, h * 0.75], [0.985, h], [0.95, h - 0.0015], [0.9, h - 0.0015], [0.8, h - 0.001], [0.66, h - 0.001], [0.5, h - 0.001], [0.33, h - 0.001], [0.16, h - 0.001], [0, h - 0.001]];
  b.surface({ u: b.n(60, 28), v: rows.length - 1, closeU: true, poles: [true, true], flip: true, m, look: { ...LOOKS.crumb, rough: 0.88, grain: 0.6 }, at: (s, t) => { const [k, y] = rows[Math.round(t * (rows.length - 1))]; const [x, z] = at(s, k); return [x, y, z]; }, shade: (v) => {
    const row = v.t * (rows.length - 1);
    const crust = row > 2.4 && row < 6.6;
    const k = row > 6 ? rows[Math.round(row)][0] : 0.5;
    v.color.copy(ink('#d5a95e')).lerp(ink('#9c5c22'), clamp(0.45 * smooth(0.95, 0.4, k) + 0.7 * noise(v.x * 16, 3, v.z * 16))).lerp(ink('#dfc48c'), 0.5 * smooth(0.8, 0.95, k));
    if (crust) { v.color.copy(ink('#8a4d1c')).lerp(ink('#5d2f10'), clamp(0.3 + 0.7 * noise(v.x * 20, v.y * 40, v.z * 20))); v.pores = 0.1; }
  } });
}
function bacon(b, { m, long = 0.36, wide = 0.056, seed = 1 }) {
  sheet(b, { u: b.n(60, 22), v: b.n(12, 7), m, flip: true, thick: 0.004, look: { ...LOOKS.meat, rough: 0.3, coat: 0.6, grain: 0.5 }, at: (s, t) => {
    const k = t * 2 - 1;
    const x = (s - 0.5) * long;
    return [x, 0.0125 + 0.0095 * sin(s * 21 + seed + 0.7 * k) + 0.004 * noise(s * 9, k * 2, seed), k * wide * 0.5 * (1 + 0.12 * noise(s * 5, seed, 2)) + 0.012 * noise(s * 2.4, 3, seed)];
  }, shade: (v, under) => {
    // Streaks of meat and fat along it, browned where they stand up.
    const k = v.t * 2 - 1;
    const w = k + 0.16 * noise(v.s * 4, seed, 1) + 0.07 * noise(v.s * 13, seed, 4);
    const fat = max(exp(-(((w + 0.28) / 0.1) ** 2)), exp(-(((w - 0.42) / 0.12) ** 2)), smooth(0.86, 0.98, abs(w)));
    v.color.copy(ink('#87251a')).lerp(ink('#4e120d'), clamp(0.35 + 0.7 * noise(v.s * 20, w * 5, seed))).lerp(ink('#d8a274'), 0.9 * fat).lerp(ink('#6a3215'), 0.45 * smooth(0.014, 0.022, v.y) + (under ? 0.2 : 0));
  } });
}
function sausage(b, { m, long = 0.19, r = 0.029, seed = 1 }) {
  const N = b.n(22, 9);
  b.tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N - 0.5; return [t * long, 0, 0.1 * t * t]; }), { r: (t) => r * (1 - 0.06 * cos(t * 9)), sides: b.n(22, 10), caps: 5, round: 0.95, push: (o) => 0.0012 * noise(o.x * 40, o.y * 40, o.z * 40 + seed), m, look: { ...LOOKS.skin, rough: 0.24, coat: 0.75 }, shade: (v) => v.color.copy(ink('#95491f')).lerp(ink('#4a1e0c'), clamp(0.1 + 1.0 * smooth(0.05, 0.6, noise(v.x * 11, v.y * 15, v.z * 15 + seed)))).lerp(ink('#c98048'), 0.4 * smooth(0.2, 0.7, noise(v.x * 9 + 4, v.y * 12, v.z * 12 + seed))) });
  for (const s of [-1, 1]) b.tube([[s * long * 0.62, 0, 0.034], [s * long * 0.655, 0.001, 0.037]], { r: 0.005, sides: 5, m, look: LOOKS.skin, color: '#6b3015' });
}
export function breakfast(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.475, { lip: 0.03, band: '#3d6480' });
  tray.piece();
  {
    // Half a tomato, grilled, and mushrooms.
    const r = 0.066;
    const m = place(0.045, Y + 0.05, 0.255, -0.25, 0, 0);
    b.turned(Array.from({ length: 8 }, (_, i) => [r * sin((i / 7) * (PI / 2)), -r * 0.78 * cos((i / 7) * (PI / 2))]), { segs: 34, least: 16, m, look: { ...LOOKS.skin, rough: 0.2, coat: 0.9 }, color: '#a81d10' });
    slice(b, { m: times(m, place(0, -0.004, 0)), r: r * 0.995, h: 0.006, segs: 34, side: '#a81d10', look: { ...LOOKS.flesh, rough: 0.2, coat: 0.8 }, rings: [0.93, 0.84, 0.72, 0.6, 0.48, 0.34, 0.2], shade: (v, d) => { const a = atan2(v.x, v.z); const cell = smooth(0.3, 0.6, abs(sin(a * 2.5))) * smooth(0.25, 0.4, d) * smooth(0.86, 0.76, d); v.color.copy(ink('#b83a22')).lerp(ink('#8a2a10'), 0.7 * cell).lerp(ink('#3c1a0b'), 0.6 * smooth(0.25, 0.6, noise(v.x * 34, 3, v.z * 34))); } });
    for (let i = 0; i < some(b, 14, 5); i++) b.again(die(b, 'herb', LOOKS.leaf, { w: 0.0055, h: 0.002 }), { m: times(m, place(0.08 * noise(i * 3, 1, 1), 0.004, 0.08 * noise(i * 5, 2, 2), 0, i, 0)), color: '#4a7a2a' });
  }
  for (const [x, z, turn, seed] of [[-0.19, 0.2, 0.35, 1], [-0.235, 0.135, 0.42, 4]]) {
    tray.piece();
    sausage(b, { m: place(x, Y + 0.031, z, 0.3, turn, 0), seed });
  }
  // Toast, one on another, with butter on it.
  tray.piece();
  toast(b, { m: place(0.235, Y + 0.012, 0.1, 0.05, -0.2, -0.05), w: 0.23 });
  tray.piece();
  toast(b, { m: place(0.215, Y + 0.043, 0.055, -0.06, -0.55, -0.12), w: 0.23 });
  dollop(b, { m: place(0.215, Y + 0.076, 0.05, -0.05, 0, -0.1), r: 0.05, h: 0.005, wavy: 0.3, seed: 6, look: { ...LOOKS.sauce, rough: 0.12 }, color: '#d9b04a' });
  b.box(0.05, 0.016, 0.044, { r: 0.005, segs: 2, m: place(0.213, Y + 0.088, 0.05, -0.05, 0.3, -0.1), look: { ...LOOKS.icing, soft: 0.6 }, color: '#e2c868' });
  tray.piece();
  for (let i = 0; i < 3; i++) bacon(b, { m: place(-0.2 - 0.012 * i, Y + 0.004 + (i === 1 ? 0.012 : 0), -0.075 - 0.055 * i, 0, 0.5 + 0.09 * i, 0), long: 0.31, seed: i * 3 });
  for (const [x, z, seed] of [[0.03, 0.03, 2], [0.105, -0.185, 7]]) {
    tray.piece();
    friedEgg(b, { m: place(x, Y + 0.001, z, 0, seed, 0), r: 0.135, seed, yolk: 0.36 });
    for (let i = 0; i < some(b, 16, 5); i++) b.again(die(b, 'pepper', LOOKS.crust, { w: 0.0034 }), { m: place(x + 0.18 * noise(i * 3.7, seed, 1), Y + 0.026, z + 0.18 * noise(i * 5.3, 2, seed)), color: '#2a2220' });
  }
}

// ----------------------------------------------------------------- salad

// A cherry tomato r round, and half of one, its cut side up at y = 0.
const small = (b) => stamp('cherry tomato', b.q, (s) => s.ball({ r: 1, w: 20, h: 14, look: { ...LOOKS.skin, rough: 0.14, coat: 1, soft: 0.45, grain: 0.02 }, shade: (v) => v.color.copy(ink('#bd1c12')).lerp(ink('#d8631c'), 0.5 * smooth(0.75, 1, v.y)) }));
const halved = (b) => stamp('cherry tomato half', b.q, (s) => {
  s.turned(Array.from({ length: 7 }, (_, i) => [sin((i / 6) * (PI / 2)), -0.95 * cos((i / 6) * (PI / 2))]), { segs: 22, least: 9, look: { ...LOOKS.skin, rough: 0.14, coat: 1, soft: 0.45, grain: 0.02 }, color: '#b81a12' });
  slice(s, { m: place(0, -0.06, 0), r: 0.99, h: 0.08, segs: 26, side: '#b81a12', rings: [0.92, 0.82, 0.68, 0.52, 0.36, 0.2], look: { ...LOOKS.flesh, rough: 0.14, coat: 0.95 }, shade: (v, d) => {
    const cell = smooth(0.3, 0.7, abs(sin(atan2(v.x, v.z) * 1.5))) * smooth(0.12, 0.3, d) * smooth(0.86, 0.74, d);
    v.color.copy(ink('#cc4430')).lerp(ink('#98300f'), 0.65 * cell).lerp(ink('#dcb064'), 0.7 * cell * smooth(0.2, 0.5, noise(v.x * 9, 2, v.z * 9)));
  } });
});
export function salad(tray) {
  const { solid: b, rng } = tray;
  const [pale, deep] = [ink('#b07b48'), ink('#74461f')];
  const floor = bowl(b, { r: 0.42, h: 0.18, foot: 0.44, thick: 0.02, open: 1.3, look: { ...LOOKS.wood, rough: 0.5, coat: 0.25 }, paint: (v) => {
    const ring = 0.5 + 0.5 * sin(hypot(v.z * 1.3 - 0.1 + 0.03 * noise(v.x * 1.7, 4, v.z * 2), v.y * 1.6 - 0.3) * 120 + 1.5 * noise(v.x * 1.2, 7, v.z * 3));
    v.color.copy(pale).lerp(deep, clamp(0.12 + 0.55 * ring ** 3 + 0.2 * noise(v.x * 2, v.y * 60, v.z * 90)));
  } });
  const heap = (x, z) => max(floor(x, z) + 0.01, 0.2 - 0.62 * (x * x + z * z));
  const greens = [['#6fa32e', '#cddb98'], ['#4a8826', '#a9c76c'], ['#8ab648', '#dbe2ae'], ['#5b1a34', '#b98a90']];
  // Leaves in three rounds, one on another.
  for (let k = 0; k < 3; k++) {
    tray.piece();
    const n = [9, 8, 6][k];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * k) / n) * TAU + 0.4 * noise(i, k, 1);
      const d = [0.13, 0.05, 0.01][k];
      const [edge, pale] = greens[(i * 2 + k + (i >> 1)) % (k ? 4 : 3)];
      lettuce(b, { m: times(place(sin(a) * d, [0.075, 0.115, 0.155][k] + 0.012 * noise(i * 3, k, 2), cos(a) * d, 0, a - PI / 2, 0), place(0, 0, 0, 0.3 * noise(i * 2, k, 5), 0, [0.42, 0.36, 0.5][k] + 0.14 * noise(i, k * 4, 3))), long: [0.27, 0.25, 0.2][k], wide: [0.21, 0.2, 0.16][k], bend: [-0.16, -0.05, 0.1][k], edge, pale, seed: i * 3 + k * 11, waves: 10 + (i % 3) });
    }
  }
  // What is on them, each where the heap is.
  const leaves = heights(b, 0.03);
  const on = (x, z, up = 0) => [x, max(heap(x, z), min(leaves(x, z) - 0.012, 0.25 - 0.9 * (x * x + z * z))) + up, z];
  const lean = (x, z, more = 0) => [x * 2.2 + more * (rng.next() - 0.5), 1, z * 2.2 + more * (rng.next() - 0.5)];
  tray.piece();
  [[0.13, 0.12], [0.2, 0.01], [-0.18, 0.09], [-0.09, 0.18], [0.02, -0.21], [-0.2, -0.09], [0.13, -0.16], [0.21, -0.06]].forEach(([x, z], i) => cucumberSlice(b, { m: standing(...on(x, z, 0.004 + 0.004 * (i % 3)), lean(x, z, 1.0), i), r: 0.05, h: 0.008, seed: i }));
  for (const [x, z, r, i] of [[0.05, 0.1, 0.05, 1], [-0.06, -0.1, 0.055, 2], [0.12, -0.05, 0.045, 3], [-0.12, 0.02, 0.052, 4]]) b.tube(Array.from({ length: b.n(26, 12) }, (_, k, l = b.n(26, 12)) => { const a = (k / l) * TAU; return [sin(a) * r, 0.004 * sin(a * 2 + i), cos(a) * r * 0.9]; }), { r: 0.0045, sides: fine(b) ? 7 : 4, closed: true, m: standing(...on(x, z, 0.02), lean(x, z, 1.4), i), look: { ...LOOKS.flesh, soft: 0.7 }, shade: (v) => v.color.copy(ink('#8f3a66')).lerp(ink('#d7b3c4'), smooth(0.35, 0.65, v.s)) });
  tray.piece();
  [[0.06, 0.02, 0], [-0.13, -0.03, 1], [0.03, 0.18, 1], [-0.03, -0.13, 0], [0.19, 0.09, 1], [-0.21, 0.02, 0], [0.12, -0.11, 1], [-0.12, 0.13, 0]].forEach(([x, z, cutOpen], i) => {
    const r = 0.041;
    b.again(cutOpen ? halved(b) : small(b), { m: times(standing(...on(x, z, cutOpen ? 0.032 : 0.027), cutOpen ? [x * 2.4, 1, z * 2.4 - 0.75] : [noise(i, 1, 1), 1, noise(i, 5, 1)], i), place(0, 0, 0, 0, 0, 0, r)) });
  });
  tray.piece();
  const feta = die(b, 'feta', { ...LOOKS.crumb, rough: 0.7, pores: 0.35, grain: 0.4, soft: 0.55 }, { r: 0.12, uneven: 0.12, segs: 2 });
  const crouton = die(b, 'crouton', { ...LOOKS.crust, pores: 0.7 }, { r: 0.12, uneven: 0.12, segs: 2 });
  const black = stamp('olive', b.q, (s) => s.surface({ u: s.n(16, 8), v: s.n(12, 7), closeU: true, poles: [true, true], look: { ...LOOKS.skin, rough: 0.2, coat: 0.9 }, color: '#201822', at: (p, t) => { const a = p * TAU; const f = (t - 0.5) * PI; const x = cos(f); return [sin(a) * x * 0.8, sin(f) * (1 - 0.25 * exp(-((x / 0.3) ** 2)) * (f > 0 ? 1 : 0.2)), cos(a) * x * 0.8]; } }));
  [[-0.04, 0.05], [0.1, 0.06], [-0.07, -0.05], [0.04, -0.08], [-0.16, 0.05], [0.0, 0.13], [0.17, -0.02], [-0.02, -0.19], [0.14, 0.17], [-0.17, -0.15]].forEach(([x, z], i) => b.again(feta, { m: times(place(...on(x, z, 0.034), 0.5 * noise(i, 1, 1), i, 0.5 * noise(i, 2, 2)), place(0, 0, 0, 0, 0, 0, 0.036 * (1 + 0.15 * noise(i, 3, 3)))), color: '#dbd6ca' }));
  [[0.0, -0.01], [-0.12, 0.09], [0.13, 0.01], [-0.14, -0.1], [0.09, 0.13]].forEach(([x, z], i) => b.again(black, { m: times(place(...on(x, z, 0.03), 1.2 * noise(i, 1, 4), i, 1.4), place(0, 0, 0, 0, 0, 0, 0.026)) }));
  [[0.08, -0.02], [-0.03, 0.09], [-0.1, -0.13], [0.2, 0.04], [0.06, -0.15]].forEach(([x, z], i) => b.again(crouton, { m: times(place(...on(x, z, 0.03), noise(i, 1, 1), i * 2, noise(i, 2, 2)), place(0, 0, 0, 0, 0, 0, 0.038)), color: i % 2 ? '#c08a42' : '#b0732f' }));
}

// ------------------------------------------------------------- sandwiches

export function sandwiches(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.94, 0.56, { h: 0.03, color: '#b58350', dark: '#7d5128' });
  const L = 0.33;
  // Half a sandwich standing on a crust, cut corner to corner: its cut side
  // slopes up from the front. (a: out to the front, h up, d across it.)
  const half = (at, fill, seed) => {
    const m = times(at, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
    let d = 0;
    const layer = (thick, make) => { make(d, thick); d += thick; };
    const bread = (z, thick) => {
      const o = [[0.012, 0], [L - 0.004, 0], [L, 0.006], [0.006, L], [0, L - 0.004], [0, 0.012]];
      b.slab(o, thick, { bevel: 0.0045, steps: 2, m: times(m, place(0, 0, z + thick / 2)), look: LOOKS.crumb, shade: (v) => {
        const crust = max(smooth(0.55, 0.8, -v.nx), smooth(0.55, 0.8, -v.ny));
        v.color.copy(ink('#dccaa2')).lerp(ink('#c5a670'), 0.3 + 0.4 * noise(v.x * 12 + seed, v.y * 12, v.z * 30)).lerp(ink('#94551f'), crust);
        v.pores = 1 - 0.8 * crust;
      } });
    };
    // A sheet of something, out to its cut edge and a little beyond, wavy there.
    const leafy = (z, thick, { wave = 0.004, waves = 9, out = 1, look, shade: how, sheets = 1 }) => {
      for (let i = 0; i < sheets; i++) sheet(b, { u: b.n(46, 16), v: b.n(7, 4), thick: 0, m, look, at: (s, t) => {
        const o = out * (1 + 0.02 * noise(s * 7, seed + i, z * 40)) * t;
        const p = [lerp(L - 0.008, 0.008, s) * o, lerp(0.008, L - 0.008, s) * o];
        return [p[0], p[1], z + ((i + 0.5) / sheets) * thick + wave * t * t * sin(s * waves * TAU + seed + i * 2 + 2 * noise(s * 4, i, seed))];
      }, shade: how });
    };
    const solid = (z, thick, { out = 0, look, shade: how, color }) => b.slab([[0.01, 0.006], [L - 0.012 + out, 0.006], [0.006, L - 0.012 + out]], thick, { bevel: min(0.003, thick * 0.3), steps: 1, m: times(m, place(0, 0, z + thick / 2)), look, color, shade: how });
    // What shows at the cut of tomatoes and boiled eggs: more points along it.
    const face = (z, thick, look, how) => b.surface({ u: b.n(72, 24), v: b.n(10, 5), m, look, at: (s, t) => { const swell = 0.004 * sin(t * PI); return [lerp(L - 0.006, 0.003, s) + swell, lerp(0.003, L - 0.006, s) + swell, z + (1 - t) * thick]; }, flip: true, shade: how });
    layer(0.036, bread);
    for (const f of fill) f(layer, { leafy, solid, face });
    layer(0.036, bread);
  };
  const green = (layer, { leafy }) => layer(0.02, (z, t) => leafy(z, t, { wave: 0.0085, waves: 7, out: 1.07, sheets: 2, look: { ...LOOKS.leaf, rough: 0.4, coat: 0.4, soft: 0.6 }, shade: (v) => v.color.copy(ink('#b7cc7c')).lerp(ink('#5f9428'), smooth(0.55, 1, v.t + 0.2 * noise(v.x * 20, v.y * 20, 1))) }));
  const ham = (layer, { leafy }) => layer(0.024, (z, t) => leafy(z, t, { wave: 0.0042, waves: 5, out: 1.03, sheets: 4, look: { ...LOOKS.flesh, rough: 0.34, coat: 0.45 }, shade: (v) => v.color.copy(ink('#cf8379')).lerp(ink('#e0aa9c'), clamp(0.3 + 0.7 * noise(v.x * 24, v.y * 24, v.z * 200))) }));
  const cheese = (layer, { solid }) => layer(0.01, (z, t) => solid(z, t, { out: 0.018, look: { ...LOOKS.icing, soft: 0.5 }, color: '#dd9c1f' }));
  const tomatoes = (layer, { solid, face }) => layer(0.018, (z, t) => {
    solid(z, t, { look: LOOKS.flesh, color: '#a8281a' });
    face(z, t, { ...LOOKS.flesh, rough: 0.14, coat: 1 }, (v) => { const w = (v.s * 3.1 + 0.2) % 1; v.color.copy(ink('#a3190f')).lerp(ink('#cf4a34'), smooth(0.2, 0.5, v.t) * smooth(1, 0.7, v.t) * 0.8).lerp(ink('#d9a35a'), 0.6 * smooth(0.25, 0.6, noise(v.s * 60, v.t * 3, 1))).lerp(ink('#7a1509'), smooth(0.06, 0.0, min(w, 1 - w))); });
  });
  const egg = (layer, { solid, face }) => layer(0.042, (z, t) => {
    solid(z, t, { look: LOOKS.icing, color: '#d8cfa8' });
    face(z, t, { ...LOOKS.icing, rough: 0.35, grain: 0.15 }, (v) => {
      const at = v.s * 3.05 + 0.05;
      const [k, h] = [((at % 1) - 0.5) / 0.5, (v.t - 0.5) / 0.5];
      const [white, yolk] = [hypot(k * 1.05, h * 0.92), hypot(k * 1.62 + 0.06, h * 1.32)];
      v.color.copy(ink('#d9cf9d')).lerp(ink('#dcd8ce'), smooth(1.02, 0.94, white)).lerp(ink('#dd9a22'), smooth(0.92, 0.8, yolk));
    });
  });
  const cress = (layer, { leafy }) => layer(0.012, (z, t) => leafy(z, t, { wave: 0.006, waves: 11, out: 1.05, look: { ...LOOKS.leaf, rough: 0.45, soft: 0.6 }, shade: (v) => v.color.copy(ink('#7ea43e')).lerp(ink('#3f7a22'), smooth(0.6, 1, v.t)) }));
  const kinds = [[green, tomatoes, cheese, ham], [cress, egg], [green, ham, cheese, tomatoes], [cress, egg]];
  const order = [0, 3, 1, 2];
  const x0 = [-0.36, -0.185, 0.02, 0.2];
  for (const i of order) {
    tray.piece();
    half(place(x0[i] - 0.01, Y + 0.001, 0.13 + 0.025 * (i % 2), 0, [-0.08, 0.05, -0.04, 0.09][i], 0), kinds[i], i * 3);
  }
}

// ----------------------------------------------------------------- tacos

// A wedge of a citrus fruit lying on its peel along x, its cut edge up.
export function citrusWedge(b, { m, r = 0.06, open = 0.55, rind = '#4f8a24', pith = '#d3dba6', pulp = '#a9c25a', deep = '#7d9f34' }) {
  const [cr, cp, cu, cd] = [ink(rind), ink(pith), ink(pulp), ink(deep)];
  const X = r * 1.18;
  b.surface({ u: b.n(24, 9), v: b.n(12, 5), m, look: LOOKS.peel, color: rind, flip: true, at: (s, t) => { const f = (s - 0.5) * PI; const g = lerp(-open, open, t); return [sin(f) * X, -cos(f) * cos(g) * r, cos(f) * sin(g) * r]; } });
  for (const side of [-1, 1]) b.surface({ u: b.n(30, 10), v: b.n(9, 5), m, flip: side < 0, look: LOOKS.flesh, at: (s, t) => { const f = (s - 0.5) * PI; const k = 1 - t; return [sin(f) * X * k, -cos(f) * k * r * cos(open), side * cos(f) * k * r * sin(open)]; }, shade: (v) => {
    const k = 1 - v.t;
    const a = v.s * 11;
    v.color.copy(cu).lerp(cd, clamp(0.3 + 0.8 * noise(a * 2.2, k * 4, side))).lerp(cp, 0.7 * smooth(0.12, 0.04, abs((a * 0.5) % 1 - 0.5))).lerp(cp, smooth(0.84, 0.9, k)).lerp(cr, smooth(0.95, 0.985, k));
  } });
}
export function tacos(tray) {
  const { solid: b, rng } = tray;
  const Y = board(b, 0.95, 0.62, { h: 0.028, color: '#8f6038', dark: '#54331a' });
  const R = 0.178;
  const LOW = 0.036;
  const bend = LOW * (PI / 2);
  // A tortilla folded round what is in it: v is how far across it, from its fold.
  const fold = (v) => { const a = abs(v); const z = a < bend ? LOW * sin(a / LOW) : LOW + (a - bend) * 0.2; const y = a < bend ? LOW * (1 - cos(a / LOW)) : LOW + (a - bend) * 0.98; return [y, Math.sign(v) * z]; };
  const [gold, brown, pale] = [ink('#e6ae45'), ink('#b06a22'), ink('#efd08a')];
  const taco = (at, seed) => {
    const wob = (f) => R * (1 + 0.02 * noise(sin(f) * 2 + seed, 1, cos(f) * 2));
    for (const inner of [false, true]) b.surface({ u: b.n(64, 26), v: b.n(18, 8), closeU: true, poles: [false, true], flip: inner, m: at, look: { ...LOOKS.fried, rough: 0.6, coat: 0.12, grain: 0.35, pores: 0.12 }, at: (s, t) => {
      const f = s * TAU;
      const k = (1 - t) * wob(f);
      const [y, z] = fold(sin(f) * k);
      const c = -cos(f) * k;
      const thin = inner ? 0.0045 : 0;
      return [c, y + thin * 0.9 + 0.003 * noise(c * 14 + seed, 3, z * 14), z - Math.sign(z) * thin * 0.8];
    }, shade: (v) => v.color.copy(gold).lerp(pale, clamp(0.35 + 0.5 * noise(v.x * 10 + seed, v.y * 10, v.z * 10))).lerp(brown, 0.6 * smooth(0.35, 0.75, noise(v.x * 24, v.y * 24, v.z * 24 + seed)) + 0.3 * smooth(0.1, 0, v.t)) });
    // How high it is filled at x, and how wide it is there.
    const high = (x) => max(0.034, 0.8 * sqrt(max(0, R * R - x * x)) - 0.014);
    const across = (y) => (y < LOW ? sqrt(max(0, LOW * LOW - (LOW - y) ** 2)) : LOW + (y - LOW) * 0.2) - 0.005;
    const top = (x, z) => high(x) + 0.016 * (1 - (z / 0.07) ** 2);
    b.surface({ u: b.n(44, 16), v: b.n(12, 6), m: at, flip: true, look: { ...LOOKS.meat, grain: 1, rough: 0.5, coat: 0.4 }, at: (s, t) => { const x = lerp(-0.94, 0.94, s) * R * 0.97; const y = high(x); const z = (t * 2 - 1) * across(y); return [x, y + 0.014 * (1 - (t * 2 - 1) ** 2), z]; }, push: (o) => 0.014 * fbm(o.x * 30 + seed, o.y * 30, o.z * 30, 2), shade: (v) => v.color.copy(ink('#8a4a24')).lerp(ink('#4a210e'), clamp(0.4 + 0.9 * noise(v.x * 42, v.y * 42, v.z * 42))) });
    const crumb = die(b, 'mince', { ...LOOKS.meat, grain: 1, rough: 0.5, coat: 0.4 }, { r: 0.3, uneven: 0.3 });
    const place1 = (up, edge = 0.8) => { const x = (rng.next() * 2 - 1) * R * edge; const z = (rng.next() * 2 - 1) * across(high(x)) * 0.8; return [x, top(x, z) + up, z]; };
    for (let i = 0; i < some(b, 26, 9); i++) b.again(crumb, { m: times(at, place(...place1(0.004), rng.next() * 3, rng.next() * 6, 0, 0.018 + 0.008 * rng.next())), color: i % 3 ? '#7d4422' : '#9a5a30' });
    strands(b, { n: 34, rng, m: at, long: 0.075, r: 0.0046, flat: 0.45, curl: 1.4, heap: 0.024, taper: 0.4, sides: 4, steps: 4, spot: (g) => [(g.next() * 2 - 1) * R * 0.86, (g.next() * 2 - 1) * 0.034], floor: (x, z) => top(x, z) + 0.006, colors: ['#7fa83a', '#a9c668', '#5f9428', '#c6d592'], look: { ...LOOKS.leaf, coat: 0.4, soft: 0.6 } });
    const dice = die(b, 'tomato dice', { ...LOOKS.flesh, rough: 0.16, coat: 0.95 }, { r: 0.2, uneven: 0.16 });
    for (let i = 0; i < some(b, 11, 6); i++) b.again(dice, { m: times(at, place(...place1(0.026, 0.74), rng.next() * 3, rng.next() * 6, 0, 0.019 + 0.005 * rng.next())), color: i % 3 ? '#b81f12' : '#cc4326' });
    strands(b, { n: 24, rng, m: at, long: 0.052, r: 0.0034, curl: 1.1, heap: 0.018, sides: 4, steps: 4, spot: (g) => [(g.next() * 2 - 1) * R * 0.8, (g.next() * 2 - 1) * 0.03], floor: (x, z) => top(x, z) + 0.022, colors: ['#e0a02a', '#dcb458', '#e3a63a'], look: { ...LOOKS.icing, soft: 0.5 } });
    for (let i = 0; i < 3; i++) { const p = place1(0.036, 0.5); frill(b, { m: times(at, place(...p, 0.3 * noise(i, seed, 1), i * 2 + seed, 0.3)), a0: -0.9, arc: 1.8, r0: 0.002, r1: 0.026, waves: 8, droop: 0.004, over: 0.012, seed: i, edge: ink('#2f6b1c'), pale: ink('#5f963a'), back: ink('#4c7f2c') }); }
  };
  [[-0.3, 3], [0.3, 9], [-0.1, 5], [0.1, 7]].forEach(([x, seed]) => {
    tray.piece();
    taco(place(x, Y + 0.001, 0.05, 0, PI / 2 - 0.62 + 0.06 * noise(seed, 1, 1), 0), seed);
  });
  citrusWedge(b, { m: place(-0.12, Y + 0.052, -0.235, 0.25, 0.4, 0) });
  citrusWedge(b, { m: place(0.03, Y + 0.052, -0.245, -0.3, -0.5, 0) });
}
