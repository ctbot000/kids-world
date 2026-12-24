// What the sweets are served on and decorated with: plates, cake stands,
// bowls and boards, and the sprinkles, cherries, strawberries, leaves and
// swirls of cream that more than one of them has on it. Each mixes itself
// into a Batter (batter.js), its foot at y = 0 unless told where.
import * as THREE from '../../../vendor/three.module.js';
import { Batter, blend, clamp, fbm, ink, lerp, LOOKS, noise, place, smooth, TAU, times } from './batter.js';

const CANDY_COLORS = ['#ef3f5d', '#ff9f2e', '#ffd935', '#55c558', '#3aa0ea', '#a35fd6', '#ff7db8', '#fffaf0'];

// A china plate, r across its rim, `lip` its height: a foot, a flat well and a
// rim that sweeps up to a rolled edge, with a band of colour round it.
export function plate(b, r = 0.42, { lip = 0.035, y = 0, color = '#d3cec6', band = null, look = LOOKS.china } = {}) {
  const well = r * 0.66;
  const pts = [
    [0, y + 0.004],
    [well * 0.86, y + 0.004],
    [well * 0.9, y],
    [well * 0.96, y],
    [well, y + 0.006],
    [lerp(well, r, 0.35), y + lip * 0.3],
    [lerp(well, r, 0.7), y + lip * 0.62],
    [r - 0.004, y + lip * 0.9],
    [r, y + lip * 0.96],
    [r + 0.001, y + lip],
    [r - 0.003, y + lip + 0.004],
    [r - 0.012, y + lip + 0.001],
    [lerp(well, r, 0.7), y + lip * 0.62 + 0.011],
    [lerp(well, r, 0.35), y + lip * 0.3 + 0.012],
    [well * 1.02, y + 0.0155],
    [well * 0.94, y + 0.013],
    // (More rings than its shape needs, for the shade of what is on it.)
    ...[0.86, 0.78, 0.7, 0.6, 0.5, 0.4, 0.28, 0.14, 0].map((k) => [well * k, y + 0.0125]),
  ];
  const c = ink(color);
  const paint = band && ink(band);
  b.turned(pts, {
    segs: 56,
    least: 38,
    look,
    color: c,
    shade: paint
      ? (v) => {
          const rr = Math.hypot(v.x, v.z);
          if (v.ny > 0 && rr > r - 0.016) v.color.lerp(paint, 0.95);
        }
      : null,
  });
  return y + 0.0125;
}

// A cake stand: a plate on a turned stem.
export function cakeStand(b, r = 0.36, { h = 0.2, color = '#d3cec6', band = null, look = LOOKS.china } = {}) {
  b.turned(
    [
      [0, 0],
      [r * 0.52, 0],
      [r * 0.545, 0.006],
      [r * 0.53, 0.016],
      [r * 0.4, 0.028],
      [r * 0.2, 0.05],
      [r * 0.13, 0.08],
      [r * 0.12, h * 0.42],
      [r * 0.17, h * 0.5],
      [r * 0.17, h * 0.56],
      [r * 0.12, h * 0.64],
      [r * 0.14, h * 0.8],
      [r * 0.3, h * 0.94],
      [r * 0.5, h],
    ],
    { segs: 44, least: 24, look, color },
  );
  const pts = [
    [r * 0.42, h - 0.004],
    [r * 0.94, h + 0.002],
    [r * 0.985, h - 0.014],
    [r, h - 0.016],
    [r * 1.005, h - 0.008],
    [r * 1.005, h + 0.012],
    [r * 0.995, h + 0.018],
    [r * 0.97, h + 0.017],
    [r * 0.94, h + 0.0125],
    ...[0.86, 0.78, 0.7, 0.6, 0.5, 0.4, 0.28, 0.14, 0].map((k) => [r * k, h + 0.0125]),
  ];
  const paint = band && ink(band);
  b.turned(pts, {
    segs: 56,
    least: 38,
    look,
    color,
    shade: paint
      ? (v) => {
          if (Math.hypot(v.x, v.z) > r * 0.975) v.color.lerp(paint, 0.95);
        }
      : null,
  });
  return h + 0.0125;
}

