// A Real Island (shared/realland.js) drawn as the real thing: the land as one
// smooth skin of grass, sand and rock (ground.js), a real sky with real
// clouds (atmosphere.js) and its light on everything (light.js), the sea
// (water.js), trees, grass and flowers (trees.js, plants.js, grass.js), and
// whatever is built on it in real brick, wood, glass and cloth (build.js,
// furniture.js, items.js). Everything is made here, by formulas and noise:
// no photographs, no models from elsewhere.
//
// Underneath, it is still blocks: what everyone walks on and builds with, on
// this island as on any other. This draws over them, in place of the toy
// blocks (render/terrain.js), and keeps up as they change.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { isSnowland, Snow } from '../../shared/snow/index.js';
import { LIGHT_REACH } from '../../shared/light.js';
import { CHUNK, lifelike } from '../../shared/world.js';
import { flameMaterial } from '../campfire-model.js';
import { flameReal } from '../fire.js';
import { setStudio, studioLight, toyFinish } from '../toon.js';
import { setUnlit } from '../unlit.js';
import { Across } from './across.js';
import { Atmosphere, skyBrushes } from './atmosphere.js';
import { dress, grainModel, toyPatch } from './finish.js';
import { glassMaterial, printMaterial } from './glass.js';
import { Grass } from './grass.js';
import { groundMaterial, Land, NATURAL, sunkDepth } from './ground.js';
import { lavaMaterial } from './lava.js';
import { leafMaterial, leafPictures, SWAY, swayDepth } from './leaves.js';
import { FarShadow, life, LightVolume } from './light.js';
import { GLOW, glow, matterMaterial, matterPictures } from './matter.js';
import { paintAll, putOff, rehearse } from './paint.js';
import { standing } from './photo.js';
import { Plots } from './plots.js';
import { SnowView } from './snow/index.js';
import { snowPictures } from './snow/matter.js';
import { groundSurfaces, noisePictures } from './textures.js';
import { Trees, treesOf } from './trees.js';
import { mirrorBrush, Water, waveBrush } from './water.js';

export const isLife = lifelike;

// What each picture quality can afford: how fine the surfaces are painted,
// how big the far shadows' map is, and how far off the land is drawn plain.
const LEVELS = {
  high: { ground: 1024, matter: 512, leaves: 512, far: 2048, fine: 80 },
  medium: { ground: 512, matter: 256, leaves: 256, far: 1024, fine: 48 },
  low: { ground: 512, matter: 256, leaves: 256, far: 1024, fine: 24 },
};

const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// The pictures of a set (matter.js, leaves.js), painted once and kept for the
// next island.
const painted = new Map();
function pictures(gl, name, size, make) {
  const had = painted.get(name);
  if (had?.size === size && had.gl === gl) return had;
  had?.dispose();
  const set = Object.assign(make(gl, size), { gl });
  painted.set(name, set);
  return set;
}
// What real things are made of, for what is drawn as real where there is no
// Real Island (../sticks/stage.js): what every toy's shader gets besides
// (toyFinish), its pictures painted now if they have not been; and free, for
// when it is over.
export function realFinish(gl, quality) {
  const set = pictures(gl, 'matter', (LEVELS[quality] ?? LEVELS.low).matter, matterPictures);
  return {
    finish: { patch: toyPatch(set), key: 'life' },
    free() {
      if (painted.get('matter') === set) painted.delete('matter');
      set.dispose();
    },
  };
}
const practised = new WeakSet();
// How bright what only has a colour is, seen through the eye (../unlit.js):
// just short of glaring (renderer.js bloomPass).
const SHINE = 1.6;
const lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

