// The maps of the Lost Kingdom, the eighth episode of Adventure Isle's story
// (isle-story.js): the old kingdom of Eldermere, drawn as a land in an
// adventure of today is (render/vista/). Made as the Wild Isle's are
// (isle-wild.js: terraces whose coasts are cliffs, the way up from one to
// the next only through its gate, real trees, rocks and slopes of one step
// where anyone walks), with the ruins of the kingdom all about them: its
// columns and broken walls, the arches of its gateways, a temple of steps,
// sea stacks round a lagoon, the furnaces of its forges, its beacon towers
// and, on the last map, its citadel's walls and spire.
//
// The world is still blocks underneath: the ruins are stone (BRICK_WALL),
// which render/vista/ draws as old dressed stone; a column a block across
// standing on its own is drawn round.
import * as B from './blocks.js';
import { onTerraces, rampGate } from './isle-maps.js';
import { boulders, clearOfWay, driftwood, logGate, nearCliff, open, thornGate, wildLand, wildTiers, wildTree, wildTrees } from './isle-wild.js';
import { fbm } from './noise.js';
import { hash2 } from './rng.js';

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// A soft round hill: 1 in the middle, 0 at radius r and beyond.
const bump = (x, z, cx, cz, r) => smooth(1 - Math.hypot(x - cx, z - cz) / r);
const STONE = B.BRICK_WALL;
// A gate of boulders piled three high all along (one lower in places would
// be a step up it, by the ground beside it: isle-wild.js rockGate's).
const rockGate = (x, y, z, i) => (i < 3 ? B.BOULDER : 0);

// Whether (x, z) is well away from every gate (its walls and the ground
// round them): nothing is put there that could be climbed round one.
const offGates = (m, x, z, d = 10) => m.gates.every((g) => Math.hypot(g.x - x, g.z - z) > d);

// ---------------------------------------------------------------- ruins

// Whether a ruin may stand at (x, z), its top y: open ground well off the
// way, the camps and any cliff (a ruin by a cliff would be a step up it).
function ruinSpot(m, x, z, reach = 3) {
  const y = open(m, x, z, 3);
  if (y < 0 || !clearOfWay(m, x, z, reach) || nearCliff(m, x, z, y, 5) || !offGates(m, x, z)) return -1;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (open(m, x + dx, z + dz, 2) !== y) return -1;
  return y;
}

// A column of old stone `high` blocks tall over (x, z); broken, a drum of it
// lies on the ground beside it.
function column(m, x, z, y, high, rng) {
  const { world } = m;
  for (let k = 1; k <= high; k++) world.set(x, y + k, z, STONE);
  if (rng.chance(0.35)) {
    const [dx, dz] = rng.pick([[2, 0], [0, 2], [-2, 0], [0, -2]]);
    if (open(m, x + dx, z + dz, 2) === y) world.set(x + dx, y + 1, z + dz, STONE);
  }
}

// A broken wall: a run of stone along x or z, crumbled to uneven heights,
// never more than one block higher than the block before it.
function brokenWall(m, x, z, y, len, alongX, rng) {
  const { world } = m;
  let h = 1;
  for (let i = 0; i < len; i++) {
    const cx = x + (alongX ? i : 0);
    const cz = z + (alongX ? 0 : i);
    if (open(m, cx, cz, 2) !== y) break;
    h = Math.max(1, Math.min(3, h + rng.int(-1, 1)));
    for (let k = 1; k <= h; k++) world.set(cx, y + k, cz, STONE);
  }
}

// An arch: two columns three apart, four high, with a lintel over them.
function arch(m, x, z, y, alongX) {
  const { world } = m;
  for (let i = 0; i <= 4; i++) {
    const cx = x + (alongX ? i : 0);
    const cz = z + (alongX ? 0 : i);
    if (open(m, cx, cz, 2) !== y) return false;
  }
  for (const i of [0, 4]) for (let k = 1; k <= 4; k++) world.set(x + (alongX ? i : 0), y + k, z + (alongX ? 0 : i), STONE);
  for (let i = 0; i <= 4; i++) world.set(x + (alongX ? i : 0), y + 5, z + (alongX ? 0 : i), STONE);
  return true;
}

