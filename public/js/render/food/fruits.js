// The real fruits (shared/food.js): bowls and baskets of them, whole, cut and
// ready to eat. Each takes a tray to mix itself into (render/sweets/recipes.js
// Tray) as the sweets do, a piece of it before each tray.piece().
import * as THREE from '../../../vendor/three.module.js';
import { board, cherry, plate, stamp, strawberry } from '../sweets/tableware.js';
import { basket, Batter, bent, blend, bowl, citrus, clamp, fine, fruit, heights, ink, inRound, leaf, lerp, LOOKS, lots, noise, pile, place, settle, sheet, smooth, some, stalk, standing, TAU, times, WHITE } from './larder.js';

const { abs, atan2, cos, exp, hypot, max, PI, sin, sqrt } = Math;

// ----------------------------------------------------------------- apples

// Where an apple's skin is, 1 across: wide shoulders, a hollow for its stalk,
// five little feet round another below.
const appleAt = (seed) => (phi, a) => {
  const c = cos(phi);
  const k = sin(phi);
  const r = c * (1 + 0.1 * k) * (1 + 0.025 * noise(sin(a) * 1.3 + seed, k, cos(a) * 1.3));
  const feet = 1 + 0.1 * cos(a * 5 + seed) * smooth(-0.2, -0.95, k);
  const y = 0.86 * k - (k > 0 ? 0.42 * exp(-((r / 0.27) ** 2)) : -0.3 * exp(-((r / 0.25) ** 2))) - 0.03 * smooth(-0.3, -1, k) * cos(a * 5 + seed);
  return [r * 0.5 * feet, y * 0.5];
};

export function apple(b, { m, r = 0.11, seed = 1, red = '#a8141b', base = '#c2a437', cover = 0.3, leafy = false }) {
  const [cr, cb] = [ink(red), ink(base)];
  const dark = blend(red, '#4a060c', 0.55);
  const russet = ink('#8f7a3c');
  const s = 2 * r;
  const at = appleAt(seed);
  const mm = times(m, place(0, 0, 0, 0, 0, 0, s));
  fruit(b, {
    m: mm,
    at,
    w: 62,
    h: 40,
    look: LOOKS.skin,
    shade: (v) => {
      const a = atan2(v.x, v.z);
      const [ax, az] = [sin(a), cos(a)];
      // Red in streaks from its shoulders down, thin where a leaf shaded it.
      const streak = noise(ax * 7 + seed, v.y * 0.9, az * 7) * 0.6 + noise(ax * 17, v.y * 1.4 + seed, az * 17) * 0.4;
      const sun = noise(ax * 0.8 + seed * 2.3, v.y * 1.3, az * 0.8);
      const k = smooth(-0.42, 0.34, cover + sun * 0.85 + streak * 0.42);
      v.color.copy(cb).lerp(cr, k).lerp(dark, 0.4 * k * smooth(0.1, 0.8, streak + sun * 0.4));
      const d = hypot(v.x, v.z);
      if (v.y > 0) v.color.lerp(russet, 0.8 * smooth(0.17, 0.05, d + 0.03 * streak));
    },
  });
  if (fine(b)) {
    // Its pale specks.
    const dot = stamp('fleck', b.q, (o) => o.ball({ r: [0.0011, 0.0003, 0.0011], w: 6, h: 4, look: LOOKS.skin }));
    for (let i = 0; i < 70; i++) {
      const phi = Math.asin(clamp(1.7 * noise(i * 1.7, seed, 3), -0.8, 0.9));
      const a = (i * 2.399 + seed) % TAU;
      const [x, y] = at(phi, a);
      const p = new THREE.Vector3(sin(a) * x, y, cos(a) * x).applyMatrix4(mm);
      const o = new THREE.Vector3(0, 0, 0).applyMatrix4(mm);
      const n = p.clone().sub(o).normalize();
      b.again(dot, { m: standing(p.x, p.y, p.z, [n.x, n.y, n.z]), color: '#cf9f5c' });
    }
  }
  const lean = 0.05 * noise(seed, 2, 3);
  const top = at(PI / 2, 0)[1];
  b.tube(bent([0, top - 0.03, 0], [lean, top + 0.14, 0], [lean * 2 + 0.05, top + 0.27, 0.02], 6), { r: (t) => 0.02 + 0.012 * smooth(0.75, 1, t), sides: 6, m: mm, look: LOOKS.wood, color: '#4d3520' });
  if (leafy) leaf(b, { m: times(mm, place(lean, top + 0.16, 0, 0, 1.1 + seed, 0.45)), long: 0.52, wide: 0.27, bend: 0.5, seed, color: '#2f6a20' });
}

export function apples(tray) {
  const { solid: b } = tray;
  // A wooden bowl turned from one piece, its rings showing.
  const pale = ink('#a86e3c');
  const deep = ink('#5e3517');
  const floor = bowl(b, { r: 0.36, h: 0.17, foot: 0.4, thick: 0.02, open: 1.2, look: { ...LOOKS.wood, coat: 0.35 }, paint: (v) => {
    const ring = 0.5 + 0.5 * sin(hypot(v.x * 1.25 + 0.05, v.y * 0.7 - 0.3, v.z) * 95 + 2.5 * noise(v.x * 3, v.y * 3, v.z * 3));
    v.color.copy(pale).lerp(deep, clamp(0.15 + 0.6 * ring ** 2 + 0.25 * noise(v.x * 6, v.y * 40, v.z * 60)));
  } });
  const R = 0.112;
  const spots = [[-0.115, 0.1], [0.128, 0.085], [0.008, -0.125]];
  const low = pile(3, R, (rng, i) => spots[i], tray.rng, { floor, tries: 1 });
  const up = pile(3, R, (rng, i) => [[0.005, 0.03], [-0.21, -0.075], [0.205, -0.105]][i], tray.rng, { floor, tries: 1, list: low, sink: 0.94 });
  const kinds = [{ red: '#a5121a', leafy: false }, { red: '#b4231c', cover: 0.12, base: '#ccb23d' }, { red: '#9c1019', cover: 0.45, leafy: true }, { red: '#a8141b', cover: 0.3, leafy: true }, { red: '#b32a1e', cover: -0.05, base: '#c5b944' }, { red: '#8fae3a', cover: 0.1, base: '#9db545' }];
  const tips = [[0.2, 0.5, 0.15], [-0.35, 2, -0.2], [0.5, 4, 0.1], [0.12, 1, -0.16], [-0.5, 5, 0.4], [0.35, 3, -0.45]];
  [...low, ...up].forEach(([x, y, z, r], i) => {
    tray.piece();
    apple(b, { m: place(x, y, z, ...tips[i]), r: r * (1 - 0.03 * (i % 3)), seed: i * 2.7 + 1, ...kinds[i] });
  });
}

// ---------------------------------------------------------------- bananas

