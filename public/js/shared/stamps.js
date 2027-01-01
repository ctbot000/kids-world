// Ready-made builds: trees (for world generation and for sprouts that grow)
// and the stamps in the toy box. Each is a list of cells [dx, dy, dz, block]
// relative to where it goes: dy = 0 is the first layer above the ground, dx
// runs to the builder's right and dz away from them.
import * as B from './blocks.js';
import { Rng } from './rng.js';

const [RED, ORANGE, YELLOW, LIME, GREEN, TEAL, SKY, BLUE, PURPLE, LAVENDER, PINK, WHITE, GRAY, CHARCOAL, BROWN, TAN] = B.TOY_BRICKS;
const [RED_CLOTH, ORANGE_CLOTH, YELLOW_CLOTH, GREEN_CLOTH, BLUE_CLOTH, PURPLE_CLOTH, PINK_CLOTH, WHITE_CLOTH] = B.CLOTHS;

class Cells {
  constructor() {
    this.map = new Map();
  }

  put(dx, dy, dz, id) {
    this.map.set(`${dx},${dy},${dz}`, [dx, dy, dz, id]);
  }

  // Only where nothing has been put yet.
  add(dx, dy, dz, id) {
    const key = `${dx},${dy},${dz}`;
    if (!this.map.has(key)) this.map.set(key, [dx, dy, dz, id]);
  }

  has(dx, dy, dz) {
    return this.map.has(`${dx},${dy},${dz}`);
  }

  get(dx, dy, dz) {
    return this.map.get(`${dx},${dy},${dz}`)?.[3] ?? 0;
  }

  box(x0, y0, z0, x1, y1, z1, id) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.put(x, y, z, id);
  }

  list() {
    return [...this.map.values()];
  }
}

function blob(c, cx, cy, cz, rx, ry, rz, id, rng = null, fuzz = 0) {
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
        if (d <= 1 - (rng && fuzz ? rng.next() * fuzz : 0)) c.add(x, y, z, id);
      }
    }
  }
}

// ---------------------------------------------------------------- trees

export function oakTree(rng, big = false) {
  const c = new Cells();
  const h = big ? rng.int(5, 6) : rng.int(3, 4);
  for (let y = 0; y < h; y++) c.put(0, y, 0, B.WOOD);
  const r = big ? 3.2 : 2.3;
  blob(c, 0, h + (big ? 0.5 : 0), 0, r, r * 0.85, r, B.LEAVES, rng, 0.25);
  return c.list();
}

// A round fruit tree with fruit hanging around the bottom of its crown.
export function fruitTree(rng, fruitId, count = 3) {
  const c = new Cells();
  const h = rng.int(3, 4);
  for (let y = 0; y < h; y++) c.put(0, y, 0, B.WOOD);
  blob(c, 0, h + 0.4, 0, 2.3, 1.9, 2.3, B.LEAVES);
  // Fruit goes in empty cells right beside the lowest ring of leaves.
  const spots = [];
  for (const [dx, dz] of [
    [3, 0],
    [-3, 0],
    [0, 3],
    [0, -3],
    [2, 2],
    [-2, 2],
    [2, -2],
    [-2, -2],
  ]) {
    for (let y = h - 1; y <= h + 1; y++) {
      if (c.has(dx, y, dz)) continue;
      const touches = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 0, 1],
        [0, 0, -1],
        [0, 1, 0],
      ].some(([ax, ay, az]) => c.get(dx + ax, y + ay, dz + az) === B.LEAVES);
      if (touches) {
        spots.push([dx, y, dz]);
        break;
      }
    }
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  for (const [dx, y, dz] of spots.slice(0, count)) c.put(dx, y, dz, fruitId);
  return c.list();
}

export function pineTree(rng, snowy = false) {
  const c = new Cells();
  const h = rng.int(5, 7);
  for (let y = 0; y < h; y++) c.put(0, y, 0, B.WOOD);
  const layers = h + 1;
  for (let i = 1; i <= layers; i++) {
    const y = i + 1;
    const r = Math.max(0.6, 2.6 * (1 - (i - 1) / layers));
    const leaf = snowy && (i % 2 === 0 || i === layers) ? B.SNOWY_LEAVES : B.PINE_LEAVES;
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x * x + z * z <= r * r && !(x === 0 && z === 0 && y < h)) c.add(x, y, z, leaf);
  }
  c.put(0, layers + 2, 0, snowy ? B.SNOWY_LEAVES : B.PINE_LEAVES);
  return c.list();
}

// A katsura tree (Cercidiphyllum): a real tree, not made of blocks — its
// foot, which the model grows from (render/katsura.js), and the inside of
// its trunk above that, to bump into. A giant's trunks spread wider.
export function katsuraTree(big = false) {
  const c = new Cells();
  c.put(0, 0, 0, big ? B.KATSURA_GIANT : B.KATSURA_TREE);
  for (let y = 1; y <= (big ? 3 : 2); y++) c.put(0, y, 0, B.TREE_CORE);
  return c.list();
}

export function candyTree(rng) {
  const c = new Cells();
  const h = rng.int(4, 5);
  for (let y = 0; y < h; y++) c.put(0, y, 0, WHITE);
  blob(c, 0, h + 1, 0, 2.4, 2.1, 2.4, B.COTTON_CANDY, rng, 0.2);
  return c.list();
}

// A cactus (a desert island's): a ribbed green column out of the sand, with
// an arm or two reaching up from its side.
export function cactus(rng) {
  const c = new Cells();
  const h = rng.int(3, 5);
  for (let y = 0; y < h; y++) c.put(0, y, 0, B.CACTUS);
  if (rng.chance(0.7)) {
    c.put(1, 1, 0, B.CACTUS);
    c.put(2, 1, 0, B.CACTUS);
    c.put(2, 2, 0, B.CACTUS);
  }
  if (rng.chance(0.5)) {
    c.put(0, 2, -1, B.CACTUS);
    c.put(0, 2, -2, B.CACTUS);
    c.put(0, 3, -2, B.CACTUS);
  }
  return c.list();
}

// A palm tree (a desert island's, round its oasis): a trunk leaning a little
// as it climbs, and a crown of fronds spread out on every side, the middle
// one holding up its head.
export function palmTree(rng) {
  const c = new Cells();
  const h = rng.int(5, 7);
  const [lx, lz] = rng.pick([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]);
  let x = 0;
  let z = 0;
  for (let y = 0; y < h; y++) {
    if (y === Math.floor(h / 2) + 1) {
      x += lx;
      z += lz;
    }
    c.put(x, y, z, B.WOOD);
  }
  c.put(x, h, z, B.PALM_LEAVES);
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ]) {
    c.put(x + dx, h, z + dz, B.PALM_LEAVES);
    if (dx === 0 || dz === 0) {
      c.put(x + dx * 2, h, z + dz * 2, B.PALM_LEAVES);
      c.put(x + dx * 3, h - 1, z + dz * 3, B.PALM_LEAVES);
    }
  }
  return c.list();
}

// What a sprout grows into.
export function grownTree(kind, seed) {
  const rng = new Rng(seed);
  if (kind === 'oak') return oakTree(rng);
  if (kind === 'pine') return pineTree(rng, false);
  if (kind === 'candy') return candyTree(rng);
  if (kind === 'katsura') return katsuraTree();
  if (kind?.startsWith('fruit-')) {
    const fruit = B.blockByKey(kind.slice(6));
    if (fruit) return fruitTree(rng, fruit.id, 3);
  }
  return oakTree(rng);
}

// ---------------------------------------------------------------- stamps

