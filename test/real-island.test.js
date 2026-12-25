// A Real Island: one more kind of island (shared/worldgen.js, realland.js),
// blocks as every other is, but drawn as the real thing: its land, sea and
// sky, all that grows, stands or is built there, and everyone on it
// (public/js/render/life/). What can be told without a screen is told here:
// the lie of the land, that every block, animal, pet, monster and weapon has
// a real one to be drawn as, and what keeps their pictures quick to make.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../public/vendor/three.module.js';
import { Avatar } from '../public/js/render/avatar.js';
import { CritterModel } from '../public/js/render/critter-models.js';
import { bakeBreed } from '../public/js/render/dog-model.js';
import { coarsely, grainNow, Store } from '../public/js/render/grain.js';
import { realArm } from '../public/js/render/life/arms.js';
import { holdOf } from '../public/js/render/life/holds.js';
import { realCreature } from '../public/js/render/life/monsters.js';
import { standing } from '../public/js/render/life/photo.js';
import { VEHICLES as REAL_VEHICLES } from '../public/js/render/life/vehicles.js';
import { PetModel } from '../public/js/render/pet-models.js';
import { isRealAnimal } from '../public/js/render/real-animals.js';
import * as B from '../public/js/shared/blocks.js';
import { CRITTER_INFO, CRITTER_TYPES } from '../public/js/shared/critters.js';
import { DefenseSim, WAVES, waveOf, WILD_WAVES } from '../public/js/shared/defense.js';
import { MonsterSim, WILDLIFE } from '../public/js/shared/monsters.js';
import { PET_INFO } from '../public/js/shared/pets.js';
import { WEAPONS } from '../public/js/shared/shop.js';
import { STAMPS } from '../public/js/shared/stamps.js';
import { World } from '../public/js/shared/world.js';
import { generate, THEMES } from '../public/js/shared/worldgen.js';

const SEEDS = [1, 7, 42, 777, 12345];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const islands = SEEDS.map((seed) => generate({ seed, theme: 'real' }));

function counts(world) {
  const n = new Map();
  for (const id of world.blocks) n.set(id, (n.get(id) ?? 0) + 1);
  return (id) => n.get(id) ?? 0;
}
const topOf = (world, x, z) => {
  let y = world.H - 1;
  while (y > 0 && !world.get(x, y, z)) y--;
  return y;
};

// ---------------------------------------------------------------- the land

test('a Real Island is a choice in Make an island, and stays one through a save', () => {
  assert.ok(THEMES.some((t) => t.key === 'real' && t.name === 'Real Island'));
  const { world } = islands[0];
  assert.equal(world.theme, 'real');
  const kept = World.decode(JSON.parse(JSON.stringify(world.meta())), world.encode());
  assert.equal(kept.theme, 'real');
  assert.deepEqual(kept.blocks, world.blocks);
});

test('the same seed makes the same Real Island, another a different one', () => {
  const again = generate({ seed: 42, theme: 'real' });
  assert.deepEqual(again.world.spawn, islands[2].world.spawn);
  assert.ok(Buffer.from(again.world.blocks.buffer).equals(Buffer.from(islands[2].world.blocks.buffer)));
  assert.ok(!Buffer.from(again.world.blocks.buffer).equals(Buffer.from(islands[0].world.blocks.buffer)));
});

test('it has a beach, meadows, woods of its own trees, an orchard, rocks, a spring and flowers', () => {
  for (const { world } of islands) {
    const n = counts(world);
    assert.ok(n(B.SAND) > 1500, 'a sandy cove');
    assert.ok(n(B.GRASS) > 2500, 'meadows');
    assert.ok(n(B.BASALT) > 5000, 'dark rock');
    assert.ok(n(B.PEBBLES) > 50, 'shingle');
    const trees = world.blocks.filter((id) => B.isTreeFoot(id)).length;
    assert.ok(trees > 60, `woods (${trees} trees)`);
    assert.ok(world.blocks.filter((id) => B.BLOCKS[id]?.category === 'plants').length > 60, 'flowers and grass');
    // Fresh water up on the land, over the sea's level.
    let fresh = 0;
    for (let x = 0; x < world.W; x++) for (let z = 0; z < world.D; z++) for (let y = world.sea + 1; y < world.H; y++) if (world.get(x, y, z) === B.WATER) fresh++;
    assert.ok(fresh > 40, `a stream and a pond (${fresh})`);
  }
});

