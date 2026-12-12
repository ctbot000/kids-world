// What each tool does to the world, worked out as a list of cell changes
// without touching the world itself. The player's page works out the change,
// shows it at once and sends it to the host, which checks it and passes it on.
//
// An edit is a flat array [x, y, z, block, x, y, z, block, ...].
import * as B from './blocks.js';
import { runOf, slopeOf } from './escalator.js';
import { cellHitsBody } from './physics.js';
import { LAY_MAX } from './sea-bridges.js';
import { FACING, grownTree, placeTemplate, stampByKey } from './stamps.js';

export const MAX_EDIT_CELLS = 8000;
export const REACH = 24;

// A pending set of changes laid over the world.
export class Overlay {
  constructor(world) {
    this.world = world;
    this.map = new Map();
    this.order = [];
  }

  get(x, y, z) {
    if (!this.world.inBounds(x, y, z)) return this.world.get(x, y, z);
    const k = this.world.index(x, y, z);
    return this.map.has(k) ? this.map.get(k) : this.world.blocks[k];
  }

  // The magic floor at the bottom can never change.
  set(x, y, z, id) {
    if (!this.world.inBounds(x, y, z) || y === 0) return false;
    const k = this.world.index(x, y, z);
    if (!this.map.has(k)) this.order.push([x, y, z, k]);
    this.map.set(k, id);
    return true;
  }

  cells() {
    const out = [];
    for (const [x, y, z, k] of this.order) {
      const id = this.map.get(k);
      if (id !== this.world.blocks[k]) out.push(x, y, z, id);
    }
    return out;
  }
}

// ---------------------------------------------------------------- shared rules

// Plants and little items need a block under them; fruit needs a tree beside
// it, and a crop farmland under it.
export function supported(o, x, y, z, id) {
  const kind = B.KIND[id];
  if (kind !== B.K_PLANT && kind !== B.K_ITEM) return true;
  if (B.CROP_OF[id]) return B.SOIL[o.get(x, y - 1, z)] > 0;
  if (B.block(id).collect && B.FRUIT_ITEMS.includes(id)) {
    return (
      B.TREE_PART[o.get(x + 1, y, z)] ||
      B.TREE_PART[o.get(x - 1, y, z)] ||
      B.TREE_PART[o.get(x, y + 1, z)] ||
      B.TREE_PART[o.get(x, y - 1, z)] ||
      B.TREE_PART[o.get(x, y, z + 1)] ||
      B.TREE_PART[o.get(x, y, z - 1)]
    );
  }
  return B.SOLID[o.get(x, y - 1, z)] === 1;
}

// After changes, anything that lost its support goes too. Returns what went.
function settle(o, touched) {
  const gone = [];
  const check = (x, y, z) => {
    const id = o.get(x, y, z);
    if ((B.KIND[id] === B.K_PLANT || B.KIND[id] === B.K_ITEM) && !supported(o, x, y, z, id)) {
      o.set(x, y, z, B.AIR);
      gone.push(id);
    }
  };
  for (const [x, y, z] of touched) {
    check(x, y + 1, z);
    check(x + 1, y, z);
    check(x - 1, y, z);
    check(x, y, z + 1);
    check(x, y, z - 1);
    check(x, y - 1, z);
    check(x, y, z);
  }
  return gone;
}

// Water beside a cell, or over it, for it to flow in from (`m` the world or
// an Overlay on it).
function wetBeside(m, x, y, z) {
  return m.get(x + 1, y, z) === B.WATER || m.get(x - 1, y, z) === B.WATER || m.get(x, y, z + 1) === B.WATER || m.get(x, y, z - 1) === B.WATER || m.get(x, y + 1, z) === B.WATER;
}

// What a cell holds with what was in it gone: the sea flowing in, as into a
// hole dug (flood), or else air.
export function emptied(world, x, y, z) {
  return y <= world.sea && wetBeside(world, x, y, z) ? B.WATER : B.AIR;
}

