// What more than one of the real foods and kitchen tools (render/food/) is
// served in or made with: bowls, baskets and glasses, leaves and stalks, cuts
// of citrus, heaps of rice and noodles, and ways to pile things up. Each mixes
// itself into a Batter (render/sweets/batter.js), its foot at y = 0 unless told
// where.
import { Batter, blend, clamp, fbm, ink, lerp, LOOKS, noise, place, smooth, standing, TAU, times } from '../sweets/batter.js';
import { board, stamp } from '../sweets/tableware.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;

// Whites in this light: a plain one is far off being #ffffff.
export const WHITE = '#d6d1c7';
export const CREAM = '#ddd3c2';

// So many things close up, a third of them further off.
export const some = (b, n, least = 1) => (b.q > 0.7 ? n : max(least, Math.ceil(n / 3)));
export const fine = (b) => b.q > 0.7;

// ------------------------------------------------------------ to serve it in

// A round bowl, r across its rim and h high on a foot `foot` of that wide, its
// wall `thick`, opening `open` radians from flat (a quarter turn: straight up at
// the rim). Its outside in `color`, its inside in `inside`, `band`: a line round
// its rim. paint(v, inner): what else to do to a corner's colour. Gives back how
// high its floor is at (x, z).
export function bowl(b, { r = 0.3, h = 0.15, foot = 0.42, thick = 0.013, open = 1.35, y = 0, m, look = LOOKS.china, color = WHITE, inside = color, band = null, segs = 60, ripple = null, paint = null } = {}) {
  const rf = r * foot;
  const [S, C] = [sin(open), 1 - cos(open)];
  const Y = y + 0.012;
  const out = (k) => [rf + ((r - rf) * sin(k * open)) / S, Y + ((h - 0.012) * (1 - cos(k * open))) / C];
  const inn = (k) => {
    const [x, yy] = out(k);
    // (In from the wall: across at the rim, up at the foot.)
    return [max(0, x - thick * sin(k * open)), yy + thick * cos(k * open) * (1 - smooth(0.8, 1, k))];
  };
  const pts = [[0, y + 0.005], [rf * 0.8, y + 0.005], [rf * 0.84, y], [rf * 0.95, y], [rf * 0.985, y + 0.004], [rf * 0.97, Y]];
  const N = 9;
  for (let i = 1; i <= N; i++) pts.push(out(i / N));
  const rim = pts.length - 1;
  const top = Y + h - 0.012;
  pts.push([r - thick * 0.15, top + thick * 0.32], [r - thick * 0.5, top + thick * 0.45], [r - thick * 0.85, top + thick * 0.32]);
  for (let i = N; i >= 1; i--) pts.push(inn(i / N));
  const [r0, y0] = inn(0);
  for (const k of [1, 0.8, 0.6, 0.4, 0.2, 0]) pts.push([r0 * k, y0]);
  const [co, ci, cb] = [ink(color), ink(inside), band && ink(band)];
  b.turned(pts, {
    segs,
    least: 30,
    m,
    look,
    ripple,
    shade: (v) => {
      const at = v.t * (pts.length - 1);
      const inner = at > rim + 1.5;
      v.color.copy(inner ? ci : co);
      if (cb && at > rim - 0.5 && at < rim + 3.5) v.color.copy(cb);
      paint?.(v, inner);
    },
  });
  return (x, z) => {
    const d = hypot(x, z);
    if (d <= r0) return y0;
    const k = Math.asin(clamp((d - rf) / (r - rf) * S, 0, S)) / open;
    return inn(clamp(k))[1];
  };
}

// A basket woven of willow, w by d and h high, its strands in and out round the
// stakes: straight up or opening out (flare).
export function basket(b, { w = 0.7, d = 0.5, h = 0.16, flare = 0.04, round = 3.2, color = '#a8713a', dark = '#5f3a18', m, rows = 9, floor = true }) {
  const stakes = fine(b) ? 30 : 18;
  const per = fine(b) ? 4 : 2;
  const n = stakes * per;
  const R = h / rows / 1.75;
  // Round a box with round corners.
  const at = (a, y, out) => {
    const [c, s] = [cos(a), sin(a)];
    const k = 1 / (abs(c) ** round + abs(s) ** round) ** (1 / round);
    const f = (flare * y) / h + out;
    return [c * k * (w / 2 - flare - R * 2 + f), y, s * k * (d / 2 - flare - R * 2 + f)];
  };
  const [pale, deep] = [ink(color), ink(dark)];
  for (let j = 0; j < rows; j++) {
    const y = R + (j / (rows - 1)) * (h - R * 2.4);
    const pts = Array.from({ length: n }, (_, i) => at((i / n) * TAU, y, R * 0.95 * cos((i / per) * PI + j * PI)));
    b.tube(pts, { r: R * 1.02, sides: fine(b) ? 6 : 4, closed: true, m, look: LOOKS.wood, shade: (v) => v.color.copy(pale).lerp(deep, clamp(0.25 + 0.5 * noise(v.x * 9 + j * 3, v.y * 60, v.z * 9))) });
  }
  // The stakes show between them, and a thick plait round the rim.
  for (let i = 0; i < stakes; i++) {
    const a = ((i + 0.5) / stakes) * TAU;
    b.tube([at(a, 0.003, 0), at(a, h, 0)], { r: R * 0.6, sides: 4, open: true, m, look: LOOKS.wood, color: dark });
  }
  for (const k of [0, PI]) {
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const p = at(a, h + R * 0.7 * sin((i / n) * TAU * stakes * 0.5 + k), R * 0.8 * cos((i / n) * TAU * stakes * 0.5 + k));
      return p;
    });
    b.tube(pts, { r: R * 1.05, sides: fine(b) ? 6 : 4, closed: true, m, look: LOOKS.wood, shade: (v) => v.color.copy(pale).lerp(deep, clamp(0.2 + 0.4 * noise(v.x * 12, v.y * 60, v.z * 12))) });
  }
  if (floor) {
    const inner = [];
    for (let i = 0; i < 28; i++) inner.push(at(-(i / 28) * TAU, 0.006, -R));
    b.slab(inner.map(([x, , z]) => [x, z]), 0.008, { bevel: 0.001, steps: 1, m: times(...(m ? [m] : []), place(0, 0.006, 0, PI / 2, 0, 0)), look: LOOKS.wood, color: dark });
  }
  return 0.012;
}

