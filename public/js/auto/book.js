// The automatic mode (pilot.js) in a story of the Storybook (episode 7): along
// the page from ledge to ledge to its end, and its boss's head landed on.
//
// A story's clock says where every foe, platform and boss is at any moment
// (shared/book), and how you move is the same wherever it is worked out
// (hero.js), so what each run and jump would come to can be tried out before
// it is made. First, once a story, the way: from every ledge, a few jumps
// tried, and how long it is from each to the end of the page (Way). Then, as it
// goes, the jumps there are from where you are now, with everything that
// moves where it will be: the one that gets nearest the end unhurt.
import { bossAt } from '../shared/book/bosses.js';
import { FOES, foeAt, foeBox, moverAt, shotsOf, stompable } from '../shared/book/foes.js';
import { HERO, makeHero, MOVE, overlaps, stepHero } from '../shared/book/hero.js';
import { mimicAt, mimicBox } from '../shared/book/mimic.js';
import { ledges } from '../shared/book/reach.js';

const DT = 1 / 60;
// How long the way is worked out for at a time, each frame (ms).
const SLICE_MS = 9;
// Something decided on is done for this long before it is thought over (s).
const THINK = 0.12;
// No nearer the end for this long: the next jump risked (ms).
const BOLD_MS = 3500;
// What being hurt is worth going round (s), and a star picked up on the way.
const OUCH = 9;
const STAR = 0.45;
const STAR_R = 0.5;
const PHASES = [0, 0.25, 0.5, 0.75];

// What can be done: run a way, jump held that long, and steer on, stop, or
// back in the air. (hold null: no jump.)
const plan = (dir, hold, steer = 'on', fast = false) => ({ dir, hold, steer, fast });
const JUMPS = [0.05, 0.18, 0.32, 0.6].flatMap((hold) => [-1, 1].flatMap((dir) => ['on', 'stop', 'back', 'late'].map((steer) => plan(dir, hold, steer))).concat([plan(0, hold)]));
const FAST = [-1, 1].flatMap((dir) => [0.32, 0.6].map((hold) => plan(dir, hold, 'on', true)));
const TRIES = [plan(-1, null), plan(1, null), ...JUMPS.filter((p) => p.hold !== 0.05 && p.hold !== 0.32), plan(-1, 0.32), plan(1, 0.32), ...FAST];

// What the keys say at a moment (s) of one of them (gone: what of it is over).
function keysAt(p, at) {
  const t = at + (p.gone ?? 0);
  const x = p.steer === 'stop' && t > 0.25 ? 0 : p.steer === 'back' && t > 0.3 ? -p.dir : p.steer === 'late' && t < 0.15 ? 0 : p.dir;
  return { x, jump: p.hold !== null && t <= p.hold, down: false, fast: p.fast };
}

// How long it is from anywhere on a story's ledges to its boss's page.
class Way {
  constructor(level) {
    this.level = level;
    const { list, at } = ledges(level);
    this.at = at;
    this.fixed = list.length;
    this.movers = [];
    for (const [k, m] of level.movers.entries()) for (const p of PHASES) this.movers.push({ ...m, period: 1e12, phase: (m.phase ?? 0) + p, k });
    this.all = [...list, ...this.movers.map((m, k) => {
      const p = moverAt(m, 0);
      return { id: list.length + k, y: p.y, x0: p.x, x1: p.x + m.w - 1, mover: k };
    })];
    // From each ledge: [{ x (where it is set off from), to, lx (and lands), secs, left (to the end from there on) }].
    this.hops = this.all.map(() => []);
    this.ready = false;
    this.work = this.build();
  }

  // A bit more of it worked out.
  think(ms) {
    const until = performance.now() + ms;
    while (!this.ready && performance.now() < until) if (this.work.next().done) this.ready = true;
    return this.ready;
  }

  ledgeAt(x, y, on = -1) {
    if (on >= 0) return this.fixed + on;
    const j = Math.round(y);
    for (const dx of [0, -HERO.w / 2 + 0.03, HERO.w / 2 - 0.03]) {
      const id = this.at.get(`${Math.floor(x + dx)},${j}`);
      if (id !== undefined) return id;
    }
    return null;
  }

