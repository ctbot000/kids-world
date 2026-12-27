// What people do to snow: a handful pressed on, a shovelful heaped up or dug
// out, a groove cut, a side patted flat, a mould turned out... Each is a
// stroke, a short list of whole numbers, which is just what is sent to
// everyone else (snow/index.js): the first says which kind it is, the rest
// where and how (SPECS). Places and lengths are in 64ths of a block, ways in
// 127ths, turns (quaternions) in thousandths.
import * as B from '../blocks.js';
import { hash2 } from '../rng.js';
import { BAND, MID, MOST, N, place, SOLID_SNOW, UNIT } from './field.js';
import { MOLDS } from './molds.js';

const { abs, ceil, floor, max, min, sqrt } = Math;

// On the snow that is made (field.js) ...
export const LUMP = 1; // a handful pressed on
export const DIG = 2; // a scoop dug out
export const CUT = 3; // a groove, from one place to another
export const SMOOTH = 4; // rubbed smooth
export const PAT = 5; // patted flat
export const HEAP = 6; // a shovelful, sliding down till it lies
export const MOLD = 7; // a shape out of a mould
export const BALL = 8; // a rolled ball, set down for good
export const DYE = 9; // coloured water, or water that freezes
export const DROP = 10; // a piece nothing holds up any more, falling
// ... and on the snow that lies on the ground (blanket.js).
export const SCRAPE = 11; // a hollow
export const TRACK = 12; // a track, from one place to another
// A big drift, that only the wind makes (snowland.js).
export const BANK = 21;

export const U = 64;
// 64ths of a block in one cell.
const Q = U / N;

const X = 'x';
const Y = 'y';
const Z = 'z';
const WAY = [-127, 127];
const TURN = [-1000, 1000];
const SEED = [0, 65535];
export const SPECS = {
  [LUMP]: [X, Y, Z, [6, 64], WAY, WAY, WAY, SEED],
  [DIG]: [X, Y, Z, [6, 64], WAY, WAY, WAY, SEED],
  [CUT]: [X, Y, Z, X, Y, Z, [3, 32]],
  [SMOOTH]: [X, Y, Z, [8, 48], [1, 100]],
  [PAT]: [X, Y, Z, [8, 48], WAY, WAY, WAY, [1, 100]],
  [HEAP]: [X, Y, Z, [5, 2000], [-300, 300], [-300, 300], SEED],
  [MOLD]: [X, Y, Z, TURN, TURN, TURN, TURN, [0, MOLDS.length - 1], [50, 250]],
  [BALL]: [X, Y, Z, [6, 128], TURN, TURN, TURN, TURN, SEED],
  [DYE]: [X, Y, Z, [4, 64], [0, 15], [1, 15]],
  [DROP]: [X, Y, Z, [1, 200000], Y],
  [SCRAPE]: [X, Z, [4, 160], [1, 255]],
  [TRACK]: [X, Z, X, Z, [3, 128], [1, 255]],
  [BANK]: [X, Y, Z, [32, 1024], [32, 1024], [16, 512], TURN, TURN, [-200, 200], [-200, 200], SEED],
};

// How far one cut or track may go at once, in 64ths of a block.
const LONG = 6 * U;

// Whether that is a stroke this island can take.
export function validStroke(op, world) {
  const spec = Array.isArray(op) && op[0] !== BANK ? SPECS[op[0]] : null;
  if (!spec || op.length !== spec.length + 1) return false;
  for (let i = 0; i < spec.length; i++) {
    const v = op[i + 1];
    const s = spec[i];
    if (!Number.isInteger(v)) return false;
    const [lo, hi] = s === X ? [0, world.W * U] : s === Y ? [U, world.H * U] : s === Z ? [0, world.D * U] : s;
    if (v < lo || v > hi) return false;
  }
  if (op[0] === CUT && max(abs(op[1] - op[4]), abs(op[2] - op[5]), abs(op[3] - op[6])) > LONG) return false;
  if (op[0] === TRACK && max(abs(op[1] - op[3]), abs(op[2] - op[4])) > LONG) return false;
  return true;
}

// ---------------------------------------------------------------- the maths

