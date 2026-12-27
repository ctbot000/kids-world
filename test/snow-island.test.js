// Real Snow Islands: where it never stops snowing, with a hill to sled down,
// a frozen lake, pine woods, a cabin with its lamps lit, and snow to make
// anything out of (snowland.js, snow/). What the land is like, that the
// weather stays, and that what one player makes of the snow is there for the
// others, and for everyone after a save.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { CRITTER_INFO } from '../public/js/shared/critters.js';
import { nextWeather } from '../public/js/shared/env.js';
import { MAX_TEXT } from '../public/js/shared/keeper.js';
import { LAND } from '../public/js/shared/realland.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { MID } from '../public/js/shared/snow/field.js';
import { BITS, HOLD, isSnowland, PULL, PUT, ROLL, Snow, U } from '../public/js/shared/snow/index.js';
import { DIG, HEAP, LUMP, SCRAPE } from '../public/js/shared/snow/strokes.js';
import { shapeSnow } from '../public/js/shared/snowland.js';
import { STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { randomIslandName } from '../public/js/shared/words.js';
import { lifelike, World } from '../public/js/shared/world.js';
import { generate, THEMES } from '../public/js/shared/worldgen.js';

const make = (seed, size = 'small') => generate({ seed, theme: 'realsnow', size });
const some = [make(1), make(2), make(3), make(4, 'normal'), make(5, 'big')].map((made) => ({ ...made, land: shapeSnow({ W: made.world.W, D: made.world.D, sea: made.world.sea, seed: made.world.seed }) }));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------------------------------------------------------------- the land

test('a Real Snow Island is a kind of island, drawn as the real thing, one and the same after a save', () => {
  assert.ok(THEMES.some((t) => t.key === 'realsnow' && t.name === 'Real Snow Island'));
  assert.equal(new Set(THEMES.map((t) => t.icon)).size, THEMES.length, 'with a picture of its own');
  assert.equal(lifelike('realsnow'), true);
  const { world } = some[0];
  assert.ok(isSnowland(world));
  const kept = World.decode(JSON.parse(JSON.stringify(world.meta())), world.encode());
  assert.equal(kept.theme, 'realsnow');
  assert.deepEqual(kept.blocks, world.blocks);
  for (let i = 0; i < 20; i++) assert.match(randomIslandName('realsnow', Math.random), /^\S+ \S+$/);
  assert.ok(!isSnowland(generate({ seed: 1, theme: 'snowy' }).world), 'the toy one is as it was');
});

test('the same seed makes the same one, snow and all, another a different one', () => {
  const again = make(2);
  assert.ok(Buffer.from(again.world.blocks.buffer).equals(Buffer.from(some[1].world.blocks.buffer)));
  assert.deepEqual(again.snow, some[1].snow);
  assert.ok(!Buffer.from(some[0].world.blocks.buffer).equals(Buffer.from(some[1].world.blocks.buffer)));
});

test('there are stickers for what is made of its snow', () => {
  const kinds = { snowmen: ['snowman-builder', 1], angels: ['snow-angel', 1], igloos: ['igloo-builder', 1], snowballs: ['snowball-fight', 25], snowwork: ['snow-sculptor', 200] };
  for (const [stat, [key, n]] of Object.entries(kinds)) {
    assert.ok(STAT_KEYS.includes(stat), stat);
    const sticker = STICKERS.find((q) => q.key === key);
    assert.ok(!sticker.test({ ...Object.fromEntries(Object.keys(kinds).map((k) => [k, 1e4])), [stat]: n - 1 }), key);
    assert.ok(sticker.test({ [stat]: n }), key);
  }
});

test('it never stops snowing, by day or by night', () => {
  for (const now of ['snow', 'clear', 'rain']) for (let i = 0; i < 20; i++) assert.equal(nextWeather(now, 'realsnow', Math.random).weather, 'snow');
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'realsnow', seed: 1, now: () => time.t });
  for (let i = 0; i < 3000; i++) {
    time.t += 1000;
    room.tick();
    assert.equal(room.env.weather, 'snow');
  }
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  save.env.weather = 'clear';
  assert.equal(new Room({ code: '123456', save, now: () => time.t }).env.weather, 'snow', 'nor by a save that says so');
});

