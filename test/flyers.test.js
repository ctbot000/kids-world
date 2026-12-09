// More flyers up out of reach of every bop, each beaten by a weapon you aim
// yourself in its own way (shared/monsters.js): a Balloon Blob, keeping a
// little way off and lobbing water balloons, whose balloons are shot off one
// by one till down it comes, dizzy, to be bopped; a Sky Jelly, floating over
// you and sinking to zap the ground under it, a mark only while it comes
// down; and a Saucer Blob, zipping from spot to spot round you quicker than
// you run and stopping dead, now and then over you to beam the ground. And
// over each camp of Adventure Isle a flyer (adventure.js STAGE_SKY): no guard
// of its flag, back a while after it is popped. On an island drawn as the
// real thing, a real one (REAL_SKY: a Raven, a Falcon, a Will-o'-the-Wisp),
// going as the toy one it is like does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { AdventureSim, CAMP_RADIUS, campFence, CASTLE_RADIUS, castleWalls, flatten, FLYER_BACK_MS, groundMap, MONSTER_BOOK, monsterStats, raiseSeconds, realSkyGuards, skyGuards } from '../public/js/shared/adventure.js';
import { aimBodyOf, ARM_REACH, BALLOON, balloonsLeft, BOP_SLACK, bopGap, BUMP_HP, HEAL_MS, highUp, HIT_MS, JELLY, KINDS, MONSTER_BODY, MONSTER_KINDS, MONSTER_STATES, MonsterSim, REAL_SKY_KINDS, SAUCER, SKY_KINDS, skySpec, TIRED_HIT } from '../public/js/shared/monsters.js';
import { MOVE } from '../public/js/shared/physics.js';
import { Rng } from '../public/js/shared/rng.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { weaponOf } from '../public/js/shared/shop.js';
import { World } from '../public/js/shared/world.js';
import { palette } from '../public/js/shared/worldgen.js';

const NEW = ['balloon', 'jelly', 'saucer'];
// The real ones, each with the toy one it goes as, and what it throws.
const REAL = [
  ['raven', 'skybat', 'pinecone'],
  ['falcon', 'saucer', 'stoop'],
  ['wisp', 'jelly', 'wispfire'],
];
const W = 96;

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  c.all = (t, kind) => c.inbox.filter((m) => m.t === t && (!kind || m.kind === kind));
  return c;
}

function join(room, name = 'Happy Panda', look = {}) {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'none', ...look } });
  c.pid = c.last('welcome').you;
  return c;
}

