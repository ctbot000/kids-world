// The one very special present out of Santa Claus's sack (santa-view.js), for
// whoever has never had it: a big golden box (render/special-gift.js) set down
// near them with a thud. Something in it shines red through its little holes,
// and will not keep still: the box shakes, hops, lifts its lid a crack for a
// look at you, claps it shut again, jumps about like mad, and bursts. Out leaps
// a baby reindeer with a glowing nose, flies once round you, over Santa's hat if
// he is in the way, and comes down beside you; from there it is moved the way
// any pet is (shared/pets.js), until its new owner takes it along (game.js
// syncPet picks it up from here) or leaves it to wait at home.
//
// Every page plays it for itself, round whoever it is for as it sees them.
import { SOLID } from './shared/blocks.js';
import { makePet, petPose, placePet, startTrick, stepPet } from './shared/pets.js';
import { petKind } from './shared/words.js';
import { shirtColor } from './render/avatar.js';
import { PetModel } from './render/pet-models.js';
import { BOX, SpecialBox } from './render/special-gift.js';
import { STUD_HEIGHT } from './render/terrain.js';

// When each thing happens, in seconds from when he hands it over: it lands;
// something stirs; it shakes; hops; the lid goes up, and shut; it jumps about;
// it bursts; the reindeer goes round; and it is a pet like any other.
export const WHEN = { lands: 0.75, stirs: 1.35, shakes: [1.8, 2.55], hops: [3.15, 4.15], peeks: [5, 6.7], wild: [7, 7.95], bursts: 8, rounds: 8.75, done: 11.4 };
// What it is, as it comes out: { kind, coat }.
export const DEER = { kind: 'reindeer', coat: petKind('reindeer').coats[0] };
// The camera, from behind you, comes this near to see what is in there, before the
// lid goes up, and goes back after (less near on a screen held upright).
const CLOSER = { from: 4.5, dist: 4.1, upright: 5.6, pitch: 0.3 };
// What Santa says along the way.
const SAYS = [['special', 0.1], ['moving', 3.5], ['surprise', 8.35]];
// How long the box, burst open, lies there before it is gone, and how long the
// reindeer waits to be taken along on a friend's page before it goes ahead home.
const LIES = 3.2;
const WAITS = 30;
// How far from them the box is set down, how far out and how high it goes round.
const OFF = 1.55;
const ROUND = 1.65;
const HIGH = 1.25;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const smooth = (k) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};
const within = (e, [from, to]) => (e < from || e > to ? 0 : (e - from) / (to - from));

// Where it is best set down for you ([x, y, z], for everyone to see it there):
// level ground with room for it, near you but not on you, clear of Santa and his
// sleigh, of friends, animals and cars, and where your camera is looking.
export function placeFor(view) {
  const { g, renderer } = view;
  const p = g.me.body;
  const { stand } = view.visit.flight;
  const ahead = renderer.view.yaw + Math.PI;
  const level = (x, z) => renderer.groundUnder(x, p.y + 1.3, z);
  const open = (x, y, z) => SOLID[g.world.get(Math.floor(x), Math.floor(y), Math.floor(z))] !== 1;
  const about = g.standing();
  let best = null;
  for (let i = 0; i < 24; i++) {
    for (const off of [OFF, OFF + 0.45]) {
      const a = (i / 24) * TAU;
      const x = p.x + Math.sin(a) * off;
      const z = p.z + Math.cos(a) * off;
      const y = level(x, z);
      if (y === null || Math.abs(y - p.y) > 1.2) continue;
      let cost = Math.abs(Math.abs(wrap(a - ahead)) - 0.55) * 1.2 + (off - OFF) + Math.abs(y - p.y) * 1.5;
      for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45], [0, 0]]) {
        const h = level(x + dx, z + dz);
        cost += h === null ? 4 : Math.min(3, Math.abs(h - y) * 3);
        if (!open(x + dx, y + 0.3, z + dz) || !open(x + dx, y + 1.1, z + dz)) cost += 4;
      }
      for (const o of about) cost += Math.max(0, o.radius + 0.6 - Math.hypot(x - o.x, z - o.z)) * 4;
      cost += Math.max(0, 1.35 - Math.hypot(x - stand.x, z - stand.z)) * 8 + Math.max(0, 1.7 - view.byTeam(x, z)) * 6;
      if (!best || cost < best.cost) best = { cost, at: [x, y, z] };
    }
  }
  return best?.at ?? [p.x, p.y, p.z];
}

