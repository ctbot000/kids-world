// Where the snow lies on a Real Snow Island, and how deep, before anyone has
// touched it: over the land, smooth and a little deeper here than there, less
// under the pines, none on a cliff or where the sea reaches; on the lake's
// ice only where the wind has left some; in a thick cushion on every roof.
//
// The blanket is drawn from it (blanket.js), whoever walks there stands in it
// (stand), and a shovelful is as much as it is deep. The hollows in it are
// the island's own (shared/snow/blanket.js).
import * as B from '../../../shared/blocks.js';
import { valueNoise } from '../../../shared/noise.js';
import { NATURAL } from '../ground.js';
import { fills, isCrown } from '../kinds.js';

// What a column has uppermost: nothing for snow to lie on, the land, the ice
// of a lake, something built with a flat top, a roof's slope, a floe out on
// the sea, or the water right beside one.
export const NONE = 0;
export const LAND = 1;
export const ICE = 2;
export const DECK = 3;
export const ROOF = 4;
export const FLOE = 5;
export const BRIM = 6;

// How much of its depth is left under a boot.
export const PACKED = 0.45;
// How deep it is on a level field, about.
export const DEEP = 0.34;

const { abs, exp, floor, max, min, sqrt } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Which way a roof rises, by which way its foot faces (build.js slope).
const RISE = [[-1, 0], [0, -1], [1, 0], [0, 1]];

// Ice with water or the ground under it: a lake's, or a floe's.
export function isSheet(world, x, y, z) {
  if (y < 1 || world.get(x, y, z) !== B.ICE) return false;
  const under = world.get(x, y - 1, z);
  return under === B.WATER || under === B.ICE || NATURAL[under] === 1;
}

export class Lie {
  // ground: life/ground.js's; feet: the trees' (trees.js treesOf).
  constructor(world, ground, feet = []) {
    this.world = world;
    this.ground = ground;
    const n = world.W * world.D;
    // What each column has uppermost, how high that is in its middle, and,
    // for a roof, which way it rises.
    this.kind = new Uint8Array(n);
    this.level = new Float32Array(n);
    // The top of the block it is on, as whoever stands on that does.
    this.tops = new Int16Array(n);
    this.rise = new Int8Array(n * 2);
    // How much a tree keeps off it.
    this.shade = new Uint8Array(n);
    // Which columns stand by a break, a wall or the ice: the rest are simpler.
    this.plain = new Uint8Array(n);
    // Where it is, from one place to the next.
    this.at = { bed: 0, rest: 0, c: -1, kind: NONE };
    this.s = { bed: 0, gx: 0, gz: 0, icy: 0 };
    this.trees(feet);
    this.columns(0, 0, world.W, world.D);
  }

  trees(feet) {
    const { W, D } = this.world;
    this.shade.fill(0);
    for (const [x, , z] of feet) {
      for (let a = -3; a <= 3; a++) {
        for (let b = -3; b <= 3; b++) {
          if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
          const k = 170 * max(0, 1 - Math.hypot(a, b) / 3.1);
          const c = (x + a) * D + z + b;
          this.shade[c] = max(this.shade[c], k);
        }
      }
    }
  }

