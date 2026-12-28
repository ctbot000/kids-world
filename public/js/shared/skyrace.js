// The race of a Dragon Race Island: gates round its course through the air
// (skyland.js layCourse), each to be flown through in its turn, three times
// round. The first is the start, out in front of the landing deck.
//
// Flying round on any of its dragons times your laps (skyStep, as lapStep
// does a go-kart's), and anyone up on one can call a race: race.js RaceSim
// runs it, for which skyCourse says what the course is like. The island's
// dragons nobody is on race too, with robots up.
//
// All of it comes from the island's size and seed, never from its blocks, so
// it is the same for everyone and whatever anyone builds.
import { CRITTER_INFO, RACERS } from './critters.js';
import { innOf } from './skyinn.js';
import { Lay, layCourse, perchesOf } from './skyland.js';

const { atan2, hypot, max, min, round, sin, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);

// How far apart the gates are, about, how wide each ring is, and how near its
// middle you have to go through (a good way outside the ring still counts).
export const GATE_GAP = 29;
export const GATE_R = 4.2;
export const GATE_NEAR = 7;
// The robots, quickest last, and how fast each flies (blocks a second: a
// dragon ridden well is quicker). They keep you company: ahead of the first
// of the players they ease off, and behind they fly harder (KEEP: the least
// and the most, and over how many blocks).
export const FLYERS = [
  { name: 'Captain Cog', speed: 13.2, lane: -1.7 },
  { name: 'Rosie Rivet', speed: 14.8, lane: 1.7 },
  { name: 'Sprocket', speed: 16.4, lane: 0 },
];
const KEEP = { least: 0.84, most: 1.2, over: 140 };

// The gates along a course: { s (how far round), x, y, z, and the way
// through: tx, ty, tz }.
export function gatesOn(line) {
  const n = max(8, round(line.length / GATE_GAP));
  return Array.from({ length: n }, (_, i) => {
    const s = (i / n) * line.length;
    return { s, ...line.at(s) };
  });
}

// The first of them turned halfway to how the dragons come at it off the deck
// (dx, dz), not only how the course goes through it after a lap.
function faceDeck(g, dx, dz) {
  const flat = hypot(g.tx, g.tz) || 1;
  const [x, z] = [g.tx / flat + dx, g.tz / flat + dz];
  const len = hypot(x, z) || 1;
  Object.assign(g, { tx: x / len, ty: 0, tz: z / len });
}

// The island's course, if it has one: everything the page and RaceSim need.
export function skyCourse(world) {
  if (world?.theme !== 'skyrace') return null;
  const lay = new Lay(world.W, world.D, world.seed);
  const line = layCourse(lay, world.sea);
  const gates = gatesOn(line);
  const perches = perchesOf(lay, world.sea);
  faceDeck(gates[0], sin(perches[0].yaw), Math.cos(perches[0].yaw));
  const deck = { x: perches.reduce((a, p) => a + p.x, 0) / 4, y: perches[0].y, z: perches.reduce((a, p) => a + p.z, 0) / 4 };
  return {
    kind: 'sky',
    line,
    gates,
    deck,
    // Where they sleep, and where they go for fish (skyinn.js).
    inn: innOf(lay, world.sea, RACERS),
    perches: new Map(RACERS.map((type, i) => [type, perches[i]])),
    length: line.length,
    bots: FLYERS,
    // How far on past the finish one flies before it turns for home.
    runoff: 24,
    mounts: (type) => CRITTER_INFO[type]?.racer === true,
    // Near enough to be in a race: about the landing deck.
    near: (w, more = 0) => hypot(w.x - deck.x, w.z - deck.z) <= 45 + more,
    // A robot's dragon, on its own perch: q is what RaceSim keeps of it.
    grid(c) {
      const p = this.perches.get(c.type) ?? perches[0];
      const run = hypot(p.x - gates[0].x, p.y - gates[0].y, p.z - gates[0].z);
      return { at: { ...p, state: 'idle' }, s: -run, lane: 0, from: p, run };
    },
    // Over the line, they fly themselves home (critters.js stepRacer), and so
    // they do to line up, from wherever they are.
    flies: true,
    top: (q, lead) => q.speed * (1 + 0.05 * sin(q.s * 0.05 + q.speed)) * (Number.isFinite(lead) ? clamp(1 + (lead - q.s) / KEEP.over, KEEP.least, KEEP.most) : 1),
    accel: 7,
    pose: (q) => flown(line, q),
    step: (clock, w, now) => skyStep(clock, gates, w.x, w.y, w.z, now),
  };
}