export function bananas(tray) {
  const { solid: b } = tray;
  const yellow = ink('#d9a514');
  const green = ink('#93982d');
  const brown = ink('#4a2d14');
  const tip = ink('#241709');
  const N = 6;
  const crown = [-0.3, 0.345, 0];
  // Two rows of them side by side, all grown out of one stem.
  for (let i = 0; i < N; i++) {
    tray.piece();
    // (The stem goes with the first of them, the last to be eaten.)
    if (!i) b.tube([[-0.305, 0.315, 0], [-0.302, 0.345, 0], [-0.31, 0.375, 0], [-0.322, 0.395, 0]], { r: (t, a) => 0.036 * (1 - 0.35 * t) * (1 + 0.5 * abs(sin(a)) - 0.2), sides: b.n(14, 8), round: 0.3, look: LOOKS.root, shade: (v) => v.color.copy(ink('#8a8a34')).lerp(brown, 0.35 + 0.6 * smooth(0.6, 1, v.t)) });
    const back = i >= 3;
    const k = back ? i - 3 - 0.9 : i - 1;
    const long = 1 + 0.05 * noise(i * 3.3, 1, 2);
    const turn = k * (back ? 0.4 : 0.34);
    const Rc = (back ? 0.345 : 0.31) * long;
    const cy = Rc + 0.05 + (back ? 0.05 : 0);
    const P = [];
    const steps = 20;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const a = lerp(-2.62, -0.42 - 0.1 * noise(i, 4, 1), t);
      const x = Rc * cos(a);
      const y = cy + Rc * sin(a);
      P.push([x, y, k * 0.032 * (1 - t)]);
    }
    // Its neck, up to the crown.
    const start = P[0];
    const neck = [[-0.292 - start[0], 0.33 - start[1], k * 0.018 - start[2]], [-0.283 - start[0], 0.285 - start[1], k * 0.026 - start[2]]].map((d) => [start[0] + d[0], start[1] + d[1], start[2] + d[2]]);
    const path = new THREE.CatmullRomCurve3([...neck, ...P.slice(2)].map((p) => new THREE.Vector3(...p)));
    const n = b.n(40, 16);
    const pts = path.getSpacedPoints(n).map((p) => {
      // Fanned out from the crown.
      const [dx, dz] = [p.x - crown[0], p.z];
      const w = turn * smooth(0.02, 0.24, dx);
      return [crown[0] + dx * cos(w) - dz * sin(w), p.y, dx * sin(w) + dz * cos(w)];
    });
    const wide = 0.0505 * (1 + 0.05 * noise(i * 2, 7, 1));
    const thick = (t) => lerp(0.0135, 1 * wide, smooth(0.05, 0.26, t)) * (1 - 0.72 * smooth(0.86, 0.985, t)) * (1 - 0.12 * smooth(0.26, 0.86, t) * (1 - smooth(0.55, 0.86, t)));
    const spin = 0.4 + i;
    b.tube(pts, {
      r: (t, a) => thick(t) * (1 + 0.055 * cos((a + spin) * 5) * smooth(0.1, 0.3, t) - 0.012 * cos((a + spin) * 10)),
      sides: b.n(20, 8),
      caps: 3,
      round: 0.7,
      look: { ...LOOKS.skin, rough: 0.46, coat: 0.25, soft: 0.3 },
      shade: (v) => {
        const t = clamp((v.t * (n + 6) - 3) / n);
        const a = v.s * TAU + spin;
        v.color.copy(yellow);
        v.color.lerp(green, 0.75 * smooth(0.3, 0.06, t) + 0.12 * smooth(0.8, 0.97, t));
        // Darker down its ridges, freckled where it is ripest.
        v.color.lerp(brown, 0.17 * smooth(0.82, 1, cos(a * 5)) * smooth(0.15, 0.3, t));
        const fleck = noise(v.x * 55, v.y * 55, v.z * 55 + i * 4) + 0.5 * noise(v.x * 130, v.y * 130, v.z * 130);
        v.color.lerp(brown, 0.75 * smooth(0.62, 0.85, fleck + 0.16 * noise(v.x * 6, v.y * 6, i)));
        v.color.lerp(tip, 0.95 * smooth(0.965, 0.985, t) + 0.5 * smooth(0.05, 0.0, t));
      },
    });
  }
  // All eaten, the peel of one is left, lying open: four strips from its stem,
  // two of them turned over, pale side up.
  tray.only(0, 0, () => {
    b.tube([[0, 0.05, 0], [0.004, 0.085, 0], [0.018, 0.13, 0.004], [0.036, 0.158, 0.006]], { r: (t) => lerp(0.026, 0.0165, smooth(0, 0.5, t)), sides: b.n(12, 7), round: 0.3, look: LOOKS.root, shade: (v) => v.color.copy(green).lerp(brown, 0.2 + 0.7 * smooth(0.8, 1, v.t)) });
    for (let i = 0; i < 4; i++) {
      const long = 0.33 + 0.04 * noise(i * 4, 2, 2);
      const over = i % 2 ? PI : 0;
      sheet(b, { u: b.n(12, 6), v: b.n(30, 14), m: place(0, 0, 0, 0, (i / 4) * TAU + 0.5 + 0.4 * noise(i * 3, 1, 1), 0), thick: 0.005, look: { ...LOOKS.skin, rough: 0.5, coat: 0.2, soft: 0.4 }, at: (s, t) => {
        const c = s * 2 - 1;
        const w = 0.011 + 0.043 * sin(PI * clamp(0.1 + 0.82 * t)) ** 0.8;
        const turn = over * smooth(0.22, 0.6, t);
        const x = 0.012 + long * t;
        const y = 0.0105 + 0.062 * (1 - smooth(0, 0.34, t)) + w * abs(sin(turn)) + 0.016 * (1 - c * c) * cos(turn) * smooth(0, 0.3, t) * (over && t > 0.41 ? -0.2 : 1) + 0.03 * smooth(0.82, 1, t) ** 2;
        return [x, y + w * c * sin(turn), 0.05 * t * t * noise(i, 5, 5) + w * c * cos(turn)];
      }, shade: (v, under) => {
        if (under) { v.color.copy(ink('#dccb98')).lerp(ink('#b99a58'), clamp(0.15 + 0.5 * noise(v.x * 6, 3, v.s * 14) + 0.5 * smooth(0.75, 1, v.t))); return; }
        const fleck = noise(v.x * 50, v.y * 50, v.z * 50 + i * 4) + 0.5 * noise(v.x * 130, v.y * 130, v.z * 130);
        v.color.copy(yellow).lerp(green, 0.7 * smooth(0.25, 0, v.t)).lerp(brown, max(0.75 * smooth(0.5, 0.8, fleck), 0.4 * smooth(0.9, 1, abs(v.s * 2 - 1)))).lerp(tip, 0.9 * smooth(0.94, 1, v.t));
      } });
    }
  });
}

// ---------------------------------------------------------------- oranges

export const PEEL = { color: '#e0760c', deep: '#c25806' };
// A whole citrus fruit, r round: its little star of a button on top.
export function orange(b, { m, r = 0.1, seed = 1, color = PEEL.color, deep = PEEL.deep, leafy = false }) {
  const [c, d] = [ink(color), ink(deep)];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  fruit(b, {
    m: mm,
    w: 44,
    h: 30,
    at: (phi, a) => {
      const x = cos(phi) * (1 + 0.02 * noise(sin(a) * 1.5 + seed, sin(phi), cos(a) * 1.5));
      return [x, 0.95 * sin(phi) - 0.07 * exp(-((x / 0.17) ** 2)) * Math.sign(phi) + 0.012 * cos(a * 7) * exp(-(((x - 0.2) / 0.1) ** 2)) * (phi > 0 ? 1 : 0)];
    },
    look: LOOKS.peel,
    shade: (v) => v.color.copy(c).lerp(d, clamp(0.3 + 0.5 * noise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6) + 0.4 * exp(-((hypot(v.x, v.z) / 0.16) ** 2)))),
  });
  b.turned([[0.085, 0.865], [0.075, 0.9], [0.03, 0.912], [0, 0.905]], { segs: 10, ripple: (a) => 0.35 * cos(a * 5), m: mm, look: LOOKS.leaf, color: '#6f7a3a' });
  if (leafy) for (const [turn, up] of [[0.4, 0.3], [2.6, 0.15]]) leaf(b, { m: times(mm, place(0, 0.89, 0, 0, turn, up)), long: 1.15, wide: 0.55, bend: 0.5, seed: seed + turn, color: '#23561b', pale: '#6f9a40', look: { ...LOOKS.leaf, rough: 0.4, coat: 0.5 }, thick: 0.012 });
}
// Half of one, its cut face up at the top of m.
export function halfCitrus(b, { m, r = 0.1, color = PEEL.color, deep = PEEL.deep, long = 0.95, juice, ...cut }) {
  const [c, d] = [ink(color), ink(deep)];
  const pts = Array.from({ length: 11 }, (_, i) => [r * sin((i / 10) * (PI / 2)), -r * long * cos((i / 10) * (PI / 2))]);
  b.turned(pts, { segs: 40, least: 20, m, look: LOOKS.peel, shade: (v) => v.color.copy(c).lerp(d, clamp(0.3 + 0.5 * noise(v.x * 16, v.y * 16, v.z * 16))) });
  citrus(b, { m, r, rind: color, deep: juice, ...cut });
}

