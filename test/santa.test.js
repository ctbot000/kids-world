// Santa Claus (shared/santa.js): when he comes (December, and not in the way
// of a game), his flight, worked out the same on every machine (in from the
// sea, down onto his place, on his feet beside the sleigh, and away), where he
// lands (dry, level, clear ground near someone, on every kind of island; up in
// the air with none), what is in his presents, and on an island: everyone told,
// presents let down with coins for everyone, one a visit out of his hands to
// whoever is beside him, told to whoever comes in, and back in a few minutes;
// and the very special one, which everyone sees set down in the same place, near
// whoever it is for, with room for it there.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { TOYS } from '../public/js/shared/gashapon.js';
import { DONE_MS } from '../public/js/shared/hideseek.js';
import { XP_FOR } from '../public/js/shared/levels.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { Rng } from '../public/js/shared/rng.js';
import { AGAIN_MS, CHATS, DROP_COINS, DROP_LIFE_MS, DROPS, dropSpot, FIRST_MS, Flight, GIFT_COINS, giftToy, HIGH, hoverSpot, isGiftToy, landingSpot, LOOK_AGAIN_MS, packVisit, SANTA_REACH, SANTA_SAYS, santaSeason, SantaSim, specialSpot, STAY, TEAM, unpackVisit } from '../public/js/shared/santa.js';
import { STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { World } from '../public/js/shared/world.js';
import { generate, THEMES } from '../public/js/shared/worldgen.js';
import { DEER, placeFor, WHEN } from '../public/js/santa-special.js';
import { cleanPet, petYours } from '../public/js/shared/words.js';

// (Whatever month it is: he comes.)
beforeEach(() => (globalThis.kidsWorldSanta = true));
afterEach(() => delete globalThis.kidsWorldSanta);

const seeded = (seed = 1) => {
  const rng = new Rng(seed);
  return () => rng.next();
};

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  c.santa = (op) => c.inbox.filter((m) => m.t === 'santa' && m.op === op);
  return c;
}

function join(room, name = 'Happy Panda') {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'none' } });
  c.pid = c.last('welcome').you;
  return c;
}

// A flat meadow: grass at y 10 everywhere (standing at 11).
function meadow(W = 96) {
  const w = new World({ W, H: 32, D: W, sea: 4, theme: 'sunny', spawn: { x: 48.5, y: 11, z: 48.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) w.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  return w;
}

function meadowRoom(world = meadow()) {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: () => time.t, settings: { monsters: false } });
  room.world = world;
  room.hookWorld();
  room.critters.list.length = 0;
  const tick = (ms = 100) => {
    for (let t = 0; t < ms; t += 100) {
      time.t += 100;
      room.tick();
    }
  };
  return { room, time, tick };
}

const stand = (room, c, x, z, y = 11) => room.receive(c, { t: 'm', s: [x, y, z, 0, 0, 0] });

test('he comes all through December, and in no other month', () => {
  delete globalThis.kidsWorldSanta;
  const at = (month, day, hour = 12) => santaSeason(new Date(2026, month, day, hour).getTime());
  assert.ok(at(11, 1, 0) && at(11, 24) && at(11, 25) && at(11, 31, 23));
  for (let month = 0; month < 11; month++) assert.equal(at(month, 15), false, `month ${month + 1}`);
  assert.equal(at(10, 30, 23), false);
  // A test, or a script, has him come, or not, whenever it likes.
  globalThis.kidsWorldSanta = false;
  assert.equal(at(11, 25), false);
  globalThis.kidsWorldSanta = true;
  assert.equal(at(5, 25), true);
});

test('the toy in a present is one you do not have yet, until you have them all', () => {
  const have = {};
  const rand = seeded(3);
  for (let i = 0; i < TOYS.length; i++) {
    const toy = giftToy(have, rand);
    assert.ok(isGiftToy(toy.key));
    assert.equal(have[toy.key], undefined, 'a new one every time');
    have[toy.key] = 1;
  }
  assert.ok(isGiftToy(giftToy(have, rand).key), 'and then any of them');
  for (const odd of ['nothing', '', null, undefined, 7, 'constructor', '__proto__']) assert.equal(isGiftToy(odd), false, String(odd));
});

