// Dragon Race Islands: sea cliffs with a village, a landing deck where four
// racing dragons wait on their perches, and a course of gates in the air
// round it all (skyland.js, skyrace.js). What the land is like, that the way
// round is open, how a racing dragon flies (riding.js soar), the lap clock
// that goes by the gates, races against the robots, and the dragons flying
// themselves home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { ANIMAL_TYPES, CRITTER_INFO, RACERS } from '../public/js/shared/critters.js';
import { DONE_MS, GRID_MS, raceTrack } from '../public/js/shared/race.js';
import { gusted, startRide, stepRide } from '../public/js/shared/riding.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { deckOf, Lay, SKY_H } from '../public/js/shared/skyland.js';
import { FLYERS, GATE_R, skyCourse, skyStep, windAt } from '../public/js/shared/skyrace.js';
import { STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { randomIslandName } from '../public/js/shared/words.js';
import { lifelike, World } from '../public/js/shared/world.js';
import { generate, THEMES } from '../public/js/shared/worldgen.js';

const make = (seed, size = 'small') => generate({ seed, theme: 'skyrace', size });
const some = [make(1), make(2), make(3), make(4, 'big'), make(5, 'huge')];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------------------------------------------------------- the land

test('a Dragon Race Island is a kind of island, drawn as the real thing, named as one and the same after a save', () => {
  assert.ok(THEMES.some((t) => t.key === 'skyrace' && t.name === 'Dragon Race Island' && t.icon === '🐉'));
  assert.equal(lifelike('skyrace'), true);
  const { world } = some[0];
  assert.equal(world.theme, 'skyrace');
  assert.equal(world.H, SKY_H);
  const kept = World.decode(JSON.parse(JSON.stringify(world.meta())), world.encode());
  assert.equal(kept.theme, 'skyrace');
  assert.deepEqual(kept.blocks, world.blocks);
  // Its course is where it was, from its seed and size alone.
  assert.deepEqual(skyCourse(kept).gates, skyCourse(world).gates);
  for (let i = 0; i < 20; i++) assert.match(randomIslandName('skyrace', Math.random), /^\S+ \S+$/);
  assert.equal(skyCourse(generate({ seed: 1, theme: 'sunny' }).world), null);
  assert.equal(raceTrack(world), null, 'no go-karts here');
});

test('the same seed makes the same one, another a different one', () => {
  assert.ok(Buffer.from(make(2).world.blocks.buffer).equals(Buffer.from(some[1].world.blocks.buffer)));
  assert.ok(!Buffer.from(some[0].world.blocks.buffer).equals(Buffer.from(some[1].world.blocks.buffer)));
});

test('everyone arrives on the landing deck, with room to stand, behind four dragons looking out to sea', () => {
  for (const { world, critters } of some) {
    const { x, y, z } = world.spawn;
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    assert.equal(world.get(cx, y - 1, cz), B.PLANKS);
    for (let k = 0; k < 4; k++) assert.equal(world.get(cx, y + k, cz), B.AIR);
    const { perches } = skyCourse(world);
    const waiting = critters.filter((c) => CRITTER_INFO[c.type].racer);
    assert.deepEqual(waiting.map((c) => c.type), RACERS, 'one of each');
    for (const c of waiting) {
      const p = perches.get(c.type);
      assert.deepEqual([c.x, c.y, c.z, c.yaw], [p.x, p.y, p.z, p.yaw]);
      assert.equal(world.get(Math.floor(c.x), c.y - 1, Math.floor(c.z)), B.PLANKS);
      assert.ok(startRide(world, c.type, c), `room to climb on the ${c.type}`);
      // Ahead of whoever arrives.
      assert.ok(Math.sin(c.yaw) * (c.x - x) + Math.cos(c.yaw) * (c.z - z) > 0);
    }
  }
});

test('its water stays where it is, beside thin air only where the falls come down', () => {
  for (const { world: w } of some) {
    let loose = 0;
    for (let x = 1; x < w.W - 1; x++) {
      for (let z = 1; z < w.D - 1; z++) {
        for (let y = w.sea + 1; y < w.sea + 34; y++) if (w.get(x, y, z) === B.WATER && SIDES.some(([a, b]) => w.get(x + a, y, z + b) === B.AIR)) loose++;
      }
    }
    assert.ok(loose > 0, 'there are falls');
    assert.ok(loose < 70, `${loose} blocks of it hang in the air`);
  }
});

test('from the deck you can walk to the village green and down the stair to the quay', () => {
  for (const { world: w } of some) {
    const solid = (x, y, z) => B.SOLID[w.get(x, y, z)];
    const open = (x, y, z) => !solid(x, y, z) && !solid(x, y + 1, z) && w.get(x, y, z) !== B.WATER;
    const start = [w.spawn.x, w.spawn.y, w.spawn.z].map(Math.floor);
    const seen = new Set([start.join()]);
    const queue = [start];
    let low = w.H;
    let paths = 0;
    while (queue.length) {
      const [x, y, z] = queue.pop();
      if (w.get(x, y - 1, z) === B.PEBBLES) paths++;
      low = Math.min(low, y);
      for (const [a, b] of SIDES) {
        const [X, Z] = [x + a, z + b];
        if (X < 0 || Z < 0 || X >= w.W || Z >= w.D) continue;
        let Y = open(X, y + 1, Z) && !solid(x, y + 2, z) ? y + 1 : y;
        if (!open(X, Y, Z)) continue;
        while (Y > 1 && !solid(X, Y - 1, Z) && w.get(X, Y - 1, Z) !== B.WATER) Y--;
        if (y - Y > 3 || w.get(X, Y - 1, Z) === B.WATER || !open(X, Y, Z)) continue;
        const key = `${X},${Y},${Z}`;
        if (!seen.has(key)) (seen.add(key), queue.push([X, Y, Z]));
      }
    }
    assert.ok(low <= w.sea + 3, `down to ${low - w.sea} over the sea`);
    assert.ok(paths > 60, `along ${paths} blocks of path`);
  }
});

// ---------------------------------------------------------------- the course

test('the gates: evenly round the course, nothing solid in any ring nor in the way between them', () => {
  for (const { world } of some) {
    const c = skyCourse(world);
    const n = c.gates.length;
    assert.ok(n >= 12, `${n} gates`);
    c.gates.forEach((g, i) => {
      const gap = (c.gates[(i + 1) % n].s - g.s + c.length) % c.length;
      assert.ok(gap > 25 && gap < 34, `${gap.toFixed(1)} from gate ${i} to the next`);
      assert.ok(g.y - GATE_R > world.sea, 'over the waves');
      assert.ok(Math.abs(Math.hypot(g.tx, g.ty, g.tz) - 1) < 1e-6);
      const flat = Math.hypot(g.tx, g.tz);
      for (let a = 0; a < 12; a++) {
        for (const r of [0, 1.6, 3.2]) {
          const [q, u] = [Math.cos((a / 6) * Math.PI) * r, Math.sin((a / 6) * Math.PI) * r];
          const at = [g.x - (g.tz / flat) * q, g.y + u, g.z + (g.tx / flat) * q].map(Math.floor);
          assert.ok(!B.SOLID[world.get(...at)], `gate ${i} is open at ${at}`);
        }
      }
    });
    let blocked = 0;
    for (let s = 0; s < c.length; s += 0.5) {
      const p = c.line.at(s);
      if (B.SOLID[world.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))]) blocked++;
      assert.ok(p.x > 4 && p.z > 4 && p.x < world.W - 4 && p.z < world.D - 4, 'over the island’s own sea');
    }
    assert.equal(blocked, 0);
    // And on the way it goes under ground, and through the arch.
    let roofed = 0;
    for (let s = 0; s < c.length; s += 1) {
      const p = c.line.at(s);
      if (world.top(Math.floor(p.x), Math.floor(p.z)) > p.y + 3) roofed++;
    }
    assert.ok(roofed >= 10, `${roofed} blocks of it have rock overhead`);
  }
});

