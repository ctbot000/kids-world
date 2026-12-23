// Pets: what a look keeps of one (any name, a coat of its kind, or none);
// a pet following a player about for ten minutes on every kind of island
// without getting into anything or falling far behind; sitting beside you
// when you stop, lying down, asleep at night; waiting under you while you
// fly; popping over to you when you go a long way at once, or up where it
// cannot follow; riding along; posing in front of you; tricks; a parrot on
// your head and a baby dragon beside you; and every pet's model in every
// state.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../public/vendor/three.module.js';
import { PetModel, petSeat } from '../public/js/render/pet-models.js';
import { CritterModel } from '../public/js/render/critter-models.js';
import * as B from '../public/js/shared/blocks.js';
import { CRITTER_INFO, CRITTER_TYPES, riderAt } from '../public/js/shared/critters.js';
import { bodyOverlapsSolid, makeBody, stepBody } from '../public/js/shared/physics.js';
import { dinnerServed, EMOTE_TRICKS, hearsay, makePet, PET_INFO, petPose, poseSpot, sendToDish, startTrick, stepPet, TRICKS } from '../public/js/shared/pets.js';
import { Rng } from '../public/js/shared/rng.js';
import { cleanLook, cleanPet, cleanPets, EMOTE_KEYS, NAME_MAX, PET_COATS, PETS, petYours, randomPetName } from '../public/js/shared/words.js';
import { World } from '../public/js/shared/world.js';
import { generate } from '../public/js/shared/worldgen.js';

// Whether o is part of group (or is it).
const isIn = (o, group) => {
  for (; o && group; o = o.parent) if (o === group) return true;
  return false;
};

const DT = 1 / 60;
const KINDS = PETS.map((p) => p.key);

// A meadow: magic floor, stone, and grass on top at y = 5 (so standing at 6).
function meadow(W = 48, D = 48) {
  const w = new World({ W, H: 40, D, sea: 3 });
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      w.set(x, 0, z, B.MAGIC_FLOOR);
      for (let y = 1; y <= 5; y++) w.set(x, y, z, y === 5 ? B.GRASS : B.STONE);
    }
  }
  return w;
}

// You, standing on the ground at (x, y, z).
const standing = (x, y, z) => Object.assign(makeBody(x, y, z), { onGround: true });

// You, as a pet sees you: { x, y, z, yaw, ... } from a body, and what else.
function ownerOf(b, yaw = 0, extra = {}) {
  const speed = Math.hypot(b.vx, b.vz);
  return { x: b.x, y: b.y, z: b.z, yaw, speed, moving: speed > 0.5 || (!b.onGround && !b.inWater && !b.flying), flying: b.flying, swimming: b.inWater, riding: '', head: 1.41, headTaken: false, pose: false, ...extra };
}

// Steps you (moving as input says, and kicking up out of the water) and
// the pet together for a while; look(pet, ev, t) sees each step.
function together(world, me, pet, input, seconds, { night = false, dishes = null, picks = true, extra = {}, look = () => {} } = {}) {
  let yaw = 0;
  for (let i = 0; i < seconds / DT; i++) {
    stepBody(world, me, { ...input, jump: input.jump || me.inWater }, DT);
    const speed = Math.hypot(me.vx, me.vz);
    if (speed > 0.3) yaw = Math.atan2(me.vx, me.vz);
    const ev = stepPet(world, pet, ownerOf(me, yaw, extra), DT, { night, dishes, picks });
    look(pet, ev, i * DT);
  }
}

