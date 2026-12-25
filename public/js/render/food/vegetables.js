// The real vegetables (shared/food.js), fresh from the garden: bunches with
// their leaves on, crates and boards of them, some cut open. Each takes a tray
// to mix itself into (render/sweets/recipes.js Tray), a piece of it before each
// tray.piece().
import * as THREE from '../../../vendor/three.module.js';
import { board, plate, stamp } from '../sweets/tableware.js';
import { basket, Batter, bent, blend, bowl, citrus, clamp, crate, fine, fruit, heights, ink, inRound, leaf, lerp, LOOKS, lots, noise, pile, place, settle, smooth, some, stalk, standing, TAU, times } from './larder.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;

// Twine wound round a bunch of stalks at x, r thick, n times.
function twine(b, { x = 0, y = 0, r = 0.04, n = 4, m }) {
  const pts = [];
  const N = b.n(18 * n, 8 * n);
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * n * TAU;
    pts.push([x + 0.006 * (i / N) * n - 0.012, y + cos(a) * r, sin(a) * r]);
  }
  b.tube(pts, { r: 0.0036, sides: 5, twist: 20, m, look: LOOKS.cloth, color: '#a98a58' });
  for (const [dx, dz] of [[0.03, 0.05], [-0.035, 0.055]]) b.tube(bent([x, y + r, 0], [x + dx * 0.6, y + r + 0.03, dz * 0.4], [x + dx * 1.6, y + r * 0.6, dz], 6), { r: 0.0034, sides: 5, m, look: LOOKS.cloth, color: '#a98a58' });
}

// ---------------------------------------------------------------- carrots

// A feathery frond of carrot top along +x, 1 long: branches off a stem, and
// off each of them narrow little leaves, no two alike.
const frond = (b) => stamp('carrot frond', b.q, (s) => {
  const [dark, pale] = [ink('#2c661c'), ink('#5f9434')];
  const pos = [];
  const nor = [];
  const idx = [];
  // A leaflet from a point along (dx, dy, dz), both its faces.
  const blade = (p, d, long, wide) => {
    const l = hypot(...d) || 1;
    const [dx, dy, dz] = d.map((v) => (v / l) * long);
    const q = hypot(dx, dz) || 1;
    const [px, pz] = [(-dz / q) * wide, (dx / q) * wide];
    for (const up of [1, -1]) {
      const i = pos.length / 3;
      const y = p[1] + up * 0.0015;
      pos.push(p[0], y, p[2], p[0] + dx * 0.45 + px, y + dy * 0.45 + 0.008, p[2] + dz * 0.45 + pz, p[0] + dx, y + dy, p[2] + dz, p[0] + dx * 0.45 - px, y + dy * 0.45 + 0.008, p[2] + dz * 0.45 - pz);
      for (let k = 0; k < 4; k++) nor.push(px * 1.5 * up * (k === 1 ? 1 : k === 3 ? -1 : 0), up, pz * 1.5 * up * (k === 1 ? 1 : k === 3 ? -1 : 0));
      if (up > 0) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      else idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
    }
  };
  const spine = (t) => [t, 0.16 * t * (1 - t) - 0.1 * t * t + 0.02 * noise(t * 3, 1, 1), 0.05 * noise(t * 2, 4, 2)];
  s.tube(Array.from({ length: 7 }, (_, i) => spine(i / 6)), { r: (t) => 0.013 * (1 - 0.75 * t), sides: 4, look: LOOKS.leaf, color: '#6f9444' });
  const n = fine(s) ? 9 : 5;
  for (let i = 0; i < n; i++) {
    for (const side of [1, -1]) {
      const t = 0.12 + (0.84 * (i + (side > 0 ? 0 : 0.35))) / n;
      const long = (0.36 * sin(PI * (0.2 + 0.74 * t)) + 0.05) * (1 + 0.25 * noise(i * 2.3, side, 5));
      const from = spine(t);
      const way = [0.75 + 0.2 * noise(i, side * 2, 8), 0.28 * noise(i * 1.9, side, 3), side];
      const l = hypot(...way);
      const at = (k) => from.map((v, a) => v + (way[a] / l) * long * k - (a === 1 ? 0.07 * k * k : 0));
      s.tube([at(0), at(0.55), at(1)], { r: 0.005, sides: 3, open: true, look: LOOKS.leaf, color: '#6f9444' });
      const m = fine(s) ? 6 : 2;
      for (let j = 0; j < m; j++) {
        const k = (j + 0.7) / m;
        const size = (0.115 - 0.05 * k) * (fine(s) ? 1 : 2) * (1 + 0.3 * noise(i * 3, j * 2, side));
        const w = fine(s) ? 0.0125 : 0.034;
        for (const [turn, up] of [[0.95, 0.25], [-0.85, 0.2], [0.35, -0.1]].slice(0, fine(s) ? 3 : 2)) {
          const a = atan2(way[2], way[0]) + turn * (1 + 0.3 * noise(i, j, turn * 5));
          blade(at(k * 0.97), [cos(a), up * 0.6, sin(a)], size, w);
        }
      }
      blade(at(1), way, 0.08, 0.014);
    }
  }
  blade(spine(1), [1, -0.2, 0], 0.1, 0.016);
  s.mix({ pos, nor, idx, look: { ...LOOKS.leaf, rough: 0.7, coat: 0, soft: 0.4 }, shade: (v) => v.color.copy(dark).lerp(pale, clamp(0.3 + 0.7 * noise(v.x * 5, v.z * 7, 1) + 0.25 * v.x)) });
});

export function carrots(tray) {
  const { solid: b, rng } = tray;
  const [orange, deep, crease] = [ink('#d2620f'), ink('#a8420a'), ink('#7a3410')];
  const lie = [[0.04, -0.085, 0.09], [0.04, 0, -0.02], [0.04, 0.085, -0.1], [0.101, -0.045, 0.02], [0.101, 0.045, -0.05], [0.159, 0.0, 0.06]];
  // The tops of the i'th, where m has the end of it.
  const greens = (m, i) => {
    const n = 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + i;
      const spread = 0.22 * sin(a) + 0.12 * (rng.next() - 0.5);
      const up = 0.12 + 0.24 * abs(cos(a));
      const end = [-0.2 - 0.06 * rng.next(), 0.05 + 0.09 * up, spread * 0.22];
      stalk(b, bent([0.004, 0, 0.012 * sin(a)], [-0.1, 0.03 + 0.04 * up, 0.004 * sin(a)], end, 6), { r: 0.0062, r1: 0.0036, m, color: '#7d9a48' });
      b.again(frond(b), { m: times(m, place(...end, 0, PI - spread * 1.2, 0), place(0, 0, 0, (rng.next() - 0.5) * 1.6, 0, 0), place(0, 0, 0, 0, 0, -0.1 + 0.6 * up, 0.21 + 0.05 * rng.next())) });
    }
  };
  lie.forEach(([y, z, turn], i) => {
    tray.piece();
    const long = 0.385 + 0.045 * noise(i * 3, 1, 1);
    const wide = 0.041 * (1 + 0.07 * noise(i, 5, 2));
    const x0 = 0.045 + 0.02 * noise(i * 5, 2, 2);
    const m = place(x0, y, z * 0.92, 0, turn, -0.05 - (y - 0.04) * 0.55);
    const N = b.n(44, 16);
    const pts = Array.from({ length: N + 1 }, (_, k) => {
      const t = k / N;
      return [t * long, 0.012 * noise(t * 2, i, 1) * t, 0.03 * noise(t * 1.6, i * 3, 4) * t];
    });
    const R = (t) => wide * (0.93 * (1 - t) ** 0.42 * (1 - 0.35 * t) + 0.03) * smooth(-0.045, 0.02, t);
    b.tube(pts, { r: (t, a) => R(t) * (1 - 0.05 * smooth(0.45, 0.75, noise(t * 34, i * 3, cos(a) * 1.1 + sin(a) * 0.6))), sides: b.n(22, 8), round: 0.55, caps: 4, m, look: { ...LOOKS.root, rough: 0.48, coat: 0.2, soft: 0.35, grain: 0.16 }, shade: (v) => {
      const t = clamp(v.x / long);
      const line = smooth(0.45, 0.75, noise(t * 34, i * 3, cos(v.s * TAU) * 1.1 + sin(v.s * TAU) * 0.6));
      v.color.copy(orange).lerp(deep, clamp(0.25 + 0.5 * noise(v.x * 9, v.y * 30, v.z * 30 + i))).lerp(crease, 0.6 * line);
      v.color.lerp(ink('#5e6a26'), 0.6 * smooth(0.035, 0, t));
    } });
    // The thread of its root, and its tops.
    b.tube(bent(pts.at(-1), [long + 0.02, 0.004, 0.004], [long + 0.045, -0.006, -0.008], 4), { r: (t) => 0.0032 * (1 - 0.7 * t), sides: 4, m, look: LOOKS.root, color: '#a8601f' });
    greens(m, i);
  });
  const bind = new Batter(b.q);
  twine(bind, { x: -0.03, y: 0.085, r: 0.05 });
  b.again(bind, { m: place() });
  // All eaten, the ends of a few are left, with their tops.
  tray.only(0, 0, () => [[-0.09, 0.2], [0.02, -0.12], [0.11, -0.3]].forEach(([z, turn], i) => {
    const m = place(0.05 + 0.05 * (i % 2), 0.0385, z, 0, turn, -0.05);
    b.tube([[0, 0, 0], [0.012, 0, 0], [0.03, 0, 0], [0.046, 0.001, 0]], { r: (t) => 0.0375 - 0.0035 * t, sides: b.n(22, 9), round: 0.5, caps: 4, m, look: { ...LOOKS.root, rough: 0.48, coat: 0.2, soft: 0.35, grain: 0.16 }, shade: (v) => v.color.copy(orange).lerp(deep, clamp(0.25 + 0.5 * noise(v.x * 9, v.y * 30, v.z * 30 + i))).lerp(ink('#e08a34'), 0.8 * smooth(0.5, 0.8, v.nx)).lerp(ink('#5e6a26'), 0.6 * smooth(0.01, -0.01, v.x)) });
    greens(m, i * 2 + 1);
  }));
}

