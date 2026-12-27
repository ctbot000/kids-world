// A skin over made snow (shared/snow/field.js), brick by brick: a net with a
// knot in every little cube of cells the snow's surface goes through (naive
// surface nets), pulled tight to where it is just as much in as out. Near you
// it is as fine as the snow itself, further off every other cell, or every
// fourth.
//
// And how open to the light from all round each place on it is (Openness), by
// how much made snow is in the way of it: dim in a hollow, blue in an igloo.
import { EMPTY, MID, N, SOLID_SNOW } from '../../../shared/snow/field.js';

const { abs, floor, max, min, round, sqrt } = Math;

// ---------------------------------------------------------------- its cells

// How many cells round a brick are looked at too: for its net to join on to
// the next brick's, and for the way its surface faces.
const PAD = { 1: 4, 2: 4, 4: 4 };
const cells = new Uint8Array(48 ** 3);
const paint = new Uint8Array(48 ** 3);
const coarse = new Float32Array(16 ** 3);

// The cells of a brick and `pad` more round it, into `out` (up a column
// first); of: 'd' its values, 'c' its colours. Returns whether there are any.
function gather(field, bx, by, bz, pad, of, out) {
  const S = N + 2 * pad;
  let any = false;
  for (let a = -1; a <= 1; a++) {
    const i0 = a < 0 ? 0 : a ? pad + N : pad;
    const i1 = a < 0 ? pad : a ? S : pad + N;
    for (let c = -1; c <= 1; c++) {
      const k0 = c < 0 ? 0 : c ? pad + N : pad;
      const k1 = c < 0 ? pad : c ? S : pad + N;
      for (let b = -1; b <= 1; b++) {
        const j0 = b < 0 ? 0 : b ? pad + N : pad;
        const j1 = b < 0 ? pad : b ? S : pad + N;
        const from = field.brick(bx + a, by + b, bz + c)?.[of] ?? null;
        if (from) any = true;
        const flat = !from || from === EMPTY ? 0 : from === SOLID_SNOW ? 63 : -1;
        for (let i = i0; i < i1; i++) {
          for (let k = k0; k < k1; k++) {
            const t = (i * S + k) * S;
            if (flat >= 0) {
              for (let j = j0; j < j1; j++) out[t + j] = flat;
              continue;
            }
            const s = (((i - pad - a * N) << 8) | ((k - pad - c * N) << 4)) - pad - b * N;
            for (let j = j0; j < j1; j++) out[t + j] = from[s + j];
          }
        }
      }
    }
  }
  return any;
}

// The same at every step-th cell, each the mean of those it stands for.
function thin(S, step, to) {
  const n = S / step;
  const share = 1 / (step * step * step);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        let sum = 0;
        for (let a = 0; a < step; a++) for (let c = 0; c < step; c++) for (let b = 0; b < step; b++) sum += cells[((i * step + a) * S + k * step + c) * S + j * step + b];
        to[(i * n + k) * n + j] = sum * share;
      }
    }
  }
}

// ---------------------------------------------------------------- the net

let pos = new Float32Array(3 * 6000);
let lean = new Int8Array(4 * 6000);
let tint = new Uint8Array(4 * 6000);
let hid = new Uint8Array(6000);
const idx = new Uint16Array(6 * 16000);
const knots = new Uint16Array(20 ** 3);
const flags = new Uint8Array(24 * 24);

// v: the values, S a side; at (x, y, z) in cells from its corner.
let V = cells;
let SIDE = 24;
function tri(x, y, z) {
  const top = SIDE - 1.001;
  x = x < 0 ? 0 : x > top ? top : x;
  y = y < 0 ? 0 : y > top ? top : y;
  z = z < 0 ? 0 : z > top ? top : z;
  const i = x | 0;
  const j = y | 0;
  const k = z | 0;
  const u = x - i;
  const v = y - j;
  const w = z - k;
  const a = (i * SIDE + k) * SIDE + j;
  const b = a + SIDE;
  const c = a + SIDE * SIDE;
  const d = c + SIDE;
  const p = (V[a] + (V[a + 1] - V[a]) * v) * (1 - w) + (V[b] + (V[b + 1] - V[b]) * v) * w;
  const q = (V[c] + (V[c + 1] - V[c]) * v) * (1 - w) + (V[d] + (V[d + 1] - V[d]) * v) * w;
  return p + (q - p) * u;
}

