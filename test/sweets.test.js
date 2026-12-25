// Real sweets: their blocks in the toy box, how each of them and of the real
// food and kitchen things (food.test.js) is made (as many pieces as there are
// to eat, inside its cell, its faces outward), what is eaten of one and when it
// is whole again, the one beside you, what the island tells everyone, the
// stickers for it, and what is drawn of it as it goes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf } from '../public/js/shared/arcade.js';
import * as B from '../public/js/shared/blocks.js';
import { furnitureDrop, modelBoxes } from '../public/js/shared/furniture.js';
import { blockPrice } from '../public/js/shared/grow.js';
import { XP_FOR } from '../public/js/shared/levels.js';
import { LightMap } from '../public/js/shared/light.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { STAT_KEYS, STICKERS, tastedKey } from '../public/js/shared/stickers.js';
import { FRESH_MS, SWEET_BACK_MS, SWEET_INFO, SWEET_KINDS, sweetNear, sweetOf, Sweets, treatInfo } from '../public/js/shared/sweets.js';
import { World } from '../public/js/shared/world.js';
import { meshChunk } from '../public/js/render/mesher.js';
import { bake, COARSE, FINE, memoryOf, PARTS, RECIPE_KINDS, trayOf } from '../public/js/render/sweets/recipes.js';

const THREE = await import('../public/vendor/three.module.js');
const { SWEET_DETAIL, SweetShow, frameSweet, oven, sweetModel } = await import('../public/js/render/sweets/index.js');
const { Terrain } = await import('../public/js/render/terrain.js');

test('real sweets come last in the Candy tab, one block or one for each way it can face, and are drawn as real models', () => {
  assert.ok(B.SWEETS.length >= 19, 'plenty of them');
  assert.deepEqual(B.blocksIn('candy').slice(-B.SWEETS.length), B.SWEETS, 'after the blocks of candy, together');
  assert.deepEqual(RECIPE_KINDS.slice(0, SWEET_KINDS.length), SWEET_KINDS, 'a recipe for each');
  assert.deepEqual(Object.keys(SWEET_INFO), SWEET_KINDS);
  assert.equal(new Set(B.SWEETS.map((id) => B.block(id).name)).size, B.SWEETS.length, 'each its own name');
  for (const id of B.SWEETS) {
    const { name, turns, real } = B.block(id);
    for (const front of turns ? [0, 1, 2, 3] : [0]) assert.equal(sweetOf(B.turnedTo(id, front)), real, `${name} is one whichever way it faces`);
    for (const [x0, y0, z0, x1, y1, z1] of modelBoxes(id, () => false)) assert.ok(x0 >= -0.01 && z0 >= -0.01 && y0 >= 0 && x1 <= 1.01 && y1 <= 1.01 && z1 <= 1.01, `its boxes inside its cell: ${name}`);
    assert.ok(furnitureDrop(id, B.TABLE) < 0 && furnitureDrop(id, B.PARTY_TABLE) < 0, `${name} stands down on a table`);
    assert.equal(furnitureDrop(id, B.STONE), 0);
    assert.ok(blockPrice(id) >= 6 && blockPrice(id) <= 15, `${name} costs a little on a Grow Island`);
  }
  assert.equal(sweetOf(B.CHOCOLATE), null, 'a block of chocolate is none');
  assert.equal(sweetOf(B.AIR), null);
  // The mesher leaves their boxes out and says where they stand.
  const w = new World({ W: 48, H: 16, D: 16, sea: 1 });
  B.SWEETS.slice(0, 14).forEach((id, i) => w.set(1 + i, 3, 6, id));
  const light = new LightMap(w);
  light.computeAll();
  const visuals = { faceLayer: new Int16Array(B.BLOCK_IDS * 3), tint: new Uint8Array(B.BLOCK_IDS * 3).fill(255), studTint: new Uint8Array(B.BLOCK_IDS * 3).fill(200) };
  assert.deepEqual(meshChunk(w, light, visuals, 0, 0).reals.map((r) => r[3]), B.SWEETS.slice(0, 14));
});

