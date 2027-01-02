// The automatic mode (pilot.js) in the Land of Nod (episode 6): over its
// floating worlds, by their springs, from one nightmare to the next, and to
// whoever is behind them all. A fright is waited for: its blow rolled out of,
// jumped over or turned, and then it is bopped while it cannot do anything
// about it — as the Land of Nod is meant to be played.
import { add, Band, Chain, cross, dist3, dot, flat, flatUnit, len, Loop, Plate, Post, sub, unit } from '../shared/nod/shape.js';

// How long it takes to see a blow coming (ms), and how many of a hundred it
// does not see at all.
const SEE_MS = 230;
const UNSEEN = 10;
// Courage enough for a Brave Burst.
const COURAGE = 5;
const neg = (a) => ({ x: -a.x, y: -a.y, z: -a.z });

// A ring (shape.js Loop) as points round it.
function ringOf({ c, axis, R }) {
  const a = flatUnit({ x: 0.3, y: 0.5, z: 0.8 }, axis);
  const b = cross(axis, a);
  return Array.from({ length: 16 }, (_, i) => add(add(c, a, Math.cos((i / 8) * Math.PI) * R), b, Math.sin((i / 8) * Math.PI) * R));
}

// Where body a touches body b, so that you can walk from one onto the other (a
// beanstalk and the pot it grows out of), or null: from a few starts, onto
// the one and onto the other by turns, until they agree.
function touching(a, b) {
  const onto = (body, p) => {
    const e = 0.05;
    const d = body.base(p.x, p.y, p.z);
    const n = { x: body.base(p.x + e, p.y, p.z) - d, y: body.base(p.x, p.y + e, p.z) - d, z: body.base(p.x, p.y, p.z + e) - d };
    return len(n) < 1e-6 ? p : add(p, unit(n), -d);
  };
  let best = null;
  let least = 0.5;
  for (const start of [a.c, b.c, ...(a.skel.points ?? []), ...(b.skel.points ?? [])]) {
    let p = start;
    for (let i = 0; i < 12; i++) p = onto(a, onto(b, p));
    const d = Math.abs(a.base(p.x, p.y, p.z)) + Math.max(0, b.base(p.x, p.y, p.z));
    if (d < least) {
      least = d;
      best = p;
    }
  }
  return best;
}

// Every way from one body of a world to another: its springs, and where two
// touch.
export function waysOf(world) {
  const ways = world.springs.map((s) => ({ from: s.from.body, to: s.to.body, at: s.from, spring: s }));
  const { bodies } = world.space;
  for (const a of bodies) {
    for (const b of bodies) {
      if (a === b || dist3(a.c, b.c) > a.reach + b.reach) continue;
      const at = touching(a, b);
      if (at) ways.push({ from: a.key, to: b.key, at });
    }
  }
  return ways;
}

export class NodDriver {
  constructor(g) {
    this.g = g;
    this.nod = g.nod;
    this.seen = new Map();
    this.held = 0;
    this.stuck = 0;
    this.last = null;
    this.detour = null;
  }

  fits(g) {
    return g === this.g && g.nod === this.nod;
  }

  rest() {
    this.way = null;
  }

  // Into the portal to the next dream (pilot.js leave).
  walkTo(at) {
    this.doing = 'portal';
    this.way = sub(at, this.nod.w);
    return { move: this.keys(), run: false };
  }

  step(now, dt) {
    const { g, nod } = this;
    const { fight, w } = nod;
    this.way = null;
    this.jump = now < this.held;
    this.doing = 'wait';
    if (g.dizzy || nod.flight || g.adventure?.won) return {};
    for (const id of this.seen.keys()) if (!fight.acts.has(id)) this.seen.delete(id);
    if (!this.dodge(now)) {
      if (this.detour && now < this.detour.until) this.way = this.detour.way;
      else if (!this.fight(now)) this.travel();
    }
    this.unstick(now, dt);
    return { move: this.keys(), jump: this.jump, run: true };
  }

  // Held a moment: a jump over what is coming.
  hop(now) {
    if (!this.nod.w.onGround) return;
    this.held = now + 130;
    this.jump = true;
  }

