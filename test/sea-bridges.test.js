// Sea bridges (shared/sea-bridges.js): the 🌊 Sea Bridge stamp lays planks
// from the shore out to the island's edge with an arch there, which leads
// to another island as a bridge gate does. Past the edge the bridge goes on
// over the sea as a lane of its own (the world's cells past its sides),
// walked to its middle, where it meets the other island's half back (or a
// fence stands while it cannot be walked over); the island it leads to is
// across the sea there, set down so that the two halves line up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../public/js/shared/world.js';
import * as B from '../public/js/shared/blocks.js';
import { isBridge, isGate, packBridge, unpackBridges } from '../public/js/shared/bridges.js';
import { makeBody, stepBody } from '../public/js/shared/physics.js';
import { raycast } from '../public/js/shared/raycast.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { alongOf, beyondAt, DIRS, farIsland, floorAt, GAP, isSeaArch, laneOf, lanesOf, laneSpot, laneTo, laneUnder, LOOK_MAX, lookOf, placeFar, readLook, RISE_MAX, SEA_BRIDGES_MAX, setLanes, SPAN, spanOf, turnBy } from '../public/js/shared/sea-bridges.js';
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
      // The bridge between: this island's half out to the middle, where
      // the far island's half meets it, the lower of the two climbing to
      // the other (lane.meet: game.js), on to come in at its arch.
      const span = spanOf({ ...lane, meet: f.arrive }, home, { y: f.arrive });
      const deck = (a) => {
        const x = lane.x + lane.ox * a - span.x0;
        const z = lane.z + lane.oz * a - span.z0;
        for (let y = span.H - 1; y >= 0; y--) if (span.cells(x, y, z) === B.PLANKS) return y + span.y0 + 1;
        return null;
      };
      const top = Math.max(lane.y, f.arrive);
      assert.equal(deck(1), lane.y);
      assert.equal(deck(SPAN), top, `out ${out} side ${side}: the halves meet`);
      assert.equal(deck(SPAN + 1), top);
      assert.equal(deck(GAP), f.arrive);
      // Never more than a step up from one plank to the next.
      for (let a = 1; a < GAP; a++) assert.ok(Math.abs(deck(a + 1) - deck(a)) <= 1, `out ${out} side ${side}: plank ${a}`);
    }
  }
});

test('a sea bridge’s half climbs a step a plank to meet a higher one in the middle, and a fence stands there while it cannot be walked over', () => {
  const home = sandIsland(64, 64);
  const { at } = lay(home, 1);
  const lane = laneOf(home, ...at);
  // Flat, with no half to meet (or a lower one).
  for (let a = 1; a <= SPAN + 1; a++) {
    assert.equal(floorAt(lane, a), lane.y);
    assert.equal(floorAt({ ...lane, meet: lane.y - 3 }, a), lane.y);
  }
  // Up to a higher one, a step a plank, level for the last two planks.
  const up = { ...lane, meet: lane.y + 3 };
  assert.deepEqual(
    Array.from({ length: SPAN + 1 }, (_, i) => floorAt(up, i + 1) - lane.y).slice(SPAN - 6),
    [0, 0, 1, 2, 3, 3, 3],
  );
  // Only so high, however high the other.
  assert.equal(floorAt({ ...lane, meet: lane.y + 99 }, SPAN + 1), lane.y + RISE_MAX);
  // Walked: up the steps, out to the middle.
  setLanes(home, [{ ...up, to: FRIEND }]);
  const [l] = home.lanes;
  const cell = (a) => [lane.x + lane.ox * a, lane.z + lane.oz * a];
  for (let a = 1; a <= SPAN + 1; a++) {
    const [x, z] = cell(a);
    assert.equal(home.get(x, floorAt(l, a) - 1, z), B.PLANKS, `plank ${a}`);
    assert.equal(home.get(x, floorAt(l, a), z), 0, `nothing on plank ${a}`);
  }
  const b = makeBody(...[lane.x + lane.ox * 2 + 0.5, lane.y, lane.z + lane.oz * 2 + 0.5]);
  b.seaBridges = true;
  for (let i = 0; i < 30 * 12; i++) stepBody(home, b, { mx: lane.ox, mz: lane.oz }, 1 / 30);
  assert.ok(alongOf(l, home, b.x, b.z) > SPAN, `out to the middle (${alongOf(l, home, b.x, b.z)})`);
  assert.equal(Math.round(b.y), lane.y + 3, 'up the steps');
  // A fence across the middle plank while it cannot be walked over: that
  // far, and no further.
  l.shut = true;
  const [fx, fz] = cell(SPAN + 1);
  assert.equal(home.get(fx, floorAt(l, SPAN + 1), fz), B.FENCE);
  assert.equal(spanOf(l, home).cells(fx - spanOf(l, home).x0, floorAt(l, SPAN + 1) - spanOf(l, home).y0, fz - spanOf(l, home).z0), B.FENCE);
  const c = makeBody(...[lane.x + lane.ox * 2 + 0.5, lane.y, lane.z + lane.oz * 2 + 0.5]);
  c.seaBridges = true;
  for (let i = 0; i < 30 * 12; i++) stepBody(home, c, { mx: lane.ox, mz: lane.oz }, 1 / 30);
  const along = alongOf(l, home, c.x, c.z);
  assert.ok(along > SPAN - 2 && along < SPAN, `up to the fence (${along})`);
});

