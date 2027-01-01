// The Catching Sticks machine played on, drawn as the real thing
// (shared/sticks.js has its rules, ui-sticks.js its window): the machine in
// its room, the sticks, and you in the ring, filmed from behind you as a
// friend with a phone would. The island's renderer draws it in the island's
// place while you play (Renderer.stage), with the same GPU and at the same
// picture quality. Everything in it is made here, by formulas and noise.
import * as THREE from '../../../vendor/three.module.js';
import { FXAAPass } from '../../../vendor/three-addons/postprocessing/FXAAPass.js';
import { GTAOPass } from '../../../vendor/three-addons/postprocessing/GTAOPass.js';
import { OutputPass } from '../../../vendor/three-addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from '../../../vendor/three-addons/postprocessing/UnrealBloomPass.js';
import { realFinish } from '../life/index.js';
import { life } from '../life/light.js';
import { setStudio, studioLight, toyFinish, toyLight } from '../toon.js';
import { setUnlit } from '../unlit.js';
import { BUTTONS, makeMachine } from './machine.js';
import { ARC, BASKET_AT, FRIENDS, LAMPS, PLACES, POST, RING, ROOM, STICK } from './plan.js';
import { Player } from './player.js';
import { FALL, makeRods } from './rods.js';
import { makeRoom } from './room.js';
import { freePictures, MOST_BODIES, pictures, room as air } from './stuff.js';

const { clamp, lerp } = THREE.MathUtils;
// How bright the lamps are, as the camera has it.
const EXPOSE = 42;
// What the lights on the machine come to, going round (the real one's order),
// and how many seconds once round takes.
const HUES = ['#ff2436', '#ffffff', '#22ff6a', '#18e6ff', '#2a55ff', '#b32cff'].map((c) => new THREE.Color(c));
const ROUND = 23;
const smooth = (t) => t * t * (3 - 2 * t);
const hueAt = (at, out) => out.copy(HUES[Math.floor(at) % HUES.length]).lerp(HUES[(Math.floor(at) + 1) % HUES.length], smooth(clamp((at % 1) * 2 - 1, 0, 1)));
const tmpC = new THREE.Color();
const tmpD = new THREE.Color();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

// From the room's measures to the machine's (plan.js).
const turned = (x, y, z) => new THREE.Vector3(x * Math.cos(ROOM.turn) + z * Math.sin(ROOM.turn), y, -x * Math.sin(ROOM.turn) + z * Math.cos(ROOM.turn));

// Where it is filmed from, for an upright screen and for a wide one: as a
// friend would, from behind and to the left; for putting the sticks up,
// nearly straight behind, where none hides another; and the same again for
// the catching, with nothing over the foot of the picture (alone).
const VIEWS = [
  { tall: [-0.95, 1.52, 2.0], wide: [-1.3, 1.6, 2.55] },
  { tall: [-0.3, 1.98, 2.8], wide: [-0.34, 1.98, 2.9] },
  { tall: [-0.3, 1.98, 2.8], wide: [-0.34, 1.98, 2.9], alone: true },
];
// What has to be in the picture from there: the arc, and the ring (but for
// the nearest bit of it).
const SEEN = [
  ...[-ARC.reach, -0.8, 0, 0.8, ARC.reach].map((a) => new THREE.Vector3(Math.sin(a) * ARC.outer, ARC.high + 0.03, -Math.cos(a) * ARC.outer)),
  ...[-1, 1].map((x) => new THREE.Vector3(x * RING.outer, 0, 0.1)),
  new THREE.Vector3(0, 0, RING.outer * 0.72),
];

