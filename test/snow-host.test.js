// The snow of a Real Snow Island as its host keeps it
// (public/js/shared/snow/host.js): whose hands reach how far, what is taken
// back by Undo and what is not, and two pairs of hands on the same snow; how
// a body walks on what is made of it (walk.js); and an igloo's bricks
// (igloo.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { MID } from '../public/js/shared/snow/field.js';
import { SnowHost } from '../public/js/shared/snow/host.js';
import { IGLOOS, iglooBricks } from '../public/js/shared/snow/igloo.js';
import { BIT_BY_KEY, GONE, HOLD, PULL, PUT, ROLL, Snow } from '../public/js/shared/snow/index.js';
import { BALL, DIG, HEAP, LUMP, MOLD, SCRAPE, U } from '../public/js/shared/snow/strokes.js';
import { MOLD_BY_KEY } from '../public/js/shared/snow/molds.js';
import { drawnAt, madeOver, snowAbout } from '../public/js/shared/snow/walk.js';
import { CritterSim } from '../public/js/shared/critters.js';
import { makeBody, stepBody } from '../public/js/shared/physics.js';
import { startRide, stepRide } from '../public/js/shared/riding.js';
import { landingSpot } from '../public/js/shared/santa.js';
import { Loose } from '../public/js/snow/loose.js';
import { SnowPlay } from '../public/js/snow/play.js';
import { World } from '../public/js/shared/world.js';
import { findSite } from '../server/builds.js';

const u = (v) => Math.round(v * U);
const GROUND = 21;
function flatland(W = 48) {
  const world = new World({ W, H: 48, D: W, sea: 10, theme: 'realsnow', seed: 1, name: 'Test' });
  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) for (let y = 0; y < GROUND; y++) world.set(x, y, z, y === GROUND - 1 ? B.SNOW : B.DIRT);
  return world;
}
const host = () => SnowHost.of(flatland());
const someone = (id = 1, x = 20, z = 20) => ({ id, s: [x, GROUND, z], hold: null });
const lump = (x, y, z, r = 16) => [LUMP, u(x), u(y), u(z), r, 0, 127, 0, 7];
const ball = (id, x, z, r = 0.4, y = GROUND + r) => [ROLL, id, u(x), u(y), u(z), u(r), 0, 0, 0, 1000, 5, 0];
const made = (h) => {
  let n = 0;
  for (const b of h.snow.field.bricks.values()) for (const v of b.d) if (v > MID) n++;
  return n;
};

test('only a snowy island has snow to work, and only as far off as arms and shovels get', () => {
  assert.equal(SnowHost.of(new World({ W: 48, H: 48, D: 48, sea: 10, theme: 'real', seed: 1, name: 'Test' })), null);
  const h = host();
  const p = someone();
  assert.equal(h.take(p, [lump(21, 21, 20)], 0, true, 1).done.length, 1);
  assert.equal(h.take(p, [lump(40, 21, 20)], 0, true, 1).done.length, 0);
  // (A little of a snowball that burst there sticks to it.)
  assert.equal(h.take(p, [lump(40, 21, 20, 9)], 0, true, 1).done.length, 1);
});

test('who may not build may still roll balls and hold them', () => {
  const h = host();
  const p = someone();
  const { done, refused } = h.take(p, [lump(21, 21, 20), ball(4, 21, 20), [HOLD, 2, 10, 5]], 0, false, 1);
  assert.deepEqual(done.map((a) => a[0]), [ROLL, HOLD]);
  assert.equal(refused, true);
  assert.deepEqual(p.hold, [2, 10, 5]);
});

test('undo takes back one go after another, the last first, and then there is nothing more', () => {
  const h = host();
  const p = someone();
  const none = made(h);
  h.take(p, [lump(21, 21.1, 20), lump(21.1, 21.2, 20)], 0, true, 1);
  h.take(p, [lump(21, 21.3, 20)], 100, true, 1);
  const one = made(h);
  h.take(p, [lump(21, 21.7, 20)], 200, true, 2);
  assert.ok(made(h) > one && one > none);
  const back = h.undo(p);
  assert.ok(back.bricks.length > 0);
  assert.equal(made(h), one);
  h.undo(p);
  assert.equal(made(h), none);
  assert.equal(h.undo(p), null);
});