test('the island at the far end of a sea bridge is set down turned, its own sea bridge back running back along this one', () => {
  const edges = (w) => [
    [w.W - 1, 16, 2],
    [16, w.D - 1, 3],
    [0, 16, 0],
    [16, 0, 1],
  ];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const home = new World({ W: 40, H: 30, D: 48, sea: 10 });
      const far = new World({ W: 56, H: 30, D: 32, sea: 12 });
      const [hx, hz, hf] = edges(home)[i];
      home.set(hx, 14, hz, B.turnedTo(B.SEA_BRIDGE, hf));
      const [fx, fz, ff] = edges(far)[j];
      far.set(fx, 13, fz, B.turnedTo(B.SEA_BRIDGE, ff));
      const lane = laneOf(home, hx, 14, hz);
      const back = { ...laneOf(far, fx, 13, fz), to: { code: '111111' } };
      const p = placeFar(lane, home, far, [back], '111111');
      const why = `home side ${i}, far side ${j}`;
      assert.equal(p.back, back, why);
      assert.equal(p.dy, -2, why);
      // Its arch's middle one past the end of the bridge, at its height here.
      const a = p.toHome(fx + 0.5, 13, fz + 0.5);
      assert.deepEqual([a.x, a.y, a.z], [hx + lane.ox * (GAP + 1) + 0.5, 11, hz + lane.oz * (GAP + 1) + 0.5], why);
      // Its lane out comes back this way.
      const o = p.toHome(fx + 0.5 + back.ox, 13, fz + 0.5 + back.oz);
      assert.deepEqual([Math.round(o.x - a.x), Math.round(o.z - a.z)], [-lane.ox || 0, -lane.oz || 0], why);
      // There and back is where it was, and it is drawn just where it is
      // (a three.js turn about y and a move).
      const pt = [3.3, 7, 9.7];
      const h = p.toHome(...pt);
      const r = p.fromHome(h.x, h.y, h.z);
      assert.ok(Math.abs(r.x - pt[0]) + Math.abs(r.y - pt[1]) + Math.abs(r.z - pt[2]) < 1e-9, why);
      const c = Math.cos(p.rotation);
      const s = Math.sin(p.rotation);
      assert.ok(Math.abs(pt[0] * c + pt[2] * s + p.position.x - h.x) + Math.abs(-pt[0] * s + pt[2] * c + p.position.z - h.z) + Math.abs(pt[1] + p.position.y - h.y) < 1e-9, why);
      // Looking (and going) out along its lane is looking back along this one.
      const yaw = p.yawToHome(Math.atan2(-back.ox, -back.oz));
      assert.ok(Math.abs(-Math.sin(yaw) + lane.ox) + Math.abs(-Math.cos(yaw) + lane.oz) < 1e-9, why);
      assert.ok(Math.abs(p.yawFromHome(yaw) - Math.atan2(-back.ox, -back.oz)) < 1e-9, why);
      const [vx, vz] = turnBy(back.ox, back.oz, p.k);
      assert.deepEqual([vx || 0, vz || 0], [-lane.ox || 0, -lane.oz || 0], why);
      // The middle of this bridge is the middle of that one: from just past
      // it here, just short of it there.
      const past = laneSpot(lane, home, SPAN + 0.5);
      assert.ok(Math.abs(alongOf(lane, home, past.x, past.z) - (SPAN + 0.5)) < 1e-9);
      const mid = p.fromHome(past.x, 14, past.z);
      assert.ok(Math.abs(alongOf(back, far, mid.x, mid.z) - (SPAN - 0.5)) < 1e-9, `${why}: ${alongOf(back, far, mid.x, mid.z)}`);
    }
  }
  // With no sea bridge back, it is set down facing this one all the same,
  // its side's middle at the end of the bridge.
  const home = new World({ W: 40, H: 30, D: 48, sea: 10 });
  home.set(39, 14, 16, B.turnedTo(B.SEA_BRIDGE, 2));
  const lane = laneOf(home, 39, 14, 16);
  const far = new World({ W: 56, H: 30, D: 32, sea: 10 });
  const p = placeFar(lane, home, far, [], '111111');
  assert.equal(p.back, null);
  const a = p.fromHome(39 + GAP + 1 + 0.5, 14, 16.5);
  assert.ok(a.x === 0.5 || a.z === 0.5 || a.x === far.W - 0.5 || a.z === far.D - 0.5, `on its edge (${a.x}, ${a.z})`);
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

