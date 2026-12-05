// Micro bricks (shared/micro.js): eight to a block's side, in MICRO blocks
// that only come of them; kept as text; aimed at through the blocks they are
// in; put down, taken away and painted a plate at a time; drawn with only
// their outsides; and the island changing them for someone near, passing
// them on, putting back what it would not change, telling newcomers, saving
// them, and giving back a whole block of them on Undo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { applyMicro, currentMicro, decodeMicro, encodeMicro, MAX_MICRO, MAX_MICRO_EDIT, MICRO_CELLS, MICRO_COLOR_COUNT, MICRO_N, microAt, microBrush, microEdit, microIndex, microRaycast, packMicro, unpackMicro, validMicro } from '../public/js/shared/micro.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { validCells } from '../public/js/shared/tools.js';
import { World } from '../public/js/shared/world.js';
import { meshChunk } from '../public/js/render/mesher.js';

const N = MICRO_N;

function ground() {
  const w = new World({ W: 16, H: 16, D: 16, sea: 1 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 4; y++) w.set(x, y, z, B.STONE);
  return w;
}
const solid = (id) => id !== B.AIR;
const count = (w) => [...w.micro.values()].reduce((n, g) => n + g.filter(Boolean).length, 0);

test('a block of micro bricks is solid furniture, never opaque, out of the toy box, and no plain edit puts one down', () => {
  const d = B.BLOCKS[B.MICRO];
  assert.equal(d.kind, 'furniture');
  assert.ok(B.SOLID[B.MICRO] && !B.OPAQUE[B.MICRO]);
  assert.equal(d.category, null);
  const w = ground();
  assert.equal(validCells(w, [5, 4, 5, B.MICRO]), null);
  assert.ok(validCells(w, [5, 4, 5, B.AIR]));
  assert.equal(N * N * N, MICRO_CELLS);
});

test('micro bricks are kept as short text and read back exactly; anything else is not', () => {
  const grid = new Uint8Array(MICRO_CELLS);
  assert.deepEqual(decodeMicro(encodeMicro(grid)), grid);
  for (let i = 0; i < MICRO_CELLS; i++) grid[i] = i % (MICRO_COLOR_COUNT + 1);
  assert.deepEqual(decodeMicro(encodeMicro(grid)), grid, 'every colour, all mixed up');
  assert.ok(encodeMicro(new Uint8Array(MICRO_CELLS).fill(4)).length < 20, 'one colour all through is a few runs');
  for (const bad of [null, 7, '', 'AAAA', encodeMicro(grid).slice(0, 12), btoa(String.fromCharCode(255, MICRO_COLOR_COUNT + 1, 255, 1, 2, 1)), 'A'.repeat(3000)]) assert.equal(decodeMicro(bad), null, String(bad).slice(0, 16));
});

test('a micro brick put down in air makes a block of them; the last one taken away leaves air again', () => {
  const w = ground();
  const heard = [];
  w.onMicro = (...at) => heard.push(at);
  const g = [5 * N + 2, 4 * N, 5 * N + 3];
  const { done, cells } = applyMicro(w, [...g, 7]);
  assert.deepEqual(done, [...g, 7]);
  assert.deepEqual(cells, [5, 4, 5, B.MICRO]);
  assert.equal(w.get(5, 4, 5), B.MICRO);
  assert.equal(microAt(w, ...g), 7);
  assert.equal(microAt(w, g[0], g[1] - 1, g[2]), -1, 'the stone under it counts as filled');
  assert.deepEqual(heard, [[5, 4, 5]]);
  // Not into stone, and not where it may not go.
  assert.equal(applyMicro(w, [5 * N, 3 * N, 5 * N, 7]).done.length, 0);
  assert.equal(applyMicro(w, [6 * N, 4 * N, 6 * N, 7], () => false).done.length, 0);
  assert.deepEqual(applyMicro(w, [...g, 0]).cells, [5, 4, 5, B.AIR]);
  assert.equal(w.micro.size, 0);
  // Picked up whole, its micro bricks go with it.
  applyMicro(w, [...g, 7]);
  w.set(5, 4, 5, B.AIR);
  assert.equal(w.micro.size, 0);
});

test('a change is checked: whole numbers, colours there are, inside the island, not too many', () => {
  const w = ground();
  assert.ok(validMicro(w, [40, 32, 40, 1]));
  for (const bad of [null, [], [40, 32, 40], [40, 32, 40, -1], [40, 32, 40, MICRO_COLOR_COUNT + 1], [40.5, 32, 40, 1], [-1, 32, 40, 1], [40, 2, 40, 1], [40, 32, 16 * N, 1], Array(4 * (MAX_MICRO_EDIT + 1)).fill(40)]) {
    assert.equal(validMicro(w, bad), null, JSON.stringify(bad).slice(0, 40));
  }
});

test('an island keeps so many blocks of micro bricks and no more', () => {
  const w = new World({ W: 128, H: 16, D: 128, sea: 1 });
  let made = 0;
  for (let x = 0; x < 128 && made <= MAX_MICRO; x++) for (let z = 0; z < 128 && made <= MAX_MICRO; z += 2, made++) applyMicro(w, [x * N, 4 * N, z * N, 1]);
  assert.equal(w.micro.size, MAX_MICRO);
});

test('the ray finds the micro brick it meets in a block of them, goes on through the empty part, and stops on plain blocks at the micro brick under the point', () => {
  const w = ground();
  // A post in one corner of the block over (5, 3, 5).
  for (let y = 0; y < N; y++) applyMicro(w, [5 * N, 4 * N + y, 5 * N, 3]);
  const down = (x, z) => microRaycast(w, x, 9, z, 0, -1, 0, 20, solid);
  const post = down(5.05, 5.05);
  assert.equal(post.id, B.MICRO);
  assert.deepEqual(post.micro, { g: [5 * N, 5 * N - 1, 5 * N], n: [0, 1, 0] });
  const past = down(5.9, 5.9);
  assert.equal(past.id, B.STONE, 'through the empty part of the block');
  assert.deepEqual([past.x, past.y, past.z], [5, 3, 5]);
  assert.deepEqual(past.micro, { g: [5 * N + 7, 4 * N - 1, 5 * N + 7], n: [0, 1, 0] });
  // From the side, at the post.
  const side = microRaycast(w, 2, 4.5, 5.05, 1, 0, 0, 20, solid);
  assert.equal(side.id, B.MICRO);
  assert.deepEqual(side.micro.n, [-1, 0, 0]);
  assert.equal(side.micro.g[0], 5 * N);
});

test('a plate is put down in front of the side tapped, taken away and painted in it, lined up on the micro grid', () => {
  const hit = { g: [41, 31, 45], n: [0, 1, 0] };
  const add = microBrush(hit, 'add', 4, 2);
  assert.equal(add.length / 4, 16);
  for (let i = 0; i < add.length; i += 4) {
    assert.equal(add[i + 1], 32, 'on top of the side tapped');
    assert.ok(add[i] >= 40 && add[i] < 44 && add[i + 2] >= 44 && add[i + 2] < 48, 'lined up on fours');
    assert.equal(add[i + 3], 2);
  }
  const off = microBrush(hit, 'remove', 2, 9);
  assert.deepEqual(off, [40, 31, 44, 0, 40, 31, 45, 0, 41, 31, 44, 0, 41, 31, 45, 0]);
  assert.deepEqual(microBrush({ g: [1, 2, 3], n: [0, 0, 0] }, 'add', 1, 1), []);
  // Only what changes: nothing added where there is something, nothing
  // painted or taken away where there is none, and plain blocks untouched.
  const w = ground();
  applyMicro(w, [40, 32, 44, 5]);
  const plate = microBrush({ g: [40, 31, 44], n: [0, 1, 0] }, 'add', 2, 5);
  assert.equal(microEdit(w, plate, 'add').length / 4, 3);
  const paint = microBrush({ g: [40, 32, 44], n: [0, 1, 0] }, 'paint', 2, 8);
  assert.deepEqual(microEdit(w, paint, 'paint'), [40, 32, 44, 8]);
  assert.deepEqual(microEdit(w, microBrush({ g: [40, 31, 44], n: [0, 1, 0] }, 'remove', 1, 0), 'remove'), [], 'stone is no micro brick');
  assert.deepEqual(currentMicro(w, [40, 32, 44, 0, 41, 32, 44, 0, 40, 31, 44, 0]), [40, 32, 44, 5, 41, 32, 44, 0, 40, 31, 44, 0]);
});

test('blocks of micro bricks are packed and unpacked with the world, and one left empty goes', () => {
  const w = ground();
  applyMicro(w, [40, 32, 40, 1, 47, 39, 47, 2, 60, 32, 60, 3]);
  const rows = packMicro(w);
  assert.equal(rows.length, 2);
  const copy = w.clone();
  assert.equal(copy.micro.size, 2);
  copy.micro.clear();
  copy.set(9, 9, 9, B.MICRO);
  unpackMicro(copy, [...rows, [1, 4, 1, rows[0][3]], [2, 4, 2, 'oops'], 'nonsense']);
  assert.equal(microAt(copy, 47, 39, 47), 2);
  assert.equal(microAt(copy, 60, 32, 60), 3);
  assert.equal(copy.micro.size, 2);
  assert.equal(copy.get(9, 9, 9), B.AIR, 'a block of them with none is air');
});

test('only the outsides of micro bricks are drawn, smaller than a block', () => {
  const w = ground();
  const cube = [];
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 2; z++) cube.push(40 + x, 32 + y, 40 + z, 1);
  applyMicro(w, cube);
  const light = { skyAt: () => 15, lampAt: () => 0 };
  const visuals = { faceLayer: new Uint16Array(B.BLOCK_IDS * 3), tint: new Uint8Array(B.BLOCK_IDS * 3), studTint: new Uint8Array(B.BLOCK_IDS * 3), layers: new Map() };
  const before = meshChunk(ground(), light, visuals, 0, 0).opaque.verts;
  const { opaque } = meshChunk(w, light, visuals, 0, 0);
  // A 2×2×2 cube: 6 sides of 4 faces each, but the 4 on the stone (the
  // stone's top still drawn: a block of micro bricks is not opaque).
  assert.equal(opaque.verts - before, (6 * 4 - 4) * 4);
  let found = false;
  for (let i = 0; i < opaque.pos.length; i += 3) {
    const [x, y, z] = [opaque.pos[i], opaque.pos[i + 1], opaque.pos[i + 2]];
    if (x >= 5 && x <= 5.25 + 1e-6 && y >= 4 && y <= 4.25 + 1e-6 && z >= 5 && z <= 5.25 + 1e-6) found = true;
  }
  assert.ok(found, 'quarter of a block across');
});