test('his flight: in from far over the sea, down onto his place, still there as he stands beside the sleigh, and away', () => {
  const w = meadow();
  for (let seed = 1; seed <= 12; seed++) {
    const v = { n: 1, ...landingSpot(w, { x: 48.5, y: 11, z: 48.5 }, seeded(seed)) };
    const f = new Flight(v);
    const start = f.place(0);
    assert.ok(Math.hypot(start.x - 48, start.z - 48) > 100, 'from far off');
    assert.ok(start.y > 11 + HIGH);
    assert.ok(f.lands > 15 && f.lands < 45, `there after ${f.lands.toFixed(1)} s`);
    // On his place, level, facing as he was told to, for as long as he stays.
    for (const age of [f.lands, f.lands + 30, f.leaves]) {
      const p = f.place(age);
      assert.ok(Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) < 1e-6, 'on the spot');
      assert.ok(Math.abs(p.pitch) < 1e-6 && Math.abs(Math.sin(p.yaw - f.yaw)) < 1e-6 && Math.cos(p.yaw - f.yaw) > 0.999);
    }
    assert.ok(Math.abs(f.leaves - f.lands - STAY) < 1e-9);
    // Smoothly, never faster than he goes: the sleigh, and each of the team, in
    // front of it all the way.
    for (const { ahead, side } of [{ ahead: 0, side: 0 }, ...TEAM]) {
      let was = f.place(0, ahead, side);
      for (let age = 0.1; age <= f.ends; age += 0.1) {
        const p = f.place(age, ahead, side);
        const d = Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z);
        assert.ok(d < 1.9, `${d.toFixed(2)} blocks in a tenth of a second at ${age.toFixed(1)} s, ${ahead} ahead`);
        assert.ok(p.y >= v.y - 1e-6, 'never under the ground');
        was = p;
      }
    }
    for (let age = 0; age < f.ends; age += 1) {
      const p = f.place(age);
      const lead = f.place(age, TEAM[0].ahead);
      assert.ok((lead.x - p.x) * Math.sin(p.yaw) + (lead.z - p.z) * Math.cos(p.yaw) > 4, 'Rudolph in front');
    }
    // Santa: in his seat, a hop down, on his feet, a hop back up, and off.
    assert.equal(f.santa(f.lands - 3).how, 'ride');
    assert.equal(f.santa(f.lands + 1.2).how, 'hop');
    const s = f.santa(f.lands + 5);
    assert.equal(s.how, 'stand');
    assert.ok(Math.abs(Math.hypot(s.x - v.x, s.z - v.z) - 2.25) < 0.1, 'beside the sleigh');
    assert.ok(f.standing(f.lands + 5) && !f.standing(f.lands) && !f.standing(f.leaves - 0.5));
    assert.equal(f.santa(f.leaves - 0.3).how, 'ride');
    const end = f.place(f.ends);
    assert.ok(Math.hypot(end.x - 48, end.z - 48) > 100, 'away over the sea');
    assert.deepEqual(['in', 'here', 'out', 'gone'].map((p, i) => f.phase([1, f.lands + 1, f.leaves + 1, f.ends + 1][i])), ['in', 'here', 'out', 'gone']);
  }
});

test('a visit goes over the wire as it is, and nonsense is no visit', () => {
  const v = { n: 3, ...landingSpot(meadow(), { x: 48.5, y: 11, z: 48.5 }, seeded(5)) };
  const back = unpackVisit(JSON.parse(JSON.stringify(packVisit(v))));
  assert.deepEqual(back, v);
  const [a, b] = [new Flight(v), new Flight(back)];
  for (const age of [0, 7.3, a.lands - 2, a.leaves + 6]) assert.deepEqual(a.place(age, 5, 0.5), b.place(age, 5, 0.5), 'the same flight on every machine');
  const row = packVisit(v);
  for (const bad of [null, {}, [], row.slice(1), [...row, 1], row.map(() => 'x'), row.map(() => NaN), row.with(4, 99), row.with(5, 2), row.with(1, 1e9), row.with(7, -5), row.with(7, 1e4)]) assert.equal(unpackVisit(bad), null, JSON.stringify(bad));
});