test('what a page is told on undo brings its own snow to the same', () => {
  const h = host();
  const p = someone();
  const page = new Snow(flatland());
  const acts = [lump(21, 21.1, 20), [HEAP, u(22), u(21), u(21), 300, 0, 0, 3]];
  for (const a of acts) page.apply(a);
  h.take(p, acts, 0, true, 1);
  const more = [[DIG, u(21), u(21.2), u(20), 12, 0, 127, 0, 9], [PUT, 77, BIT_BY_KEY.carrot, u(22), u(21.4), u(21), 0, 0, 0, 1000, 0, 100, 0]];
  for (const a of more) page.apply(a);
  h.take(p, more, 0, true, 2);
  const undone = h.undo(p);
  page.setBricks(undone.bricks);
  for (const a of undone.acts) page.apply(a);
  assert.equal(page.bits.size, 0);
  assert.equal(h.snow.bits.size, 0);
  assert.equal(page.field.bricks.size, h.snow.field.bricks.size);
  for (const [key, b] of h.snow.field.bricks) assert.deepEqual([...page.field.bricks.get(key).d], [...b.d]);
});

test('a block put down in a heap takes its room from the snow on every copy', () => {
  const [world, theirs] = [flatland(), flatland()];
  const h = SnowHost.of(world);
  world.onSet = (x, y, z, before, after) => h.snow.blockSet(x, y, z, after, before);
  const page = Snow.copy(theirs, h.welcome());
  assert.equal(theirs.snow, page);
  const acts = [[HEAP, u(24.5), u(GROUND + 0.1), u(24.5), 2500, 0, 0, 3], [PUT, 77, BIT_BY_KEY.carrot, u(24.5), u(GROUND + 0.5), u(24.5), 0, 0, 0, 1000, 0, 100, 0]];
  for (const a of acts) for (const snow of [h.snow, page]) snow.apply(a);
  assert.ok(page.field.brick(24, GROUND, 24) && page.bits.size === 1);
  for (const w of [world, theirs]) w.set(24, GROUND, 24, B.PLANKS);
  assert.equal(page.field.brick(24, GROUND, 24), undefined);
  assert.equal(page.bits.size, 0, 'and what was stuck on it there fell off');
  assert.equal(page.field.bricks.size, h.snow.field.bricks.size);
  for (const [key, b] of h.snow.field.bricks) assert.deepEqual([...page.field.bricks.get(key).d], [...b.d]);
});

test('a carrot pulled out is back with undo, and one put there is gone', () => {
  const h = host();
  const p = someone();
  h.take(p, [lump(21, 21.1, 20, 30)], 0, true, 1);
  const carrot = [PUT, 77, BIT_BY_KEY.carrot, u(21), u(21.4), u(20), 0, 0, 0, 1000, 0, 100, 0];
  h.take(p, [carrot], 0, true, 2);
  assert.equal(h.snow.bits.size, 1);
  h.take(p, [[PULL, 77]], 0, true, 3);
  assert.equal(h.snow.bits.size, 0);
  h.undo(p);
  assert.equal(h.snow.bits.size, 1);
  h.undo(p);
  assert.equal(h.snow.bits.size, 0);
});

test('a carrot stuck on snow that is there no more is given back', () => {
  const h = host();
  const p = someone();
  const nose = (id, z) => [PUT, id, BIT_BY_KEY.carrot, u(21), u(21.3), u(z), 707, 0, 0, 707, 0, 100, 0];
  h.take(p, [lump(21, 21.3, 20, 24)], 0, true, 1);
  const { done, back } = h.take(p, [nose(11, 20.3), nose(12, 23)], 10, true, 2);
  assert.deepEqual(done.map((a) => a[1]), [11]);
  assert.deepEqual(back, [[PULL, 12]]);
  assert.deepEqual([...h.snow.bits.keys()], [11]);
  const again = Snow.load(h.snow.world, JSON.parse(JSON.stringify(h.snow.save())));
  assert.deepEqual([...again.bits.keys()], [11], 'and what is stuck on is there again after a save');
});

