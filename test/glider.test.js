// The hang-glider from the shop (shop.js GEAR, physics.js GLIDE,
// avatar.js hangUnder): dear, kept, flown, folded, seen by friends, and no
// way round a gate that is still shut.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../public/vendor/three.module.js';
import { ANIM, Avatar } from '../public/js/render/avatar.js';
import { GLIDER } from '../public/js/render/glider-model.js';
import { AdventureSim, SNEAK_MS } from '../public/js/shared/adventure.js';
import { buildIsle } from '../public/js/shared/isle-maps.js';
import * as B from '../public/js/shared/blocks.js';
import { addProgress } from '../public/js/shared/keeper.js';
import { GLIDE, makeBody, openGlider, stepBody } from '../public/js/shared/physics.js';
import { cleanGear, CLOTHES, GEAR, gearKind, gearMove, wearing, WEAPONS } from '../public/js/shared/shop.js';
import { World } from '../public/js/shared/world.js';
import { Profile } from '../public/js/profile.js';

const PRICE = gearKind('glider').levels[0].price;

// Flat grass, feet on it at 6; water from x = 150 on.
function meadow() {
  const w = new World({ W: 200, H: 64, D: 32, sea: 3 });
  for (let x = 0; x < 200; x++) for (let z = 0; z < 32; z++) for (let y = 0; y <= 5; y++) w.set(x, y, z, y === 5 ? (x < 150 ? B.GRASS : B.WATER) : B.STONE);
  return w;
}
const step = (w, b, input, seconds) => {
  for (let i = 0; i < seconds * 60; i++) stepBody(w, b, input, 1 / 60);
};
// A jump off the ground, a moment ago.
function jumped(w, x = 10) {
  const b = makeBody(x, 6, 16);
  step(w, b, {}, 0.1);
  step(w, b, { jump: true }, 1 / 60);
  step(w, b, {}, 0.2);
  assert.equal(b.onGround, false);
  return b;
}

test('the hang-glider is the dearest gear there is, and makes nobody faster on foot', () => {
  const coins = [...GEAR.filter((g) => g.key !== 'glider').flatMap((g) => g.levels), ...CLOTHES, ...WEAPONS].map((x) => x.price);
  assert.ok(PRICE >= 5 * Math.max(...coins));
  assert.equal(gearMove(cleanGear({ glider: 1 }), { walk: 1, run: 1, swim: 1, fly: 1, flyUp: 1 }), null);
});

test('it is bought once for all its coins, put on, taken off, tidied and kept when profiles are joined', () => {
  const p = new Profile();
  p.data.coins = PRICE - 1;
  assert.equal(p.buy('glider'), false, 'a coin short');
  p.data.coins = PRICE + 5;
  assert.equal(p.buy('glider'), true);
  assert.equal(p.data.coins, 5);
  assert.equal(wearing(p.data.gear, 'glider'), 1);
  p.data.coins = PRICE;
  assert.equal(p.buy('glider'), false, 'once is enough');
  p.wear('glider', false);
  assert.equal(wearing(p.data.gear, 'glider'), 0);
  assert.equal(cleanGear({ glider: 7 }).glider, 1);
  assert.equal(addProgress({ gear: {} }, { gear: { glider: 1 } }).gear.glider, 1);
  assert.equal(addProgress({ gear: { glider: 1 } }, { gear: {} }).gear.glider, 1);
});

test('opened off a jump it lifts you, carries you far and folds as you land', () => {
  const w = meadow();
  const b = jumped(w);
  assert.equal(openGlider(w, b, Math.PI / 2, true), true);
  assert.equal(openGlider(w, b, 0, true), false, 'open already');
  let top = 0;
  let secs = 0;
  while (b.gliding && secs < 20) {
    step(w, b, { mx: 1 }, 1 / 60);
    top = Math.max(top, b.y);
    secs += 1 / 60;
  }
  assert.ok(top > 9 && top < 13, `lifted to ${top}`);
  assert.ok(b.x - 10 > 40 && b.x - 10 < 90, `carried ${b.x - 10}`);
  assert.ok(b.onGround && b.y < 6.05);
  step(w, b, { mx: 1 }, 1);
  assert.ok(b.vx < 5, 'and on foot again');
});