  // Which way, as the keys have it (nod-game.js wish).
  keys() {
    const { g, nod, way } = this;
    const { up } = nod.w;
    const d = way && flat(way, up);
    const far = d ? len(d) : 0;
    if (far < 1e-3) return { x: 0, y: 0 };
    const fwd = flatUnit(nod.cam.fwd, up);
    const x = dot(d, cross(fwd, up)) / far;
    const y = dot(d, fwd) / far;
    // (Through your own eyes, left and right turn you.)
    if (g.renderer.camDist <= 1.3) return y > 0.9 ? { x: x * 0.5, y: 1 } : { x: Math.sign(x) || 1, y: 0 };
    return { x, y };
  }

  // Walking, and getting nowhere: a jump, and off another way for a moment.
  unstick(now, dt) {
    const { w } = this.nod;
    const moved = this.last ? dist3(this.last, w) : 1;
    this.last = { x: w.x, y: w.y, z: w.z };
    if (!this.way || moved > dt * 1.2) {
      this.stuck = Math.max(0, this.stuck - dt * 2);
      return;
    }
    this.stuck += dt;
    if (this.stuck < 0.4) return;
    this.stuck = 0;
    this.hop(now);
    const side = cross(w.up, flatUnit(this.way, w.up));
    this.side = Math.random() < 0.75 ? (this.side ?? 1) : -(this.side ?? 1);
    this.detour = { until: now + 500 + Math.random() * 500, way: add(side, flatUnit(this.way, w.up), Math.random() * 0.8 - 0.3) };
    if (this.side < 0) this.detour.way = add(neg(side), flatUnit(this.way, w.up), Math.random() * 0.8 - 0.3);
  }

  // ------------------------------------------------ their blows

  // Out of the way of whatever is coming; whether there was anything.
  dodge(now) {
    const { g, nod } = this;
    const { fight, w } = nod;
    let busy = false;
    for (const a of fight.acts.values()) {
      if (a.over || a.got || a.dodged) continue;
      if (!this.seen.has(a.a)) this.seen.set(a.a, Math.random() * 100 >= UNSEEN);
      if (!this.seen.get(a.a) || now < a.t0 + SEE_MS) continue;
      const f = fight.frights.get(a.f);
      const left = a.strike - now;
      switch (a.k) {
        case 'lunge':
        case 'charge': {
          if (!a.path || Math.min(...a.path.map((q) => dist3(q, w))) > a.w + 1.1) break;
          const gap = f ? dist3(f, w) - f.spec.radius : 99;
          // A flashing one is turned with a bop, just as it comes.
          if (a.flash && (a.k === 'charge' && a.l > 5 ? left < 0 && gap < a.s * 0.3 : left < 200 && left > -80 && gap < 3.4)) {
            g.attack();
            busy = true;
            break;
          }
          const along = (a.path.findIndex((q) => dist3(q, w) < a.w + 1) / (a.path.length - 1)) * a.l;
          const comes = left + (Math.max(0, along - 0.9) / a.s) * 1000;
          if (comes < 190 && comes > -40) {
            fight.roll(cross(w.up, a.dir));
            busy = true;
          }
          break;
        }
        case 'wave':
          for (let i = 0; i < a.n && w.body === a.body; i++) {
            const out = ((now - a.strike - i * a.gap) / 1000) * a.s;
            const comes = ((dist3(w, a.p) - out) / a.s) * 1000;
            if (comes > 50 && comes < 300) {
              this.hop(now);
              busy = true;
            }
          }
          break;
        case 'burst':
        case 'leap':
        case 'lob':
        case 'dive':
        case 'spots': {
          const land = (a.k === 'leap' || a.k === 'lob' ? a.strike + a.d : a.strike) - now;
          if (land <= 0) break;
          for (const q of a.k === 'burst' ? [a.p] : a.to) {
            if (dist3(q, w) > a.r + 0.6) continue;
            const away = flat(sub(w, q), w.up);
            if (land < 190) fight.roll(len(away) > 0.1 ? unit(away) : null);
            else this.way = len(away) > 0.1 ? away : nod.h;
            busy = true;
          }
          break;
        }
        case 'shot':
          for (const s of a.shots ?? []) {
            if (s.over || !s.at) continue;
            const far = dist3(s.at, add(w, w.up, 0.75));
            if (a.back && far < 3) {
              // Straight back to whoever threw it.
              const to = flat(sub(s.at, w), w.up);
              if (len(to) > 0.01) nod.h = unit(to);
              g.attack();
              busy = true;
            } else if (!a.back && far < 1.7) {
              fight.roll(cross(w.up, a.dir));
              busy = true;
            }
          }
          break;
        case 'beam':
          if (now > a.strike - 100 && now < a.strike + a.d && w.onGround && a.beamNear?.(w, now)) this.hop(now);
          break;
        case 'out':
          if (left < 200 && left > -60) {
            fight.roll(cross(w.up, a.dir));
            busy = true;
          }
          break;
        default:
      }
    }
    return busy;
  }

