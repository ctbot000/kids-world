// The snow of a Real Snow Island (public/js/shared/snow/): what each stroke
// does to it, that everyone who does the same strokes has the same snow, that
// a piece nothing holds up falls, and that a save brings it all back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { Blanket, FALL_TIME, BARE } from '../public/js/shared/snow/blanket.js';
import { CELLS, EMPTY, Field, MID, MOST, N, SOLID_SNOW } from '../public/js/shared/snow/field.js';
import { BALL_MAX, BITS, BIT_BY_KEY, DYES, GONE, HOLD, PULL, PUT, placeOf, ROLL, Snow, SPLAT, THROW, validAct } from '../public/js/shared/snow/index.js';
import { MOLD_BY_KEY, MOLDS } from '../public/js/shared/snow/molds.js';
import { packCells, packList, unpackCells, unpackList } from '../public/js/shared/snow/pack.js';
import { BALL, BANK, bulge, CUT, DIG, DROP, DYE, HEAP, LUMP, MOLD, PAT, SCRAPE, SMOOTH, strike, TRACK, unheld, U } from '../public/js/shared/snow/strokes.js';
import { World } from '../public/js/shared/world.js';
import { Rng } from '../public/js/shared/rng.js';

const u = (v) => Math.round(v * U);
// Flat snowy ground, its top at 21 blocks up.
const GROUND = 21;
function flatland(W = 48) {
  const world = new World({ W, H: 48, D: W, sea: 10, theme: 'realsnow', seed: 1, name: 'Test' });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y < GROUND; y++) world.set(x, y, z, y === GROUND - 1 ? B.SNOW : B.DIRT);
  return world;
}
const field = () => new Field(flatland());
const LEVEL = [0, 0, 0, 1000];
const same = (a, b) => {
  assert.deepEqual([...a.bricks.keys()].sort((p, q) => p - q), [...b.bricks.keys()].sort((p, q) => p - q));
  for (const [key, brick] of a.bricks) assert.ok(Buffer.from(brick.d).equals(Buffer.from(b.bricks.get(key).d)), `brick ${key}`);
};
const inside = (f, x, y, z) => f.sample(x, y, z) > MID;
const amount = (f) => {
  let n = 0;
  for (const b of f.bricks.values()) for (const v of b.d) if (v > MID) n++;
  return n / CELLS;
};

test('a ball set down is round, as big as it says, and as much snow as that', () => {
  const f = field();
  const r = 0.55;
  const more = strike(f, [BALL, u(10.5), u(22), u(10.5), u(r), ...LEVEL, 5]);
  assert.ok(Math.abs(more - (4 / 3) * Math.PI * r ** 3) < 0.08, `${more}`);
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0.6, 0.8, 0], [0, -0.6, 0.8]]) {
    const out = r * bulge(5, x, y, z);
    assert.ok(inside(f, 10.5 + x * (out - 0.05), 22 + y * (out - 0.05), 10.5 + z * (out - 0.05)));
    assert.ok(!inside(f, 10.5 + x * (out + 0.05), 22 + y * (out + 0.05), 10.5 + z * (out + 0.05)));
  }
  const [nx, ny, nz] = f.normal(10.5 + r, 22, 10.5);
  assert.ok(nx > 0.9 && Math.abs(ny) < 0.4 && Math.abs(nz) < 0.4);
});

test('a ray finds the snow, and there is a floor to stand on and a ceiling to bump', () => {
  const f = field();
  strike(f, [BALL, u(10.5), u(22), u(10.5), u(0.6), ...LEVEL, 5]);
  const hit = f.raycast(4, 22, 10.5, 1, 0, 0, 20);
  assert.ok(Math.abs(hit.dist - 5.9) < 0.08, `${hit.dist}`);
  assert.ok(hit.nx < -0.95);
  assert.equal(f.raycast(4, 24, 10.5, 1, 0, 0, 20), null);
  assert.equal(f.raycast(4, 22, 10.5, 1, 0, 0, 5), null);
  assert.ok(Math.abs(f.floor(10.5, 10.5, 25, 21) - 22.6) < 0.06);
  assert.equal(f.floor(10.5, 10.5, 22, 21), Infinity);
  assert.equal(f.floor(13, 13, 25, 21), -1);
  assert.ok(Math.abs(f.ceiling(10.5, 10.5, 21.1, 25) - 21.4) < 0.08);
  assert.equal(f.ceiling(13, 13, 21.1, 25), Infinity);
});

