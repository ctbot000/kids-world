// 🎅 Santa Claus, who comes to see every island of your own all through
// December (never the shared Adventure Isle, which is laid out and balanced
// as it is).
//
// A little while after someone is there he flies in from far out over the sea
// in his sleigh, five reindeer in front, the first of them with a shiny red
// nose. He goes once round over the island, dropping presents for whoever
// finds them (they are loot, loot.js: whoever picks one up, everyone gets what
// is in it), and lands on some clear, level ground near one of the players.
// There he hops down and stands by his sleigh for a few minutes, with a present
// of your own for each of you, one a visit: some coins, and a capsule toy
// (gashapon.js), one you do not have yet if there is one. The very first is
// another thing altogether, once only: a big golden box that will not keep
// still, with a baby reindeer in it, to keep as your pet (words.js PETS; nobody
// gets one any other way). Then he climbs back up, wishes everyone a good night,
// and is off over the sea, to come again in a few minutes. With nowhere to land
// (a Grow Island that is all sea still, or someone out in a boat) he stops up in
// the air over them instead, and lets all his presents down there.
//
// Everything he does in a visit follows from where he stops, worked out the
// same on every machine (Flight): the island picks the place (landingSpot),
// tells everyone, and keeps who has had a present (SantaSim, run by room.js);
// each page draws him by its own clock (santa-view.js). Never saved: an island
// opened again waits for him afresh.
import * as B from './blocks.js';
import { TOYS } from './gashapon.js';
import { landOn } from './loot.js';
import { Rng } from './rng.js';
import { madeOver } from './snow/walk.js';

// ---------------------------------------------------------------- when he comes

// Whether it is time for him at all: December, by the calendar of whoever's
// machine the island is on. A test, or a script that needs him (or needs him
// kept away), sets globalThis.kidsWorldSanta to true (or false).
export function santaSeason(now = Date.now()) {
  if (typeof globalThis.kidsWorldSanta === 'boolean') return globalThis.kidsWorldSanta;
  return new Date(now).getMonth() === 11;
}

// He sets off this long after someone is there, and again this long after he
// has gone (from and to); with a game going that he would be in the way of, he
// looks again a little later.
export const FIRST_MS = 40_000;
export const AGAIN_MS = [5 * 60_000, 7 * 60_000];
export const LOOK_AGAIN_MS = 20_000;

// ---------------------------------------------------------------- what he gives

// The coins in a present out of his hands, for whoever he gives it to, and in
// one he dropped from the sky, for everyone.
export const GIFT_COINS = 25;
export const DROP_COINS = [2, 4];
// How many he drops on his way round the island, and how long they lie there
// before they fly to everyone by themselves.
export const DROPS = 8;
export const DROP_LIFE_MS = 90_000;
// How near him you come to get yours, as your page sees it; the island lets a
// little more through, as you have moved on a little by the time it hears.
export const SANTA_REACH = 3.2;
export const REACH_SLACK = 2;

const TOY_WEIGHTS = [10, 4, 1];
// The toy in a present for someone with these toys (gear.toys: how many of
// each): one they do not have yet, the commoner ones likelier, or any at all
// once they have every one. rand: 0 to 1.
export function giftToy(have = {}, rand = Math.random) {
  const missing = TOYS.filter((t) => !(have?.[t.key] > 0));
  const list = missing.length ? missing : TOYS;
  const total = list.reduce((n, t) => n + TOY_WEIGHTS[t.rare], 0);
  let r = rand() * total;
  for (const t of list) {
    r -= TOY_WEIGHTS[t.rare];
    if (r < 0) return t;
  }
  return list.at(-1);
}
export const isGiftToy = (key) => TOYS.some((t) => t.key === key);

// Where the very special present is set down, [x, y, z], as the page of whoever
// it is for picked it (at: where they are): somewhere beside them, or null for
// nonsense, and for an ordinary present.
const BESIDE = 4;
export function specialSpot(spot, at) {
  if (!Array.isArray(spot) || spot.length !== 3 || !spot.every(Number.isFinite)) return null;
  const [x, y, z] = spot;
  return Math.hypot(x - at.x, z - at.z) <= BESIDE && Math.abs(y - at.y) <= BESIDE ? spot.map((n) => +n.toFixed(2)) : null;
}

// ---------------------------------------------------------------- what he says

