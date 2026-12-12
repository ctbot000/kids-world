// Sea bridges (shared/sea-bridges.js): the 🌊 Sea Bridge stamp lays planks
// from the shore out to the island's edge with an arch there, which leads
// to another island as a bridge gate does. Past the edge the bridge goes on
// over the sea as a lane of its own (the world's cells past its sides),
// walked to its middle, where you cross over; the island it leads to is
// seen at its end as its look shows it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../public/js/shared/world.js';
import * as B from '../public/js/shared/blocks.js';
import { isBridge, isGate, packBridge, unpackBridges } from '../public/js/shared/bridges.js';
import { makeBody, stepBody } from '../public/js/shared/physics.js';
import { raycast } from '../public/js/shared/raycast.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { alongOf, beyondAt, DIRS, farIsland, GAP, isSeaArch, laneOf, lanesOf, laneSpot, laneTo, laneUnder, LOOK_MAX, lookOf, readLook, SEA_BRIDGES_MAX, setLanes, SPAN, spanOf } from '../public/js/shared/sea-bridges.js';
import { modelBoxes } from '../public/js/shared/furniture.js';
import { seaBridgeEdit, applyCells, stampEdit } from '../public/js/shared/tools.js';
import { stampByKey } from '../public/js/shared/stamps.js';

const FRIEND = { code: '654321', name: 'Candy Bay', theme: 'candy' };

// An island of sand 64 a side: land in the middle (y up to 21), sea all
// round it (water up to the sea, y = 20), magic floor under.
function sandIsland(W = 64, D = 64) {
  const w = new World({ W, H: 40, D, sea: 20 });
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const land = Math.hypot(x - W / 2, z - D / 2) < W / 4;
      const top = land ? 21 : 14;
      for (let y = 1; y <= top; y++) w.set(x, y, z, y === top ? B.SAND : B.STONE);
      for (let y = top + 1; y <= 20; y++) w.set(x, y, z, B.WATER);
    }
  }
  return w;
}

// The 🌊 Sea Bridge laid from the shore of `w` looking `facing` (stamps.js
// FACING: 0 +z, 1 +x, 2 -z, 3 -x), from the middle of the island's side.
function lay(w, facing) {
  const [fx, fz] = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ][facing];
  // Out from the middle to the last cell of land that way.
  let x = Math.floor(w.W / 2);
  let z = Math.floor(w.D / 2);
  while (w.top(x + fx, z + fz) >= 21) (x += fx), (z += fz);
  const hit = { x, y: w.top(x, z), z, nx: 0, ny: 1, nz: 0, id: w.get(x, w.top(x, z), z) };
  const plan = seaBridgeEdit(w, hit, facing);
  applyCells(w, plan.cells);
  const at = [];
  for (let i = 0; i < plan.cells.length; i += 4) if (isSeaArch(plan.cells[i + 3])) at.push(plan.cells.slice(i, i + 3));
  return { plan, at: at[0], start: { x: x - fx * 3 + 0.5, z: z - fz * 3 + 0.5 } };
}

test('a sea bridge’s arch is furniture you walk through, only ever laid with its bridge', () => {
  const def = B.BLOCKS[B.SEA_BRIDGE];
  assert.equal(def.name, 'Sea Bridge');
  assert.equal(def.kind, 'furniture');
  assert.equal(def.category, null, 'not in the toy box');
  assert.equal(B.SOLID[B.SEA_BRIDGE], 0);
  assert.ok(def.light > 0);
  for (const id of def.faces) assert.ok(isSeaArch(id) && isBridge(id) && !isGate(id));
  assert.ok(!isSeaArch(B.BRIDGE_GATE) && isBridge(B.BRIDGE_GATE));
  assert.ok(modelBoxes(B.SEA_BRIDGE, () => true).length);
  // The stamp that lays one: its picture has the arch at the end.
  const stamp = stampByKey('sea-bridge');
  assert.ok(stamp?.sea);
  assert.equal(stamp.cells.filter(([, , , id]) => isSeaArch(id)).length, 1);
});

