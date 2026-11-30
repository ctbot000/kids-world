// An island of the Lost Kingdom as drawn (render/vista/): everything that
// is not someone or something moving about — the ground's skin over the
// blocks (the same as the Wild Isle's, real-ground.js RealGround, painted
// as ground.js says), the sea bed falling away beyond the map, the sea, its
// ponds, streams, falls and lava (water.js), the sky (sky.js), the trees,
// grass and smaller plants (plants.js), and what is built or lies about
// (build.js) — in the island's own look (themes.js).
import * as THREE from '../../../vendor/three.webgpu.js';
import * as B from '../../shared/blocks.js';
import { RealGround } from '../real-ground.js';
import { seabed } from '../real.js';
import { groundMaterial } from './ground.js';
import { plantUniforms, VistaGrass, VistaSmallPlants, VistaTrees } from './plants.js';
import { VistaSky } from './sky.js';
import { barkTexture, groundPatterns, leafAtlas, stoneTexture } from './textures.js';
import { vistaLook } from './themes.js';
import { VistaBuild } from './build.js';
import { VistaWater } from './water.js';

// How thick the grass grows near you, and how far out, by picture quality.
export function grassFor(quality) {
  if (quality === 'high') return { density: 9, reach: 36 };
  if (quality === 'medium') return { density: 6, reach: 26 };
  return { density: 3.5, reach: 17 };
}

// The pictures every island of the kingdom is painted with, made once.
let shared = null;
function textures() {
  shared ??= { ground: groundPatterns(), bark: barkTexture(), stone: stoneTexture(), leaves: leafAtlas() };
  return shared;
}

export class VistaWorld {
  constructor(world, light, quality = 'high') {
    this.world = world;
    this.look = vistaLook(world.theme);
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'vista';
    const tex = textures();
    // Where every tree stands (its foot), for the forest floor under it.
    const feet = [];
    for (let x = 0; x < world.W; x++) {
      for (let z = 0; z < world.D; z++) {
        for (let y = world.H - 1; y > 0; y--) {
          if (B.isTreeFoot(world.get(x, y, z))) feet.push([x, y, z]);
        }
      }
    }
    this.ground = new RealGround(world, light, feet);
    this.groundMaterial = groundMaterial(this.look, tex.ground);
    this.groundMaterial.userData.vista.sea.value = world.sea + 1;
    this.groundMesh = new THREE.Mesh(this.ground.geometry, this.groundMaterial);
    this.groundMesh.name = 'vista ground';
    this.groundMesh.receiveShadow = true;
    this.groundMesh.castShadow = true;
    this.groundMesh.matrixAutoUpdate = false;
    this.skirt = new THREE.Mesh(seabed(this.ground, world), this.groundMaterial);
    this.skirt.receiveShadow = true;
    this.skirt.matrixAutoUpdate = false;
    this.group.add(this.groundMesh, this.skirt);
    this.plantU = plantUniforms();
    this.plantU.frost.value = this.look.frost ?? 0;
    this.sky = new VistaSky(this.look);
    this.group.add(this.sky.mesh);
    this.water = new VistaWater(world, this.ground.cols, this.lavaTops(), this.look);
    this.group.add(this.water.group);
    this.trees = new VistaTrees(world, this.ground, feet, this.look, { bark: tex.bark, leaves: tex.leaves }, this.plantU);
    this.group.add(this.trees.group);
    this.small = new VistaSmallPlants(world, this.ground, { leaves: tex.leaves }, this.plantU);
    this.group.add(this.small.group);
    this.makeGrass(quality);
    this.build = new VistaBuild(world, this.ground, this.look, { stone: tex.stone, bark: tex.bark }, this.plantU);
    this.group.add(this.build.group);
  }

  makeGrass(quality) {
    if (this.grass) {
      this.group.remove(this.grass.group);
      this.grass.dispose();
    }
    const { density, reach } = grassFor(quality);
    this.grassReach = reach;
    this.plantU.reach.value = reach;
    this.grass = new VistaGrass(this.world, this.ground, this.look, this.plantU, { density, reach });
    this.group.add(this.grass.group);
  }

  // Each column's top of lava (0 for none), as groundColumns has its water.
  lavaTops() {
    const { W, D, H } = this.world;
    const tops = new Int16Array(W * D);
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        for (let y = H - 2; y > 0; y--) {
          const id = this.world.get(x, y, z);
          if (id === B.LAVA) {
            tops[x * D + z] = y + 1;
            break;
          }
          if (B.SOLID[id]) break;
        }
      }
    }
    return tops;
  }

  // Each frame: the sky and the light by the time of day (env from sky.js
  // environment) and the weather; the wind; the grass round the camera.
  frame(dt, env, weather, camera) {
    this.sky.update(env, weather, camera);
    const u = this.plantU;
    u.gust.value = weather === 'clear' || weather === 'rainbow' ? 0.55 : weather === 'cloudy' ? 0.8 : 1.15;
    u.sunDir.value.copy(env.sunDir);
    u.sunColor.value.copy(env.sun).multiplyScalar(Math.max(0, env.sunDir.y) > 0 ? env.day : 0);
    this.grass.update(camera, this.grassReach);
    const night = Math.max(0, 1 - env.day * 1.3);
    this.groundMaterial.userData.vista.night.value = night;
    this.water.update(env.day, weather);
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    this.makeGrass(quality);
  }

  // Blocks changed (a gate opened, a camp freed): what of it shows.
  cellsChanged(cells) {
    this.ground.repaint(cells);
    let plants = false;
    for (let i = 0; i < cells.length; i += 4) {
      if (B.KIND[cells[i + 3]] === B.K_PLANT || B.KIND[this.world.get(cells[i], cells[i + 1], cells[i + 2])] === B.K_PLANT || cells[i + 3] === B.BRAMBLE) plants = true;
    }
    this.build.build();
    if (plants || cells.length > 40) this.small.rebuild();
  }

  // How far up or down to draw what stands at (x, y, z), so it stands on
  // the ground as drawn.
  lift(x, y, z, radius) {
    return this.ground.lift(x, y, z, radius);
  }

  dispose() {
    this.group.removeFromParent();
    this.build.dispose();
    this.trees.dispose();
    this.small.dispose();
    this.grass.dispose();
    this.ground.dispose();
    this.skirt.geometry.dispose();
    this.groundMaterial.dispose();
    this.water.dispose();
    this.sky.dispose();
  }
}
