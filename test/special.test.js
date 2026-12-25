// Special bricks of gold, jewels and candy, and dreamcatchers (shared/special.js):
// what they cost and where they are in the toy box, your pocket of them (bought,
// from Santa Claus, put down and taken back) and what the keeper keeps of it,
// whose each one on an island is and how it comes back to them whatever takes it
// away, what is in Santa's presents besides the toy, a candy one eaten a bite at a
// time, their stickers, and their shapes.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { keyOf } from '../public/js/shared/arcade.js';
import * as B from '../public/js/shared/blocks.js';
import { dayKey } from '../public/js/shared/daily.js';
import { blockPrice } from '../public/js/shared/grow.js';
import { addProgress, keptProfile, mergeProfiles } from '../public/js/shared/keeper.js';
import { XP_FOR } from '../public/js/shared/levels.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { Rng } from '../public/js/shared/rng.js';
import { FIRST_MS } from '../public/js/shared/santa.js';
import { WEAPONS } from '../public/js/shared/shop.js';
import { addLent, addPieces, aPiece, BRICKS, cleanLent, cleanPieces, DREAMS, giftPiece, PIECE_MAX, pieceInfo, pieceOf, Pieces, PIECES, piecesIn, putDown, withoutPieces, yourPieces } from '../public/js/shared/special.js';
import { BITES } from '../public/js/shared/blocks.js';
import { STAMPS } from '../public/js/shared/stamps.js';
import { gotKey, STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { candyNear, Sweets, treatInfo, treatOf } from '../public/js/shared/sweets.js';
import { World } from '../public/js/shared/world.js';
import { PALETTE } from '../server/design.js';
import { bake, PARTS } from '../public/js/render/sweets/recipes.js';
import { brickKind, CANDY_KEYS, studKind } from '../public/js/render/special/candy-shapes.js';
import { CUTS, goldShape, goldStud, jewelShape, jewelStud } from '../public/js/render/special/shapes.js';

const THREE = await import('../public/vendor/three.module.js');
const { DREAM_KINDS, dreamMaterials, dreamModel } = await import('../public/js/render/dream-model.js');

const GOLD = B.GOLD_BRICK;
const DIAMOND = B.JEWEL_BRICKS.at(-1);
const CATCHER = B.DREAMCATCHERS[0];

afterEach(() => delete globalThis.kidsWorldSanta);

// ---------------------------------------------------------------- the pieces

test('golden, jewel and candy bricks and the dreamcatchers: in the toy box, really expensive, and the dreamcatchers not for sale at all', () => {
  assert.equal(BRICKS.length, B.SPECIAL_BRICKS.length);
  assert.equal(DREAMS.length, 8, 'various dreamcatchers');
  assert.deepEqual(DREAMS.map((p) => p.id), B.DREAMCATCHERS);
  assert.deepEqual(DREAMS.map((p) => p.key), DREAM_KINDS.map((k) => `dreamcatcher-${k}`), 'a design for each');
  assert.equal(new Set(PIECES.map((p) => p.name)).size, PIECES.length, 'each its own name');
  const price = (key) => pieceInfo(key).price;
  assert.ok(BRICKS.every((p) => p.price >= 500), 'nothing cheap');
  assert.ok(price('gold-brick') >= 1000);
  for (const id of B.JEWEL_BRICKS) assert.ok(price(B.block(id).key) >= price('gold-brick') * 2, 'a jewel is dearer than gold');
  assert.ok(price('diamond-brick') > Math.max(...WEAPONS.map((w) => w.price)) * 3, 'the dearest thing there is');
  for (const p of BRICKS) assert.ok(B.block(p.id).category && B.SOLID[p.id], `${p.name}: something to build with`);
  assert.equal(B.blocksIn('home').filter((id) => B.DREAMCATCHERS.includes(id)).length, DREAMS.length);
  for (const p of DREAMS) {
    const { faces, turns, wall } = B.block(p.id);
    assert.ok(turns && wall && !B.SOLID[p.id], `${p.name} hangs on a wall`);
    assert.equal(faces.length, 4);
    for (const face of faces) assert.equal(pieceOf(face), p.key, 'the same one whichever way it faces');
  }
  assert.equal(pieceOf(B.STONE), '');
  assert.equal(pieceOf(B.AIR), '');
  assert.equal(pieceInfo('no-such-brick'), null);
  assert.deepEqual([aPiece(pieceInfo('emerald-brick')), aPiece(pieceInfo('gold-brick'))], ['an Emerald Brick', 'a Golden Brick']);
});

test('a special piece is never to be had for nothing: not on a Grow Island, in a stamp or in what the AI friend builds', () => {
  for (const { id } of PIECES) for (const face of B.block(id).faces ?? [id]) assert.equal(blockPrice(face), 0, 'paid for already, wherever it is put down');
  for (const s of STAMPS) for (const [, , , id] of s.cells ?? []) assert.equal(pieceOf(id), '', s.key);
  for (const [name, id] of PALETTE) assert.equal(pieceOf(id), '', name);
});

// ---------------------------------------------------------------- your pocket

test('a pocket of them is kept tidy, and adds up', () => {
  assert.deepEqual(cleanPieces(null), {});
  assert.deepEqual(cleanPieces({ 'gold-brick': 3, 'ruby-brick': 0, 'emerald-brick': -2, 'diamond-brick': 1.5, 'candy-house': 4, 'gummy-brick': 1e9 }), { 'gold-brick': 3, 'gummy-brick': PIECE_MAX });
  assert.deepEqual(addPieces({ 'gold-brick': 3 }, { 'gold-brick': 2, 'dreamcatcher-moon': 1, stone: 5 }), { 'gold-brick': 5, 'dreamcatcher-moon': 1 });
  assert.equal(addPieces({ 'gold-brick': PIECE_MAX }, { 'gold-brick': 2 })['gold-brick'], PIECE_MAX);
});

test('bought with coins, all of them or none, and counted once for good, however often one is put down and taken back', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
  try {
    const { Profile } = await import('../public/js/profile.js');
    const p = new Profile();
    p.earn(2999);
    assert.equal(p.buyPiece('gold-brick', 3), false, 'not enough coins for three');
    assert.equal(p.data.coins, 2999);
    assert.ok(p.buyPiece('gold-brick', 2));
    assert.deepEqual([p.data.coins, p.pieces('gold-brick')], [999, 2]);
    assert.equal(p.buyPiece('dreamcatcher-moon'), false, 'not for sale, for any money');
    assert.equal(p.buyPiece('stone'), false);
    assert.ok(p.data.stickers['golden-touch']);
    assert.ok(p.usePieces({ 'gold-brick': 1 }));
    assert.equal(p.usePieces({ 'gold-brick': 2 }), false, 'only one left');
    assert.equal(p.usePieces({ 'gold-brick': 1, 'ruby-brick': 1 }), false, 'and nothing taken');
    assert.equal(p.pieces('gold-brick'), 1);
    p.givePieces({ 'gold-brick': 1 });
    assert.deepEqual([p.pieces('gold-brick'), p.data.stats[gotKey('gold-brick')]], [2, 2]);
    assert.ok(p.usePieces({ 'gold-brick': 2 }));
    assert.deepEqual(p.data.gear.pieces, {});
    // From Santa: a brick is that day's, a dreamcatcher is not.
    p.pieceFromSanta('dreamcatcher-moon');
    assert.equal(p.data.gear.brickDay, '');
    p.pieceFromSanta('ruby-brick');
    assert.equal(p.data.gear.brickDay, dayKey());
    assert.deepEqual(p.data.gear.pieces, { 'ruby-brick': 1, 'dreamcatcher-moon': 1 });
    assert.ok(p.data.stickers['sweet-dreams']);
  } finally {
    delete globalThis.localStorage;
  }
});

