// On foot for the automatic mode (pilot.js): walking to places over the
// island (path.js), keeping out of whatever is about to come down, and
// fighting what is in the way — with the same legs, jump and arm you have. It
// only ever asks for what the keys ask for (which way, jump, run) and for a
// swing when one is ready; nothing here knows anything your screen does not
// show: the rings and strips on the ground, and how each monster stands.
import { bodyOf, GHOST_FIRE, highUp, ARM_REACH, bopGap, kindOf, moleUnder, POUNCE, SPORES, stompOf } from '../shared/monsters.js';
import { BEASTS } from '../shared/beasts.js';
import { isBoss, planOf } from '../shared/bosses.js';
import { isAimed, wornWeapon } from '../shared/shop.js';
import { Paths } from './path.js';

// A way is looked for again this often (ms), or sooner if where it goes has
// moved this far; one that came to nothing, this often.
const AGAIN_MS = 4000;
const MOVED = 1.2;
const NO_WAY_MS = 1500;
// Hardly getting on for this long (s): a jump; this many jumps: another way.
const STUCK_SECS = 0.5;
const STUCK_JUMPS = 3;
const AVOID_MS = 20000;
// Something coming is noticed this long after it shows (ms): nobody is quicker.
const NOTICE_MS = 180;
// How far round a ring or a strip to keep out of it.
const EDGE = 0.55;
// A monster nothing came off in this long while fighting it (ms) is left
// alone for this long.
const NO_GOOD_MS = 12000;
const LEAVE_MS = 30000;

// A swing lands this much after it starts, whoever comes nearer meanwhile (s).
const LEAD = 0.12;
// What the screen shows of a monster is this far behind (s), besides; and it
// is given this much room (side to side).
const LAG = 0.1;
const ROOM = 1.2;

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// How far a monster's move of this kind reaches, by its plan (bosses.js,
// beasts.js).
function reachOf(kind, move, otherwise) {
  const plan = planOf(kind) ?? BEASTS[kind];
  const list = (plan?.moves ?? []).filter((m) => m.move === move && Number.isFinite(m.reach));
  return list.length ? Math.max(...list.map((m) => m.reach)) : otherwise;
}

export class Foot {
  constructor(game) {
    this.g = game;
    this.world = game.world;
    this.paths = new Paths(game.world);
    // What is coming: rings { x, y, z, r, from, until } and strips { x, y,
    // z, yaw, d, w, from, until }, by when.
    this.threats = [];
    this.route = null;
    this.stuck = { at: null, secs: 0, jumps: 0 };
    this.left = new Map();
    this.target = null;
    this.reset();
  }

  reset() {
    this.wish = { x: 0, z: 0, jump: false, run: true, down: false };
    // Where it is headed, for the camera: the way of the walk, not each step.
    this.heading = null;
  }

  get body() {
    return this.g.me.body;
  }

  // ------------------------------------------------ what is coming

  // The island's news of a move being made (game.js receive).
  hear(msg, now) {
    if (msg.t !== 'mfx') return;
    const ms = Math.min(4000, Math.max(100, Number(msg.ms) || 1000));
    const r = Math.min(9, Math.max(0.5, Number(msg.r) || 2));
    const add = (t) => this.threats.push({ from: now + NOTICE_MS, until: now + ms + 120, ...t });
    if (msg.kind === 'hurl' && Array.isArray(msg.to)) for (const [x, y, z] of msg.to.slice(0, 8)) add({ x, y, z, r });
    else if (msg.kind === 'leap') add({ x: msg.x, y: msg.y, z: msg.z, r });
    else if (msg.kind === 'rear') add({ x: msg.x, y: msg.y, z: msg.z, yaw: Number(msg.yaw) || 0, d: Math.min(24, Number(msg.d) || 10), w: Math.min(4, Number(msg.w) || 2), until: now + ms + (Number(msg.d) || 10) * 90 });
  }