// A flat meadow with monsters on (none coming out by themselves), a player
// well away from the safe start with weapon in hand, and a friend further
// off with none.
function meadow(weapon = 'slingshot') {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: () => time.t, settings: { monsters: true } });
  const w = new World({ W, H: 32, D: W, sea: 4, theme: 'flat', spawn: { x: W / 2 + 0.5, y: 11, z: W / 2 + 0.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) w.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  room.world = w;
  room.hookWorld();
  room.critters.list.length = 0;
  room.monsters.spawnAt = Infinity;
  // Never critical, so every hit is just as hard.
  room.critRng = { next: () => 0.999 };
  const a = join(room, 'Happy Panda', weapon ? { weapon } : {});
  const b = join(room, 'Brave Otter');
  const at = { x: w.spawn.x + 20, y: 11, z: w.spawn.z };
  const stand = (c, x, z, y = at.y) => room.receive(c, { t: 'm', s: [x, y, z, 0, 0, 0] });
  stand(a, at.x, at.z);
  stand(b, at.x - 30, at.z);
  const add = (kind, dx = 0, dz = 6, up = 5.5) => {
    const m = room.monsters.add(w, at.x + dx, at.y + up, at.z + dz, { kind });
    Object.assign(m.body, { vx: 0, vy: 0, vz: 0 });
    return m;
  };
  // Steps the room on for ms, calling each (if given) after every step;
  // stopping early once it says so.
  const wait = (ms, each = null) => {
    for (let t = 0; t < ms; t += 50) {
      time.t += 50;
      room.tick();
      if (each?.()) return true;
    }
    return false;
  };
  return { room, time, w, a, b, at, stand, add, wait };
}

// A shot as the island takes it: of swing n, hitting m where it is now.
const shoot = (room, c, m, n) => {
  room.receive(c, { t: 'swing', n });
  room.receive(c, { t: 'shot', id: m.id, n, x: m.body.x, y: m.body.y + 0.3, z: m.body.z });
};

// Nothing bops it from the ground where they stand, even jumping, with the
// furthest-reaching bop there is.
const outOfReach = (at, m) => bopGap({ x: at.x, y: at.y + 1.2, z: at.z }, m.body, ARM_REACH + 6.3 + BOP_SLACK) === null;

test('the new flyers go on the end of the kinds and their states on the end of the states, are up out of reach, and are in the monster collection', () => {
  const bat = MONSTER_KINDS.indexOf('skybat');
  assert.deepEqual(MONSTER_KINDS.slice(bat + 1, bat + 1 + NEW.length), NEW, 'new kinds go on the end: the wire sends the index');
  assert.deepEqual(MONSTER_KINDS.slice(-REAL.length), REAL_SKY_KINDS, 'and the real ones after them');
  assert.deepEqual(MONSTER_STATES.slice(-3), ['fall', 'sink', 'zip']);
  assert.deepEqual(SKY_KINDS, ['skybat', ...NEW, ...REAL_SKY_KINDS]);
  for (const k of [...NEW, ...REAL_SKY_KINDS]) {
    assert.equal(KINDS[k].flies, true, k);
    assert.ok(highUp(k), `${k} is up out of reach`);
    const entry = MONSTER_BOOK.find((m) => m.kind === k);
    assert.ok(entry?.name && entry.icon, k);
    // What hurts is what it throws, zaps or beams.
    assert.equal(monsterStats(k).atk, Math.round(BUMP_HP), k);
  }
  // A Balloon Blob is a balloon for each two hearts over its last two, and
  // with none left is a blob on the ground like any other.
  assert.deepEqual([8, 7, 6, 5, 4, 3, 2, 1].map(balloonsLeft), [3, 3, 2, 2, 1, 1, 0, 0]);
  assert.equal(highUp('balloon', 2), false);
  assert.equal(aimBodyOf('balloon', 2), MONSTER_BODY);
  assert.ok(aimBodyOf('balloon', 3).height > MONSTER_BODY.height, 'its balloons are hit too, while it has them');
  assert.equal(highUp('blob'), false);
  // Only by day, now and then; at night as ever.
  const sim = new MonsterSim(9);
  const day = Array.from({ length: 3000 }, () => sim.pickKind(false, 'sunny'));
  const night = new Set(Array.from({ length: 3000 }, () => sim.pickKind(true, 'sunny')));
  for (const k of NEW) {
    const n = day.filter((d) => d === k).length;
    assert.ok(n > 30 && n < 200, `${k}: ${n} of 3000 by day`);
    assert.ok(!night.has(k), `${k} not at night`);
  }
  // The Saucer Blob zips quicker than anyone runs; the others are slow.
  assert.ok(SAUCER.zip > MOVE.run);
  assert.ok(KINDS.balloon.move.run < MOVE.walk && KINDS.jelly.move.run < MOVE.walk);
});

test('a Balloon Blob keeps a little way off, up high, and lobs water balloons on a red ring where you stand: stay, and you get wet; step out, and it misses', () => {
  const { room, at, a, b, stand, add, wait } = meadow('lavablade');
  const m = add('balloon', 0, 9);
  let stills = 0;
  wait(BALLOON.first + 4000, () => {
    if (m.state === 'hurl') stills++;
    return b.all('mfx', 'hurl').length > 0;
  });
  const [lob] = b.all('mfx', 'hurl');
  assert.ok(lob, 'a water balloon thrown');
  assert.equal(lob.id, m.id);
  assert.equal(lob.what, 'waterballoon');
  assert.equal(lob.r, BALLOON.reach);
  assert.deepEqual([lob.to[0][0], lob.to[0][2]], [+at.x.toFixed(2), +at.z.toFixed(2)], 'where they stood');
  assert.ok(stills * 50 >= BALLOON.hold - 100, `holding it up a while first: ${stills * 50} ms`);
  const off = Math.hypot(m.body.x - at.x, m.body.z - at.z);
  assert.ok(Math.abs(off - BALLOON.keep) < 1.5, `a little way off: ${off.toFixed(1)}`);
  assert.ok(outOfReach(at, m), `up high: ${(m.body.y - at.y).toFixed(2)}`);
  const hearts = m.hearts;
  room.receive(a, { t: 'swing', n: 1 });
  room.receive(a, { t: 'bop', id: m.id, n: 1 });
  assert.equal(m.hearts, hearts, 'the Lava Blade in hand bops nothing up there');
  // Stay put: it lands on you.
  wait(BALLOON.fall + 100);
  const [hit] = b.all('bump').filter((u) => u.pid === a.pid);
  assert.ok(hit, 'splash');
  assert.equal(hit.hurl, 'waterballoon');
  // The next: out of the ring before it lands, and it misses.
  b.inbox.length = 0;
  assert.ok(wait(8000, () => b.all('mfx', 'hurl').length > 0), 'another comes');
  const [x, , z] = b.all('mfx', 'hurl')[0].to[0];
  stand(a, x + BALLOON.reach + 1, z);
  wait(BALLOON.fall + 100);
  assert.equal(b.all('bump').filter((u) => u.pid === a.pid).length, 0, 'missed');
});

test('a Balloon Blob’s balloons are shot off one by one, for good; with the last gone, down it comes, dizzy, to be bopped (twice as hard) or jumped on', () => {
  const { room, time, at, a, b, stand, add, wait } = meadow('slingshot');
  const sling = weaponOf('slingshot');
  assert.equal(sling.power, 2, 'a pebble a balloon');
  const m = add('balloon', 3, 8);
  assert.equal(balloonsLeft(m.hearts), 3);
  shoot(room, a, m, 1);
  assert.equal(balloonsLeft(m.hearts), 2);
  // Popped balloons stay popped.
  wait(HEAL_MS + 1000);
  assert.equal(balloonsLeft(m.hearts), 2, 'no healing a balloon back');
  time.t += HIT_MS;
  shoot(room, a, m, 2);
  assert.equal(balloonsLeft(m.hearts), 1);
  assert.equal(m.state === 'fall', false);
  time.t += HIT_MS;
  shoot(room, a, m, 3);
  assert.equal(m.hearts, 2);
  assert.equal(highUp(m.kind, m.hearts), false, 'no balloon left');
  assert.equal(m.body.flying, false);
  // Down it comes, after whoever shot its last balloon off, and sits dizzy.
  assert.ok(wait(4000, () => m.state === 'dazed'), `landed: ${m.state}`);
  assert.ok(Math.abs(m.body.y - at.y) < 0.2, `on the ground: ${(m.body.y - at.y).toFixed(2)}`);
  assert.equal(m.target, a.pid);
  assert.equal(TIRED_HIT, 2);
  // Bopped while it is dizzy, by a friend with no weapon: once is twice.
  stand(b, m.body.x + 1.2, m.body.z);
  room.receive(b, { t: 'swing', n: 1 });
  room.receive(b, { t: 'bop', id: m.id, n: 1 });
  assert.equal(room.monsters.get(m.id), null, 'popped');
  assert.equal(b.all('pop').at(-1).id, m.id);
  // Another, jumped on once it is down: popped at once.
  const n = add('balloon', -3, 8);
  for (let i = 1; i <= 3; i++) {
    time.t += HIT_MS;
    shoot(room, a, n, 10 + i);
  }
  assert.ok(wait(4000, () => n.body.onGround));
  wait(3000);
  stand(b, n.body.x, n.body.z, n.body.y + n.body.height);
  room.receive(b, { t: 'bop', id: n.id, on: true });
  assert.equal(room.monsters.get(n.id), null, 'one jump pops it');
});

test('a Sky Jelly floats over you and sinks to zap the ground under it: stay, and you are zapped; step out, and it misses', () => {
  const { room, at, a, b, stand, add, wait } = meadow('slingshot');
  const m = add('jelly', 0, 6);
  // Up high over them first.
  wait(JELLY.first - 600);
  assert.ok(Math.hypot(m.body.x - at.x, m.body.z - at.z) < 2.5, 'over them');
  assert.ok(m.body.y - at.y > KINDS.jelly.hover.high - 1, `up high: ${(m.body.y - at.y).toFixed(2)}`);
  // Then sinking, never into reach of a bop, till the zap's ring.
  let low = Infinity;
  let sank = 0;
  wait(6000, () => {
    if (m.state === 'sink') sank++;
    low = Math.min(low, m.body.y - at.y);
    assert.ok(outOfReach(at, m), `in reach at ${(m.body.y - at.y).toFixed(2)}`);
    return b.all('mfx', 'hurl').length > 0;
  });
  const [zap] = b.all('mfx', 'hurl');
  assert.ok(zap, 'a zap coming');
  assert.equal(zap.id, m.id);
  assert.equal(zap.what, 'zap');
  assert.equal(zap.r, JELLY.reach);
  assert.ok(sank > 0, 'it sank first');
  assert.ok(low < JELLY.low + 0.4, `down low: ${low.toFixed(2)}`);
  assert.deepEqual([zap.to[0][0], zap.to[0][2]], [+m.body.x.toFixed(2), +m.body.z.toFixed(2)], 'right under it');
  assert.ok(Math.hypot(zap.to[0][0] - at.x, zap.to[0][2] - at.z) <= JELLY.near + 0.3, 'where they are');
  // A pebble gets at it down there.
  const hearts = m.hearts;
  shoot(room, a, m, 1);
  assert.equal(m.hearts, hearts - weaponOf('slingshot').power);
  // Stay put: zapped.
  wait(JELLY.ms + 100);
  const [hit] = b.all('bump').filter((u) => u.pid === a.pid);
  assert.ok(hit, 'zap');
  assert.equal(hit.hurl, 'zap');
  // Up it goes again.
  wait(2000);
  assert.ok(m.body.y - at.y > JELLY.low + 1.5, `up again: ${(m.body.y - at.y).toFixed(2)}`);
  // The next: out of the ring before the bolt, and it misses.
  b.inbox.length = 0;
  assert.ok(wait(10000, () => b.all('mfx', 'hurl').length > 0), 'another comes');
  const [x, , z] = b.all('mfx', 'hurl')[0].to[0];
  stand(a, x + JELLY.reach + 1, z);
  wait(JELLY.ms + 100);
  assert.equal(b.all('bump').filter((u) => u.pid === a.pid).length, 0, 'missed');
});

test('a Saucer Blob zips from spot to spot round you, quicker than you run, stopping dead; after a few, over you, to beam the ground: stay, and you are beamed; step out, and it misses', () => {
  const { room, time, at, a, b, stand, add, wait } = meadow('starcannon');
  const m = add('saucer', 0, 6);
  let fastest = 0;
  const stops = [];
  let was = m.state;
  wait(15000, () => {
    fastest = Math.max(fastest, Math.hypot(m.body.vx, m.body.vz));
    if (was === 'zip' && m.state !== 'zip') stops.push({ d: Math.hypot(m.body.x - at.x, m.body.z - at.z), v: Math.hypot(m.body.vx, m.body.vz), t: time.t });
    was = m.state;
    assert.ok(outOfReach(at, m), `in reach at ${(m.body.y - at.y).toFixed(2)}`);
    return b.all('mfx', 'hurl').length > 0;
  });
  const [beam] = b.all('mfx', 'hurl');
  assert.ok(beam, 'a beam coming');
  assert.equal(beam.id, m.id);
  assert.equal(beam.what, 'beam');
  assert.equal(beam.r, SAUCER.reach);
  assert.ok(fastest > MOVE.run, `quicker than a run: ${fastest.toFixed(1)}`);
  assert.ok(stops.length >= SAUCER.zips[0] + 1, `${stops.length} stops`);
  for (const s of stops) assert.equal(s.v, 0, 'stopped dead');
  // Round them first, then over them.
  for (const s of stops.slice(0, -1)) assert.ok(s.d > SAUCER.ring[0] - 1.5 && s.d < SAUCER.ring[1] + 1.5, `round them: ${s.d.toFixed(1)}`);
  assert.ok(stops.at(-1).d < 1, `over them: ${stops.at(-1).d.toFixed(2)}`);
  assert.ok(Math.hypot(beam.to[0][0] - at.x, beam.to[0][2] - at.z) < 1, 'where they are');
  // Still while it beams: a star gets it.
  shoot(room, a, m, 1);
  assert.equal(room.monsters.get(m.id), null, 'a star pops it');
  // Another: stay put, beamed; step out of the next, and it misses.
  b.inbox.length = 0;
  const n = add('saucer', 4, -5);
  assert.ok(wait(15000, () => b.all('mfx', 'hurl').length > 0));
  wait(SAUCER.ms + 100);
  const [hit] = b.all('bump').filter((u) => u.pid === a.pid);
  assert.ok(hit, 'beamed');
  assert.equal(hit.hurl, 'beam');
  b.inbox.length = 0;
  assert.ok(wait(15000, () => b.all('mfx', 'hurl').length > 0), 'another comes');
  const [x, , z] = b.all('mfx', 'hurl')[0].to[0];
  stand(a, x + SAUCER.reach + 1, z);
  wait(SAUCER.ms + 100);
  assert.equal(b.all('bump').filter((u) => u.pid === a.pid).length, 0, 'missed');
  assert.ok(room.monsters.get(n.id));
});

// Two camps and a lair round the start of a big island of flat land, as
// adventure.test.js lays them.
function layCamps(w) {
  const s = w.spawn;
  const level = Math.floor(s.y) - 1;
  const map = groundMap(w);
  const pal = palette(w.theme);
  const rng = new Rng(7);
  return [
    [s.x, s.z - 50, 'camp'],
    [s.x + 50, s.z, 'camp'],
    [s.x - 50, s.z, 'castle'],
  ].map(([x, z, kind], i) => {
    const r = kind === 'castle' ? CASTLE_RADIUS : CAMP_RADIUS;
    const spot = { cx: Math.floor(x), cz: Math.floor(z), x, z, level, r, square: kind === 'castle' };
    flatten(w, map, pal, spot);
    const toStart = Math.atan2(s.z - z, s.x - x);
    if (kind === 'castle') castleWalls(w, spot, [1, 0]);
    else campFence(w, rng, spot, [toStart, toStart + Math.PI]);
    return { id: i + 1, kind, x, y: level + 1, z, r };
  });
}

function isleRoom(stage = 1) {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'flat', size: 'big', seed: 5, now: () => time.t });
  room.adventure = new AdventureSim({ camps: layCamps(room.world), stage }, 5);
  room.stage = stage;
  return { room, time };
}