test('what you put down on an island its server keeps for a while only is yours again once it is gone, less what came back before', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
  try {
    const { Profile } = await import('../public/js/profile.js');
    const p = new Profile();
    p.data.gear.pieces = {};
    p.givePieces({ 'gold-brick': 3, 'diamond-brick': 1 });
    assert.ok(p.usePieces({ 'gold-brick': 2 }, '482753'));
    assert.ok(p.usePieces({ 'diamond-brick': 1 }, '482753'));
    assert.ok(p.usePieces({ 'gold-brick': 1 }), 'on an island of your own: nothing to note');
    assert.equal(p.usePieces({ 'gold-brick': 1 }, '482753'), false, 'none left');
    p.givePieces({ 'gold-brick': 1 }, '482753');
    assert.deepEqual(p.data.lent, { 482753: { 'gold-brick': 1, 'diamond-brick': 1 } });
    // Kept over a reload, on this device alone.
    const again = new Profile();
    assert.deepEqual(again.data.lent, p.data.lent);
    assert.ok(!('lent' in keptProfile(again.data)));
    assert.equal(again.islandGone('111111'), null);
    assert.deepEqual(again.islandGone('482753'), { 'gold-brick': 1, 'diamond-brick': 1 });
    assert.deepEqual([again.data.lent, again.data.gear.pieces], [{}, { 'gold-brick': 2, 'diamond-brick': 1 }]);
    assert.equal(again.islandGone('482753'), null, 'once');
  } finally {
    delete globalThis.localStorage;
  }
  assert.deepEqual(cleanLent({ 482753: { 'gold-brick': 1, stone: 4 }, 111111: { stone: 1 }, nowhere: { 'gold-brick': 1 } }), { 482753: { 'gold-brick': 1 } });
  assert.deepEqual(cleanLent('rubbish'), {});
  assert.deepEqual(addLent({ 482753: { 'gold-brick': 1 } }, { 482753: { 'gold-brick': 2 }, 111111: { 'ruby-brick': 1 } }), { 482753: { 'gold-brick': 3 }, 111111: { 'ruby-brick': 1 } });
  assert.deepEqual([{ 'diamond-brick': 1 }, { 'gold-brick': 2, 'ruby-brick': 1 }, { 'dreamcatcher-moon': 2 }, { 'gold-brick': 1, 'dreamcatcher-moon': 1 }].map(yourPieces), ['your Diamond Brick', 'your 3 special bricks', 'your 2 dreamcatchers', 'your 2 special bricks and dreamcatchers']);
});

