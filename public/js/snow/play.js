// Working the snow of a Real Snow Island by hand (shared/snow/), the way it
// is done: scooped up and pressed on handful by handful, rolled into balls and
// stacked, shovelled into heaps and hollowed out, smoothed, patted flat,
// carved, turned out of moulds; and carrots and hats stuck on. You walk up to
// where the pointer is and your hands do it there, each in its own time, for
// as long as you hold.
//
// Whatever you do is done here at once and told to the island a few times a
// second (snow/index.js acts), which tells everyone else (heard).
import * as B from '../shared/blocks.js';
import { shove } from '../shared/physics.js';
import { raycast } from '../shared/raycast.js';
import { scoopWidth } from '../shared/snow/blanket.js';
import { MID, N } from '../shared/snow/field.js';
import { IGLOOS, iglooBricks } from '../shared/snow/igloo.js';
import { BALL_MIN, BIT_BY_KEY, BITS, GONE, HOLD, ICED, LIFT_ALONE, LIFT_TOGETHER, MAX_BALLS, MAX_BITS, PULL, PUT, ROLL, Snow, SPLAT, THROW, turnTo, validAct } from '../shared/snow/index.js';
import { MOLD_BY_KEY, MOLDS } from '../shared/snow/molds.js';
import { roomOver, snowAbout, TALL } from '../shared/snow/walk.js';
import { BALL, CUT, DIG, DROP, DYE, HEAP, LUMP, MOLD, onField, PAT, SCRAPE, SMOOTH, TRACK, U, unheld } from '../shared/snow/strokes.js';
import { ANGEL, ANIM } from '../render/avatar.js';
import { KIT, KIT_BY_KEY, SIZES } from './kit.js';
import { arc, Flying, Loose } from './loose.js';
import { Slides } from './slides.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, random, round, sin, sqrt } = Math;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const cells = (v) => round(v * U);
const ways = (n) => n.map((v) => clamp(round(v * 127), -127, 127));
const seedling = () => floor(random() * 65536);
const newId = () => 1 + floor(random() * (2 ** 31 - 2));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;

// How near you the snow has to be to press on it and work it (blocks), how
// near a walk there is worth it, and how high over your feet hands get.
const NEAR = 3.4;
const WALK = 14;
const HIGH = 2.7;
// How far from the work you stand, by tool; and how much further is near
// enough.
const STAND = { hands: 0.5, ball: 0.5, shovel: 1, dig: 0.68, smooth: 0.5, pat: 0.52, carve: 0.5, mold: 0.55, stick: 0.5, dye: 0.75 };
const SPARE = 0.28;
// Drawing in what lies on the ground, with a long stick: from no nearer and
// no further than this, for nobody to tread on it.
const DRAW = [0.62, 1.6];
// How long a mould takes from the first handful to being lifted off, and once
// you are quick at it (seconds).
const CAST = { slow: 1.4, quick: 0.95 };
// The tools drawn along over it: how far on each next go of theirs is, for how
// wide they are.
const DRAWN = { smooth: 0.4, carve: 0.4, dye: 0.4 };
// Those that put snow somewhere.
const PILES = new Set(['hands', 'shovel']);
// How often what you do is told to the island (ms).
const SEND_MS = 50;
const MOST_AT_ONCE = 160;
// A snowball in the hand: as small as it starts, as big as it gets, and how
// long the squeezing takes.
const SQUEEZE = { from: 0.055, to: 0.13, secs: 1.5, scoop: 0.4 };
// Pressed for less than this, it was a tap (seconds).
const TAP = 0.24;
// Which of SnowPlay's own does each tool's work.
const HOW = { hands: 'build', ball: 'ball', shovel: 'shovel', dig: 'dig', smooth: 'rub', pat: 'pat', carve: 'carve', mold: 'fill', stick: 'stick', dye: 'spray' };

// For a friend's body, how long a go with each takes and when in it (0 to 1)
// it does what it does (0: all along): [part (render/life/snow/pose.js),
// seconds, when].
const BEATS = { hands: ['press', 0.23, 0.5], ball: ['squeeze', 0.36, 0], shovel: ['shovel', 0.8, 0.84], dig: ['dig', 0.42, 0.46], smooth: ['smooth', 0.53, 0], pat: ['pat', 0.27, 0.5], carve: ['carve', 0.33, 0], mold: ['fill', 1.4, 0.62], stick: ['stick', 0.3, 0.8], dye: ['dye', 0.25, 0] };