// A wooden board, w by d, its grain running along x.
export function board(b, w = 0.8, d = 0.56, { h = 0.03, color = '#b98552', dark = '#8a5a30', m, fill = [8, 2, 52] } = {}) {
  const pale = ink(color);
  const deep = ink(dark);
  b.box(w, h, d, {
    r: 0.01,
    segs: 2,
    fill,
    look: LOOKS.wood,
    m: m ?? place(0, h / 2, 0),
    shade: (v) => {
      // Rings of the tree it was cut from, sawn through lengthways.
      const deepIn = Math.hypot(v.z * 1.4 - 0.1 + 0.035 * noise(v.x * 1.7, 4, v.z * 2), v.y - 0.24);
      const ring = 0.5 + 0.5 * Math.sin(deepIn * 190 + 1.5 * noise(v.x * 1.2, 7, v.z * 3));
      const fibre = noise(v.x * 1.5, v.y * 70, v.z * 110);
      v.color.copy(pale).lerp(deep, clamp(0.12 + 0.5 * ring ** 3 + 0.2 * fibre));
    },
  });
  return h;
}

// ------------------------------------------------------------ decorations

const made = new Map();
// Something small made once at each fineness, in a Batter of its own.
export function stamp(name, q, build) {
  const key = `${name}|${q}`;
  let s = made.get(key);
  if (!s) {
    s = new Batter(q);
    build(s);
    made.set(key, s);
  }
  return s;
}

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3();
const Z = new THREE.Vector3();
const M = new THREE.Matrix4();
// Lying on a surface at p whose way out is n: its x along the surface, turned
// `spin` round n; sunk or lifted by `up`, sized s.
export function lying(p, n, spin, { up = 0, s = 1, sy = s, sz = s } = {}) {
  const N = new THREE.Vector3(...n).normalize();
  X.crossVectors(Math.abs(N.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP, N).normalize();
  Z.crossVectors(X, N);
  const c = Math.cos(spin);
  const k = Math.sin(spin);
  const x = new THREE.Vector3().addScaledVector(X, c).addScaledVector(Z, k);
  const z = new THREE.Vector3().crossVectors(x, N);
  return new THREE.Matrix4().makeBasis(x.multiplyScalar(s), N.clone().multiplyScalar(sy), z.multiplyScalar(sz)).setPosition(p[0] + N.x * up, p[1] + N.y * up, p[2] + N.z * up);
}

// A sprinkle: a little rod with round ends, along x.
export const sprinkle = (b) =>
  stamp('sprinkle', b.q, (s) => {
    const L = 0.0095;
    const r = 0.0031;
    s.tube([[-L, 0, 0], [L, 0, 0]], { r, sides: s.q > 0.7 ? 6 : 4, caps: s.q > 0.7 ? 2 : 1, look: LOOKS.candy });
  });

// A round one (a nonpareil).
export const pearl = (b) => stamp('pearl', b.q, (s) => s.ball({ r: 0.0042, w: 6, h: 4, look: LOOKS.candy }));

// A strawberry, its tip down along -y and its shoulders at the top, about as
// tall as 1: red to its paler shoulders, each seed in a dimple of its own,
// and (leaf) its green star of leaves on top. over: a Batter to mix a thin
// clear shell round it into.
export function strawberry(b, { m, leaf = true, seed = 1, coat = null, tint = '#d8182b', over = null }) {
  const red = ink(tint);
  const deep = blend(tint, '#7c0612', 0.45);
  const pale = ink('#f4b7a0');
  const look = coat ? { ...LOOKS.berry, ...coat } : LOOKS.berry;
  const shape = (t) => {
    // Up its side from the tip: out quickly, widest at three quarters.
    const y = t;
    const r = 0.42 * Math.pow(Math.sin(Math.min(1, y * 0.98 + 0.02) ** 0.72 * Math.PI), 0.62) * (0.78 + 0.32 * y);
    return [r, y - 0.55];
  };
  const wob = (a, t) => 1 + 0.05 * noise(Math.sin(a) * 1.4 + seed * 3, t * 2, Math.cos(a) * 1.4);
  const at = (s, t) => {
    const a = s * TAU;
    const [r, y] = shape(t);
    const w = r * wob(a, t);
    return [Math.sin(a) * w, y, Math.cos(a) * w];
  };
  // Seeds in rows round it, each row half a step on from the last.
  const ROWS = 9;
  const PER = 11;
  const near = (s, t) => {
    const row = Math.round(t * ROWS - 0.5);
    let best = 9;
    for (const j of [row - 1, row, row + 1]) {
      const tj = (j + 0.5) / ROWS;
      const [r] = shape(clamp(tj));
      const n = Math.max(4, Math.round((PER * r) / 0.42));
      const k = Math.round(s * n - (j % 2) * 0.5) + (j % 2) * 0.5;
      const ds = (s - k / n) * TAU * r;
      const dt = (t - tj) * 1.05;
      best = Math.min(best, Math.hypot(ds, dt * 0.8));
    }
    return best;
  };
  const fine = b.q > 0.7;
  b.surface({
    u: b.n(30, 10),
    v: b.n(22, 7),
    closeU: true,
    poles: [true, true],
    at,
    m,
    look,
    push: fine ? (o) => -0.022 * Math.exp(-((near(o.s, o.t) / 0.034) ** 2)) : null,
    shade: (v) => {
      v.color.copy(red).lerp(deep, 0.35 * (1 - v.t));
      v.color.lerp(pale, smooth(0.86, 1, v.t) * 0.85);
      if (fine) v.color.lerp(deep, 0.5 * Math.exp(-((near(v.s, v.t) / 0.05) ** 2)));
    },
  });
  if (fine) {
    // A seed: a little diamond, standing out of its dimple.
    const seedPos = [0, 0.024, 0, 0.011, 0, 0, 0, -0.02, 0, -0.011, 0, 0, 0, 0.002, 0.009];
    const seedNor = [0, 0.6, 0.8, 0.8, 0, 0.6, 0, -0.6, 0.8, -0.8, 0, 0.6, 0, 0, 1];
    const seedIdx = [4, 1, 0, 4, 2, 1, 4, 3, 2, 4, 0, 3];
    for (let j = 0; j < ROWS; j++) {
      const tj = (j + 0.5) / ROWS;
      const [r] = shape(tj);
      if (tj > 0.93) continue;
      const n = Math.max(4, Math.round((PER * r) / 0.42));
      for (let k = 0; k < n; k++) {
        const s = (k + (j % 2) * 0.5) / n;
        const p = at(s, tj);
        const p2 = at(s, tj + 0.02);
        const a = s * TAU;
        // Its way up the side, and out of it.
        const up = new THREE.Vector3(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]).normalize();
        const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
        const out = new THREE.Vector3().crossVectors(side, up);
        M.makeBasis(side, up, out).setPosition(p[0] - out.x * 0.008, p[1] - out.y * 0.008, p[2] - out.z * 0.008);
        b.mix({ pos: seedPos, nor: seedNor, idx: seedIdx, m: times(m, M), look: { ...LOOKS.candy, soft: 0.2 }, color: '#e9c26a' });
      }
    }
  }
  if (leaf) leaves(b, { m: times(m, place(0, 0.41, 0)), seed });
  over?.surface({ u: 22, v: 16, closeU: true, poles: [true, true], at, push: () => 0.028, m, look: LOOKS.glass });
}