test('the keeper keeps them, as the device that changed them last has them, and a guest’s join a login’s', () => {
  const kept = keptProfile({ name: 'Sunny Otter', gear: { pieces: { 'gold-brick': 2, rubbish: 9 }, brickDay: '2026-12-24' }, changedAt: 5 });
  assert.deepEqual([kept.gear.pieces, kept.gear.brickDay], [{ 'gold-brick': 2 }, '2026-12-24']);
  assert.equal(keptProfile({ name: 'Sunny Otter', gear: { brickDay: { a: 1 } } }).gear.brickDay, '');
  const merged = mergeProfiles({ name: 'Sunny Otter', gear: { pieces: { 'gold-brick': 5 } }, changedAt: 100 }, { name: 'Sunny Otter', gear: { pieces: { 'gold-brick': 1 } }, changedAt: 200 });
  assert.deepEqual(merged.gear.pieces, { 'gold-brick': 1 }, 'never both: the rest are on an island by now');
  assert.deepEqual(addProgress({ gear: { pieces: { 'gold-brick': 1 } } }, { gear: { pieces: { 'gold-brick': 2, 'ruby-brick': 1 } } }).gear.pieces, { 'gold-brick': 3, 'ruby-brick': 1 });
});

test('stickers for them, each kind counted by a name the keeper takes', () => {
  for (const { key } of PIECES) {
    assert.ok(STAT_KEYS.includes(gotKey(key)), key);
    assert.match(gotKey(key), /^[a-z]{1,24}$/);
    assert.equal(XP_FOR[gotKey(key)], undefined, 'coins buy no XP');
  }
  assert.ok(STAT_KEYS.includes('bites') && XP_FOR.bites.xp > 0 && XP_FOR.bites.cap > 0);
  const has = (key, stats) => Boolean(STICKERS.find((s) => s.key === key).test(stats));
  assert.ok(has('golden-touch', { [gotKey('gold-brick')]: 1 }) && !has('golden-touch', {}));
  const all = Object.fromEntries(B.JEWEL_BRICKS.map((id) => [gotKey(B.block(id).key), 1]));
  assert.ok(has('crown-jewels', all) && !has('crown-jewels', { ...all, [gotKey('diamond-brick')]: 0 }) && !has('crown-jewels', {}));
  assert.ok(has('house-nibbler', { bites: 20 }) && !has('house-nibbler', { bites: 19 }));
  assert.ok(has('sweet-dreams', { [gotKey('dreamcatcher-ocean')]: 1 }) && !has('sweet-dreams', { [gotKey('gold-brick')]: 1 }));
});