// Holes dug at or below the sea next to water fill with water.
function flood(o, holes) {
  const sea = o.world.sea;
  const low = holes.filter(([, y]) => y <= sea);
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const [x, y, z] of low) {
      if (o.get(x, y, z) !== B.AIR) continue;
      const wet = wetBeside(o, x, y, z);
      if (wet) {
        o.set(x, y, z, B.WATER);
        changed = true;
      }
    }
    if (!changed) break;
  }
}

function overlapsAny(x, y, z, bodies) {
  for (const b of bodies) if (cellHitsBody(x, y, z, b)) return true;
  return false;
}

// Offsets of a square patch lying flat against a face with normal (nx, ny, nz).
function patch(nx, ny, nz, size) {
  const r = size - 1;
  const out = [[0, 0, 0]];
  for (let a = -r; a <= r; a++) {
    for (let b = -r; b <= r; b++) {
      if (a === 0 && b === 0) continue;
      if (ny !== 0) out.push([a, 0, b]);
      else if (nx !== 0) out.push([0, a, b]);
      else out.push([a, b, 0]);
    }
  }
  return out;
}

// Where a build lands for a given aim: into a plant or water that was hit,
// otherwise against the face that was hit.
export function buildOrigin(hit) {
  if (B.KIND[hit.id] === B.K_PLANT || hit.id === B.WATER) return [hit.x, hit.y, hit.z];
  return [hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz];
}

// ---------------------------------------------------------------- tools

// The way (0-3, as RAIL_DIRS) the front of a piece of furniture faces when
// put down at a hit by a builder looking `facing` (as stamps): towards the
// builder, or, for one that hangs on a wall, out from the wall.
const FACE_DIRS = { '1,0': 0, '0,1': 1, '-1,0': 2, '0,-1': 3 };
export function furnitureFront(hit, id, facing) {
  if (B.block(id).wall && hit.ny === 0) return FACE_DIRS[`${hit.nx},${hit.nz}`] ?? 3;
  return (((3 - facing) % 4) + 4) % 4;
}

// An escalator put down with a tap on an escalator carries on from it,
// turned the same way: on its side, alongside it (a down one beside an up
// one, say); anywhere else, a step up and along from the top of it, to make
// it longer (only the same kind: an up one on an up one). A moving walkway
// does the same, but along the floor. Where it goes and the block, turned,
// or null to put it down as anything else.
export function escalatorBuild(world, hit, id) {
  const on = B.block(hit.id);
  if (!B.block(id).escalator || !on.escalator || hit.ny === -1) return null;
  const [rx, rz] = runOf(hit.id);
  const turned = B.turnedTo(id, on.front);
  if (hit.ny === 0 && hit.nx * rx + hit.nz * rz === 0) return [hit.x + hit.nx, hit.y, hit.z + hit.nz, turned];
  if (B.baseOf(id) !== on.base) return null;
  const up = slopeOf(hit.id);
  let [x, y, z] = [hit.x, hit.y, hit.z];
  while (world.get(x + rx, y + up, z + rz) === hit.id) [x, y, z] = [x + rx, y + up, z + rz];
  return [x + rx, y + up, z + rz, turned];
}