export class LifeWorld {
  // light: the island's LightMap (shared/light.js); quality: the renderer's.
  // tiles, atlas: the toy box's pictures (render/atlas.js), for signs; dishes:
  // the food on the island's dishes now (terrain.js).
  constructor(gl, world, light, quality = 'high', { tiles = null, atlas = null, dishes } = {}) {
    this.tiles = tiles;
    this.atlas = atlas;
    this.life = true;
    this.gl = gl;
    this.world = world;
    this.light = light;
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'life';
    const level = LEVELS[quality] ?? LEVELS.low;
    if (isSnowland(world)) world.snow ??= new Snow(world);
    // (The first time on a page, all it paints with is sent ahead: paint.js.)
    if (!practised.has(gl)) {
      practised.add(gl);
      this.practised = rehearse(gl, () => {
        skyBrushes(gl, quality);
        noisePictures(gl);
        groundSurfaces(gl, 4);
        matterPictures(gl, 4);
        leafPictures(gl, 4);
        waveBrush();
        mirrorBrush();
        if (isSnowland(world)) snowPictures(gl, 4);
      });
    }
    putOff();
    this.sky = new Atmosphere(gl, quality);
    this.sky.domeUniforms.uDive = life.uDive;
    this.group.add(this.sky.dome);
    this.volume = new LightVolume(gl, world, light, NATURAL);
    this.far = new FarShadow(gl, world, level.far);
    this.noise = noisePictures(gl);
    this.surfaces = groundSurfaces(gl, level.ground);
    const trees = treesOf(world);
    this.feet = trees.feet;
    // (How deep snow lies on it, on a Real Snow Island: snow/.)
    this.sunk = isSnowland(world) ? { tLie: { value: null }, tSunk: { value: null }, uLand: { value: new THREE.Vector2(world.W, world.D) } } : null;
    this.land = new Land(world, trees.litter, this.makeGround(world.sea, this.sunk), this.far, this.group, this.sunk && sunkDepth(this.sunk));
    this.ground = this.land.ground;
    // (The land round where everyone starts at once; the rest a few patches
    // a frame.)
    this.land.update(world.spawn ?? { x: world.W / 2, z: world.D / 2 }, 250);
    this.water = new Water(gl, world, this.ground, this.sky, this.noise, quality);
    this.group.add(this.water.group);
    SWAY.uniforms.tGust.value = this.noise.soft;
    this.matter = pictures(gl, 'matter', level.matter, matterPictures);
    this.leaves = pictures(gl, 'leaves', level.leaves, leafPictures);
    this.mats = this.makeMaterials();
    this.trees = new Trees(world, this.ground, this.mats, this.far, quality);
    this.trees.plant(this.feet);
    this.group.add(this.trees.group);
    this.plots = new Plots(world, this.ground, this.mats, this.far, atlas, quality, dishes);
    this.group.add(this.plots.group);
    this.grass = new Grass(world, this.ground, this.noise, quality);
    this.group.add(this.grass.group);
    // (The deep snow on a Real Snow Island, and what is made of it.)
    this.snow = isSnowland(world) ? new SnowView(this) : null;
    if (this.snow) {
      this.group.add(this.snow.group);
      this.sky.white = true;
    }
    // (What lies across the sea from it: across.js.)
    this.others = new Set();
    this.time = 0;
    this.exposure = 1;
    // Toys (people, animals, whatever moves) are lit by this sky as well.
    // (What is lit by now: nothing yet, but of the size its light will be.)
    this.studio = studioLight();
    setStudio(this.sky.standIn);
    toyFinish.patch = toyPatch(this.matter);
    toyFinish.key = 'life';
    flameReal.value = 6;
  }

  // What all that stands on the land is made of: a set of materials for it.
  makeMaterials() {
    return {
      wood: matterMaterial(this.matter, { sway: SWAY }),
      block: matterMaterial(this.matter, { edges: true }),
      glass: glassMaterial(),
      print: printMaterial(this.tiles),
      leaf: leafMaterial(this.leaves),
      lava: lavaMaterial(this.noise),
      flame: flameMaterial(),
      woodDepth: swayDepth(null, { cut: false }),
      leafDepth: swayDepth(this.leaves),
    };
  }

  // And what the land is. sunk: how deep snow lies on it.
  makeGround(sea, sunk = null) {
    return groundMaterial(this.surfaces, this.noise, sea, sunk);
  }

