// 🤖 The automatic mode of Adventure Isle: switched on (U, or the button by
// your HP), you play by yourself — walk, fight, free the camps, beat the boss
// and go on to the next stage — till you switch it off. Whatever you do with
// your own hands comes first: it lets go while you walk or jump yourself, and
// takes up again a moment after you stop.
//
// Only a stage you have beaten before is played so, and each takes an Auto
// Token (shared/shop.js), bought with coins: spent as it starts on the stage,
// and good there however often you switch it off and on.
//
// It plays as you do, by what the game hears from the keys (input.js): each
// frame main.js gives the game what drive() returns in place of the real
// input, which is the real one with its moves put in. How each kind of
// chapter is played is a driver's to say: camps.js, quests.js, battles.js,
// nod.js, book.js and gig.js.
import { Foot } from './foot.js';
import { battles } from './battles.js';
import { BookDriver } from './book.js';
import { camps } from './camps.js';
import { GigDriver } from './gig.js';
import { NodDriver } from './nod.js';
import { quests } from './quests.js';

// It takes up again this long after your hands let go (ms).
const HANDS_MS = 1500;
// The camera comes round behind you this quickly (a share of the way a
// second), and not for this long after you turned it yourself.
const TURN = 1.1;
const LOOK_MS = 5000;
// A potion is drunk with no more of your HP left than this, no oftener than that.
const LOW = 0.25;
const DRINK_MS = 4000;
// The windows that come by themselves between one thing and the next are
// closed after this long (ms): time to read them.
const READ_MS = { story: 7000, show: 9000, rate: 15000 };

// A portal to the next stage is left open this long to be seen before it
// walks in (ms), and it goes in from wherever it is after this long, should
// something be in the way.
const PORTAL_MS = 4000;
const PORTAL_LATE_MS = 20000;

// Out of HP this many times on a stage: time for some help.
const DOWNS = 4;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

export class Pilot {
  // ui: for the windows it closes; input: the real one (input.js).
  constructor({ ui, input, renderer }) {
    this.ui = ui;
    this.input = input;
    this.renderer = renderer;
    this.on = false;
    this.game = null;
    this.driver = null;
    this.handsAt = -Infinity;
    this.lookAt = -Infinity;
    this.drankAt = -Infinity;
    this.window = null;
  }

  // Whether there is anything here for it to play: a chapter of Adventure
  // Isle, not watched, nor a duel (that is between you and a soul).
  can(g = this.ui.game) {
    return Boolean(g?.shared && g.adventure && !g.adventure.duel && !g.watching);
  }

  // Why it may not play this stage: 'new' (never beaten by you), 'token' (none
  // left for it), or '' when it may.
  barred(g = this.ui.game) {
    const { beaten, autos, autoAt } = g.profile.data;
    if (!beaten.includes(g.adventure.story?.key)) return 'new';
    return autos > 0 || autoAt === this.place(g) ? '' : 'token';
  }

  // This stage, on this island, as its token is remembered.
  place(g) {
    const { journey, stage } = g.adventure;
    return `${g.code}:${journey ?? 1}:${stage}`;
  }

  toggle() {
    const g = this.ui.game;
    if (!this.on && !this.can(g)) return false;
    const why = this.on ? '' : this.barred(g);
    if (why) this.refused?.(why);
    else this.set(!this.on);
    return true;
  }

  // why: what stopped it, when it was not you (barred).
  set(on, why = '') {
    if (this.on === on) return;
    this.on = on;
    this.driver?.stop?.();
    this.driver = null;
    this.handsAt = -Infinity;
    this.paid = '';
    this.changed?.(on, why);
  }

  // Looking about by hand: the camera is theirs for a while.
  looked() {
    this.lookAt = performance.now();
  }

  // The island's news, before the game has it.
  hear(msg) {
    const now = performance.now();
    this.driver?.hear?.(msg, now);
    const g = this.game;
    if (msg.t !== 'bump' || msg.pid !== g?.pid || !(msg.home || msg.dizzy)) return;
    this.driver?.down?.(now);
    // Knocked out again and again on one stage: what would help, said once.
    const stage = g.adventure?.story?.n;
    if (this.tired?.stage !== stage) this.tired = { stage, downs: 0 };
    if (++this.tired.downs === DOWNS) g.emit('toast', { icon: '🤖', text: 'This stage is a tough one for me! A mightier weapon from the 🛒 shop, or a few 🧪 potions, would help.' });
  }

  // What the game is to hear of the keys this frame.
  drive(g, input, dt) {
    if (!this.on || !this.can(g)) return input;
    const now = performance.now();
    // A stage it has not started on yet: its token, or that is that. (None
    // for one that is won already: there is nothing left to play.)
    if (!g.adventure.won && this.paid !== this.place(g)) {
      const why = this.barred(g);
      if (why) {
        this.set(false, why);
        return input;
      }
      this.paid = this.place(g);
      const had = g.profile.data.autos;
      g.profile.useAuto(this.paid);
      if (g.profile.data.autos < had) this.spent?.(g.profile.data.autos);
    }
    if (this.game !== g) {
      this.game = g;
      this.driver = null;
      g.heard = (msg) => this.hear(msg);
    }
    if (this.hands(input) || this.driver?.hands?.()) this.handsAt = now;
    this.busy = now - this.handsAt < HANDS_MS;
    const play = this.driver?.fits(g) ? this.driver : (this.driver?.stop?.(), (this.driver = this.pick(g)));
    if (this.busy || !play || this.ui.modalOpen) {
      play?.rest?.(now);
      return input;
    }
    this.sip(g, now);
    const wish = this.leave(g, play, now) ?? play.step(now, dt) ?? {};
    return this.keys(g, input, wish, dt, now);
  }

