// Monsters, an island rule: off unless the owner turns them on; coming out
// round the players, more at night; chasing whoever is near, bumping them
// back and taking a heart (and sending them home with them all again when
// none are left); HP coming back; popping when tapped or jumped on;
// never in the water or the safe place round the start; and all gone when
// turned off.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { ARM_REACH, BIG_BODY, KING_REACH, BLOB_HEARTS, BOP_SLACK, bopGap, BUMP_HP, HIT_MS, HP_BACK, HP_BACK_MS, hpBack, HP_PER_LEVEL, KINDS, maxHp, MAX_MONSTERS, MONSTER_BODY, MonsterSim, SAFE_RADIUS, unpackMonster } from '../public/js/shared/monsters.js';
import { BODY } from '../public/js/shared/physics.js';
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

function join(room, name = 'Happy Panda', { look = { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' } } = {}) {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look });
  return c;
}

// A flat meadow: grass at y 10 everywhere, with the start in the middle.
function meadow(W = 96) {
  const w = new World({ W, H: 32, D: W, sea: 4, theme: 'flat', spawn: { x: W / 2 + 0.5, y: 11, z: W / 2 + 0.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) w.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  return w;
}

// Steps the room with a player standing at (x, z), for ms.
function standFor(room, time, c, x, z, ms, y = room.world.top(Math.floor(x), Math.floor(z)) + 1) {
  for (let t = 0; t < ms; t += 100) {
    time.t += 100;
    room.receive(c, { t: 'm', s: [x, y, z, 0, 0, 0] });
    room.tick();
  }
}

function meadowRoom(settings = { monsters: true }) {
  const time = clock();
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: time.now, settings });
  room.world = meadow();
  room.hookWorld();
  return { room, time };
}

test('monsters are off unless the owner turns them on, and only the owner can', () => {
  const time = clock();
  const room = new Room({ code: '123456', theme: 'sunny', seed: 42, now: time.now });
  assert.equal(room.settings.monsters, false);
  const a = join(room);
  const b = join(room, 'Brave Otter');
  assert.equal(a.last('welcome').settings.monsters, false);
  assert.deepEqual(a.last('welcome').monsters, []);
  assert.equal(a.last('welcome').hp, maxHp(1));
  assert.equal(a.last('welcome').max, maxHp(1));
  standFor(room, time, a, room.world.spawn.x + 20, room.world.spawn.z, 20000);
  assert.equal(room.monsters.list.length, 0, 'none come out');
  room.receive(b, { t: 'host', cmd: 'settings', settings: { monsters: true } });
  assert.equal(room.settings.monsters, false, 'a visitor cannot');
  room.receive(a, { t: 'host', cmd: 'settings', settings: { monsters: true } });
  assert.equal(b.last('settings').settings.monsters, true);
  // Made with them on, and kept when saved.
  const made = new Room({ code: '654321', theme: 'sunny', seed: 42, now: time.now, settings: { monsters: true } });
  assert.equal(made.settings.monsters, true);
  assert.equal(new Room({ save: made.exportSave(), now: time.now }).settings.monsters, true);
  assert.equal(made.exportSave().monsters, undefined, 'the monsters themselves are never saved');
});

test('monsters come out round the players, away from them and the start, more at night', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  const spawn = room.world.spawn;
  room.env.time = 0.3;
  // A player far from the start, so monsters have room round them.
  const x = spawn.x + 30;
  standFor(room, time, a, x, spawn.z, 1000);
  assert.ok(room.monsters.list.length >= 1, 'one comes out');
  for (const m of room.monsters.list) {
    assert.ok(Math.hypot(m.body.x - x, m.body.z - spawn.z) >= 12, 'out of reach at first');
    assert.ok(Math.hypot(m.body.x - spawn.x, m.body.z - spawn.z) >= SAFE_RADIUS, 'never at the start');
  }
  // By day, two for each player.
  assert.equal(room.monsters.wanted(1, false), 2);
  assert.equal(room.monsters.wanted(1, true), 4, 'more at night');
  assert.equal(room.monsters.wanted(8, true), MAX_MONSTERS);
  assert.ok(a.last('mon').m.length >= 1, 'everyone sees them');
  assert.ok(unpackMonster(a.last('mon').m[0]), 'in the compact form');
  // With its hearts, for the bar over it: one fewer after a bop.
  const m = room.monsters.list[0];
  const full = KINDS[m.kind].hearts;
  assert.deepEqual([unpackMonster(room.monsters.pack()[0]).hearts, unpackMonster(room.monsters.pack()[0]).max], [full, full]);
  room.monsters.hit(m, a.id, { x: m.body.x + 1, y: m.body.y, z: m.body.z }, time.now());
  assert.equal(unpackMonster(room.monsters.pack()[0]).hearts, full - 1);
});

test('a monster chases you, bumps some HP off you, and with none left sends you home with all of it', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  const spawn = room.world.spawn;
  const x = spawn.x + 25;
  const z = spawn.z;
  room.monsters.spawnAt = Infinity;
  const m = room.monsters.add(room.world, x + 6, 11, z);
  standFor(room, time, a, x, z, 6000, 11);
  const bumps = a.all('bump');
  assert.ok(bumps.length >= 1, 'it caught up');
  assert.equal(bumps[0].id, m.id);
  assert.equal(bumps[0].hp, maxHp(1) - BUMP_HP);
  // Standing still, bumped again and again: never sooner than the safe moment
  // after each, and home with all your HP at the last.
  for (let t = 0; t < 20000 && !a.last('bump').home; t += 100) standFor(room, time, a, x, z, 100, 11);
  const all = a.all('bump');
  const home = all.at(-1);
  assert.ok(home.home, 'out of HP');
  assert.equal(all.length, maxHp(1) / BUMP_HP);
  assert.equal(home.hp, maxHp(1));
  for (let i = 1; i < all.length; i++) assert.ok(all[i].hp === all[i - 1].hp - BUMP_HP || all[i].home);
  const p = room.players.get(1);
  assert.deepEqual(p.s.slice(0, 3), [spawn.x, spawn.y, spawn.z], 'back at the start');
});

