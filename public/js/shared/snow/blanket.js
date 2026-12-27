// The snow that lies on the ground of a Real Snow Island (snow/index.js), or
// rather what has been taken out of it: hollows where someone scooped some
// up, the tracks of balls rolled through it, bare places under what was
// built. How deep it lies where nobody has been is for whoever draws it to
// say (render/life/snow); kept here is only how much of that is gone, from 0
// (none) to BARE (all of it), N cells a side to a block and only where there
// is any.
//
// And as it never stops snowing there, all of it fills up again by itself: a
// bare place in about eight minutes and a half.
import { N } from './field.js';
import { SCRAPE, U } from './strokes.js';

export const BARE = 255;
// How long it snows for each step of it (seconds).
export const FALL_TIME = 2;
const Q = U / N;
const { floor, max, min, round, sqrt } = Math;

export class Blanket {
  constructor(world) {
    this.world = world;
    // By column: { d: N * N of them (along x first), at: how much had fallen
    // when they were so }.
    this.tiles = new Map();
    // How many steps of snow have fallen since the island was made.
    this.fallen = 0;
    this.time = 0;
    // The columns changed since they were last drawn.
    this.fresh = new Set();
  }

  // Snows for dt seconds.
  step(dt) {
    this.time += dt;
    while (this.time >= FALL_TIME) {
      this.time -= FALL_TIME;
      this.fallen++;
    }
  }

  // A column's own, as they are now: null if nothing is gone there.
  tile(x, z, make = false) {
    const { W, D } = this.world;
    if (x < 0 || z < 0 || x >= W || z >= D) return null;
    const key = x * D + z;
    let t = this.tiles.get(key);
    if (!t) {
      if (!make) return null;
      this.tiles.set(key, (t = { d: new Uint8Array(N * N), at: this.fallen }));
      return t;
    }
    return this.settle(key, t) || !make ? this.tiles.get(key) ?? null : this.tile(x, z, true);
  }

  // Lets what has fallen since lie on it. False: it is all filled up, and gone.
  settle(key, t) {
    const more = this.fallen - t.at;
    if (more <= 0) return true;
    t.at = this.fallen;
    let left = false;
    for (let i = 0; i < t.d.length; i++) {
      const v = t.d[i] - more;
      t.d[i] = v > 0 ? v : 0;
      if (v > 0) left = true;
    }
    this.fresh.add(key);
    if (!left) this.tiles.delete(key);
    return left;
  }

  // How much is gone at a place (blocks), from 0 to 1, smoothly.
  gone(px, pz) {
    const u = px * N - 0.5;
    const w = pz * N - 0.5;
    const x = floor(u);
    const z = floor(w);
    const fx = u - x;
    const fz = w - z;
    return ((this.at(x, z) * (1 - fx) + this.at(x + 1, z) * fx) * (1 - fz) + (this.at(x, z + 1) * (1 - fx) + this.at(x + 1, z + 1) * fx) * fz) / BARE;
  }

  at(i, k) {
    const t = this.tiles.get((i >> 4) * this.world.D + (k >> 4));
    if (!t || k < 0 || k >> 4 >= this.world.D) return 0;
    return max(0, t.d[((i & 15) << 4) | (k & 15)] - (this.fallen - t.at));
  }

  // Gives every cell from (x0, z0) up to (x1, z1), the last left out, the
  // value f(its value, x, z) says; `took(x, z, how much more is gone, from 0
  // to 1)` hears of each that changed.
  work(x0, z0, x1, z1, f, took = null) {
    const { W, D } = this.world;
    x0 = max(0, floor(x0));
    z0 = max(0, floor(z0));
    x1 = min(W * N, floor(x1) + 1);
    z1 = min(D * N, floor(z1) + 1);
    for (let bx = x0 >> 4; bx <= (x1 - 1) >> 4; bx++) {
      for (let bz = z0 >> 4; bz <= (z1 - 1) >> 4; bz++) {
        let t = this.tile(bx, bz);
        const key = bx * D + bz;
        for (let x = max(x0, bx * N); x < min(x1, (bx + 1) * N); x++) {
          for (let z = max(z0, bz * N); z < min(z1, (bz + 1) * N); z++) {
            const i = ((x & 15) << 4) | (z & 15);
            const old = t ? t.d[i] : 0;
            const v = max(0, min(BARE, round(f(old, x, z))));
            if (v === old) continue;
            t ??= this.tile(bx, bz, true);
            t.d[i] = v;
            this.fresh.add(key);
            took?.(x, z, (v - old) / BARE);
          }
        }
      }
    }
  }

  // Does a stroke (strokes.js SCRAPE or TRACK) to it.
  strike(op, took = null) {
    if (op[0] === SCRAPE) {
      const cx = op[1] / Q;
      const cz = op[2] / Q;
      const R = op[3] / Q;
      this.work(cx - R, cz - R, cx + R, cz + R, (old, x, z) => {
        const px = x + 0.5 - cx;
        const pz = z + 0.5 - cz;
        const q = 1 - (px * px + pz * pz) / (R * R);
        return q > 0 ? old + op[4] * min(1, q * q * 1.6) : old;
      }, took);
      return;
    }
    const ax = op[1] / Q;
    const az = op[2] / Q;
    const dx = op[3] / Q - ax;
    const dz = op[4] / Q - az;
    const R = op[5] / Q;
    const long = dx * dx + dz * dz;
    this.work(ax + min(0, dx) - R, az + min(0, dz) - R, ax + max(0, dx) + R, az + max(0, dz) + R, (old, x, z) => {
      const px = x + 0.5 - ax;
      const pz = z + 0.5 - az;
      const t = long > 0 ? min(1, max(0, (px * dx + pz * dz) / long)) : 0;
      const a = px - dx * t;
      const b = pz - dz * t;
      const q = 1 - (a * a + b * b) / (R * R);
      return q > 0 ? max(old, op[6] * min(1, q * 1.7)) : old;
    }, took);
  }

  // A column swept bare: something has been built there.
  bare(x, z) {
    const t = this.tile(x, z, true);
    if (!t) return;
    t.d.fill(BARE);
    this.fresh.add(x * this.world.D + z);
  }

  // How much of it is gone in a column, roughly: what anyone deciding what
  // to keep goes by.
  static much(t) {
    let sum = 0;
    for (let i = 0; i < t.d.length; i += 3) sum += t.d[i];
    return sum;
  }
}

// How far apart (in 64ths of a block) a scrape's middle and edge are, for a
// scoop of so much of a block of snow that lies `deep`.
export const scoopWidth = (volume, deep) => max(6, min(160, round(sqrt(volume / max(0.05, deep) / 1.2) * U)));
