// Made snow: whatever has been heaped, packed, rolled, built or carved out of
// snow on a Real Snow Island (snow/index.js). Unlike everything else there it
// is not blocks: it is any shape at all, down to about a sixteenth of a
// block, kept as how far each cell of a fine grid is from the snow's surface.
//
// The grid comes in bricks as big as a block, N cells a side, only where
// there is snow. A cell's value goes from 0 (BAND cells or more outside the
// snow) over MID (just at its surface) to MOST (as deep inside); between the
// middles of cells it is worked out smoothly, so a ball is round and a wall
// is flat however they lie to the grid.
//
// Every page and the host keep a copy each and do the same things to it in
// the same order (snow/index.js apply). As a value is only ever one of 64,
// they all come to the same ones, and a save (snow/pack.js) loses nothing.
import { LAVA, SOLID, TERRAIN, WATER } from '../blocks.js';

export const N = 16;
export const CELLS = N * N * N;
export const BAND = 2;
export const MOST = 63;
export const MID = MOST / 2;
// How much a cell's value changes for each cell further in or out.
export const UNIT = MID / BAND;
// How many bricks of it an island keeps.
export const MAX_BRICKS = 3072;

// What a cell with a value holds: from 0 (none) to 1 (full).
export const FILL = Float32Array.from({ length: MOST + 1 }, (_, v) => Math.min(1, Math.max(0, (v - MID) / UNIT + 0.5)));
// Nothing but air, and nothing but snow: shared by every brick that is.
export const EMPTY = new Uint8Array(CELLS);
export const SOLID_SNOW = new Uint8Array(CELLS).fill(MOST);

// A cell's place in its brick: up a column first, as in a world's blocks.
export const place = (i, j, k) => (((i << 4) | k) << 4) | j;

const clamp = (v) => (v <= 0 ? 0 : v >= MOST ? MOST : Math.round(v));

export class Field {
  constructor(world) {
    this.world = world;
    // By the index of the block it is in: { x, y, z, d (its values), c (its
    // colours, or null: snow/index.js DYES), wild (as nature made it) }.
    this.bricks = new Map();
    // Those changed since they were last drawn (render/life/snow).
    this.fresh = new Set();
    // How many are not as nature made them, whether there was no room for
    // one, and whether nature is making them now (snow/index.js).
    this.made = 0;
    this.full = false;
    this.wilding = false;
    // While someone is at work whose work may be taken back (host.js): the
    // bricks they change, by key, as they were before (null: none).
    this.log = null;
  }