// A pilot who steers for the next gate, along the course; flown for `laps`.
function flown(world, type, laps) {
  const c = skyCourse(world);
  const ride = startRide(world, type, c.perches.get(type));
  const clock = {};
  const out = { laps: [], gates: 0, top: 0, bumps: 0, seconds: 0 };
  let since = 0;
  for (; out.seconds < 60 * laps && out.laps.length < laps; out.seconds += 1 / 60) {
    const b = ride.body;
    const g = c.gates[clock.next ?? 0];
    const near = c.line.nearest(b.x, null, b.z);
    const on = c.line.at(near.s + 9);
    const to = Math.hypot(g.x - b.x, g.z - b.z) < 14 || near.d > 14 ? { x: g.x + g.tx * 3, z: g.z + g.tz * 3 } : on;
    const h = Math.atan2(to.x - b.x, to.z - b.z);
    const ev = stepRide(world, ride, { mx: Math.sin(h), mz: Math.cos(h), jump: !b.flying, wind: windAt(c, b.x, b.y, b.z, b.vx, b.vz) }, 1 / 60);
    if (ev.bumped) out.bumps++;
    out.top = Math.max(out.top, Math.hypot(b.vx, b.vz));
    const e = skyStep(clock, c.gates, b.x, b.y, b.z, out.seconds * 1000);
    if (e) {
      gusted(ride);
      out.gates++;
      out.slowest = Math.max(out.slowest ?? 0, since);
      since = 0;
      if (e.lap) out.laps.push(e.lap / 1000);
    }
    since += 1 / 60;
  }
  return { ...out, n: c.gates.length, length: c.length };
}