test('HP comes back while nothing bumps you', () => {
  assert.equal(hpBack(40, 100, HP_BACK_MS - 1), 40);
  assert.equal(hpBack(40, 100, HP_BACK_MS), 40 + HP_BACK);
  assert.equal(hpBack(95, 100, HP_BACK_MS), 100);
  assert.equal(hpBack(100, 100, HP_BACK_MS * 10), 100);
  const { room, time } = meadowRoom();
  const a = join(room);
  room.monsters.spawnAt = Infinity;
  room.players.get(1).hp = 40;
  room.players.get(1).bumpAt = time.t;
  standFor(room, time, a, room.world.spawn.x, room.world.spawn.z, HP_BACK_MS * 3 + 500);
  assert.deepEqual(a.all('hp').map((m) => m.hp), [40 + HP_BACK, 40 + 2 * HP_BACK, 40 + 3 * HP_BACK]);
});

test('a higher level means more HP, and a level up brings the new HP at once', () => {
  assert.equal(maxHp(1), 100);
  assert.equal(maxHp(11), 100 + 10 * HP_PER_LEVEL);
  assert.equal(maxHp(undefined), maxHp(1));
  const { room } = meadowRoom();
  const a = join(room);
  const p = room.players.get(1);
  assert.deepEqual([p.hp, p.maxHp], [maxHp(1), maxHp(1)]);
  p.hp = 60;
  room.receive(a, { t: 'look', look: { ...p.look, level: 3 } });
  assert.deepEqual(a.last('hp'), { t: 'hp', hp: 60 + 2 * HP_PER_LEVEL, max: maxHp(3) });
  // Coming back at level 3: with all of it.
  const b = join(room, 'Brave Otter', { look: { ...p.look, level: 3 } });
  assert.deepEqual([b.last('welcome').hp, b.last('welcome').max], [maxHp(3), maxHp(3)]);
});