export class SpecialShow {
  // view: santa-view.js; pid: who it is for; from: where it leaves his hands; to:
  // where it is set down, [x, y, z].
  constructor(view, pid, from, [x, y, z]) {
    this.view = view;
    this.g = view.g;
    this.pid = pid;
    this.mine = pid === this.g.pid;
    this.from = from;
    this.t0 = performance.now();
    this.done = new Set();
    this.box = new SpecialBox();
    this.deer = null;
    // The reindeer as a pet, once it is one: moved by pets.js.
    this.sim = null;
    const p = this.owner;
    // (Up on the studs of the ground, if that has any.)
    this.at = { x, y: y + (this.g.studded(x, y, z) ? STUD_HEIGHT : 0), z, yaw: Math.atan2(p.x - x, p.z - z) };
    this.renderer.entities.add(this.box.group);
    this.box.group.visible = false;
  }

  get renderer() {
    return this.g.renderer;
  }

  get age() {
    return (performance.now() - this.t0) / 1000;
  }

  // Whether something is going on with the box, for Santa to look at.
  get stirring() {
    return this.age > WHEN.hops[0] && this.age < WHEN.rounds;
  }

  // Whether it is over, but for its new owner taking it along.
  get waiting() {
    return Boolean(this.sim) && this.age > WHEN.done + 0.6;
  }

  // Where whoever it is for is now, or was last.
  get owner() {
    const p = this.view.placeOf(this.pid);
    if (p) this.last = { x: p.x, y: p.y, z: p.z };
    return this.last ?? this.from;
  }

  // Once, when `when` holds.
  once(key, when = true) {
    if (!when || this.done.has(key)) return false;
    this.done.add(key);
    return true;
  }

  play(name, opts) {
    const { x, y, z } = this.sim ?? this.at;
    if (this.g.near(x, y, z, 30)) this.g.sound.play(name, opts);
  }

  // ------------------------------------------------ each frame

  // Returns whether there is more of it to come.
  update(dt) {
    const e = this.age;
    const { g, view } = this;
    for (const [key, at] of SAYS) if (this.once(key, e > at) && view.standing && e < at + 1.5) this.says(key);
    if (this.box) this.moveBox(e);
    if (this.once('bursts', e >= WHEN.bursts)) this.burst();
    if (this.deer && e < WHEN.bursts) this.peek(e, dt);
    if (this.deer && e >= WHEN.bursts) {
      if (e < WHEN.done && !this.sim) this.fly(e, dt);
      else this.stay(dt);
      this.trail(dt);
    }
    if (this.mine) {
      if (this.once('closer', e > CLOSER.from) && e < WHEN.bursts) this.lookCloser();
      if (this.once('back', e > WHEN.done)) this.lookBack();
    }
    // Nobody to go with any more; or its owner's page never said.
    if (this.sim && !this.leaving && (!g.players.has(this.pid) || (!this.mine && e > WHEN.done + WAITS))) this.leave();
    return Boolean(this.box || this.deer);
  }

  // The camera nearer, if it is behind you and further off; and back to where it
  // was, unless you have moved it since.
  lookCloser() {
    const { view, camera } = this.renderer;
    const dist = camera.aspect < 1 ? CLOSER.upright : CLOSER.dist;
    if (this.g.portrait || this.renderer.viewName !== 'behind' || view.dist < dist + 0.4) return;
    this.looked = { dist: view.goal?.dist ?? view.dist, pitch: view.goal?.pitch ?? view.pitch };
    this.closer = view.goal = { dist, pitch: CLOSER.pitch };
  }