// A crate of thin boards, w by d and h high, nailed to a post in each corner.
export function crate(b, { w = 0.82, d = 0.6, h = 0.2, slats = 2, color = '#b98f5e', dark = '#84592f' }) {
  const T = 0.014;
  const wood = (x, y, z, sx, sy, sz, turn = 0) => board(b, sx, sz, { h: sy, color, dark, fill: [fine(b) ? 8 : 4, 1, fine(b) ? 12 : 3], m: place(x, y, z, 0, turn, 0) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) wood(x * (w / 2 - T - 0.016), h / 2, z * (d / 2 - T - 0.016), 0.032, h, 0.032);
  const tall = (h * 0.8) / slats;
  for (let i = 0; i < slats; i++) {
    const y = 0.02 + tall / 2 + i * (tall + (h * 0.2 - 0.02) / Math.max(1, slats - 1));
    for (const z of [-1, 1]) wood(0, y, z * (d / 2 - T / 2), w, tall, T);
    for (const x of [-1, 1]) wood(x * (w / 2 - T / 2), y, 0, d - T * 2, tall, T, PI / 2);
  }
  const n = 5;
  for (let i = 0; i < n; i++) wood(0, 0.012, ((i + 0.5) / n - 0.5) * (d - T * 2), w - T * 2, 0.012, ((d - T * 2) / n) * 0.92);
  return 0.018;
}

// A tumbler of clear glass, r0 across its foot and r1 across its rim, h high.
// Gives back how wide it is inside at a height, how wide a drink in it looks (to
// its outside: glass bends the light so), and how high its floor is.
export function tumbler(g, { r0 = 0.09, r1 = 0.11, h = 0.34, thick = 0.006, base = 0.022, m, segs = 48, bulge = 0 } = {}) {
  const wide = (y) => lerp(r0, r1, clamp(y / h)) + bulge * sin(clamp(y / h) * PI);
  const up = [0.02, 0.06, 0.16, 0.3, 0.46, 0.62, 0.78, 0.9, 0.97].map((k) => k * h);
  g.turned([[0, 0.003], [r0 * 0.8, 0.003], [r0 * 0.9, 0], [r0 * 0.97, 0.002], ...up.map((y) => [wide(y), y]), [wide(h), h - 0.003], [wide(h) - thick * 0.5, h], [wide(h) - thick, h - 0.003], ...up.filter((y) => y > base * 1.3).reverse().map((y) => [wide(y) - thick, y]), [wide(base) - thick * 1.6, base + 0.003], [wide(base) * 0.7, base], [0, base]], { segs, least: 22, m, look: LOOKS.glass });
  return { wide: (y) => wide(y) - thick, full: (y) => wide(y) + 0.0024, ys: up, floor: base, h };
}

// A drink filling something round from y0 up to y1, `wide(y)` across inside (a
// hair less, so that the glass is seen in front of it), its top flat but for
// where it creeps up the glass.
export function filled(b, { wide, y0, y1, m, look = LOOKS.broth, color, top = null, gap = 0.0012, segs = 44, shade = null, rows = 8, lumps = null, ys = null }) {
  const pts = [[0, y0]];
  for (const k of [0.7, 0.96]) pts.push([(wide(y0) - gap) * k, y0]);
  // (At the same heights as its glass is made at, where those are told: a wall
  // of the one never goes through a wall of the other.)
  const levels = ys ? [y0 + 0.002, ...ys.filter((y) => y > y0 + 0.004 && y < y1 - 0.003), y1] : Array.from({ length: rows + 1 }, (_, i) => lerp(y0 + 0.002, y1, i / rows));
  for (const y of levels) pts.push([wide(y) - gap, y]);
  const R = wide(y1) - gap;
  const at = pts.length;
  pts.push([R - 0.0025, y1 - 0.0008], [R - 0.007, y1 - 0.0026], ...[0.84, 0.66, 0.46, 0.24].map((k) => [R * k, y1 - 0.003]), [0, y1 - 0.003]);
  const c = ink(color);
  const t = ink(top ?? color);
  b.turned(pts, { segs, least: 20, m, look, push: lumps, shade: (v) => {
    const flat = v.t * (pts.length - 1) >= at + 0.5;
    v.color.copy(flat ? t : c);
    // (Level, all of it would flash white in the sun at once.)
    if (flat) [v.rough, v.coat] = [max(v.rough, 0.58), v.coat * 0.12];
    shade?.(v);
  } });
}

// A round wooden board, r across: turned from a plank, its grain running along x.
export function roundBoard(b, r = 0.46, { h = 0.026, color = '#b98552', dark = '#8a5a30', y = 0 } = {}) {
  const [pale, deep] = [ink(color), ink(dark)];
  const rings = [1, 0.93, 0.86, 0.78, 0.7, 0.61, 0.52, 0.43, 0.34, 0.25, 0.16, 0.08, 0];
  b.turned([[0, 0], [r - 0.006, 0], [r, 0.006], [r, h - 0.006], [r - 0.002, h - 0.002], [r - 0.006, h], ...rings.slice(1).map((k) => [r * k, h])].map(([x, yy]) => [x, y + yy]), { segs: 72, least: 36, look: LOOKS.wood, shade: (v) => {
    const ring = 0.5 + 0.5 * sin(hypot(v.z * 1.4 - 0.12 + 0.03 * noise(v.x * 1.7, 4, v.z * 2), 0.22) * 150 + 1.5 * noise(v.x * 1.2, 7, v.z * 3));
    v.color.copy(pale).lerp(deep, clamp(0.12 + 0.45 * ring ** 3 + 0.2 * noise(v.x * 1.5, v.y * 70, v.z * 110)));
  } });
  return y + h;
}

// A dish that is no circle, w by d: an oval (round 2), or a rectangle with round
// corners (more). Its rim swept up `lip` high. Gives back how high its top is.
export function platter(b, w, d, { round = 4, lip = 0.03, color = WHITE, band = null, look = LOOKS.china, inside = color } = {}) {
  const [c, ci, cb] = [ink(color), ink(inside), band && ink(band)];
  const rows = [[0, 0.004], [0.6, 0.004], [0.64, 0], [0.72, 0], [0.75, 0.005], [0.86, lip * 0.35], [0.95, lip * 0.8], [0.995, lip * 0.97], [1, lip], [0.99, lip + 0.004], [0.965, lip], [0.93, lip * 0.78], [0.86, lip * 0.42 + 0.006], [0.8, 0.0135], [0.76, 0.0125], ...[0.68, 0.6, 0.5, 0.4, 0.28, 0.14, 0].map((k) => [k, 0.0125])];
  b.surface({ u: b.n(80, 40), v: rows.length - 1, closeU: true, poles: [true, true], look, at: (s, t) => {
    const a = s * TAU;
    const [k, y] = rows[Math.round(t * (rows.length - 1))];
    const f = k / (abs(sin(a)) ** round + abs(cos(a)) ** round) ** (1 / round);
    return [(sin(a) * f * w) / 2, y, (cos(a) * f * d) / 2];
  }, shade: (v) => {
    const at = v.t * (rows.length - 1);
    v.color.copy(at > 10.5 ? ci : c);
    if (cb && at > 7.5 && at < 10.5) v.color.copy(cb);
  } });
  return 0.0125;
}

// Walls of a wedge cut out of something round about the y axis, from angle a0 on
// to a1: out to `r`, from low(k) up to high(k) at a share k of the way out.
export function cut(b, { a0, a1, r, low = () => 0, high, look = LOOKS.crumb, color, shade = null, m, u = 14, v = 4 }) {
  for (const [a, flip] of [[a0, false], [a1, true]]) {
    b.surface({ u: b.n(u, 5), v: b.n(v, 2), flip, m, look, color, shade, at: (s, t) => {
      // (Closer together towards the outside, where there is a rim.)
      const k = 1 - (1 - s) ** 1.5;
      const y = lerp(low(k), high(k, a), t);
      return [sin(a) * k * r, y, cos(a) * k * r];
    } });
  }
}

// A wedge of something turned, from angle `from` on for `arc` of it: its skin,
// of points [r, y] from the bottom up with both ends at the middle and each no
// lower than the last, and its two cut sides (inner: their look).
export function wedge(b, { pts, from, arc, segs = 14, across = 7, m, look, inner = look, shade = null, cutShade = null, ripple = null, push = null }) {
  b.turned(pts, { segs, least: 5, from, arc, m, look, shade, ripple, push });
  for (const [a, flip] of [[from, false], [from + arc, true]]) {
    b.surface({ u: b.n(across, 3), v: pts.length - 1, flip, m, look: inner, shade: cutShade, at: (s, t) => {
      const [r, y] = pts[Math.round(t * (pts.length - 1))];
      const R = s * r * (ripple ? 1 + ripple(a, t) : 1);
      return [sin(a) * R, y, cos(a) * R];
    } });
  }
}

// Something thin, both its faces: at(s, t) of its upper one, s x t up out of it,
// and the lower one `thick` under that. shade(v, under).
export function sheet(b, { at, thick = 0.002, shade = null, flip = false, ...rest }) {
  for (const under of [false, true]) {
    b.surface({ ...rest, flip: under !== flip, at: (s, t) => {
      const p = at(s, t);
      if (under) p[1] -= thick;
      return p;
    }, shade: shade && ((v) => shade(v, under)) });
  }
}

// ----------------------------------------------------------- to pile it up

// Round things of radius r settling one by one where `spot(rng)` drops them
// ([x, z]) on a floor: [x, y, z] of each, as low as each finds of `tries`
// places. `mid`: how much more the middle counts for. list: what lies there
// already ([x, y, z, r] each).
export function pile(n, r, spot, rng, { tries = 16, floor = () => 0, mid = 0.25, list = [], sink = 1 } = {}) {
  const all = list.map((p) => [...p]);
  const out = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    const ri = typeof r === 'function' ? r(i, rng) : r;
    for (let k = 0; k < tries; k++) {
      const [x, z] = spot(rng, i);
      let y = ri + floor(x, z);
      for (const [px, py, pz, pr = ri] of all) {
        const d = (pr + ri) * sink;
        const q = (px - x) ** 2 + (pz - z) ** 2;
        if (q < d * d) y = max(y, py + sqrt(d * d - q));
      }
      const cost = y + hypot(x, z) * mid;
      if (!best || cost < best[4]) best = [x, y, z, ri, cost];
    }
    all.push(best.slice(0, 4));
    out.push(best.slice(0, 4));
  }
  return out;
}
// Anywhere in a round dish R across.
export const inRound = (R) => (rng) => {
  const a = rng.next() * TAU;
  const d = sqrt(rng.next()) * R;
  return [sin(a) * d, cos(a) * d];
};

