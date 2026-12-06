// The AI friend's builds as its model designs them (server/design.js): a
// blueprint of shapes, part by part, read kindly, made into blocks standing
// on the ground with their middle at 0, 0 (what nobody can see inside left
// out), floating parts named so they can be put right, and put in the order
// a person builds in: part by part, each from the ground up, a block at a
// time beside the last. Details in micro bricks, drawn on blocks or beside
// them, turned with the build where it is put down.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { MICRO_COLORS, MICRO_N } from '../public/js/shared/micro.js';
import { FACING, placeTemplate } from '../public/js/shared/stamps.js';
import { placeMicro } from '../server/builds.js';
import { blockOf, buildOrder, compileDesign, DESIGN_GUIDE, FLOAT_BITS, floatingParts, MAX_SIDE, MICRO_COLOR_NAMES, microColorOf, PALETTE, shapeCells } from '../server/design.js';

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

// A gray robot's head, 3 blocks each way, with eyes drawn on its front in
// micro bricks: block x -1..1 is micro x -8..15, block y 2 micro 16..23.
const robot = (eyes = 'black', more = []) => ({
  name: 'Robo',
  parts: [
    { part: 'head', say: 'A head!', shapes: [box([-1, 0, 0], [1, 2, 2], 'gray brick')] },
    { part: 'eyes', say: 'Eyes!', shapes: [box([-4, 19, 0], [-3, 20, 0], undefined, { micro: true, color: eyes }), box([10, 19, 0], [11, 20, 0], undefined, { micro: true, color: eyes }), ...more] },
  ],
});
const bricksOf = (built) => built.micro.flatMap((s) => Array.from({ length: s[5].length / 4 }, (_, i) => [...s[5].slice(i * 4, i * 4 + 4), s[4]]));
const cellOf = (g) => Math.floor(g / MICRO_N);

test('micro bricks are read by their colours, kindly, and the guide lists them', () => {
  assert.equal(MICRO_COLOR_NAMES.length, MICRO_COLORS.length - 1);
  for (const name of MICRO_COLOR_NAMES) {
    assert.ok(DESIGN_GUIDE.includes(name), `${name} in the guide`);
    assert.equal(MICRO_COLORS[microColorOf(name)][1].toLowerCase(), name);
  }
  assert.equal(microColorOf('Sky Blue'), microColorOf('sky blue'));
  assert.equal(microColorOf('dark-green'), microColorOf('dark green'));
  assert.equal(microColorOf('grey'), microColorOf('gray'));
  assert.equal(microColorOf('black micro bricks'), microColorOf('black'));
  assert.equal(microColorOf('air'), 0);
  assert.equal(microColorOf('plaid'), null);
});

test('micro bricks drawn on a block turn it into micro bricks of its colour, only the sides that show, after its part', () => {
  const built = compileDesign(robot());
  assert.deepEqual(built.problems, []);
  assert.deepEqual(built.loose, []);
  // Two corner blocks drawn on, the two hidden ones left out (the middle,
  // and the one under it, on the ground): 27 - 2 - 2.
  assert.equal(built.cells.length, 23);
  assert.ok(built.cells.every((c) => c[3] === B.TOY_BRICKS[12]));
  const bricks = bricksOf(built);
  assert.equal(built.bricks, bricks.length);
  // Each corner shows three sides: 3 * 64 - 3 * 8 + 1.
  assert.equal(bricks.length, 2 * 169);
  const [gray, black] = ['gray', 'black'].map(microColorOf);
  const eyes = bricks.filter((b) => b[3] === black);
  assert.equal(eyes.length, 8);
  assert.ok(eyes.every((b) => b[2] === 0 - 1 * MICRO_N && b[4] === 1), 'on the front, z = 0 moved to -1, in the eyes part');
  assert.ok(bricks.filter((b) => b[3] === gray).every((b) => b[4] === 0), 'the rest the head’s, gray');
  assert.deepEqual([...new Set(bricks.map((b) => [cellOf(b[0]), cellOf(b[1]), cellOf(b[2])].join()))].sort(), ['-1,2,-1', '1,2,-1']);
  // In order: the head's micro bricks, then the eyes, a page's change at a time.
  assert.deepEqual(
    built.micro.map((s) => s[4]),
    [...built.micro.map((s) => s[4])].sort((a, b) => a - b),
  );
  assert.ok(built.micro.every((s) => s[3] === B.MICRO && s[5].length <= 64 * 4 && s[5].length > 0));
});