export function oranges(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.42, { lip: 0.03, color: '#8fa3a6', band: '#5f7478' });
  const R = 0.108;
  const whole = (x, z, o, tip) => orange(b, { m: place(x, Y + R * 0.94, z, ...tip), r: R, ...o });
  tray.piece();
  whole(0.13, 0.11, { seed: 3, leafy: true }, [-0.2, 0.6, 0.15]);
  tray.piece();
  whole(-0.105, 0.135, { seed: 7 }, [0.9, 0.3, 0.4]);
  tray.piece();
  halfCitrus(b, { m: place(0.155, Y + R * 0.97, -0.13, -0.9, -0.45, 0), r: R, n: 11, seed: 2 });
  tray.piece();
  halfCitrus(b, { m: place(-0.17, Y + R * 0.9, -0.1, -0.28, 0.4, 0.12), r: R * 0.97, n: 10, seed: 5 });
  tray.piece();
  // One more on top of the two at the back.
  orange(b, { m: place(0.01, Y + R * 2.4, 0.06, 0.4, 1.4, -0.3), r: R * 0.98, seed: 12, leafy: true });
}

// ----------------------------------------------------------------- grapes

// A bunch lying from its stem at the origin along +x, `long` and `wide`: n
// grapes piled up, in lots of them from the bottom up.
function bunch(tray, b, { m, n, r, long, wide, lotsOf, floor, look, shade, seed }) {
  const { rng, solid } = tray;
  const spot = (g) => {
    const t = 0.06 + 0.94 * g.next();
    const w = wide * (sin(PI * (0.2 + 0.78 * t) ** 1.05) ** 0.9) * 0.5;
    return [t * long, (g.next() * 2 - 1) * w];
  };
  const grapes = pile(fine(b) ? n : Math.ceil(n * 0.72), (i, g) => r * (0.9 + 0.2 * g.next()), spot, rng, { floor: () => floor, mid: 0.06, sink: 0.93, tries: 12 });
  lots(grapes, lotsOf, (list, k) => {
    tray.piece();
    if (k === 0) {
      stalk(solid, bent([0.05, floor + r * 2.4, 0], [-0.03, floor + r * 2.6, 0.01], [-0.075, floor + r * 1.1, -0.02]), { r: 0.0075, r1: 0.0105, m, color: '#7c7a3c' });
      stalk(solid, [[-0.02, floor + r * 2.2, 0.0], [-0.04, floor + r * 2.7, 0.045], [-0.035, floor + r * 2.1, 0.08]], { r: 0.005, r1: 0.003, m, color: '#8b8a45' });
    }
    for (const [x, y, z, ri] of list) {
      const spin = rng.next() * TAU;
      b.ball({ r: [ri * 0.95, ri * 1.1, ri * 0.95], w: 16, h: 11, m: times(m, place(x, y, z, (rng.next() - 0.5) * 1.8, spin, (rng.next() - 0.5) * 1.8)), look, shade: (v) => shade(v, seed + x * 9 + z * 5) });
      // Where some of them came off a stem.
      if (rng.next() < 0.25 && fine(b)) stalk(solid, [[x, y + ri * 0.95, z], [x - 0.012, y + ri * 1.3, z]], { r: 0.0026, sides: 4, m, color: '#8b8a45' });
    }
  });
}
export function grapes(tray) {
  const { solid: b, gel: g } = tray;
  const Y = plate(b, 0.43, { lip: 0.03, color: '#c9c3b6', band: '#a99f88' });
  const dark = ink('#2a1030');
  const wine = ink('#57183c');
  const bloom = ink('#7f7898');
  bunch(tray, b, { m: place(0.275, 0, -0.13, 0, PI + 0.1, 0), n: 46, r: 0.034, long: 0.46, wide: 0.27, lotsOf: 3, floor: Y, seed: 1, look: { ...LOOKS.skin, rough: 0.4, coat: 0.45, soft: 0.4 }, shade: (v, s) => {
    v.color.copy(dark).lerp(wine, clamp(0.4 + 0.6 * noise(s, 1, 2)));
    // The bloom on them, rubbed off here and there.
    v.color.lerp(bloom, 0.55 * smooth(-0.35, 0.5, noise(v.x * 40 + s * 7, v.y * 40, v.z * 40 + s)));
  } });
  const green = ink('#9fae34');
  const gold = ink('#c9c257');
  bunch(tray, g, { m: place(-0.26, 0, 0.165, 0, -0.06, 0), n: 34, r: 0.037, long: 0.45, wide: 0.27, lotsOf: 3, floor: Y, seed: 5, look: { ...LOOKS.gummy, rough: 0.2, coat: 0.7, soft: 0.86, grain: 0.03 }, shade: (v, s) => {
    v.color.copy(green).lerp(gold, clamp(0.35 + 0.6 * noise(s, 3, 1) + 0.25 * noise(v.x * 30 + s, v.y * 30, v.z * 30)));
  } });
}

// ----------------------------------------------------------- strawberries

export function strawberries(tray) {
  const { solid: b, rng } = tray;
  const floor = bowl(b, { r: 0.335, h: 0.175, foot: 0.42, look: LOOKS.enamel, color: WHITE, band: '#1f3f7a' });
  const R = 0.066;
  const list = pile(17, (i, g) => R * (0.9 + 0.2 * g.next()), inRound(0.25), rng, { floor, sink: 0.88, tries: 26, mid: 0.35 });
  lots(list, 8, (some) => {
    tray.piece();
    for (const [x, y, z, r] of some) {
      const a = atan2(x, z) + (rng.next() - 0.5) * 1.6;
      strawberry(b, { m: times(place(x, y, z, 0, a, 0), place(0, 0, 0, 1.1 + rng.next() * 1.1, 0, (rng.next() - 0.5) * 0.7, r / 0.44), place(0, 0.05, 0)), seed: rng.next() * 40, tint: rng.next() < 0.3 ? '#b60f20' : '#c91426' });
    }
  });
}

// ------------------------------------------------------------- watermelon

export const MELON = { red: ink('#cc1f2d'), pink: ink('#dc5a58'), white: ink('#dfe0c0'), lime: ink('#a4c06a'), green: ink('#5f9040'), dark: ink('#173a17') };
// The colour of its flesh a share k of the way out from its middle.
const melonFlesh = (v, k, seed) => {
  const n = noise(v.x * 26 + seed, v.y * 26, v.z * 26);
  v.color.copy(MELON.red).lerp(MELON.pink, clamp(0.25 + 0.35 * n + 0.5 * smooth(0.62, 0.86, k)));
  v.color.lerp(MELON.white, smooth(0.845, 0.905, k + 0.012 * n)).lerp(MELON.lime, smooth(0.925, 0.965, k)).lerp(MELON.dark, smooth(0.972, 0.99, k));
  const rind = smooth(0.86, 0.92, k);
  [v.rough, v.soft, v.grain] = [lerp(0.2, 0.4, rind), lerp(0.55, 0.3, rind), lerp(0.5, 0.1, rind)];
};
// Its rind: jagged dark stripes, n of them round it, at angle a and `along` it.
export const melonRind = (v, a, along, seed = 0) => {
  const jag = 0.32 * noise(along * 9, seed, a * 3) + 0.2 * noise(along * 26, seed + 4, a * 6);
  const k = cos((a + jag * 0.55) * 9);
  v.color.copy(MELON.green).lerp(MELON.dark, smooth(-0.1, 0.35, k + 0.35 * noise(along * 30, a * 14, seed)));
  v.color.lerp(MELON.lime, 0.28 * smooth(0.3, 0.8, noise(along * 45, a * 22, seed + 9)) * smooth(0.2, -0.4, k));
};
const pip = (b) => stamp('melon pip', b.q, (s) => s.surface({ u: s.n(10, 6), v: s.n(8, 4), closeU: true, poles: [true, true], flip: true, at: (u, t) => { const a = u * TAU; const y = t * 2 - 1; const r = sqrt(max(0, 1 - y * y)) * (0.62 + 0.2 * y); return [y * 0.0105, 0.0032 * r * sin(a), 0.0098 * r * cos(a)]; }, look: { ...LOOKS.skin, rough: 0.5, coat: 0.12 } }));