// ---------------------------------------------------------------- on an island

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  // What came back into the pocket, and what the island would not have.
  c.back = () => c.inbox.filter((m) => m.t === 'pieces').map((m) => m.back);
  c.said = () => c.inbox.filter((m) => m.t === 'notice').map((m) => m.text);
  return c;
}

function join(room, name = 'Happy Panda', token = undefined) {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'none' }, ...(token ? { token } : {}) });
  Object.assign(c, { pid: c.last('welcome').you, token: c.last('welcome').token });
  return c;
}

// A flat meadow: grass at y 10 everywhere (standing at 11), with nobody on it.
function meadowRoom(options = {}) {
  const W = 96;
  const world = new World({ W, H: 32, D: W, sea: 4, theme: 'sunny', spawn: { x: 48.5, y: 11, z: 48.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y <= 10; y++) world.set(x, y, z, y === 10 ? B.GRASS : B.DIRT);
  const time = { t: 1_000_000 };
  const room = new Room({ code: '123456', theme: 'flat', seed: 7, now: () => time.t, settings: { monsters: false }, ...options });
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

let seq = 0;
const put = (room, c, x, y, z, id, kind = 'place') => room.receive(c, { t: 'edit', seq: ++seq, kind, cells: [x, y, z, id] });

test('each on an island is whoever’s put it there: only they may pick it up, or the island’s owner, and back it goes to them', () => {
  const { room } = meadowRoom();
  const host = join(room);
  const guest = join(room, 'Merry Seal');
  const other = join(room, 'Late Hen');
  put(room, host, 50, 11, 50, GOLD);
  put(room, guest, 52, 11, 50, DIAMOND);
  assert.deepEqual(room.pieces.save().pieces, [[50, 11, 50, 'gold-brick', host.pid], [52, 11, 50, 'diamond-brick', guest.pid]]);
  // Nobody else picks it up, builds over it or paints it.
  for (const id of [B.AIR, B.STONE, GOLD]) put(room, other, 52, 11, 50, id, id === B.AIR ? 'pick' : 'paint');
  assert.equal(room.world.get(52, 11, 50), DIAMOND);
  assert.match(other.said().at(-1), /Diamond Brick is Merry Seal’s/);
  assert.deepEqual(other.last('ack').fix, [52, 11, 50, DIAMOND], 'and their page is told what is there');
  put(room, guest, 50, 11, 50, B.AIR, 'pick');
  assert.equal(room.world.get(50, 11, 50), GOLD, 'nor the owner’s');
  assert.deepEqual([host, guest, other].map((c) => c.back()), [[], [], []]);
  // The one whose it is does; and the island's owner may tidy it away.
  put(room, guest, 52, 11, 50, B.AIR, 'pick');
  assert.deepEqual(guest.back(), [{ 'diamond-brick': 1 }]);
  put(room, guest, 52, 11, 50, DIAMOND);
  put(room, host, 52, 11, 50, B.STONE);
  assert.deepEqual([host.back(), guest.back()], [[], [{ 'diamond-brick': 1 }, { 'diamond-brick': 1 }]]);
  // One put where another of yours is: that one comes back.
  put(room, host, 50, 11, 50, B.CHOCOLATE_BRICK, 'paint');
  assert.deepEqual(host.back(), [{ 'gold-brick': 1 }]);
  assert.deepEqual([...room.pieces.down.values()].map((p) => [p.key, p.by]), [['chocolate-brick', host.pid]]);
  // A dreamcatcher turned another way is the same one still.
  put(room, guest, 60, 12, 60, CATCHER);
  put(room, guest, 60, 12, 60, B.turnedTo(CATCHER, 2));
  assert.equal(guest.back().length, 2);
  assert.equal(room.pieces.down.size, 2);
});

test('whatever takes one away, back it comes: a bomb, the island itself, a goodbye; and to someone who is away, once they are here again', () => {
  const { room, tick } = meadowRoom();
  const host = join(room);
  let guest = join(room, 'Merry Seal');
  put(room, guest, 50, 11, 50, GOLD);
  put(room, guest, 51, 11, 50, GOLD);
  room.natureCell([50, 11, 50], B.AIR);
  tick();
  assert.deepEqual(guest.back(), [{ 'gold-brick': 1 }]);
  // Away: kept for them, and saved with the island.
  room.detach(guest);
  put(room, host, 51, 11, 50, B.AIR, 'pick');
  tick();
  assert.deepEqual(room.pieces.save(), { owed: [[guest.pid, { 'gold-brick': 1 }]] });
  assert.deepEqual(host.back(), [], 'never to whoever picked it up');
  const again = join(room, 'Merry Seal', guest.token);
  assert.equal(again.pid, guest.pid);
  assert.deepEqual(again.back(), [{ 'gold-brick': 1 }]);
  assert.deepEqual(room.pieces.save(), {});
  // Sent home: all of theirs along with them, and nothing left of it here.
  guest = again;
  put(room, guest, 50, 11, 50, GOLD);
  put(room, guest, 50, 12, 50, DIAMOND);
  put(room, host, 55, 11, 50, GOLD);
  room.receive(host, { t: 'host', cmd: 'kick', pid: guest.pid });
  assert.deepEqual(guest.back().slice(1).reduce(addPieces, {}), { 'gold-brick': 1, 'diamond-brick': 1 });
  assert.deepEqual([room.world.get(50, 11, 50), room.world.get(50, 12, 50), room.world.get(55, 11, 50)], [B.AIR, B.AIR, GOLD]);
});

test('an island saved and opened again knows whose each is, in the same places on a world that grew; and a copy of it has nobody’s', () => {
  const { room } = meadowRoom();
  const host = join(room);
  const guest = join(room, 'Merry Seal');
  put(room, host, 50, 11, 50, GOLD);
  put(room, host, 50, 12, 50, B.RAINBOW_BRICK);
  put(room, host, 51, 11, 50, GOLD);
  put(room, guest, 52, 11, 50, DIAMOND);
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  assert.equal(save.pieces.length, 4);
  // What its owner gets back when it is let go of: their own, not a friend's.
  assert.deepEqual(piecesIn(save), { 'gold-brick': 2, 'rainbow-brick': 1 });
  assert.deepEqual(piecesIn(withoutPieces(save)), {});
  assert.deepEqual(piecesIn({}), {});
  assert.deepEqual(piecesIn(undefined), {});
  const back = new Room({ code: '123456', save });
  assert.deepEqual(back.pieces.save(), room.pieces.save());
  const c = join(back, 'Merry Seal', guest.token);
  put(back, c, 52, 11, 50, B.AIR, 'pick');
  assert.deepEqual(c.back(), [{ 'diamond-brick': 1 }]);
  // Nothing made up in a save is anybody's: only what is really there.
  const odd = new Pieces();
  odd.load(back.world, { pieces: [[50, 11, 50, 'diamond-brick', 1], [1, 2, 3, 'gold-brick', 1], [500, 1, 1, 'gold-brick', 1], ['a'], null, [51, 11, 50, 'gold-brick', 'x'], [51, 11, 50, 'gold-brick', 7]], owed: [[3, { 'gold-brick': 2, stone: 1 }], 'x'] });
  assert.deepEqual(odd.save(), { pieces: [[51, 11, 50, 'gold-brick', 7]], owed: [[3, { 'gold-brick': 2 }]] });
  // (A world that grew: along with their cells.)
  const wide = new World({ W: 128, H: 32, D: 128, sea: 4, theme: 'sunny', spawn: { x: 64.5, y: 11, z: 64.5 } });
  const moved = back.pieces.moved(wide, 16, 16);
  assert.deepEqual(moved.save().pieces.map(([x, y, z, key]) => [x, y, z, key]), [[66, 11, 66, 'gold-brick'], [66, 12, 66, 'rainbow-brick'], [67, 11, 66, 'gold-brick']]);
  assert.ok(moved.down.has(wide.index(66, 11, 66)));
});

test('what an edit puts down is counted by the piece, not by what is there already', () => {
  const { room } = meadowRoom();
  room.world.set(50, 11, 50, GOLD);
  assert.deepEqual(putDown(room.world, [50, 11, 50, GOLD, 51, 11, 50, GOLD, 52, 11, 50, B.STONE, 53, 11, 50, B.turnedTo(CATCHER, 1)]), [['gold-brick', 4], [pieceOf(CATCHER), 12]]);
});

// ---------------------------------------------------------------- from Santa

test('besides the toy, Santa’s first present of a day has a brick in it, a jewel at Christmas, and the others mostly a dreamcatcher you do not have', () => {
  const rng = new Rng(5);
  const rand = () => rng.next();
  const on = (month, day, hour = 12) => new Date(2026, month, day, hour).getTime();
  const many = (n, options) => Array.from({ length: n }, () => giftPiece({ rand, ...options }));
  const share = (list, test) => list.filter(test).length / list.length;
  // An ordinary day in December: candy and gold, and now and then a jewel.
  const first = many(4000, { now: on(11, 12), day: '2026-12-11' });
  assert.ok(first.every((g) => g.brick && pieceInfo(g.key).price));
  const jewels = new Set(B.JEWEL_BRICKS.map((id) => B.block(id).key));
  assert.ok(share(first, (g) => jewels.has(g.key)) > 0.1 && share(first, (g) => jewels.has(g.key)) < 0.2, 'a jewel is rare');
  assert.ok(share(first, (g) => g.key === 'diamond-brick') < 0.04, 'a diamond rarer still');
  assert.equal(new Set(first.map((g) => g.key)).size, BRICKS.length, 'any of them, some day');
  for (const day of [24, 25]) assert.ok(many(200, { now: on(11, day, 8) }).every((g) => jewels.has(g.key)), `a jewel on the ${day}th`);
  // Any other that day: dreamcatchers, new ones first, and never a second brick.
  const later = many(4000, { now: on(11, 25, 20), day: '2026-12-25' });
  assert.ok(later.every((g) => !g || !g.brick));
  assert.ok(share(later, (g) => g) > 0.6 && share(later, (g) => g) < 0.73);
  assert.equal(new Set(later.filter(Boolean).map((g) => g.key)).size, DREAMS.length);
  const have = Object.fromEntries(DREAMS.slice(1).map((p) => [p.key, 1]));
  for (const g of many(60, { now: on(11, 25), day: '2026-12-25', have })) if (g) assert.equal(g.key, DREAMS[0].key, 'the one still missing');
  // (rand at its very end is still one of them.)
  for (const r of [0, 0.999999, 1]) assert.ok(pieceInfo(giftPiece({ now: on(11, 12), rand: () => r }).key));
});

test('on an island everyone sees what else was in a present, if there is such a thing, and never with the very special one', () => {
  globalThis.kidsWorldSanta = true;
  const { room, tick } = meadowRoom();
  const all = [join(room), join(room, 'Merry Seal'), join(room, 'Late Hen'), join(room, 'Brave Fox')];
  const [a, b, c, d] = all;
  room.receive(a, { t: 'm', s: [48.5, 11, 48.5, 0, 0, 0] });
  tick(FIRST_MS + 500);
  const f = room.santa.visit.flight;
  tick((f.lands + 2) * 1000);
  const { x, z } = f.stand;
  for (const p of all) room.receive(p, { t: 'm', s: [x + 1.5, 11, z, 0, 0, 0] });
  const toy = 'dino';
  const known = room.receive(a, { t: 'santa', toy, piece: 'dreamcatcher-moon' });
  assert.equal(known, undefined);
  room.receive(b, { t: 'santa', toy, piece: 'a pony' });
  room.receive(c, { t: 'santa', toy, piece: { key: 'gold-brick' } });
  room.receive(d, { t: 'santa', toy, piece: 'gold-brick', special: [x + 1.5, 11, z + 1] });
  const gifts = all[1].inbox.filter((m) => m.t === 'santa' && m.op === 'gift').map(({ pid, piece, special }) => [pid, piece, Boolean(special)]);
  assert.deepEqual(gifts, [[a.pid, 'dreamcatcher-moon', false], [b.pid, undefined, false], [c.pid, undefined, false], [d.pid, undefined, true]]);
});

// ---------------------------------------------------------------- to eat

test('a candy brick is eaten a bite at a time, the one you face, and is whole again before long: nothing is lost by it', () => {
  const { room, time, tick } = meadowRoom();
  const me = join(room);
  const friend = join(room, 'Merry Seal');
  put(room, me, 50, 11, 50, B.CARAMEL_BRICK);
  put(room, me, 50, 12, 50, B.GUMMY_BRICK);
  assert.equal(treatOf(B.CARAMEL_BRICK), 'caramel-brick');
  assert.equal(treatOf(GOLD), null, 'nobody eats gold');
  assert.equal(treatInfo('caramel-brick').pieces, BITES);
  // Facing it, from the height of your mouth: the upper of two; nothing with
  // your back to it, or too far off.
  const at = { x: 50.5, y: 11, z: 51.5 };
  const sweets = new Sweets();
  const near = (yaw, body = at) => candyNear(room.world, body, yaw, sweets, 0);
  assert.deepEqual(near(Math.PI), { x: 50, y: 12, z: 50, kind: 'sweet', sweet: 'gummy-brick', key: keyOf(50, 12, 50) });
  assert.equal(near(0), null);
  assert.equal(near(Math.PI, { ...at, z: 53.5 }), null);
  put(room, me, 50, 12, 50, B.AIR, 'pick');
  assert.equal(near(Math.PI).sweet, 'caramel-brick', 'or the one at your feet');
  put(room, me, 50, 12, 50, B.STONE);
  assert.equal(near(Math.PI), null, 'a stone in your face');

  room.receive(friend, { t: 'm', s: [50.5, 11, 51.6, Math.PI, 0, 0] });
  const eaten = () => me.inbox.filter((m) => m.t === 'sweet').map((m) => m.left);
  for (let i = 0; i < BITES + 3; i++) room.receive(friend, { t: 'sweet', at: [50, 11, 50] });
  assert.deepEqual(eaten(), Array.from({ length: BITES }, (_, i) => BITES - 1 - i), 'by a friend, too');
  assert.equal(room.world.get(50, 11, 50), B.CARAMEL_BRICK, 'still there');
  assert.equal(room.pieces.down.size, 1, 'and still yours');
  time.t += 60_000;
  tick();
  room.receive(friend, { t: 'sweet', at: [50, 11, 50] });
  assert.equal(eaten().at(-1), BITES - 1, 'whole again');
});

// ---------------------------------------------------------------- their shapes

// A closed shape's volume, its triangles the right way out; all of it within
// `most` of the middle.
function volumeOf({ position, index }, most = [0.5, 0.5, 0.5]) {
  const v = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [v(index[i]), v(index[i + 1]), v(index[i + 2])];
    sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  for (let i = 0; i < position.length; i++) assert.ok(Math.abs(position[i]) <= most[i % 3] + 1e-4, `within its cell: ${position[i]}`);
  return sum;
}

test('a golden brick and each jewel fill their cell, closed all round, with a stud that sits on top', () => {
  const gold = volumeOf(goldShape());
  assert.ok(gold > 0.97 && gold < 1, `gold: ${gold}`);
  for (const kind of Object.keys(CUTS)) {
    const v = volumeOf(jewelShape(kind));
    assert.ok(v > 0.8 && v < 0.99, `${kind}, its corners cut off: ${v}`);
  }
  for (const { position } of [goldStud(), jewelStud()]) {
    const ys = [...position].filter((_, i) => i % 3 === 1);
    assert.ok(Math.min(...ys) <= 0.5 && Math.max(...ys) > 0.55 && Math.max(...ys) < 0.7);
  }
});

test('a candy brick has a shape for every number of bites left, less of it each time', () => {
  assert.deepEqual(CANDY_KEYS, B.CANDY_BRICKS.map((id) => B.block(id).key));
  const amount = (kind) => {
    let sum = 0;
    for (const p of Object.values(bake(kind, 0.9, 0).parts)) sum += volumeOf(p, [0.52, 0.66, 0.52]);
    return sum;
  };
  assert.ok(PARTS.length);
  for (const key of CANDY_KEYS) {
    let last = Infinity;
    for (let left = BITES; left >= 0; left--) {
      const v = amount(brickKind(key, left));
      assert.ok(v > 0.05 && v < last - 0.01, `${key}, ${left} left: ${v} after ${last}`);
      last = v;
    }
    assert.ok(amount(studKind(key)) > 0.005);
  }
});

test('each dreamcatcher hangs inside its cell, against the wall behind it, and is a few meshes at most', () => {
  const materials = dreamMaterials();
  const seen = new Set();
  for (const { key } of DREAMS) {
    const model = dreamModel(materials, key);
    const box = new THREE.Box3().setFromObject(model);
    // (Its middle at the bottom of the cell's middle, as all models have it.)
    for (const [axis, from, to] of [['x', -0.5, 0.5], ['y', 0, 1], ['z', -0.5, 0.5]]) assert.ok(box.min[axis] >= from - 0.01 && box.max[axis] <= to + 0.01, `${key}: ${axis} from ${box.min[axis]} to ${box.max[axis]}`);
    assert.ok(box.max.y - box.min.y > 0.7, `${key} is a big one`);
    assert.ok(model.children.length <= 3, 'quick to draw');
    let corners = 0;
    for (const m of model.children) corners += m.geometry.index?.count ?? m.geometry.attributes.position.count;
    assert.ok(corners / 3 < 20_000, `${key}: ${corners / 3} triangles`);
    seen.add(corners);
    model.userData.tick(3);
  }
  assert.equal(seen.size, DREAMS.length, 'no two alike');
});