// The net over a brick's own part of the snow, by its corner, in blocks:
// { n: how many knots, pos, lean (which way each faces, and how rough it is
// there), tint (its colour, and how much of it is ice), idx }, or null.
// step: 1, 2 or 4 cells to a knot. dyes: [r, g, b] (0 to 1) by colour, `iced`
// the one that is ice. low(x, z): under which height nothing of it is seen
// (in the ground), or null.
export function netOf(field, bx, by, bz, step, dyes, iced, low = null) {
  const pad = PAD[step];
  // (Four of the wider cells round it, too: those of its neighbours' as well.)
  const wide = step === 4 ? 16 : pad * step;
  gather(field, bx, by, bz, wide, 'd', cells);
  const n = N / step;
  const S = n + 2 * pad;
  if (step === 1) V = cells;
  else {
    thin(N + 2 * wide, step, coarse);
    V = coarse;
  }
  SIDE = S;
  const dyed = colours(field, bx, by, bz) && gather(field, bx, by, bz, wide, 'c', paint);
  const PS = N + 2 * wide;
  // (The wider nets reach a little into their neighbours, for no gap to show
  // where one meets another that is finer.)
  const e0 = pad - (step === 1 ? 0 : 1);
  const e1 = pad + n + (step === 1 ? 0 : 1);
  const c0 = e0 - 1;
  const w = e1 - c0;
  for (let i = c0; i <= e1; i++) {
    for (let k = c0; k <= e1; k++) {
      const t = (i * S + k) * S;
      let f = 0;
      for (let j = c0; j <= e1 && f !== 3; j++) f |= V[t + j] > MID ? 1 : 2;
      flags[(i - c0) * 24 + k - c0] = f;
    }
  }
  let count = 0;
  for (let i = c0; i < e1; i++) {
    for (let k = c0; k < e1; k++) {
      const g = (i - c0) * 24 + k - c0;
      const f = flags[g] | flags[g + 1] | flags[g + 24] | flags[g + 25];
      const row = ((i - c0) * w + k - c0) * w - c0;
      if (f !== 3) {
        for (let j = c0; j < e1; j++) knots[row + j] = 0;
        continue;
      }
      for (let j = c0; j < e1; j++) {
        const a = (i * S + k) * S + j;
        const v0 = V[a] - MID;
        const v1 = V[a + 1] - MID;
        const v2 = V[a + S] - MID;
        const v3 = V[a + S + 1] - MID;
        const b = a + S * S;
        const v4 = V[b] - MID;
        const v5 = V[b + 1] - MID;
        const v6 = V[b + S] - MID;
        const v7 = V[b + S + 1] - MID;
        const m = (v0 > 0 ? 1 : 0) | (v1 > 0 ? 2 : 0) | (v2 > 0 ? 4 : 0) | (v3 > 0 ? 8 : 0) | (v4 > 0 ? 16 : 0) | (v5 > 0 ? 32 : 0) | (v6 > 0 ? 64 : 0) | (v7 > 0 ? 128 : 0);
        knots[row + j] = 0;
        if (m === 0 || m === 255) continue;
        // (Corners: 1 up, 2 along z, 4 along x.) The middle of where its
        // edges go through the surface.
        let x = 0;
        let y = 0;
        let z = 0;
        let q = 0;
        if (v0 > 0 !== v1 > 0) (y += v0 / (v0 - v1)), q++;
        if (v2 > 0 !== v3 > 0) (y += v2 / (v2 - v3)), z++, q++;
        if (v4 > 0 !== v5 > 0) (y += v4 / (v4 - v5)), x++, q++;
        if (v6 > 0 !== v7 > 0) (y += v6 / (v6 - v7)), x++, z++, q++;
        if (v0 > 0 !== v2 > 0) (z += v0 / (v0 - v2)), q++;
        if (v1 > 0 !== v3 > 0) (z += v1 / (v1 - v3)), y++, q++;
        if (v4 > 0 !== v6 > 0) (z += v4 / (v4 - v6)), x++, q++;
        if (v5 > 0 !== v7 > 0) (z += v5 / (v5 - v7)), x++, y++, q++;
        if (v0 > 0 !== v4 > 0) (x += v0 / (v0 - v4)), q++;
        if (v1 > 0 !== v5 > 0) (x += v1 / (v1 - v5)), y++, q++;
        if (v2 > 0 !== v6 > 0) (x += v2 / (v2 - v6)), z++, q++;
        if (v3 > 0 !== v7 > 0) (x += v3 / (v3 - v7)), y++, z++, q++;
        x = i + x / q;
        y = j + y / q;
        z = k + z / q;
        // Which way it faces, close to and a little wider: rough where those
        // are not the same.
        let nx = tri(x - 1, y, z) - tri(x + 1, y, z);
        let ny = tri(x, y - 1, z) - tri(x, y + 1, z);
        let nz = tri(x, y, z - 1) - tri(x, y, z + 1);
        let l = sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        let rough = 0;
        if (step === 1) {
          const ax = tri(x - 2.2, y, z) - tri(x + 2.2, y, z);
          const ay = tri(x, y - 2.2, z) - tri(x, y + 2.2, z);
          const az = tri(x, y, z - 2.2) - tri(x, y, z + 2.2);
          l = sqrt(ax * ax + ay * ay + az * az) || 1;
          rough = min(1, max(0, 1 - (nx * ax + ny * ay + nz * az) / l) * 9);
        } else rough = 0.3;
        if (count * 4 >= tint.length) grow();
        const o = count * 3;
        const unit = step / N;
        pos[o] = (x - pad + 0.5) * unit;
        pos[o + 1] = (y - pad + 0.5) * unit;
        pos[o + 2] = (z - pad + 0.5) * unit;
        hid[count] = low && by + pos[o + 1] < low(bx + pos[o], bz + pos[o + 2]) ? 1 : 0;
        const p = count * 4;
        lean[p] = round(nx * 127);
        lean[p + 1] = round(ny * 127);
        lean[p + 2] = round(nz * 127);
        lean[p + 3] = round(rough * 127);
        if (dyed) shade(p, x, y, z, m, step, PS, dyes, iced, wide - pad * step);
        else {
          tint[p] = tint[p + 1] = tint[p + 2] = 255;
          tint[p + 3] = 0;
        }
        knots[row + j] = ++count;
      }
    }
  }
  if (!count) return null;
  let faces = 0;
  const at = (i, j, k) => knots[((i - c0) * w + k - c0) * w + j - c0] - 1;
  const quad = (a, b, c, d, turn) => {
    if (hid[a] && hid[b] && hid[c] && hid[d]) return;
    if (turn) [b, d] = [d, b];
    // (Across the shorter way.)
    const [A, B, C, D] = [a * 3, b * 3, c * 3, d * 3];
    const ac = (pos[A] - pos[C]) ** 2 + (pos[A + 1] - pos[C + 1]) ** 2 + (pos[A + 2] - pos[C + 2]) ** 2;
    const bd = (pos[B] - pos[D]) ** 2 + (pos[B + 1] - pos[D + 1]) ** 2 + (pos[B + 2] - pos[D + 2]) ** 2;
    if (ac <= bd) {
      idx[faces++] = a;
      idx[faces++] = b;
      idx[faces++] = c;
      idx[faces++] = a;
      idx[faces++] = c;
      idx[faces++] = d;
    } else {
      idx[faces++] = b;
      idx[faces++] = c;
      idx[faces++] = d;
      idx[faces++] = b;
      idx[faces++] = d;
      idx[faces++] = a;
    }
  };
  for (let i = e0; i < e1; i++) {
    for (let k = e0; k < e1; k++) {
      const g = (i - c0) * 24 + k - c0;
      if ((flags[g] | flags[g + 1] | flags[g + 24]) !== 3) continue;
      for (let j = e0; j < e1; j++) {
        const a = (i * S + k) * S + j;
        const here = V[a] > MID;
        if (here !== V[a + S * S] > MID) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !here);
        if (here !== V[a + 1] > MID) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !here);
        if (here !== V[a + S] > MID) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !here);
      }
    }
  }
  if (!faces) return null;
  return { n: count, pos: pos.slice(0, count * 3), lean: lean.slice(0, count * 4), tint: tint.slice(0, count * 4), idx: idx.slice(0, faces) };
}

