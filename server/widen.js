// The AI friend's own island has no last spot to build on (buddy.js): when
// a build of its finds no room, the island grows. Its world is made bigger
// by BY blocks on every side, the sea round the old island (and the water
// joined to it) turned into meadow joined to the new, and a band of sea
// kept along the new edge, so it is still an island. A pond on the land
// stays. Everything there moves BY east and south in the world's own
// coordinates (room.js resizeWorld), as on a Grow Island.
//
// What bounds it is how big a world may be kept in memory, every block of
// it: GROW_MAX_SIDE a side and GROW_MAX_AREA columns, as a Grow Island.
import * as B from '../public/js/shared/blocks.js';
import { GROW_MAX_AREA, GROW_MAX_SIDE, World } from '../public/js/shared/world.js';

export const BY = 32;
// The sea along its edge, in blocks.
export const SHORE = 12;

// The meadow of a column: stone, dirt, and grass one block over the sea.
function meadow(blocks, col, H, sea) {
  const base = col * H;
  blocks.fill(B.AIR, base, base + H);
  blocks.fill(B.STONE, base, base + sea - 2);
  blocks.fill(B.DIRT, base + sea - 2, base + sea + 1);
  blocks[base + sea + 1] = B.GRASS;
}

// Open sea: sand at the bottom, water up to the sea.
function ocean(blocks, col, H, sea) {
  const base = col * H;
  blocks.fill(B.AIR, base, base + H);
  blocks.fill(B.STONE, base, base + sea - 6);
  blocks.fill(B.SAND, base + sea - 6, base + sea - 4);
  blocks.fill(B.WATER, base + sea - 4, base + sea + 1);
}

// Whether the column x, z of a world is water at the sea (or a block under
// it, where it has drained a little) with nothing solid over it (rain may
// stand on it); and whether it is the open sea itself, deep and open to
// the sky (a pond is shallower).
function wet(world, x, z) {
  const { sea } = world;
  const at = world.get(x, sea, z);
  if (at !== B.WATER && !(at === B.AIR && world.get(x, sea - 1, z) === B.WATER)) return false;
  for (let y = sea + 1; y < world.H; y++) {
    const id = world.get(x, y, z);
    if (id !== B.AIR && id !== B.WATER) return false;
  }
  return true;
}
const isSea = (world, x, z) => wet(world, x, z) && world.get(x, world.sea - 2, z) === B.WATER && world.get(x, world.sea + 1, z) === B.AIR;

// A bigger copy of the world: { world, dx, dz }, how far everything already
// there moved, or null when it may grow no more.
export function widened(world, by = BY) {
  const { H, sea } = world;
  const W = world.W + 2 * by;
  const D = world.D + 2 * by;
  if (W > GROW_MAX_SIDE || D > GROW_MAX_SIDE || W * D > GROW_MAX_AREA) return null;
  const blocks = new Uint16Array(W * D * H);
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const edge = Math.min(x, z, W - 1 - x, D - 1 - z) < SHORE;
      (edge ? ocean : meadow)(blocks, x * D + z, H, sea);
    }
  }
  for (let x = 0; x < world.W; x++) {
    const from = x * world.D * H;
    blocks.set(world.blocks.subarray(from, from + world.D * H), ((x + by) * D + by) * H);
  }
  // The old sea, and the water joined to it: meadow now.
  const seen = new Uint8Array(world.W * world.D);
  const todo = [];
  const reach = (x, z) => {
    if (x < 0 || z < 0 || x >= world.W || z >= world.D || seen[x * world.D + z] || !wet(world, x, z)) return;
    seen[x * world.D + z] = 1;
    todo.push(x, z);
  };
  for (let x = 0; x < world.W; x++) {
    for (let z = 0; z < world.D; z++) {
      if (x === 0 || z === 0 || x === world.W - 1 || z === world.D - 1 || isSea(world, x, z)) reach(x, z);
    }
  }
  while (todo.length) {
    const z = todo.pop();
    const x = todo.pop();
    meadow(blocks, (x + by) * D + (z + by), H, sea);
    reach(x + 1, z), reach(x - 1, z), reach(x, z + 1), reach(x, z - 1);
  }
  const meta = world.meta();
  const spawn = { ...meta.spawn, x: meta.spawn.x + by, z: meta.spawn.z + by };
  return { world: new World({ ...meta, W, D, spawn, blocks }), dx: by, dz: by };
}
