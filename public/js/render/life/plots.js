// A Real Island's plots (render/life/): 16 by 16 columns each, holding what
// stands on the land there, made a few milliseconds at a time and again when
// its blocks change: what grows (plants.js) and what is built. In full near
// you, plainer further off, the smallest things not at all from afar.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { flameQuads } from '../campfire-model.js';
import { builtIn, DIR, Works } from './build.js';
import { furnitureIn, microIn } from './furniture.js';
import { glassGeometry } from './glass.js';
import { PATCH } from './ground.js';
import { itemsIn } from './items.js';
import { lavaIn } from './lava.js';
import { grows, plantsIn } from './plants.js';
import { Growth, toLeaf, toWood } from './trees.js';

const NEAR = { high: 34, medium: 22, low: 12 };
const SMALL = { high: 72, medium: 46, low: 28 };
// How far off furniture is drawn.
const ROOMS = { high: 64, medium: 46, low: 30 };

export class Plots {
  // dishes: the food on the island's dishes now, by "x,y,z" (terrain.js).
  constructor(world, ground, mats, far, atlas, quality, dishes = () => null) {
    this.atlas = atlas;
    this.dishes = dishes;
    this.world = world;
    this.ground = ground;
    this.mats = mats;
    this.far = far;
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'plots';
    this.plots = new Map();
    for (let px = 0; px * PATCH < world.W; px++) for (let pz = 0; pz * PATCH < world.D; pz++) this.plots.set(px * 1000 + pz, new Plot(this, px, pz));
  }

  get busy() {
    return this.waiting > 0;
  }

  setQuality(quality) {
    this.quality = quality;
  }

  cellsChanged(cells) {
    for (let i = 0; i < cells.length; i += 4) {
      // (A tree's crown, a fence, a row of rails: what is beside it changes.)
      const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
      const seen = new Set();
      for (const a of [-1, 1]) for (const b of [-1, 1]) seen.add(Math.floor((x + a) / PATCH) * 1000 + Math.floor((z + b) / PATCH));
      for (const k of seen) this.plots.get(k)?.stale(x, y, z, id);
    }
  }

  // What is on the dish at (x, z) changed.
  dishChanged(x, z) {
    const p = this.plots.get(Math.floor(x / PATCH) * 1000 + Math.floor(z / PATCH));
    if (p) p.old.built = true;
  }

  // Shows each plot as it should be from `eye`, and makes what is missing,
  // nearest first, for `budget` milliseconds.
  update(eye, budget) {
    const until = performance.now() + budget;
    const near = NEAR[this.quality] ?? NEAR.low;
    const small = SMALL[this.quality] ?? SMALL.low;
    const rooms = ROOMS[this.quality] ?? ROOMS.low;
    const want = [];
    for (const p of this.plots.values()) {
      const dx = Math.max(0, Math.abs(p.x - eye.x) - PATCH / 2);
      const dz = Math.max(0, Math.abs(p.z - eye.z) - PATCH / 2);
      const d = Math.hypot(dx, dz);
      p.fine = d < near + (p.fine ? 4 : 0);
      p.small = d < small;
      p.rooms = d < rooms;
      if (p.need()) want.push([d, p]);
      p.show();
    }
    want.sort((a, b) => a[0] - b[0]);
    this.waiting = want.length;
    for (const [, p] of want) {
      p.make();
      p.show();
      this.waiting--;
      if (performance.now() > until) break;
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const p of this.plots.values()) p.dispose();
  }
}

class Plot {
  constructor(owner, px, pz) {
    this.owner = owner;
    const { W, D } = owner.world;
    this.area = [px * PATCH, pz * PATCH, Math.min(W, (px + 1) * PATCH), Math.min(D, (pz + 1) * PATCH)];
    this.x = (px + 0.5) * PATCH;
    this.z = (pz + 0.5) * PATCH;
    // What has been made of it: what is built, and what grows, far and near.
    this.made = { built: null, far: null, near: null };
    this.old = { built: true, far: true, near: true };
    // Where something grows.
    this.green = new Set();
  }

