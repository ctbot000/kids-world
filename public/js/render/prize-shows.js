// The isle's prizes, played on the soul weapons' stage (soul-stage.js) as they are
// won (ui-prizes.js): the ticket to the next episode spinning out of the light
// (TicketShow), a golden key melting in out of it (KeyShow), and a stage won — its
// trophy rising, with everyone's results under it (TrophyShow). Paper confetti
// flies out of each and drifts down, lit as it tumbles. Each plays by itself, says
// what is to be written over it as it comes to it, and holds, turning gently, for
// as long as it is looked at; skip(): straight to where it holds.
import * as THREE from '../../vendor/three.module.js';
import { goldKeyModel, ticketModel, trophyModel } from './prize-models.js';
import { Show } from './soul-shows.js';
import { back, clamp01, easeIn, easeOut, TAU, V } from './soul-stage.js';

const WHITE = '#ffffff';
const PAPER = ['#ff4d6a', '#ffd84d', '#4fc3ff', '#3fe28a', '#c07bff', '#ff9f43', '#ffffff', '#ff7ad9'];
const GOLDEN = ['#ffd84d', '#ffe9a0', '#c07bff', '#b066ff', '#ffffff', '#ffcf4a'];

// ---------------------------------------------------------------- confetti

// Bits of paper, flung out and fluttering down, each its own colour.
class Confetti {
  constructor(parent, max = 380) {
    this.geo = new THREE.PlaneGeometry(0.075, 0.12);
    this.mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.42, metalness: 0.25, envMapIntensity: 1.1 });
    // (Bright enough to see against the dark, whichever way up it is.)
    this.mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.32;');
    };
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.c = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.mesh.setMatrixAt(i, this.zero);
      this.mesh.setColorAt(i, this.c.set(WHITE));
    }
    parent.add(this.mesh);
    this.bits = Array.from({ length: max }, () => ({ life: 0, age: 0, p: V(), v: V(), axis: V(0, 1, 0), spin: 0, a: 0, sway: 0, phase: 0 }));
    this.next = 0;
    this.q = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    this.s = V();
  }

  add(p, v, color, life) {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    const b = this.bits[i];
    b.p.copy(p);
    b.v.copy(v);
    b.life = life;
    b.age = 0;
    b.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    b.spin = (4 + Math.random() * 9) * (Math.random() < 0.5 ? -1 : 1);
    b.a = Math.random() * TAU;
    b.sway = 0.25 + Math.random() * 0.45;
    b.phase = Math.random() * TAU;
    this.mesh.setColorAt(i, this.c.set(color));
    this.mesh.instanceColor.needsUpdate = true;
  }

  // n flung out of p, up and away (and along dir, if it is given).
  burst(p, n, { colors = PAPER, speed = 4, up = 2, life = 3.4, spread = 1, dir = null } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.3 + Math.random() * 0.8);
      const v = V(Math.cos(a) * s * spread, up * (0.5 + Math.random()) + Math.abs(Math.sin(a)) * s * 0.4, Math.sin(a) * s * 0.5 * spread);
      if (dir) v.addScaledVector(dir, 0.6 + Math.random() * 0.8);
      this.add(p, v, colors[i % colors.length], life * (0.7 + Math.random() * 0.6));
    }
  }

  // n falling from above, all across.
  rain(n, { colors = PAPER, top = 2.4, wide = 4.6, life = 5 } = {}) {
    for (let i = 0; i < n; i++) {
      const p = V((Math.random() - 0.5) * wide, top + Math.random() * 0.8, (Math.random() - 0.5) * 1.6);
      this.add(p, V((Math.random() - 0.5) * 0.4, -0.2 - Math.random() * 0.4, 0), colors[Math.floor(Math.random() * colors.length)], life * (0.7 + Math.random() * 0.5));
    }
  }

  update(dt) {
    let moved = false;
    const drag = Math.exp(-2.4 * dt);
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i];
      if (b.life <= 0) continue;
      moved = true;
      b.age += dt;
      if (b.age >= b.life) {
        b.life = 0;
        this.mesh.setMatrixAt(i, this.zero);
        continue;
      }
      b.v.y -= 3.2 * dt;
      b.v.multiplyScalar(drag);
      b.p.addScaledVector(b.v, dt);
      b.p.x += Math.sin(b.age * 3.1 + b.phase) * b.sway * dt;
      b.a += b.spin * dt;
      this.q.setFromAxisAngle(b.axis, b.a);
      this.s.setScalar(Math.max(0.0001, Math.min(1, b.age * 10) * (1 - clamp01((b.age / b.life - 0.8) / 0.2))));
      this.m.compose(b.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}

