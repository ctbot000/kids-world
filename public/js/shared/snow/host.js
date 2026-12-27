// The snow of a Real Snow Island as its host keeps it (shared/room.js): what
// each player does to it, checked, done, and passed on to the others.
//
// Whoever does something has done it on their own page already, without
// waiting; so two people with their hands on the same spot at once have each
// done theirs first, and their snow is not quite the same. Bricks touched by
// more than one of them in so short a time are sent to everyone as they are
// here, once hands are off them.
import { EMPTY } from './field.js';
import { DROP, LUMP, onField } from './strokes.js';
import { GONE, HOLD, isSnowland, PULL, PUT, placeOf, ROLL, Snow, SPLAT, validAct } from './index.js';
import { RoughFoot } from './walk.js';

// How far from themselves anyone can reach (blocks), with some to spare for
// how far they have walked since their page last said where they are.
const REACH = 8;
// (A ball that has got away down a hill is still its own page's to roll; and
// a snowball bursts, and leaves a little of itself, further off.)
const FAR = 90;
const LITTLE = 9;
const reachOf = (act) => (act[0] === SPLAT || (act[0] === LUMP && act[4] <= LITTLE) ? FAR : act[0] === DROP ? REACH + 6 : REACH);
// How many acts a second, and how many at once after a rest.
const RATE = 90;
const BURST = 260;
// Hands on the same brick within this long of one another: it wants healing,
// that long after the last of them.
const TOGETHER_MS = 2500;
const HEAL_MS = 900;
// A ball is whoever's rolled it, for this long since they last did.
const OWN_MS = 700;
// How much of what each has made can be taken back: so many goes at it, and
// so many bricks in all of them.
const GOES = 24;
const GOES_BRICKS = 1200;
// What someone holds (HOLD), if it is a big ball: to make a snowball is
// nothing to take back.
const heavy = (hold) => (hold?.[0] === 3 ? hold : null);

export class SnowHost {
  constructor(snow) {
    this.snow = snow;
    snow.world.foot = new RoughFoot(snow.world, snow.field);
    // Who touched a brick last, and when; and those to send again, by when.
    this.hands = new Map();
    this.heal = new Map();
    this.budget = new Map();
    // What each player did last, go by go: { go, bricks (by key: [as it was,
    // as it is]), bits and balls (by id, the same), hold (the same, of a big
    // ball in their arms) }.
    this.goes = new Map();
  }

  // Its own, for an island that has one: from what nature made (`wild`) or
  // from a save.
  static of(world, { wild = null, save = null } = {}) {
    if (!isSnowland(world)) return null;
    return new SnowHost(save ? Snow.load(world, save, wild) : new Snow(world, { wild }));
  }

  // Acts from a player p at p.s; mayBuild: whether they may build here. Gives
  // those done, to pass on, and what to tell the player whose page has got
  // ahead of itself: bricks to put back, and balls.
  // go: which go at it they belong to, a number that goes up (one press of
  // the button, say), for undo().
  take(p, acts, now, mayBuild, go = 0) {
    const { snow } = this;
    const log = (snow.field.log = new Map());
    const was = { bits: new Map(snow.bits), balls: new Map([...snow.balls].map(([id, b]) => [id, { ...b }])), hold: heavy(p.hold) };
    const b = this.budget.get(p.id) ?? { left: BURST, at: now };
    b.left = Math.min(BURST, b.left + ((now - b.at) / 1000) * RATE);
    b.at = now;
    this.budget.set(p.id, b);
    const done = [];
    const back = [];
    let refused = false;
    snow.field.fresh.clear();
    for (const act of Array.isArray(acts) ? acts.slice(0, BURST) : []) {
      if (!validAct(act, snow.world)) continue;
      const what = act[0];
      if (b.left < 1) {
        refused = true;
        break;
      }
      b.left--;
      const at = placeOf(act);
      const far = at ? Math.hypot(at[0] - p.s[0], at[2] - p.s[2]) : 0;
      const makes = onField(act) || what === PUT || what === PULL;
      if (makes && !mayBuild) {
        refused = true;
        continue;
      }
      if (what === ROLL) {
        const ball = snow.balls.get(act[1]);
        const theirs = ball && ball.by === p.id;
        if (far > (theirs ? FAR : REACH + 4)) continue;
        if (ball && !theirs && now - ball.touched < OWN_MS) {
          back.push(Snow.roll(ball));
          continue;
        }
        snow.apply(act);
        const now_ = snow.balls.get(act[1]);
        if (!now_) {
          back.push([GONE, act[1], 0]);
          continue;
        }
        now_.by = p.id;
        now_.touched = now;
        done.push(act);
        continue;
      }
      if (what === GONE) {
        if (!snow.balls.has(act[1])) continue;
      } else if (what === PULL) {
        const bit = snow.bits.get(act[1]);
        if (!bit || Math.hypot(bit.x - p.s[0], bit.z - p.s[2]) > REACH) continue;
      } else if (what === HOLD) {
        p.hold = act[1] ? act.slice(1) : null;
      } else if (far > reachOf(act)) continue;
      snow.apply(act);
      // (Stuck on snow that someone has dug away meanwhile.)
      const bit = what === PUT ? snow.bits.get(act[1]) : null;
      if (bit && !bit.ground && !snow.holds(bit)) {
        snow.apply([PULL, bit.id]);
        back.push([PULL, bit.id]);
        continue;
      }
      done.push(act);
    }
    snow.field.log = null;
    this.remember(p.id, go, log, was, heavy(p.hold));
    this.touched(p.id, now);
    return { done, back, refused };
  }