test('a look keeps a pet of a kind there is, with a coat it comes in and any name, or none', () => {
  const kid = { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' };
  assert.deepEqual(cleanLook({ ...kid, pet: { kind: 'puppy', coat: 'brown', name: '  Biscuit  the   Brave ' } }), { ...kid, pet: { kind: 'puppy', coat: 'brown', name: 'Biscuit the Brave' } });
  // None, or one of no kind there is: no pet at all.
  assert.deepEqual(cleanLook(kid), kid);
  assert.deepEqual(cleanLook({ ...kid, pet: { kind: 'lion', coat: 'tan', name: 'Leo' } }), kid);
  assert.deepEqual(cleanLook({ ...kid, pet: 'puppy' }), kid);
  // A coat its kind never comes in, and a name that is none, are its own.
  assert.deepEqual(cleanPet({ kind: 'parrot', coat: 'tan', name: '' }), { kind: 'parrot', coat: 'green', name: 'Polly' });
  assert.deepEqual(cleanPet({ kind: 'kitten', coat: 'gray', name: 'x'.repeat(NAME_MAX + 1) }), { kind: 'kitten', coat: 'gray', name: 'Whiskers' });
  assert.equal(cleanPet({ kind: 'kitten', name: 'a​b' }).name, 'Whiskers', 'nothing invisible');
  // In any language, emoji and all.
  assert.equal(cleanPet({ kind: 'bunny', name: '콩이 🐰' }).name, '콩이 🐰');
  for (const p of PETS) {
    assert.ok(p.coats.every((c) => PET_COATS[c]), `${p.key}: every coat has a colour`);
    assert.ok(PET_INFO[p.key], `${p.key}: it knows how to get about`);
    assert.equal(Boolean(p.flies), Boolean(PET_INFO[p.key].flies));
    const name = randomPetName(p.key, Math.random, p.names[0]);
    assert.ok(p.names.includes(name) && name !== p.names[0], `${p.key}: a new name from its own`);
  }
  // Every emote has a trick.
  for (const e of EMOTE_KEYS) assert.ok(TRICKS[EMOTE_TRICKS[e]], `${e} has a trick`);
});

test('the pets you have had are kept as you left them, each kind once; every kind is yours to pick but the one that has to be given to you', async () => {
  assert.deepEqual(cleanPets({ kitten: { coat: 'gray', name: 'Mittens', more: 1 }, lion: { coat: 'tan', name: 'Leo' }, parrot: { coat: 'tan', name: '' }, puppy: 'Biscuit', bunny: null }), { kitten: { coat: 'gray', name: 'Mittens' }, parrot: { coat: 'green', name: 'Polly' } });
  for (const nonsense of [undefined, null, 'kitten', 7, []]) assert.deepEqual(cleanPets(nonsense), {});
  assert.deepEqual(PETS.filter((p) => !petYours(p.key, {})).map((p) => p.key), ['reindeer']);
  assert.ok(petYours('reindeer', { reindeer: 1 }) && !petYours('lion', { lion: 1 }));

  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  try {
    const { Profile } = await import('../public/js/profile.js');
    const { save } = await import('../public/js/storage.js');
    const p = new Profile();
    const withPet = (pet) => p.update({ look: { ...p.look, pet } });
    withPet({ kind: 'kitten', coat: 'gray', name: 'Mittens' });
    withPet({ kind: 'kitten', coat: 'gray', name: 'Sir Mittens' });
    withPet({ kind: 'parrot', coat: 'blue', name: 'Rio' });
    const { pet: _, ...alone } = p.look;
    p.update({ look: alone });
    const both = { kitten: { coat: 'gray', name: 'Sir Mittens' }, parrot: { coat: 'blue', name: 'Rio' } };
    assert.deepEqual(p.data.pets, both);
    p.update({ name: 'Happy Owl' });
    assert.deepEqual(new Profile().data.pets, both, 'and the next time');
    // From before they were kept: the one that is with you.
    save('profile', { name: 'Kind Owl', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none', pet: { kind: 'puppy', coat: 'brown', name: 'Biscuit' } } });
    assert.deepEqual(new Profile().data.pets, { puppy: { coat: 'brown', name: 'Biscuit' } });
  } finally {
    delete globalThis.localStorage;
  }
});

test('a pet follows a player about for ten minutes on every kind of island, never in a block and never far behind for long', () => {
  for (const theme of ['sunny', 'snowy', 'candy', 'flat']) {
    for (const seed of [7, 4242]) {
      const { world } = generate({ seed, theme });
      const s = world.spawn;
      // Your walk about the island goes as its dice do, and they are the same
      // for every kind of pet with a name as long (a puppy and a bunny, say):
      // those all follow you on it together, none of them minding the others,
      // so each walk is only walked once.
      for (const [walk, kinds] of Map.groupBy(KINDS, (kind) => seed * 31 + kind.length)) {
        const me = makeBody(s.x, s.y, s.z);
        const rng = new Rng(walk);
        const pets = kinds.map((kind) => ({ pet: makePet(kind, s.x + 1, s.y, s.z, { seed }), where: `${theme} island ${seed}, a ${kind}`, pops: 0, far: 0, inside: 0, states: new Set() }));
        let input = { mx: 0, mz: 0 };
        let next = 0;
        let yaw = 0;
        for (let i = 0; i < 600 / DT; i++) {
          const t = i * DT;
          if (t >= next) {
            // Off somewhere for a few seconds, or standing still for a while.
            const a = rng.range(0, Math.PI * 2);
            input = rng.chance(0.35) ? { mx: 0, mz: 0 } : { mx: Math.sin(a), mz: Math.cos(a), run: rng.chance(0.3) };
            next = t + (input.mx ? rng.range(1, 6) : rng.range(2, 16));
          }
          stepBody(world, me, { ...input, jump: me.inWater && rng.chance(0.3) }, DT);
          const speed = Math.hypot(me.vx, me.vz);
          if (speed > 0.3) yaw = Math.atan2(me.vx, me.vz);
          const owner = ownerOf(me, yaw);
          for (const p of pets) {
            const { pet, where } = p;
            const ev = stepPet(world, pet, owner, DT, { night: t % 600 > 480 });
            if (ev.popped) p.pops++;
            p.states.add(petPose(pet));
            for (const v of [pet.x, pet.y, pet.z, pet.yaw]) assert.ok(Number.isFinite(v), `${where}: somewhere`);
            if (Math.hypot(pet.x - me.x, pet.z - me.z) > 8) p.far += DT;
            const walking = !pet.info.flies || pet.mode === 'land';
            if (walking && bodyOverlapsSolid(world, pet.body)) p.inside += DT;
            if (!walking && pet.mode === 'fly') assert.ok(!B.SOLID[world.get(Math.floor(pet.x), Math.floor(pet.y + 0.1), Math.floor(pet.z))], `${where}: never flies into a block`);
          }
        }
        for (const { pet, where, pops, far, inside, states } of pets) {
          assert.ok(inside < 0.1, `${where}: in a block for ${inside.toFixed(2)}s`);
          assert.ok(far < 15, `${where}: far behind for ${far.toFixed(1)}s`);
          assert.ok(pops <= 8, `${where}: popped over ${pops} times`);
          if (pet.info.flies) assert.ok(states.has('fly') && (states.has('perch') || states.has('sit')), `${where}: flies about and settles: ${[...states]}`);
          else assert.ok(['walk', 'sit'].every((st) => states.has(st)), `${where}: walks and sits: ${[...states]}`);
        }
      }
    }
  }
});

test('a pet sits beside you when you stop, looking up at you, lies down after a while, and sleeps at night', () => {
  const world = meadow();
  for (const kind of KINDS.filter((k) => !PET_INFO[k].flies)) {
    const me = makeBody(24.5, 6, 24.5);
    const pet = makePet(kind, 20.5, 6, 20.5);
    // A walk over to the other side...
    together(world, me, pet, { mx: 1, mz: 0 }, 2);
    const d = Math.hypot(pet.x - me.x, pet.z - me.z);
    assert.ok(d > 1 && d < 4, `${kind}: keeps up behind you, ${d.toFixed(2)} away`);
    // ...then standing still: it comes to sit beside you.
    const states = [];
    together(world, me, pet, { mx: 0, mz: 0 }, 6, { look: (p) => states.push(p.state) });
    assert.equal(pet.state, 'sit', kind);
    const side = Math.hypot(pet.x - me.x, pet.z - me.z);
    assert.ok(side > 0.7 && side < 1.6, `${kind}: beside you, ${side.toFixed(2)} away`);
    const look = Math.atan2(me.x - pet.x, me.z - pet.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(look - pet.yaw), Math.cos(look - pet.yaw))) < 0.6, `${kind}: looking at you`);
    together(world, me, pet, { mx: 0, mz: 0 }, 12);
    assert.equal(pet.state, 'lie', `${kind}: lies down after a while`);
    together(world, me, pet, { mx: 0, mz: 0 }, 4, { night: true });
    assert.equal(pet.state, 'sleep', `${kind}: asleep at night`);
    // You go, and it is up and after you.
    together(world, me, pet, { mx: 0, mz: 1 }, 1);
    assert.ok(['walk', 'run'].includes(pet.state), `${kind}: up and after you: ${pet.state}`);
  }
});

test('at night a pet goes to its pet bed to sleep, and gets up when you walk off or morning comes', () => {
  const world = meadow();
  // A pet bed a little way off, on the grass.
  world.set(18, 6, 24, B.PET_BED);
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('puppy', 23.5, 6, 24.5);
  together(world, me, pet, { mx: 0, mz: 0 }, 1);
  // Night: off to the bed it goes, and there it curls up asleep.
  let walked = false;
  together(world, me, pet, { mx: 0, mz: 0 }, 12, { night: true, look: (p) => (walked ||= p.state === 'walk') });
  assert.ok(walked, 'it walked to the bed');
  assert.equal(pet.state, 'sleep', 'asleep in the bed');
  assert.equal(pet.mode, 'bed', 'in bed');
  assert.ok(Math.abs(pet.x - 18.5) < 0.35 && Math.abs(pet.z - 24.5) < 0.35, `curled up in it, at ${pet.x.toFixed(2)}, ${pet.z.toFixed(2)}`);
  assert.ok(pet.y > 6.01 && pet.y < 6.3, `up on the cushion, at ${pet.y.toFixed(2)}`);
  // You walk off: up and after you, out of the bed.
  together(world, me, pet, { mx: 1, mz: 0 }, 1, { night: true });
  assert.notEqual(pet.mode, 'bed', 'out of the bed');
  assert.ok(['walk', 'run'].includes(pet.state), `after you: ${pet.state}`);
  assert.ok(Math.hypot(pet.x - 18.5, pet.z - 24.5) > 0.5, 'out from the bed');
  // Asleep there again, then morning: up and about, back beside you.
  together(world, me, pet, { mx: 0, mz: 0 }, 14, { night: true, look: () => {} });
  assert.equal(pet.state, 'sleep', 'asleep again');
  together(world, me, pet, { mx: 0, mz: 0 }, 1);
  assert.notEqual(pet.state, 'sleep', 'up when morning comes');
  // Night with no bed about: it sleeps on the spot as always.
  world.set(18, 6, 24, B.AIR);
  const other = makePet('kitten', 26.5, 6, 24.5);
  together(world, me, other, { mx: 0, mz: 0 }, 4, { night: true });
  assert.equal(other.state, 'sleep', 'no bed: asleep where it is');
  assert.ok(Math.hypot(other.x - me.x, other.z - me.z) < 2.6, 'beside you');
});

test('a pet stays asleep in a bed a few blocks off all night, and gives up on one behind a wall', () => {
  const world = meadow();
  // A bed nine blocks off: there it sleeps all night, never popped back
  // over to you for being away from you.
  world.set(15, 6, 24, B.PET_BED);
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('puppy', 23.5, 6, 24.5);
  together(world, me, pet, { mx: 0, mz: 0 }, 1);
  together(world, me, pet, { mx: 0, mz: 0 }, 5, { night: true });
  let popped = '';
  let woke = false;
  together(world, me, pet, { mx: 0, mz: 0 }, 30, { night: true, look: (p, ev) => {
    if (ev.popped) popped = ev.popped;
    woke ||= p.state !== 'sleep';
  } });
  assert.equal(popped, '', `never popped out of its bed: ${popped}`);
  assert.ok(!woke, 'asleep all night');
  assert.ok(Math.abs(pet.x - 15.5) < 0.35 && Math.abs(pet.z - 24.5) < 0.35, `in the bed, at ${pet.x.toFixed(2)}, ${pet.z.toFixed(2)}`);
  // A bed walled off: stuck at the wall, it gives that bed up and sleeps
  // beside you instead, not popping back and forth.
  world.set(15, 6, 24, B.AIR);
  world.set(19, 6, 24, B.PET_BED);
  for (let x = 18; x <= 20; x++) for (let z = 21; z <= 27; z++) for (let y = 6; y <= 9; y++) if (x !== 19 || z !== 24) world.set(x, y, z, B.STONE);
  for (let y = 7; y <= 9; y++) world.set(19, y, 24, B.STONE);
  const other = makePet('kitten', 23.5, 6, 24.5);
  together(world, me, other, { mx: 0, mz: 0 }, 1);
  let pops = 0;
  together(world, me, other, { mx: 0, mz: 0 }, 20, { night: true, look: (p, ev) => (pops += ev.popped ? 1 : 0) });
  assert.ok(pops <= 1, `gave up on it, popped ${pops} times`);
  assert.equal(other.state, 'sleep', 'asleep');
  assert.ok(Math.hypot(other.x - me.x, other.z - me.z) < 2.6, 'beside you');
});

test('a pet walks to a dish with food on it and eats one piece, then leaves dishes alone for a few minutes', () => {
  const world = meadow();
  // A dish on the grass a couple of blocks from where you settle, with
  // three pieces on it.
  world.set(22, 6, 24, B.DISH);
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('puppy', 26.5, 6, 26.5);
  // The dishes as the page sees them: one piece off as the pet eats it, as
  // game.js does when the island says so (dishHeard).
  const dishes = [{ x: 22, y: 6, z: 24, food: ['apple', 'apple', 'fish'] }];
  const bites = [];
  let walked = false;
  let munching = false;
  let atPlate = Infinity;
  const dinner = (seconds) => together(world, me, pet, { mx: 0, mz: 0 }, seconds, {
    dishes,
    look: (p, ev) => {
      if (ev.eat) {
        bites.push(ev.eat.piece);
        munching ||= petPose(p) === 'eat';
        atPlate = Math.min(atPlate, Math.hypot(p.x - 22.5, p.z - 24.5));
        dishes[0].food = dishes[0].food.slice(1);
      }
      walked ||= p.mode === 'dinner' && ['walk', 'run'].includes(p.state);
    },
  });
  dinner(8);
  assert.deepEqual(bites, ['apple'], 'one piece off the plate');
  assert.ok(walked, 'it walked over to the dish');
  assert.ok(munching, 'munching at it');
  assert.ok(atPlate < 0.95, `at the plate, ${atPlate.toFixed(2)} from its middle`);
  // Not a second piece for a good while: a plate of three lasts minutes.
  dinner(60);
  assert.deepEqual(bites, ['apple'], 'no second piece right away');
  dinner(130);
  assert.deepEqual(bites, ['apple', 'apple'], 'one more after a few minutes');
  dinner(200);
  assert.deepEqual(bites, ['apple', 'apple', 'fish'], 'and the last after a few more');
  dinner(60);
  assert.deepEqual(bites, ['apple', 'apple', 'fish'], 'the plate empty: no more');
  // You walk off: it is up and after you, not standing over an empty plate.
  together(world, me, pet, { mx: 1, mz: 0 }, 2, { dishes });
  assert.ok(['walk', 'run'].includes(pet.state), `after you: ${pet.state}`);
});

test('only its owner’s page picks a pet’s dinner: on a friend’s page it goes where it is sent, waits at the plate for the island’s word that it ate, and gives up if none comes', () => {
  const world = meadow();
  world.set(22, 6, 24, B.DISH);
  const me = makeBody(24.5, 6, 24.5);
  const dishes = [{ x: 22, y: 6, z: 24, food: ['apple', 'fish'] }];
  const still = { mx: 0, mz: 0 };
  // On a friend's page (picks false) it picks no dinner of its own.
  const theirs = makePet('puppy', 26.5, 6, 26.5);
  const told = [];
  together(world, me, theirs, still, 8, { dishes, picks: false, look: (p, ev) => (ev.dinner || ev.eat) && told.push(ev) });
  assert.equal(theirs.dish, null);
  assert.deepEqual(told, []);
  // Its owner's page picks it, and says so as it sets out (ev.dinner, for
  // the island to tell everyone).
  const mine = makePet('puppy', 26.5, 6, 26.5);
  let dinner = null;
  together(world, me, mine, still, 1, { dishes, look: (p, ev) => (dinner ??= ev.dinner) });
  assert.deepEqual(dinner, { x: 22, y: 6, z: 24 });
  // Sent there on the friend's page (sendToDish): it walks over and waits at
  // the plate, looking into it, with no munch and no bite of its own.
  sendToDish(world, theirs, [22, 6, 24]);
  let nearest = Infinity;
  let munched = false;
  together(world, me, theirs, still, 3, {
    dishes,
    picks: false,
    look: (p, ev) => {
      nearest = Math.min(nearest, Math.hypot(p.x - 22.5, p.z - 24.5));
      munched ||= petPose(p) === 'eat' || Boolean(ev.eat);
    },
  });
  assert.ok(nearest < 0.95, `at the plate, ${nearest.toFixed(2)} from its middle`);
  assert.equal(theirs.mode, 'dinner');
  assert.ok(!munched, 'no munch before the island says it ate');
  const into = Math.atan2(22.5 - theirs.x, 24.5 - theirs.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(theirs.yaw - into), Math.cos(theirs.yaw - into))) < 0.3, 'looking into the plate');
  // The island's word (dinnerServed): it munches there, then is back by you.
  dinnerServed(theirs);
  assert.equal(petPose(theirs), 'eat');
  together(world, me, theirs, still, 6, { dishes, picks: false });
  assert.equal(theirs.dish, null);
  assert.ok(Math.hypot(theirs.x - me.x, theirs.z - me.z) < 2.6, 'back beside you');
  // Word that it ate while it is still on its way (its owner's pet got there
  // first): it goes on to the plate and munches there, that piece the last.
  Object.assign(theirs.body, { x: 29.5, z: 24.5 });
  sendToDish(world, theirs, [22, 6, 24]);
  together(world, me, theirs, still, 0.1, { dishes, picks: false });
  assert.ok(!dinnerServed(theirs), 'not yet');
  dishes[0] = { x: 22, y: 6, z: 24, food: [] };
  let munchAt = null;
  together(world, me, theirs, still, 3, { dishes, picks: false, look: (p, ev) => ev.munch && (munchAt ??= Math.hypot(p.x - 22.5, p.z - 24.5)) });
  assert.ok(munchAt !== null && munchAt < 0.95, `munching at the plate, ${munchAt?.toFixed(2)} from its middle`);
  together(world, me, theirs, still, 6, { dishes, picks: false });
  assert.ok(Math.hypot(theirs.x - me.x, theirs.z - me.z) < 2.6, 'then back beside you');
  dishes[0] = { x: 22, y: 6, z: 24, food: ['fish'] };
  // Sent there with no word to come (its owner's pet gave up): it waits a
  // few seconds, then comes back.
  sendToDish(world, theirs, [22, 6, 24]);
  together(world, me, theirs, still, 3, { dishes, picks: false });
  assert.equal(theirs.mode, 'dinner');
  together(world, me, theirs, still, 8, { dishes, picks: false });
  assert.equal(theirs.dish, null, 'given up waiting');
  assert.ok(Math.hypot(theirs.x - me.x, theirs.z - me.z) < 2.6, 'back beside you again');
  // A flying pet is sent nowhere.
  const parrot = makePet('parrot', 26.5, 6, 26.5);
  sendToDish(world, parrot, [22, 6, 24]);
  assert.equal(parrot.dish, null);
});