test('the Sea Bridge stamp lays planks from the shore out to the edge, its arch there facing back', () => {
  for (let facing = 0; facing < 4; facing++) {
    const w = sandIsland();
    const { plan, at } = lay(w, facing);
    assert.equal(plan.blocked, undefined, `facing ${facing}`);
    assert.ok(at, `facing ${facing}: an arch`);
    const lane = laneOf(w, ...at);
    assert.ok(lane, `facing ${facing}: on the edge, its back to the sea`);
    const [fx, fz] = DIRS[[1, 0, 3, 2][facing]];
    assert.deepEqual([lane.ox, lane.oz], [fx, fz], `facing ${facing}: out the way the builder looked`);
    // A step over the sea at least, five planks wide under the arch, and
    // posts (with no post at the arch, between its towers).
    assert.ok(lane.y - 1 >= w.sea + 1);
    for (let q = -2; q <= 2; q++) {
      const x = lane.x + (lane.ox ? 0 : q);
      const z = lane.z + (lane.ox ? q : 0);
      assert.ok(B.SOLID[w.get(x, lane.y - 1, z)], `facing ${facing}: plank ${q}`);
      assert.ok(!B.SOLID[w.get(x, lane.y, z)], `facing ${facing}: nothing to walk into at the arch ${q}`);
    }
    assert.ok(plan.cells.some((v, i) => i % 4 === 3 && v === B.LAMP), 'lanterns');
  }
});

test('the Sea Bridge stamp is nothing, and says why, facing inland, too far from the edge or at a corner', () => {
  const w = sandIsland();
  const hill = (x, z) => ({ x, y: w.top(x, z), z, nx: 0, ny: 1, nz: 0, id: w.get(x, w.top(x, z), z) });
  // Facing into a wall of stone on the beach.
  for (let y = 22; y <= 26; y++) for (let x = 30; x <= 34; x++) w.set(x, y, 50, B.STONE);
  const blocked = seaBridgeEdit(w, hill(32, 44), 0);
  assert.deepEqual([blocked.cells.length, blocked.blocked], [0, 'way']);
  // Too far: a huge flat land, its edge far off.
  const big = new World({ W: 300, H: 40, D: 64, sea: 20 });
  for (let x = 0; x < 300; x++) for (let z = 0; z < 64; z++) big.set(x, 21, z, B.SAND);
  const far = seaBridgeEdit(big, { x: 10, y: 21, z: 32, nx: 0, ny: 1, nz: 0, id: B.SAND }, 1);
  assert.equal(far.blocked, 'far');
  // At a corner: no room beside it for its planks.
  const side = seaBridgeEdit(w, hill(40, 1), 1);
  assert.equal(side.blocked, 'side');
  // The stamp tool hands it on.
  const via = stampEdit(w, hill(32, 44), 'sea-bridge', 0);
  assert.equal(via.blocked, 'way');
});

test('out past the edge, a sea bridge leading somewhere is planks to walk on, between its posts, out to its middle', () => {
  const w = sandIsland();
  const { at, start } = lay(w, 1);
  const lane = { ...laneOf(w, ...at), to: FRIEND, look: '' };
  // Leading nowhere, past the edge is air as ever.
  assert.equal(w.get(w.W + 2, lane.y - 1, lane.c), B.AIR);
  setLanes(w, [lane]);
  assert.equal(w.get(w.W, lane.y - 1, lane.c), B.PLANKS);
  assert.equal(w.get(w.W + SPAN, lane.y - 1, lane.c + 1), B.PLANKS);
  assert.equal(w.get(w.W + SPAN + 2, lane.y - 1, lane.c), B.AIR, 'nothing past its middle to stand on');
  assert.equal(beyondAt([lane], w, w.W + 2, lane.y, lane.c + 2), B.WOOD, 'a post');
  assert.equal(w.get(w.W + 8, lane.y - 1, lane.c + 3), B.AIR, 'nothing beside it');
  // Aimed at, it is not there: nothing is built past the island's edge.
  assert.equal(raycast(w, w.W - 1.5, lane.y + 0.6, lane.c + 0.5, 1, -0.3, 0, 8, (id) => B.SOLID[id] === 1)?.x ?? null, null);
  // Walked along from the shore: out to its middle and a little more, no further.
  const b = { ...makeBody(start.x, w.top(Math.floor(start.x), Math.floor(start.z)) + 1, start.z), seaBridges: true };
  // An animal (or a monster, or a pet) walking the same way stays on the
  // island: only a player goes out there.
  const animal = makeBody(start.x, b.y, start.z);
  for (let i = 0; i < 30 * 15; i++) stepBody(w, animal, { mx: 1, mz: 0 }, 1 / 30);
  assert.ok(animal.x <= w.W - animal.radius + 1e-9 && animal.x > w.W - 1, `the animal at ${animal.x}`);
  let most = -Infinity;
  for (let i = 0; i < 30 * 15; i++) {
    stepBody(w, b, { mx: 1, mz: 0 }, 1 / 30);
    most = Math.max(most, alongOf(lane, w, b.x, b.z));
  }
  assert.ok(most > SPAN && most <= SPAN + 1, `out to ${most}`);
  assert.equal(b.y, lane.y, 'on the planks');
  assert.equal(laneUnder([lane], w, b), lane);
  // Sideways, and jumping too, it holds you between its posts.
  for (const mz of [1, -1]) {
    for (let i = 0; i < 60; i++) stepBody(w, b, { mx: 0, mz, jump: true }, 1 / 30);
    assert.ok(b.z > lane.c - 1 && b.z < lane.c + 2, `held at ${b.z}`);
  }
  // And back to the island.
  for (let i = 0; i < 30 * 10; i++) stepBody(w, b, { mx: -1, mz: 0 }, 1 / 30);
  assert.ok(alongOf(lane, w, b.x, b.z) < -2 && laneUnder([lane], w, b) === null);
  // Beside the bridge, the edge is an invisible wall as ever.
  const c = { ...makeBody(w.W - 2, 22, lane.c + 6.5), seaBridges: true };
  for (let i = 0; i < 90; i++) stepBody(w, c, { mx: 1, mz: 0 }, 1 / 30);
  assert.ok(c.x <= w.W - c.radius + 1e-9);
});

