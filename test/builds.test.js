// Where the AI friend's builds and stamps go (server/builds.js): the open
// ground found near a friend, a stamp put down on it, and the shore a sea
// bridge is laid from, on made-up ground and on islands as they come.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { Rng } from '../public/js/shared/rng.js';
import { Room } from '../public/js/shared/room.js';
import { FACING, stampByKey } from '../public/js/shared/stamps.js';
import { applyCells } from '../public/js/shared/tools.js';
import { isSeaArch, laneOf } from '../public/js/shared/sea-bridges.js';
import { aboutMiddle, clears, findShore, findSite, planAt, reachOf, stampAt } from '../server/builds.js';

const island = (theme, seed = 7) => new Room({ code: '482753', theme, name: 'Maple Fields', seed }).world;
const FAR = 30;
// A square of columns, each given to fn with its ground.
function around(world, x, z, r, fn) {
  for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) fn(x + dx, world.top(x + dx, z + dz), z + dz);
}
const offFrom = (site, near) => Math.hypot(site.x - near.x, site.z - near.z);

test('open ground for a stamp is level and empty, a little further off sooner than in the woods, on a slope or where somebody left something', () => {
  const near = { x: 64, z: 64 };
  const random = () => 0.5;
  const find = (world, open = true) => findSite(world, 3, { near, far: FAR, random, open });
  // Everything growing but one clearing, 14 steps off.
  const woods = () => {
    const world = island('flat');
    around(world, near.x, near.z, 24, (x, g, z) => Math.hypot(x - 78, z - 64) > 7 && world.set(x, g + 1, z, B.TALL_GRASS));
    return world;
  };
  const world = woods();
  const clearing = find(world);
  assert.ok(offFrom(clearing, { x: 78, z: 64 }) <= 4, `in the clearing, not at ${clearing.x},${clearing.z}`);
  assert.ok(offFrom(find(world, false), near) < 8, 'a build, which clears its ground first, at the nearest');
  // What somebody left lying about in the clearing, not solid (a shell, a
  // pet's bed), is theirs, and no ground to put a stamp on at all.
  const [cx, cz] = [clearing.x, clearing.z];
  for (const left of [B.SHELL, B.PET_BED]) {
    world.set(cx + 1, world.top(cx + 1, cz) + 1, cz, left);
    assert.ok(left && world.get(cx + 1, world.top(cx + 1, cz) + 1, cz) === left && !B.SOLID[left]);
    const elsewhere = find(world);
    assert.ok(Math.max(Math.abs(elsewhere.x - cx - 1), Math.abs(elsewhere.z - cz)) > 3, `clear of the ${B.block(left).name}, not at ${elsewhere.x},${elsewhere.z}`);
  }
  // Bumps three blocks high near by, level ground beyond them.
  const steps = island('flat');
  around(steps, near.x, near.z, 8, (x, g, z) => (x + z) % 2 && [1, 2, 3].forEach((up) => steps.set(x, g + up, z, B.GRASS)));
  const level = find(steps);
  const heights = new Set();
  around(steps, level.x, level.z, 4, (x, g) => heights.add(g));
  assert.equal(heights.size, 1, 'on the level');
  assert.ok(offFrom(find(steps, false), near) < 8);
  // Nowhere at all: a floor somebody laid over the whole island.
  const floor = island('flat');
  for (let x = 0; x < floor.W; x++) for (let z = 0; z < floor.D; z++) floor.set(x, floor.top(x, z), z, B.PLANKS);
  assert.equal(find(floor), null);
});

test('there is room for something big on a desert island too: its palms and cacti clear away as trees do', () => {
  const world = island('desert', 11);
  const rng = new Rng(5);
  let [tries, found, cleared] = [0, 0, 0];
  while (tries < 20) {
    const near = { x: rng.int(8, world.W - 9), z: rng.int(8, world.D - 9) };
    if (world.top(near.x, near.z) <= world.sea + 1) continue;
    tries++;
    const site = findSite(world, 7, { near, far: FAR, random: () => rng.next(), open: true });
    if (!site) continue;
    found++;
    const edit = stampAt(world, aboutMiddle(stampByKey('school').cells), site);
    for (let i = 0; i < edit.length; i += 4) cleared += [B.CACTUS, B.PALM_LEAVES].includes(world.get(edit[i], edit[i + 1], edit[i + 2])) ? 1 : 0;
  }
  assert.ok(found >= 18, `room at ${found} of ${tries} spots`);
  assert.ok(cleared > 0, 'and some in the way were cleared');
});