test('walking off before your pet gets to its dinner calls it off, out of the island’s reach of the plate', () => {
  const world = meadow();
  world.set(22, 6, 24, B.DISH);
  const me = makeBody(24.5, 6, 24.5);
  const dishes = [{ x: 22, y: 6, z: 24, food: ['apple'] }];
  // Well off, so it is still on its way when you go.
  const pet = makePet('puppy', 34.5, 6, 24.5);
  for (let i = 0; i < 120 && !pet.dish; i++) together(world, me, pet, { mx: 0, mz: 0 }, DT, { dishes });
  assert.ok(pet.dish, 'off to its dinner');
  let bit = false;
  together(world, me, pet, { mx: 1, mz: 0 }, 2, { dishes, look: (p, ev) => (bit ||= Boolean(ev.eat)) });
  assert.ok(!bit, 'no bite from out of reach');
  assert.equal(pet.dish, null, 'called off');
  assert.ok(['walk', 'run'].includes(pet.state), `after you: ${pet.state}`);
});

test('a pet gives up on a dish it cannot reach, and a dish whose food is gone is no errand at all', () => {
  const world = meadow();
  // The dish behind a wall, food on it, well within range of you.
  world.set(22, 6, 24, B.DISH);
  for (let y = 6; y <= 8; y++) for (let x = 23; x <= 23; x++) for (let z = 22; z <= 26; z++) world.set(x, y, z, B.STONE);
  const me = makeBody(25.5, 6, 24.5);
  const pet = makePet('puppy', 26.5, 6, 24.5);
  const dishes = [{ x: 22, y: 6, z: 24, food: ['apple'] }];
  let pops = 0;
  together(world, me, pet, { mx: 0, mz: 0 }, 8, { dishes, look: (p, ev) => (pops += ev.popped ? 1 : 0) });
  assert.equal(pet.dish, null, 'given up on it');
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 2.6, 'back beside you');
  assert.ok(pops <= 1, `not popping back and forth: ${pops} pops`);
  // An empty dish nearby is nothing to walk to.
  world.set(23, 6, 24, B.AIR);
  const other = makePet('kitten', 26.5, 6, 26.5);
  dishes[0] = { x: 22, y: 6, z: 24, food: [] };
  together(world, me, other, { mx: 0, mz: 0 }, 4, { dishes });
  assert.equal(other.dish, null, 'no errand');
  assert.ok(Math.hypot(other.x - me.x, other.z - me.z) < 2.6, 'it sits beside you');
});