// The green star of leaves on top of a strawberry, with its stalk.
export function leaves(b, { m, seed = 1, size = 1 }) {
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + 0.3 * noise(i * 3.1, seed, 0);
    const len = (0.3 + 0.07 * noise(i * 1.7, seed * 2, 4)) * size;
    // (Both sides of it: some stand up and show their backs.)
    for (const under of b.q > 0.7 ? [false, true] : [false]) {
      b.surface({
        u: 4,
        v: b.n(5, 3),
        flip: under,
        at: (s, t) => {
          const w = 0.1 * size * Math.sin(Math.min(1, t * 0.92 + 0.12) * Math.PI) ** 0.8 * (s * 2 - 1);
          return [t * len, 0.05 * Math.sin(t * 2.6) + 0.012 - 0.1 * t * t * (1 + 0.6 * noise(i * 2.3, seed, 9)) + 0.3 * Math.abs(w) - (under ? 0.006 : 0), w];
        },
        m: times(m, place(0, 0, 0, 0, a, 0)),
        look: LOOKS.leaf,
        shade: (v) => {
          v.color.copy(ink('#3f8a2c')).lerp(ink('#86bd52'), 0.45 * (1 - Math.abs(v.s * 2 - 1)) + 0.2 * v.t + (under ? 0.25 : 0));
        },
      });
    }
  }
  b.tube([[0, -0.02, 0], [0.01, 0.06, 0], [0.035, 0.14, 0.01]], { r: (t) => 0.022 * size * (1 - 0.25 * t), sides: 5, m, look: LOOKS.leaf, color: '#7fae52' });
}