// Which way to point a camera at `at`, and how wide (the tangent of half its
// angle, up and down), for all that has to be SEEN to just fit in the free
// part of the screen: from l to r across and t to b down, of 1.
function aim(at, free, aspect) {
  let [yaw, pitch, wide] = [0, 0, 0.6];
  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  for (let n = 0; n < 14; n++) {
    way.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    side.set(Math.cos(yaw), 0, Math.sin(yaw));
    up.crossVectors(side, way);
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of SEEN) {
      const d = v1.copy(p).sub(at);
      const z = Math.max(0.05, d.dot(way));
      const x = d.dot(side) / z / (wide * aspect);
      const y = d.dot(up) / z / wide;
      box[0] = Math.min(box[0], x);
      box[1] = Math.max(box[1], x);
      box[2] = Math.min(box[2], y);
      box[3] = Math.max(box[3], y);
    }
    const k = Math.max((box[1] - box[0]) / 2 / (free.r - free.l), (box[3] - box[2]) / 2 / (free.b - free.t));
    yaw += Math.atan(((box[0] + box[1]) / 2 - (free.l + free.r - 1)) * wide * aspect);
    pitch = clamp(pitch + Math.atan(((box[2] + box[3]) / 2 - (1 - free.t - free.b)) * wide), -0.9, 0.5);
    wide = clamp(wide * k, 0.3, 1.1);
  }
  return { yaw, pitch, wide };
}