test('handfuls pressed on build up, and a scoop takes away', () => {
  const f = field();
  strike(f, [BALL, u(10.5), u(22), u(10.5), u(0.5), ...LEVEL, 5]);
  const before = f.floor(10.5, 10.5, 25, 21);
  for (let i = 0; i < 5; i++) {
    const y = f.floor(10.5, 10.5, 25, 21);
    assert.ok(strike(f, [LUMP, u(10.5), u(y + 0.04), u(10.5), u(0.17), 0, 127, 0, i]) > 0);
  }
  assert.ok(f.floor(10.5, 10.5, 25, 21) > before + 0.3);
  assert.ok(strike(f, [DIG, u(11), u(22), u(10.5), u(0.3), 127, 0, 0, 3]) < -0.03);
  assert.ok(!inside(f, 10.85, 22, 10.5));
  // Nothing to dig in thin air.
  const n = f.bricks.size;
  assert.equal(strike(f, [DIG, u(30), u(25), u(30), u(0.3), 127, 0, 0, 3]), 0);
  assert.equal(f.bricks.size, n);
});

test('a cut goes right through, and rubbing takes the bumps off', () => {
  const f = field();
  strike(f, [BALL, u(10.5), u(22), u(10.5), u(0.5), ...LEVEL, 5]);
  strike(f, [CUT, u(9.5), u(22), u(10.5), u(11.5), u(22), u(10.5), 6]);
  assert.ok(!inside(f, 10.5, 22, 10.5));
  assert.ok(inside(f, 10.5, 22.2, 10.5));

  const g = field();
  strike(g, [BALL, u(20.5), u(22), u(20.5), u(0.6), ...LEVEL, 5]);
  const top = () => g.floor(20.5, 20.5, 25, 21);
  const flat = top();
  strike(g, [LUMP, u(20.5), u(flat + 0.03), u(20.5), u(0.12), 0, 127, 0, 1]);
  const bump = top();
  assert.ok(bump > flat + 0.08);
  for (let i = 0; i < 12; i++) strike(g, [SMOOTH, u(20.5), u(22.65), u(20.5), u(0.35), 80]);
  assert.ok(top() < bump - 0.05, `${flat} ${bump} ${top()}`);
  // It is still snow through and through, with a surface as sharp as before.
  let edge = 0;
  for (let y = 22.2; y < 23.2; y += 1 / 64) if (g.sample(20.5, y, 20.5) > 2 && g.sample(20.5, y, 20.5) < MOST - 2) edge++;
  assert.ok(edge / 64 < 0.45, `${edge / 64}`);
});

test('patting makes it flat', () => {
  const f = field();
  strike(f, [BALL, u(10.5), u(22), u(10.5), u(0.6), ...LEVEL, 5]);
  for (let i = 0; i < 12; i++) strike(f, [PAT, u(10.5), u(22.4), u(10.5), u(0.4), 0, 127, 0, 70]);
  const tops = [-0.2, -0.1, 0, 0.1, 0.2].map((x) => f.floor(10.5 + x, 10.5, 25, 21));
  assert.ok(Math.max(...tops) - Math.min(...tops) < 0.03, tops.join());
  assert.ok(Math.abs(tops[2] - 22.4) < 0.05, tops.join());
});

