// The firework: a paper rocket in the Building tab of the toy box, put down
// as a block and lit with a tap (or Q), then a fizzing fuse, a whistle
// straight up and a burst of coloured sparks told to everyone on the island —
// all show: it digs nothing, breaks nothing built, planted or furnished, and
// never touches a player.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';

function clock(start = 1_000_000) {
  const c = { t: start };
  c.now = () => c.t;
  c.advance = (ms) => (c.t += ms);
  return c;
}

function conn() {
  const c = { inbox: [], closed: false };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => (c.closed = true);
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  return c;
}

function makeRoom(opts = {}) {
  const time = clock();
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42, now: time.now, random: () => 0.5, ...opts });
  return { room, time };
}

function join(room, extra = {}) {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' }, ...extra });
  return c;
}

// Put a firework down on the ground at (x, z), as a player's build edit does.
function putDown(room, c, x, z, seq = 1) {
  const top = room.world.top(x, z);
  room.edit(c, room.clients.get(c), room.players.get(1), { seq, kind: 'build', cells: [x, top + 1, z, B.FIREWORK] });
  return { x, y: top + 1, z };
}

test('a firework tapped from a few steps back lights, as far as a tap on any block reaches', () => {
  const { room } = makeRoom();
  const a = join(room);
  const at = putDown(room, a, 12, 12);
  // Ten blocks off and a little below, where a page's tap still reaches
  // (tools.js REACH), though a machine is used from right beside it.
  room.receive(a, { t: 'm', s: [at.x + 10.5, at.y - 2, at.z + 0.5, 0, 0, 0] });
  a.inbox.length = 0;
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  assert.equal(a.inbox.filter((m) => m.t === 'fx' && m.kind === 'fw-light').length, 1, 'lit from ten blocks off');
});

test('the firework sits in the toy box beside the Mining Bomb', () => {
  const def = B.block(B.FIREWORK);
  assert.equal(def.name, 'Firework');
  assert.equal(def.category, 'building');
  const building = B.blocksIn('building');
  assert.ok(building.includes(B.FIREWORK), 'in the Building tab');
  assert.equal(building.indexOf(B.FIREWORK), building.indexOf(B.BOMB) + 1, 'right after the Mining Bomb');
  // Its picture has no background, so it is drawn as crossed pictures, as rails are, not a cube.
  assert.equal(def.kind, 'plant');
  assert.equal(B.OPAQUE[B.FIREWORK], 0);
});

