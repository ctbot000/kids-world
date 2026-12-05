// The AI friend's builds as its model designs them (server/design.js): a
// blueprint of shapes, part by part, read kindly, made into blocks standing
// on the ground with their middle at 0, 0 (what nobody can see inside left
// out), floating parts named so they can be put right, and put in the order
// a person builds in: part by part, each from the ground up, a block at a
// time beside the last.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { blockOf, buildOrder, compileDesign, DESIGN_GUIDE, FLOAT_BITS, floatingParts, MAX_SIDE, PALETTE, shapeCells } from '../server/design.js';

const box = (from, to, block, more = {}) => ({ shape: 'box', from, to, block, ...more });
const at = (cells) => new Map(cells.map((c) => [`${c[0]},${c[1]},${c[2]}`, c[3]]));

test('blocks are read by their names, kindly, and the guide lists them all', () => {
  const red = PALETTE.get('red brick');
  assert.ok(red > 0);
  assert.equal(blockOf('red brick'), red);
  assert.equal(blockOf('Red Bricks'), red, 'any case, and plural');
  assert.equal(blockOf('red'), red, 'a colour alone is that brick');
  assert.equal(blockOf('air'), B.AIR);
  assert.equal(blockOf('door'), B.DOORS[0]);
  assert.equal(blockOf('window'), B.GLASS);
  assert.equal(blockOf('tree trunk'), B.WOOD);
  assert.equal(blockOf('unobtainium'), null);
  assert.equal(blockOf(7), null);
  for (const name of PALETTE.keys()) assert.ok(DESIGN_GUIDE.includes(name), `${name} in the guide`);
});

test('each shape fills its box as its name says', () => {
  assert.equal(shapeCells(box([0, 0, 0], [3, 1, 2], 'stone')).length, 4 * 2 * 3, 'both corners included');
  assert.equal(shapeCells(box([0, 0, 0], [4, 4, 4], 'stone', { hollow: true })).length, 125 - 27, 'hollow keeps the skin');
  const ball = shapeCells({ shape: 'ball', from: [0, 0, 0], to: [6, 6, 6], block: 'stone' });
  assert.ok(ball.length > 100 && ball.length < 343, 'a ball is rounder than its box');
  assert.ok(!ball.some(([x, y, z]) => x === 0 && y === 0 && z === 0), 'no corners');
  const cone = shapeCells({ shape: 'cone', from: [0, 0, 0], to: [6, 6, 6], block: 'stone' });
  const width = (y) => cone.filter((c) => c[1] === y).length;
  assert.ok(width(0) > width(3) && width(3) > width(6), 'a cone narrows to its point');
  const down = shapeCells({ shape: 'cone', from: [0, 0, 0], to: [6, 6, 6], block: 'stone', flip: true });
  assert.ok(down.filter((c) => c[1] === 6).length > down.filter((c) => c[1] === 0).length, 'flipped, it points down');
  const log = shapeCells({ shape: 'cylinder', from: [0, 0, 0], to: [8, 4, 4], block: 'log', axis: 'x' });
  assert.deepEqual([...new Set(log.map((c) => c[0]))].length, 9, 'a cylinder lying along x');
  const line = shapeCells({ shape: 'line', from: [0, 0, 0], to: [4, 2, 0], block: 'stone' });
  assert.deepEqual(line.at(0), [0, 0, 0]);
  assert.deepEqual(line.at(-1), [4, 2, 0]);
  assert.equal(line.length, 5);
  assert.deepEqual(shapeCells({ shape: 'box', from: [0, 0], to: [1, 1, 1], block: 'stone' }), [], 'a corner that is no point');
});

test('a blueprint becomes blocks standing on the ground, middle at 0, 0, with what nobody sees inside left out', () => {
  const house = {
    name: 'Cozy Cottage',
    parts: [
      { part: 'floor', say: 'First the floor!', shapes: [box([10, 5, 10], [16, 5, 16], 'planks')] },
      {
        part: 'walls',
        say: '',
        shapes: [box([10, 6, 10], [16, 9, 16], 'red brick'), box([11, 6, 11], [15, 9, 15], 'air'), box([13, 6, 10], [13, 7, 10], 'oak door'), box([11, 7, 10], [11, 8, 10], 'window')],
      },
      { part: 'roof', say: 'Now the roof!', shapes: [{ shape: 'roof', from: [9, 10, 9], to: [17, 13, 17], block: 'blue brick', axis: 'z' }] },
      { part: 'chimney', say: '', shapes: [box([15, 11, 14], [15, 15, 14], 'stone'), box([0, 0, 0], [0, 0, 0], 'moon rock')] },
    ],
  };
  const d = compileDesign(house);
  assert.equal(d.name, 'Cozy Cottage');
  assert.deepEqual(d.parts.map((p) => p.part), ['floor', 'walls', 'roof', 'chimney']);
  assert.equal(d.parts[0].say, 'First the floor!');
  assert.deepEqual(d.size, [9, 11, 9]);
  const ys = d.cells.map((c) => c[1]);
  assert.equal(Math.min(...ys), 0, 'standing on the ground');
  const xs = d.cells.map((c) => c[0]);
  assert.equal(Math.min(...xs) + Math.max(...xs), 0, 'its middle at x = 0');
  const map = at(d.cells);
  // The door, two high in the front wall, and the window.
  assert.equal(map.get('0,1,-3'), B.DOORS[0]);
  assert.equal(map.get('0,2,-3'), B.DOORS[0]);
  assert.equal(map.get('-2,2,-3'), B.GLASS);
  assert.equal(map.get('0,1,0'), undefined, 'room inside');
  assert.ok(d.problems.some((p) => p.includes('moon rock')), 'an unknown block is named');
  assert.deepEqual(d.floating, []);

  // A solid block of stone: only its skin is built.
  const solid = compileDesign({ name: 'Cube', parts: [{ part: 'cube', shapes: [box([0, 0, 0], [5, 5, 5], 'stone')] }] });
  assert.ok(solid.cells.length < 216 && solid.cells.length >= 216 - 4 * 4 * 5, 'the inside left out');
  assert.ok(solid.cells.every(([x, y, z]) => y === 0 || [x, z].some((v) => v === -3 || v === 2) || y === 5));
});