  // ------------------------------------------------ fighting

  // At whoever is about on the same world (one on another is a spring away);
  // whether anybody is.
  fight(now) {
    const { g, nod } = this;
    const { fight, w } = nod;
    const fighting = [...nod.nightmares.values()].some((n) => n.on);
    const here = [...fight.frights.values()].filter((f) => !f.popping && (f.body === w.body || dist3(f, w) < f.spec.radius + 2.5) && (fighting || dist3(f, w) < 9));
    if (!here.length) return false;
    this.doing = 'fight';
    if (fight.courage >= COURAGE && fight.burst()) return true;
    const worth = (f) => dist3(f, w) - (fight.bare(f) ? 30 : 0);
    const f = here.reduce((a, b) => (worth(b) < worth(a) ? b : a));
    const to = sub(f, w);
    const gap = len(flat(to, w.up)) - f.spec.radius - 0.3;
    // Further along something long and winding: along it first.
    const along = this.along(f);
    if (!fight.bare(f) && this.trick(f, now)) return true;
    if (along) this.way = along;
    else if (fight.bare(f)) {
      if (dot(f.up, w.up) < -0.2) {
        // Round on the other side of it all: off over the edge.
        const out = sub(w, w.body.c);
        this.way = len(flat(out, w.up)) > 0.4 ? out : nod.h;
      } else if (gap > 1.1 || f.alt > 1.8) this.way = to;
      else g.attack();
    } else if (f.spec.slam) {
      // Tipped over, by coming down hard beside it.
      if (gap > 1.6) this.way = to;
      else if (w.onGround) this.hop(now);
      else if (fight.alt() > 0.9) g.attack();
    } else if (gap > 4.5) this.way = to;
    else if (gap < 2) this.way = neg(to);
    else this.way = cross(w.up, to);
    return true;
  }

  // The ones behind it all who want more than waiting for; whether f is one.
  trick(f, now) {
    const { g, nod } = this;
    const { fight, w, world } = nod;
    if (f.kind === 'mare' && f.more?.[1] === 1) {
      // Gone quite dark: her three lanterns lit, by coming down hard by each.
      const out = nod.view.lanterns.filter((l) => !l.on);
      if (!out.length) return false;
      const { at } = out.reduce((a, b) => (dist3(b.at, w) < dist3(a.at, w) ? b : a));
      if (!w.onGround && fight.alt() > 0.9 && dist3(at, w) < 4) g.attack();
      else if (dist3(at, w) > 3) this.toward(at);
      else this.hop(now);
      return true;
    }
    if (f.kind === 'rambunctious') {
      // In front of a bedpost, for him to run into.
      const posts = world.space.byKey.get(world.boss.body).props.filter((p) => p instanceof Post);
      if (!posts.length || w.body.key !== world.boss.body) return false;
      const post = posts.reduce((a, b) => (dist3(b.c, w) < dist3(a.c, w) ? b : a)).c;
      const up = w.body.up(post.x, post.y, post.z);
      const spot = add(add(post, up, -1.8), flatUnit(sub(f, post), up), 2.6);
      if (dist3(f, w) < 4.5) this.way = sub(w, f);
      else if (len(flat(sub(spot, w), w.up)) > 0.8) this.toward(spot);
      return true;
    }
    return false;
  }