export function buildEdit(world, hit, id, size = 1, bodies = [], facing = 0) {
  const o = new Overlay(world);
  const next = escalatorBuild(world, hit, id);
  if (next) {
    const [x, y, z, turned] = next;
    if (world.inBounds(x, y, z) && y > 0 && B.isReplaceable(o.get(x, y, z))) o.set(x, y, z, turned);
    return { cells: o.cells(), collected: [] };
  }
  id = B.turnedTo(id, furnitureFront(hit, id, facing));
  const [ox, oy, oz] = buildOrigin(hit);
  const kind = B.KIND[id];
  const small = kind === B.K_PLANT || kind === B.K_ITEM;
  // Little things go on top of the ground, spread around when the brush is big.
  const offsets = small ? patch(0, 1, 0, size) : patch(hit.nx, hit.ny, hit.nz, size);
  for (const [dx, dy, dz] of offsets) {
    const x = ox + dx;
    const y = oy + dy;
    const z = oz + dz;
    if (!world.inBounds(x, y, z) || y === 0) continue;
    const here = o.get(x, y, z);
    if (!B.isReplaceable(here) || here === id) continue;
    if (small) {
      if (here === B.WATER) continue;
      // A crop never goes where one grows already, and planted on grass
      // (or dirt, snow, frosting or basalt) turns the ground over first.
      if (B.CROP_OF[id]) {
        if (B.CROP_OF[here]) continue;
        if (B.TILLS[o.get(x, y - 1, z)]) o.set(x, y - 1, z, B.FARMLAND);
      }
      if (!supported(o, x, y, z, id)) continue;
    } else if (B.SOLID[id] && overlapsAny(x, y, z, bodies)) {
      continue;
    }
    o.set(x, y, z, id);
  }
  const touched = o.order.map(([x, y, z]) => [x, y, z]);
  settle(o, touched);
  return { cells: o.cells(), collected: [] };
}

export function pickEdit(world, hit, size = 1) {
  const o = new Overlay(world);
  const targets = [];
  if (size <= 1) targets.push([hit.x, hit.y, hit.z]);
  else {
    const r = size === 2 ? 1 : 2;
    const limit = size === 2 ? 3 : 2.6;
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dz = -r; dz <= r; dz++) if (Math.hypot(dx, dy, dz) <= limit) targets.push([hit.x + dx, hit.y + dy, hit.z + dz]);
      }
    }
  }
  // A real tree comes away whole: its foot and all of its trunk. So does a
  // tall door: the halves stacked one above the other are one door, however
  // high it goes.
  const seen = new Set(targets.map((t) => t.join()));
  for (const [x, y, z] of [...targets]) {
    if (B.KIND[world.get(x, y, z)] !== B.K_TREE) {
      if (!B.DOOR[world.get(x, y, z)]) continue;
      for (const dy of [1, -1]) {
        for (let yy = y + dy; B.sameDoor(world.get(x, y, z), world.get(x, yy, z)) && !seen.has(`${x},${yy},${z}`); yy += dy) {
          seen.add(`${x},${yy},${z}`);
          targets.push([x, yy, z]);
        }
      }
      continue;
    }
    for (const dy of [1, -1]) {
      for (let yy = y + dy; B.KIND[world.get(x, yy, z)] === B.K_TREE && !seen.has(`${x},${yy},${z}`); yy += dy) {
        seen.add(`${x},${yy},${z}`);
        targets.push([x, yy, z]);
      }
    }
  }
  const collected = [];
  const holes = [];
  for (const [x, y, z] of targets) {
    const id = o.get(x, y, z);
    if (id === B.AIR || id === B.WATER || id === B.MAGIC_FLOOR || B.BLOCKS[id]?.islandOnly || !world.inBounds(x, y, z)) continue;
    if (o.set(x, y, z, B.AIR)) {
      holes.push([x, y, z]);
      if (B.block(id).collect) collected.push(id);
    }
  }
  flood(o, holes);
  for (const id of settle(o, holes)) if (B.block(id).collect) collected.push(id);
  return { cells: o.cells(), collected };
}

// Whether an edit only picks up a treasure where it lies (fruit, a seashell,
// a star piece, a pearl, a jewel, a vegetable, a fish: an item that goes in
// your basket), just as pickEdit makes of a tap at it, the water flowing in
// where it was and all. Finding what lies about is no building: anyone may,
// even where only the island's owner builds (room.js edit, game.js edit).
export function findsTreasure(world, kind, cells) {
  if (kind !== 'pick' || cells.length < 4) return false;
  const [x, y, z] = cells;
  const id = world.get(x, y, z);
  if (B.KIND[id] !== B.K_ITEM || !B.block(id).collect) return false;
  const picked = pickEdit(world, { x, y, z }, 1).cells;
  return picked.length === cells.length && picked.every((v, i) => v === cells[i]);
}

