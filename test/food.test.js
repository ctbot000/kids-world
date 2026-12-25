// Real food and drink and the things for a real kitchen: their tabs in the toy
// box, how each stands on a table, a counter or a stove, a sip or a bite of one,
// the kitchen things with nothing on them to eat, how a drink goes down in its
// glass, and what is counted. (How each is made: sweets.test.js.)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { FOOD_GROUPS, FOOD_INFO, FOOD_KINDS, foodGroup, TOOL_KINDS } from '../public/js/shared/food.js';
import { furnitureDrop, modelBoxes } from '../public/js/shared/furniture.js';
import { blockPrice } from '../public/js/shared/grow.js';
import { XP_FOR } from '../public/js/shared/levels.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { STAT_KEYS, STICKERS, tastedKey } from '../public/js/shared/stickers.js';
import { SWEET_KINDS, sweetNear, sweetOf, Sweets, treatInfo } from '../public/js/shared/sweets.js';
import { World } from '../public/js/shared/world.js';
import { COARSE, FINE, RECIPE_KINDS, trayOf } from '../public/js/render/sweets/recipes.js';

const kindOf = (id) => B.block(id).real;

test('a Food tab under four headings and a Kitchen tab, a real one made for each thing in them', () => {
  const { groups } = B.CATEGORIES.find((c) => c.key === 'food');
  assert.deepEqual(groups.map(([name]) => name), ['Fruits', 'Vegetables', 'Dishes', 'Drinks']);
  assert.deepEqual(groups.flatMap(([, ids]) => ids), B.REAL_FOODS);
  assert.deepEqual([...B.blocksIn('food')].sort((a, b) => a - b), [...B.REAL_FOODS].sort((a, b) => a - b), 'each in the tab is under a heading');
  assert.deepEqual(B.blocksIn('kitchen'), B.KITCHEN_TOOLS);
  assert.deepEqual(groups.map(([, ids]) => ids.map(kindOf)), FOOD_GROUPS.map((g) => g.kinds));
  assert.deepEqual(Object.keys(FOOD_INFO), FOOD_KINDS);
  assert.deepEqual(B.KITCHEN_TOOLS.map(kindOf), TOOL_KINDS);
  assert.deepEqual(RECIPE_KINDS, [...SWEET_KINDS, ...FOOD_KINDS, ...TOOL_KINDS]);
  assert.equal(new Set(RECIPE_KINDS).size, RECIPE_KINDS.length);
  // Each its own name, among all the things there are.
  const names = Object.values(B.BLOCKS).filter(Boolean).map((b) => b.name);
  for (const id of [...B.REAL_FOODS, ...B.KITCHEN_TOOLS]) assert.ok(names.filter((n) => n === B.block(id).name).length === (B.block(id).turns ? 4 : 1), B.block(id).name);
});

test('each stands down on a table, a counter or a stove, a block whichever way it faces, and costs a little on a Grow Island', () => {
  for (const id of [...B.REAL_FOODS, ...B.KITCHEN_TOOLS]) {
    const { name, turns, real } = B.block(id);
    for (const front of turns ? [0, 1, 2, 3] : [0]) assert.equal(sweetOf(B.turnedTo(id, front)), real, `${name} is one whichever way it faces`);
    const boxes = modelBoxes(id, () => false);
    assert.ok(boxes.length > 0);
    for (const [x0, y0, z0, x1, y1, z1] of boxes) assert.ok(x0 >= -0.01 && z0 >= -0.01 && y0 >= 0 && x1 <= 1.01 && y1 <= 1.01 && z1 <= 1.01, `its boxes inside its cell: ${name}`);
    // (As high as the top of each is: furniture.js.)
    for (const [under, top] of [[B.TABLE, 0.82], [B.PARTY_TABLE, 0.82], [B.COUNTER, 0.95], [B.STOVE, 0.94]]) {
      for (const front of [0, 2]) assert.ok(Math.abs(furnitureDrop(id, B.turnedTo(under, front)) - (top - 1)) < 1e-9, `${name} on ${B.block(under).name}`);
    }
    assert.equal(furnitureDrop(id, B.STONE), 0);
    assert.ok(blockPrice(id) >= 6 && blockPrice(id) <= 20, name);
  }
});