test('everyone arrives on level ground, with room to stand, facing the field and its snowman', () => {
  for (const { world, snow, land } of some) {
    const { x, y, z, yaw } = world.spawn;
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    assert.equal(world.get(cx, y - 1, cz), B.SNOW);
    for (let k = 0; k < 4; k++) assert.equal(world.get(cx, y + k, cz), B.AIR);
    const [fx, fz] = land.lay.at(land.field.u, land.field.v);
    assert.ok(Math.sin(yaw) * (fx - x) + Math.cos(yaw) * (fz - z) > 0, 'the field is ahead');
    const s = new Snow(world, { wild: snow });
    for (let k = 0; k < 3; k += 0.25) assert.ok(s.field.sample(x, y + k, z) <= MID, 'and no drift there');
    // A snowman, with a carrot in his face, and it stays there.
    const things = [...s.bits.values()].map((b) => BITS[b.kind].key);
    for (const what of ['carrot', 'coal', 'stick', 'scarf', 'tophat']) assert.ok(things.includes(what), what);
    const him = [...s.bits.values()].find((b) => BITS[b.kind].key === 'carrot');
    const d = Math.hypot(him.x - x, him.z - z);
    assert.ok(d > 4 && d < 20, `he is ${d.toFixed(0)} blocks off`);
    assert.ok(Math.sin(yaw) * (him.x - x) + Math.cos(yaw) * (him.z - z) > 0.5 * d, 'in sight');
    assert.deepEqual(s.field.full, false);
  }
});

test('it has a hill to sled down onto the field, with nothing in the way', () => {
  for (const { world, land, critters } of some) {
    const { lay, hill, field } = land;
    const top = (u, v) => world.top(...lay.cell(Math.floor(u), Math.floor(v)));
    const high = top(hill.u, hill.v);
    assert.ok(high - top(field.u, field.v) >= 9, `${high - top(field.u, field.v)} blocks high`);
    let last = high;
    for (let v = hill.v; v < field.v - 8; v++) {
      const y = top(hill.u, v);
      assert.ok(y - last <= 1, 'down, or as good as');
      assert.ok(last - y <= 2, 'and no cliff');
      last = y;
      const [x, z] = lay.cell(Math.floor(hill.u), Math.floor(v));
      for (let k = 1; k < 4; k++) assert.equal(world.get(x, y + k, z), B.AIR);
    }
    const sleds = critters.filter((c) => c.type === 'sled');
    assert.ok(sleds.length >= 2, `${sleds.length} sleds`);
    assert.ok(sleds.some((s) => s.y > high - 5), 'one of them up there');
  }
});

test('its lake is frozen over, and holds its water in', () => {
  for (const { world: w, land } of some) {
    let ice = 0;
    let loose = 0;
    for (let x = 1; x < w.W - 1; x++) {
      for (let z = 1; z < w.D - 1; z++) {
        if (land.ice[x * w.D + z] === 1) {
          ice++;
          assert.equal(w.get(x, w.sea + 3, z), B.ICE);
        }
        for (let y = w.sea + 1; y < w.sea + 8; y++) if (w.get(x, y, z) === B.WATER && SIDES.some(([a, b]) => w.get(x + a, y, z + b) === B.AIR)) loose++;
      }
    }
    assert.ok(ice > 150, `${ice} blocks of ice`);
    assert.equal(loose, 0);
  }
});

test('there is a cabin with its lamps lit, woods of pines, and the animals of the cold', () => {
  for (const { world: w, land, critters } of some) {
    const count = new Map();
    for (const id of w.blocks) count.set(id, (count.get(id) ?? 0) + 1);
    const has = (id) => count.get(id) ?? 0;
    assert.ok(has(B.WILD_PINE) > 40, `${has(B.WILD_PINE)} pines`);
    assert.equal(has(B.WILD_OAK) + has(B.WILD_BIRCH), 0, 'nothing with leaves on');
    assert.ok(has(B.LAMP) >= 3 && has(B.GLASS) >= 4 && [0, 1, 2, 3].some((turn) => has(B.BED + turn)));
    assert.ok(has(B.PLANKS) > 60);
    assert.equal(has(B.GRASS), 0);
    const kinds = new Set(critters.map((c) => c.type));
    for (const what of ['penguin', 'seal', 'reindeer', 'polarbear', 'sled']) assert.ok(kinds.has(what), what);
    for (const c of critters) assert.ok(CRITTER_INFO[c.type]);
    // Land enough to play on, and the sea all round it.
    let dry = 0;
    for (const what of land.kind) if (what !== LAND.sea) dry++;
    assert.ok(dry > w.W * w.D * 0.3, 'a big enough island');
    for (let i = 0; i < w.W; i++) for (const [x, z] of [[i, 0], [i, w.D - 1], [0, i], [w.W - 1, i]]) assert.ok(w.top(x, z) <= w.sea);
  }
});