test('a pet eats from a dish on a table too, and a flying pet leaves dishes alone', () => {
  const world = meadow();
  world.set(22, 6, 24, B.TABLE);
  world.set(22, 7, 24, B.DISH);
  const me = makeBody(24.5, 6, 24.5);
  const dishes = [{ x: 22, y: 7, z: 24, food: ['corn'] }];
  const pet = makePet('puppy', 26.5, 6, 26.5);
  let bite = null;
  together(world, me, pet, { mx: 0, mz: 0 }, 8, { dishes, look: (p, ev) => (bite ??= ev.eat) });
  assert.deepEqual(bite, { x: 22, y: 7, z: 24, piece: 'corn' }, 'a piece off the table');
  // A parrot goes on flying round you and perching, dish or no dish.
  const parrot = makePet('parrot', 26.5, 6, 26.5);
  dishes[0] = { x: 22, y: 7, z: 24, food: ['apple'] };
  together(world, me, parrot, { mx: 0, mz: 0 }, 5, { dishes });
  assert.equal(parrot.dish, null);
  assert.ok(['perch', 'land', 'fly', 'hover'].includes(parrot.mode), `about as ever: ${parrot.mode}`);
});

test('a pet waits under you while you fly, and pops over to you when you go a long way at once or up where it cannot follow', () => {
  const world = meadow();
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('puppy', 23.5, 6, 24.5);
  together(world, me, pet, { mx: 0, mz: 0 }, 2);
  // Up in the air: it waits below, looking up, and pops nowhere.
  me.flying = true;
  let popped = false;
  together(world, me, pet, { mx: 0, mz: 0, jump: true }, 1.5, { look: (p, ev) => (popped ||= Boolean(ev.popped)) });
  together(world, me, pet, { mx: 0, mz: 0 }, 3, { look: (p, ev) => (popped ||= Boolean(ev.popped)) });
  assert.ok(me.y > 12, 'up high');
  assert.equal(popped, false, 'it waits below');
  assert.ok(Math.abs(pet.y - 6) < 0.01 && Math.hypot(pet.x - me.x, pet.z - me.z) < 3, 'on the ground under you');
  // Down on top of a tower it cannot climb: up it pops, after a moment.
  for (let y = 6; y < 14; y++) for (let x = 30; x < 33; x++) for (let z = 23; z < 26; z++) world.set(x, y, z, B.STONE);
  Object.assign(me, { x: 31.5, y: 14, z: 24.5, vx: 0, vy: 0, vz: 0, flying: false });
  const pops = [];
  together(world, me, pet, { mx: 0, mz: 0 }, 6, { look: (p, ev) => ev.popped && pops.push(ev.popped) });
  assert.equal(pops.length, 1, `up it pops, once: ${pops}`);
  assert.ok(pet.y >= 14 && Math.hypot(pet.x - me.x, pet.z - me.z) < 2.5, 'beside you on top');
  // A long way at once (back to the start, say): there at once.
  Object.assign(me, { x: 8.5, y: 6, z: 8.5 });
  const at = [];
  together(world, me, pet, { mx: 0, mz: 0 }, DT, { look: (p, ev) => at.push(ev.popped) });
  assert.deepEqual(at, ['moved']);
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 2.5 && Math.abs(pet.y - 6) < 0.01, 'beside you, on the ground');
  assert.ok(!bodyOverlapsSolid(world, pet.body));
});