// Smooth noise, from -1 to 1, its bumps about as big as 1.
export function grain(seed, x, y, z) {
  const x0 = floor(x);
  const y0 = floor(y);
  const z0 = floor(z);
  const fx = x - x0;
  const fy = y - y0;
  const fz = z - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const at = (a, b, c) => hash2(seed + Math.imul(y0 + b, 0x1f35), x0 + a, z0 + c);
  const lo = (at(0, 0, 0) * (1 - u) + at(1, 0, 0) * u) * (1 - w) + (at(0, 0, 1) * (1 - u) + at(1, 0, 1) * u) * w;
  const hi = (at(0, 1, 0) * (1 - u) + at(1, 1, 0) * u) * (1 - w) + (at(0, 1, 1) * (1 - u) + at(1, 1, 1) * u) * w;
  return (lo + (hi - lo) * v) * 2 - 1;
}

const unit = (x, y, z) => {
  const l = sqrt(x * x + y * y + z * z);
  return l > 1e-6 ? [x / l, y / l, z / l] : [0, 1, 0];
};

// Snow with a cell of value `old`, and with something there too that it is s
// cells inside of (less than none: outside): run together over k cells.
export const join = (old, s, k) => {
  if (s <= -BAND) return old;
  const a = (old - MID) / UNIT;
  let d = a > s ? a : s;
  if (old > 0 && old < MOST) {
    const gap = k - abs(a - s);
    if (gap > 0) d += ((gap * gap) / (4 * k)) * min(1, a + BAND);
  }
  return MID + d * UNIT;
};

// The same with that taken away.
export const take = (old, s, k) => {
  if (old === 0 || s <= -BAND) return old;
  const a = (old - MID) / UNIT;
  let d = a < -s ? a : -s;
  if (old < MOST) {
    const gap = k - abs(a + s);
    if (gap > 0) d -= (gap * gap) / (4 * k);
  }
  return MID + d * UNIT;
};

// How a rolled ball bulges out one way (a unit vector) and in another: what
// its radius is times.
export const bulge = (seed, x, y, z) => 1 + 0.05 * grain(seed, x * 1.7 + 9, y * 1.7 + 9, z * 1.7 + 9) + 0.028 * grain(seed + 7, x * 4.3 + 9, y * 4.3 + 9, z * 4.3 + 9);

// Turns by a quaternion given in thousandths: from the world's way round to
// the thing's own.
function turning(qx, qy, qz, qw) {
  let l = sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
  if (l < 1) [qw, l] = [1, 1];
  const x = qx / l;
  const y = qy / l;
  const z = qz / l;
  const w = qw / l;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
  ];
}

// ---------------------------------------------------------------- strokes