test('every dragon can be flown off the deck and round, lap after lap, missing no gate, whichever perch it had', () => {
  for (const { world } of some) {
    for (const type of RACERS) {
      const f = flown(world, type, 2);
      assert.equal(f.laps.length, 2, `the ${type} comes round`);
      assert.equal(f.gates, f.n * 2 + 1, 'through each once a lap');
      assert.ok(f.slowest < 5, `the ${type} took ${f.slowest.toFixed(1)} s to get to one`);
      assert.ok(f.top > 19 && f.top < 26, `up to ${f.top.toFixed(1)}`);
      const pace = f.length / f.laps[1];
      assert.ok(pace > FLYERS.at(-1).speed && pace < 24, `the ${type} flies ${pace.toFixed(1)} blocks a second, quicker than any robot`);
    }
  }
});

test('the lap clock: gate after gate, a missed one still to come, nothing for going back through one', () => {
  const { gates } = skyCourse(some[0].world);
  const clock = {};
  // From `from` blocks before a gate to as far past it, `off` to its side.
  const through = (i, now, { off = 0, back = false } = {}) => {
    const g = gates[i];
    let got = null;
    for (let d = -4; d <= 4; d++) {
      const k = back ? -d : d;
      got = skyStep(clock, gates, g.x + g.tx * k - g.tz * off, g.y + g.ty * k, g.z + g.tz * k + g.tx * off, now) ?? got;
    }
    return got;
  };
  assert.equal(through(3, 0), null, 'not before the first');
  assert.equal(through(0, 500, { back: true }), null, 'nor the wrong way');
  assert.deepEqual(through(0, 1000), { gate: 0, start: true });
  assert.equal(through(2, 1500), null, 'gate 1 comes first');
  assert.equal(through(1, 2000, { off: 9 }), null, 'past it, too far out');
  assert.equal(clock.next, 1);
  let at = 0;
  for (let i = 1; i < gates.length; i++) {
    assert.deepEqual(through(i, 2000 + i * 1000), { gate: i });
    assert.ok(clock.at > at, 'further round');
    at = clock.at;
  }
  assert.deepEqual(through(0, 31_000), { gate: 0, lap: 30_000, best: true });
  for (let i = 1; i < gates.length; i++) through(i, 32_000);
  assert.deepEqual(through(0, 65_000), { gate: 0, lap: 34_000, best: false });
  assert.equal(clock.best, 30_000);
});

// ---------------------------------------------------------------- flying