// What has been mixed since `from` (b.pos.length, then) kept from going through
// what it lies on: floor(x, z), how high that is.
export function settle(b, from, floor) {
  for (let i = from; i < b.pos.length; i += 3) b.pos[i + 1] = max(b.pos[i + 1], floor(b.pos[i], b.pos[i + 2]));
}

// How high what is in a Batter already stands at (x, z), to lie something on it:
// its highest corner within `near` of there, or `least` where there is none.
export function heights(b, near = 0.02, least = 0) {
  const top = new Map();
  const at = (v) => Math.floor(v / near) + 512;
  for (let i = 0; i < b.pos.length; i += 3) {
    const k = at(b.pos[i]) * 1024 + at(b.pos[i + 2]);
    if (!(top.get(k) >= b.pos[i + 1])) top.set(k, b.pos[i + 1]);
  }
  return (x, z) => {
    let y = least;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) y = max(y, top.get(at(x + dx * near * 0.7) * 1024 + at(z + dz * near * 0.7)) ?? least);
    return y;
  };
}

// A line through a few points (or any lists of numbers), rounded, in n steps.
export const flow = (rows, n) => Array.from({ length: n + 1 }, (_, i) => {
  const x = (i / n) * (rows.length - 1);
  const k = min(rows.length - 2, Math.floor(x));
  const t = x - k;
  const [p, q, r, s] = [rows[max(0, k - 1)], rows[k], rows[k + 1], rows[min(rows.length - 1, k + 2)]];
  return q.map((v, j) => 0.5 * (2 * v + (r[j] - p[j]) * t + (2 * p[j] - 5 * v + 4 * r[j] - s[j]) * t * t + (3 * v - p[j] - 3 * r[j] + s[j]) * t * t * t));
});