test('he finds clear, dry and level ground to land on near you, on every kind of island there is land on', () => {
  for (const { key } of THEMES) {
    if (key === 'grow') continue;
    let { world } = generate({ seed: 4242, theme: key, size: 'normal', name: 'x' });
    const { spawn } = world;
    const v = landingSpot(world, spawn, seeded(9), [spawn]);
    assert.ok(v, `somewhere on ${key}`);
    const d = Math.hypot(v.x - spawn.x, v.z - spawn.z);
    assert.ok(d > 3 && d < 32, `${key}: ${d.toFixed(0)} blocks off`);
    const f = new Flight({ n: 1, ...v });
    // Ground under his runners and his feet, and nothing in either.
    for (const [x, y, z] of [[v.x, v.y, v.z], [f.stand.x, v.sy, f.stand.z]]) {
      const [cx, cy, cz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
      assert.equal(B.SOLID[world.get(cx, cy - 1, cz)], 1, `${key}: on the ground`);
      assert.ok(B.SOLID[world.get(cx, cy, cz)] !== 1 && B.SOLID[world.get(cx, cy + 1, cz)] !== 1, `${key}: with room over it`);
      assert.ok(![B.WATER, B.LAVA].includes(world.get(cx, cy, cz)));
    }
    assert.ok(v.high >= v.y + HIGH, key);
    world = null;
  }
});

test('with nowhere to land he stops in the air over you, and his presents still come down', () => {
  // The open sea, all but the block you stand on.
  const w = new World({ W: 64, H: 32, D: 64, sea: 6, theme: 'grow', spawn: { x: 32.5, y: 8, z: 32.5 } });
  for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) for (let y = 0; y <= 6; y++) w.set(x, y, z, y < 2 ? B.SAND : B.WATER);
  w.set(32, 7, 32, B.GRASS);
  const who = { x: 32.5, y: 8, z: 32.5 };
  assert.equal(landingSpot(w, who, seeded(2), [who]), null);
  const v = { n: 1, ...hoverSpot(w, who, seeded(2)) };
  const f = new Flight(v);
  assert.ok(f.air && Math.hypot(v.x - who.x, v.z - who.z) < 1 && v.y > 11, 'over your head');
  assert.equal(f.santa(f.lands + 5).how, 'ride', 'he stays in his seat');
  assert.ok(!f.standing(f.lands + 5));
  assert.ok(f.leaves - f.lands < 30, 'not for long');
  const sim = new SantaSim(5);
  sim.due = 0;
  const where = new Map([[1, who]]);
  let now = 1000;
  assert.equal(sim.step(w, now, where)[0].op, 'visit');
  const drops = [];
  for (; sim.visit; now += 100) drops.push(...sim.step(w, now, where));
  assert.equal(drops.length, DROPS);
  for (const d of drops) assert.ok(Math.hypot(d.to.x - who.x, d.to.z - who.z) < 9, 'round about you');
});

test('a present let go of comes down on dry land if there is any near, on the water if not, and never in lava or off the island', () => {
  const w = meadow(32);
  const rand = seeded(4);
  assert.deepEqual(dropSpot(w, { x: 16, y: 28, z: 16 }, rand)?.y, 11);
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) w.set(x, 10, z, B.WATER);
  const wet = dropSpot(w, { x: 16, y: 28, z: 16 }, rand);
  assert.ok(wet && wet.y > 10 && wet.y <= 11, 'floating');
  for (let x = 14; x < 19; x++) for (let z = 14; z < 19; z++) w.set(x, 10, z, B.GRASS);
  for (let i = 0; i < 20; i++) assert.equal(dropSpot(w, { x: 16, y: 28, z: 16 }, rand).y, 11, 'the dry spot rather than the water');
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) w.set(x, 10, z, B.LAVA);
  assert.equal(dropSpot(w, { x: 16, y: 28, z: 16 }, rand), null);
  assert.equal(dropSpot(w, { x: -40, y: 28, z: 16 }, rand), null);
});