// Where a robot's dragon is, `q.s` blocks round: off its perch in a leap out
// to the first gate, and then along the course in its own lane.
function flown(line, q) {
  const at = line.at(max(0, q.s));
  const flat = hypot(at.tx, at.tz) || 1;
  const [nx, nz] = [-at.tz / flat, at.tx / flat];
  let x = at.x + nx * q.lane;
  let y = at.y + sin(q.s * 0.11 + q.speed) * 0.5 + 0.2 * q.lane;
  let z = at.z + nz * q.lane;
  let yaw = atan2(at.tx, at.tz);
  if (q.s < 0) {
    const k = clamp(1 + q.s / q.run, 0, 1);
    const e = smooth(k);
    x = q.from.x + (x - q.from.x) * k;
    z = q.from.z + (z - q.from.z) * k;
    y = q.from.y + (y - q.from.y) * e + sin(k * PI) * 1.6;
    const turn = yaw - q.from.yaw - PI * 2 * Math.floor((yaw - q.from.yaw + PI) / (PI * 2));
    yaw = q.from.yaw + turn * e;
  }
  return { x, y, z, yaw, state: 'fly' };
}

// One step of someone's clock round the gates: clock ({} to begin with) is
// updated from where they are, at now (ms). Returns { gate } as they go
// through the next one, with { start } through the first to begin, or { lap:
// ms, best } through it again after all the others; or null.
//
// clock.next is the gate they are after, clock.at how far round they are (0
// to 1), for who is ahead.
export function skyStep(clock, gates, x, y, z, now) {
  const n = gates.length;
  clock.next ??= 0;
  const g = gates[clock.next];
  const [dx, dy, dz] = [x - g.x, y - g.y, z - g.z];
  const along = dx * g.tx + dy * g.ty + dz * g.tz;
  const was = clock.was;
  clock.was = along;
  const off = Math.sqrt(max(0, dx * dx + dy * dy + dz * dz - along * along));
  // How far round: the gates behind them, and some of the way to the next.
  const behind = (clock.next + n - 1) % n;
  if (clock.start !== undefined) {
    const gap = hypot(g.x - gates[behind].x, g.y - gates[behind].y, g.z - gates[behind].z);
    clock.at = min(0.9999, (behind + clamp(1 - hypot(dx, dy, dz) / gap, 0, 0.99)) / n);
  } else clock.at = 0.9 + 0.09 * clamp(1 - hypot(dx, dy, dz) / 60, 0, 1);
  // Through it: past it, from before it, near enough its middle (nearer
  // enough yet at the start, everyone setting off at it at once).
  if (!(was !== undefined && was < 0 && was > -12 && along >= 0 && along < 12 && off <= (clock.start === undefined ? 9 : GATE_NEAR))) return null;
  const gate = clock.next;
  clock.next = (gate + 1) % n;
  clock.was = undefined;
  if (gate !== 0) return { gate };
  const done = clock.start !== undefined;
  const ms = now - clock.start;
  clock.start = now;
  clock.at = 0;
  if (!done) return { gate, start: true };
  const best = !(clock.best <= ms);
  if (best) clock.best = ms;
  return { gate, lap: ms, best };
}

// The wind of the course: how fast it carries a dragon flying at (x, y, z)
// up or down towards the height of the course there (blocks a second), or 0
// too far from it. Going its way (vx, vz), it looks on ahead a little.
export function windAt(course, x, y, z, vx = 0, vz = 0) {
  const { line } = course;
  const near = line.nearest(x, null, z);
  if (near.d > 11) return 0;
  const here = line.at(near.s);
  if (Math.abs(here.y - y) > 14) return 0;
  const v = hypot(vx, vz);
  const going = v > 3 ? (vx * here.tx + vz * here.tz) / v : 0;
  // (Not across it, nor back round it.)
  if (going < 0.3) return 0;
  const to = line.at(near.s + v * 0.45);
  const want = clamp((to.y - y) * 1.9, -8, 8);
  return Math.abs(want) < 0.15 ? 0 : want * clamp((11 - near.d) / 4, 0, 1);
}

// How many blocks from (x, y, z) to a gate's middle.
export const toGate = (g, x, y, z) => hypot(g.x - x, g.y - y, g.z - z);