// --------------------------------------------------------------- tomatoes

export function tomato(b, { m, r = 0.09, seed = 1, red = '#b81a14', calyx = true, shade = null }) {
  const [c, deep, gold] = [ink(red), blend(red, '#5a0a08', 0.5), ink('#cf6a22')];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  fruit(b, { m: mm, w: 44, h: 28, look: { ...LOOKS.skin, rough: 0.16, coat: 1, soft: 0.42, grain: 0.03 }, at: (phi, a) => {
    const x = cos(phi) * (1 + 0.025 * cos(a * 5 + seed) * smooth(-0.2, 0.8, sin(phi)));
    return [x, 0.84 * sin(phi) - (phi > 0 ? 0.17 * exp(-((x / 0.24) ** 2)) : 0)];
  }, shade: (v) => {
    const d = hypot(v.x, v.z);
    v.color.copy(c).lerp(deep, 0.35 * smooth(0.2, -0.8, v.y)).lerp(gold, v.y > 0 ? 0.6 * smooth(0.42, 0.12, d + 0.08 * noise(v.x * 5 + seed, 1, v.z * 5)) : 0);
    shade?.(v);
  } });
  if (!calyx) return;
  for (let i = 0; i < 5; i++) leaf(b, { m: times(mm, place(0, 0.66, 0, 0, (i / 5) * TAU + seed, 0.16 + 0.25 * noise(i, seed, 1))), long: 0.62, wide: 0.17, fold: 0.5, bend: -0.75 + 0.9 * noise(i * 3, seed, 4), rows: 7, cols: 4, half: (t) => (1 - t) ** 0.7 * (0.55 + 0.45 * smooth(0, 0.2, t)), veins: 0.01, color: '#4c7a2c', pale: '#4c7a2c', back: '#6d9447', thick: 0.02, seed: i });
  b.tube(bent([0, 0.62, 0], [0, 0.85, 0], [0.05, 1.02, 0], 5), { r: 0.055, sides: 6, m: mm, look: LOOKS.leaf, color: '#5f8a38' });
}
export function tomatoes(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.43, { lip: 0.028, color: '#3d5148', band: '#22332b', look: { ...LOOKS.china, grain: 0.05 } });
  const R = 0.103;
  // Five of them still on their vine.
  const at = [[-0.2, 0.05, 0.3], [-0.055, 0.19, -0.3], [0.155, 0.17, 0.3], [0.03, 0.0, 0.2], [0.23, -0.02, -0.4]];
  const vine = [[-0.27, 0.235, 0.12], [-0.16, 0.232, 0.115], [-0.03, 0.222, 0.1], [0.1, 0.215, 0.085], [0.2, 0.2, 0.07], [0.27, 0.215, 0.09]];
  at.forEach(([x, z, tip], i) => {
    tray.piece();
    const m = place(x, Y + R * 0.82, z, 0.12 * tip, i * 1.3, tip * 0.4);
    tomato(b, { m, r: R * (1 + 0.05 * noise(i * 3, 1, 1)), seed: i * 2.3 + 1 });
    const from = new THREE.Vector3(0.05, 1.0, 0).multiplyScalar(R).applyMatrix4(m);
    const to = vine[[1, 2, 4, 3, 4][i]];
    stalk(b, bent([from.x, from.y, from.z], [(from.x + to[0]) / 2, from.y + 0.02, (from.z + to[2]) / 2], to, 5), { r: 0.0058, r1: 0.007, color: '#5f8a38' });
    if (i === 0) stalk(b, new THREE.CatmullRomCurve3(vine.map((p) => new THREE.Vector3(...p))).getPoints(b.n(24, 8)).map((p) => [p.x, p.y, p.z]), { r: 0.0098, r1: 0.0075, sides: 7, color: '#557f33' });
  });
  // And two halves of one in front.
  for (const [x, z, turn, back, seed] of [[-0.12, -0.2, 0.3, -0.5, 2], [0.09, -0.21, -0.35, -0.42, 7]]) {
    tray.piece();
    const r = R * 0.93;
    const m = place(x, Y + r * 0.72, z, back, turn, 0);
    b.turned(Array.from({ length: 10 }, (_, i) => [r * sin((i / 9) * (PI / 2)), -r * 0.8 * cos((i / 9) * (PI / 2))]), { segs: 40, least: 18, m, look: { ...LOOKS.skin, rough: 0.16, coat: 1, soft: 0.42 }, color: '#b81a14' });
    citrus(b, { m, r, n: 5, rind: '#b81a14', pith: '#cb4a34', pulp: '#a32a16', deep: '#b8661e', seed, core: 0.24 });
    const pip = stamp('tomato pip', b.q, (s) => s.ball({ r: [0.0055, 0.0022, 0.0038], w: 7, h: 4, look: { ...LOOKS.flesh, soft: 0.6 } }));
    for (let k = 0; k < 5; k++) for (let j = 0; j < 9; j++) {
      const a = ((k + 0.5 + (j % 3 - 1) * 0.24) / 5) * TAU + 0.05 * noise(k, j, seed);
      const d = r * (0.42 + 0.14 * Math.floor(j / 3) + 0.04 * noise(j, k * 3, seed));
      b.again(pip, { m: times(m, place(sin(a) * d, 0.0026, cos(a) * d, 0, a + 1.57, 0)), color: '#d9b265' });
    }
  }
}

// --------------------------------------------------------------- broccoli