test('each sweet, food and kitchen thing is made of as many pieces as there are to eat, near or far, inside its cell and the right way out', () => {
  for (const kind of RECIPE_KINDS) {
    const { pieces } = treatInfo(kind);
    assert.equal(trayOf(kind, FINE).pieces, pieces, `${kind}, close up`);
    const tray = trayOf(kind, COARSE);
    assert.equal(tray.pieces, pieces, `${kind}, further off`);
    const { left, light, parts } = bake(kind, COARSE, pieces);
    assert.equal(left, pieces);
    const box = new THREE.Box3();
    let whole = 0;
    let volume = 0;
    for (const [part, p] of Object.entries(parts)) {
      assert.ok(PARTS.includes(part));
      const n = p.position.length / 3;
      for (const [name, size] of [['normal', 3], ['color', 3], ['finish', 4], ['micro', 4]]) assert.equal(p[name].length, n * size, `${kind}: ${name} for every corner`);
      if (light[part]) assert.equal(light[part].length, n, `${kind}: how light each corner is`);
      assert.ok(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite) && p.color.every((c) => c >= 0 && c <= 1), `${kind}: numbers that make sense`);
      assert.ok(p.index.every((i) => i < n), `${kind}: corners that are there`);
      // Which of its triangles are there with none, one, two and so on left.
      assert.equal(p.runs.length, pieces + 1);
      for (const [first, count] of p.runs) assert.ok(first >= 0 && first % 3 === 0 && count % 3 === 0 && first + count <= p.index.length, `${kind}: triangles that are there`);
      const [first, count] = p.runs[pieces];
      whole += count / 3;
      box.union(new THREE.Box3().setFromArray(p.position));
      // How much its faces hold, more than nothing when they face outward.
      const at = (i) => new THREE.Vector3().fromArray(p.position, p.index[i] * 3);
      if (part === 'solid') for (let i = first; i < first + count; i += 3) volume += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
    }
    // Every piece is something to see gone, and what it was on is left.
    const seen = (n) => Object.values(parts).map((p) => p.index.slice(p.runs[n][0], p.runs[n][0] + p.runs[n][1]).join()).join('|');
    for (let i = 0; i < pieces; i++) assert.notEqual(seen(i), seen(i + 1), `${kind}: there is a piece ${i + 1}`);
    assert.ok(Object.values(parts).some((p) => p.runs[0][1] > 0), `${kind}: something of it stays`);
    assert.ok(box.min.x >= -0.501 && box.max.x <= 0.501 && box.min.z >= -0.501 && box.max.z <= 0.501 && box.min.y >= -0.001 && box.max.y <= 1.001, `${kind} fits its cell: ${JSON.stringify(box)}`);
    assert.ok(volume > 0, `${kind}: its faces outward`);
    assert.ok(whole > 1000 && whole < 20_000, `${kind}: ${whole} triangles, not too many for a table of them`);
  }
});

test('a baked sweet can be handed from a worker to the page whole, and only its light again for fewer pieces', () => {
  const baked = bake('donuts', COARSE, 5);
  const memory = memoryOf(baked);
  assert.equal(new Set(memory).size, memory.length, 'no piece of memory twice: it could not be handed over');
  const got = structuredClone(baked, { transfer: memory });
  assert.ok(got.parts.solid.position.length > 0 && baked.parts.solid.position.length === 0, 'handed over, not copied');
  const less = bake('donuts', COARSE, 2, false);
  assert.equal(less.parts, null);
  assert.equal(less.light.solid.length, got.light.solid.length);
  assert.notDeepEqual(less.light.solid, got.light.solid, 'lighter where the others were');
});