  *build() {
    const { level } = this;
    const seen = new Set();
    const queue = [];
    const visit = (id) => {
      if (id === null || seen.has(id)) return;
      seen.add(id);
      queue.push(this.all[id]);
    };
    visit(this.ledgeAt(level.start.x, level.start.y));
    for (const m of level.marks) visit(this.ledgeAt(m.x + 1.2, m.y));
    while (queue.length) {
      const led = queue.shift();
      const lo = led.x0 + HERO.w / 2 + 0.02;
      const hi = led.x1 + 1 - HERO.w / 2 - 0.02;
      const from = [lo, hi];
      for (let x = lo + 2; x < hi - 1; x += 2.5) from.push(x);
      for (const x of from) {
        for (const p of TRIES) {
          // (At a run already only with room to have got going.)
          if (p.fast && (p.dir > 0 ? x < lo + 1.2 : x > hi - 1.2)) continue;
          const end = this.hop(x, led, p);
          if (!end) continue;
          const [to, lx, secs] = end;
          if (to === led.id) continue;
          const hops = this.hops[led.id];
          const same = hops.find((o) => o.to === to && Math.abs(o.x - x) < 0.1 && Math.abs(o.lx - lx) < 1);
          if (!same) hops.push({ x, to, lx, secs, p, left: Infinity });
          else if (secs < same.secs) Object.assign(same, { lx, secs, p });
          visit(to);
        }
        yield;
      }
    }
    // How long from each on, over and over till nothing gets any shorter.
    for (let again = true; again; ) {
      again = false;
      for (const hops of this.hops) {
        for (const o of hops) {
          const left = o.secs + this.from(o.to, o.lx);
          if (left < o.left - 1e-3) {
            o.left = left;
            again = true;
          }
        }
      }
      yield;
    }
  }

  // One try from x on a ledge: [the ledge it lands on, where, how long], or null.
  hop(x, led, p) {
    const h = makeHero(x, led.y);
    h.on = led.mover ?? -1;
    if (p.fast) h.vx = p.dir * MOVE.run;
    let up = false;
    for (let n = 1; n < 200; n++) {
      const t = n * DT;
      const ev = stepHero(this.level, h, keysAt(p, t), DT, t, { movers: this.movers });
      if (ev.thorns || ev.fell) return null;
      if (!h.ground) up = true;
      else if (up) {
        const to = this.ledgeAt(h.x, h.y, h.on);
        return to === null ? null : [to, h.x, t];
      } else if (Math.abs(h.x - x) < 0.01 || n > 30) return null;
    }
    return null;
  }

  // From x on a ledge to the end (s).
  from(id, x) {
    const led = this.all[id];
    const A = this.level.arena;
    let best = Infinity;
    if (A && led.y >= A.floor - 0.5 && led.x1 >= A.x0 + 4) best = Math.max(0, A.x0 + 5 - x) / MOVE.run;
    for (const o of this.hops[id]) best = Math.min(best, Math.abs(o.x - x) / MOVE.run + o.left);
    return best;
  }

  // The jump to make from there.
  next(id, x) {
    let best = null;
    let least = Infinity;
    for (const o of this.hops[id]) {
      const left = Math.abs(o.x - x) / MOVE.run + o.left;
      if (left < least) {
        least = left;
        best = o;
      }
    }
    return best;
  }

  // And from where somebody stands now (t, s on the story's clock), on a
  // platform that moves or not.
  left(h, t) {
    if (h.on < 0) {
      const id = this.ledgeAt(h.x, h.y);
      return id === null ? Infinity : this.from(id, h.x);
    }
    const m = this.level.movers[h.on];
    const now = moverAt(m, t);
    let best = Infinity;
    for (const [i, q] of this.movers.entries()) {
      if (q.k !== h.on) continue;
      const p = moverAt(q, 0);
      const speed = Math.max(0.6, (Math.hypot(m.dx ?? 0, m.dy ?? 0) * 4) / (m.period || 4));
      best = Math.min(best, this.from(this.fixed + i, h.x - now.x + p.x) + Math.hypot(now.x - p.x, now.y - p.y) / speed);
    }
    return best;
  }
}

