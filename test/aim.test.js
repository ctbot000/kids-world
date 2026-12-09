// Flying monsters and the weapons you aim yourself: a Sky Bat circling high
// over whoever it is after, out of reach of every bop, dropping berries on a
// warning ring; and the Pebble Slingshot and the Star Cannon, whose shots go
// where they are aimed, take a moment to get there and drop as they fly
// (shared/aim.js), so a circling bat is hit by leading it, not by pointing at it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { fairShot, flyShot, makeShot, SHOT_RADIUS } from '../public/js/shared/aim.js';
import { BAT, bopGap, ARM_REACH, BOP_SLACK, HIT_MS, KINDS, MONSTER_KINDS, MonsterSim, unpackMonster } from '../public/js/shared/monsters.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { isAimed, WEAPONS, weaponOf } from '../public/js/shared/shop.js';
import { cleanLook } from '../public/js/shared/words.js';
import { World } from '../public/js/shared/world.js';

const W = 96;
function flat() {
  const w = new World({ W, H: 32, D: W, sea: 4, theme: 'flat', spawn: { x: W / 2 + 0.5, y: 11, z: W / 2 + 0.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) w.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  return w;
}

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.all = (t, kind) => c.inbox.filter((m) => m.t === t && (!kind || m.kind === kind));
  return c;
}

// A flat meadow with monsters on (none coming out by themselves), and a player
// well away from the safe start with weapon in hand, and a friend.
function meadow(weapon = 'slingshot') {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: () => time.t, settings: { monsters: true } });
  const w = flat();
  room.world = w;
  room.hookWorld();
  room.critters.list.length = 0;
  room.monsters.spawnAt = Infinity;
  // Never critical, so every hit is just as hard.
  room.critRng = { next: () => 0.999 };
  const join = (name, look = {}) => {
    const c = conn();
    room.attach(c);
    room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'none', ...look } });
    return c;
  };
  const a = join('Happy Panda', weapon ? { weapon } : {});
  const b = join('Brave Otter');
  const at = { x: w.spawn.x + 20, y: 11, z: w.spawn.z };
  room.receive(a, { t: 'm', s: [at.x, at.y, at.z, 0, 0, 0] });
  room.receive(b, { t: 'm', s: [at.x - 30, at.y, at.z, 0, 0, 0] });
  const bat = (dx = 0, dz = 6, up = 5.5) => {
    const m = room.monsters.add(w, at.x + dx, at.y + up, at.z + dz, { kind: 'skybat' });
    Object.assign(m.body, { vx: 0, vy: 0, vz: 0 });
    return m;
  };
  const pid = a.all('welcome')[0].you;
  return { room, time, w, a, b, at, bat, pid };
}

// A shot as the island takes it: of swing n, hitting m where it is now.
const shoot = (room, c, m, n) => {
  room.receive(c, { t: 'swing', n });
  room.receive(c, { t: 'shot', id: m.id, n, x: m.body.x, y: m.body.y + 0.3, z: m.body.z });
};

test('the aimed weapons are in the shop, fire where you aim them, and bop nothing by themselves', () => {
  const aimed = WEAPONS.filter(isAimed).map((w) => w.key);
  assert.deepEqual(aimed, ['slingshot', 'starcannon']);
  const sling = weaponOf('slingshot');
  const star = weaponOf('starcannon');
  // The dearer one is quicker, flatter, further and harder.
  assert.ok(star.aim.speed > sling.aim.speed && star.aim.drop < sling.aim.drop && star.aim.range > sling.aim.range && star.power > sling.power);
  // Two pebbles pop a Sky Bat, one star does.
  assert.equal(Math.ceil(KINDS.skybat.hearts / sling.power), 2);
  assert.equal(Math.ceil(KINDS.skybat.hearts / star.power), 1);
  for (const w of [sling, star]) {
    assert.equal(w.reach, 0);
    assert.ok(w.uses > 0 && w.does.includes('Aim it yourself'));
    assert.equal(cleanLook({ animal: 'cat', fur: 'orange', shirt: 3, hat: 'none', weapon: w.key }).weapon, w.key, 'friends see it in hand');
  }
});