// A body built up in rounded slices, bottom up, each { y, w, d } or [y, w, d, x,
// z] (half as wide and as deep as it is, and how far off the middle); `square`:
// 2 is an oval, 4 a box with round corners.
export function loft(b, rows, { square = 3, u = 48, least = 20, ...rest }) {
  const k = 2 / square;
  const bow = (c) => Math.sign(c) * abs(c) ** k;
  b.surface({ u: b.n(u, least), v: rows.length - 1, closeU: true, poles: [rows[0][1] === 0, rows.at(-1)[1] === 0], at: (s, t) => {
    const [y, w, d, x = 0, z = 0] = rows[Math.round(t * (rows.length - 1))];
    const a = s * TAU;
    return [x + w * bow(sin(a)), y, z + d * bow(cos(a))];
  }, ...rest });
}

// The list put in the order it would be eaten in, the last first: from the top
// down, and cut into n lots of about as many each. Gives each lot to `each`.
export function lots(list, n, each) {
  const sorted = [...list].sort((a, b) => a[1] - b[1]);
  for (let k = 0; k < n; k++) each(sorted.slice(Math.round((k * sorted.length) / n), Math.round(((k + 1) * sorted.length) / n)), k);
}

// --------------------------------------------------------- what grows

// A fruit's own shape, turned about its stalk: at(phi, a) says how far out and
// how high its skin is at phi (from -a quarter turn at its foot to a quarter
// turn at its top) and angle a round it: [r, y].
export function fruit(b, { m, at, w = 48, h = 32, ...rest }) {
  return b.surface({
    u: b.n(w, 12),
    v: b.n(h, 8),
    closeU: true,
    poles: [true, true],
    at: (s, t) => {
      const a = s * TAU;
      const [r, y] = at((t - 0.5) * PI, a);
      return [sin(a) * r, y, cos(a) * r];
    },
    m,
    ...rest,
  });
}

// A leaf from the origin along +x, its face up: folded along its midrib, bent
// down along its length, its edge waving, and a little thick, so that both its
// faces show. half(t): how wide it is to either side, a share of `wide`; tip:
// the colour it goes towards its point.
export function leaf(b, { m, long = 0.12, wide = 0.05, fold = 0.22, bend = 0.35, wave = 0.12, color = '#33691f', pale = '#7fa848', back = '#6d9550', seed = 1, rows = 12, cols = 8, look = LOOKS.leaf, veins = 8, half = (t) => sin(PI * min(1, t * 0.96 + 0.04) ** 0.75) ** 0.8, thick = 0.0014, tip = null }) {
  const [c, p, u] = [ink(color), ink(pale), ink(back)];
  for (const under of [false, true]) {
    b.surface({
      u: b.n(cols, 4),
      v: b.n(rows, 4),
      flip: under,
      at: (s, t) => {
        const k = s * 2 - 1;
        const w = half(t) * wide * 0.5;
        const y = abs(k) * w * fold - bend * t * t * long * 0.6 + wave * w * noise(t * 4 + seed * 3, k * 1.2, seed) * abs(k) - (under ? thick * (1 - k * k) : 0);
        return [t * long * (1 - 0.12 * bend * t * t), y, k * w];
      },
      m,
      look,
      shade: (v) => {
        const k = abs(v.s * 2 - 1);
        const rib = exp(-((k / 0.09) ** 2));
        const vein = ((((v.t * veins - k * 1.5) % 1) + 1) % 1 - 0.5) / 0.12;
        const side = exp(-(vein ** 2));
        v.color.copy(under ? u : c).lerp(p, clamp(0.75 * rib + 0.4 * side * (1 - k) + 0.18 * noise(v.x * 40 + seed, v.z * 40, seed)));
        if (tip) v.color.lerp(ink(tip), smooth(0.35, 0.9, v.t));
      },
    });
  }
}

// A stalk along points, r thick at its start and r1 at its end.
export const stalk = (b, pts, { r = 0.006, r1 = r, sides = 6, color = '#6b7a34', look = LOOKS.leaf, ...rest } = {}) => b.tube(pts, { r: (t) => lerp(r, r1, t), sides: fine(b) ? sides : 4, look, color, ...rest });

// A line from a to b bent through c, in n steps.
export const bent = (a, c, e, n = 8) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [0, 1, 2].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * e[k]);
});