test('run ahead and a baby penguin flops onto its tummy and slides to catch up, standing up beside you', () => {
  const world = meadow();
  const me = makeBody(24.5, 6, 24.5);
  // Left well behind (as it is when you have ridden off, or it was petting a
  // butterfly): too far for a waddle, so onto its tummy it goes.
  const pet = makePet('penguin', 17.5, 6, 24.5);
  const poses = new Set();
  together(world, me, pet, { mx: 0, mz: 0 }, 4, { look: (p) => poses.add(petPose(p)) });
  assert.ok(poses.has('slide'), `it slides to catch up: ${[...poses]}`);
  assert.ok(poses.has('sit') || poses.has('walk'), `up on its feet again beside you: ${[...poses]}`);
  assert.equal(pet.state, 'sit');
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 1.6, `beside you, ${Math.hypot(pet.x - me.x, pet.z - me.z).toFixed(2)} away`);
  assert.ok(!pet.sliding, 'up off its tummy');
  // A walk it keeps up with on its feet, waddling along behind you.
  const seen = new Set();
  together(world, me, pet, { mx: 1, mz: 0 }, 3, { look: (p) => seen.add(petPose(p)) });
  assert.ok(!seen.has('slide'), `a walk is no slide: ${[...seen]}`);
});

test('run off and a baby penguin slides after you on its tummy all the way, and stands up when you stop', () => {
  const world = meadow();
  const me = makeBody(4.5, 6, 24.5);
  const pet = makePet('penguin', 3.5, 6, 24.5);
  together(world, me, pet, { mx: 0, mz: 0 }, 2);
  // Running keeps it close behind you, so it is never far behind: it slides
  // because you run, and keeps sliding while you do.
  const poses = [];
  together(world, me, pet, { mx: 1, mz: 0, run: true }, 3.5, { look: (p) => poses.push(petPose(p)) });
  const late = poses.slice(60);
  assert.ok(late.every((p) => p === 'slide'), `sliding along behind you: ${[...new Set(late)]}`);
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 3.6, 'close behind you');
  together(world, me, pet, { mx: 0, mz: 0 }, 3);
  assert.ok(!pet.sliding && pet.state === 'sit', `up on its feet beside you: ${pet.state}`);
});