  // One of each sort of plant there will be, for the shaders of those not
  // there yet to be sent ahead too.
  samples() {
    if (this.sampled) return this.sampled;
    const { mats } = this;
    const g = new THREE.PlaneGeometry(1, 1);
    this.sampled = [];
    for (const part of ['wood', 'leaf']) {
      const many = new THREE.InstancedMesh(g, mats[part], 1);
      if (part === 'leaf') many.setColorAt(0, new THREE.Color(1, 1, 1));
      for (const m of [many, new THREE.Mesh(g, mats[part])]) {
        m.customDepthMaterial = mats[`${part}Depth`];
        m.castShadow = m.receiveShadow = true;
        this.sampled.push(m);
      }
    }
    if (this.snow) this.sampled.push(...this.snow.samples());
    return this.sampled;
  }

  // Its pictures painted, all put off till now: the renderer first sends the
  // shaders ahead that show them.
  paint() {
    paintAll();
  }

  // Each frame. env: sky.js environment (where the sun stands); focus: where
  // you are. What lights the scene is left in `sun`, `sunWay`, `exposure`.
  frame(dt, env, weather, camera, nearFade = true, { focus = camera.position, snow = 0, flash = 0, reach = 40, shadows = true, feet = [] } = {}) {
    this.time += dt;
    if (this.practised && this.time > 3) {
      this.practised();
      this.practised = null;
    }
    this.mats.flame.uniforms.uTime.value = this.time;
    const { sky, world } = this;
    sky.update(dt, this.time, env, weather, camera, this.snow?.air());
    this.land.update(focus, this.quality === 'high' ? 7 : 5);
    const up = env.sunDir.y;
    const day = up > -0.05;
    this.sunWay = day ? env.sunDir : env.moonDir;
    const wet = weather === 'rain' || weather === 'storm' ? 1 : 0;
    life.uWet.value += (wet - life.uWet.value) * (1 - Math.exp(-dt / (wet ? 12 : 45)));
    // (Where it always snows, as much as stays on a branch or a ledge; and on
    // whoever moves about, a dusting.)
    life.uSnowy.value = this.snow ? snow * 0.66 : snow;
    life.uDusting.value = this.snow ? 0.4 : 1;
    // (Eyes used to the dark make out what the moon does not shine on.)
    life.uFill.value = 1 + 1.5 * ease(0.0, -0.18, up);
    life.uLife.value = 1;
    life.uLifeTime.value = this.time;
    life.uDissolve.value = nearFade ? 1 : 0;
    life.uNearAt.value.set(focus.x, focus.y, focus.z, shadows ? reach : 0);
    let lamps = 0;
    for (const o of this.others) lamps = Math.max(lamps, o.lampAt(focus) / 15);
    const guest = life.uGuest.value;
    guest.set(focus.x, focus.y, focus.z, guest.w + (lamps - guest.w) * Math.min(1, dt * 5));
    life.uSunWay.value.copy(this.sunWay);
    const s = sky.uniforms;
    life.tSkyView.value = s.tSkyView.value;
    life.uSunFlat.value.copy(s.uSunFlat.value);
    life.uGrey.value.copy(s.uGrey.value);
    const mist = sky.air.mist;
    life.uHaze.value.set(0.00075 * Math.pow(mist, 1.35), flash * 2.5);
    // The light of the sun, or of the moon.
    const sun = (this.sun ??= new THREE.Color());
    if (day) sun.copy(sky.sun);
    else sun.setRGB(0.6, 0.76, 1).multiplyScalar(sky.moon * 1.5);
    life.uSunGlow.value.set(sun.r, sun.g, sun.b).multiplyScalar(0.02 * (1 - s.uGrey.value.w));
    const gust = { storm: 1.6, tornado: 1.8, rain: 0.9, cloudy: 0.7, snow: 0.45 }[weather] ?? 0.55;
    life.uWindy.value.z += (gust - life.uWindy.value.z) * Math.min(1, dt * 0.4);
    life.uWindy.value.w = this.time;
    // Lamps glow the same by day and by night: it is the eye that opens.
    life.uLampLight.value.set(1, 0.58, 0.27).multiplyScalar(5.2);
    // The sky's light from above, for the water's foam and its depths.
    const grey = s.uGrey.value;
    const above = 1.15 * ease(-0.16, 0.4, up);
    this.water.uniforms.uSkyLight.value.set(0.42 * above, 0.62 * above, 0.95 * above).multiplyScalar(1 - grey.w).addScaledVector(tmpV.set(grey.x, grey.y, grey.z), grey.w).addScalar(0.006);
    this.water.update(dt, { sun, windy: this.snow ? -0.45 : life.uWindy.value.z, rain: wet, camera });
    this.expose(dt, up, camera, flash);
    this.far.update(dt, this.sunWay);
    this.land.detail(camera.position, this.fine);
    this.trees.update(camera, shadows ? reach : 0);
    this.plots.update(camera.position, this.quality === 'high' ? 5 : 4);
    this.grass.update(camera, feet);
    this.snow?.update(dt, camera, focus);
  }