test('a stamp goes down on dry ground on any island: near its friend, its front to them, standing on the ground and in nothing but plants', () => {
  const rng = new Rng(20261225);
  for (const theme of ['sunny', 'snowy', 'candy', 'desert']) {
    const world = island(theme, 3);
    const before = world.blocks.slice();
    for (const key of ['fountain', 'snowman', 'house', 'garden', 'lamp-post', 'school']) {
      const cells = aboutMiddle(stampByKey(key).cells);
      const r = reachOf(cells);
      for (let n = 0; n < 6; n++) {
        const near = { x: rng.int(8, world.W - 9), z: rng.int(8, world.D - 9) };
        if (world.top(near.x, near.z) <= world.sea) continue;
        const what = `${key} by ${near.x},${near.z} on the ${theme} island`;
        const site = findSite(world, r, { near, far: FAR, random: () => rng.next(), open: true });
        if (!site) continue;
        assert.ok(offFrom(site, near) >= r + 3 && offFrom(site, near) <= FAR + r, `${what}: a few steps off`);
        const [fx, fz] = FACING[site.facing].f;
        assert.ok(fx * (site.x - near.x) + fz * (site.z - near.z) > 0, `${what}: its front to them`);
        const edit = stampAt(world, cells, site);
        const was = [];
        for (let i = 0; i < edit.length; i += 4) {
          const [x, y, z, id] = edit.slice(i, i + 4);
          const here = world.get(x, y, z);
          was.push(here);
          assert.ok(world.inBounds(x, y, z) && y > world.sea, `${what}: dry`);
          assert.ok(here === B.AIR || clears(here) || (y < site.base && B.TERRAIN[here]), `${what}: ${B.block(id).name} in ${B.block(here).name}`);
        }
        assert.equal(new Set(edit.map((_, i) => (i % 4 ? '' : edit.slice(i, i + 3).join())).filter(Boolean)).size, edit.length / 4, `${what}: each cell once`);
        const whole = new Map(planAt(world, cells, site).blocks.map((c) => [`${c.x},${c.y},${c.z}`, c]));
        applyCells(world, edit);
        for (const c of whole.values()) assert.equal(world.get(c.x, c.y, c.z), c.id, `${what}: all of it there`);
        around(world, site.x, site.z, r, (x, _, z) => assert.ok(B.SOLID[world.get(x, site.base - 1, z)], `${what}: on the ground at ${x},${z}`));
        world.blocks.set(before);
      }
    }
  }
});

// The arch a sea bridge's edit ends in, and the lane it opens once laid.
const archOf = (cells) => Array.from({ length: cells.length / 4 }, (_, i) => cells.slice(i * 4, i * 4 + 4)).filter((c) => isSeaArch(c[3]));

test('a sea bridge goes from the nearest low shore straight out to an arch at the island’s edge, to be walked all the way, on any island', () => {
  const rng = new Rng(20261225);
  // (A volcano's sea is lava.)
  for (const theme of ['sunny', 'real', 'volcano', 'flat']) {
    const world = island(theme, 3);
    const before = world.blocks.slice();
    for (let n = 0; n < 8; n++) {
      const near = n ? { x: rng.int(8, world.W - 9), z: rng.int(8, world.D - 9) } : { x: Math.floor(world.spawn.x), z: Math.floor(world.spawn.z) };
      if (world.top(near.x, near.z) < world.sea) continue;
      const what = `for ${near.x},${near.z} on the ${theme} island`;
      const shore = findShore(world, near, [near]);
      assert.ok(shore, `a shore ${what}`);
      assert.ok(B.TERRAIN[world.get(shore.x, shore.y, shore.z)] && shore.y >= world.sea && shore.y <= world.sea + 3, `low ground of the island's own ${what}`);
      for (let i = 0; i < shore.cells.length; i += 4) assert.ok(!B.SOLID[world.get(...shore.cells.slice(i, i + 3))], `through nothing solid ${what}`);
      applyCells(world, shore.cells);
      const arches = archOf(shore.cells);
      assert.equal(arches.length, 1, what);
      const [ax, ay, az] = arches[0];
      const lane = laneOf(world, ax, ay, az);
      assert.ok(lane, `its arch leads out over the sea ${what}`);
      const steps = Math.max(Math.abs(ax - shore.x), Math.abs(az - shore.z));
      for (let a = 0; a <= steps; a++) {
        const [x, z] = [shore.x + lane.ox * a, shore.z + lane.oz * a];
        assert.ok(B.SOLID[world.get(x, ay - 1, z)], `planks underfoot ${what}`);
        if (a < steps) assert.ok(!B.SOLID[world.get(x, ay, z)] && !B.SOLID[world.get(x, ay + 1, z)], `nothing in the way ${what}`);
      }
      world.blocks.set(before);
    }
  }
});