test('a sea bridge is only on the edge, its back to the sea, with room for its planks', () => {
  const w = new World({ W: 32, H: 20, D: 32, sea: 4 });
  w.set(31, 8, 16, B.turnedTo(B.SEA_BRIDGE, 2));
  assert.deepEqual(laneOf(w, 31, 8, 16), { x: 31, y: 8, z: 16, ox: 1, oz: 0, c: 16 });
  // Facing out to sea instead: no.
  w.set(31, 8, 16, B.turnedTo(B.SEA_BRIDGE, 0));
  assert.equal(laneOf(w, 31, 8, 16), null);
  // Not on the edge.
  w.set(30, 8, 16, B.turnedTo(B.SEA_BRIDGE, 2));
  assert.equal(laneOf(w, 30, 8, 16), null);
  // In the corner.
  w.set(31, 8, 1, B.turnedTo(B.SEA_BRIDGE, 2));
  assert.equal(laneOf(w, 31, 8, 1), null);
  // Every edge: out the way its back is turned.
  for (const [x, z, front, ox, oz] of [
    [0, 16, 0, -1, 0],
    [16, 0, 1, 0, -1],
    [16, 31, 3, 0, 1],
  ]) {
    w.set(x, 8, z, B.turnedTo(B.SEA_BRIDGE, front));
    assert.deepEqual([laneOf(w, x, 8, z).ox, laneOf(w, x, 8, z).oz], [ox, oz]);
  }
  // Only those leading somewhere are lanes.
  w.set(31, 8, 16, B.turnedTo(B.SEA_BRIDGE, 2));
  const lanes = lanesOf(w, [{ x: 31, y: 8, z: 16, to: FRIEND }, { x: 30, y: 8, z: 16, to: FRIEND }, { x: 0, y: 8, z: 16, to: null }]);
  assert.equal(lanes.length, 1);
  assert.equal(laneTo(lanes, FRIEND.code), lanes[0]);
  assert.equal(laneTo(lanes, '111111'), null);
  // Coming over it from there: out in the mist near its middle, facing the island.
  const spot = laneSpot(lanes[0], w, SPAN - 2);
  assert.deepEqual([spot.x, spot.z], [32 + SPAN - 2, 16.5]);
  assert.ok(Math.abs(-Math.sin(spot.yaw) + 1) < 1e-9 && Math.abs(Math.cos(spot.yaw)) < 1e-9, 'looking back to the island');
});