function house() {
  const c = new Cells();
  // Floor, walls with a door and windows, then a stepped roof.
  c.box(-3, 0, 0, 3, 0, 6, B.PLANKS);
  for (let y = 1; y <= 4; y++) {
    for (let x = -3; x <= 3; x++) {
      for (let z = 0; z <= 6; z++) {
        const edge = x === -3 || x === 3 || z === 0 || z === 6;
        if (!edge) {
          c.put(x, y, z, B.AIR);
          continue;
        }
        const corner = (x === -3 || x === 3) && (z === 0 || z === 6);
        c.put(x, y, z, corner ? B.WOOD : B.PLANKS);
      }
    }
  }
  // Door (front, facing the builder) and windows.
  c.put(0, 1, 0, B.AIR);
  c.put(0, 2, 0, B.AIR);
  for (const x of [-2, 2]) c.put(x, 2, 0, B.GLASS);
  for (const z of [2, 4]) {
    c.put(-3, 2, z, B.GLASS);
    c.put(3, 2, z, B.GLASS);
  }
  c.put(0, 2, 6, B.GLASS);
  for (let step = 0; step <= 3; step++) {
    const y = 5 + step;
    const lo = -4 + step;
    const hi = 4 - step;
    for (let x = lo; x <= hi; x++) {
      for (let z = -1; z <= 7; z++) {
        if (x === lo || x === hi || step === 3) c.put(x, y, z, RED);
        else if (z >= 0 && z <= 6) c.put(x, y, z, z === 0 || z === 6 ? B.PLANKS : B.AIR);
      }
    }
  }
  c.put(0, 4, 3, B.LAMP);
  // Furnished inside (furniture faces -z, the way in, unless turned): a bed
  // along the left wall, a bookshelf at the back, a table with two chairs,
  // a picture by them, a plant by the door and a rug in the middle.
  for (let x = -1; x <= 1; x++) for (let z = 2; z <= 3; z++) c.put(x, 0, z, B.CARPETS[0]);
  c.put(-2, 1, 4, B.BED);
  c.put(-2, 1, 5, B.BED);
  c.put(0, 1, 5, B.BOOKSHELF);
  c.put(1, 1, 3, B.TABLE);
  c.put(2, 1, 3, B.TABLE);
  c.put(1, 1, 2, B.turnedTo(B.CHAIR, 1));
  c.put(1, 1, 4, B.CHAIR);
  c.put(2, 3, 3, B.turnedTo(B.PICTURE, 2));
  c.put(2, 1, 5, B.POTTED_PLANT);
  c.put(-2, 1, 1, B.POTTED_PLANT);
  // A little doormat of flowers.
  c.put(-1, 1, -1, B.TULIP);
  c.put(1, 1, -1, B.DAISY);
  c.put(-1, 0, -1, B.GRASS);
  c.put(1, 0, -1, B.GRASS);
  return c.list();
}

// A log cabin: walls of stacked tree trunks with a course of planks between
// them, a bop-to-open door, glass windows, a low wood roof and a plank porch
// before the door — and inside a glowing fireplace with a stone chimney, a pet
// bed by the fire and a table to sit at.
function cabin() {
  const c = new Cells();
  // A plank floor, then the walls: a course of trunks, a course of planks.
  c.box(-4, 0, 0, 4, 0, 7, B.PLANKS);
  for (let y = 1; y <= 4; y++) {
    for (let x = -4; x <= 4; x++) {
      for (let z = 0; z <= 7; z++) {
        const sideX = x === -4 || x === 4;
        const sideZ = z === 0 || z === 7;
        if (!sideX && !sideZ) {
          c.put(x, y, z, B.AIR);
          continue;
        }
        c.put(x, y, z, y % 2 ? B.WOOD : B.PLANKS);
      }
    }
  }
  // The door at the front (two tall, one door that swings as a whole) and
  // the windows either side of it, down both ends and at the back.
  c.put(0, 1, 0, B.DOORS[1]);
  c.put(0, 2, 0, B.DOORS[1]);
  for (const x of [-2, 2]) c.put(x, 2, 0, B.GLASS);
  for (const z of [2, 5]) {
    c.put(-4, 2, z, B.GLASS);
    c.put(4, 2, z, B.GLASS);
  }
  c.put(0, 2, 7, B.GLASS);
  // The roof climbs in steps from both sides to a ridge, wood over the
  // slopes and out past the front and back, the gables in planks.
  for (let step = 0; step <= 3; step++) {
    const y = 5 + step;
    const lo = -5 + step;
    const hi = 5 - step;
    for (let x = lo; x <= hi; x++) {
      for (let z = -1; z <= 8; z++) {
        if (x <= lo + 1 || x >= hi - 1 || step === 3) c.put(x, y, z, B.WOOD);
        else if (z >= 0 && z <= 7) c.put(x, y, z, z === 0 || z === 7 ? B.PLANKS : B.AIR);
      }
    }
  }
  // A stone chimney up the back gable and out above the roof, and the
  // fireplace it serves inside.
  for (let y = 5; y <= 9; y++) c.put(2, y, 7, B.STONE);
  c.put(2, 1, 6, B.FIREPLACE);
  // Furnished: a rug before the fire, the pet bed in the corner opposite
  // it, a table with two chairs, a bookshelf along the wall and a lamp under
  // the ridge.
  for (let x = -1; x <= 1; x++) for (let z = 3; z <= 5; z++) c.put(x, 0, z, B.CARPETS[2]);
  c.put(-2, 1, 6, B.PET_BED);
  c.put(-1, 1, 3, B.TABLE);
  c.put(0, 1, 3, B.TABLE);
  c.put(-1, 1, 2, B.turnedTo(B.CHAIR, 1));
  c.put(0, 1, 4, B.CHAIR);
  c.put(-3, 1, 2, B.turnedTo(B.BOOKSHELF, 0));
  c.put(0, 7, 4, B.LAMP);
  // The porch: a plank floor before the door, two trunk posts holding a
  // plank roof over it, with a lamp set in the roof (a lamp is a solid
  // block, so one hung below would stand in the way to the door).
  c.box(-2, 0, -2, 2, 0, -1, B.PLANKS);
  for (const x of [-2, 2]) for (let y = 1; y <= 2; y++) c.put(x, y, -2, B.WOOD);
  c.box(-2, 3, -2, 2, 3, -1, B.PLANKS);
  c.put(0, 3, -2, B.LAMP);
  return c.list();
}

function tower() {
  const c = new Cells();
  for (let y = 0; y <= 8; y++) {
    for (let x = -2; x <= 2; x++) {
      for (let z = 0; z <= 4; z++) {
        const edge = x === -2 || x === 2 || z === 0 || z === 4;
        c.put(x, y, z, edge || y === 0 ? B.PEBBLES : B.AIR);
      }
    }
  }
  c.put(0, 1, 0, B.AIR);
  c.put(0, 2, 0, B.AIR);
  for (const y of [4, 7]) {
    c.put(0, y, 0, B.GLASS);
    c.put(-2, y, 2, B.GLASS);
    c.put(2, y, 2, B.GLASS);
    c.put(0, y, 4, B.GLASS);
  }
  c.box(-2, 9, 0, 2, 9, 4, B.PEBBLES);
  for (let x = -2; x <= 2; x++) {
    for (let z = 0; z <= 4; z++) {
      const edge = x === -2 || x === 2 || z === 0 || z === 4;
      if (edge && (x + z) % 2 === 0) c.put(x, 10, z, B.PEBBLES);
    }
  }
  // A flag on top.
  c.put(0, 10, 2, CHARCOAL);
  c.put(0, 11, 2, CHARCOAL);
  c.put(0, 12, 2, CHARCOAL);
  c.put(1, 12, 2, RED);
  c.put(2, 12, 2, RED);
  c.put(1, 11, 2, RED);
  c.put(0, 8, 2, B.LAMP);
  return c.list();
}

function fountain() {
  const c = new Cells();
  for (let x = -3; x <= 3; x++) {
    for (let z = 0; z <= 6; z++) {
      const dx = x;
      const dz = z - 3;
      const d = Math.max(Math.abs(dx), Math.abs(dz));
      if (d === 3) c.put(x, 0, z, B.PEBBLES);
      else c.put(x, 0, z, B.WATER);
    }
  }
  c.put(0, 0, 3, B.PEBBLES);
  c.put(0, 1, 3, B.PEBBLES);
  c.put(0, 2, 3, B.PEBBLES);
  c.put(0, 3, 3, B.WATER);
  return c.list();
}

function bridge() {
  const c = new Cells();
  for (let z = 0; z <= 9; z++) {
    for (let x = -1; x <= 1; x++) c.put(x, 0, z, B.PLANKS);
    if (z % 3 === 0) {
      c.put(-2, 0, z, B.WOOD);
      c.put(2, 0, z, B.WOOD);
      c.put(-2, 1, z, B.WOOD);
      c.put(2, 1, z, B.WOOD);
    } else {
      c.put(-2, 0, z, B.PLANKS);
      c.put(2, 0, z, B.PLANKS);
    }
  }
  return c.list();
}