test('walked off the edge of the deck, a racing dragon takes wing by itself, and the wind never presses it down onto the planks', () => {
  for (const { world } of some) {
    const c = skyCourse(world);
    for (const type of RACERS) {
      const perch = c.perches.get(type);
      const ride = startRide(world, type, perch);
      const b = ride.body;
      const ahead = { mx: Math.sin(perch.yaw), mz: Math.cos(perch.yaw) };
      let low = Infinity;
      let took = false;
      for (let t = 0; t < 4; t += 1 / 60) {
        const ev = stepRide(world, ride, { ...ahead, jump: false }, 1 / 60);
        took ||= ev.tookOff;
        low = Math.min(low, b.y);
      }
      assert.ok(took && b.flying, `the ${type} is flying`);
      assert.ok(low > perch.y - 4, `having dropped ${(perch.y - low).toFixed(1)}`);
      // Lifted off a moment only, with the course's wind blowing down.
      const up = startRide(world, type, perch);
      for (let t = 0; t < 2; t += 1 / 60) stepRide(world, up, { mx: 0, mz: 0, jump: t < 0.1, wind: -3 }, 1 / 60);
      assert.ok(up.body.flying, 'still up over it');
    }
  }
});

test('a racing dragon gathers speed by itself, more in a dive, and a gust shoves it on; the wind of the course holds its height', () => {
  const { world } = some[0];
  const sky = () => {
    const ride = startRide(world, 'kelpmane', { x: 20, y: 70, z: 20, yaw: 0 });
    ride.body.flying = true;
    return ride;
  };
  const go = (ride, input, seconds) => {
    // (Back to where it set out each time, with sky all the way ahead.)
    Object.assign(ride.body, { x: 20, y: 70, z: 20 });
    for (let t = 0; t < seconds; t += 1 / 60) stepRide(world, ride, { mx: 0, mz: 1, ...input }, 1 / 60);
    return Math.hypot(ride.body.vx, ride.body.vz);
  };
  const r = CRITTER_INFO.kelpmane.ride;
  const ride = sky();
  const early = go(ride, {}, 0.6);
  const flat = go(ride, {}, 3);
  assert.ok(early < flat - 2 && Math.abs(flat - r.flyRun) < 0.5, `${early.toFixed(1)}, then ${flat.toFixed(1)}`);
  const diving = go(ride, { down: true }, 1);
  assert.ok(diving > flat + 3, `${diving.toFixed(1)} in a dive`);
  assert.ok(ride.body.vy < -7);
  const eased = go(ride, {}, 4);
  assert.ok(Math.abs(eased - flat) < 0.6, 'and as it was, a while after');
  gusted(ride);
  assert.ok(go(ride, {}, 0.3) > flat + 2, 'a gust from behind');
  // Turned hard about, it loses what it had gathered.
  go(ride, { mz: -1 }, 0.7);
  assert.ok(ride.pace < 0.8);
  // Climbing and coming down, by the wind alone.
  const [a, b] = [sky(), sky()];
  go(a, { wind: 3 }, 1);
  go(b, { wind: -3 }, 1);
  assert.ok(a.body.vy > 2.5 && b.body.vy < -2.5);
  // The island's wind blows towards the course, from near it and going its way.
  const c = skyCourse(world);
  const p = c.line.at(40);
  assert.ok(windAt(c, p.x, p.y - 3, p.z, p.tx * 15, p.tz * 15) > 1);
  assert.ok(windAt(c, p.x, p.y + 3, p.z, p.tx * 15, p.tz * 15) < -1);
  assert.equal(windAt(c, p.x, p.y - 3, p.z, -p.tx * 15, -p.tz * 15), 0, 'not going back round it');
  assert.equal(windAt(c, p.x, p.y + 20, p.z, p.tx * 15, p.tz * 15), 0, 'nor high over it');
});