test('shovelfuls slide down into a heap no steeper than snow lies', () => {
  const f = field();
  const drop = (n, x = 24.5, z = 24.5) => {
    let more = 0;
    for (let i = 0; i < n; i++) more = strike(f, [HEAP, u(x), u(21.2), u(z), 90, 0, 0, i * 37]);
    return more;
  };
  drop(10);
  const ten = f.floor(24.5, 24.5, 40, 20);
  assert.ok(ten > 21.8, `${ten}`);
  drop(50);
  const sixty = f.floor(24.5, 24.5, 40, 20);
  assert.ok(sixty > ten + 0.4 && sixty < 23.6, `${sixty}`);
  // As much of it as was put there, about: and wide enough for how high it is.
  assert.ok(amount(f) > 60 * 0.09 * 0.8, `${amount(f)}`);
  let steepest = 0;
  for (let x = 23; x < 26; x += 0.5) {
    const a = f.floor(x, 24.5, 40, 20);
    const b = f.floor(x + 0.5, 24.5, 40, 20);
    if (a > 0 && b > 0) steepest = Math.max(steepest, Math.abs(a - b) / 0.5);
  }
  assert.ok(steepest < 1.5, `${steepest}`);
  // Against a wall it piles up on this side of it only.
  const w = flatland();
  for (let z = 0; z < 48; z++) for (let y = 21; y < 25; y++) w.set(26, y, z, B.PLANKS);
  const g = new Field(w);
  for (let i = 0; i < 20; i++) strike(g, [HEAP, u(25.5), u(21.2), u(24.5), 90, 0, 0, i]);
  assert.ok(g.floor(25.5, 24.5, 40, 20) > 22);
  for (let z = 22; z < 27; z += 0.3) assert.equal(g.floor(27.2, z, 40, 20), -1);
});

test('every mould turns out its shape, the right way up', () => {
  MOLDS.forEach((m, i) => {
    const f = field();
    const more = strike(f, [MOLD, u(10.5), u(21.5), u(10.5), ...LEVEL, i, 150]);
    assert.ok(more > 0.03, `${m.key} ${more}`);
    for (const b of f.bricks.values()) {
      for (let n = 0; n < CELLS; n++) {
        if (b.d[n] <= MID) continue;
        const [x, y, z] = [b.x + ((n >> 8) + 0.5) / N - 10.5, b.y + ((n & 15) + 0.5) / N - 21.5 - m.up * 1.5, b.z + (((n >> 4) & 15) + 0.5) / N - 10.5];
        assert.ok(Math.hypot(x, y, z) < m.reach * 1.5 + 0.04, `${m.key} goes ${Math.hypot(x, y, z)} from its middle`);
        assert.ok(y + m.up * 1.5 > -0.05, `${m.key} goes under its foot`);
      }
    }
  });
  // On its side, it stands out of the wall.
  const f = field();
  strike(f, [MOLD, u(10.5), u(24), u(10.5), 0, 0, -707, 707, MOLD_BY_KEY.star, 100]);
  assert.ok(inside(f, 10.58, 24, 10.5));
  assert.ok(!inside(f, 10.4, 24, 10.5));
});

test('snow makes way for what is built, and stays out of water', () => {
  const world = flatland();
  world.set(5, 21, 5, B.PLANKS);
  world.set(8, 21, 5, B.WATER);
  const f = new Field(world);
  strike(f, [BALL, u(5.5), u(21.5), u(5.5), u(0.8), ...LEVEL, 5]);
  assert.ok(!inside(f, 5.5, 21.5, 5.5));
  assert.ok(inside(f, 6.2, 21.5, 5.5));
  strike(f, [BALL, u(8.5), u(21.5), u(5.5), u(0.4), ...LEVEL, 5]);
  assert.ok(!inside(f, 8.5, 21.5, 5.5));

  const snow = new Snow(world);
  snow.apply([BALL, u(20.5), u(22), u(20.5), u(0.8), ...LEVEL, 5]);
  assert.ok(inside(snow.field, 20.5, 22.5, 20.5));
  world.set(20, 22, 20, B.PLANKS);
  snow.blockSet(20, 22, 20, B.PLANKS, B.AIR);
  assert.ok(!inside(snow.field, 20.5, 22.5, 20.5));
  assert.equal(snow.blanket.gone(20.5, 20.5), 1);
});