// A cut across a citrus fruit, r across, its face up at y = 0: rind, pith and
// its segments, swollen with juice between their skins. thick: cut on its other
// side too, that far below.
export function citrus(b, { m, r = 0.1, n = 10, rind = '#e07a10', pith = '#e9d9b0', pulp = '#ea8f1e', deep = '#d2690a', thick = 0, seed = 1, core = 0.07 }) {
  const [cr, cp, cu, cd] = [ink(rind), ink(pith), ink(pulp), ink(deep)];
  const face = (at) => {
    b.turned([[r, -0.004], [r * 0.985, 0], [r * 0.955, 0.0006], [r * 0.93, 0], [r * 0.5, -0.0006], [0, -0.0006]], { segs: 40, least: 20, m: at, look: { ...LOOKS.peel, pores: 0.1 }, shade: (v) => {
      const d = hypot(v.x, v.z) / r;
      v.color.copy(cp).lerp(cu, 0.45 * smooth(0.93, 0.85, d)).lerp(cr, smooth(0.935, 0.965, d));
    } });
    for (let i = 0; i < n; i++) {
      const mid = ((i + 0.5 + 0.12 * noise(i * 3.1, seed, 0)) / n) * TAU;
      const wide = TAU / n;
      b.surface({
        u: b.n(8, 4),
        v: b.n(9, 4),
        flip: true,
        at: (s, t) => {
          const d = lerp(core * r * 1.3, r * 0.9, t);
          const k = s * 2 - 1;
          // Rounded where it meets the rind, a point at the middle.
          const w = max(0, wide / 2 - (r * 0.0085) / d) * (1 - 0.55 * smooth(0.82, 1, t) ** 2);
          const swell = (1 - k ** 4) * (1 - (t * 2 - 1) ** 6);
          return [sin(mid + w * k) * d, r * 0.03 * swell - 0.0014, cos(mid + w * k) * d];
        },
        m: at,
        look: LOOKS.flesh,
        // Little sacs of juice, all pointing to the middle.
        shade: (v) => {
          const a = atan2(v.x, v.z);
          v.color.copy(cu).lerp(cd, clamp(0.35 + 0.8 * noise(sin(a) * 9 + seed, hypot(v.x, v.z) * (4 / r), cos(a) * 9)) * 0.7).lerp(cp, 0.28 * Math.abs(v.s * 2 - 1) ** 6);
        },
      });
    }
  };
  face(m);
  if (thick) {
    b.turned([[r * 0.985, -thick], [r, -thick + 0.003], [r, -0.004]], { segs: 40, least: 20, m, look: LOOKS.peel, color: rind });
    face(times(m, place(0, -thick, 0, PI, 0, 0)));
  }
}

// ------------------------------------------------------------ cooked

// A grain of cooked rice, along x.
const grain = (b) => stamp('rice', b.q, (s) => s.ball({ r: [0.0112, 0.0046, 0.0048], w: 6, h: 4, least: [4, 3], look: LOOKS.rice, shade: (v) => { v.color.copy(ink('#d9d3c4')); } }));
// n grains of it lying at spot(rng): { p, n } each (lying in tableware.js), more
// or less flat on it.
export function rice(b, n, spot, rng, { m = null, color = '#ddd8ca', s = 1 } = {}) {
  const g = grain(b);
  const [c, d] = [ink(color), blend(color, '#c0b69c', 0.6)];
  for (let i = 0; i < n; i++) {
    const { p, n: up } = spot(rng, i);
    const at = times(standing(...p, up, rng.next() * TAU, s), place(0, 0, 0, 0, 0, (rng.next() - 0.5) * 1.1));
    b.again(g, { m: m ? times(m, at) : at, color: c.clone().lerp(d, rng.next() * 0.4) });
  }
}

// Somewhere on a mound R across and H high, its middle at y0: a { p, n } for
// what is strewn on it.
export const onMound = (R, H, y0 = 0, most = 1) => (rng) => {
  const a = rng.next() * TAU;
  const d = sqrt(rng.next()) * most;
  const y = H * sqrt(max(0, 1 - d * d));
  return { p: [sin(a) * d * R, y0 + y, cos(a) * d * R], n: [(sin(a) * d) / R, max(0.15, y / (H * H)), (cos(a) * d) / R] };
};

// A nest of noodles wound round and round on a mound R across and H high, its
// foot at y0: n strands r thick, each `turns` round it.
export function noodles(b, { n = 40, r = 0.0075, R = 0.24, H = 0.08, y0 = 0, turns = 1.3, m, rng, look = LOOKS.noodle, color = '#d8b56a', shade = null, steps = 46, loose = 0.5, layers = 3, sides = 6, at = [0, 0], floor = null }) {
  const c = ink(color);
  const d = blend(color, '#8a5a24', 0.35);
  const count = fine(b) ? n : Math.ceil(n * 0.42);
  const thick = fine(b) ? r : r * 1.45;
  for (let i = 0; i < count; i++) {
    const a0 = rng.next() * TAU;
    const way = rng.next() < 0.5 ? 1 : -1;
    const [cx, cz] = [(rng.next() - 0.5) * R * loose, (rng.next() - 0.5) * R * loose];
    const wide = R * lerp(0.28, 0.82, sqrt(rng.next()));
    const seed = rng.next() * 50;
    const up = ((i % layers) + rng.next() * 0.6) * thick * 1.5;
    const N = b.n(steps, 14);
    const pts = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const a = a0 + way * t * turns * TAU;
      const w = wide * (1 + 0.28 * noise(t * 2.4, seed, 1));
      let x = cx + sin(a) * w;
      let z = cz + cos(a) * w;
      const far = hypot(x, z) / R;
      if (far > 0.97) [x, z] = [(x / far) * 0.97, (z / far) * 0.97];
      const e = min(1, far);
      // Its ends tucked in under the others.
      const tuck = smooth(0, 0.08, t) * smooth(0, 0.08, 1 - t);
      const y = y0 + H * sqrt(1 - e * e * 0.96) - H * 0.12 + (up + thick * 0.7 * noise(t * 7, seed, 5)) * tuck - thick * 2.5 * (1 - tuck);
      pts.push([at[0] + x, floor ? max(y, floor(at[0] + x, at[1] + z) + thick) : y, at[1] + z]);
    }
    const mix = rng.next();
    b.tube(pts, { r: thick, sides: fine(b) ? sides : 4, caps: 2, m, look, shade: (v) => {
      v.color.copy(c).lerp(d, 0.35 * mix + 0.12 * noise(v.x * 30, v.y * 30, v.z * 30 + seed));
      shade?.(v, i);
    } });
  }
}