test('in the water a baby penguin paddles after you, and it swims quicker than it walks', () => {
  const world = meadow();
  // A long pond, a block below the grass, from one side to the other.
  for (let x = 10; x < 38; x++) for (let z = 20; z < 29; z++) for (let y = 3; y <= 5; y++) world.set(x, y, z, y === 3 ? B.SAND : B.WATER);
  const me = makeBody(10.5, 6, 24.5);
  const pet = makePet('penguin', 9.5, 6, 24.5);
  let paddled = false;
  together(world, me, pet, { mx: 1, mz: 0 }, 10, { look: (p) => (paddled ||= petPose(p) === 'swim') });
  assert.ok(paddled, 'it paddles after you');
  assert.ok(me.x > 36, 'you are across');
  assert.ok(pet.x > 33, `it is across too, at ${pet.x.toFixed(1)}`);
  assert.ok(PET_INFO.penguin.swim > PET_INFO.penguin.walk, 'quicker in the water than on its feet');
});

test('a pet swims after you, and climbs out after you onto the bank', () => {
  // A pond, a block below the grass, in the middle of the meadow.
  const world = meadow();
  for (let x = 16; x < 32; x++) for (let z = 16; z < 32; z++) for (let y = 3; y <= 5; y++) world.set(x, y, z, y === 3 ? B.SAND : B.WATER);
  for (const kind of ['puppy', 'hamster', 'duckling']) {
    const me = makeBody(12.5, 6, 24.5);
    const pet = makePet(kind, 10.5, 6, 24.5);
    const seen = new Set();
    let pops = 0;
    together(world, me, pet, { mx: 1, mz: 0 }, 10, { look: (p, ev) => {
      seen.add(p.state);
      if (ev.popped) pops++;
    } });
    assert.ok(seen.has('swim'), `${kind}: swims: ${[...seen]}`);
    assert.ok(me.x > 33, 'you are across');
    together(world, me, pet, { mx: 0, mz: 0 }, 5, { look: (p, ev) => (pops += ev.popped ? 1 : 0) });
    assert.equal(pops, 0, `${kind}: never popped`);
    assert.ok(pet.x > 32 && Math.abs(pet.y - 6) < 0.01, `${kind}: out on the far bank, at ${pet.x.toFixed(1)}, ${pet.y.toFixed(1)}`);
  }
});