// ---------------------------------------------------------------- races

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => c.inbox.findLast((m) => m.t === t);
  c.all = (t) => c.inbox.filter((m) => m.t === t);
  return c;
}
function join(room, name) {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' } });
  c.pid = c.last('welcome').you;
  return c;
}
// An island with Ann up on the dragon of `type`, and Bo on foot.
function raceIsland(type = 'cragram') {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'skyrace', seed: 3, now: () => time.t });
  const course = skyCourse(room.world);
  const [ann, bo] = [join(room, 'Ann'), join(room, 'Bo')];
  const dragons = room.critters.list.filter((c) => course.mounts(c.type));
  const own = dragons.find((c) => c.type === type);
  room.receive(ann, { t: 'm', s: [own.x, own.y, own.z + 1, 0, 0, 0] });
  room.receive(ann, { t: 'critter', op: 'ride', id: own.id });
  assert.equal(own.rider, ann.pid);
  const wait = (ms, each) => {
    for (let t = 0; t < ms; t += 100) {
      time.t += 100;
      if (each?.() === false) return;
      room.tick();
    }
  };
  // Ann flown along the course at `speed`, from the deck, till the race is over.
  const fly = (speed, ms = 200_000) => {
    let s = -20;
    wait(ms, () => {
      if (room.race.round?.phase !== 'race') return false;
      s += speed * 0.1;
      const p = course.line.at(s);
      room.receive(ann, { t: 'm', s: [p.x, p.y, p.z, 0, 0, 1] });
    });
  };
  const home = (c) => {
    const p = course.perches.get(c.type);
    return Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 0.5;
  };
  return { time, room, course, ann, bo, dragons, own, others: dragons.filter((c) => c !== own), wait, fly, home };
}

test('a race: called from a dragon, robots up on the rest, a countdown, three laps, places, and the dragons home by themselves', () => {
  const { room, course, ann, bo, dragons, own, others, wait, fly, home } = raceIsland();
  assert.equal(dragons.length, 4);
  room.receive(bo, { t: 'race', op: 'start' });
  assert.match(bo.last('notice').text, /dragon/);
  assert.equal(room.race?.round ?? null, null);
  room.receive(ann, { t: 'race', op: 'start' });
  assert.deepEqual(bo.last('rcfx'), { t: 'rcfx', f: 'start', by: ann.pid });
  assert.deepEqual(bo.last('rc').s.racers.map((q) => q.name ?? q.pid), [ann.pid, ...FLYERS.map((b) => b.name).reverse()]);
  wait(GRID_MS - 500);
  assert.equal(bo.last('rc').s.phase, 'grid');
  assert.ok(others.every(home), 'waiting on their perches');
  wait(600);
  assert.ok(bo.all('rcfx').some((m) => m.f === 'go'));
  wait(2500);
  for (const c of others) {
    assert.equal(c.state, 'fly');
    assert.ok(!home(c) && course.line.nearest(c.x, null, c.z).d < 8, `the ${c.type} is off along the course`);
  }
  fly(23);
  const fx = bo.all('rcfx');
  assert.deepEqual(fx.filter((m) => m.f === 'lap' && m.key === `p${ann.pid}`).map((m) => m.lap), [2, 3]);
  const won = fx.find((m) => m.f === 'finish' && m.key === `p${ann.pid}`);
  assert.equal(won.place, 1);
  assert.ok(won.ms > 40_000 && won.ms < 60_000, `in ${won.ms} ms`);
  const end = fx.find((m) => m.f === 'end');
  assert.equal(end.why, undefined);
  assert.deepEqual(end.results.map((q) => q.place), [1, 2, 3, 4]);
  assert.equal(end.results[0].pid, ann.pid);
  // Her page heard which gate she was after, all the way.
  assert.ok(new Set(bo.all('rc').flatMap((m) => m.s?.racers.filter((q) => q.pid === ann.pid).map((q) => q.next) ?? [])).size >= course.gates.length);
  // Then over the results, and the robots' dragons fly themselves home.
  wait(DONE_MS + 45_000);
  assert.equal(room.race.round, null);
  for (const c of others) assert.ok(home(c) && !c.racing, `the ${c.type} is home`);
  assert.equal(own.rider, ann.pid, 'Ann still up on hers');
});