test('an island’s look: small, read back as it was made, and nothing else read as one', () => {
  const w = sandIsland(128, 128);
  // A house on it, and a sea bridge leading somewhere.
  for (let x = 60; x < 66; x++) for (let z = 60; z < 66; z++) for (let y = 22; y < 26; y++) w.set(x, y, z, B.PLANKS);
  const { at } = lay(w, 1);
  const lanes = lanesOf(w, [{ x: at[0], y: at[1], z: at[2], to: FRIEND }]);
  const text = lookOf(w, { lanes });
  assert.ok(text.length > 0 && text.length <= LOOK_MAX, `${text.length} long`);
  const look = readLook(text);
  assert.equal(look.W, 128);
  assert.equal(look.sea, 20);
  assert.deepEqual(look.arches, [{ x: at[0], y: at[1], z: at[2], out: 0, code: FRIEND.code }]);
  // The house stands on the sand.
  const p = Math.floor(62 / look.step) * look.gd + Math.floor(62 / look.step);
  assert.deepEqual([look.gh[p], look.gid[p], look.th[p], look.tid[p]], [22, B.SAND, 26, B.PLANKS]);
  // A big, bumpy island still makes one no longer than it may be.
  const big = new World({ W: 400, H: 64, D: 400, sea: 20 });
  for (let x = 0; x < 400; x++) for (let z = 0; z < 400; z++) big.set(x, 21 + ((x * 7 + z * 13) % 17), z, [B.SAND, B.GRASS, B.STONE, B.DIRT][(x + z) % 4]);
  const bigText = lookOf(big);
  assert.ok(bigText.length > 0 && bigText.length <= LOOK_MAX);
  assert.equal(readLook(bigText).ww, 256, 'a window of it');
  for (const junk of ['', 'abc', 'AAAA', '!!!!', 'x'.repeat(LOOK_MAX + 4), text.slice(0, 40), 7, null]) assert.equal(readLook(junk), null, String(junk).slice(0, 20));
});

test('the island at the end of a sea bridge lines up its own sea bridge back with it, whichever ways they face', () => {
  // The far island: a look with its sea bridge back to here on each side in turn.
  for (let out = 0; out < 4; out++) {
    const far = sandIsland(64, 64);
    far.sea = 18;
    const facing = [1, 0, 3, 2][out];
    const { at } = lay(far, facing);
    const back = laneOf(far, ...at);
    const look = readLook(lookOf(far, { lanes: [{ ...back, to: { code: '123456' } }] }));
    for (let side = 0; side < 4; side++) {
      const home = sandIsland(64, 64);
      const { at: hat } = lay(home, [1, 0, 3, 2][side]);
      const lane = laneOf(home, ...hat);
      const f = farIsland(look, lane, home, '123456');
      // Its arch, one past the end of the lane, at its own height on this sea.
      const ax = lane.x + lane.ox * (GAP + 1);
      const az = lane.z + lane.oz * (GAP + 1);
      const id = f.cells(ax - f.x0, back.y - 1 + (home.sea - far.sea) - f.y0, az - f.z0);
      assert.ok(B.SOLID[id], `out ${out} side ${side}: its planks come in at the end of the lane`);
      assert.equal(f.arrive, back.y + (home.sea - far.sea));
      // Further on along the lane, its land.
      let land = false;
      for (let k = 2; k < 40 && !land; k++) {
        const x = ax + lane.ox * k - f.x0;
        const z = az + lane.oz * k - f.z0;
        for (let y = 0; y < f.H; y++) if (f.cells(x, y, z) === B.SAND && y + f.y0 >= home.sea) land = true;
      }
      assert.ok(land, `out ${out} side ${side}: land beyond`);
      // The bridge between: flat out to its middle, then on to come in there.
      const span = spanOf(lane, home, f.arrive);
      const deck = (a) => {
        const x = lane.x + lane.ox * a - span.x0;
        const z = lane.z + lane.oz * a - span.z0;
        for (let y = span.H - 1; y >= 0; y--) if (span.cells(x, y, z) === B.PLANKS) return y + span.y0 + 1;
        return null;
      };
      assert.equal(deck(1), lane.y);
      assert.equal(deck(SPAN), lane.y);
      assert.equal(deck(GAP), f.arrive);
    }
  }
});