// The digger's drill (riding.js) taking out cells [[x, y, z], ...]: as
// picking them up, with jewels out of gem rocks going in the basket.
export function drillEdit(world, cells) {
  const o = new Overlay(world);
  const collected = [];
  const holes = [];
  for (const [x, y, z] of cells) {
    const id = o.get(x, y, z);
    if (!B.TERRAIN[id] || !o.set(x, y, z, B.AIR)) continue;
    holes.push([x, y, z]);
    if (B.block(id).collect) collected.push(id);
  }
  flood(o, holes);
  for (const id of settle(o, holes)) if (B.block(id).collect) collected.push(id);
  return { cells: o.cells(), collected };
}

// The Bomb Rod's pop (shop.js bombrod, lobbed with a swing): the same blast
// as a mining bomb's, but a toy one — it bops the monsters caught in it and
// shakes the jewels out of any gem rocks, without digging the ground. Only
// natural gem rocks ever go, so nothing anyone built, planted or furnished
// is ever broken, and the ground is left standing. Returns { cells, collected }.
export function gemBlastEdit(world, x, y, z, reach = 2.4) {
  const o = new Overlay(world);
  const collected = [];
  const n = Math.floor(reach);
  for (let dx = -n; dx <= n; dx++) {
    for (let dy = -n; dy <= n; dy++) {
      for (let dz = -n; dz <= n; dz++) {
        if (Math.hypot(dx, dy, dz) > reach) continue;
        const cx = x + dx;
        const cy = y + dy;
        const cz = z + dz;
        if (!world.inBounds(cx, cy, cz) || cy === 0) continue;
        const id = o.get(cx, cy, cz);
        // Gem rocks only: the ground stands, and with it anything anyone
        // built, planted or furnished — the mining bomb's rule, minus the hole.
        if (!B.GEM_ROCKS.includes(id) || !o.set(cx, cy, cz, B.AIR)) continue;
        collected.push(id);
      }
    }
  }
  return { cells: o.cells(), collected };
}

// The mining bomb's blast (blocks.js BOMB, placed with buildEdit): a small
// round hole in natural ground only, so nothing anyone built, planted or
// furnished is ever broken. Gem rocks caught in it drop their jewels, which
// go in the blaster's basket.
export function blastEdit(world, x, y, z) {
  const o = new Overlay(world);
  const collected = [];
  const holes = [];
  // The bomb itself goes first, so its own cell is part of the hole.
  if (world.inBounds(x, y, z) && y !== 0) o.set(x, y, z, B.AIR);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.hypot(dx, dy, dz) > 2.4) continue;
        const cx = x + dx;
        const cy = y + dy;
        const cz = z + dz;
        if (!world.inBounds(cx, cy, cz) || cy === 0) continue;
        const id = o.get(cx, cy, cz);
        // Natural ground only: never anything anyone built, planted or
        // furnished, and farmland is ground someone turned over themselves.
        if (!B.TERRAIN[id] || B.SOIL[id] || !o.set(cx, cy, cz, B.AIR)) continue;
        holes.push([cx, cy, cz]);
        if (B.block(id).collect) collected.push(id);
      }
    }
  }
  flood(o, holes);
  for (const id of settle(o, holes)) if (B.block(id).collect) collected.push(id);
  return { cells: o.cells(), collected };
}

