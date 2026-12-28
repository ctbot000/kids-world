// The Dragon Hotel and the Fish Café of a Dragon Race Island (skyinn.js):
// that both stand on the village green of every one, old islands too, where
// people can walk to them; and what the racing dragons do there (critters.js
// stepRacer): asleep in their own bays by night, off for a tub of fish by day,
// back on the deck for whoever wants to fly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { CRITTER_INFO, RACERS } from '../public/js/shared/critters.js';
import { modelBoxes } from '../public/js/shared/furniture.js';
import { XP_FOR } from '../public/js/shared/levels.js';
import { GRID_MS } from '../public/js/shared/race.js';
import { startRide } from '../public/js/shared/riding.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { bayOf, bedReady, tableReady } from '../public/js/shared/skyinn.js';
import { skyCourse } from '../public/js/shared/skyrace.js';
import { STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { World } from '../public/js/shared/world.js';
import { addInn, generate } from '../public/js/shared/worldgen.js';

const make = (seed, size = 'small', more = {}) => generate({ seed, theme: 'skyrace', size, ...more });
const some = [make(1), make(2), make(3), make(6), make(4, 'big'), make(5, 'huge')];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------------------------------------------------------- the houses

test('a bed of hay for each dragon and two places at the tubs of fish, with room for a dragon and its rider at every one', () => {
  for (const { world } of some) {
    const { inn } = skyCourse(world);
    assert.deepEqual([...inn.beds.keys()], RACERS);
    for (const [type, bed] of inn.beds) {
      assert.ok(bedReady(world, bed));
      assert.ok(startRide(world, type, bed), `room to climb on the ${type} in its bay`);
      // And all the way out of it.
      const { x, z } = bed.door;
      for (let t = 0; t <= 1; t += 0.05) {
        const at = [bed.x + (x - bed.x) * t, bed.z + (z - bed.z) * t].map(Math.floor);
        for (let k = 0; k < 4; k++) assert.ok(!B.SOLID[world.get(at[0], bed.y + k, at[1])], `the ${type}'s way out is open`);
      }
      assert.ok(bayOf(bed, bed).inside && bayOf(bed, bed.door).inside);
    }
    for (const table of inn.tables) {
      assert.ok(tableReady(world, table));
      for (const type of RACERS) assert.ok(startRide(world, type, table), `room for the ${type} at the café`);
      assert.ok(world.top(Math.floor(table.x), Math.floor(table.z)) < table.y, 'under the open sky');
      // Looking at its fish.
      const [x, , z] = table.tubs[0];
      assert.ok(Math.sin(table.yaw) * (x + 0.5 - table.x) + Math.cos(table.yaw) * (z + 0.5 - table.z) > 1.4);
    }
    assert.ok(world.micro.size > 20, 'HOTEL and FISH CAFE on their signs');
    for (const k of world.micro.keys()) assert.equal(world.blocks[k], B.MICRO);
  }
});

test('from where you arrive you can walk to the café and up the hotel’s stair to every bed', () => {
  for (const { world: w } of some) {
    const { inn } = skyCourse(w);
    const solid = (x, y, z) => B.SOLID[w.get(x, y, z)];
    const open = (x, y, z) => !solid(x, y, z) && !solid(x, y + 1, z) && w.get(x, y, z) !== B.WATER;
    const start = [w.spawn.x, w.spawn.y, w.spawn.z].map(Math.floor);
    const seen = new Set([start.join()]);
    const queue = [start];
    while (queue.length) {
      const [x, y, z] = queue.pop();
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
    for (const p of [...inn.beds.values(), ...inn.tables]) assert.ok(seen.has([p.x, p.y, p.z].map(Math.floor).join()), `to ${[p.x, p.y, p.z]} on seed ${w.seed}`);
  }
});

test('an island from before them gets both, just where a new one has them, but never over anything built there', () => {
  const old = (seed, size) => {
    const { world } = make(seed, size, { inn: false });
    assert.equal(world.inn, 0);
    return World.decode(JSON.parse(JSON.stringify(world.meta())), world.encode());
  };
  for (const [seed, size] of [[1, 'small'], [4, 'big']]) {
    const world = old(seed, size);
    assert.equal(addInn(world), true);
    const { inn } = skyCourse(world);
    assert.ok([...inn.beds.values()].every((b) => bedReady(world, b)) && inn.tables.every((t) => tableReady(world, t)));
    assert.equal(world.meta().inn, 1);
    assert.equal(addInn(world), false, 'once only');
  }
  const mine = old(1, 'small');
  const { cafe } = skyCourse(mine).inn;
  mine.set(Math.floor(cafe.x), cafe.y, Math.floor(cafe.z), B.TOY_BRICKS[3]);
  const before = mine.blocks.slice();
  assert.equal(addInn(mine), false);
  assert.deepEqual(mine.blocks, before);
  // One knocked down stays down.
  const kept = World.decode(some[0].world.meta(), some[0].world.encode());
  assert.equal(kept.inn, 1);
  assert.equal(addInn(kept), false);
  assert.equal(addInn(generate({ seed: 1, theme: 'sunny' }).world), false);
});

test('a tub of fish: in the toy box’s Farm tab, inside its own block', () => {
  assert.ok(B.blocksIn('farm').includes(B.FISH_TUB));
  for (const box of modelBoxes(B.FISH_TUB)) for (let i = 0; i < 3; i++) assert.ok(box[i] >= -0.05 && box[i + 3] <= 1.05 && box[i] < box[i + 3]);
});

// ---------------------------------------------------------------- the dragons

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => c.inbox.findLast((m) => m.t === t);
  c.all = (t) => c.inbox.filter((m) => m.t === t);
  return c;
}
function island({ mode = 'day', seed = 3, save } = {}) {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'skyrace', seed, save, now: () => time.t });
  const ann = conn();
  room.attach(ann);
  room.receive(ann, { t: 'join', protocol: PROTOCOL, name: 'Ann', look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' } });
  ann.pid = ann.last('welcome').you;
  room.settings.day = mode;
  const course = skyCourse(room.world);
  const { inn } = course;
  const dragons = room.critters.list.filter((c) => CRITTER_INFO[c.type].racer);
  const wait = (ms, each) => {
    for (let t = 0; t < ms; t += 100) {
      time.t += 100;
      room.tick();
      each?.();
    }
  };
  const go = (p, flying = 0) => room.receive(ann, { t: 'm', s: [p.x, p.y, p.z, 0, 0, flying] });
  const at = (c, p) => Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 0.5;
  return { time, room, course, inn, ann, dragons, wait, go, at, abed: (c) => at(c, inn.beds.get(c.type)), home: (c) => at(c, course.perches.get(c.type)), eating: (c) => inn.tables.some((t) => at(c, t)) };
}

test('at night they fly to the hotel and in at their own doors to sleep, and in the morning back to the deck', () => {
  for (const seed of [1, 2, 3]) {
    const { room, inn, dragons, wait, go, abed, home } = island({ mode: 'night', seed });
    go(inn.cafe);
    let through = 0;
    const look = () => {
      for (const c of dragons) if (B.SOLID[room.world.get(Math.floor(c.x), Math.floor(c.y + 0.6), Math.floor(c.z))]) through++;
    };
    wait(40_000, look);
    for (const c of dragons) assert.ok(abed(c) && c.state === 'sleep', `the ${c.type} is asleep in its bay, not ${c.state} at ${[c.x, c.y, c.z].map(Math.round)}`);
    assert.equal(room.critters.innNews.length, 0);
    room.settings.day = 'day';
    room.critters.hungry = 1e9;
    wait(30_000, look);
    for (const c of dragons) assert.ok(home(c) && c.state !== 'sleep', `the ${c.type} is back on the deck`);
    assert.equal(through, 0, 'never through a wall or a roof');
  }
});

test('whoever stands on the deck at night has the dragons there, too', () => {
  const { room, course, inn, dragons, wait, go, abed, home } = island({ mode: 'night' });
  wait(8000);
  assert.ok(dragons.every((c) => home(c) && c.state === 'sleep'), 'Ann having just arrived there');
  go(inn.cafe);
  wait(30_000);
  assert.ok(dragons.every(abed));
  go({ ...room.world.spawn });
  wait(25_000);
  assert.ok(dragons.every(home), 'back for her');
  // Flying over it is not standing on it.
  go(inn.cafe);
  wait(30_000);
  go({ ...course.deck, y: course.deck.y + 2 }, 1);
  wait(15_000);
  assert.ok(dragons.every(abed));
});

test('by day one at a time goes for fish now and then, and comes home', () => {
  const { ann, course, dragons, wait, go, eating, room } = island();
  go({ ...room.world.spawn });
  const ate = new Set();
  let most = 0;
  wait(400_000, () => {
    for (const c of dragons) if (eating(c) && c.state === 'eat') ate.add(c.type);
    // (Not one a pony has nudged off its perch.)
    most = Math.max(most, dragons.filter((c) => Math.hypot(c.x - course.deck.x, c.z - course.deck.z) > 12).length);
  });
  assert.ok(ate.size >= 3, `${[...ate]} went`);
  assert.equal(most, 1, 'the rest there to be flown');
  assert.ok(ann.all('cfx').some((m) => m.fx === 'fish' && m.by === 0), 'and everyone hears of it');
});

test('brought to the café, a dragon eats; brought to the hotel, it has a nap; and whoever brought it is told', () => {
  const { room, inn, ann, dragons, wait, go, abed, eating, home } = island();
  room.critters.hungry = 1e9;
  const c = dragons[3];
  const ride = () => {
    go({ x: c.x, y: c.y, z: c.z + 1 });
    room.receive(ann, { t: 'critter', op: 'ride', id: c.id });
    assert.equal(c.rider, ann.pid);
  };
  for (const [house, there, fx, state] of [[inn.cafe, eating, 'fish', 'eat'], [inn.hotel, abed, 'bed', 'sleep']]) {
    ride();
    // (Got off in the air, just over it.)
    go({ x: house.x, y: house.y + 8, z: house.z + 1 }, 1);
    wait(300);
    room.receive(ann, { t: 'critter', op: 'off' });
    const seen = new Set();
    wait(15_000, () => there(c) && seen.add(c.state));
    assert.ok(there(c) && seen.has(state), `${fx}: ${[...seen]}`);
    assert.deepEqual(ann.all('cfx').filter((m) => m.fx === fx), [{ t: 'cfx', id: c.id, fx, by: ann.pid }], 'told once');
    wait(80_000);
    assert.ok(home(c), 'and home again after');
  }
});

test('no hay, no bed; no fish, no café: they stay on their perches', () => {
  const { room, inn, dragons, wait, go, home } = island({ mode: 'night' });
  const w = room.world;
  for (const b of inn.beds.values()) w.set(Math.floor(b.x), b.y - 1, Math.floor(b.z), B.PLANKS);
  for (const t of inn.tables) for (const [x, y, z] of t.tubs) w.set(x, y, z, B.AIR);
  go(inn.cafe);
  wait(20_000);
  assert.ok(dragons.every((c) => home(c) && c.state === 'sleep'));
  room.settings.day = 'day';
  let off = 0;
  wait(150_000, () => (off += dragons.filter((c) => !home(c)).length));
  assert.equal(off, 0);
});

test('a race called with dragons abed: they are on their perches in time for GO', () => {
  const { room, course, inn, ann, dragons, wait, go, abed, home } = island({ mode: 'night' });
  go(inn.cafe);
  wait(40_000);
  assert.ok(dragons.every(abed));
  const own = dragons[0];
  go({ x: own.x, y: own.y, z: own.z });
  room.receive(ann, { t: 'critter', op: 'ride', id: own.id });
  go({ ...course.deck }, 1);
  room.receive(ann, { t: 'race', op: 'start' });
  assert.equal(room.race.round.phase, 'grid');
  let hops = 0;
  const was = new Map();
  wait(GRID_MS - 500, () => {
    for (const c of dragons.slice(1)) {
      const p = was.get(c);
      if (p && Math.hypot(c.x - p[0], c.z - p[1]) > 2.5) hops++;
      was.set(c, [c.x, c.z]);
    }
  });
  assert.equal(hops, 0, 'flown, not whisked there');
  assert.ok(dragons.slice(1).every(home));
  wait(3000);
  assert.ok(dragons.slice(1).every((c) => !home(c) && c.state === 'fly'), 'and off');
});

test('a saved island from before has them on opening it, with nobody walled in', () => {
  const { room } = island({ seed: 1 });
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  const { world } = make(1, 'small', { inn: false });
  Object.assign(save, { meta: world.meta(), blocks: world.encode() });
  delete save.micro;
  const { inn } = skyCourse(world);
  save.critters.push({ type: 'bunny', x: inn.hotel.x, y: inn.y + 1, z: inn.hotel.z });
  const again = new Room({ code: '333333', save });
  assert.ok(again.world.micro.size > 20);
  assert.ok([...inn.beds.values()].every((b) => bedReady(again.world, b)));
  const bunny = again.critters.list.findLast((c) => c.type === 'bunny');
  assert.ok(!B.SOLID[again.world.get(Math.floor(bunny.x), bunny.y, Math.floor(bunny.z))]);
  assert.ok(again.world.top(Math.floor(bunny.x), Math.floor(bunny.z)) < bunny.y, 'out in the open');
  assert.equal(again.exportSave().meta.inn, 1);
});

test('treats and naps count for stickers of their own', () => {
  for (const [stat, key, goal] of [['dragonfish', 'fish-treat', 5], ['dragonnaps', 'good-night-dragon', 3]]) {
    assert.ok(STAT_KEYS.includes(stat) && XP_FOR[stat]);
    const s = STICKERS.find((q) => q.key === key);
    assert.ok(!s.test({ [stat]: goal - 1 }) && s.test({ [stat]: goal }));
  }
});
