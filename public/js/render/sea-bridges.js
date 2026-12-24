// The island's sea bridges past its edge (shared/sea-bridges.js), drawn:
// each one's planks on out over the sea to the middle, where the far
// island's own half meets them (if it has one back), and on to that
// island, out there across the sea.
//
// The far island is its own blocks where they are known (far.js: one of
// your islands as saved, or anyone's as it is now), turned and set down
// where it goes (placeFar); where they are not, as it looked when anyone
// last came over from it (its look: farIsland).
//
// All of it is blocks, as the island's own: each part a little world of
// its own, drawn by a Terrain sharing the island's materials (so lit and
// fogged as it is). A far island is drawn a few chunks a frame, not all at
// once. Walking over onto it (renderer.js crossOver), its drawing is taken
// to be the island's (takeFar), and the island you left, as drawn, kept to
// be seen across the sea behind you (keep).
import * as THREE from '../../vendor/three.module.js';
import { LightMap } from '../shared/light.js';
import { farIsland, placeFar, readLook, spanOf } from '../shared/sea-bridges.js';
import { World } from '../shared/world.js';
import { Terrain } from './terrain.js';

// A part of the bridge's blocks as a world of its own ({ cells, x0, y0,
// z0, W, H, D }: sea-bridges.js spanOf, farIsland), drawn by a Terrain
// sharing `main`'s materials, set down where it goes. Its chunks are left
// to draw (update).
function blocksOf(main, parent, box, theme) {
  const world = new World({ W: box.W, H: box.H, D: box.D, sea: main.real?.across ? main.world.sea - box.y0 : -1, theme });
  if (box.fill) box.fill(world);
  else {
    for (let x = 0; x < box.W; x++) {
      for (let z = 0; z < box.D; z++) {
        for (let y = 0; y < box.H; y++) {
          const id = box.cells(x, y, z);
          if (id) world.blocks[world.index(x, y, z)] = id;
        }
      }
    }
  }
  const t = new Terrain(parent, main.atlas, { share: main });
  t.world = world;
  t.light = new LightMap(world);
  t.light.computeAll();
  dirtyAll(t);
  t.group.position.set(box.x0, box.y0, box.z0);
  return asThere(main, t);
}

// On a Real Island, drawn as that is (life/across.js).
function asThere(main, t) {
  if (main.real?.across) t.real = main.real.across(t.world, t.light, t.group);
  return t;
}

function dirtyAll(t) {
  for (let cx = 0; cx < t.world.chunksX; cx++) for (let cz = 0; cz < t.world.chunksZ; cz++) t.dirty.add(`${cx},${cz}`);
}

// A Terrain drawing a far island's own world (far.js), set down where
// `place` puts it (placeFar), its light worked out first.
function realOf(main, parent, world, place) {
  const t = new Terrain(parent, main.atlas, { share: main });
  t.world = world;
  t.light = new LightMap(world);
  t.light.computeAll();
  dirtyAll(t);
  setPlace(t, place);
  return asThere(main, t);
}

// Where an island across the sea lies, set down by `place` (placeFar):
// [x0, z0, x1, z1] in this island's cells.
function footprint(place, world) {
  const a = place.toHome(0, 0, 0);
  const b = place.toHome(world.W, 0, world.D);
  return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)];
}

function setPlace(t, place) {
  t.group.position.set(place.position.x, place.position.y, place.position.z);
  t.group.rotation.set(0, place.rotation, 0);
  t.place = place;
}

export class SeaBridges {
  constructor(scene, terrain) {
    this.main = terrain;
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'sea-bridges';
    scene.add(this.group);
    // Each bridge's planks, by what they are (spanKey): { span }.
    this.spans = new Map();
    // Each far island drawn, by what it is (farKey): { far, code, world }.
    this.fars = new Map();
    // The island you walked over from, as it was drawn (keep), waiting to
    // be seen across the sea from the island you are on now.
    this.kept = null;
    this.queue = [];
  }