test('on an island: he sets off once someone has been there a little while, lets presents down for everyone, and hands one a visit to whoever comes up to him', () => {
  const { room, time, tick } = meadowRoom();
  tick(FIRST_MS * 2);
  assert.equal(room.santa.visit, null, 'nobody there to see');
  const a = join(room);
  const b = join(room, 'Merry Seal');
  stand(room, a, 48.5, 48.5);
  stand(room, b, 40.5, 40.5);
  assert.equal(a.last('welcome').santa, null);
  tick(FIRST_MS - 1000);
  assert.equal(a.santa('visit').length, 0);
  tick(1500);
  for (const c of [a, b]) assert.equal(c.santa('visit').length, 1, 'everyone is told');
  const v = unpackVisit(a.santa('visit')[0].v);
  const f = new Flight(v);
  assert.deepEqual(v, room.santa.visit.v);
  // The presents: as he goes over, each with a few coins for everyone.
  tick(f.lands * 1000);
  const drops = a.santa('drop');
  assert.equal(drops.length, DROPS);
  assert.deepEqual(b.santa('drop'), drops);
  for (const d of drops) {
    assert.equal(d.loot.length, 1);
    assert.ok(d.from.y > 11 + 5, 'from up in the sky');
  }
  for (const item of room.loot.list) {
    assert.equal(item.k, 'present');
    assert.ok(item.n >= DROP_COINS[0] && item.n <= DROP_COINS[1]);
    assert.deepEqual([...item.to].sort(), [a.pid, b.pid].sort());
  }
  const [present] = room.loot.list;
  stand(room, a, present.x, present.z);
  room.receive(a, { t: 'loot', ids: [present.id] });
  const took = b.last('took');
  assert.deepEqual([took.by, took.got.map((d) => d.id), [...took.got[0].to].sort()], [a.pid, [present.id], [a.pid, b.pid].sort()], 'whoever picks it up, everyone gets the coins in it');

  // His present: only from beside him.
  const toy = TOYS[4].key;
  room.receive(a, { t: 'santa', toy });
  assert.equal(a.santa('gift').length, 0, 'not from over there');
  tick(2000);
  stand(room, a, f.stand.x + 2, f.stand.z);
  for (const nonsense of [undefined, 'a real pony', 7, null]) room.receive(a, { t: 'santa', toy: nonsense });
  assert.equal(a.santa('gift').length, 0, 'nothing he does not have in his sack');
  room.receive(a, { t: 'santa', toy });
  for (const c of [a, b]) assert.deepEqual(c.santa('gift'), [{ t: 'santa', op: 'gift', pid: a.pid, toy }]);
  room.receive(a, { t: 'santa', toy });
  assert.equal(a.santa('gift').length, 1, 'one a visit');
  // Someone just come in sees him there, and gets theirs too.
  const late = join(room, 'Late Hen');
  const { santa } = late.last('welcome');
  assert.deepEqual(unpackVisit(santa.v), v);
  assert.ok(Math.abs(santa.age - room.santa.age(time.t)) < 0.01);
  assert.deepEqual(santa.given, [a.pid]);
  stand(room, late, f.stand.x, f.stand.z + SANTA_REACH);
  room.receive(late, { t: 'santa', toy });
  assert.equal(late.santa('gift').length, 1);
  // The ones nobody found fly to everyone by themselves in the end.
  tick(DROP_LIFE_MS);
  assert.equal(room.loot.list.length, 0);

  // Off he goes, and comes again a few minutes later, with new presents.
  tick((f.ends + 1) * 1000 - DROP_LIFE_MS);
  assert.equal(room.santa.visit, null);
  room.receive(b, { t: 'santa', toy });
  assert.equal(b.santa('gift').length, 2, 'too late');
  tick(AGAIN_MS[0] - 60_000);
  assert.equal(a.santa('visit').length, 1);
  tick(AGAIN_MS[1] - AGAIN_MS[0] + 61_000);
  assert.equal(a.santa('visit').length, 2);
  const next = room.santa.visit;
  assert.equal(next.v.n, v.n + 1);
  next.at -= (next.flight.lands + 5) * 1000;
  stand(room, a, next.flight.stand.x, next.flight.stand.z + 1);
  room.receive(a, { t: 'santa', toy });
  assert.equal(a.santa('gift').length, 3);
});