test('a lit firework fizzes, then rises and bursts for everyone, digging nothing', () => {
  const { room, time } = makeRoom();
  const a = join(room);
  const b = join(room);
  const w = room.world;
  const at = putDown(room, a, 12, 12);
  assert.equal(w.get(at.x, at.y, at.z), B.FIREWORK, 'the firework is down');
  // What stands round it, all to be left standing: a toy brick, farmland, a
  // planted flower and furniture.
  w.set(11, at.y, 12, B.TOY_BRICKS[0]);
  w.set(13, at.y, 12, B.FARMLAND);
  w.set(11, at.y, 11, B.TULIP);
  w.set(13, at.y, 11, B.CHAIR);
  // Someone further off than a tap reaches cannot light it.
  room.receive(b, { t: 'm', s: [at.x + 30.5, at.y, at.z + 0.5, 0, 0, 0] });
  room.receive(b, { t: 'firework', at: [at.x, at.y, at.z] });
  assert.equal(b.inbox.some((m) => m.t === 'fx' && m.kind === 'fw-light'), false, 'too far away to light it');
  // Walk up beside it and tap it, as play does.
  room.receive(a, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  a.inbox.length = 0;
  b.inbox.length = 0;
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  for (const c of [a, b]) {
    const lit = c.inbox.filter((m) => m.t === 'fx' && m.kind === 'fw-light');
    assert.equal(lit.length, 1, 'the fuse catching is told, once');
    assert.equal(lit[0].x, at.x + 0.5, 'at the firework');
    assert.equal(lit[0].y, at.y + 1.1, 'at its fuse');
  }
  // The fuse: its spark fizzles for everyone while it waits, as a bomb's does.
  a.inbox.length = 0;
  time.advance(500);
  room.tick();
  assert.equal(w.get(at.x, at.y, at.z), B.FIREWORK, 'still fizzing');
  assert.ok(a.inbox.some((m) => m.t === 'fx' && m.kind === 'fuse'), 'the fizzing spark is told');
  // Then it goes up: the block goes with it, and the flight and burst are told.
  const before = [];
  for (let x = 0; x < w.W; x++) for (let z = 0; z < w.D; z++) for (let y = 1; y < w.H; y++) before.push(w.get(x, y, z));
  time.advance(2500);
  room.tick();
  assert.equal(w.get(at.x, at.y, at.z), B.AIR, 'the firework has gone up');
  const edit = a.inbox.find((m) => m.t === 'edit' && m.kind === 'pick');
  assert.ok(edit, 'the block going is told as an edit');
  assert.equal(edit.by, 0, 'by the island itself');
  assert.deepEqual(edit.cells, [at.x, at.y, at.z, B.AIR], 'one cell, and only it');
  const up = a.inbox.find((m) => m.t === 'fx' && m.kind === 'firework');
  assert.ok(up, 'the flight and burst are told');
  assert.equal(up.x, at.x + 0.5, 'over where it stood');
  assert.equal(up.z, at.z + 0.5, 'over where it stood');
  assert.ok(up.y > at.y + 10, 'high over the island');
  assert.equal(up.fy, at.y + 1.1, 'from where it stood');
  assert.ok(Number.isInteger(up.color) && up.color >= 0 && up.color <= 359, `a hue of the wheel (${up.color})`);
  assert.ok(up.flight >= 1000, 'a flight of its own');
  assert.equal(up.by, 1, 'the tap was the first player\'s');
  assert.equal(b.inbox.some((m) => m.t === 'fx' && m.kind === 'firework'), true, 'everyone sees it');
  assert.equal(a.inbox.some((m) => m.t === 'fx' && (m.kind === 'blast' || m.kind === 'kaboom')), false, 'no blast of any kind');
  // Nothing else in the whole island changed, and what stands round it stands.
  const after = [];
  for (let x = 0; x < w.W; x++) for (let z = 0; z < w.D; z++) for (let y = 1; y < w.H; y++) after.push(w.get(x, y, z));
  const changed = [];
  for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) changed.push(i);
  assert.equal(changed.length, 1, 'the firework alone went');
  assert.equal(B.block(w.get(11, at.y, 12)).key, 'brick-red', 'a toy brick stands');
  assert.equal(w.get(13, at.y, 12), B.FARMLAND, 'farmland stands');
  assert.equal(w.get(11, at.y, 11), B.TULIP, 'a planted flower stands');
  assert.equal(w.get(13, at.y, 11), B.CHAIR, 'furniture stands');
  // The player beside it is as they were.
  const p = room.players.get(1);
  assert.equal(p.hp, p.maxHp, 'nobody is harmed');
});