// Each does its own to the snow, and says how much more of it there is than
// before (in blocks; less, if under none).
const DO = {
  // A handful pressed on: a lump, squashed the way it was pressed.
  [LUMP](field, [, x, y, z, r, nx, ny, nz, seed]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    const [ux, uy, uz] = unit(nx, ny, nz);
    const m = R * 1.15 + BAND + 1;
    const f = 1.25 / R;
    return field.work(cx - m, cy - m, cz - m, cx + m, cy + m, cz + m, true, (old, i, j, k) => {
      const px = i + 0.5 - cx;
      const py = j + 0.5 - cy;
      const pz = k + 0.5 - cz;
      const q = (px * ux + py * uy + pz * uz) * 0.4;
      const a = px + ux * q;
      const b = py + uy * q;
      const c = pz + uz * q;
      const l = sqrt(a * a + b * b + c * c);
      return l > m ? old : join(old, R - l + grain(seed, px * f + 40, py * f + 40, pz * f + 40) * R * 0.15, 2.4);
    });
  },

  // A scoop out of it, a little deeper the way it was dug (against n, which
  // is out of the snow).
  [DIG](field, [, x, y, z, r, nx, ny, nz, seed]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    const [ux, uy, uz] = unit(nx, ny, nz);
    const m = R * 1.2 + BAND + 1;
    const f = 1.6 / R;
    return field.work(cx - m, cy - m, cz - m, cx + m, cy + m, cz + m, false, (old, i, j, k) => {
      if (old === 0) return old;
      const px = i + 0.5 - cx;
      const py = j + 0.5 - cy;
      const pz = k + 0.5 - cz;
      const q = -(px * ux + py * uy + pz * uz) * 0.12;
      const a = px + ux * q;
      const b = py + uy * q;
      const c = pz + uz * q;
      const l = sqrt(a * a + b * b + c * c);
      return l > m ? old : take(old, R - l + grain(seed, px * f + 40, py * f + 40, pz * f + 40) * R * 0.09, 0.9);
    });
  },

  [CUT](field, [, x0, y0, z0, x1, y1, z1, r]) {
    const ax = x0 / Q;
    const ay = y0 / Q;
    const az = z0 / Q;
    const dx = x1 / Q - ax;
    const dy = y1 / Q - ay;
    const dz = z1 / Q - az;
    const R = r / Q;
    const m = R + BAND + 1;
    const long = dx * dx + dy * dy + dz * dz;
    return field.work(ax + min(0, dx) - m, ay + min(0, dy) - m, az + min(0, dz) - m, ax + max(0, dx) + m, ay + max(0, dy) + m, az + max(0, dz) + m, false, (old, i, j, k) => {
      if (old === 0) return old;
      const px = i + 0.5 - ax;
      const py = j + 0.5 - ay;
      const pz = k + 0.5 - az;
      const t = long > 0 ? min(1, max(0, (px * dx + py * dy + pz * dz) / long)) : 0;
      const a = px - dx * t;
      const b = py - dy * t;
      const c = pz - dz * t;
      return take(old, R - sqrt(a * a + b * b + c * c), 0.5);
    });
  },

  [SMOOTH](field, [, x, y, z, r, amount]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    const x0 = floor(cx - R) - 3;
    const y0 = floor(cy - R) - 3;
    const z0 = floor(cz - R) - 3;
    const n = ceil(2 * R) + 7;
    const s = field.read(x0, y0, z0, x0 + n, y0 + n, z0 + n);
    const soft = s.slice();
    for (let turn = 0; turn < 2; turn++) blur(soft, n);
    // Part of the way to that, less towards the brush's edge ...
    const w = new Float32Array(s.length);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        for (let j = 0; j < n; j++) {
          const at = (i * n + k) * n + j;
          const px = x0 + i + 0.5 - cx;
          const py = y0 + j + 0.5 - cy;
          const pz = z0 + k + 0.5 - cz;
          const q = 1 - (px * px + py * py + pz * pz) / (R * R);
          if (q <= 0) continue;
          w[at] = min(1, q * 1.6) * (amount / 100);
          s[at] += (soft[at] - s[at]) * w[at];
        }
      }
    }
    // ... and as steep again as how far in it is should be.
    return field.work(x0 + 1, y0 + 1, z0 + 1, x0 + n - 1, y0 + n - 1, z0 + n - 1, true, (old, a, b, c) => {
      const at = ((a - x0) * n + (c - z0)) * n + (b - y0);
      if (!w[at]) return old;
      const d = s[at];
      if (d < -1.7 || d > 1.7) return MID + d * UNIT;
      const gx = s[at + n * n] - s[at - n * n];
      const gy = s[at + 1] - s[at - 1];
      const gz = s[at + n] - s[at - n];
      const g = min(1.15, max(0.45, sqrt(gx * gx + gy * gy + gz * gz) / 2));
      return MID + d * (1 + (1 / g - 1) * w[at] * 0.7) * UNIT;
    });
  },

  // Flat, through (x, y, z) and facing n: what stands out of that is patted
  // down, and small hollows filled.
  [PAT](field, [, x, y, z, r, nx, ny, nz, amount]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    const [ux, uy, uz] = unit(nx, ny, nz);
    const m = R + 1;
    return field.work(cx - m, cy - m, cz - m, cx + m, cy + m, cz + m, true, (old, i, j, k) => {
      if (old === 0) return old;
      const px = i + 0.5 - cx;
      const py = j + 0.5 - cy;
      const pz = k + 0.5 - cz;
      const h = px * ux + py * uy + pz * uz;
      if (h > R || h < -3.5) return old;
      const q = 1 - (px * px + py * py + pz * pz - h * h) / (R * R);
      if (q <= 0) return old;
      const deep = h < -2.5 ? h + 3.5 : 1;
      const want = h > BAND ? -BAND : h < -BAND ? BAND : -h;
      const a = (old - MID) / UNIT;
      return MID + (a + (want - a) * min(1, q * 2.5) * deep * (amount / 100)) * UNIT;
    });
  },

  [HEAP]: heap,

  [BANK]: bank,

  [MOLD](field, [, x, y, z, qx, qy, qz, qw, which, size]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const t = turning(qx, qy, qz, qw);
    const mold = MOLDS[which];
    const scale = size / 100;
    const cells = scale * N;
    const m = mold.reach * cells + BAND + 1;
    // (It is `reach` at most from its middle, which is `up` from its foot.)
    const ox = cx + t[3] * mold.up * cells;
    const oy = cy + t[4] * mold.up * cells;
    const oz = cz + t[5] * mold.up * cells;
    return field.work(ox - m, oy - m, oz - m, ox + m, oy + m, oz + m, true, (old, i, j, k) => {
      const px = (i + 0.5 - cx) / cells;
      const py = (j + 0.5 - cy) / cells;
      const pz = (k + 0.5 - cz) / cells;
      return join(old, mold.inside(t[0] * px + t[1] * py + t[2] * pz, t[3] * px + t[4] * py + t[5] * pz, t[6] * px + t[7] * py + t[8] * pz) * cells, 0.35);
    });
  },

  [BALL](field, [, x, y, z, r, qx, qy, qz, qw, seed]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    const t = turning(qx, qy, qz, qw);
    const m = R * 1.09 + BAND + 1;
    return field.work(cx - m, cy - m, cz - m, cx + m, cy + m, cz + m, true, (old, i, j, k) => {
      const px = i + 0.5 - cx;
      const py = j + 0.5 - cy;
      const pz = k + 0.5 - cz;
      const l = sqrt(px * px + py * py + pz * pz);
      if (l > m) return old;
      if (l < R * 0.85 - BAND) return MOST;
      const a = px / l;
      const b = py / l;
      const c = pz / l;
      return join(old, R * bulge(seed, t[0] * a + t[1] * b + t[2] * c, t[3] * a + t[4] * b + t[5] * c, t[6] * a + t[7] * b + t[8] * c) - l, 1.3);
    });
  },

  // Colour 0 washes the others off, down to white.
  [DYE](field, [, x, y, z, r, colour, amount]) {
    const cx = x / Q;
    const cy = y / Q;
    const cz = z / Q;
    const R = r / Q;
    field.tint(cx - R, cy - R, cz - R, ceil(cx + R), ceil(cy + R), ceil(cz + R), (old, i, j, k) => {
      const px = i + 0.5 - cx;
      const py = j + 0.5 - cy;
      const pz = k + 0.5 - cz;
      const q = 1 - (px * px + py * py + pz * pz) / (R * R);
      if (q <= 0) return old;
      const much = Math.round(amount * min(1, q * 1.5));
      if (!much) return old;
      const was = old >> 4;
      const deep = old & 15;
      if (!colour) return deep > much ? (was << 4) | (deep - much) : 0;
      if (!was || was === colour) return (colour << 4) | min(15, deep + much);
      // Over another colour: that one first fades, then this one shows.
      return deep > much * 2 ? (was << 4) | (deep - much * 2) : (colour << 4) | much;
    });
    return 0;
  },

  // A piece that nothing holds up: it is gone, and lies in a heap on the
  // ground under where it was. (Nothing happens if it is not as big a piece
  // as it was for whoever saw it fall.)
  [DROP](field, [, x, y, z, count, ground]) {
    const p = piece(field, floor(x / Q), floor(y / Q), floor(z / Q));
    if (!p || abs(p.n - count) > 40 + count * 0.15) return 0;
    remove(field, p);
    const volume = min(2000, max(5, Math.round(((p.n * 0.8) / (N * N * N)) * 1000)));
    const [cx, , cz] = p.middle;
    heap(field, [HEAP, Math.round(cx * Q), ground, Math.round(cz * Q), volume, 0, 0, count & 65535]);
    return -p.n / (N * N * N);
  },
};