  lookBack() {
    const { view } = this.renderer;
    const { looked, closer } = this;
    if (looked && (view.goal === closer || Math.abs(view.dist - closer.dist) < 0.05)) view.goal = looked;
    this.looked = null;
  }

  says(key) {
    const santa = this.view.model?.santa;
    this.view.say(key);
    if (key !== 'special') santa?.playEmote(key === 'moving' ? 'surprise' : 'cheer');
  }

  moveBox(e) {
    const { box, at } = this;
    const { group, body } = box;
    group.visible = true;
    const gone = e - WHEN.bursts - LIES;
    if (gone > 0.5) {
      box.dispose();
      this.box = null;
      return;
    }
    // Out of his hands, growing as it comes, and down with a thud.
    const k = clamp(e / WHEN.lands, 0, 1);
    const { from } = this;
    group.position.set(from.x + (at.x - from.x) * k, from.y + (at.y - from.y) * k + 4 * k * (1 - k) * 1.3, from.z + (at.z - from.z) * k);
    group.rotation.y = at.yaw + (1 - smooth(k)) * 4;
    const landed = e - WHEN.lands;
    const squash = landed > 0 ? Math.exp(-landed * 7) * Math.cos(landed * 22) * 0.2 : 0;
    const size = 0.3 + 0.7 * smooth(k * 1.15) - smooth(gone / 0.5);
    group.scale.set(Math.max(0.001, size * (1 + squash * 0.5)), Math.max(0.001, size * (1 - squash)), Math.max(0.001, size * (1 + squash * 0.5)));
    if (this.once('lands', landed > 0)) {
      this.dust(12, 0.55);
      this.play('stomp', { near: 0.75 });
      if (nearYou(this.g, at, 9)) this.renderer.shake(0.05);
    }
    if (e >= WHEN.bursts) {
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      box.fall(e - WHEN.bursts);
      return;
    }
    // A nose shining in there: waking up slowly, and round and round, quicker as
    // it gets excited.
    const up = this.peeking(e);
    const awake = clamp((e - WHEN.stirs) / 0.4, 0, 1) * (1 - up);
    this.way = (this.way ?? 0) + Math.min(0.05, e - (this.was ?? e)) * (e > WHEN.wild[0] ? 17 : e > WHEN.hops[0] && e < WHEN.hops[1] ? 9 : 2.6);
    this.was = e;
    box.nose(this.way, awake * (0.8 + 0.2 * Math.sin(e * 11)));
    box.peek(up * 0.68);
    // Shaking; hopping about; and jumping like mad.
    const shake = within(e, WHEN.shakes);
    const hop = within(e, WHEN.hops);
    const wild = within(e, WHEN.wild);
    let [y, rx, rz, ry] = [0, 0, 0, 0];
    if (shake) {
      const big = Math.sin(shake * Math.PI);
      rz = Math.sin(e * 41) * 0.045 * big;
      rx = Math.cos(e * 37) * 0.03 * big;
    }
    for (const [part, n, high, tip] of [[hop, 3, 0.16, 0.13], [wild, 4, 0.34, 0.22]]) {
      if (!part) continue;
      const i = Math.min(n - 1, Math.floor(part * n));
      const j = part * n - i;
      const grow = 0.6 + (0.4 * (i + 1)) / n;
      y = 4 * j * (1 - j) * high * grow;
      rz = Math.sin(j * Math.PI) * tip * grow * (i % 2 ? -1 : 1);
      rx = Math.sin(j * Math.PI) * tip * 0.5 * (i % 3 ? 1 : -1);
      ry = Math.sin(j * Math.PI) * 0.16 * (i % 2 ? 1 : -1);
      if (this.once(`${part === hop ? 'hop' : 'wild'}${i}`)) {
        this.play('gift-shake');
        this.play('sleighbells', { near: 0.3 + 0.2 * i });
        if (i) this.dust(5, 0.5);
      }
    }
    if (this.once('shakes', shake > 0)) {
      this.play('gift-shake');
      this.play('sleighbells', { near: 0.22, n: 2 });
    }
    // (Tipping about its foot, not its middle, it stays on the ground.)
    body.position.y = y + (Math.abs(rz) + Math.abs(rx)) * BOX.w * 0.42;
    body.rotation.set(rx, ry, rz);
    if (this.once('opens', up > 0)) {
      this.play('gift-creak');
      if (!this.taken) this.deer = this.makeDeer();
    }
    if (this.once('shuts', e > WHEN.peeks[1])) {
      this.play('gift-clap');
      this.dust(4, 0.45);
    }
  }