test('a slow flyer is beaten by the robots, who keep her company; and the race waits for her', () => {
  const { ann, bo, room, wait, fly } = raceIsland('lampwing');
  room.receive(ann, { t: 'race', op: 'start' });
  wait(GRID_MS + 100);
  fly(12);
  const fx = bo.all('rcfx');
  const finishes = fx.filter((m) => m.f === 'finish');
  assert.deepEqual(finishes.map((m) => m.place), [1, 2, 3, 4]);
  assert.equal(finishes.at(-1).key, `p${ann.pid}`);
  assert.ok(finishes.at(-1).ms - finishes[0].ms < 30_000, 'not left far behind');
  assert.deepEqual(fx.find((m) => m.f === 'end').results.slice(0, 3).map((q) => q.name), FLYERS.map((b) => b.name).reverse(), 'quickest first');
});

test('left anywhere, a dragon waits a moment for you, then flies itself back to its perch over the cliffs', () => {
  const { course, room, ann, own, wait, home } = raceIsland('pufflewing');
  // Got off on the sea side of the mountain, on the course, up in the air.
  const p = course.line.at(course.length * 0.45);
  room.receive(ann, { t: 'm', s: [p.x, p.y, p.z, 0, 0, 1] });
  wait(200);
  room.receive(ann, { t: 'critter', op: 'off' });
  assert.equal(own.rider, 0);
  let inside = 0;
  wait(60_000, () => {
    if (B.SOLID[room.world.get(Math.floor(own.x), Math.floor(own.y + 0.6), Math.floor(own.z))]) inside++;
  });
  assert.ok(home(own), `home, not at ${[own.x, own.y, own.z].map(Math.round)}`);
  assert.equal(inside, 0, 'over the rock, never through it');
  const at = course.perches.get('pufflewing');
  assert.ok(Math.abs(Math.sin((own.yaw - at.yaw) / 2)) < 0.1, 'looking out to sea');
});

test('its dragons are its own: never sent away, in no toy box, there after a save', () => {
  const { room, ann, bo, dragons, others } = raceIsland();
  for (const type of RACERS) assert.ok(!ANIMAL_TYPES.includes(type) && CRITTER_INFO[type].story);
  room.receive(ann, { t: 'critter', op: 'bye', id: others[0].id });
  assert.match(ann.last('notice').text, /they stay/);
  assert.ok(room.critters.get(others[0].id));
  const sunny = new Room({ code: '222222', theme: 'sunny', seed: 3 });
  const cy = join(sunny, 'Cy');
  const { x, y, z } = sunny.world.spawn;
  sunny.receive(cy, { t: 'invite', type: 'cragram', x, y, z });
  sunny.receive(cy, { t: 'critter', op: 'invite', type: 'cragram', x, y, z });
  assert.ok(!sunny.critters.list.some((c) => c.type === 'cragram'));
  // Saved and opened again, with their perches and the course.
  room.receive(bo, { t: 'leave' });
  const again = new Room({ code: '333333', save: JSON.parse(JSON.stringify(room.exportSave())) });
  assert.deepEqual(again.critters.list.filter((c) => RACERS.includes(c.type)).map((c) => c.type).sort(), [...RACERS].sort());
  assert.deepEqual([...again.critters.perches.keys()], RACERS);
  assert.deepEqual(new Map(dragons.map((c) => [c.type, c.name])), new Map(again.critters.list.filter((c) => RACERS.includes(c.type)).map((c) => [c.type, c.name])));
});

test('laps round it count for a sticker of their own', () => {
  assert.ok(STAT_KEYS.includes('skylaps'));
  const s = STICKERS.find((q) => q.key === 'sky-racer');
  assert.ok(!s.test({ skylaps: 9, laps: 50 }) && s.test({ skylaps: 10 }));
});

test('nothing grows between you and the dragons on the deck', () => {
  for (const { world: w } of some) {
    const lay = new Lay(w.W, w.D, w.seed);
    const deck = deckOf(lay);
    for (let u = deck.u - 9; u < deck.u + 9; u++) {
      for (let v = deck.v - 14; v < deck.v + 8; v++) {
        const [x, z] = lay.cell(u, v);
        for (let y = w.sea + deck.h - 6; y < w.H; y++) assert.ok(![B.WILD_PINE, B.WILD_BIRCH].includes(w.get(x, y, z)), `a tree at ${u}, ${v}`);
      }
    }
  }
});