test('a shot flies along its line, drops as it goes, and stops on the first monster or wall it meets', () => {
  const w = flat();
  const aim = { speed: 20, drop: 8, range: 30 };
  // Level, nothing in the way: it drops, and is gone at its range.
  const free = makeShot({ x: 10.5, y: 20, z: 10.5 }, { x: 0, y: 0, z: 1 }, aim);
  let met = null;
  for (let i = 0; i < 200 && !met; i++) met = flyShot(free, 1 / 60, w, []);
  assert.ok(met.gone, 'flown as far as it goes');
  assert.ok(free.y < 20 - 5, `dropped as it flew: ${free.y.toFixed(2)}`);
  // Down at the ground: it hits it.
  const down = makeShot({ x: 10.5, y: 14, z: 10.5 }, { x: 0, y: -1, z: 1 }, aim);
  for (met = null; !met; ) met = flyShot(down, 1 / 60, w, []);
  assert.ok(met.wall && met.y < 11.05);
  // A monster in the way is hit, even quick and in one long step: never skipped through.
  const body = { id: 7, x: 10.5, y: 19.5, z: 18, radius: 0.3, height: 0.7 };
  const quick = makeShot({ x: 10.5, y: 20, z: 10.5 }, { x: 0, y: 0, z: 1 }, { speed: 60, drop: 0, range: 40 });
  met = flyShot(quick, 0.5, w, [body]);
  assert.equal(met?.hit, body);
  assert.ok(Math.abs(met.z - 18) <= body.radius + SHOT_RADIUS + 0.21);
  // A little off to the side, it misses.
  const off = makeShot({ x: 11.5, y: 20, z: 10.5 }, { x: 0, y: 0, z: 1 }, { speed: 60, drop: 0, range: 20 });
  for (met = null; !met; ) met = flyShot(off, 1 / 60, w, [body]);
  assert.ok(met.gone);
});

test('a Sky Bat flies high over whoever it is after, round and round them, out of reach of every bop', () => {
  const { room, time, at, a, bat } = meadow('lavablade');
  assert.equal(MONSTER_KINDS.indexOf('skybat'), MONSTER_KINDS.indexOf('gloomwing') + 1, 'new kinds go on the end: the wire sends the index');
  const m = bat(0, 6, 1);
  const seen = [];
  for (let i = 0; i < 160; i++) {
    time.t += 50;
    room.tick();
    seen.push({ x: m.body.x, y: m.body.y, z: m.body.z, state: m.state });
  }
  const later = seen.slice(60);
  // Up high, well over a jump's reach, and round them.
  for (const s of later) assert.ok(s.y - at.y > 4.5 && s.y - at.y < 6.5, `height ${(s.y - at.y).toFixed(2)}`);
  const ring = later.map((s) => Math.hypot(s.x - at.x, s.z - at.z));
  assert.ok(Math.min(...ring) > BAT.ring - 2.5 && Math.max(...ring) < BAT.ring + 2.5, `ring ${Math.min(...ring).toFixed(1)}–${Math.max(...ring).toFixed(1)}`);
  const angles = later.map((s) => Math.atan2(s.x - at.x, s.z - at.z));
  let turned = 0;
  for (let i = 1; i < angles.length; i++) turned += Math.abs(Math.atan2(Math.sin(angles[i] - angles[i - 1]), Math.cos(angles[i] - angles[i - 1])));
  assert.ok(turned > 1.2, `it circles: ${turned.toFixed(2)} radians`);
  // Nothing bops it from the ground, with the furthest-reaching bop there is.
  assert.equal(bopGap({ x: at.x, y: at.y + 1.2, z: at.z }, m.body, ARM_REACH + 6.3 + BOP_SLACK), null, 'even jumping, with a Rainbow Ray');
  const hearts = m.hearts;
  room.receive(a, { t: 'swing', n: 1 });
  room.receive(a, { t: 'bop', id: m.id, n: 1 });
  assert.equal(m.hearts, hearts, 'the Lava Blade in hand bops nothing up there');
  // And on the wire, as itself.
  const row = unpackMonster(room.monsters.pack().find((r) => r[0] === m.id));
  assert.deepEqual([row.kind, row.hearts, row.max], ['skybat', 3, 3]);
});