// Strips or shreds of something, `n` of them, `long` and r thick (flat: how much
// lower than wide), each lying about where spot(rng, i) says, [x, z] or with the
// way it runs, [x, z, angle], on a floor, bent a little.
export function strands(b, { n, spot, floor, long = 0.12, r = 0.006, flat = 1, colors, look = LOOKS.flesh, rng, m, curl = 0.35, heap = 0.02, sides = 5, taper = 0, steps = 5, shade = null }) {
  const inks = colors.map(ink);
  for (let i = 0; i < some(b, n, 5); i++) {
    const [x, z, way = rng.next() * TAU] = spot(rng, i);
    const len = long * (0.75 + 0.5 * rng.next());
    const up = heap * rng.next();
    const bow = (rng.next() - 0.5) * 2 * curl;
    const N = fine(b) ? steps : 3;
    const pts = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N - 0.5;
      const a = way + bow * t;
      const [px, pz] = [x + sin(a) * len * t, z + cos(a) * len * t];
      pts.push([px, floor(px, pz) + r * flat + up * (1 - 2.2 * t * t), pz]);
    }
    const c = inks[Math.floor(rng.next() * inks.length)];
    const thick = fine(b) ? r : r * 1.3;
    b.tube(pts, { r: (t, a) => thick * (1 - taper * abs(2 * t - 1) ** 3) * (flat === 1 ? 1 : 1 / hypot(cos(a) / flat, sin(a))), sides, caps: fine(b) ? 2 : 1, m, look, shade: (v) => { v.color.copy(c); shade?.(v, i); } });
  }
}

// Something cut into dice, w across, a little uneven.
// (The smallest are plain boxes from further off, their edges sharp.)
export const die = (b, name, look, { w = 1, h = w, d = w, r = 0.16, uneven = 0.07, segs = 1 } = {}) => stamp(`die ${name}`, b.q, (s) => {
  const bend = (p) => { for (let i = 0; i < 3; i++) p[i] *= 1 + uneven * noise(p[0] * 2.3 + i * 4, p[1] * 2.3 + name.length, p[2] * 2.3); };
  if (fine(b) || segs > 1) return s.box(w, h, d, { r: min(w, h, d) * r, segs, fill: segs, look, bend });
  const [pos, nor, idx] = [[], [], []];
  for (const axis of [0, 1, 2]) for (const side of [1, -1]) {
    const first = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [p, n] = [[0, 0, 0], [0, 0, 0]];
      n[axis] = side;
      p[axis] = (side * [w, h, d][axis]) / 2;
      p[(axis + 1) % 3] = (i * side * [w, h, d][(axis + 1) % 3]) / 2;
      p[(axis + 2) % 3] = (j * [w, h, d][(axis + 2) % 3]) / 2;
      bend(p);
      pos.push(...p);
      nor.push(...n);
    }
    idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return s.mix({ pos, nor, idx, look });
});

// An egg fried on one side, r across: its white run out unevenly and browned at
// its edge, its yolk standing in it.
export function friedEgg(b, { m, r = 0.12, seed = 1, yolk = 0.4, floor = null }) {
  const [white, lace, gold] = [ink('#dbd6cc'), ink('#a8703a'), ink('#dd8409')];
  const edge = (a) => r * (1 + 0.13 * noise(sin(a) * 1.3 + seed * 5, 1, cos(a) * 1.3) + 0.05 * noise(sin(a) * 4, seed, cos(a) * 4));
  const [yx, yz] = [r * 0.1 * noise(seed, 3, 3), r * 0.1 * noise(seed, 5, 5)];
  b.surface({ u: b.n(60, 22), v: b.n(16, 7), closeU: true, poles: [false, true], m, look: { ...LOOKS.icing, rough: 0.3, coat: 0.6, soft: 0.55, grain: 0.06 }, at: (s, t) => {
    const a = s * TAU;
    const k = cos((t * PI) / 2) ** 0.8;
    const d = edge(a) * k;
    const [x, z] = [sin(a) * d, cos(a) * d];
    const near = hypot(x - yx, z - yz) / r;
    const y = 0.011 * (1 - k ** 5) + 0.013 * smooth(0.75, 0.35, near) + 0.004 * noise(x * 26, seed, z * 26) * (1 - k ** 3);
    return [x, y + (floor ? floor(x, z) : 0), z];
  }, shade: (v) => {
    const a = atan2(v.x, v.z);
    const k = hypot(v.x, v.z) / edge(a);
    v.color.copy(white).lerp(lace, 0.85 * smooth(0.9, 1, k + 0.06 * noise(sin(a) * 9, seed, cos(a) * 9)));
  } });
  const R = r * yolk;
  b.turned(Array.from({ length: 9 }, (_, i) => { const k = (i / 8) * (PI / 2); return [R * cos(k), 0.016 + R * 0.5 * sin(k) ** 0.9]; }), { segs: 34, least: 14, m: times(...(m ? [m] : []), place(yx, floor ? floor(yx, yz) : 0, yz)), look: { ...LOOKS.sauce, rough: 0.12, coat: 1, soft: 0.6, grain: 0.01 }, shade: (v) => v.color.copy(gold).lerp(ink('#c9650a'), 0.4 * smooth(0.6, 1, hypot(v.x, v.z) / R)) });
}

