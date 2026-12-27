// The land of a Real Snow Island (worldgen.js makes the rest of it), where it
// never stops snowing: a wide white field to make things in, a long smooth
// hill to sled down with crags at its back, a frozen lake, pine woods, and a
// cold shore with a shelf of ice where the penguins live. By the field stands
// a log cabin with its lamps lit.
//
// It is laid out the same way round every time ("u" across, "v" from the hill
// down to the shore, from the middle), and turned and mirrored by its seed.
// It is all blocks; render/life/ draws it, with the snow over it
// (shared/snow/, render/life/snow/). The great drifts of it, a snowman that
// is there already and a wall somebody has begun are snow, not blocks: a list
// of acts (snow/index.js) that come with the land.
import * as B from './blocks.js';
import { fbm } from './noise.js';
import { hash2, Rng } from './rng.js';
import { distances, LAND } from './realland.js';
import { Lay, Plot } from './skyland.js';
import { BIT_BY_KEY, PUT, turnTo } from './snow/index.js';
import { MOLD_BY_KEY } from './snow/molds.js';
import { BALL, BANK, DIG, HEAP, MOLD, U } from './snow/strokes.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, sqrt } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// How high the lake lies over the sea, and how deep the snow on level ground
// is, about (render/life/snow has it just so).
const LAKE = 3;
const DEEP = 0.34;

// ---------------------------------------------------------------- the shape