test('it stops still to drop a berry on a red ring where you stand: stay, and it splats you; step out, and it misses', () => {
  const { room, time, at, a, b, bat, pid } = meadow();
  const m = bat();
  const wait = (ms) => {
    for (let t = 0; t < ms; t += 50) {
      time.t += 50;
      room.tick();
    }
  };
  // The first comes a while after it is after you, still in the air first.
  let stills = 0;
  for (let t = 0; t < BAT.first + 2000 && !b.all('mfx', 'hurl').length; t += 50) {
    time.t += 50;
    room.tick();
    if (m.state === 'hurl') stills++;
  }
  const [drop] = b.all('mfx', 'hurl');
  assert.ok(drop, 'a berry dropped');
  assert.equal(drop.id, m.id);
  assert.equal(drop.what, 'berry');
  assert.deepEqual([drop.to[0][0], drop.to[0][2]], [+at.x.toFixed(2), +at.z.toFixed(2)], 'where they stood');
  assert.equal(drop.r, BAT.reach);
  assert.ok(stills * 50 >= BAT.hold - 100, `hanging still a while first: ${stills * 50} ms`);
  // Stay put: it lands on you.
  wait(BAT.fall + 100);
  const [hit] = b.all('bump').filter((u) => u.pid === pid);
  assert.ok(hit, 'splat');
  assert.equal(hit.hurl, 'berry');
  // The next: out of the ring before it lands, and it misses.
  b.inbox.length = 0;
  for (let t = 0; t < 8000 && !b.all('mfx', 'hurl').length; t += 50) {
    time.t += 50;
    room.tick();
  }
  const [next] = b.all('mfx', 'hurl');
  assert.ok(next, 'another comes');
  const [x, , z] = next.to[0];
  room.receive(a, { t: 'm', s: [x + BAT.reach + 1, at.y, z, 0, 0, 0] });
  wait(BAT.fall + 100);
  assert.equal(b.all('bump').filter((u) => u.pid === pid).length, 0, 'missed');
});

test('a pebble that hits is a blow of the shooter’s: two pop a Sky Bat, and everyone sees it', () => {
  const { room, time, a, b, bat, pid } = meadow('slingshot');
  const m = bat(3, 8);
  b.inbox.length = 0;
  shoot(room, a, m, 1);
  assert.equal(m.hearts, 1);
  assert.deepEqual(b.all('mhit'), [{ t: 'mhit', id: m.id, by: pid, hearts: 1 }]);
  time.t += HIT_MS;
  shoot(room, a, m, 2);
  assert.equal(room.monsters.get(m.id), null, 'popped');
  assert.equal(b.all('pop')[0].id, m.id);
  // The Star Cannon pops one at once, and on the ground a blob too.
  const star = meadow('starcannon');
  const n = star.bat(-4, 10);
  shoot(star.room, star.a, n, 1);
  assert.equal(star.room.monsters.get(n.id), null);
});

test('the island takes a shot only of a swing, once, near where it says, within range, with an aimed weapon in hand', () => {
  const { room, time, a, w, at, bat } = meadow('slingshot');
  const m = bat(3, 8);
  const tries = (msg) => {
    time.t += HIT_MS;
    room.receive(a, { t: 'shot', id: m.id, x: m.body.x, y: m.body.y + 0.3, z: m.body.z, ...msg });
    return 3 - m.hearts;
  };
  assert.equal(tries({ n: 1 }), 0, 'of no swing it heard');
  room.receive(a, { t: 'swing', n: 1 });
  assert.equal(tries({ n: 1, x: m.body.x + 5 }), 0, 'nowhere near it');
  assert.equal(tries({ n: 1, y: m.body.y - 6 }), 0, 'far under it');
  assert.equal(tries({ n: 1 }), 2, 'just right');
  assert.equal(tries({ n: 1 }), 2, 'and the same shot only once');
  // Further off than it shoots.
  const far = room.monsters.add(w, at.x + weaponOf('slingshot').aim.range + 5, at.y + 5.5, at.z, { kind: 'skybat' });
  room.receive(a, { t: 'swing', n: 2 });
  time.t += HIT_MS;
  room.receive(a, { t: 'shot', id: far.id, n: 2, x: far.body.x, y: far.body.y + 0.3, z: far.body.z });
  assert.equal(far.hearts, 3, 'out of range');
  // And with a weapon you do not aim, no shot at all.
  const sword = meadow('sword');
  const k = sword.bat(3, 8);
  shoot(sword.room, sword.a, k, 1);
  assert.equal(k.hearts, 3);
  assert.equal(fairShot(weaponOf('sword'), at, k.body, k.body), false);
});

