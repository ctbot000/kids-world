// Bridges between islands (shared/bridges.js): a 🌉 Bridge Gate leads to
// another island by its code, picked by whoever may build where it stands;
// the island keeps where each of its gates leads, tells everyone and saves
// it (room.js bridges), and someone crossing over comes out on the other
// island at its gate back, facing away from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../public/js/shared/world.js';
import * as B from '../public/js/shared/blocks.js';
import { BRIDGES_MAX, cleanBridgeTo, gateArrival, gateNear, gateTo, isGate, packBridge, unpackBridges } from '../public/js/shared/bridges.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { modelBoxes } from '../public/js/shared/furniture.js';
import { placeTemplate, stampByKey } from '../public/js/shared/stamps.js';

const FRIEND = { code: '654321', name: 'Candy Bay', theme: 'candy' };

test('a bridge gate is furniture of the Building tab that turns to face you and glows', () => {
  const def = B.BLOCKS[B.BRIDGE_GATE];
  assert.equal(def.name, 'Bridge Gate');
  assert.equal(def.category, 'building');
  assert.equal(def.kind, 'furniture');
  assert.deepEqual(def.faces, [B.BRIDGE_GATE, B.BRIDGE_GATE + 1, B.BRIDGE_GATE + 2, B.BRIDGE_GATE + 3]);
  for (const id of def.faces) assert.ok(isGate(id));
  assert.ok(!isGate(B.AIR) && !isGate(B.DISH) && !isGate(B.PLANKS));
  assert.ok(def.light > 0);
  // Its picture in the toy box: two posts and a beam over them, as tall
  // as a block (render/gate-model.js draws it taller, as itself).
  const boxes = modelBoxes(B.BRIDGE_GATE, () => true);
  assert.ok(boxes.length);
  assert.ok(Math.max(...boxes.map((b) => b[4])) > 0.9);
});

test('where a gate leads is tidied: an island’s code, a name and a theme, never the island it is on', () => {
  assert.deepEqual(cleanBridgeTo(FRIEND), FRIEND);
  assert.deepEqual(cleanBridgeTo({ ...FRIEND, theme: 'nope', extra: 1 }), { ...FRIEND, theme: 'sunny' });
  // An island known by its code alone goes by it.
  assert.deepEqual(cleanBridgeTo({ code: '654321' }), { code: '654321', name: 'Island 654321', theme: 'sunny' });
  assert.equal(cleanBridgeTo({ ...FRIEND, name: 'x'.repeat(200) }).name, 'Island 654321');
  for (const raw of [null, 'abc', { code: '12345' }, { code: '1234567' }, { code: 'abcdef' }, { code: 654321 }]) assert.equal(cleanBridgeTo(raw), null);
  assert.equal(cleanBridgeTo(FRIEND, '654321'), null, 'not to itself');
  // Packed as the island sends it and saves it, and back: only gates still
  // there, never to the island itself, never past BRIDGES_MAX.
  const w = new World({ W: 16, H: 8, D: 16, sea: 1 });
  w.set(3, 2, 3, B.BRIDGE_GATE);
  w.set(5, 2, 5, B.BRIDGE_GATE + 2);
  const rows = [packBridge({ x: 3, y: 2, z: 3, to: FRIEND }), packBridge({ x: 5, y: 2, z: 5, to: { code: '111111', name: 'Mine', theme: 'snowy' } }), [7, 2, 7, '222222', 'Gone', 'sunny'], [3.5, 2, 3, '333333', 'Half', 'sunny'], 'junk'];
  assert.deepEqual(rows[0], [3, 2, 3, '654321', 'Candy Bay', 'candy']);
  assert.deepEqual(unpackBridges(rows, { world: w }), [
    { x: 3, y: 2, z: 3, to: FRIEND },
    { x: 5, y: 2, z: 5, to: { code: '111111', name: 'Mine', theme: 'snowy' } },
  ]);
  assert.deepEqual(unpackBridges(rows, { world: w, here: '111111' }).length, 1);
  assert.deepEqual(unpackBridges(null), []);
  const many = Array.from({ length: BRIDGES_MAX + 5 }, (_, i) => [i, 2, 0, String(100000 + i), `Island ${i}`, 'sunny']);
  assert.equal(unpackBridges(many).length, BRIDGES_MAX);
  // The gate back to the island you came from, if there is one.
  const list = unpackBridges(rows, { world: w });
  assert.equal(gateTo(list, '111111').x, 5);
  assert.equal(gateTo(list, '999999'), null);
  assert.equal(gateTo(list, ''), null);
});

// A floor of planks at y = 1, a gate on it at (8, 2, 8) facing `front`.
function gateWorld(face = 0) {
  const w = new World({ W: 16, H: 10, D: 16, sea: 1 });
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) w.set(x, 1, z, B.PLANKS);
  w.set(8, 2, 8, B.BRIDGE_GATE + face);
  return w;
}