test('undo gives a stacked ball back into the arms it came from, and then to where it lay', () => {
  const h = host();
  const p = someone();
  h.take(p, [ball(4, 21, 20, 0.5)], 0, true, 1);
  h.take(p, [ball(5, 22, 21, 0.35)], 0, true, 2);
  // Lifted, then set on the other, which lies still for good now.
  h.take(p, [[GONE, 5, 0], [HOLD, 3, u(0.35), 5]], 1000, true, 3);
  assert.equal(h.snow.balls.size, 1);
  h.take(p, [[GONE, 4, 1], [BALL, u(21), u(21.5), u(20), u(0.5), 0, 0, 0, 1000, 5], [HOLD, 0, 0, 0], [BALL, u(21), u(22.25), u(20), u(0.35), 0, 0, 0, 1000, 5]], 2000, true, 4);
  assert.equal(p.hold, null);
  assert.ok(made(h) > 0);
  const back = h.undo(p);
  assert.deepEqual(back.hold, [HOLD, 3, u(0.35), 5]);
  assert.deepEqual(p.hold, [3, u(0.35), 5]);
  assert.equal(made(h), 0);
  assert.deepEqual([...h.snow.balls.keys()], [4]);
  const again = h.undo(p);
  assert.deepEqual(again.hold, [HOLD, 0, 0, 0]);
  assert.equal(p.hold, null);
  assert.deepEqual([...h.snow.balls.keys()].sort(), [4, 5]);
});

test('undo gives the ball back into arms that have squeezed a snowball since', () => {
  const h = host();
  const p = someone();
  p.hold = [3, 25, 5];
  h.take(p, [[HOLD, 0, 0, 0], ball(4, 21, 20)], 0, true, 1);
  h.take(p, [[HOLD, 2, 8, 9]], 10, true, 2);
  const { acts, hold } = h.undo(p);
  assert.deepEqual(acts, [[GONE, 4, 0]]);
  assert.deepEqual(hold, [HOLD, 3, 25, 5]);
  assert.deepEqual(p.hold, [3, 25, 5]);
});

test('to squeeze a snowball is nothing to take back', () => {
  const h = host();
  const p = someone();
  h.take(p, [lump(21, 21.1, 20)], 0, true, 1);
  h.take(p, [[SCRAPE, u(20.5), u(20.5), 14, 105], [HOLD, 2, 10, 5]], 0, true, 2);
  h.undo(p);
  assert.equal(made(h), 0);
  assert.deepEqual(p.hold, [2, 10, 5]);
});

test('undo leaves alone what a friend has had their hands on since', () => {
  const h = host();
  const [me, friend] = [someone(1), someone(2)];
  h.take(me, [lump(21, 21.1, 20)], 0, true, 1);
  h.take(friend, [lump(21, 21.4, 20)], 100, true, 1);
  const theirs = [...h.goes.get(2)[0].bricks.keys()];
  const both = new Map(theirs.map((key) => [key, h.snow.field.bricks.get(key).d]));
  h.undo(me);
  for (const key of theirs) assert.equal(h.snow.field.bricks.get(key).d, both.get(key));
});

test('snow two pairs of hands were on at once is sent round again as it is here', () => {
  const h = host();
  const [me, friend] = [someone(1), someone(2)];
  h.take(me, [lump(21, 21.1, 20)], 0, true, 1);
  h.take(friend, [lump(21.1, 21.2, 20)], 200, true, 1);
  assert.equal(h.step(0.1, 300), null);
  const again = h.step(0.1, 2000);
  assert.ok(again.length > 0);
  assert.equal(h.step(0.1, 2100), null);
});

