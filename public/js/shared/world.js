// The world is a box of cells, two bytes each: which block is there. Cells are
// stored column by column (y runs fastest), which keeps a column's blocks
// together and makes the run-length encoding of a whole island tiny.
import { AIR, MAGIC_FLOOR, MICRO, SOLID, isKnown } from './blocks.js';
import { cleanIslandName } from './words.js';

export const CHUNK = 16;
// The kinds of island drawn as the real thing (render/life/): a Real Island,
// and a Dragon Race Island.
export const lifelike = (theme) => theme === 'real' || theme === 'skyrace' || theme === 'realsnow';
// A Grow Island's world (grow.js) grows by whole steps this wide, up to
// this wide, and this big all told (a long thin island may be far longer
// than a square one), where every other island is at most 512 a side.
export const GROW_STEP = 16;
export const GROW_MAX_SIDE = 4096;
export const GROW_MAX_AREA = 1024 * 1024;

export class World {
  constructor({ W = 128, H = 64, D = 128, sea = 20, theme = 'sunny', seed = 1, name = 'My Island', spawn = null, blocks = null, inn = 0 } = {}) {
    this.W = W;
    this.H = H;
    this.D = D;
    this.sea = sea;
    this.theme = theme;
    this.seed = seed;
    this.name = name;
    // A Dragon Race Island with its hotel and café built (skyinn.js), or seen to
    // have no room for them any more: 1.
    this.inn = inn;
    this.spawn = spawn ?? { x: W / 2 + 0.5, y: sea + 4, z: D / 2 + 0.5 };
    this.blocks = blocks ?? new Uint16Array(W * H * D);
    // The micro bricks in its MICRO blocks, by cell index (shared/micro.js).
    this.micro = new Map();
    this.chunksX = Math.ceil(W / CHUNK);
    this.chunksZ = Math.ceil(D / CHUNK);
    // Called as onSet(x, y, z, before, after) for every change.
    this.onSet = null;
    // Out past its sides, the lanes of its sea bridges (sea-bridges.js
    // setLanes): beyond(x, y, z), the block in a cell out there, and
    // hold(body), which holds a body out on one to it (or says it is not).
    this.lanes = [];
    this.beyond = null;
    this.hold = null;
    // How high the snow holds everyone up, where things are made of it
    // (snow/walk.js).
    this.foot = null;
  }

  index(x, y, z) {
    return (x * this.D + z) * this.H + y;
  }

  inBounds(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.W && y < this.H && z < this.D;
  }

  // Below the world is solid magic floor; beside and above it is air (but
  // for its sea bridges' lanes beside it).
  get(x, y, z) {
    if (y < 0) return MAGIC_FLOOR;
    if (x < 0 || z < 0 || x >= this.W || z >= this.D || y >= this.H) return this.beyond !== null && y < this.H ? this.beyond(x, y, z) : AIR;
    return this.blocks[(x * this.D + z) * this.H + y];
  }

  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return -1;
    const i = (x * this.D + z) * this.H + y;
    const before = this.blocks[i];
    if (before === id) return before;
    this.blocks[i] = id;
    // A block of micro bricks picked up or built over: they go with it.
    if (before === MICRO) this.micro.delete(i);
    this.onSet?.(x, y, z, before, id);
    return before;
  }

  // The y of the highest solid block in a column, or -1.
  top(x, z) {
    if (x < 0 || z < 0 || x >= this.W || z >= this.D) return -1;
    const base = (x * this.D + z) * this.H;
    for (let y = this.H - 1; y >= 0; y--) if (SOLID[this.blocks[base + y]]) return y;
    return -1;
  }

  // The highest solid block at or below y, or -1.
  groundBelow(x, y, z) {
    if (x < 0 || z < 0 || x >= this.W || z >= this.D) return -1;
    const base = (x * this.D + z) * this.H;
    for (let yy = Math.min(y, this.H - 1); yy >= 0; yy--) if (SOLID[this.blocks[base + yy]]) return yy;
    return -1;
  }

  meta() {
    return { W: this.W, H: this.H, D: this.D, sea: this.sea, theme: this.theme, seed: this.seed, name: this.name, spawn: { ...this.spawn }, ...(this.inn ? { inn: 1 } : {}) };
  }

  encode() {
    return encodeBlocks(this.blocks, this.W, this.H, this.D);
  }

  static decode(meta, data) {
    const m = normalizeMeta(meta);
    const blocks = decodeBlocks(data, m.W, m.H, m.D);
    return new World({ ...m, blocks });
  }

  clone() {
    const w = new World({ ...this.meta(), blocks: this.blocks.slice() });
    for (const [k, grid] of this.micro) w.micro.set(k, grid.slice());
    return w;
  }
}