  // How far up the lid is, 0 to 1: up slowly, down with a clap.
  peeking(e) {
    const [from, to] = WHEN.peeks;
    return smooth((e - from) / 0.45) * (1 - smooth((e - (to - 0.1)) / 0.1));
  }

  makeDeer() {
    const look = this.mine ? this.g.profile.look : this.g.players.get(this.pid)?.look;
    const m = new PetModel(DEER, shirtColor(look?.shirt), { real: Boolean(this.renderer.life) });
    m.blinkAt = 0.95;
    m.shadow.visible = false;
    this.renderer.entities.add(m.group, m.shadow);
    return m;
  }

  // Up to its nose over the edge of the box: a look this way, a look that way, a
  // look at you, and down again.
  peek(e, dt) {
    const { deer, at } = this;
    const [from, to] = WHEN.peeks;
    const up = smooth((e - from - 0.15) / 0.35) * (1 - smooth((e - (to - 0.22)) / 0.14));
    deer.group.visible = up > 0.02;
    if (!deer.group.visible) return;
    const t = e - from;
    const look = t < 0.55 ? 0 : t < 0.9 ? 0.55 : t < 1.25 ? -0.55 : 0;
    this.gaze = (this.gaze ?? 0) + (look - (this.gaze ?? 0)) * Math.min(1, dt * 13);
    const lift = 0.05 + 0.29 * up;
    deer.group.position.set(at.x + Math.sin(at.yaw) * 0.1, at.y + lift, at.z + Math.cos(at.yaw) * 0.1);
    deer.group.rotation.y = at.yaw + this.gaze;
    deer.dark = 0.55 + 0.45 * this.night;
    deer.update(dt, 'idle');
  }

  get night() {
    return 1 - (this.renderer.env?.daylight ?? 1);
  }

  burst() {
    const { at } = this;
    const fx = this.renderer.effects;
    if (!this.taken) this.deer ??= this.makeDeer();
    if (this.deer) this.deer.group.visible = true;
    const y = at.y + BOX.h * 0.7;
    if (nearYou(this.g, at, 60)) {
      fx.confetti(at.x, y, at.z, 150, 1.15);
      fx.sparkles(at.x, y + 0.3, at.z, 30, ['#ffd84d', '#fff3a0', '#ffffff', '#ff8a8a']);
      fx.stars(at.x, y + 0.2, at.z, 10);
      fx.add('burst', at.x, y + 0.1, at.z, { size: 3, grow: -9, life: 0.2, color: '#ffd84d', turn: 0.3 });
    }
    this.dust(12, 0.6);
    this.play('gift-burst');
    if (nearYou(this.g, at, 9)) this.renderer.shake(0.09);
  }