test('the very special present: everyone hears where it is set down, beside whoever it is for; from a page that says nothing, or nonsense, of that it is an ordinary one', () => {
  const at = { x: 40, y: 11, z: 40 };
  assert.deepEqual(specialSpot([41.2345, 11, 39.001], at), [41.23, 11, 39]);
  for (const nonsense of [undefined, null, true, 'here', { x: 41, y: 11, z: 39 }, [41, 11], [41, 11, 39, 0], [41, '11', 39], [Number.NaN, 11, 39], [60, 11, 40], [41, 30, 40]]) assert.equal(specialSpot(nonsense, at), null, JSON.stringify(nonsense));

  const { room, tick } = meadowRoom();
  const a = join(room);
  const b = join(room, 'Merry Seal');
  const c = join(room, 'Late Hen');
  stand(room, a, 48.5, 48.5);
  tick(FIRST_MS + 500);
  const f = room.santa.visit.flight;
  tick((f.lands + 2) * 1000);
  const { x, z } = f.stand;
  for (const p of [a, b, c]) stand(room, p, x + 1.5, z);
  const toy = TOYS[4].key;
  room.receive(a, { t: 'santa', toy, special: [x + 1.5, 11, z + 1.4567] });
  room.receive(b, { t: 'santa', toy, special: [x + 40, 11, z] });
  room.receive(c, { t: 'santa', toy });
  const gifts = [
    { t: 'santa', op: 'gift', pid: a.pid, toy, special: [+(x + 1.5).toFixed(2), 11, +(z + 1.4567).toFixed(2)] },
    { t: 'santa', op: 'gift', pid: b.pid, toy },
    { t: 'santa', op: 'gift', pid: c.pid, toy },
  ];
  for (const p of [a, b, c]) assert.deepEqual(p.santa('gift'), gifts);
});

// A page's view of him standing in a meadow beside you, to pick a place for the
// box: only what santa-special.js placeFor looks at. His sleigh and its team
// stand along x, 3 to the north of you; the camera looks that way.
function viewOf(world, { yaw = 0, about = [] } = {}) {
  const me = { x: 48.5, y: 11, z: 48.5 };
  const stand = { x: 48.5, y: 11, z: 46.3 };
  return {
    g: { me: { body: me }, world, standing: () => about },
    renderer: {
      view: { yaw },
      groundUnder(x, y, z) {
        for (let j = Math.floor(y); j >= 0; j--) if (world.get(Math.floor(x), j, Math.floor(z)) !== B.AIR) return j + 1;
        return null;
      },
    },
    visit: { flight: { stand } },
    byTeam: (_, z) => Math.abs(z - 44.8),
    me,
    stand,
  };
}

test('the very special present is set down near you, in front of the camera, on level ground, clear of him, his sleigh, a car, a wall and a hole', () => {
  const check = (view, what) => {
    const [x, y, z] = placeFor(view);
    const off = Math.hypot(x - view.me.x, z - view.me.z);
    assert.ok(off > 1.4 && off < 2.1, `${what}: beside you, not on you (${off.toFixed(2)})`);
    assert.equal(y, 11, `${what}: on the ground`);
    assert.ok(Math.hypot(x - view.stand.x, z - view.stand.z) > 1.1 && view.byTeam(x, z) > 1.1, `${what}: not on him or his sleigh`);
    for (const o of view.g.standing()) assert.ok(Math.hypot(x - o.x, z - o.z) > o.radius + 0.4, `${what}: not on ${o.key}`);
    for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
      const [cx, cz] = [Math.floor(x + dx), Math.floor(z + dz)];
      assert.ok(view.g.world.get(cx, 11, cz) === B.AIR && view.g.world.get(cx, 10, cz) !== B.AIR, `${what}: room for it, and ground under it all`);
    }
    return Math.atan2(x - view.me.x, z - view.me.z);
  };
  // Looking north, past him: it is to one side of the way you look, not behind you.
  const way = check(viewOf(meadow()), 'a meadow');
  assert.ok(Math.abs(Math.abs(way) - Math.PI) < 1.3, `in view (${way.toFixed(2)})`);
  // A car, and a friend, where it would have gone.
  const free = placeFor(viewOf(meadow()));
  const parked = [{ x: free[0], y: 11, z: free[2], radius: 0.9, height: 1.2, key: 'the car' }];
  check(viewOf(meadow(), { about: parked }), 'a car there');
  check(viewOf(meadow(), { about: [...parked, { x: 97 - free[0], y: 11, z: free[2], radius: 0.3, height: 1.5, key: 'a friend' }] }), 'a friend on the other side');
  // A wall on one side of you, and a pit on the other.
  const world = meadow();
  for (let z = 40; z < 56; z++) {
    for (let y = 11; y < 15; y++) world.set(50, y, z, B.STONE);
    for (let y = 5; y <= 10; y++) for (const x of [46, 45]) world.set(x, y, z, B.AIR);
  }
  check(viewOf(world), 'between a wall and a pit');
  // Nowhere at all to put it: right where you are, and never a crash.
  const pillar = meadow();
  for (let x = 40; x < 58; x++) for (let z = 40; z < 58; z++) if (x !== 48 || z !== 48) for (let y = 1; y <= 10; y++) pillar.set(x, y, z, B.AIR);
  assert.deepEqual(placeFor(viewOf(pillar)), [48.5, 11, 48.5]);
});