test('jumping on a monster pops it at once; bopping it takes three bops, from right up close, and it knocks it back and makes it cross', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  const b = join(room, 'Brave Otter');
  room.monsters.spawnAt = Infinity;
  const spawn = room.world.spawn;
  const tap = (m, on = false) => {
    time.t += HIT_MS;
    room.receive(a, on ? { t: 'bop', id: m.id, on: true } : { t: 'bop', id: m.id });
  };
  // Landing on one: pop, but only with your feet over it.
  const m = room.monsters.add(room.world, spawn.x + 30, 11, spawn.z);
  room.receive(a, { t: 'm', s: [spawn.x + 30.2, 11.1, spawn.z, 0, 0, 0] });
  tap(m, true);
  assert.ok(room.monsters.get(m.id), 'beside it, not on it');
  room.receive(a, { t: 'm', s: [spawn.x + 30.2, 11.6, spawn.z, 0, 0, 0] });
  tap(m, true);
  assert.equal(room.monsters.get(m.id), null, 'landed on');
  assert.equal(b.last('pop').id, m.id);
  assert.equal(b.last('pop').by, 1);
  // Far off, nothing; from close up, a heart off it each tap, never two in a moment.
  const n = room.monsters.add(room.world, spawn.x + 30, 11, spawn.z);
  room.receive(a, { t: 'm', s: [spawn.x + 20, 11, spawn.z, 0, 0, 0] });
  tap(n);
  assert.equal(n.hearts, BLOB_HEARTS, 'too far');
  room.receive(a, { t: 'm', s: [spawn.x + 28, 11, spawn.z, 0, 0, 0] });
  tap(n);
  room.receive(a, { t: 'bop', id: n.id });
  assert.equal(n.hearts, BLOB_HEARTS - 1);
  assert.deepEqual(b.last('mhit'), { t: 'mhit', id: n.id, by: 1, hearts: BLOB_HEARTS - 1 });
  // Knocked back, away from you, and after you now.
  assert.ok(n.body.vx > 5, `pushed ${n.body.vx}`);
  assert.equal(n.target, 1);
  // Left alone a while, all its hearts are back.
  standFor(room, time, a, spawn.x + 20, spawn.z, 6000);
  const left = room.monsters.get(n.id);
  assert.ok(left);
  assert.equal(left.hearts, BLOB_HEARTS);
  // Tapped over and over: pop with the last heart.
  Object.assign(left.body, { x: spawn.x + 30, y: 11, z: spawn.z, vx: 0, vy: 0, vz: 0 });
  room.receive(a, { t: 'm', s: [spawn.x + 28, 11, spawn.z, 0, 0, 0] });
  for (let i = 0; i < BLOB_HEARTS; i++) {
    Object.assign(left.body, { x: spawn.x + 30, y: 11, z: spawn.z });
    tap(left);
  }
  assert.equal(room.monsters.get(n.id), null, 'popped');
  assert.equal(b.last('pop').id, n.id);
  // A bop from as far as an arm reaches on the page counts, even with the
  // monster a step further on at the island; a step past that does not.
  const side = ARM_REACH + MONSTER_BODY.radius + 0.3;
  const far = room.monsters.add(room.world, spawn.x + 20 + side + 1, 11, spawn.z);
  room.receive(a, { t: 'm', s: [spawn.x + 20, 11, spawn.z, 0, 0, 0] });
  tap(far);
  assert.equal(far.hearts, BLOB_HEARTS - 1, 'bopped from as far as an arm reaches');
  Object.assign(far.body, { x: spawn.x + 20 + side + BOP_SLACK + 0.2, vx: 0, vz: 0 });
  tap(far);
  assert.equal(far.hearts, BLOB_HEARTS - 1, 'out of reach');
  room.monsters.remove(far.id);
  // Only about level with you: not one up on a ledge over your head.
  assert.equal(bopGap({ x: 0, y: 10, z: 0 }, { x: 1, y: 12.2, z: 0, radius: 0.42, height: 0.8 }, 5), null);
  assert.ok(bopGap({ x: 0, y: 10, z: 0 }, { x: 1, y: 10, z: 0, radius: 0.42, height: 0.8 }, 5) < 0.3);
  // With monsters off, nothing to pop.
  const o = room.monsters.add(room.world, spawn.x + 28, 11, spawn.z);
  room.settings.monsters = false;
  room.receive(a, { t: 'm', s: [spawn.x + 28.2, 11.6, spawn.z, 0, 0, 0] });
  tap(o, true);
  assert.ok(room.monsters.get(o.id));
});