  // Everything to keep out of now: what was heard of, and what each monster
  // is winding up for, as it stands.
  dangers(now) {
    this.threats = this.threats.filter((t) => now < t.until);
    const list = this.threats.filter((t) => now >= t.from);
    for (const [, e] of this.g.monsters) {
      const state = e.snaps.at(-1)?.state;
      const springs = state === 'crouch' || state === 'pounce';
      if (state !== 'stomp' && state !== 'puff' && state !== 'breathe' && !springs) continue;
      const p = e.model.group.position;
      if (flat(p, this.body) > 14) continue;
      if (springs) {
        // (The red strip a pounce goes along.)
        const { radius } = bodyOf(e.kind);
        list.push({ x: p.x, y: p.y, z: p.z, yaw: e.snaps.at(-1).yaw ?? 0, d: (kindOf(e.kind).pounce?.far ?? POUNCE.far) + radius, w: radius * 2 + 0.5 });
        continue;
      }
      if (state === 'stomp') list.push({ x: p.x, y: p.y, z: p.z, r: reachOf(e.kind, 'stomp', stompOf(e.kind)?.reach ?? 4.5), stomp: true });
      else if (state === 'puff') list.push({ x: p.x, y: p.y, z: p.z, r: reachOf(e.kind, 'puff', SPORES.reach) });
      else list.push({ x: p.x, y: p.y, z: p.z, yaw: e.snaps.at(-1).yaw ?? 0, d: reachOf(e.kind, 'breath', GHOST_FIRE.reach), w: 2, fan: 0.5 });
    }
    return list;
  }