// A floret: its buds packed into a dome R across on a branching stalk, its
// foot at the origin, h high.
function floret(b, { m, R = 0.07, h = 0.12, seed = 1, n = 9 }) {
  const [dark, mid, tip, stem] = [ink('#2a4a1d'), ink('#456e2a'), ink('#6d9040'), ink('#93ab5c')];
  const bud = stamp('broccoli bud', b.q, (s) => s.ball({ r: 1, w: 5, h: 3, least: [5, 3], look: { ...LOOKS.leaf, rough: 0.75, coat: 0, soft: 0.2 } }));
  b.tube(bent([0, -0.004, 0], [0.004, h * 0.4, 0], [0, h * 0.6, 0], 4), { r: (t) => R * lerp(0.3, 0.38, t), sides: b.n(9, 6), m, look: LOOKS.root, color: '#93ab5c' });
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.4) / n) * 0.86;
    const q = sqrt(max(0, 1 - y * y));
    const a = i * 2.39996 + seed;
    const c = [sin(a) * q * R * 0.68, h * 0.62 + y * R * 0.52, cos(a) * q * R * 0.68];
    const r = R * 0.43 * (1 + 0.14 * noise(i * 3, seed, 1));
    b.tube([[0, h * 0.42, 0], [c[0] * 0.55, h * 0.52, c[2] * 0.55], c], { r: R * 0.13, sides: 5, m, look: LOOKS.root, shade: (v) => v.color.copy(stem) });
    b.ball({ r, w: fine(b) ? 12 : 20, h: fine(b) ? 8 : 14, m: times(m, place(...c)), push: (o) => r * (fine(b) ? 0.05 : 0.16) * noise((o.x / r) * 4, (o.y / r) * 4 + seed, (o.z / r) * 4 + i), look: { ...LOOKS.leaf, rough: 0.85, coat: 0, grain: 1, fine: 0.85 }, color: fine(b) ? dark : mid });
    const buds = fine(b) ? 19 : 0;
    for (let k = 0; k < buds; k++) {
      const u = 1 - ((k + 0.5) / buds) * 1.2;
      const w = sqrt(max(0, 1 - u * u));
      const g = k * 2.39996 + i;
      const d = r * (1.0 + 0.08 * noise(k * 1.7, i, seed));
      const s = r * 0.25 * (1 + 0.25 * noise(k, i * 3, seed));
      b.again(bud, { m: times(m, place(c[0] + sin(g) * w * d, c[1] + u * d, c[2] + cos(g) * w * d, 0, 0, 0, s)), color: mid.clone().lerp(k % 3 ? dark : tip, clamp(0.25 + 0.4 * noise(k * 0.9, i, 3))) });
    }
  }
}
export function broccoli(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.84, 0.62, { h: 0.03, color: '#a8794a', dark: '#6f4526' });
  // A whole head, standing on its thick stalk.
  const head = place(-0.03, Y, 0.09, 0.05, 0.4, -0.04);
  const cuts = [[0, 7], [7, 14], [14, 20]];
  const N = 20;
  const tops = Array.from({ length: N }, (_, i) => {
    const y = 1 - ((i + 0.35) / N) * 0.92;
    const q = sqrt(max(0, 1 - y * y));
    const a = i * 2.39996;
    return [sin(a) * q, y, cos(a) * q];
  }).reverse();
  cuts.forEach(([from, to], k) => {
    tray.piece();
    if (k === 0) {
      b.tube([[0, 0.002, 0], [0.002, 0.06, 0.002], [0, 0.13, 0]], { r: (t, a) => lerp(0.058, 0.066, t) * (1 + 0.07 * cos(a * 5 + 1)), sides: b.n(22, 10), round: 0.12, m: head, look: LOOKS.root, shade: (v) => v.color.copy(ink('#8aa455')).lerp(ink('#c3cf94'), smooth(0.02, 0.0, v.y) * 0.9 + 0.2 * noise(v.x * 30, v.y * 12, v.z * 30)) });
      // Small leaves on the stalk.
      for (const [a, up] of [[0.6, 0.9], [2.9, 0.75], [4.8, 1.0]]) leaf(b, { m: times(head, place(sin(a) * 0.055, 0.045, cos(a) * 0.055, 0, a - PI / 2, up)), long: 0.13, wide: 0.05, wave: 0.6, bend: 0.9, seed: a, color: '#557c3a', pale: '#a3ba74', back: '#7c9c5a' });
    }
    for (const [x, y, z] of tops.slice(from, to)) {
      const base = [x * 0.055, 0.11 + y * 0.02, z * 0.055];
      floret(b, { m: times(head, standing(...base, [x * 1.15, y + 0.25, z * 1.15], x * 9)), R: 0.074, h: 0.135 + 0.03 * y, seed: x * 9 + z * 5, n: fine(b) ? 6 : 3 });
    }
  });
  // Florets cut off it.
  [[0.27, -0.1, 1.2, 0.5], [0.15, -0.21, -0.9, 2.2], [-0.25, -0.2, 1.1, 4]].forEach(([x, z, tip, turn], i) => {
    tray.piece();
    floret(b, { m: times(place(x, Y + 0.05, z, 0, turn, 0), place(0, 0, 0, tip, 0, 0), place(0, -0.06, 0)), R: 0.082, h: 0.15, seed: i * 4 + 2, n: fine(b) ? 10 : 6 });
  });
}

// ------------------------------------------------------------------- corn

// A cob along +x from its stalk, bare, or with its husk folded down.
function cob(b, { m, long = 0.4, R = 0.05, seed = 1, husk = true, silk = true }) {
  const ROWS = 16;
  const PER = 36;
  const [gold, pale, deep] = [ink('#dca41a'), ink('#e8cf72'), ink('#a9700c')];
  const wide = (t) => R * (0.94 + 0.08 * sin(t * PI * 0.8)) * (1 - 0.62 * smooth(0.74, 1.02, t) ** 1.6) * smooth(-0.03, 0.03, t);
  const cell = (s, t) => {
    const a = s * ROWS + 0.12 * noise(t * 5, seed, Math.round(s * ROWS));
    const y = t * PER + (Math.floor(a) % 2) * 0.5 + 0.25 * noise(t * 7, Math.floor(a) * 1.3, seed);
    return [((a % 1) + 1) % 1, ((y % 1) + 1) % 1, Math.floor(a), Math.floor(y)];
  };
  const [u, v] = [b.n(ROWS * 5, 32), b.n(PER * 4, 30)];
  b.surface({ u, v, closeU: true, poles: [false, false], at: (s, t) => { const w = wide(t); return [t * long, sin(s * TAU) * w, cos(s * TAU) * w]; },
    push: (o) => {
      const [i, j] = cell(o.s, o.t);
      return R * (0.17 * (1 - (2 * i - 1) ** 4) ** 0.6 * (1 - (2 * j - 1) ** 4) ** 0.6 - 0.07);
    },
    flip: true, m, look: { ...LOOKS.skin, rough: 0.2, coat: 0.85, soft: 0.6, grain: 0.02 },
    shade: (o) => {
      const [i, j, r, k] = cell(o.s, o.t);
      const edge = max(abs(2 * i - 1), abs(2 * j - 1));
      v3.copy(gold).lerp(pale, clamp(0.4 + 0.7 * noise(r * 1.7, k * 1.3, seed)));
      o.color.copy(v3).lerp(deep, 0.8 * smooth(0.72, 0.98, edge));
    } });
  b.tube([[-0.05, 0, 0], [0.004, 0, 0]], { r: R * 0.42, sides: 9, round: 0.2, m, look: LOOKS.root, color: '#a5b06a' });
  if (silk) for (let i = 0; i < some(b, 26, 9); i++) {
    const a = i * 2.4;
    const d = 0.012 * sqrt((i % 7) / 7);
    b.tube(bent([long * 0.985, sin(a) * d, cos(a) * d], [long + 0.04, sin(a) * 0.012 + 0.01, cos(a) * 0.02], [long + 0.055 + 0.02 * noise(i, seed, 1), -0.035 + 0.03 * noise(i, 1, seed), cos(a) * 0.05], 5), { r: 0.0012, sides: 3, open: true, m, look: LOOKS.leaf, color: i % 3 ? '#b98d42' : '#7a4a22' });
  }
  if (!husk) return;
  // Husks peeled down off it, and a few still round its foot.
  const [g, light] = ['#7f9f45', '#c3cd8c'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + seed;
    const down = i % 3 === 0;
    const len = down ? 0.3 : 0.26 + 0.05 * noise(i, seed, 2);
    for (const under of [false, true]) {
      b.surface({ u: b.n(10, 5), v: b.n(16, 6), flip: !under, m, look: { ...LOOKS.leaf, rough: 0.6, soft: 0.5 },
        at: (s, t) => {
          const k = (s * 2 - 1) * sin(PI * min(1, 0.22 + t * 0.78)) ** 0.7;
          const spread = 0.62 * k * (1 - 0.35 * t);
          const out = R * (1.1 + 0.05 * i / 9) + (down ? 0.02 : 0.055) * smooth(0.25, 1, t) ** 1.5 + 0.006 * noise(k * 3, t * 4, i) + (under ? -0.0016 : 0);
          return [-0.035 + t * len * (down ? 0.95 : 0.86), sin(a + spread) * out * smooth(-0.25, 0.2, t), cos(a + spread) * out * smooth(-0.25, 0.2, t)];
        },
        shade: (o) => {
          const rib = 0.5 + 0.5 * cos((o.s * 2 - 1) * 46);
          o.color.copy(ink(g)).lerp(ink(light), clamp((under ? 0.75 : 0.25) + 0.3 * rib + 0.25 * (1 - o.t) + 0.2 * noise(o.x * 12, i, 3)));
        } });
    }
  }
}
const v3 = new THREE.Color();
export function cornCobs(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.92, 0.6, { h: 0.03, color: '#9c6d42', dark: '#633d20' });
  const from = b.pos.length;
  tray.piece();
  cob(b, { m: place(-0.2, Y + 0.068, 0.16, 0, 0.1, 0.02), long: 0.46, R: 0.056, seed: 1 });
  settle(b, from, () => Y + 0.0006);
  tray.piece();
  cob(b, { m: place(-0.22, Y + 0.068, -0.02, 0.3, -0.06, 0.02), long: 0.46, R: 0.055, seed: 4 });
  settle(b, from, () => Y + 0.0006);
  tray.piece();
  cob(b, { m: place(-0.17, Y + 0.056, -0.195, 0.6, -0.12, 0), long: 0.43, R: 0.052, seed: 8, husk: false, silk: false });
}