// The heights of it (over the sea, in blocks), what each spot is (LAND), and
// where its ice is.
export function shapeSnow({ W, D, sea, seed }) {
  const lay = new Lay(W, D, seed);
  const { k } = lay;
  const rng = new Rng(seed ^ 0x5e0a);
  const n = W * D;
  const h = new Float32Array(n);
  const kind = new Uint8Array(n);
  // 1: ice on the lake, 2: ice on the sea.
  const ice = new Uint8Array(n);
  const land = new Uint8Array(n);
  const sea_ = new Uint8Array(n);
  const soft = sqrt(k);
  const blobs = [[0, -8, 50, 46], [-22, 20, 30, 26], [24, 16, 27, 28], [0, 26, 34, 22]].map((b) => b.map((q) => q * k));
  const coast = () => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const [u0, v0] = lay.from(x + 0.5, z + 0.5);
        const u = u0 + fbm(seed + 11, x / 24, z / 24, 4) * 9 * soft;
        const v = v0 + fbm(seed + 13, x / 24, z / 24, 4) * 9 * soft;
        let e = -1e3;
        for (const [a, b, r, s] of blobs) e = max(e, (1 - hypot((u - a) / r, (v - b) / s)) * min(r, s));
        const edge = min(x, z, W - 1 - x, D - 1 - z);
        land[i] = e > 0 && edge > 7 ? 1 : 0;
        sea_[i] = 1 - land[i];
      }
    }
  };
  coast();
  const inland = distances(sea_, W, D);
  const offshore = distances(land, W, D);
  const shore = new Float32Array(n);
  for (let i = 0; i < n; i++) shore[i] = land[i] ? inland[i] : -offshore[i];

  const hill = { u: -3 * k, v: -29 * k, high: 15.5 + 5 * (k - 1) + rng.range(-1, 1), down: 33 * k, up: 19 * k, wide: 25 * k };
  const knoll = { u: 24 * k, v: -20 * k, high: 7 + 2 * (k - 1), r: 17 * k };
  const lake = { u: -29 * k, v: 9 * k, a: 12.5 * soft, b: 9 * soft };
  const field = { u: 1 * k, v: 16 * k, a: 23 * k, b: 16 * k };
  const shelf = { u: -34 * k, v: 41 * k, r: 13 * soft };

  const raise = () => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const [u, v] = lay.from(x + 0.5, z + 0.5);
        const e = shore[i];
        if (e < 0) {
          h[i] = -1 + max(-13, e * 0.62) + fbm(seed + 23, x / 8, z / 8, 3) * 1.3;
          kind[i] = LAND.sea;
          continue;
        }
        kind[i] = LAND.meadow;
        const roll = fbm(seed + 19, x / 26, z / 26, 4);
        let y = 1.1 + 3.5 * smooth(0.5, 13 * soft, e) + roll * 1.5 * smooth(5, 16, e);
        // The hill: long and smooth down to the field, steep behind.
        const hu = (u - hill.u) / hill.wide;
        const hv = (v - hill.v) / (v > hill.v ? hill.down : hill.up);
        const hd = hypot(hu, hv);
        const crag = smooth(hill.v - 1 * k, hill.v - 9 * k, v);
        const lumps = fbm(seed + 29, x / 11, z / 11, 4);
        if (hd < 1.15) {
          const rise = 1 - smooth(0.04, 1.1, hd + lumps * 0.05 * (1 + crag * 2));
          y += hill.high * rise * (1 + crag * lumps * 0.5) * smooth(0, 7, e);
        }
        const kd = hypot(u - knoll.u, v - knoll.v) / knoll.r;
        if (kd < 1) y += knoll.high * (1 - smooth(0, 1, kd + lumps * 0.08));
        // The field: as good as level.
        const f = 1 - smooth(0.62, 1.05, hypot((u - field.u) / field.a, (v - field.v) / field.b) + roll * 0.08);
        y = lerp(y, 4.5 + 0.55 * fbm(seed + 31, x / 15, z / 15, 2), f * 0.92);
        // The lake lies in a hollow of its own.
        const q = hypot((u - lake.u) / lake.a, (v - lake.v) / lake.b) + fbm(seed + 37, x / 9, z / 9, 3) * 0.2;
        if (q < 1.9 && e > 4) {
          y = lerp(max(y, LAKE + 1), LAKE + 1.1 + max(0, q - 1) * 1.6, 1 - smooth(1.2, 1.9, q));
          if (q < 1) {
            y = LAKE - 0.6 - 2.6 * smooth(1, 0.35, q);
            ice[i] = 1;
            kind[i] = LAND.bed;
          }
        }
        h[i] = y;
      }
    }
  };
  raise();

  // The shelf of ice on the shore, and the floes that have come off it: ice
  // at the level of the sea, cracked into plates.
  const freeze = () => {
    for (let x = 6; x < W - 6; x++) {
      for (let z = 6; z < D - 6; z++) {
        const i = x * D + z;
        const [u, v] = lay.from(x + 0.5, z + 0.5);
        const d = hypot(u - shelf.u, v - shelf.v) / shelf.r + fbm(seed + 41, x / 7, z / 7, 3) * 0.22;
        const e = shore[i];
        if (e < 0 && e > -30 && d < 1.7) {
          // (How near the crack between two plates: plates with jittered middles.)
          const s = d < 1 ? 6.5 : 4.4;
          let a = 1e9;
          let b = 1e9;
          const [ci, cj] = [floor(x / s), floor(z / s)];
          for (let p = -1; p <= 1; p++) {
            for (let q = -1; q <= 1; q++) {
              const r = hypot((ci + p + 0.15 + 0.7 * hash2(seed + 43, ci + p, cj + q)) * s - x - 0.5, (cj + q + 0.15 + 0.7 * hash2(seed + 47, ci + p, cj + q)) * s - z - 0.5);
              if (r < a) ((b = a), (a = r));
              else if (r < b) b = r;
            }
          }
          const crack = d < 0.75 ? 0 : d < 1 ? 0.5 : 0.8 + (d - 1) * 2.4;
          if (b - a > crack && h[i] < -0.6) ice[i] = 2;
        } else if (e >= 0 && e < 9 && d < 1.1) {
          h[i] = lerp(h[i], 1.05, 1 - smooth(0.85, 1.1, d));
        }
      }
    }
  };
  freeze();

  const name = () => {
    const up = (x, z) => h[min(W - 1, max(0, x)) * D + min(D - 1, max(0, z))];
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        if (kind[i] === LAND.bed || kind[i] === LAND.sea) continue;
        const [u, v] = lay.from(x + 0.5, z + 0.5);
        const y = h[i];
        const steep = max(abs(up(x + 1, z) - up(x - 1, z)), abs(up(x, z + 1) - up(x, z - 1))) / 2;
        if (steep > 1.12 + 0.2 * hash2(seed + 53, x, z)) kind[i] = LAND.rock;
        else if (y < 1.6 + 0.4 * fbm(seed + 59, x / 7, z / 7, 2) && shore[i] < 5) kind[i] = LAND.shingle;
        else {
          const f = hypot((u - field.u) / field.a, (v - field.v) / field.b);
          const run = abs(u - hill.u) < 9 * soft && v > hill.v - 3 && v < field.v;
          const woods = fbm(seed + 61, x / 24, z / 24, 3) + 0.3 * smooth(16 * k, 30 * k, abs(u)) + 0.12 * smooth(4, 9, y) - 0.6 * smooth(1.25, 0.95, f);
          kind[i] = woods > 0.12 && !run && shore[i] > 7 && y < hill.high ? LAND.wood : LAND.meadow;
        }
      }
    }
  };
  name();
  return { lay, h, kind, ice, shore, hill, lake, field, shelf, knoll };
}