  columns(x0, z0, x1, z1) {
    const { W, D } = this.world;
    x0 = max(0, x0);
    z0 = max(0, z0);
    x1 = min(W, x1);
    z1 = min(D, z1);
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) this.column(x, z);
    for (let x = max(0, x0 - 1); x < min(W, x1 + 1); x++) for (let z = max(0, z0 - 1); z < min(D, z1 + 1); z++) {
      this.brim(x, z);
      this.bank(x, z);
    }
    for (let x = max(0, x0 - 1); x < min(W, x1 + 1); x++) for (let z = max(0, z0 - 1); z < min(D, z1 + 1); z++) this.plain[x * D + z] = this.isPlain(x, z) ? 1 : 0;
  }

  column(x, z) {
    const { ground, world } = this;
    const { D, H, blocks } = world;
    const c = x * D + z;
    const base = c * H;
    this.kind[c] = NONE;
    this.level[c] = 0;
    this.tops[c] = 0;
    for (let y = H - 1; y >= 0; y--) {
      const id = blocks[base + y];
      if (id === B.AIR) continue;
      this.tops[c] = y + 1;
      if (NATURAL[id]) {
        this.kind[c] = LAND;
        this.level[c] = y === ground.top[c] ? ground.high[c] : y + 1;
        return;
      }
      if (id === B.WATER || id === B.LAVA) return;
      if (id === B.ICE) {
        this.kind[c] = !isSheet(world, x, y, z) ? DECK : y === world.sea ? FLOE : ICE;
        this.level[c] = y + 1;
        return;
      }
      if (B.ROOF[id]) {
        const [a, b] = RISE[B.BLOCKS[id].front];
        this.kind[c] = ROOF;
        this.level[c] = y + 0.55;
        this.rise[c * 2] = a;
        this.rise[c * 2 + 1] = b;
        return;
      }
      if (isCrown(id) || B.TREE_PART[id] || !B.SOLID[id]) continue;
      if (fills(world, x, y, z, id) || B.KIND[id] === B.K_GLASS) {
        this.kind[c] = DECK;
        this.level[c] = y + 1;
        return;
      }
    }
  }

  // Land by a lake stands a little over its ice, for the snow on it to run
  // out over that.
  bank(x, z) {
    const { W, D } = this.world;
    const c = x * D + z;
    if (this.kind[c] !== LAND) return;
    let l = this.ground.high[c];
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || this.kind[c + a * D + b] !== ICE) continue;
        const ice = this.level[c + a * D + b];
        if (ice - l < 0.6) l = max(l, ice + 0.16);
      }
    }
    this.level[c] = l;
  }

  // Water with a floe beside it: the floe's edge, which is round, not square
  // as its blocks are, may reach into it.
  brim(x, z) {
    const { W, D, H, sea, blocks } = this.world;
    const c = x * D + z;
    if (this.kind[c] !== NONE && this.kind[c] !== BRIM) return;
    this.kind[c] = NONE;
    if (blocks[c * H + sea] !== B.WATER || blocks[c * H + sea + 1]) return;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || this.kind[c + a * D + b] !== FLOE) continue;
        this.kind[c] = BRIM;
        this.level[c] = sea + 1;
        return;
      }
    }
  }

  // Whether the snow goes on from one column to the one beside it.
  linked(c, o) {
    const a = this.kind[c];
    const b = this.kind[o];
    if (a === LAND) return b === LAND ? abs(this.ground.top[c] - this.ground.top[o]) <= 2 : b === ICE ? abs(this.level[c] - this.level[o]) < 2.4 : b === FLOE && this.level[c] - this.level[o] < 1.6;
    if (a === FLOE || a === BRIM) return b === FLOE || b === BRIM || (b === LAND && a === FLOE && this.level[o] - this.level[c] < 1.6);
    if (a !== b) return a === ICE && b === LAND && abs(this.level[c] - this.level[o]) < 2.4;
    return abs(this.level[c] - this.level[o]) < (a === ROOF ? 1.1 : 0.1);
  }

  isPlain(x, z) {
    const { W, D } = this.world;
    const c = x * D + z;
    if (this.kind[c] !== LAND) return false;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) return false;
        const o = c + a * D + b;
        if (this.kind[o] !== LAND || abs(this.ground.top[c] - this.ground.top[o]) > 2) return false;
      }
    }
    return true;
  }

  // How high what it lies on is at (px, pz), and how deep it is there: both
  // in `at`, for column (cx, cz) if that is given (as if it went on past its
  // own edge). Whether there is anything for it to lie on.
  look(px, pz, cx = floor(px), cz = floor(pz)) {
    const { at, world } = this;
    const { W, D, sea, seed } = world;
    at.kind = NONE;
    at.rest = 0;
    at.c = -1;
    if (cx < 0 || cz < 0 || cx >= W || cz >= D) return false;
    const c = cx * D + cz;
    const kind = this.kind[c];
    at.c = c;
    at.kind = kind;
    if (kind === NONE) return false;
    const { level } = this;
    const own = level[c];
    const fx = px - cx - 0.5;
    const fz = pz - cz - 0.5;
    if (kind === FLOE || kind === BRIM) return this.floe(px, pz, cx, cz, fx, fz);
    const plain = this.plain[c] === 1;
    let bed = own;
    if (kind === LAND || kind === ICE) {
      this.spline(c, cx, cz, fx, fz);
      ({ bed } = this.s);
    } else if (kind === ROOF) bed = own + this.rise[c * 2] * fx + this.rise[c * 2 + 1] * fz;
    let rest;
    if (kind === LAND || kind === ICE) {
      rest = DEEP + 0.15 * valueNoise(seed + 71, px / 9.5, pz / 9.5) + 0.07 * valueNoise(seed + 72, px / 3.1, pz / 3.1);
      const { gx, gz, icy } = this.s;
      const steep = sqrt(gx * gx + gz * gz);
      if (steep > 0.7) rest *= 1 - smooth(0.75, 1.6, steep);
      if (bed < sea + 2.4) rest *= max(smooth(sea + 1.15, sea + 2, bed + 0.3 * valueNoise(seed + 73, px / 2.3, pz / 2.3)), smooth(0.05, 0.4, icy));
      const shade = this.shadeAt(px, pz);
      if (shade) rest *= 1 - shade;
    } else rest = 0.3 + 0.05 * valueNoise(seed + 74, px / 2.6, pz / 2.6);
    if (!plain) {
      // Round the edge of a drop it curls over; a wall has some blown up
      // against it.
      let edge = 9;
      let wall = 9;
      let bank = 9;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue;
          const inside = cx + a >= 0 && cz + b >= 0 && cx + a < W && cz + b < D;
          const o = c + a * D + b;
          const ox = a < 0 ? fx + 0.5 : a > 0 ? 0.5 - fx : 0;
          const oz = b < 0 ? fz + 0.5 : b > 0 ? 0.5 - fz : 0;
          const d = a && b ? sqrt(max(0, ox) * max(0, ox) + max(0, oz) * max(0, oz)) : max(0, ox + oz);
          if (inside && this.linked(c, o)) {
            if (kind === ICE && this.kind[o] === LAND) bank = min(bank, d);
            continue;
          }
          const high = !inside || this.kind[o] === NONE ? -99 : level[o];
          if (high < own - 0.3) edge = min(edge, d);
          else if (high > own + 0.6) wall = min(wall, d);
        }
      }
      if (kind === ICE) {
        // On ice: a skin of it here and there, and the banks run out over it.
        const thin = max(0, 0.75 * valueNoise(seed + 75, px / 6.5, pz / 6.5) + 0.4 * valueNoise(seed + 76, px / 1.9, pz / 1.9) - 0.16) * 0.2;
        const over = (bed - own + rest) * smooth(1.15, 0.3, bank + 0.34 * valueNoise(seed + 77, px / 1.4, pz / 1.4) + 0.12 * valueNoise(seed + 78, px / 0.4, pz / 0.4)) - 0.02;
        bed = own;
        rest = max(thin, bank < 1.3 ? over : 0);
      }
      if (edge < 0.4) {
        const t = 1 - edge / 0.4;
        rest *= sqrt(max(0, 1 - t * t));
      }
      if (wall < 2) rest += 0.17 * exp(-wall / 0.32);
    }
    at.bed = bed;
    at.rest = rest > 0.004 ? rest : 0;
    return true;
  }

  // How high the ground is at a place in column c, smoothly from column to
  // column (a quadratic spline), and how it slopes: in `s`; icy: how much of
  // what is round there is ice out on the sea.
  spline(c, cx, cz, fx, fz) {
    const { kind, level, s } = this;
    const { W, D } = this.world;
    const own = level[c];
    const plain = this.plain[c] === 1;
    s.bed = s.gx = s.gz = s.icy = 0;
    for (let a = -1; a <= 1; a++) {
      const wx = a < 0 ? 0.5 * (0.5 - fx) * (0.5 - fx) : a > 0 ? 0.5 * (0.5 + fx) * (0.5 + fx) : 0.75 - fx * fx;
      const dx = a < 0 ? fx - 0.5 : a > 0 ? fx + 0.5 : -2 * fx;
      for (let b = -1; b <= 1; b++) {
        const wz = b < 0 ? 0.5 * (0.5 - fz) * (0.5 - fz) : b > 0 ? 0.5 * (0.5 + fz) * (0.5 + fz) : 0.75 - fz * fz;
        const dz = b < 0 ? fz - 0.5 : b > 0 ? fz + 0.5 : -2 * fz;
        let l = own;
        const o = c + a * D + b;
        if (plain) l = level[o];
        else if (cx + a >= 0 && cz + b >= 0 && cx + a < W && cz + b < D && (o === c || this.linked(c, o))) {
          l = level[o];
          if (kind[o] === FLOE) s.icy += wx * wz;
        }
        s.bed += wx * wz * l;
        s.gx += dx * wz * l;
        s.gz += wx * dz * l;
      }
    }
  }

  // On a floe: thick snow blown about, thinner at its edge, which slopes down
  // under the water.
  floe(px, pz, cx, cz, fx, fz) {
    const { at, kind, world } = this;
    const { W, D, sea, seed } = world;
    const c = cx * D + cz;
    let on = 0;
    let land = 0;
    for (let a = -1; a <= 1; a++) {
      const wx = a < 0 ? 0.5 * (0.5 - fx) * (0.5 - fx) : a > 0 ? 0.5 * (0.5 + fx) * (0.5 + fx) : 0.75 - fx * fx;
      for (let b = -1; b <= 1; b++) {
        if (cx + a < 0 || cz + b < 0 || cx + a >= W || cz + b >= D) continue;
        const k = kind[(cx + a) * D + cz + b];
        if (k !== FLOE && k !== LAND) continue;
        const w = wx * (b < 0 ? 0.5 * (0.5 - fz) * (0.5 - fz) : b > 0 ? 0.5 * (0.5 + fz) * (0.5 + fz) : 0.75 - fz * fz);
        on += w;
        if (k === LAND) land += w;
      }
    }
    on += 0.13 * valueNoise(seed + 78, px / 1.7, pz / 1.7) + 0.05 * valueNoise(seed + 79, px / 0.5, pz / 0.5);
    if (on < 0.2) {
      at.kind = NONE;
      return false;
    }
    const up = smooth(0.32, 0.54, on);
    at.bed = sea + 0.25 + 0.85 * up;
    at.rest = max(0, 0.19 + 0.1 * valueNoise(seed + 71, px / 5.5, pz / 5.5) + 0.05 * valueNoise(seed + 72, px / 1.8, pz / 1.8)) * smooth(0.5, 0.78, on);
    if (land > 0 && kind[c] === FLOE) {
      // (Where it joins on to the land, it goes over into what lies there.)
      const t = smooth(0, 0.5, land);
      this.spline(c, cx, cz, fx, fz);
      at.bed += (this.s.bed - at.bed) * t;
      at.rest += ((DEEP + 0.15 * valueNoise(seed + 71, px / 9.5, pz / 9.5) + 0.07 * valueNoise(seed + 72, px / 3.1, pz / 3.1)) * (1 - this.shadeAt(px, pz)) - at.rest) * t;
    }
    return true;
  }

  // How much of the sky a tree keeps from it at a place (0 to 1).
  shadeAt(px, pz) {
    const { W, D } = this.world;
    const u = px - 0.5;
    const w = pz - 0.5;
    const x = floor(u);
    const z = floor(w);
    if (x < 0 || z < 0 || x + 1 >= W || z + 1 >= D) return 0;
    const { shade } = this;
    const c = x * D + z;
    if (!shade[c] && !shade[c + 1] && !shade[c + D] && !shade[c + D + 1]) return 0;
    const fx = u - x;
    const fz = w - z;
    return ((shade[c] * (1 - fz) + shade[c + 1] * fz) * (1 - fx) + (shade[c + D] * (1 - fz) + shade[c + D + 1] * fz) * fx) / 255;
  }

  // Whether the land may lie lower than it is, at the corner (i, k) of its
  // columns, out of the snow's way: where they are all land, and nothing
  // built joins on.
  sinks(i, k) {
    const { ground, kind, world } = this;
    const { W, D } = world;
    if (i < 1 || k < 1 || i >= W || k >= D) return false;
    for (let a = -1; a <= 0; a++) {
      for (let b = -1; b <= 0; b++) {
        const c = (i + a) * D + k + b;
        if (kind[c] !== LAND || ground.pinned[c]) return false;
        for (let y = ground.top[c]; y <= ground.top[c] + 1; y++) {
          for (const [dx, dz] of RISE) {
            const x = i + a + dx;
            const z = k + b + dz;
            if (x < 0 || z < 0 || x >= W || z >= D) continue;
            const id = world.get(x, y, z);
            if (B.SOLID[id] && !NATURAL[id] && fills(world, x, y, z, id)) return false;
          }
        }
      }
    }
    return true;
  }

  // Over the top of which block whoever is at (x, y, z) stands, their feet
  // this wide, and how much higher than that the snow there holds them, so
  // much of it gone: in `g` and `up`. Whether there is any where they are
  // (there is none in a house, say).
  under(x, y, z, radius, gone) {
    const { kind, tops, world } = this;
    const { W, D } = world;
    const own = floor(x) * D + floor(z);
    this.g = floor(y + 0.05);
    this.up = 0;
    this.on = false;
    if (x < 0 || z < 0 || x >= W || z >= D || kind[own] === NONE) return false;
    // The highest top under its feet that is not over them.
    let best = -99;
    for (const ox of [0, -radius, radius]) {
      for (const oz of [0, -radius, radius]) {
        const cx = floor(x + ox);
        const cz = floor(z + oz);
        if (cx < 0 || cz < 0 || cx >= W || cz >= D || kind[cx * D + cz] === NONE) continue;
        const t = tops[cx * D + cz];
        if (t <= y + 0.05 && t > best) best = t;
      }
    }
    // (Of the snow over its own column, if that is not too far off.)
    if (tops[own] > y + 2.2 || best < -9 || y - best > 3) return tops[own] <= y + 0.5;
    if (abs(tops[own] - best) > 2 || !this.look(x, z)) return true;
    this.on = true;
    this.g = best;
    this.up = max(-1.2, min(1.2, this.at.bed + this.at.rest * (1 - gone) * PACKED - best));
    return true;
  }

  // How far up or down to draw them, to stand in the snow there (as
  // ../ground.js lift); null if there is none where they are.
  lift(x, y, z, radius, gone) {
    if (!this.under(x, y, z, radius, gone)) return null;
    const over = y - this.g;
    return this.up * (over < 1 ? 1 : max(0, 1 - (over - 1) / 2));
  }

  // How high the snow is at a place, with so much of it gone (0 to 1), or
  // null where there is nothing for it to lie on.
  top(px, pz, gone = 0) {
    return this.look(px, pz) ? this.at.bed + this.at.rest * (1 - gone) : null;
  }

  // How high the feet of whoever stands there are.
  stand(px, pz, gone = 0) {
    return this.look(px, pz) ? this.at.bed + this.at.rest * (1 - gone) * PACKED : null;
  }
}