// A bridge out over the water with a 🌉 Bridge Gate at its far end, facing
// back along the planks (shared/bridges.js): put it down, pick a friend's
// island for it, and walk across. Lanterns on the posts either side.
function friendBridge() {
  const c = new Cells();
  for (let z = 0; z <= 15; z++) {
    for (let x = -1; x <= 1; x++) c.put(x, 0, z, B.PLANKS);
    if (z % 3 === 0) {
      c.put(-2, 0, z, B.WOOD);
      c.put(2, 0, z, B.WOOD);
      c.put(-2, 1, z, B.WOOD);
      c.put(2, 1, z, B.WOOD);
    } else {
      c.put(-2, 0, z, B.PLANKS);
      c.put(2, 0, z, B.PLANKS);
    }
  }
  c.put(-2, 2, 15, B.LAMP);
  c.put(2, 2, 15, B.LAMP);
  c.put(0, 1, 14, B.BRIDGE_GATE);
  return c.list();
}

// A sea bridge (sea-bridges.js): as the 🌉 Sea Bridge stamp lays one, with
// its arch at the end — only its picture, as one is laid out to the
// island's edge from wherever it is put down (tools.js seaBridgeEdit).
function seaBridge() {
  const c = new Cells();
  for (let z = 0; z <= 9; z++) {
    for (let x = -2; x <= 2; x++) {
      const post = (x === -2 || x === 2) && z % 3 === 0 && z < 9;
      c.put(x, 0, z, post ? B.WOOD : B.PLANKS);
      if (post) c.put(x, 1, z, B.WOOD);
      if (post && z % 9 === 0) c.put(x, 2, z, B.LAMP);
    }
  }
  c.put(0, 1, 9, B.SEA_BRIDGE);
  return c.list();
}

function rainbow() {
  const c = new Cells();
  const bands = [RED, ORANGE, YELLOW, GREEN, SKY, BLUE, PURPLE];
  const inner = 5;
  for (let x = -12; x <= 12; x++) {
    for (let y = 0; y <= 12; y++) {
      const d = Math.hypot(x, y);
      const band = Math.floor(d - inner);
      if (band >= 0 && band < bands.length) c.put(x, y, 0, bands[bands.length - 1 - band]);
    }
  }
  // Fluffy clouds at the feet.
  for (const side of [-1, 1]) {
    blob(c, side * 8.5, 0.3, 0, 2.6, 1.3, 1.4, B.CLOUD);
  }
  return c.list();
}

function heart() {
  const c = new Cells();
  const rows = ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
  rows.forEach((row, i) => {
    const y = rows.length - 1 - i;
    [...row].forEach((ch, j) => {
      if (ch === 'X') c.put(j - 4, y, 0, (j + i) % 5 === 0 ? PINK : RED);
    });
  });
  return c.list();
}

function star() {
  const c = new Cells();
  const rows = ['....X....', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '.XXX.XXX.', 'XX.....XX'];
  rows.forEach((row, i) => {
    const y = rows.length - 1 - i;
    [...row].forEach((ch, j) => {
      if (ch === 'X') c.put(j - 4, y + 1, 0, i === 2 && j === 4 ? B.STAR_BLOCK : YELLOW);
    });
  });
  c.put(0, 0, 0, CHARCOAL);
  return c.list();
}

function snowman() {
  const c = new Cells();
  blob(c, 0, 1.2, 2, 2.2, 1.9, 2.2, B.SNOW);
  blob(c, 0, 4, 2, 1.6, 1.3, 1.6, B.SNOW);
  blob(c, 0, 6.2, 2, 1.25, 1.25, 1.25, B.SNOW);
  // Coal eyes, a carrot nose, stick arms and a top hat.
  const front = Math.min(...c.list().filter(([, y]) => y === 6).map(([, , z]) => z));
  c.put(-1, 6, front, CHARCOAL);
  c.put(1, 6, front, CHARCOAL);
  c.put(0, 6, front - 1, ORANGE);
  c.put(-2, 4, 2, BROWN);
  c.put(-3, 5, 2, BROWN);
  c.put(2, 4, 2, BROWN);
  c.put(3, 5, 2, BROWN);
  c.box(-1, 8, 1, 1, 8, 3, CHARCOAL);
  c.put(0, 9, 2, CHARCOAL);
  c.put(0, 10, 2, CHARCOAL);
  return c.list();
}

function boat() {
  const c = new Cells();
  const widths = [0, 1, 2, 2, 2, 1, 0];
  widths.forEach((w, z) => {
    for (let x = -w; x <= w; x++) c.put(x, 0, z, B.PLANKS);
    c.put(-w, 1, z, BROWN);
    c.put(w, 1, z, BROWN);
  });
  // The mast, a triangle sail and a little flag.
  for (let y = 1; y <= 6; y++) c.put(0, y, 3, B.WOOD);
  for (let y = 2; y <= 6; y++) {
    const w = Math.floor((7 - y) / 2) + 1;
    for (let z = 3 - w; z < 3; z++) c.put(0, y, z, WHITE);
  }
  c.put(0, 7, 3, RED);
  return c.list();
}

// A glass shaft with an elevator pad at the bottom and another on a deck at
// the top: jump on the lower one to ride up.
function elevatorTower() {
  const c = new Cells();
  for (let x = -1; x <= 1; x++) {
    for (let z = 0; z <= 2; z++) {
      if (x === 0 && z === 1) continue;
      if (!(x === 0 && z === 0)) c.put(x, 0, z, B.PLANKS);
      for (let y = 1; y <= 5; y++) if (!(x === 0 && z === 0 && y <= 2)) c.put(x, y, z, B.GLASS);
    }
  }
  c.put(0, 0, 1, B.ELEVATOR);
  c.box(-2, 6, -1, 2, 6, 3, B.PLANKS);
  c.put(0, 6, 1, B.ELEVATOR);
  c.put(-2, 7, -1, B.LAMP);
  c.put(2, 7, -1, B.LAMP);
  c.put(-2, 7, 3, B.LAMP);
  c.put(2, 7, 3, B.LAMP);
  return c.list();
}

// A shopping mall: an up escalator straight ahead and a down one beside it
// to its right, from the floor up to the mall's upper floor and back down.
// Up there, glass round its edge, a café of two tea tables, a gashapon
// machine and an arcade machine; down under it, a shop counter with shelves
// behind it. Lamps in the ceiling and by the walls, plants by the pillars.
function mall() {
  const c = new Cells();
  // Room to walk and to ride, on a floor of tiles.
  c.box(-4, 0, 0, 5, 7, 12, B.AIR);
  c.box(-4, -1, 0, 5, -1, 12, B.CHECKER_FLOOR);
  // The upper floor on a pillar at each corner, with lamps in its ceiling,
  // and glass round its edge, but where the escalators come up.
  c.box(-4, 4, 7, 5, 4, 12, B.CHECKER_FLOOR);
  for (const x of [-4, 5]) for (const z of [7, 12]) c.box(x, 0, z, x, 3, z, WHITE);
  for (const x of [-2, 3]) c.put(x, 4, 10, B.LAMP);
  for (let x = -4; x <= 5; x++) {
    if (x !== 0 && x !== 1) c.put(x, 5, 7, B.GLASS);
    c.put(x, 5, 12, B.GLASS);
  }
  for (let z = 8; z < 12; z++) {
    c.put(-4, 5, z, B.GLASS);
    c.put(5, 5, z, B.GLASS);
  }
  // The escalators, a step up and along at a time, five steps high.
  for (let i = 0; i < 5; i++) {
    c.put(0, i, 2 + i, B.ESCALATOR);
    c.put(1, i, 2 + i, B.ESCALATOR_DOWN);
  }
  // Upstairs: two tea tables with a chair either side, and the machines.
  for (const z of [8, 10]) {
    c.put(-2, 5, z, B.TEA_TABLE);
    c.put(-3, 5, z, B.turnedTo(B.CHAIR, 0));
    c.put(-1, 5, z, B.turnedTo(B.CHAIR, 2));
  }
  c.put(3, 5, 11, B.GASHAPON);
  c.put(4, 5, 11, B.ARCADE_BLOB);
  c.put(-3, 5, 11, B.FLOOR_LAMP);
  c.put(4, 5, 8, B.POTTED_PLANT);
  // Downstairs: a shop counter, shelves behind it, a lamp and plants.
  for (let x = -3; x <= -1; x++) {
    c.put(x, 0, 10, B.COUNTER);
    c.put(x, 0, 11, B.BOOKSHELF);
  }
  c.put(4, 0, 11, B.FLOOR_LAMP);
  for (const x of [-3, 4]) c.put(x, 0, 7, B.POTTED_PLANT);
  return c.list();
}