// Ruins strewn about where where(x, z, y) says: columns, broken walls and arches.
function ruins(m, count, where = () => true, kinds = ['column', 'column', 'wall', 'arch']) {
  const { rng } = m;
  for (let tries = 0, n = 0; tries < count * 40 && n < count; tries++) {
    const x = rng.int(6, m.S - 7);
    const z = rng.int(6, m.S - 7);
    const y = ruinSpot(m, x, z, 4);
    if (y < 0 || !where(x, z, y)) continue;
    const kind = rng.pick(kinds);
    if (kind === 'column') column(m, x, z, y, rng.int(2, 5), rng);
    else if (kind === 'wall') brokenWall(m, x, z, y, rng.int(3, 6), rng.chance(0.5), rng);
    else if (!arch(m, x, z, y, rng.chance(0.5))) continue;
    m.claim(x + 0.5, z + 0.5, kind === 'arch' ? 5 : 3.5, 3);
    n++;
  }
}

// A stepped temple of old stone round (cx, cz) on ground y: square steps a
// block high each (climbable, all the way up), a shrine on top.
function temple(m, cx, cz, y, half) {
  const { world } = m;
  let top = y;
  for (let r = half; r >= 2; r--) {
    top++;
    for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) if (m.inside(x, z, 1)) world.set(x, top, z, STONE);
  }
  // The shrine: four columns and a roof over them.
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 1; k <= 3; k++) world.set(cx + dx, top + k, cz + dz, STONE);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) world.set(cx + dx, top + 4, cz + dz, STONE);
  world.set(cx, top + 1, cz, B.LAMP);
  m.claim(cx + 0.5, cz + 0.5, half + 3, 3);
}

// A tower of old stone, side by side blocks square, high blocks tall, a
// lamp burning on its top (a beacon) and battlements round it.
function tower(m, x, z, y, side, high, lamp = B.LAMP) {
  const { world } = m;
  for (let dx = 0; dx < side; dx++) {
    for (let dz = 0; dz < side; dz++) {
      // On a footing down to the ground wherever it is lower.
      for (let k = m.ground(x + dx, z + dz) + 1; k <= y + high; k++) world.set(x + dx, k, z + dz, STONE);
      const rim = dx === 0 || dz === 0 || dx === side - 1 || dz === side - 1;
      if (rim && (dx + dz) % 2 === 0) world.set(x + dx, y + high + 1, z + dz, STONE);
    }
  }
  const mid = Math.floor(side / 2);
  world.set(x + mid, y + high + 1, z + mid, lamp);
  m.claim(x + side / 2, z + side / 2, side + 2, 3);
}

// Sea stacks: pillars of rock standing out of the water where where(x, z)
// says, well off any shore (none of them a step from anywhere).
function seaStacks(m, count, where) {
  const { world, rng } = m;
  const SEA = m.sea;
  for (let tries = 0, n = 0; tries < count * 60 && n < count; tries++) {
    const x = rng.int(6, m.S - 7);
    const z = rng.int(6, m.S - 7);
    if (!where(x, z)) continue;
    const r = rng.range(1.3, 2.6);
    let wet = true;
    for (let dx = -Math.ceil(r) - 4; dx <= Math.ceil(r) + 4 && wet; dx++) {
      for (let dz = -Math.ceil(r) - 4; dz <= Math.ceil(r) + 4 && wet; dz++) wet = m.ground(x + dx, z + dz) < SEA;
    }
    if (!wet) continue;
    const high = SEA + rng.int(5, 12);
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) {
        const d = Math.hypot(dx, dz);
        if (d > r) continue;
        const top = high - Math.round(d * 1.5 + hash2(m.seed + 91, x + dx, z + dz) * 1.5);
        for (let y = m.ground(x + dx, z + dz) + 1; y <= top; y++) world.set(x + dx, y, z + dz, B.STONE);
      }
    }
    n++;
  }
}