// His name, icon and the colour of his words, and what he says out loud, each
// line spoken once by scripts/films/boss-voices.mjs (npm run voices) into
// public/audio/voices/santa-<key>.mp3: over the island, as he lands (or stops
// up in the air), giving you your present, whenever you talk to him after that,
// and as he goes; and with his very special present, as he hands it over, when
// it moves, and at what comes out of it (santa-special.js); and seeing that one
// again.
export const SANTA = { name: 'Santa Claus', icon: '🎅', color: '#ff6b5e' };
export const SANTA_SAYS = {
  hello: 'Ho, ho, ho! Merry Christmas!',
  landed: 'Come and get your presents, everyone!',
  hover: 'Nowhere to land? Never mind. Catch!',
  gift: 'This one is for you! You have been very good this year.',
  gift2: 'I made this one with you in mind. Merry Christmas!',
  special: 'This one is different. Careful with it!',
  moving: 'Wait. Did that box just move?',
  surprise: 'Ho, ho, ho! A baby reindeer! It wants to come with you!',
  deer: 'Look who it is! You two are good friends already.',
  chat1: 'Rudolph lights the way. What a clever nose!',
  chat2: 'I do love milk and cookies. Ho, ho, ho!',
  chat3: 'Be kind to each other. That is the best present of all.',
  chat4: 'It is chilly up there in the sky!',
  bye: 'Merry Christmas to all, and to all a good night!',
};
export const CHATS = ['chat1', 'chat2', 'chat3', 'chat4'];

// ---------------------------------------------------------------- his team

// Where each reindeer goes, from the middle of the sleigh: how far ahead of it,
// and how far to the side; the first, all by itself, is Rudolph.
export const TEAM = [
  { ahead: 7.1, side: 0 },
  { ahead: 5.05, side: 0.55 },
  { ahead: 5.05, side: -0.55 },
  { ahead: 2.95, side: 0.55 },
  { ahead: 2.95, side: -0.55 },
];
export const TEAM_NAMES = ['Rudolph', 'Dasher', 'Dancer', 'Comet', 'Cupid'];
const TEAM_FRONT = 8.2;
// Where he sits in the sleigh, from its middle on the ground: how high, and how
// far behind; and where he stands beside it once he has hopped down.
export const SEAT = { up: 0.82, ahead: -0.42 };
export const STAND = { side: 2.2, ahead: 0.5 };

// ---------------------------------------------------------------- his flight

// How fast he goes, in blocks a second, and how long he takes to get up to it
// (and to slow down from it as he lands).
const CRUISE = 14;
const SPEED_UP = 4.5;
// How far straight on he goes from the ground before he turns, how far it takes
// him to climb all the way up, how tight he turns, and how far past the island's
// edge he comes from and goes to.
const STRAIGHT = 26;
const CLIMB = 42;
const TURN_R = 11;
const PAST = 78;
// How high over his landing place he flies at the least, and how far over the
// tallest thing under his way.
export const HIGH = 13;
const OVER = 4;
// And how high over who he comes to see he stops, with nowhere to land.
const HOVER_HIGH = 5;
// How many times round the island he goes on his way in, and on his way out.
const ROUNDS_IN = 1;
const ROUNDS_OUT = 0.45;

// On the ground, in seconds: when he hops down after landing and is on his
// feet, how long the sleigh stays, when before it goes he says goodbye, starts
// hopping back up, and is in his seat again; and how long he stays up in the
// air with nowhere to land.
export const HOP_DOWN = [0.9, 1.7];
export const STAY = 150;
export const HOVER = 16;
export const SAY_BYE = 6.5;
export const HOP_UP = [1.9, 1.1];
const HOP_HIGH = 0.9;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (k) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

// How far he has come t seconds after setting off from the ground, and how long
// it takes him to come so far; landing is the same, backwards.
export const goneBy = (t) => (t <= 0 ? 0 : t < SPEED_UP ? (CRUISE * t * t) / (2 * SPEED_UP) : CRUISE * (t - SPEED_UP / 2));
const timeFor = (s) => (s < (CRUISE * SPEED_UP) / 2 ? Math.sqrt((2 * SPEED_UP * s) / CRUISE) : s / CRUISE + SPEED_UP / 2);