export class SticksStage {
  // R: the island's renderer; look: whose game it is; still: whether they
  // would rather nothing moved that need not; landed(i): a stick hit the floor.
  constructor(R, { look, still = false, landed = null } = {}) {
    this.R = R;
    this.gl = R.gl;
    this.still = still;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0c0d);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 14);
    this.time = 0;
    this.phase = 'off';
    this.count = '00';
    this.room = makeRoom();
    this.machine = makeMachine();
    const made = makeRods(this.scene);
    this.rods = made.rods;
    this.freeRods = made.dispose;
    for (const r of this.rods) r.landed = () => r.mode === 'loose' && !r.taken && landed?.(r.i);
    this.scene.add(this.room.group, this.machine.group);
    this.friends = new Map();
    this.player = this.addPlayer(look);
    // One lamp with real shadows, for whoever moves; the rest of the light is
    // the room's own, all round (takeLight).
    const l = LAMPS[0];
    const lamp = turned((l.x0 + l.x1) / 2, ROOM.high, (l.z0 + l.z1) / 2);
    const key = new THREE.DirectionalLight(new THREE.Color(1, 0.985, 0.95), 0.092 * EXPOSE);
    const mid = new THREE.Vector3(0, 1.0, 0);
    key.position.copy(lamp).sub(mid).normalize().multiplyScalar(4).add(mid);
    key.target.position.copy(mid);
    Object.assign(key.shadow.camera, { left: -1.25, right: 1.25, top: 1.35, bottom: -1.35, near: 1.5, far: 6.5 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.006;
    key.shadow.radius = 7;
    this.key = key;
    this.scene.add(key, key.target);
    air.uLampWay.value.copy(lamp).sub(v1.set(0, 0.4, 0)).normalize();
    air.uExpose.value = EXPOSE;
    this.room.shine();
    // Where the camera is of its three VIEWS (and between them).
    this.near = 0;
    this.views = null;
    this.pressed = { start: -9, power: -9 };
    this.flash = new Float32Array(PLACES.length);
    this.nextButton = null;
  }

  addPlayer(look, place) {
    const p = new Player(look, place);
    p.root.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    this.scene.add(p.root);
    return p;
  }

  // All it is made of painted, lit and sent to the GPU, its shaders made
  // away from the page's own work where the browser can.
  async load() {
    const { gl, R } = this;
    const light = await new THREE.TextureLoader().loadAsync(new URL('./light.webp', import.meta.url).href);
    if (this.gone) {
      light.dispose();
      return;
    }
    Object.assign(light, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
    this.light = light;
    air.tLight.value = light;
    this.real = R.life ? null : realFinish(gl, R.level);
    const set = pictures(gl, R.level === 'high' ? 1024 : 512);
    air.tSurf.value = set.colour;
    air.tSurfRelief.value = set.relief;
    await this.made();
    if (this.gone) return;
    this.put(() => this.takeLight());
    await this.made();
  }

  // Until the shaders of all there is to draw are made.
  async made() {
    let wait;
    this.key.castShadow = this.R.finish.shadows > 0;
    this.put(() => {
      this.gl.setRenderTarget(this.R.post?.scene ?? null);
      wait = this.gl.compileAsync(this.scene, this.camera);
    });
    await wait;
  }

  // The light there is all round the middle of the room, as everything that
  // stands in it shines it back. (The lamp with shadows of its own is mostly
  // left out.)
  takeLight() {
    const pm = new THREE.PMREMGenerator(this.gl);
    const hidden = [this.machine.group, this.player.root, ...this.rods.map((r) => r.group)];
    for (const o of hidden) o.visible = false;
    this.room.shine(EXPOSE);
    this.room.lamps[0].color.multiplyScalar(0.3);
    air.uBodyCount.value = 0;
    air.uRodCount.value = 0;
    this.env = pm.fromScene(this.scene, 0, 0.05, 20, { position: v1.set(0, 1.25, 0.25) });
    for (const o of hidden) o.visible = true;
    this.room.shine();
    this.scene.environment = this.env.texture;
    pm.dispose();
  }

  // Does something with the renderer as the stage has it, and puts everything
  // back as the island does.
  put(job) {
    const { gl } = this;
    const was = { tone: gl.toneMapping, exposure: gl.toneMappingExposure, target: gl.getRenderTarget(), patch: toyFinish.patch, key: toyFinish.key, studio: toyLight.studio.value, rim: toyLight.rim.value };
    const kept = ['uLife', 'uWet', 'uSnowy', 'uDissolve', 'uFill'].map((k) => [life[k], life[k].value]);
    gl.toneMapping = THREE.CustomToneMapping;
    gl.toneMappingExposure = 1;
    if (this.real) Object.assign(toyFinish, this.real.finish);
    life.uLife.value = life.uWet.value = life.uSnowy.value = life.uDissolve.value = 0;
    life.uFill.value = 1;
    toyLight.studio.value = 1;
    toyLight.rim.value = 0;
    setUnlit();
    // (Everything glossy looks back at this room, till aside().)
    if (this.env && studioLight() !== this.env.texture) {
      this.studio = studioLight();
      setStudio(this.env.texture, false);
    }
    try {
      job();
    } finally {
      gl.toneMapping = was.tone;
      gl.toneMappingExposure = was.exposure;
      gl.setRenderTarget(was.target);
      Object.assign(toyFinish, { patch: was.patch, key: was.key });
      toyLight.studio.value = was.studio;
      toyLight.rim.value = was.rim;
      for (const [u, v] of kept) u.value = v;
    }
  }

  // The toys' own studio back, for something else to be drawn with it.
  aside() {
    if (this.studio && studioLight() === this.env?.texture) setStudio(this.studio, false);
  }

  // ------------------------------------------------- what happens

  // 'off', 'hang', 'count', 'play' or 'done'; well: a round that went well.
  setPhase(phase, well = false) {
    if (phase === this.phase) return;
    this.phase = phase;
    this.cheerTill = phase === 'done' && well ? this.time + 3.4 : 0;
    this.player.stand(phase === 'count' || phase === 'play' ? 'ready' : this.cheerTill ? 'cheer' : 'rest');
    for (const f of this.friends.values()) f.stand(this.cheerTill ? 'cheer' : 'rest');
  }

  // Everything as it is now, for whoever has just come: what each stick is
  // doing ('basket', 'hung', or anything else).
  set(each) {
    for (const r of this.rods) {
      if (each[r.i] === 'hung') r.hang();
      else r.stow();
    }
  }

  hang(i) {
    const r = this.rods[i];
    r.taken = false;
    r.fly(this.time, 'hung', 0.45, 0, 0.16);
    this.player.eyeOn.set(PLACES[i].x, 2.0, PLACES[i].z);
  }

  // Let go: it lands `secs` from now. Until it is time to fall, as fast as
  // anything does, its light blinks.
  drop(i, secs) {
    const r = this.rods[i];
    r.taken = false;
    r.toldAt = this.time;
    r.drop(this.time, Math.max(0, secs - FALL));
  }

  // Caught, by you or by a friend at the machine.
  grab(i, pid = null) {
    const r = this.rods[i];
    if (r.taken || !['fall', 'loose'].includes(r.mode)) return;
    const who = pid === null ? this.player : this.friends.get(pid);
    r.taken = true;
    // (Before it has quite let go: now it has.)
    if (r.mode === 'fall') r.offAt = Math.min(r.offAt, this.time);
    // (You get to all of them, however short your arms; a friend by the
    // machine only to those on their side.)
    if (who && (who === this.player || who.near(PLACES[i]))) who.grab(r, this.time);
    else r.fly(this.time, 'basket', 0.7, 0, 0.35);
  }

  // A hand closed on nothing by stick i, as high as y.
  miss(i, y) {
    this.player.snatch(i, y, this.time);
  }

  // It was not caught after all: out of the hand with it.
  slip(i) {
    const r = this.rods[i];
    if (!r.taken) return;
    r.taken = false;
    for (const who of [this.player, ...this.friends.values()]) for (const h of who.hands) if (h.rod === r) who.drop(h);
  }

  // All back into the basket.
  reset() {
    for (const who of [this.player, ...this.friends.values()]) who.emptyHands();
    let n = 0;
    for (const r of this.rods) {
      r.taken = false;
      if (r.mode !== 'basket') r.fly(this.time, 'basket', 0.6, n++ * 0.05, 0.4);
    }
  }

  press(name) {
    this.pressed[name] = this.time;
    this.player.press(v1.set(0, BUTTONS[name].y, POST.front + 0.02), this.time);
  }

  // Who else is at the machine: [pid, look] of each.
  setFriends(list) {
    const here = list.slice(0, FRIENDS.length);
    for (const [pid, f] of this.friends) {
      if (here.some(([p]) => p === pid)) continue;
      f.root.removeFromParent();
      f.dispose();
      this.friends.delete(pid);
    }
    for (const [pid, look] of here) {
      if (this.friends.has(pid)) continue;
      const taken = new Set([...this.friends.values()].map((f) => f.spot));
      const spot = FRIENDS.findIndex((_, k) => !taken.has(k));
      const { x, z } = FRIENDS[spot];
      const f = this.addPlayer(look, { at: [x, z], facing: Math.atan2(-x, -z) });
      f.spot = spot;
      this.friends.set(pid, f);
    }
  }

  // ------------------------------------------------- where things are

  // free: the part of the screen nothing lies over (l, t, r, b, of 1), and
  // alone: while there is nothing to press. glide: the camera is moved to
  // where that has it, not put there.
  setFree(free, alone, glide = false) {
    this.free = free;
    this.alone = alone;
    this.views = null;
    this.left = glide && !this.still && this.aimed ? { ...this.aimed, when: this.time } : null;
  }

  pointCamera(dt) {
    const { camera, R } = this;
    const aspect = R.canvas.width / Math.max(1, R.canvas.height);
    if (!this.views || Math.abs(aspect - this.aspect) > 1e-3) {
      this.aspect = aspect;
      const all = { l: 0.04, t: 0.06, r: 0.96, b: 0.94 };
      this.views = VIEWS.map((v) => {
        const free = (v.alone ? this.alone : this.free) ?? all;
        // (As upright a picture as the free part of it is.)
        const tall = clamp(1.6 - ((free.r - free.l) * aspect) / (free.b - free.t), 0, 1);
        const at = new THREE.Vector3(...v.wide).lerp(v1.set(...v.tall), tall).clone();
        return { at, ...aim(at, free, aspect) };
      });
      this.moved = true;
    }
    const to = this.phase === 'hang' ? 1 : this.phase === 'count' || this.phase === 'play' || (this.phase === 'done' && this.time < this.cheerTill - 2.2) ? 2 : 0;
    if (this.near !== to) {
      const k = this.still || dt > 1 ? 2 : dt / 1.2;
      this.near = this.near < to ? Math.min(to, this.near + k) : Math.max(to, this.near - k * (1 + (this.near - to) / 2));
      this.moved = true;
    }
    const from = Math.min(VIEWS.length - 2, Math.floor(this.near));
    const e = smooth(this.near - from);
    const [a, b] = [this.views[from], this.views[from + 1]];
    camera.position.lerpVectors(a.at, b.at, e);
    let [yaw, pitch, wide] = [lerp(a.yaw, b.yaw, e), lerp(a.pitch, b.pitch, e), lerp(a.wide, b.wide, e)];
    if (this.left) {
      const g = smooth(Math.min(1, (this.time - this.left.when) / 0.8));
      const { left } = this;
      camera.position.lerpVectors(left.at, camera.position, g);
      [yaw, pitch, wide] = [lerp(left.yaw, yaw, g), lerp(left.pitch, pitch, g), lerp(left.wide, wide, g)];
      this.moved = true;
      if (g === 1) this.left = null;
    }
    this.aimed = { at: camera.position.clone(), yaw, pitch, wide };
    if (!this.still) {
      // (Held in a hand.)
      const t = this.time;
      yaw += Math.sin(t * 0.71) * 0.0022 + Math.sin(t * 1.73 + 1) * 0.0011;
      pitch += Math.sin(t * 0.93 + 2) * 0.0018 + Math.sin(t * 2.1) * 0.0008;
      camera.position.x += Math.sin(t * 0.43) * 0.006;
      camera.position.y += Math.sin(t * 0.57 + 1) * 0.005;
    }
    camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(wide)) * 2;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // A place in the room on the screen, from 0 to 1 across and down.
  onScreen(p) {
    v1.copy(p).project(this.camera);
    return { x: (v1.x + 1) / 2, y: (1 - v1.y) / 2 };
  }

  // Where stick i is now: its top and its lower end.
  at(i) {
    const r = this.rods[i];
    r.ends(v1, v2);
    const b = v2.clone();
    const [p, q] = [this.onScreen(v1.clone()), this.onScreen(b)];
    return p.y <= q.y ? [p, q] : [q, p];
  }

  // Where place i is: the top of a stick there, its lower end, and the ring
  // under it.
  place(i) {
    const { x, z } = PLACES[i];
    return [ARC.low, ARC.low - STICK.long, RING.high].map((y) => this.onScreen(v2.set(x, y, z)));
  }

  // Where something to press is ('start', 'power' or 'basket').
  thing(name) {
    return this.onScreen(name === 'basket' ? v2.set(BASKET_AT.x, BASKET_AT.high * 0.7, BASKET_AT.z) : v2.set(0, BUTTONS[name].y, POST.front));
  }

  // ------------------------------------------------- each frame

  frame(dt) {
    this.update(dt);
    if (this.R.drawing) this.draw();
  }

  update(dt) {
    this.time += dt;
    const now = this.time;
    if (this.cheerTill && now > this.cheerTill) {
      this.cheerTill = 0;
      for (const who of [this.player, ...this.friends.values()]) if (who.pose === 'cheer') who.stand('rest');
    }
    for (const r of this.rods) r.update(now, dt);
    this.player.update(dt, now, this.rods);
    for (const f of this.friends.values()) f.update(dt, now, this.rods);
    this.lights(dt, now);
    this.shades();
    this.pointCamera(dt);
  }

  lights(dt, now) {
    const { machine, phase } = this;
    const lit = phase === 'off' ? 0.4 : 1;
    const hue = hueAt((now / ROUND) * HUES.length + 0.5, tmpD);
    for (const [i, r] of this.rods.entries()) {
      const told = r.mode === 'fall' && now < r.offAt + 0.12;
      this.flash[i] = told ? 0.35 + 0.65 * (Math.sin((now - r.toldAt) * 42) > -0.2 ? 1 : 0) : Math.max(0, this.flash[i] - dt * 5);
    }
    const party = this.cheerTill > 0;
    machine.lightArc((a, c) => {
      // (Not all of it the same at once.)
      if (party) c.setHSL((a * 0.35 + now * 0.35 + 10) % 1, 1, 0.55);
      else hueAt((now / ROUND) * HUES.length + 0.5 - 0.34 * Math.sin(a * 1.9 + 0.5), c);
      let f = 0;
      for (const [i, p] of PLACES.entries()) if (this.flash[i] && Math.abs(a - p.a) < 0.1) f = this.flash[i];
      c.multiplyScalar(2.5 * lit);
      if (f) c.lerp(tmpC.setRGB(6, 5.4, 3.6), f);
    });
    machine.sheen.copy(hue).multiplyScalar(0.06 * lit);
    air.uArcLight.value.set(hue.r, hue.g, hue.b).multiplyScalar(0.0011 * lit);
    machine.speaker(now, phase === 'off' ? 0.55 : 1);
    machine.figures(this.count);
    machine.number(phase === 'off' ? 1.2 : 2.8);
    for (const [name, own] of [['start', '#ff2a2a'], ['power', '#22ff6a']]) {
      const b = machine.buttons[name];
      const since = now - this.pressed[name];
      b.in = since > 0.16 && since < 0.42 ? 1 : Math.max(0, b.in - dt * 9);
      // (The next one to press in its own colour, coming and going.)
      const next = this.nextButton === name;
      const c = next ? tmpC.set(own) : hueAt(now / 3.1 + (name === 'start' ? 0 : 2.4), tmpC);
      machine.button(name, c, next ? 0.62 + 0.38 * (this.still ? 1 : Math.sin(now * 5) ** 2) : phase === 'off' ? 0.35 : 0.85);
    }
  }

  // What darkens the floor: everyone's parts, and the sticks low enough to.
  shades() {
    const bodies = this.player.parts([]);
    if (this.R.finish.shadows) for (const f of this.friends.values()) bodies.push(...f.parts([], true));
    const b = air.uBodies.value;
    const n = Math.min(MOST_BODIES, bodies.length);
    for (let i = 0; i < n; i++) {
      const [from, to, r] = bodies[i];
      b[i * 2].set(from.x, from.y, from.z, r);
      b[i * 2 + 1].set(to.x, to.y, to.z, r);
    }
    air.uBodyCount.value = n;
    let k = 0;
    const s = air.uRods.value;
    for (const r of this.rods) {
      if (r.mode === 'basket' || r.mode === 'hung' || r.p.y > 1.2) continue;
      r.ends(v1, v2);
      s[k * 2].set(v1.x, v1.y, v1.z, STICK.thick);
      s[k * 2 + 1].set(v2.x, v2.y, v2.z, 0);
      k++;
    }
    air.uRodCount.value = k;
  }

  // ------------------------------------------------- the picture

  // What each picture goes through after it is drawn, as the island's do
  // (renderer.js buildFinish), into the same pictures of its own.
  passes() {
    const { R } = this;
    const { width, height } = R.canvas;
    if (this.after?.for !== R.post) {
      this.freePasses();
      const list = [];
      if (R.finish.ao) {
        const ao = new GTAOPass(this.scene, this.camera, 1, 1);
        ao.setGBuffer(R.post.scene.depthTexture);
        const set = ao.setSize.bind(ao);
        ao.setSize = (w, h) => {
          const k = Math.min(1, Math.sqrt(R.finish.ao / (w * h)));
          set(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
        };
        ao.updateGtaoMaterial({ radius: 0.16, distanceExponent: 1.4, thickness: 0.2, scale: 1.35, samples: R.finish.aoSamples, distanceFallOff: 1 });
        ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
        list.push(ao);
      }
      const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 1.6);
      const size = glow.setSize.bind(glow);
      // (Soft as it is, half as many dots do.)
      glow.setSize = (w, h) => size(Math.round(w * 0.6), Math.round(h * 0.6));
      list.push(glow, new OutputPass());
      if (!R.finish.samples) list.push(new FXAAPass());
      this.after = { for: R.post, list };
    }
    if (this.after.width !== width || this.after.height !== height) {
      for (const p of this.after.list) p.setSize(width, height);
      Object.assign(this.after, { width, height });
    }
    return this.after.list;
  }

  freePasses() {
    for (const p of this.after?.list ?? []) p.dispose();
    this.after = null;
  }

  draw() {
    this.key.castShadow = this.R.finish.shadows > 0;
    this.put(() => {
      const { gl, scene, camera } = this;
      const { post } = this.R;
      if (!post) {
        gl.setRenderTarget(null);
        gl.render(scene, camera);
        return;
      }
      const passes = this.passes();
      gl.setRenderTarget(post.scene);
      gl.render(scene, camera);
      let read = post.scene;
      passes.forEach((pass, i) => {
        pass.renderToScreen = i === passes.length - 1;
        const write = read === post.ping ? post.pong : post.ping;
        pass.render(gl, write, read, 0, false);
        if (pass.needsSwap) read = write;
      });
    });
  }

  dispose() {
    this.gone = true;
    this.aside();
    this.freePasses();
    this.room.dispose();
    this.machine.dispose();
    this.freeRods();
    for (const who of [this.player, ...this.friends.values()]) who.dispose();
    this.env?.dispose();
    this.light?.dispose();
    this.key.shadow.map?.dispose();
    this.real?.free();
    freePictures();
  }
}