// A cherry on its stalk, r round, sitting at y = 0.
export function cherry(b, { m, r = 0.034, stalk = true, tint = '#b80f22' }) {
  const c = ink(tint);
  const deep = blend(tint, '#3d0208', 0.6);
  b.ball({
    r: 1,
    w: 20,
    h: 14,
    m: times(m, place(0, r * 0.95, 0, 0, 0, 0, r, r * 0.96, r)),
    push: (o) => -0.24 * Math.exp(-((Math.hypot(o.x, o.z) / 0.3) ** 2)) * (o.y > 0 ? 1 : 0),
    look: { ...LOOKS.candy, soft: 0.62 },
    shade: (v) => v.color.copy(c).lerp(deep, 0.5 * smooth(0.6, 1, v.y) * (Math.hypot(v.x, v.z) < 0.35 ? 1 : 0.2)),
  });
  if (stalk) {
    const p = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      p.push([r * 0.9 * t * t, r * (1.55 + 2.7 * t), r * 0.35 * Math.sin(t * 2)]);
    }
    b.tube(p, { r: (t) => r * (0.052 + 0.05 * smooth(0.85, 1, t)), sides: 5, m, look: LOOKS.leaf, color: '#6b7a2c' });
  }
}

// Cream piped through a star tip: a rope with ridges, wound up into a swirl,
// `turns` round from radius r at its foot to a peak at height h.
export function swirl(b, { m, r = 0.08, h = 0.1, turns = 3, rope = 0.034, ridges = 6, color = '#f3e6d3', look = LOOKS.cream, twist = 2.2, shade = null, deep = 0.3 }) {
  const N = b.n(20 * turns, 12);
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * turns * TAU;
    const rr = r * (1 - t) ** 0.82;
    pts.push([Math.cos(a) * rr, rope * 0.72 + (h - rope) * t ** 1.02, Math.sin(a) * rr]);
  }
  // Up into a point at the end.
  pts.push([0, h + rope * 0.55, 0.002]);
  const c = ink(color);
  const thick = (t) => rope * (1 - 0.42 * t) * (t > 0.965 ? lerp(1, 0.12, (t - 0.965) / 0.035) : 1) * smooth(-0.02, 0.03, t);
  b.tube(pts, {
    r: (t, a) => thick(t) * (1 - deep * (0.5 - 0.5 * Math.cos(a * ridges)) ** 1.4),
    sides: b.q > 0.7 ? ridges * 4 : ridges * 2,
    twist,
    look,
    m,
    shade: (v) => {
      v.color.copy(c);
      shade?.(v);
    },
  });
}

// Something soft dropped in a heap (whipped cream, sauce): a low dome with a
// wavy edge, r across and h high.
export function dollop(b, { m, r = 0.1, h = 0.05, wavy = 0.14, lumps = 0.0, seed = 1, w = 40, rows = 14, look = LOOKS.cream, color = '#f3e6d3', shade = null }) {
  b.surface({
    u: b.n(w, 10),
    v: b.n(rows, 5),
    closeU: true,
    poles: [false, true],
    at: (s, t) => {
      const a = s * TAU;
      const edge = r * (1 + wavy * noise(Math.sin(a) * 1.3 + seed * 5, Math.cos(a) * 1.3, seed) + wavy * 0.5 * noise(Math.sin(a) * 3.1, Math.cos(a) * 3.1 + seed * 7, seed));
      const b1 = t * (Math.PI / 2);
      const rr = edge * Math.cos(b1) ** 0.72;
      return [Math.sin(a) * rr, h * Math.sin(b1) ** 0.85, Math.cos(a) * rr];
    },
    push: lumps ? (o) => lumps * fbm(o.x * 14 + seed, o.y * 14, o.z * 14, 2) : null,
    m,
    look,
    color,
    shade,
  });
}

// Dots, petals or bits strewn over a patch: n of `what`, each at spot(k, rng)
// → { p, n } (a point and the way out there), in one or another of the colours
// given, all of it put where m says.
export function strew(b, what, n, rng, spot, { m = null, colors = CANDY_COLORS, up = 0.002, s = 1 } = {}) {
  for (let k = 0; k < n; k++) {
    const at = spot(k, rng);
    if (!at) continue;
    const size = s * (0.85 + rng.next() * 0.3);
    const spun = lying(at.p, at.n, rng.next() * TAU, { up, s: size });
    b.again(what, { m: m ? times(m, spun) : spun, color: colors[Math.floor(rng.next() * colors.length)] });
  }
}