// A slice of it: a piece of pie, its point at the origin, its rind hanging
// down at -y, half radians to either side, `thick` along z.
function melonSlice(b, { m, R = 0.21, half = 0.5, thick = 0.042, seed = 1 }) {
  const at = (a, d, z) => [sin(a) * d, -cos(a) * d, z];
  for (const side of [1, -1]) {
    b.surface({ u: b.n(26, 8), v: b.n(26, 10), flip: side > 0, at: (s, t) => at((s * 2 - 1) * half, t * R, (side * thick) / 2), m, look: LOOKS.flesh, shade: (v) => melonFlesh(v, v.t, seed) });
    b.surface({ u: 2, v: b.n(26, 10), flip: side < 0, at: (s, t) => at(side * half, t * R, (s - 0.5) * thick), m, look: LOOKS.flesh, shade: (v) => melonFlesh(v, v.t, seed + 3) });
    // Its pips, in a bow across it.
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9 - 0.5) * half * 1.75 + 0.05 * noise(i, seed, side);
      const d = R * (0.56 + 0.13 * noise(i * 2.7, seed * 3, side * 2));
      const p = at(a, d, (side * thick) / 2);
      b.again(pip(b), { m: times(m, place(...p, (side * PI) / 2, 0, 0), place(0, 0, 0, 0, side * (a - PI / 2) + 0.3 * noise(i, 5, seed), 0)), color: (i * 7 + seed) % 6 === 0 ? '#d9cba4' : '#1d120c' });
    }
  }
  b.surface({ u: b.n(26, 10), v: 3, at: (s, t) => at((s * 2 - 1) * half, R * (1 + 0.012 * sin(t * PI)), (t - 0.5) * thick), flip: true, m, look: LOOKS.skin, shade: (v) => melonRind(v, (v.s * 2 - 1) * half * 0.9 + seed, v.z, seed) });
}

export function watermelon(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.94, 0.7, { h: 0.032, color: '#a97c4d', dark: '#75492a' });
  // Half of a melon at the back, its cut face up and towards you.
  tray.piece();
  {
    const R = 0.225;
    const m = place(0.02, Y + R * 0.93, 0.115, -0.82, 0.12, 0);
    b.turned(Array.from({ length: 17 }, (_, i) => [R * sin((i / 16) * (PI / 2)), -R * 1.02 * cos((i / 16) * (PI / 2))]), { segs: 90, least: 40, m, look: LOOKS.skin, shade: (v) => melonRind(v, atan2(v.x, v.z), v.y * 1.2, 2) });
    const rings = [1, 0.985, 0.965, 0.94, 0.915, 0.89, 0.865, 0.83, 0.78, 0.7, 0.6, 0.5, 0.4, 0.28, 0.14, 0];
    b.turned(rings.map((k, i) => [R * k, 0.0005 * i + 0.0012 * noise(k * 9, 1, 2)]), { segs: 72, least: 32, m, look: LOOKS.flesh, shade: (v) => {
      const k = hypot(v.x, v.z) / R;
      melonFlesh(v, k, 1);
      // Paler lines where its three parts meet.
      const a = atan2(v.x, v.z);
      v.color.lerp(MELON.pink, 0.5 * smooth(0.86, 1, abs(cos(a * 1.5 + 0.4))) * smooth(0.75, 0.3, k));
    } });
    for (let i = 0; i < some(b, 42, 24); i++) {
      const a = (i / some(b, 42, 24)) * TAU;
      const k = 0.52 + 0.15 * cos(a * 3) + 0.09 * noise(i * 3.3, 1, 6);
      b.again(pip(b), { m: times(m, place(sin(a) * k * R, 0.006, cos(a) * k * R, 0, a + PI / 2 + 0.5 * noise(i, 2, 2), 0)), color: i % 7 === 3 ? '#d9cba4' : '#1d120c' });
    }
  }
  // Slices of the other half in front of it: standing on their rinds, each
  // leaning on the next.
  const set = [[-0.3, 0.0, 0.62], [-0.33, -0.2, 0.35], [-0.115, -0.21, 0.12], [0.1, -0.215, -0.1], [0.325, -0.17, -0.4]];
  set.forEach(([x, z, turn], i) => {
    tray.piece();
    const back = i ? 0.42 : 0.2;
    melonSlice(b, { m: times(place(x, Y, z, 0, turn, 0), place(0, 0, 0, back, 0, 0.05 * noise(i, 3, 3)), place(0, 0.211, 0)), seed: i * 3 + 1, half: 0.5 - 0.02 * (i % 2) });
  });
}

// -------------------------------------------------------------- pineapple