test('everyone starts on dry, open ground', () => {
  for (const { world } of islands) {
    const { x, y, z } = world.spawn;
    const [cx, cy, cz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    assert.ok(cy > world.sea, 'out of the sea');
    let floor = cy;
    while (floor > 0 && !B.SOLID[world.get(cx, floor, cz)]) floor--;
    assert.ok(cy - floor <= 2, 'on the ground');
    for (let up = floor + 1; up < world.H; up++) assert.ok(!B.SOLID[world.get(cx, up, cz)] && world.get(cx, up, cz) !== B.WATER, 'nothing over them');
  }
});

test('its water stays where it is: never beside thin air but where it falls', () => {
  for (const [i, { world }] of islands.entries()) {
    for (let x = 1; x < world.W - 1; x++) {
      for (let z = 1; z < world.D - 1; z++) {
        for (let y = 1; y < world.H - 1; y++) {
          if (world.get(x, y, z) !== B.WATER) continue;
          for (const [dx, dz] of SIDES) {
            if (world.get(x + dx, y, z + dz) !== B.AIR) continue;
            let down = y;
            while (world.get(x + dx, down, z + dz) === B.AIR) down--;
            assert.equal(world.get(x + dx, down, z + dz), B.WATER, `seed ${SEEDS[i]}: water at ${x},${y},${z} runs out onto dry land`);
          }
        }
      }
    }
  }
});

test('its stream runs from the spring to the sea, a block down at a time but at the falls', () => {
  for (const [i, { world }] of islands.entries()) {
    const { W, D, sea } = world;
    const level = new Int16Array(W * D).fill(-1);
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        for (let y = sea; y < world.H; y++) if (world.get(x, y, z) === B.WATER) level[x * D + z] = y;
      }
    }
    const spring = Math.max(...level);
    assert.ok(spring >= sea + 9, `seed ${SEEDS[i]}: falls worth the name`);
    // Up from the sea, side to side, never over a sill higher than the water.
    const seen = new Uint8Array(W * D);
    const next = [];
    level.forEach((y, at) => {
      if (y === sea) next.push(at);
    });
    for (const at of next) seen[at] = 1;
    while (next.length) {
      const at = next.pop();
      for (const [dx, dz] of SIDES) {
        const x = Math.floor(at / D) + dx;
        const z = (at % D) + dz;
        const to = x * D + z;
        if (x < 0 || z < 0 || x >= W || z >= D || level[to] < sea) continue;
        const up = level[to] - level[at];
        if (up > 1) assert.equal(level[to], spring, `seed ${SEEDS[i]}: a drop of ${up} at ${x},${z}, below the falls`);
        if (seen[to] || up < 0) continue;
        seen[to] = 1;
        next.push(to);
      }
    }
    level.forEach((y, at) => assert.ok(y <= sea || seen[at], `seed ${SEEDS[i]}: water at ${Math.floor(at / D)},${at % D} cannot run down to the sea`));
  }
});

test('its lawns and beaches have no lone lumps a block across', () => {
  const soft = new Set([B.GRASS, B.SAND]);
  for (const { world } of islands) {
    let lumps = 0;
    for (let x = 2; x < world.W - 2; x++) {
      for (let z = 2; z < world.D - 2; z++) {
        const y = topOf(world, x, z);
        if (soft.has(world.get(x, y, z)) && y > world.sea && SIDES.every(([a, b]) => topOf(world, x + a, z + b) < y)) lumps++;
      }
    }
    assert.ok(lumps <= 3, `${lumps} lumps`);
  }
});

test('bigger ones are as whole', () => {
  for (const size of ['big', 'huge']) {
    const { world } = generate({ seed: 7, theme: 'real', size });
    assert.ok(world.spawn.y > world.sea);
    assert.ok(counts(world)(B.GRASS) > 5000);
  }
});