// The lawn mower's blade (riding.js mowCells) cutting the grass it rolls
// over short, [[x, y, z], ...], and taking the plants off it, [[x, y, z], ...]:
// the grass becomes the mown grass and the plants go in the basket. Like the
// drill and the roller, it only ever touches what grows there by itself (the
// cells it is given are the top of the natural ground, and what stands on it
// its own), so nothing anyone built, planted or furnished is ever cut, nor the
// crops on anyone's farmland — which is ground, and never mown at all.
export function mowEdit(world, cells, cut) {
  const o = new Overlay(world);
  const collected = [];
  for (const [x, y, z] of cells) {
    const id = o.get(x, y, z);
    if (!B.MOWS[id]) continue;
    o.set(x, y, z, B.MOWS[id]);
  }
  for (const [x, y, z] of cut) {
    const id = o.get(x, y, z);
    if (!B.CUTS[id]) continue;
    // A flower goes in the basket, in the bunch of flowers there.
    if (o.set(x, y, z, B.AIR) && B.FLOWERS_CUT.has(id)) collected.push(B.FLOWER_BUNCH);
  }
  return { cells: o.cells(), collected };
}

export function paintEdit(world, hit, id, size = 1) {
  const o = new Overlay(world);
  if (!B.block(id).cube || id === B.WATER) return { cells: [], collected: [] };
  const touched = [];
  for (const [dx, dy, dz] of patch(hit.nx, hit.ny, hit.nz, size)) {
    const x = hit.x + dx;
    const y = hit.y + dy;
    const z = hit.z + dz;
    const here = o.get(x, y, z);
    if (!B.SOLID[here] || here === B.MAGIC_FLOOR || B.GEM_ROCK[here] || B.KIND[here] === B.K_TREE || here === id) continue;
    if (size > 1) {
      // A big brush paints the surface, not the blocks buried behind it.
      const fx = x + hit.nx;
      const fy = y + hit.ny;
      const fz = z + hit.nz;
      if (B.OPAQUE[o.get(fx, fy, fz)]) continue;
    }
    if (o.set(x, y, z, id)) touched.push([x, y, z]);
  }
  const gone = settle(o, touched);
  return { cells: o.cells(), collected: gone.filter((g) => B.block(g).collect) };
}

// The paint van's roller (riding.js paintCells) painting the ground it rolls
// over, [[x, y, z], ...], as the brush does: only natural ground (the cells
// it is given are the top of it, nothing anyone built, planted or furnished
// on top), so a trail is a road or a field of colour.
export function paintVanEdit(world, cells, id) {
  const o = new Overlay(world);
  if (!B.block(id).cube || id === B.WATER) return { cells: [], collected: [] };
  const touched = [];
  for (const [x, y, z] of cells) {
    const here = o.get(x, y, z);
    if (here === B.MAGIC_FLOOR || here === id) continue;
    if (o.set(x, y, z, id)) touched.push([x, y, z]);
  }
  const gone = settle(o, touched);
  return { cells: o.cells(), collected: gone.filter((g) => B.block(g).collect) };
}

// The highest natural ground block in a column at or below y.
function groundAt(o, x, z, fromY) {
  for (let y = Math.min(fromY, o.world.H - 1); y >= 1; y--) {
    const id = o.get(x, y, z);
    if (B.TERRAIN[id]) return y;
    if (B.SOLID[id] && !B.TREE_PART[id]) return -1; // someone built here: leave it be
  }
  return -1;
}

export const HILL_MODES = ['raise', 'lower', 'flat'];