test('the same strokes make the same snow for everyone', () => {
  const rng = new Rng(9);
  const strokes = [];
  for (let i = 0; i < 160; i++) {
    const p = [u(rng.range(9, 13)), u(rng.range(21, 23)), u(rng.range(9, 13))];
    const n = [rng.int(-127, 127), rng.int(-127, 127), rng.int(-127, 127)];
    strokes.push(
      rng.pick([
        [LUMP, ...p, rng.int(8, 24), ...n, rng.int(0, 65535)],
        [DIG, ...p, rng.int(8, 24), ...n, rng.int(0, 65535)],
        [SMOOTH, ...p, rng.int(12, 30), 60],
        [PAT, ...p, rng.int(12, 30), ...n, 60],
        [HEAP, p[0], u(21.2), p[2], rng.int(40, 200), rng.int(-40, 40), rng.int(-40, 40), rng.int(0, 65535)],
        [CUT, ...p, p[0] + rng.int(-60, 60), p[1] + rng.int(-60, 60), p[2] + rng.int(-60, 60), 5],
        [MOLD, ...p, 100, 200, 300, 800, rng.int(0, MOLDS.length - 1), 100],
        [DYE, ...p, 20, rng.int(0, 10), 6],
      ]),
    );
  }
  const world = flatland();
  for (const s of strokes) assert.ok(validAct(s, world), JSON.stringify(s));
  const [a, b] = [new Snow(world), new Snow(flatland())];
  for (const s of strokes) a.apply(s);
  for (const s of strokes) b.apply(JSON.parse(JSON.stringify(s)));
  same(a.field, b.field);
  assert.ok(a.field.bricks.size > 20);
  assert.equal(a.field.made, a.field.bricks.size);
});

test('what nothing holds up any more falls in a heap', () => {
  const world = flatland();
  const snow = new Snow(world);
  snow.apply([BALL, u(10.5), u(21.6), u(10.5), u(0.5), ...LEVEL, 5]);
  snow.apply([BALL, u(10.5), u(22.35), u(10.5), u(0.35), ...LEVEL, 6]);
  snow.apply([PUT, 7, BIT_BY_KEY.carrot, u(10.5), u(22.35), u(10.85), 707, 0, 0, 707, 0, 100, 0]);
  const held = (i, j) => j < 21.3 * N;
  const at = [10.5 * N, 22.05 * N, 10.5 * N, 10];
  assert.deepEqual(unheld(snow.field, ...at, held), []);
  const fell = [];
  for (let z = 10; z < 11.1; z += 0.1) snow.apply([CUT, u(9.8), u(22.05), u(z), u(11.2), u(22.05), u(z), 8], { fallen: (bit) => fell.push(bit.id) });
  assert.deepEqual(fell, []);
  const loose = unheld(snow.field, ...at, held);
  assert.equal(loose.length, 1);
  const [p] = loose;
  assert.ok(Math.abs(p.middle[1] / N - 22.4) < 0.12);
  snow.apply([DROP, ...p.at.map((v) => v * 4 + 2), p.n, u(21.2)], { fallen: (bit) => fell.push(bit.id) });
  assert.ok(!inside(snow.field, 10.5, 22.5, 10.5));
  assert.deepEqual(fell, [7]);
  assert.equal(snow.bits.size, 0);
  assert.deepEqual(unheld(snow.field, ...at, held), []);
  // Someone who saw another piece there than we do is not believed.
  const before = amount(snow.field);
  assert.equal(snow.apply([DROP, u(10.5), u(21.6), u(10.5), 9, u(21.2)]), 0);
  assert.equal(amount(snow.field), before);
});