// The way from where he stops (v), heading along yaw: straight on and climbing
// (after `flat` blocks along the ground), `rounds` times round over the middle
// of the island, and away over the sea; a point every block. It is the way he
// goes when he leaves; and, gone along backwards, how he comes.
class Way {
  constructor(v, yaw, { flat, rounds }) {
    const at = v;
    this.at0 = at;
    this.yaw0 = yaw;
    const { cx, cz, high } = v;
    const R = clamp(v.short * 0.3, 16, 34);
    const far = v.long / 2 + PAST;
    const pts = [];
    let { x, z } = at;
    let heading = yaw;
    let swept = 0;
    let side = 0;
    let was = null;
    let away = null;
    for (let s = 0; s < 2000; s++) {
      const out = Math.atan2(x - cx, z - cz);
      const r = Math.hypot(x - cx, z - cz);
      const y = at.y + (high - at.y) * smooth((s - flat) / CLIMB) + (away === null ? 0 : Math.min(12, (s - away) * 0.12));
      pts.push([x, y, z, heading]);
      if (away !== null && r > far) break;
      if (s >= STRAIGHT) {
        // Round whichever way he is going already.
        if (!side) side = Math.abs(wrap(out + Math.PI / 2 - heading)) < Math.PI / 2 ? 1 : -1;
        if (was !== null && r > 1) swept += Math.abs(wrap(out - was));
        was = out;
        if (away === null && swept >= rounds * TAU) away = s;
        const want = away !== null ? out : out + side * (Math.PI / 2 + clamp(((r - R) / R) * 1.4, -1.1, 1.1));
        heading += clamp(wrap(want - heading), -1 / TURN_R, 1 / TURN_R);
      }
      x += Math.sin(heading);
      z += Math.cos(heading);
    }
    this.pts = pts;
    this.length = pts.length - 1;
  }

  // Where he is s blocks along it, as { x, y, z, yaw, lift (how far over the
  // ground it started on) }: before its start, straight back along the ground;
  // past its end, straight on.
  at(s) {
    if (s <= 0) {
      const { x, y, z } = this.at0;
      return { x: x + Math.sin(this.yaw0) * s, y, z: z + Math.cos(this.yaw0) * s, yaw: this.yaw0, lift: 0 };
    }
    const i = Math.min(this.length - 1, Math.floor(s));
    const k = s - i;
    const a = this.pts[i];
    const b = this.pts[i + 1];
    const y = a[1] + (b[1] - a[1]) * k;
    return { x: a[0] + (b[0] - a[0]) * k, y, z: a[2] + (b[2] - a[2]) * k, yaw: a[3] + wrap(b[3] - a[3]) * Math.min(1, k), lift: y - this.at0.y };
  }
}

// A whole visit, worked out from where he stops (v: { x, y, z, dir, side, sy,
// high, cx, cz, short, long }): x, y, z the ground under the middle of his
// sleigh, dir which of sixteen ways it faces, side which side of it he stands
// on (1 or -1; 0: up in the air, with nowhere to land), sy the ground there,
// high how high he flies, and the island he flies round: its middle, and its
// shorter and longer side.
export const DIRS = 16;
export const dirYaw = (dir) => (dir / DIRS) * TAU;
export class Flight {
  constructor(v) {
    this.v = v;
    this.yaw = dirYaw(v.dir);
    this.air = v.side === 0;
    this.come = new Way(v, this.yaw + Math.PI, { flat: 1.5, rounds: ROUNDS_IN });
    this.go = new Way(v, this.yaw, { flat: TEAM_FRONT + 0.6, rounds: ROUNDS_OUT });
    // When he lands, sets off again, and has gone, in seconds from the start.
    this.lands = timeFor(this.come.length);
    this.leaves = this.lands + (this.air ? HOVER : STAY);
    this.ends = this.leaves + timeFor(this.go.length);
    const f = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
    // Where he stands beside the sleigh, turned out from it.
    this.stand = { x: v.x + f.x * STAND.ahead - f.z * STAND.side * v.side, y: v.sy, z: v.z + f.z * STAND.ahead + f.x * STAND.side * v.side, yaw: this.yaw - (Math.PI / 2) * v.side };
  }

  // 'in' the air on his way, 'here' on the ground, 'out' again, or 'gone'.
  phase(age) {
    return age < this.lands ? 'in' : age < this.leaves ? 'here' : age < this.ends ? 'out' : 'gone';
  }