  // Notes what has changed in a go.
  remember(pid, go, log, was, hold = null) {
    const { snow } = this;
    const changed = (before, after, same) => {
      const out = [];
      for (const [id, b] of before) if (!after.has(id)) out.push([id, b, null]);
      for (const [id, b] of after) if (!before.has(id)) out.push([id, null, b]);
        else if (!same(before.get(id), b)) out.push([id, before.get(id), b]);
      return out;
    };
    const bits = changed(was.bits, snow.bits, (a, b) => a === b);
    // (Of balls, only that they came or went: not where they rolled.)
    const balls = changed(was.balls, snow.balls, () => true);
    const lifted = was.hold !== hold;
    if (!log.size && !bits.length && !balls.length && !lifted) return;
    const goes = this.goes.get(pid) ?? [];
    this.goes.set(pid, goes);
    let last = goes.at(-1);
    if (!last || last.go !== go) goes.push((last = { go, bricks: new Map(), bits: new Map(), balls: new Map() }));
    const add = (map, id, before, after) => map.set(id, [map.has(id) ? map.get(id)[0] : before, after]);
    for (const [key, before] of log) add(last.bricks, key, before, snow.field.bricks.get(key) ?? null);
    for (const [id, a, b] of bits) add(last.bits, id, a, b);
    for (const [id, a, b] of balls) add(last.balls, id, a, b);
    if (lifted) last.hold = [last.hold ? last.hold[0] : (was.hold ?? null), hold];
    let sum = 0;
    for (let i = goes.length - 1; i >= 0; i--) {
      sum += goes[i].bricks.size;
      if (goes.length - i > GOES || (sum > GOES_BRICKS && i < goes.length - 1)) {
        goes.splice(0, i + 1);
        break;
      }
    }
  }

  // Takes back what a player did in their last go, wherever nobody has had
  // their hands on it since: a ball stacked on another is back in their arms,
  // one they lifted back where it lay. Gives the bricks and the acts to tell
  // everyone, and what they hold now (HOLD, or null: as before); or null if
  // there is nothing to take back.
  undo(p) {
    const { snow } = this;
    const last = this.goes.get(p.id)?.pop();
    if (!last) return null;
    // (A snowball in the hand is no matter: it is let go of.)
    if (last.hold && String(heavy(p.hold) ?? '') !== String(last.hold[1] ?? '')) return null;
    const { H, D } = snow.world;
    const same = (a, b) => a === b || (a && b && a.d === b.d && a.c === b.c);
    const keys = [];
    for (const [key, [before, after]] of last.bricks) {
      if (!same(snow.field.bricks.get(key) ?? null, after)) continue;
      const y = key % H;
      const xz = (key - y) / H;
      const z = xz % D;
      // (Not where something has been built since.)
      if (before && !snow.field.open((xz - z) / D, y, z)) continue;
      if (before) snow.field.put(key, before.x, before.y, before.z, before.d, before.c, before.wild);
      else snow.field.put(key, (xz - z) / D, y, z, EMPTY, null);
      keys.push(key);
    }
    const acts = [];
    for (const [id, [before, after]] of last.balls) {
      if (before && !snow.balls.has(id)) acts.push(Snow.roll({ ...before, moving: false }));
      else if (!before && after && snow.balls.has(id)) acts.push([GONE, id, 0]);
    }
    for (const [id, [before, after]] of last.bits) {
      if (after && snow.bits.has(id)) acts.push([PULL, id]);
      if (before) acts.push(Snow.put(before));
    }
    for (const act of acts) snow.apply(act);
    snow.loosen();
    snow.field.fresh.clear();
    let hold = null;
    if (last.hold) {
      p.hold = last.hold[0];
      hold = [HOLD, ...(p.hold ?? [0, 0, 0])];
    }
    return { bricks: snow.bricks(keys), acts, hold };
  }

  // Notes whose hands were on the bricks just changed.
  touched(pid, now) {
    const { fresh } = this.snow.field;
    for (const key of fresh) {
      const last = this.hands.get(key);
      if ((last && last.pid !== pid && now - last.at < TOGETHER_MS) || this.heal.has(key)) this.heal.set(key, now + HEAL_MS);
      this.hands.set(key, { pid, at: now });
    }
    fresh.clear();
  }

  // Snows on for dt seconds. Gives the bricks to send everyone, if any.
  step(dt, now) {
    this.snow.blanket.step(dt);
    this.snow.blanket.fresh.clear();
    if (this.hands.size > 4000) for (const [key, h] of this.hands) if (now - h.at > TOGETHER_MS) this.hands.delete(key);
    const due = [];
    for (const [key, at] of this.heal) {
      if (at > now || due.length > 60) continue;
      due.push(key);
      this.heal.delete(key);
    }
    return due.length ? this.snow.bricks(due) : null;
  }

  // The bricks round a place, to put someone's page right.
  around(x, z, r = REACH) {
    const keys = [];
    for (const b of this.snow.field.bricks.values()) if (Math.abs(b.x + 0.5 - x) < r && Math.abs(b.z + 0.5 - z) < r) keys.push(b.key);
    return this.snow.bricks(keys);
  }

  // Everything, for whoever has just come.
  welcome() {
    return this.snow.save();
  }
}