test('a friend’s hands on a ball keep it from being rolled away under them', () => {
  const h = host();
  const [me, friend] = [someone(1), someone(2)];
  h.take(me, [ball(4, 21, 20)], 0, true, 1);
  assert.equal(h.take(friend, [ball(4, 21.5, 20)], 100, true, 1).back.length, 1);
  assert.equal(h.snow.balls.get(4).x, 21);
  assert.equal(h.take(friend, [ball(4, 21.5, 20)], 2000, true, 1).done.length, 1);
  assert.equal(h.snow.balls.get(4).x, 21.5);
});

// Someone walks into a ball on a page, where the snow is drawn `dip` under the
// top of its blocks; how far that gets it, and how much bigger.
function pushed(dip, each = null) {
  const world = flatland();
  const { snow } = SnowHost.of(world);
  const top = GROUND - dip;
  const r = 9 / 64;
  snow.apply(ball(4, 20.5, 20.5, r, top + r * 0.96));
  each?.(world);
  const me = { x: 19.8, z: 20.5, vx: 4.6, vz: 0 };
  const play = {
    snow,
    world,
    field: snow.field,
    game: { pid: 1, me: { body: me } },
    // (How the snow lies, as render/life/snow/lie.js has it: a fence is not
    // what it lies on.)
    view: { lie: { tops: new Int16Array(world.W * world.D).fill(GROUND) }, puffs: { burst() {} } },
    overLand: SnowPlay.prototype.overLand,
    standAt: () => top,
    topAt: () => top + 0.1,
    restAt: () => 0.3,
    wet: () => false,
    do: (act) => snow.apply(act),
    send() {},
    sound() {},
    shove(b, dx, dz) {
      b.x += dx;
      b.z += dz;
    },
  };
  const loose = new Loose(play);
  for (let i = 0; i < 60; i++) {
    me.x += me.vx / 60;
    loose.step(1 / 60, me, top);
  }
  const b = snow.balls.get(4);
  return { far: b.x - 20.5, more: b.r - r };
}

test('a ball is rolled on and grows where the smooth snow dips under the top of its blocks, and a fence still stops it', () => {
  for (const dip of [-0.1, 0, 0.18, 0.28, 0.4]) {
    const { far, more } = pushed(dip);
    assert.ok(far > 2 && more > 0.03, `${dip} under: ${far} on, ${more} bigger`);
  }
  // (Where the snow is level with the blocks: a fence is in the way from there up.)
  const fence = pushed(0, (world) => {
    for (let z = 18; z < 24; z++) world.set(22, GROUND, z, B.FENCE);
  });
  assert.ok(fence.far > 0.5 && fence.far < 1.5, `${fence.far} on, up to the fence`);
});

// ---------------------------------------------------------------- walking

// Someone on foot on an island, drawn a little higher than its blocks have
// them, as everyone on snow is (walk.js RoughFoot).
const UP = 0.15;
function walker(x, z) {
  const world = flatland();
  const { snow } = SnowHost.of(world);
  const b = makeBody(x, GROUND, z);
  const go = (input, secs, each = null) => {
    for (let i = 0; i < secs * 60; i++) {
      stepBody(world, b, input, 1 / 60);
      each?.(b);
    }
    return b;
  };
  return { snow, world, b, go };
}

test('a heap is walked up and down again, without a hop', () => {
  const { snow, b, go } = walker(18, 24);
  for (let i = 0; i < 10; i++) snow.apply([HEAP, u(24), u(GROUND + 0.3), u(24), 600, 0, 0, i * 77]);
  assert.equal(snowAbout(snow.field, 24, GROUND, 24), true);
  assert.equal(snowAbout(snow.field, 14, GROUND, 24), false);
  let [top, was, hop, air] = [0, GROUND, 0, 0];
  go({ mx: 1, mz: 0 }, 2.6, () => {
    top = Math.max(top, b.y - GROUND);
    hop = Math.max(hop, Math.abs(b.y - was));
    was = b.y;
    if (!b.onGround) air++;
  });
  assert.ok(top > 0.7, `up to ${top}`);
  assert.ok(hop < 0.17, `${hop} in a frame`);
  assert.ok(air < 14, `${air} frames in the air`);
  assert.ok(b.x > 27 && Math.abs(b.y - GROUND) < 0.02, `${b.x}, ${b.y}`);
});