// --------------------------------------------------------------- potatoes

function potato(b, { m, r = 0.08, seed = 1, color = '#b08a54', deep = '#8c6638' }) {
  const [c, d, dirt, eye] = [ink(color), ink(deep), ink('#4d3620'), ink('#5f3f22')];
  const eyes = Array.from({ length: 7 }, (_, i) => { const y = 0.8 * noise(i * 5.1, seed, 2); const a = i * 2.39996 + seed; const q = sqrt(1 - y * y); return [sin(a) * q, y, cos(a) * q]; });
  const near = (x, y, z) => { const l = hypot(x, y, z) || 1; let best = 9; for (const e of eyes) best = min(best, hypot(x / l - e[0], (y / l - e[1]) * 1.9, z / l - e[2])); return best; };
  const long = 1.34 + 0.22 * noise(seed, 9, 1);
  fruit(b, { m: times(m, place(0, 0, 0, 0, 0, 0, r)), w: 40, h: 28, at: (phi) => [cos(phi), long * sin(phi)], push: (o) => 0.1 * noise(o.x * 0.7 + seed, o.y * 0.7, o.z * 0.7) + 0.012 * noise(o.x * 3, o.y * 3 + seed, o.z * 3) - 0.055 * exp(-((near(o.x, o.y / long, o.z) / 0.13) ** 2)), look: { ...LOOKS.root, rough: 0.66, coat: 0.06, grain: 0.2, fine: 0.75 }, shade: (v) => {
    v.color.copy(c).lerp(d, clamp(0.22 + 0.4 * noise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6) + 0.25 * noise(v.x * 7, v.y * 7, v.z * 7 + seed))).lerp(dirt, 0.3 * smooth(0.35, 0.75, noise(v.x * 1.7, v.y * 1.7 + seed, v.z * 1.7)));
    v.color.lerp(eye, 0.7 * exp(-((near(v.x, v.y / long, v.z) / 0.1) ** 2)));
  } });
}
export function potatoes(tray) {
  const { solid: b, rng } = tray;
  const Y = crate(b, { w: 0.84, d: 0.64, h: 0.2 });
  const R = 0.086;
  const spot = (g) => [(g.next() - 0.5) * 0.6, (g.next() - 0.5) * 0.4];
  const list = pile(17, (i, g) => R * (0.88 + 0.24 * g.next()), spot, rng, { floor: () => Y, sink: 0.96, tries: 40, mid: 0.12 });
  lots(list, 8, (lot) => {
    tray.piece();
    for (const [x, y, z, r] of lot) potato(b, { m: times(place(x, y, z, 0, rng.next() * TAU, 0), place(0, 0, 0, 0, 0, PI / 2 + (rng.next() - 0.5) * 0.7)), r: r * 0.93, seed: rng.next() * 60, color: rng.next() < 0.35 ? '#bb9660' : '#ab8450' });
  });
}

// ----------------------------------------------------------------- onions

function onion(b, { m, r = 0.1, seed = 1, color = '#b0702a', deep = '#7a4216', pale = '#cc9a55' }) {
  const [c, d, p] = [ink(color), ink(deep), ink(pale)];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  fruit(b, { m: mm, w: 60, h: 36, at: (phi, a) => {
    const x = cos(phi) * (1 + 0.02 * noise(sin(a) * 1.5 + seed, 1, cos(a) * 1.5));
    const k = sin(phi);
    return [x, 0.88 * k + (k > 0 ? 0.5 * exp(-((x / 0.17) ** 2)) + 0.1 * exp(-((x / 0.42) ** 2)) : -0.08 * exp(-((x / 0.2) ** 2)))];
  }, push: (o) => 0.004 * noise(atan2(o.x, o.z) * 14, seed, 1), look: { ...LOOKS.skin, rough: 0.34, coat: 0.5, soft: 0.2, grain: 0.05 }, shade: (v) => {
    const a = atan2(v.x, v.z);
    const [ax, az] = [sin(a), cos(a)];
    // Fine lines from root to neck, and where a skin has flaked off.
    const line = noise(ax * 15 + seed, v.y * 0.35, az * 15);
    const flake = smooth(0.3, 0.36, noise(ax * 1.4 + seed * 2, v.y * 1.1, az * 1.4));
    v.color.copy(c).lerp(d, clamp(0.25 + 0.9 * line)).lerp(p, 0.55 * flake).lerp(d, 0.7 * smooth(0.92, 1.2, v.y));
  } });
  // The dry end of its neck, and its roots.
  for (let i = 0; i < 6; i++) leaf(b, { m: times(mm, place(0, 1.28, 0, 0, (i / 6) * TAU + seed, 1.15)), long: 0.3, wide: 0.14, bend: 0.3, wave: 0.9, rows: 5, cols: 4, half: (t) => (1 - t) ** 0.5, veins: 0.01, color: deep, pale: deep, back: color, look: LOOKS.paper, seed: i, thick: 0.01 });
  for (let i = 0; i < some(b, 14, 6); i++) { const a = i * 2.4; b.tube([[sin(a) * 0.07, -0.93, cos(a) * 0.07], [sin(a) * 0.15, -1.0, cos(a) * 0.15], [sin(a) * 0.2, -0.98 - 0.03 * (i % 3), cos(a) * 0.2]], { r: 0.012, sides: 3, open: true, m: mm, look: LOOKS.root, color: '#b59a6a' }); }
}
// A head of garlic, its cloves showing through their paper.
export function garlic(b, { m, r = 0.06, seed = 1 }) {
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  const [w, line, purple] = [ink('#d8d0c2'), ink('#a99d8b'), ink('#a07f8c')];
  const lobe = (a) => abs(cos(a * 4.5 + seed));
  fruit(b, { m: mm, w: 64, h: 30, at: (phi, a) => {
    const k = sin(phi);
    const x = cos(phi) * (0.9 + 0.13 * lobe(a) ** 0.7 * smooth(-1, -0.3, k) * smooth(1, 0.35, k));
    return [x, 0.78 * k + (k > 0 ? 0.75 * exp(-((x / 0.17) ** 2)) + 0.18 * exp(-((x / 0.4) ** 2)) : 0)];
  }, look: { ...LOOKS.paper, rough: 0.55, coat: 0.15, soft: 0.5 }, shade: (v) => {
    const a = atan2(v.x, v.z);
    v.color.copy(w).lerp(line, clamp(0.12 + 0.6 * smooth(0.35, 0.05, lobe(a)) + 0.3 * noise(sin(a) * 18, v.y * 0.6, cos(a) * 18 + seed))).lerp(purple, 0.3 * smooth(0.1, 0.6, noise(sin(a) * 3 + seed, v.y * 1.5, cos(a) * 3)));
  } });
  b.tube([[0, 1.45, 0], [0.02, 1.75, 0.01], [0.05, 1.95, 0.02]], { r: 0.1, sides: 7, round: 0.2, m: mm, look: LOOKS.paper, color: '#c2b59c' });
}
export function onions(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.9, 0.62, { h: 0.03, color: '#b48c5f', dark: '#80572f' });
  const R = 0.112;
  tray.piece();
  onion(b, { m: place(-0.2, Y + R * 0.9, 0.12, 0.1, 0.4, 0.06), r: R, seed: 1 });
  tray.piece();
  onion(b, { m: place(0.03, Y + R * 0.9, 0.155, -0.1, 2.2, -0.12), r: R * 0.97, seed: 5, color: '#a8662a' });
  tray.piece();
  onion(b, { m: times(place(0.255, Y + R * 0.92, 0.1, 0, -0.5, 0), place(0, 0, 0, 0, 0, 1.0)), r: R * 0.98, seed: 9, color: '#5f1c38', deep: '#35091d', pale: '#8f4a66' });
  // Half a red one, ring within ring.
  tray.piece();
  {
    const r = 0.104;
    const m = place(0.13, Y + r * 0.74, -0.125, -0.72, -0.25, 0);
    b.turned(Array.from({ length: 10 }, (_, i) => [r * sin((i / 9) * (PI / 2)), -r * 0.86 * cos((i / 9) * (PI / 2))]), { segs: 48, least: 20, m, look: { ...LOOKS.skin, rough: 0.3 }, shade: (v) => v.color.copy(ink('#5f1c38')).lerp(ink('#35091d'), clamp(0.3 + 0.8 * noise(atan2(v.x, v.z) * 9, 1, 1))) });
    const N = 7;
    const rows = [[1, -0.002]];
    for (let i = 0; i < N; i++) { const k = 1 - i / N; rows.push([k - 0.006, 0.0002], [k - 0.03, 0.0022], [k - 0.075, 0.0026], [k - 0.12, 0.0014]); }
    rows.push([0, 0.001]);
    const [white, violet, edge] = [ink('#d6c9cc'), ink('#8c3a62'), ink('#551733')];
    b.turned(rows.map(([k, y]) => [max(0, k) * r, y]), { segs: 72, least: 26, m, ripple: (a, t) => 0.02 * noise(sin(a) * 1.5, t * 2, cos(a) * 1.5), look: { ...LOOKS.flesh, soft: 0.6, grain: 0.06 }, shade: (v) => {
      const k = v.t * N * 4 / (N * 4 + 1);
      const f = k - Math.floor(k / 4) * 4;
      v.color.copy(white).lerp(violet, 0.75 * smooth(1.2, 0.2, f) + 0.12).lerp(edge, 0.85 * smooth(0.98, 1, hypot(v.x, v.z) / r));
    } });
  }
  tray.piece();
  garlic(b, { m: place(-0.09, Y + 0.052, -0.14, 0.1, 0.5, 0.1), r: 0.068, seed: 2 });
  tray.piece();
  garlic(b, { m: times(place(-0.29, Y + 0.056, -0.12, 0, 0.9, 0), place(0, 0, 0, 0, 0, -1.05)), r: 0.066, seed: 6 });
  // Two cloves off it.
  for (const [x, z, turn] of [[-0.18, -0.235, 0.6], [-0.05, -0.25, -0.5]]) b.surface({ u: b.n(16, 8), v: b.n(12, 6), closeU: true, poles: [true, true], at: (s, t) => { const a = s * TAU; const y = t * 2 - 1; const q = sqrt(max(0, 1 - y * y)) * (0.75 - 0.3 * y); return [y * 0.043 + 0.004 * cos(a) * q, 0.026 * q * sin(a) + 0.014 * (y * y), 0.03 * q * cos(a)]; }, flip: true, m: place(x, Y + 0.019, z, 0, turn, 0), look: { ...LOOKS.skin, rough: 0.35, coat: 0.4, soft: 0.5 }, shade: (v) => v.color.copy(ink('#d9cdb2')).lerp(ink('#b08d86'), 0.5 * smooth(0.6, 1, abs(v.t * 2 - 1))) });
}