test('a pet rides along with you, and is down beside you when you get off', () => {
  const world = meadow();
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('kitten', 22.5, 6, 24.5);
  const events = [];
  const riding = (on) => ({ riding: on ? 'pony' : '' });
  together(world, me, pet, { mx: 0, mz: 0 }, 0.5);
  together(world, me, pet, { mx: 0, mz: 1, run: true }, 3, { extra: riding(true), look: (p, ev) => ev.boarded && events.push('on') });
  assert.deepEqual(events, ['on']);
  assert.equal(pet.mode, 'ride');
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 0.01, 'right with you');
  together(world, me, pet, { mx: 0, mz: 0 }, 2, { look: (p, ev) => ev.alighted && events.push('off') });
  assert.deepEqual(events, ['on', 'off']);
  assert.notEqual(pet.mode, 'ride');
  assert.ok(Math.hypot(pet.x - me.x, pet.z - me.z) < 2.6 && Math.abs(pet.y - 6) < 0.01, 'down beside you');
});

test('posing with you, a pet sits in front of you looking out the way you do', () => {
  const world = meadow();
  for (const kind of KINDS) {
    const me = standing(24.5, 6, 24.5);
    const pet = makePet(kind, 21.5, 6, 21.5);
    const yaw = 2.2;
    for (let i = 0; i < 5 / DT; i++) stepPet(world, pet, ownerOf(me, yaw, { pose: true }), DT);
    const spot = poseSpot(ownerOf(me, yaw));
    if (PET_INFO[kind].perch === 'head') {
      // A parrot (or a long-tailed tit) sits on your head for the picture.
      assert.equal(pet.mode, 'perch');
      assert.ok(Math.abs(pet.y - 6 - 1.41) < 0.01);
      continue;
    }
    assert.ok(Math.hypot(pet.x - spot.x, pet.z - spot.z) < 0.35, `${kind}: in front of you, ${Math.hypot(pet.x - spot.x, pet.z - spot.z).toFixed(2)} from the spot`);
    assert.equal(pet.state, 'sit', kind);
    assert.ok(Math.abs(Math.atan2(Math.sin(pet.yaw - yaw), Math.cos(pet.yaw - yaw))) < 0.15, `${kind}: looking out with you`);
  }
});

test('a trick plays for a while, a jump leaves the ground, and walking off cuts it short', () => {
  const world = meadow();
  const me = makeBody(24.5, 6, 24.5);
  const pet = makePet('puppy', 23.5, 6, 24.5);
  together(world, me, pet, { mx: 0, mz: 0 }, 2);
  startTrick(pet, 'jump');
  let top = 0;
  together(world, me, pet, { mx: 0, mz: 0 }, 0.6, { look: (p) => (top = Math.max(top, p.y)) });
  assert.ok(top > 6.5, `up in the air: ${top.toFixed(2)}`);
  startTrick(pet, 'roll');
  together(world, me, pet, { mx: 0, mz: 0 }, 1);
  assert.equal(petPose(pet), 'roll');
  together(world, me, pet, { mx: 0, mz: 0 }, 1.2);
  assert.notEqual(petPose(pet), 'roll', 'done after a while');
  startTrick(pet, 'spin');
  together(world, me, pet, { mx: 1, mz: 0, run: true }, 1.5);
  assert.notEqual(petPose(pet), 'spin', 'you went: it comes along instead');
});

for (const bird of ['parrot', 'tit']) test(`a ${bird} sits on your head while you stand still (beside you while a friend is there), and a baby dragon lands beside you`, () => {
  const world = meadow();
  const me = standing(24.5, 6, 24.5);
  const parrot = makePet(bird, 22, 8, 24.5);
  const dragon = makePet('dragon', 27, 8, 24.5);
  for (let i = 0; i < 4 / DT; i++) {
    stepPet(world, parrot, ownerOf(me, 0, { head: 1.6 }), DT);
    stepPet(world, dragon, ownerOf(me, 0), DT);
  }
  assert.equal(parrot.mode, 'perch');
  assert.ok(Math.hypot(parrot.x - me.x, parrot.z - me.z) < 0.01 && Math.abs(parrot.y - me.y - 1.6) < 0.01, 'on top of your hat');
  assert.equal(dragon.mode, 'land');
  assert.ok(Math.abs(dragon.y - 6) < 0.01 && Math.hypot(dragon.x - me.x, dragon.z - me.z) < 1.6, 'on the ground beside you');
  assert.equal(dragon.state, 'sit');
  // A bird you fed sits on your head: the parrot comes down beside you instead.
  for (let i = 0; i < 4 / DT; i++) stepPet(world, parrot, ownerOf(me, 0, { headTaken: true }), DT);
  assert.equal(parrot.mode, 'land');
  // Off you go: both fly after you, and never into the ground.
  for (let i = 0; i < 3 / DT; i++) {
    stepBody(world, me, { mx: 1, mz: 0 }, DT);
    for (const p of [parrot, dragon]) stepPet(world, p, ownerOf(me, Math.PI / 2), DT);
  }
  for (const p of [parrot, dragon]) {
    assert.equal(p.mode, 'fly');
    assert.ok(p.y > 6.5 && Math.hypot(p.x - me.x, p.z - me.z) < 3, `${p.kind}: flying along beside you`);
  }
});

