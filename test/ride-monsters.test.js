// Riding an animal is no hiding place from monsters: they go after someone on
// a pony's back as after anyone on foot, and a bump takes the rider's own HP.
// Only a vehicle (a car, a boat …) or a fun park's ride keeps them out of
// reach (a dragon takes the bumps itself: dragon-ride.test.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { CRITTER_INFO } from '../public/js/shared/critters.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { World } from '../public/js/shared/world.js';

function clock(start = 1_000_000) {
  const c = { t: start };
  c.now = () => c.t;
  return c;
}

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  c.all = (t) => c.inbox.filter((m) => m.t === t);
  return c;
}

// A clear meadow (grass at y 10) with monsters on, its first player on a
// `type` standing at (40.5, 11, 40.5), and a blob six steps off.
function riding(type) {
  const time = clock();
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: time.now, settings: { monsters: true } });
  const rider = conn();
  room.attach(rider);
  room.receive(rider, { t: 'join', protocol: PROTOCOL, name: 'Brave Rider', look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' } });
  const W = 96;
  room.world = new World({ W, H: 32, D: W, sea: 4, theme: 'flat', spawn: { x: W / 2 + 0.5, y: 11, z: W / 2 + 0.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) room.world.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  room.hookWorld();
  room.monsters.spawnAt = Infinity;
  const c = room.critters.add(type, 40.5, 11, 40.5);
  c.rider = 1;
  const m = room.monsters.add(room.world, 40.5, 11, 46.5);
  Object.assign(m.body, { x: 40.5, y: 11, z: 46.5 });
  const p = room.players.get(1);
  // Up on its back, standing still, for a while.
  const sit = (ms) => {
    for (let t = 0; t < ms; t += 100) {
      time.t += 100;
      room.receive(rider, { t: 'm', s: [40.5, 11 + (CRITTER_INFO[type].ride.seat ?? 0), 40.5, 0, 0, 0] });
      room.tick();
    }
  };
  return { room, c, p, m, rider, sit };
}

test('monsters go after someone on an animal’s back, and the bump takes their HP', () => {
  const { c, p, m, rider, sit } = riding('pony');
  const before = p.hp;
  sit(6000);
  assert.ok(rider.all('bump').some((b) => b.pid === 1 && b.id === m.id), `the blob caught up and bumped them (it got to ${Math.hypot(m.body.x - c.x, m.body.z - c.z).toFixed(2)})`);
  assert.ok(p.hp < before, 'the rider lost HP');
});

test('in a car, no monster gets at you', () => {
  const { p, rider, sit } = riding('car');
  const before = p.hp;
  sit(6000);
  assert.equal(rider.all('bump').length, 0);
  assert.equal(p.hp, before);
});