test('eaten a piece at a time, and a fresh one soon after the last, or when nobody has had any for a while', () => {
  const sweets = new Sweets();
  const key = '1,2,3';
  const { pieces } = SWEET_INFO.donuts;
  assert.equal(sweets.left('donuts', key, 0), pieces);
  assert.equal(sweets.ateAt('donuts', key, 0), null);
  for (let left = pieces - 1; left >= 0; left--) assert.deepEqual(sweets.tap(B.DONUTS, key, 1000), { left });
  assert.equal(sweets.tap(B.DONUTS, key, 1001), null, 'none left');
  assert.equal(sweets.left('donuts', key, 1000 + FRESH_MS - 1), 0);
  assert.equal(sweets.left('donuts', key, 1000 + FRESH_MS), pieces, 'a fresh plate of them');
  sweets.tap(B.DONUTS, key, 9000);
  assert.equal(sweets.ateAt('donuts', key, 9500), 9000);
  assert.equal(sweets.left('donuts', key, 9000 + SWEET_BACK_MS - 1), pieces - 1);
  assert.equal(sweets.left('donuts', key, 9000 + SWEET_BACK_MS), pieces);
  // Another kind put down where one was is whole; and nothing else is eaten.
  sweets.tap(B.DONUTS, key, 200_000);
  assert.equal(sweets.left('pudding', key, 200_001), SWEET_INFO.pudding.pieces);
  assert.equal(sweets.tap(B.BIRTHDAY_CAKE, key, 1), null);
  assert.equal(sweets.tap(B.AIR, key, 1), null);
});

test('a page hears how much is left, within reason, whoever sends it', () => {
  const page = new Sweets();
  const cake = B.turnedTo(B.SHORTCAKE, 2);
  assert.ok(page.hear(cake, 'a', { left: 2 }, 50));
  assert.equal(page.left('shortcake', 'a', 60), 2);
  page.hear(cake, 'a', { left: 99 }, 50);
  assert.equal(page.left('shortcake', 'a', 60), SWEET_INFO.shortcake.pieces - 1);
  page.hear(cake, 'a', { left: -4 }, 50);
  assert.equal(page.left('shortcake', 'a', 60), 0);
  assert.equal(page.hear(cake, 'b', { left: 'lots' }, 50), false);
  assert.equal(page.hear(B.STONE, 'b', { left: 1 }, 50), false, 'nothing to eat there');
  assert.equal(page.left('shortcake', 'b', 60), SWEET_INFO.shortcake.pieces);
});

test('the sweet beside you: the nearest with any left, up on its table too, and from your seat', () => {
  const w = new World({ W: 24, H: 24, D: 24, sea: 1 });
  const sweets = new Sweets();
  w.set(10, 5, 10, B.TABLE);
  w.set(10, 6, 10, B.turnedTo(B.CHOCOLATES, 1));
  w.set(14, 5, 10, B.PUDDING);
  const near = (x, z, seated = false, now = 0) => sweetNear(w, { x, y: 5, z }, sweets, now, seated);
  assert.deepEqual(near(11.5, 10.5), { x: 10, y: 6, z: 10, kind: 'sweet', sweet: 'chocolates', key: '10,6,10' });
  assert.equal(near(13, 10.5).sweet, 'pudding');
  assert.equal(near(5, 5), null, 'too far');
  assert.equal(near(10.5, 13.5), null, 'three off, standing');
  assert.equal(near(10.5, 13.5, true).sweet, 'chocolates', 'but not sitting at the table');
  for (let i = 0; i < SWEET_INFO.pudding.pieces; i++) sweets.tap(B.PUDDING, keyOf(14, 5, 10), 1);
  assert.equal(near(14.5, 12, false, 2), null, 'all gone');
  assert.equal(near(14.5, 12, false, 1 + FRESH_MS).sweet, 'pudding');
});

