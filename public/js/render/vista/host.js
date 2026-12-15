// The Lost Kingdom's own renderer (render/vista/): three.js's WebGPU
// renderer (WebGPURenderer, which falls back to WebGL 2 by itself where a
// browser has no WebGPU), drawing on a canvas of its own laid over the
// game's (which still takes every touch and click: this one lets them
// through). The game's scene is the same one: its players, monsters and
// effects are drawn here as they are (compat.js makes them fit), with the
// island drawn as world.js does in place of the blocks.
//
// Made once, the first time an island of the kingdom is shown, and kept
// (with nothing to draw) once you leave, ready for the next.
import * as THREE from '../../../vendor/three.webgpu.js';
import { uniform } from '../../../vendor/three.tsl.js';
import { Compat } from './compat.js';
import { finishing, hazeNode } from './post.js';
import { VistaWorld } from './world.js';

// The shadows' size, by quality, and how far round you they reach.
const SHADOW_SIZE = { high: 2048, medium: 1536, low: 1024 };
export const VISTA_SHADOW_EXTENT = 46;

export class VistaHost {
  // under: the game's canvas, which this one is laid over.
  static async create(under) {
    const canvas = document.createElement('canvas');
    canvas.className = 'vista-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    under.after(canvas);
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    await renderer.init();
    return new VistaHost(canvas, renderer, under);
  }

  constructor(canvas, renderer, under) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.under = under;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webgpu = Boolean(renderer.backend.isWebGPUBackend);
    this.compat = new Compat();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envTarget = null;
    this.envSun = new THREE.Vector3(0, -2, 0);
    this.world = null;
    this.level = 'high';
    this.finish = null;
    this.shown = false;
    this.ratio = 1;
    this.haze = { density: null, sea: null, sunDir: null, sunColor: null, night: null, tint: null };
  }

  // The island to draw (a world of the kingdom), and what the game's lights
  // say of its lamps; quality: the picture's (renderer.js QUALITY).
  setWorld(world, light, quality, scene) {
    this.clearWorld(scene);
    this.world = new VistaWorld(world, light, quality);
    this.level = quality;
    scene.add(this.world.group);
    this.scene = scene;
    this.envSun.set(0, -2, 0);
  }

  clearWorld(scene) {
    if (!this.world) return;
    this.world.dispose();
    this.world = null;
    this.compat.restore();
    if (scene) {
      scene.environment = null;
      scene.fogNode = null;
    }
  }

  // The sky's light for the island, made again whenever the sun has moved on.
  light(scene) {
    const sun = this.world.sky.sunDir;
    if (this.envTarget && sun.distanceTo(this.envSun) < 0.02) return;
    this.envSun.copy(sun);
    this.envTarget = this.pmrem.fromScene(this.world.sky.envScene, 0, 0.1, 2000, { size: 128, renderTarget: this.envTarget });
    scene.environment = this.envTarget.texture;
    this.hazeNodeMade ??= hazeNode(this.envTarget.texture, this.hazeUniforms());
  }

  hazeUniforms() {
    if (this.hazeU) return this.hazeU;
    this.hazeU = {
      density: uniform(0.008),
      sea: uniform(21),
      sunDir: uniform(new THREE.Vector3(0, 1, 0)),
      sunColor: uniform(new THREE.Color(1, 0.9, 0.7)),
      night: uniform(0),
      tint: uniform(new THREE.Color(1, 1, 1)),
    };
    return this.hazeU;
  }

  // Each frame: the island's sky, light and haze.
  frame(dt, env, weather, camera) {
    const w = this.world;
    if (!w) return;
    w.frame(dt, env, weather, camera);
    const u = this.hazeUniforms();
    const look = w.look;
    const thick = weather === 'clear' || weather === 'rainbow' ? 1 : weather === 'cloudy' ? 1.35 : 1.9;
    u.density.value = look.hazeDensity * thick;
    u.sea.value = w.world.sea + 1;
    u.sunDir.value.copy(env.sunDir);
    u.sunColor.value.copy(env.sun).multiplyScalar(0.9 * Math.max(0, env.day));
    u.night.value = Math.max(0, 1 - env.day * 1.4);
    u.tint.value.setRGB(...look.haze).multiplyScalar(1.1).lerp(new THREE.Color(1, 1, 1), 0.5);
  }

  // The picture's quality, and how many of its pixels there are.
  setQuality(level, ratio) {
    if (ratio) this.ratio = ratio;
    if (level !== this.level) {
      this.level = level;
      this.world?.setQuality(level);
      this.finish?.dispose();
      this.finish = null;
    }
  }

  resize(w, h, ratio) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
  }

  // Shown (over the game's canvas) or not.
  show(on) {
    if (on === this.shown) return;
    this.shown = on;
    this.canvas.classList.toggle('on', on);
  }

  // Draws the scene through the camera, finished at the quality there is.
  render(scene, camera, sun) {
    if (!this.world) return;
    this.compat.apply(scene, this.world.group);
    this.light(scene);
    // (The sky lights what the sun does not, a fraction as brightly as the sun.)
    scene.environmentIntensity = this.world.look.sky ?? 0.55;
    scene.fogNode = this.world.look.noHaze ? null : this.hazeNodeMade;
    this.renderer.toneMappingExposure = this.world.look.exposure ?? 1;
    // (Its shadow map takes the new size by itself: three's ShadowNode.)
    if (sun?.castShadow) {
      const size = SHADOW_SIZE[this.level] ?? 1024;
      sun.shadow.mapSize.set(size, size);
    }
    this.finish ??= finishing(this.renderer, scene, camera, this.level);
    const theirs = sun?.shadow.map;
    this.finish.pipeline.render();
    this.giveBackShadows(sun, theirs);
  }

  // Its shaders made before its first picture (the films do, not to wait),
  // what it cannot draw made fit first (compat.js).
  async compile(scene, camera, sun) {
    this.compat.apply(scene, this.world.group);
    const theirs = sun?.shadow.map;
    await this.renderer.compileAsync(scene, camera);
    this.giveBackShadows(sun, theirs);
  }

  // The sun is the game's renderer's too (WebGL), and each renderer must draw
  // its shadows into a shadow map of its own. three's ShadowNode makes this
  // one's and leaves it in sun.shadow.map, where the game's renderer takes it
  // for its own and draws into it; this one then makes it again under what
  // still points at the old one: "Destroyed texture" every frame, and the
  // whole island in shadow, once back in the kingdom after an island with
  // shadows. So the game's own is put back each time.
  giveBackShadows(sun, theirs) {
    if (sun) sun.shadow.map = theirs?.isWebGLRenderTarget ? theirs : null;
  }

  // A picture of what is drawn now, as a PNG data URL.
  photo(scene, camera, sun) {
    this.render(scene, camera, sun);
    return this.canvas.toDataURL('image/png');
  }

  dispose() {
    this.clearWorld(this.scene);
    this.finish?.dispose();
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.compat.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
