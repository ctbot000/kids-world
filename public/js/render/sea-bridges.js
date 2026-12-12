// The island's sea bridges past its edge (shared/sea-bridges.js), drawn:
// each one's planks on out over the sea, to the island it leads to, seen
// far off at its end as its look shows it (farIsland), and a bank of sea
// mist on the middle of the bridge, where you cross over. A bridge to an
// island whose look is not known yet goes into a bigger bank of mist
// instead, a little past the middle.
//
// All of it is blocks, as the island's own: each part a little world of
// its own, drawn by a Terrain sharing the island's materials (so lit and
// fogged as it is), set down past the island's edge. The far islands are
// drawn a few chunks a frame, not all at once.
import * as THREE from '../../vendor/three.module.js';
import { LightMap } from '../shared/light.js';
import { farIsland, GAP, laneSpot, readLook, SPAN, spanOf } from '../shared/sea-bridges.js';
import { World } from '../shared/world.js';
import { Terrain } from './terrain.js';

// A soft round puff, for the mist.
let puff = null;
function puffTexture() {
  if (puff) return puff;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  puff = new THREE.CanvasTexture(c);
  puff.colorSpace = THREE.SRGBColorSpace;
  return puff;
}

// The same little run of numbers for the same bridge every time.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
}

// A part of the bridge's blocks as a world of its own ({ cells, x0, y0,
// z0, W, H, D }: sea-bridges.js spanOf, farIsland), drawn by a Terrain
// sharing `main`'s materials, set down where it goes. Its chunks are left
// to draw (update).
function blocksOf(main, parent, box, theme) {
  const world = new World({ W: box.W, H: box.H, D: box.D, sea: -1, theme });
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
  for (let cx = 0; cx < world.chunksX; cx++) for (let cz = 0; cz < world.chunksZ; cz++) t.dirty.add(`${cx},${cz}`);
  t.group.position.set(box.x0, box.y0, box.z0);
  return t;
}

export class SeaBridges {
  constructor(scene, terrain) {
    this.main = terrain;
    this.group = new THREE.Group();
    this.group.name = 'sea-bridges';
    scene.add(this.group);
    // Each bridge drawn, by what it is (keyOf): { span, far, mist, ... }.
    this.parts = new Map();
    this.queue = [];
    this.material = new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0.6, fog: false });
  }

  // The island's sea bridges now (`lanes`, sea-bridges.js lanesOf, on
  // `world`, the island with code `here`): those not drawn yet are, and
  // those gone go.
  set(world, lanes, here = '') {
    const keep = new Set();
    for (const lane of lanes) {
      const key = `${world.W}x${world.D}|${lane.x},${lane.y},${lane.z}|${lane.to.code}|${lane.to.theme}|${lane.look}`;
      keep.add(key);
      if (this.parts.has(key)) continue;
      this.parts.set(key, this.build(world, lane, here));
    }
    for (const [key, part] of this.parts) {
      if (keep.has(key)) continue;
      this.drop(part);
      this.parts.delete(key);
    }
  }

  clear() {
    for (const part of this.parts.values()) this.drop(part);
    this.parts.clear();
  }

  drop(part) {
    part.span?.dispose();
    part.far?.dispose();
    this.group.remove(part.mist);
    part.gone = true;
  }

  // One bridge: its planks out to where the far island is (or into the
  // mist), the mist on its middle and the far island itself, which waits
  // its turn to be drawn (frame).
  build(world, lane, here) {
    const look = lane.look ? readLook(lane.look) : null;
    const far = look ? farIsland(look, lane, world, here) : null;
    const length = far ? GAP : SPAN + 7;
    const part = { span: blocksOf(this.main, this.group, spanOf(lane, world, far?.arrive ?? lane.y, length), world.theme), far: null, mist: new THREE.Group(), puffs: [] };
    part.span.buildAll();
    const r = rng(lane.x * 73856093 + lane.z * 19349663 + lane.y);
    // The mist: puffs about the middle (and, into the unknown, a big bank
    // further on that hides where the planks end).
    const banks = far ? [[SPAN, 1]] : [[SPAN, 1], [SPAN + 6, 1.7]];
    for (const [along, big] of banks) {
      const at = laneSpot(lane, world, along);
      for (let i = 0; i < Math.round(12 * big); i++) {
        const s = new THREE.Sprite(this.material);
        const side = (r() - 0.5) * 7 * big;
        const fwd = (r() - 0.5) * 5 * big;
        const x = at.x + (lane.ox ? fwd * lane.ox : side);
        const z = at.z + (lane.oz ? fwd * lane.oz : side);
        const y = lane.y + 0.6 + r() * 3.2 * big;
        const size = (3.5 + r() * 4) * big;
        s.position.set(x, y, z);
        s.scale.set(size, size * 0.7, 1);
        s.renderOrder = 5;
        part.puffs.push({ s, x, y, z, size, phase: r() * Math.PI * 2 });
        part.mist.add(s);
      }
    }
    this.group.add(part.mist);
    if (far) this.queue.push(() => !part.gone && (part.far = blocksOf(this.main, this.group, far, lane.to.theme)));
    return part;
  }

  // Each frame: the mist drifts, as light as the day; a far island waiting
  // to be drawn is set up, then drawn a few chunks at a time; and parts lost
  // in the fog are not drawn at all.
  frame(time, env, eye, fogFar) {
    if (this.queue.length) this.queue.shift()();
    const day = Math.max(0.25, Math.min(1, env.daylight ?? 1));
    this.material.color.copy(env.fog ?? new THREE.Color(1, 1, 1)).lerp(new THREE.Color(1, 1, 1), 0.5).multiplyScalar(day);
    for (const part of this.parts.values()) {
      for (const p of part.puffs) {
        const w = Math.sin(time * 0.35 + p.phase);
        p.s.position.set(p.x + w * 0.6, p.y + Math.sin(time * 0.5 + p.phase * 2) * 0.3, p.z + Math.cos(time * 0.3 + p.phase) * 0.6);
        const k = 1 + w * 0.08;
        p.s.scale.set(p.size * k, p.size * 0.7 * k, 1);
      }
      for (const t of [part.span, part.far]) {
        if (!t) continue;
        const pos = t.group.position;
        t.update({ x: eye.x - pos.x, z: eye.z - pos.z }, 3);
        t.updateVisibility(eye, fogFar);
      }
    }
  }

  dispose() {
    this.clear();
    this.material.dispose();
    this.group.removeFromParent();
  }
}