// A model in a holder of its own, its middle at the holder's origin, to turn about.
function centred(model) {
  const box = new THREE.Box3().setFromObject(model);
  model.position.copy(box.getCenter(V())).negate();
  const holder = new THREE.Group();
  holder.add(model);
  return { holder, model, size: box.getSize(V()) };
}

// The light gathering in the middle before a prize comes out of it.
class PrizeShow extends Show {
  constructor(stage, opts, { colors, hit }) {
    super(stage, opts);
    this.tones = colors;
    this.hit = hit;
    this.core = this.ball(colors[1], 0.02);
    this.confetti = new Confetti(this.group);
    this.cue(0, () => {
      this.sound('prize-rise', { secs: hit });
      stage.gather(V(), 160, { colors, from: 2.8, secs: Math.min(1.3, hit), size: 0.07, swirl: 5, spread: 0.5 });
    });
    if (hit > 0.8) this.cue(hit - 0.8, () => stage.gather(V(), 200, { colors, from: 2.3, secs: 0.8, size: 0.08, swirl: 7, spread: 0.25 }));
  }

  // Before it comes: the light pulled in, brighter and brighter. True while it is.
  // After, the light behind it (light) and its rays (rays) as it holds.
  gathering(t, { light = 0.32, rays = 0.9 } = {}) {
    const { stage, hit } = this;
    const u = stage.sky.uniforms;
    if (t >= hit) {
      const s = t - hit;
      this.core.visible = s < 0.1;
      u.uPull.value = Math.max(0, 0.7 - s * 2);
      u.uLight.value = light + 0.75 * Math.exp(-s * 2.2);
      u.uRays.value = rays * easeOut(s / 0.6) * (0.75 + 0.25 * Math.exp(-s));
      return false;
    }
    const k = t / hit;
    u.uLight.value = easeIn(k) * 0.95;
    u.uPull.value = k * 0.7;
    this.core.scale.setScalar(0.02 + easeIn(k) * 0.18 * (1 + Math.sin(t * 40) * 0.12));
    stage.cam.dist = 4.6 - easeIn(k) * 0.8;
    return true;
  }

  // Out it comes: a flash, rings, sparks and paper every way.
  bang({ color, glow, paper, big = 1, prism = 0 }) {
    const { stage } = this;
    stage.flash(big, WHITE);
    stage.shake(0.8 * big);
    stage.ring(V(), { color, size: 3.4, secs: 1, prism });
    stage.ring(V(), { color: glow, size: 2.2, secs: 0.7, thin: 0.14 });
    stage.ring(V(0, -0.95, 0), { color, size: 4, secs: 1.4, flat: true });
    stage.burst(V(), Math.round(300 * big), { colors: this.tones, speed: 4.6, life: 1.6, size: 0.085, drag: 2.4, gravity: 0.4 });
    stage.burst(V(), 80, { colors: [WHITE, glow], speed: 1.8, life: 2.6, size: 0.13, drag: 1.3, swirl: 0.6 });
    this.confetti.burst(V(0, -0.1, 0.3), Math.round(220 * big), { colors: paper, speed: 4.4, up: 2.2 });
  }

  update(dt) {
    super.update(dt);
    this.confetti.update(dt);
  }

  dispose() {
    this.confetti.dispose();
    super.dispose();
  }
}

// ---------------------------------------------------------------- the ticket

