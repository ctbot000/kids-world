// What stands where on a Real Island (render/life/), as its drawing sees it:
// which leaves are a tree's crown, which wood is a tree's trunk, and which
// blocks fill their place and hide what is behind them.
import * as B from '../../shared/blocks.js';

const CROWN = new Uint8Array(B.BLOCK_IDS);
for (const id of [B.LEAVES, B.PINE_LEAVES, B.SNOWY_LEAVES, B.KATSURA_LEAVES, B.PALM_LEAVES, B.COTTON_CANDY]) CROWN[id] = 1;
export const isCrown = (id) => CROWN[id] === 1;

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const isWood = (id) => id === B.WOOD || id === B.KATSURA_WOOD;

// Whether a block of wood is a tree's trunk: in a column of it standing on
// its own, with leaves about its top. (A cotton candy tree's is white bricks.)
export function isTreeWood(world, x, y, z) {
  const id = world.get(x, y, z);
  if (!isWood(id) && id !== B.TOY_BRICKS[11]) return false;
  let y1 = y;
  while (world.get(x, y1 + 1, z) === id) y1++;
  let leaves = isCrown(world.get(x, y1 + 1, z)) ? 2 : 0;
  for (const [a, b] of DIRS) for (const k of [0, 1]) if (isCrown(world.get(x + a, y1 + k, z + b))) leaves++;
  if (leaves < 3) return false;
  for (const [a, b] of DIRS) if (world.get(x + a, y, z + b) === id) return false;
  return true;
}

// Blocks that do not reach the sides of their cell, for all that they are
// solid to walk on.
const LOOSE = new Uint8Array(B.BLOCK_IDS);
for (let id = 1; id < B.BLOCK_IDS; id++) {
  if (B.isTreeFoot(id) || CROWN[id] || B.SPECIAL[id]) LOOSE[id] = 1;
  if (/^(bomb|trampoline|lamp|escape-lamp|sky-lantern|lantern-lamp|lantern-lamp-on|lightning-rod|crystal|crystal-blue|cactus|boulder|logs|bramble|mass|wild-lighthouse)$/.test(B.BLOCKS[id]?.key ?? '')) LOOSE[id] = 1;
}
LOOSE[B.TREE_CORE] = 1;

// Whether the block at (x, y, z) fills its cell, so nothing beside it shows
// through.
export function fills(world, x, y, z, id = world.get(x, y, z)) {
  if (!B.OPAQUE[id] || LOOSE[id]) return false;
  return !((isWood(id) || id === B.TOY_BRICKS[11]) && isTreeWood(world, x, y, z));
}