export function normalizeMeta(meta) {
  const int = (v, lo, hi, fallback) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fallback);
  const theme = ['sunny', 'real', 'snowy', 'candy', 'desert', 'volcano', 'park', 'race', 'zoo', 'escape', 'flat', 'grow', 'dunes', 'crystal', 'hollow', 'works', 'spires', 'tulip', 'maple', 'honey', 'jungle', 'lagoon', 'moor', 'vale', 'wildcoast', 'wildwood', 'wildfalls', 'wildpeak', 'wildfen', 'toonbay', 'toonwood', 'tooncanyon', 'toonpeak', 'toonstorm', 'nodpillow', 'nodgarden', 'nodmusic', 'nodclock', 'nodmare', 'nodsoulstar', 'nodsoulrainbow', 'nodsoulwild', 'nodsoulbells', 'nodsoultoon', 'nodsoulnod', 'nodsoulbook', 'nodsoulkingdom', 'nodsoulmelody', 'bookmeadow', 'bookharbor', 'bookturret', 'bookstarry', 'bookinkwell', 'lostverdant', 'lostlagoon', 'lostcanyon', 'lostpeaks', 'lostcitadel', 'gigbongo', 'gigwhistle', 'gigoompah', 'gigdisco', 'gighumdrum', 'skyrace', 'realsnow'].includes(meta?.theme) ? meta.theme : 'sunny';
  const grow = theme === 'grow';
  // A Grow Island's world is whole steps a side. Any island may grow as
  // big as one (the AI friend's does, server/widen.js), no bigger.
  const side = (v) => {
    const n = int(v, 16, GROW_MAX_SIDE, grow ? 5 * GROW_STEP : 128);
    return grow ? Math.max(GROW_STEP, n - (n % GROW_STEP)) : n;
  };
  let W = side(meta?.W);
  const H = int(meta?.H, 16, 128, 64);
  let D = side(meta?.D);
  if (W * D > GROW_MAX_AREA) W = D = grow ? 5 * GROW_STEP : 128;
  const sea = int(meta?.sea, 1, H - 2, Math.min(20, H - 2));
  const spawn = meta?.spawn;
  const finite = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
  return {
    W,
    H,
    D,
    sea,
    theme,
    seed: Number.isInteger(meta?.seed) ? meta.seed >>> 0 : 1,
    name: cleanIslandName(meta?.name) || 'My Island',
    ...(meta?.inn && theme === 'skyrace' ? { inn: 1 } : {}),
    spawn: {
      x: finite(spawn?.x, 0.5, W - 0.5, W / 2),
      y: finite(spawn?.y, 1, H, sea + 4),
      z: finite(spawn?.z, 0.5, D - 0.5, D / 2),
      // The way to look on arriving, as a camera yaw, where an island has a
      // view to show (the CTB island's office): none on most islands.
      ...(Number.isFinite(spawn?.yaw) ? { yaw: spawn.yaw } : {}),
    },
  };
}

// ---------------------------------------------------------------- encoding
// Runs of equal cells as (block, length) pairs, both as varints, then base64,
// after FORMAT. An island saved before block ids outgrew a byte has no FORMAT
// in front and its block as one byte, and is still read. The cells are read layer by layer (y slowest), so the solid stone
// deep down and the empty sky above each come out as a handful of long runs.
// Both ways walk the cells in plain loops: a generator handing them out one by
// one made encoding or decoding an island three to seven times as slow.

export const FORMAT = 'w2:';

export function encodeBlocks(blocks, W, H, D) {
  const out = [];
  let prev = -1;
  let run = 0;
  const varint = (n) => {
    while (n >= 0x80) {
      out.push((n & 0x7f) | 0x80);
      n >>>= 7;
    }
    out.push(n);
  };
  const flush = () => {
    if (run === 0) return;
    varint(prev);
    varint(run);
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const id = blocks[(x * D + z) * H + y];
        if (id === prev) {
          run++;
        } else {
          flush();
          prev = id;
          run = 1;
        }
      }
    }
  }
  flush();
  return FORMAT + bytesToBase64(Uint8Array.from(out));
}

export function decodeBlocks(data, W, H, D) {
  if (typeof data !== 'string') throw new Error('The island data is missing.');
  const size = W * H * D;
  const wide = data.startsWith(FORMAT);
  const bytes = base64ToBytes(wide ? data.slice(FORMAT.length) : data);
  const blocks = new Uint16Array(size);
  const varint = () => {
    let n = 0;
    let shift = 0;
    for (;;) {
      if (i >= bytes.length) throw new Error('The island data is cut short.');
      const b = bytes[i++];
      n += (b & 0x7f) * 2 ** shift;
      if (!(b & 0x80)) return n;
      shift += 7;
      if (shift > 35) throw new Error('The island data is damaged.');
    }
  };
  // The next cell to fill, layer by layer as encodeBlocks read them.
  let x = 0;
  let y = 0;
  let z = 0;
  let at = 0;
  let i = 0;
  while (i < bytes.length) {
    const raw = wide ? varint() : bytes[i++];
    const run = varint();
    if (run < 1 || at + run > size) throw new Error('The island data does not fit this island.');
    const id = isKnown(raw) ? raw : AIR;
    for (let k = 0; k < run; k++) {
      blocks[(x * D + z) * H + y] = id;
      if (++z < D) continue;
      z = 0;
      if (++x < W) continue;
      x = 0;
      y++;
    }
    at += run;
  }
  if (at !== size) throw new Error('The island data is incomplete.');
  return blocks;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Int16Array(128).fill(-1);
for (let i = 0; i < B64.length; i++) B64_INDEX[B64.charCodeAt(i)] = i;

export function bytesToBase64(bytes) {
  const parts = [];
  let chunk = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    chunk += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
    if (chunk.length >= 8192) {
      parts.push(chunk);
      chunk = '';
    }
  }
  parts.push(chunk);
  return parts.join('');
}

export function base64ToBytes(text) {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i + 1 < clean.length; i += 4) {
    const a = B64_INDEX[clean.charCodeAt(i)];
    const b = B64_INDEX[clean.charCodeAt(i + 1)];
    const c = i + 2 < clean.length ? B64_INDEX[clean.charCodeAt(i + 2)] : -1;
    const d = i + 3 < clean.length ? B64_INDEX[clean.charCodeAt(i + 3)] : -1;
    if (a < 0 || b < 0) break;
    out[o++] = (a << 2) | (b >> 4);
    if (c < 0) break;
    out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d < 0) break;
    out[o++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, o);
}