test('micro bricks stand in the air beside a block, but not floating, nor on glass; too many are refused', () => {
  const nose = box([3, 12, -1], [4, 13, -1], undefined, { micro: true, color: 'orange' });
  const out = compileDesign(robot('black', [nose]));
  assert.equal(bricksOf(out).filter((b) => b[3] === microColorOf('orange')).length, 4, 'a nose sticking out, in the air before the face');
  assert.deepEqual(out.loose, []);
  const near = box([3, 12, -12], [4, 13, -12], undefined, { micro: true, color: 'orange' });
  const pressed = compileDesign(robot('black', [near]));
  assert.deepEqual(pressed.loose, [], 'one floating a little way before it pressed on');
  const faceAt = bricksOf(pressed).find((b) => b[3] === microColorOf('black'))[2];
  assert.deepEqual(
    bricksOf(pressed).filter((b) => b[3] === microColorOf('orange')).map((b) => b[2]),
    [faceAt - 1, faceAt - 1, faceAt - 1, faceAt - 1],
    'right against the face',
  );
  const far = box([3, 12, -40], [4, 13, -40], undefined, { micro: true, color: 'orange' });
  const loose = compileDesign(robot('black', [far]));
  assert.deepEqual(loose.loose, ['eyes'], 'one floating far before it, named');
  assert.deepEqual(loose.looseAt, ['4 orange micro bricks of the eyes, from [3,12,-40] to [4,13,-40]'], 'and where it is, as the blueprint has it');
  const spark = box([3, 40, 4], [3, 41, 4], undefined, { micro: true, color: 'gold' });
  assert.deepEqual(compileDesign(robot('black', [spark])).loose, [], 'two bricks may float, a sparkle');
  const glass = { name: 'Window', parts: [{ part: 'pane', shapes: [box([0, 0, 0], [1, 1, 0], 'glass'), box([2, 2, 0], [5, 5, 0], undefined, { micro: true, color: 'red' })] }] };
  const pane = compileDesign(glass);
  assert.equal(pane.bricks, 0);
  assert.match(pane.problems.join(), /16 micro bricks were on blocks nothing can be drawn on/);
  assert.equal(pane.cells.length, 4, 'the glass as it was');
  const big = compileDesign(robot(), { maxBricks: 300 });
  assert.equal(big.cells.length + big.micro.length, 0);
  assert.match(big.problems.join(), /it takes 338 micro bricks, more than 300/);
});

test('micro bricks drawn just off a build are pressed onto it, as a sticker is: an eye on the front of a round head’s box', () => {
  // A ball of a head, with an eye drawn on the front of its box, off to the
  // side: in the air there, where the ball curves away.
  const head = {
    name: 'Ball',
    parts: [
      { part: 'head', shapes: [{ shape: 'ball', from: [-3, 0, 0], to: [3, 6, 6], block: 'blue brick' }] },
      { part: 'eye', shapes: [box([-20, 30, 0], [-13, 37, 0], undefined, { micro: true, color: 'white' })] },
    ],
  };
  const built = compileDesign(head);
  assert.deepEqual(built.loose, []);
  const eye = bricksOf(built).filter((b) => b[3] === microColorOf('white'));
  assert.equal(eye.length, 64, 'every brick of it');
  // Each row of it moved back, front to back, as far as the ball is there:
  // each brick against a block of the ball behind it.
  const plane = built.shift[2] * MICRO_N;
  assert.ok(eye.every((b) => b[2] > plane));
  assert.ok(new Set(eye.map((b) => b[2])).size > 1, 'the ball curving, not all as far');
  const blocks = new Set(built.cells.map((c) => c.slice(0, 3).join()));
  assert.ok(eye.every(([x, y, z]) => blocks.has([x, y, z + 1].map(cellOf).join())));
  assert.deepEqual(
    eye.map((b) => [b[0], b[1]].join()).sort(),
    Array.from({ length: 64 }, (_, i) => [-20 + (i % 8), 30 + Math.floor(i / 8)].join()).sort(),
    'nothing moved sideways or up',
  );
});

test('something all of micro bricks stands on the ground, a little thing', () => {
  const mouse = {
    name: 'Tiny Mouse',
    parts: [
      { part: 'body', shapes: [{ shape: 'ball', micro: true, from: [0, 0, 0], to: [9, 7, 13], color: 'gray' }] },
      { part: 'ears', shapes: [box([1, 7, 3], [2, 9, 3], undefined, { micro: true, color: 'pink' }), box([7, 7, 3], [8, 9, 3], undefined, { micro: true, color: 'pink' })] },
    ],
  };
  const built = compileDesign(mouse);
  assert.deepEqual(built.problems, []);
  assert.deepEqual(built.cells, []);
  assert.deepEqual(built.loose, []);
  assert.ok(built.bricks > 100);
  assert.deepEqual(built.size, [2, 2, 2]);
  assert.equal(Math.min(...bricksOf(built).map((b) => b[1])), 0, 'on the ground');
});

test('micro bricks are put down turned with the build, so its left stays on the left of whoever looks at its front', () => {
  // A brick at the front left of a block, and one a block to its right, at
  // the back.
  const bricks = [0, 3, 0, 1, 8 + 7, 3, 7, 2];
  for (let facing = 0; facing < 4; facing++) {
    const [ax, ay, az, , bx, by, bz] = placeMicro(bricks, 10, 4, 20, facing);
    const { f, r } = FACING[facing];
    assert.equal(ay, 4 * MICRO_N + 3);
    assert.equal(by, ay);
    assert.ok((bx - ax) * r[0] + (bz - az) * r[1] > 0, `facing ${facing}: the second on the right`);
    assert.ok((bx - ax) * f[0] + (bz - az) * f[1] > 0, `facing ${facing}: and behind`);
    // Each in its block, as placeTemplate puts the blocks.
    const [[cx, , cz], [dx, , dz]] = placeTemplate([[0, 0, 0, 1], [1, 0, 0, 1]], 10, 4, 20, facing);
    assert.deepEqual([cellOf(ax), cellOf(az)], [cx, cz]);
    assert.deepEqual([cellOf(bx), cellOf(bz)], [dx, dz]);
  }
});