  // The stage won and a portal open to the next (portal-view.js): into it, as
  // each kind of chapter walks. Null with none to go to yet.
  leave(g, play, now) {
    const portal = g.adventure.won ? g.portal : null;
    if (!portal?.at || now - portal.openedAt < PORTAL_MS) return null;
    if (now - portal.openedAt > PORTAL_LATE_MS || g.gig) {
      g.emit('portal-enter');
      return {};
    }
    return play.walkTo?.(portal.at, now) ?? null;
  }

  hands(input) {
    const m = input.readMove();
    return Boolean(m.x || m.y || input.jump || input.down || input.bop);
  }

  pick(g) {
    if (g.nod) return new NodDriver(g);
    if (g.book) return new BookDriver(g);
    if (g.gig) return new GigDriver(g);
    return new OnFoot(g);
  }

  // A wish as the keys would say it: { x, z } (a way over the ground), or
  // { move: { x, y } } as the keys have it; jump, run, down held.
  keys(g, input, wish, dt, now) {
    let move = wish.move ?? { x: 0, y: 0 };
    if (!wish.move && (wish.x || wish.z)) {
      const view = this.renderer.view;
      if (this.renderer.camDist <= 1.3) {
        // Through your own eyes: turned to where it goes, and straight on.
        const to = Math.atan2(-wish.x, -wish.z);
        view.yaw += wrap(to - view.yaw) * clamp(dt * 8, 0, 1);
        move = { x: 0, y: Math.max(0, Math.cos(wrap(to - view.yaw))) };
      } else {
        const [fx, fz] = [-Math.sin(view.yaw), -Math.cos(view.yaw)];
        move = { x: -wish.x * fz + wish.z * fx, y: wish.x * fx + wish.z * fz };
      }
    }
    if (wish.heading) this.turn(wish.heading, dt, now);
    const out = Object.create(input);
    const own = (name, value) => Object.defineProperty(out, name, { value, writable: true });
    own('move', move);
    own('readMove', () => move);
    own('jump', Boolean(wish.jump));
    own('run', Boolean(wish.run));
    own('down', Boolean(wish.down));
    own('bop', false);
    return out;
  }

  // The camera round behind whoever walks, gently, and only when it is a good
  // way off while they fight.
  turn(heading, dt, now) {
    if (now - this.lookAt < LOOK_MS || this.renderer.camDist <= 1.3) return;
    const view = this.renderer.view;
    const off = wrap(Math.atan2(-heading.x, -heading.z) - view.yaw);
    const slack = heading.fight ? 1 : 0.25;
    if (Math.abs(off) < slack) return;
    view.yaw += (off - Math.sign(off) * slack) * Math.min(1, dt * TURN);
  }

  sip(g, now) {
    if (now - this.drankAt < DRINK_MS || g.gig || !g.profile.data.potions) return;
    if (!g.dizzy && g.hp > g.maxHp * LOW) return;
    this.drankAt = now;
    g.drink();
  }

  // Each frame, a window open or not (main.js): the ones that come by
  // themselves between one thing and the next closed once there has been time
  // to read them. One opened by hand is never touched.
  tidy() {
    const g = this.ui.game;
    if (!this.on || !g) return;
    const kind = this.ui.passing;
    const now = performance.now();
    if (!kind) {
      this.window = null;
      return;
    }
    if (this.window?.kind !== kind) this.window = { kind, at: now };
    else if (now - this.window.at > READ_MS[kind]) {
      this.window = null;
      this.ui.pass();
    }
  }
}

// On foot over an island's blocks (foot.js): camps, challenges or battles.
class OnFoot {
  constructor(g) {
    this.g = g;
    this.foot = new Foot(g);
    this.adventure = g.adventure;
    this.play = g.adventure.quests ? quests : g.adventure.battles ? battles : camps;
    this.memo = {};
  }

  fits(g) {
    return g === this.g && g.adventure === this.adventure && g.world === this.foot.world && !g.nod && !g.book && !g.gig;
  }

  hear(msg, now) {
    this.foot.hear(msg, now);
    this.play.hear?.(this.foot, msg, now, this.memo);
  }

  down(now) {
    this.play.down?.(this.foot, now, this.memo);
  }

  walkTo(at, now) {
    const { g, foot } = this;
    foot.reset();
    if (g.dizzy) return foot.wish;
    if (g.riding) g.dismount();
    if (g.aboard) g.hopOff();
    if (g.seat) foot.wish.jump = true;
    this.doing = 'portal';
    if (Math.hypot(at.x - g.me.body.x, at.z - g.me.body.z) < 1.6) foot.toward(at, false);
    else foot.go([{ ...at, near: 0.5, tall: 2 }], now);
    return { ...foot.wish, heading: foot.heading };
  }

  step(now, dt) {
    const { g, foot } = this;
    foot.reset();
    if (g.dizzy) return foot.wish;
    // (Down off whatever you ride, and up off whatever you sit on: on foot.)
    if (g.riding) g.dismount();
    if (g.aboard) g.hopOff();
    if (g.seat) foot.wish.jump = true;
    this.doing = this.play(foot, now, this.memo);
    foot.finish(now, dt);
    return { ...foot.wish, heading: foot.heading };
  }
}