test('nobody is stuck at the steep foot of a heap, whichever side they come from', () => {
  for (const [n, load] of [[3, 150], [14, 150], [30, 150]]) {
    for (const off of [-0.8, -0.25, 0, 0.1, 0.5, 1.2]) {
      for (const [mx, mz] of [[1, 0], [0, -1], [0.7, -0.7]]) {
        const { snow, b, go } = walker(24 - mx * 2.6 + (mx === 1 ? 0 : off), 24 - mz * 2.6 + (mx === 1 ? off : 0));
        for (let i = 0; i < n; i++) snow.apply([HEAP, u(24), u(GROUND + 0.2 + UP), u(24), load, 0, 0, i * 37 + 5]);
        const [x, z] = [b.x, b.z];
        go({ mx, mz }, 1.6);
        assert.ok(Math.hypot(b.x - x, b.z - z) > 5, `${n} loads of ${load}, ${off} to the side, going ${mx}, ${mz}: ${Math.hypot(b.x - x, b.z - z)}`);
      }
    }
  }
});

test('uphill in snow is slower going than on the level', () => {
  const far = (n) => {
    const { snow, b, go } = walker(21.4, 24);
    for (let i = 0; i < n; i++) snow.apply([HEAP, u(24), u(GROUND + 0.3), u(24), 260, 0, 0, i * 37 + 5]);
    go({ mx: 1, mz: 0 }, 0.6);
    return b.x;
  };
  assert.ok(far(10) < far(0) - 0.3, `${far(10)}, ${far(0)} on the level`);
});

test('a wall of snow stops you, slides you along it, and can be jumped when low', () => {
  const wall = (rows) => {
    const w = walker(22, 24);
    for (let j = 0; j < rows; j++) for (let i = -5; i <= 5; i++) w.snow.apply([MOLD, u(24), u(GROUND + 0.33 + j * 0.31), u(24 + i * 0.54 + (j & 1) * 0.27), 0, 707, 0, 707, MOLD_BY_KEY.brick, 100]);
    return w;
  };
  const straight = wall(5);
  straight.go({ mx: 1, mz: 0 }, 1.5);
  assert.ok(straight.b.x < 23.75, `${straight.b.x}`);
  const slanting = wall(5);
  slanting.go({ mx: 0.8, mz: 0.6 }, 0.7);
  assert.ok(slanting.b.x < 23.8 && slanting.b.z > 24.8, `${slanting.b.x}, ${slanting.b.z}`);
  const low = wall(2);
  low.go({ mx: 1, mz: 0 }, 0.4);
  low.go({ mx: 1, mz: 0, jump: true }, 0.3);
  low.go({ mx: 1, mz: 0 }, 0.8);
  assert.ok(low.b.x > 24.6, `${low.b.x}`);
});

test('a den is gone into with your head down, and snowed under you come up again', () => {
  const { snow, b, go } = walker(19, 24);
  for (let i = 0; i < 40; i++) snow.apply([HEAP, u(24), u(GROUND + 0.3), u(24), 1500, 0, 0, i * 77]);
  for (let x = 20; x <= 24.6; x += 0.18) snow.apply([DIG, u(x), u(GROUND + 0.72), u(24), 38, 0, 127, 0, 9]);
  let duck = 0;
  go({ mx: 1, mz: 0 }, 3, () => (duck = Math.max(duck, b.duck ?? 0)));
  assert.ok(b.x > 23, `${b.x}`);
  assert.ok(b.y - GROUND < 0.35, `${b.y}`);
  assert.ok(duck > 0.1, `${duck}`);
  // Let the den in.
  for (let i = 0; i < 6; i++) snow.apply([BALL, u(b.x), u(GROUND + 0.8), u(24), 80, 0, 0, 0, 1000, 5]);
  go({}, 2.5);
  assert.ok(b.y - GROUND > 0.9, `${b.y}`);
});