  // Out of the box, up and turning, and round them once and a bit; following
  // them, wherever they go meanwhile.
  fly(e, dt) {
    const { deer, at } = this;
    const p = this.owner;
    const k = clamp((e - WHEN.bursts) / (WHEN.rounds - WHEN.bursts), 0, 1);
    const leap = { x: at.x, y: at.y + 0.1 + 1.75 * (1 - (1 - k) ** 3), z: at.z };
    let to = leap;
    const round = clamp((e - WHEN.rounds) / (WHEN.done - WHEN.rounds), 0, 1);
    if (round > 0) {
      this.start ??= Math.atan2(at.x - p.x, at.z - p.z);
      const a = this.start + smooth(round * 0.94 + 0.03) * TAU * 1.12;
      // Closer in where a tree or a wall is in its way, and up over Santa.
      for (const r of [ROUND, 1.25, 0.9]) {
        to = { x: p.x + Math.sin(a) * r, y: p.y + HIGH + 0.2 * Math.sin(round * 11), z: p.z + Math.cos(a) * r };
        to.y = Math.max(to.y, this.view.heightOver(to.x, to.z));
        if (!this.inBlock(to)) break;
      }
      const b = Math.min(1, round * 5);
      to = { x: leap.x + (to.x - leap.x) * b, y: leap.y + (to.y - leap.y) * b, z: leap.z + (to.z - leap.z) * b };
    }
    const g = deer.group.position;
    if (this.once('out')) g.set(at.x, at.y + 0.1, at.z);
    const was = g.clone();
    const ease = 1 - Math.exp(-dt * 14);
    g.x += (to.x - g.x) * ease;
    g.y += (to.y - g.y) * ease;
    g.z += (to.z - g.z) * ease;
    if (round > 0.02) {
      const [dx, dz] = [g.x - was.x, g.z - was.z];
      if (Math.hypot(dx, dz) > dt * 0.4) deer.group.rotation.y += wrap(Math.atan2(dx, dz) - deer.group.rotation.y) * (1 - Math.exp(-dt * 11));
    } else deer.group.rotation.y = at.yaw + smooth(k) * TAU;
    // (Larger than life as it leaps out, and its own small self as it lands.)
    deer.group.scale.setScalar(1 + 0.4 * (1 - smooth((round - 0.55) / 0.45)) * smooth(k * 3));
    this.draw(dt, 'fly');
    this.bell(e, 0.3, 0.75);
  }

  inBlock({ x, y, z }) {
    const w = this.g.world;
    return [0.1, 0.58].some((up) => SOLID[w.get(Math.floor(x), Math.floor(y + up), Math.floor(z))] === 1);
  }

  // Its bell ringing as it goes.
  bell(e, gap, near) {
    if (e < (this.rings ?? 0)) return;
    this.rings = e + gap;
    this.play('sleighbells', { near });
  }

  // A pet like any other now: down beside them if they stand still, after them
  // if they do not; and once it is down, wriggling for joy.
  stay(dt) {
    const { g, deer } = this;
    if (this.leaving) {
      this.flyOff(dt);
      return;
    }
    const owner = g.petOwner(this.pid);
    if (!owner) return;
    if (!this.sim) {
      const { x, y, z } = deer.group.position;
      this.sim = makePet('reindeer', x, y, z, { yaw: deer.group.rotation.y, seed: this.pid + 7 });
      Object.assign(this.sim, { mode: 'fly', state: 'fly', side: g.pets.get(this.pid)?.sim.side > 0 ? -1 : 1, last: { x: owner.x, y: owner.y, z: owner.z } });
      if (this.done.has('skipped')) placePet(g.world, this.sim, owner);
    }
    const { sim } = this;
    // (Posing in a window of yours, it stands beside you as it would anyway.)
    stepPet(g.world, sim, { ...owner, pose: false }, dt, { night: false });
    deer.group.position.set(sim.x, sim.y, sim.z);
    deer.group.rotation.y = sim.yaw;
    deer.group.scale.setScalar(1);
    if (sim.mode === 'land' && this.once('down')) {
      startTrick(sim, 'happy');
      this.renderer.effects.hearts(sim.x, sim.y + 0.7, sim.z, 6);
      this.play('reindeer');
    }
    this.draw(dt, petPose(sim));
  }

