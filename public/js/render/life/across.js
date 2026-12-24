// What lies across the sea from a Real Island (render/sea-bridges.js): the
// planks of a sea bridge out past the island's edge, and the island it leads
// to, of whatever kind that is, drawn as this one is: of the same stuffs,
// under the same sky, in the same sea. It is lit by its own lamps and shaded
// by its own trees, so it has materials of its own, which go by pictures of
// its own light (light.js) and are the same in all else.
import * as THREE from '../../../vendor/three.module.js';
import { CHUNK } from '../../shared/world.js';
import { Land, NATURAL } from './ground.js';
import { FarShadow, LightVolume, noShade } from './light.js';
import { Plots } from './plots.js';
import { Trees, treesOf } from './trees.js';
import { Pools } from './water.js';

// How big the map of its far shadows is.
const SHADE = { high: 2048, medium: 1024, low: 1024 };
// (What has no land has no far shadows either.)
const nowhere = { add() {}, remove() {} };

export class Across {
  // life: the island it is seen from (index.js); world, light: its own blocks
  // and their LightMap; at: the object all of it goes in, where it is.
  constructor(life, world, light, at) {
    this.life = life;
    this.across = true;
    this.world = world;
    this.light = light;
    life.others.add(this);
    this.group = new THREE.Group();
    this.group.name = 'across the sea';
    at.add(this.group);
    this.group.updateWorldMatrix(true, false);
    this.place = this.group.matrixWorld.clone();
    this.back = this.place.clone().invert();
    // (The camera, where it is among the cells of this island.)
    this.eye = new THREE.PerspectiveCamera();
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
    const there = (this.there = {
      uLightVol: { value: null },
      uVolSize: { value: new THREE.Vector3(1, 1, 1) },
      uVolMat: { value: new THREE.Matrix4() },
      tFar: { value: noShade },
      uFarMat: { value: new THREE.Matrix4() },
      uFarOn: { value: 0 },
      uGuest: { value: new THREE.Vector4() },
    });
    const to = { to: there, place: this.place };
    this.volume = new LightVolume(life.gl, world, light, NATURAL, to);
    const own = (m) => Object.assign(m, { userData: { ...m.userData, there } });
    this.mats = life.makeMaterials();
    for (const m of Object.values(this.mats)) own(m);
    this.quality = life.quality;
    this.isLand = world.blocks.some((id) => NATURAL[id]);
    this.far = this.isLand ? new FarShadow(life.gl, world, SHADE[this.quality] ?? SHADE.low, to) : nowhere;
    this.makeGround = () => own(life.makeGround(world.sea + this.place.elements[13]));
    const trees = treesOf(world);
    this.feet = trees.feet;
    this.land = new Land(world, trees.litter, this.makeGround(), this.far, this.group);
    this.surfaces = life.surfaces;
    if (!this.isLand) this.land.ground.dirty.clear();
    this.plots = new Plots(world, this.land.ground, this.mats, this.far, life.atlas, this.quality);
    this.trees = new Trees(world, this.land.ground, this.mats, this.far, this.quality);
    this.group.add(this.plots.group, this.trees.group);
  }

  // Each frame, after the island's own (index.js frame): what is waiting to
  // be made is, a little at a time, and all of it shown as finely as it is
  // near. shadows: how far out the near ones reach.
  frame(dt, camera, budget = 3, shadows = 0) {
    const { eye, land, life } = this;
    eye.matrixWorld.multiplyMatrices(this.back, camera.matrixWorld);
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.position.setFromMatrixPosition(eye.matrixWorld);
    this.mats.flame.uniforms.uTime.value = life.time;
    if (this.quality !== life.quality) this.setQuality(life.quality);
    if (this.isLand) {
      land.update(eye.position, budget);
      land.detail(eye.position, life.fine);
      // (Once there is land for them to stand on.)
      if (land.ground.dirty.size) return;
      if (!this.pools) {
        this.pools = new Pools(this.world, land.ground, life.water, this.place);
        this.trees.plant(this.feet);
      }
      this.pools.keepUp();
      this.trees.update(eye, shadows, budget);
      this.far.update(dt, life.sunWay);
    }
    // (A bridge all at once: it is walked on.)
    this.plots.update(eye.position, this.isLand ? budget : Infinity);
  }

  get busy() {
    return this.land.ground.dirty.size > 0 || this.plots.busy || (this.isLand && (!this.pools || this.trees.busy));
  }

  setQuality(quality) {
    this.quality = quality;
    if (this.isLand) this.far.setSize(SHADE[quality] ?? SHADE.low);
    this.trees.setQuality(quality);
    this.plots.setQuality(quality);
    if (this.surfaces !== this.life.surfaces) {
      this.surfaces = this.life.surfaces;
      this.land.material = this.makeGround();
    }
  }

  // What Terrain asks of what draws its island (terrain.js `real`): blocks
  // changed, the light did, and models for its furniture.
  cellsChanged(cells) {
    if (!cells.length) return;
    const { feet, litter } = treesOf(this.world);
    this.land.ground.litter = litter;
    this.land.ground.cellsChanged(cells);
    this.pools?.cellsChanged(cells);
    this.plots.cellsChanged(cells);
    if (String(feet) === String(this.feet)) return;
    this.feet = feet;
    if (this.pools) this.trees.plant(feet);
  }

  lightChanged(keys) {
    this.volume.update(keys, CHUNK);
  }

  dress(kind, materials) {
    return this.life.dress(kind, materials);
  }

  finishModel(model) {
    this.life.finishModel(model);
  }

  // How lit by lamps it is at a point of the world.
  lampAt(p) {
    const { x, y, z } = tmpV.copy(p).applyMatrix4(this.back).floor();
    return this.light.lampAt(x, y, z);
  }

  lift(x, y, z, radius) {
    return this.land.ground.lift(x, y, z, radius);
  }

  dispose() {
    this.life.others.delete(this);
    this.group.removeFromParent();
    this.pools?.dispose();
    this.trees.dispose();
    this.plots.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    this.land.dispose();
    this.volume.dispose();
    this.far.dispose?.();
  }
}

const tmpV = new THREE.Vector3();