  // How fast he is going, in blocks a second.
  speed(age) {
    const t = age < this.lands ? this.lands - age : age - this.leaves;
    return CRUISE * clamp(t / SPEED_UP, 0, 1);
  }

  // Where whatever is `ahead` blocks in front of the middle of the sleigh, and
  // `side` to the side of it, is just now: { x, y, z, yaw, pitch (up at the
  // front), lift (how far over the ground he lands on) }.
  place(age, ahead = 0, side = 0) {
    const coming = age < this.leaves;
    const way = coming ? this.come : this.go;
    const s = coming ? goneBy(this.lands - age) - ahead : goneBy(age - this.leaves) + ahead;
    const p = way.at(s);
    const next = way.at(s + 0.5).y - way.at(s - 0.5).y;
    const yaw = coming ? p.yaw + Math.PI : p.yaw;
    return {
      x: p.x - Math.cos(yaw) * side,
      y: p.y,
      z: p.z + Math.sin(yaw) * side,
      yaw,
      pitch: Math.atan(coming ? -next : next),
      lift: p.lift,
    };
  }

  // Santa himself: 'ride' in his seat (place it by the sleigh's), 'hop' on his
  // way down from it or back up (k of the way, 0 the seat and 1 the ground), or
  // 'stand' beside it.
  santa(age) {
    const t = age - this.lands;
    if (this.air || t <= HOP_DOWN[0]) return { how: 'ride' };
    if (t < HOP_DOWN[1]) return this.hopping((t - HOP_DOWN[0]) / (HOP_DOWN[1] - HOP_DOWN[0]));
    const left = this.leaves - age;
    if (left > HOP_UP[0]) return { how: 'stand', ...this.stand };
    if (left > HOP_UP[1]) return this.hopping((left - HOP_UP[1]) / (HOP_UP[0] - HOP_UP[1]));
    return { how: 'ride' };
  }

  hopping(k) {
    const { v, yaw, stand } = this;
    const from = { x: v.x + Math.sin(yaw) * SEAT.ahead, y: v.y + SEAT.up, z: v.z + Math.cos(yaw) * SEAT.ahead };
    return {
      how: 'hop',
      k,
      x: from.x + (stand.x - from.x) * k,
      y: from.y + (stand.y - from.y) * k + HOP_HIGH * 4 * k * (1 - k),
      z: from.z + (stand.z - from.z) * k,
      yaw: yaw + wrap(stand.yaw - yaw) * k,
    };
  }

  // Whether he is on his feet, to be talked to.
  standing(age) {
    return this.santa(age).how === 'stand';
  }
}

// ---------------------------------------------------------------- where he lands

const solid = (id) => B.SOLID[id] === 1;
// How far off whoever he comes to see he lands: at the least, best, and at the most.
const NEAR = [5.5, 11, 30];
const TRIES = 700;
// How many of the best places it takes a closer look at.
const BEST = 6;
// What a place costs him, over which he would rather not land there at all; and
// the most that being higher or lower than who he comes to see counts for.
const TOO_BAD = 40;
const TOO_FAR_UP = 15;

// What is under the open sky at each place on the island: how high its top is
// to stand on, and whether it is dry ground; looked up as it is needed. (What
// grows and stands in the way without being solid, a flower, is looked
// through, and only noted.)
export class SkyMap {
  constructor(world) {
    this.world = world;
    this.known = new Map();
  }

  at(x, z) {
    const w = this.world;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (cx < 1 || cz < 1 || cx >= w.W - 1 || cz >= w.D - 1) return null;
    const k = cx * w.D + cz;
    if (this.known.has(k)) return this.known.get(k);
    let out = null;
    let soft = false;
    for (let y = w.H - 1; y > 0; y--) {
      const id = w.get(cx, y, cz);
      if (id === B.AIR) continue;
      if (id === B.WATER || id === B.LAVA) {
        out = { y: y + 1, wet: true, soft };
        break;
      }
      if (solid(id)) {
        out = { y: y + 1, wet: false, soft };
        break;
      }
      soft = true;
    }
    // (On nothing somebody made of snow, nor through it: shared/snow/.)
    const made = out && w.foot ? madeOver(w.foot.field, cx, cz, out.y) : 0;
    if (made) out = { ...out, y: made, wet: true };
    this.known.set(k, out);
    return out;
  }
}