test('an island is seen from the far end of a sea bridge to it, by nobody, and walked onto from its middle', () => {
  const { room, conn, a, b, x, y, z } = island();
  const w = room.world;
  const page = () => {
    const c = { inbox: [] };
    c.send = (text) => c.inbox.push(JSON.parse(text));
    c.close = () => {};
    c.all = (t) => c.inbox.filter((m) => m.t === t);
    room.attach(c);
    return c;
  };
  const peek = (from = FRIEND.code, protocol = PROTOCOL) => {
    const c = page();
    room.receive(c, { t: 'peek', protocol, from, code: room.code });
    return c;
  };
  // Not while none of its sea bridges leads to the island looking; nor
  // from itself, or nowhere.
  assert.equal(peek().all('error')[0]?.code, 'unjoined');
  room.receive(a, { t: 'bridge', at: [x, y, z], to: FRIEND });
  for (const from of ['123456', '12345', '']) assert.equal(peek(from).all('error')[0]?.code, 'unjoined', from);
  assert.equal(peek(FRIEND.code, PROTOCOL - 1).all('error')[0]?.code, 'protocol');
  // From there: everything there is to hear, as nobody.
  const q = peek();
  assert.equal(q.all('welcome')[0].you, -1);
  assert.equal(room.players.size, 2, 'nobody new');
  assert.equal(b.all('joined').length, 0);
  conn('Sleepy Owl');
  assert.equal(q.all('joined').length, 1, 'hears who comes');
  // Walked over: in, out on its half near the middle, where everyone sees
  // them come.
  const lane = w.lanes[0];
  const at = laneSpot(lane, w, SPAN - 0.4);
  room.receive(q, { t: 'join', protocol: PROTOCOL, name: 'Brave Owl', look: { animal: 'owl' }, arrive: { x: at.x, y: lane.y, z: at.z, yaw: 1.5 } });
  const welcome = q.all('welcome').at(-1);
  assert.ok(welcome.you > 0);
  const seen = b.all('joined').at(-1).player;
  assert.equal(seen.id, welcome.you);
  assert.deepEqual(seen.s.slice(0, 4), [+at.x.toFixed(2), lane.y, +at.z.toFixed(2), 1.5]);
  assert.equal(room.players.size, 4);
  // Not from just anywhere: from the shore (or out of the island looking
  // without a bridge to here), in as anyone comes in.
  const r = peek();
  room.receive(r, { t: 'join', protocol: PROTOCOL, name: 'Jolly Seal', look: { animal: 'seal' }, arrive: { x: 8.5, y: y, z: 8.5, yaw: 0 } });
  assert.notDeepEqual(b.all('joined').at(-1).player.s.slice(0, 3), [8.5, y, 8.5]);
  const lost = page();
  room.receive(lost, { t: 'join', protocol: PROTOCOL, name: 'Lost Duck', look: { animal: 'duck' }, from: '777777', arrive: { x: at.x, y: lane.y, z: at.z, yaw: 0 } });
  assert.notDeepEqual(b.all('joined').at(-1).player.s.slice(0, 3), [+at.x.toFixed(2), lane.y, +at.z.toFixed(2)], 'only from the island at its far end');
  // (As one of your own islands is walked onto: opened, and joined from
  // the island you left.)
  const own = page();
  room.receive(own, { t: 'join', protocol: PROTOCOL, name: 'Happy Owl', look: { animal: 'owl' }, from: FRIEND.code, arrive: { x: at.x, y: lane.y, z: at.z, yaw: 0 } });
  assert.deepEqual(b.all('joined').at(-1).player.s.slice(0, 3), [+at.x.toFixed(2), lane.y, +at.z.toFixed(2)]);
  // Not let in (a passcode): still seeing it, and in once it is typed.
  room.passcode = '1234';
  const s = peek();
  room.receive(s, { t: 'join', protocol: PROTOCOL, name: 'Shy Mouse', look: { animal: 'mouse' }, arrive: { x: at.x, y: lane.y, z: at.z, yaw: 0 } });
  assert.equal(s.all('error').at(-1).code, 'passcode');
  const told = s.all('bridge').length;
  room.receive(a, { t: 'bridge', at: [x, y, z], to: { ...FRIEND, name: 'Candy Cove' } });
  assert.equal(s.all('bridge').length, told + 1, 'still seeing it');
  room.receive(s, { t: 'join', protocol: PROTOCOL, name: 'Shy Mouse', look: { animal: 'mouse' }, passcode: '1234', arrive: { x: at.x, y: lane.y, z: at.z, yaw: 0 } });
  assert.ok(s.all('welcome').at(-1).you > 0);
  // So many may look at once.
  const many = Array.from({ length: 40 }, () => peek());
  assert.ok(many.some((c) => c.all('error')[0]?.code === 'busy'));
  assert.ok(many.filter((c) => c.all('welcome').length).length < 30);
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