export class SnowPlay {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.snow = game.world.snow;
    this.field = this.snow.field;
    this.loose = new Loose(this);
    this.flying = new Flying(this);
    this.slides = new Slides(this);
    // Which of the kit is out, how big, and which mould ('igloo' too), thing
    // and colour.
    const had = game.snowKit ?? {};
    this.kit = had.kit ?? 0;
    this.size = had.size ?? 1;
    this.mold = had.mold ?? 'bucket';
    this.bit = had.bit ?? 'carrot';
    this.tints = had.tints ?? {};
    this.dye = had.dye ?? 1;
    // What is to be told, and which go at it that belongs to (host.js undo).
    this.out = [];
    this.outGo = 0;
    this.sentAt = 0;
    this.go = 1;
    this.changed = false;
    // (Which go was last kept to be taken back, and whether it is a big ball
    // you hold.)
    this.kept = 0;
    this.heavy = false;
    // The press going on (grab), and a mould being filled and turned out.
    this.grab = null;
    this.casting = null;
    // A ball on its way between your arms and a place (bring).
    this.moving = null;
    // The ball in your hands: { r, seed, q, big }.
    this.held = null;
    // What your body is at, for the avatar (render/snow-pose.js), and where
    // it is walking to by itself.
    this.work = null;
    this.goal = null;
    this.stuck = 0;
    this.igloo = null;
    // The bricks turned out here so far, for the next to go beside them.
    this.laid = [];
    this.angel = null;
    this.spot = null;
    this.saw = new Map();
    this.time = 0;
    this.said = new Set();
    // Whether you have stacked a ball on another since the last nose.
    this.stacked = false;
  }

  // ------------------------------------------------ the kit

  get tool() {
    return KIT[this.kit].key;
  }

  // Which way and how big the tool now out works.
  get wide() {
    return SIZES[this.tool]?.[this.size] ?? 10;
  }

  // quiet: not told of what it is for, yet.
  pick(i, quiet = false) {
    this.release(true);
    if (this.held && KIT[i]?.key !== 'ball') this.putDown();
    this.kit = clamp(i, 0, KIT.length - 1);
    this.spot = null;
    this.keep();
    if (!quiet) this.tell(this.tool);
  }

  // Kept for the next island like this one.
  keep() {
    const { kit, size, mold, bit, tints, dye } = this;
    this.game.snowKit = { kit, size, mold, bit, tints, dye };
  }

  // What a tool is for, the first time it is taken out.
  tell(key = this.tool) {
    if (this.said.has(key)) return;
    this.said.add(key);
    const t = KIT[KIT_BY_KEY[key]];
    this.game.emit('toast', { icon: t.icon, text: t.say[this.game.touch ? 1 : 0] });
  }

  // ------------------------------------------------ the snow about

  get view() {
    return this.game.renderer.life?.snow ?? null;
  }

  gone(x, z) {
    return this.snow.blanket.gone(x, z);
  }

  // How high the snow on the ground is at a place, and how high whoever
  // stands in it stands (blocks), or null where there is none.
  topAt(x, z) {
    const lie = this.view?.lie;
    return lie ? lie.top(x, z, this.gone(x, z)) : this.world.top(floor(x), floor(z)) + 1;
  }

  standAt(x, z) {
    const lie = this.view?.lie;
    return lie ? lie.stand(x, z, this.gone(x, z)) : this.world.top(floor(x), floor(z)) + 1;
  }

  // Whether a place is over the snow, though in the block that lies on: the
  // land's smooth top dips under that of its blocks. (Not in a fence or a tree
  // that stands on it.)
  overLand(x, y, z) {
    const lie = this.view?.lie;
    return Boolean(lie) && y < lie.tops[floor(x) * this.world.D + floor(z)] && y > (this.standAt(x, z) ?? Infinity);
  }

  // How deep it is there still.
  restAt(x, z) {
    const lie = this.view?.lie;
    return lie?.look(x, z) ? lie.at.rest * (1 - this.gone(x, z)) : 0;
  }

  wet(x, y, z) {
    return this.world.get(floor(x), floor(y), floor(z)) === B.WATER && this.topAt(x, z) === null;
  }

  // Which way the ground leans at a place.
  leanAt(x, z, e = 0.2) {
    const here = this.topAt(x, z) ?? 0;
    const at = (a, b) => {
      const t = this.topAt(a, b);
      return t === null || abs(t - here) > 1.4 ? here : t;
    };
    return [(at(x + e, z) - at(x - e, z)) / (2 * e), (at(x, z + e) - at(x, z - e)) / (2 * e)];
  }

  // How high your feet are drawn.
  feet() {
    const b = this.game.me.body;
    return b.y + (this.view?.lift(b.x, b.y, b.z, 0.3) ?? 0);
  }

  shove(body, dx, dz) {
    shove(this.world, body, dx, dz);
  }

  // { who (a player, or null for an animal) }, or null.
  personAt(x, y, z, r) {
    for (const o of this.others()) if (hypot(o.at.x - x, o.at.z - z) < o.wide + r && y > o.at.y - 0.1 && y < o.at.y + o.tall + 0.05) return o;
    return null;
  }

  // What of it the pointer is on: { kind: 'made', 'ground', 'ball', 'bit',
  // 'block' or 'water', x, y, z, n, dist, ball or bit }.
  look(ndc) {
    const r = this.game.renderer;
    const { origin: o, dir: d } = r.ray(ndc.x, ndc.y);
    return this.meets([o.x, o.y, o.z], [d.x, d.y, d.z], WALK + r.camDist, (dist) => r.seeThrough(dist, d));
  }

  meets(o, d, far, through = () => false) {
    const { field, snow, world } = this;
    let best = null;
    const at = (dist) => o.map((v, i) => v + d[i] * dist);
    const take = (dist, kind, n, more) => {
      if (best && dist >= best.dist) return;
      const [x, y, z] = at(dist);
      best = { kind, x, y, z, n, dist, ...more };
    };
    const block = raycast(world, ...o, ...d, far, (id, x, y, z, start, dist) => (B.SOLID[id] === 1 || (id === B.WATER && start !== B.WATER)) && !through(dist));
    // The snow on the ground lies a little over its blocks: down along the
    // ray to where it goes under that.
    const to = (block?.dist ?? far) + 0.8;
    let was = max(0, (block?.dist ?? far) - 5);
    for (let t = was; block && t < to; t += 0.09) {
      const [x, y, z] = at(t);
      const top = y < world.H ? this.topAt(x, z) : null;
      if (top === null || y > top || y < top - 1.1) {
        was = t;
        continue;
      }
      let [lo, hi] = [was, t];
      for (let i = 0; i < 6; i++) {
        const m = (lo + hi) / 2;
        const [mx, my, mz] = at(m);
        if (my < (this.topAt(mx, mz) ?? -9)) hi = m;
        else lo = m;
      }
      const [px, , pz] = at(hi);
      const [gx, gz] = this.leanAt(px, pz, 0.1);
      const l = sqrt(1 + gx * gx + gz * gz);
      take(hi, 'ground', [-gx / l, 1 / l, -gz / l]);
      break;
    }
    if (block) take(block.dist, block.id === B.WATER ? 'water' : 'block', [block.nx, block.ny, block.nz], { id: block.id });
    const made = field.raycast(...o, ...d, far);
    if (made) take(made.dist, 'made', [made.nx, made.ny, made.nz]);
    for (const b of snow.balls.values()) {
      if (b.hidden) continue;
      const hit = round3(o, d, b.x, b.y, b.z, b.r);
      if (hit !== null) take(hit, 'ball', at(hit).map((v, i) => (v - [b.x, b.y, b.z][i]) / b.r), { ball: b });
    }
    // (Things stuck on are small: near enough is on them.)
    for (const b of snow.bits.values()) {
      if (abs(b.x - o[0]) > far || abs(b.z - o[2]) > far) continue;
      const y = b.y + (b.ground ? (this.view?.lift(b.x, b.y, b.z, 0.05) ?? 0) : 0);
      const hit = grips(o, d, b, y);
      if (hit !== null && (!best || hit < best.dist + 0.06)) {
        best = null;
        take(hit, 'bit', upOf(b.q), { bit: b });
      }
    }
    return best;
  }

  // ------------------------------------------------ doing, and telling

  // Does an act here and has it told. Gives how much more made snow there is.
  do(act) {
    if (!validAct(act, this.world)) return 0;
    const what = act[0];
    // (What can be taken back, as host.js remember has it.)
    if (onField(act) || what === PUT || what === PULL || what === GONE || (what === ROLL && !this.snow.balls.has(act[1])) || (what === HOLD && (act[1] === 3 || this.heavy))) this.changed = true;
    if (what === HOLD) this.heavy = act[1] === 3;
    const more = this.snow.apply(act, { fallen: (bit) => this.fell(bit) });
    this.send(act);
    return more;
  }

  // Has an act told that is done here already.
  send(act) {
    if (this.out.length && this.outGo !== this.go) this.flush();
    this.outGo = this.go;
    this.out.push(act);
    if (this.out.length >= MOST_AT_ONCE) this.flush();
  }

  flush() {
    if (!this.out.length) return;
    this.game.send({ t: 'snow', go: this.outGo, acts: this.out });
    this.out = [];
    this.sentAt = performance.now();
  }

  // A new go at it: what is done from now on is taken back together.
  next() {
    this.done();
    this.go++;
  }

  // What was done in this go can be taken back.
  done() {
    if (!this.changed) return;
    this.changed = false;
    if (this.kept === this.go) return;
    this.kept = this.go;
    this.game.profile.count('snowwork');
    this.game.undoStack.push({ kind: 'snow' });
    if (this.game.undoStack.length > 50) this.game.undoStack.shift();
    this.game.emit('undo', this.game.undoStack.length);
  }

  undo() {
    this.release(true);
    this.moving = null;
    this.done();
    this.flush();
    this.game.send({ t: 'snow', undo: true });
    this.go++;
  }

  // What everyone else did, as the island tells it.
  heard(msg) {
    const { snow } = this;
    if (Array.isArray(msg.bricks)) {
      try {
        snow.setBricks(msg.bricks);
      } catch {
        return;
      }
    }
    if (!Array.isArray(msg.acts)) return;
    for (const act of msg.acts) {
      if (!validAct(act, this.world)) continue;
      if (act[0] === HOLD && msg.by === this.game.pid) {
        // (Taken back: a ball is in your own arms again, or not any more.)
        this.held = act[1] ? { r: act[2] / U, seed: act[3], q: [0, 0, 0, 1], big: act[1] === 3 } : null;
        this.heavy = act[1] === 3;
        continue;
      }
      const had = act[0] === GONE ? snow.balls.get(act[1]) : null;
      const more = snow.apply(act, { fallen: (bit) => this.fell(bit) });
      if (act[0] === ROLL) {
        const b = snow.balls.get(act[1]);
        if (b) Object.assign(b, { by: msg.by, heard: performance.now(), going: false, hidden: false, from: null });
      }
      if (msg.by) this.seen(act, msg.by, more, had);
    }
  }

  // What a friend's work looks and sounds like from here.
  seen(act, pid, more, ball) {
    const { view } = this;
    if (!view) return;
    const what = act[0];
    const p = this.game.players.get(pid);
    if (what === HOLD) {
      if (p) this.holds(p, act.slice(1));
      return;
    }
    if (what === THROW) {
      this.flying.add(...act.slice(1, 4).map((v) => v / U), ...act.slice(4, 7).map((v) => v / U), act[7] / U);
      this.sound('snow-throw', act[1] / U, act[3] / U);
      return;
    }
    if (what === SPLAT) {
      this.splatter(...act.slice(1, 4).map((v) => v / U), act.slice(4, 7).map((v) => v / 127), act[7] / U);
      // Right on you!
      const b = this.game.me?.body;
      if (b && hypot(b.x - act[1] / U, b.z - act[3] / U) < 0.6 && abs(b.y + 0.8 - act[2] / U) < 1.3) this.hitMe(p, act);
      return;
    }
    if (p) this.sawAt(p, act);
    if (what === GONE) {
      if (ball && act[2] === 2) {
        view.puffs.burst(ball.x, ball.y, ball.z, { fast: 3, wide: ball.r, crumbs: 40, dust: 12, size: 1.3 });
        this.sound('snow-fall', ball.x, ball.z, { big: min(1, ball.r) });
      }
      return;
    }
    if (what === ROLL || what === PULL) return;
    if (what === SCRAPE || what === TRACK) {
      this.sound('snow-roll', act[1] / U, act[2] / U, { big: 0.4 });
      return;
    }
    const [x, y, z] = act[0] === PUT ? act.slice(3, 6).map((v) => v / U) : act.slice(1, 4).map((v) => v / U);
    const say = { [LUMP]: 'snow-press', [DIG]: 'snow-dig', [CUT]: 'snow-carve', [SMOOTH]: 'snow-rub', [PAT]: 'snow-pat', [HEAP]: 'snow-heap', [MOLD]: 'snow-mold', [BALL]: 'snow-press', [DYE]: 'snow-spray', [DROP]: 'snow-fall', [PUT]: 'snow-stick' }[what];
    if (say) this.sound(say, x, z);
    const dust = { [LUMP]: [4, 1], [DIG]: [10, 3], [HEAP]: [16, 6], [MOLD]: [6, 3], [BALL]: [8, 3], [DROP]: [40, 14], [CUT]: [2, 0], [PAT]: [2, 1] }[what];
    if (dust && this.game.near(x, y, z, 30)) view.puffs.burst(x, y, z, { crumbs: dust[0], dust: dust[1], fast: 1.1 });
  }

  // What a friend has in their arms, as the island tells of it.
  holds(p, [what, r, seed]) {
    p.snowHeld = what ? { r: r / U, seed, big: what === 3 } : null;
  }

  // Where a friend's hands were for that, and that they have done it.
  sawAt(p, act) {
    const o = p.atSnow;
    if (!o) return;
    const [what] = act;
    const part = { [LUMP]: 0.5, [DIG]: 0.46, [PAT]: 0.5, [HEAP]: 0.84, [MOLD]: 0.62, [PUT]: 0.8, [CUT]: 0, [SMOOTH]: 0, [DYE]: 0 }[what];
    if (what === TRACK) {
      const [x, z] = [act[3] / U, act[4] / U];
      Object.assign(o, { at: [x, this.topAt(x, z) ?? p.avatar.root.position.y, z], n: [0, 1, 0], drew: true, heard: performance.now() });
      return;
    }
    if (what === CUT) o.drew = false;
    if (part === undefined) {
      if (what === SCRAPE) o.from = [act[1] / U, this.topAt(act[1] / U, act[2] / U) ?? p.avatar.root.position.y, act[2] / U];
      return;
    }
    const at = (i) => act.slice(i, i + 3).map((v) => v / U);
    o.at = at(what === CUT ? 4 : what === PUT ? 3 : 1);
    o.n = [LUMP, DIG, PAT].includes(what) ? act.slice(5, 8).map((v) => v / 127) : what === HEAP ? [0, 1, 0] : this.field.normal(...o.at, 0.12);
    o.r = what === HEAP ? 0.2 : (act[what === CUT ? 7 : 4] ?? 10) / U;
    if (what === DYE) o.dye = act[5];
    if (what === MOLD) Object.assign(o, { r: 0.2, n: [0, 1, 0], spot: { x: o.at[0], y: o.at[1], z: o.at[2], q: act.slice(4, 8).map((v) => v / 1000), which: act[8], size: act[9] / 100 } });
    o.heard = performance.now();
    if (!part) return;
    if (what === LUMP && o.load <= 0) o.load = 3;
    o.k = o.k > part && o.k < part + 0.25 ? o.k : part;
    o.hit = true;
    o.waits = 0;
  }

  // Whether it is snow that crunches under someone's feet, not ice or a floor.
  crunches(b) {
    return b.onSnow || this.restAt(b.x, b.z) > 0.03;
  }

  // Heard as near as it is.
  sound(name, x, z, opts = {}) {
    const b = this.game.me?.body;
    if (!b) return;
    const at = max(0, 1 - hypot(b.x - x, b.z - z) / 24) ** 1.6;
    if (at > 0.02) this.game.sound.play(name, { ...opts, at });
  }

  fell(bit) {
    this.view?.puffs.burst(bit.x, bit.y, bit.z, { fast: 0.7, wide: 0.05, crumbs: 5, dust: 1 });
  }

  // ------------------------------------------------ the pointer

  // Whether your hands are free for it.
  can() {
    const g = this.game;
    return g.tool === 'snow' && Boolean(g.me) && !g.watching && !g.seat && !g.riding && !g.aboard && !g.dizzy && !g.counting && !g.pianoAt && !g.whirl && !g.lift && !g.fishing && !g.mallow && !this.angel;
  }

  // Whether the picture keeps still while you walk up to the work and round
  // it, for the pointer to stay where it is on it (render/renderer.js).
  get steady() {
    return Boolean(this.casting || this.moving || this.angel || (this.grab && this.grab.part !== 'push' && this.grab.part !== 'held'));
  }

  // How far off a place is from where you stand.
  away(at) {
    const b = this.game.me.body;
    return hypot(at.x - b.x, at.z - b.z);
  }

  // The button (or a finger) goes down at a point of the picture. Whether it
  // is on snow to work: then all it does until it is up is for this.
  press(ndc, type) {
    if (!this.can()) return false;
    if (this.casting || this.moving) return true;
    const { game } = this;
    const aim = game.aim(ndc);
    if (aim && !['block', 'far', 'snow'].includes(aim.kind)) return false;
    if (aim?.kind === 'block' && game.finds(aim.hit)) return false;
    const at = this.look(ndc);
    if (!at || at.kind === 'water' || this.away(at) > NEAR) return false;
    const up = at.y - this.feet();
    if (up > HIGH + (at.kind === 'made' ? 0 : 0.4) || up < -3) return false;
    // A guest where only the owner builds may still roll and throw.
    if (!game.mayBuild && this.tool !== 'ball') {
      game.emit('notice', { text: 'The island owner is the only builder right now. But you can make snowballs!', level: 'warn' });
      game.sound.play('no');
      return true;
    }
    this.next();
    this.goal = null;
    this.stuck = 0;
    const g = { ndc, type, at, first: at, t: 0, k: 0, beats: 0, made: 0, load: 0, hand: 1, part: '', moved: false, let: false, late: 0, path: [], tool: this.tool, checkAt: 0 };
    this.grab = g;
    if (g.tool === 'pat') g.plane = { p: [at.x, at.y, at.z], n: this.facing(at) };
    if (g.tool === 'stick' && at.kind === 'bit') {
      // Taken hold of, to put somewhere else.
      g.took = at.bit;
      this.bit = BITS[at.bit.kind].key;
      this.tints[this.bit] = at.bit.colour;
      g.size = at.bit.size;
      this.do([PULL, at.bit.id]);
      game.emit('snowkit');
    }
    if (g.tool === 'mold' && this.mold === 'igloo') this.planIgloo(at);
    return true;
  }

  drag(ndc) {
    const g = this.grab;
    if (!g) return;
    g.ndc = ndc;
    g.moved = true;
  }

  // The button is up. cancelled: a second finger came down, or the window
  // was left.
  release(cancelled = false) {
    const g = this.grab;
    if (!g || g.let) {
      if (cancelled) this.grab = null;
      return;
    }
    g.let = true;
    g.quick = g.t < TAP;
    if (cancelled) {
      if (g.took) this.do(Snow.put({ ...g.took }));
      this.over();
    }
  }

  // That is all of this go.
  over() {
    const g = this.grab;
    this.grab = null;
    this.goal = null;
    if (g && (g.tool === 'dig' || g.tool === 'carve') && g.made) this.collapse(g.last ?? g.at);
    this.done();
  }

  // Whether a tap there throws the snowball in your hand: at anyone, or
  // anything but what there is to open or take.
  throwing(aim) {
    return Boolean(this.held && !this.held.big && this.can() && !this.grab && !this.moving && (!aim || ['far', 'friend', 'critter', 'pet', 'monster', 'santa', 'snow'].includes(aim.kind) || (aim.kind === 'block' && !this.game.finds(aim.hit))));
  }

  // Everyone else about: { at (their feet, as drawn), tall, who (a player) }.
  *others() {
    const { game, view } = this;
    const drawn = (p) => ({ x: p.x, y: p.y + (view?.lift(p.x, p.y, p.z, 0.3) ?? 0), z: p.z });
    for (const p of game.players.values()) if (!p.me && p.avatar) yield { at: drawn(p.avatar.root.position), tall: 1.55, wide: 0.3, who: p };
    for (const all of [game.critters, game.pets]) for (const c of all.values()) if (c.model?.group) yield { at: drawn(c.model.group.position), tall: 0.7, wide: 0.32, who: null };
  }

  // Whoever is under the pointer, to throw at: the middle of them, or null.
  someone(ndc) {
    const { origin: o, dir: d } = this.game.renderer.ray(ndc.x, ndc.y);
    let best = null;
    for (const { at, tall, wide } of this.others()) {
      const mid = at.y + tall * 0.55;
      const t = (at.x - o.x) * d.x + (mid - o.y) * d.y + (at.z - o.z) * d.z;
      if (t < 1 || t > 45 || (best && t > best.t)) continue;
      if (hypot(o.x + d.x * t - at.x, o.z + d.z * t - at.z) > wide + 0.15 || abs(o.y + d.y * t - mid) > tall * 0.55 + 0.1) continue;
      best = { t, x: at.x, y: mid, z: at.z };
    }
    // (Not through a wall of snow, or a tree.)
    return best && (this.look(ndc)?.dist ?? Infinity) > best.t - 0.8 ? best : null;
  }

  // A tap on what was too far off to work: a snowball in hand is thrown
  // there, or else you walk over.
  tap(ndc) {
    if (!this.can()) return;
    if (this.held && !this.held.big) {
      this.throwAt(ndc, this.someone(ndc) ?? this.look(ndc));
      return;
    }
    const at = this.look(ndc);
    if (!at || at.kind === 'water') return;
    const up = at.y - this.feet();
    if (this.away(at) <= NEAR && up > HIGH) {
      this.game.emit('notice', { text: 'That is too high to reach. Pile up some snow to climb on!', level: 'info' });
      this.game.sound.play('no');
      return;
    }
    if (this.away(at) > WALK) {
      this.game.emit('notice', { text: 'That is too far away. Walk closer!', level: 'info' });
      this.game.sound.play('no');
      return;
    }
    this.goal = { x: at.x, z: at.z, far: 1.3, stroll: true };
    this.stuck = 0;
  }

  // Which way the snow faces round a place, over as wide as the tool works.
  facing(at) {
    if (at.kind !== 'made') return at.n;
    const n = this.field.normal(at.x, at.y, at.z, max(1.25 / N, (this.wide / U) * 0.45));
    return abs(n[0]) + abs(n[1]) + abs(n[2]) > 0.1 ? n : at.n;
  }

  // The first snow under the pointer, or where it goes through a plane.
  onPlane(ndc, { p, n }) {
    const { origin: o, dir: d } = this.game.renderer.ray(ndc.x, ndc.y);
    const down = d.x * n[0] + d.y * n[1] + d.z * n[2];
    if (abs(down) < 0.05) return null;
    const t = ((p[0] - o.x) * n[0] + (p[1] - o.y) * n[1] + (p[2] - o.z) * n[2]) / down;
    return t > 0 && t < 40 ? { kind: 'made', x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, n, dist: t } : null;
  }

  // ------------------------------------------------ each frame

  // Before you are moved: which way to walk by yourself, to get to the work
  // ({ x, z }, at most 1 long), or null.
  steer() {
    const { goal } = this;
    const b = this.game.me?.body;
    if (!goal || !b) return null;
    const dx = goal.x - b.x;
    const dz = goal.z - b.z;
    const d = hypot(dx, dz);
    const left = d - (goal.far ?? 0);
    if (left < (goal.near ?? 0.05)) {
      if (goal.stroll) this.goal = null;
      return null;
    }
    const v = min(goal.fast ?? 1, 0.25 + left * 1.8);
    return { x: (dx / d) * v, z: (dz / d) * v };
  }

  // How long you have got no nearer to where you are going: something is in
  // the way there, and it will have to do from here in the end.
  gets(dt, goal, body) {
    const d = hypot(goal.x - body.x, goal.z - body.z);
    const still = hypot(body.vx, body.vz) < 0.4;
    if (goal.best === undefined) this.stuck = still ? this.stuck + dt : 0;
    else if (d < goal.best - 0.04) this.stuck = 0;
    else this.stuck += still ? dt : dt / 2;
    goal.best = min(d, goal.best ?? d);
    if (this.stuck > 1.5 && goal.stroll) this.goal = null;
  }

  // Whether to hop over what is in the way there.
  get hop() {
    return Boolean(this.goal) && this.stuck > 0.3 && this.stuck < 1.2 && this.game.me.body.onGround && this.steer() !== null;
  }

  // walked: whether you go where you want by yourself (the keys, the
  // thumbstick, or flying).
  update(dt, walked) {
    const { game } = this;
    if (!(dt > 0) || !game.me) return;
    this.time += dt;
    const { body } = game.me;
    if (walked && this.goal?.stroll) this.goal = null;
    if (this.goal) this.gets(dt, this.goal, body);
    this.loose.step(dt, body.flying || game.riding || game.aboard || game.seat ? null : body, this.feet());
    if (this.view) this.view.mine = this.loose.pushing;
    this.flying.step(dt);
    this.work = null;
    if (this.angel) this.flap(dt);
    if (this.grab && !this.can()) {
      this.release(true);
      this.grab = null;
    }
    if (this.casting) this.cast(dt);
    else if (this.moving) this.bringing(dt);
    else if (this.grab) this.at(dt, walked);
    if (!this.work) this.idle();
    this.face(dt);
    if (performance.now() - this.sentAt > SEND_MS) this.flush();
  }

  // Nothing pressed: a ball pushed along just by walking into it, the arm
  // coming down after a throw, something in your arms.
  idle() {
    const { loose, snow } = this;
    const ball = performance.now() - loose.pushedAt < 160 ? snow.balls.get(loose.pushing || loose.pushed) : null;
    const thrown = this.time - (this.threw ?? -9);
    if (this.held) this.work = { tool: 'ball', part: 'carry', k: 0, t: this.time, held: this.held };
    else if (ball) this.work = { tool: 'ball', part: 'push', k: 0, t: this.time, ball, at: [ball.x, ball.y, ball.z] };
    else if (thrown < 0.35) this.work = { tool: 'ball', part: 'throw', k: thrown / 0.35, t: this.time };
  }

  // The press going on.
  at(dt, walked) {
    const g = this.grab;
    g.t += dt;
    const to = g.tool === 'pat' && g.plane ? this.onPlane(g.ndc, g.plane) : this.look(g.ndc);
    if (to && to.kind !== 'water' && !g.let && this.away(to) < NEAR + 0.8 && to.y - this.feet() < HIGH + 0.3) {
      if (DRAWN[g.tool]) this.trail(g, to);
      else g.at = to;
    }
    if (g.path.length) g.at = g.path[0];
    // (What gets bigger under the pointer gets bigger round about where that
    // was, not ever nearer to the camera.)
    let at = PILES.has(g.tool) ? this.hub(g) : g.at;
    const b = this.game.me.body;
    const l = this.away(at) || 1;
    const draws = g.tool === 'carve' && at.kind === 'ground';
    let far = draws ? DRAW[1] - SPARE : this.foot(at, STAND[g.tool], (b.x - at.x) / l, (b.z - at.z) / l);
    const on = at;
    // (Not into a ball that lies there.)
    if (at.kind === 'ball') {
      at = { ...at, x: at.ball.x, z: at.ball.z };
      far = max(far, at.ball.r + 0.34);
    }
    // Somebody has to be there to do it.
    if (draws) this.standOff(at, walked);
    else if (g.part !== 'push' && !(g.tool === 'mold' && this.mold === 'igloo') && !this.throws(at)) this.approach(at, far, walked);
    const near = this.away(at) < far + SPARE || (this.stuck > 0.4 && this.away(at) < far + 1.1) || (this.stuck > 1.3 && this.away(at) < NEAR) || walked;
    // (Let go of before you got there, it is done all the same: unless you
    // walk off, or cannot get there.)
    if (g.let && !near && ((g.late += dt) > 3 || walked)) {
      this.over();
      return;
    }
    at = on;
    this.work = { tool: g.tool, part: g.part, k: g.k, hand: g.hand, load: g.load, at: [at.x, at.y, at.z], n: at.n, r: g.tool === 'shovel' ? 0.2 + 0.1 * this.size : this.wide / U, near, t: g.t, dye: this.dye };
    this[HOW[g.tool]](g, dt, at, near);
    if (this.held) this.work = { tool: 'ball', part: 'carry', k: 0, t: this.time, held: this.held };
    else if (this.work) Object.assign(this.work, { part: g.part, k: g.k, load: g.load, from: g.from ?? null });
  }

  // Where a tool that is drawn along goes: all the way the pointer went, some
  // of it perhaps before you got there.
  trail(g, on) {
    const { path, ndc } = g;
    // (A knife held still does not go in any deeper.)
    if (g.tool === 'carve' && hypot((ndc.x - (g.was ?? ndc).x) * 1.5, ndc.y - (g.was ?? ndc).y) < 0.003) {
      g.was ??= { ...ndc };
      return;
    }
    g.was = { ...ndc };
    const last = path.at(-1) ?? g.at;
    const step = max(0.012, (this.wide / U) * DRAWN[g.tool]);
    if (path.length < 400 && hypot(on.x - last.x, on.y - last.y, on.z - last.z) > step) path.push(on);
    else if (!path.length) g.at = on;
  }

  // On to the next place of that. Whether there was one.
  along(g) {
    if (!g.path.length) return false;
    g.path.shift();
    if (g.path.length) g.at = g.path[0];
    return g.path.length > 0;
  }

  // Whether a press there throws the snowball in your hand.
  throws(at) {
    return this.held && !this.held.big && this.away(at) > 2.3;
  }

  // How far off one stands, that way from the work: at the foot of the heap
  // it is on, not up on that, if arms get there from it.
  foot(at, far, ux, uz) {
    let best = null;
    for (let more = 0; more < 0.62; more += 0.1) {
      const [x, z] = [at.x + ux * (far + more), at.z + uz * (far + more)];
      const ground = this.standAt(x, z) ?? this.feet();
      const top = this.field.floor(x, z, at.y + 0.6, ground);
      const cost = max(0, (top === Infinity ? at.y + 0.6 : top) - ground) + more * 0.3;
      if (!best || cost < best.cost) best = { cost, far: far + more };
    }
    return best.far;
  }

  // Where the pointer is, as long as it keeps still.
  hub(g) {
    const { ndc } = g;
    if (g.hub && hypot((ndc.x - g.hub.ndc.x) * 1.5, ndc.y - g.hub.ndc.y) < 0.045) return g.hub;
    g.on = null;
    return (g.hub = { ...g.at, ndc: { ...ndc } });
  }

  // How far it is from a place out of what is made there, that way.
  wayOut(at, way, far) {
    const { field } = this;
    let t = 0;
    while (t < far && field.sample(at.x + way[0] * t, at.y + 0.04 + way[1] * t, at.z + way[2] * t) > MID) t += 0.03;
    return t;
  }

  // The next place to press some on, round about there: the hollowest of a
  // few, so that it gets bigger all round, and a little higher than wide.
  about(at) {
    const { field } = this;
    if (field.sample(at.x, at.y + 0.04, at.z) <= MID) return at;
    const [a, b] = across(at.n);
    let best = null;
    for (let i = 0; i < 14; i++) {
      const up = 0.04 + 0.96 * random();
      const side = sqrt(1 - up * up);
      const t = random() * 2 * PI;
      const way = at.n.map((v, j) => v * up + (a[j] * cos(t) + b[j] * sin(t)) * side);
      const far = this.wayOut(at, way, 2.4);
      const much = far / (0.8 + 0.4 * up);
      if (!best || much < best.much) best = { much, far, way };
    }
    const [x, y, z] = [at.x, at.y + 0.04, at.z].map((v, j) => v + best.way[j] * best.far);
    const n = field.normal(x, y, z, 2 / N);
    return { ...at, kind: 'made', x, y, z, n: abs(n[0]) + abs(n[1]) + abs(n[2]) > 0.1 ? n : best.way };
  }

  // Off to where the work can be reached from, and not so as to hide it.
  approach(at, far, walked) {
    const b = this.game.me.body;
    if (walked) {
      this.goal = null;
      return;
    }
    const d = this.away(at);
    const cam = this.game.renderer.camera.position;
    const c = atan2(cam.x - at.x, cam.z - at.z);
    const here = atan2(b.x - at.x, b.z - at.z);
    let off = angle(here - c);
    // (Nor from behind what faces the other way.)
    const flat = hypot(at.n[0], at.n[2]);
    const behind = flat > 0.45 && (sin(here) * at.n[0] + cos(here) * at.n[2]) / flat < (flat > 0.75 ? 0.15 : -0.2);
    const hides = (abs(off) < 0.4 && at.y - this.feet() < 1.5) || behind;
    if (this.goal) {
      // On the way: there still, if the work has not gone elsewhere.
      if (hypot(this.goal.to[0] - at.x, this.goal.to[1] - at.z) < 0.35 && this.stuck < 0.8) return;
      this.goal = null;
    }
    if (d < far + SPARE - 0.05 && d > far - 0.34 && !hides) return;
    if (this.stuck > 0.8 && d < NEAR) return;
    const side = (o) => sin(c + o) * at.n[0] + cos(c + o) * at.n[2];
    if (hides || abs(off) < 0.75) {
      const s = flat > 0.4 && abs(side(0.95) - side(-0.95)) > 0.25 ? (side(0.95) > side(-0.95) ? 1 : -1) : off < 0 ? -1 : 1;
      off = 0.95 * s;
    }
    const a = c + off;
    const d1 = this.grab && at.kind !== 'ball' ? this.foot(at, STAND[this.grab.tool], sin(a), cos(a)) : far;
    this.goal = { x: at.x + sin(a) * d1, z: at.z + cos(a) * d1, to: [at.x, at.z], near: 0.07 };
    this.stuck = 0;
  }

  // Only as near to where you draw on the ground as the stick is long, or
  // back out of its way: from where you are, and not over what is drawn.
  standOff(at, walked) {
    const b = this.game.me.body;
    const d = this.away(at);
    this.goal = null;
    if (walked || (d > DRAW[0] && d < DRAW[1] - 0.05)) return;
    const yaw = d > 0.05 ? atan2(b.x - at.x, b.z - at.z) : this.game.me.yaw + PI;
    const far = d < DRAW[0] ? DRAW[0] + 0.3 : DRAW[1] - 0.35;
    this.goal = { x: at.x + sin(yaw) * far, z: at.z + cos(yaw) * far, near: 0.05, to: [at.x, at.z] };
  }

  // You face what you are at.
  face(dt) {
    const { me } = this.game;
    const w = this.work;
    if (!w?.at || w.part === 'scoop' || (this.goal && !w.near)) return;
    const b = me.body;
    const [dx, dz] = [w.at[0] - b.x, w.at[2] - b.z];
    if (hypot(dx, dz) < 0.12) return;
    me.yaw += angle(atan2(dx, dz) - me.yaw) * min(1, dt * 11);
  }

  // One go of the hands, secs long: at each time in `marks` ([when, act],
  // when from 0 to 1) its act is done. Whether the go is over.
  beat(g, dt, secs, marks) {
    const was = g.k;
    g.k += dt / secs;
    for (const [when, act] of marks) if (was < when && g.k >= when) act();
    if (g.k < 1) return false;
    g.k = 0;
    g.beats++;
    return true;
  }

  // Where there is snow to take up by your feet: { x, z, rest (how deep) }, or
  // null. Beside you, and not from under what you are making.
  dip(ahead = 0.5) {
    const { grab, field, game } = this;
    const { me } = game;
    const b = me.body;
    const at = grab?.hub ?? this.casting?.spot ?? null;
    let best = null;
    for (const [turn, dear] of [[0.85, 0], [-0.85, 0.03], [1.3, 0.05], [-1.3, 0.06], [1.8, 0.1], [-1.8, 0.1], [0.4, 0.12], [-0.4, 0.12]]) {
      const a = me.yaw + turn;
      const x = b.x + sin(a) * ahead;
      const z = b.z + cos(a) * ahead;
      const rest = this.restAt(x, z);
      const top = rest > 0 ? this.topAt(x, z) : null;
      const under = top !== null && field.floor(x, z, top + 0.7, top + 0.04) > top + 0.06;
      const near = at ? max(0, 0.45 - hypot(at.x - x, at.z - z)) : 0;
      const good = rest - dear - near - (under ? 0.3 : 0);
      if (!best || good > best.good) best = { x, z, rest, good };
    }
    return best.rest < 0.025 ? null : best;
  }

  // The place of the next scoop, for your hands to go to.
  dips(g, ahead) {
    const d = this.dip(ahead);
    g.dip = d;
    g.from = d ? [d.x, this.topAt(d.x, d.z) ?? this.feet(), d.z] : null;
  }

  // So much snow (blocks) taken up from there.
  scoop(volume, d = this.dip()) {
    if (!d) return;
    const wide = scoopWidth(volume, d.rest);
    this.do([SCRAPE, cells(d.x), cells(d.z), wide, 105]);
    const y = this.topAt(d.x, d.z) ?? this.feet();
    this.view?.puffs.burst(d.x, y + 0.05, d.z, { fast: 1, wide: wide / U / 2, crumbs: 6 + volume * 60, dust: 2 + volume * 16, size: 0.8, ground: y - 0.1 });
  }

  // A loose ball that is worked on lies still for good.
  settle(ball) {
    this.do([GONE, ball.id, 1]);
    this.do(Snow.settle(ball));
  }

  // After a cut: what nothing holds up any more comes down.
  collapse(at) {
    const { field, view, world } = this;
    if (!view) return;
    const tops = new Map();
    const top = (i, k) => {
      const key = i * 8192 + k;
      let t = tops.get(key);
      if (t === undefined) tops.set(key, (t = (this.topAt((i + 0.5) / N, (k + 0.5) / N) ?? -9) * N));
      return t;
    };
    const solid = (i, j, k) => B.SOLID[world.get(i >> 4, j >> 4, k >> 4)] === 1;
    const held = (i, j, k) => j <= top(i, k) + 0.5 || solid(i, j - 1, k) || solid(i + 1, j, k) || solid(i - 1, j, k) || solid(i, j, k + 1) || solid(i, j, k - 1) || solid(i, j + 1, k);
    const R = max(9, ceil((this.wide / U) * N * 1.6) + 5);
    for (const p of unheld(field, at.x * N, at.y * N, at.z * N, R, held)) {
      const [i, j, k] = p.at;
      const [mx, my, mz] = p.middle.map((v) => v / N);
      const ground = max(1, this.topAt(mx, mz) ?? my - 1);
      this.do([DROP, i * (U / N) + 2, j * (U / N) + 2, k * (U / N) + 2, clamp(p.n, 1, 200000), cells(ground)]);
      const big = min(1, p.n / 6000);
      view.puffs.burst(mx, my, mz, { way: [0, -0.4, 0], fast: 1.2 + big, wide: 0.1 + 0.35 * big, crumbs: 10 + 60 * big, dust: 4 + 16 * big, size: 1 + 0.5 * big, ground });
      this.sound('snow-fall', mx, mz, { big });
    }
  }

  // ------------------------------------------------ the tools

  // Handful by handful: scooped up by your feet and pressed on.
  build(g, dt, at, near) {
    if (at.kind === 'ball') {
      if (near) this.settle(at.ball);
      return;
    }
    const r = this.wide;
    if (g.load <= 0) {
      if (g.let && g.made) return this.over();
      // (What is high up takes longer to stoop from, so more is taken up.)
      const high = at.y - this.feet() > 0.75;
      g.part = 'scoop';
      if (!near) {
        g.k = 0;
        return;
      }
      if (g.k === 0) this.dips(g);
      const done = this.beat(g, dt, high ? 0.52 : 0.38, [[0.42, () => {
        this.scoop((r / U) ** 3 * (high ? 11 : 7), g.dip);
        this.sound('snow-scoop', at.x, at.z, { big: this.size / 2 });
      }]]);
      if (done) g.load = (this.size === 2 ? 3 : 4) + (high ? 3 : 0);
      return;
    }
    if (g.let && g.made) return this.over();
    g.part = 'press';
    g.on ??= this.about(at);
    this.work.at = [g.on.x, g.on.y, g.on.z];
    this.work.n = g.on.n;
    if (!near && g.k < 0.4) return;
    const done = this.beat(g, dt, 0.23, [[0.5, () => this.pressOn(g, g.on, r)]]);
    if (done) {
      g.on = null;
      g.load--;
      g.hand = -g.hand;
    }
  }

  pressOn(g, at, r) {
    const n = this.facing(at);
    const [a, b] = across(n);
    const t = random() * 2 * PI;
    const s = (r / U) * 0.3 * sqrt(random());
    const out = (r / U) * (at.kind === 'made' ? -0.2 : 0.16);
    const p = [at.x, at.y, at.z].map((v, i) => v + n[i] * out + (a[i] * cos(t) + b[i] * sin(t)) * s);
    this.do([LUMP, ...p.map(cells), r, ...ways(n), seedling()]);
    g.made++;
    this.full();
    this.view?.puffs.burst(at.x, at.y, at.z, { way: n, fast: 0.55, wide: r / U / 2, crumbs: 3 + this.size * 2, dust: 1, size: 0.75 });
    this.sound('snow-press', at.x, at.z);
    this.game.buzz(6);
  }

  // The shovel: in, up and over on to the heap.
  shovel(g, dt, at, near) {
    if (g.let && g.made && (g.k === 0 || g.k > 0.86 || g.load <= 0)) return this.over();
    g.part = 'shovel';
    if (!near && g.k > 0.46) return;
    const volume = this.wide;
    if (g.k === 0) this.dips(g, 0.78);
    const done = this.beat(g, dt, 0.8, [
      [0.24, () => {
        this.scoop((volume / 1000) * 0.9, g.dip);
        g.load = 1;
        this.sound('snow-shovel', at.x, at.z);
      }],
      [0.68, () => {
        g.load = 0;
        const b = this.game.me.body;
        const way = [at.x - b.x, 0.5, at.z - b.z].map((v) => v * 0.8);
        this.view?.puffs.burst(b.x + (at.x - b.x) * 0.6, max(this.feet() + 0.7, at.y + 0.3), b.z + (at.z - b.z) * 0.6, { way, fast: 1.6, wide: 0.13, crumbs: 14 + this.size * 8, dust: 3, size: 1.2, ground: at.y - 0.05 });
      }],
      [0.84, () => this.heap(g, at, volume)],
    ]);
    if (done) g.hand = 1;
  }

  heap(g, at, volume) {
    if (at.kind === 'ball') this.settle(at.ball);
    const ground = this.topAt(at.x, at.z) ?? at.y;
    const lean = this.leanAt(at.x, at.z).map((v) => clamp(round(v * 100), -300, 300));
    this.do([HEAP, cells(at.x), cells(max(1, ground)), cells(at.z), volume, ...lean, seedling()]);
    g.made++;
    this.full();
    this.view?.puffs.burst(at.x, at.y + 0.1, at.z, { fast: 1.1, wide: 0.2, crumbs: 8 + this.size * 6, dust: 5 + this.size * 3, ground: at.y - 0.1 });
    this.sound('snow-heap', at.x, at.z, { big: this.size / 2 });
    this.game.buzz(10);
  }

  // Dug out of what is made, or down into what lies on the ground.
  dig(g, dt, at, near) {
    if (g.let && g.made) return this.over();
    g.part = 'dig';
    if (!near && g.k < 0.3) return;
    this.beat(g, dt, 0.42, [[0.46, () => {
      if (at.kind === 'ball') this.settle(at.ball);
      const r = this.wide;
      const n = this.facing(at);
      const b = this.game.me.body;
      if (at.kind === 'ground' || at.kind === 'block') this.do([SCRAPE, cells(at.x), cells(at.z), round(r * 1.5), 120]);
      if (at.kind === 'made' || this.madeNear(at, r / U)) this.do([DIG, ...[at.x, at.y, at.z].map((v, i) => cells(v - n[i] * (r / U) * 0.3)), r, ...ways(n), seedling()]);
      g.made++;
      const back = [b.x - at.x, 0.9, b.z - at.z].map((v) => v * 0.7);
      this.view?.puffs.burst(at.x + n[0] * 0.1, at.y + 0.08, at.z + n[2] * 0.1, { way: back, fast: 1.7, wide: r / U / 1.6, crumbs: 10 + this.size * 8, dust: 3 + this.size, size: 1.05, ground: this.feet() });
      this.sound('snow-dig', at.x, at.z);
      this.game.buzz(8);
      if (g.beats % 2 === 1) this.collapse(at);
    }]]);
  }

  madeNear(at, r) {
    const { field } = this;
    for (const [a, b, c] of [[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r], [0, r, 0]]) if (field.sample(at.x + a, at.y + b, at.z + c) > 0) return true;
    return false;
  }

  // A mitten rubbed over it, round and round.
  rub(g, dt, at, near) {
    if (g.let && g.made && !g.path.length) return this.over();
    g.part = 'smooth';
    if (!near) return;
    if (at.kind === 'ball') this.settle(at.ball);
    g.k = (g.k + dt * 1.9) % 1;
    g.since = (g.since ?? 1) + dt;
    if (g.since < 1 / 16) return;
    g.since = 0;
    this.along(g);
    g.made++;
    if (!this.madeNear(at, this.wide / U)) return;
    this.do([SMOOTH, cells(at.x), cells(at.y), cells(at.z), this.wide, 42]);
    if (g.made % 3 === 1) this.sound('snow-rub', at.x, at.z);
    if (g.made % 5 === 2) this.view?.puffs.burst(at.x, at.y, at.z, { way: at.n, fast: 0.4, wide: 0.1, crumbs: 2, dust: 0.6, size: 0.5 });
  }

  // Patted flat, all of it in line with where you began.
  pat(g, dt, at, near) {
    if (g.let && g.made) return this.over();
    g.part = 'pat';
    if (!near && g.k < 0.3) return;
    this.beat(g, dt, 0.27, [[0.5, () => {
      if (g.first.kind === 'ball' && this.snow.balls.has(g.first.ball.id)) this.settle(g.first.ball);
      const r = this.wide;
      const { n } = g.plane;
      if (this.madeNear(at, r / U)) this.do([PAT, cells(at.x), cells(at.y), cells(at.z), r, ...ways(n), 55]);
      else if (n[1] > 0.7) this.do([SCRAPE, cells(at.x), cells(at.z), r, 26]);
      g.made++;
      this.view?.puffs.burst(at.x, at.y, at.z, { way: n, fast: 0.5, wide: r / U / 1.5, crumbs: 2, dust: 1.6, size: 0.7 });
      this.sound('snow-pat', at.x, at.z);
      this.game.buzz(8);
    }]]);
  }

  // A knife (or, on the ground, a stick) drawn along it.
  carve(g, dt, at, near) {
    if (g.let && g.made && !g.path.length) return this.over();
    g.part = at.kind === 'ground' ? 'draw' : 'carve';
    g.k = (g.k + dt * 3) % 1;
    if (!near) return;
    if (g.first.kind === 'ball' && this.snow.balls.has(g.first.ball.id)) this.settle(g.first.ball);
    g.since = (g.since ?? 1) + dt;
    if (g.since < 1 / 36 || (g.last && !g.path.length)) return;
    g.since = 0;
    // (Quicker, with a long way still to go.)
    const r = this.wide;
    for (let n = 1 + min(3, floor(g.path.length / 8)); n > 0; n--) {
      at = g.path[0] ?? at;
      const from = g.last && hypot(g.last.x - at.x, g.last.y - at.y, g.last.z - at.z) < 0.6 ? g.last : at;
      if (at.kind === 'made' || at.kind === 'ball') this.do([CUT, cells(from.x), cells(from.y), cells(from.z), cells(at.x), cells(at.y), cells(at.z), r]);
      else if (at.kind === 'ground') this.do([TRACK, cells(from.x), cells(from.z), cells(at.x), cells(at.z), r + 1, 235]);
      g.last = at;
      if (!this.along(g)) break;
    }
    g.made++;
    if (g.made % 4 === 1) this.sound('snow-carve', at.x, at.z);
    if (g.made % 2) this.view?.puffs.burst(at.x, at.y, at.z, { way: at.n, fast: 0.6, wide: 0.03, crumbs: 2 + this.size, dust: 0.5, size: 0.55, ground: this.feet() });
  }

  // Coloured water, or water that freezes.
  spray(g, dt, at, near) {
    if (g.let && g.made && !g.path.length) return this.over();
    g.part = 'dye';
    if (!near) return;
    if (at.kind === 'ball') this.settle(at.ball);
    g.k = (g.k + dt * 4) % 1;
    g.since = (g.since ?? 1) + dt;
    if (g.since < 0.075) return;
    g.since = 0;
    const r = this.wide;
    this.along(g);
    if (!this.madeNear(at, r / U)) {
      if (!this.said.has('dye-ground')) {
        this.said.add('dye-ground');
        this.game.emit('toast', { icon: '🎨', text: 'Spray it on something you have made of snow!' });
      }
      g.made++;
      return;
    }
    const ice = this.dye === ICED;
    this.do([DYE, cells(at.x), cells(at.y), cells(at.z), r, this.dye, ice ? 3 : 2]);
    g.made++;
    if (g.made % 2) this.sound(ice ? 'snow-pour' : 'snow-spray', at.x, at.z);
  }

  // ------------------------------------------------ moulds

  // Where a mould (or a thing) would go, the pointer being there.
  settleOn(at, flat) {
    const b = this.game.me.body;
    const yaw = atan2(b.x - at.x, b.z - at.z);
    if (at.n[1] > 0.62 || !flat) {
      const y = at.kind === 'made' || at.kind === 'block' ? at.y : (this.topAt(at.x, at.z) ?? at.y);
      return { x: at.x, y: y - 0.03, z: at.z, q: turnTo(0, 1, 0, yaw) };
    }
    return { x: at.x, y: at.y, z: at.z, q: turnTo(...at.n, flatSpin(at.n)) };
  }

  moldSpot(at) {
    const which = MOLD_BY_KEY[this.mold] ?? 1;
    const size = this.wide / 100;
    const spot = { ...this.settleOn(at, MOLDS[which].flat), which, size };
    if (this.mold !== 'brick') return spot;
    // A brick goes in line with one nearby: beside it, or on top.
    let best = 0.34 * size;
    let found = null;
    for (const o of this.laid) {
      if (o.size !== size || hypot(o.x - at.x, o.y - at.y, o.z - at.z) > 1.3 * size) continue;
      const [ax, , az] = turn(o.q, 1, 0, 0);
      for (const [along, up] of [[1, 0], [-1, 0], [0.5, 1], [-0.5, 1], [0, 1]]) {
        const p = [o.x + ax * along * 0.54 * size, o.y + up * 0.313 * size, o.z + az * along * 0.54 * size];
        const d = hypot(p[0] - at.x, p[1] + 0.1 * size - at.y, p[2] - at.z) + (along === 0 ? 0.06 : 0);
        if (d < best && !this.laid.some((e) => hypot(e.x - p[0], e.y - p[1], e.z - p[2]) < 0.2 * size)) {
          best = d;
          found = { x: p[0], y: p[1], z: p[2], q: o.q };
        }
      }
    }
    return found ? { ...spot, ...found } : spot;
  }

  fill(g, dt, at, near) {
    if (this.mold === 'igloo') return this.laying(g, dt);
    g.part = 'hold';
    this.spot = this.work.spot = this.moldSpot(at);
    if (!g.let) return;
    this.casting = { t: 0, spot: this.spot, near };
    this.casts = (this.casts ?? 0) + 1;
    this.casting.quick = this.casts > 3;
    this.over();
  }

  // Filled, turned over, pressed down and lifted off.
  cast(dt) {
    const c = this.casting;
    const { spot } = c;
    const at = { x: spot.x, y: spot.y, z: spot.z, n: [0, 1, 0], kind: 'ground' };
    this.approach(at, STAND.mold, false);
    if (this.away(at) > STAND.mold + SPARE && this.stuck < 0.5 && c.t < 0.02) {
      this.work = { tool: 'mold', part: 'hold', k: 0, at: [at.x, at.y + 0.2, at.z], n: at.n, spot, near: false };
      this.spot = spot;
      return;
    }
    const was = c.t;
    if (!was) this.dips(c);
    c.t += dt / (c.quick ? CAST.quick : CAST.slow);
    const when = (t, f) => was < t && c.t >= t && f();
    when(0.02, () => {
      this.scoop(0.06 * spot.size ** 3, c.dip);
      this.sound('snow-scoop', at.x, at.z);
    });
    when(0.2, () => this.sound('snow-scoop', at.x, at.z, { big: 0.6 }));
    when(0.62, () => {
      this.do([MOLD, cells(spot.x), cells(spot.y), cells(spot.z), ...spot.q.map((v) => round(v * 1000)), spot.which, round(spot.size * 100)]);
      this.full();
      if (MOLDS[spot.which].key === 'brick') this.laid.push({ x: spot.x, y: spot.y, z: spot.z, q: spot.q, size: spot.size });
      if (this.laid.length > 400) this.laid.shift();
      this.sound('snow-mold', at.x, at.z);
      this.view?.puffs.burst(at.x, at.y + 0.05, at.z, { fast: 0.9, wide: 0.28 * spot.size, crumbs: 8, dust: 6, size: 0.8, ground: at.y - 0.05 });
      this.game.buzz(12);
    });
    this.work = { tool: 'mold', part: c.t < 0.4 ? 'fill' : c.t < 0.7 ? 'turn' : 'lift', k: c.t, at: [at.x, at.y + MOLDS[spot.which].up * spot.size, at.z], n: at.n, spot, near: true, from: c.from };
    this.spot = null;
    if (c.t < 1) return;
    this.casting = null;
    this.goal = null;
    this.done();
  }

  // An igloo: where, how big, and its bricks one after another for as long
  // as you hold.
  planIgloo(at) {
    const had = this.igloo;
    if (had && had.i < had.list.length && hypot(had.x - at.x, had.z - at.z) < had.R + 2.2) return;
    const R = IGLOOS[this.size];
    const cam = this.game.renderer.camera.position;
    const yaw = atan2(cam.x - at.x, cam.z - at.z) + 0.5;
    const y = this.standAt(at.x, at.z) ?? at.y;
    this.igloo = { x: at.x, y, z: at.z, R, yaw, i: 0, list: iglooBricks(R, yaw) };
  }

  laying(g, dt) {
    const o = this.igloo;
    if (!o || o.i >= o.list.length) return this.over();
    const b = this.game.me.body;
    const e = o.list[o.i];
    const at = [o.x + e.x, o.y + e.y, o.z + e.z];
    // (You build it from inside, as is done, and turn as you go.)
    const far = hypot(e.x, e.z);
    const inside = max(0, far - 0.86);
    const [ux, uz] = far > 0.01 ? [e.x / far, e.z / far] : [0, 1];
    this.goal = { x: o.x + ux * inside, z: o.z + uz * inside, near: 0.1 };
    const near = hypot(this.goal.x - b.x, this.goal.z - b.z) < 0.55 || this.stuck > 0.6;
    g.part = 'lay';
    this.work.at = at;
    this.work.near = near;
    this.work.spot = { x: at[0], y: at[1], z: at[2], q: e.q, which: e.which, size: e.size };
    if (g.let && g.made && g.k < 0.1) return this.over();
    if (!near && g.k < 0.4) return;
    this.beat(g, dt, 0.4, [
      [0.1, () => this.sound('snow-scoop', at[0], at[2])],
      [0.62, () => {
        this.do([MOLD, ...at.map(cells), ...e.q.map((v) => round(v * 1000)), e.which, round(e.size * 100)]);
        this.full();
        g.made++;
        o.i++;
        this.sound('snow-mold', at[0], at[2]);
        this.view?.puffs.burst(...at, { fast: 0.7, wide: 0.25, crumbs: 4, dust: 3, size: 0.8 });
        this.game.buzz(8);
        if (o.i < o.list.length) return;
        // Out by the door.
        this.over();
        this.igloo = null;
        this.game.profile.count('igloos');
        this.goal = { x: o.x + sin(o.yaw) * (o.R + 1.3), z: o.z + cos(o.yaw) * (o.R + 1.3), near: 0.15, stroll: true };
        this.stuck = 0;
        this.game.emit('toast', { icon: '🛖', text: 'Your igloo is done! Go in and out by the door — smooth it, or dig a window with 🔪 Carve.' });
        this.game.sound.play('fanfare');
      }],
    ]);
  }

  // ------------------------------------------------ things stuck on

  bitSpot(at) {
    const kind = BITS.findIndex((b) => b.key === this.bit);
    const info = BITS[kind];
    const size = this.wide / 100;
    const b = this.game.me.body;
    const yaw = atan2(b.x - at.x, b.z - at.z);
    let q;
    let n = at.n;
    if (info.top || info.worn) {
      n = [0, 1, 0];
      q = turnTo(0, 1, 0, yaw);
    } else {
      // (Sticks point up a little, as arms do; what is flat goes the right
      // way up.)
      if (info.key === 'stick' && n[1] < 0.6) n = unit([n[0], n[1] + 0.35, n[2]]);
      if (info.key === 'flag' || info.key === 'lantern') n = at.n[1] > 0.3 || info.key === 'lantern' ? [0, 1, 0] : unit([n[0], n[1] + 1.2, n[2]]);
      q = turnTo(...n, info.key === 'glasses' || info.key === 'mitten' ? flatSpin(n) : 0);
    }
    const ground = at.kind === 'ground' || at.kind === 'block';
    // (On the ground, by its blocks: it is drawn as much higher as that is.)
    const y = ground ? at.y - (this.view?.lift(at.x, this.world.top(floor(at.x), floor(at.z)) + 1, at.z, 0.05) ?? 0) : at.y;
    return { kind, x: at.x, y, z: at.z, q, colour: this.tints[this.bit] ?? 0, size, ground, shown: [at.x, at.y, at.z] };
  }

  stick(g, dt, at) {
    g.part = 'stick';
    g.k = min(1, g.k + dt * 5);
    // A scarf or a hat goes round the neck of a ball, or on its top.
    this.spot = { ...this.bitSpot(at), real: true };
    if (g.size) this.spot.size = g.size;
    if (!g.let) return;
    if (g.took && !g.moved && g.t < 0.4) {
      // Only taken off.
      this.sound('snow-stick', at.x, at.z);
      return this.over();
    }
    if (this.snow.bits.size >= MAX_BITS) {
      this.game.emit('notice', { text: 'There are as many things here as the snow can hold. Take some off first!', level: 'info' });
      return this.over();
    }
    if (at.kind === 'ball') this.settle(at.ball);
    const b = { ...this.spot, id: newId() };
    this.do(Snow.put(b));
    if (this.bit === 'carrot' && this.stacked && at.kind !== 'ground') {
      this.stacked = false;
      this.game.profile.count('snowmen');
    }
    this.sound('snow-stick', at.x, at.z);
    this.view?.puffs.burst(at.x, at.y, at.z, { way: at.n, fast: 0.5, wide: 0.04, crumbs: 4, dust: 1, size: 0.6 });
    this.game.buzz(8);
    this.over();
  }

  // ------------------------------------------------ snowballs

  // Squeezed out of a scoop of snow, bigger the longer you hold; or, on a
  // ball that lies there, pushed along or lifted.
  ball(g, dt, at, near) {
    if (this.held) {
      g.part = 'held';
      if (!g.let) return;
      if (!g.quick && g.moved) return this.over();
      // (At anyone right there, too: it is not put down on them.)
      const who = !this.held.big && this.someone(g.ndc);
      if (who) {
        this.throwAt(null, who);
        return this.over();
      }
      if (!near && !this.throws(at)) return;
      this.place(at);
      this.over();
      return;
    }
    if (g.first.kind === 'ball' && this.snow.balls.has(g.first.ball.id)) return this.pushAlong(g, g.first.ball, near);
    if (g.r === undefined) {
      g.part = 'scoop';
      if (!near) {
        if (g.let && !g.quick) this.over();
        return;
      }
      if (g.k === 0) this.dips(g);
      const done = this.beat(g, dt, SQUEEZE.scoop, [[0.42, () => {
        this.scoop(0.02, g.dip);
        this.sound('snow-scoop', at.x, at.z);
      }]]);
      if (!done) return;
      g.r = SQUEEZE.from;
      g.seed = seedling();
    }
    g.part = 'squeeze';
    const was = g.r;
    g.r = min(SQUEEZE.to, g.r + ((SQUEEZE.to - SQUEEZE.from) * dt) / SQUEEZE.secs);
    g.k += dt / 0.36;
    if (g.k >= 1) {
      g.k = 0;
      if (g.r > was || g.beats === 0) {
        const b = this.game.me.body;
        this.sound('snow-squeeze', b.x, b.z, { tight: (g.r - SQUEEZE.from) / (SQUEEZE.to - SQUEEZE.from) });
        this.game.buzz(6);
        g.beats++;
      }
    }
    this.work.r = g.r;
    this.work.seed = g.seed;
    if (!g.let) return;
    this.take({ r: max(0.075, g.r), seed: g.seed, q: [0, 0, 0, 1], big: false });
    this.over();
    if (!this.said.has('throw')) {
      this.said.add('throw');
      this.game.emit('toast', { icon: '❄️', text: this.game.touch ? 'A snowball! Tap far off to throw it, or on the snow by your feet to put it down.' : 'A snowball! Click far off to throw it, or on the snow by your feet to put it down.' });
    }
  }

  // The ball under the pointer: you go round behind it and push it where the
  // pointer goes; let go of without having moved, it is lifted.
  pushAlong(g, ball, near) {
    g.part = 'push';
    this.work.at = [ball.x, ball.y + ball.r * 0.3, ball.z];
    this.work.ball = ball;
    this.work.near = this.away(ball) < ball.r + 0.62;
    if (g.let) {
      if (!g.moved && g.t < 0.5) this.lift(ball);
      this.over();
      return;
    }
    if (!g.moved) {
      this.approach({ x: ball.x, y: ball.y, z: ball.z, n: [0, 1, 0] }, 0.42 + ball.r, false);
      return;
    }
    const to = this.look(g.ndc);
    if (to && to.kind !== 'water' && to.ball !== ball) g.to = [to.x, to.z];
    if (!g.to) return;
    const b = this.game.me.body;
    const dx = g.to[0] - ball.x;
    const dz = g.to[1] - ball.z;
    const d = hypot(dx, dz);
    if (d < 0.16) {
      this.goal = null;
      return;
    }
    const [ux, uz] = [dx / d, dz / d];
    // Behind it, a little into it, so that you push.
    const back = 0.22 + ball.r * 0.9;
    const spot = [ball.x - ux * back, ball.z - uz * back];
    const [px, pz] = [b.x - ball.x, b.z - ball.z];
    const along = -(px * ux + pz * uz);
    const off = px * uz - pz * ux;
    if (along < back * 0.72 && hypot(px, pz) < back + 0.9) {
      // Round it first, on the side you are on.
      const s = off < 0 ? -1 : 1;
      const a = atan2(px, pz);
      const step = angle(atan2(-ux, -uz) - a);
      const next = a + clamp(step || s, -0.8, 0.8);
      this.goal = { x: ball.x + sin(next) * (back + 0.22), z: ball.z + cos(next) * (back + 0.22), near: 0.02 };
    } else this.goal = { x: spot[0], z: spot[1], near: 0.005, fast: 0.85 };
  }

  // A ball brought from your arms to a place, or (back) the other way; then
  // `then` is done. big: how big it is once there (a snowball pressed into the
  // snow comes away with more of it).
  bring(ball, to, secs, { back = false, big = ball.r, then = null } = {}) {
    this.moving = { ball, to, secs, back, then, k: 0, from: ball.r, more: big - ball.r };
  }

  bringing(dt) {
    const m = this.moving;
    m.k = min(1, m.k + dt / m.secs);
    if (m.more > 0) m.ball.r = m.from + m.more * max(0, m.k * 2 - 1);
    this.work = { tool: 'ball', part: 'bring', k: m.back ? 1 - m.k : m.k, t: this.time, held: m.ball, at: m.to, near: true };
    if (m.k < 1) return;
    this.moving = null;
    m.then?.();
  }

  take(ball) {
    this.held = ball;
    this.do([HOLD, ball.big ? 3 : 2, clamp(cells(ball.r), 1, cells(LIFT_TOGETHER)), ball.seed]);
  }

  empty() {
    this.held = null;
    this.do([HOLD, 0, 0, 0]);
  }

  // A ball lifted off the ground, with a friend's help if it is a big one.
  lift(ball) {
    const { game } = this;
    if (this.away(ball) > ball.r + 1.5) return;
    if (ball.r > LIFT_ALONE) {
      const friend = ball.r <= LIFT_TOGETHER && [...game.players.values()].find((p) => !p.me && p.avatar && hypot(p.avatar.root.position.x - ball.x, p.avatar.root.position.z - ball.z) < ball.r + 1.4);
      if (!friend) {
        game.emit('notice', { text: ball.r <= LIFT_TOGETHER ? 'Oof, too heavy to lift alone! Get a friend to stand by it and help.' : 'Oof! That one is far too heavy to lift — it makes a good bottom for a snowman.', level: 'info' });
        game.sound.play('no');
        this.sound('snow-squeeze', ball.x, ball.z);
        return;
      }
      game.emit('toast', { icon: '💪', text: `${friend.name} helps you lift it!` });
    }
    const { r, seed, q } = ball;
    this.do([GONE, ball.id, 0]);
    this.take({ r, seed, q: [...q], big: true });
    this.bring(this.held, [ball.x, ball.y, ball.z], 0.3 + r * 0.5, { back: true });
    this.sound('snow-squeeze', ball.x, ball.z);
    this.view?.puffs.burst(ball.x, ball.y - r, ball.z, { fast: 0.8, wide: r, crumbs: 8, dust: 4 });
  }

  // What is in your hands put where the pointer is: on another ball, on snow
  // you have made, or down on the ground.
  place(at) {
    const h = this.held;
    if (!h) return;
    if (!h.big && this.away(at) > 2.3) return this.throwAt(null, at);
    if (this.away(at) > NEAR) return;
    const { game } = this;
    const r = h.r;
    const on = at.kind === 'ball' ? at.ball : null;
    const stands = on || at.kind === 'made' || at.kind === 'bit';
    if (stands && !game.mayBuild) {
      game.sound.play('no');
      return;
    }
    const secs = 0.26 + r * 0.55;
    if (!stands) {
      if (this.snow.balls.size >= MAX_BALLS) {
        this.empty();
        game.emit('notice', { text: 'So many balls lie about here already! Stack some of them up first.', level: 'info' });
        return;
      }
      const big = max(BALL_MIN, r);
      const b = { id: newId(), x: at.x, y: (this.standAt(at.x, at.z) ?? at.y) + big * 0.96, z: at.z, r: big, q: h.q, seed: h.seed, moving: false };
      this.bring(h, [b.x, b.y, b.z], secs, { big, then: () => {
        this.empty();
        this.do(Snow.roll(b));
        this.done();
        const mine = this.snow.balls.get(b.id);
        if (mine) mine.going = true;
        this.sound('snow-press', at.x, at.z);
        this.view?.puffs.burst(at.x, at.y, at.z, { fast: 0.7, wide: r * 0.8, crumbs: 5, dust: 3 });
        if (this.said.has('roll')) return;
        this.said.add('roll');
        game.emit('toast', { icon: '⛄', text: 'Now walk into it to roll it along: it gets bigger and bigger!' });
      } });
      return;
    }
    let spot;
    if (on) {
      const lean = clamp(hypot(at.x - on.x, at.z - on.z) / on.r, 0, 1);
      const a = atan2(at.x - on.x, at.z - on.z);
      // On its top, a little to the side if that is where you point.
      const side = lean > 0.75 ? (lean - 0.75) * on.r : 0;
      spot = [on.x + sin(a) * side, on.y + (on.r + r) * 0.9, on.z + cos(a) * side];
    } else {
      // (On what is made: over the middle of its top, if near that.)
      const n = at.n[1] > 0.35 ? unit([at.n[0] * 0.35, at.n[1], at.n[2] * 0.35]) : at.n;
      spot = [at.x + n[0] * r * 0.86, at.y + n[1] * r * 0.86, at.z + n[2] * r * 0.86];
    }
    if (spot[1] - this.feet() > HIGH) {
      game.emit('notice', { text: 'That is too high to lift it to. Pile up some snow to stand on!', level: 'info' });
      game.sound.play('no');
      return;
    }
    this.bring(h, spot, secs, { then: () => {
      if (on && this.snow.balls.has(on.id)) this.settle(on);
      this.stacked = true;
      this.empty();
      this.do(Snow.settle({ x: spot[0], y: spot[1], z: spot[2], r, q: h.q, seed: h.seed }));
      this.done();
      this.full();
      this.sound('snow-mold', at.x, at.z);
      this.view?.puffs.burst(spot[0], spot[1] - r * 0.85, spot[2], { fast: 0.9, wide: r * 0.7, crumbs: 12, dust: 6, ground: at.y - 0.5 });
      game.buzz(14);
    } });
  }

  // Put down by your feet.
  putDown() {
    const { me } = this.game;
    const b = me.body;
    const far = 0.4 + this.held.r;
    const [x, z] = [b.x + sin(me.yaw) * far, b.z + cos(me.yaw) * far];
    this.place({ kind: 'ground', x, y: this.topAt(x, z) ?? this.feet(), z, n: [0, 1, 0] });
  }

  throwAt(ndc, at) {
    const h = this.held;
    const { me, renderer } = this.game;
    if (!h || h.big) return;
    const b = me.body;
    let to = at && [at.x, at.y, at.z];
    if (!to) {
      const { origin: o, dir: d } = renderer.ray(ndc.x, ndc.y);
      to = [o.x + d.x * 26, o.y + d.y * 26, o.z + d.z * 26];
    }
    me.yaw = atan2(to[0] - b.x, to[2] - b.z);
    const from = [b.x + sin(me.yaw) * 0.32, this.feet() + 1.3, b.z + cos(me.yaw) * 0.32];
    const { v } = arc(from, to, 12.5);
    const r = min(h.r, 0.24);
    this.empty();
    this.flying.add(...from, ...v, r, 1);
    this.send([THROW, ...from.map(cells), ...v.map((e) => clamp(cells(e), -40 * U, 40 * U)), clamp(cells(r), 4, 17)]);
    this.threw = this.time;
    this.game.sound.play('snow-throw');
    this.game.profile.count('snowballs');
  }

  // Yours has burst on something: a little of it sticks there.
  splat(f, hit, way) {
    const n = hit.n;
    this.send([SPLAT, ...hit.at.map(cells), ...ways(n), clamp(cells(f.r), 4, 128)]);
    this.splatter(...hit.at, n, f.r);
    if (hit.person) {
      const { who } = hit.person;
      if (!who) return;
      this.game.emit('toast', { icon: '❄️', text: `Splat! Right on ${who.name}!` });
      who.avatar?.playEmote('surprise');
      return;
    }
    if (!this.game.mayBuild || hit.on === 'ground') return;
    this.next();
    this.do([LUMP, ...hit.at.map((v, i) => cells(v - way[i] * 0.01)), 9, ...ways(n), seedling()]);
    this.done();
  }

  splatter(x, y, z, n, r) {
    this.view?.puffs.burst(x + n[0] * 0.05, y + n[1] * 0.05, z + n[2] * 0.05, { way: n, fast: 2.4, wide: r * 0.6, crumbs: 26, dust: 10, size: 1 });
    this.sound('snow-splat', x, z);
  }

  // A friend's got you.
  hitMe(p, act) {
    const { game } = this;
    const b = game.me.body;
    b.vx -= (act[4] / 127) * 2.2;
    b.vz -= (act[6] / 127) * 2.2;
    game.renderer.jolt?.(act[4] / 127, act[6] / 127, { down: 0.02, zoom: 0.012 });
    game.buzz(22);
    game.emit('toast', { icon: '❄️', text: `Brrr! ${p?.name ?? 'A friend'} got you with a snowball!` });
  }

  // ------------------------------------------------ a snow angel

  // Down on your back in the snow, arms and legs swept out and in.
  makeAngel() {
    const { game } = this;
    const b = game.me?.body;
    if (!b || this.angel || !this.can() || !b.onGround || this.held) return false;
    if (this.restAt(b.x, b.z) < 0.08) {
      game.emit('notice', { text: 'The snow is too thin here for an angel. Find some deep and fresh!', level: 'info' });
      game.sound.play('no');
      return false;
    }
    this.release(true);
    this.next();
    this.goal = null;
    this.angel = { t: 0, x: b.x, z: b.z, yaw: game.me.yaw, swept: -1 };
    this.print([[0, -0.72, 0.15, 170], [0, -1.24, 0.15, 150]], [[0, -0.42, 0, -1.05, 0.17, 150]]);
    this.sound('snow-heap', b.x, b.z, { big: 0.4 });
    this.view?.puffs.burst(b.x - sin(game.me.yaw) * 0.7, this.feet() + 0.1, b.z - cos(game.me.yaw) * 0.7, { fast: 1.5, wide: 0.45, crumbs: 26, dust: 14 });
    return true;
  }

  // Hollows and tracks pressed into the snow round the angel: places are
  // [across, along] from your feet, the way you face.
  print(dents, tracks) {
    const { x, z, yaw } = this.angel;
    const at = (a, l) => [cells(x + sin(yaw) * l + cos(yaw) * a), cells(z + cos(yaw) * l - sin(yaw) * a)];
    for (const [a, l, r, much] of dents) this.do([SCRAPE, ...at(a, l), cells(r), much]);
    for (const [a0, l0, a1, l1, r, much] of tracks) this.do([TRACK, ...at(a0, l0), ...at(a1, l1), cells(r), much]);
  }

  flap(dt) {
    const o = this.angel;
    const { me } = this.game;
    o.t += dt;
    const wave = 0.5 - 0.5 * cos(max(0, o.t - ANGEL.down) * ANGEL.rate);
    const sweep = o.t > ANGEL.down && o.t < 3.1;
    if (sweep && abs(wave - o.swept) > 0.16) {
      o.swept = wave;
      const arm = 0.35 + 1.45 * wave;
      const leg = 0.1 + 0.42 * wave;
      const lines = [];
      for (const s of [-1, 1]) {
        lines.push([s * 0.14, -1.0, s * (0.14 + sin(arm) * 0.44), -1.0 + cos(arm) * 0.44, 0.06, 165]);
        lines.push([s * 0.07, -0.66, s * (0.07 + sin(leg) * 0.6), -0.66 + cos(leg) * 0.6, 0.075, 165]);
      }
      this.print([], lines);
      this.sound('snow-rub', o.x, o.z);
    }
    this.work = { tool: 'angel', part: 'angel', k: wave, t: o.t, yaw: o.yaw };
    me.body.vx = me.body.vz = 0;
    me.yaw = o.yaw;
    if (o.t < 3.4) return;
    this.angel = null;
    this.work = null;
    // Up, and a step out of it.
    const b = me.body;
    shove(this.world, b, sin(o.yaw) * 0.35, cos(o.yaw) * 0.35);
    b.vy = 4.5;
    this.done();
    this.game.sound.play('star');
    this.game.emit('toast', { icon: '👼', text: 'A snow angel! It will snow over by and by.' });
    this.game.profile.count('angels');
  }

  // ------------------------------------------------ what is shown

  // How your body is meanwhile (render/avatar.js ANIM), or null: as ever.
  get anim() {
    if (this.angel) return ANIM.angel;
    const w = this.work;
    if (!w) return null;
    if (w.part === 'carry') return ANIM.carry;
    if (w.near === false) return null;
    return w.part === 'push' ? ANIM.push : ANIM.work;
  }

  // What you are at, seen from your feet as you stand now: for your body
  // (render/life/snow/pose.js).
  get job() {
    const { body, yaw } = this.game.me;
    return this.work && !this.angel ? fromFeet(this.work, [body.x, this.feet(), body.z], yaw) : null;
  }

  // What is in your hand, with nothing going on.
  get inHand() {
    // (A carrot held where it is to go is there, not in your hand.)
    if (this.game.tool !== 'snow' || !this.can() || this.held || this.work?.part === 'stick') return null;
    const { tool } = this;
    if (tool === 'mold') return this.mold === 'igloo' ? null : { tool, more: MOLD_BY_KEY[this.mold] ?? 1, size: this.wide / 100 };
    if (tool === 'stick') return { tool, more: BIT_BY_KEY[this.bit], size: this.wide / 100, colour: this.tints[this.bit] ?? 0 };
    return ['shovel', 'dig', 'pat', 'carve', 'dye'].includes(tool) ? { tool, more: tool === 'dye' ? this.dye : 0 } : null;
  }

  // The same for friends, in the last number of what your page tells of you
  // (game.js sendMove): which of the kit is out (0: none), and how high your
  // hands are.
  get saying() {
    if (this.game.tool !== 'snow') return 0;
    const w = this.work;
    const up = w?.at ? clamp(round((w.at[1] - this.feet()) / 0.3), 0, 7) : 2;
    return ((this.kit + 1) << 1) | (up << 5);
  }

  // Friends at work: what their page says they are at, in time with what
  // comes of it (seen).
  friends(dt) {
    const { game, snow, view } = this;
    for (const p of game.players.values()) {
      const a = p.avatar;
      const s = p.snaps?.at(-1);
      if (p.me || !a || !s) continue;
      const at = a.root.position;
      const feet = [at.x, at.y + (view?.lift(at.x, at.y, at.z, 0.3) ?? 0), at.z];
      a.duck = this.ducks(at.x, feet[1], at.z);
      const flags = s.anim === ANIM.rope || s.anim === ANIM.sit ? 0 : (s.flags ?? 0);
      const tool = KIT[((flags >> 1) & 15) - 1]?.key ?? null;
      const o = (p.atSnow ??= { k: 0, hand: 1, load: 0, part: '', waits: 0, hit: false, heard: -1e9, t: 0, since: 0 });
      o.t += dt;
      a.toolOut = ['shovel', 'dig', 'pat', 'carve', 'dye'].includes(tool) && !p.snowHeld ? { tool, more: tool === 'dye' ? (o.dye ?? 1) : 0 } : null;
      if (s.anim === ANIM.carry && p.snowHeld) {
        a.job = { part: 'carry', k: 0, t: o.t, held: { q: [0, 0, 0, 1], ...p.snowHeld } };
        continue;
      }
      if (s.anim === ANIM.push) {
        const ball = [...snow.balls.values()].filter((b) => !b.hidden).sort((b, c) => hypot(b.x - at.x, b.z - at.z) - hypot(c.x - at.x, c.z - at.z))[0];
        a.job = ball && hypot(ball.x - at.x, ball.z - at.z) < ball.r + 0.9 ? fromFeet({ part: 'push', k: 0, t: o.t, ball, at: [ball.x, ball.y, ball.z] }, feet, a.root.rotation.y) : null;
        continue;
      }
      if (s.anim !== ANIM.work || !tool) {
        a.job = null;
        Object.assign(o, { k: 0, load: 0, part: '', since: 0 });
        continue;
      }
      // (Where they last did something, or about where that would be.)
      const yaw = a.root.rotation.y;
      const fresh = o.at && performance.now() - o.heard < 1500 && hypot(o.at[0] - at.x, o.at[2] - at.z) < 2.4;
      const w = { t: o.t, r: tool === 'ball' ? clamp(SQUEEZE.from + ((SQUEEZE.to - SQUEEZE.from) * (o.since - SQUEEZE.scoop)) / SQUEEZE.secs, SQUEEZE.from, SQUEEZE.to) : (o.r ?? 0.15), dye: o.dye ?? 1, near: true, seed: 1, n: fresh ? o.n : [0, 1, 0], at: fresh ? o.at : [at.x + sin(yaw) * 0.55, feet[1] + (flags >> 5) * 0.3, at.z + cos(yaw) * 0.55] };
      this.goOn(o, tool, dt);
      a.job = fromFeet({ ...w, part: o.part, k: o.k, hand: o.hand, load: o.load, spot: o.spot ?? null, from: o.from ?? null }, feet, yaw);
      if ((o.part === 'fill' || o.part === 'turn' || o.part === 'lift') && !o.spot) a.job.part = 'scoop';
    }
  }

  // One friend's go of the hands: up to just before what it does, and on once
  // that has been heard of.
  goOn(o, tool, dt) {
    if (tool === 'hands' && o.load <= 0) {
      o.part = 'scoop';
      o.k += dt / 0.38;
      if (o.k >= 1) Object.assign(o, { k: 0, load: 4, hit: false, waits: 0 });
      return;
    }
    // (A snowball: a scoop of snow first, then squeezed bigger and bigger.)
    if (tool === 'ball') {
      o.since = (o.since ?? 0) + dt;
      if (o.since < SQUEEZE.scoop) {
        Object.assign(o, { part: 'scoop', k: o.since / SQUEEZE.scoop });
        return;
      }
    }
    const [part, secs, mark] = BEATS[tool];
    o.part = part === 'carve' && o.drew ? 'draw' : part;
    const was = o.k;
    o.k += dt / secs;
    if (mark && !o.hit && was < mark && o.k >= mark) {
      o.waits += dt;
      if (o.waits < 0.7) {
        o.k = mark - 0.01;
        return;
      }
    }
    if (part === 'fill') o.part = o.k < 0.4 ? 'fill' : o.k < 0.7 ? 'turn' : 'lift';
    if (o.k < 1) return;
    Object.assign(o, { k: 0, hit: false, waits: 0, hand: -o.hand, load: o.load - 1 });
  }

  // How far down the roof over someone keeps them (shared/snow/walk.js).
  ducks(x, y, z) {
    return snowAbout(this.field, x, y, z) ? clamp((TALL - 0.04 - roomOver(this.field, x, z, y)) / 0.6, 0, 1) : 0;
  }

  // Everyone dressed for it, once they have been posed: what is in their
  // hands.
  dress() {
    const { game, view } = this;
    if (!view) return;
    for (const p of game.players.values()) if (p.avatar) view.dress(p.avatar);
  }

  // No room for more made snow on the island (field.js MAX_BRICKS).
  full() {
    if (!this.field.full) return;
    this.field.full = false;
    if (this.time - (this.toldFull ?? -99) < 20) return;
    this.toldFull = this.time;
    this.game.emit('notice', { text: 'There is as much made of snow here as the island can hold. Dig some away to make more!', level: 'info' });
  }

  // Where the pointer is, with no button down (never of a finger): shown on
  // the snow, how wide the tool would work there.
  hover(ndc) {
    if (!this.view) return;
    this.point(ndc);
    this.view.preview(this.spot);
  }

  point(ndc) {
    const { view } = this;
    if (this.grab || this.casting) {
      const g = this.grab;
      if (g?.at && !['stick', 'mold', 'ball'].includes(g.tool)) view.mark(g.at, this.ring(), g.let ? 0 : 0.5);
      else view.mark(null);
      return;
    }
    const at = ndc && this.can() ? this.look(ndc) : null;
    const near = at && at.kind !== 'water' && this.away(at) <= NEAR && at.y - this.feet() < HIGH;
    this.nigh = Boolean(near) && !this.throws(at);
    this.spot = null;
    if (!near) {
      view.mark(null);
      this.pointed = null;
      return;
    }
    this.pointed = at.kind;
    if (this.tool === 'mold' && this.mold !== 'igloo') this.spot = this.moldSpot(at);
    else if (this.tool === 'stick' && at.kind !== 'bit') this.spot = this.bitSpot(at);
    if (this.tool === 'mold' && this.mold === 'igloo') {
      const o = this.igloo;
      if (o && hypot(o.x - at.x, o.z - at.z) < o.R + 2.2) view.mark({ x: o.x, y: o.y, z: o.z }, o.R, 0.7);
      else view.mark(at, IGLOOS[this.size], 0.8);
    } else if (this.spot) view.mark(null);
    else if (at.kind === 'ball') view.mark({ x: at.ball.x, y: at.ball.y, z: at.ball.z }, at.ball.r, 0);
    else view.mark(at, this.ring(), 0.85);
  }

  // How wide the ring round the pointer is (blocks).
  ring() {
    const { tool, wide } = this;
    if (tool === 'shovel') return 0.2 + 0.09 * this.size;
    if (tool === 'ball') return this.held ? max(BALL_MIN, this.held.r) : 0.13;
    return max(0.045, wide / U);
  }

  clear() {
    this.flying.clear();
    this.view?.mark(null);
    this.view?.preview(null);
    this.grab = this.casting = this.held = this.work = this.goal = this.angel = null;
  }
}