test('a monster tapped comes straight back at you, quicker than you walk, but never catches you running', () => {
  const sim = new MonsterSim(5);
  const w = meadow(128);
  // You at x 40, tapping one two steps behind you (west), then walking or
  // running east, or standing still.
  const chase = (speed, cross = true) => {
    sim.clear();
    const m = sim.add(w, 38.5, 11, 64.5);
    let now = 1000;
    const p = { id: 1, x: 40.5, y: 11, z: 64.5 };
    if (cross) sim.hit(m, 1, p, now);
    else m.target = 1;
    for (let t = 0; t < 5000; t += 50) {
      now += 50;
      p.x += speed * 0.05;
      if (sim.step(w, 0.05, now, [p], false, { roam: false, havens: [] }).length) return t;
    }
    return null;
  };
  // (Standing still, it comes back with a pounce: shared/monsters.js POUNCE.)
  const back = chase(0);
  assert.ok(back !== null && back < 2500, `back and bumping you in ${back} ms`);
  assert.ok(chase(4.6) !== null, 'caught walking');
  assert.equal(chase(4.6, false), null, 'one not tapped never catches you walking');
  assert.equal(chase(7), null, 'never caught running');
});

test('monsters never go into the water or the safe place round the start', () => {
  const sim = new MonsterSim(3);
  const w = meadow(64);
  // A pond to the east.
  for (let x = 44; x < 56; x++) for (let z = 20; z < 44; z++) w.set(x, 10, z, B.WATER);
  const spawn = w.spawn;
  let now = 0;
  sim.spawnAt = Infinity;
  const m = sim.add(w, 40.5, 11, 32.5);
  const s = sim.add(w, spawn.x - 14, 11, spawn.z);
  // Someone across the pond, and someone in the middle of the safe place.
  const people = [
    { id: 1, x: 58, y: 11, z: 32 },
    { id: 2, x: spawn.x, y: 11, z: spawn.z },
  ];
  for (let i = 0; i < 1200; i++) {
    now += 50;
    sim.step(w, 0.05, now, people, false);
    if (sim.get(m.id)) assert.ok(m.body.x < 44, 'stays out of the pond');
    if (sim.get(s.id)) assert.ok(Math.hypot(s.body.x - spawn.x, s.body.z - spawn.z) > SAFE_RADIUS - 1, 'keeps out of the start');
  }
});

test('a monster goes round the safe place, and round a wall, to get at you', () => {
  const w = meadow(64);
  const spawn = w.spawn;
  // A wall two blocks high between it and you, with a way round at either end.
  for (let z = spawn.z - 4; z < spawn.z + 4; z++) for (let y = 11; y <= 12; y++) w.set(Math.floor(spawn.x) + 15, y, Math.floor(z), B.STONE);
  for (const [from, you] of [
    [{ x: spawn.x - SAFE_RADIUS - 2, z: spawn.z }, { x: spawn.x + SAFE_RADIUS + 1, z: spawn.z }],
    [{ x: spawn.x + 12, z: spawn.z }, { x: spawn.x + 19, z: spawn.z }],
  ]) {
    const sim = new MonsterSim(11);
    sim.spawnAt = Infinity;
    sim.add(w, from.x, 11, from.z);
    let now = 0;
    let bumped = false;
    for (let i = 0; i < 1200 && !bumped; i++) {
      now += 50;
      bumped = sim.step(w, 0.05, now, [{ id: 1, x: you.x, y: 11, z: you.z }], false).length > 0;
    }
    assert.ok(bumped, `from ${from.x - spawn.x} to ${you.x - spawn.x}`);
  }
});

test('turning monsters off sends every one away and gives everyone all their HP', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  room.monsters.spawnAt = Infinity;
  room.monsters.add(room.world, room.world.spawn.x + 20, 11, room.world.spawn.z);
  room.players.get(1).hp = 1;
  standFor(room, time, a, room.world.spawn.x, room.world.spawn.z, 300);
  room.receive(a, { t: 'host', cmd: 'settings', settings: { monsters: false } });
  assert.equal(room.monsters.list.length, 0);
  assert.equal(a.last('hp').hp, maxHp(1));
  standFor(room, time, a, room.world.spawn.x, room.world.spawn.z, 500);
  assert.deepEqual(a.last('mon').m, [], 'everyone hears they are gone');
});