// Half a boiled egg, its cut face up at the top of m, long along x; soft: its
// yolk not quite set.
export function eggHalf(b, { m, r = 0.05, soft = true, skin = '#d9d3c8' }) {
  const L = r * 1.28;
  const x = (a, k) => sin(a) * L * k * (1 + 0.1 * sin(a));
  b.surface({ u: b.n(36, 14), v: b.n(8, 4), closeU: true, poles: [true, false], m, look: { ...LOOKS.icing, rough: 0.28, coat: 0.6 }, color: skin, at: (s, t) => { const a = s * TAU; const k = sin((t * PI) / 2); return [x(a, k), -r * 0.92 * cos((t * PI) / 2), cos(a) * r * k]; } });
  const [white, yolk, deep] = [ink('#ddd8ce'), ink(soft ? '#dc7a0c' : '#dfa92e'), ink(soft ? '#b9520a' : '#c98f20')];
  b.surface({ u: b.n(40, 14), v: 9, closeU: true, poles: [false, true], m, look: { ...LOOKS.icing, rough: 0.26, coat: 0.6, soft: 0.5, grain: 0.03 }, at: (s, t) => { const a = s * TAU; const k = [1, 0.97, 0.8, 0.66, 0.62, 0.56, 0.4, 0.2, 0.1, 0][Math.round(t * 9)]; return [x(a, k), k === 1 ? -0.001 : k < 0.6 ? -0.0012 : 0.0006, cos(a) * r * k]; }, shade: (v) => {
    const k = hypot(v.x / L, v.z / r);
    const y = smooth(0.66, 0.6, k);
    v.color.copy(white).lerp(yolk, y).lerp(deep, y * (soft ? 0.6 * smooth(0.45, 0.1, k) : 0.35 * smooth(0.5, 0.62, k)));
    if (y > 0.5 && soft) [v.rough, v.coat] = [0.1, 1];
  } });
}

// A pair of wooden chopsticks lying along x, their tips at -x.
export function chopsticks(b, { m, long = 0.62, color = '#5a2418', tip = '#2c120c', gap = 0.02 }) {
  for (const [z, turn] of [[-gap / 2, 0.012], [gap / 2, -0.02]]) b.tube([[-long / 2, 0, z], [-long / 4, 0, z + turn * 0.4], [0, 0, z + turn], [long / 2, 0, z + turn * 2.4]], { r: (t, a) => lerp(0.0045, 0.0092, t) * (1 + 0.16 * abs(sin(a * 2)) * smooth(0.3, 0.7, t)), sides: b.n(12, 6), round: 0.35, m, look: { ...LOOKS.wood, rough: 0.32, coat: 0.7 }, shade: (v) => v.color.copy(ink(color)).lerp(ink(tip), smooth(0.3, 0.24, v.t)) });
}

// A leaf of lettuce from its stalk at the origin, along +x and curling up at its
// sides: a pale rib up the middle of it, and an edge too long to lie flat.
export function lettuce(b, { m, long = 0.2, wide = 0.18, cup = 0.5, bend = 0.3, seed = 1, edge = '#74a832', pale = '#cbdb95', back = pale, ruffle = 0.016, waves = 11 }) {
  const [e, p, u] = [ink(edge), ink(pale), ink(back)];
  sheet(b, { u: fine(b) ? 40 : 12, v: fine(b) ? 24 : 7, m, thick: 0.0014, look: { ...LOOKS.leaf, rough: 0.4, coat: 0.4, soft: 0.6, grain: 0.35 }, at: (s, t) => {
    const k = s * 2 - 1;
    const w = wide * 0.5 * sin(PI * (0.06 + 0.82 * t ** 0.8)) ** 0.62 * (1 + 0.1 * noise(t * 3, seed, k > 0 ? 1 : 5));
    // Round its edge: wavier and wavier towards it.
    const round = atan2(k * 1.1, t - 0.3);
    const out = smooth(0.35, 1, max(abs(k), (t - 0.45) / 0.55));
    const wave = sin(round * waves + 3 * noise(round * 1.3, seed, 2)) + 0.5 * sin(round * waves * 2.3 + seed);
    return [t * long * (1 - 0.1 * k * k) + 0.006 * out * wave, cup * w * k * k - bend * long * t * t + ruffle * out ** 1.5 * wave + 0.004 * noise(t * 9, k * 4, seed), k * w * (1 + 0.05 * out * wave)];
  }, shade: (v, under) => {
    const k = abs(v.s * 2 - 1);
    const vein = ((((v.t * 6 - k * 1.7) % 1) + 1) % 1 - 0.5) / 0.13;
    v.color.copy(under ? u : e).lerp(p, clamp(0.9 * exp(-((k / (0.13 * (1.2 - v.t))) ** 2)) + 0.75 * smooth(0.5, 0, v.t) + 0.3 * exp(-(vein ** 2)) * (1 - k) + 0.22 * noise(v.x * 22, v.z * 22, seed)));
  } });
}

// A leaf of basil, its foot at the origin, along +x.
export const basil = (b, { m, long = 0.07, seed = 1 }) => leaf(b, { m, long, wide: long * 0.62, fold: 0.35, bend: 0.3 + 0.2 * noise(seed, 1, 1), wave: 0.5, rows: 12, cols: 8, half: (t) => sin(PI * min(1, 0.05 + 0.93 * t ** 0.85)) ** 0.75, color: '#2c651d', pale: '#6fa03e', back: '#5c8a3c', look: { ...LOOKS.leaf, rough: 0.38, coat: 0.45 }, veins: 7, seed });