const unit = (v) => {
  const l = hypot(...v) || 1;
  return v.map((e) => e / l);
};
// Two ways along a surface that faces n.
function across(n) {
  const a = abs(n[1]) < 0.9 ? unit([n[2], 0, -n[0]]) : [1, 0, 0];
  return [a, [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]];
}
const turn = ([x, y, z, w], a, b, c) => {
  const [p, q, r] = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)];
  return [a + w * p + y * r - z * q, b + w * q + z * p - x * r, c + w * r + x * q - y * p];
};
const upOf = (q) => turn(q, 0, 1, 0);
// What someone is at (SnowPlay.work), as seen from their feet at `o`, facing
// yaw: x to the side their second arm is, y up, z ahead.
function fromFeet(w, o, yaw) {
  const [s, c] = [sin(yaw), cos(yaw)];
  const way = ([x, y, z]) => [x * c - z * s, y, x * s + z * c];
  const from = (p) => way(p.map((v, i) => v - o[i]));
  const [hs, hc] = [-sin(yaw / 2), cos(yaw / 2)];
  const spin = ([x, y, z, k]) => [hc * x + hs * z, hc * y + hs * k, hc * z - hs * x, hc * k - hs * y];
  const { at, ball, n, spot } = w;
  return {
    ...w,
    at: at && from(at),
    n: n && way(n),
    from: w.from && from(w.from),
    spot: spot && { ...spot, p: from(spot.shown ?? [spot.x, spot.y, spot.z]), q: spin(spot.q) },
    ball: ball && { p: from([ball.x, ball.y, ball.z]), r: ball.r },
  };
}
// How far to turn what lies on its back (its picture's way up is -z) for it
// to be the right way up on a wall that faces n.
function flatSpin(n) {
  if (n[1] > 0.95) return 0;
  // Where its -z comes to without any spin, and how far that is from up.
  const q = turnTo(...n, 0);
  const up = unit([-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]]);
  const [ax, az] = [turn(q, 1, 0, 0), turn(q, 0, 0, 1)];
  return atan2(-dot(up, ax), -dot(up, az));
}
// Where a ray (d: 1 long) takes hold of a thing stuck on, its foot at that
// height, or null.
function grips(o, d, b, y) {
  const { across, grab, round: egg } = BITS[b.kind];
  if (egg) {
    // (As a ball, all of it being squashed.)
    const [up, tall, wide] = egg.map((v) => v * b.size);
    const k = wide / tall;
    const l = sqrt(d[0] * d[0] + d[1] * d[1] * k * k + d[2] * d[2]);
    const hit = round3([o[0], (o[1] - y - up) * k, o[2]], [d[0] / l, (d[1] * k) / l, d[2] / l], b.x, 0, b.z, wide);
    return hit === null ? null : hit / l;
  }
  const [from, to, thick] = grab.map((v) => v * b.size);
  const way = across ? turn(b.q, 1, 0, 0) : upOf(b.q);
  // How near the ray comes to the rod, and where.
  const w = [o[0] - b.x - way[0] * from, o[1] - y - way[1] * from, o[2] - b.z - way[2] * from];
  const along = dot(d, way);
  const s = clamp((dot(way, w) - along * dot(d, w)) / max(1e-6, 1 - along * along), 0, to - from);
  const t = along * s - dot(d, w);
  if (t < 0) return null;
  const off = w.map((v, i) => v + d[i] * t - way[i] * s);
  const r = max(0.05, thick);
  const left = r * r - dot(off, off);
  return left < 0 ? null : max(0, t - sqrt(left));
}

// Where a ray meets a ball, or null.
function round3(o, d, x, y, z, r) {
  const [a, b, c] = [x - o[0], y - o[1], z - o[2]];
  const t = a * d[0] + b * d[1] + c * d[2];
  const off = a * a + b * b + c * c - t * t;
  if (t < 0 || off > r * r) return null;
  return max(0, t - sqrt(r * r - off));
}