// The water of a pond or stream on this map turned to lava (Ashfall
// Canyon's cracks), or its top to ice (Frostspire's lakes).
function liquidTo(m, id, topOnly = false) {
  const { world } = m;
  for (let x = 0; x < m.S; x++) {
    for (let z = 0; z < m.S; z++) {
      for (let y = world.H - 2; y > m.sea; y--) {
        if (world.get(x, y, z) !== B.WATER) continue;
        world.set(x, y, z, id);
        if (topOnly) break;
      }
    }
  }
}

// ---------------------------------------------------------------- The Verdant Ruins

// Chapter 1 of the eighth episode: a jungle valley over the old city's
// ruins. Everyone lands on the beach in the south-east; the way goes west
// along the coast to the Mossy Steps, up onto the jungle's first shelf and
// north past the Vine Bridge camp, up again to the Fallen Giant, and east
// along the top to the Temple of Leaves, a temple of steps where Shadowpaw
// keeps the first Heartstone. A river comes down off the top in falls on
// the east side, straight into the sea.
export function verdant(m) {
  const { seed } = m;
  const SEA = m.sea;
  m.pal.path = B.PEBBLES;
  const nodes = [
    { x: 100, z: 106, t: 0 },
    { x: 90, z: 104, t: 0 },
    { x: 78, z: 102, t: 0, camp: true },
    { x: 66, z: 103, t: 0 },
    { x: 54, z: 98, t: 1 },
    { x: 43, z: 90, t: 1 },
    { x: 35, z: 78, t: 1, camp: true },
    { x: 32, z: 64, t: 1 },
    { x: 38, z: 52, t: 2 },
    { x: 50, z: 45, t: 2, camp: true },
    { x: 62, z: 40, t: 2 },
    { x: 74, z: 35, t: 3 },
    { x: 84, z: 29, t: 3 },
    { x: 93, z: 25, t: 3, camp: true },
  ];
  const tierAt = wildTiers(m, nodes);
  const height = wildLand(m, tierAt, { rim: 60, lift: 4, base: 2.5, hills: (x, z) => 1.4 + fbm(seed + 301, x / 20, z / 20, 4) * 1.5 });
  m.shape(height);
  // The river: from the hills by the temple, east, and over the cliffs into the sea.
  m.channel([[104, 44], [108, 52], [112, 60], [117, 68], [122, 75], [127, 80]], { width: 4, depth: 2 });
  const path = m.route(onTerraces(nodes, height), { width: 1.6, slope: 0.55, blend: 0 });
  const camp = { post: B.WOOD, lamp: B.LAMP, floor: B.PEBBLES, bed: B.HAY };
  m.camp(path, 2, { blend: 2, style: camp });
  m.camp(path, 6, { blend: 2, style: camp });
  const giant = m.camp(path, 9, { blend: 2, style: camp });
  const lair = m.camp(path, 13, { kind: 'castle', blend: 2, style: { wall: STONE, stripe: STONE, tower: STONE, lamp: B.LAMP, floor: B.PEBBLES } });
  // Room for the temple of steps behind the lair, and the fallen giant's plinth.
  const tx = Math.floor(lair.x);
  const tz = Math.floor(lair.z) + 19;
  m.level(tx, tz, 6, 6, lair.level, 3, 3);
  m.finish();
  const { world } = m;
  temple(m, tx, tz, m.ground(tx, tz), 6);
  // The Fallen Giant: a great broken statue's legs and a toppled column.
  {
    const x = Math.floor(giant.x) - 15;
    const z = Math.floor(giant.z) + 6;
    const y = ruinSpot(m, x, z, 2);
    if (y >= 0) {
      // (Where it may stand worked out first: a block put down is no longer open ground.)
      const legs = [];
      for (const [dx, dz] of [[0, 0], [3, 0]]) for (const [ex, ez] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (open(m, x + dx + ex, z + dz + ez, 2) === y) legs.push([x + dx + ex, z + dz + ez]);
      const drum = [];
      for (let i = 0; i < 6; i++) if (open(m, x - 2 - i, z + 4, 2) === y) drum.push([x - 2 - i, z + 4]);
      for (const [lx, lz] of legs) for (let k = 1; k <= 5; k++) world.set(lx, y + k, lz, STONE);
      for (const [lx, lz] of drum) world.set(lx, y + 1, lz, STONE);
      m.claim(x + 1, z + 2, 7, 3);
    }
  }
  rampGate(m, path, 3, 1, (x, y, z, i) => (i < 3 ? B.BRAMBLE : 0), { high: 4 });
  rampGate(m, path, 7, 2, rockGate, { high: 4 });
  rampGate(m, path, 10, 3, thornGate, { high: 4 });
  ruins(m, 34);
  wildTrees(m, 2800, 4, (top, x, z, y, rng) => {
    if (top === B.SAND) return rng.chance(0.45) ? wildTree(B.WILD_PALM, 4) : null;
    if (top !== B.GRASS) return null;
    if (fbm(seed + 307, x / 15, z / 15, 2) < -0.4 && rng.chance(0.7)) return null;
    return rng.chance(0.55) ? wildTree(B.WILD_OAK, 3) : rng.chance(0.55) ? wildTree(B.WILD_BIRCH, 4) : wildTree(B.WILD_PALM, 4);
  }, 3);
  boulders(m, 24, (x, z, y) => offGates(m, x, z) && y > SEA + 1, 0.4);
  m.flowers(40, { grass: B.FERN, extra: B.BUSH, rare: 0.97 });
  return { fruit: B.FRUIT_ITEMS[2] };
}

// ---------------------------------------------------------------- Glimmer Lagoon

// Chapter 2: a ring of land round a lagoon as clear as glass, open to the
// sea in the east, sea stacks standing up out of it. The way goes round the
// ring from the beach in the south: west to the Coral Shallows, north round
// to the Sea Arch, east to Pearl Steps and on to the Drowned Shrine on the
// north-east of the ring, its columns standing in the water, where Coralclaw
// keeps the second Heartstone.
export function glimmer(m) {
  const { seed } = m;
  const SEA = m.sea;
  m.pal.path = B.SAND;
  const ring = (a) => ({ x: Math.round(64 + 42 * Math.cos((a * Math.PI) / 180)), z: Math.round(64 + 42 * Math.sin((a * Math.PI) / 180)) });
  const nodes = [
    { ...ring(78), t: 0 },
    { ...ring(95), t: 0 },
    { ...ring(112), t: 0, camp: true },
    { ...ring(129), t: 0 },
    { ...ring(147), t: 1 },
    { ...ring(165), t: 1 },
    { ...ring(183), t: 1, camp: true },
    { ...ring(201), t: 1 },
    { ...ring(220), t: 2 },
    { ...ring(238), t: 2, camp: true },
    { ...ring(256), t: 2 },
    { ...ring(275), t: 3 },
    { ...ring(293), t: 3 },
    { ...ring(311), t: 3, camp: true },
  ];
  const tierAt = wildTiers(m, nodes, 3);
  // A ring of land 22 across round a lagoon, cut through to the sea in the east.
  const shape = (x, z) => {
    const r = Math.hypot(x - 64, z - 64);
    return Math.min(1 - r / 63, (r - 22) / 26) * 1.6 - 0.9 * bump(x, z, 112, 78, 18);
  };
  const height = wildLand(m, tierAt, { shape, lift: 4, base: 2, coast: 2.5, hills: (x, z) => 0.9 + fbm(seed + 311, x / 16, z / 16, 3) * 1.1 });
  m.shape(height);
  const path = m.route(onTerraces(nodes, height), { width: 1.6, slope: 0.55, blend: 0 });
  const camp = { post: B.WOOD, lamp: B.LAMP, floor: B.SAND, bed: B.HAY };
  m.camp(path, 2, { blend: 2, style: camp });
  m.camp(path, 6, { blend: 2, style: camp });
  m.camp(path, 9, { blend: 2, style: camp });
  const lair = m.camp(path, 13, { kind: 'castle', blend: 2, style: { wall: STONE, stripe: STONE, tower: STONE, lamp: B.LAMP, floor: B.PEBBLES } });
  m.finish();
  const { world } = m;
  rampGate(m, path, 3, 1, logGate, { high: 4 });
  rampGate(m, path, 7, 2, rockGate, { high: 4 });
  rampGate(m, path, 10, 3, thornGate, { high: 4 });
  // The shrine's columns, standing in the lagoon off the lair.
  const toward = Math.atan2(64 - lair.z, 64 - lair.x);
  for (let i = 0; i < 9; i++) {
    const a = toward + (i - 4) * 0.22;
    const d = 24 + (i % 3) * 2;
    const x = Math.round(lair.x + Math.cos(a) * d);
    const z = Math.round(lair.z + Math.sin(a) * d);
    if (!m.inside(x, z, 3)) continue;
    const g = m.ground(x, z);
    if (g >= SEA) continue;
    let alone = true;
    for (let dx = -3; dx <= 3 && alone; dx++) for (let dz = -3; dz <= 3 && alone; dz++) alone = m.ground(x + dx, z + dz) < SEA;
    if (!alone) continue;
    const high = SEA + 2 + (i % 3);
    for (let y = g + 1; y <= high; y++) world.set(x, y, z, STONE);
  }
  seaStacks(m, 9, (x, z) => Math.hypot(x - 64, z - 64) < 18 || Math.hypot(x - 64, z - 64) > 60);
  ruins(m, 14, () => true, ['column', 'wall', 'arch']);
  wildTrees(m, 1700, 5, (top, x, z, y, rng) => {
    if (top === B.SAND) return rng.chance(0.55) ? wildTree(B.WILD_PALM, 4) : null;
    if (top !== B.GRASS) return null;
    return rng.chance(0.6) ? wildTree(B.WILD_PALM, 4) : wildTree(B.WILD_OAK, 3);
  });
  boulders(m, 18, (x, z) => offGates(m, x, z), 0.35);
  driftwood(m, 10);
  m.flowers(26, { grass: B.TALL_GRASS, extra: B.BUSH, rare: 0.985 });
  return { fruit: B.FRUIT_ITEMS[3] };
}

// ---------------------------------------------------------------- Ashfall Canyon

// Chapter 3: a canyon of red rock, mesas standing over it in steps, lava
// glowing in the cracks between them. The way climbs from the dusty
// landing in the south-west by Red Rock Pass, the Old Forge (its furnaces
// cold) and Cinder Bridge, to the Ember Throne on the highest mesa in the
// north-east, where Embermane keeps the third Heartstone.
export function ashen(m) {
  const { seed } = m;
  const SEA = m.sea;
  m.pal.path = B.DIRT;
  const nodes = [
    { x: 26, z: 104, t: 0 },
    { x: 34, z: 98, t: 0 },
    { x: 44, z: 96, t: 0, camp: true },
    { x: 56, z: 98, t: 0 },
    { x: 68, z: 100, t: 1 },
    { x: 80, z: 98, t: 1 },
    { x: 92, z: 92, t: 1, camp: true },
    { x: 100, z: 80, t: 1 },
    { x: 100, z: 66, t: 2 },
    { x: 92, z: 55, t: 2, camp: true },
    { x: 80, z: 48, t: 2 },
    { x: 72, z: 38, t: 3 },
    { x: 76, z: 27, t: 3 },
    { x: 86, z: 22, t: 3, camp: true },
  ];
  const tierAt = wildTiers(m, nodes, 6);
  const height = wildLand(m, tierAt, { rim: 60, lift: 5, base: 2.5, coast: 3, hills: (x, z) => 1 + fbm(seed + 321, x / 26, z / 26, 4) * 1.2 + bump(x, z, 36, 40, 26) * 5 });
  m.shape(height);
  // Cracks of lava, off the way: one down the canyon's middle, one in the west.
  m.channel([[58, 84], [56, 72], [52, 60], [46, 50], [40, 36], [36, 22], [34, 8]], { width: 3, depth: 2 });
  m.channel([[24, 70], [16, 64], [6, 58]], { width: 3, depth: 2 });
  const path = m.route(onTerraces(nodes, height), { width: 1.6, slope: 0.55, blend: 0 });
  const camp = { post: B.WOOD, lamp: B.LAMP, floor: B.PEBBLES, bed: B.HAY };
  m.camp(path, 2, { blend: 2, style: camp });
  const forge = m.camp(path, 6, { blend: 2, style: camp });
  m.camp(path, 9, { blend: 2, style: camp });
  m.camp(path, 13, { kind: 'castle', blend: 2, style: { wall: STONE, stripe: B.BASALT, tower: STONE, lamp: B.LAMP, floor: B.BASALT } });
  m.finish();
  const { world } = m;
  liquidTo(m, B.LAVA);
  // The Old Forge's furnaces: stone huts, a fire inside each, round its camp.
  for (const [dx, dz] of [[15, -5], [-8, 14], [13, 10]]) {
    const x = Math.floor(forge.x + dx);
    const z = Math.floor(forge.z + dz);
    const y = ruinSpot(m, x, z, 2.5);
    if (y < 0) continue;
    for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) for (let k = 1; k <= 2; k++) if (ex || ez) world.set(x + ex, y + k, z + ez, STONE);
    world.set(x, y + 1, z, B.LAMP);
    for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) world.set(x + ex, y + 3, z + ez, STONE);
    for (let k = 4; k <= 6; k++) world.set(x, y + k, z, STONE);
    m.claim(x + 0.5, z + 0.5, 3.5, 3);
  }
  rampGate(m, path, 3, 1, logGate, { high: 4 });
  rampGate(m, path, 7, 2, rockGate, { high: 4 });
  rampGate(m, path, 10, 3, thornGate, { high: 4 });
  ruins(m, 18, () => true, ['column', 'wall', 'wall', 'arch']);
  wildTrees(m, 900, 7, (top, x, z, y, rng) => {
    if (top !== B.GRASS && top !== B.SAND) return null;
    return rng.chance(0.7) ? wildTree(B.WILD_SNAG, 3) : wildTree(B.WILD_PINE, 4);
  });
  boulders(m, 70, (x, z) => offGates(m, x, z), 0.5);
  m.flowers(14, { grass: 0, extra: B.BUSH, rare: 0.99 });
  return { fruit: B.FRUIT_ITEMS[1] };
}