test('someone in a vehicle (riding: true) is never bumped', () => {
  const sim = new MonsterSim(5);
  const w = meadow(64);
  sim.spawnAt = Infinity;
  sim.add(w, 20.5, 11, 20.5);
  let now = 0;
  const rider = { id: 1, x: 22, y: 11, z: 20.5, riding: true };
  for (let i = 0; i < 400; i++) {
    now += 50;
    assert.deepEqual(sim.step(w, 0.05, now, [rider], false), []);
  }
});

test('tougher monsters come out too, more of them at night: never at day a Big Bruiser', () => {
  const sim = new MonsterSim(3);
  const count = (night) => {
    const n = { blob: 0, big: 0, spiky: 0, mosquito: 0, spider: 0 };
    for (let i = 0; i < 2000; i++) n[sim.pickKind(night)]++;
    return n;
  };
  const day = count(false);
  const night = count(true);
  assert.equal(day.big, 0);
  assert.ok(day.spiky > 300 && day.spiky < 500, `spikies by day: ${day.spiky}`);
  assert.ok(day.mosquito > 150 && day.mosquito < 330, `mosquitos by day: ${day.mosquito}`);
  assert.ok(day.spider > 100 && day.spider < 220, `spiders by day: ${day.spider}`);
  assert.ok(night.big > 300 && night.big < 500, `bruisers at night: ${night.big}`);
  assert.ok(night.mosquito > 300 && night.mosquito < 500, `mosquitos at night: ${night.mosquito}`);
  assert.ok(night.spider > 260 && night.spider < 380, `spiders at night: ${night.spider}`);
  assert.ok(night.spider > day.spider * 1.5, 'spiders mostly at night');
  assert.ok(night.blob < day.blob, 'fewer blobs at night');
  // Each with its own size and hearts, on the wire too.
  const w = meadow();
  for (const kind of ['big', 'spiky', 'mosquito', 'spider']) {
    const m = sim.add(w, 20.5, 11, 20.5, { kind });
    assert.equal(m.hearts, KINDS[kind].hearts);
    const row = unpackMonster(sim.pack().at(-1));
    assert.deepEqual([row.kind, row.hearts, row.max], [kind, KINDS[kind].hearts, KINDS[kind].hearts]);
  }
  assert.equal(sim.list[0].body.radius, BIG_BODY.radius);
});

test('a Big Bruiser bumps twice the HP off you, takes three landings or six bops, and heals back to six', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  room.monsters.spawnAt = Infinity;
  const spawn = room.world.spawn;
  const x = spawn.x + 25;
  const m = room.monsters.add(room.world, x + 6, 11, spawn.z, { kind: 'big' });
  standFor(room, time, a, x, spawn.z, 8000, 11);
  const bump = a.last('bump');
  assert.ok(bump, 'it caught up');
  assert.equal(bump.hp, maxHp(1) - 2 * BUMP_HP);
  assert.equal(bump.big, true, 'a bigger knock back');
  // Landed on: three hearts off, not a pop; again, and it pops.
  const land = () => {
    time.t += HIT_MS;
    const b = m.body;
    room.receive(a, { t: 'm', s: [b.x + 0.2, b.y + 1.5, b.z, 0, 0, 0] });
    room.receive(a, { t: 'bop', id: m.id, on: true });
  };
  land();
  assert.equal(m.hearts, KINDS.big.hearts - 3);
  // Left alone, it heals back to all six.
  time.t += 6000;
  room.monsters.step(room.world, 0.05, time.now(), [], false, { roam: false });
  assert.equal(m.hearts, KINDS.big.hearts);
  land();
  land();
  assert.equal(room.monsters.get(m.id), null, 'popped');
  // Bopped: six of them.
  const n = room.monsters.add(room.world, x + 6, 11, spawn.z, { kind: 'big' });
  let bops = 0;
  while (room.monsters.get(n.id) && bops < 10) {
    time.t += HIT_MS;
    const b = n.body;
    room.receive(a, { t: 'm', s: [b.x - 1.2, b.y, b.z, 0, 0, 0] });
    room.receive(a, { t: 'bop', id: n.id });
    bops++;
  }
  assert.equal(bops, KINDS.big.hearts);
});