export function hillEdit(world, hit, mode, size = 1) {
  const o = new Overlay(world);
  const radius = [2.2, 3.6, 5.6][size - 1] ?? 2.2;
  const amount = [1, 2, 3][size - 1] ?? 1;
  const touched = [];
  const holes = [];
  const level = hit.y;
  const R = Math.ceil(radius);
  for (let dx = -R; dx <= R; dx++) {
    for (let dz = -R; dz <= R; dz++) {
      const d = Math.hypot(dx, dz) / radius;
      if (d > 1) continue;
      const x = hit.x + dx;
      const z = hit.z + dz;
      if (x < 0 || z < 0 || x >= world.W || z >= world.D) continue;
      const g = groundAt(o, x, z, mode === 'flat' ? world.H - 1 : Math.max(hit.y + 6, level));
      if (g < 1) continue;
      // A gem rock on top is stone round its jewel: the land grows as stone.
      const topId = B.GEM_ROCK[o.get(x, g, z)] ? B.STONE : o.get(x, g, z);
      const under = B.underOf(topId);
      const above = o.get(x, g + 1, z);
      const plant = B.KIND[above] === B.K_PLANT || B.KIND[above] === B.K_ITEM ? above : 0;
      if (mode === 'raise') {
        const n = Math.max(d < 0.35 ? 1 : 0, Math.round(amount * (1 - d * d)));
        if (n === 0) continue;
        let k = 0;
        for (; k < n; k++) {
          const y = g + 1 + k;
          if (y >= world.H - 1 || !B.isReplaceable(o.get(x, y, z)) || (o.get(x, y, z) !== B.AIR && B.KIND[o.get(x, y, z)] !== B.K_PLANT && o.get(x, y, z) !== B.WATER)) break;
          o.set(x, y, z, k === n - 1 ? topId : under);
          touched.push([x, y, z]);
        }
        // Stopped early under something: the last new block is the top one.
        if (k > 0 && k < n) o.set(x, g + k, z, topId);
        if (k > 0) {
          o.set(x, g, z, under);
          if (plant && o.get(x, g + k + 1, z) === B.AIR) o.set(x, g + k + 1, z, plant);
        }
      } else if (mode === 'lower') {
        const n = Math.max(d < 0.35 ? 1 : 0, Math.round(amount * (1 - d * d)));
        if (n === 0) continue;
        const bottom = Math.max(1, g - n);
        if (bottom === g) continue;
        for (let y = g; y > bottom; y--) {
          o.set(x, y, z, B.AIR);
          holes.push([x, y, z]);
        }
        if (B.TERRAIN[o.get(x, bottom, z)]) o.set(x, bottom, z, topId);
        if (plant) {
          o.set(x, g + 1, z, B.AIR);
          if (o.get(x, bottom + 1, z) === B.AIR) o.set(x, bottom + 1, z, plant);
        }
        touched.push([x, bottom, z]);
      } else {
        // Flatten: cut everything above the level away, fill up to it.
        for (let y = level + 1; y <= Math.min(world.H - 1, level + 14); y++) {
          const id = o.get(x, y, z);
          if (id !== B.AIR && id !== B.MAGIC_FLOOR && (y <= world.sea ? id !== B.WATER : true)) {
            o.set(x, y, z, B.AIR);
            holes.push([x, y, z]);
          }
        }
        for (let y = Math.max(1, g + 1); y <= level; y++) {
          const id = o.get(x, y, z);
          if (B.isReplaceable(id)) o.set(x, y, z, y === level ? topId : under);
        }
        if (g > level) o.set(x, level, z, topId);
        touched.push([x, level, z]);
      }
    }
  }
  flood(o, holes);
  settle(o, [...touched, ...holes]);
  const cells = o.cells();
  const kept = cells.length / 4 > MAX_EDIT_CELLS ? cells.slice(0, MAX_EDIT_CELLS * 4) : cells;
  return { cells: kept, collected: collectedBy(world, kept) };
}

// Treasures an edit takes away: jewels dug out of the land and fruit or
// shells it sweeps off, which go in the basket.
function collectedBy(world, cells) {
  const out = [];
  for (let i = 0; i < cells.length; i += 4) {
    const was = world.get(cells[i], cells[i + 1], cells[i + 2]);
    if (B.block(was).collect && cells[i + 3] !== was) out.push(was);
  }
  return out;
}

export function stampOrigin(hit) {
  return buildOrigin(hit);
}

export function stampEdit(world, hit, key, facing) {
  const stamp = stampByKey(key);
  if (!stamp) return { cells: [], collected: [] };
  if (stamp.sea) return seaBridgeEdit(world, hit, facing);
  const o = new Overlay(world);
  const [ox, oy, oz] = stampOrigin(hit);
  const touched = [];
  for (const [x, y, z, id] of placeTemplate(stamp.cells, ox, oy, oz, facing)) {
    if (o.set(x, y, z, id)) touched.push([x, y, z]);
  }
  settle(o, touched);
  const cells = o.cells();
  return { cells, collected: collectedBy(world, cells) };
}