test('crossing over, you come out on the floor in front of the gate, facing away from it', () => {
  for (let face = 0; face < 4; face++) {
    const w = gateWorld(face);
    const [dx, dz] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][B.BLOCKS[B.BRIDGE_GATE + face].front];
    const a = gateArrival(w, 8, 2, 8);
    assert.deepEqual([a.x, a.y, a.z], [8.5 + dx, 2, 8.5 + dz], `face ${face}`);
    // The camera looks toward (-sin yaw, -cos yaw): out of the gate.
    assert.ok(Math.abs(-Math.sin(a.yaw) - dx) < 1e-9 && Math.abs(-Math.cos(a.yaw) - dz) < 1e-9, `face ${face} looks away`);
  }
  // A step up in front will do; a wall there, behind it, then beside it.
  const w = gateWorld(0);
  const front = B.BLOCKS[B.BRIDGE_GATE].front;
  assert.equal(front, 3, 'the gate as it comes faces -z');
  w.set(8, 2, 7, B.STONE);
  assert.deepEqual(gateArrival(w, 8, 2, 8), { x: 8.5, y: 3, z: 7.5, yaw: gateArrival(w, 8, 2, 8).yaw });
  const wall = (dz) => {
    for (let step = 1; step <= 3; step++) for (let y = 2; y <= 6; y++) w.set(8, y, 8 + dz * step, B.STONE);
  };
  wall(-1);
  assert.deepEqual(gateArrival(w, 8, 2, 8).z, 9.5);
  wall(1);
  const side = gateArrival(w, 8, 2, 8);
  assert.equal(side.z, 8.5);
  assert.ok(Math.abs(side.x - 8.5) === 1);
  // Nowhere to stand at all, or no gate there: nowhere.
  const walled = gateWorld(0);
  for (let x = 4; x <= 12; x++) for (let z = 4; z <= 12; z++) for (let y = 0; y <= 6; y++) if (x !== 8 || z !== 8 || y !== 2) walled.set(x, y, z, B.STONE);
  assert.equal(gateArrival(walled, 8, 2, 8), null);
  assert.equal(gateArrival(gateWorld(0), 3, 2, 3), null);
});

test('the gate nearest you is the one to cross', () => {
  const w = gateWorld(0);
  assert.equal(gateNear(w, { x: 8.5, y: 2, z: 7.2 }).key, '8,2,8');
  assert.equal(gateNear(w, { x: 2.5, y: 2, z: 2.5 }), null);
});

test('the Friend Bridge stamp ends at a gate facing back along its planks', () => {
  const stamp = stampByKey('friend-bridge');
  assert.ok(stamp);
  const gates = stamp.cells.filter(([, , , id]) => isGate(id));
  assert.equal(gates.length, 1);
  // Put down by a builder looking each way: the gate faces them, so they
  // walk along the bridge up to it, and someone crossing over to it comes
  // out on the planks.
  for (let facing = 0; facing < 4; facing++) {
    const w = new World({ W: 48, H: 10, D: 48, sea: 1 });
    const placed = placeTemplate(stamp.cells, 24, 2, 24, facing);
    for (const [x, y, z, id] of placed) w.set(x, y, z, id);
    const [gx, gy, gz] = placed.find(([, , , id]) => isGate(id));
    const a = gateArrival(w, gx, gy, gz);
    assert.equal(w.get(Math.floor(a.x), a.y - 1, Math.floor(a.z)), B.PLANKS, `facing ${facing}: on the planks`);
    // Back toward where the builder stood.
    assert.ok(Math.hypot(a.x - 24.5, a.z - 24.5) < Math.hypot(gx + 0.5 - 24.5, gz + 0.5 - 24.5), `facing ${facing}: toward the builder`);
  }
});

function island({ owned = false, shared = false } = {}) {
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42, shared });
  if (owned) room.ownerWho = 'someone';
  const conn = (name = 'Happy Panda') => {
    const c = { inbox: [] };
    c.send = (text) => c.inbox.push(JSON.parse(text));
    c.close = () => {};
    c.all = (t) => c.inbox.filter((m) => m.t === t);
    room.attach(c);
    room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat' } });
    c.pid = c.inbox.find((m) => m.t === 'welcome')?.you;
    return c;
  };
  const a = conn();
  const b = conn('Brave Fox');
  const p = room.players.get(a.pid);
  const [x, z] = [Math.floor(p.s[0]) + 2, Math.floor(p.s[2])];
  const y = room.world.top(x, z) + 1;
  room.world.set(x, y, z, B.BRIDGE_GATE);
  return { room, conn, a, b, p, x, y, z };
}