// ------------------------------------------------- everything has a real one

// As the island makes things, but for the colours of them (which want a screen).
const stuffs = { mats: Object.fromEntries(['wood', 'block', 'glass', 'print', 'leaf', 'lava', 'flame', 'woodDepth', 'leafDepth'].map((k) => [k, new THREE.MeshStandardMaterial({ name: k })])), land: { material: new THREE.MeshStandardMaterial({ name: 'land' }) }, atlas: null };
const sound = (box) => [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite);

test('every block there is to build with has a real one', () => {
  const blocks = B.BLOCKS.filter((b) => b?.category);
  assert.ok(blocks.length > 150);
  let toys = [];
  for (const b of blocks) {
    // (Clocks, fans, tanks and sweets are models with a finish of their own;
    // golden, jewel and candy bricks are the same real ones on every island:
    // render/special/.)
    if (b.real || b.special) continue;
    const made = standing(stuffs, [[0, 0, 0, b.id]]);
    if (!made) {
      toys.push(b.key);
      continue;
    }
    assert.ok(sound(made.box), b.key);
    const size = made.box.getSize(new THREE.Vector3());
    assert.ok(Math.max(size.x, size.y, size.z) > 0.1 && Math.max(size.x, size.y, size.z) < 4, `${b.key} is ${size.toArray().map((v) => v.toFixed(2))} big`);
    made.dispose();
  }
  // (Printed with their picture, which only a screen has: none of them may
  // be left to that but these.)
  toys = toys.filter((key) => !/^(sign|notice)/.test(key));
  assert.deepEqual(toys, []);
});

test('no block is left with its toy picture on it', () => {
  // What is not drawn as a real thing of its own is a cube with the toy
  // box's picture printed on it: signs are, on purpose.
  const printed = [];
  for (const b of B.BLOCKS) {
    if (!b?.category || b.real || b.special) continue;
    const made = standing({ ...stuffs, atlas: { faceLayer: new Uint16Array(B.BLOCK_IDS * 3), tint: new Uint8Array(B.BLOCK_IDS * 3) } }, [[0, 0, 0, b.id]]);
    made?.group.traverse((o) => o.name === 'prints' && printed.push(b.key));
    made?.dispose();
  }
  assert.deepEqual(printed, []);
});

test('every stamp can be stood up for its picture', () => {
  for (const s of STAMPS) {
    if (!s.cells?.length) continue;
    const made = standing(stuffs, s.cells.map(([x, y, z, id]) => [x, y, z, id]));
    assert.ok(made && sound(made.box), s.key);
    made.dispose();
  }
});

test('every animal and vehicle has a real one that moves', () => {
  const box = new THREE.Box3();
  for (const type of CRITTER_TYPES) {
    // (The magpie of the Golden Bells comes to no other island, nor a fun
    // park's rides; and dogs are real ones everywhere.)
    if (['magpie', 'dog', 'carousel', 'ferris', 'coaster'].includes(type)) continue;
    const real = new CritterModel(type, 1, 'real');
    const toy = new CritterModel(type, 1, 'sunny');
    assert.equal(real.theme, 'real');
    for (const state of ['idle', 'walk', 'run', 'sleep', 'eat']) real.update(0.1, state, true);
    let own = 0;
    const shapes = new Set();
    toy.group.traverse((o) => o.geometry && shapes.add(o.geometry));
    real.group.updateMatrixWorld(true);
    real.group.traverse((o) => (own += o.geometry && !shapes.has(o.geometry) ? 1 : 0));
    assert.ok(own > 0, `${type} is only the toy`);
    assert.ok(sound(box.setFromObject(real.group)), type);
    real.dispose();
    toy.dispose();
  }
});

test('whoever drives a real vehicle or sits in one holds on to something of it', () => {
  for (const type of Object.keys(REAL_VEHICLES)) {
    // (Stood on, by grips of its own, or just stepped into.)
    if (['scooter', 'hoop', 'rope'].includes(type)) continue;
    const { ride } = CRITTER_INFO[type];
    const hold = holdOf(ride);
    assert.ok(hold, `nothing to hold on ${type}`);
    assert.ok(hold.legs, `${type}: nowhere for their legs`);
  }
});