const ways = new WeakMap();

export class BookDriver {
  constructor(g) {
    this.g = g;
    this.book = g.book;
    if (!ways.has(this.book.level)) ways.set(this.book.level, new Way(this.book.level));
    this.way = ways.get(this.book.level);
    this.plan = null;
    this.since = 0;
    this.aboard = 0;
  }

  fits(g) {
    return g === this.g && g.book === this.book;
  }

  rest() {
    this.plan = null;
  }

  // Who and what is near.
  look(h) {
    const { book } = this;
    const { level, fast } = book;
    this.near = level.foes.filter((f) => book.about(f.id) && Math.min(Math.abs(f.x - h.x), Math.abs((f.x0 ?? f.x) - h.x), Math.abs((f.x1 ?? f.x) - h.x)) < (FOES[f.kind].move === 'shoot' ? 34 : 16)).map((f) => ({ ...f, fast }));
    this.stars = level.stars.filter((s) => !book.got.has(s.i) && Math.abs(s.x - h.x) < 12);
  }

  // What would come of a plan from here: { h (where it ends), t, hurt, stars,
  // bonk (the boss landed on, when), secs }.
  trial(from, p, clock, { secs = 0.16, safe = 0, boss = false } = {}) {
    const { book } = this;
    const { level } = book;
    const h = { ...from };
    const popped = new Set();
    const stars = new Set();
    const ground = h.ground;
    let hurt = 0;
    let bonk = 0;
    let up = false;
    let n = 1;
    for (; n < 200; n++) {
      const t = n * DT;
      const at = clock + t * 1000;
      const before = { y: h.y, vy: h.vy };
      const ev = stepHero(level, h, keysAt(p, t), DT, at, { gone: book.broken, movers: level.movers });
      if (ev.fell) return { h, t, hurt: hurt + 2.5, stars, bonk, fell: true };
      const armed = t > safe && !hurt;
      let hit = ev.thorns ? 11 : 0;
      const me = { x: h.x, y: h.y, w: HERO.w, h: HERO.h };
      const falling = h.vy <= 0.5 || before.vy < 0;
      const meet = (box, soft, id) => {
        if (!box || Math.abs(box.x - h.x) > 3) return;
        const wide = { ...box, w: box.w + 0.12 };
        if (!overlaps(me, wide, 0.05)) return;
        if (soft && falling && before.y >= box.y + box.h - 0.35) {
          popped.add(id);
          h.vy = h.held ? MOVE.stompHeld : MOVE.stomp;
          h.ground = false;
          h.cut = true;
        } else hit ||= 8;
      };
      for (const f of this.near) {
        if (popped.has(f.id)) continue;
        const pose = foeAt(f, at / 1000);
        meet(foeBox(f, pose), stompable(f, pose), f.id);
        if (armed) for (const s of shotsOf(f, at / 1000)) if (Math.hypot(Math.max(0, Math.abs(s.x - h.x) - HERO.w / 2), Math.max(0, h.y - s.y, s.y - h.y - HERO.h)) < s.r + 0.1) hit ||= 8;
      }
      for (const m of book.mimics.values()) meet(mimicBox(m, mimicAt(m, at, book.fast)), true, `m${m.id}`);
      if (boss) {
        const A = level.arena;
        const b = bossAt(book.boss, at, A);
        if (b.spot && falling && overlaps(me, b.spot, 0.08) && before.y >= b.spot.y + b.spot.h - 0.5) {
          bonk = t;
          break;
        }
        if (armed) {
          for (const s of b.shots) {
            if (s.flood ? h.y < A.floor + s.y + 0.1 && h.y < A.floor + 0.7 : Math.hypot(Math.max(0, Math.abs(s.x - h.x) - HERO.w / 2), Math.max(0, h.y - s.y, s.y - h.y - HERO.h)) < s.r + 0.15) hit ||= 8;
          }
          for (const o of b.bodies) if (overlaps(me, o, 0)) hit ||= 8;
        }
      }
      for (const s of this.stars) if (Math.abs(s.x - h.x) < HERO.w / 2 + STAR_R && s.y > h.y - STAR_R && s.y < h.y + HERO.h + STAR_R) stars.add(s.i);
      // (Knocked back and up by it, and where to matters as much.)
      if (hit && armed) {
        hurt = 1;
        Object.assign(h, { vx: -h.face * 6, vy: Math.max(h.vy, hit), ground: false, on: -1, knock: 0.32 });
      }
      if (!h.ground) up = true;
      if (h.ground && (up || !ground || p.hold === null) && t >= (up || !ground ? 0.03 : secs)) break;
    }
    return { h, t: n * DT, hurt, stars, bonk };
  }