// -------------------------------------------------------------- cucumbers

const CUKE = { dark: ink('#1f4a1c'), mid: ink('#39692a'), pale: ink('#8dab52'), flesh: ink('#cdd9a4'), wet: ink('#b9cb86') };
function cucumber(b, { m, from = 0, to = 0.52, R = 0.045, seed = 1, cutAt = null }) {
  const N = b.n(34, 14);
  const long = 0.52;
  const pts = Array.from({ length: N + 1 }, (_, i) => { const t = lerp(from, to, i / N) / long; return [t * long, 0, 0.05 * sin(t * PI) * noise(seed, 2, 2)]; });
  const wide = (x) => { const t = x / long; return R * (1 - 0.32 * smooth(0.16, 0, t) - 0.25 * smooth(0.86, 1, t)); };
  b.tube(pts, { r: (t, a) => wide(lerp(from, to, t)) * (1 + 0.018 * cos(a * 9)), sides: b.n(30, 12), caps: 5, round: 0.75, m, look: { ...LOOKS.skin, rough: 0.34, coat: 0.45, soft: 0.3 }, shade: (v) => {
    const t = v.x / long;
    const stripe = smooth(0.1, 0.9, cos(v.s * TAU * 9)) * smooth(0.25, 0.95, t + 0.2 * noise(v.s * 20, 1, seed));
    v.color.copy(CUKE.dark).lerp(CUKE.mid, clamp(0.35 + 0.6 * noise(v.x * 14, v.y * 30, v.z * 30 + seed))).lerp(CUKE.pale, 0.75 * stripe + 0.35 * smooth(0.95, 1, t));
  } });
  const wart = stamp('wart', b.q, (s) => s.ball({ r: 1, w: 6, h: 4, look: { ...LOOKS.skin, rough: 0.4 } }));
  for (let i = 0; i < some(b, 58, 22); i++) {
    const x = lerp(from + 0.03, to - 0.03, ((i * 0.7548 + 0.1 * noise(i * 3.7, seed, 1)) % 1 + 1) % 1);
    const a = i * 2.39996;
    const w = wide(x);
    b.again(wart, { m: times(m, place(x, sin(a) * w, cos(a) * w + 0.05 * sin((x / long) * PI) * noise(seed, 2, 2), 0, 0, 0, 0.0036)), color: i % 3 ? '#5f8a3c' : '#86a552' });
  }
  if (cutAt !== null) return;
  b.tube([[-0.012, 0, 0], [-0.028, 0.004, 0]], { r: 0.009, sides: 6, m, look: LOOKS.root, color: '#7f8f4c' });
}
// A round cut through one, its face up.
export function cucumberSlice(b, { m, r = 0.043, h = 0.007, seed = 1 }) {
  const face = (v) => {
    const d = hypot(v.x, v.z) / r;
    const a = atan2(v.x, v.z);
    const three = 0.5 + 0.5 * cos(a * 3 + seed);
    v.color.copy(CUKE.flesh).lerp(CUKE.wet, 0.8 * smooth(0.62, 0.45, d)).lerp(CUKE.pale, 0.55 * smooth(0.84, 0.93, d)).lerp(CUKE.flesh, 0.7 * smooth(0.2, 0.0, d) + 0.4 * (1 - three) * smooth(0.6, 0.4, d)).lerp(CUKE.dark, smooth(0.94, 0.985, d));
  };
  b.turned([[0, 0], [r * 0.5, 0], [r * 0.9, 0], [r, 0.001], [r, h - 0.001], [r * 0.985, h], [r * 0.93, h], [r * 0.84, h], [r * 0.62, h], [r * 0.5, h - 0.0006], [r * 0.3, h - 0.0006], [0, h]], { segs: 30, least: 14, m, look: { ...LOOKS.flesh, rough: 0.2, soft: 0.6, grain: 0.06 }, shade: face });
  if (!fine(b)) return;
  const pip = stamp('cuke pip', b.q, (s) => s.ball({ r: [0.0046, 0.0011, 0.002], w: 6, h: 4, look: { ...LOOKS.flesh, soft: 0.6 } }));
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU + seed; b.again(pip, { m: times(m, place(sin(a) * r * 0.42, h, cos(a) * r * 0.42, 0, a - PI / 2, 0)), color: '#dfe0b4' }); }
}
export function cucumbers(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.9, 0.6, { h: 0.03, color: '#c19a68', dark: '#8a6134' });
  const R = 0.05;
  tray.piece();
  cucumber(b, { m: place(-0.28, Y + R, 0.19, 0.3, 0.05, 0), R, seed: 1 });
  tray.piece();
  cucumber(b, { m: place(0.27, Y + R, 0.06, 0.9, PI + 0.1, 0), R: R * 0.96, seed: 5 });
  // One half cut up, its slices fallen in a row.
  tray.piece();
  {
    const m = place(-0.36, Y + R, -0.12, 0.2, 0.04, 0);
    cucumber(b, { m, R, seed: 8, from: 0.012, to: 0.27, cutAt: 0.27 });
    cucumberSlice(b, { m: times(m, place(0.2745, 0, 0.05 * sin((0.27 / 0.52) * PI) * noise(8, 2, 2), 0, 0, -PI / 2)), r: R * 0.985, h: 0.016, seed: 2 });
  }
  for (let k = 0; k < 3; k++) {
    tray.piece();
    for (let j = 0; j < 3; j++) {
      const i = k * 3 + j;
      const lean = lerp(-1.25, -0.35, min(1, i / 6)) * (i < 7 ? 1 : 0.4);
      cucumberSlice(b, { m: times(place(-0.02 + i * 0.038, Y + 0.004 + R * 0.93 * abs(sin(lean)), -0.125 - 0.012 * i + 0.012 * noise(i, 2, 1), 0, 0.12 * noise(i * 2, 1, 1), 0), place(0, 0, 0, 0, 0, lean)), r: R * 0.97, seed: i });
    }
  }
}

// -------------------------------------------------------------- eggplants

