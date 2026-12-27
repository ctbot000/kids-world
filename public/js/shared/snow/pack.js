// Snow, made small: for an island's save and for whoever comes to visit
// (snow/index.js). A brick of it (field.js) is 4096 numbers, but nearly all
// of them can be told from those next to them: snow goes on in or out the way
// it was going. So each is guessed, and only how wrong the guess was is
// written down, by a range coder: the likelier a thing, the fewer bits it
// takes, down to hardly any. A brick of plain surface comes to about 200
// bytes, and comes back just as it was.
import { CELLS, MID, MOST, N } from './field.js';

// ---------------------------------------------------------------- the coder

// How likely each yes-or-no is to be "no", out of 2048; it learns as it goes.
const ONE = 2048;
const LEARN = 4;
const TOP = 2 ** 24;
const FULL = 2 ** 32;

class Writer {
  constructor() {
    this.low = 0;
    this.range = FULL - 1;
    this.held = 0;
    this.more = 0;
    this.first = true;
    this.bytes = [];
  }

  bit(odds, i, yes) {
    const p = odds[i];
    const bound = (this.range >>> 11) * p;
    if (yes) {
      this.low += bound;
      this.range -= bound;
      odds[i] = p - (p >> LEARN);
    } else {
      this.range = bound;
      odds[i] = p + ((ONE - p) >> LEARN);
    }
    while (this.range < TOP) {
      this.range *= 256;
      this.shift();
    }
  }

  shift() {
    if (this.low < 0xff000000 || this.low >= FULL) {
      const carry = this.low >= FULL ? 1 : 0;
      if (!this.first) this.bytes.push((this.held + carry) & 255);
      this.first = false;
      for (; this.more; this.more--) this.bytes.push((255 + carry) & 255);
      this.held = Math.floor(this.low / TOP) & 255;
    } else {
      this.more++;
    }
    this.low = (this.low % TOP) * 256;
  }

  end() {
    for (let i = 0; i < 5; i++) this.shift();
    // (Nothing after the end reads as noughts.)
    let n = this.bytes.length;
    while (n && !this.bytes[n - 1]) n--;
    return Uint8Array.from(this.bytes.slice(0, n));
  }
}

class Reader {
  constructor(bytes) {
    this.bytes = bytes;
    this.at = 0;
    this.range = FULL - 1;
    this.code = 0;
    for (let i = 0; i < 4; i++) this.code = this.code * 256 + this.next();
  }

  next() {
    return this.at < this.bytes.length ? this.bytes[this.at++] : 0;
  }

  bit(odds, i) {
    const p = odds[i];
    const bound = (this.range >>> 11) * p;
    let yes = 0;
    if (this.code >= bound) {
      this.code -= bound;
      this.range -= bound;
      odds[i] = p - (p >> LEARN);
      yes = 1;
    } else {
      this.range = bound;
      odds[i] = p + ((ONE - p) >> LEARN);
    }
    while (this.range < TOP) {
      this.range *= 256;
      this.code = this.code * 256 + this.next();
    }
    return yes;
  }
}

// ---------------------------------------------------------------- the guess

// What kind of place a cell is in, from the three before it (along x, z and
// y): all of them empty, all of them full, or how badly those were guessed.
const PLACES = 10;
// For each: whether the guess is right; which way it is wrong; how much.
const MUCH = 12;
const SIZE = PLACES * (2 + MUCH);

// (Learnt from snowmen, heaps, igloos and drifts: test/snow.test.js would be
// slower and saves bigger without, but no different.)
const FIRST = [
  2024, 2024, 243, 174, 189, 173, 185, 207, 218, 184, 139, 117, 91, 143,
  2024, 28, 383, 364, 355, 387, 435, 441, 491, 486, 525, 384, 266, 58,
  1702, 1057, 1703, 1079, 678, 671, 477, 606, 735, 602, 570, 655, 572, 537,
  804, 1041, 1441, 1312, 859, 726, 643, 688, 731, 713, 793, 703, 530, 582,
  646, 1037, 1044, 983, 747, 745, 681, 712, 710, 621, 595, 765, 634, 610,
  423, 1050, 611, 532, 485, 509, 471, 494, 481, 446, 412, 398, 369, 204,
  1517, 1283, 699, 389, 349, 380, 450, 567, 573, 549, 484, 416, 281, 118,
  721, 1256, 499, 455, 446, 468, 545, 589, 649, 599, 584, 460, 323, 197,
  573, 1132, 367, 346, 362, 421, 375, 346, 323, 247, 198, 122, 87, 266,
  493, 1118, 306, 319, 351, 419, 441, 451, 424, 389, 347, 311, 255, 216,
];

const start = () => Uint16Array.from(FIRST);