  brick(x, y, z) {
    const { W, H, D } = this.world;
    if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) return undefined;
    return this.bricks.get((x * D + z) * H + y);
  }

  // The value of a cell (counted in cells from the world's corner).
  value(x, y, z) {
    const b = this.brick(x >> 4, y >> 4, z >> 4);
    return b ? b.d[place(x & 15, y & 15, z & 15)] : 0;
  }

  // The value at a point (in blocks), smoothly between the cells' middles.
  sample(px, py, pz) {
    const u = px * N - 0.5;
    const v = py * N - 0.5;
    const w = pz * N - 0.5;
    const x = Math.floor(u);
    const y = Math.floor(v);
    const z = Math.floor(w);
    const fx = u - x;
    const fy = v - y;
    const fz = w - z;
    const b = this.brick(x >> 4, y >> 4, z >> 4);
    let a000, a010, a001, a011, a100, a110, a101, a111;
    if ((x & 15) < 15 && (y & 15) < 15 && (z & 15) < 15) {
      if (!b) return 0;
      const { d } = b;
      const i = place(x & 15, y & 15, z & 15);
      a000 = d[i];
      a010 = d[i + 1];
      a001 = d[i + 16];
      a011 = d[i + 17];
      a100 = d[i + 256];
      a110 = d[i + 257];
      a101 = d[i + 272];
      a111 = d[i + 273];
    } else {
      a000 = this.value(x, y, z);
      a010 = this.value(x, y + 1, z);
      a001 = this.value(x, y, z + 1);
      a011 = this.value(x, y + 1, z + 1);
      a100 = this.value(x + 1, y, z);
      a110 = this.value(x + 1, y + 1, z);
      a101 = this.value(x + 1, y, z + 1);
      a111 = this.value(x + 1, y + 1, z + 1);
    }
    const p = (a000 + (a010 - a000) * fy) * (1 - fz) + (a001 + (a011 - a001) * fy) * fz;
    const q = (a100 + (a110 - a100) * fy) * (1 - fz) + (a101 + (a111 - a101) * fy) * fz;
    return p + (q - p) * fx;
  }

  // Which way out of the snow it is at a point on its surface.
  normal(px, py, pz, e = 1.25 / N) {
    const x = this.sample(px - e, py, pz) - this.sample(px + e, py, pz);
    const y = this.sample(px, py - e, pz) - this.sample(px, py + e, pz);
    const z = this.sample(px, py, pz - e) - this.sample(px, py, pz + e);
    const l = Math.sqrt(x * x + y * y + z * z);
    return l > 1e-3 ? [x / l, y / l, z / l] : [0, 1, 0];
  }

  // Whether snow may be put in this block: in air and round what is not a
  // whole block (a plant, a tree's trunk), and in the topmost block of the
  // land, whose drawn surface may lie lower than the block's; but not in
  // water, nor in anything built.
  open(x, y, z) {
    const { world } = this;
    if (y < 1 || y >= world.H) return false;
    const id = world.get(x, y, z);
    if (id === WATER || id === LAVA) return false;
    if (!SOLID[id]) return true;
    return TERRAIN[id] === 1 && !TERRAIN[world.get(x, y + 1, z)];
  }

  // Gives every cell from (x0, y0, z0) up to (x1, y1, z1), the last left
  // out, the value f(its value, x, y, z) says. make: whether there may be
  // snow afterwards where no brick was. Returns how much more snow there is
  // now than before, in blocks of it (less, if under none).
  work(x0, y0, z0, x1, y1, z1, make, f) {
    const { W, H, D } = this.world;
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(N, Math.floor(y0));
    z0 = Math.max(0, Math.floor(z0));
    x1 = Math.min(W * N, Math.ceil(x1));
    y1 = Math.min(H * N, Math.ceil(y1));
    z1 = Math.min(D * N, Math.ceil(z1));
    let more = 0;
    for (let bx = x0 >> 4; bx <= (x1 - 1) >> 4; bx++) {
      for (let bz = z0 >> 4; bz <= (z1 - 1) >> 4; bz++) {
        for (let by = y0 >> 4; by <= (y1 - 1) >> 4; by++) {
          const key = (bx * D + bz) * H + by;
          const b = this.bricks.get(key);
          if (!b) {
            // (Nature's own came before anything was built there.)
            if (!make || !(this.wilding || this.open(bx, by, bz))) continue;
            if (this.made >= MAX_BRICKS && !this.wilding) {
              this.full = true;
              continue;
            }
          }
          const was = b ? b.d : EMPTY;
          let d = was;
          const i1 = Math.min(x1, (bx + 1) * N);
          const k1 = Math.min(z1, (bz + 1) * N);
          const j1 = Math.min(y1, (by + 1) * N);
          for (let x = Math.max(x0, bx * N); x < i1; x++) {
            for (let z = Math.max(z0, bz * N); z < k1; z++) {
              const col = ((x & 15) << 8) | ((z & 15) << 4);
              for (let y = Math.max(y0, by * N); y < j1; y++) {
                const n = col | (y & 15);
                const old = was[n];
                const v = clamp(f(old, x, y, z));
                if (v === old) continue;
                if (d === was) d = was.slice();
                d[n] = v;
                more += FILL[v] - FILL[old];
              }
            }
          }
          if (d !== was) this.put(key, bx, by, bz, d, b?.c ?? null);
        }
      }
    }
    return more / CELLS;
  }

  // A brick as it is now: gone if there is nothing in it.
  put(key, x, y, z, d, c, wild = this.wilding) {
    const had = this.bricks.get(key);
    if (this.log && !this.log.has(key)) this.log.set(key, had ?? null);
    if (had && !had.wild) this.made--;
    this.fresh.add(key);
    let some = false;
    let all = true;
    if (d === EMPTY || d === SOLID_SNOW) {
      some = d === SOLID_SNOW;
      all = some;
    } else {
      for (let n = 0; n < CELLS && (all || !some); n++) {
        if (d[n]) some = true;
        if (d[n] !== MOST) all = false;
      }
    }
    if (!some) {
      this.bricks.delete(key);
      return null;
    }
    const b = { key, x, y, z, d: all ? SOLID_SNOW : d, c, wild };
    this.bricks.set(key, b);
    if (!wild) this.made++;
    return b;
  }

  // How far each cell from (x0, y0, z0) up to (x1, y1, z1), the last left
  // out, is inside the snow, in cells (less than none: outside), up a column
  // first.
  read(x0, y0, z0, x1, y1, z1) {
    const ny = y1 - y0;
    const nz = z1 - z0;
    const out = new Float32Array((x1 - x0) * ny * nz).fill(-BAND);
    for (let bx = x0 >> 4; bx <= (x1 - 1) >> 4; bx++) {
      for (let bz = z0 >> 4; bz <= (z1 - 1) >> 4; bz++) {
        for (let by = y0 >> 4; by <= (y1 - 1) >> 4; by++) {
          const b = this.brick(bx, by, bz);
          if (!b) continue;
          const j0 = Math.max(y0, by * N);
          const j1 = Math.min(y1, (by + 1) * N);
          for (let x = Math.max(x0, bx * N); x < Math.min(x1, (bx + 1) * N); x++) {
            for (let z = Math.max(z0, bz * N); z < Math.min(z1, (bz + 1) * N); z++) {
              const col = ((x & 15) << 8) | ((z & 15) << 4);
              const at = ((x - x0) * nz + (z - z0)) * ny - y0;
              for (let y = j0; y < j1; y++) out[at + y] = (b.d[col | (y & 15)] - MID) / UNIT;
            }
          }
        }
      }
    }
    return out;
  }

  // Colours every cell from (x0, y0, z0) up to (x1, y1, z1) where there is
  // snow as f(its colour, x, y, z) says.
  tint(x0, y0, z0, x1, y1, z1, f) {
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    z0 = Math.max(0, Math.floor(z0));
    for (let bx = x0 >> 4; bx <= Math.floor(x1) >> 4; bx++) {
      for (let bz = z0 >> 4; bz <= Math.floor(z1) >> 4; bz++) {
        for (let by = y0 >> 4; by <= Math.floor(y1) >> 4; by++) {
          const b = this.brick(bx, by, bz);
          if (!b) continue;
          let c = b.c;
          let any = false;
          for (let x = Math.max(x0, bx * N); x < Math.min(x1, (bx + 1) * N); x++) {
            for (let z = Math.max(z0, bz * N); z < Math.min(z1, (bz + 1) * N); z++) {
              for (let y = Math.max(y0, by * N); y < Math.min(y1, (by + 1) * N); y++) {
                const n = place(x & 15, y & 15, z & 15);
                const old = c ? c[n] : 0;
                const v = f(old, x, y, z);
                if (v === old) continue;
                if (!any) c = c ? c.slice() : new Uint8Array(CELLS);
                any = true;
                c[n] = v;
              }
            }
          }
          if (any) this.put(b.key, bx, by, bz, b.d, c);
        }
      }
    }
  }

  // The first snow a ray meets within max blocks: { dist, x, y, z, nx, ny,
  // nz }, or null. (The way it goes: a unit vector.)
  raycast(ox, oy, oz, dx, dy, dz, max) {
    if (!this.bricks.size) return null;
    let t = 0;
    let last = 0;
    let inAir = false;
    for (let guard = 0; guard < 4000 && t <= max; guard++) {
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      if (!this.brick(bx, by, bz)) {
        // On to the next block.
        const tx = dx > 0 ? (bx + 1 - x) / dx : dx < 0 ? (bx - x) / dx : Infinity;
        const ty = dy > 0 ? (by + 1 - y) / dy : dy < 0 ? (by - y) / dy : Infinity;
        const tz = dz > 0 ? (bz + 1 - z) / dz : dz < 0 ? (bz - z) / dz : Infinity;
        last = t;
        inAir = true;
        t += Math.max(1e-4, Math.min(tx, ty, tz) + 1e-4);
        continue;
      }
      const v = this.sample(x, y, z);
      if (v > MID) {
        // (From inside the snow, it looks for the way out of it first.)
        if (!inAir) {
          last = t;
          t += 1 / N;
          continue;
        }
        let lo = last;
        let hi = t;
        for (let i = 0; i < 7; i++) {
          const m = (lo + hi) / 2;
          if (this.sample(ox + dx * m, oy + dy * m, oz + dz * m) > MID) hi = m;
          else lo = m;
        }
        const p = [ox + dx * hi, oy + dy * hi, oz + dz * hi];
        const [nx, ny, nz] = this.normal(...p);
        return { dist: hi, x: p[0], y: p[1], z: p[2], nx, ny, nz };
      }
      inAir = true;
      last = t;
      t += Math.max(0.3, v > 0 ? (MID - v) / UNIT : BAND - 0.1) / N;
    }
    return null;
  }

  // The value at height y (cells) in the column at (px, pz), blocks.
  column(px, pz, y) {
    const u = px * N - 0.5;
    const w = pz * N - 0.5;
    const x = Math.floor(u);
    const z = Math.floor(w);
    const fx = u - x;
    const fz = w - z;
    return (this.value(x, y, z) * (1 - fx) + this.value(x + 1, y, z) * fx) * (1 - fz) + (this.value(x, y, z + 1) * (1 - fx) + this.value(x + 1, y, z + 1) * fx) * fz;
  }

  // The highest top of snow at (px, pz) between the heights `low` and
  // `from` (blocks): -1 if there is none, Infinity if it goes on up past
  // `from`.
  floor(px, pz, from, low) {
    const x = Math.floor(px);
    const z = Math.floor(pz);
    let any = false;
    for (let y = Math.floor(low); y <= Math.floor(from) && !any; y++) {
      for (let a = -1; a <= 1 && !any; a++) for (let b = -1; b <= 1 && !any; b++) any = this.brick(x + a, y, z + b) !== undefined;
    }
    if (!any) return -1;
    let j = Math.floor(from * N - 0.5);
    let over = this.column(px, pz, j + 1);
    if (this.column(px, pz, j) > MID) return Infinity;
    for (const end = Math.floor(low * N - 0.5); j >= end; j--) {
      const v = this.column(px, pz, j);
      if (v > MID) return (j + 0.5 + (v - MID) / (v - over)) / N;
      over = v;
    }
    return -1;
  }

  // The same in one column of cells, all in cells: how high the snow there
  // goes.
  topCell(i, k, from, low) {
    let j = Math.floor(from);
    if (this.value(i, j, k) > MID) return Infinity;
    let over = this.value(i, j, k);
    for (j--; j >= low; j--) {
      if (!this.brick(i >> 4, j >> 4, k >> 4)) {
        j &= ~15;
        over = 0;
        continue;
      }
      const v = this.value(i, j, k);
      if (v > MID) return j + 0.5 + (v - MID) / (v - over);
      over = v;
    }
    return -1;
  }

  // The bottom of the first snow over the height y at (px, pz), up to
  // `high`; Infinity if there is none.
  ceiling(px, pz, y, high) {
    for (let j = Math.ceil(y * N - 0.5); j <= high * N - 0.5; j++) {
      if (!this.brick(Math.floor(px), j >> 4, Math.floor(pz))) {
        j = ((j >> 4) + 1) * N - 1;
        continue;
      }
      if (this.column(px, pz, j) > MID) return (j + 0.5) / N;
    }
    return Infinity;
  }
}