function island() {
  const room = new Room({ code: '123456', theme: 'sunny', name: 'Sunny Cove', seed: 42 });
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
  // An arch on the east edge, on planks over the sea.
  const w = room.world;
  const z = Math.floor(w.D / 2);
  const y = w.sea + 2;
  for (let q = -2; q <= 2; q++) w.set(w.W - 1, y - 1, z + q, B.PLANKS);
  w.set(w.W - 1, y, z, B.turnedTo(B.SEA_BRIDGE, 2));
  return { room, conn, a, b, x: w.W - 1, y, z };
}

test('the island keeps where its sea bridges lead and how those islands look, and lets you out along them', () => {
  const { room, conn, a, b, x, y, z } = island();
  const w = room.world;
  const look = lookOf(new World({ W: 32, H: 30, D: 32, sea: 10 }));
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND, look });
  assert.deepEqual(b.all('bridge').at(-1), { t: 'bridge', pid: a.pid, at: [x, y, z], to: FRIEND, look });
  assert.equal(w.lanes.length, 1, 'out past the edge now');
  // Kept as it leads there still; a look that is none is not kept.
  room.receive(a, { t: 'bridge', at: [x, y, z], to: { ...FRIEND, name: 'Candy Cove' } });
  assert.equal(b.all('bridge').at(-1).look, look);
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND, look: 'not a look' });
  assert.equal(b.all('bridge').at(-1).look, look);
  // Saved with it, told to whoever comes, and out past the edge again when
  // it is opened again.
  assert.deepEqual(room.packBridges(), [packBridge({ x, y, z, to: FRIEND, look })]);
  const c = conn('Sleepy Owl');
  assert.deepEqual(unpackBridges(c.all('welcome')[0].bridges, { world: w }), [{ x, y, z, to: FRIEND, look }]);
  const again = new Room({ code: '123456', save: JSON.parse(JSON.stringify(room.exportSave())) });
  assert.equal(again.world.lanes.length, 1);
  assert.equal(again.world.get(w.W + 3, y - 1, z), B.PLANKS);
  // Somewhere else: no look of there yet.
  room.receive(a, { t: 'bridge', at: [x, y, z], to: { code: '777777', name: 'Snow Peak', theme: 'snowy' } });
  assert.equal(b.all('bridge').at(-1).look, undefined);
  // Out along it, where everyone sees you; anywhere else past the edge, back in.
  const p = room.players.get(a.pid);
  room.move(a, p, [w.W + 10.4, y, z + 0.5, 0, 0, 0]);
  assert.deepEqual(p.s.slice(0, 3), [w.W + 10.4, y, z + 0.5]);
  room.move(a, p, [w.W + 60, y, z + 0.5, 0, 0, 0]);
  assert.equal(p.s[0], w.W + SPAN + 1);
  room.move(a, p, [w.W + 10, y, z + 9, 0, 0, 0]);
  assert.deepEqual(p.s.slice(0, 3), [w.W, y, z + 9]);
  // Crossed over from out in its middle, not from the shore.
  room.move(a, p, [w.W - 3, y, z + 0.5, 0, 0, 0]);
  room.receive(a, { t: 'cross', at: [x, y, z] });
  assert.equal(b.all('crossed').length, 0);
  room.move(a, p, [w.W + SPAN - 1, y, z + 0.5, 0, 0, 0]);
  room.receive(a, { t: 'cross', at: [x, y, z] });
  assert.equal(b.all('crossed').at(-1).to.code, '777777');
  // The arch picked up: its bridge goes, and the lane with it.
  w.set(x, y, z, B.AIR);
  assert.deepEqual(b.all('bridge').at(-1), { t: 'bridge', at: [x, y, z], to: null });
  assert.equal(w.lanes.length, 0);
  assert.equal(w.get(w.W + 3, y - 1, z), B.AIR);
});

test('an island has so many sea bridges at most', () => {
  const { room, a, b, y } = island();
  const w = room.world;
  const arches = [];
  for (let i = 0; i < SEA_BRIDGES_MAX + 1; i++) {
    const z = 4 + i * 6;
    w.set(w.W - 1, y, z, B.turnedTo(B.SEA_BRIDGE, 2));
    arches.push([w.W - 1, y, z]);
  }
  arches.forEach((at, i) => room.receive(a, { t: 'bridge', at, to: { code: String(200000 + i), name: `Island ${i}`, theme: 'sunny' } }));
  assert.equal(b.all('bridge').length, SEA_BRIDGES_MAX);
  assert.ok(a.all('notice').some((m) => /sea bridges already/.test(m.text)));
});