// Does a stroke to the snow that is made. Returns how much more there is.
export const strike = (field, op) => DO[op[0]](field, op);

// How many of the strokes are done to it, and not to the ground's.
export const onField = (op) => op[0] < SCRAPE;

// [1, 2, 1] / 4 along each of the three ways of a cube of numbers.
function blur(a, n) {
  for (const step of [1, n, n * n]) {
    const [p, q] = step === 1 ? [n, n * n] : step === n ? [1, n * n] : [1, n];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        let at = i * p + k * q;
        let was = a[at];
        for (let j = 0; j < n; j++, at += step) {
          const here = a[at];
          const next = j < n - 1 ? a[at + step] : here;
          a[at] = (was + 2 * here + next) / 4;
          was = here;
        }
      }
    }
  }
}

// ---------------------------------------------------------------- heaps

// How steep loose snow lies, at most.
const REPOSE = 0.72;

// A shovelful let go of over (x, y, z), where the ground (or the snow lying
// on it) slopes by sx and sz: it slides down whatever is there till it lies
// no steeper than snow does. y: how high the ground is there.
function heap(field, [, x, y, z, volume, sx, sz, seed]) {
  const { world } = field;
  const cx = floor(x / Q);
  const cz = floor(z / Q);
  const cy = y / Q;
  const all = (volume / 1000) * N * N * N;
  // How wide a cone of it is, and round it as far as it may slide.
  let R = 8;
  for (let i = 0; i < 12; i++) R = (2 * R + (all * 3) / (Math.PI * REPOSE) / (R * R)) / 3;
  // (On top of what is heaped up there already, and down to the foot of it.)
  let peak = cy;
  while (peak < cy + 6 * N && field.value(cx, floor(peak) + 1, cz) > MID) peak++;
  const m = min(56, ceil(R * 1.5 + (peak - cy) / REPOSE) + 4);
  const n = 2 * m + 1;
  const under = new Float32Array(n * n);
  const flat = new Float32Array(n * n);
  const loose = new Float32Array(n * n);
  const from = peak + 18 + R;
  const WALL = 1e6;
  const tops = new Map();
  const builtAt = (bx, bz, low) => {
    if (field.wilding) return -1;
    const key = bx * 4096 + bz;
    let t = tops.get(key);
    if (t === undefined) tops.set(key, (t = builtTop(world, bx, bz, low, from)));
    return t;
  };
  // (The higher the heap it lands on, the further it is scattered.)
  const land = max(R * R * 0.5, (peak - cy) * (peak - cy) * 0.8);
  let sum = 0;
  for (let a = 0; a < n; a++) {
    for (let c = 0; c < n; c++) {
      const i = cx + a - m;
      const k = cz + c - m;
      const at = a * n + c;
      const plane = cy + ((a - m) * sx + (c - m) * sz) / 100;
      flat[at] = plane;
      let h = max(plane, field.topCell(i, k, from, plane - N * 2));
      const built = builtAt(i >> 4, k >> 4, plane - N);
      if (built > h) h = built > from ? WALL : built;
      under[at] = h === Infinity ? WALL : h;
      const q = 1 - ((a - m) * (a - m) + (c - m) * (c - m)) / land;
      // (It lands no higher than it was let go of.)
      if (q > 0 && under[at] < from) sum += loose[at] = q * q * (1 + 0.45 * grain(seed, i / 3.1, 0.5, k / 3.1));
    }
  }
  if (!sum) return 0;
  for (let at = 0; at < n * n; at++) loose[at] *= all / sum;
  slide(under, loose, n, seed);
  clump(loose, n, seed);
  let lo = Infinity;
  let hi = -Infinity;
  for (let at = 0; at < n * n; at++) {
    if (loose[at] < 0.1) continue;
    lo = min(lo, under[at], flat[at]);
    hi = max(hi, under[at] + loose[at]);
  }
  if (hi < lo) return 0;
  // Its bumps, and how steep it lies at each place.
  const top = new Float32Array(n * n);
  for (let a = 0; a < n; a++) {
    for (let c = 0; c < n; c++) {
      const at = a * n + c;
      top[at] = under[at] === WALL ? 0 : under[at] + loose[at] * (1 + 0.22 * grain(seed + 3, a / 2.6, 0.5, c / 2.6));
    }
  }
  const lean = new Float32Array(n * n).fill(1);
  for (let a = 1; a < n - 1; a++) {
    for (let c = 1; c < n - 1; c++) {
      const at = a * n + c;
      const gx = (top[at + n] || top[at]) - (top[at - n] || top[at]);
      const gz = (top[at + 1] || top[at]) - (top[at - 1] || top[at]);
      lean[at] = 1 / sqrt(1 + min(9, gx * gx + gz * gz) / 4);
    }
  }
  // (Down into what lies on the ground too, so that it stands on something
  // when that is swept away from round it.)
  const ROOT = 9;
  return field.work(cx - m, lo - ROOT, cz - m, cx + m + 1, hi + 4, cz + m + 1, true, (old, i, j, k) => {
    const at = (i - cx + m) * n + (k - cz + m);
    if (loose[at] < 0.1) return old;
    const h = j + 0.5;
    const foot = under[at] > flat[at] + 0.01 ? under[at] - 3 : flat[at] - ROOT;
    return join(old, min((top[at] - h) * lean[at], h - foot), 0.01);
  });
}