// An airport walkway: two moving walkways side by side down a hall, one
// carrying you away from where you stand and one bringing you back, on a
// floor of white bricks between walls of glass, with seats facing them,
// lamps and plants.
function airportWalkway() {
  const c = new Cells();
  c.box(-3, 0, 0, 4, 4, 13, B.AIR);
  c.box(-3, -1, 0, 4, -1, 13, WHITE);
  for (const x of [-3, 4]) c.box(x, 0, 0, x, 1, 13, B.GLASS);
  for (let z = 2; z <= 10; z++) {
    c.put(0, 0, z, B.WALKWAY);
    c.put(1, 0, z, B.turnedTo(B.WALKWAY, 1));
  }
  // Seats along the walls, turned to face the walkways, two together.
  for (const z of [5, 6, 9, 10]) c.put(-2, 0, z, B.turnedTo(B.SOFA, 0));
  for (const z of [3, 4, 7, 8]) c.put(3, 0, z, B.turnedTo(B.SOFA, 2));
  for (const [x, z] of [[-2, 1], [3, 1], [-2, 12], [3, 12]]) c.put(x, 0, z, B.POTTED_PLANT);
  c.put(-2, 0, 3, B.FLOOR_LAMP);
  c.put(3, 0, 10, B.FLOOR_LAMP);
  return c.list();
}

// A bouncy castle: a floor of trampolines inside soft walls, with a turret
// at each corner and the way in at the front.
function bouncyCastle() {
  const c = new Cells();
  for (let x = -3; x <= 3; x++) {
    for (let z = 0; z <= 6; z++) {
      const wall = x === -3 || x === 3 || z === 0 || z === 6;
      if (!wall || (z === 0 && Math.abs(x) <= 1)) {
        c.put(x, 0, z, B.TRAMPOLINE);
        for (let y = 1; y <= 4; y++) c.put(x, y, z, B.AIR);
        continue;
      }
      const turret = Math.abs(x) === 3 && (z === 0 || z === 6);
      const h = turret ? 4 : 2;
      for (let y = 0; y <= h; y++) c.put(x, y, z, turret ? BLUE : RED);
      if (turret || (x + z) % 2 === 0) c.put(x, h + 1, z, YELLOW);
    }
  }
  return c.list();
}

// A huge round circus tent, a big top: red and white stripes from a star on
// its pole down to its scalloped edge, a striped porch at the way in, and
// inside, a ring of trampolines round the pole with stars all round it,
// benches in rows behind, and lamps under the roof.
function circusTent() {
  const c = new Cells();
  const R = 10; // The wall's radius,
  const cz = R + 4; // round a middle this far in.
  const WALL = 5; // The roof starts this high up...
  const PEAK = 16; // ...and goes up to here.
  const d = (x, z) => Math.hypot(x, z - cz);
  const inside = (x, z) => d(x, z) <= R + 0.5;
  const rim = (x, z) => inside(x, z) && (!inside(x + 1, z) || !inside(x - 1, z) || !inside(x, z + 1) || !inside(x, z - 1));
  const eave = (x, z) => !inside(x, z) && (inside(x + 1, z) || inside(x - 1, z) || inside(x, z + 1) || inside(x, z - 1));
  // Stripes round from the middle, with a red one over the way in.
  const stripe = (x, z) => {
    const s = Math.floor(((Math.atan2(x, z - cz) + Math.PI) / (Math.PI * 2)) * 16 + 0.5) % 16;
    return s % 2 === 0 ? RED_CLOTH : WHITE_CLOTH;
  };
  // The roof sags between the pole and the wall, as cloth does.
  const roofAt = (x, z) => (rim(x, z) ? WALL : WALL + Math.round((PEAK - WALL) * (1 - Math.min(1, d(x, z) / (R + 0.5))) ** 1.5));
  const front = (x, z) => z < cz && Math.abs(x) <= 2;
  for (let x = -R - 1; x <= R + 1; x++) {
    for (let z = cz - R - 1; z <= cz + R + 1; z++) {
      const r = d(x, z);
      if (eave(x, z)) {
        // The roof's edge sticks out over the wall, with a scalloped trim.
        c.put(x, WALL, z, stripe(x, z));
        if ((x + z) % 2 === 0) c.put(x, WALL - 1, z, YELLOW_CLOTH);
        continue;
      }
      if (!inside(x, z)) continue;
      // The roof, closed down to where its neighbours' roofs are.
      const top = roofAt(x, z);
      const below = Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ax, az]) => (inside(x + ax, z + az) ? roofAt(x + ax, z + az) : WALL)));
      const low = rim(x, z) ? 0 : Math.max(WALL, Math.min(top, below + 1));
      for (let y = low; y <= top; y++) c.put(x, y, z, r < 1.5 ? YELLOW_CLOTH : stripe(x, z));
      for (let y = 0; y < low; y++) c.put(x, y, z, B.AIR);
      // Sawdust on the floor, and the ring: a floor of trampolines.
      c.put(x, -1, z, r < 4.5 && r >= 0.5 ? B.TRAMPOLINE : B.SAND);
      if (rim(x, z)) {
        // The way in.
        if (front(x, z)) for (let y = 0; y <= 3; y++) c.put(x, y, z, B.AIR);
        continue;
      }
      if (r >= 4.5 && r < 5.5) {
        // Round the ring, with stars that light it up, and a way into it.
        if (!(z < cz && Math.abs(x) <= 1)) c.put(x, 0, z, Math.floor(((Math.atan2(x, z - cz) + Math.PI) / (Math.PI * 2)) * 24) % 3 === 0 ? B.STAR_BLOCK : RED);
      } else if (r >= 6.5 && r < 9.5 && !front(x, z)) {
        // Benches in rows, each a step higher than the one in front.
        const row = Math.floor(r - 6.5);
        for (let y = 0; y < row; y++) c.put(x, y, z, B.PLANKS);
        c.put(x, row, z, [RED, YELLOW, BLUE][row]);
      }
    }
  }
  // Lamps hanging under the roof, all the way round.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.round(Math.sin(a) * 6.5);
    const z = cz + Math.round(Math.cos(a) * 6.5);
    let y = WALL;
    while (y < PEAK && c.get(x, y, z) === B.AIR) y++;
    c.put(x, y - 1, z, B.LAMP);
  }
  // The pole, striped like a candy cane, with a lamp halfway up and a star
  // and a flag on top.
  for (let y = 0; y <= PEAK + 2; y++) if (c.get(0, y, cz) === B.AIR || y > PEAK - 2) c.put(0, y, cz, y === 8 ? B.LAMP : B.CANDY_CANE);
  c.put(0, PEAK + 3, cz, B.STAR_BLOCK);
  for (const [x, y] of [[1, PEAK + 2], [2, PEAK + 2], [1, PEAK + 1]]) c.put(x, y, cz, RED_CLOTH);
  // A striped porch at the way in, on candy-cane poles, and the door's
  // flaps tied back beside it.
  for (let x = -3; x <= 3; x++) {
    const top = Math.abs(x) <= 1 ? 6 : 5;
    for (let z = 0; z < cz - R; z++) {
      c.put(x, top, z, Math.abs(x) % 2 === 0 ? RED_CLOTH : WHITE_CLOTH);
      for (let y = 0; y < top; y++) c.put(x, y, z, Math.abs(x) === 3 && z === 0 ? B.CANDY_CANE : B.AIR);
    }
    if (Math.abs(x) % 2 === 0) c.put(x, top - 1, 0, YELLOW_CLOTH);
  }
  for (const x of [-3, 3]) for (let y = 0; y <= 3; y++) c.put(x, y, cz - R - 1, YELLOW_CLOTH);
  return c.list();
}