// ---------------------------------------------------------------- together

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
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
function island(seed = 1) {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'realsnow', seed, now: () => time.t });
  const wait = (ms) => {
    for (let t = 0; t < ms; t += 100) {
      time.t += 100;
      room.tick();
    }
  };
  return { room, time, wait };
}
const pageOf = (c) => {
  const m = c.last('welcome');
  const world = World.decode(m.meta, m.blocks);
  return Snow.load(world, JSON.parse(JSON.stringify(m.snow)));
};
// Does what was sent to a page, as the page does.
const hear = (snow, c, from = 0) => {
  for (const m of c.inbox.slice(from)) {
    if (m.t !== 'snow') continue;
    for (const act of m.acts ?? []) snow.apply(act);
    if (m.bricks) snow.setBricks(m.bricks);
  }
};
const same = (a, b) => {
  assert.equal(a.field.bricks.size, b.field.bricks.size);
  for (const [key, x] of a.field.bricks) {
    const y = b.field.bricks.get(key);
    assert.ok(y && Buffer.from(x.d).equals(Buffer.from(y.d)), 'the same snow');
    if (x.c?.some(Boolean)) assert.deepEqual(x.c, y.c);
  }
  assert.deepEqual([...a.bits.keys()].sort(), [...b.bits.keys()].sort());
};
const q = (v) => Math.round(v * U);
// A handful at a place, over a player's head.
const near = (room, pid, dx = 1.5, dy = 0.3, dz = 0) => {
  const { s } = room.players.get(pid);
  return [q(s[0] + dx), q(s[1] + dy), q(s[2] + dz)];
};

test('what one player makes of snow is there for the others, for whoever comes later, and after a save', () => {
  const { room, time, wait } = island();
  const [a, b] = [join(room, 'Happy Panda'), join(room, 'Merry Otter')];
  const [pa, pb] = [pageOf(a), pageOf(b)];
  same(pa, pb);
  same(pa, room.snow.snow);
  const at = near(room, a.pid);
  const acts = [
    [SCRAPE, at[0], at[2], 40, 160],
    [HEAP, ...at, 400, 0, 0, 77],
    [LUMP, at[0], at[1] + 30, at[2], 20, 0, 127, 0, 5],
    [DIG, at[0] + 10, at[1] + 34, at[2], 10, 0, 127, 0, 6],
  ];
  for (const act of acts) pa.apply(act);
  const n = b.inbox.length;
  const m = a.inbox.length;
  room.receive(a, { t: 'snow', acts });
  assert.equal(a.inbox.slice(m).filter((x) => x.t === 'snow').length, 0, 'whoever did it has done it already');
  const heard = b.inbox.slice(n).find((x) => x.t === 'snow');
  assert.deepEqual(heard, { t: 'snow', by: a.pid, acts });
  hear(pb, b, n);
  same(pa, pb);
  same(pa, room.snow.snow);
  assert.ok(pb.blanket.gone(at[0] / U, at[2] / U) > 0.3, 'and where it was scooped up from');
  // Something stuck on it, and taken off again.
  const top = room.snow.snow.field.raycast(at[0] / U, at[1] / U + 3, at[2] / U, 0, -1, 0, 6);
  const put = [PUT, 123456, 0, q(top.x), q(top.y), q(top.z), 0, 0, 0, 1000, 0, 100, 0];
  room.receive(b, { t: 'snow', acts: [put] });
  assert.ok(room.snow.snow.bits.has(123456));
  wait(500);
  const late = join(room, 'Late Fox');
  same(pageOf(late), room.snow.snow);
  assert.ok(pageOf(late).bits.has(123456));
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  assert.ok(JSON.stringify(save).length < MAX_TEXT / 4);
  const back = new Room({ code: '123456', save, now: () => time.t });
  same(back.snow.snow, room.snow.snow);
  room.receive(b, { t: 'snow', acts: [[PULL, 123456]] });
  assert.ok(!room.snow.snow.bits.has(123456));
});

test('two pairs of hands on the same snow at once: everyone is sent how it came out', () => {
  const { room, wait } = island();
  const [a, b] = [join(room, 'Happy Panda'), join(room, 'Merry Otter')];
  const [pa, pb] = [pageOf(a), pageOf(b)];
  const at = near(room, a.pid);
  const mine = [[LUMP, ...at, 30, 0, 127, 0, 1], [DIG, at[0] + 12, at[1] + 20, at[2], 16, 0, 127, 0, 2]];
  const theirs = [[LUMP, at[0] + 20, at[1], at[2], 30, 0, 127, 0, 3], [DIG, at[0] + 4, at[1] + 22, at[2] + 6, 14, 0, 127, 0, 4]];
  for (const act of mine) pa.apply(act);
  for (const act of theirs) pb.apply(act);
  const [na, nb] = [a.inbox.length, b.inbox.length];
  room.receive(a, { t: 'snow', acts: mine });
  room.receive(b, { t: 'snow', acts: theirs });
  wait(1500);
  hear(pa, a, na);
  hear(pb, b, nb);
  same(pa, room.snow.snow);
  same(pb, room.snow.snow);
  // One alone is never sent any.
  const before = a.inbox.length;
  room.receive(a, { t: 'snow', acts: [[LUMP, at[0] - 90, at[1], at[2] + 60, 20, 0, 127, 0, 9]] });
  wait(4000);
  assert.ok(!a.inbox.slice(before).some((m) => m.t === 'snow' && m.bricks));
});