function grow() {
  const more = (a, T) => {
    const b = new T(a.length * 2);
    b.set(a);
    return b;
  };
  pos = more(pos, Float32Array);
  lean = more(lean, Int8Array);
  tint = more(tint, Uint8Array);
  hid = more(hid, Uint8Array);
}

const colours = (field, x, y, z) => {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (field.brick(x + a, y + b, z + c)?.c) return true;
  return false;
};

// The colour of the snow at a knot: the mean of the cells round it that are
// in the snow.
function shade(p, x, y, z, m, step, S, dyes, iced, off) {
  let [r, g, b, ice, many] = [0, 0, 0, 0, 0];
  const i = floor(x) * step + off;
  const j = floor(y) * step + off;
  const k = floor(z) * step + off;
  for (let q = 0; q < 8; q++) {
    if (!(m & (1 << q))) continue;
    const c = paint[((i + (q & 4 ? step : 0)) * S + k + (q & 2 ? step : 0)) * S + j + (q & 1 ? step : 0)];
    many++;
    const which = c >> 4;
    if (!which) {
      r += 1;
      g += 1;
      b += 1;
      continue;
    }
    const much = ((c & 15) / 15) ** 0.6;
    if (which === iced) ice += much;
    const d = dyes[which];
    r += 1 + (d[0] - 1) * much;
    g += 1 + (d[1] - 1) * much;
    b += 1 + (d[2] - 1) * much;
  }
  if (!many) [r, g, b, many] = [1, 1, 1, 1];
  tint[p] = round((r / many) * 255);
  tint[p + 1] = round((g / many) * 255);
  tint[p + 2] = round((b / many) * 255);
  tint[p + 3] = round((ice / many) * 255);
}