// ---------------------------------------------------------------- sleds and animals

const heap = (snow, x, z, loads) => {
  for (let i = 0; i < loads; i++) snow.apply([HEAP, u(x), u(GROUND + 0.1), u(z), 700, 0, 0, i * 77]);
};
const wall = (snow, x, z) => {
  for (let j = 0; j < 4; j++) for (let i = -3; i <= 3; i++) snow.apply([MOLD, u(x + i * 0.7), u(GROUND + 0.1 + j * 0.45), u(z), 0, 0, 0, 1000, MOLD_BY_KEY.brick, 150]);
};
// A sled going this fast along z, pushed on: where it is in each frame, how
// high (as drawn), and whether it is in the air.
function sledding(make, { fast = 11, secs = 4 } = {}) {
  const world = flatland();
  const { snow } = SnowHost.of(world);
  make(snow);
  const ride = startRide(world, 'sled', { x: 24, y: GROUND, z: 12, yaw: 0 });
  ride.body.vz = fast;
  const log = [];
  for (let i = 0; i < secs * 60; i++) {
    stepRide(world, ride, { mx: 0, mz: 1 }, 1 / 60);
    const b = ride.body;
    log.push({ z: b.z, high: drawnAt(world.foot, b.x, b.y, b.z, b.radius) - GROUND, air: !b.onGround });
  }
  return log;
}

test('a sled flies off the top of a heap, and comes down again', () => {
  const log = sledding((snow) => heap(snow, 24, 22, 5));
  const air = log.filter((a) => a.air);
  assert.ok(air.length > 20, `${air.length} frames in the air`);
  assert.ok(Math.max(...air.map((a) => a.high)) > 1, 'well up');
  assert.ok(air.every((a) => a.z > 20.5), 'only from the heap on');
  assert.ok(!log.at(-1).air && log.at(-1).high < 0.2, 'and down');
  assert.ok(log.at(-1).z > 28, `${log.at(-1).z}`);
  for (const [i, a] of log.entries()) if (i) assert.ok(Math.abs(a.high - log[i - 1].high) < 0.27, `${a.high} from ${log[i - 1].high}`);
});

test('a wall of snow stops a sled', () => {
  const log = sledding((snow) => wall(snow, 24, 22));
  assert.ok(log.at(-1).z < 22 && log.at(-1).z > 21, `${log.at(-1).z}`);
  assert.ok(log.every((a) => a.high < 0.2));
});

// One animal, in someone's steps if `to` says where they are: where it goes.
function beast(type, make, { y = GROUND, to = null, secs = 9, ...more } = {}) {
  const world = flatland();
  const { snow } = SnowHost.of(world);
  make(snow);
  const sim = new CritterSim(1);
  const c = { id: 1, type, x: 24, y, z: 24, vy: 0, yaw: 0, state: 'idle', timer: 3, tx: 24, tz: 24, home: { x: 24, z: 24 }, follow: to ? 9 : 0, followUntil: Infinity, happyUntil: 0, rider: 0, passengers: [], ...more };
  sim.list.push(c);
  const people = new Map(to ? [[9, { x: to[0], y: GROUND, z: to[1], yaw: 0, anim: 0 }]] : []);
  let top = 0;
  const inside = [];
  for (let i = 0; i < secs * 10; i++) {
    sim.step(world, 0.1, i * 100, people);
    const high = drawnAt(world.foot, c.x, c.y, c.z);
    top = Math.max(top, high - GROUND);
    inside.push(snow.field.sample(c.x, high + 0.25, c.z) > MID);
  }
  return { c, top, inside };
}