  // The island's sea bridges now (`lanes`, sea-bridges.js lanesOf with what
  // far.js knows on them, on `world`, the island with code `here`), and
  // what is known of the islands they lead to (`fars`: by code, far.js's,
  // with a world): those not drawn yet are, and those gone go.
  set(world, lanes, here = '', fars = new Map()) {
    const spans = new Set();
    const farKeys = new Set();
    for (const lane of lanes) {
      const far = fars.get(lane.to.code);
      const real = far?.world ? placeFar(lane, world, far.world, far.lanes, here) : null;
      const look = !real && lane.look ? readLook(lane.look) : null;
      const shown = look ? farIsland(look, lane, world, here) : null;
      // The far half's floor where it starts, here: its arch's.
      const half = real?.back ? { y: real.back.y + real.dy } : shown?.back ? { y: shown.arrive } : null;
      const sk = `${world.W}x${world.D}|${lane.x},${lane.y},${lane.z}|${lane.meet}|${lane.shut ? 1 : 0}|${half?.y ?? '-'}`;
      spans.add(sk);
      if (!this.spans.has(sk)) {
        const span = blocksOf(this.main, this.group, spanOf(lane, world, half), world.theme);
        span.buildAll();
        this.spans.set(sk, { span });
      }
      if (real) {
        const fk = `real|${lane.to.code}|${far.version}|${real.k}|${real.position.x},${real.position.y},${real.position.z}`;
        farKeys.add(fk);
        const part = this.fars.get(fk);
        if (part) continue;
        // The island you just walked over from, as it was drawn.
        const kept = this.kept?.world === far.world ? this.kept : null;
        if (kept) {
          this.kept = null;
          setPlace(kept, real);
          this.fars.set(fk, { far: kept, code: lane.to.code, world: far.world });
          continue;
        }
        const entry = { far: null, code: lane.to.code, world: far.world };
        this.fars.set(fk, entry);
        this.queue.push(() => !entry.gone && (entry.far = realOf(this.main, this.group, far.world, real)));
      } else if (shown) {
        const fk = `look|${lane.x},${lane.y},${lane.z}|${lane.to.code}|${lane.to.theme}|${lane.look}`;
        farKeys.add(fk);
        if (this.fars.has(fk)) continue;
        const entry = { far: null, code: lane.to.code, world: null };
        this.fars.set(fk, entry);
        this.queue.push(() => !entry.gone && (entry.far = blocksOf(this.main, this.group, shown, lane.to.theme)));
      }
    }
    for (const [key, part] of this.spans) {
      if (spans.has(key)) continue;
      part.span.dispose();
      this.spans.delete(key);
    }
    for (const [key, entry] of this.fars) {
      if (farKeys.has(key)) continue;
      this.dropFar(entry);
      this.fars.delete(key);
    }
    // (The island you left, not seen from here after all.)
    this.kept?.dispose();
    this.kept = null;
  }

  dropFar(entry) {
    entry.gone = true;
    entry.far?.dispose();
  }

  // Blocks of the far island with code `code` changed: drawn again there.
  cells(code, world, cells) {
    for (const entry of this.fars.values()) if (entry.code === code && entry.world === world) entry.far?.cellsChanged(cells);
  }

  // The drawing of the far island whose world is `world`, taken away (to
  // be the island's own: renderer.js crossOver), or null if it has none.
  takeFar(world) {
    for (const [key, entry] of this.fars) {
      if (entry.world !== world || !entry.far) continue;
      this.fars.delete(key);
      entry.gone = true;
      return entry.far;
    }
    return null;
  }

  // The island you walked over from, as drawn (a Terrain of its own), to
  // be seen across the sea from the one you are on now (set).
  keep(terrain) {
    this.kept?.dispose();
    this.kept = terrain;
  }

  clear() {
    for (const part of this.spans.values()) part.span.dispose();
    this.spans.clear();
    for (const entry of this.fars.values()) this.dropFar(entry);
    this.fars.clear();
    this.queue.length = 0;
    // (Kept until the island you came to says where its bridges go.)
  }

  // Each frame: a far island waiting to be drawn is set up, then drawn a
  // few chunks at a time, nearest first; and parts lost in the fog are not
  // drawn at all.
  // (camera: where from, and shadows, how far out the near ones reach, for
  // what is drawn as the real thing: life/across.js.)
  frame(eye, fogFar, { dt = 0, camera = null, shadows = 0 } = {}) {
    if (this.queue.length) this.queue.shift()();
    if (this.main.real?.across) for (const t of [...this.spans.values()].map((p) => p.span).concat([...this.fars.values()].map((e) => e.far))) t?.real?.frame(dt, camera, 3, shadows);
    for (const part of this.spans.values()) {
      const pos = part.span.group.position;
      part.span.update({ x: eye.x - pos.x, z: eye.z - pos.z }, 3);
      part.span.updateVisibility(eye, fogFar);
    }
    // (Each island across the sea, all drawn, its own sea round it: the
    // open sea here leaves it out.)
    const holes = [];
    for (const entry of this.fars.values()) {
      const t = entry.far;
      if (!t) continue;
      const pos = t.group.position;
      const at = t.place ? t.place.fromHome(eye.x, eye.y, eye.z) : { x: eye.x - pos.x, z: eye.z - pos.z };
      t.update(at, 3);
      t.updateVisibility(eye, fogFar);
      if (t.place && !t.dirty.size) holes.push(footprint(t.place, t.world));
    }
    if (this.kept) this.kept.updateVisibility(eye, fogFar);
    if (this.main.world) this.main.setSeaHoles(holes);
  }

  dispose() {
    this.clear();
    this.kept?.dispose();
    this.kept = null;
    this.group.removeFromParent();
  }
}