export function eggplants(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.88, 0.62, { h: 0.03, color: '#a5764a', dark: '#6c4326' });
  const [black, violet, blush] = [ink('#1b0c25'), ink('#3a1746'), ink('#6d3a6a')];
  const one = (m, long, R, seed) => {
    // Along +x from its cap, fuller towards its end.
    const N = b.n(40, 16);
    const bend = 0.05 * noise(seed, 1, 1) + 0.03;
    const mid = (t) => [t * long, 0, bend * sin(t * PI)];
    const wide = (t) => R * (0.5 + 0.5 * smooth(0.02, 0.72, t)) * sqrt(max(0, 1 - max(0, (t - 0.66) / 0.34) ** 2.3)) * (1 - 0.18 * smooth(0.08, 0, t));
    b.tube(Array.from({ length: N + 1 }, (_, i) => mid(i / N)), { r: (t) => max(0.001, wide(t)), sides: b.n(36, 12), caps: 2, round: 0.3, m, look: { ...LOOKS.skin, rough: 0.12, coat: 1, soft: 0.1, grain: 0.02 }, shade: (v) => {
      const t = v.x / long;
      v.color.copy(black).lerp(violet, clamp(0.35 + 0.5 * noise(v.x * 5, v.y * 10, v.z * 10 + seed))).lerp(blush, 0.75 * smooth(0.14, 0.05, t + 0.03 * noise(v.s * 18, 1, seed)));
    } });
    // Its green cap, five points of it lying down along it, and its stalk.
    const points = (a) => 0.055 + 0.1 * smooth(0.25, 1, abs(cos(a * 2.5 + seed))) * (long / 0.4);
    b.surface({ u: b.n(60, 20), v: b.n(10, 5), closeU: true, m, flip: true, look: { ...LOOKS.leaf, rough: 0.6, coat: 0.1 }, at: (s, t) => {
      const a = s * TAU;
      const x = t * points(a);
      const w = wide(x / long) + 0.0035 * sqrt(max(0, 1 - t ** 6)) + 0.002;
      const c = mid(x / long);
      return [c[0] - 0.006 * (1 - t), c[1] + sin(a) * lerp(0.013, w, smooth(0, 0.3, t) ** 0.7), c[2] + cos(a) * lerp(0.013, w, smooth(0, 0.3, t) ** 0.7)];
    }, shade: (v) => v.color.copy(ink('#4a6b30')).lerp(ink('#7d8f4c'), clamp(0.3 + 0.6 * noise(v.x * 40, v.y * 40, v.z * 40) + 0.3 * smooth(0.9, 1, v.t))) });
    b.tube(bent([0.004, 0, 0.0], [-0.03, 0.004, 0], [-0.075, 0.018, 0.012], 6), { r: (t, a) => (0.0145 + 0.004 * smooth(0.7, 1, t)) * (1 + 0.08 * cos(a * 5)), sides: b.n(12, 6), round: 0.25, m, look: LOOKS.root, color: '#5f7a3a' });
  };
  tray.piece();
  one(place(-0.17, Y + 0.082, 0.15, 0, 0.18, 0), 0.42, 0.086, 1);
  tray.piece();
  one(place(0.2, Y + 0.08, 0.0, 0, PI + 0.24, 0), 0.41, 0.084, 4);
  tray.piece();
  one(place(-0.2, Y + 0.074, -0.185, 0, -0.1, 0), 0.4, 0.078, 9);
}

// ----------------------------------------------------------- bell peppers

function pepper(b, { m, r = 0.105, color, deep, pale, seed = 1, lobes = 4 }) {
  const [c, d, p] = [ink(color), ink(deep), ink(pale)];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  const fold = (a) => abs(sin(a * (lobes / 2) + seed)) ** 0.55;
  fruit(b, { m: mm, w: 72, h: 40, at: (phi, a) => {
    const k = sin(phi);
    const f = fold(a);
    const w = cos(phi) ** 0.62;
    const x = w * (0.86 + 0.17 * f * (0.45 + 0.55 * smooth(-0.2, 0.9, abs(k)))) * (1 - 0.14 * smooth(0.2, -1, k)) * (1 + 0.04 * noise(sin(a) + seed, k * 2, cos(a)));
    const y = 1.06 * k + 0.1 * (f - 0.6) * smooth(0.2, 1, abs(k)) * Math.sign(k) - Math.sign(k) * (k > 0 ? 0.42 : 0.3) * exp(-((x / 0.42) ** 2));
    return [x, y];
  }, look: { ...LOOKS.skin, rough: 0.12, coat: 1, soft: 0.35, grain: 0.02 }, shade: (v) => {
    const a = atan2(v.x, v.z);
    v.color.copy(c).lerp(d, 0.55 * smooth(0.55, 0.1, fold(a)) + 0.3 * smooth(0.3, 0.0, hypot(v.x, v.z)) + 0.12 * noise(v.x * 3, v.y * 3, v.z * 3 + seed)).lerp(p, 0.16 * smooth(0.2, 0.7, noise(v.x * 1.6 + seed, v.y * 1.2, v.z * 1.6)));
  } });
  const top = 0.66;
  b.turned([[0.26, top + 0.01], [0.24, top + 0.06], [0.14, top + 0.09], [0.1, top + 0.14]], { segs: 20, m: mm, ripple: (a) => 0.14 * cos(a * lobes * 1.5), look: { ...LOOKS.leaf, coat: 0.4 }, color: '#54782c' });
  b.tube(bent([0, top + 0.05, 0], [0, top + 0.38, 0], [0.13, top + 0.62, 0.05], 7), { r: (t, a) => (0.1 + 0.05 * smooth(0.6, 1, t)) * (1 + 0.1 * cos(a * 5)), sides: b.n(15, 8), round: 0.25, m: mm, look: { ...LOOKS.leaf, coat: 0.4 }, shade: (v) => v.color.copy(ink('#557a2d')).lerp(ink('#9fae62'), 0.7 * smooth(0.95, 1, v.t)) });
}
export function bellPeppers(tray) {
  const { solid: b } = tray;
  const Y = plate(b, 0.43, { lip: 0.026, color: '#cfc8ba', band: '#8a8272', look: { ...LOOKS.china, rough: 0.45, coat: 0.4, grain: 0.25, fine: 0.95 } });
  const R = 0.135;
  tray.piece();
  pepper(b, { m: place(-0.16, Y + R * 0.93, 0.1, 0.04, 0.3, 0.07), r: R, color: '#b5161a', deep: '#6d070b', pale: '#d8492f', seed: 1 });
  tray.piece();
  pepper(b, { m: place(0.155, Y + R * 0.93, 0.12, -0.05, 1.2, -0.06), r: R * 0.98, color: '#dca30f', deep: '#ab6d06', pale: '#ecc84a', seed: 2.4 });
  tray.piece();
  pepper(b, { m: times(place(0.03, Y + R * 0.82, -0.155, 0, 0.5, 0), place(0, 0, 0, 0, 0, 1.36)), r: R * 0.94, color: '#2f6b1c', deep: '#143a0e', pale: '#6a9a35', seed: 4.1, lobes: 3 });
}

// ---------------------------------------------------------------- cabbage