test('food is eaten and drink drunk as the sweets are, and nothing is eaten off a kitchen thing', () => {
  const sweets = new Sweets();
  const { pieces } = FOOD_INFO.pizza;
  for (let left = pieces - 1; left >= 0; left--) assert.deepEqual(sweets.tap(B.turnedTo(B.blockByKey('pizza').id, 1), 'a', 1000), { left });
  assert.equal(sweets.tap(B.blockByKey('pizza').id, 'a', 1001), null, 'none left');
  for (const id of B.KITCHEN_TOOLS) {
    assert.equal(treatInfo(kindOf(id)).pieces, 0);
    assert.equal(sweets.left(kindOf(id), 'b', 0), 0);
    assert.equal(sweets.tap(id, 'b', 1000), null, B.block(id).name);
    assert.equal(sweets.hear(id, 'b', { left: 0 }, 1000), false);
  }
  // The food is what is beside you, not the pot nearer to you.
  const w = new World({ W: 24, H: 24, D: 24, sea: 1 });
  w.set(10, 5, 10, B.TABLE);
  w.set(10, 6, 10, B.blockByKey('cooking-pot').id);
  w.set(9, 5, 10, B.TABLE);
  w.set(9, 6, 10, B.blockByKey('lemonade').id);
  const near = sweetNear(w, { x: 11, y: 5, z: 10.5 }, sweets, 0);
  assert.equal(near.sweet, 'lemonade');
  assert.equal(treatInfo(near.sweet).verb, 'Drink');
  for (const kind of FOOD_KINDS) {
    const { icon, have, crumbs, verb } = FOOD_INFO[kind];
    assert.ok(icon && /^Have (an?|some) /.test(have) && crumbs.length > 1, kind);
    assert.equal(verb === 'Drink', foodGroup(kind).key === 'drinks', kind);
  }
});

test('the island tells everyone who had some, and nobody for a kitchen thing', () => {
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42 });
  const inbox = [];
  const conn = { send: (text) => inbox.push(JSON.parse(text)), close: () => {} };
  room.attach(conn);
  room.receive(conn, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'cat' } });
  const pid = inbox.find((m) => m.t === 'welcome').you;
  const p = room.players.get(pid);
  const [x, z] = [Math.floor(p.s[0]) + 2, Math.floor(p.s[2])];
  const y = room.world.top(x, z) + 1;
  p.s = [x - 0.5, y, z + 0.5];
  const told = () => inbox.filter((m) => m.t === 'sweet');
  room.world.set(x, y, z, B.blockByKey('kettle').id);
  room.receive(conn, { t: 'sweet', at: [x, y, z] });
  assert.equal(told().length, 0);
  room.world.set(x, y, z, B.blockByKey('ramen').id);
  room.receive(conn, { t: 'sweet', at: [x, y, z] });
  assert.deepEqual(told(), [{ t: 'sweet', pid, at: [x, y, z], left: FOOD_INFO.ramen.pieces - 1 }]);
});

// How high the drink itself stands, by its colour: what is there with so many
// sips left and not with none.
const drinkTop = (kind, left) => {
  const { solid, gel } = trayOf(kind, COARSE);
  let top = 0;
  for (const b of [solid, gel]) {
    const empty = new Set(b.shown(0));
    for (const i of b.shown(left)) if (!empty.has(i)) top = Math.max(top, b.pos[i * 3 + 1]);
  }
  return top;
};

test('a drink goes down in its glass, the glass and all that is with it left standing', () => {
  for (const kind of ['orange-juice', 'cola', 'milk', 'bubble-tea', 'hot-chocolate', 'coconut-drink']) {
    const { pieces } = FOOD_INFO[kind];
    assert.ok(drinkTop(kind, pieces) > drinkTop(kind, 1) + 0.02, `${kind} is lower for having been drunk`);
    for (const q of [FINE, COARSE]) {
      const tray = trayOf(kind, q);
      // (The straw is the last thing mixed: never gone with a sip.)
      const last = tray.solid.idx.length - 1;
      for (let left = 0; left <= pieces; left++) {
        assert.equal(tray.solid.shown(left).at(-1), tray.solid.idx[last], `${kind}: what stands in it stays, with ${left} left`);
        assert.equal(tray.clear.shown(left).length, tray.clear.idx.length, `${kind}: and its glass`);
      }
    }
  }
});

test('stickers and XP for real food, each kind tasted kept by a name the keeper takes', () => {
  assert.ok(STAT_KEYS.includes('foods'));
  assert.ok(XP_FOR.foods.xp > 0 && XP_FOR.foods.cap > 0, 'up to a point: it is easy to come by');
  const kinds = [...SWEET_KINDS, ...FOOD_KINDS];
  for (const kind of FOOD_KINDS) {
    assert.ok(STAT_KEYS.includes(tastedKey(kind)), `${kind} is counted`);
    assert.match(tastedKey(kind), /^[a-z]{1,24}$/i);
  }
  assert.equal(new Set(kinds.map(tastedKey)).size, kinds.length, 'and none for two');
  assert.ok(TOOL_KINDS.every((k) => !STAT_KEYS.includes(tastedKey(k)) && !foodGroup(k)));
  const has = (key, stats) => Boolean(STICKERS.find((s) => s.key === key).test(stats));
  assert.ok(has('good-appetite', { foods: 10 }) && !has('good-appetite', { foods: 9 }));
  for (const [i, key] of ['fruit-basket', 'eat-your-greens', 'head-chef', 'cheers'].entries()) {
    const group = FOOD_GROUPS[i].kinds;
    const all = Object.fromEntries(group.map((k) => [tastedKey(k), 1]));
    assert.ok(has(key, all), key);
    assert.ok(!has(key, { ...all, [tastedKey(group.at(-1))]: 0 }) && !has(key, {}), key);
  }
});