export class TicketShow extends PrizeShow {
  // look: as prize-models.js ticketModel has it, and prism: the rainbow's, in every
  // colour.
  constructor(stage, look, opts) {
    super(stage, opts, { colors: [look.color, look.glow, WHITE, '#ffe27a'], hit: 1.3 });
    this.look = look;
    stage.tall = 2.05;
    stage.wide = 2.9;
    stage.fit();
    stage.colors(look.color, look.glow);
    this.prism = look.prism ? 1 : 0;
    stage.sky.uniforms.uPrism.value = this.prism * 0.6;
    this.ticket = ticketModel(stage.kit('#ffe9a0'), look);
    // (Its stage glows round all that is brighter than white, every bit of it: a
    // card as big as this is paper-white all over, and would be nothing but glow.)
    stage.bloom.threshold = 1.7;
    this.holder = new THREE.Group();
    this.holder.add(this.ticket.group);
    this.holder.scale.setScalar(0.001);
    this.group.add(this.holder);
    this.paper = look.prism ? PAPER : [look.color, look.glow, '#ffd84d', WHITE, '#ff4d6a', '#4fc3ff'];
    this.holdAt = this.hit + 2.1;
    this.cue(this.hit, () => {
      this.sound('prize-ticket');
      this.bang({ color: look.color, glow: look.glow, paper: this.paper, prism: this.prism });
    });
    this.cue(this.hit + 0.8, () => this.say('ticket'));
    this.cue(this.hit + 1.5, () => this.confetti.rain(70, { colors: this.paper }));
  }

  step(t, dt) {
    if (this.gathering(t, { light: 0.14, rays: 0.6 })) return;
    const { stage, holder } = this;
    const s = t - this.hit;
    holder.scale.setScalar(Math.max(0.001, back(Math.min(1, s / 0.65))));
    // Spinning out of the light, slowing to face you, then rocking gently.
    holder.rotation.y = TAU * 3 * (1 - easeOut(s / 1.6)) + Math.sin(s * 0.9) * 0.24 * clamp01(s - 1.3);
    holder.rotation.x = 0.1 * Math.sin(s * 1.1) * clamp01(s - 0.8) - 0.05;
    holder.rotation.z = Math.sin(s * 0.7) * 0.04 - 0.08 * (1 - easeOut(s / 1.6));
    holder.position.y = Math.sin(s * 1.4) * 0.05;
    // A glint across it every few seconds.
    const g = (s - 1.2) % 2.8;
    this.ticket.glint.uK.value = s > 1.2 && g < 1.1 ? g / 1.1 : -1;
    stage.cam.dist = 3.8 + 0.4 * easeOut(s / 1.2);
    stage.cam.yaw = Math.sin(s * 0.4) * 0.1;
    stage.embers(dt, { colors: this.tones, rate: 34 });
    if (s > 1.6 && Math.random() < dt * 0.5) stage.halo(this.look.glow, 3.2);
    if (s > 2.4 && Math.random() < dt * 4) this.confetti.rain(1, { colors: this.paper });
  }

  dispose() {
    this.ticket.dispose();
    super.dispose();
  }
}

// ---------------------------------------------------------------- a golden key

export class KeyShow extends PrizeShow {
  constructor(stage, opts) {
    super(stage, opts, { colors: ['#ffd84d', '#c78cff', WHITE, '#fff1b8'], hit: 1.35 });
    stage.tall = 2.7;
    stage.wide = 2.1;
    stage.fit();
    // (Its light violet, the gold of it seen against it.)
    stage.colors('#c78cff', '#ffd84d');
    this.kit = stage.kit('#ffe9a0', 1.6);
    const { holder, model } = centred(goldKeyModel(this.kit));
    this.holder = holder;
    this.model = model;
    // Aslant, its bow up and to the left, turning about its own length.
    holder.rotation.order = 'ZYX';
    holder.scale.setScalar(0.001);
    this.group.add(holder);
    this.kit.shared.uIn.value = 0;
    this.holdAt = this.hit + 1.9;
    this.cue(this.hit, () => {
      this.sound('prize-key');
      this.bang({ color: '#ffd84d', glow: '#c78cff', paper: GOLDEN });
      this.kit.shared.uHot.value = 1.6;
    });
    this.cue(this.hit + 0.75, () => this.say('key'));
    // A twinkle on its crown, now and then.
    for (const at of [1.25, 2.9, 4.6, 6.3]) this.cue(this.hit + at, () => this.twinkle());
  }