test('a ball is whoever’s hands are on it, till they let go', () => {
  const { room, wait } = island();
  const [a, b] = [join(room, 'Happy Panda'), join(room, 'Merry Otter')];
  const at = near(room, a.pid, 1.2, 0.5);
  const roll = (dx) => [ROLL, 77, at[0] + dx, at[1], at[2], 30, 0, 0, 0, 1000, 5, 1];
  room.receive(a, { t: 'snow', acts: [roll(0)] });
  const { balls } = room.snow.snow;
  assert.equal(balls.get(77).x, at[0] / U);
  room.receive(b, { t: 'snow', acts: [roll(20)] });
  assert.equal(balls.get(77).x, at[0] / U, 'not theirs to take');
  assert.deepEqual(b.last('snow').acts, [roll(0)], 'and told so');
  wait(1000);
  room.receive(b, { t: 'snow', acts: [roll(20)] });
  assert.equal(balls.get(77).x, (at[0] + 20) / U);
  assert.deepEqual(a.last('snow'), { t: 'snow', by: b.pid, acts: [roll(20)] });
  // What someone holds goes with them.
  room.receive(b, { t: 'snow', acts: [[HOLD, 1, 9, 5]] });
  assert.deepEqual(join(room, 'Late Fox').last('welcome').players.find((p) => p.id === b.pid).hold, [1, 9, 5]);
  room.receive(b, { t: 'snow', acts: [[HOLD, 0, 0, 0]] });
  assert.ok(!room.players.get(b.pid).hold);
});

test('only what is in reach, only so fast, only real acts, and only the owner where the owner builds alone', () => {
  const { room, wait } = island();
  const [a, b] = [join(room, 'Happy Panda'), join(room, 'Merry Otter')];
  const { snow } = room.snow;
  const made = () => snow.field.made;
  const at = near(room, a.pid);
  room.receive(a, { t: 'snow', acts: [[LUMP, at[0] + 30 * U, at[1], at[2], 30, 0, 127, 0, 1]] });
  assert.equal(made(), 0, 'too far');
  for (const bad of [null, 5, [], [LUMP], [LUMP, 1.5, 2, 3, 30, 0, 127, 0, 1], [21, 1, 2, 3], [99, 1], [LUMP, ...at, 9999, 0, 127, 0, 1], ['x'], { length: 3 }]) room.receive(a, { t: 'snow', acts: [bad] });
  for (const bad of [null, 'x', {}, 7]) room.receive(a, { t: 'snow', acts: bad });
  assert.equal(made(), 0);
  const dig = Array.from({ length: 900 }, (_, i) => [SCRAPE, at[0] + (i % 30), at[2], 10, 5]);
  const n = a.inbox.length;
  for (let i = 0; i < 900; i += 100) room.receive(a, { t: 'snow', acts: dig.slice(i, i + 100) });
  assert.ok(a.inbox.slice(n).some((m) => m.t === 'snow' && m.bricks), 'too fast: told how it is');
  wait(5000);
  room.receive(a, { t: 'host', cmd: 'settings', settings: { build: 'host' } });
  assert.equal(room.settings.build, 'host');
  room.receive(b, { t: 'snow', acts: [[LUMP, ...near(room, b.pid), 30, 0, 127, 0, 1]] });
  assert.equal(made(), 0, 'not theirs to build on');
  room.receive(a, { t: 'snow', acts: [[LUMP, ...near(room, a.pid), 30, 0, 127, 0, 1]] });
  assert.ok(made() > 0);
  // A toy island takes no notice.
  const toy = new Room({ code: '123457', theme: 'snowy', seed: 1 });
  const c = join(toy, 'Happy Panda');
  toy.receive(c, { t: 'snow', acts: [[LUMP, ...at, 30, 0, 127, 0, 1]] });
  assert.equal(toy.snow, null);
  assert.ok(!('snow' in c.last('welcome')) && !('snow' in toy.exportSave()));
});

test('building where there is snow makes room for the building, and the snow that was nature’s stays gone', () => {
  const { room, time } = island();
  const { snow } = room.snow;
  const [key, brick] = [...snow.nature].find(([, b]) => b.y > room.world.top(b.x, b.z) + 1);
  assert.ok(brick);
  room.world.set(brick.x, brick.y, brick.z, B.PLANKS);
  assert.ok(!snow.field.bricks.has(key));
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  const back = new Room({ code: '123456', save, now: () => time.t });
  assert.ok(!back.snow.snow.field.bricks.has(key));
  same(back.snow.snow, snow);
});