// A huge camping tent with room for everyone: a porch at the way in, a
// sleeping bag for each of eight friends on the groundsheet, and lanterns
// hanging from the ridge.
function campingTent() {
  const c = new Cells();
  const W = 7; // Half its width at the bottom, and the height of its ridge.
  const LONG = 18; // From the front of the porch to the back.
  const DOOR = 2; // The front wall, behind the porch.
  // The way in: wide at the bottom, like a tent's door.
  const doorway = (x, y) => y <= 3 && Math.abs(x) <= (y === 0 ? 2 : y === 3 ? 0 : 1);
  for (let z = 0; z <= LONG; z++) {
    for (let y = 0; y <= W; y++) {
      const side = W - y;
      for (let x = -side; x <= side; x++) {
        const edge = Math.abs(x) === side;
        if (edge) c.put(x, y, z, y === W ? YELLOW_CLOTH : ORANGE_CLOTH);
        else if (z === DOOR || z === LONG) c.put(x, y, z, z === DOOR && doorway(x, y) ? B.AIR : YELLOW_CLOTH);
        else c.put(x, y, z, B.AIR);
      }
    }
    // The groundsheet.
    if (z > DOOR && z < LONG) for (let x = -W + 1; x <= W - 1; x++) c.put(x, -1, z, BLUE_CLOTH);
  }
  // The door's flaps, tied back either side, and a window at the back.
  for (const x of [-3, 3]) for (let y = 0; y <= 2; y++) c.put(x, y, DOOR - 1, ORANGE_CLOTH);
  c.put(0, 4, DOOR - 1, ORANGE_CLOTH);
  c.put(0, 3, LONG, B.GLASS);
  c.put(0, 4, LONG, B.GLASS);
  // The ridge pole sticks out at both ends, with a flag at the front.
  c.put(0, W, -1, B.WOOD);
  c.put(0, W, LONG + 1, B.WOOD);
  c.put(0, W + 1, -1, B.WOOD);
  c.put(0, W + 2, -1, B.WOOD);
  c.put(1, W + 2, -1, RED_CLOTH);
  // Sleeping bags along both sides, heads to the wall, each with a pillow.
  const bags = [RED_CLOTH, PURPLE_CLOTH, GREEN_CLOTH, PINK_CLOTH, ORANGE_CLOTH, YELLOW_CLOTH, RED_CLOTH, PURPLE_CLOTH];
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1;
    const z = DOOR + 2 + (i % 4) * 4;
    for (const dz of [0, 1]) {
      c.put(s * (W - 1), -1, z + dz, WHITE_CLOTH);
      for (let k = 2; k <= 4; k++) c.put(s * (W - k), -1, z + dz, bags[i]);
    }
  }
  // Lanterns from the ridge, and on the floor between the sleeping bags.
  for (const z of [DOOR + 3, DOOR + 8, DOOR + 13]) c.put(0, W - 1, z, B.LAMP);
  for (const s of [-1, 1]) for (const z of [DOOR + 4, DOOR + 8, DOOR + 12]) c.put(s * (W - 1), 0, z, B.LAMP);
  return c.list();
}

function lampPost() {
  const c = new Cells();
  c.put(0, 0, 0, CHARCOAL);
  c.put(0, 1, 0, CHARCOAL);
  c.put(0, 2, 0, CHARCOAL);
  c.put(0, 3, 0, B.LAMP);
  return c.list();
}

function garden() {
  const c = new Cells();
  const flowers = [B.TULIP, B.DAISY, B.BLUEBELL, B.COSMOS, B.SUNFLOWER];
  for (let x = -2; x <= 2; x++) {
    for (let z = 0; z <= 4; z++) {
      c.put(x, -1, z, B.GRASS);
      c.put(x, 0, z, flowers[(x + 2 + z * 2) % flowers.length]);
    }
  }
  return c.list();
}

// A vegetable patch: four rows of farmland either side of a ditch of water
// that keeps them watered, a fence all round with a way in at the front, a
// scarecrow keeping watch at the back between two hay bales. Nothing grows
// in it yet: it is for planting vegetables from your basket.
function vegetablePatch() {
  const c = new Cells();
  for (let x = -3; x <= 3; x++) {
    for (let z = 0; z <= 7; z++) {
      const edge = x === -3 || x === 3 || z === 0 || z === 7;
      const ditch = x === 0 && z >= 2 && z <= 5;
      c.put(x, -1, z, edge || z === 6 || (x === 0 && z === 1) ? B.GRASS : ditch ? B.WATER : B.FARMLAND);
      for (let y = 0; y <= 3; y++) c.put(x, y, z, B.AIR);
      if (edge && !(x === 0 && z === 0)) c.put(x, 0, z, B.FENCE);
    }
  }
  c.put(0, 0, 6, B.SCARECROW);
  c.put(-2, 0, 6, B.HAY);
  c.put(2, 0, 6, B.HAY);
  return c.list();
}

function pyramid() {
  const c = new Cells();
  for (let y = 0; y <= 4; y++) {
    const r = 4 - y;
    for (let x = -r; x <= r; x++) for (let z = 4 - r; z <= 4 + r; z++) c.put(x, y, z, y === 4 ? YELLOW : B.SAND);
  }
  return c.list();
}

function bigTree() {
  return oakTree(new Rng(7), true);
}

// An old giant, its foot a few steps in front of you so its crown is too.
function katsura() {
  return katsuraTree(true).map(([x, y, z, id]) => [x, y, z + 7, id]);
}

function pine() {
  return pineTree(new Rng(11), false);
}

function picnic() {
  const c = new Cells();
  // A red-and-white blanket with a little table and two stools.
  for (let x = -2; x <= 2; x++) for (let z = 0; z <= 4; z++) c.put(x, -1, z, (x + z) % 2 === 0 ? RED : WHITE);
  c.put(0, 0, 2, B.WOOD);
  c.put(0, 1, 2, B.PLANKS);
  c.put(-1, 1, 2, B.PLANKS);
  c.put(1, 1, 2, B.PLANKS);
  c.put(0, 1, 1, B.PLANKS);
  c.put(0, 1, 3, B.PLANKS);
  c.put(-2, 0, 2, B.HAY);
  c.put(2, 0, 2, B.HAY);
  c.put(0, 2, 2, B.FRUIT_ITEMS[0]);
  return c.list();
}

// A tea party for friends: a checked rug, a tea table with the tea all laid
// out, a chair at each side of it facing in, and plants and flowers at the
// corners.
function teaParty() {
  const c = new Cells();
  for (let x = -2; x <= 2; x++) {
    for (let z = 0; z <= 4; z++) {
      c.put(x, -1, z, B.CHECKER_FLOOR);
      c.put(x, 0, z, B.AIR);
    }
  }
  c.put(0, 0, 2, B.TEA_TABLE);
  c.put(-1, 0, 2, B.turnedTo(B.CHAIR, 0));
  c.put(1, 0, 2, B.turnedTo(B.CHAIR, 2));
  c.put(0, 0, 1, B.turnedTo(B.CHAIR, 1));
  c.put(0, 0, 3, B.CHAIR);
  c.put(-2, 0, 0, B.POTTED_PLANT);
  c.put(2, 0, 4, B.POTTED_PLANT);
  c.put(2, 0, 0, B.TULIP);
  c.put(-2, 0, 4, B.DAISY);
  return c.list();
}