// How bad it would be to land at (x, z) facing dir, standing on `side`: how
// uneven the ground is under the sleigh, the team and Santa, and what sticks up
// into his way in and out. Null where he cannot: no ground for the sleigh or
// for him. Returns { cost, y, sy }.
function landingCost(sky, x, z, dir, side, limit) {
  const yaw = dirYaw(dir);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const spot = (ahead, across) => sky.at(x + fx * ahead - fz * across, z + fz * ahead + fx * across);
  const middle = spot(0, 0);
  if (!middle || middle.wet) return null;
  const { y } = middle;
  let cost = 0;
  // The sleigh, level on its runners.
  for (const ahead of [-1.6, -0.6, 0.6, 1.6]) {
    for (const across of [-0.8, 0, 0.8]) {
      const g = spot(ahead, across);
      if (!g || g.wet) return null;
      cost += Math.abs(g.y - y) * 6 + (g.soft ? 0.4 : 0);
    }
  }
  // Santa beside it, and room in front of him for whoever comes.
  const feet = spot(STAND.ahead, STAND.side * side);
  if (!feet || feet.wet || Math.abs(feet.y - y) > 1) return null;
  cost += Math.abs(feet.y - y) * 3 + (feet.soft ? 1 : 0);
  for (const ahead of [-0.7, 0.5, 1.7]) {
    const g = spot(ahead, (STAND.side + 1.4) * side);
    cost += !g || g.wet ? 2 : Math.abs(g.y - feet.y) * 1.5;
  }
  // The reindeer, each on ground of its own.
  for (const { ahead, side: across } of TEAM) {
    for (const d of [-0.5, 0.6]) {
      const g = spot(ahead + d, across);
      cost += !g ? 6 : (g.wet ? 1.6 : 0) + Math.abs(g.y - y) * 1.6 + (g.soft ? 0.15 : 0);
    }
    if (cost > limit) return null;
  }
  // The way in, over what is behind it, and out over what is in front.
  for (let s = 3; s <= STRAIGHT; s += 1.5) {
    for (const [ahead, flat] of [[-s, 1.5], [TEAM_FRONT + s, TEAM_FRONT + 0.6]]) {
      const over = HIGH * smooth((Math.abs(ahead) - flat) / CLIMB);
      const g = spot(ahead, 0);
      if (g && g.y > y + over + 0.2) cost += (g.y - y - over) * 0.7;
    }
    if (cost > limit) return null;
  }
  return { cost, y, sy: feet.y };
}

// Where to land near `who` he comes to see ({ x, y, z }), clear of everyone in
// `people`: the best of a good many places round about, as a visit (see Flight);
// null with nowhere fit to.
export function landingSpot(world, who, rand, people = []) {
  const sky = new SkyMap(world);
  const { x: px, z: pz } = who;
  // (Flying, what counts is the ground under them.)
  const py = Math.min(who.y, sky.at(px, pz)?.y ?? who.y);
  // The best few, the best first.
  const best = [];
  for (let i = 0; i < TRIES; i++) {
    // Nearer ones first, and more of them.
    const reach = NEAR[1] + (NEAR[2] - NEAR[1]) * (i / TRIES);
    const a = rand() * TAU;
    const d = NEAR[0] + (reach - NEAR[0]) * Math.sqrt(rand());
    const x = Math.floor(px + Math.sin(a) * d) + 0.5;
    const z = Math.floor(pz + Math.cos(a) * d) + 0.5;
    const dir = Math.floor(rand() * DIRS);
    // On the side the one he comes to see is on.
    const yaw = dirYaw(dir);
    const side = (px - x) * -Math.cos(yaw) + (pz - z) * Math.sin(yaw) >= 0 ? 1 : -1;
    const off = Math.abs(Math.hypot(px - x, pz - z) - NEAR[1]) * 0.25;
    const limit = (best.length < BEST ? TOO_BAD : best.at(-1).cost) - off;
    if (limit <= 0) continue;
    const c = landingCost(sky, x, z, dir, side, limit);
    if (!c) continue;
    // Up on a roof, or down in a hole, only when there is nowhere better; and
    // on top of nobody.
    let cost = c.cost + off + Math.min(TOO_FAR_UP, Math.max(0, Math.abs(c.y - py) - 1) * 1.6);
    for (const p of people) if (nearTeam(x, z, yaw, p) < 2.4) cost += 12;
    if (cost > TOO_BAD || (best.length >= BEST && cost >= best.at(-1).cost)) continue;
    best.push({ cost, v: { x, y: c.y, z, dir, side, sy: c.sy, ...roundOf(world) } });
    best.sort((p, q) => p.cost - q.cost);
    best.length = Math.min(BEST, best.length);
  }
  // Of those, the one with the clearest way in and out, all the way.
  for (const b of best) {
    b.v.high = flyingHeight(sky, b.v);
    b.cost += inTheWay(sky, b.v);
  }
  return best.sort((p, q) => p.cost - q.cost)[0]?.v ?? null;
}