test('the island tells everyone who had a piece, from up close only, and nothing for what is not there', () => {
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42 });
  const conn = () => {
    const c = { inbox: [] };
    c.send = (text) => c.inbox.push(JSON.parse(text));
    c.close = () => {};
    c.all = () => c.inbox.filter((m) => m.t === 'sweet');
    room.attach(c);
    room.receive(c, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'cat' } });
    return c;
  };
  const a = conn();
  const b = conn();
  const pid = a.inbox.find((m) => m.t === 'welcome').you;
  const p = room.players.get(pid);
  const [x, z] = [Math.floor(p.s[0]) + 2, Math.floor(p.s[2])];
  const y = room.world.top(x, z) + 1;
  room.world.set(x, y, z, B.MACARONS);
  p.s = [x - 0.5, y, z + 0.5];
  room.receive(a, { t: 'sweet', at: [x, y, z] });
  assert.deepEqual(b.all(), [{ t: 'sweet', pid, at: [x, y, z], left: SWEET_INFO.macarons.pieces - 1 }]);
  assert.deepEqual(a.all(), b.all(), 'back to whoever ate it too');
  for (let i = 0; i < 20; i++) room.receive(a, { t: 'sweet', at: [x, y, z] });
  assert.equal(b.all().at(-1).left, 0);
  const told = b.all().length;
  assert.equal(told, SWEET_INFO.macarons.pieces, 'no more than there were');
  // Nothing for what is not there, what makes no sense or from far away.
  room.world.set(x, y, z + 1, B.CUPCAKES);
  room.receive(a, { t: 'sweet', at: [x - 2, y + 2, z] });
  room.receive(a, { t: 'sweet' });
  room.receive(a, { t: 'sweet', at: [x, y] });
  room.receive(a, { t: 'sweet', at: ['a', 2, 3] });
  p.s = [x + 12, y, z];
  room.receive(a, { t: 'sweet', at: [x, y, z + 1] });
  p.s = [x, y + 8, z];
  room.receive(a, { t: 'sweet', at: [x, y, z + 1] });
  assert.equal(b.all().length, told);
  p.s = [x, y, z];
  room.receive(a, { t: 'sweet', at: [x, y, z + 1] });
  assert.equal(b.all().length, told + 1);
});

test('stickers and XP for sweets, each kind tasted kept by a name the keeper takes', () => {
  assert.ok(STAT_KEYS.includes('sweets'));
  assert.ok(XP_FOR.sweets.xp > 0 && XP_FOR.sweets.cap > 0, 'up to a point: they are easy to come by');
  for (const kind of SWEET_KINDS) {
    assert.ok(STAT_KEYS.includes(tastedKey(kind)), `${kind} is counted`);
    assert.match(tastedKey(kind), /^[a-z]{1,24}$/i);
  }
  assert.equal(new Set(SWEET_KINDS.map(tastedKey)).size, SWEET_KINDS.length);
  const has = (key, stats) => Boolean(STICKERS.find((s) => s.key === key).test(stats));
  assert.ok(has('sweet-tooth', { sweets: 10 }) && !has('sweet-tooth', { sweets: 9 }));
  const all = Object.fromEntries(SWEET_KINDS.map((k) => [tastedKey(k), 1]));
  assert.ok(has('taste-tester', all));
  assert.ok(!has('taste-tester', { ...all, [tastedKey('bingsu')]: 0 }) && !has('taste-tester', {}));
});

// What the renderer does each frame, `t` seconds on: the oven baked till
// nothing is left in it, as there is no worker here.
const baked = (show, model, t, eye) => {
  for (let i = 0; i < 20; i++) {
    show.look(eye);
    model.userData.tick(t);
  }
};
const triangles = (model) => {
  let n = 0;
  model.traverse((o) => o.isMesh && o.visible && (n += o.geometry.drawRange.count / 3));
  return n;
};

test('one on the island shows once it is baked, goes as it is eaten and comes back whole', () => {
  const show = new SweetShow();
  const sweets = new Sweets();
  const key = keyOf(5, 3, 6);
  const model = show.model('donuts', [5, 3, 6], sweets);
  model.position.set(5.5, 3, 6.5);
  const far = new THREE.Vector3(5, 4, 20);
  assert.equal(model.userData.together, true, 'on the renderer’s own clock, with what the island says');
  model.userData.tick(1);
  assert.ok(!show.ready && triangles(model) === 0, 'still in the oven');
  baked(show, model, 1, far);
  assert.ok(show.ready);
  const whole = triangles(model);
  assert.ok(whole > 1000);
  let was = whole;
  for (let i = 0; i < SWEET_INFO.donuts.pieces; i++) {
    sweets.tap(B.DONUTS, key, 2000);
    baked(show, model, 2.1, far);
    assert.ok(triangles(model) < was, `donut ${i + 1} gone`);
    was = triangles(model);
  }
  assert.ok(was > 0, 'the plate is still there');
  model.userData.tick(2 + FRESH_MS / 1000);
  assert.equal(triangles(model), whole, 'a fresh plate of them');
  // A chunk drawn again in the middle of it shows it just the same, at once.
  sweets.tap(B.DONUTS, key, 9000);
  const again = show.model('donuts', [5, 3, 6], sweets);
  again.userData.tick(9.1);
  assert.ok(triangles(again) > 0 && triangles(again) < whole);
  // The chunk gone, so are they.
  model.userData.dispose();
  again.userData.dispose();
  assert.equal(show.models.size, 0);
});