// The top of the highest block built between two heights (in cells) in a
// column, or less than none.
function builtTop(world, x, z, low, from) {
  for (let y = min(world.H - 1, floor(from / N) + 1); y >= max(0, floor(low / N)); y--) {
    const id = world.get(x, y, z);
    if (B.SOLID[id]) return B.TERRAIN[id] ? -1 : (y + 1) * N;
  }
  return -1;
}

// Lets the loose snow slide over what is under it, from column to column.
function slide(under, loose, n, seed) {
  const move = new Float32Array(n * n);
  const steep = new Float32Array(n * n);
  for (let at = 0; at < n * n; at++) steep[at] = REPOSE * (0.86 + 0.28 * hash2(seed, at, 5));
  const steps = new Int32Array([n, -n, 1, -1, n + 1, n - 1, -n + 1, -n - 1]);
  const mid = (n - 1) / 2;
  // Only as far out as any of it has got.
  let far = 2;
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) if (loose[a * n + c] > 0) far = max(far, abs(a - mid), abs(c - mid));
  for (let turn = 0; turn < 40; turn++) {
    const lo = max(1, mid - far);
    const hi = min(n - 2, mid + far);
    let any = false;
    for (let a = lo; a <= hi; a++) {
      for (let c = lo; c <= hi; c++) {
        const at = a * n + c;
        const l = loose[at];
        if (l < 0.02) continue;
        const h = under[at] + l;
        let left = l;
        for (let w = 0; w < 8; w++) {
          const to = at + steps[w];
          const over = h - under[to] - loose[to] - (w < 4 ? steep[at] : steep[at] * 1.4142);
          if (over <= 0) continue;
          const go = min(left, over * 0.2);
          left -= go;
          move[to] += go;
          any = true;
        }
        move[at] -= l - left;
      }
    }
    if (!any) return;
    far = min(mid - 1, far + 1);
    for (let a = max(0, mid - far); a <= mid + far; a++) {
      for (let c = max(0, mid - far); c <= mid + far; c++) {
        const at = a * n + c;
        loose[at] += move[at];
        move[at] = 0;
      }
    }
  }
}