// With nowhere to land, where he stops up in the air instead: over who he comes
// to see, clear of whatever stands there.
export function hoverSpot(world, who, rand) {
  const sky = new SkyMap(world);
  const x = clamp(Math.floor(who.x), 2, world.W - 3) + 0.5;
  const z = clamp(Math.floor(who.z), 2, world.D - 3) + 0.5;
  let y = Math.max(world.sea, Math.min(who.y, world.H + 20));
  for (let dx = -8; dx <= 8; dx += 2) for (let dz = -8; dz <= 8; dz += 2) y = Math.max(y, sky.at(x + dx, z + dz)?.y ?? 0);
  y += HOVER_HIGH;
  const v = { x, y, z, dir: Math.floor(rand() * DIRS), side: 0, sy: y, ...roundOf(world) };
  return { ...v, high: flyingHeight(sky, v) };
}

// The island he flies round, as a visit has it.
const roundOf = (world) => ({ cx: world.W / 2, cz: world.D / 2, short: Math.min(world.W, world.D), long: Math.max(world.W, world.D) });

// How far someone is from the line of the sleigh and its team.
export function nearTeam(x, z, yaw, p) {
  const dx = p.x - x;
  const dz = p.z - z;
  const along = clamp(dx * Math.sin(yaw) + dz * Math.cos(yaw), -1.6, TEAM_FRONT);
  return Math.hypot(dx - Math.sin(yaw) * along, dz - Math.cos(yaw) * along);
}

// How high he flies: clear over everything under his way round the island.
function flyingHeight(sky, v) {
  let high = v.y + HIGH;
  const f = new Flight({ ...v, high });
  for (const way of [f.come, f.go]) {
    for (let s = CLIMB * 0.7; s < way.length; s += 2) {
      const p = way.at(s);
      const g = sky.at(p.x, p.z);
      if (g) high = Math.max(high, g.y + OVER);
    }
  }
  return high;
}

// How much of what stands on the island he would fly right through, landing
// there: how many blocks deep, all along his way in and out.
function inTheWay(sky, v) {
  const f = new Flight(v);
  let deep = 0;
  for (const way of [f.come, f.go]) {
    for (let s = STRAIGHT; s < way.length - PAST; s++) {
      const p = way.at(s);
      const g = sky.at(p.x, p.z);
      if (g) deep += Math.max(0, g.y - p.y + 0.5);
    }
  }
  return deep * 0.7;
}

// ---------------------------------------------------------------- his visits

// A visit as it goes over the wire, and back (null for nonsense).
const PACKED = ['n', 'x', 'y', 'z', 'dir', 'side', 'sy', 'high', 'cx', 'cz', 'short', 'long'];
export const packVisit = (v) => PACKED.map((k) => v[k]);
export function unpackVisit(row) {
  if (!Array.isArray(row) || row.length !== PACKED.length || !row.every((n) => Number.isFinite(n) && Math.abs(n) < 1e5)) return null;
  const v = Object.fromEntries(PACKED.map((k, i) => [k, row[i]]));
  if (!Number.isInteger(v.n) || !Number.isInteger(v.dir) || v.dir < 0 || v.dir >= DIRS || ![-1, 0, 1].includes(v.side)) return null;
  if (v.high < v.y || v.high > v.y + 400 || v.short < 1 || v.long < v.short) return null;
  return v;
}

// Where a present let go of at (x, y, z) comes down: under there or a little way
// off, on dry land rather than in the water. Null with nothing but lava or the
// edge of the world there.
export function dropSpot(world, { x, y, z }, rand) {
  let wet = null;
  for (let i = 0; i < 10; i++) {
    const a = rand() * TAU;
    const d = 0.5 + rand() * 3;
    const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
    const at = landOn(world, px, Math.min(y, world.H - 1), pz, world.H);
    if (!at) continue;
    const spot = { x: +px.toFixed(2), y: +at.y.toFixed(2), z: +pz.toFixed(2) };
    if (!at.wet) return spot;
    wet ??= spot;
  }
  return wet;
}

