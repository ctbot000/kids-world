// The land of a Real Island (render/life/): a smooth skin over the blocks
// of the ground, so a field rolls, a beach runs down into the sea and a cliff
// is rough rock, while everyone still walks on the blocks underneath. A net
// over the corners of the blocks, each corner moved to where the surface
// passes between them ("surface nets"), and cut finer and bent smooth; right
// under anything built it stays exactly where the blocks are. In patches of
// 16 by 16 columns, each drawn again when its blocks change.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { fills, isTreeWood, isWood } from './kinds.js';
import { life, living } from './light.js';
import { SNOW_DEFINES, SNOW_PARS } from './snow/matter.js';
import { SURFACE_GLSL } from './textures.js';

export const PATCH = 16;
// The surfaces, in the order of textures.js GROUND.
const TURF = 0;
const DIRT = 1;
const SAND = 2;
const ROCK = 3;
const PEBBLES = 4;
const SNOW = 5;
const LITTER = 6;
const TILLED = 7;

// Which blocks are the land itself, and what each is made of.
export const LAND_OF = new Int8Array(B.BLOCK_IDS).fill(-1);
const land = (ids, surface) => ids.forEach((id) => (LAND_OF[id] = surface));
land([B.GRASS, B.MOWED], TURF);
land([B.DIRT, B.GLOOM], DIRT);
land([B.SAND], SAND);
land([B.BASALT, ...B.GEM_ROCKS], ROCK);
land([B.PEBBLES], PEBBLES);
land([B.SNOW], SNOW);
land([B.FARMLAND, B.WET_FARMLAND], TILLED);
if (B.MAGIC_FLOOR) LAND_OF[B.MAGIC_FLOOR] = ROCK;
export const NATURAL = new Uint8Array(B.BLOCK_IDS);
for (let id = 1; id < B.BLOCK_IDS; id++) NATURAL[id] = LAND_OF[id] >= 0 ? 1 : 0;

// Whatever is built: the ground beside it stays exactly where it is.
export const BUILT = new Uint8Array(B.BLOCK_IDS);
for (let id = 1; id < B.BLOCK_IDS; id++) {
  const b = B.BLOCKS[id];
  if (!b || NATURAL[id]) continue;
  const kind = B.KIND[id];
  if (kind === B.K_PLANT || kind === B.K_ITEM || kind === B.K_WATER || kind === B.K_LAVA) continue;
  if (B.isTreeFoot(id) || B.TREE_PART[id] || [B.BOULDER, B.LOGS, B.BRAMBLE, B.CACTUS].includes(id)) continue;
  if (id === B.WATER || id === B.LAVA) continue;
  BUILT[id] = 1;
}

// (Wood is too, unless it is a tree's.)
const isBuilt = (world, x, y, z, id) => BUILT[id] === 1 || (isWood(id) && !isTreeWood(world, x, y, z));

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  let u = x - xi;
  let v = y - yi;
  let w = z - zi;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const a = hash3(xi, yi, zi) * (1 - u) + hash3(xi + 1, yi, zi) * u;
  const b = hash3(xi, yi + 1, zi) * (1 - u) + hash3(xi + 1, yi + 1, zi) * u;
  const c = hash3(xi, yi, zi + 1) * (1 - u) + hash3(xi + 1, yi, zi + 1) * u;
  const d = hash3(xi, yi + 1, zi + 1) * (1 - u) + hash3(xi + 1, yi + 1, zi + 1) * u;
  return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w;
}

// How far a rock's face stands out from where it would lie smooth.
function rough(x, y, z) {
  const a = noise3(x * 0.42, y * 0.55, z * 0.42) - 0.5;
  const b = 1 - Math.abs(noise3(x * 0.95 + 7, y * 0.8, z * 0.95) * 2 - 1);
  const c = noise3(x * 2.1, y * 2.3, z * 2.1 + 3) - 0.5;
  return a * 0.62 + (b - 0.5) * 0.34 + c * 0.2;
}

// How many columns out a change of a block may move the skin.
const REACH = 6;
const ROUNDS = 9;

export class Ground {
  // litter: how much of the forest's floor lies on each column (0 to 1).
  constructor(world, litter) {
    this.world = world;
    this.litter = litter;
    const { W, D } = world;
    const n = W * D;
    // The highest block of the land in each column (-1: none), how high the
    // skin is over it, and whether something is built on it.
    this.top = new Int16Array(n);
    this.high = new Float32Array(n);
    this.pinned = new Uint8Array(n);
    this.next = new Float32Array(n);
    // How low, at least, the skin may lie in each (hundredths over its
    // block's foot): over the water beside it, so its banks hold it in.
    this.least = new Uint8Array(n).fill(53);
    // How high the skin is at each column's four corners (x0z0, x1z0, x0z1,
    // x1z1), for whatever stands on it: grass, feet, the water's depth.
    this.corners = new Float32Array(n * 4);
    // What grows there: how thick the grass, how tall, how dry it is.
    this.lawn = new Uint8Array(n * 4);
    this.cornerTexture = new THREE.DataTexture(this.corners, D, W, THREE.RGBAFormat, THREE.FloatType);
    this.lawnTexture = new THREE.DataTexture(this.lawn, D, W, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.lawnTexture.magFilter = this.lawnTexture.minFilter = THREE.LinearFilter;
    this.patches = new Map();
    this.dirty = new Set();
    this.columns(0, 0, W, D);
    this.smooth(0, 0, W, D);
    for (let px = 0; px * PATCH < W; px++) for (let pz = 0; pz * PATCH < D; pz++) this.dirty.add(px * 1000 + pz);
    this.scratch = new Scratch(world.H);
  }

  columns(x0, z0, x1, z1) {
    const { W, D, H, blocks } = this.world;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      for (let z = Math.max(0, z0); z < Math.min(D, z1); z++) {
        const base = (x * D + z) * H;
        let y = H - 1;
        while (y >= 0 && !NATURAL[blocks[base + y]]) y--;
        this.top[x * D + z] = y;
        this.pinned[x * D + z] = y >= 0 && y < H - 1 && isBuilt(this.world, x, y + 1, z, blocks[base + y + 1]) ? 1 : 0;
      }
    }
    this.banks(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    this.sow(x0, z0, x1, z1);
  }

  // What grows on each column: how thick the grass and how tall.
  sow(x0, z0, x1, z1) {
    const { lawn, litter, top } = this;
    const { W, D, H, blocks } = this.world;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      for (let z = Math.max(0, z0); z < Math.min(D, z1); z++) {
        const c = x * D + z;
        const y = top[c];
        const on = y >= 0 ? blocks[c * H + y] : 0;
        const over = y >= 0 && y < H - 1 ? blocks[c * H + y + 1] : 0;
        let thick = 0;
        let tall = 0;
        if ((on === B.GRASS || on === B.MOWED) && !isBuilt(this.world, x, y + 1, z, over) && over !== B.WATER) {
          thick = on === B.MOWED ? 1 : 1 - litter[c] * 0.86;
          tall = on === B.MOWED ? 0.02 : over === B.TALL_GRASS ? 1 : 0.36;
        }
        lawn[c * 4] = thick * 255;
        lawn[c * 4 + 1] = tall * 255;
      }
    }
    this.lawnTexture.needsUpdate = true;
  }