export function pineapple(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.86, 0.66, { h: 0.03, color: '#b48a5c', dark: '#7d5430' });
  tray.piece();
  {
    const [R, H] = [0.142, 0.335];
    const X = 0.0;
    const Z = 0.13;
    // Its eyes, in spirals up it.
    const eyes = [];
    const N = 104;
    for (let i = 0; i < N; i++) eyes.push([(i * 2.39996) % TAU, 0.03 + 0.94 * ((i + 0.5) / N)]);
    const shape = (t) => {
      const k = t * 2 - 1;
      return [R * (1 - abs(k) ** 3.2 * 0.62) * (t === 0 || t === 1 ? 0 : 1) * (1 - 0.06 * k), H * t];
    };
    const near = (a, t) => {
      let [one, two] = [9, 9];
      let who = 0;
      for (let i = 0; i < N; i++) {
        const dy = (t - eyes[i][1]) * H * 1.12;
        if (abs(dy) > 0.075) continue;
        const da = (((a - eyes[i][0] + PI) % TAU) + TAU) % TAU - PI;
        const d = hypot(da * shape(eyes[i][1])[0], dy);
        if (d < one) [two, one, who] = [one, d, i];
        else if (d < two) two = d;
      }
      return [one, two - one, who];
    };
    const gold = ink('#b57a1c');
    const olive = ink('#6f7430');
    const groove = ink('#3f2a12');
    const m = place(X, Y, Z);
    b.surface({
      u: b.n(108, 30),
      v: b.n(76, 20),
      closeU: true,
      poles: [true, true],
      at: (s, t) => { const [r, y] = shape(t); return [sin(s * TAU) * r, y, cos(s * TAU) * r]; },
      push: (o) => {
        const [d, edge] = near(o.s * TAU, o.t);
        return -0.004 + 0.012 * smooth(0, 0.012, edge) * (1 - 0.35 * smooth(0.008, 0.03, d));
      },
      m,
      look: { ...LOOKS.root, rough: 0.5, coat: 0.3 },
      shade: (v) => {
        const [d, edge, who] = near(v.s * TAU, v.t);
        const ripe = clamp(0.75 - 0.9 * v.t + 0.5 * noise(who * 1.7, 2, 3));
        v.color.copy(olive).lerp(gold, 0.25 + 0.75 * ripe).lerp(groove, 0.9 * smooth(0.011, 0.001, edge)).lerp(groove, 0.35 * smooth(0.012, 0.004, d));
      },
    });
    // The dry point on each eye.
    const point = stamp('pine point', b.q, (s) => { for (const under of [false, true]) s.surface({ u: 4, v: s.n(5, 3), flip: under, at: (u, t) => { const w = 0.0125 * (1 - t) ** 0.8 * (u * 2 - 1); return [w, t * 0.03, 0.004 + 0.009 * sin(t * 2.2) - 0.5 * abs(w) - (under ? 0.0012 : 0)]; }, look: LOOKS.paper, shade: (v) => v.color.copy(ink('#a87b3a')).lerp(ink('#5c3a1c'), v.t) }); });
    for (const [a, t] of eyes) {
      if (t > 0.965) continue;
      const [r, y] = shape(t);
      const k = t * 2 - 1;
      b.again(point, { m: times(m, place(sin(a) * (r + 0.004), y - 0.006, cos(a) * (r + 0.004), 0.3 - k * abs(k) * 0.55 - 0.45, a, 0)) });
    }
    // Its crown.
    const n = some(b, 46, 22);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const a = i * 2.39996;
      const up = lerp(0.35, 1.42, k ** 0.7);
      const long = lerp(0.12, 0.3, sin(clamp(k * 1.15) * PI * 0.62)) * (1 + 0.12 * noise(i, 3, 1));
      leaf(b, { m: times(m, place(sin(a) * 0.024 * (1 - k), H - 0.012 + 0.05 * k, cos(a) * 0.024 * (1 - k), 0, a - PI / 2, up)), long, wide: lerp(0.036, 0.028, k), fold: 0.7, bend: lerp(1.5, 0.45, k), wave: 0.05, rows: 9, cols: 4, half: (t) => (1 - t) ** 0.65 * (0.8 + 0.2 * smooth(0, 0.2, t)), veins: 0.01, color: '#4f6d3f', pale: '#8da06a', back: '#8fa184', seed: i, thick: 0.002 });
    }
  }
  // Rings of it, cut and cored.
  const flesh = ink('#dba81c');
  const pale = ink('#e8cf74');
  const deep = ink('#c98a10');
  const ring = new Batter(b.q);
  {
    const [r, r0, h] = [0.108, 0.024, 0.028];
    const scallop = (a, t) => (t > 0.2 && t < 0.8 ? 0.028 * abs(cos(a * 6.5)) - 0.02 : 0);
    ring.turned([[r0, 0.003], [r0 + 0.003, 0], [r * 0.4, 0], [r * 0.7, 0], [r - 0.004, 0], [r, 0.004], [r, h - 0.004], [r - 0.004, h], [r * 0.85, h], [r * 0.7, h], [r * 0.55, h], [r * 0.4, h], [r0 + 0.003, h], [r0, h - 0.003], [r0, 0.003]], { segs: 84, least: 26, ripple: scallop, look: { ...LOOKS.flesh, soft: 0.6 }, shade: (v) => {
      const a = atan2(v.x, v.z);
      const d = hypot(v.x, v.z) / r;
      // Its fibres all run out from the middle.
      const ray = noise(sin(a) * 14, d * 1.6, cos(a) * 14);
      v.color.copy(flesh).lerp(pale, clamp(0.35 + 0.8 * ray) * 0.75 + 0.5 * smooth(0.42, 0.26, d)).lerp(deep, 0.5 * smooth(0.9, 1, d) + 0.25 * smooth(0.2, 0.6, -ray));
    } });
  }
  [[0.29, 0.03, 0, 0, 0], [0.24, -0.15, 0.0, 0.32, 0.12], [0.05, -0.185, 0, 0.3, 0.2], [-0.15, -0.175, 0, 0.28, 0.22]].forEach(([x, z, , lift, roll], i) => {
    tray.piece();
    b.again(ring, { m: times(place(x, Y + (i ? 0.018 : 0), z, 0, 0, 0), place(0, 0, 0, 0, 0, i ? -0.18 - roll * 0.2 : 0), place(0, 0, 0, 0, i * 1.1, 0)) });
  });
}

// ---------------------------------------------------------------- peaches

const peachAt = (seed) => (phi, a) => {
  const c = cos(phi);
  const k = sin(phi);
  const d = ((((a + PI) % TAU) + TAU) % TAU) - PI;
  const cleft = exp(-((d / 0.2) ** 2)) * smooth(-0.95, -0.3, k);
  const x = c * (1 - 0.085 * cleft + 0.03 * noise(sin(a) + seed, k, cos(a)));
  return [x * 0.5, (0.93 * k - (k > 0 ? 0.3 * exp(-((x / 0.24) ** 2)) : -0.03 * exp(-((x / 0.2) ** 2)))) * 0.5];
};
export function peach(b, { m, r = 0.105, seed = 1, leafy = false }) {
  const [gold, blush, deep] = [ink('#d9a05a'), ink('#b5383c'), ink('#7c1a2a')];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, 2 * r));
  fruit(b, { m: mm, at: peachAt(seed), w: 58, h: 36, look: LOOKS.fuzz, shade: (v) => {
    const a = atan2(v.x, v.z);
    const sun = noise(sin(a + seed) * 0.9, v.y * 1.6 + seed, cos(a + seed) * 0.9) + 0.35 * v.y;
    const mottle = 0.3 * noise(v.x * 18, v.y * 9, v.z * 18 + seed) + 0.16 * noise(v.x * 45, v.y * 26, v.z * 45);
    const k = smooth(-0.35, 0.45, sun + mottle);
    v.color.copy(gold).lerp(blush, 0.9 * k).lerp(deep, 0.45 * smooth(0.25, 0.8, sun + mottle));
    v.color.lerp(deep, 0.3 * exp(-((a / 0.09) ** 2)) * smooth(-0.4, 0.1, v.y));
  } });
  b.tube([[0, 0.29, 0], [0.006, 0.36, 0], [0.012, 0.4, 0.004]], { r: 0.024, sides: 6, m: mm, look: LOOKS.wood, color: '#5a4224' });
  if (leafy) for (const [turn, up] of [[1.9, 0.35], [3.2, 0.2]]) leaf(b, { m: times(mm, place(0, 0.36, 0, 0, turn, up)), long: 0.95, wide: 0.27, bend: 0.55, wave: 0.35, seed: seed + turn, half: (t) => sin(PI * t ** 0.85) ** 0.9 * (1 - 0.15 * t), color: '#3d6f24', thick: 0.006 });
}
export function peaches(tray) {
  const { solid: b } = tray;
  const Y = basket(b, { w: 0.82, d: 0.66, h: 0.13, rows: 7, flare: 0.045, color: '#a87440' });
  // A cloth in it.
  b.surface({ u: b.n(60, 20), v: b.n(16, 6), closeU: true, poles: [false, true], at: (s, t) => {
    const a = s * TAU;
    const [c, k] = [cos(a), sin(a)];
    const f = 1 / (abs(c) ** 3.2 + abs(k) ** 3.2) ** (1 / 3.2);
    const w = 1 - t;
    const out = w * (1 + 0.07 * w * noise(c * 4, k * 4, 2));
    return [c * f * 0.37 * out, Y + 0.012 + 0.135 * smooth(0.72, 0.98, w) - 0.05 * smooth(0.95, 1, w) + 0.012 * noise(c * w * 4, k * w * 4, 7), k * f * 0.285 * out];
  }, flip: true, look: LOOKS.cloth, color: '#c9c0ae' });
  const R = 0.112;
  const y0 = Y + 0.018;
  const at = [[-0.2, 0.09, 1.9, 0.3], [0.02, 0.13, 3.4, -0.2], [0.225, 0.07, 4.6, 0.2], [-0.08, -0.1, 0.4, -0.35]];
  at.forEach(([x, z, turn, tip], i) => {
    tray.piece();
    peach(b, { m: place(x, y0 + R * 0.93, z, tip, turn, tip * 0.6), r: R, seed: i * 3.7 + 1, leafy: i === 1 || i === 2 });
  });
  tray.piece();
  halfPeach(b, place(0.145, y0 + R * 0.72, -0.125, -0.72, -0.35, 0.1), R);
}
// Half of one, its stone still in it.
function halfPeach(b, m, R) {
  const pts = Array.from({ length: 11 }, (_, i) => [R * sin((i / 10) * (PI / 2)), -R * 0.93 * cos((i / 10) * (PI / 2))]);
  b.turned(pts, { segs: 40, least: 20, m, look: LOOKS.fuzz, shade: (v) => v.color.copy(ink('#c9853f')).lerp(ink('#b5383c'), smooth(-0.3, 0.4, noise(v.x * 12, v.y * 12, v.z * 12))) });
  const [flesh, red, edge] = [ink('#dcae4c'), ink('#9b2430'), ink('#c0503c')];
  b.turned([[1, -0.002], [0.985, 0.0015], [0.94, 0.002], [0.8, 0.0015], [0.66, 0.001], [0.54, 0], [0.46, -0.004], [0.4, -0.012], [0, -0.014]].map(([k, y]) => [k * R, y]), { segs: 64, least: 24, m, look: { ...LOOKS.flesh, soft: 0.6 }, shade: (v) => {
    const a = atan2(v.x, v.z);
    const d = hypot(v.x, v.z) / R;
    const ray = noise(sin(a) * 9, 1, cos(a) * 9);
    v.color.copy(flesh).lerp(red, smooth(0.66 + 0.12 * ray, 0.42, d) * 0.9).lerp(edge, 0.7 * smooth(0.95, 0.99, d));
  } });
  const [bark, dark] = [ink('#7a4a28'), ink('#3c1f10')];
  b.ball({ r: [0.036, 0.024, 0.045], w: 34, h: 20, m: times(m, place(0, 0.002, 0, 0, 0.5, 0)), push: (o) => -0.004 * smooth(0.1, 0.7, noise(o.x * 90, o.y * 60, o.z * 48)), look: LOOKS.root, shade: (v) => v.color.copy(bark).lerp(dark, smooth(0, 0.6, noise(v.x * 90, v.y * 60, v.z * 48))) });
}