  // How deep in any of them (x, z) is: 0 clear of them all.
  depth(list, x, z) {
    let deep = 0;
    for (const t of list) {
      if (Math.abs(this.body.y - t.y) > 4) continue;
      const dx = x - t.x;
      const dz = z - t.z;
      if (t.yaw === undefined) {
        deep = Math.max(deep, t.r + EDGE - Math.hypot(dx, dz));
        continue;
      }
      const along = dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw);
      const side = Math.abs(dx * Math.cos(t.yaw) - dz * Math.sin(t.yaw));
      if (along < -1 || along > t.d + EDGE) continue;
      deep = Math.max(deep, t.w / 2 + Math.max(0, along) * (t.fan ?? 0) + EDGE - side);
    }
    return Math.max(0, deep);
  }

  // Which way to step to be clear of it all: { x, z }, or null if there is
  // nothing to step out of (or nowhere better).
  dodge(now) {
    const list = this.dangers(now);
    this.coming = list;
    const b = this.body;
    const here = this.depth(list, b.x, b.z);
    if (!here) return null;
    let best = null;
    let least = here * 3;
    const level = { x: b.x, y: Math.round(b.y), z: b.z };
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [ux, uz] = [Math.sin(a), Math.cos(a)];
      for (const far of [1.2, 2.4, 4, 6]) {
        const [x, z] = [b.x + ux * far, b.z + uz * far];
        const cost = this.depth(list, x, z) * 3 + far * 0.4 + (this.crowd(x, z) ? 1.5 : 0);
        if (cost >= least || !this.paths.straight(level, { x, z })) continue;
        least = cost;
        best = { x: ux, z: uz };
      }
    }
    return best;
  }

  // Whether a monster stands about there.
  crowd(x, z) {
    for (const [, e] of this.g.monsters) {
      const p = e.model.group.position;
      if (Math.hypot(p.x - x, p.z - z) < bodyOf(e.kind).radius + 1 && Math.abs(p.y - this.body.y) < 2) return true;
    }
    return false;
  }

  // ------------------------------------------------ walking

  // On the way to goal (or to whichever of several is the nearest to get
  // to): { x, y, z, near, tall }. 'there' once at it, 'going', or 'none' with
  // no way there (then as near as one can get).
  go(goals, now, { run = true } = {}) {
    const list = Array.isArray(goals) ? goals : [goals];
    if (!list.length) return 'none';
    const b = this.body;
    const at = list.findIndex((g) => flat(g, b) <= (g.near ?? 0.8) && Math.abs(b.y - g.y) <= (g.tall ?? 1.6) + 0.4);
    if (at >= 0) {
      this.route = null;
      this.at = at;
      return 'there';
    }
    const r = this.route;
    const moved = !r || r.goals.length !== list.length || list.some((g, i) => flat(g, r.goals[i]) > MOVED || Math.abs(g.y - r.goals[i].y) > MOVED);
    if (moved || now >= r.again || r.off) {
      // (A goal on the move, only so often.)
      if (!r || r.off || now - r.at > 350) this.plan(list, now);
    }
    const way = this.route;
    if (!way?.cells.length) return 'none';
    this.follow(way, run);
    return way.goal < 0 && way.done ? 'none' : 'going';
  }

  plan(goals, now) {
    const found = this.paths.route(this.body, goals, { now });
    this.route = { ...found, goals: goals.map((g) => ({ ...g })), at: now, again: now + (found.goal < 0 ? NO_WAY_MS : AGAIN_MS), i: 0, done: false };
    this.goal = found.goal;
  }

  // Steps along a way: at the furthest of its next cells that can be walked
  // straight to, up and down its steps one at a time.
  follow(way, run) {
    const b = this.body;
    const { cells } = way;
    // Where along it: the nearest cell of the next few.
    let best = Infinity;
    for (let k = Math.max(0, way.i - 1); k < Math.min(cells.length, way.i + 6); k++) {
      const d = flat(cells[k], b) + Math.abs(cells[k].y - b.y) * 0.5;
      if (d < best - 0.01) [best, way.i] = [d, k];
    }
    if (best > 2.6) way.off = true;
    let to = Math.min(cells.length - 1, way.i + 1);
    if (way.i >= cells.length - 1) {
      // At the end of it: right up to the goal itself, if that is the one.
      const g = way.goal >= 0 ? way.goals[way.goal] : null;
      way.done = flat(cells.at(-1), b) < 0.5;
      const aim = g && flat(g, cells.at(-1)) < 1.5 ? g : cells.at(-1);
      this.toward(aim, run && flat(aim, b) > 1);
      return;
    }
    const level = Math.round(b.y);
    if (b.onGround && cells[way.i].y === level) {
      while (to + 1 < cells.length && to - way.i < 8 && cells[to + 1].y === level && this.paths.straight({ x: b.x, y: level, z: b.z }, cells[to + 1])) to++;
    }
    const next = cells[to];
    this.toward(next, run);
    const ahead = cells[Math.min(cells.length - 1, way.i + 7)];
    const d = flat(ahead, b);
    if (d > 1.5) this.heading = { x: (ahead.x - b.x) / d, z: (ahead.z - b.z) / d };
    // Up a step by hand for whoever has that turned off.
    if (!this.g.profile.settings.autoJump && !this.g.ramps && next.y > b.y + 0.4 && flat(next, b) < 1.3) this.wish.jump = true;
  }

  toward(p, run = true) {
    const b = this.body;
    const d = flat(p, b);
    if (d < 0.05) return;
    Object.assign(this.wish, { x: (p.x - b.x) / d, z: (p.z - b.z) / d, run });
  }

  // ------------------------------------------------ fighting

  state(e) {
    return e.snaps.at(-1)?.state ?? 'idle';
  }

  // Whether it stays up there, out of anybody's reach (one that only comes down
  // to bump you can be bopped as it does).
  staysUp(e) {
    return highUp(e.kind, e.hearts ?? Infinity) && !(kindOf(e.kind).hover?.low < 2);
  }

  // Whether a monster can be bopped at all by someone on the ground.
  foe(id, e, now) {
    if (!e?.model?.group.visible || e.kind === 'nest') return false;
    if (this.staysUp(e) || moleUnder(e.kind, this.state(e))) return false;
    if (kindOf(e.kind).shut && this.state(e) === 'idle') return false;
    return !(now < (this.left.get(id) ?? 0));
  }

  // The nearest one to fight within `far` of p (and, given one, that also
  // passes `fits`): [id, entry, distance from you] or null.
  nearest(now, { from = this.body, far = 8, tall = 4, fits = null } = {}) {
    let best = null;
    for (const [id, e] of this.g.monsters) {
      if (!this.foe(id, e, now)) continue;
      const p = e.model.group.position;
      if (flat(p, from) > far || Math.abs(p.y - from.y) > tall || (fits && !fits(e, id))) continue;
      // (The one it is at already, unless another is a good deal nearer.)
      const d = flat(p, this.body) - bodyOf(e.kind).radius - (this.target?.id === id ? 1.2 : 0);
      if (!best || d < best[2]) best = [id, e, d];
    }
    return best;
  }

  get reach() {
    return ARM_REACH + (wornWeapon(this.g.profile.data.gear)?.reach ?? 0);
  }

  // At a monster: up to it, a swing each time one is ready, and out of its
  // arms in between.
  fight(id, e, now) {
    const { g } = this;
    const b = this.body;
    const p = e.model.group.position;
    const size = bodyOf(e.kind);
    // (A lair's boss has his hearts told apart: game.js adventureNews.)
    const boss = isBoss(e.kind) && g.adventure?.king;
    const hearts = boss ? boss.hearts : e.hearts;
    if (this.target?.id !== id) this.target = { id, since: now, hearts };
    else if (hearts !== this.target.hearts) Object.assign(this.target, { since: now, hearts });
    else if (!boss && now - this.target.since > NO_GOOD_MS) {
      this.left.set(id, now + LEAVE_MS);
      this.target = null;
      return;
    }
    // (Something to aim in hand: back to something to swing.)
    if (isAimed(wornWeapon(g.profile.data.gear))) g.swapAimed();
    const d = flat(p, b) || 1;
    const gap = Math.max(0, d - size.radius - 0.3);
    const reach = this.reach;
    const [ux, uz] = [(p.x - b.x) / d, (p.z - b.z) / d];
    this.heading = d > 2 ? { x: ux, z: uz, fight: true } : this.heading && { ...this.heading, fight: true };
    const v = this.speedOf(e);
    const inReach = bopGap(b, { x: p.x, y: p.y, z: p.z, radius: size.radius, height: size.height }, reach - 0.1) !== null || bopGap(b, { x: p.x + v.x * LEAD, y: p.y, z: p.z + v.z * LEAD, radius: size.radius, height: size.height }, reach - 0.1) !== null;
    if (inReach && g.attackReady() && !g.dizzy) {
      g.me.yaw = Math.atan2(ux, uz);
      g.attack();
    }
    const state = this.state(e);
    const sleepy = state === 'dazed' || state === 'heap' || state === 'giggle';
    const level = { x: b.x, y: Math.round(b.y), z: b.z };
    if (d > 7 || Math.abs(p.y - b.y) > (kindOf(e.kind).flies ? 5 : 0.9) || (p.y - b.y < 1.5 && !this.paths.straight(level, { x: b.x + ux * Math.max(0, d - size.radius - 0.6), z: b.z + uz * Math.max(0, d - size.radius - 0.6) }))) {
      this.go({ x: p.x, y: Math.round(p.y), z: p.z, near: Math.max(1, size.radius + 0.9), tall: 2.2 }, now);
      return;
    }
    // Near: in to an arm's length as a swing comes ready, a step further off
    // in between, and never into the arms of any of them.
    const soon = g.attackWait() < 160;
    // (One coming at you comes into reach by itself; from under one high up
    // that is about to come down, well away.)
    const closing = -(v.x * ux + v.z * uz);
    const high = p.y - b.y > 1.5;
    const want = high ? 7 : sleepy ? reach * 0.55 : soon && closing < 1.5 ? reach * 0.8 : reach + 0.5;
    this.footwork(p, size.radius + 0.3 + want, now);
  }

  // How a monster is moving (blocks a second), by where it was last seen.
  speedOf(e) {
    const a = e.snaps.at(-3) ?? e.snaps.at(-2);
    const z = e.snaps.at(-1);
    const secs = a && z ? (z.t - a.t) / 1000 : 0;
    return secs > 0.02 ? { x: (z.x - a.x) / secs, z: (z.z - a.z) / secs, at: z } : { x: 0, z: 0, at: z ?? null };
  }

  // The best step from here to be `want` from p (between middles) in a moment,
  // clear of every monster about.
  footwork(p, want, now) {
    const b = this.body;
    const level = { x: b.x, y: Math.round(b.y), z: b.z };
    const foes = [];
    for (const [id, e] of this.g.monsters) {
      if (!this.foe(id, e, now) || this.state(e) === 'giggle') continue;
      const q = e.model.group.position;
      if (flat(q, b) > 8 || Math.abs(q.y - b.y) > 2.5) continue;
      const v = this.speedOf(e);
      const at = v.at ?? q;
      foes.push({ x: at.x, z: at.z, vx: v.x, vz: v.z, r: bodyOf(e.kind).radius + 0.45, still: this.state(e) === 'dazed' });
    }
    const coming = this.dangers(now);
    let best = null;
    let least = Infinity;
    for (let k = -1; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const [ux, uz] = k < 0 ? [0, 0] : [Math.sin(a), Math.cos(a)];
      // (Steady on, rather than to and fro.)
      let cost = (k < 0 ? 0.05 : 0.1) - (this.step ? (ux * this.step.x + uz * this.step.z) * 0.15 : 0);
      // (Where it has each of them a moment from now, and a bit after that.)
      for (const secs of [0.18, 0.4]) {
        const [x, z] = [b.x + ux * 6.5 * secs, b.z + uz * 6.5 * secs];
        for (const f of foes) {
          const clear = Math.hypot(f.x + f.vx * (secs + LAG) - x, f.z + f.vz * (secs + LAG) - z) - f.r;
          if (!f.still) cost += clear < 0.1 ? 6 : clear < ROOM ? (ROOM - clear) * 3 : 0;
        }
        cost += this.depth(coming, x, z) * 3;
        cost += Math.abs(Math.hypot(p.x - x, p.z - z) - want) * (secs < 0.3 ? 1 : 0.4);
      }
      if (cost >= least) continue;
      if (k >= 0 && !this.paths.straight(level, { x: b.x + ux * 1.6, z: b.z + uz * 1.6 })) continue;
      least = cost;
      best = { x: ux, z: uz };
    }
    this.step = best;
    if (best) Object.assign(this.wish, { ...best, run: true });
  }

  // ------------------------------------------------ each frame

  // After whatever is to be done has said where to: out of what is coming
  // first of all, and unstuck.
  finish(now, dt) {
    const b = this.body;
    const out = this.dodge(now);
    if (out) Object.assign(this.wish, { x: out.x, z: out.z, run: true });
    // Nowhere to get to in time, and a stomp about to land: over it.
    for (const t of this.coming) {
      if (!t.stomp || !this.depth([t], b.x, b.z)) continue;
      const [, boss] = [...this.g.monsters].find(([, e]) => flat(e.model.group.position, t) < 0.1) ?? [];
      const snaps = boss?.snaps ?? [];
      const [s, r] = [snaps.at(-1), snaps.at(-2)];
      if (s && r && s.y < r.y - 0.1 && b.onGround) this.wish.jump = true;
    }
    if (b.inWater || b.inLava) this.wish.jump = true;
    const going = Boolean(this.wish.x || this.wish.z);
    const s = this.stuck;
    if (!going || !s.at || flat(s.at, b) > 0.35) {
      if (going && s.at && s.jumps && flat(s.at, b) > 1) s.jumps = 0;
      if (!going || !s.at || s.secs > 0 || flat(s.at, b) > 1) Object.assign(s, { at: { x: b.x, y: b.y, z: b.z }, secs: 0 });
      return;
    }
    s.secs += dt;
    if (s.secs < STUCK_SECS) return;
    this.wish.jump = true;
    if (s.secs < STUCK_SECS + 0.15) return;
    s.secs = 0;
    if (++s.jumps < STUCK_JUMPS) return;
    s.jumps = 0;
    const way = this.route;
    const next = way?.cells[Math.min(way.cells.length - 1, way.i + 1)];
    if (next) this.paths.avoid(next, now + AVOID_MS);
    if (way) way.off = true;
  }
}