test('animals go over a heap, are stopped by a wall, and come up when snowed under', () => {
  for (const type of ['bunny', 'chick', 'penguin', 'seal', 'reindeer', 'polarbear']) {
    const over = beast(type, (snow) => heap(snow, 24, 28, 5), { to: [24, 33] });
    assert.ok(over.c.z > 30 && over.top > 0.8, `${type} over a heap: ${over.c.z}, ${over.top}`);
    assert.ok(!over.inside.includes(true), `${type} went through it`);
    const stopped = beast(type, (snow) => wall(snow, 24, 28), { to: [24, 33] });
    assert.ok(stopped.c.z < 28 && stopped.c.z > 26.5, `${type} at a wall: ${stopped.c.z}`);
    const under = beast(type, (snow) => heap(snow, 24, 24, 6));
    assert.ok(under.inside[0] && !under.inside.slice(12).includes(true), `${type} snowed under`);
    // (Up on a heap higher than it would jump down from, but it is only snow.)
    const down = beast(type, (snow) => heap(snow, 24, 24, 16), { y: GROUND + 2.5, to: [24, 34] });
    assert.ok(down.c.z > 30 && down.c.y - GROUND < 0.1, `${type} down from the top: ${down.c.z}, ${down.c.y - GROUND}`);
  }
});

test('a bird that comes down on a heap sits on top of it', () => {
  for (const type of ['bird', 'owl', 'magpie']) {
    const { inside, top } = beast(type, (snow) => heap(snow, 24, 24, 9), { mode: 'perch', perch: 'ground', secs: 2 });
    assert.ok(top > 0.8, `${type}: ${top}`);
    assert.ok(!inside.includes(true), `${type} in the snow`);
  }
});

test('a sled left on top of a heap stays there', () => {
  const { c } = beast('sled', (snow) => heap(snow, 24, 24, 16), { y: GROUND + 2.5 });
  assert.ok(c.y - GROUND > 1.8 && Math.hypot(c.x - 24, c.z - 24) < 0.05, `${c.y - GROUND}`);
});

test('nobody builds, nor lands a sleigh, on what someone has made', () => {
  const rand = () => {
    let i = 0;
    return () => ((i += 0.618034), i % 1);
  };
  const near = { x: 24, y: GROUND, z: 24 };
  // A heap in the very place they would pick, one after another.
  const world = flatland(64);
  const { snow } = SnowHost.of(world);
  for (let n = 0; n < 4; n++) {
    const site = findSite(world, 3, { near, random: rand(), open: true });
    for (let x = site.x - 3; x <= site.x + 3; x++) for (let z = site.z - 3; z <= site.z + 3; z++) assert.equal(madeOver(snow.field, x, z, GROUND), 0);
    const land = landingSpot(world, near, rand());
    assert.equal(land.y, GROUND);
    for (const [x, z] of [[land.x, land.z], [site.x, site.z]]) heap(snow, x, z, 5);
    assert.ok(madeOver(snow.field, site.x, site.z, GROUND) > GROUND);
  }
});

// ---------------------------------------------------------------- an igloo

test('an igloo’s bricks go up ring by ring, leave a way in, and close over your head', () => {
  for (const R of IGLOOS) {
    const list = iglooBricks(R, 0.4);
    assert.ok(list.length > 40 && list.length < 260, `${R}: ${list.length}`);
    const world = flatland();
    const { snow } = SnowHost.of(world);
    for (const e of list) snow.apply([MOLD, u(24 + e.x), u(GROUND + e.y), u(24 + e.z), ...e.q.map((v) => Math.round(v * 1000)), e.which, Math.round(e.size * 100)]);
    const { field } = snow;
    // Room to stand in the middle, and a roof over that.
    assert.ok(field.sample(24, GROUND + 0.8, 24) <= MID);
    const roof = field.raycast(24, GROUND + 0.8, 24, 0, 1, 0, 6);
    assert.ok(roof, `${R}: open at the top`);
    assert.ok(roof.y - GROUND > R * 0.8 && roof.y - GROUND < R * 1.35, `${R}: ${roof.y - GROUND}`);
    // All round it is shut, but for one way in.
    const open = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 2 * Math.PI;
      if (!field.raycast(24, GROUND + 0.45, 24, Math.sin(a), 0, Math.cos(a), R * 1.4)) open.push(i);
    }
    assert.ok(open.length >= 2 && open.length <= 14, `${R}: open at ${open}`);
  }
});