test('every pet has a real one, in each of its coats', () => {
  for (const [kind, info] of Object.entries(PET_INFO)) {
    for (const coat of Object.keys(info.coats ?? { plain: 1 })) {
      const pet = new PetModel({ kind, coat }, '#c04040', { real: true });
      for (const pose of ['idle', 'walk', 'sit']) pet.update(0.1, pose);
      assert.ok(sound(new THREE.Box3().setFromObject(pet.group)), `${kind} ${coat}`);
      pet.dispose();
    }
  }
});

test('people of every kind are real there too, and are toys everywhere else', () => {
  const look = { animal: 'kid', gender: 'girl', skin: 'golden', hair: 'long', hairColor: 'brown', shirt: 3, hat: 'cap', head: 'oval', height: 'middle', build: 'middle', color: '#e0b070' };
  for (const animal of ['kid', 'grownup', 'bunny', 'cat', 'bear', 'puppy', 'fox', 'panda', 'frog', 'pig', 'mouse', 'koala', 'alien']) {
    const real = new Avatar({ ...look, animal }, { real: true });
    const toy = new Avatar({ ...look, animal });
    assert.equal(Boolean(real.real), true);
    assert.equal(Boolean(toy.real), false);
    real.update(0.1, 1, 1);
    assert.ok(sound(new THREE.Box3().setFromObject(real.root)), animal);
    real.dispose();
    toy.dispose();
  }
});

// ------------------------------------------------------------ its creatures

// (Wolves, foxes and boars are the Wild Isle's.)
const isReal = (kind) => Boolean(realCreature(kind)) || isRealAnimal(kind, true);

test('what comes out on a Real Island is what lives in the wild, none of it a toy box monster', () => {
  const sim = new MonsterSim(islands[0].world, { rng: undefined });
  const seen = { day: new Set(), night: new Set() };
  for (let i = 0; i < 4000; i++) for (const night of [false, true]) seen[night ? 'night' : 'day'].add(sim.pickKind(night, 'real'));
  for (const when of ['day', 'night']) {
    assert.deepEqual([...seen[when]].sort(), ['snapper', ...Object.keys(WILDLIFE[when])].sort(), when);
    for (const kind of seen[when]) assert.ok(isReal(kind), `${kind} has a real one`);
  }
});

test('the waves of a defense there are animals as well', () => {
  assert.ok(DefenseSim);
  for (let n = 1; n <= WAVES; n++) {
    const wave = waveOf(n, 1, true);
    assert.equal(wave.beasts.length, waveOf(n).beasts.length, `wave ${n} is as hard`);
    for (const kind of wave.beasts) assert.ok(isReal(kind), kind);
  }
  assert.ok(Object.values(WILD_WAVES).flat().length > 5);
});

test('every weapon in the shop has a real one', () => {
  for (const w of WEAPONS) assert.ok(realArm(w.key), w.key);
});

// ------------------------------------------------------------ small pictures

test('shapes for small pictures are made coarser and kept apart from the ones in the world', () => {
  const store = new Store();
  store.set('a', 'fine');
  coarsely(2, () => {
    assert.equal(grainNow(), 2);
    assert.equal(store.get('a'), undefined);
    store.set('a', 'coarse');
  });
  assert.equal(grainNow(), 1);
  assert.equal(store.get('a'), 'fine');
  assert.equal(coarsely(2, () => store.get('a')), 'coarse');
  assert.throws(() => coarsely(3, () => { throw new Error('oh'); }), /oh/);
  assert.equal(grainNow(), 1, 'whatever happened in it');
  const fine = bakeBreed('corgi');
  const coarse = coarsely(2, () => bakeBreed('corgi'));
  assert.ok(coarse.position.length < fine.position.length * 0.6, `${coarse.position.length / 3} points for ${fine.position.length / 3}`);
  assert.equal(bakeBreed('corgi'), fine);
});