test('what comes out of it is a baby reindeer, which nobody can pick before it was given to them', () => {
  assert.deepEqual(cleanPet({ ...DEER, name: 'Nutmeg' }), { kind: 'reindeer', coat: DEER.coat, name: 'Nutmeg' });
  assert.ok(!petYours('reindeer', {}) && !petYours('reindeer', { reindeer: 0 }) && petYours('reindeer', { reindeer: 1 }));
  assert.ok(STAT_KEYS.includes('reindeer'));
  // One thing after another, all while he is still there.
  const times = [WHEN.lands, WHEN.stirs, ...WHEN.shakes, ...WHEN.hops, ...WHEN.peeks, ...WHEN.wild, WHEN.bursts, WHEN.rounds, WHEN.done];
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.ok(WHEN.done < STAY / 2);
});

test('he keeps out of the way of a race, hide and seek and the monsters, out of the shared isle, and at home out of season', () => {
  const { room, tick } = meadowRoom();
  const a = join(room);
  const b = join(room, 'Merry Seal');
  stand(room, a, 48.5, 48.5);
  stand(room, b, 8.5, 8.5);
  room.receive(a, { t: 'hideseek', op: 'start' });
  assert.ok(room.hideseek.round);
  tick(FIRST_MS + 5000);
  assert.ok(room.hideseek.round && !room.santa.visit, 'not in the middle of a round');
  room.receive(a, { t: 'hideseek', op: 'stop' });
  tick(DONE_MS + LOOK_AGAIN_MS + 1000);
  assert.ok(room.santa.visit, 'but soon after');

  assert.equal(new Room({ shared: true, stage: 1, code: '234567', now: () => 1_000_000 }).santa, null, 'never on Adventure Isle');

  globalThis.kidsWorldSanta = false;
  const summer = meadowRoom();
  const c = join(summer.room);
  summer.tick(FIRST_MS * 3);
  assert.equal(summer.room.santa.visit, null);
  assert.equal(c.santa('visit').length, 0);
});

test('an island that grows under him takes him along', () => {
  const sim = new SantaSim(3);
  sim.due = 0;
  const w = meadow();
  sim.step(w, 1000, new Map([[1, { x: 48.5, y: 11, z: 48.5 }]]));
  const { v, flight } = sim.visit;
  const was = flight.place(12);
  sim.shift(16, 8);
  assert.deepEqual([sim.visit.v.x, sim.visit.v.z, sim.visit.v.y], [v.x + 16, v.z + 8, v.y]);
  const now = sim.visit.flight.place(12);
  assert.ok(Math.hypot(now.x - was.x - 16, now.z - was.z - 8) < 1e-6);
});

test('he has something to say for every part of his visit, and his presents count', () => {
  for (const key of ['hello', 'landed', 'hover', 'gift', 'gift2', 'special', 'moving', 'surprise', 'deer', 'bye', ...CHATS]) assert.ok(SANTA_SAYS[key], key);
  assert.ok(CHATS.length >= 3);
  assert.ok(GIFT_COINS > 0 && STAT_KEYS.includes('santa') && XP_FOR.santa.xp > 0);
  const [first, nice] = ['merry-christmas', 'nice-list'].map((k) => STICKERS.find((s) => s.key === k));
  assert.ok(!first.test({ santa: 0 }) && first.test({ santa: 1 }) && !nice.test({ santa: 9 }) && nice.test({ santa: 10 }));
});