test('a sea bridge goes out the side of the island its friend is on, to a side of anyone and anything in its way, not from a rock out at sea, and nowhere with the sea built up', () => {
  const world = island('flat');
  const { W, D, sea } = world;
  const outOf = (near, people = []) => {
    const shore = findShore(world, near, people);
    const [[ax, , az]] = archOf(shore.cells);
    return { ...shore, ax, az };
  };
  // Each side in turn.
  assert.equal(outOf({ x: W - 12, z: 50 }).ax, W - 1);
  assert.equal(outOf({ x: 12, z: 50 }).ax, 0);
  assert.equal(outOf({ x: 50, z: D - 12 }).az, D - 1);
  assert.equal(outOf({ x: 50, z: 12 }).az, 0);
  // Right out from her, but to a side of anyone in its way.
  const near = { x: W - 12, z: 50 };
  assert.equal(outOf(near).z, 50);
  const { z: beside } = outOf(near, [{ x: W - 3, z: 50.5 }]);
  assert.ok(Math.abs(beside - 50) >= 4 && Math.abs(beside - 50) <= 6, `clear of who is swimming there, at ${beside}`);
  // To a side of a cliff too, of what somebody built on the shore, and of
  // what they left over the sea.
  const shoreX = outOf(near).x;
  const before = world.blocks.slice();
  for (const [what, put] of [
    ['a cliff', () => around(world, shoreX - 2, 50, 3, (x, g, z) => g >= sea && [1, 2, 3, 4].forEach((up) => world.set(x, g + up, z, B.GRASS)))],
    ['a floor', () => around(world, shoreX - 2, 50, 3, (x, g, z) => g >= sea && world.set(x, g, z, B.PLANKS))],
    ['a bed out at sea', () => world.set(W - 2, sea + 2, 50, B.PET_BED)],
  ]) {
    put();
    const { x, y, z } = outOf(near);
    assert.ok(Math.abs(z - 50) >= 4 && y <= sea + 3 && B.TERRAIN[world.get(x, y, z)], `to a side of ${what}, not from ${x},${z}`);
    world.blocks.set(before);
  }
  // The shore right by her is a ledge, cut off by a ridge all along it: from
  // one she can walk to, on another side.
  for (let z = 0; z < D; z++) {
    const g = world.top(shoreX - 1, z);
    for (let up = 1; up <= 5 && g >= sea; up++) world.set(shoreX - 1, g + up, z, B.GRASS);
  }
  assert.notEqual(outOf(near).ax, W - 1, 'not from the ledge');
  // (With her up on the ridge itself, it is the nearest there is.)
  assert.equal(outOf({ x: shoreX - 1, z: 50 }).ax, W - 1);
  world.blocks.set(before);
  // Rocks out at sea before her: neither from them nor through them.
  for (let z = 46; z <= 54; z++) for (let y = 1; y <= sea + 1; y++) world.set(W - 2, y, z, B.GRASS);
  const { z: past, x: from } = outOf(near);
  assert.ok(Math.abs(past - 50) >= 8 && from < W - 3, `past the rocks, from the shore, at ${from},${past}`);
  // A wall in the sea all round.
  for (let x = 0; x < W; x++) for (const z of [0, D - 1]) world.set(x, sea + 1, z, B.TOY_BRICKS[0]);
  for (let z = 0; z < D; z++) for (const x of [0, W - 1]) world.set(x, sea + 1, z, B.TOY_BRICKS[0]);
  assert.equal(findShore(world, near), null);
});