test('friends see a shot fly from the shooter’s hand, never quicker than it shoots', () => {
  const { room, a, b, at, pid } = meadow('starcannon');
  b.inbox.length = 0;
  room.receive(a, { t: 'fling', f: [at.x, at.y + 1.2, at.z], v: [0, 0, 400] });
  const [fx] = b.all('fx', 'fling');
  assert.deepEqual([fx.pid, fx.w, fx.v[2]], [pid, 'starcannon', weaponOf('starcannon').aim.speed]);
  assert.equal(a.all('fx', 'fling').length, 0, 'the shooter has their own');
  room.receive(a, { t: 'fling', f: [at.x + 10, at.y, at.z], v: [0, 0, 10] });
  room.receive(a, { t: 'fling', f: [at.x, at.y, at.z], v: [0, 0, 'x'] });
  assert.equal(b.all('fx', 'fling').length, 1, 'not from far off, nor nonsense');
  const bare = meadow(null);
  bare.room.receive(bare.a, { t: 'fling', f: [bare.at.x, bare.at.y + 1, bare.at.z], v: [0, 0, 10] });
  assert.equal(bare.b.all('fx', 'fling').length, 0, 'nor with nothing aimed in hand');
});

// A shooter in the middle of a Sky Bat's ring, firing a pebble at it every
// half a second, as the bat flies round them: aimed straight at it, or ahead
// of it by how far it goes while the pebble gets there (and a little high,
// for the drop). The aim is what hits it.
test('a circling Sky Bat is hit by leading it, not by aiming straight at where it is', () => {
  const aim = weaponOf('slingshot').aim;
  const eye = { x: 48, y: 12.5, z: 48 };
  const high = 5.5 - 1.5;
  const speed = KINDS.skybat.move.run * BAT.spin;
  const omega = speed / BAT.ring;
  const batAt = (t) => ({ x: eye.x + Math.sin(omega * t) * BAT.ring, y: eye.y + high - 0.35, z: eye.z + Math.cos(omega * t) * BAT.ring });
  const fire = (lead) => {
    let hits = 0;
    for (let k = 0; k < 20; k++) {
      const t0 = k * 0.5;
      // How long the pebble takes, about: straight there at its speed.
      const fly = lead ? Math.hypot(BAT.ring, high) / aim.speed : 0;
      const p = batAt(t0 + fly);
      const dy = p.y - eye.y + (lead ? 0.5 * aim.drop * fly * fly : 0);
      const shot = makeShot(eye, { x: p.x - eye.x, y: dy, z: p.z - eye.z }, aim);
      for (let t = t0, met = null; !met; t += 1 / 60) {
        const b = batAt(t);
        met = flyShot(shot, 1 / 60, null, [{ id: 1, x: b.x, y: b.y - 0.35 + 0.35, z: b.z, radius: 0.6, height: 0.7 }]);
        if (met?.hit) hits++;
      }
    }
    return hits / 20;
  };
  const straight = fire(false);
  const led = fire(true);
  assert.ok(led >= 0.9, `led: ${led}`);
  assert.ok(straight <= 0.3, `straight at it: ${straight}`);
  // And a player can keep the cross-hairs on it: it goes round them slower
  // than they can turn to follow (renderer orbit, about 3 radians a second).
  assert.ok(omega < 1, `it goes round at ${omega.toFixed(2)} radians a second`);
});