// Snow that has slid far lies in clumps, not in a layer too thin to see: the
// thinner it lies, the fewer places it stays in, and the same all told.
function clump(loose, n, seed) {
  let sum = 0;
  let wide = 0;
  for (let at = 0; at < n * n; at++) {
    if (loose[at] < 0.02) continue;
    sum += loose[at];
    wide++;
  }
  const thick = sum / max(1, wide);
  if (!wide || thick > 0.9) return;
  const least = 0.62 - 1.2 * (thick / 0.9);
  let kept = 0;
  for (let a = 0; a < n; a++) {
    for (let c = 0; c < n; c++) {
      const at = a * n + c;
      if (loose[at] < 0.02) {
        loose[at] = 0;
        continue;
      }
      const w = grain(seed + 11, a / 3.4, 0.5, c / 3.4) * 0.75 + grain(seed + 12, a / 1.7, 0.5, c / 1.7) * 0.4 - least;
      loose[at] = w > 0 ? loose[at] * min(1, w * 5) : 0;
      kept += loose[at];
    }
  }
  // (No thicker than two cells anywhere: it would look like something put there.)
  const more = kept > 0 ? sum / kept : 0;
  for (let at = 0; at < n * n; at++) loose[at] = min(max(2, thick * 2), loose[at] * more);
}

// ---------------------------------------------------------------- drifts