// Which of a brick's cells are not as they were: [i0, i1, j0, j1, k0, k1]
// (the last ones too), or null. The arrays are never written to again, once
// they are a brick's (field.js), so the old one is still what it was.
export function changed(was, now) {
  if (was === now) return null;
  let [i0, i1, j0, j1, k0, k1] = [16, -1, 16, -1, 16, -1];
  for (let n = 0; n < was.length; n++) {
    if (was[n] === now[n]) continue;
    const i = n >> 8;
    const k = (n >> 4) & 15;
    const j = n & 15;
    if (i < i0) i0 = i;
    if (i > i1) i1 = i;
    if (j < j0) j0 = j;
    if (j > j1) j1 = j;
    if (k < k0) k0 = k;
    if (k > k1) k1 = k;
  }
  return i1 < 0 ? null : [i0, i1, j0, j1, k0, k1];
}

// ---------------------------------------------------------------- the light

// How many places a block it is looked at in, and how far a ray looks (those).
const Q = 4;
const FAR = 11;
// The ways it looks: along the axes, to the corners and to the edges between.
const WAYS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
  const l = sqrt(x * x + y * y + z * z);
  if (l) WAYS.push([x / l, y / l, z / l]);
}
// The box round a brick (or a column) that is looked at: how many of those
// places a side.
const M = Q + 2 + 2 * FAR;
const from = 1 + FAR;
const near = new Uint8Array(M * M * M);
// What has been found out: how open each place in the brick or right beside
// it is, on the whole and the more so to which way.
const L = Q + 2;
const lit = new Float32Array(L * L * L * 4);
const STEPS = WAYS.map(([x, y, z]) => Array.from({ length: FAR }, (_, t) => (round(x * (t + 1)) * M + round(z * (t + 1))) * M + round(y * (t + 1))));
// How much gets through a place full of snow, and what one with this much in
// it (of 255) lets by.
const THROUGH = 0.24;
const BY = Float32Array.from({ length: 256 }, (_, v) => THROUGH ** (v / 255));

export class Openness {
  constructor(field) {
    this.field = field;
    // How full each of the 4 × 4 × 4 parts of a brick is, by its key.
    this.parts = new Map();
  }

  // A brick has changed.
  forget(key) {
    this.parts.delete(key);
  }