// The 🌉 Sea Bridge stamp (sea-bridges.js): planks five wide from where it
// is put down straight out the way you look, to the island's very edge, a
// step over the sea at least, with posts along both sides every third plank
// and lanterns on every ninth, and its arch at the edge, turned to face back
// along them. It builds through nothing but air, water and plants (and its
// planks join any ground they meet): with something in the way of walking
// along it, the edge too far off (LAY_MAX), or no room beside it for its
// planks at the edge, it is nothing at all, and `blocked` says why ('way',
// 'far' or 'side').
export function seaBridgeEdit(world, hit, facing) {
  const [x0, oy, z0] = stampOrigin(hit);
  const { f, r } = FACING[((facing % 4) + 4) % 4];
  const y = Math.max(oy, world.sea + 1);
  const nothing = (blocked) => ({ cells: [], collected: [], blocked });
  // How many planks long, to the edge: this one, and on to the last cell.
  const n = f[0] > 0 ? world.W - x0 : f[0] < 0 ? x0 + 1 : f[1] > 0 ? world.D - z0 : z0 + 1;
  if (n < 1 || n > LAY_MAX) return nothing('far');
  const c = f[0] ? z0 : x0;
  const side = f[0] ? world.D : world.W;
  if (c < 2 || c > side - 3 || y < 2 || y + 3 >= world.H) return nothing('side');
  const o = new Overlay(world);
  const touched = [];
  const put = (x, yy, z, id) => {
    if (B.SOLID[o.get(x, yy, z)] || !o.set(x, yy, z, id)) return;
    touched.push([x, yy, z]);
  };
  const open = (id) => !B.SOLID[id];
  for (let a = 0; a < n; a++) {
    const last = a === n - 1;
    for (let q = -2; q <= 2; q++) {
      const x = x0 + a * f[0] + q * r[0];
      const z = z0 + a * f[1] + q * r[1];
      const post = (q === -2 || q === 2) && a % 3 === 0 && !last;
      // Nothing in the way of walking along it.
      if (q >= -1 && q <= 1 && !(open(world.get(x, y + 1, z)) && open(world.get(x, y + 2, z)))) return nothing('way');
      put(x, y, z, post ? B.WOOD : B.PLANKS);
      if (post) put(x, y + 1, z, B.WOOD);
      if (post && a % 9 === 0) put(x, y + 2, z, B.LAMP);
      // (Walked through: plants in the way are trodden flat.)
      if (q >= -1 && q <= 1 && B.KIND[world.get(x, y + 1, z)] === B.K_PLANT) o.set(x, y + 1, z, B.AIR);
    }
    if (last) {
      const back = [[1, 0], [0, 1], [-1, 0], [0, -1]].findIndex(([dx, dz]) => dx === -f[0] && dz === -f[1]);
      o.set(x0 + a * f[0], y + 1, z0 + a * f[1], B.turnedTo(B.SEA_BRIDGE, back));
      touched.push([x0 + a * f[0], y + 1, z0 + a * f[1]]);
    }
  }
  settle(o, touched);
  const cells = o.cells();
  return { cells, collected: collectedBy(world, cells) };
}

// A ripe crop picked: what it gives goes in the basket (`gives` of it), and
// it grows back from a sprout, or leaves its farmland bare to plant again.
export function harvestEdit(world, hit) {
  const id = world.get(hit.x, hit.y, hit.z);
  if (!B.isRipe(id)) return { cells: [], collected: [] };
  const crop = B.cropOf(id);
  const after = crop.regrows ? B.CROP_STAGES[B.CROP_OF[id] - 1][1] : B.AIR;
  return { cells: [hit.x, hit.y, hit.z, after], collected: Array(crop.gives).fill(id) };
}