test('with nobody steering it drifts the way you face, and down held it dives', () => {
  const w = meadow();
  const b = makeBody(60, 40, 16);
  step(w, b, {}, 0.5);
  assert.ok(openGlider(w, b, -Math.PI / 2, false));
  step(w, b, {}, 1.5);
  assert.ok(Math.abs(b.vx + GLIDE.drift) < 0.01 && Math.abs(b.vz) < 0.01);
  assert.ok(Math.abs(b.vy + GLIDE.sink) < 0.01, 'a fall caught');
  step(w, b, { mx: -1, down: true }, 1);
  assert.ok(Math.abs(b.vy + GLIDE.dive) < 0.01);
  assert.ok(Math.abs(b.vx + GLIDE.swoop) < 0.01);
});

test('it opens only up in the air, not just over the ground coming down, and the water folds it', () => {
  const w = meadow();
  const stood = makeBody(10, 6, 16);
  step(w, stood, {}, 0.2);
  assert.equal(openGlider(w, stood, 0, true), false);
  const low = { ...makeBody(10, 7, 16), vy: -6 };
  assert.equal(openGlider(w, low, 0, true), false);
  const wet = makeBody(170, 9, 16);
  assert.ok(openGlider(w, wet, 0, false));
  step(w, wet, {}, 4);
  assert.equal(wet.gliding, false);
  assert.ok(wet.inWater);
});

test('gliding past a gate still shut sends you back, high up only once you come down', () => {
  const made = buildIsle({ stage: 1, seed: 4 });
  const { world } = made;
  const sim = new AdventureSim({ camps: made.camps, gates: made.gates, stage: 1 }, 1);
  const far = sim.camps[1];
  const at = (up) => [{ id: 1, x: far.x + 0.5, y: far.y + up, z: far.z + 2.5, flying: false, dizzy: false }];
  assert.deepEqual(sim.stepSneaks(world, 0, at(12)), []);
  assert.deepEqual(sim.stepSneaks(world, SNEAK_MS + 1, at(12)), []);
  assert.deepEqual(sim.stepSneaks(world, 5000, at(3)), []);
  assert.deepEqual(sim.stepSneaks(world, 5000 + SNEAK_MS, at(3)), [1]);
});

test('whoever hangs from it lies along under the sail, hands at its bar, and it is put away after', () => {
  for (const look of [{ animal: 'bunny', fur: 'white', shirt: 'red' }, { animal: 'kid', skin: 'golden', hair: 'short', shirt: 'red', height: 'short' }, { animal: 'grownup', skin: 'golden', hair: 'short', shirt: 'red', height: 'tall', outfit: 'cape' }]) {
    // (Seen first already gliding, as a friend may be.)
    const a = new Avatar(look);
    a.root.position.set(30, 20, 9);
    a.root.rotation.y = 1;
    for (let i = 0; i < 30; i++) a.update(1 / 60, ANIM.glide, 12);
    a.root.updateMatrixWorld(true);
    assert.equal(a.glider.visible, true);
    for (const hand of a.hands) {
      const at = a.root.worldToLocal(hand.getWorldPosition(new THREE.Vector3())).divideScalar(a.size);
      assert.ok(Math.hypot(at.y - GLIDER.bar[0], at.z - GLIDER.bar[1]) < 0.12, `${look.animal} ${at.toArray()}`);
      assert.ok(Math.abs(at.x) < 0.42);
    }
    const head = a.root.worldToLocal(a.head.getWorldPosition(new THREE.Vector3()));
    assert.ok(head.y < GLIDER.sail * a.size && head.z > 0);
    a.update(1 / 60, ANIM.idle, 0);
    assert.equal(a.glider.visible, false);
    assert.ok(Math.abs(a.body.rotation.x) < 1e-9);
  }
});