test('a part floating in the air is named, a stalk joins it on, and one too big is refused', () => {
  const tree = (stalk) => ({
    name: 'Lolly',
    parts: [
      { part: 'stick', shapes: [box([0, 0, 0], [0, stalk, 0], 'white brick')] },
      { part: 'candy', shapes: [{ shape: 'ball', from: [-3, 6, -3], to: [3, 12, 3], block: 'pink brick' }] },
    ],
  });
  assert.deepEqual(compileDesign(tree(2)).floating, ['candy']);
  assert.deepEqual(compileDesign(tree(6)).floating, [], 'held up by its stick');
  const slab = (y, part) => [0, 1, 2, 3].flatMap((x) => [0, 1].map((z) => [x, y, z, 1, part]));
  assert.deepEqual(floatingParts({ cells: [...slab(0, 0), ...slab(2, 1)], parts: [{ part: 'a' }, { part: 'b' }] }), ['b']);
  // Stars twinkling in the air round it, a block or a few each, are there to float.
  const stars = compileDesign({
    name: 'Starry',
    parts: [
      { part: 'tower', shapes: [box([0, 0, 0], [2, 6, 2], 'pink brick')] },
      { part: 'stars', shapes: [box([5, 4, 0], [5, 4, 0], 'star block'), box([-5, 7, 1], [-3, 7, 1], 'star block'), box([-4, 6, 1], [-4, 8, 1], 'star block')] },
    ],
  });
  assert.ok(stars.cells.some((c) => c[4] === 1));
  assert.deepEqual(stars.floating, []);
  assert.ok(FLOAT_BITS > 1);
  // A tail slanting up and away from a body, its blocks touching corner to
  // corner, is joined on.
  const tail = compileDesign({
    name: 'Pony',
    parts: [
      { part: 'body', shapes: [box([0, 0, 0], [3, 3, 3], 'pink brick')] },
      { part: 'tail', shapes: [{ shape: 'line', from: [4, 4, 4], to: [8, 8, 8], block: 'yellow brick' }] },
    ],
  });
  assert.equal(tail.cells.filter((c) => c[4] === 1).length, 5);
  assert.deepEqual(tail.floating, []);
  const huge = compileDesign({ name: 'Too big', parts: [{ part: 'wall', shapes: [box([0, 0, 0], [MAX_SIDE + 5, 2, 0], 'stone')] }] });
  assert.deepEqual(huge.cells, []);
  assert.match(huge.problems.join(' '), /wide/);
  assert.deepEqual(compileDesign({ name: 'Nothing', parts: [] }).cells, []);
  assert.deepEqual(compileDesign(null).cells, []);
});

test('it is built as a person builds: part by part, each from the ground up, every block beside the last', () => {
  const d = compileDesign({
    name: 'Tower',
    parts: [
      { part: 'base', shapes: [box([-3, 0, -3], [3, 2, 3], 'stone', { hollow: true })] },
      { part: 'top', shapes: [box([-1, 3, -1], [1, 6, 1], 'yellow brick')] },
    ],
  });
  const part = d.cells.map((c) => c[4]);
  assert.deepEqual(part, [...part].sort((a, b) => a - b), 'one part after the other');
  for (const k of [0, 1]) {
    const ys = d.cells.filter((c) => c[4] === k).map((c) => c[1]);
    assert.deepEqual(ys, [...ys].sort((a, b) => a - b), 'from the ground up');
  }
  // Within a layer, the next block is right beside the last almost always.
  let near = 0;
  let steps = 0;
  for (let i = 1; i < d.cells.length; i++) {
    const [a, b] = [d.cells[i - 1], d.cells[i]];
    if (a[1] !== b[1] || a[4] !== b[4]) continue;
    steps++;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) <= 2) near++;
  }
  assert.ok(near / steps > 0.9, `${near} of ${steps} beside the last`);
  assert.deepEqual(buildOrder([]), []);
});