function play(room, time, ms, ...where) {
  for (let t = 0; t < ms; t += 100) {
    time.t += 100;
    for (const [c, x, z, y] of where) room.receive(c, { t: 'm', s: [x, y ?? room.world.top(Math.floor(x), Math.floor(z)) + 1, z, 0, 0, 0] });
    room.tick();
  }
}

const camps = (room) => room.adventure.camps.filter((c) => c.kind === 'camp');
const flyersOf = (room, c) => room.monsters.list.filter((m) => m.camp === c.id && m.flyer);
const guards = (room, c) => room.monsters.list.filter((m) => m.camp === c.id && !m.flyer);

test('over each camp of the isle a flyer, more kinds the higher the stage, by turns; none over the lair, and a real one on an island drawn as the real thing', () => {
  assert.deepEqual(skyGuards(1), ['skybat']);
  assert.deepEqual(skyGuards(3), ['skybat', 'balloon']);
  assert.deepEqual(skyGuards(6), ['skybat', 'balloon', 'jelly']);
  assert.deepEqual(skyGuards(7), ['skybat', ...NEW]);
  assert.deepEqual(skyGuards(12), skyGuards(7), 'never a real one');
  assert.deepEqual(realSkyGuards(9), ['raven']);
  assert.deepEqual(realSkyGuards(11), ['raven', 'falcon']);
  assert.deepEqual(realSkyGuards(13), REAL_SKY_KINDS);
  const one = isleRoom(1).room.adventure;
  assert.deepEqual(one.camps.map((c) => one.flyerOf(c)), ['skybat', 'skybat', null], 'none over the lair');
  const seven = isleRoom(7).room.adventure;
  const kinds = seven.camps.filter((c) => c.kind === 'camp').map((c) => seven.flyerOf(c));
  assert.equal(new Set(kinds).size, 2, 'by turns');
  for (const k of kinds) assert.ok(SKY_KINDS.includes(k));
  // The Wild Isle is drawn as the real thing: real flyers only.
  const wild = isleRoom(20).room.adventure;
  assert.ok(wild.story.episode.real);
  assert.deepEqual(wild.camps.map((c) => wild.flyerOf(c)), ['raven', 'raven', null]);
  const last = isleRoom(24).room.adventure;
  const real = last.camps.filter((c) => c.kind === 'camp').map((c) => last.flyerOf(c));
  assert.equal(new Set(real).size, 2, 'by turns');
  for (const k of real) assert.ok(REAL_SKY_KINDS.includes(k), k);
});