test('the snow on the ground is scooped, tracked, and falls again', () => {
  const b = new Blanket(flatland());
  assert.equal(b.gone(10.5, 10.5), 0);
  let took = 0;
  b.strike([SCRAPE, u(10.5), u(10.5), u(0.5), 200], (x, z, much) => (took += much));
  assert.ok(b.gone(10.5, 10.5) > 0.7);
  assert.equal(b.gone(11.2, 10.5), 0);
  assert.ok(took > 50 && took < 256, `${took}`);
  b.strike([TRACK, u(20.2), u(20.5), u(23.4), u(20.5), u(0.4), BARE]);
  for (let x = 20.3; x < 23.3; x += 0.2) assert.equal(b.gone(x, 20.5), 1);
  assert.equal(b.gone(22, 21.2), 0);
  // (Twice the same way takes no more.)
  took = 0;
  b.strike([TRACK, u(20.2), u(20.5), u(23.4), u(20.5), u(0.4), BARE], (x, z, much) => (took += much));
  assert.equal(took, 0);
  b.step(FALL_TIME * 100);
  assert.ok(Math.abs(b.gone(22, 20.5) - 155 / 255) < 0.01, `${b.gone(22, 20.5)}`);
  b.step(FALL_TIME * 200);
  assert.equal(b.gone(22, 20.5), 0);
  assert.equal(b.tile(22, 20), null);
});

test('a brick packs small and comes back just as it was', () => {
  const f = field();
  for (let i = 0; i < 12; i++) strike(f, [HEAP, u(12.5), u(21.2), u(12.5), 120, 5, -3, i]);
  strike(f, [BALL, u(20.5), u(21.8), u(20.5), u(0.6), ...LEVEL, 5]);
  strike(f, [SMOOTH, u(20.5), u(22.2), u(20.5), u(0.5), 80]);
  let bytes = 0;
  for (const b of f.bricks.values()) {
    const packed = packCells(b.d);
    bytes += packed.length;
    assert.ok(Buffer.from(unpackCells(packed)).equals(Buffer.from(b.d)));
  }
  assert.ok(bytes / f.bricks.size < 420, `${bytes / f.bricks.size} bytes a brick`);
  assert.ok(packCells(EMPTY).length <= 8);
  assert.ok(packCells(SOLID_SNOW).length <= 12, `${packCells(SOLID_SNOW).length}`);
  // Anything at all, not only what looks like snow.
  const rng = new Rng(4);
  const noise = Uint8Array.from({ length: CELLS }, () => rng.int(0, MOST));
  assert.deepEqual(unpackCells(packCells(noise)), noise);
  const list = [[3, Uint8Array.from([1, 2, 3])], [70000, new Uint8Array(0)], [70001, new Uint8Array(200).fill(9)]];
  assert.deepEqual(unpackList(packList(list)).map(([k, v]) => [k, [...v]]), list.map(([k, v]) => [k, [...v]]));
});