  // The best there is to do from here.
  think(h, clock) {
    const { book } = this;
    const { level } = book;
    const safe = Math.max(0, (book.safeUntil - performance.now()) / 1000);
    const boss = book.boss && book.bossState === 'on' && book.boss.phase !== 'beaten' && level.inArena(h.x, h.y);
    const air = !h.ground;
    const list = air ? [...[-1, 0, 1].flatMap((dir) => [plan(dir, null), plan(dir, 0.1), plan(dir, 0.4)]), plan(-1, null, 'stop'), plan(1, null, 'stop'), plan(-1, null, 'back'), plan(1, null, 'back')] : [plan(0, null), plan(-1, null), plan(1, null), ...(h.held ? [] : [...JUMPS, ...FAST])];
    // (And what it is in the middle of, gone on with.)
    if (air && this.plan) list.unshift({ ...this.plan, gone: (this.plan.gone ?? 0) + this.since });
    const first = list.map((p) => {
      const r = this.trial(h, p, clock, { safe, boss });
      return { p, r, cost: this.cost(r, clock, boss) };
    });
    first.sort((a, b) => a.cost - b.cost);
    // The best few, by what there is to do after them.
    let best = null;
    for (const o of first.slice(0, 7)) {
      let cost = o.cost;
      if (!o.r.hurt && !o.r.bonk) {
        // (Only just made is not good enough: a hair shorter, or longer, too.)
        if (o.r.t > 0.25) {
          for (const off of [-0.16, 0.16]) {
            const r = this.trial({ ...h, x: h.x + off }, o.p, clock, { safe, boss });
            if (r.fell || r.hurt) cost += 4;
          }
        }
        let next = Infinity;
        for (const p of AFTER) {
          const r = this.trial(o.r.h, p, clock + o.r.t * 1000, { secs: 0.3, safe: safe - o.r.t, boss });
          next = Math.min(next, cost - o.cost + o.r.t + this.cost(r, clock + o.r.t * 1000, boss) - o.r.stars.size * STAR);
        }
        cost = boss ? Math.max(o.cost, 0) * 0.3 + next : Math.min(next, cost + 3);
      }
      if (o.p.gone) cost -= 0.15;
      if (!best || cost < best.cost) best = { p: o.p, cost };
    }
    return best?.p ?? plan(0, null);
  }

  // What something comes to (s, the less the better).
  cost(r, clock, boss) {
    let cost = r.t + r.hurt * OUCH - r.stars.size * STAR;
    if (r.bonk) return cost - 20;
    // (On a platform that moves, and on it still: less and less worth it.)
    if (!boss) return cost + Math.min(60, this.way.left(r.h, clock / 1000 + r.t)) + (r.h.on >= 0 ? Math.min(8, this.aboard * 0.6) : 0);
    // On the boss's page: a few steps from it, off the edges, ready.
    const A = this.book.level.arena;
    const b = bossAt(this.book.boss, clock + r.t * 1000, A);
    const gap = Math.abs(b.x - r.h.x);
    const want = b.weak ? 1.5 : 4.5;
    cost += Math.abs(gap - want) * (gap < want ? 0.7 : 0.2);
    cost += Math.max(0, A.x0 + 1.5 - r.h.x, r.h.x - A.x1 + 1.5) * 1.2;
    return cost;
  }