// --------------------------------------------------------------- cherries

export function cherries(tray) {
  const { solid: b, rng } = tray;
  const floor = bowl(b, { r: 0.3, h: 0.16, foot: 0.45, color: '#3d6a8c', inside: WHITE, band: '#a9b8bd', look: { ...LOOKS.china, grain: 0.1 } });
  const R = 0.044;
  const list = pile(fine(b) ? 34 : 26, (i, g) => R * (0.93 + 0.14 * g.next()), inRound(0.215), rng, { floor, sink: 0.95, tries: 20, mid: 0.3 });
  lots(list, 7, (lot) => {
    tray.piece();
    for (const [x, y, z, r] of lot) {
      const tip = [(rng.next() - 0.5) * 1.5, rng.next() * TAU, (rng.next() - 0.5) * 1.5];
      cherry(b, { m: times(place(x, y, z, ...tip), place(0, -r * 0.95, 0)), r, stalk: rng.next() < 0.62, tint: ['#8c0c1c', '#a01222', '#6f0a18'][Math.floor(rng.next() * 3)] });
    }
  });
}

// ----------------------------------------------------------------- lemons

export const LEMON = { color: '#e6c31c', deep: '#d0a50e', pith: '#ebe4c4', pulp: '#e4d268', juice: '#cdb23a' };
export function lemon(b, { m, r = 0.075, seed = 1 }) {
  const [c, d, g] = [ink(LEMON.color), ink(LEMON.deep), ink('#a8a62c')];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  fruit(b, {
    m: mm, w: 40, h: 34, look: LOOKS.peel,
    at: (phi, a) => {
      const x = cos(phi) * (1 + 0.045 * noise(sin(a) * 1.4 + seed, sin(phi) * 1.4, cos(a) * 1.4));
      const k = sin(phi);
      return [x * (1 - 0.12 * abs(k) ** 3), 1.22 * k + (k > 0 ? 0.26 * exp(-((x / 0.26) ** 2)) : -0.09 * exp(-((x / 0.2) ** 2)))];
    },
    shade: (v) => v.color.copy(c).lerp(d, clamp(0.2 + 0.6 * noise(v.x * 2 + seed, v.y * 2, v.z * 2))).lerp(g, 0.45 * smooth(1.2, 1.46, abs(v.y))),
  });
  b.ball({ r: [0.09, 0.05, 0.09], w: 8, h: 5, m: times(mm, place(0, -1.28, 0)), look: LOOKS.root, color: '#6a5a2c' });
}
export function lemons(tray) {
  const { solid: b } = tray;
  const blue = ink('#23508c');
  // A bowl painted blue, leaves round it.
  const floor = bowl(b, { r: 0.33, h: 0.15, foot: 0.42, color: WHITE, band: '#23508c', paint: (v, inner) => {
    if (inner) return;
    const a = atan2(v.x, v.z);
    const y = (v.y - 0.075) / 0.05;
    const f = ((a * 11) / TAU + 0.18 * y) % 1;
    const petal = abs(((f + 1) % 1) - 0.5) * 2.4;
    if (abs(y) < 1 && petal < sqrt(1 - y * y) * 0.75 + 0.05) v.color.lerp(blue, 0.85);
    if (abs(abs(y) - 1.15) < 0.09) v.color.lerp(blue, 0.8);
  } });
  const R = 0.083;
  const lie = (x, z, y, turn, tip, i) => lemon(b, { m: times(place(x, y, z, 0, turn, 0), place(0, 0, 0, 0, 0, PI / 2 + tip)), r: R, seed: i * 5 + 1 });
  tray.piece();
  lie(-0.12, 0.08, floor(-0.12, 0.12) + R * 0.95, 0.5, 0.15, 0);
  tray.piece();
  lie(0.12, 0.085, floor(0.1, 0.12) + R * 0.95, -0.6, -0.1, 1);
  tray.piece();
  lie(0.0, -0.09, floor(0, 0.1) + R * 0.98, 0.1, 0.12, 2);
  tray.piece();
  lie(0.02, 0.06, floor(0, 0) + R * 2.55, 1.2, 0.05, 3);
  tray.piece();
  halfCitrus(b, { m: place(0.195, floor(0.19, 0.08) + R * 1.02, -0.09, -0.7, -0.7, -0.15), r: R * 0.98, long: 1.25, color: LEMON.color, deep: LEMON.deep, n: 9, pith: LEMON.pith, pulp: LEMON.pulp, juice: LEMON.juice, seed: 4 });
  tray.piece();
  halfCitrus(b, { m: place(-0.2, floor(0.2, 0.08) + R * 1.0, -0.085, -0.62, 0.75, 0.1), r: R * 0.96, long: 1.25, color: LEMON.color, deep: LEMON.deep, n: 10, pith: LEMON.pith, pulp: LEMON.pulp, juice: LEMON.juice, seed: 8 });
  for (const [x, y, z, turn, up, s] of [[0.06, 0.27, 0.12, 0.7, 0.5, 1], [0.03, 0.27, 0.13, 2.4, 0.4, 2]]) leaf(b, { m: place(x, y, z, 0, turn, up), long: 0.13, wide: 0.055, seed: s, color: '#28591c', look: { ...LOOKS.leaf, rough: 0.4, coat: 0.5 } });
}

// ------------------------------------------------------------------ kiwis