// Snow the wind has piled up over (x, y, z), so long and so wide (from its
// middle), lying the way (cos, sin), its crest a little off its middle and
// one side steeper than the other.
function bank(field, [, x, y, z, long, wide, high, cos, sin, sx, sz, seed]) {
  const cx = x / U;
  const cy = y / U;
  const cz = z / U;
  const l = long / U;
  const w = wide / U;
  const h = high / U;
  const c = cos / 1000;
  const s = sin / 1000;
  const far = max(l, w) * 1.25 + 1;
  const { W, D } = field.world;
  const M = N + 2;
  const tops = new Float32Array(M * M);
  const feet = new Float32Array(M * M);
  const before = field.bricks.size;
  for (let bx = max(0, floor(cx - far)); bx <= min(W - 1, cx + far); bx++) {
    for (let bz = max(0, floor(cz - far)); bz <= min(D - 1, cz + far); bz++) {
      let lo = Infinity;
      let hi = -Infinity;
      let some = false;
      for (let i = 0; i < M; i++) {
        for (let k = 0; k < M; k++) {
          const px = bx + (i - 0.5) / N - cx;
          const pz = bz + (k - 0.5) / N - cz;
          const wob = grain(seed, px / 2.3 + 60, 0.5, pz / 2.3 + 60) * 0.16;
          const u = (px * c + pz * s) / l + wob;
          const v = (pz * c - px * s) / w + wob * 0.7;
          const lee = v + 0.24 * (1 - v * v);
          const d = u * u + (v > 1 || v < -1 ? v * v : lee * lee);
          const base = cy + (px * sx + pz * sz) / 100;
          const rough = grain(seed + 5, px / 1.1 + 60, 0.5, pz / 1.1 + 60) * 0.09 + grain(seed + 9, px / 4 + 60, 0.5, pz / 4 + 60) * 0.25 * h * max(0, 1 - d);
          const top = d < 1 ? h * (1 - d) * (1.5 - 0.5 * (1 - d)) + rough : -(d - 1) * 1.4 + rough;
          tops[i * M + k] = (base + top) * N;
          feet[i * M + k] = (base - 1.1) * N;
          if (top > -0.5) some = true;
          if (tops[i * M + k] < lo) lo = tops[i * M + k];
          if (tops[i * M + k] > hi) hi = tops[i * M + k];
        }
      }
      if (!some) continue;
      const foot = floor(feet[0] / N);
      for (let by = max(1, foot); by <= min(field.world.H - 1, floor((hi + 3) / N)); by++) {
        const key = (bx * D + bz) * field.world.H + by;
        const had = field.bricks.get(key);
        if (lo > (by + 1) * N + 3 && by > foot) {
          field.put(key, bx, by, bz, SOLID_SNOW, had?.c ?? null);
          continue;
        }
        const d = had ? had.d.slice() : new Uint8Array(N * N * N);
        for (let i = 0; i < N; i++) {
          for (let k = 0; k < N; k++) {
            const at = (i + 1) * M + k + 1;
            const gx = tops[at + M] - tops[at - M];
            const gz = tops[at + 1] - tops[at - 1];
            const lean = 1 / sqrt(1 + (gx * gx + gz * gz) / 4);
            for (let j = 0; j < N; j++) {
              const q = by * N + j + 0.5;
              const v = MID + min((tops[at] - q) * lean, q - feet[at]) * UNIT;
              const n = place(i, j, k);
              if (v > d[n]) d[n] = v >= MOST ? MOST : Math.round(v);
            }
          }
        }
        field.put(key, bx, by, bz, d, had?.c ?? null);
      }
    }
  }
  return field.bricks.size - before;
}

// ---------------------------------------------------------------- falling