  // No nearer the end for a while (every way on looking too risky): the way's
  // own next jump, from where it goes from, when nothing is in its way or
  // it has been waited for long enough. What to do, or null.
  bold(h, clock, now) {
    if (this.leap) {
      if (h.ground && this.since > 0.1) {
        this.leap = false;
        this.best = Infinity;
        this.bestAt = now;
      }
      return this.leap ? this.plan : null;
    }
    if (!h.ground || this.book.bossState === 'on') return null;
    const left = this.way.left(h, clock / 1000);
    if (left < (this.best ?? Infinity) - 0.6 || left > this.best + 8) {
      this.best = left;
      this.bestAt = now;
    }
    if (now - this.bestAt < BOLD_MS || h.on >= 0) return null;
    const id = this.way.ledgeAt(h.x, h.y);
    const o = id === null ? null : this.way.next(id, h.x);
    if (!o) return null;
    const off = o.x - h.x;
    const { dir, fast } = o.p;
    if (fast) {
      // (Back a bit first, for a run at it.)
      if (this.runUp) {
        if (off * dir > 0.12) return plan(dir, null);
      } else if (off * dir < 1.1) return plan(-dir, null);
      this.runUp = off * dir > 0.12;
      if (this.runUp) return plan(dir, null);
    } else if (Math.abs(off) > 0.1) return { ...plan(Math.sign(off), null), slow: Math.min(1, Math.abs(off) * 2 + 0.2) };
    if (now - this.bestAt < BOLD_MS * 2 && this.trial(h, o.p, clock).hurt) return plan(0, null);
    this.leap = true;
    this.since = 0;
    return o.p;
  }

  // Somebody in arm's reach that a bop would pop: popped.
  bop(h, clock) {
    const { book, g } = this;
    const reach = { x: h.x + h.face * (HERO.w / 2 + 0.75), y: h.y - 0.2, w: 2, h: HERO.h + 0.4 };
    const t = clock + 120;
    const any =
      this.near?.some((f) => book.about(f.id) && FOES[f.kind].bop && ((box) => box && overlaps(reach, box))(foeBox(f, foeAt(f, t / 1000)))) ||
      [...book.mimics.values()].some((m) => overlaps(reach, mimicBox(m, mimicAt(m, t, book.fast)))) ||
      (book.boss && book.bossState === 'on' && ((p) => p.spot && overlaps(reach, p.spot))(bossAt(book.boss, t, book.level.arena)));
    if (any) g.attack();
  }

  // Into the portal to the next story (pilot.js leave).
  walkTo(at) {
    this.doing = 'portal';
    return { move: { x: Math.sign(at.x - this.book.h.x), y: 0 } };
  }

  step(now, dt) {
    const { book, g, way } = this;
    const h = book.h;
    this.doing = 'think';
    if (g.dizzy || g.adventure?.won || !way.think(SLICE_MS)) return {};
    const clock = book.clock();
    this.since += dt;
    // How long it has been on one that moves, hops up off it included (s).
    if (h.on >= 0) this.aboard += dt;
    else if (h.ground) this.aboard = 0;
    const over = !this.plan || this.since > (this.plan.hold === null || !h.ground ? THINK : 0.05) || this.air !== !h.ground;
    this.look(h);
    const bold = this.bold(h, clock, now);
    if (bold) {
      this.plan = bold;
      if (!this.leap) this.since = 0;
      this.air = !h.ground;
    } else if (over) {
      // (Seconds of it already gone, in the air, are not to be done again.)
      this.plan = this.think(h, clock);
      this.since = 0;
      this.air = !h.ground;
    }
    this.bop(h, clock);
    this.doing = book.bossState === 'on' ? 'boss' : 'run';
    const k = keysAt(this.plan, this.since + DT);
    return { move: { x: k.x * (this.plan.slow ?? 1), y: 0 }, jump: k.jump, run: k.fast, down: false };
  }

  say() {
    return { plan: this.plan, left: +this.way.left(this.book.h, this.book.clock() / 1000).toFixed(1), ready: this.way.ready, boss: this.book.boss && [this.book.boss.phase, this.book.boss.hearts] };
  }
}

const AFTER = [plan(0, null), plan(-1, null), plan(1, null), plan(-1, 0.18), plan(1, 0.18), plan(-1, 0.6), plan(1, 0.6), plan(0, 0.6), plan(0, 0.18), plan(1, 0.6, 'back'), plan(-1, 0.6, 'back')];