// The farmland a hit means: the farmland itself, or what it holds up (a
// crop growing in it). Returns its cell, or null.
export function soilAt(world, hit) {
  if (B.SOIL[world.get(hit.x, hit.y, hit.z)]) return [hit.x, hit.y, hit.z];
  if (B.KIND[world.get(hit.x, hit.y, hit.z)] === B.K_PLANT && B.SOIL[world.get(hit.x, hit.y - 1, hit.z)]) return [hit.x, hit.y - 1, hit.z];
  return null;
}

// The watering can tapped at farmland (or a crop in it): the farmland
// there watered, and with a bigger brush the farmland round it too — at the
// same height, or a block up or down on a slope. Returns the cells, and
// `spots`: every farmland it poured on, watered already or not.
export function waterEdit(world, hit, size = 1) {
  const at = soilAt(world, hit);
  const o = new Overlay(world);
  const spots = [];
  for (const [dx, , dz] of at ? patch(0, 1, 0, size) : []) {
    for (const dy of [0, 1, -1]) {
      const [x, y, z] = [at[0] + dx, at[1] + dy, at[2] + dz];
      const id = o.get(x, y, z);
      if (!B.SOIL[id]) continue;
      spots.push([x, y, z]);
      if (id === B.FARMLAND) o.set(x, y, z, B.WET_FARMLAND);
      break;
    }
  }
  return { cells: o.cells(), collected: [], spots };
}

// A sprout grown into its tree. Returns [] when the sprout is gone.
export function growEdit(world, x, y, z, seed) {
  const sprout = world.get(x, y, z);
  const kind = B.block(sprout).grows;
  if (!kind) return [];
  const o = new Overlay(world);
  o.set(x, y, z, B.AIR);
  for (const [cx, cy, cz, id] of placeTemplate(grownTree(kind, seed), x, y, z, 0)) {
    const here = o.get(cx, cy, cz);
    if (here === B.AIR || B.KIND[here] === B.K_PLANT || (cx === x && cy === y && cz === z)) o.set(cx, cy, cz, id);
  }
  // Fruit that ended up with no branch to hang from is dropped.
  const touched = o.order.map(([a, b, c]) => [a, b, c]);
  settle(o, touched);
  return o.cells();
}

// The same door the other way round: a bop on it (see game.js attack)
// swings its panel open, and the next bop shuts it again. Two stacked one
// above the other are one tall door (blocks.js sameDoor), however high it
// goes: every half of it swings together, to the same way round, so a bop on
// any half opens or shuts the whole door. Returns [] when nothing is there
// to swing.
export function doorEdit(world, x, y, z) {
  const id = world.get(x, y, z);
  const to = B.turnedDoor(id);
  if (!to) return [];
  const out = [x, y, z, to];
  for (const dy of [1, -1]) {
    for (let yy = y + dy; B.sameDoor(id, world.get(x, yy, z)); yy += dy) out.push(x, yy, z, to);
  }
  return out;
}

// Every cell of an edit inside the world, with a known block, and never the
// magic floor. Used by the host on everything it receives.
export function validCells(world, cells) {
  if (!Array.isArray(cells) || cells.length % 4 !== 0 || cells.length / 4 > MAX_EDIT_CELLS) return null;
  for (let i = 0; i < cells.length; i += 4) {
    const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z) || !B.isKnown(id)) return null;
    if (!world.inBounds(x, y, z) || y === 0 || id === B.MAGIC_FLOOR) return null;
    // What only the island itself puts down (the Monster Gashapon) nobody
    // else does (and Room.edit keeps anyone from changing it).
    if (B.BLOCKS[id]?.islandOnly) return null;
    // A block of micro bricks only comes of micro bricks (shared/micro.js).
    if (id === B.MICRO) return null;
  }
  return cells;
}

export function applyCells(world, cells) {
  for (let i = 0; i < cells.length; i += 4) world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
}
