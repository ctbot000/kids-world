// Where the AI friend's builds and stamps go (server/builds.js): the open
// ground found near a friend, and a stamp put down on it, on made-up ground
// and on islands as they come.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { Rng } from '../public/js/shared/rng.js';
import { Room } from '../public/js/shared/room.js';
import { FACING, stampByKey } from '../public/js/shared/stamps.js';
import { applyCells } from '../public/js/shared/tools.js';
import { aboutMiddle, clears, findSite, planAt, reachOf, stampAt } from '../server/builds.js';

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