export function cabbage(tray) {
  const { solid: b } = tray;
  const Y = board(b, 0.92, 0.64, { h: 0.03, color: '#ab7d4e', dark: '#734a28' });
  const [green, pale, white] = [ink('#7f9f45'), ink('#b4c57c'), ink('#d8dcb4')];
  // Veins spreading from the foot of a leaf (0, 0) to its edge.
  const veins = (k, t) => {
    const mid = exp(-((k / (0.075 * (1.25 - t))) ** 2));
    const side = (((t * 6.5 - abs(k) * 2.6) % 1) + 1) % 1;
    return clamp(mid + 0.65 * exp(-(((side - 0.5) / 0.11) ** 2)) * smooth(0.05, 0.2, abs(k)) * (1 - 0.6 * abs(k)));
  };
  // A leaf lying round a ball r across, from its foot up over its top.
  const wrap = (m, { r, a, wide = 1.05, from = -1.35, to = 1.2, open = 0, seed = 1, deep = 0 }) => {
    for (const under of [false, true]) b.surface({ u: b.n(30, 10), v: b.n(26, 9), flip: under, m, at: (s, t) => {
      const k = s * 2 - 1;
      const edge = sin(PI * min(1, 0.16 + 0.72 * t)) ** 0.55;
      const phi = lerp(from, to, t);
      const out = r + open * smooth(0.35, 1, t) ** 1.6 + 0.004 * veins(k, t) + (0.004 + 0.02 * open / 0.1) * noise(k * 4 + seed, t * 5, seed) * smooth(0.5, 1, max(abs(k), t)) + 0.022 * smooth(0.82, 1, abs(k)) * (0.4 + open * 6) - (under ? 0.0024 : 0);
      const g = a + (k * wide * edge) / max(0.32, cos(phi * 0.8));
      return [sin(g) * cos(phi) * out, sin(phi) * out * 0.93, cos(g) * cos(phi) * out];
    }, look: { ...LOOKS.leaf, rough: 0.42, coat: 0.3, soft: 0.45, grain: 0.14 }, shade: (v) => {
      const k = v.s * 2 - 1;
      v.color.copy(green).lerp(ink('#4d7730'), deep).lerp(pale, clamp(0.35 + 0.35 * noise(v.x * 9, v.y * 9, v.z * 9 + seed) - 0.3 * v.t * deep)).lerp(white, 0.85 * veins(k, v.t) + 0.35 * smooth(0.25, 0, v.t));
    } });
  };
  const R = 0.185;
  const head = place(-0.13, Y + R * 0.9, 0.09, 0.1, 0.3, 0.08);
  tray.piece();
  b.ball({ r: [R * 0.97, R * 0.9, R * 0.97], w: 30, h: 20, m: head, look: LOOKS.leaf, color: '#a3b96a' });
  for (let i = 0; i < 4; i++) wrap(head, { r: R * (0.985 + i * 0.006), a: i * 1.75, seed: i * 3, to: 1.45, wide: 1.15 });
  tray.piece();
  for (let i = 0; i < 3; i++) wrap(head, { r: R * (1.022 + i * 0.012), a: i * 2.1 + 0.9, seed: i * 3 + 20, to: i === 1 ? 0.75 : 1.1, open: i === 1 ? 0.04 : 0.004, deep: 0.35 });
  // Half of another, its leaves packed one in another.
  tray.piece();
  const r = 0.165;
  const m = place(0.215, Y + r * 0.72, -0.08, -0.62, -0.42, 0);
  b.surface({ u: b.n(60, 24), v: b.n(12, 6), closeU: true, poles: [true, false], at: (s, t) => { const a = s * TAU; const k = sin((t * PI) / 2); return [sin(a) * r * k, -r * 0.86 * cos((t * PI) / 2), cos(a) * r * 0.95 * k]; }, m, look: { ...LOOKS.leaf, rough: 0.42, coat: 0.3 }, shade: (v) => v.color.copy(green).lerp(pale, clamp(0.35 + 0.6 * noise(v.x * 11, v.y * 11, v.z * 11))).lerp(white, 0.6 * smooth(0.6, 0.9, abs(cos(atan2(v.x, v.z) * 7 + 2 * v.y / r)))) });
  // Leaf inside leaf round its heart, each crumpled where it had to fold.
  const layers = (x, z) => {
    const [u, w] = [x / r, z / (r * 0.95)];
    const d = hypot(u, w);
    const a = atan2(u, w);
    const warp = 0.1 * noise(sin(a) * 1.7, d * 1.8, cos(a) * 1.7) + 0.05 * sin(a * 5 + 4 * noise(d * 2, 1, 1)) * d + 0.035 * noise(u * 6, 8, w * 6);
    return [d, (d + warp) * 8.5 + 0.12 * a];
  };
  const rib = (l) => { const f = ((l % 1) + 1) % 1; return exp(-(((f - 0.5) / 0.15) ** 2)); };
  b.surface({ u: b.n(150, 40), v: b.n(56, 16), closeU: true, poles: [false, true], at: (s, t) => {
    const a = s * TAU;
    const k = 1 - t;
    const [x, z] = [sin(a) * r * k, cos(a) * r * 0.95 * k];
    return [x, k > 0.99 ? -0.001 : 0.002 - 0.0035 * rib(layers(x, z)[1]), z];
  }, m, look: { ...LOOKS.flesh, rough: 0.34, coat: 0.3, soft: 0.5, grain: 0.05 }, shade: (v) => {
    const [d, l] = layers(v.x, v.z);
    v.color.copy(white).lerp(ink('#c6cf8c'), 0.55 * smooth(0.25, 0.95, d)).lerp(ink('#6f8c3a'), rib(l) * (0.55 + 0.35 * smooth(0.4, 1, d))).lerp(green, 0.8 * smooth(0.955, 0.99, d));
    // Its core, up from the stalk (at the foot of the cut).
    const [cx, cz] = [abs(v.x) / r, v.z / r];
    const core = smooth(0.17, 0.1, cx + 0.1 * smooth(-0.6, 0.1, -cz)) * smooth(0.02, 0.14, cz + 0.25);
    v.color.lerp(ink('#d9d8b6'), 0.9 * core * smooth(1, 0.94, d));
  } });
  // A leaf come off it.
  tray.piece();
  leaf(b, { m: place(-0.02, Y + 0.012, -0.2, 0, PI - 0.2, 0.1), long: 0.33, wide: 0.24, fold: 0.18, bend: -0.1, wave: 0.3, rows: 24, cols: 20, half: (t) => sin(PI * min(1, 0.08 + 0.84 * t)) ** 0.6, color: '#7f9f45', pale: '#d4dbac', back: '#a7bb74', veins: 6, seed: 4 });
}

// -------------------------------------------------------------- mushrooms

export function mushroom(b, { m, r = 0.06, seed = 1, brown = false }) {
  const [cap, deep, gill, foot] = brown ? [ink('#8a6240'), ink('#5c3a22'), ink('#4b3020'), ink('#c9b89c')] : [ink('#d3c8b4'), ink('#a99878'), ink('#7a5a46'), ink('#d0c5b0')];
  const mm = times(m, place(0, 0, 0, 0, 0, 0, r));
  b.turned([[0.36, -0.12], [0.5, -0.04], [0.74, 0.0], [0.86, -0.07], [0.95, -0.06], [1.0, 0.03], [0.985, 0.18], [0.92, 0.36], [0.8, 0.52], [0.62, 0.66], [0.4, 0.755], [0.2, 0.795], [0, 0.805]], { segs: 34, least: 14, m: mm, ripple: (a) => 0.035 * noise(sin(a) * 1.4 + seed, 1, cos(a) * 1.4), look: { ...LOOKS.fuzz, rough: 0.7, coat: 0.06, soft: 0.45, grain: 0.14, fine: 0.7 }, shade: (v) => {
    if (v.t < 0.2) v.color.copy(gill).lerp(deep, 0.5 + 0.5 * cos(atan2(v.x, v.z) * 40));
    else v.color.copy(cap).lerp(deep, clamp(0.1 + 0.6 * smooth(0.25, 0.8, noise(v.x * 3.2 + seed, v.y * 3, v.z * 3.2)) + 0.4 * smooth(0.12, -0.05, v.y)));
  } });
  b.turned([[0, -0.78], [0.24, -0.78], [0.3, -0.72], [0.31, -0.6], [0.28, -0.35], [0.29, -0.1], [0.36, 0.0]], { segs: 18, least: 9, m: mm, look: { ...LOOKS.fuzz, rough: 0.75, grain: 0.18 }, shade: (v) => v.color.copy(foot).lerp(deep, clamp(0.1 + 0.5 * smooth(-0.7, -0.78, v.y) + 0.3 * noise(v.x * 8, v.y * 2, v.z * 8))) });
}
export function mushrooms(tray) {
  const { solid: b, rng } = tray;
  const Y = basket(b, { w: 0.72, d: 0.72, h: 0.13, rows: 7, round: 2, flare: 0.05, color: '#b98f58', dark: '#75502a' });
  const R = 0.088;
  const list = pile(16, (i, g) => R * (0.82 + 0.34 * g.next()), inRound(0.235), rng, { floor: () => Y - 0.02, sink: 0.8, tries: 60, mid: 0.12 });
  lots(list, 8, (lot) => {
    tray.piece();
    for (const [x, y, z, r] of lot) mushroom(b, { m: place(x, y - r * 0.05, z, (rng.next() - 0.5) * 1.3 - 0.2, rng.next() * TAU, (rng.next() - 0.5) * 1.5), r: r * 0.96, seed: rng.next() * 40, brown: rng.next() < 0.45 });
  });
}

// ------------------------------------------------------------------- peas