// Goes through nx * nz * ny cells, guessing each; `code(place, guess, at)`
// says (and keeps) what it really is.
function walk(v, wrong, nx, nz, ny, code) {
  const sx = nz * ny;
  const sz = ny;
  for (let x = 0; x < nx; x++) {
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        const at = (x * nz + z) * ny + y;
        let guess;
        let p = 0;
        let e = 0;
        let n = 0;
        let empty = 0;
        let full = 0;
        const look = (i) => {
          const q = v[i];
          n++;
          if (q === 0) empty++;
          else if (q === MOST) full++;
          e += wrong[i];
          return q;
        };
        if (x && z && y) {
          const a = look(at - sx);
          const b = look(at - sz);
          const c = look(at - 1);
          guess = a + b + c - v[at - sx - sz] - v[at - sx - 1] - v[at - sz - 1] + v[at - sx - sz - 1];
        } else if (x && z) guess = look(at - sx) + look(at - sz) - v[at - sx - sz];
        else if (x && y) guess = look(at - sx) + look(at - 1) - v[at - sx - 1];
        else if (z && y) guess = look(at - sz) + look(at - 1) - v[at - sz - 1];
        else {
          const step = x ? sx : z ? sz : 1;
          const k = x || z || y;
          if (!k) guess = Math.floor(MID);
          else guess = k > 1 ? 2 * look(at - step) - v[at - 2 * step] : look(at - step);
        }
        if (guess < 0) guess = 0;
        else if (guess > MOST) guess = MOST;
        if (n && empty === n) p = 0;
        else if (n && full === n) p = 1;
        else {
          p = 2 + Math.min(3, n ? Math.floor((e * 1.5) / n) : 3);
          if (empty || full) p += 4;
        }
        code(p, guess, at);
      }
    }
  }
}

export function packCells(v, nx = N, nz = N, ny = N, odds = start()) {
  const out = new Writer();
  const wrong = new Uint8Array(v.length);
  walk(v, wrong, nx, nz, ny, (p, guess, at) => {
    const o = p * (2 + MUCH);
    const off = v[at] - guess;
    out.bit(odds, o, off !== 0);
    if (!off) return;
    // (At an end there is only one way to be wrong.)
    if (guess > 0 && guess < MOST) out.bit(odds, o + 1, off > 0);
    const much = Math.abs(off);
    wrong[at] = Math.min(4, much);
    let i = 1;
    for (; i < much; i++) out.bit(odds, o + 1 + Math.min(MUCH, i), 1);
    if (i < (off > 0 ? MOST - guess : guess)) out.bit(odds, o + 1 + Math.min(MUCH, i), 0);
  });
  return out.end();
}

export function unpackCells(bytes, nx = N, nz = N, ny = N) {
  const odds = start();
  const from = new Reader(bytes);
  const v = new Uint8Array(nx * nz * ny);
  const wrong = new Uint8Array(v.length);
  walk(v, wrong, nx, nz, ny, (p, guess, at) => {
    const o = p * (2 + MUCH);
    if (!from.bit(odds, o)) {
      v[at] = guess;
      return;
    }
    const up = guess <= 0 ? 1 : guess >= MOST ? 0 : from.bit(odds, o + 1);
    const most = up ? MOST - guess : guess;
    let i = 1;
    while (i < most && from.bit(odds, o + 1 + Math.min(MUCH, i))) i++;
    wrong[at] = Math.min(4, i);
    v[at] = up ? guess + i : guess - i;
  });
  return v;
}

// The colours of a brick: only of the cells at its surface.
export function packColours(d, c) {
  const out = new Writer();
  const odds = new Uint16Array(3 + 32 * 2).fill(ONE / 2);
  let was = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!d[i] || d[i] === MOST) continue;
    out.bit(odds, was ? 1 : 0, c[i] !== was);
    if (c[i] === was) continue;
    was = c[i];
    tree(was >> 4, 4, (at, bit) => out.bit(odds, 3 + at, bit));
    tree(was & 15, 4, (at, bit) => out.bit(odds, 35 + at, bit));
  }
  return out.end();
}

export function unpackColours(d, bytes) {
  const from = new Reader(bytes);
  const odds = new Uint16Array(3 + 32 * 2).fill(ONE / 2);
  const c = new Uint8Array(CELLS);
  const untree = (o) => {
    let at = 1;
    for (let i = 0; i < 4; i++) at = at * 2 + from.bit(odds, o + at);
    return at - 16;
  };
  let was = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!d[i] || d[i] === MOST) continue;
    if (from.bit(odds, was ? 1 : 0)) was = (untree(3) << 4) | untree(35);
    c[i] = was;
  }
  return c;
}

function tree(v, bits, bit) {
  let at = 1;
  for (let i = bits - 1; i >= 0; i--) {
    const b = (v >> i) & 1;
    bit(at, b);
    at = at * 2 + b;
  }
}

// ---------------------------------------------------------------- a list

// Many of them one after another, each with a number of its own: [[number,
// bytes], ...], the numbers going up.
export function packList(list) {
  const out = [];
  const number = (n) => {
    while (n >= 128) {
      out.push((n % 128) | 128);
      n = Math.floor(n / 128);
    }
    out.push(n);
  };
  let was = 0;
  for (const [key, bytes] of list) {
    number(key - was);
    was = key;
    number(bytes.length);
    for (const b of bytes) out.push(b);
  }
  return Uint8Array.from(out);
}

export function unpackList(bytes) {
  const list = [];
  let at = 0;
  const number = () => {
    let n = 0;
    let k = 1;
    for (;;) {
      if (at >= bytes.length) throw new Error('snow cut short');
      const b = bytes[at++];
      n += (b & 127) * k;
      if (b < 128) return n;
      k *= 128;
      if (k > 2 ** 40) throw new Error('not snow');
    }
  };
  let key = 0;
  while (at < bytes.length) {
    key += number();
    const n = number();
    if (at + n > bytes.length) throw new Error('snow cut short');
    list.push([key, bytes.subarray(at, at + n)]);
    at += n;
  }
  return list;
}