  // Round a pond or a stream the banks stand clear of the water; along the
  // sea only a step or so back from it, so the sand runs down into it.
  banks(x0, z0, x1, z1) {
    const { least, top } = this;
    const { W, D, H, sea, blocks } = this.world;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      for (let z = Math.max(0, z0); z < Math.min(D, z1); z++) {
        const c = x * D + z;
        const t = top[c];
        let low = 53;
        if (t >= 0 && blocks[c * H + t + 1] !== B.WATER) {
          let bySea = false;
          for (let a = -1; a <= 1; a++) {
            for (let b = -1; b <= 1; b++) {
              if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || blocks[((x + a) * D + z + b) * H + t] !== B.WATER) continue;
              if (t === sea) bySea = true;
              else low = 96;
            }
          }
          if (t === sea && !bySea) low = 90;
        }
        least[c] = low;
      }
    }
  }

  // The skin's height over [x0, x1) by [z0, z1): each column's drawn towards
  // its neighbours', as far as half a block, over and over.
  smooth(x0, z0, x1, z1) {
    const { high, top } = this;
    const { W, D } = this.world;
    x0 = Math.max(0, x0);
    z0 = Math.max(0, z0);
    x1 = Math.min(W, x1);
    z1 = Math.min(D, z1);
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) high[x * D + z] = top[x * D + z] + 1;
    for (let round = 0; round < ROUNDS; round++) this.smoothRound(x0, z0, x1, z1, round === ROUNDS - 1);
  }

  smoothRound(x0, z0, x1, z1, last) {
    const { high, next, pinned, top } = this;
    const { W, D } = this.world;
    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        const c = x * D + z;
        const t = top[c];
        if (pinned[c] || t < 0) {
          next[c] = t + 1;
          continue;
        }
        let sum = high[c];
        let w = 1;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            if ((!dx && !dz) || x + dx < 0 || z + dz < 0 || x + dx >= W || z + dz >= D) continue;
            const o = c + dx * D + dz;
            const d = Math.abs(top[o] - t);
            if (d > 2) continue;
            const k = (dx && dz ? 0.7 : 1) * (d === 2 ? 0.5 : 1);
            sum += high[o] * k;
            w += k;
          }
        }
        let h = sum / w;
        // (Nowhere quite flat: the gentlest roll to a field.)
        if (last) h += (noise3(x * 0.23, 5, z * 0.23) - 0.5) * 0.26;
        next[c] = Math.max(t + this.least[c] / 100, Math.min(t + 1.47, h));
      }
    }
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) high[x * D + z] = next[x * D + z];
  }

  // Blocks changed ([x, y, z, id, …]): the skin over and round them.
  cellsChanged(cells) {
    const { W, D } = this.world;
    let x0 = W;
    let z0 = D;
    let x1 = 0;
    let z1 = 0;
    for (let i = 0; i < cells.length; i += 4) {
      x0 = Math.min(x0, cells[i]);
      x1 = Math.max(x1, cells[i] + 1);
      z0 = Math.min(z0, cells[i + 2]);
      z1 = Math.max(z1, cells[i + 2] + 1);
    }
    if (x1 <= x0) return;
    this.columns(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    this.smooth(x0 - REACH, z0 - REACH, x1 + REACH, z1 + REACH);
    for (let px = Math.floor((x0 - REACH - 1) / PATCH); px <= Math.floor((x1 + REACH + 1) / PATCH); px++) {
      for (let pz = Math.floor((z0 - REACH - 1) / PATCH); pz <= Math.floor((z1 + REACH + 1) / PATCH); pz++) {
        if (px >= 0 && pz >= 0 && px * PATCH < W && pz * PATCH < D) this.dirty.add(px * 1000 + pz);
      }
    }
  }

  // Draws the patches waiting, nearest `focus` first, for `budget`
  // milliseconds; done(px, pz, geometry) for each. Whether any are left.
  update(focus, budget, done) {
    if (!this.dirty.size) return false;
    const start = performance.now();
    const order = [...this.dirty].map((k) => [k, Math.hypot((Math.floor(k / 1000) + 0.5) * PATCH - focus.x, ((k % 1000) + 0.5) * PATCH - focus.z)]).sort((a, b) => a[1] - b[1]);
    for (const [k] of order) {
      this.dirty.delete(k);
      const px = Math.floor(k / 1000);
      const pz = k % 1000;
      done(px, pz, this.patch(px, pz));
      if (performance.now() - start > budget) break;
    }
    this.cornerTexture.needsUpdate = true;
    return this.dirty.size > 0;
  }

  // One patch's shape: positions, normals, and how much of each surface.
  patch(px, pz) {
    const { world, high, top, litter, scratch: s } = this;
    const { W, D, H, blocks } = world;
    const X0 = px * PATCH;
    const Z0 = pz * PATCH;
    const X1 = Math.min(W, X0 + PATCH);
    const Z1 = Math.min(D, Z0 + PATCH);
    s.begin(X0 - 2, Z0 - 2);
    const idAt = (x, y, z) => {
      if (y < 0) return B.BASALT;
      if (y >= H) return 0;
      x = x < 0 ? 0 : x >= W ? W - 1 : x;
      z = z < 0 ? 0 : z >= D ? D - 1 : z;
      return blocks[(x * D + z) * H + y];
    };
    // How deep inside the land the middle of a block is (over 0: in it).
    const depth = (x, y, z) => {
      x = x < 0 ? 0 : x >= W ? W - 1 : x;
      z = z < 0 ? 0 : z >= D ? D - 1 : z;
      if (y < 0) return 1;
      if (y >= H) return -1;
      const c = x * D + z;
      const solid = NATURAL[blocks[c * H + y]];
      const t = top[c];
      if (y === t || y === t + 1) {
        const d = high[c] - (y + 0.5);
        return solid ? Math.max(0.02, Math.min(1, d)) : Math.min(-0.02, Math.max(-1, d));
      }
      return solid ? 1 : -1;
    };
    const dens = new Float32Array(8);
    // The net's knot at the corner (i, j, k) of the blocks: its number in
    // s.pos and the rest.
    const knot = (i, j, k) => {
      const key = s.key(i * 2, j * 2, k * 2);
      const have = s.map[key];
      if (have) return have - 1;
      let pinned = false;
      let wet = 0;
      s.weights.fill(0);
      let sum = 0;
      for (let a = 0; a < 8; a++) {
        const x = i - 1 + (a & 1);
        const y = j - 1 + ((a >> 1) & 1);
        const z = k - 1 + (a >> 2);
        dens[a] = depth(x, y, z);
        const id = idAt(x, y, z);
        if (id && isBuilt(this.world, x, y, z, id)) pinned = true;
        if (id === B.WATER) wet = 1;
        const surf = LAND_OF[id];
        if (surf >= 0) {
          const cx = x < 0 ? 0 : x >= W ? W - 1 : x;
          const cz = z < 0 ? 0 : z >= D ? D - 1 : z;
          const l = surf === TURF ? litter[cx * D + cz] : 0;
          s.weights[surf] += 1 - l;
          if (l) s.weights[LITTER] += l;
          sum++;
        }
      }
      let x = i;
      let y = j;
      let z = k;
      if (!pinned) {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        for (let a = 0; a < 8; a++) {
          for (let axis = 1; axis < 8; axis <<= 1) {
            if (a & axis) continue;
            const b = a | axis;
            const da = dens[a];
            const db = dens[b];
            if (da > 0 === db > 0) continue;
            const t = da / (da - db);
            sx += (a & 1) + (axis === 1 ? t : 0);
            sy += ((a >> 1) & 1) + (axis === 2 ? t : 0);
            sz += (a >> 2) + (axis === 4 ? t : 0);
            n++;
          }
        }
        if (n) {
          x = i - 0.5 + sx / n;
          y = j - 0.5 + sy / n;
          z = k - 0.5 + sz / n;
        }
        // (The map's edge stays a straight line, for the sea bed to join.)
        if (i <= 0) x = i;
        else if (i >= W) x = i;
        if (k <= 0) z = k;
        else if (k >= D) z = k;
      }
      for (let c = 0; c < 8; c++) s.weights[c] /= sum || 1;
      return s.push(key, x, y, z, pinned, wet);
    };
    // The faces of the land's blocks open to the air (or to water, or to
    // what is not solid), a ring of them beyond the patch too, for the
    // normals along its edge.
    const quads = s.quads;
    let n = 0;
    for (let x = X0 - 1; x <= X1; x++) {
      for (let z = Z0 - 1; z <= Z1; z++) {
        if (x < 0 || z < 0 || x >= W || z >= D) continue;
        const own = x >= X0 && x < X1 && z >= Z0 && z < Z1 ? 1 : 0;
        const base = (x * D + z) * H;
        for (let y = top[x * D + z]; y >= 1; y--) {
          if (!NATURAL[blocks[base + y]]) continue;
          for (let f = 0; f < 6; f++) {
            const [dx, dy, dz] = DIRS[f];
            if (x + dx < 0 || z + dz < 0 || x + dx >= W || z + dz >= D) continue;
            const o = idAt(x + dx, y + dy, z + dz);
            if (NATURAL[o] || (o && fills(this.world, x + dx, y + dy, z + dz, o))) continue;
            const c = FACE[f];
            const a0 = knot(x + c[0], y + c[1], z + c[2]);
            const a1 = knot(x + c[3], y + c[4], z + c[5]);
            const a2 = knot(x + c[6], y + c[7], z + c[8]);
            const a3 = knot(x + c[9], y + c[10], z + c[11]);
            if (n + 5 > quads.length) break;
            quads[n++] = a0;
            quads[n++] = a1;
            quads[n++] = a2;
            quads[n++] = a3;
            quads[n++] = own | (f << 1);
          }
        }
      }
    }
    // The corners' heights, for whatever stands on them.
    for (let x = X0; x < X1; x++) {
      for (let z = Z0; z < Z1; z++) {
        const c = x * D + z;
        const j = top[c] + 1;
        for (let a = 0; a < 4; a++) {
          const v = s.map[s.key((x + (a & 1)) * 2, j * 2, (z + (a >> 1)) * 2)];
          this.corners[c * 4 + a] = v ? s.pos[(v - 1) * 3 + 1] : j;
        }
      }
    }
    // Which way each knot faces, from the faces round it.
    s.normals(quads, n);
    // Cut finer: a knot in the middle of each edge and each face, bent out
    // to lie on the curve the ends' normals make; and rock roughened.
    const coarse = s.count;
    const fine = [];
    const rough_ = [];
    const mid = (a, b) => {
      const key = s.mid(a, b);
      const have = s.map[key];
      return have ? have - 1 : s.between(key, [a, b]);
    };
    for (let q = 0; q < n; q += 5) {
      const a = quads[q];
      const b = quads[q + 1];
      const c = quads[q + 2];
      const d = quads[q + 3];
      const ab = mid(a, b);
      const bc = mid(b, c);
      const cd = mid(c, d);
      const da = mid(d, a);
      const m = s.between(-1, [a, b, c, d]);
      const own = quads[q + 4] & 1;
      const list = own ? fine : rough_;
      list.push(a, ab, m, m, da, a, ab, b, bc, bc, m, ab, m, bc, c, c, cd, m, da, m, cd, cd, d, da);
    }
    s.roughen(rough);
    s.normalsOf(fine, rough_);
    const g = new THREE.BufferGeometry();
    const count = s.count;
    g.setAttribute('position', new THREE.BufferAttribute(s.pos.slice(0, count * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(s.packNormals(), 4, true));
    g.setAttribute('splatA', new THREE.BufferAttribute(s.splatA.slice(0, count * 4), 4, true));
    g.setAttribute('splatB', new THREE.BufferAttribute(s.splatB.slice(0, count * 4), 4, true));
    g.setAttribute('damp', new THREE.BufferAttribute(s.wet.slice(0, count), 1, true));
    // The finer net first, then the plain one, for far off (index.js).
    const far = [];
    for (let q = 0; q < n; q += 5) if (quads[q + 4] & 1) far.push(quads[q], quads[q + 1], quads[q + 2], quads[q + 2], quads[q + 3], quads[q]);
    const index = new Uint32Array(fine.length + far.length);
    index.set(fine, 0);
    index.set(far, fine.length);
    g.setIndex(new THREE.BufferAttribute(count < 65536 ? new Uint16Array(index) : index, 1));
    g.userData = { fine: fine.length, far: far.length };
    g.boundingBox = new THREE.Box3();
    let lo = Infinity;
    let hi = -Infinity;
    for (let v = 0; v < coarse; v++) {
      lo = Math.min(lo, s.pos[v * 3 + 1]);
      hi = Math.max(hi, s.pos[v * 3 + 1]);
    }
    if (!far.length) lo = hi = 0;
    g.boundingBox.min.set(X0 - 1, lo - 1, Z0 - 1);
    g.boundingBox.max.set(X1 + 1, hi + 1, Z1 + 1);
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  }

  // How high the skin is in column (x, z) at (px, pz).
  surfaceIn(cx, cz, px, pz) {
    const c = (cx * this.world.D + cz) * 4;
    const fx = Math.min(1, Math.max(0, px - cx));
    const fz = Math.min(1, Math.max(0, pz - cz));
    const k = this.corners;
    return (k[c] * (1 - fx) + k[c + 1] * fx) * (1 - fz) + (k[c + 2] * (1 - fx) + k[c + 3] * fx) * fz;
  }

  // Lifts the camera out of the land where it is higher than its blocks are.
  keepOver(p) {
    const [cx, cz] = [Math.floor(p.x), Math.floor(p.z)];
    if (cx < 0 || cz < 0 || cx >= this.world.W || cz >= this.world.D) return;
    const h = this.surfaceIn(cx, cz, p.x, p.z) + 0.3;
    if (p.y < h && p.y > h - 1.6) p.y = h;
  }

  // How far up or down to draw what stands at (x, y, z) to stand on the
  // skin. (As the Wild Isle's, real-ground.js.)
  lift(x, y, z, radius = 0.3) {
    const { top } = this;
    const { W, D } = this.world;
    const fy = Math.round(y);
    let best = -1;
    let bestH = -Infinity;
    for (const ox of [0, -radius, radius]) {
      for (const oz of [0, -radius, radius]) {
        const cx = Math.floor(x + ox);
        const cz = Math.floor(z + oz);
        if (cx < 0 || cz < 0 || cx >= W || cz >= D) continue;
        const h = top[cx * D + cz] + 1;
        if (h <= y + 0.05 && h > bestH) {
          bestH = h;
          best = cx * D + cz;
        }
        if (ox === 0 && oz === 0 && h === fy) {
          bestH = h;
          best = cx * D + cz;
          break;
        }
      }
    }
    if (best < 0) return 0;
    // (Fading out as it leaves the ground: a jump, a bird.)
    const up = y - bestH;
    if (up > 3) return 0;
    const under = this.world.get(Math.floor(x), Math.floor(y - 0.05), Math.floor(z));
    if (B.SOLID[under] && !NATURAL[under]) return 0;
    const cx = Math.floor(best / D);
    const cz = best % D;
    const ux = Math.floor(x);
    const uz = Math.floor(z);
    const mine = ux >= 0 && uz >= 0 && ux < W && uz < D ? ux * D + uz : best;
    const s = mine !== best && Math.abs(top[mine] + 1 - bestH) <= 2 ? this.surfaceIn(ux, uz, x, z) : this.surfaceIn(cx, cz, x, z);
    return Math.max(-1.2, Math.min(1.2, s - bestH)) * (up < 1 ? 1 : 1 - (up - 1) / 2);
  }

  dispose() {
    this.cornerTexture.dispose();
    this.lawnTexture.dispose();
  }
}

// Which way each face looks, and its corners, going round so it faces out.
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const FACE = [
  [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
  [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0],
  [0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0],
  [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1],
  [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0],
];

// The workbench a patch is made on, kept from one to the next.
class Scratch {
  constructor(H) {
    this.nx = 2 * (PATCH + 5) + 1;
    this.ny = 2 * (H + 1) + 1;
    this.map = new Int32Array(this.nx * this.nx * this.ny);
    this.used = [];
    const cap = 90000;
    this.pos = new Float32Array(cap * 3);
    this.nor = new Float32Array(cap * 3);
    this.splatA = new Uint8Array(cap * 4);
    this.splatB = new Uint8Array(cap * 4);
    this.wet = new Uint8Array(cap);
    this.fixed = new Uint8Array(cap);
    this.at = new Int32Array(cap * 3);
    this.weights = new Float32Array(8);
    this.quads = new Int32Array(200000);
    this.count = 0;
    this.cap = cap;
  }

  begin(x0, z0) {
    for (const k of this.used) this.map[k] = 0;
    this.used.length = 0;
    this.count = 0;
    this.x0 = x0 * 2;
    this.z0 = z0 * 2;
  }

  // Where a knot is kept, by its place in half blocks.
  key(i, j, k) {
    return ((i - this.x0) * this.nx + (k - this.z0)) * this.ny + j;
  }

  push(key, x, y, z, fixed, wet) {
    const v = this.count++;
    if (key >= 0) {
      this.map[key] = v + 1;
      this.used.push(key);
      const j = key % this.ny;
      const r = (key - j) / this.ny;
      this.at[v * 3] = Math.floor(r / this.nx);
      this.at[v * 3 + 1] = j;
      this.at[v * 3 + 2] = r % this.nx;
    }
    this.pos[v * 3] = x;
    this.pos[v * 3 + 1] = y;
    this.pos[v * 3 + 2] = z;
    this.nor[v * 3] = this.nor[v * 3 + 1] = this.nor[v * 3 + 2] = 0;
    this.fixed[v] = fixed ? 1 : 0;
    this.wet[v] = wet * 255;
    for (let c = 0; c < 4; c++) {
      this.splatA[v * 4 + c] = Math.round(this.weights[c] * 255);
      this.splatB[v * 4 + c] = Math.round(this.weights[c + 4] * 255);
    }
    return v;
  }

  mid(a, b) {
    const { at } = this;
    return (((at[a * 3] + at[b * 3]) >> 1) * this.nx + ((at[a * 3 + 2] + at[b * 3 + 2]) >> 1)) * this.ny + ((at[a * 3 + 1] + at[b * 3 + 1]) >> 1);
  }

  // A knot between others, on the curve their normals make (Phong's
  // tessellation).
  between(key, of) {
    const { nor, pos } = this;
    const n = of.length;
    let x = 0;
    let y = 0;
    let z = 0;
    let fixed = 1;
    let wet = 0;
    for (const v of of) {
      x += pos[v * 3] / n;
      y += pos[v * 3 + 1] / n;
      z += pos[v * 3 + 2] / n;
      fixed &= this.fixed[v];
      wet += this.wet[v] / 255 / n;
    }
    if (!fixed) {
      let bx = 0;
      let by = 0;
      let bz = 0;
      for (const v of of) {
        const nx = nor[v * 3];
        const ny = nor[v * 3 + 1];
        const nz = nor[v * 3 + 2];
        const d = (x - pos[v * 3]) * nx + (y - pos[v * 3 + 1]) * ny + (z - pos[v * 3 + 2]) * nz;
        bx -= (d * nx) / n;
        by -= (d * ny) / n;
        bz -= (d * nz) / n;
      }
      x += bx * 0.7;
      y += by * 0.7;
      z += bz * 0.7;
    }
    const v = this.count;
    this.weights.fill(0);
    for (const o of of) {
      for (let c = 0; c < 4; c++) {
        this.weights[c] += this.splatA[o * 4 + c] / 255 / n;
        this.weights[c + 4] += this.splatB[o * 4 + c] / 255 / n;
      }
    }
    this.push(key, x, y, z, fixed, wet);
    const m = this.nor;
    for (const o of of) for (let c = 0; c < 3; c++) m[v * 3 + c] += nor[o * 3 + c] / n;
    return v;
  }

  normals(quads, n) {
    for (let q = 0; q < n; q += 5) {
      this.face(quads[q], quads[q + 1], quads[q + 2]);
      this.face(quads[q + 2], quads[q + 3], quads[q]);
    }
    this.normalize();
  }

  face(a, b, c) {
    const { nor, pos } = this;
    const ax = pos[a * 3];
    const ay = pos[a * 3 + 1];
    const az = pos[a * 3 + 2];
    const ux = pos[b * 3] - ax;
    const uy = pos[b * 3 + 1] - ay;
    const uz = pos[b * 3 + 2] - az;
    const vx = pos[c * 3] - ax;
    const vy = pos[c * 3 + 1] - ay;
    const vz = pos[c * 3 + 2] - az;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      nor[v * 3] += x;
      nor[v * 3 + 1] += y;
      nor[v * 3 + 2] += z;
    }
  }

  normalize() {
    const { nor } = this;
    for (let v = 0; v < this.count; v++) {
      const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1;
      nor[v * 3] /= l;
      nor[v * 3 + 1] /= l;
      nor[v * 3 + 2] /= l;
    }
  }

  // Rock stands out and in along the way it faces.
  roughen(by) {
    const { fixed, nor, pos, splatA } = this;
    for (let v = 0; v < this.count; v++) {
      const rock = splatA[v * 4 + 3] / 255;
      if (rock < 0.05 || fixed[v]) continue;
      const x = pos[v * 3];
      const y = pos[v * 3 + 1];
      const z = pos[v * 3 + 2];
      const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1;
      // (Less on top, where people walk.)
      const k = by(x, y, z) * rock * (0.35 + 0.65 * (1 - Math.max(0, nor[v * 3 + 1] / l)));
      pos[v * 3] += (nor[v * 3] / l) * k;
      pos[v * 3 + 1] += (nor[v * 3 + 1] / l) * k;
      pos[v * 3 + 2] += (nor[v * 3 + 2] / l) * k;
    }
  }

  normalsOf(...lists) {
    this.nor.fill(0, 0, this.count * 3);
    for (const list of lists) for (let i = 0; i < list.length; i += 3) this.face(list[i], list[i + 1], list[i + 2]);
    this.normalize();
  }

  packNormals() {
    const out = new Int8Array(this.count * 4);
    for (let v = 0; v < this.count; v++) for (let c = 0; c < 3; c++) out[v * 4 + c] = Math.round(this.nor[v * 3 + c] * 127);
    return out;
  }
}

// ---------------------------------------------------------------- its look

// The grass's colour from place to place, which the turf and the blades
// standing on it (grass.js) both go by: lush here, dry there.
export const MEADOW_GLSL = /* glsl */ `
  uniform sampler2D tSoft;
  vec3 meadow(vec2 p) {
    vec4 a = texture2D(tSoft, p / 97.0);
    vec4 b = texture2D(tSoft, p / 23.0 + 0.37);
    float dry = smoothstep(0.46, 0.66, a.r * 0.55 + b.g * 0.45);
    float dark = smoothstep(0.4, 0.62, a.g * 0.5 + b.r * 0.5);
    vec3 c = mix(vec3(0.92, 1.0, 0.86), vec3(1.42, 1.18, 0.86), dry);
    return c * mix(1.12, 0.8, dark);
  }
`;

// How wide each surface's picture is, in blocks.
const WIDE = [2.3, 2.6, 3.4, 6.0, 1.9, 5.0, 2.1, 2.0];

const SPLAT_PARS = /* glsl */ `
  ${SURFACE_GLSL}
  uniform sampler2DArray tGround;
  uniform sampler2DArray tGroundRelief;
  uniform sampler2D tWeb;
  uniform float uSea;
  varying vec4 vSplatA;
  varying vec4 vSplatB;
  varying float vDamp;
  ${MEADOW_GLSL}
  const float WIDE[8] = float[8](${WIDE.map((w) => w.toFixed(1)).join(', ')});
  vec3 gColour;
  float gRough;
  float gShade;
  vec3 gNormal;
  float gWater;
  float gTotal;
  vec3 gBend;
  // One surface, laid flat over the ground (from above, or a side), added in
  // as thick as w.
  void laid(int layer, float w, vec2 p, vec2 dx, vec2 dy, float far, inout vec4 acc, inout vec4 bend) {
    float k = 1.0 / WIDE[layer];
    vec4 c = textureGrad(tGround, vec3(p * k, float(layer)), dx * k, dy * k);
    vec4 r = textureGrad(tGroundRelief, vec3(p * k, float(layer)), dx * k, dy * k);
    c.rgb = fromS(c.rgb);
    #ifdef DEEP_SNOW
      // (As that lying deep all round it is.)
      if (layer == 5) {
        acc += vec4(vec3(0.88, 0.91, 0.945) * w, w);
        bend += vec4((r.xy * 2.0 - 1.0) * w * 0.4, 0.84 * w, w);
        return;
      }
    #endif
    if (far > 0.0) {
      // Further off, the same again four times as wide, turned: no pattern
      // to it.
      vec2 q = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * k * 0.27;
      vec2 qx = vec2(dx.x * 0.8 + dx.y * 0.6, dx.y * 0.8 - dx.x * 0.6) * k * 0.27;
      vec2 qy = vec2(dy.x * 0.8 + dy.y * 0.6, dy.y * 0.8 - dy.x * 0.6) * k * 0.27;
      vec3 c2 = fromS(textureGrad(tGround, vec3(q, float(layer)), qx, qy).rgb);
      c.rgb = mix(c.rgb, c2, far * 0.62);
    }
    float ao = r.a * 2.0;
    acc += vec4(c.rgb * w, w);
    bend += vec4((r.xy * 2.0 - 1.0) * w, r.b * w, ao * w);
  }
  float heightOf(int layer, vec2 p, vec2 dx, vec2 dy) {
    float k = 1.0 / WIDE[layer];
    return textureGrad(tGround, vec3(p * k, float(layer)), dx * k, dy * k).a;
  }
  void groundAt(vec3 p, vec3 N) {
    float dist = length(p - cameraPosition);
    vec3 px = dFdx(p);
    vec3 py = dFdy(p);
    vec4 soft = texture2D(tSoft, p.xz / 19.0);
    vec4 fine = texture2D(tSoft, p.xz / 3.7);
    float w[8] = float[8](vSplatA.x, vSplatA.y, vSplatA.z, vSplatA.w, vSplatB.x, vSplatB.y, vSplatB.z, vSplatB.w);
    // Where the land is steep, no turf holds: earth shows, then rock.
    float steep = 1.0 - smoothstep(0.55, 0.78, N.y + (fine.g - 0.5) * 0.3);
    float soil = (w[0] + w[6]) * steep;
    w[0] *= 1.0 - steep;
    w[6] *= 1.0 - steep;
    w[1] += soil;
    #ifdef DEEP_SNOW
      // Nor much snow: the rock shows.
      float bald = 1.0 - smoothstep(0.42, 0.66, N.y + (fine.g - 0.5) * 0.5);
      w[3] += w[5] * bald;
      w[5] *= 1.0 - bald;
      sWorld = N;
      sPixel = 0.02;
    #endif
    // (Here and there a bare patch in the grass.)
    float bare = smoothstep(0.66, 0.74, fine.r * 0.4 + soft.b * 0.6) * w[0] * 0.8;
    w[0] -= bare;
    w[1] += bare;
    // A bank too steep to lay it on from above has it from the side it faces,
    // or the stones in it would be drawn out down it.
    float level = smoothstep(0.36, 0.6, N.y + (fine.b - 0.5) * 0.16);
    bool byX = abs(N.x) + (fine.r - 0.5) * 0.12 > abs(N.z);
    vec2 s = byX ? p.zy : p.xy;
    vec2 sx = byX ? px.zy : px.xy;
    vec2 sy = byX ? py.zy : py.xy;
    // The nearer the surface, the more its own heights say which lies on top.
    float top = 0.0;
    float hs[8];
    for (int i = 0; i < 8; i++) {
      hs[i] = 0.0;
      if (w[i] > 0.02 && i != 3) {
        hs[i] = w[i] * 1.4 + (level > 0.5 ? heightOf(i, p.xz, px.xz, py.xz) : heightOf(i, s, sx, sy)) * 0.45 * smoothstep(0.0, 0.25, w[i]) + (fine[i & 3] - 0.5) * 0.5 * smoothstep(0.0, 0.2, w[i]) * smoothstep(1.0, 0.8, w[i]);
      } else if (i == 3 && w[3] > 0.02) hs[3] = w[3] * 1.4 + (fine.g - 0.35) * 0.75 * smoothstep(1.0, 0.7, w[3]);
      top = max(top, hs[i]);
    }
    vec4 acc = vec4(0.0);
    vec4 bend = vec4(0.0);
    vec4 lean = vec4(0.0);
    float far = smoothstep(9.0, 38.0, dist);
    for (int i = 0; i < 8; i++) {
      if (i == 3) continue;
      float k = max(0.0, hs[i] - top + 0.16);
      if (k <= 0.0) continue;
      if (level > 0.01) laid(i, k * level, p.xz, px.xz, py.xz, far, acc, bend);
      if (level < 0.99) laid(i, k * (1.0 - level), s, sx, sy, far, acc, lean);
    }
    // (What of it is grass: greener here, drier there, as its blades are.)
    float turf = max(0.0, hs[0] - top + 0.16);
    float all = acc.a;
    vec3 flat_ = all > 0.0 ? acc.rgb / all : vec3(0.0);
    if (turf > 0.0 && all > 0.0) {
      vec3 g = meadow(p.xz);
      // Under the blades it is dark; where they are too far to see, the turf
      // is as bright as they are.
      flat_ *= mix(vec3(1.0), g * mix(0.42, 1.08, smoothstep(9.0, 46.0, dist)), turf / all);
    }
    vec3 t = vec3(bend.x, 0.0, bend.y) + (byX ? lean.zyx * vec3(0.0, 1.0, 1.0) : lean.xyz * vec3(1.0, 1.0, 0.0));
    vec3 n = normalize(all > 0.0 ? N + t / all : N);
    float rough = all > 0.0 ? (bend.z + lean.z) / all : 1.0;
    float shade = all > 0.0 ? min(1.0, (bend.w + lean.w) / all) : 1.0;
    float rock = max(0.0, hs[3] - top + 0.16);
    if (rock > 0.0) {
      // Rock, from whichever side it faces.
      vec3 b = pow(abs(N), vec3(5.0));
      b /= b.x + b.y + b.z;
      float k = 1.0 / WIDE[3];
      vec3 c = vec3(0.0);
      vec3 rn = vec3(0.0);
      vec2 ra = vec2(0.0);
      vec3 q = p + 0.35 * vec3(soft.r, soft.g, soft.b);
      for (int a = 0; a < 3; a++) {
        float share = a == 0 ? b.x : a == 1 ? b.y : b.z;
        if (share < 0.03) continue;
        vec2 uv = a == 0 ? q.zy : a == 1 ? q.xz : q.xy;
        vec2 dx = a == 0 ? px.zy : a == 1 ? px.xz : px.xy;
        vec2 dy = a == 0 ? py.zy : a == 1 ? py.xz : py.xy;
        vec4 s1 = textureGrad(tGround, vec3(uv * k, 3.0), dx * k, dy * k);
        vec4 r1 = textureGrad(tGroundRelief, vec3(uv * k, 3.0), dx * k, dy * k);
        vec4 r2 = textureGrad(tGroundRelief, vec3(uv * k * 0.31 + 0.4, 3.0), dx * k * 0.31, dy * k * 0.31);
        vec3 s2 = fromS(textureGrad(tGround, vec3(uv * k * 0.31 + 0.4, 3.0), dx * k * 0.31, dy * k * 0.31).rgb);
        c += share * fromS(s1.rgb) * mix(vec3(1.0), s2 / 0.105, 0.55);
        vec2 bn = (r1.xy * 2.0 - 1.0) * mix(1.0, 0.5, far) + (r2.xy * 2.0 - 1.0) * 0.9;
        rn += share * (a == 0 ? vec3(0.0, bn.y, bn.x) : a == 1 ? vec3(bn.x, 0.0, bn.y) : vec3(bn.x, bn.y, 0.0));
        ra += share * vec2(r1.b, min(1.0, r1.a * 2.0) * mix(1.0, min(1.0, r2.a * 2.0), 0.6));
      }
      // By the sea it is black with weed and barnacles up to the tide's reach.
      float tide = smoothstep(1.7, 0.3, p.y - uSea + (soft.g - 0.5) * 1.4);
      c = mix(c, c * vec3(0.5, 0.5, 0.44), tide * 0.8);
      // And up on its ledges, moss.
      float moss = smoothstep(0.62, 0.9, N.y + (fine.r - 0.5) * 0.7) * smoothstep(0.46, 0.6, soft.r) * (1.0 - tide);
      c = mix(c, vec3(0.075, 0.095, 0.022) * (0.6 + 0.9 * fine.b), moss * 0.75);
      float mixR = rock / (rock + all);
      flat_ = mix(flat_, c, mixR);
      n = normalize(mix(n, normalize(N + rn * 1.15), mixR));
      rough = mix(rough, ra.x, mixR);
      shade = mix(shade, ra.y, mixR);
    }
    // Big slow changes from place to place, so no two fields are alike.
    flat_ *= 0.86 + 0.28 * soft.r;
    // Wet: by the water's edge, and under it.
    float under = max(vDamp, 0.0);
    float shore = smoothstep(0.75, 0.12, p.y - uSea + (soft.b - 0.5) * 0.5);
    gWater = max(shore, under * 0.85);
    flat_ *= mix(1.0, 0.52, gWater * smoothstep(0.4, 0.8, rough));
    rough = mix(rough, 0.3 + 0.25 * fine.r, gWater * 0.8);
    n = normalize(mix(n, N, gWater * 0.45));
    #ifdef DEEP_SNOW
      sSnow = max(0.0, hs[5] - top + 0.16) / 0.16 * all / max(all + rock, 1e-3);
      flat_ = mix(flat_, vec3(0.88, 0.91, 0.945), clamp(sSnow, 0.0, 1.0));
    #endif
    // (The wear of the snow melting, and the rain's puddles: light.js.)
    gColour = flat_;
    gRough = rough;
    gShade = shade;
    gNormal = n;
  }
`;

// Under deep snow (snow/cover.js, which draws the ground at the bottom of a
// hole in it too) the land lies a little lower than it is, to keep out of
// its way: at the corners where nothing built joins on. sunk: which those
// are, and how the snow lies.
const SUNK_PARS = 'uniform sampler2D tSunk;\nuniform sampler2D tLie;\nuniform vec2 uLand;';
const SUNK = 'transformed.y -= 0.3 * smoothstep(0.03, 0.2, textureLod(tLie, transformed.xz / uLand, 0.0).b) * textureLod(tSunk, (transformed.xz + 0.5) / (uLand + 1.0), 0.0).r;';
export function sunkDepth(sunk) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sunk);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SUNK_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SUNK}`);
  };
  m.customProgramCacheKey = () => 'sunk depth';
  return m;
}

export function groundMaterial(surfaces, noise, sea, sunk = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (sunk) m.defines = { ...m.defines, ...SNOW_DEFINES };
  m.onBeforeCompile = (shader) => {
    if (sunk) {
      Object.assign(shader.uniforms, sunk);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SUNK_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SUNK}`);
      shader.fragmentShader = `#define DEEP_SNOW\n${shader.fragmentShader}`;
    }
    Object.assign(shader.uniforms, {
      tGround: { value: surfaces.colour },
      tGroundRelief: { value: surfaces.relief },
      tSoft: { value: noise.soft },
      tWeb: { value: noise.web },
      uSea: { value: sea + 0.8 },
    });
    shader.vertexShader = `attribute vec4 splatA;\nattribute vec4 splatB;\nattribute float damp;\nvarying vec4 vSplatA;\nvarying vec4 vSplatB;\nvarying float vDamp;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplatA = splatA;\nvSplatB = splatB;\nvDamp = damp;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${sunk ? SNOW_PARS : ''}${SPLAT_PARS}`)
      .replace('#include <map_fragment>', 'groundAt(vLife, normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)));\ndiffuseColor.rgb = gColour;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gNormal, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= gShade;
        reflectedLight.indirectSpecular *= gShade * (0.4 + 0.6 * gWater);
        reflectedLight.directDiffuse *= mix(1.0, gShade, 0.45);
        // Under water, webs of light the ripples throw, dancing over it.
        {
          float deep = uSea - vLife.y;
          if (deep > 0.02) {
            vec2 q = vLife.xz * 0.115 + uSunWay.xz * deep * 0.05;
            float a = texture2D(tWeb, q + uLifeTime * vec2(0.011, 0.007)).r;
            float b = texture2D(tWeb, q * 0.83 + 0.5 - uLifeTime * vec2(0.009, 0.013)).r;
            float web = min(a, b) * 5.0;
            reflectedLight.directDiffuse *= mix(1.0, 0.62 + web, smoothstep(0.02, 0.35, deep) * exp(-deep * 0.16));
          }
        }`);
  };
  m.customProgramCacheKey = () => (sunk ? 'life ground sunk' : 'life ground');
  return living(m);
}

// The land all along the edge of the map, going round it a block at a time:
// [x, z, how high it is there, what it is made of].
export function brink(ground) {
  const { corners, top, world } = ground;
  const { W, D, H, blocks } = world;
  const at = (x, z, a, i, k) => {
    const c = x * D + z;
    return [i, k, corners[c * 4 + a] || top[c] + 1, top[c] < 0 ? SAND : LAND_OF[blocks[c * H + top[c]]]];
  };
  const edge = [];
  for (let x = 0; x < W; x++) edge.push(at(x, 0, 0, x, 0));
  for (let z = 0; z < D; z++) edge.push(at(W - 1, z, 1, W, z));
  for (let x = W; x > 0; x--) edge.push(at(x - 1, D - 1, 3, x, D));
  for (let z = D; z > 0; z--) edge.push(at(0, z - 1, 2, 0, z));
  return edge;
}

// How high the sea bed is d blocks out from (x, z) on the edge, where it is
// h high: down gently at first, to deep water, and never quite level, or the
// straight edge of the map would show through the water.
export function bedOut(sea, h, d, x, z) {
  const deep = sea - 10 - 16 * Math.min(1, d / 100) - 0.023 * d;
  const t = Math.min(1, d / 26);
  const down = t * t * (3 - 2 * t);
  const wave = (noise3(x * 0.07, d * 0.04, z * 0.07) - 0.5) * 5 * Math.min(1, d / 6) * (1 - down * 0.7);
  return Math.min(h - d * 0.02, h + (deep - h) * down + wave);
}

// The sea bed on out past the island's map, from the land along its edge
// (turning to sand soon) down to deep water, as far as the sea is drawn.
export function seabed(ground) {
  const { W, D, sea } = ground.world;
  const edge = brink(ground);
  // (The first tucks in under the land's own edge, which is not as straight.)
  const rings = [-0.6, 0, 1.5, 3, 5, 7.5, 10.5, 14, 18, 23, 30, 100, 420, 1500];
  const n = edge.length;
  const count = n * rings.length;
  const pos = [];
  const made = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
  for (const d of rings) {
    const own = Math.min(1, Math.max(0, 1 - d / 7));
    for (const [x, z, h, kind] of edge) {
      const fx = x <= 0 ? -1 : x >= W ? 1 : 0;
      const fz = z <= 0 ? -1 : z >= D ? 1 : 0;
      const v = pos.length / 3;
      pos.push(x + fx * d, d < 0 ? h - 0.5 : bedOut(sea, h, d, x, z), z + fz * d);
      made[0][v * 4 + SAND] = Math.round(255 * (1 - own));
      made[kind >> 2][v * 4 + (kind & 3)] += Math.round(255 * own);
    }
  }
  const idx = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let k = 0; k < n; k++) {
      const a = r * n + k;
      const b = r * n + ((k + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true));
  g.setAttribute('splatA', new THREE.BufferAttribute(made[0], 4, true));
  g.setAttribute('splatB', new THREE.BufferAttribute(made[1], 4, true));
  g.setAttribute('damp', new THREE.BufferAttribute(new Uint8Array(count).fill(255), 1, true));
  g.setIndex(idx);
  return g;
}

// The land of an island as it is drawn (index.js; across.js): its patches,
// each made again as its blocks change, and the sea bed on out from the
// edge of its map.
export class Land {
  // far: its far shadows (light.js); group: where its meshes go; depth: what
  // its near shadows are drawn with, if not as ever.
  constructor(world, litter, material, far, group, depth = null) {
    this.ground = new Ground(world, litter);
    this.stuff = material;
    this.depth = depth;
    this.far = far;
    this.group = group;
    this.patches = new Map();
  }

  // Makes some of what is waiting, nearest `focus` first, for `budget`
  // milliseconds.
  update(focus, budget) {
    if (this.ground.dirty.size) this.ground.update(focus, budget, (px, pz, g) => this.setPatch(px, pz, g));
    else if (this.rim) {
      this.rim = false;
      this.setRim();
    }
  }

  setPatch(px, pz, geometry) {
    const key = px * 1000 + pz;
    let mesh = this.patches.get(key);
    if (mesh) {
      this.far.remove(mesh);
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    } else {
      mesh = new THREE.Mesh(geometry, this.stuff);
      mesh.name = 'land';
      mesh.receiveShadow = mesh.castShadow = true;
      if (this.depth) mesh.customDepthMaterial = this.depth;
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldNeedsUpdate = true;
      this.group.add(mesh);
      this.patches.set(key, mesh);
    }
    this.far.add(mesh);
    // (Along the map's edge the sea bed beyond joins on.)
    this.rim = true;
  }

  setRim() {
    const g = seabed(this.ground);
    if (this.skirt) {
      this.skirt.geometry.dispose();
      this.skirt.geometry = g;
      return;
    }
    this.skirt = new THREE.Mesh(g, this.stuff);
    this.skirt.name = 'sea bed';
    this.skirt.frustumCulled = false;
    this.skirt.matrixAutoUpdate = false;
    this.skirt.matrixWorldNeedsUpdate = true;
    this.group.add(this.skirt);
  }

  // Near `eye` (as far as `fine` blocks) drawn fine, and plainer far off.
  detail(eye, fine) {
    for (const [key, mesh] of this.patches) {
      const { fine: n, far } = mesh.geometry.userData;
      const d = Math.hypot((Math.floor(key / 1000) + 0.5) * PATCH - eye.x, ((key % 1000) + 0.5) * PATCH - eye.z);
      if (d < fine + 12) mesh.geometry.setDrawRange(0, n);
      else mesh.geometry.setDrawRange(n, far);
    }
  }

  // Made of another material now (the old one is done with).
  set material(m) {
    const old = this.stuff;
    this.stuff = m;
    for (const mesh of this.patches.values()) mesh.material = m;
    if (this.skirt) this.skirt.material = m;
    old.dispose();
  }

  get material() {
    return this.stuff;
  }

  dispose() {
    for (const mesh of this.patches.values()) mesh.geometry.dispose();
    this.skirt?.geometry.dispose();
    this.stuff.dispose();
    this.ground.dispose();
  }
}

export { life };