// Santa's visits to an island, as the island keeps them: when he next comes,
// where he is, and who has had their present this time.
export class SantaSim {
  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.visits = 0;
    this.visit = null;
    // When he next sets off; null while nobody is there to see.
    this.due = null;
  }

  // Each tick. where: everyone there, by player id ({ x, y, z }); busy: a game
  // is going that he would be in the way of. Returns what happened, for
  // everyone to hear: { op: 'visit', v, age } as he sets off, and { op: 'drop',
  // from, to, coins } for each present he lets fall.
  step(world, now, where, { busy = false } = {}) {
    if (this.visit) return this.stepVisit(world, now);
    if (!where.size || !santaSeason(now)) {
      this.due = null;
      return [];
    }
    this.due ??= now + FIRST_MS;
    if (now < this.due) return [];
    const news = busy ? null : this.come(world, now, where);
    if (!news) this.due = now + LOOK_AGAIN_MS;
    return news ? [news] : [];
  }

  // He sets off, to land near one of those there, or stop over them with
  // nowhere to. Returns the news of it.
  come(world, now, where) {
    const people = [...where.values()];
    if (!people.length) return null;
    const rand = () => this.rng.next();
    const who = people[Math.floor(rand() * people.length)];
    const v = { n: ++this.visits, ...(landingSpot(world, who, rand, people) ?? hoverSpot(world, who, rand)) };
    const flight = new Flight(v);
    // The presents fall on his way round, over the island, one after another
    // (all while he is over you, if that is as near as he can come).
    const from = flight.air ? flight.lands + 1.5 : flight.lands - timeFor(flight.come.length - PAST);
    const to = flight.air ? flight.leaves - 4 : flight.lands - timeFor(STRAIGHT + 8);
    const drops = Array.from({ length: DROPS }, (_, i) => from + ((to - from) * (i + 0.4 + rand() * 0.4)) / DROPS);
    this.visit = { v, at: now, flight, drops, given: new Set() };
    return { op: 'visit', v: packVisit(v), age: 0 };
  }

  stepVisit(world, now) {
    const { visit } = this;
    const age = this.age(now);
    const news = [];
    while (visit.drops.length && age >= visit.drops[0]) {
      const from = visit.flight.place(visit.drops.shift(), -1.6);
      const to = dropSpot(world, from, () => this.rng.next());
      if (to) news.push({ op: 'drop', from: { x: +from.x.toFixed(2), y: +from.y.toFixed(2), z: +from.z.toFixed(2) }, to, coins: this.rng.int(...DROP_COINS) });
    }
    if (age >= visit.flight.ends) {
      this.visit = null;
      this.due = now + this.rng.range(...AGAIN_MS);
    }
    return news;
  }

  // How far into this visit it is, in seconds.
  age(now) {
    return this.visit ? (now - this.visit.at) / 1000 : 0;
  }

  // Someone at (x, y, z) asks for their present: whether they get one. He has
  // to be on his feet, near enough, and not to have given them one this visit.
  give(pid, { x, y, z }, now) {
    const { visit } = this;
    if (!visit || visit.given.has(pid) || !visit.flight.standing(this.age(now))) return false;
    const s = visit.flight.stand;
    if (Math.hypot(x - s.x, z - s.z) > SANTA_REACH + REACH_SLACK || Math.abs(y - s.y) > 3) return false;
    visit.given.add(pid);
    return true;
  }

  // The visit going on, for someone just come in: { v, age, given }; null
  // without one.
  pack(now) {
    const { visit } = this;
    return visit ? { v: packVisit(visit.v), age: +this.age(now).toFixed(2), given: [...visit.given] } : null;
  }

  // The island grew under him (a Grow Island, room.js resizeWorld).
  shift(dx, dz) {
    const { visit } = this;
    if (!visit) return;
    const { v } = visit;
    visit.v = { ...v, x: v.x + dx, z: v.z + dz, cx: v.cx + dx, cz: v.cz + dz };
    visit.flight = new Flight(visit.v);
  }
}