const KIWI = { green: ink('#6f9a1f'), deep: ink('#3f6b12'), lime: ink('#a9bd4c'), core: ink('#dcd9ac'), skin: ink('#6b4c28'), pale: ink('#957044') };
const KIWI_FLESH = { ...LOOKS.flesh, rough: 0.34, coat: 0.35, soft: 0.6, grain: 0.18 };
const kiwiPip = (b) => stamp('kiwi pip', b.q, (s) => s.ball({ r: [0.0042, 0.0016, 0.0022], w: 6, h: 4, look: { ...LOOKS.skin, rough: 0.2 } }));
export function kiwiFace(b, m, R, seed) {
  b.turned([1, 0.985, 0.93, 0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3, 0.2, 0.1, 0].map((k, i) => [R * k, i ? 0.0012 * (1 - k) : -0.002]), { segs: 80, least: 32, m, look: KIWI_FLESH, shade: (v) => {
    const a = atan2(v.x, v.z);
    const d = hypot(v.x, v.z) / R;
    const ray = 0.5 + 0.5 * cos(a * 20 + 1.6 * noise(sin(a) * 3, seed, cos(a) * 3));
    v.color.copy(KIWI.green).lerp(KIWI.deep, 0.65 * smooth(0.72, 0.97, d) + 0.18 * noise(v.x * 60, seed, v.z * 60));
    v.color.lerp(KIWI.lime, 0.85 * ray ** 1.5 * smooth(0.72, 0.42, d) + 0.3 * smooth(0.5, 0.3, d));
    v.color.lerp(KIWI.core, smooth(0.31, 0.24, d + 0.02 * noise(sin(a) * 3, 2, cos(a) * 3)));
    if (d > 0.985) v.color.copy(KIWI.skin);
  } });
  const n = fine(b) ? 40 : 20;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU + 0.05 * noise(i, seed, 1);
    const d = R * (0.43 + 0.07 * noise(i * 2.1, seed, 3) + (i % 2) * 0.05);
    b.again(kiwiPip(b), { m: times(m, place(sin(a) * d, 0.0014, cos(a) * d, 0, a - PI / 2, 0, R / 0.078)), color: '#17110b' });
  }
}
const kiwiSkin = (seed) => (v) => v.color.copy(KIWI.skin).lerp(KIWI.pale, clamp(0.35 + 0.7 * noise(v.x * 90 + seed, v.y * 24, v.z * 90)));
const KIWI_FUZZ = { ...LOOKS.fuzz, grain: 0.75, soft: 0.25 };
export function kiwis(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.4, { lip: 0.026, color: '#4b5257', band: '#6b7277' });
  const R = 0.088;
  const whole = (x, z, turn, y = 0) => fruit(b, { m: times(place(x, Y + R * 0.95 + y, z, 0, turn, 0), place(0, 0, 0, 0, 0, PI / 2, R)), w: 36, h: 24, at: (phi, a) => [cos(phi) * (0.97 + 0.03 * cos(a * 2)), 1.26 * sin(phi)], push: fine(b) ? (o) => 0.012 * noise(o.x * 30, o.y * 14, o.z * 30) : null, look: KIWI_FUZZ, shade: kiwiSkin(turn) });
  const half = (m, seed) => {
    b.turned(Array.from({ length: 11 }, (_, i) => [R * sin((i / 10) * (PI / 2)), -R * 1.2 * cos((i / 10) * (PI / 2))]), { segs: 36, least: 18, m, look: KIWI_FUZZ, shade: kiwiSkin(seed) });
    kiwiFace(b, m, R, seed);
  };
  tray.piece();
  whole(0.115, 0.13, 0.5);
  tray.piece();
  whole(-0.12, 0.14, -0.4);
  tray.piece();
  half(place(0.19, Y + R * 1.02, -0.07, -0.75, -0.55, 0), 1);
  tray.piece();
  half(place(-0.19, Y + R * 1.05, -0.05, -0.6, 0.55, 0), 5);
  // Slices in front.
  [[0.075, -0.2, 0.25, 0.3], [-0.02, -0.2, 0.25, 0], [-0.11, -0.2, 0.0, 0]].forEach(([x, z, lean], i) => {
    if (i === 0) tray.piece();
    const m = place(x, Y + 0.004 + (2 - i) * 0.009, z, 0, 0.1, -lean * 0.5);
    b.turned([[0, 0], [R * 0.94, 0], [R * 0.97, 0.006], [R * 0.97, 0.011]], { segs: 34, least: 18, m, look: KIWI_FLESH, color: '#5c8a1c' });
    kiwiFace(b, times(m, place(0, 0.012, 0)), R * 0.965, i + 9);
  });
}

// ------------------------------------------------------------ blueberries

export const berry = (b) => stamp('blueberry', b.q, (s) => s.surface({
  u: s.n(15, 8), v: s.n(12, 6), closeU: true, poles: [true, true],
  at: (u, t) => {
    const a = u * TAU;
    const phi = (t - 0.5) * PI;
    const x = cos(phi);
    // Its crown: a ring of five points round a hollow.
    const k = sin(phi);
    const up = k > 0 ? 0.13 * exp(-(((x - 0.36) / 0.09) ** 2)) * (0.6 + 0.4 * cos(a * 5)) - 0.2 * exp(-((x / 0.27) ** 2)) : 0;
    return [sin(a) * x, 0.86 * k + up, cos(a) * x];
  },
  look: { ...LOOKS.skin, rough: 0.55, coat: 0.12, soft: 0.25 },
  shade: (v) => {
    const d = hypot(v.x, v.z);
    v.color.copy(ink('#2b3560')).lerp(ink('#6d7ba6'), smooth(-0.5, 0.6, noise(v.x * 1.6, v.y * 1.6, v.z * 1.6)) * 0.75).lerp(ink('#12142a'), v.y > 0.3 ? smooth(0.4, 0.2, d) : 0);
  },
}));
export function blueberries(tray) {
  const { solid: b, rng } = tray;
  const floor = bowl(b, { r: 0.27, h: 0.15, foot: 0.45, color: '#cfc6b4', look: { ...LOOKS.china, rough: 0.5, coat: 0.3, grain: 0.3, fine: 0.9 }, inside: '#d8d2c4' });
  const list = pile(fine(b) ? 120 : 84, (i, g) => (fine(b) ? 0.029 : 0.033) * (0.85 + 0.3 * g.next()), inRound(0.215), rng, { floor, sink: 0.94, tries: 12, mid: 0.35 });
  lots(list, 6, (lot, k) => {
    tray.piece();
    for (const [x, y, z, r] of lot) b.again(berry(b), { m: place(x, y, z, (rng.next() - 0.5) * 2.4, rng.next() * TAU, (rng.next() - 0.5) * 2.4, r) });
    if (k === 5) {
      const top = Math.max(...lot.map((p) => p[1]));
      for (const [turn, up] of [[0.3, 0.6], [2.5, 0.5], [4.4, 0.75]]) leaf(b, { m: place(0.02, top + 0.012, -0.02, 0, turn, up), long: 0.09, wide: 0.055, wave: 0.5, seed: turn, color: '#3b7a2a', veins: 6 });
    }
  });
}

// ---------------------------------------------------------------- mangoes