  draw(dt, pose) {
    const { deer } = this;
    const { x, y, z } = deer.group.position;
    deer.dark = Math.max(this.night, this.sim ? 0 : 0.5);
    deer.update(dt, pose);
    this.renderer.placeShadow(deer.shadow, x, y, z, 1);
  }

  // Gold and red sparkles after it, through the air.
  trail(dt) {
    if (!this.deer || (this.sim && !this.leaving && this.sim.mode !== 'fly')) return;
    const { x, y, z } = this.deer.group.position;
    if (!nearYou(this.g, { x, y, z }, 60)) return;
    this.glitter = (this.glitter ?? 0) + dt * 55;
    while (this.glitter >= 1) {
      this.glitter -= 1;
      this.renderer.effects.add('sparkle', x + (Math.random() - 0.5) * 0.25, y + 0.15 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.25, { vx: (Math.random() - 0.5) * 0.5, vy: -0.25 - Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5, size: 0.12 + Math.random() * 0.16, life: 0.8 + Math.random() * 0.7, spin: 3, color: ['#ffe680', '#ffffff', '#ffd24a', '#ff9aa8'][Math.floor(Math.random() * 4)] });
    }
  }

  dust(n, r) {
    const { at } = this;
    if (nearYou(this.g, at, 40)) for (let i = 0; i < n; i++) this.view.puff(at.x + Math.sin((i / n) * TAU) * r, at.y - 0.05, at.z + Math.cos((i / n) * TAU) * r, 0.26, 0.25 - i / n);
  }

  // ------------------------------------------------ and after

  // Its owner takes it along: the reindeer as it is just now, for the pet it
  // becomes (game.js syncPet), and none of it left here but the box.
  take() {
    this.taken = true;
    if (!this.deer || this.leaving) return null;
    const { deer } = this;
    if (!this.sim) {
      const { x, y, z } = deer.group.position;
      this.sim = makePet('reindeer', x, y, z, { yaw: deer.group.rotation.y, seed: this.pid + 7 });
      Object.assign(this.sim, { mode: 'fly', state: 'fly' });
    }
    const { sim } = this;
    this.drop();
    this.t0 = Math.min(this.t0, performance.now() - (WHEN.done + 0.1) * 1000);
    return { sim, model: deer };
  }

  // Off to wait for its owner at home: up into the sky and away.
  leave() {
    if (!this.deer) return;
    this.leaving = 0.001;
    this.away = this.deer.group.rotation.y;
    this.play('sleighbells', { near: 0.8, n: 5 });
  }

  flyOff(dt) {
    this.leaving += dt;
    const g = this.deer.group.position;
    const fast = Math.min(9, 1 + this.leaving * 5);
    g.x += Math.sin(this.away) * fast * dt;
    g.z += Math.cos(this.away) * fast * dt;
    g.y += fast * 0.75 * dt;
    this.deer.group.rotation.y = this.away;
    this.draw(dt, 'fly');
    if (this.leaving > 3.2) this.drop();
  }

  drop() {
    this.deer?.dispose();
    this.deer = null;
  }

  // Straight to the end of it, the reindeer beside whoever it is for (the island
  // came anew: what was where may have moved).
  skip() {
    this.box?.dispose();
    this.box = null;
    if (this.age < WHEN.done) {
      this.t0 = performance.now() - WHEN.done * 1000;
      for (const [key] of SAYS) this.done.add(key);
      this.done.add('bursts');
    }
    if (this.leaving) this.drop();
    else {
      this.deer ??= this.makeDeer();
      this.deer.group.visible = true;
      this.sim = null;
      this.done.add('skipped');
      if (this.deer.group.parent !== this.renderer.entities) this.renderer.entities.add(this.deer.group, this.deer.shadow);
    }
  }

  dispose() {
    this.lookBack();
    this.box?.dispose();
    this.box = null;
    this.drop();
  }
}

const nearYou = (g, { x, y, z }, d) => g.near(x, y, z, d);