const PEA = { green: ink('#5f9426'), pale: ink('#94b84c'), pod: ink('#4d8226'), inside: ink('#a9c46a') };
const pea = (b) => stamp('pea', b.q, (s) => s.ball({ r: 1, w: 12, h: 8, push: (o) => 0.03 * noise(o.x * 1.6, o.y * 1.6, o.z * 1.6), look: { ...LOOKS.skin, rough: 0.28, coat: 0.6, soft: 0.45, grain: 0.03 }, shade: (v) => v.color.copy(PEA.green).lerp(PEA.pale, clamp(0.35 + 0.5 * v.y)) }));
// A pod along +x, its middle at the origin, open at the top or shut.
function pod(b, { m, long = 0.27, open = true, seed = 1, n = 8 }) {
  const wide = 0.027;
  const shape = (t) => sin(PI * clamp(t * 0.98 + 0.01)) ** 0.55;
  const spine = (t) => [(t - 0.5) * long, 0.018 * (2 * t - 1) ** 2, 0.03 * sin(t * PI) * noise(seed, 1, 1)];
  const gap = open ? 1.05 : 0.02;
  for (const inner of open ? [false, true] : [false]) b.surface({ u: b.n(20, 8), v: b.n(34, 12), flip: !inner, m, at: (s, t) => {
    const w = shape(t);
    const o = gap * w;
    // Round underneath from one lip to the other.
    const a = PI / 2 + o * 0.5 + s * (TAU - o);
    const bulge = open ? 0 : 0.0035 * cos((t - 0.5) * n * TAU * 0.92) * smooth(0.05, 0.2, t) * smooth(0.95, 0.8, t);
    const k = w * wide * (inner ? 0.9 : 1) + bulge;
    const c = spine(t);
    return [c[0], c[1] + sin(a) * k * (open ? 1 : 1.12), c[2] + cos(a) * k * (open ? 1.05 + 0.25 * w : 0.72)];
  }, look: { ...LOOKS.skin, rough: 0.38, coat: 0.45, soft: 0.4, grain: 0.08 }, shade: (v) => v.color.copy(inner ? PEA.inside : PEA.pod).lerp(PEA.pale, clamp(0.25 + 0.5 * noise(v.x * 30, v.y * 50, v.z * 50 + seed) + 0.5 * smooth(0.08, 0, min(v.s, 1 - v.s)))) });
  if (open) for (let i = 0; i < n; i++) {
    const t = 0.13 + (0.74 * (i + 0.5)) / n;
    const c = spine(t);
    const r = 0.0165 * (0.72 + 0.36 * sin(PI * t) ** 0.7);
    b.again(pea(b), { m: times(m, place(c[0], c[1] - 0.001, c[2], i, i * 2, 0, r)) });
  }
  // Its little cap and stalk, and the point at its other end.
  const [e, f] = [spine(0), spine(1)];
  for (let i = 0; i < 4; i++) leaf(b, { m: times(m, place(e[0] + 0.004, e[1], e[2], (i / 4) * TAU, 0, 0.25)), long: 0.022, wide: 0.012, bend: -0.2, rows: 4, cols: 3, half: (t) => (1 - t) ** 0.6, veins: 0.01, color: '#3f6f22', thick: 0.001 });
  stalk(b, bent(e, [e[0] - 0.02, e[1] + 0.004, e[2]], [e[0] - 0.038, e[1] + 0.02, e[2] + 0.006], 4), { r: 0.0032, m, color: '#5f8f38' });
  stalk(b, bent(f, [f[0] + 0.008, f[1] + 0.004, f[2]], [f[0] + 0.014, f[1] + 0.013, f[2]], 3), { r: 0.0024, r1: 0.001, m, color: '#5f8f38' });
}
export function peaPods(tray) {
  const { solid: b, rng } = tray;
  const Y = board(b, 0.88, 0.64, { h: 0.028, color: '#c4a06c', dark: '#8f6838' });
  const at = place(0.1, Y, 0.08);
  const floor = bowl(b, { m: at, r: 0.215, h: 0.115, foot: 0.45, color: '#7e98a0', inside: '#cfcabf', band: '#5f7982' });
  const list = pile(fine(b) ? 110 : 74, (i, g) => (fine(b) ? 0.0215 : 0.025) * (0.9 + 0.2 * g.next()), inRound(0.168), rng, { floor, sink: 0.95, tries: 10, mid: 0.35 });
  lots(list, 4, (lot) => {
    tray.piece();
    for (const [x, y, z, r] of lot) b.again(pea(b), { m: times(at, place(x, y, z, rng.next() * 3, rng.next() * 6, 0, r)) });
  });
  const set = [[-0.27, 0.16, 1.15, true, 0], [-0.19, -0.03, 1.4, false, 0], [-0.3, -0.13, 0.6, true, 0], [-0.03, -0.22, 0.08, true, 0], [0.26, -0.21, -0.3, false, 0]];
  set.forEach(([x, z, turn, open, up], i) => {
    if (i < 4) tray.piece();
    pod(b, { m: place(x, Y + (open ? 0.03 : 0.025) + up, z, 0, turn, 0), open, seed: i * 3 + 1, long: 0.27 + 0.02 * noise(i, 4, 4) });
  });
  for (const [x, z] of [[0.09, -0.15], [0.14, -0.27], [-0.12, -0.12], [0.33, -0.11]]) b.again(pea(b), { m: place(x, Y + 0.0195, z, x * 30, z * 40, 0, 0.02) });
}

// --------------------------------------------------------------- radishes

export function radishes(tray) {
  const { solid: b, rng } = tray;
  const Y = plate(b, 0.44, { lip: 0.024, color: '#d2ccc0', band: '#54707c' });
  const [red, deep, white] = [ink('#b01638'), ink('#6f0a24'), ink('#d9cfc8')];
  const rest = heights(b, 0.03, Y);
  const at = [[0.17, 0.055, 0.12, 0.35], [0.2, 0.055, -0.02, 0], [0.16, 0.055, -0.15, -0.35], [0.075, 0.057, 0.05, 0.15], [0.07, 0.057, -0.08, -0.2], [0.13, 0.142, -0.02, 0.05], [0.24, 0.13, 0.07, 0.3]];
  at.forEach(([x, y, z, turn], i) => {
    tray.piece();
    const r = 0.056 * (1 + 0.1 * noise(i * 4, 1, 1));
    const m = times(place(x, Y + y, z, 0, turn, 0), place(0, 0, 0, 0, 0, PI / 2 + 0.12 * noise(i, 3, 2)));
    // (Its top is along -x now, its root along +x.)
    fruit(b, { m: times(m, place(0, 0, 0, 0, 0, 0, r)), w: 32, h: 24, at: (phi, a) => { const k = sin(phi); return [cos(phi) * (1 + 0.02 * noise(sin(a) * 2 + i, k, cos(a) * 2)), 0.98 * k - (k < 0 ? 0.42 * exp(-((cos(phi) / 0.24) ** 2)) : 0)]; }, look: { ...LOOKS.skin, rough: 0.24, coat: 0.7, soft: 0.35 }, shade: (v) => v.color.copy(red).lerp(deep, clamp(0.2 + 0.5 * noise(v.x * 3 + i, v.y * 3, v.z * 3))).lerp(white, 0.9 * smooth(-0.86, -1.15, v.y + 0.12 * noise(v.x * 8, 1, v.z * 8))) });
    b.tube(bent([0, -r * 1.35, 0], [0.004, -r * 2.0, 0.004], [0.012, -r * 2.7, -0.012], 6), { r: (t) => 0.0045 * (1 - 0.85 * t), sides: 5, m, look: LOOKS.root, color: '#d3c4b8' });
    // Leaves on long stalks, tied together.
    const from = b.pos.length;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + i;
      const to = [0.012 * cos(a), r + 0.12 + 0.03 * rng.next(), 0.02 * sin(a)];
      stalk(b, bent([0.004 * cos(a), r * 0.92, 0.004 * sin(a)], [0.006 * cos(a), r + 0.06, 0.006 * sin(a)], to, 5), { r: 0.0042, r1: 0.003, m, color: '#9c5a62' });
      leaf(b, { m: times(m, standing(...to, [0.2 * cos(a), 1, 0.5 * sin(a)], a), place(0, 0, 0, 0, 0, PI / 2 - 0.12)), long: 0.2 + 0.05 * rng.next(), wide: 0.09, fold: 0.25, bend: 0.4, wave: 0.35, rows: 16, cols: 8, half: (t) => (0.25 + 0.75 * smooth(0, 0.62, t)) * sqrt(max(0, 1 - max(0, (t - 0.66) / 0.34) ** 2.4)) * (0.97 + 0.03 * cos(t * 15)), color: '#3f7a2a', pale: '#8bae58', seed: i * 3 + k });
    }
    settle(b, from, (x, z) => rest(x, z) + 0.001);
  });
  twine(b, { x: -0.01, y: Y + 0.07, r: 0.042, n: 3 });
}