  twinkle() {
    const p = V(0, 0.64, 0.08).applyMatrix4(this.model.matrixWorld);
    this.stage.burst(p, 24, { colors: [WHITE, '#fff1b8'], speed: 0.9, life: 0.9, size: 0.16, drag: 3 });
    this.sound('prize-twinkle');
  }

  step(t, dt) {
    if (this.gathering(t, { light: 0.26, rays: 0.8 })) return;
    const { stage, holder, kit } = this;
    const s = t - this.hit;
    kit.shared.uIn.value = clamp01(s / 0.8);
    kit.shared.uHot.value = Math.max(0, kit.shared.uHot.value - dt * 1.8);
    holder.scale.setScalar(1.2 * Math.max(0.001, back(Math.min(1, s / 0.65))));
    holder.rotation.y = TAU * 2.5 * (1 - easeOut(s / 1.5)) + Math.sin(s * 0.8) * 0.4 * clamp01(s - 1.3);
    holder.rotation.z = 0.55 + Math.sin(s * 0.6) * 0.05;
    holder.rotation.x = 0.12;
    holder.position.y = Math.sin(s * 1.3) * 0.06;
    holder.updateMatrixWorld();
    stage.cam.dist = 3.7 + 0.5 * easeOut(s / 1.2);
    stage.cam.yaw = Math.sin(s * 0.4) * 0.12;
    stage.embers(dt, { colors: this.tones, rate: 40 });
    if (s > 1.6 && Math.random() < dt * 0.6) stage.halo('#c78cff', 2.2);
  }
}

// ---------------------------------------------------------------- a stage won

export class TrophyShow extends PrizeShow {
  // look: { best } — you helped the most, and it is cheered.
  constructor(stage, look, opts) {
    super(stage, opts, { colors: ['#ffd84d', '#ffb347', WHITE, '#fff1b8'], hit: 0.9 });
    stage.tall = 2.5;
    stage.wide = 1.9;
    stage.fit();
    stage.colors('#ffd84d', '#ff9f43');
    this.kit = stage.kit('#fff1b8', 1.8);
    const { holder } = centred(trophyModel(this.kit));
    this.holder = holder;
    holder.scale.setScalar(0.001);
    this.group.add(holder);
    this.kit.shared.uIn.value = 0;
    this.holdAt = this.hit + 1.5;
    this.cue(this.hit, () => {
      this.sound('prize-trophy');
      this.bang({ color: '#ffd84d', glow: '#ff9f43', paper: PAPER });
      this.kit.shared.uHot.value = 1.4;
      this.say('won');
    });
    this.cue(this.hit + 1.3, () => this.confetti.rain(80));
    if (look.best) this.cue(this.hit + 1.7, () => this.cheer());
  }

  // You helped the most: paper out of both sides.
  cheer() {
    const { stage } = this;
    this.sound('prize-best');
    stage.flash(0.4, '#ffe27a');
    for (const side of [-1, 1]) {
      const p = V(side * 1.6, -1.2, 0.4);
      this.confetti.burst(p, 90, { speed: 1.6, up: 3.2, spread: 0.5, dir: V(-side * 1.6, 1.6, 0) });
      stage.burst(p, 70, { colors: this.tones, speed: 3, life: 1.2, size: 0.07, drag: 2, gravity: 1 });
    }
  }

  step(t, dt) {
    if (this.gathering(t)) return;
    const { stage, holder, kit } = this;
    const s = t - this.hit;
    kit.shared.uIn.value = clamp01(s / 0.7);
    kit.shared.uHot.value = Math.max(0, kit.shared.uHot.value - dt * 1.6);
    holder.scale.setScalar(Math.max(0.001, back(Math.min(1, s / 0.6))));
    holder.position.y = -0.3 * (1 - easeOut(s / 0.8)) + Math.sin(s * 1.2) * 0.04;
    holder.rotation.y = TAU * 1.5 * (1 - easeOut(s / 1.4)) + Math.sin(s * 0.6) * 0.45 * clamp01(s - 1.2);
    holder.rotation.x = 0.08;
    stage.cam.dist = 3.9 + 0.3 * easeOut(s / 1.2);
    stage.embers(dt, { colors: this.tones, rate: 30 });
    if (s > 2 && Math.random() < dt * 3) this.confetti.rain(1);
  }
}