// A birthday party room, a house like a great big birthday cake: tiers of
// frosting for a roof with candles along the top, a banner over its wide way
// in with balloons either side, and windows all round. Inside, under long
// skylights and between walls of confetti, a long party table down the
// middle laid for ten, the birthday cake in the middle of it, with a gap at its
// sides to walk up to it; a banner along the back wall saying HAPPY BIRTHDAY
// over a pile of presents and a piano to play the song on; and more balloons
// in the corners, on a wood floor with a big pink carpet.
function birthdayParty() {
  const c = new Cells();
  // Room to walk in, and the floor.
  c.box(-6, 0, 0, 6, 5, 12, B.AIR);
  c.box(-6, -1, 0, 6, -1, 12, B.PARQUET);
  c.box(-4, -1, 2, 4, -1, 10, B.CARPETS[2]);
  // The walls: a white skirting, confetti wallpaper and a pink band along the top.
  for (let y = 0; y <= 4; y++) {
    const wall = y === 0 ? WHITE : y === 4 ? PINK : B.PARTY_WALLPAPER;
    for (let x = -6; x <= 6; x++) {
      c.put(x, y, 0, wall);
      c.put(x, y, 12, wall);
    }
    for (let z = 1; z < 12; z++) {
      c.put(-6, y, z, wall);
      c.put(6, y, z, wall);
    }
  }
  // Windows down the sides and either side of the way in, three wide and three
  // high, with the banner over it outside too.
  for (const y of [1, 2]) {
    for (const z of [3, 4, 8, 9]) {
      c.put(-6, y, z, B.GLASS);
      c.put(6, y, z, B.GLASS);
    }
    for (const x of [-4, -3, 3, 4]) c.put(x, y, 0, B.GLASS);
  }
  for (let x = -1; x <= 1; x++) c.box(x, 0, 0, x, 2, 0, B.AIR);
  // The ceiling, lamps down its middle, and long skylights either side of them
  // so the daylight comes in; floor lamps down the walls for after dark.
  c.box(-6, 5, 0, 6, 5, 12, WHITE);
  for (const side of [-1, 1]) c.box(side * 3, 5, 1, side * 5, 5, 11, B.GLASS);
  for (const x of [-2, 2]) for (const z of [2, 6, 10]) c.put(x, 5, z, B.LAMP);
  for (const x of [-5, 5]) for (const z of [4, 8]) c.put(x, 0, z, B.FLOOR_LAMP);
  // The roof, open over the skylights: sponge under frosting that overhangs it
  // all round its edge, and on the middle another tier the same, with candles
  // along the top lit by star blocks.
  for (let x = -7; x <= 7; x++) {
    for (let z = -1; z <= 13; z++) {
      const well = Math.abs(x) >= 3 && Math.abs(x) <= 5 && z >= 1 && z <= 11;
      if (well) continue;
      c.put(x, 7, z, B.FROSTING);
      if (Math.abs(x) <= 6 && z >= 0 && z <= 12) c.put(x, 6, z, B.COOKIE);
    }
  }
  c.box(-2, 8, 2, 2, 8, 10, B.COOKIE);
  c.box(-2, 9, 1, 2, 9, 11, B.FROSTING);
  for (const x of [-2, 0, 2]) {
    c.put(x, 10, 6, x ? SKY : YELLOW);
    c.put(x, 11, 6, WHITE);
    c.put(x, 12, 6, B.STAR_BLOCK);
  }
  // The party table, the cake on it, and a chair for everyone but where you
  // walk up to the cake.
  for (let z = 4; z <= 8; z++) c.put(0, 0, z, B.PARTY_TABLE);
  c.put(0, 1, 6, B.BIRTHDAY_CAKE);
  for (const z of [4, 5, 7, 8]) {
    c.put(-1, 0, z, B.turnedTo(B.CHAIR, 0));
    c.put(1, 0, z, B.turnedTo(B.CHAIR, 2));
  }
  c.put(0, 0, 3, B.turnedTo(B.CHAIR, 1));
  c.put(0, 0, 9, B.CHAIR);
  // The banner along the back wall, over the presents and the piano, and
  // outside over the way in.
  for (let x = -3; x <= 3; x++) {
    c.put(x, 3, 11, B.PARTY_BANNER);
    c.put(x, 3, -1, B.PARTY_BANNER);
  }
  for (const [x, y, z] of [[-4, 0, 11], [-3, 0, 11], [-2, 0, 11], [-4, 0, 10], [-3, 0, 10], [-5, 0, 10], [-4, 1, 11]]) c.put(x, y, z, B.PRESENT);
  c.put(3, 0, 11, B.PIANO);
  // Balloons in the corners and beside the table, and outside by the way in.
  for (const [x, z] of [[-5, 1], [5, 1], [-5, 11], [5, 11], [-4, 6], [4, 6], [-2, -1], [2, -1]]) c.put(x, 0, z, B.BALLOONS);
  return c.list();
}

// A video arcade: a little hall with a checked floor, a striped awning over
// its open front and star-topped posts, lit inside, with three arcade
// machines down each side facing in — Bop-a-Blob, Picture Pairs and Catching
// Sticks — for friends to play together (shared/arcade.js), and three gashapon machines
// at the back (shared/gashapon.js).
function videoArcade() {
  const c = new Cells();
  // The floor: checked tiles inside, planks round the edge.
  for (let x = -6; x <= 6; x++) {
    for (let z = 0; z <= 10; z++) {
      const edge = x === -6 || x === 6 || z === 0 || z === 10;
      c.put(x, 0, z, edge ? B.PLANKS : B.CHECKER_FLOOR);
    }
  }
  // Walls of charcoal bricks with windows, open at the front, and air
  // inside them up to the roof.
  for (let y = 1; y <= 4; y++) {
    for (let x = -6; x <= 6; x++) {
      for (let z = 0; z <= 10; z++) {
        const side = x === -6 || x === 6 || z === 10 || (z === 0 && Math.abs(x) === 6);
        if (side) {
          const window = y === 2 && (z === 3 || z === 7) && Math.abs(x) === 6;
          const backWindow = z === 10 && y === 2 && [-3, 3].includes(x);
          c.put(x, y, z, window || backWindow ? B.GLASS : y === 3 && z === 10 && [-5, 0, 5].includes(x) ? B.LAMP : CHARCOAL);
        } else if (y < 5) c.put(x, y, z, B.AIR);
      }
    }
  }
  // The roof, and the striped awning over the way in.
  for (let x = -6; x <= 6; x++) {
    for (let z = 0; z <= 10; z++) c.put(x, 5, z, B.PLANKS);
    if (Math.abs(x) <= 4) c.put(x, 4, -1, x % 2 === 0 ? RED_CLOTH : WHITE_CLOTH);
  }
  // A star on each post by the way in.
  for (const x of [-6, 6]) c.put(x, 4, 0, B.STAR_BLOCK);
  // The machines down each side, facing in: two of each game.
  [B.ARCADE_BLOB, B.ARCADE_PAIRS, B.ARCADE_STICKS].forEach((id, i, all) => {
    c.put(-5, 1, 2 + i * 3, B.turnedTo(id, 0));
    c.put(5, 1, 2 + i * 3, B.turnedTo(all[(i + 1) % 3], 2));
  });
  // A row of gashapon machines against the back wall, facing the way in.
  for (const x of [-1, 0, 1]) c.put(x, 1, 9, B.turnedTo(B.GASHAPON, 3));
  return c.list();
}

// A school: a red-brick schoolhouse with a wide door, windows down both
// sides, a clock on its front gable and a bell in a little tower on the
// roof, and inside one big classroom — a wood floor, three rows of school
// desks facing a long chalkboard on the back wall (shared/school.js: walk
// up to it for a class), the teacher's desk and chair, bookshelves, and
// lamps hanging under the roof.
function school() {
  const c = new Cells();
  c.box(-6, 0, 0, 6, 0, 10, B.PARQUET);
  for (let y = 1; y <= 4; y++) {
    for (let x = -6; x <= 6; x++) {
      for (let z = 0; z <= 10; z++) {
        const sideX = x === -6 || x === 6;
        const sideZ = z === 0 || z === 10;
        if (!sideX && !sideZ) {
          c.put(x, y, z, B.AIR);
          continue;
        }
        const corner = sideX && sideZ;
        const window = (y === 2 || y === 3) && ((sideX && [3, 4, 6, 7].includes(z)) || (z === 0 && [-4, -3, 3, 4].includes(x)));
        c.put(x, y, z, corner || y === 4 ? WHITE : window ? B.GLASS : RED);
      }
    }
  }
  // The way in, three wide, with a yellow sign over it.
  for (let x = -1; x <= 1; x++) {
    c.put(x, 1, 0, B.AIR);
    c.put(x, 2, 0, B.AIR);
    c.put(x, 3, 0, YELLOW);
  }
  // A low roof going up in steps two wide, the gables at front and back in
  // brick.
  for (let step = 0; step <= 3; step++) {
    const y = 5 + step;
    const lo = -7 + step * 2;
    const hi = 7 - step * 2;
    for (let x = lo; x <= hi; x++) {
      for (let z = -1; z <= 11; z++) {
        if (x <= lo + 1 || x >= hi - 1 || step === 3) c.put(x, y, z, CHARCOAL);
        else if (z >= 0 && z <= 10) c.put(x, y, z, z === 0 || z === 10 ? RED : B.AIR);
      }
    }
  }
  // The clock on the front gable.
  for (let x = -1; x <= 1; x++) c.put(x, 6, 0, WHITE);
  c.put(0, 7, 0, WHITE);
  c.put(0, 6, 0, CHARCOAL);
  // The bell tower on the ridge: four white posts, the bell hanging
  // between them, and a little red roof with a star on top.
  for (const x of [-1, 1]) for (const z of [0, 2]) for (let y = 9; y <= 10; y++) c.put(x, y, z, WHITE);
  c.put(0, 10, 1, YELLOW);
  c.box(-1, 11, 0, 1, 11, 2, RED);
  c.put(0, 12, 1, B.STAR_BLOCK);
  // Lamps hanging under the roof.
  for (const x of [-3, 3]) for (const z of [3, 7]) c.put(x, 5, z, B.LAMP);
  // The chalkboard along the back wall, facing the class.
  for (let x = -3; x <= 3; x++) c.put(x, 2, 9, B.CHALKBOARD);
  // Three rows of desks facing it, an aisle up the middle.
  for (const x of [-5, -3, -1, 1, 3, 5]) for (const z of [2, 4, 6]) c.put(x, 1, z, B.turnedTo(B.SCHOOL_DESK, 1));
  // The teacher's desk, its chair behind it facing the class.
  c.put(4, 1, 8, B.TABLE);
  c.put(5, 1, 8, B.TABLE);
  c.put(5, 1, 9, B.CHAIR);
  c.put(4, 2, 8, B.POTTED_PLANT);
  // Bookshelves on the left wall, a picture on the right, and plants.
  for (const z of [8, 9]) c.put(-5, 1, z, B.turnedTo(B.BOOKSHELF, 0));
  c.put(5, 3, 5, B.turnedTo(B.PICTURE, 2));
  c.put(-5, 1, 1, B.POTTED_PLANT);
  c.put(5, 1, 1, B.POTTED_PLANT);
  // Flowers by the way in.
  for (const x of [-3, 3]) c.put(x, 0, -1, B.TULIP);
  return c.list();
}

