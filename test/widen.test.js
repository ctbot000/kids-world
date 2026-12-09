import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { Room } from '../public/js/shared/room.js';
import { GROW_MAX_SIDE, World } from '../public/js/shared/world.js';
import { BY, SHORE, widened } from '../server/widen.js';

const top = (w, x, z) => {
  let y = w.H - 1;
  while (y > 0 && w.get(x, y, z) === B.AIR) y--;
  return w.get(x, y, z);
};

test('an island grown: bigger on every side, its sea meadow now, a pond inside kept, and sea along the new edge', () => {
  const room = new Room({ code: '123456', theme: 'sunny', size: 'small', name: 'Pip’s Island', seed: 3 });
  const w = room.world;
  // A pond in the middle of the land, and something built.
  const mid = { x: Math.floor(w.spawn.x), z: Math.floor(w.spawn.z) };
  w.set(mid.x + 5, w.sea, mid.z, B.WATER);
  for (let y = w.sea + 1; y < w.H; y++) w.set(mid.x + 5, y, mid.z, B.AIR);
  w.set(mid.x, w.sea + 20, mid.z, B.STONE);
  assert.equal(top(w, 0, 0), B.WATER, 'the sea round it');
  const { world: g, dx, dz } = widened(w);
  assert.deepEqual([dx, dz, g.W, g.D, g.H, g.sea, g.theme, g.name], [BY, BY, w.W + 2 * BY, w.D + 2 * BY, w.H, w.sea, w.theme, w.name]);
  assert.deepEqual([g.spawn.x, g.spawn.z], [w.spawn.x + BY, w.spawn.z + BY]);
  assert.equal(g.get(mid.x + BY, w.sea + 20, mid.z + BY), B.STONE, 'what was there, moved with it');
  assert.equal(top(g, mid.x + 5 + BY, mid.z + BY), B.WATER, 'the pond inside');
  assert.equal(top(g, BY, BY), B.GRASS, 'its old sea meadow');
  assert.equal(top(g, BY - 1, g.D / 2), B.GRASS, 'and the new land beyond');
  assert.equal(top(g, SHORE - 1, g.D / 2), B.WATER, 'sea along the new edge');
  assert.equal(top(g, SHORE, g.D / 2), B.GRASS);
  // Sent and opened again as it is.
  const again = World.decode(g.meta(), g.encode());
  assert.equal(again.W, g.W);
  assert.equal(top(again, BY, BY), B.GRASS);
});

test('an island grows only as big as one may be kept', () => {
  const near = new World({ W: GROW_MAX_SIDE - BY, D: 64, H: 16, sea: 5 });
  assert.equal(widened(near), null);
  const big = new World({ W: 1024, D: 1024, H: 16, sea: 5 });
  assert.equal(World.decode(big.meta(), big.encode()).W, 1024, 'a big island opened as it is');
});