  // The block at (x, y, z) is another now.
  stale(x, y, z, id) {
    this.old.built = true;
    if (this.old.far) return;
    if (!grows(id)) {
      let near = false;
      const { D, H } = this.owner.world;
      for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) for (let k = -2; k <= 2; k++) near ||= this.green.has(((x + a) * D + z + b) * H + y + k);
      if (!near) return;
    }
    this.old.far = this.old.near = true;
  }

  need() {
    return this.old.built || this.old.far || (this.fine && this.old.near && !this.empty);
  }

  make() {
    if (this.old.built) this.build();
    // (Far off, then near: something to see at once.)
    else if (this.old.far && !(this.fine && this.made.far && this.old.near)) this.grow('far');
    else if (this.fine && this.old.near && !this.empty) this.grow('near');
    else this.grow('far');
  }

  put(made, geometry, material, { depth = null, far = false, name = '', shadow = true, small = false, room = false, order = 0 } = {}) {
    if (!geometry) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorldNeedsUpdate = true;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    if (depth) mesh.customDepthMaterial = depth;
    mesh.name = name;
    mesh.visible = false;
    mesh.renderOrder = order;
    mesh.userData.small = small;
    mesh.userData.room = room;
    this.owner.group.add(mesh);
    made.meshes.push(mesh);
    if (far) this.owner.far.add(mesh, depth ? { material: depth } : {});
  }

  build() {
    this.old.built = false;
    const { atlas, ground, mats, world } = this.owner;
    const had = this.made.built;
    const made = { meshes: [] };
    const { panes, prints, w } = builtIn(world, ...this.area);
    microIn(w, world, ...this.area);
    w.wood.sway = null;
    this.put(made, toWood(w.wood), mats.block, { name: 'built', far: true });
    this.put(made, glassGeometry(panes), mats.glass, { name: 'glass', shadow: false, order: 1 });
    this.put(made, printed(prints, atlas), mats.print, { name: 'prints', far: true });
    this.put(made, lavaIn(world, ...this.area), mats.lava, { name: 'lava', shadow: false });
    const inside = new Growth();
    const fires = [];
    furnitureIn(inside, world, ...this.area, fires);
    itemsIn(inside, world, ground, ...this.area, this.owner.dishes());
    inside.wood.sway = null;
    this.put(made, toWood(inside.wood), mats.block, { name: 'furniture', far: true, room: true });
    this.put(made, toLeaf(inside.leaf), mats.leaf, { name: 'house plants', depth: mats.leafDepth, room: true });
    this.put(made, burning(fires), mats.flame, { name: 'fires', shadow: false, room: true, order: 4 });
    this.made.built = made;
    if (had) this.drop(had);
  }

  grow(which) {
    this.old[which] = false;
    const { ground, mats, world } = this.owner;
    const had = this.made[which];
    const parts = plantsIn(world, ground, ...this.area, which === 'near', which === 'far' ? this.green : null);
    const made = { meshes: [] };
    for (const size of ['big', 'small']) {
      const g = parts[size].geometry();
      for (const part of ['wood', 'leaf']) this.put(made, g[part], mats[part], { depth: mats[`${part}Depth`], name: `plants ${size}`, small: size === 'small', shadow: which === 'near' || size === 'big', far: which === 'far' && size === 'big' });
    }
    this.made[which] = made;
    if (which === 'far') this.empty = !made.meshes.length;
    if (had) this.drop(had);
    if (this.empty && this.made.near) {
      this.drop(this.made.near);
      this.made.near = null;
    }
  }

  show() {
    const { built, far, near } = this.made;
    for (const m of built?.meshes ?? []) m.visible = !m.userData.room || this.rooms;
    const fine = this.fine && near;
    for (const m of near?.meshes ?? []) m.visible = Boolean(fine);
    for (const m of far?.meshes ?? []) m.visible = !fine && (!m.userData.small || this.small);
    // (What is near no more is made again when it is next.)
    if (!this.fine && near) {
      this.drop(near);
      this.made.near = null;
      this.old.near = true;
    }
  }

  drop(made) {
    for (const m of made.meshes) {
      this.owner.far.remove(m);
      this.owner.group.remove(m);
      m.geometry.dispose();
    }
  }

  dispose() {
    for (const k of ['built', 'far', 'near']) if (this.made[k]) this.drop(this.made[k]);
  }
}

// The flames in fireplaces ([x, y, z, how tall] each: their roots).
function burning(fires) {
  if (!fires.length) return null;
  const list = [];
  for (const [x, y, z, tall] of fires) {
    for (const [i, [dx, w, h]] of [[0, 0.95, 1], [-0.3, 0.7, 0.72], [0.32, 0.72, 0.66], [0.1, 0.6, 0.85]].entries()) list.push([x + dx * tall, y, z + (i % 2 ? 0.03 : -0.02), w * tall, h * tall, (x * 0.37 + z * 0.71 + i * 0.29) % 1]);
  }
  const g = flameQuads(list);
  const box = new THREE.Box3();
  for (const [x, y, z, tall] of fires) for (const s of [-1, 1]) box.expandByPoint(at3.set(x + s * tall, y + (s > 0 ? tall : 0), z + s * tall));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return g;
}
const at3 = new THREE.Vector3();

// Faces with pictures on them (build.js), as a geometry for glass.js's print.
const at = new Works();
function printed(list, atlas) {
  if (!list.length || !atlas) return null;
  const [pos, nor, uv, tint, idx] = [[], [], [], [], []];
  for (let i = 0; i < list.length; i += 5) {
    const [x, y, z, d, id] = list.slice(i, i + 5);
    const v = pos.length / 3;
    const layer = atlas.faceLayer[id * 3 + (d === 2 ? 0 : d === 3 ? 2 : 1)];
    // (Seen from in front of it, its picture the right way round.)
    const mirror = d === 0 || d === 5;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(...at.spot(x, y, z, d, a, b, 0));
      nor.push(...DIR[d]);
      uv.push(mirror ? 1 - a : a, d >> 1 === 1 ? b : 1 - b, layer);
      tint.push(atlas.tint[id * 3], atlas.tint[id * 3 + 1], atlas.tint[id * 3 + 2], B.EMIT[id] ? 90 : 0);
    }
    if ((d >> 1 === 2) === !(d & 1)) idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    else idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPrint', new THREE.Float32BufferAttribute(uv, 3));
  g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(tint), 4, true));
  g.setIndex(idx);
  return g;
}