// ---------------------------------------------------------------- an island of it

// The land laid in blocks on an empty `world`, with its trees, rocks and the
// cabin; and the snow that comes with it (`snow`: see the top).
export function laySnow(world, seed) {
  const { W, D, H, sea } = world;
  const land = shapeSnow({ W, D, sea, seed });
  const { lay, kind, ice, shore, hill, field } = land;
  const { k } = lay;
  const rng = new Rng(seed ^ 0x77c1);
  const heights = new Int16Array(W * D);
  const at = (x, z) => x * D + z;
  const hi = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? 0 : heights[at(x, z)]);
  const fill = () => {
    for (let i = 0; i < W * D; i++) heights[i] = max(2, min(H - 16, sea + round(land.h[i])));
    // No lone lumps or holes in it, and banks that hold the lake in.
    for (let pass = 0; pass < 2; pass++) {
      for (let x = 1; x < W - 1; x++) {
        for (let z = 1; z < D - 1; z++) {
          const i = at(x, z);
          if (ice[i] || heights[i] <= sea || kind[i] === LAND.rock) continue;
          const beside = [heights[i - D], heights[i + D], heights[i - 1], heights[i + 1]].sort((a, b) => b - a);
          if (heights[i] > beside[1]) heights[i] = max(sea + 1, beside[1]);
          else if (heights[i] < beside[2]) heights[i] = beside[2];
        }
      }
    }
    for (let x = 2; x < W - 2; x++) {
      for (let z = 2; z < D - 2; z++) {
        if (ice[at(x, z)] !== 1) continue;
        for (let a = -2; a <= 2; a++) {
          for (let b = -2; b <= 2; b++) {
            const i = at(x + a, z + b);
            if (ice[i] !== 1) heights[i] = max(heights[i], sea + LAKE + (hypot(a, b) < 1.5 ? 1 : 0));
          }
        }
      }
    }
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = at(x, z);
        const y1 = heights[i];
        const r = hash2(seed + 3, x, z);
        let top = B.SNOW;
        let under = B.DIRT;
        let thick = 2;
        const what = kind[i];
        if (what === LAND.rock) top = under = B.BASALT;
        else if (what === LAND.shingle) ((top = B.PEBBLES), (under = B.BASALT));
        else if (what === LAND.bed) ((top = r < 0.5 ? B.PEBBLES : B.SAND), (thick = 1));
        else if (what === LAND.sea) top = under = shore[i] > -10 ? B.BASALT : r < 0.4 ? B.PEBBLES : B.SAND;
        world.set(x, 0, z, B.MAGIC_FLOOR);
        for (let y = 1; y <= y1; y++) world.set(x, y, z, y === y1 ? top : y >= y1 - thick ? under : B.BASALT);
        const wet = ice[i] === 1 ? sea + LAKE : sea;
        for (let y = y1 + 1; y <= wet; y++) world.set(x, y, z, y === wet && ice[i] ? B.ICE : B.WATER);
      }
    }
  };
  fill();

  const taken = new Uint8Array(W * D);
  const claim = (x, z, r) => {
    for (let a = -ceil(r); a <= r; a++) for (let b = -ceil(r); b <= r; b++) if (hypot(a, b) <= r && x + a >= 0 && z + b >= 0 && x + a < W && z + b < D) taken[at(x + a, z + b)] = 1;
  };
  const plot = new Plot(world, lay, heights, taken);

  // ---------------------------------------------------------------- the cabin
  const cu = round(field.u + 15);
  const cv = round(field.v - 5);
  layCabin(plot, cu, cv);
  const [sx, sz] = lay.cell(cu - 11, cv + 7);
  const [lx, lz] = lay.at(field.u - 4, field.v - 9);
  world.spawn = { x: sx + 0.5, y: hi(sx, sz) + 1, z: sz + 0.5, yaw: atan2(lx - sx - 0.5, lz - sz - 0.5) };

  const free = (x, z) => x > 3 && z > 3 && x < W - 4 && z < D - 4 && !taken[at(x, z)] && !ice[at(x, z)] && hi(x, z) > sea && world.get(x, hi(x, z) + 1, z) === B.AIR;

  // ---------------------------------------------------------------- its snow
  const snow = layDrifts({ world, land, rng, hi, free, claim, cu, cv, seed });
  claim(sx, sz, 6);
  // (Nothing grows in the way of the sleds, nor on the field.)
  const kept = (x, z) => {
    const [u, v] = lay.from(x + 0.5, z + 0.5);
    if (hypot((u - field.u) / field.a, (v - field.v) / field.b) < 0.95) return true;
    return abs(u - hill.u) < 7 * sqrt(k) && v > hill.v - 5 && v < field.v;
  };

  // ---------------------------------------------------------------- what grows
  const trees = [];
  const area = (W * D) / (128 * 128);
  const woods = () => {
    const want = round(150 * area);
    for (let tries = 0, n = 0; tries < 12000 * area && n < want; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      const wood = kind[i] === LAND.wood;
      if ((!wood && !(kind[i] === LAND.meadow && rng.chance(0.035))) || shore[i] < 5 || kept(x, z) || !free(x, z)) continue;
      const near = wood ? 2.9 + 1.6 * hash2(seed + 67, floor(x / 9), floor(z / 9)) : 7;
      if (trees.some((t) => abs(t.x - x) < near && abs(t.z - z) < near && hypot(t.x - x, t.z - z) < near)) continue;
      const y = hi(x, z) + 1;
      const cells = [[x, y, z, rng.chance(0.045) ? B.WILD_SNAG : B.WILD_PINE]];
      for (let q = rng.int(4, 6); q > 0; q--) cells.push([x, y + q, z, B.TREE_CORE]);
      for (const [a, b, c, id] of cells) world.set(a, b, c, id);
      trees.push({ x, z, cells, r: 4 });
      claim(x, z, 1);
      n++;
    }
  };
  woods();
  const put = (x, z, id) => {
    world.set(x, hi(x, z) + 1, z, id);
    taken[at(x, z)] = 1;
  };
  const boulders = () => {
    for (let tries = 0, n = 0; tries < 5000 * area && n < 26 * area; tries++) {
      const x = rng.int(5, W - 6);
      const z = rng.int(5, D - 6);
      const i = at(x, z);
      if (kept(x, z) || !free(x, z) || (kind[i] !== LAND.rock && kind[i] !== LAND.shingle && !rng.chance(0.12))) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => abs(hi(x + a, z + b) - hi(x, z)) > 1)) continue;
      put(x, z, B.BOULDER);
      n++;
    }
    for (let tries = 0, n = 0; tries < 3000 * area && n < 5 * area; tries++) {
      const x = rng.int(5, W - 6);
      const z = rng.int(5, D - 6);
      if (kind[at(x, z)] !== LAND.wood || !free(x, z)) continue;
      put(x, z, B.LOGS);
      n++;
    }
  };
  boulders();

  // Where the sleds wait: by the cabin, and at the top of the hill.
  const sleds = [];
  const wait = (u, v, du, dv) => {
    const [x, z] = lay.cell(u, v);
    const [a, b] = lay.way(du, dv);
    if (world.get(x, hi(x, z) + 1, z) === B.AIR) sleds.push({ type: 'sled', x: x + 0.5, y: hi(x, z) + 1, z: z + 0.5, yaw: atan2(a, b) });
  };
  wait(cu - 5, cv + 8, -1, 0);
  wait(cu - 5, cv + 10, -1, 0);
  wait(floor(hill.u - 1), floor(hill.v + 2 * k), 0, 1);
  wait(floor(hill.u + 2), floor(hill.v + 2 * k), 0, 1);
  return { heights, land, trees, spawn: { x: sx, z: sz }, sleds, snow };
}