test('a second tap at a burning fuse does nothing', () => {
  const { room, time } = makeRoom();
  const a = join(room);
  const w = room.world;
  const at = putDown(room, a, 12, 12);
  room.receive(a, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  a.inbox.length = 0;
  // The fuse is burning: tapping it again changes nothing.
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  assert.equal(a.inbox.some((m) => m.t === 'fx' && m.kind === 'fw-light'), false, 'no second fuse');
  time.advance(2500);
  room.tick();
  const ups = a.inbox.filter((m) => m.t === 'fx' && m.kind === 'firework');
  assert.equal(ups.length, 1, 'it rises once');
  assert.equal(w.get(at.x, at.y, at.z), B.AIR, 'and is gone');
});

test('lighting anything but a firework does nothing', () => {
  const { room, time } = makeRoom();
  const a = join(room);
  const w = room.world;
  const at = putDown(room, a, 12, 12);
  room.receive(a, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  a.inbox.length = 0;
  room.receive(a, { t: 'firework', at: [12, 0, 12] });
  assert.equal(a.inbox.length, 0, 'the island floor is no firework');
  room.receive(a, { t: 'firework', at: [12.5, at.y, 12.5] });
  room.receive(a, { t: 'firework', at: [] });
  assert.equal(a.inbox.length, 0, 'nothing is told');
  time.advance(2500);
  room.tick();
  assert.equal(w.get(at.x, at.y, at.z), B.FIREWORK, 'the firework is still waiting');
});

test('a firework picked up before it goes off never rises', () => {
  const { room, time } = makeRoom();
  const a = join(room);
  const w = room.world;
  const at = putDown(room, a, 12, 12);
  room.receive(a, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  // Undo (or a right-click) takes it away while its fuse still burns.
  room.edit(a, room.clients.get(a), room.players.get(1), { seq: 2, kind: 'pick', cells: [at.x, at.y, at.z, B.AIR] });
  assert.equal(w.get(at.x, at.y, at.z), B.AIR, 'taken away');
  a.inbox.length = 0;
  time.advance(4000);
  room.tick();
  assert.equal(a.inbox.some((m) => m.t === 'fx' && m.kind === 'firework'), false, 'nothing rises');
});

test('a firework saved with the island is still there, unlit, to be lit again', () => {
  const { room, time } = makeRoom();
  const a = join(room);
  const at = putDown(room, a, 12, 12);
  room.receive(a, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  room.receive(a, { t: 'firework', at: [at.x, at.y, at.z] });
  // Saved (the host left) with its fuse burning: it comes back unlit.
  const again = new Room({ save: room.exportSave(), now: time.now, random: () => 0.5 });
  const b = join(again);
  const w = again.world;
  assert.equal(w.get(at.x, at.y, at.z), B.FIREWORK, 'saved with the island, unlit');
  time.advance(4000);
  again.tick();
  assert.equal(w.get(at.x, at.y, at.z), B.FIREWORK, 'nothing rises on its own');
  // It can be lit again, and bursts for whoever is there.
  again.receive(b, { t: 'm', s: [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0] });
  again.receive(b, { t: 'firework', at: [at.x, at.y, at.z] });
  time.advance(4000);
  again.tick();
  assert.equal(w.get(at.x, at.y, at.z), B.AIR, 'it has gone up');
  assert.equal(b.last('fx')?.kind, 'firework', 'with its burst');
});

test('each burst is a colour of its own', () => {
  // A room whose dice never come up the same twice in a row.
  let roll = 0;
  const { room, time } = makeRoom({ random: () => (roll = (roll + 37) % 97) / 97 });
  const a = join(room);
  const first = putDown(room, a, 12, 12);
  const second = putDown(room, a, 20, 12, 2);
  room.receive(a, { t: 'm', s: [first.x + 1.5, first.y, first.z + 0.5, 0, 0, 0] });
  room.receive(a, { t: 'firework', at: [first.x, first.y, first.z] });
  time.advance(4000);
  room.tick();
  room.receive(a, { t: 'm', s: [second.x + 1.5, second.y, second.z + 0.5, 0, 0, 0] });
  room.receive(a, { t: 'firework', at: [second.x, second.y, second.z] });
  time.advance(4000);
  room.tick();
  const colors = a.inbox.filter((m) => m.t === 'fx' && m.kind === 'firework').map((m) => m.color);
  assert.equal(colors.length, 2, 'two bursts');
  assert.notEqual(colors[0], colors[1], 'each a colour of its own');
  for (const c of colors) assert.ok(Number.isInteger(c) && c >= 0 && c <= 359, `a hue of the wheel (${c})`);
});