test("every pet's model can be drawn in every coat and every pose, in its owner's colour", () => {
  const poses = ['idle', 'walk', 'run', 'jump', 'swim', 'sit', 'lie', 'sleep', 'fly', 'hover', 'perch', 'slide', ...Object.keys(TRICKS)];
  for (const p of PETS) {
    for (const coat of p.coats) {
      const m = new PetModel({ kind: p.key, coat }, '#3a7bd5');
      assert.equal(`#${m.band.color.getHexString()}`, '#3a7bd5', `${p.key}: a collar in its owner's colour`);
      m.setCollar('#ff0000');
      assert.equal(`#${m.band.color.getHexString()}`, '#ff0000');
      for (const pose of poses) {
        for (let i = 0; i < 4; i++) {
          m.group.position.x += 0.1;
          m.update(0.3, pose);
        }
        m.group.updateMatrixWorld(true);
        m.group.traverse((o) => {
          if (o.isMesh) assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${p.key} (${coat}), ${pose}: every part is somewhere`);
        });
      }
      assert.ok(m.height > 0.25 && m.height < (p.dog ? 1.4 : 0.6) && m.pick > 0.2, `${p.key}: about as big as a pet (a dog as big as one of its breed)`);
      m.dispose();
    }
  }
});

test('a pet riding along sits on the back of the animal or in the vehicle, behind its rider', () => {
  const up = new THREE.Vector3(0, 1, 0);
  // (Nobody drives a fun park's ride, so no pet rides behind its driver.)
  for (const type of CRITTER_TYPES.filter((t) => CRITTER_INFO[t].ride && !CRITTER_INFO[t].fixed)) {
    const mount = new CritterModel(type, 0);
    mount.group.position.set(10, 5, 10);
    mount.group.rotation.y = 0.7;
    const seat = petSeat(mount);
    const rider = riderAt(type, { x: 10, y: 5, z: 10, yaw: 0.7 });
    // Behind the rider's middle, the way it faces.
    const back = (seat.x - rider.x) * Math.sin(0.7) + (seat.z - rider.z) * Math.cos(0.7);
    assert.ok(back < -0.2, `${type}: behind its rider, ${back.toFixed(2)}`);
    assert.equal(seat.yaw, 0.7);
    // Right on top of it: the highest point of it under where the pet sits
    // (not the hit of one ray through the middle, which can fall into a dip).
    mount.group.updateMatrixWorld(true);
    let top = -Infinity;
    let middle = -Infinity;
    // A square under the pet, turned with the mount as the pet is.
    for (const a of [-0.07, 0, 0.07]) {
      for (const b of [-0.07, 0, 0.07]) {
        const dx = a * Math.cos(0.7) + b * Math.sin(0.7);
        const dz = b * Math.cos(0.7) - a * Math.sin(0.7);
        const ray = new THREE.Raycaster(new THREE.Vector3(seat.x + dx, seat.y + 3, seat.z + dz), up.clone().negate());
        // (Not a rotor or a balloon up over it.)
        const hit = ray.intersectObject(mount.group, true).find((h) => (!mount.saddle || !h.object.parent || h.object.parent !== mount.saddle) && !isIn(h.object, mount.over));
        if (hit) top = Math.max(top, hit.point.y);
        if (hit && !a && !b) middle = hit.point.y;
      }
    }
    assert.ok(Math.abs(top - seat.y) < 0.03, `${type}: sitting on it (${top.toFixed(2)} under ${seat.y.toFixed(2)})`);
    assert.ok(seat.y - middle < 0.35, `${type}: not up in the air over it`);
    mount.dispose();
  }
});

test('a parrot repeats what you say, about a second later; asleep or far behind, and every other pet, it says nothing', () => {
  const world = meadow();
  const me = makeBody(24.5, 6, 24.5);
  // Every pet hears the same: only the parrot says it back.
  for (const kind of KINDS) {
    const pet = makePet(kind, 24.5, 6, 24.5);
    together(world, me, pet, { mx: 0, mz: 0 }, 3);
    hearsay(pet, ownerOf(me), 'hello!');
    let echoed = '';
    together(world, me, pet, { mx: 0, mz: 0 }, 3, { look: (p, ev) => (echoed = ev.echoed ?? echoed) });
    assert.equal(echoed, kind === 'parrot' ? 'hello!' : '', `${kind}: ${kind === 'parrot' ? 'says it back' : 'says nothing'}`);
    assert.ok(!pet.echo, `${kind}: done with it`);
  }
  // Too far away to hear it (and never stepped nearer, so it stays that way).
  const far = makePet('parrot', 10.5, 6, 24.5);
  hearsay(far, ownerOf(me), 'hello!');
  assert.ok(!far.echo, 'far behind: it hears nothing');
  // Asleep, it lets it pass.
  const sleepy = makePet('parrot', 24.5, 6, 24.5);
  together(world, me, sleepy, { mx: 0, mz: 0 }, 5, { night: true });
  assert.equal(sleepy.state, 'sleep', 'settled on your head and off to sleep');
  hearsay(sleepy, ownerOf(me), 'good night');
  let kept = '';
  together(world, me, sleepy, { mx: 0, mz: 0 }, 2, { night: true, look: (p, ev) => (kept = ev.echoed ?? kept) });
  assert.ok(!kept, 'asleep: it stays quiet');
});