// ---------------------------------------------------------------- Frostspire Peaks

// Chapter 4: the white peaks over the kingdom, a frozen lake in a hollow
// under them. The way climbs from the pine woods in the south by Pine Gate,
// past Frozen Falls by the lake and up onto Windy Ledge, to the Hall of Ice
// at the top in the north-west, where Frostantler keeps the fourth
// Heartstone. Beacon towers stand on the heights.
export function glacier(m) {
  const { seed } = m;
  const SEA = m.sea;
  m.pal.path = B.PEBBLES;
  m.pal.rockAt = 13;
  m.pal.peakAt = 16;
  const nodes = [
    { x: 82, z: 106, t: 0 },
    { x: 72, z: 103, t: 0 },
    { x: 60, z: 102, t: 0, camp: true },
    { x: 48, z: 98, t: 0 },
    { x: 36, z: 92, t: 1 },
    { x: 28, z: 80, t: 1 },
    { x: 28, z: 66, t: 1, camp: true },
    { x: 34, z: 54, t: 1 },
    { x: 46, z: 50, t: 2 },
    { x: 60, z: 50, t: 2, camp: true },
    { x: 72, z: 46, t: 2 },
    { x: 77, z: 33, t: 3 },
    { x: 67, z: 23, t: 3 },
    { x: 56, z: 17, t: 3, camp: true },
  ];
  const tierAt = wildTiers(m, nodes);
  const height = wildLand(m, tierAt, { rim: 60, lift: 5, base: 3, hills: (x, z) => 1.5 + fbm(seed + 331, x / 18, z / 18, 5) * 1.8 + (tierAt(x, z) >= 3 ? bump(x, z, 92, 30, 28) * 7 : 0) });
  m.shape(height);
  const path = m.route(onTerraces(nodes, height), { width: 1.5, slope: 0.55, blend: 0 });
  const hut = { post: B.WOOD, lamp: B.LAMP, floor: B.PEBBLES, bed: B.HAY };
  m.camp(path, 2, { blend: 2, style: hut });
  const falls = m.camp(path, 6, { blend: 2, style: hut });
  m.camp(path, 9, { blend: 2, style: hut });
  // (Its ground levelled with only a short slope down from it: a long one
  // down to the terrace under it would be a stair up round the last gate.)
  m.camp(path, 13, { kind: 'castle', blend: 1, style: { wall: STONE, stripe: B.ICE, tower: STONE, lamp: B.LAMP, floor: B.SNOW } });
  m.pond(falls.x + 14, falls.z + 2, 5, falls.level, 2);
  m.finish();
  const { world } = m;
  liquidTo(m, B.ICE, true);
  rampGate(m, path, 3, 1, logGate, { high: 4 });
  rampGate(m, path, 7, 2, rockGate, { high: 4 });
  rampGate(m, path, 10, 3, thornGate, { high: 4 });
  // Beacon towers on the heights, off the way.
  for (let tries = 0, n = 0; tries < 400 && n < 3; tries++) {
    const x = m.rng.int(12, m.S - 14);
    const z = m.rng.int(12, m.S - 14);
    const y = ruinSpot(m, x, z, 6);
    if (y < 0 || y < SEA + 10) continue;
    let flat = true;
    for (let dx = 0; dx < 3 && flat; dx++) for (let dz = 0; dz < 3 && flat; dz++) flat = open(m, x + dx, z + dz, 3) === y;
    if (!flat) continue;
    tower(m, x, z, y, 3, 8);
    n++;
  }
  ruins(m, 10, () => true, ['column', 'wall']);
  wildTrees(m, 1700, 4, (top, x, z, y, rng) => {
    if (top !== B.GRASS || y > SEA + 14) return null;
    return rng.chance(0.85) ? wildTree(B.WILD_PINE, 4) : wildTree(B.WILD_BIRCH, 3);
  });
  boulders(m, 50, (x, z) => offGates(m, x, z), 0.5);
  m.flowers(20, { grass: B.TALL_GRASS, extra: B.BUSH, rare: 0.99 });
  return { fruit: B.FRUIT_ITEMS[0] };
}