function island() {
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42 });
  const conn = () => {
    const c = { inbox: [] };
    c.send = (text) => c.inbox.push(JSON.parse(text));
    c.close = () => {};
    c.all = (t) => c.inbox.filter((m) => m.t === t);
    room.attach(c);
    room.receive(c, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'cat' } });
    return c;
  };
  const a = conn();
  const b = conn();
  const pid = a.inbox.find((m) => m.t === 'welcome').you;
  const p = room.players.get(pid);
  const [x, z] = [Math.floor(p.s[0]) + 3, Math.floor(p.s[2])];
  const y = room.world.top(x, z) + 1;
  for (let dy = 0; dy < 3; dy++) room.world.set(x, y + dy, z, B.AIR);
  for (const q of room.players.values()) q.s = [x - 2.5, y, z + 0.5, 0, 0, 0];
  return { room, conn, a, b, pid, p, x, y, z };
}

test('the island changes micro bricks for someone near, passes them on, and puts back what it would not change', () => {
  const { room, a, b, pid, p, x, y, z } = island();
  const v = [x * N + 1, y * N, z * N + 1, 4, x * N + 2, y * N, z * N + 1, 4];
  room.receive(a, { t: 'micro', v });
  assert.deepEqual(b.all('micro'), [{ t: 'micro', by: pid, v }]);
  assert.equal(a.all('micro').length, 0, 'nothing back to the one who did it');
  assert.equal(room.world.get(x, y, z), B.MICRO);
  // Not into someone standing there: told back as it is.
  room.receive(a, { t: 'micro', v: [(x - 3) * N + 4, y * N + 2, z * N + 4, 1] });
  assert.deepEqual(a.all('micro').at(-1).v, [(x - 3) * N + 4, y * N + 2, z * N + 4, 0]);
  assert.equal(room.world.get(x - 3, y, z), B.AIR);
  // Nothing from too far away, nor anything that is no change.
  for (const bad of [{ v: 'lots' }, { v: [x * N, y * N, z * N, 99] }]) room.receive(a, { t: 'micro', ...bad });
  p.s = [x + 40, y, z, 0, 0, 0];
  room.receive(a, { t: 'micro', v: [x * N, y * N, z * N, 2] });
  assert.equal(microAt(room.world, x * N, y * N, z * N), 0);
  assert.equal(b.all('micro').length, 1);
  // Only the owner builds: put back as it is.
  p.s = [x - 2.5, y, z + 0.5, 0, 0, 0];
  room.settings.build = 'host';
  const other = [...room.players.values()].find((q) => q.id !== room.host);
  const who = other.id === pid ? a : b;
  room.receive(who, { t: 'micro', v: [x * N + 1, y * N, z * N + 1, 0] });
  assert.equal(microAt(room.world, x * N + 1, y * N, z * N + 1), 4);
  assert.deepEqual(who.all('micro').at(-1).v, [x * N + 1, y * N, z * N + 1, 4]);
});