  part(b) {
    let p = this.parts.get(b.key);
    if (p) return p;
    p = new Uint8Array(64);
    const { d } = b;
    if (d === SOLID_SNOW) p.fill(255);
    else {
      for (let i = 0; i < 4; i++) {
        for (let k = 0; k < 4; k++) {
          for (let j = 0; j < 4; j++) {
            let sum = 0;
            for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) {
              const s = ((i * 4 + a) << 8) | ((k * 4 + c) << 4) | (j * 4);
              sum += d[s] + d[s + 1] + d[s + 2] + d[s + 3];
            }
            // (As much as is well inside of it, not the haze round it.)
            const v = sum / 64 / 63;
            p[((i << 2) | k) * 4 + j] = 255 * min(1, max(0, (v - 0.12) * 1.3));
          }
        }
      }
    }
    this.parts.set(b.key, p);
    return p;
  }

  // Looks round the block (bx, by, bz): at() is about there from then on.
  // Returns whether there is any snow in sight.
  look(bx, by, bz) {
    this.x = bx;
    this.y = by;
    this.z = bz;
    near.fill(0);
    lit.fill(-1);
    const r = Math.ceil((FAR + 1) / Q);
    let any = false;
    for (let a = -r; a <= r; a++) {
      for (let c = -r; c <= r; c++) {
        for (let b = -r; b <= r; b++) {
          const brick = this.field.brick(bx + a, by + b, bz + c);
          if (!brick) continue;
          any = true;
          const p = this.part(brick);
          for (let i = 0; i < 4; i++) {
            const x = from + a * Q + i;
            if (x < 0 || x >= M) continue;
            for (let k = 0; k < 4; k++) {
              const z = from + c * Q + k;
              if (z < 0 || z >= M) continue;
              for (let j = 0; j < 4; j++) {
                const y = from + b * Q + j;
                if (y >= 0 && y < M) near[(x * M + z) * M + y] = p[((i << 2) | k) * 4 + j];
              }
            }
          }
        }
      }
    }
    this.any = any;
    return any;
  }

  // One place's (i, j, k from -1 to 4): its four numbers in `lit`.
  place(i, j, k) {
    const o = (((i + 1) * L + k + 1) * L + j + 1) * 4;
    if (lit[o] >= 0) return o;
    const c = ((from + i) * M + from + k) * M + from + j;
    let [s, x, y, z] = [0, 0, 0, 0];
    for (let w = 0; w < WAYS.length; w++) {
      const steps = STEPS[w];
      let t = 1;
      for (let q = 0; q < FAR && t > 0.02; q++) {
        const v = near[c + steps[q]];
        if (v) t *= BY[v];
      }
      const way = WAYS[w];
      s += t;
      x += t * way[0];
      y += t * way[1];
      z += t * way[2];
    }
    const n = WAYS.length;
    lit[o] = s / n;
    lit[o + 1] = x / n;
    lit[o + 2] = y / n;
    lit[o + 3] = z / n;
    return o;
  }

  // How open it is at a point of that block's (or just beside it) to one
  // that faces (nx, ny, nz): 0 to 1.
  at(px, py, pz, nx, ny, nz) {
    if (!this.any) return 1;
    // (A little way out from the surface, so as not to look from inside it.)
    const x = min(Q - 0.001, max(-0.999, (px - this.x + nx * 0.2) * Q - 0.5));
    const y = min(Q - 0.001, max(-0.999, (py - this.y + ny * 0.2) * Q - 0.5));
    const z = min(Q - 0.001, max(-0.999, (pz - this.z + nz * 0.2) * Q - 0.5));
    const i = floor(x);
    const j = floor(y);
    const k = floor(z);
    let sum = 0;
    let all = 0;
    for (let q = 0; q < 8; q++) {
      const a = i + (q >> 2);
      const b = j + (q & 1);
      const c = k + ((q >> 1) & 1);
      let w = (q & 4 ? x - i : 1 - x + i) * (q & 1 ? y - j : 1 - y + j) * (q & 2 ? z - k : 1 - z + k);
      if (w < 1e-4) continue;
      // (Places in the snow itself see nothing: the others tell more.)
      w *= 1.02 - near[((from + a) * M + from + c) * M + from + b] / 255;
      const o = this.place(a, b, c);
      sum += w * (lit[o] + 2 * max(-lit[o] / 2, lit[o + 1] * nx + lit[o + 2] * ny + lit[o + 3] * nz));
      all += w;
    }
    return min(1, max(0, all > 0 ? sum / all : 1));
  }
}

export const OPEN_REACH = FAR / Q;