  // How far the eye opens: wide at night and indoors, narrow in full sun, as
  // an eye's does, and not all the way (night stays night).
  expose(dt, up, camera, flash) {
    const { light, sky, sun } = this;
    const p = camera.position;
    const [x, y, z] = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)];
    const open = Math.pow(0.83, 15 - light.skyAt(x, y, z)) * (this.snow?.within(p) ?? 1);
    let near = light.lampAt(x, y, z);
    for (const o of this.others) near = Math.max(near, o.lampAt(p));
    const lamp = Math.pow(0.76, 15 - near) * 2.4;
    const grey = sky.uniforms.uGrey.value;
    const above = 2.6 * ease(-0.2, 0.5, up) * (1 - grey.w * 0.5) + grey.w * grey.y * 2.4 + 0.03;
    const here = (lum(sun) * Math.max(0.12, this.sunWay.y) * 0.42 + above * 0.5) * (0.15 + 0.85 * open) + lamp * (this.snow ? 0.65 : 0.4) + 0.012;
    this.white = here * 0.32;
    // (And in the shade, out of doors.)
    this.shade = (above * 0.5 + lamp * 0.4 + 0.012) * 0.32;
    // (In bright sun on snow, less, for it not to be white all over.)
    const want = 1.12 * Math.pow(here, -0.62) * (1 - 0.25 * flash) * (this.snow ? 0.66 + 0.52 * this.snow.thick : 1);
    // (Day turned to night all at once, or somewhere else: as if you had
    // been in this light all along.)
    const jump = want / (this.wanted ?? want);
    if (jump > 1.6 || jump < 0.6) this.exposure *= jump;
    this.wanted = want;
    this.exposure += (want - this.exposure) * (this.settled ? 1 - Math.exp(-dt * 1.6) : 1);
    this.settled = true;
    this.shine();
  }

  // How bright what shines of itself is, seen through the eye as it is: a
  // lamp is a small thing by day, and by night does not blind you.
  shine() {
    setUnlit(SHINE / this.exposure, this.white);
    glow.value = Math.min(GLOW * 0.6, (SHINE * 4.7) / this.exposure);
  }

  get env() {
    return this.sky.env;
  }

  // How far off the land is drawn fine.
  get fine() {
    return (LEVELS[this.quality] ?? LEVELS.low).fine;
  }

  // The island at the far end of a sea bridge (`world`, lit by `light`), or
  // the bridge itself out past this one's edge, drawn as this one is where
  // `at` (an object of the scene's) is put (across.js).
  across(world, light, at) {
    return new Across(this, world, light, at);
  }

  // Whether some of it is still being made.
  get busy() {
    return this.ground.dirty.size > 0 || this.trees.busy || this.plots.busy;
  }

  // Blocks changed ([x, y, z, id, …]), before their light is worked out.
  cellsChanged(cells) {
    if (!cells.length) return;
    let trees = false;
    for (let i = 0; i < cells.length && !trees; i += 4) trees = B.isTreeFoot(cells[i + 3]) || this.feet.some(([x, y, z]) => x === cells[i] && y === cells[i + 1] && z === cells[i + 2]);
    if (trees) {
      const { feet, litter } = treesOf(this.world);
      this.feet = feet;
      this.ground.litter = litter;
    }
    this.ground.cellsChanged(cells);
    this.water.cellsChanged(cells);
    this.grass.changed();
    this.plots.cellsChanged(cells);
    if (trees) this.trees.plant(this.feet);
    this.snow?.cellsChanged(cells, trees);
  }

  // The materials of a kind of ready-made model (Terrain.stuff), made of what
  // the real thing is.
  dress(kind, materials) {
    return dress(kind, materials);
  }

  // A model made of them, before it is stood on the island.
  finishModel(model) {
    grainModel(model);
  }

  // What is on the dish at (x, z) changed (Terrain.setDish).
  dishChanged(x, z) {
    this.plots.dishChanged(x, z);
  }

  // The light changed in these chunks (Terrain.cellsChanged).
  lightChanged(keys) {
    this.volume.update(keys, CHUNK);
  }

  // Lamps that are no blocks (a lantern stuck in the snow: snow/bits.js), all
  // there are: where each one's flame is.
  lamps(flames, level = 12) {
    const { light, world } = this;
    const { W, H, D } = world;
    const glow = new Map();
    for (const [x, y, z] of flames) {
      const [i, k] = [Math.floor(x), Math.floor(z)];
      if (i < 0 || k < 0 || i >= W || k >= D) continue;
      // (The land is drawn a little lower than its blocks here and there.)
      let j = Math.max(0, Math.floor(y));
      while (j < H - 1 && B.OPAQUE[world.get(i, j, k)]) j++;
      glow.set((i * D + k) * H + j, level);
    }
    const had = light.glow;
    light.glow = glow;
    let [x0, z0, x1, z1] = [W, D, -1, -1];
    for (const i of new Set([...had.keys(), ...glow.keys()])) {
      if (had.get(i) === glow.get(i)) continue;
      const col = Math.floor(i / H);
      const z = col % D;
      const x = (col - z) / D;
      [x0, x1, z0, z1] = [Math.min(x0, x), Math.max(x1, x), Math.min(z0, z), Math.max(z1, z)];
    }
    if (x1 >= 0) this.lightChanged(light.relight(x0 - LIGHT_REACH, z0 - LIGHT_REACH, x1 + LIGHT_REACH, z1 + LIGHT_REACH));
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    const level = LEVELS[quality] ?? LEVELS.low;
    this.sky.setQuality(quality);
    this.far.setSize(level.far);
    this.water.setQuality(quality);
    this.grass.setQuality(quality);
    this.trees.setQuality(quality);
    this.plots.setQuality(quality);
    this.snow?.setQuality(quality);
    if (this.surfaces.size !== level.ground) {
      this.surfaces = groundSurfaces(this.gl, level.ground);
      this.land.material = this.makeGround(this.world.sea, this.sunk);
    }
  }

  lift(x, y, z, radius) {
    return (this.snow ?? this.ground).lift(x, y, z, radius);
  }

  // A picture taken of something on its own (Renderer.portrait), in a
  // studio's light instead of the island's.
  portrait(on) {
    life.uLife.value = on ? 0 : 1;
    setStudio(on ? this.studio : (this.env ?? this.sky.standIn), false);
    if (on) {
      setUnlit();
      glow.value = GLOW;
    } else this.shine();
    // (Dry, whatever the weather is out there.)
    const dry = ['uWet', 'uSnowy', 'uDissolve'];
    if (on) {
      this.weather = dry.map((k) => life[k].value);
      for (const k of dry) life[k].value = 0;
      life.uFill.value = 1;
    } else for (const [i, k] of dry.entries()) life[k].value = this.weather[i];
  }

  // What blocks look like on their own, for a picture (photo.js).
  photo(cells) {
    return standing(this, cells);
  }

  dispose() {
    this.practised?.();
    this.group.removeFromParent();
    toyFinish.patch = null;
    toyFinish.key = '';
    flameReal.value = 0;
    setUnlit();
    setStudio(this.studio);
    this.snow?.dispose();
    this.water.dispose();
    this.grass.dispose();
    this.trees.dispose();
    this.plots.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    this.land.dispose();
    this.volume.dispose();
    this.far.dispose();
    this.sky.dispose();
  }
}

const tmpV = new THREE.Vector3();