test('newcomers are told of the micro bricks, the island saves them, and Undo can put a whole block of them back', () => {
  const { room, conn, a, b, x, y, z } = island();
  room.receive(a, { t: 'micro', v: [x * N + 3, y * N + 3, z * N + 3, 9] });
  const told = conn().inbox.find((m) => m.t === 'welcome').micro;
  assert.equal(told.length, 1);
  assert.deepEqual(told[0].slice(0, 3), [x, y, z]);
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  const again = new Room({ save });
  assert.equal(microAt(again.world, x * N + 3, y * N + 3, z * N + 3), 9);
  // Picked up whole, then put back by Undo.
  const text = told[0][3];
  room.world.set(x, y, z, B.AIR);
  assert.equal(room.exportSave().micro, undefined, 'none saved');
  room.receive(a, { t: 'micro', put: [[x, y, z, text]] });
  assert.equal(microAt(room.world, x * N + 3, y * N + 3, z * N + 3), 9);
  assert.deepEqual(b.all('micro').at(-1).put, [[x, y, z, text]]);
  // Not over something there, nor nonsense: put right as it is.
  room.receive(a, { t: 'micro', put: [[x, y, z, text], [x, y + 1, z, 'nonsense']] });
  assert.deepEqual(a.all('edit').at(-1).cells, [x, y, z, B.MICRO, x, y + 1, z, B.AIR]);
});