// ---------------------------------------------------------------- Gloomspire Citadel

// Chapter 5, the last: the kingdom's citadel on its crag, stormy skies over
// it. The way climbs from the little cove in the south by the Old Bridge,
// the Courtyard of Bells with its bell towers and the Long Stair, up to
// Gloomspire on the very top, its spire as tall as a tree is twice over,
// where Gloomwing waits with the last Heartstone.
export function citadel(m) {
  const { seed } = m;
  const SEA = m.sea;
  m.pal.path = B.PEBBLES;
  const nodes = [
    { x: 64, z: 108, t: 0 },
    { x: 54, z: 104, t: 0 },
    { x: 42, z: 100, t: 0, camp: true },
    { x: 32, z: 92, t: 0 },
    { x: 26, z: 80, t: 1 },
    { x: 28, z: 66, t: 1 },
    { x: 36, z: 56, t: 1, camp: true },
    { x: 48, z: 52, t: 1 },
    { x: 62, z: 54, t: 2 },
    { x: 76, z: 58, t: 2, camp: true },
    { x: 90, z: 56, t: 2 },
    { x: 98, z: 44, t: 3 },
    { x: 92, z: 32, t: 3 },
    { x: 78, z: 26, t: 3, camp: true },
  ];
  const tierAt = wildTiers(m, nodes, 4);
  const height = wildLand(m, tierAt, { rim: 58, lift: 6, base: 3, coast: 4, hills: (x, z) => 1.2 + fbm(seed + 341, x / 22, z / 22, 4) * 1.3 });
  m.shape(height);
  const path = m.route(onTerraces(nodes, height), { width: 1.7, slope: 0.55, blend: 0 });
  const camp = { post: B.WOOD, lamp: B.LAMP, floor: B.PEBBLES, bed: B.HAY };
  m.camp(path, 2, { blend: 2, style: camp });
  const bells = m.camp(path, 6, { blend: 2, style: camp });
  m.camp(path, 9, { blend: 2, style: camp });
  const lair = m.camp(path, 13, { kind: 'castle', blend: 2, style: { wall: STONE, stripe: STONE, tower: STONE, lamp: B.LAMP, floor: B.PEBBLES } });
  // Room for the spire behind the lair.
  const sx = Math.floor(lair.x) - 17;
  const sz = Math.floor(lair.z) - 2;
  m.level(sx + 1.5, sz + 1.5, 3.5, 3.5, lair.level, 3, 3);
  m.finish();
  const { world } = m;
  if (m.inside(sx, sz, 4)) {
    const y = m.ground(sx + 1, sz + 1);
    tower(m, sx, sz, y, 4, Math.min(22, world.H - 3 - y), B.CRYSTAL);
  }
  // The Courtyard of Bells' towers, round its camp.
  for (const [dx, dz] of [[14, -8], [-10, 12], [13, 11]]) {
    const x = Math.floor(bells.x + dx);
    const z = Math.floor(bells.z + dz);
    const y = ruinSpot(m, x, z, 3);
    if (y < 0) continue;
    let flat = true;
    for (let ex = 0; ex < 2 && flat; ex++) for (let ez = 0; ez < 2 && flat; ez++) flat = open(m, x + ex, z + ez, 3) === y;
    if (flat) tower(m, x, z, y, 2, 7);
  }
  rampGate(m, path, 3, 1, rockGate, { high: 4 });
  rampGate(m, path, 7, 2, logGate, { high: 4 });
  rampGate(m, path, 10, 3, thornGate, { high: 4 });
  ruins(m, 26, () => true, ['column', 'wall', 'wall', 'arch']);
  wildTrees(m, 1100, 6, (top, x, z, y, rng) => {
    if (top !== B.GRASS) return null;
    if (fbm(seed + 347, x / 14, z / 14, 2) < -0.1 && rng.chance(0.8)) return null;
    return rng.chance(0.6) ? wildTree(B.WILD_PINE, 4) : rng.chance(0.5) ? wildTree(B.WILD_SNAG, 3) : wildTree(B.WILD_BIRCH, 3);
  });
  boulders(m, 34, (x, z) => offGates(m, x, z), 0.45);
  m.flowers(18, { grass: B.TALL_GRASS, extra: B.BUSH, rare: 0.985 });
  return { fruit: B.FRUIT_ITEMS[4] };
}

// The Lost Kingdom's maps, by chapter key (isle-story.js).
export const KINGDOM_MAPS = { verdant, glimmer, ashen, glacier, citadel };