test('a save brings it all back, and only what people did is in it', () => {
  const world = flatland(64);
  const wild = [
    [BANK, u(20), u(21.3), u(20), u(5), u(3), u(2.6), 800, 600, 0, 0, 7],
    [BALL, u(40.5), u(21.8), u(40.5), u(0.6), ...LEVEL, 5],
    [PUT, 1, BIT_BY_KEY.coal, u(40.5), u(21.8), u(41.1), 707, 0, 0, 707, 0, 100, 0],
    [PUT, 2, BIT_BY_KEY.coal, u(40.5), u(21.8), u(39.9), -707, 0, 0, 707, 0, 100, 0],
  ];
  const snow = new Snow(world, { wild });
  assert.ok(snow.field.bricks.size > 200);
  assert.equal(snow.field.made, 0);
  assert.equal(snow.bits.size, 2);
  const none = JSON.stringify(snow.save());
  assert.ok(none.length < 400, none);

  snow.apply([DIG, u(20), u(23), u(20), u(0.6), 0, 127, 0, 3]);
  snow.apply([BALL, u(50.5), u(21.8), u(50.5), u(0.5), ...LEVEL, 5]);
  snow.apply([DYE, u(50.5), u(22.2), u(50.5), 20, 4, 9]);
  snow.apply([PUT, 9, BIT_BY_KEY.scarf, u(50.5), u(22.2), u(50.5), ...LEVEL, 3, 120, 0]);
  snow.apply([PULL, 2]);
  snow.apply([ROLL, 77, u(30), u(21.6), u(30), u(0.4), 100, 200, 300, 900, 1234, 1]);
  snow.apply([TRACK, u(30), u(30), u(33), u(30), u(0.4), 220]);
  // A whole block of the drift dug right away is gone, and stays gone.
  const whole = [...snow.field.bricks.values()].find((b) => b.y === 22);
  snow.setBrick(whole.key, EMPTY, null);
  const save = JSON.parse(JSON.stringify(snow.save()));
  assert.ok(JSON.stringify(save).length < 16000, `${JSON.stringify(save).length}`);
  const back = Snow.load(world, save);
  same(snow.field, back.field);
  assert.equal(back.field.made, snow.field.made);
  assert.equal(back.field.brick(whole.x, whole.y, whole.z), undefined);
  assert.deepEqual([...back.bits.keys()].sort(), [1, 9]);
  assert.deepEqual(back.bits.get(9), snow.bits.get(9));
  assert.equal(back.balls.get(77).moving, false);
  assert.ok(Math.abs(back.balls.get(77).r - 0.4) < 0.02);
  assert.ok(Math.abs(back.blanket.gone(31.5, 30) - snow.blanket.gone(31.5, 30)) < 0.05);
  const dyed = (s) => [...s.field.bricks.values()].reduce((n, b) => n + (b.c ? b.c.filter((v, i) => v && b.d[i] && b.d[i] < MOST).length : 0), 0);
  assert.ok(dyed(snow) > 100);
  assert.equal(dyed(back), dyed(snow));
  // And again, just the same.
  assert.deepEqual(back.save().made, save.made);
  // Rubbish in a save does no harm.
  for (const bad of [null, {}, { wild: 'x', made: 'zzzz', dug: '////', balls: [[1]], bits: 5 }, { wild: [[99], [BANK, 1]], made: 7 }]) assert.ok(Snow.load(flatland(), bad) instanceof Snow);
});

test('only acts that make sense are taken', () => {
  const world = flatland();
  const good = [
    [LUMP, 100, 1400, 100, 12, 0, 127, 0, 5],
    [ROLL, 5, 100, 1400, 100, 20, 0, 0, 0, 1000, 5, 0],
    [GONE, 5, 0],
    [PUT, 5, 0, 100, 1400, 100, 0, 0, 0, 1000, 0, 100, 1],
    [HOLD, 1, 12, 5],
    [THROW, 100, 1400, 100, 500, 300, -500, 10],
    [SPLAT, 100, 1400, 100, 0, 127, 0, 12],
  ];
  for (const a of good) assert.ok(validAct(a, world), JSON.stringify(a));
  for (const a of good) {
    assert.ok(!validAct([...a, 1], world));
    assert.ok(!validAct(a.slice(0, -1), world));
    assert.ok(!validAct(a.map((v, i) => (i === 1 ? 1e9 * 4 : v)), world));
    assert.ok(!validAct(a.map((v, i) => (i === 1 ? '5' : v)), world));
    assert.ok(!validAct(a.map((v, i) => (i === 1 ? 5.5 : v)), world));
  }
  // The wind's own, and what is no act at all.
  for (const a of [[BANK, 100, 1400, 100, 100, 100, 100, 1000, 0, 0, 0, 5], [], null, [0], [99], 'x', [CUT, 100, 1400, 100, 2000, 1400, 100, 5]]) assert.ok(!validAct(a, world), JSON.stringify(a));
  assert.deepEqual(placeOf([LUMP, 128, 1408, 192, 12, 0, 127, 0, 5]), [2, 22, 3]);
  assert.deepEqual(placeOf([SCRAPE, 128, 192, 12, 5]), [2, null, 3]);
  assert.equal(placeOf([PULL, 5]), null);
  assert.ok(u(BALL_MAX) < 128);
  assert.equal(new Set(BITS.map((b) => b.key)).size, BITS.length);
  assert.ok(DYES.length <= 16);
});