test('a real flyer goes as the toy one it is like, with what it throws of its own: a Raven drops pine cones, a Falcon stoops, a Will-o’-the-Wisp sinks to burn the ground; stay, and you are hit', () => {
  for (const [kind, like, what] of REAL) {
    assert.equal(skySpec(kind).what, what);
    assert.equal(skySpec(kind).bumps, skySpec(like).bumps, `${kind} hurts as a ${like} does`);
    assert.equal(highUp(kind), true);
    assert.ok(aimBodyOf(kind).height > 0);
    const { a, b, add, wait } = meadow('slingshot');
    const m = add(kind, 0, 6);
    const mine = () => b.all('mfx', 'hurl').filter((h) => h.id === m.id);
    assert.ok(wait(20000, () => mine().length > 0), `${kind}: something thrown`);
    assert.equal(mine()[0].what, what);
    assert.ok(wait(3000, () => b.all('bump').some((u) => u.pid === a.pid && u.hurl === what)), `${kind}: hit`);
  }
});

test('a camp’s flyer comes out with its monsters and is after whoever comes in, holds no flag down, and popped, comes back a while after, till the camp is free', () => {
  // (The first stage: no ambush half way up a flag.)
  const { room, time } = isleRoom(1);
  const a = join(room, 'Happy Panda', { weapon: 'starcannon' });
  const [c] = camps(room);
  play(room, time, 300, [a, c.x + c.r + 10, c.z]);
  const [f] = flyersOf(room, c);
  assert.ok(f, 'a flyer out');
  assert.equal(f.kind, room.adventure.flyerOf(c));
  assert.ok(guards(room, c).length >= 2, 'with the camp’s own');
  // Up over the camp, and after whoever comes in.
  for (const m of guards(room, c)) m.giggle = Infinity;
  play(room, time, 3000, [a, c.x + 2.5, c.z, c.y]);
  assert.equal(f.target, a.pid);
  assert.ok(f.body.y > c.y + 4, `up high: ${(f.body.y - c.y).toFixed(1)}`);
  // Its own gone for good, the flyer shot down: back FLYER_BACK_MS later.
  for (const m of guards(room, c)) room.monsters.remove(m.id);
  Object.assign(c, { back: [], reserve: 0 });
  room.receive(a, { t: 'swing', n: 1 });
  room.receive(a, { t: 'shot', id: f.id, n: 1, x: f.body.x, y: f.body.y + 0.3, z: f.body.z });
  assert.equal(room.monsters.get(f.id), null, 'shot down');
  assert.equal(c.flyerBack, time.t + FLYER_BACK_MS);
  play(room, time, 2000, [a, c.x + c.r + 10, c.z]);
  assert.equal(flyersOf(room, c).length, 0, 'not at once');
  play(room, time, FLYER_BACK_MS, [a, c.x + c.r + 10, c.z]);
  const [g] = flyersOf(room, c);
  assert.ok(g, 'back');
  assert.equal(guards(room, c).length, 0);
  // By the flag with only it up there: no flag held down.
  play(room, time, raiseSeconds(1) * 1000 - 1000, [a, c.x + 2.5, c.z, c.y]);
  assert.equal(c.guarded, false);
  assert.ok(c.progress > 0.85, `going up: ${c.progress.toFixed(2)}`);
  assert.equal(g.target, a.pid, 'though it is after them');
  play(room, time, 1600, [a, c.x + 2.5, c.z, c.y]);
  assert.equal(c.freed, true, `freed: ${c.progress.toFixed(2)}`);
  // And with the camp free, gone, never to come back.
  assert.equal(flyersOf(room, c).length, 0);
  play(room, time, FLYER_BACK_MS + 1000, [a, c.x + 2.5, c.z, c.y]);
  assert.equal(flyersOf(room, c).length, 0);
});