  say() {
    const { fight, w, nightmares } = this.nod;
    return { on: w.body?.key, at: [...nightmares.values()].map((n) => `${n.id}${n.done ? '✓' : n.on ? '!' : ''}`).join(' '), frights: [...fight.frights.values()].slice(0, 6).map((f) => `${f.kind}:${f.hearts}:${f.state}:${f.body?.key}:${dist3(f, w).toFixed(1)}:${fight.bare(f) ? 'bare' : ''}:${f.alt.toFixed(1)}`), stuck: +this.stuck.toFixed(1), detour: Boolean(this.detour && performance.now() < this.detour.until), courage: fight.courage };
  }

  // ------------------------------------------------ on the way

  // On to the nearest nightmare not over yet, and then to the boss.
  travel() {
    const { nod } = this;
    const { w, world } = nod;
    const here = w.body?.key;
    if (!here) return;
    this.doing = 'travel';
    const goals = nod.bossReady ? [world.boss] : world.nightmares.filter((n) => !nod.nightmares.get(n.id)?.done);
    const mine = goals.filter((n) => n?.body === here);
    if (mine.length) {
      const at = mine.reduce((a, b) => (dist3(b.at, w) < dist3(a.at, w) ? b : a)).at;
      if (dist3(at, w) > 0.8) this.toward(at);
      return;
    }
    // By the fewest springs, and walks from one onto another, to one with one.
    if (this.world !== world) {
      this.world = world;
      this.ways = waysOf(world);
    }
    const from = new Map([[here, null]]);
    const queue = [here];
    while (queue.length) {
      const key = queue.shift();
      if (goals.some((n) => n?.body === key)) {
        const trip = [];
        for (let s = from.get(key); s; s = from.get(s.from)) trip.unshift(s);
        const [first, next] = trip;
        if (!first || (first.spring && nod.asleep(first.spring))) return;
        // (Where two touch, and on over it.)
        const on = next?.at ?? goals.find((n) => n?.body === key).at;
        this.toward(first.spring || dist3(first.at, w) > 1.5 ? first.at : on);
        return;
      }
      for (const s of this.ways) {
        if (s.from !== key || from.has(s.to) || (s.spring?.need === 'boss' && !nod.bossReady)) continue;
        from.set(s.to, s);
        queue.push(s.to);
      }
    }
  }

  // Towards p along a world that winds (a beanstalk, a shell wound up, a
  // ring), if p is not on the stretch you are on: which way that is, or null.
  along(p) {
    const { w } = this.nod;
    const skel = w.body?.skel;
    if (skel instanceof Plate) return this.under(p, skel, w.body.r);
    if (skel instanceof Chain ? skel.points.length < 5 : !(skel instanceof Loop || skel instanceof Band)) return null;
    const line = skel.points ?? ringOf(skel);
    const nearest = (q) => line.reduce((best, o, i) => (dist3(o, q) < dist3(line[best], q) ? i : best), 0);
    const [i, j] = [nearest(w), nearest(p)];
    const n = line.length;
    // (Round a ring, the shorter way.)
    const step = skel.points ? Math.sign(j - i) : ((j - i + n) % n) * 2 <= n ? 1 : -1;
    const off = skel.points ? Math.abs(j - i) : Math.min((j - i + n) % n, (i - j + n) % n);
    if (off < 2) return null;
    const to = line[skel.points ? i + step : (i + step + n) % n];
    return sub(to, line[i]);
  }

  // Towards p on the other side of a flat round one: over its edge where p is
  // nearest to it. (null on the same side.)
  under(p, { c, axis, R }, r) {
    const { w } = this.nod;
    const side = Math.sign(dot(p.up ?? sub(p, c), axis));
    if (dot(w.up, axis) * side > -0.05) return null;
    let out = flat(sub(p, c), axis);
    if (len(out) < 1) out = flat(sub(w, c), axis);
    return sub(add(add(c, unit(out), R + r + 1.5), axis, side * 2), w);
  }

  // Over the ground to somewhere, the far side of a world included.
  toward(p) {
    const { nod } = this;
    const { w } = nod;
    this.way = this.along(p);
    if (this.way) return;
    const d = flat(sub(p, w), w.up);
    const below = dot(sub(p, w), w.up);
    // (Right under your feet, through the world: round it, the way you face.)
    this.way = len(d) > Math.max(0.3, Math.abs(below) * 0.15) ? d : nod.h;
  }
}