test('the island keeps where its gates lead, tells everyone, saves it and drops it with the gate', () => {
  const { room, conn, a, b, p, x, y, z } = island();
  // From anywhere on the island: a gate at the end of a long bridge is far.
  p.s = [x + 30, y, z, 0, 0, 0];
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND });
  assert.deepEqual(b.all('bridge').at(-1), { t: 'bridge', pid: a.pid, at: [x, y, z], to: FRIEND });
  assert.deepEqual(a.all('bridge').at(-1).to, FRIEND);
  // Changed, by anyone who may build.
  const mine = { code: '777777', name: 'Snow Peak', theme: 'snowy' };
  room.receive(b, { t: 'bridge', at: [x, y, z], to: mine });
  assert.deepEqual(room.packBridges(), [[x, y, z, '777777', 'Snow Peak', 'snowy']]);
  // Named as someone comes over from that island (game.js welcome): said
  // quietly, for no toast.
  room.receive(b, { t: 'bridge', at: [x, y, z], to: mine, quiet: true });
  assert.deepEqual(a.all('bridge').at(-1), { t: 'bridge', pid: b.pid, at: [x, y, z], to: mine, quiet: true });
  room.receive(b, { t: 'bridge', at: [x, y, z], to: mine, quiet: 'yes' });
  assert.equal(a.all('bridge').at(-1).quiet, undefined);
  // Never to itself, nor nonsense, nor where no gate is.
  for (const to of [{ code: '123456', name: 'Here' }, { code: 'nope' }, 'x', 7]) room.receive(a, { t: 'bridge', at: [x, y, z], to });
  room.receive(a, { t: 'bridge', at: [x, y + 1, z], to: FRIEND });
  room.receive(a, { t: 'bridge', at: [x, y], to: FRIEND });
  assert.equal(b.all('bridge').length, 4, 'none of those');
  // Someone arriving hears where it goes, and so does the island opened again.
  const c = conn('Sleepy Owl');
  assert.deepEqual(c.all('welcome')[0].bridges, [[x, y, z, '777777', 'Snow Peak', 'snowy']]);
  const again = new Room({ code: '123456', save: JSON.parse(JSON.stringify(room.exportSave())) });
  assert.deepEqual(again.packBridges(), [[x, y, z, '777777', 'Snow Peak', 'snowy']]);
  // Nowhere, then somewhere again; then the gate picked up: its bridge goes.
  room.receive(a, { t: 'bridge', at: [x, y, z], to: null });
  assert.deepEqual(b.all('bridge').at(-1).to, null);
  assert.equal(room.exportSave().bridges, undefined, 'none saved');
  room.receive(a, { t: 'bridge', at: [x, y, z], to: null });
  assert.equal(b.all('bridge').length, 5, 'nowhere twice is told once');
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND });
  room.world.set(x, y, z, B.AIR);
  assert.deepEqual(b.all('bridge').at(-1), { t: 'bridge', at: [x, y, z], to: null });
  assert.deepEqual(room.packBridges(), []);
});

test('only whoever may build picks where a bridge goes', () => {
  for (const opts of [{ owned: true }, { shared: true }]) {
    const { room, a, b, x, y, z } = island(opts);
    room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND });
    assert.equal(b.all('bridge').length, 0);
    assert.ok(a.all('notice').some((m) => /no building here/.test(m.text)));
  }
  const { room, a, b, x, y, z } = island();
  room.settings.build = 'host';
  const host = room.host === a.pid ? a : b;
  const guest = host === a ? b : a;
  room.receive(guest, { t: 'bridge', at: [x, y, z], to: FRIEND });
  assert.equal(host.all('bridge').length, 0);
  assert.ok(guest.all('notice').some((m) => /only builder/.test(m.text)));
  room.receive(host, { t: 'bridge', at: [x, y, z], to: FRIEND });
  assert.equal(guest.all('bridge').length, 1);
});

test('an island has BRIDGES_MAX bridges at most', () => {
  const { room, a, b, y } = island();
  for (let i = 0; i <= BRIDGES_MAX; i++) {
    room.world.set(i, y + 5, 0, B.BRIDGE_GATE);
    room.receive(a, { t: 'bridge', at: [i, y + 5, 0], to: { code: String(200000 + i), name: `Island ${i}`, theme: 'sunny' } });
  }
  assert.equal(room.bridges.size, BRIDGES_MAX);
  assert.ok(a.all('notice').some((m) => /bridges already/.test(m.text)));
  // One already leading somewhere can still be changed.
  room.receive(a, { t: 'bridge', at: [0, y + 5, 0], to: FRIEND });
  assert.deepEqual(b.all('bridge').at(-1).to, FRIEND);
});

test('someone crossing over at a gate tells everyone else where they went', () => {
  const { room, a, b, p, x, y, z } = island();
  // No bridge there yet: nothing said.
  p.s = [x - 0.5, y, z + 0.5, 0, 0, 0];
  room.receive(a, { t: 'cross', at: [x, y, z] });
  assert.equal(b.all('crossed').length, 0);
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND });
  room.receive(a, { t: 'cross', at: [x, y, z] });
  assert.deepEqual(b.all('crossed').at(-1), { t: 'crossed', pid: a.pid, to: FRIEND });
  assert.equal(a.all('crossed').length, 0, 'not told to the one going');
  // Only standing at it.
  p.s = [x + 20, y, z, 0, 0, 0];
  room.receive(a, { t: 'cross', at: [x, y, z] });
  room.receive(a, { t: 'cross', at: [x, y + 1, z] });
  assert.equal(b.all('crossed').length, 1);
});