test('only the few nearest are drawn finely, by the picture quality, and none too far off to see', () => {
  const show = new SweetShow();
  const sweets = new Sweets();
  const row = Array.from({ length: 10 }, (_, i) => {
    const m = show.model('macarons', [i, 3, 6], sweets);
    m.position.set(i * 0.2, 3, 6);
    return m;
  });
  const fine = () => row.filter((m) => m.userData.fine).length;
  const eye = new THREE.Vector3(0, 3, 6);
  show.look(eye, SWEET_DETAIL.high);
  assert.equal(fine(), SWEET_DETAIL.high.most);
  assert.ok(row[0].userData.fine && !row[9].userData.fine, 'the nearest');
  show.look(eye, SWEET_DETAIL.medium);
  assert.equal(fine(), SWEET_DETAIL.medium.most);
  show.look(eye, SWEET_DETAIL.low);
  assert.equal(fine(), 0);
  show.look(new THREE.Vector3(0, 3, 20), SWEET_DETAIL.high);
  assert.equal(fine(), 0, 'none from across the garden');
  assert.ok(row.every((m) => m.visible));
  show.look(new THREE.Vector3(0, 3, 90), SWEET_DETAIL.high);
  assert.ok(row.every((m) => !m.visible));
  assert.deepEqual(Object.keys(SWEET_DETAIL), ['high', 'medium', 'low'], 'for each quality there is');
});

test('a sweet fills its picture in the toy box, its front to you', () => {
  for (const kind of ['bingsu', 'chocolates', 'cookies', 'tanghulu']) {
    const model = sweetModel(kind, { now: true });
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
    frameSweet(model, camera, 0.4);
    camera.updateMatrixWorld(true);
    model.updateMatrixWorld(true);
    let most = 0;
    model.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const at = o.geometry.attributes.position;
      const p = new THREE.Vector3();
      for (let i = 0; i < at.count; i++) {
        p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).project(camera);
        most = Math.max(most, Math.abs(p.x), Math.abs(p.y));
      }
    });
    assert.ok(most <= 1 && most > 0.93, `${kind} fills it to ${most.toFixed(2)}`);
    // (Its front is its -z side, and the camera is out along +z.)
    const front = new THREE.Vector3(0, 0, -1).transformDirection(model.matrixWorld);
    assert.ok(front.z > 0.9);
  }
  assert.ok(!oven.worker, 'baked here: there is no worker in a test');
});

test('an island handed from one drawing to another, as over a sea bridge, keeps its sweets and cakes going', () => {
  const lists = () => ({ chunks: new Map(), dirty: new Set(), tanks: new Map(), campfires: new Map(), banners: new Set(), feet: new Set() });
  const from = { ...lists(), party: {}, sweets: new Sweets(), sweetShow: new SweetShow() };
  const { party, sweets, sweetShow } = from;
  const to = { ...lists(), group: new THREE.Group(), party: {}, sweets: new Sweets(), sweetShow: new SweetShow() };
  from.chunks.set('0,0', { group: new THREE.Group() });
  Terrain.prototype.moveChunks(from, to);
  assert.ok(to.chunks.has('0,0') && to.party === party && to.sweets === sweets && to.sweetShow === sweetShow, 'what its models go by goes with them');
});