const mangoAt = (phi, a) => {
  const x = cos(phi);
  const k = sin(phi);
  // Flat from side to side, its nose off to one edge.
  return [x * (1 + 0.1 * k) * sqrt(1 / (cos(a) ** 2 / 0.66 + sin(a) ** 2)) , 1.28 * k];
};
function mango(b, { m, r, seed }) {
  const [gold, red, green] = [ink('#d9951c'), ink('#ac2a22'), ink('#6f7f2a')];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  b.surface({ u: b.n(46, 14), v: b.n(34, 10), closeU: true, poles: [true, true], m: mm, look: { ...LOOKS.skin, rough: 0.34, coat: 0.55 },
    at: (s, t) => { const a = s * TAU; const phi = (t - 0.5) * PI; const [x, y] = mangoAt(phi, a); return [sin(a) * x + 0.2 * sin(phi) ** 2 * Math.sign(phi) * (phi < 0 ? 1.1 : 0.45), y, cos(a) * x]; },
    shade: (v) => {
      const sun = noise(v.x * 0.9 + seed, v.y * 0.8, v.z * 0.9) + 0.3 * v.x + 0.22 * v.y;
      const mottle = 0.12 * noise(v.x * 14, v.y * 14, v.z * 14 + seed);
      v.color.copy(gold).lerp(red, 0.9 * smooth(0.02, 0.5, sun + mottle)).lerp(green, 0.7 * smooth(-0.1, -0.55, sun - mottle));
      v.color.lerp(ink('#dcb45c'), 0.6 * smooth(0.72, 0.8, noise(v.x * 26, v.y * 26, v.z * 26 + seed)));
    } });
  b.tube([[0.1, 1.24, 0], [0.12, 1.36, 0.01], [0.15, 1.44, 0.01]], { r: 0.06, sides: 6, m: mm, look: LOOKS.wood, color: '#4a3820' });
}
// A cheek of one, scored into dice and turned inside out.
export function mangoDice(b, m) {
  const [RX, RZ, H] = [0.175, 0.118, 0.06];
  const y = (x, z) => H * sqrt(max(0, 1 - (x / RX) ** 2 - (z / RZ) ** 2));
  const skin = ink('#c98a22');
  b.surface({ u: b.n(48, 18), v: b.n(8, 4), closeU: true, poles: [false, true], at: (s, t) => { const a = s * TAU; const k = cos((t * PI) / 2); return [sin(a) * RX * k, y(sin(a) * RX * k, cos(a) * RZ * k) - 0.004, cos(a) * RZ * k]; }, m, look: LOOKS.flesh, color: '#c9780e' });
  b.surface({ u: b.n(48, 18), v: b.n(5, 3), closeU: true, poles: [false, true], flip: true, at: (s, t) => { const a = s * TAU; const k = cos((t * PI) / 2); return [sin(a) * RX * 1.04 * k, (t === 0 ? 0.006 : -0.004), cos(a) * RZ * 1.04 * k]; }, m, look: LOOKS.skin, color: skin });
  const die = stamp('mango die', b.q, (s) => s.box(1, 1, 1, { r: 0.13, segs: 2, fill: 1, bend: (p) => { const k = 1 + 0.13 * p[1]; p[0] *= k; p[2] *= k; }, look: { ...LOOKS.flesh, soft: 0.6, rough: 0.2, coat: 0.85 } }));
  const [nx, nz] = [7, 5];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = ((i + 0.5) / nx - 0.5) * RX * 1.86;
      const z = ((j + 0.5) / nz - 0.5) * RZ * 1.84;
      const d = (x / RX) ** 2 + (z / RZ) ** 2;
      if (d > 0.93) continue;
      const n = [x / RX ** 2, max(0.02, y(x, z)) / H ** 2, z / RZ ** 2];
      const tall = 0.062 * (1 - 0.45 * d) * (1 + 0.1 * noise(i * 3, j * 3, 1));
      b.again(die, { m: times(m, standing(x, y(x, z), z, n, 0), place(0, tall * 0.42, 0, 0, 0, 0, 0.0415, tall, 0.0395)), color: blend('#dd8f12', '#e8b03a', 0.5 + 0.5 * noise(i * 2.3, j * 4.1, 5)) });
    }
  }
}
export function mangoes(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.44, { lip: 0.028, color: '#5d8a86', band: '#38605e' });
  const R = 0.108;
  const lie = (x, z, turn, seed) => mango(b, { m: times(place(x, Y + R * 0.8, z, 0, turn, 0), place(0, 0, 0, PI / 2, 0, 0), place(0, 0, 0, 0, 0, PI / 2)), r: R, seed });
  tray.piece();
  lie(0.09, 0.17, 0.5, 1);
  tray.piece();
  lie(-0.15, 0.1, -0.5, 6);
  tray.piece();
  mangoDice(b, place(0.14, Y + 0.02, -0.1, -0.16, 0.35, -0.05));
  tray.piece();
  mangoDice(b, place(-0.12, Y + 0.02, -0.19, -0.14, -0.2, 0.05, 0.92));
}

// ----------------------------------------------------------- dragon fruit

const DRAGON = { pink: ink('#bf1a5c'), hot: ink('#d8447c'), flesh: ink('#d9d4ce') };
function dragonScales(b, m, R, H, from, to, n) {
  for (let i = 0; i < n; i++) {
    const t = lerp(from, to, (i + 0.5) / n);
    const a = i * 2.39996;
    const phi = Math.asin(clamp(t * 2 - 1, -0.98, 0.98));
    const x = cos(phi) * R;
    const up = lerp(0.55, 1.35, smooth(-0.6, 1, sin(phi)));
    leaf(b, { m: times(m, place(sin(a) * x * 0.95, sin(phi) * H, cos(a) * x * 0.95, 0, a - PI / 2, up)), long: lerp(0.075, 0.115, t), wide: lerp(0.062, 0.03, t ** 2), fold: 0.35, bend: lerp(0.3, 0.9, t), rows: 8, cols: 6, half: (k) => (1 - k) ** 0.75, veins: 0.01, color: '#c02560', pale: '#c02560', back: '#b81d58', tip: '#8a9f3c', seed: i, thick: 0.004, look: { ...LOOKS.skin, rough: 0.4 } });
  }
}
export function dragonFruit(tray) {
  const { solid: b, rng } = tray;
  const Y = plate(b, 0.43, { lip: 0.022, color: '#2f3337', band: '#4a5055', look: { ...LOOKS.stone, rough: 0.6, coat: 0.2 } });
  const rest = heights(b, 0.03, Y);
  const [R, H] = [0.112, 0.142];
  const skin = (v) => v.color.copy(DRAGON.pink).lerp(DRAGON.hot, clamp(0.3 + 0.7 * noise(v.x * 14, v.y * 7, v.z * 14)));
  tray.piece();
  {
    const m = times(place(0.03, Y + R * 0.98, 0.15, 0, 0.35, 0), place(0, 0, 0, 0, 0, PI / 2 - 0.12));
    fruit(b, { m, w: 40, h: 26, at: (phi) => [cos(phi) * R, sin(phi) * H], look: { ...LOOKS.skin, rough: 0.36 }, shade: skin });
    const from = b.pos.length;
    dragonScales(b, m, R, H, 0.06, 0.98, some(b, 30, 16));
    settle(b, from, rest);
  }
  const seed = stamp('dragon seed', b.q, (s) => s.ball({ r: [0.0032, 0.0014, 0.0022], w: 6, h: 4, look: { ...LOOKS.skin, rough: 0.2 } }));
  for (const [i, m] of [place(-0.17, Y + 0.121, -0.08, -0.62, 0.5, 0.05), place(0.17, Y + 0.126, -0.11, -0.78, -0.4, -0.08)].entries()) {
    tray.piece();
    // Cut from end to end, its skin peeling back a little at the edge.
    b.surface({ u: b.n(44, 20), v: b.n(12, 6), closeU: true, poles: [true, false], at: (s, t) => { const a = s * TAU; const k = sin((t * PI) / 2); return [sin(a) * R * k, -R * cos((t * PI) / 2), cos(a) * H * k]; }, m, look: { ...LOOKS.skin, rough: 0.36 }, shade: skin });
    b.surface({ u: b.n(60, 24), v: b.n(9, 5), closeU: true, poles: [false, true], at: (s, t) => { const a = s * TAU; const k = 1 - t; return [sin(a) * R * k, 0.0012 * (k < 1 ? 1 : 0), cos(a) * H * k]; }, m, look: { ...LOOKS.flesh, rough: 0.24, soft: 0.6, grain: 0.1 }, shade: (v) => {
      const k = hypot(v.x / R, v.z / H);
      v.color.copy(DRAGON.flesh).lerp(DRAGON.hot, smooth(0.89, 0.95, k)).lerp(DRAGON.pink, smooth(0.95, 1, k));
    } });
    for (let j = 0; j < some(b, 230, 80); j++) {
      const a = rng.next() * TAU;
      const d = sqrt(rng.next()) * 0.87;
      b.again(seed, { m: times(m, place(sin(a) * d * R, 0.0014, cos(a) * d * H, 0, rng.next() * TAU, 0)), color: '#14100e' });
    }
    // Scales round the end of its skin.
    const from = b.pos.length;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * TAU + 0.4 + i;
      leaf(b, { m: times(m, place(sin(a) * R * 0.93, -0.03, cos(a) * H * 0.93, 0, a - PI / 2, 0.25)), long: 0.07, wide: 0.05, fold: 0.3, bend: -0.5, rows: 7, cols: 5, half: (k) => (1 - k) ** 0.75, veins: 0.01, color: '#b81d58', pale: '#b81d58', back: '#b81d58', tip: '#8a9f3c', seed: j, thick: 0.004, look: { ...LOOKS.skin, rough: 0.4 } });
    }
    settle(b, from, rest);
  }
}