// A log cabin at the edge of the field, its porch and its door towards it
// (towards less u): a fire on, a bed, a table, firewood under the eaves.
function layCabin(plot, u, v) {
  const [wide, deep] = [6, 8];
  const y = max(plot.high(u, v), plot.high(u - 2, v + 4), plot.high(u + wide, v + deep));
  plot.level(u - 3, v - 1, u + wide + 1, v + deep + 1, y, B.SNOW);
  const [u1, v1] = [u + wide - 1, v + deep - 1];
  const tall = 3;
  for (let a = u; a <= u1; a++) {
    for (let b = v; b <= v1; b++) {
      const edge = a === u || a === u1 || b === v || b === v1;
      const corner = (a === u || a === u1) && (b === v || b === v1);
      plot.set(a, y, b, B.PARQUET);
      if (edge) for (let q = 0; q <= tall; q++) plot.set(a, y + q, b, q === 0 ? B.STONE : corner ? B.WOOD : B.PLANKS);
      if (edge) plot.set(a, y + tall + 1, b, B.PLANKS);
    }
  }
  // The roof, its ridge along v, out over the porch in front.
  const half = ceil(wide / 2);
  for (let r = 0; r <= half; r++) {
    const [lo, up] = [u - 1 + r, u1 + 1 - r];
    if (lo > up) break;
    for (let b = v - 1; b <= v1 + 1; b++) {
      const q = y + tall + 1 + r;
      if (lo === up) plot.set(lo, q, b, B.PLANKS);
      else {
        plot.face(lo, q, b, B.ROOF_SLATE, -1, 0);
        plot.face(up, q, b, B.ROOF_SLATE, 1, 0);
      }
    }
    for (const b of [v, v1]) for (let a = lo + 1; a < up; a++) plot.set(a, y + tall + 1 + r, b, B.PLANKS);
  }
  // Its chimney.
  for (let q = 1; q <= tall + half + 3; q++) plot.set(u1, y + q, v + 2, B.STONE);
  // The door, and a window either side of it; more round about.
  const mid = v + floor(deep / 2);
  for (const q of [1, 2]) plot.face(u, y + q, mid, B.DOORS[1], -1, 0);
  for (const b of [mid - 2, mid + 2]) plot.set(u, y + 2, b, B.GLASS);
  for (const b of [mid - 1, mid + 1]) plot.set(u1, y + 2, b, B.GLASS);
  for (const b of [v, v1]) plot.set(u + 2, y + 2, b, B.GLASS);
  // The porch: a deck, two posts, a lamp, and the firewood.
  for (let b = v + 1; b < v1; b++) plot.set(u - 1, y, b, B.PLANKS);
  for (const b of [v + 1, v1 - 1]) for (let q = 1; q <= tall; q++) plot.set(u - 1, y + q, b, q === tall ? B.LAMP : B.FENCE);
  plot.set(u + wide, y + 1, v + 5, B.LOGS);
  plot.set(u + wide, y + 1, v + 6, B.LOGS);
  // Inside.
  plot.face(u1 - 1, y + 1, v + 2, B.FIREPLACE, -1, 0);
  plot.set(u + 1, y + 1, v + 1, B.LAMP);
  plot.set(u1 - 1, y + 1, v1 - 1, B.BOOKSHELF);
  plot.face(u + 1, y + 1, v1 - 1, B.BED, -1, 0);
  plot.set(u + 3, y + 1, mid + 1, B.TABLE);
  plot.face(u + 3, y + 1, mid, B.CHAIR, 0, 1);
}