// All the snow in one piece with the cell (i, j, k): { n (how many cells), marks
// (which, brick by brick), middle }, or null if there is none there, or more than `most`.
// stop(i, j, k): when it says yes to one of them, there is no need to know.
export function piece(field, i, j, k, { most = 200000, stop = null, marks = new Map() } = {}) {
  const { W, H, D } = field.world;
  const [wx, wy, wz] = [W * N, H * N, D * N];
  // Marks the cell if it is snow and was not yet.
  const mark = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= wx || y >= wy || z >= wz) return false;
    const key = ((x >> 4) * D + (z >> 4)) * H + (y >> 4);
    const b = field.bricks.get(key);
    if (!b) return false;
    const at = place(x & 15, y & 15, z & 15);
    if (b.d[at] <= MID) return false;
    let m = marks.get(key);
    if (!m) marks.set(key, (m = new Uint8Array(N * N * N)));
    if (m[at]) return false;
    m[at] = 1;
    return true;
  };
  if (!mark(i, j, k)) return null;
  const stack = [i, j, k];
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  while (stack.length) {
    const z = stack.pop();
    const y = stack.pop();
    const x = stack.pop();
    n++;
    sx += x;
    sy += y;
    sz += z;
    if (n > most || stop?.(x, y, z)) return null;
    if (mark(x, y + 1, z)) stack.push(x, y + 1, z);
    if (mark(x + 1, y, z)) stack.push(x + 1, y, z);
    if (mark(x - 1, y, z)) stack.push(x - 1, y, z);
    if (mark(x, y, z + 1)) stack.push(x, y, z + 1);
    if (mark(x, y, z - 1)) stack.push(x, y, z - 1);
    // (Down first: that is where the ground is.)
    if (mark(x, y - 1, z)) stack.push(x, y - 1, z);
  }
  return { n, marks, middle: [sx / n + 0.5, sy / n + 0.5, sz / n + 0.5] };
}

// Takes that piece out of the snow, with the air just round it.
function remove(field, { marks }) {
  const { H, D } = field.world;
  const isMarked = (x, y, z) => marks.get(((x >> 4) * D + (z >> 4)) * H + (y >> 4))?.[place(x & 15, y & 15, z & 15)] === 1;
  const near = new Set();
  for (const key of marks.keys()) {
    const y = key % H;
    const xz = (key - y) / H;
    const z = xz % D;
    const x = (xz - z) / D;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (field.brick(x + a, y + b, z + c)) near.add(((x + a) * D + (z + c)) * H + (y + b));
  }
  // (All worked out before any of it is changed.)
  const gone = new Map();
  for (const key of near) {
    const b = field.bricks.get(key);
    const mine = marks.get(key);
    let d = null;
    const [ox, oy, oz] = [b.x * N, b.y * N, b.z * N];
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < N; k++) {
        for (let j = 0; j < N; j++) {
          const at = place(i, j, k);
          const v = b.d[at];
          if (!v) continue;
          let clear = mine?.[at] === 1;
          if (!clear && v <= MID) {
            const [x, y, z] = [ox + i, oy + j, oz + k];
            let its = false;
            let others = false;
            for (let s = -2; s <= 2 && !others; s++) {
              if (!s) continue;
              for (let w = 0; w < 3; w++) {
                const [p, q, r] = w === 0 ? [x + s, y, z] : w === 1 ? [x, y + s, z] : [x, y, z + s];
                if (isMarked(p, q, r)) its = true;
                else if (field.value(p, q, r) > MID) others = true;
              }
            }
            clear = its && !others;
          }
          if (!clear) continue;
          d ??= b.d.slice();
          d[at] = 0;
        }
      }
    }
    if (d) gone.set(key, d);
  }
  for (const [key, d] of gone) {
    const b = field.bricks.get(key);
    field.put(key, b.x, b.y, b.z, d, b.c);
  }
}

// The pieces of snow round a place that has been cut (all within r cells of
// it) that nothing holds up any more. held(i, j, k): whether the ground, or
// something built, holds a cell up. Each as piece() gives it, with a cell of
// its own, `at`.
export function unheld(field, x, y, z, r, held) {
  const marks = new Map();
  const out = [];
  const seen = (i, j, k) => marks.get(((i >> 4) * field.world.D + (k >> 4)) * field.world.H + (j >> 4))?.[place(i & 15, j & 15, k & 15)] === 1;
  const step = max(1, floor(r / 5));
  for (let i = floor(x - r); i <= x + r; i += step) {
    for (let k = floor(z - r); k <= z + r; k += step) {
      for (let j = floor(y - r); j <= y + r; j += step) {
        if (field.value(i, j, k) <= MID || seen(i, j, k)) continue;
        const own = new Map();
        // (What reaches a piece that is held up is held up too; and it can
        // never reach one that is not.)
        const p = piece(field, i, j, k, { stop: (a, b, c) => held(a, b, c) || seen(a, b, c), marks: own });
        if (p) out.push({ ...p, at: [i, j, k] });
        for (const [key, m] of own) {
          const had = marks.get(key);
          if (!had) marks.set(key, m.slice());
          else for (let q = 0; q < m.length; q++) if (m[q]) had[q] = 1;
        }
      }
    }
  }
  return out;
}