// A cooking school: a white building with an orange roof and a big chef's
// hat on it, and inside one kitchen classroom on checked tiles — two rows of
// cooking stations (a stove, a counter, a stove) each side of an aisle, all
// facing the teacher's kitchen along the back wall (counters, a stove and a
// fridge), with lamps overhead. Walk up to any stove for a cooking class
// (shared/cooking.js).
function cookingSchool() {
  const c = new Cells();
  c.box(-5, 0, 0, 5, 0, 9, B.CHECKER_FLOOR);
  for (let y = 1; y <= 4; y++) {
    for (let x = -5; x <= 5; x++) {
      for (let z = 0; z <= 9; z++) {
        const sideX = x === -5 || x === 5;
        const sideZ = z === 0 || z === 9;
        if (!sideX && !sideZ) {
          c.put(x, y, z, B.AIR);
          continue;
        }
        const corner = sideX && sideZ;
        const window = (y === 2 || y === 3) && ((sideX && [2, 3, 5, 6].includes(z)) || (z === 0 && [-3, -2, 2, 3].includes(x)));
        c.put(x, y, z, corner ? ORANGE : y === 4 ? RED : window ? B.GLASS : WHITE);
      }
    }
  }
  // The way in, three wide, a red-and-white awning over it.
  for (let x = -1; x <= 1; x++) {
    c.put(x, 1, 0, B.AIR);
    c.put(x, 2, 0, B.AIR);
    c.put(x, 3, -1, x === 0 ? WHITE : RED);
  }
  // A flat orange roof, and on it a big white chef's hat.
  c.box(-6, 5, -1, 6, 5, 10, ORANGE);
  c.box(-1, 6, 3, 1, 7, 5, WHITE);
  c.box(-2, 8, 2, 2, 9, 6, WHITE);
  c.box(-1, 10, 3, 1, 10, 5, WHITE);
  // The teacher's kitchen along the back wall: counters, a stove in the
  // middle and a fridge, all facing the class.
  for (const x of [-4, -3, -2, -1, 1, 2, 3]) c.put(x, 1, 8, B.COUNTER);
  c.put(0, 1, 8, B.STOVE);
  c.put(4, 1, 8, B.FRIDGE);
  c.put(-4, 2, 8, B.POTTED_PLANT);
  // Two rows of cooking stations, each side of the aisle, facing the
  // teacher: a stove, a counter, a stove.
  for (const z of [3, 5]) {
    for (const side of [-1, 1]) {
      c.put(side * 4, 1, z, B.STOVE);
      c.put(side * 3, 1, z, B.COUNTER);
      c.put(side * 2, 1, z, B.STOVE);
    }
  }
  // Lamps overhead.
  for (const x of [-3, 3]) for (const z of [2, 6]) c.put(x, 4, z, B.LAMP);
  // Flowers by the way in.
  for (const x of [-3, 3]) c.put(x, 0, -1, B.TULIP);
  return c.list();
}

// A small furnished office for playing company: a light open room with a
// wood floor and a big window, and in it desks with computers, wheeled chairs
// to scoot round on (game.js scootInSeat), bookshelves, a wall TV, lamps and
// a potted plant.
function office() {
  const c = new Cells();
  c.box(-5, 0, 0, 5, 0, 9, B.PARQUET);
  for (let y = 1; y <= 4; y++) {
    for (let x = -5; x <= 5; x++) {
      for (let z = 0; z <= 9; z++) {
        const sideX = x === -5 || x === 5;
        const sideZ = z === 0 || z === 9;
        if (!sideX && !sideZ) {
          c.put(x, y, z, B.AIR);
          continue;
        }
        const corner = sideX && sideZ;
        const window = (y === 2 || y === 3) && ((sideX && [2, 3, 6, 7].includes(z)) || (z === 0 && [-3, -2, 2, 3].includes(x)));
        c.put(x, y, z, corner ? CHARCOAL : y === 4 ? WHITE : window ? B.GLASS : SKY);
      }
    }
  }
  // The way in, three wide, with a sign over it.
  for (let x = -1; x <= 1; x++) {
    c.put(x, 1, 0, B.AIR);
    c.put(x, 2, 0, B.AIR);
    c.put(x, 3, 0, x === 0 ? WHITE : BLUE);
  }
  // A flat roof, with a star on the front.
  c.box(-6, 5, -1, 6, 5, 10, CHARCOAL);
  c.put(0, 6, 0, B.STAR_BLOCK);
  // Desks in two rows facing each other down the room: a table each with a
  // computer on it, and a wheeled chair a step back to scoot up to it, the
  // middle left open to roll across.
  for (const x of [-3, 3]) {
    c.put(x, 1, 3, B.TABLE);
    c.put(x, 1, 7, B.TABLE);
    c.put(x, 2, 3, B.turnedTo(B.COMPUTER, 1));
    c.put(x, 2, 7, B.turnedTo(B.COMPUTER, 3));
    c.put(x, 1, 4, B.turnedTo(B.DESK_CHAIR, 3));
    c.put(x, 1, 6, B.turnedTo(B.DESK_CHAIR, 1));
  }
  // A TV on the back wall, and a tea corner by the door for a break.
  c.put(0, 2, 9, B.WALL_TV);
  c.put(-2, 1, 2, B.TEA_TABLE);
  // Bookshelves along the sides at the back, a picture over them.
  for (const z of [7, 8]) c.put(-4, 1, z, B.turnedTo(B.BOOKSHELF, 1));
  for (const z of [7, 8]) c.put(4, 1, z, B.turnedTo(B.BOOKSHELF, 3));
  c.put(-4, 3, 3, B.turnedTo(B.PICTURE, 1));
  // Lamps in the corners by the door, and a potted plant beside it.
  c.put(-4, 1, 1, B.FLOOR_LAMP);
  c.put(4, 1, 1, B.FLOOR_LAMP);
  c.put(2, 1, 1, B.POTTED_PLANT);
  return c.list();
}