// Things to eat it with, of steel, lying along x with their handles to -x, on
// the table at y = 0: a fork, a spoon and a table knife, about 0.42 long.
export const STEEL = '#b9bcbf';
const handle = (b, m, { from = -0.23, to = 0.06, neck = 0.0062, root = 0.0062, y0 = 0.004, arch = 0.016 }) => b.tube(Array.from({ length: b.n(16, 7) + 1 }, (_, i, N = b.n(16, 7)) => { const t = i / N; return [lerp(from, to, t), y0 + arch * smooth(0.25, 0.85, t), 0]; }), { r: (t, a) => {
  const w = lerp(lerp(0.0145, 0.0085, smooth(0, 0.45, t)), neck, smooth(0.4, 0.85, t)) + (root - neck) * smooth(0.9, 1, t);
  return 1 / hypot(cos(a) / lerp(0.0028, 0.0036, t), sin(a) / w);
}, sides: b.n(14, 8), caps: 3, round: 0.9, m, look: LOOKS.steel, color: STEEL });
export function fork(b, { m } = {}) {
  handle(b, m, { to: 0.078, neck: 0.0058, root: 0.0165 });
  const y = (x) => 0.02 - 0.019 * sin(smooth(0.07, 0.2, x) * PI * 0.72) + 0.004 * smooth(0.15, 0.2, x);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.0108;
    b.tube(Array.from({ length: 7 }, (_, k) => { const x = lerp(0.074, 0.178, k / 6); return [x, y(x), z * lerp(1, 1.12, k / 6)]; }), { r: (t, a) => (1 - 0.55 * t) / hypot(cos(a) / 0.0024, sin(a) / 0.0036), sides: b.n(8, 5), caps: 2, m, look: LOOKS.steel, color: STEEL });
  }
}
export function spoon(b, { m, long = 0.052, wide = 0.036, deep = 0.016 } = {}) {
  handle(b, m, { to: 0.092, neck: 0.0054, root: 0.0095, arch: deep * 0.95 });
  const y1 = 0.004 + deep * 0.95;
  for (const under of [false, true]) b.surface({ u: b.n(36, 14), v: b.n(8, 4), closeU: true, poles: [false, true], flip: under, m, look: LOOKS.steel, color: STEEL, at: (s, t) => {
    const a = s * TAU;
    const k = 1 - t;
    const w = wide * (1 - 0.13 * cos(a));
    return [0.135 + cos(a) * long * k, y1 - deep * (1 - k * k) - (under ? 0.0024 * min(1, t * 6) : 0), -sin(a) * w * k];
  } });
}
export function tableKnife(b, { m } = {}) {
  handle(b, m, { to: -0.02, neck: 0.0095, root: 0.0095, arch: 0.004, y0: 0.0055 });
  const N = 14;
  const edge = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [lerp(-0.03, 0.19, t), -0.0085 + 0.019 * smooth(0.8, 1, t) ** 2 - 0.004 * sin(t * PI)]; });
  b.slab([...edge, [0.186, 0.0135], [0.17, 0.0125], [-0.03, 0.0085]], 0.0032, { bevel: 0.0011, steps: 1, m: times(...(m ? [m] : []), place(0, 0.0085, 0, -PI / 2, 0, 0)), look: LOOKS.steel, color: STEEL });
}

// Little rings cut from a spring onion.
export const scallion = (b) => stamp('scallion', b.q, (s) => s.turned([[0.0062, 0], [0.0098, 0], [0.0104, 0.003], [0.0098, 0.006], [0.0062, 0.006], [0.0058, 0.003], [0.0062, 0]], { segs: fine(s) ? 12 : 7, least: 6, look: { ...LOOKS.leaf, coat: 0.4 }, shade: (v) => v.color.copy(ink('#4f8f2c')).lerp(ink('#b8d184'), hypot(v.x, v.z) < 0.008 ? 0.8 : 0.1) }));
// A sesame seed.
export const sesame = (b) => stamp('sesame', b.q, (s) => s.ball({ r: [0.0058, 0.0022, 0.0036], w: 6, h: 4, least: [4, 3], look: { ...LOOKS.crust, grain: 0.1 } }));

// A round slice of something, r across and h thick, lying at y = 0: its edges a
// little rounded, its colour by how far out it is (color(k), k 0 to 1).
export function slice(b, { m, r = 0.03, h = 0.006, look = LOOKS.flesh, side = null, shade, segs = 22, rings = [0.86, 0.66, 0.44, 0.22] }) {
  const e = min(h * 0.4, r * 0.12);
  const [cs] = [side && ink(side)];
  b.turned([[0, 0], ...[...rings].reverse().map((k) => [r * k, 0]), [r - e, 0], [r, e], [r, h - e], [r - e, h], ...rings.map((k) => [r * k, h]), [0, h]], {
    segs, least: 9, m, look,
    shade: (v) => {
      const d = hypot(v.x, v.z) / r;
      if (cs && d > 0.97) v.color.copy(cs);
      else shade(v, d);
    },
  });
}

// An ice cube, w across, as clear as can be without being glass.
export const ICE = { ...LOOKS.glass, rough: 0.08, soft: 0.95, grain: 0.16, fine: 0.2 };
export const iceCube = (b, w = 0.05) => stamp(`ice ${w}`, b.q, (s) => s.box(w, w * 0.92, w, { r: w * 0.2, segs: 2, fill: 2, look: ICE, bend: (p) => { for (let i = 0; i < 3; i++) p[i] *= 1 + 0.07 * noise(p[0] * 30, p[1] * 30 + i * 5, p[2] * 30); }, shade: (v) => v.color.copy(ink('#b9cdd2')).lerp(ink('#dfe8e8'), clamp(0.5 + 0.8 * noise(v.x * 30, v.y * 30, v.z * 30))) }));

export { Batter, blend, clamp, fbm, ink, lerp, LOOKS, noise, place, smooth, standing, TAU, times };