test('a Spiky cannot be landed on: it bumps whoever tries, and takes four bops', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  room.monsters.spawnAt = Infinity;
  const spawn = room.world.spawn;
  const x = spawn.x + 25;
  const m = room.monsters.add(room.world, x, 11, spawn.z, { kind: 'spiky' });
  m.giggle = Infinity;
  // Landing on it does nothing to it...
  room.receive(a, { t: 'm', s: [x + 0.1, 11.9, spawn.z, 0, 0, 0] });
  room.receive(a, { t: 'bop', id: m.id, on: true });
  assert.equal(m.hearts, KINDS.spiky.hearts);
  // ...and with feet on its spikes, it bumps them.
  m.giggle = 0;
  const p = { id: a.id ?? 1, x: x + 0.1, y: 11.9, z: spawn.z };
  const bumps = room.monsters.step(room.world, 0.05, time.now(), [p], false, { roam: false });
  assert.equal(bumps.length, 1, 'ouch');
  // A blob there would have been landed on instead.
  const blob = new MonsterSim(1);
  const bm = blob.add(room.world, x, 11, spawn.z);
  assert.equal(blob.step(room.world, 0.05, time.now(), [{ ...p, x: bm.body.x + 0.1 }], false, { roam: false }).length, 0);
  // Four bops pop it.
  let bops = 0;
  while (room.monsters.get(m.id) && bops < 10) {
    time.t += HIT_MS;
    const b = m.body;
    room.receive(a, { t: 'm', s: [b.x - 1, b.y, b.z, 0, 0, 0] });
    room.receive(a, { t: 'bop', id: m.id });
    bops++;
  }
  assert.equal(bops, KINDS.spiky.hearts);
});

test('a King Punch bops from further off than a punch, only with a bare fist, knocking harder for the same heart', () => {
  const { room, time } = meadowRoom();
  const a = join(room);
  const s = join(room, 'Brave Otter', { look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap', weapon: 'sword' } });
  room.monsters.spawnAt = Infinity;
  const spawn = room.world.spawn;
  // A monster two and a half steps past the side of an arm's reach: too far
  // for a punch or a sword, near enough for a King Punch.
  const gap = ARM_REACH + 1 + BOP_SLACK + 0.3;
  assert.ok(gap + MONSTER_BODY.radius < KING_REACH + MONSTER_BODY.radius + BOP_SLACK);
  const x = spawn.x + 20;
  const m = room.monsters.add(room.world, x + gap + MONSTER_BODY.radius, 11, spawn.z);
  const bop = (who, king) => {
    time.t += HIT_MS;
    Object.assign(m.body, { x: x + gap + MONSTER_BODY.radius, y: 11, z: spawn.z, vx: 0, vy: 0, vz: 0 });
    room.receive(who, { t: 'm', s: [x, 11, spawn.z, 0, 0, 0] });
    room.receive(who, king ? { t: 'bop', id: m.id, king: true } : { t: 'bop', id: m.id });
  };
  bop(a, false);
  assert.equal(m.hearts, BLOB_HEARTS, 'out of a punch\'s reach');
  bop(s, true);
  assert.equal(m.hearts, BLOB_HEARTS, 'no King Punch with a toy weapon in hand');
  bop(a, true);
  assert.equal(m.hearts, BLOB_HEARTS - 1, 'a King Punch takes one heart, as a punch does');
  const kingPush = m.body.vx;
  // Right up close, a plain punch knocks it back less.
  time.t += HIT_MS;
  Object.assign(m.body, { x: x + 1.2, y: 11, z: spawn.z, vx: 0, vy: 0, vz: 0 });
  room.receive(a, { t: 'bop', id: m.id });
  assert.equal(m.hearts, BLOB_HEARTS - 2);
  assert.ok(kingPush > m.body.vx + 3, `knocked back harder: ${kingPush} against ${m.body.vx}`);
});