// A stock exchange, a grand hall of white stone: six columns along its front
// under a great gable with a gold coin on it and a ticker running under that,
// a little checked square in front with a golden bull on one side and a bronze
// bear on the other, and a way in three wide. Inside, under a long skylight,
// eight stock terminals in two rows face you as you come in, on a checked floor
// with a red carpet up the middle; tickers run along the walls, two rows of them
// on the wall at the back, with sofas and potted plants down the sides and floor
// lamps for after dark.
function stockExchange() {
  const c = new Cells();
  // The air in front and on the porch, and the room inside.
  c.box(-8, 0, -2, 8, 10, -1, B.AIR);
  c.box(-8, 0, 0, 8, 4, 2, B.AIR);
  c.box(-7, 0, 4, 7, 4, 12, B.AIR);
  // The floor, and the carpet from the square to the back wall.
  c.box(-8, -1, -2, 8, -1, 13, B.CHECKER_FLOOR);
  c.box(-1, -1, -2, 1, -1, 12, B.CARPETS[0]);
  // The walls, windows down the sides and either side of the way in.
  for (let y = 0; y <= 4; y++) {
    for (let x = -8; x <= 8; x++) {
      c.put(x, y, 3, WHITE);
      c.put(x, y, 13, WHITE);
    }
    for (let z = 4; z < 13; z++) {
      c.put(-8, y, z, WHITE);
      c.put(8, y, z, WHITE);
    }
  }
  for (const y of [1, 2]) {
    for (const z of [5, 6, 10, 11]) {
      c.put(-8, y, z, B.GLASS);
      c.put(8, y, z, B.GLASS);
    }
    for (const x of [-6, -5, -4, 4, 5, 6]) c.put(x, y, 3, B.GLASS);
  }
  for (let x = -1; x <= 1; x++) c.box(x, 0, 3, x, 2, 3, B.AIR);
  // The columns, with a grey foot and a gold top.
  for (const x of [-8, -5, -2, 2, 5, 8]) {
    c.put(x, 0, 0, GRAY);
    for (let y = 1; y <= 3; y++) c.put(x, y, 0, WHITE);
    c.put(x, 4, 0, YELLOW);
  }
  // The roof, with glass down the middle of the hall and lamps for the dark.
  for (let x = -8; x <= 8; x++) {
    for (let z = 0; z <= 13; z++) c.put(x, 5, z, Math.abs(x) <= 4 && z >= 5 && z <= 11 ? B.GLASS : WHITE);
  }
  for (const x of [-6, 6]) for (const z of [5, 8, 11]) c.put(x, 5, z, B.LAMP);
  // The great gable over the front, each step in, with a gold coin on it, a ring
  // in the coin and a star at its heart that shines at night.
  for (const [y, half] of [[6, 8], [7, 6], [8, 5], [9, 3], [10, 1]]) c.box(-half, y, 0, half, y, 0, WHITE);
  for (const [y, half] of [[6, 1], [7, 2], [8, 2], [9, 2], [10, 1]]) c.box(-half, y, -1, half, y, -1, YELLOW);
  c.box(-1, 7, -1, 1, 9, -1, ORANGE);
  c.put(0, 8, -1, B.STAR_BLOCK);
  // The ticker along the front, under the gable, and one over the way in.
  for (let x = -8; x <= 8; x++) c.put(x, 5, -1, B.STOCK_TICKER);
  for (let x = -3; x <= 3; x++) c.put(x, 3, 2, B.STOCK_TICKER);
  // Outside: the bull and the bear, either side of the carpet.
  c.put(-4, 0, -2, B.BULL_STATUE);
  c.put(4, 0, -2, B.BEAR_STATUE);
  // The terminals, in two rows either side of the carpet.
  for (const z of [6, 10]) for (const x of [-6, -3, 3, 6]) c.put(x, 0, z, B.STOCK_TERMINAL);
  // Two rows of tickers on the wall at the back, and one down each side.
  for (const y of [2, 3]) for (let x = -7; x <= 7; x++) c.put(x, y, 12, B.STOCK_TICKER);
  for (let z = 4; z <= 12; z++) {
    c.put(-7, 3, z, B.turnedTo(B.STOCK_TICKER, 0));
    c.put(7, 3, z, B.turnedTo(B.STOCK_TICKER, 2));
  }
  // Somewhere to sit and think: a sofa on each side, and potted plants.
  for (const z of [8, 9]) {
    c.put(-7, 0, z, B.turnedTo(B.SOFA, 0));
    c.put(7, 0, z, B.turnedTo(B.SOFA, 2));
  }
  for (const [x, z] of [[-3, 12], [3, 12], [-7, 11], [7, 11]]) c.put(x, 0, z, B.POTTED_PLANT);
  for (const [x, z] of [[-7, 4], [7, 4], [-7, 12], [7, 12]]) c.put(x, 0, z, B.FLOOR_LAMP);
  return c.list();
}

export const STAMPS = [
  { key: 'house', name: 'Cozy House', icon: '🏠', cells: house() },
  { key: 'log-cabin', name: 'Log Cabin', icon: '🪵', cells: cabin() },
  { key: 'tower', name: 'Castle Tower', icon: '🏰', cells: tower() },
  { key: 'big-tree', name: 'Big Tree', icon: '🌳', cells: bigTree() },
  { key: 'pine', name: 'Pine Tree', icon: '🌲', cells: pine() },
  { key: 'cactus', name: 'Cactus', icon: '🌵', cells: cactus(new Rng(20250918)) },
  { key: 'palm', name: 'Palm Tree', icon: '🌴', cells: palmTree(new Rng(20250919)) },
  { key: 'katsura', name: 'Katsura Tree', icon: '🍂', cells: katsura() },
  { key: 'fountain', name: 'Fountain', icon: '⛲', cells: fountain() },
  { key: 'elevator', name: 'Elevator Tower', icon: '🛗', cells: elevatorTower() },
  { key: 'mall', name: 'Shopping Mall', icon: '🏬', cells: mall() },
  { key: 'walkway', name: 'Airport Walkway', icon: '🛫', cells: airportWalkway() },
  { key: 'bouncy-castle', name: 'Bouncy Castle', icon: '🤸', cells: bouncyCastle() },
  { key: 'circus-tent', name: 'Circus Tent', icon: '🎪', cells: circusTent() },
  { key: 'camping-tent', name: 'Camping Tent', icon: '⛺', cells: campingTent() },
  { key: 'bridge', name: 'Bridge', icon: '🌉', cells: bridge() },
  { key: 'friend-bridge', name: 'Friend Bridge', icon: '🌁', cells: friendBridge() },
  // (Laid out to the island's edge from where it is put down: sea: true.)
  { key: 'sea-bridge', name: 'Sea Bridge', icon: '🌊', cells: seaBridge(), sea: true },
  { key: 'rainbow', name: 'Rainbow', icon: '🌈', cells: rainbow() },
  { key: 'heart', name: 'Big Heart', icon: '💖', cells: heart() },
  { key: 'star', name: 'Big Star', icon: '⭐', cells: star() },
  { key: 'snowman', name: 'Snowman', icon: '⛄', cells: snowman() },
  { key: 'boat', name: 'Sail Boat', icon: '⛵', cells: boat() },
  { key: 'lamp-post', name: 'Lamp Post', icon: '💡', cells: lampPost() },
  { key: 'garden', name: 'Flower Garden', icon: '🌻', cells: garden() },
  { key: 'vegetable-patch', name: 'Vegetable Patch', icon: '🥕', cells: vegetablePatch() },
  { key: 'pyramid', name: 'Pyramid', icon: '🔺', cells: pyramid() },
  { key: 'picnic', name: 'Picnic', icon: '🧺', cells: picnic() },
  { key: 'tea-party', name: 'Tea Party', icon: '🫖', cells: teaParty() },
  { key: 'birthday-party', name: 'Birthday Party', icon: '🎂', cells: birthdayParty() },
  { key: 'video-arcade', name: 'Video Arcade', icon: '🕹️', cells: videoArcade() },
  { key: 'school', name: 'School', icon: '🏫', cells: school() },
  { key: 'cooking-school', name: 'Cooking School', icon: '🍳', cells: cookingSchool() },
  { key: 'office', name: 'Office', icon: '🏢', cells: office() },
  { key: 'stock-exchange', name: 'Stock Exchange', icon: '🏦', cells: stockExchange() },
];
export const stampByKey = (key) => STAMPS.find((s) => s.key === key) ?? null;

// Facing: 0 = the builder looks toward +z, 1 = +x, 2 = -z, 3 = -x.
export const FACING = [
  { f: [0, 1], r: [-1, 0] },
  { f: [1, 0], r: [0, 1] },
  { f: [0, -1], r: [1, 0] },
  { f: [-1, 0], r: [0, -1] },
];

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

// Where each cell of a template lands in the world, with any furniture in
// it turned along with it.
export function placeTemplate(cells, x, y, z, facing) {
  const { f, r } = FACING[((facing % 4) + 4) % 4];
  const turn = (id) => {
    const def = B.block(id);
    if (!def.turns) return id;
    const [dx, dz] = DIRS[def.front];
    const wx = dx * r[0] + dz * f[0];
    const wz = dx * r[1] + dz * f[1];
    return B.turnedTo(id, DIRS.findIndex(([a, b]) => a === wx && b === wz));
  };
  return cells.map(([dx, dy, dz, id]) => [x + dx * r[0] + dz * f[0], y + dy, z + dx * r[1] + dz * f[1], turn(id)]);
}

// The facing (0-3) closest to a camera yaw, where yaw 0 looks toward -z.
export function facingFromYaw(yaw) {
  // Forward for yaw is (-sin yaw, -cos yaw).
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  if (Math.abs(fz) >= Math.abs(fx)) return fz > 0 ? 0 : 2;
  return fx > 0 ? 1 : 3;
}