// ---------------------------------------------------------------- snow

// The drifts the wind has left, one of them with a hollow dug into it
// already; the snowman; and the wall.
function layDrifts({ world, land, rng, hi, free, claim, cu, cv, seed }) {
  const { lay, field, hill, kind, shore } = land;
  const { W, D } = world;
  const acts = [];
  let bits = 1;
  const q = (v) => round(v * U);
  // How high the snow lies there, about, from the ground round it.
  const level = (x, z, r = 1) => {
    let sum = 0;
    let n = 0;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) ((sum += hi(floor(x) + a, floor(z) + b)), n++);
    return sum / n + 1 + DEEP;
  };
  // A drift, so long and so wide from its middle, lying along (du, dv).
  const drift = (u, v, long, wide, high, du, dv) => {
    const [x, z] = lay.at(u, v);
    const [a, b] = lay.way(du, dv);
    const l = hypot(a, b);
    const slope = (dx, dz) => (level(x + dx * 4, z + dz * 4) - level(x - dx * 4, z - dz * 4)) / 8;
    const tilt = (s) => max(-60, min(60, round(s * 100)));
    acts.push([BANK, q(x), q(level(x, z, 2) - 0.12), q(z), q(long), q(wide), q(high), round((a / l) * 1000), round((b / l) * 1000), tilt(slope(1, 0)), tilt(slope(0, 1)), rng.int(0, 65535)]);
    for (let s = -1; s <= 1; s += 0.5) claim(floor(x + (a / l) * long * s * 0.8), floor(z + (b / l) * long * s * 0.8), wide + 1);
    return { x, z, y: level(x, z, 2), a: a / l, b: b / l };
  };
  // The big one at the far side of the field, with the beginnings of a den.
  const big = drift(field.u - 13, field.v + 1, 7, 4.2, 3.1, 0.25, 1);
  const den = () => {
    const [toX, toZ] = lay.way(1, 0);
    const y = big.y + 0.45;
    for (let s = 4.6; s > 0.7; s -= 0.32) acts.push([DIG, q(big.x + toX * s), q(y + (s > 3.6 ? 0 : 0.12)), q(big.z + toZ * s), s > 1.9 ? 38 : 56, 0, 127, 0, rng.int(0, 65535)]);
  };
  den();
  drift(field.u + 6, field.v - 15, 5.5, 3, 2.2, 1, 0.2);
  drift(cu + 3, cv + 13, 5, 2.6, 1.9, 1, -0.15);
  drift(hill.u + 14, hill.v + 24 * lay.k, 6, 3.2, 2.5, 0.8, 0.5);
  // And a few more wherever there is room for one.
  const more = () => {
    const want = round(3 * ((W * D) / (128 * 128)));
    for (let tries = 0, n = 0; tries < 3000 && n < want; tries++) {
      const x = rng.int(12, W - 13);
      const z = rng.int(12, D - 13);
      if (kind[x * D + z] !== LAND.meadow || shore[x * D + z] < 9 || !free(x, z)) continue;
      let clear = true;
      for (let a = -8; a <= 8 && clear; a += 2) for (let b = -8; b <= 8 && clear; b += 2) clear = free(x + a, z + b) && abs(hi(x + a, z + b) - hi(x, z)) <= 2;
      const [u, v] = lay.from(x, z);
      if (!clear || hypot(u - cu + 11, v - cv - 7) < 14) continue;
      drift(u, v, rng.range(4, 7), rng.range(2.4, 3.6), rng.range(1.6, 2.8), rng.range(0.4, 1), rng.range(-0.6, 0.6));
      n++;
    }
  };
  more();

  const stick = (kind_, x, y, z, turn, colour = 0, size = 100, ground = 0) => acts.push([PUT, bits++, BIT_BY_KEY[kind_], q(x), q(y), q(z), ...turn.map((t) => round(t * 1000)), colour, size, ground]);
  // The snowman, looking at whoever arrives, and out of the way of the sleds.
  const snowman = () => {
    const [x, z] = lay.at(field.u + 1.5, field.v - 8);
    const g = level(x, z);
    const face = atan2(world.spawn.x - x, world.spawn.z - z);
    const balls = [[0.62, 0.44], [0.46, 1.27], [0.32, 1.92]];
    const twist = [0, round(1000 * sin(face / 2)), 0, round(1000 * cos(face / 2))];
    for (const [r, y] of balls) acts.push([BALL, q(x), q(g + y), q(z), q(r), ...twist, rng.int(0, 65535)]);
    // On one of the balls, so far round and so far up from straight ahead.
    const on = (ball, name, side, up, { spin = 0, colour = 0, size = 100, out = 0 } = {}) => {
      const [r, y] = balls[ball];
      const n = [sin(face + side) * cos(up), sin(up), cos(face + side) * cos(up)];
      stick(name, x + n[0] * (r + out), g + y + n[1] * (r + out), z + n[2] * (r + out), turnTo(...n, spin), colour, size);
    };
    on(2, 'coal', -0.36, 0.3, { size: 120 });
    on(2, 'coal', 0.36, 0.3, { size: 120 });
    on(2, 'carrot', 0, 0.06, { out: -0.02 });
    for (const [side, up] of [[-0.42, -0.2], [-0.22, -0.34], [0, -0.39], [0.22, -0.34], [0.42, -0.2]]) on(2, 'coal', side, up, { size: 70 });
    for (const up of [0.42, 0.08, -0.26]) on(1, 'coal', 0, up, { size: 110 });
    on(1, 'stick', -1.45, 0.42, { spin: 0.6, out: -0.06 });
    on(1, 'stick', 1.45, 0.5, { spin: 2.4, out: -0.06 });
    stick('scarf', x, g + 1.62, z, turnTo(0, 1, 0, face), 0, 118);
    stick('tophat', x, g + 1.92 + 0.27, z, turnTo(0.06, 1, 0.04, face), 0, 105);
    claim(floor(x), floor(z), 3);
  };
  snowman();
  // The wall somebody has begun: two rows of bricks and a heap to make the
  // rest of.
  const wall = () => {
    const [wu, wv] = [field.u + 5, field.v + 6];
    const [ax, az] = lay.way(1, 0.35);
    const yaw = atan2(-az, ax);
    const turn = [0, round(1000 * sin(yaw / 2)), 0, round(1000 * cos(yaw / 2))];
    const [x0, z0] = lay.at(wu, wv);
    const l = hypot(ax, az);
    const step = 0.54 * 1.5;
    const g = level(x0, z0, 2) - 0.12;
    for (const [row, from, to] of [[0, 0, 6], [1, 0.5, 5], [2, 1, 3]]) {
      for (let i = from; i < to; i++) acts.push([MOLD, q(x0 + (ax / l) * i * step), q(g + row * 0.47), q(z0 + (az / l) * i * step), ...turn, MOLD_BY_KEY.brick, 150]);
    }
    const [hx, hz] = lay.at(wu + 7.5, wv + 1.5);
    for (let i = 0; i < 9; i++) acts.push([HEAP, q(hx), q(level(hx, hz) - 0.05), q(hz), 110, 0, 0, seed + i * 37 & 65535]);
    claim(floor(x0), floor(z0), 4);
  };
  wall();
  // Ducks in a row by the cabin's porch.
  const ducks = () => {
    const [dx, dz] = lay.way(-1, 0);
    const yaw = atan2(dx, dz);
    [[0, 170], [1.0, 115], [1.7, 100], [2.35, 90]].forEach(([s, size]) => {
      const [x, z] = lay.at(cu - 2.4, cv + 0.6 - s);
      acts.push([MOLD, q(x), q(level(x, z, 0) - 0.17), q(z), 0, round(1000 * sin(yaw / 2)), 0, round(1000 * cos(yaw / 2)), MOLD_BY_KEY.duck, size]);
    });
  };
  ducks();
  return acts;
}

