// What each piece of furniture looks like: a few boxes inside its cell. No
// three.js here, so the mesher (render/mesher.js), the toy box icons
// (render/atlas.js) and the tests all share it.
//
// A model is laid out facing -z, its back to +z, in a cell from 0 to 1 on
// every axis. Each box is [x0, y0, z0, x1, y1, z1, colour, tile], where the
// tile is painted in render/atlas.js and multiplied by the colour; a tile of
// 'glow' is always bright (a fire, a lamp shade, a TV picture).
//
// Some pieces join up with the same piece beside them, facing the same way:
// sofas and kitchen counters side by side make one long one, beds one
// behind the other one long bed, and tables next to each other one big
// table. `same(dx, dz)` says whether the cell that far away (in the
// model's own layout: +x across, +z towards its back) holds one.
import { BLOCKS, DREAMCATCHERS, KITCHEN_TOOLS, REAL_FOODS, sameDoor, SWEETS } from './blocks.js';

const WOOD = '#c98a52';
const DARK_WOOD = '#8b5a3c';
const WHITE = '#f7f5ef';
const STEEL = '#c9ced6';
const BLACK = '#2c2f36';
const BOOKS = ['#e8453c', '#3a73d8', '#fcd535', '#35a852', '#8c5bd6', '#f59331', '#f47fb8', '#2fc1b3'];

// How high the top is of what things stand on, a table, a kitchen counter or a
// stove (its burners): what stands on tables (a computer) in the cell above one
// is drawn down on it (furnitureDrop).
const TABLE_TOP = 0.82;
const ON_TABLES = new Set(['computer', 'robot-kit', 'birthday-cake', 'present', 'balloons', 'dish', ...[...SWEETS, ...REAL_FOODS, ...KITCHEN_TOOLS].map((id) => BLOCKS[id].model)]);
const TOPS = new Map([['table', TABLE_TOP], ['party-table', TABLE_TOP], ['counter', 0.95], ['stove', 0.94]]);

const box = (x0, y0, z0, x1, y1, z1, color, tile = 'plain') => [x0, y0, z0, x1, y1, z1, color, tile];

// A computer keyboard lying from x0 to x1 and from z0 at the front (where
// you sit) to z1: a dark tray with four rows of keys on it, the space bar
// in the front row between a few keys either side.
function keyboard(x0, x1, z0, z1) {
  const out = [box(x0, 0, z0, x1, 0.02, z1, '#3b3f47', 'plain')];
  const n = 12;
  const pitch = (x1 - x0 - 0.02) / n;
  const depth = (z1 - z0 - 0.02) / 5;
  const key = (a, b, row) => box(a + 0.003, 0.02, z0 + 0.01 + row * depth + 0.003, b - 0.003, 0.034, z0 + 0.01 + (row + 1) * depth - 0.003, '#e9ecf0', 'plain');
  const at = (i) => x0 + 0.01 + i * pitch;
  for (let row = 1; row < 5; row++) for (let i = 0; i < n; i++) out.push(key(at(i), at(i + 1), row));
  for (const [a, b] of [[0, 2], [2, 3], [3, 9], [9, 10], [10, 12]]) out.push(key(at(a), at(b), 0));
  return out;
}

// A piano's two octaves of keys, from x0 to x1 at height y, from z0 at the
// front to z1: fifteen white keys with a gap between each, and the black
// keys standing up between them, shorter. The low notes are on the left as
// you face the piano (towards +x).
function pianoKeys(x0, x1, y, z0, z1) {
  const out = [];
  const w = (x1 - x0) / 15;
  const at = (i) => x1 - (i + 1) * w;
  for (let i = 0; i < 15; i++) out.push(box(at(i) + 0.004, y, z0, at(i) + w - 0.004, y + 0.035, z1, WHITE, 'plain'));
  // A black key after C, D, F, G and A in each octave.
  for (let i = 0; i < 14; i++) {
    if (![0, 1, 3, 4, 5].includes(i % 7)) continue;
    const x = at(i) - w * 0.3;
    out.push(box(x, y + 0.035, z0 + (z1 - z0) * 0.4, x + w * 0.6, y + 0.06, z1, BLACK, 'plain'));
  }
  return out;
}

// A treasure chest's box, and the gold bands round it from the ground up
// to `top`, over the lid when it is shut.
const GOLD = '#f2c03a';
const chestBody = () => [box(0.12, 0, 0.22, 0.88, 0.46, 0.82, '#a8692f', 'planks')];
const chestBands = (top) =>
  [0.2, 0.72].flatMap((x) => [box(x, 0, 0.2, x + 0.08, top, 0.21, GOLD, 'plain'), box(x, top, 0.2, x + 0.08, top + 0.01, 0.84, GOLD, 'plain'), box(x, 0, 0.83, x + 0.08, top, 0.84, GOLD, 'plain')]);

// A roof's (MODELS['roof-slate'] and so on), its rows in two colours by turns.
const roofSteps = (a, b) => Array.from({ length: 6 }, (_, i) => box(0, i / 6, i / 6, 1, (i + 1) / 6, 1, i % 2 ? b : a, 'plain'));

// An escalator's boxes (MODELS.escalator), going up (way 1) or down: its
// steps between low steel sides, each topped with a black handrail, and a
// green arrow on the floor where you get on (on the floor before the foot
// of an up one, or past the top of a down one), pointing the way it goes.
function escalatorBoxes(way) {
  const out = [];
  for (let j = 0; j < 4; j++) {
    const [z0, z1, top] = [j / 4, (j + 1) / 4, (j + 0.5) / 4];
    out.push(box(0.18, 0, z0, 0.82, top, z1, '#9aa3ad', 'plain'), box(0.18, top, z0, 0.82, top + 0.015, z0 + 0.04, '#ffc928', 'plain'));
    for (const x of [0.1, 0.82]) out.push(box(x, 0, z0, x + 0.08, top + 0.26, z1, STEEL, 'plain'), box(x - 0.01, top + 0.26, z0, x + 0.09, top + 0.31, z1, BLACK, 'plain'));
  }
  return [...out, ...(way > 0 ? floorArrow(0, -0.36, 1) : floorArrow(1, 1.36, -1))];
}

// A moving walkway's boxes (MODELS.walkway): its grooved belt along the
// floor between low steel sides, a black handrail on each, and the green
// arrow on the floor at its foot.
function walkwayBoxes() {
  const out = [box(0.18, 0, 0, 0.82, 0.06, 1, '#9aa3ad', 'plain')];
  for (let i = 1; i < 6; i++) out.push(box(0.175 + i * 0.107, 0.06, 0.04, 0.185 + i * 0.107, 0.066, 0.96, '#7f8893', 'plain'));
  for (const x of [0.1, 0.82]) out.push(box(x, 0, 0, x + 0.08, 0.32, 1, STEEL, 'plain'), box(x - 0.01, 0.32, 0, x + 0.09, 0.37, 1, BLACK, 'plain'));
  return [...out, ...floorArrow(0, -0.36, 1)];
}

// A green arrow lying on the floor at height y, from z `from` the way dir
// points along z: its shaft, then its head in two widths.
function floorArrow(y, from, dir) {
  const along = (a, b) => [Math.min(from + dir * a, from + dir * b), Math.max(from + dir * a, from + dir * b)];
  return [[0.45, 0.55, 0, 0.2], [0.36, 0.64, 0.2, 0.26], [0.42, 0.58, 0.26, 0.32]].map(([x0, x1, a, b]) => {
    const [z0, z1] = along(a, b);
    return box(x0, y, z0, x1, y + 0.012, z1, '#3fe07c', 'glow');
  });
}

// What the real sweets' boxes share: a plate with a coloured rim, a donut with
// its icing, and a cake on its stand with fruit on top and a slice out of it.
const sweetPlate = (rim) => [box(0.08, 0, 0.08, 0.92, 0.035, 0.92, rim, 'plain'), box(0.13, 0.035, 0.13, 0.87, 0.05, 0.87, WHITE, 'plain')];
const ringOf = (x, y, z, icing) =>
  [[-0.14, -0.14, 0.14, -0.05], [-0.14, 0.05, 0.14, 0.14], [-0.14, -0.05, -0.05, 0.05], [0.05, -0.05, 0.14, 0.05]].flatMap(([x0, z0, x1, z1]) => [box(x + x0, y, z + z0, x + x1, y + 0.06, z + z1, '#e2ad6a', 'plain'), box(x + x0, y + 0.06, z + z0, x + x1, y + 0.11, z + z1, icing, 'plain')]);
const sweetCake = (icing, sponge, fruit) => [
  box(0.38, 0, 0.38, 0.62, 0.06, 0.62, WHITE, 'plain'),
  box(0.08, 0.06, 0.08, 0.92, 0.1, 0.92, WHITE, 'plain'),
  box(0.5, 0.1, 0.18, 0.82, 0.44, 0.82, icing, 'plain'),
  box(0.18, 0.1, 0.5, 0.5, 0.44, 0.82, icing, 'plain'),
  box(0.49, 0.13, 0.2, 0.5, 0.4, 0.5, sponge, 'plain'),
  box(0.2, 0.13, 0.49, 0.5, 0.4, 0.5, sponge, 'plain'),
  box(0.488, 0.24, 0.2, 0.49, 0.29, 0.49, fruit, 'plain'),
  box(0.2, 0.24, 0.488, 0.49, 0.29, 0.49, fruit, 'plain'),
  ...[[0.62, 0.26], [0.74, 0.5], [0.66, 0.72], [0.4, 0.74], [0.26, 0.62]].map(([x, z]) => box(x - 0.045, 0.44, z - 0.045, x + 0.045, 0.54, z + 0.045, fruit, 'plain')),
];

const MODELS = {
  chair() {
    const out = [];
    for (const x of [0.18, 0.74]) for (const z of [0.18, 0.74]) out.push(box(x, 0, z, x + 0.08, 0.45, z + 0.08, WOOD, 'planks'));
    out.push(box(0.15, 0.45, 0.15, 0.85, 0.53, 0.85, WOOD, 'planks'));
    out.push(box(0.2, 0.53, 0.2, 0.8, 0.58, 0.76, '#e8453c', 'cloth'));
    out.push(box(0.15, 0.53, 0.77, 0.85, 1.05, 0.85, WOOD, 'planks'));
    return out;
  },

  // A rocking chair: a chair on two curved rockers that tip back and forth
  // when someone sits in it. The rockers are drawn as the real model's curved
  // runners when the piece is placed (render/rocking-model.js); these boxes,
  // straightened out, are its picture in the toy box.
  'rocking-chair'() {
    const out = [];
    // The two runners, front to back, that it rocks on.
    for (const x of [0.16, 0.76]) out.push(box(x, 0, 0.06, x + 0.09, 0.07, 0.94, DARK_WOOD, 'planks'));
    // Four short legs up from them to the seat.
    for (const x of [0.18, 0.74]) for (const z of [0.2, 0.72]) out.push(box(x, 0.07, z, x + 0.08, 0.48, z + 0.08, WOOD, 'planks'));
    out.push(box(0.15, 0.48, 0.15, 0.85, 0.56, 0.85, WOOD, 'planks'));
    out.push(box(0.2, 0.56, 0.2, 0.8, 0.61, 0.76, '#e8453c', 'cloth'));
    // A back that leans back a little, in two slats.
    out.push(box(0.15, 0.61, 0.72, 0.85, 0.9, 0.79, WOOD, 'planks'));
    out.push(box(0.15, 0.9, 0.75, 0.85, 1.05, 0.82, WOOD, 'planks'));
    // The two arms, out from the seat at each side.
    for (const x of [0.11, 0.79]) {
      out.push(box(x, 0.56, 0.62, x + 0.1, 0.72, 0.7, WOOD, 'planks'));
      out.push(box(x, 0.72, 0.24, x + 0.1, 0.76, 0.7, WOOD, 'planks'));
    }
    return out;
  },

  // A roof's slope, rising to the back in little steps, each a row of slates
  // or tiles, or turf.
  'roof-slate': () => roofSteps('#5f6875', '#4d5561'),
  'roof-tile': () => roofSteps('#c2573f', '#a94733'),
  'roof-turf': () => roofSteps('#6aa84a', '#5c9640'),

  // A swing set (render/swing-model.js): an A-frame of wood with a top bar,
  // and two seats on chains under it. These straightened boxes are only its
  // picture in the toy box; put down it is drawn as the real model, its seats
  // swinging as whoever sits on one pumps.
  'swing-set'() {
    const out = [];
    // The top bar the seats hang from, and the two A-frames holding it up.
    out.push(box(0.06, 0.88, 0.44, 0.94, 0.96, 0.56, DARK_WOOD, 'planks'));
    for (const x of [0.12, 0.82]) {
      for (const z of [0.16, 0.84]) out.push(box(x, 0, z, x + 0.08, 0.9, z + 0.08, DARK_WOOD, 'planks'));
      out.push(box(x, 0.42, 0.16, x + 0.08, 0.5, 0.84, DARK_WOOD, 'planks'));
    }
    // The two seats, each on its two chains drawn straight for the picture.
    for (const sx of [0.24, 0.64]) {
      for (const x of [sx, sx + 0.14]) out.push(box(x + 0.02, 0.5, 0.47, x + 0.04, 0.88, 0.53, STEEL, 'plain'));
      out.push(box(sx, 0.44, 0.4, sx + 0.2, 0.5, 0.6, WOOD, 'planks'));
    }
    return out;
  },

  // A wheeled desk chair (game.js scootInSeat): sit in it and walk, and it
  // rolls along the floor with you. A base of five spokes, each on a little
  // wheel, a gas lift up to the seat and a cushioned back — the seat turns
  // any way you like, so no front of its own, unlike most furniture.
  'desk-chair'() {
    const out = [];
    // The five spokes of the base, each out to a wheel at its end.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const x = Math.sin(a) * 0.3;
      const z = Math.cos(a) * 0.3;
      out.push(box(0.46 - Math.abs(x) * 0.85, 0.05, 0.46 - Math.abs(z) * 0.85, 0.54 + Math.abs(x) * 0.85, 0.11, 0.54 + Math.abs(z) * 0.85, STEEL, 'plain'));
      out.push(box(0.5 + x - 0.04, 0, 0.5 + z - 0.04, 0.5 + x + 0.04, 0.05, 0.5 + z + 0.04, BLACK, 'plain'));
    }
    // The gas lift up to the seat, and the seat with its cushion.
    out.push(box(0.42, 0.11, 0.42, 0.58, 0.46, 0.58, STEEL, 'plain'));
    out.push(box(0.15, 0.44, 0.15, 0.85, 0.52, 0.85, '#3b3f47', 'plain'));
    out.push(box(0.19, 0.52, 0.19, 0.81, 0.58, 0.78, '#2f6fe4', 'cloth'));
    // The cushioned back, leaning back a little, and its post up from the seat.
    out.push(box(0.44, 0.52, 0.44, 0.56, 0.98, 0.5, STEEL, 'plain'));
    out.push(box(0.17, 0.56, 0.68, 0.83, 0.98, 0.82, '#2f6fe4', 'cloth'));
    return out;
  },
  sofa(same) {
    const left = same(-1, 0);
    const right = same(1, 0);
    const x0 = left ? 0 : 0.04;
    const x1 = right ? 1 : 0.96;
    const c = '#5b8fd9';
    const out = [box(x0, 0.08, 0.1, x1, 0.42, 0.95, c, 'cloth'), box(x0, 0.42, 0.72, x1, 0.95, 0.95, c, 'cloth')];
    out.push(box(left ? 0 : 0.18, 0.42, 0.12, right ? 1 : 0.82, 0.52, 0.72, '#7aa6e6', 'cloth'));
    if (!left) out.push(box(0.04, 0.42, 0.1, 0.18, 0.7, 0.95, c, 'cloth'));
    if (!right) out.push(box(0.82, 0.42, 0.1, 0.96, 0.7, 0.95, c, 'cloth'));
    for (const x of [left ? null : 0.06, right ? null : 0.88]) {
      if (x === null) continue;
      for (const z of [0.12, 0.85]) out.push(box(x, 0, z, x + 0.06, 0.08, z + 0.06, DARK_WOOD, 'planks'));
    }
    return out;
  },

  bed(same) {
    const back = same(0, 1);
    const front = same(0, -1);
    const z0 = front ? 0 : 0.04;
    const z1 = back ? 1 : 0.96;
    const out = [box(0.05, 0.12, z0, 0.95, 0.3, z1, WOOD, 'planks'), box(0.08, 0.3, z0, 0.92, 0.48, z1, WHITE, 'cloth')];
    // The blanket, up to the pillow at the head.
    out.push(box(0.07, 0.48, z0, 0.93, 0.54, back ? 1 : 0.64, '#f29bc4', 'cloth'));
    if (!back) {
      out.push(box(0.05, 0, 0.92, 0.95, 0.95, 0.99, WOOD, 'planks'));
      out.push(box(0.16, 0.48, 0.66, 0.84, 0.62, 0.9, WHITE, 'cloth'));
    }
    if (!front) out.push(box(0.05, 0, 0.01, 0.95, 0.6, 0.07, WOOD, 'planks'));
    for (const x of [0.05, 0.87]) {
      if (!front) out.push(box(x, 0, 0.01, x + 0.08, 0.12, 0.07, DARK_WOOD, 'planks'));
      if (!back) out.push(box(x, 0, 0.92, x + 0.08, 0.12, 0.99, DARK_WOOD, 'planks'));
    }
    return out;
  },

  bookshelf() {
    const out = [
      box(0.04, 0, 0.92, 0.96, 1, 1, DARK_WOOD, 'planks'),
      box(0.04, 0, 0.5, 0.1, 1, 0.92, WOOD, 'planks'),
      box(0.9, 0, 0.5, 0.96, 1, 0.92, WOOD, 'planks'),
    ];
    for (const y of [0, 0.32, 0.64, 0.94]) out.push(box(0.1, y, 0.5, 0.9, y + 0.06, 0.92, WOOD, 'planks'));
    // Books of all colours, each row a little different.
    [0.06, 0.38, 0.7].forEach((y, row) => {
      let x = 0.12;
      let k = row * 3;
      while (x < 0.84) {
        const w = 0.07 + ((k * 5) % 3) * 0.02;
        const h = 0.18 + ((k * 7) % 4) * 0.02;
        if (x + w > 0.88) break;
        out.push(box(x, y, 0.56, x + w, y + h, 0.9, BOOKS[k % BOOKS.length], 'plain'));
        x += w + 0.01;
        k++;
      }
    });
    return out;
  },

  counter(same) {
    const left = same(-1, 0) ? 0 : 0.02;
    const right = same(1, 0) ? 1 : 0.98;
    return [
      box(left, 0, 0.14, right, 0.08, 1, DARK_WOOD, 'planks'),
      box(left, 0.08, 0.08, right, 0.86, 1, WHITE, 'plain'),
      box(left, 0.86, 0.02, right, 0.95, 1, '#d8c3a0', 'pebbles'),
      box(0.47, 0.12, 0.07, 0.53, 0.82, 0.08, '#d9d5cc', 'plain'),
      box(0.36, 0.6, 0.04, 0.42, 0.72, 0.08, STEEL, 'plain'),
      box(0.58, 0.6, 0.04, 0.64, 0.72, 0.08, STEEL, 'plain'),
    ];
  },

  stove() {
    const out = [
      box(0.02, 0, 0.08, 0.98, 0.86, 1, '#e7e9ec', 'plain'),
      box(0.02, 0.86, 0.06, 0.98, 0.92, 1, BLACK, 'plain'),
      box(0.18, 0.14, 0.06, 0.82, 0.56, 0.08, '#4a5462', 'glass'),
      box(0.2, 0.64, 0.05, 0.8, 0.68, 0.08, STEEL, 'plain'),
    ];
    for (const x of [0.2, 0.4, 0.6, 0.76]) out.push(box(x, 0.74, 0.04, x + 0.06, 0.8, 0.08, BLACK, 'plain'));
    for (const x of [0.14, 0.56]) for (const z of [0.18, 0.58]) out.push(box(x, 0.92, z, x + 0.3, 0.94, z + 0.3, '#5a3a3a', 'plain'));
    return out;
  },

  fridge() {
    return [
      box(0.06, 0, 0.12, 0.94, 1, 1, '#eaf4fb', 'plain'),
      box(0.06, 0.6, 0.11, 0.94, 0.62, 0.12, '#9fb3c2', 'plain'),
      box(0.76, 0.66, 0.06, 0.82, 0.92, 0.11, STEEL, 'plain'),
      box(0.76, 0.12, 0.06, 0.82, 0.5, 0.11, STEEL, 'plain'),
      box(0.18, 0.74, 0.1, 0.3, 0.84, 0.12, '#e8453c', 'plain'),
      box(0.36, 0.7, 0.1, 0.46, 0.8, 0.12, '#fcd535', 'plain'),
    ];
  },

  // A TV on its stand (shared/tv.js), a show on its glowing screen: a
  // green hill under the sky with the sun over it, and a little red light.
  tv() {
    return [
      box(0.3, 0, 0.4, 0.7, 0.04, 0.62, BLACK, 'plain'),
      box(0.46, 0.04, 0.48, 0.54, 0.18, 0.55, BLACK, 'plain'),
      box(0.04, 0.16, 0.45, 0.96, 0.74, 0.56, BLACK, 'plain'),
      box(0.08, 0.2, 0.44, 0.92, 0.7, 0.45, '#6fc3ff', 'glow'),
      box(0.08, 0.2, 0.435, 0.92, 0.34, 0.44, '#7ed36f', 'glow'),
      box(0.3, 0.34, 0.435, 0.62, 0.4, 0.44, '#7ed36f', 'glow'),
      box(0.7, 0.52, 0.435, 0.8, 0.62, 0.44, '#ffe066', 'glow'),
      box(0.86, 0.17, 0.44, 0.89, 0.19, 0.45, '#ff5a4f', 'glow'),
    ];
  },

  // A Retro TV (shared/tv.js): a wooden box on four short legs, its rounded
  // screen in a grey frame glowing with a cartoon fish, two knobs and a
  // speaker beside it, and rabbit-ear antennae on top, each going up in
  // steps from a little dome.
  'retro-tv'() {
    const out = [
      box(0.08, 0.12, 0.3, 0.92, 0.74, 0.86, '#a8703f', 'planks'),
      box(0.14, 0.18, 0.28, 0.68, 0.68, 0.3, '#9aa1ab', 'plain'),
      box(0.18, 0.22, 0.27, 0.64, 0.64, 0.28, '#8fe3c8', 'glow'),
      box(0.16, 0.24, 0.272, 0.66, 0.62, 0.282, '#8fe3c8', 'glow'),
      // The fish on the screen, with its tail and an eye.
      box(0.32, 0.36, 0.265, 0.48, 0.48, 0.27, '#ff9a3c', 'glow'),
      box(0.48, 0.34, 0.265, 0.54, 0.5, 0.27, '#ff9a3c', 'glow'),
      box(0.35, 0.42, 0.26, 0.38, 0.45, 0.265, BLACK, 'plain'),
      // Two knobs and the speaker's grille.
      box(0.74, 0.54, 0.26, 0.84, 0.64, 0.3, '#e8e2d4', 'plain'),
      box(0.74, 0.4, 0.26, 0.84, 0.5, 0.3, '#e8e2d4', 'plain'),
      ...[0.2, 0.25, 0.3].map((y) => box(0.72, y, 0.29, 0.86, y + 0.025, 0.3, '#5e3a22', 'plain')),
      // Four short legs.
      ...[
        [0.12, 0.34],
        [0.82, 0.34],
        [0.12, 0.76],
        [0.82, 0.76],
      ].map(([x, z]) => box(x, 0, z, x + 0.06, 0.12, z + 0.06, '#5e3a22', 'plain')),
      // The antennae's dome.
      box(0.42, 0.74, 0.52, 0.58, 0.8, 0.66, BLACK, 'plain'),
    ];
    for (let i = 0; i < 6; i++) {
      const y = 0.8 + i * 0.045;
      out.push(box(0.44 - i * 0.045, y, 0.58, 0.47 - i * 0.045, y + 0.05, 0.6, STEEL, 'plain'));
      out.push(box(0.53 + i * 0.045, y, 0.58, 0.56 + i * 0.045, y + 0.05, 0.6, STEEL, 'plain'));
    }
    return out;
  },

  // A Wall TV (shared/tv.js), a thin black screen hung on the wall behind
  // it, glowing with a little fish tank: blue water, sand, waving weed and
  // two fish, and a red light under it.
  'wall-tv'() {
    return [
      box(0.02, 0.18, 0.93, 0.98, 0.82, 1, BLACK, 'plain'),
      box(0.06, 0.22, 0.92, 0.94, 0.78, 0.93, '#4fb3ff', 'glow'),
      box(0.06, 0.22, 0.915, 0.94, 0.28, 0.92, '#f3d98b', 'glow'),
      box(0.14, 0.28, 0.915, 0.18, 0.5, 0.92, '#4cc46a', 'glow'),
      box(0.8, 0.28, 0.915, 0.84, 0.44, 0.92, '#4cc46a', 'glow'),
      box(0.3, 0.52, 0.915, 0.44, 0.62, 0.92, '#ff9a3c', 'glow'),
      box(0.26, 0.53, 0.915, 0.3, 0.61, 0.92, '#ff9a3c', 'glow'),
      box(0.56, 0.36, 0.915, 0.68, 0.44, 0.92, '#fcd535', 'glow'),
      box(0.68, 0.37, 0.915, 0.71, 0.43, 0.92, '#fcd535', 'glow'),
      box(0.47, 0.19, 0.925, 0.53, 0.21, 0.93, '#ff5a4f', 'glow'),
    ];
  },

  // A Computer: a screen on a stand, glowing with lines of code in a dark
  // editor and a little power light, a keyboard in front and a mouse
  // beside it.
  computer() {
    const code = [
      [0.14, 0.7, 0.42, '#7cc4ff'],
      [0.2, 0.64, 0.6, '#ffd166'],
      [0.2, 0.58, 0.5, '#9be38a'],
      [0.26, 0.52, 0.72, '#f78fb3'],
      [0.26, 0.46, 0.56, '#9be38a'],
      [0.2, 0.4, 0.66, '#ffd166'],
      [0.14, 0.34, 0.3, '#7cc4ff'],
    ];
    return [
      box(0.36, 0, 0.62, 0.64, 0.03, 0.84, BLACK, 'plain'),
      box(0.46, 0.03, 0.72, 0.54, 0.26, 0.78, BLACK, 'plain'),
      box(0.06, 0.22, 0.62, 0.94, 0.82, 0.72, BLACK, 'plain'),
      box(0.1, 0.26, 0.61, 0.9, 0.78, 0.62, '#1f2a3d', 'glow'),
      ...code.map(([x0, y, x1, color]) => box(x0, y, 0.605, x1, y + 0.03, 0.61, color, 'glow')),
      box(0.86, 0.235, 0.61, 0.89, 0.25, 0.62, '#5fe08a', 'glow'),
      ...keyboard(0.24, 0.76, 0.03, 0.25),
      // The mouse on the right as you sit at it (the layout's -x), a button line across it.
      box(0.08, 0, 0.08, 0.16, 0.03, 0.2, WHITE, 'plain'),
      box(0.115, 0.03, 0.14, 0.125, 0.033, 0.2, STEEL, 'plain'),
    ];
  },

  fireplace() {
    const brick = '#ffffff';
    return [
      box(0, 0, 0.3, 0.2, 0.88, 1, brick, 'brick-wall'),
      box(0.8, 0, 0.3, 1, 0.88, 1, brick, 'brick-wall'),
      box(0.2, 0.58, 0.3, 0.8, 0.88, 1, brick, 'brick-wall'),
      box(0.2, 0, 0.9, 0.8, 0.58, 1, '#3a2c28', 'plain'),
      box(0.2, 0, 0.36, 0.8, 0.03, 0.9, '#3a2c28', 'plain'),
      box(-0.02, 0.88, 0.24, 1.02, 0.98, 1, WOOD, 'planks'),
      box(0.28, 0.03, 0.5, 0.72, 0.11, 0.62, DARK_WOOD, 'wood-side'),
      box(0.32, 0.11, 0.52, 0.68, 0.38, 0.7, '#ffb347', 'glow'),
      box(0.4, 0.11, 0.5, 0.6, 0.48, 0.64, '#ffe066', 'glow'),
    ];
  },

  picture() {
    return [
      box(0.14, 0.28, 0.93, 0.86, 0.86, 1, '#f5c542', 'plain'),
      box(0.2, 0.34, 0.92, 0.8, 0.8, 0.93, '#9ad8f7', 'plain'),
      box(0.2, 0.34, 0.915, 0.8, 0.5, 0.92, '#6cbf6a', 'plain'),
      box(0.6, 0.62, 0.915, 0.72, 0.74, 0.92, '#fcd535', 'plain'),
      box(0.32, 0.5, 0.915, 0.44, 0.6, 0.92, '#e8453c', 'plain'),
    ];
  },

  // A picture frame (shared/drawing.js): a wooden frame on the wall, the
  // drawing hung in it laid over its white at FRAME_AT (render/drawings.js).
  // Its picture in the toy box is a frame with a little landscape in it.
  'picture-frame'() {
    return [
      box(0.12, 0.28, 0.93, 0.88, 0.88, 1, WOOD, 'planks'),
      box(0.18, 0.34, 0.925, 0.82, 0.82, 0.935, WHITE, 'plain'),
      box(0.2, 0.4, 0.915, 0.8, 0.56, 0.93, '#6cbf6a', 'plain'),
      box(0.2, 0.34, 0.915, 0.8, 0.4, 0.93, '#9ad8f7', 'plain'),
      box(0.62, 0.6, 0.915, 0.78, 0.74, 0.93, '#fcd535', 'plain'),
    ];
  },

  table(same) {
    const l = same(-1, 0);
    const r = same(1, 0);
    const f = same(0, -1);
    const b = same(0, 1);
    const out = [box(l ? 0 : 0.02, TABLE_TOP - 0.08, f ? 0 : 0.02, r ? 1 : 0.98, TABLE_TOP, b ? 1 : 0.98, WOOD, 'planks')];
    // A leg at each corner with no table beside it either way.
    for (const [lx, lz, sx, sz] of [
      [0.08, 0.08, l, f],
      [0.84, 0.08, r, f],
      [0.08, 0.84, l, b],
      [0.84, 0.84, r, b],
    ]) {
      if (!sx && !sz) out.push(box(lx, 0, lz, lx + 0.08, 0.74, lz + 0.08, WOOD, 'planks'));
    }
    return out;
  },

  'floor-lamp'() {
    return [
      box(0.32, 0, 0.32, 0.68, 0.05, 0.68, BLACK, 'plain'),
      box(0.47, 0.05, 0.47, 0.53, 0.72, 0.53, BLACK, 'plain'),
      box(0.26, 0.66, 0.26, 0.74, 1, 0.74, '#fff3c4', 'glow'),
    ];
  },

  'potted-plant'() {
    return [
      box(0.3, 0, 0.3, 0.7, 0.34, 0.7, '#d9774b', 'plain'),
      box(0.27, 0.3, 0.27, 0.73, 0.38, 0.73, '#c4643a', 'plain'),
      box(0.33, 0.34, 0.33, 0.67, 0.37, 0.67, '#5a3d2b', 'dirt'),
      box(0.36, 0.37, 0.36, 0.64, 0.9, 0.64, '#4caf50', 'leaves'),
      box(0.22, 0.48, 0.4, 0.5, 0.74, 0.62, '#43a047', 'leaves'),
      box(0.5, 0.56, 0.36, 0.78, 0.82, 0.6, '#5cbf60', 'leaves'),
      box(0.4, 0.5, 0.2, 0.62, 0.72, 0.42, '#4caf50', 'leaves'),
    ];
  },

  // The fans' boxes, for their pictures (render/fan-model.js draws them for
  // real). An electric fan: a mint base and a white pole up to its round
  // head, the blades in a chrome cage facing the front, a motor behind.
  'electric-fan'() {
    const out = [
      box(0.3, 0, 0.3, 0.7, 0.08, 0.74, '#7fd8c4', 'plain'),
      box(0.47, 0.08, 0.49, 0.53, 0.6, 0.55, WHITE, 'plain'),
      box(0.43, 0.64, 0.5, 0.57, 0.8, 0.68, '#7fd8c4', 'plain'),
    ];
    // The cage, a ring of boxes round it, and the blades across it.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = 0.5 + Math.cos(a) * 0.24;
      const y = 0.72 + Math.sin(a) * 0.24;
      out.push(box(x - 0.025, y - 0.025, 0.38, x + 0.025, y + 0.025, 0.5, STEEL, 'plain'));
    }
    out.push(box(0.28, 0.69, 0.43, 0.72, 0.75, 0.45, '#a6ecdc', 'plain'));
    out.push(box(0.47, 0.5, 0.43, 0.53, 0.94, 0.45, '#a6ecdc', 'plain'));
    out.push(box(0.45, 0.67, 0.4, 0.55, 0.77, 0.43, WHITE, 'plain'));
    return out;
  },

  // A ceiling fan: a cup on the ceiling and a rod down to its motor, four
  // wooden blades out from it, and its bowl of light underneath.
  'ceiling-fan'() {
    return [
      box(0.42, 0.95, 0.42, 0.58, 1, 0.58, WHITE, 'plain'),
      box(0.48, 0.76, 0.48, 0.52, 0.95, 0.52, '#e0b04c', 'plain'),
      box(0.39, 0.6, 0.39, 0.61, 0.76, 0.61, WHITE, 'plain'),
      box(0, 0.63, 0.44, 0.39, 0.65, 0.56, '#b9784a', 'planks'),
      box(0.61, 0.63, 0.44, 1, 0.65, 0.56, '#b9784a', 'planks'),
      box(0.44, 0.63, 0, 0.56, 0.65, 0.39, '#b9784a', 'planks'),
      box(0.44, 0.63, 0.61, 0.56, 0.65, 1, '#b9784a', 'planks'),
      box(0.41, 0.5, 0.41, 0.59, 0.6, 0.59, '#fff3c4', 'glow'),
    ];
  },

  // The fish tanks' boxes, for their pictures (render/fishtank-model.js
  // draws them for real). A fish tank: a wooden cabinet, a glass tank of
  // blue water on it with a black rim and lid, a castle and a fish or two.
  'fish-tank'() {
    return [
      box(0.03, 0, 0.2, 0.97, 0.4, 0.8, DARK_WOOD, 'planks'),
      box(0.05, 0.4, 0.22, 0.95, 0.43, 0.78, BLACK, 'plain'),
      box(0.06, 0.43, 0.23, 0.94, 0.47, 0.77, '#f2d9a0', 'plain'),
      box(0.06, 0.47, 0.23, 0.94, 0.88, 0.77, '#5fc4f0', 'glass'),
      box(0.53, 0.47, 0.6, 0.67, 0.68, 0.7, '#f7a6c8', 'plain'),
      box(0.1, 0.47, 0.62, 0.16, 0.82, 0.68, '#3fbf5f', 'plain'),
      box(0.3, 0.6, 0.21, 0.4, 0.66, 0.22, '#ff8a2a', 'glow'),
      box(0.62, 0.74, 0.21, 0.7, 0.79, 0.22, '#fcd535', 'glow'),
      box(0.03, 0.88, 0.2, 0.97, 0.96, 0.8, BLACK, 'plain'),
    ];
  },

  // A fish bowl: a round wooden stand, a bowl of water on it, a goldfish.
  'fish-bowl'() {
    return [
      box(0.32, 0, 0.32, 0.68, 0.06, 0.68, DARK_WOOD, 'planks'),
      box(0.44, 0.06, 0.44, 0.56, 0.3, 0.56, DARK_WOOD, 'planks'),
      box(0.34, 0.3, 0.34, 0.66, 0.36, 0.66, DARK_WOOD, 'planks'),
      box(0.36, 0.36, 0.36, 0.64, 0.42, 0.64, '#5fc4f0', 'glass'),
      box(0.27, 0.42, 0.27, 0.73, 0.72, 0.73, '#5fc4f0', 'glass'),
      box(0.33, 0.72, 0.33, 0.67, 0.8, 0.67, '#e6f6ff', 'glass'),
      box(0.42, 0.52, 0.26, 0.56, 0.6, 0.27, '#ff8a2a', 'glow'),
    ];
  },

  // The escalators' boxes, for their pictures (render/escalator-model.js
  // draws them for real): four steps from the floor at the front up to the
  // back, edged in yellow, steel skirts up both sides, and a black handrail
  // over each on two posts; a green light on the floor at the way on, at
  // the foot of an up escalator and the top of a down one.
  escalator: () => escalatorBoxes(1),
  'escalator-down': () => escalatorBoxes(-1),
  walkway: walkwayBoxes,

  // A birthday party's boxes, for their pictures (render/party-model.js
  // draws them for real). A table under a white cloth with a pink band round
  // its skirt, joining up with the one beside it.
  'party-table'(same) {
    const PINK = '#f7a8c9';
    const l = same(-1, 0);
    const r = same(1, 0);
    const f = same(0, -1);
    const b = same(0, 1);
    const out = [box(l ? 0 : 0.02, TABLE_TOP - 0.06, f ? 0 : 0.02, r ? 1 : 0.98, TABLE_TOP, b ? 1 : 0.98, WHITE, 'plain')];
    for (const [x0, z0, x1, z1, open] of [
      [0.03, 0.03, 0.97, 0.05, !f],
      [0.03, 0.95, 0.97, 0.97, !b],
      [0.03, 0.03, 0.05, 0.97, !l],
      [0.95, 0.03, 0.97, 0.97, !r],
    ]) {
      if (!open) continue;
      out.push(box(x0, 0.36, z0, x1, TABLE_TOP - 0.06, z1, WHITE, 'plain'), box(x0 - 0.005, 0.5, z0 - 0.005, x1 + 0.005, 0.62, z1 + 0.005, PINK, 'plain'), box(x0 - 0.005, 0.36, z0 - 0.005, x1 + 0.005, 0.42, z1 + 0.005, '#7cc4ff', 'plain'));
    }
    // A cupcake on a plate, and a party hat.
    out.push(
      box(0.2, TABLE_TOP, 0.3, 0.56, TABLE_TOP + 0.02, 0.66, '#fffdf8', 'plain'),
      box(0.3, TABLE_TOP + 0.02, 0.4, 0.46, TABLE_TOP + 0.08, 0.56, '#ffd84d', 'plain'),
      box(0.3, TABLE_TOP + 0.08, 0.4, 0.46, TABLE_TOP + 0.13, 0.56, PINK, 'plain'),
      box(0.66, TABLE_TOP, 0.5, 0.82, TABLE_TOP + 0.05, 0.66, '#7cc4ff', 'plain'),
      box(0.69, TABLE_TOP + 0.05, 0.53, 0.79, TABLE_TOP + 0.1, 0.63, '#ffffff', 'plain'),
      box(0.71, TABLE_TOP + 0.1, 0.55, 0.77, TABLE_TOP + 0.15, 0.61, '#7cc4ff', 'plain'),
    );
    return out;
  },

  // A cake of two tiers on a plate, its candles lit.
  'birthday-cake'() {
    const out = [
      box(0.08, 0, 0.08, 0.92, 0.07, 0.92, WHITE, 'plain'),
      box(0.16, 0.07, 0.16, 0.84, 0.3, 0.84, '#f7a8c9', 'plain'),
      box(0.14, 0.26, 0.14, 0.86, 0.32, 0.86, WHITE, 'plain'),
      box(0.3, 0.32, 0.3, 0.7, 0.52, 0.7, '#fff1da', 'plain'),
      box(0.28, 0.48, 0.28, 0.72, 0.54, 0.72, '#f7a8c9', 'plain'),
    ];
    [[0.36, '#7cc4ff'], [0.48, '#ffd84d'], [0.6, '#ff8fc4']].forEach(([x, color]) => {
      out.push(box(x, 0.54, 0.48, x + 0.04, 0.7, 0.52, color, 'plain'), box(x + 0.005, 0.7, 0.485, x + 0.035, 0.78, 0.515, '#ffd166', 'glow'));
    });
    return out;
  },

  // A box in red paper with a gold ribbon round it and a bow on its lid.
  present() {
    const RED = '#ef5b6b';
    const GOLD = '#ffd166';
    return [
      box(0.14, 0, 0.14, 0.86, 0.52, 0.86, RED, 'plain'),
      box(0.1, 0.48, 0.1, 0.9, 0.64, 0.9, RED, 'plain'),
      box(0.44, 0, 0.13, 0.56, 0.52, 0.87, GOLD, 'plain'),
      box(0.13, 0, 0.44, 0.87, 0.52, 0.56, GOLD, 'plain'),
      box(0.44, 0.48, 0.09, 0.56, 0.65, 0.91, GOLD, 'plain'),
      box(0.09, 0.48, 0.44, 0.91, 0.65, 0.56, GOLD, 'plain'),
      box(0.24, 0.65, 0.42, 0.44, 0.76, 0.58, GOLD, 'plain'),
      box(0.56, 0.65, 0.42, 0.76, 0.76, 0.58, GOLD, 'plain'),
      box(0.44, 0.65, 0.44, 0.56, 0.74, 0.56, GOLD, 'plain'),
    ];
  },

  // Three balloons on strings from a little gold weight.
  balloons() {
    const out = [box(0.42, 0, 0.42, 0.58, 0.07, 0.58, '#ffd166', 'plain')];
    for (const [x, y, color] of [
      [0.26, 0.5, '#ef4b5f'],
      [0.74, 0.58, '#3f9be8'],
      [0.5, 0.76, '#ffc93c'],
    ]) {
      out.push(
        box(x - 0.13, y - 0.14, 0.44, x + 0.13, y + 0.14, 0.7, color, 'plain'),
        box(x - 0.09, y - 0.2, 0.48, x + 0.09, y + 0.2, 0.66, color, 'plain'),
        box(Math.min(x, 0.5) - 0.006, 0.07, 0.49, Math.max(x, 0.5) + 0.006, 0.09, 0.51, WHITE, 'plain'),
        box(x - 0.006, 0.07, 0.49, x + 0.006, y - 0.18, 0.51, WHITE, 'plain'),
      );
    }
    return out;
  },

  // A string of two flags against the wall behind it, a heart on each.
  'party-banner'() {
    const out = [box(0, 0.9, 0.94, 1, 0.93, 0.97, WHITE, 'plain')];
    for (const [x, color] of [
      [0.27, '#ee5fa7'],
      [0.73, '#4a90e8'],
    ]) {
      for (let i = 0; i < 4; i++) out.push(box(x - 0.2 + i * 0.05, 0.86 - (i + 1) * 0.13, 0.95, x + 0.2 - i * 0.05, 0.86 - i * 0.13, 0.98, color, 'plain'));
      out.push(box(x - 0.08, 0.68, 0.94, x + 0.08, 0.78, 0.95, WHITE, 'plain'), box(x - 0.04, 0.62, 0.94, x + 0.04, 0.68, 0.95, WHITE, 'plain'));
    }
    return out;
  },

  // The real sweets' boxes, for a picture of one where nothing can draw the
  // thing itself (render/sweets).
  donuts() {
    return [...sweetPlate('#f7c3d6'), ...[[0.32, 0.34, '#f28cb8'], [0.68, 0.36, '#5b3220'], [0.34, 0.68, '#fff6ea'], [0.68, 0.7, '#e8b56a']].flatMap(([x, z, icing]) => ringOf(x, 0.05, z, icing)), ...ringOf(0.5, 0.17, 0.5, '#f28cb8')];
  },
  cupcakes() {
    return [
      ...sweetPlate('#a8dcd8'),
      ...[[0.32, 0.34, '#f7a6c4'], [0.68, 0.34, '#8fd0ee'], [0.34, 0.68, '#5b3220'], [0.68, 0.68, '#fff6ea']].flatMap(([x, z, icing]) => [
        box(x - 0.1, 0.05, z - 0.1, x + 0.1, 0.2, z + 0.1, '#d99e5b', 'plain'),
        box(x - 0.12, 0.2, z - 0.12, x + 0.12, 0.28, z + 0.12, icing, 'plain'),
        box(x - 0.07, 0.28, z - 0.07, x + 0.07, 0.35, z + 0.07, icing, 'plain'),
        box(x - 0.025, 0.35, z - 0.025, x + 0.025, 0.4, z + 0.025, '#d8242f', 'plain'),
      ]),
    ];
  },
  macarons() {
    const one = (x, y, z, color) => [box(x - 0.1, y, z - 0.1, x + 0.1, y + 0.045, z + 0.1, color, 'plain'), box(x - 0.085, y + 0.045, z - 0.085, x + 0.085, y + 0.065, z + 0.085, '#fff3dc', 'plain'), box(x - 0.1, y + 0.065, z - 0.1, x + 0.1, y + 0.11, z + 0.1, color, 'plain')];
    return [...sweetPlate('#f1dda2'), ...one(0.3, 0.05, 0.36, '#c3a1dc'), ...one(0.54, 0.05, 0.3, '#8fd0ee'), ...one(0.74, 0.05, 0.46, '#6b3d26'), ...one(0.4, 0.05, 0.62, '#f5d36b'), ...one(0.64, 0.05, 0.7, '#f28ca6'), ...one(0.42, 0.16, 0.44, '#b8d98a'), ...one(0.62, 0.16, 0.5, '#f5d36b'), ...one(0.52, 0.27, 0.48, '#c3a1dc')];
  },
  cookies() {
    const out = [box(0.3, 0, 0.2, 0.96, 0.05, 0.9, WHITE, 'plain'), box(0.06, 0, 0.24, 0.24, 0.3, 0.42, '#fdfdfb', 'plain')];
    for (const [x, y, z] of [[0.48, 0.05, 0.4], [0.76, 0.05, 0.46], [0.6, 0.05, 0.7], [0.62, 0.1, 0.52]]) {
      out.push(box(x - 0.13, y, z - 0.13, x + 0.13, y + 0.05, z + 0.13, '#c98a45', 'plain'));
      for (const [dx, dz] of [[-0.06, -0.05], [0.05, -0.02], [-0.01, 0.07]]) out.push(box(x + dx - 0.02, y + 0.05, z + dz - 0.02, x + dx + 0.02, y + 0.065, z + dz + 0.02, '#4a2a1a', 'plain'));
    }
    return out;
  },
  shortcake() {
    return sweetCake('#fdf6ee', '#f3dfae', '#e0393e');
  },
  'chocolate-cake'() {
    return sweetCake('#4e2c1e', '#6b3d26', '#d3305a');
  },
  pancakes() {
    const out = sweetPlate('#bcd6f2');
    for (let i = 0; i < 5; i++) out.push(box(0.26, 0.05 + i * 0.06, 0.26, 0.74, 0.1 + i * 0.06, 0.74, i % 2 ? '#d5964a' : '#e2ab60', 'plain'));
    out.push(box(0.3, 0.35, 0.3, 0.7, 0.36, 0.7, '#a8591c', 'plain'), box(0.4, 0.15, 0.25, 0.48, 0.35, 0.26, '#a8591c', 'plain'), box(0.25, 0.2, 0.56, 0.26, 0.35, 0.62, '#a8591c', 'plain'), box(0.44, 0.36, 0.44, 0.56, 0.42, 0.56, '#ffe48a', 'plain'));
    return out;
  },
  'gingerbread-house'() {
    const out = [box(0.06, 0, 0.06, 0.94, 0.04, 0.94, WHITE, 'plain'), box(0.24, 0.04, 0.3, 0.76, 0.42, 0.78, '#a4622f', 'plain'), box(0.44, 0.04, 0.28, 0.56, 0.24, 0.3, '#7a3f1c', 'plain')];
    for (const x of [0.3, 0.62]) out.push(box(x, 0.18, 0.285, x + 0.08, 0.28, 0.3, '#ffe9a8', 'plain'));
    for (let i = 0; i < 5; i++) out.push(box(0.18 + i * 0.064, 0.42 + i * 0.07, 0.24, 0.82 - i * 0.064, 0.49 + i * 0.07, 0.84, i % 2 ? '#fdfdfb' : '#f4f4ef', 'plain'));
    ['#e8453c', '#ffd23f', '#45c46e', '#3f9be8'].forEach((color, i) => out.push(box(0.17 + i * 0.064, 0.44 + i * 0.07, 0.34, 0.19 + i * 0.064, 0.48 + i * 0.07, 0.4, color, 'plain'), box(0.17 + i * 0.064, 0.44 + i * 0.07, 0.6, 0.19 + i * 0.064, 0.48 + i * 0.07, 0.66, color, 'plain')));
    return out;
  },
  chocolates() {
    const out = [box(0.08, 0, 0.18, 0.92, 0.12, 0.74, '#7c1f34', 'plain'), box(0.11, 0.12, 0.21, 0.89, 0.125, 0.71, '#d9b45c', 'plain'), box(0.08, 0.1, 0.74, 0.92, 0.66, 0.79, '#efe2c4', 'plain')];
    for (let i = 0; i < 12; i++) {
      const [x, z] = [0.2 + (i % 4) * 0.2, 0.3 + Math.floor(i / 4) * 0.16];
      out.push(box(x - 0.055, 0.12, z - 0.05, x + 0.055, 0.19, z + 0.05, ['#5a3220', '#3a1f14', '#f0e2c8', '#e58ba0', '#7a4a2c'][(i * 3) % 5], 'plain'));
    }
    return out;
  },
  lollipops() {
    const out = [box(0.36, 0, 0.36, 0.64, 0.24, 0.64, WHITE, 'plain'), box(0.355, 0.08, 0.355, 0.645, 0.15, 0.645, '#f28cb8', 'plain')];
    for (const [x, y, z, color] of [[0.28, 0.66, 0.5, '#58bdea'], [0.52, 0.72, 0.42, '#f0569a'], [0.74, 0.62, 0.56, '#ffc93c']]) {
      out.push(box(Math.min(x, 0.5) + 0.0, 0.24, 0.49, Math.min(x, 0.5) + 0.02, y, 0.51, WHITE, 'plain'), box(x - 0.13, y - 0.13, z - 0.03, x + 0.13, y + 0.13, z + 0.03, color, 'plain'), box(x - 0.07, y - 0.07, z - 0.035, x + 0.07, y + 0.07, z + 0.035, WHITE, 'plain'), box(x - 0.03, y - 0.03, z - 0.04, x + 0.03, y + 0.03, z + 0.04, color, 'plain'));
    }
    return out;
  },
  'candy-jar'() {
    const out = [];
    for (let y = 0; y < 5; y++) for (let i = 0; i < 9; i++) out.push(box(0.24 + (i % 3) * 0.18, 0.02 + y * 0.11, 0.24 + Math.floor(i / 3) * 0.18, 0.4 + (i % 3) * 0.18, 0.12 + y * 0.11, 0.4 + Math.floor(i / 3) * 0.18, ['#e8453c', '#ffd23f', '#3f9be8', '#45c46e', '#f28cb8', '#f79a2e', '#fff6ea'][(i * 3 + y * 5) % 7], 'plain'));
    return [...out, box(0.24, 0.62, 0.24, 0.76, 0.7, 0.76, '#f0708f', 'plain'), box(0.45, 0.7, 0.45, 0.55, 0.78, 0.55, '#f0708f', 'plain')];
  },
  'gummy-bears'() {
    const out = sweetPlate('#cfe8c4');
    for (const [x, y, z, color] of [[0.3, 0.05, 0.3, '#e8323a'], [0.54, 0.05, 0.26, '#4db848'], [0.74, 0.05, 0.42, '#f7a51c'], [0.34, 0.05, 0.6, '#ffd23f'], [0.62, 0.05, 0.7, '#e8323a'], [0.5, 0.2, 0.48, '#f0569a']]) {
      out.push(box(x - 0.06, y, z - 0.05, x + 0.06, y + 0.14, z + 0.05, color, 'plain'), box(x - 0.05, y + 0.14, z - 0.05, x + 0.05, y + 0.23, z + 0.05, color, 'plain'), box(x - 0.055, y + 0.22, z - 0.02, x - 0.02, y + 0.26, z + 0.02, color, 'plain'), box(x + 0.02, y + 0.22, z - 0.02, x + 0.055, y + 0.26, z + 0.02, color, 'plain'));
    }
    return out;
  },
  tanghulu() {
    const out = [box(0.08, 0, 0.36, 0.92, 0.1, 0.64, '#c99560', 'planks')];
    [['#e0343c', '#e0343c'], ['#f79a2e', '#f79a2e'], ['#a5d04a', '#a5d04a'], ['#e0343c', '#a5d04a']].forEach((colors, i) => {
      const x = 0.2 + i * 0.2;
      out.push(box(x - 0.008, 0.1, 0.492, x + 0.008, 0.92, 0.508, '#e2c58d', 'plain'));
      for (let k = 0; k < 5; k++) out.push(box(x - 0.06, 0.22 + k * 0.135, 0.44, x + 0.06, 0.34 + k * 0.135, 0.56, colors[k % 2], 'plain'));
    });
    return out;
  },
  'candy-canes'() {
    const out = [box(0.36, 0, 0.36, 0.64, 0.28, 0.64, '#dcebf2', 'plain'), box(0.355, 0.12, 0.355, 0.645, 0.18, 0.645, '#d9232e', 'plain')];
    for (const [x, z, way] of [[0.42, 0.44, -1], [0.56, 0.42, 1], [0.5, 0.56, 1]]) {
      for (let i = 0; i < 8; i++) out.push(box(x - 0.025, 0.28 + i * 0.065, z - 0.025, x + 0.025, 0.345 + i * 0.065, z + 0.025, i % 2 ? WHITE : '#d9232e', 'plain'));
      for (let i = 1; i < 4; i++) out.push(box(x + way * i * 0.05 - 0.025, 0.75, z - 0.025, x + way * i * 0.05 + 0.025, 0.8, z + 0.025, i % 2 ? '#d9232e' : WHITE, 'plain'));
      out.push(box(x + way * 0.15 - 0.025, 0.66, z - 0.025, x + way * 0.15 + 0.025, 0.75, z + 0.025, '#d9232e', 'plain'));
    }
    return out;
  },
  'ice-cream'() {
    const out = [box(0.06, 0.3, 0.34, 0.94, 0.35, 0.66, '#c99560', 'planks'), box(0.06, 0, 0.34, 0.11, 0.3, 0.66, '#c99560', 'planks'), box(0.89, 0, 0.34, 0.94, 0.3, 0.66, '#c99560', 'planks')];
    [['#a5e0cf'], ['#5a3220', '#fff3dc'], ['#f7a9c4']].forEach((scoops, i) => {
      const x = 0.24 + i * 0.26;
      out.push(box(x - 0.05, 0.14, 0.45, x + 0.05, 0.3, 0.55, '#d99e5b', 'plain'), box(x - 0.08, 0.35, 0.42, x + 0.08, 0.45, 0.58, '#d99e5b', 'plain'));
      scoops.forEach((color, k) => out.push(box(x - 0.1, 0.45 + k * 0.16, 0.4, x + 0.1, 0.61 + k * 0.16, 0.6, color, 'plain')));
    });
    return out;
  },
  parfaits() {
    return [[0.3, 0.62, '#6b3d26'], [0.68, 0.38, '#f28ca6']].flatMap(([x, z, color]) => [
      box(x - 0.11, 0, z - 0.11, x + 0.11, 0.03, z + 0.11, '#dcebf2', 'plain'),
      box(x - 0.03, 0.03, z - 0.03, x + 0.03, 0.12, z + 0.03, '#dcebf2', 'plain'),
      ...[color, '#fff3e6', color, '#fff3e6'].map((c, i) => box(x - 0.08 - i * 0.012, 0.12 + i * 0.11, z - 0.08 - i * 0.012, x + 0.08 + i * 0.012, 0.23 + i * 0.11, z + 0.08 + i * 0.012, c, 'plain')),
      box(x - 0.08, 0.56, z - 0.08, x + 0.08, 0.68, z + 0.08, color, 'plain'),
      box(x - 0.03, 0.68, z - 0.03, x + 0.03, 0.74, z + 0.03, '#d8242f', 'plain'),
    ]);
  },
  pudding() {
    return [...sweetPlate('#f1dda2'), box(0.22, 0.05, 0.22, 0.78, 0.06, 0.78, '#a85a1c', 'plain'), box(0.28, 0.06, 0.28, 0.72, 0.32, 0.72, '#f5cf6a', 'plain'), box(0.31, 0.32, 0.31, 0.69, 0.36, 0.69, '#a85a1c', 'plain'), box(0.42, 0.36, 0.42, 0.58, 0.44, 0.58, WHITE, 'plain'), box(0.47, 0.44, 0.47, 0.53, 0.5, 0.53, '#d8242f', 'plain')];
  },
  bingsu() {
    return [
      box(0.3, 0, 0.3, 0.7, 0.06, 0.7, '#b9d5e6', 'plain'),
      box(0.16, 0.06, 0.16, 0.84, 0.2, 0.84, '#b9d5e6', 'plain'),
      box(0.2, 0.2, 0.2, 0.8, 0.36, 0.8, '#ffffff', 'plain'),
      box(0.28, 0.36, 0.28, 0.72, 0.5, 0.72, '#ffffff', 'plain'),
      ...[0.3, 0.46, 0.62].flatMap((x) => [box(x, 0.24, 0.19, x + 0.09, 0.34, 0.2, '#e0393e', 'plain'), box(0.19, 0.24, x, 0.2, 0.34, x + 0.09, '#e0393e', 'plain')]),
      box(0.34, 0.5, 0.34, 0.66, 0.57, 0.66, '#6b2622', 'plain'),
      box(0.41, 0.57, 0.41, 0.59, 0.72, 0.59, '#b9d59a', 'plain'),
    ];
  },
  'chocolate-fountain'() {
    const out = [...sweetPlate('#f1dda2'), box(0.24, 0.05, 0.24, 0.76, 0.13, 0.76, STEEL, 'plain'), box(0.27, 0.13, 0.27, 0.73, 0.14, 0.73, '#5a3220', 'plain')];
    for (const [r, y0, y1] of [[0.18, 0.14, 0.36], [0.13, 0.36, 0.58], [0.08, 0.58, 0.76], [0.03, 0.76, 0.84]]) out.push(box(0.5 - r, y0, 0.5 - r, 0.5 + r, y1, 0.5 + r, r === 0.13 ? '#6b3d26' : '#5a3220', 'plain'));
    for (const [x, z, color] of [[0.16, 0.3, '#e0393e'], [0.3, 0.16, WHITE], [0.62, 0.14, '#e0393e'], [0.14, 0.62, WHITE]]) out.push(box(x - 0.045, 0.05, z - 0.045, x + 0.045, 0.13, z + 0.045, color, 'plain'));
    return out;
  },

  // The stock market's boxes, for their pictures (render/stock-model.js draws
  // them for real). A kiosk with prices glowing on a screen tilted up at you.
  'stock-terminal'() {
    const NAVY = '#2b3a55';
    return [
      box(0.12, 0, 0.14, 0.88, 0.06, 0.86, BLACK, 'plain'),
      box(0.2, 0.06, 0.26, 0.8, 0.56, 0.8, NAVY, 'plain'),
      box(0.14, 0.56, 0.28, 0.86, 0.98, 0.5, NAVY, 'plain'),
      box(0.18, 0.6, 0.27, 0.82, 0.94, 0.28, '#10202f', 'glow'),
      box(0.22, 0.86, 0.265, 0.6, 0.9, 0.27, '#4be38a', 'glow'),
      box(0.22, 0.78, 0.265, 0.74, 0.82, 0.27, '#ff6b6b', 'glow'),
      box(0.22, 0.7, 0.265, 0.5, 0.74, 0.27, '#4be38a', 'glow'),
      box(0.22, 0.63, 0.265, 0.66, 0.66, 0.27, '#ffd166', 'glow'),
      box(0.2, 0.3, 0.255, 0.8, 0.34, 0.26, '#e0b04c', 'plain'),
    ];
  },

  // A long dark board on the wall, the prices glowing along it.
  'stock-ticker'() {
    return [
      box(0, 0.3, 0.93, 1, 0.76, 1, BLACK, 'plain'),
      box(0, 0.34, 0.92, 1, 0.72, 0.93, '#10202f', 'glow'),
      box(0.06, 0.48, 0.915, 0.42, 0.58, 0.92, '#4be38a', 'glow'),
      box(0.56, 0.48, 0.915, 0.94, 0.58, 0.92, '#ff6b6b', 'glow'),
    ];
  },

  // A golden bull on a stone block, its head down and its horns out.
  'bull-statue'() {
    const GOLD = '#e0b04c';
    return [
      box(0.08, 0, 0.08, 0.92, 0.1, 0.92, '#8d8f98', 'plain'),
      box(0.3, 0.32, 0.26, 0.7, 0.66, 0.9, GOLD, 'plain'),
      box(0.27, 0.42, 0.2, 0.73, 0.74, 0.5, GOLD, 'plain'),
      box(0.36, 0.3, 0.02, 0.64, 0.58, 0.26, GOLD, 'plain'),
      box(0.2, 0.52, 0.1, 0.36, 0.58, 0.16, WHITE, 'plain'),
      box(0.64, 0.52, 0.1, 0.8, 0.58, 0.16, WHITE, 'plain'),
      box(0.18, 0.56, 0.1, 0.24, 0.68, 0.16, WHITE, 'plain'),
      box(0.76, 0.56, 0.1, 0.82, 0.68, 0.16, WHITE, 'plain'),
      ...[[0.3, 0.2], [0.58, 0.2], [0.3, 0.76], [0.58, 0.76]].map(([x, z]) => box(x, 0.1, z, x + 0.12, 0.34, z + 0.12, GOLD, 'plain')),
    ];
  },

  // A bronze bear on a stone block, up on its hind legs, one paw raised.
  'bear-statue'() {
    const BRONZE = '#8f5a34';
    return [
      box(0.08, 0, 0.08, 0.92, 0.1, 0.92, '#8d8f98', 'plain'),
      box(0.3, 0.1, 0.34, 0.46, 0.3, 0.66, BRONZE, 'plain'),
      box(0.54, 0.1, 0.34, 0.7, 0.3, 0.66, BRONZE, 'plain'),
      box(0.28, 0.28, 0.32, 0.72, 0.72, 0.7, BRONZE, 'plain'),
      box(0.34, 0.68, 0.28, 0.66, 0.94, 0.62, BRONZE, 'plain'),
      box(0.42, 0.72, 0.2, 0.58, 0.82, 0.3, '#c99a6b', 'plain'),
      box(0.32, 0.92, 0.4, 0.42, 1, 0.5, BRONZE, 'plain'),
      box(0.58, 0.92, 0.4, 0.68, 1, 0.5, BRONZE, 'plain'),
      box(0.14, 0.62, 0.42, 0.28, 0.92, 0.56, BRONZE, 'plain'),
      box(0.72, 0.42, 0.42, 0.86, 0.68, 0.56, BRONZE, 'plain'),
    ];
  },

  // The campfire's boxes, for its picture (render/campfire-model.js draws
  // it for real): a ring of stones, logs crossed over embers, and flames.
  campfire() {
    const out = [box(0.18, 0, 0.18, 0.82, 0.02, 0.82, '#3a3431', 'plain')];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = 0.5 + Math.cos(a) * 0.32;
      const z = 0.5 + Math.sin(a) * 0.32;
      out.push(box(x - 0.07, 0, z - 0.07, x + 0.07, 0.11, z + 0.07, '#9aa0a8', 'stone'));
    }
    out.push(
      box(0.26, 0.03, 0.46, 0.74, 0.11, 0.54, DARK_WOOD, 'wood-side'),
      box(0.46, 0.03, 0.26, 0.54, 0.11, 0.74, DARK_WOOD, 'wood-side'),
      box(0.36, 0.11, 0.36, 0.64, 0.4, 0.64, '#ff8a2a', 'glow'),
      box(0.42, 0.4, 0.42, 0.58, 0.66, 0.58, '#ffd166', 'glow'),
    );
    return out;
  },

  // The clocks' boxes, for their pictures (render/clock-model.js draws
  // them for real). A cuckoo clock on the wall: a wooden house, its roof,
  // a round face and a pendulum and weights hanging under it.
  'cuckoo-clock'() {
    return [
      box(0.29, 0.41, 0.84, 0.71, 0.83, 1, '#9a6238', 'planks'),
      box(0.26, 0.39, 0.8, 0.74, 0.43, 1, DARK_WOOD, 'planks'),
      box(0.27, 0.83, 0.79, 0.73, 0.9, 1, DARK_WOOD, 'planks'),
      box(0.37, 0.9, 0.79, 0.63, 0.97, 1, DARK_WOOD, 'planks'),
      box(0.39, 0.49, 0.83, 0.61, 0.71, 0.84, '#fbf6e6', 'plain'),
      box(0.49, 0.58, 0.825, 0.51, 0.69, 0.83, BLACK, 'plain'),
      box(0.49, 0.59, 0.825, 0.57, 0.61, 0.83, BLACK, 'plain'),
      box(0.495, 0.18, 0.855, 0.505, 0.41, 0.865, '#e0b04c', 'plain'),
      box(0.46, 0.13, 0.85, 0.54, 0.2, 0.87, '#e0b04c', 'plain'),
      box(0.36, 0.08, 0.92, 0.4, 0.2, 0.96, DARK_WOOD, 'planks'),
      box(0.6, 0.08, 0.92, 0.64, 0.2, 0.96, DARK_WOOD, 'planks'),
    ];
  },

  // A tower clock: a stone block, a band round its foot and top, and a lit
  // face with its hands on each side.
  'tower-clock'() {
    const out = [box(0.02, 0.02, 0.02, 0.98, 0.98, 0.98, '#eadcc0', 'plain'), box(0, 0, 0, 1, 0.07, 1, '#6c7a96', 'plain'), box(0, 0.93, 0, 1, 1, 1, '#6c7a96', 'plain')];
    for (const [x0, z0, x1, z1] of [[0.17, 0.005, 0.83, 0.02], [0.17, 0.98, 0.83, 1], [0, 0.17, 0.02, 0.83], [0.98, 0.17, 1, 0.83]]) {
      out.push(box(x0, 0.17, z0, x1, 0.83, z1, '#fff7dc', 'glow'));
    }
    out.push(box(0.49, 0.5, 0, 0.51, 0.78, 0.005, BLACK, 'plain'), box(0.49, 0.49, 0, 0.7, 0.51, 0.005, BLACK, 'plain'));
    return out;
  },

  // A table laid for tea: a white cloth with a pink skirt over one leg, and
  // on it a teapot (its spout to the right, facing whoever put it down), a
  // cup on a saucer at each side and a little plate of cookies in front.
  'tea-table'() {
    const PINK = '#f29bc4';
    const out = [
      box(0.3, 0, 0.3, 0.7, 0.06, 0.7, DARK_WOOD, 'planks'),
      box(0.42, 0.06, 0.42, 0.58, 0.52, 0.58, DARK_WOOD, 'planks'),
      box(0.1, 0.54, 0.1, 0.9, 0.7, 0.9, PINK, 'cloth'),
      box(0.06, 0.7, 0.06, 0.94, 0.78, 0.94, WHITE, 'cloth'),
      // The teapot, behind the middle.
      box(0.34, 0.78, 0.5, 0.58, 0.97, 0.74, WHITE, 'plain'),
      box(0.58, 0.83, 0.56, 0.67, 0.91, 0.63, WHITE, 'plain'),
      box(0.25, 0.83, 0.55, 0.3, 0.93, 0.69, WHITE, 'plain'),
      box(0.39, 0.97, 0.55, 0.53, 1.0, 0.69, PINK, 'plain'),
      box(0.43, 1.0, 0.59, 0.49, 1.04, 0.65, PINK, 'plain'),
      // A cup on a saucer at each side.
      box(0.12, 0.78, 0.18, 0.3, 0.8, 0.36, PINK, 'plain'),
      box(0.16, 0.8, 0.22, 0.26, 0.89, 0.32, WHITE, 'plain'),
      box(0.7, 0.78, 0.18, 0.88, 0.8, 0.36, PINK, 'plain'),
      box(0.74, 0.8, 0.22, 0.84, 0.89, 0.32, WHITE, 'plain'),
      // A plate of cookies in front.
      box(0.38, 0.78, 0.12, 0.62, 0.8, 0.36, PINK, 'plain'),
      box(0.41, 0.8, 0.16, 0.49, 0.84, 0.24, '#ffffff', 'cookie'),
      box(0.51, 0.8, 0.2, 0.59, 0.84, 0.28, '#ffffff', 'cookie'),
      box(0.46, 0.84, 0.18, 0.54, 0.88, 0.26, '#ffffff', 'cookie'),
    ];
    return out;
  },

  // A dish: a shallow plate with a rim, standing on the floor or down on a
  // table's top (ON_TABLES). The food set on it (shared/dish.js) is drawn on
  // the plate by the mesher (render/mesher.js dishFood).
  dish() {
    return [box(0.22, 0, 0.22, 0.78, 0.05, 0.78, '#f2f0e8', 'plain'), box(0.28, 0.05, 0.28, 0.72, 0.08, 0.72, '#fbfaf5', 'plain')];
  },

  // A bridge gate (shared/bridges.js): two wooden posts, a red beam across
  // their tops and the glowing mist between them — its picture in the toy
  // box; render/gate-model.js draws it as itself, taller than a cell.
  'bridge-gate'() {
    return [
      box(0.04, 0, 0.42, 0.16, 0.9, 0.58, WOOD, 'planks'),
      box(0.84, 0, 0.42, 0.96, 0.9, 0.58, WOOD, 'planks'),
      box(0, 0.86, 0.38, 1, 1, 0.62, '#e8453c', 'plain'),
      box(0.16, 0.02, 0.48, 0.84, 0.86, 0.52, '#9fe3ff', 'glow'),
    ];
  },

  // A sea bridge's arch (shared/sea-bridges.js): two stone towers, a beam
  // across their tops and a pennant on each — its picture as boxes;
  // render/gate-model.js draws it as itself, wider than its cell, astride
  // the bridge's planks.
  'sea-bridge'() {
    return [
      box(0, 0, 0.36, 0.18, 1, 0.64, '#a3a9b1', 'plain'),
      box(0.82, 0, 0.36, 1, 1, 0.64, '#a3a9b1', 'plain'),
      box(0, 0.8, 0.42, 1, 0.92, 0.58, WOOD, 'planks'),
      box(0.4, 0.92, 0.47, 0.6, 1, 0.53, '#f2c03a', 'plain'),
    ];
  },

  // A pet's bed (shared/pets.js): a round basket of woven bands with a soft
  // pink cushion in it and a little pillow at the back, for a pet to curl up
  // in at night.
  'pet-bed'() {
    const out = [];
    // The basket, a ring of little bands round and round, two courses high
    // and leaning out a little at the top.
    for (const [y0, y1, r] of [[0, 0.11, 0.34], [0.11, 0.22, 0.38]]) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const x = 0.5 + Math.cos(a) * r;
        const z = 0.5 + Math.sin(a) * r;
        out.push(box(x - 0.05, y0, z - 0.05, x + 0.05, y1, z + 0.05, i % 2 ? DARK_WOOD : WOOD, 'planks'));
      }
    }
    // The cushion, a soft round pad just under the basket's rim, and the
    // pillow at the back.
    out.push(box(0.18, 0.14, 0.18, 0.82, 0.26, 0.82, '#f7b6cf', 'cloth'));
    out.push(box(0.3, 0.26, 0.6, 0.7, 0.36, 0.78, '#ffe1ee', 'cloth'));
    return out;
  },

  // A tub of fish for a dragon: staves in a ring with two iron hoops, and
  // fish heaped in it, some with their tails in the air.
  'fish-tub'() {
    const out = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const x = 0.5 + Math.cos(a) * 0.42;
      const z = 0.5 + Math.sin(a) * 0.42;
      out.push(box(x - 0.05, 0, z - 0.05, x + 0.05, 0.5, z + 0.05, i % 3 ? WOOD : DARK_WOOD, 'planks'));
      for (const y of [0.1, 0.38]) out.push(box(x - 0.06, y, z - 0.06, x + 0.06, y + 0.05, z + 0.06, BLACK, 'plain'));
    }
    out.push(box(0.16, 0.06, 0.16, 0.84, 0.42, 0.84, '#4f7f9f', 'plain'));
    // Lying this way and that: [x, y, z, along x or z, colour].
    for (const [x, y, z, along, c] of [[0.34, 0.42, 0.36, 0, '#6f9fc4'], [0.64, 0.42, 0.42, 1, '#f08a4a'], [0.4, 0.42, 0.66, 0, '#c9d6e0'], [0.62, 0.42, 0.7, 0, '#6f9fc4'], [0.5, 0.53, 0.5, 1, '#c9d6e0'], [0.42, 0.55, 0.42, 0, '#f08a4a']]) {
      const at = (a0, b0, a1, b1, y0, y1, color) => out.push(along ? box(x + b0, y + y0, z + a0, x + b1, y + y1, z + a1, color, 'plain') : box(x + a0, y + y0, z + b0, x + a1, y + y1, z + b1, color, 'plain'));
      at(-0.15, -0.07, 0.11, 0.07, 0, 0.12, c);
      at(0.11, -0.05, 0.17, 0.05, 0.02, 0.1, c);
      at(-0.21, -0.025, -0.15, 0.025, 0.03, 0.09, c);
      at(-0.27, -0.02, -0.21, 0.02, 0, 0.13, c);
      at(0.09, -0.075, 0.12, 0.075, 0.06, 0.09, '#1c1d22');
    }
    return out;
  },

  // A hot tub (shared/seats.js): a round wooden barrel of steaming water in
  // a rim that glows, lighting the room at night. Soakers sit in the middle
  // of it, up to their shoulders in the water (the steam is drawn over them
  // in game.js, from where they are).
  'hot-tub'() {
    const out = [];
    // The barrel: staves in a ring, leaning out a little at the top, with two
    // dark bands round them, on a low plinth.
    for (const [y0, y1, r] of [[0.06, 0.4, 0.4], [0.4, 0.72, 0.43]]) {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const x = 0.5 + Math.cos(a) * r;
        const z = 0.5 + Math.sin(a) * r;
        out.push(box(x - 0.05, y0, z - 0.05, x + 0.05, y1, z + 0.05, i % 3 ? DARK_WOOD : WOOD, 'planks'));
      }
    }
    out.push(box(0.04, 0.14, 0.04, 0.96, 0.18, 0.96, '#6b4226', 'planks'), box(0.04, 0.56, 0.04, 0.96, 0.6, 0.96, '#6b4226', 'planks'));
    out.push(box(0.12, 0, 0.12, 0.88, 0.06, 0.88, '#6b4226', 'planks'));
    // The water, up to the rim, glowing softly in the dark.
    out.push(box(0.15, 0.1, 0.15, 0.85, 0.62, 0.85, '#9fe3ff', 'glow'));
    return out;
  },

  // An arcade machine, its screen glowing in the dark: a joystick and two
  // buttons under a screen showing the game it runs (shared/arcade.js), and
  // a lit marquee over it. This one runs Bop-a-Blob, with a blob on it.
  'arcade-blob'() {
    const out = [
      box(0.08, 0.02, 0.34, 0.92, 0.82, 1, '#8c5bd6', 'plain'),
      box(0.06, 0.02, 0.26, 0.94, 0.08, 0.34, DARK_WOOD, 'planks'),
      box(0.06, 0.1, 0.24, 0.94, 0.3, 0.34, BLACK, 'plain'),
      box(0.14, 0.36, 0.36, 0.86, 0.74, 0.44, BLACK, 'plain'),
      box(0.18, 0.4, 0.34, 0.82, 0.7, 0.36, '#8fe3ff', 'glow'),
      // The blob on the screen, with its cross eyes.
      box(0.36, 0.44, 0.335, 0.64, 0.66, 0.355, '#f2a0e0', 'glow'),
      box(0.42, 0.58, 0.325, 0.46, 0.62, 0.33, '#2c2f36', 'plain'),
      box(0.54, 0.58, 0.325, 0.58, 0.62, 0.33, '#2c2f36', 'plain'),
      box(0.44, 0.47, 0.325, 0.56, 0.51, 0.33, '#2c2f36', 'plain'),
      // The marquee, lit from the front, and the coin slot.
      box(0.04, 0.82, 0.4, 0.96, 0.94, 1, '#fcd535', 'plain'),
      box(0.06, 0.83, 0.36, 0.94, 0.93, 0.4, '#ffe066', 'glow'),
      box(0.46, 0.12, 0.3, 0.54, 0.15, 0.32, '#fcd535', 'plain'),
      // A joystick and two buttons on the panel.
      box(0.46, 0.3, 0.26, 0.54, 0.4, 0.32, '#2c2f36', 'plain'),
      box(0.41, 0.4, 0.24, 0.59, 0.47, 0.31, '#e8453c', 'plain'),
      box(0.22, 0.3, 0.27, 0.32, 0.35, 0.32, '#35a852', 'plain'),
      box(0.68, 0.3, 0.27, 0.78, 0.35, 0.32, '#3a73d8', 'plain'),
    ];
    return out;
  },

  // The same machine in teal, running Picture Pairs: two little cards on
  // its screen, one with a heart on it.
  'arcade-pairs'() {
    const out = [
      box(0.08, 0.02, 0.34, 0.92, 0.82, 1, '#2fc1b3', 'plain'),
      box(0.06, 0.02, 0.26, 0.94, 0.08, 0.34, DARK_WOOD, 'planks'),
      box(0.06, 0.1, 0.24, 0.94, 0.3, 0.34, BLACK, 'plain'),
      box(0.14, 0.36, 0.36, 0.86, 0.74, 0.44, BLACK, 'plain'),
      box(0.18, 0.4, 0.34, 0.82, 0.7, 0.36, '#fff3c4', 'glow'),
      box(0.26, 0.44, 0.335, 0.44, 0.66, 0.355, WHITE, 'plain'),
      box(0.31, 0.5, 0.325, 0.39, 0.58, 0.33, '#f47fb8', 'plain'),
      box(0.56, 0.44, 0.335, 0.74, 0.66, 0.355, WHITE, 'plain'),
      box(0.61, 0.5, 0.325, 0.69, 0.58, 0.33, '#fcd535', 'plain'),
      box(0.04, 0.82, 0.4, 0.96, 0.94, 1, '#f47fb8', 'plain'),
      box(0.06, 0.83, 0.36, 0.94, 0.93, 0.4, '#ffd1e6', 'glow'),
      box(0.46, 0.12, 0.3, 0.54, 0.15, 0.32, '#fcd535', 'plain'),
      box(0.46, 0.3, 0.26, 0.54, 0.4, 0.32, '#2c2f36', 'plain'),
      box(0.41, 0.4, 0.24, 0.59, 0.47, 0.31, '#f59331', 'plain'),
      box(0.22, 0.3, 0.27, 0.32, 0.35, 0.32, '#e8453c', 'plain'),
      box(0.68, 0.3, 0.27, 0.78, 0.35, 0.32, '#35a852', 'plain'),
    ];
    return out;
  },

  // A Catching Sticks machine (shared/sticks.js), all black as the real ones
  // are: a ring on the floor to stand in, and behind it a post with a lit
  // speaker, a red number and two buttons, which holds up half a ring more,
  // little lights along its inner side and ten sticks hanging from it.
  'arcade-sticks'() {
    const COAT = '#2b2c33';
    const FOAM = '#17181c';
    const out = [];
    const round = (r, a, y0, y1, w, color, tile) => {
      const [x, z] = [0.5 + Math.sin(a) * r, 0.5 + Math.cos(a) * r];
      out.push(box(x - w, y0, z - w, x + w, y1, z + w, color, tile));
    };
    for (let i = 0; i < 20; i++) round(0.43, (i / 20) * Math.PI * 2, 0, 0.05, 0.065, COAT);
    for (let i = -6; i <= 6; i++) round(0.43, (i / 6) * 1.57, 0.9, 0.98, 0.06, COAT);
    for (let i = -6; i <= 6; i++) round(0.368, (i / 6) * 1.5, 0.925, 0.955, 0.016, i % 2 ? '#35d6ff' : '#5a7bff', 'glow');
    for (const d of [-84, -66.5, -49, -31.5, -14, 14, 31.5, 49, 66.5, 84]) round(0.43, (d * Math.PI) / 180, 0.64, 0.9, 0.017, FOAM);
    out.push(
      box(0.44, 0, 0.86, 0.56, 0.98, 1, COAT, 'plain'),
      box(0.455, 0.74, 0.85, 0.545, 0.83, 0.86, '#8fb4ff', 'glow'),
      box(0.478, 0.763, 0.845, 0.522, 0.807, 0.85, '#f4e9ff', 'glow'),
      box(0.462, 0.65, 0.85, 0.538, 0.7, 0.86, '#ff2f3d', 'glow'),
      box(0.47, 0.54, 0.84, 0.53, 0.6, 0.86, '#ff5a52', 'glow'),
      box(0.47, 0.4, 0.84, 0.53, 0.46, 0.86, '#3fe07a', 'glow'),
      // The basket for the sticks, beside it.
      box(0.8, 0, 0.84, 0.94, 0.16, 0.98, '#3d3f48', 'plain'),
      box(0.83, 0.16, 0.87, 0.865, 0.27, 0.905, FOAM, 'plain'),
      box(0.875, 0.16, 0.91, 0.91, 0.24, 0.945, FOAM, 'plain'),
    );
    return out;
  },

  // A treasure chest (shared/treasure.js): a wooden box with gold bands
  // round it, a gold lock on the front with a keyhole, and its lid shut.
  'treasure-chest'() {
    return [...chestBody(), box(0.1, 0.46, 0.2, 0.9, 0.66, 0.84, '#8b4f22', 'planks'), ...chestBands(0.66), box(0.42, 0.3, 0.17, 0.58, 0.5, 0.2, GOLD, 'plain'), box(0.48, 0.34, 0.165, 0.52, 0.43, 0.17, BLACK, 'plain')];
  },

  // The chest opened: its lid thrown back, and gold coins heaped up inside
  // with a jewel or two among them, glowing.
  'treasure-chest-open'() {
    return [
      ...chestBody(),
      box(0.1, 0.46, 0.84, 0.9, 1.02, 0.94, '#8b4f22', 'planks'),
      box(0.18, 0.46, 0.83, 0.24, 1.02, 0.95, GOLD, 'plain'),
      box(0.76, 0.46, 0.83, 0.82, 1.02, 0.95, GOLD, 'plain'),
      box(0.14, 0.4, 0.24, 0.86, 0.5, 0.8, GOLD, 'glow'),
      box(0.28, 0.5, 0.36, 0.66, 0.56, 0.68, GOLD, 'glow'),
      box(0.36, 0.5, 0.4, 0.46, 0.6, 0.5, '#e8453c', 'glow'),
      box(0.56, 0.5, 0.52, 0.64, 0.58, 0.6, '#3fb6e8', 'glow'),
      box(0.42, 0.24, 0.17, 0.58, 0.4, 0.2, GOLD, 'plain'),
    ];
  },

  // The golden chest, the isle's special one (shared/treasure.js): the
  // same shape in gold, with a purple jewel on its lock. Drawn as a real
  // model (render/chest-model.js); these boxes only shape it.
  'gold-chest'() {
    return [box(0.12, 0, 0.22, 0.88, 0.46, 0.82, GOLD, 'plain'), box(0.1, 0.46, 0.2, 0.9, 0.66, 0.84, GOLD, 'plain'), ...chestBands(0.66), box(0.42, 0.3, 0.17, 0.58, 0.5, 0.2, '#8c5bd6', 'plain')];
  },

  'gold-chest-open'() {
    return [box(0.12, 0, 0.22, 0.88, 0.46, 0.82, GOLD, 'plain'), box(0.1, 0.46, 0.84, 0.9, 1.02, 0.94, GOLD, 'plain'), ...chestBands(0.46), box(0.14, 0.4, 0.24, 0.86, 0.5, 0.8, GOLD, 'glow'), box(0.3, 0.5, 0.36, 0.7, 0.62, 0.68, '#fff3b0', 'glow')];
  },

  // A gashapon, a capsule toy machine (shared/gashapon.js): a red stand
  // with a coin slot, a big silver handle to turn and a chute the capsule
  // rolls out of, under a glass globe full of capsules — each half
  // coloured, half white — pressed up against the glass all round.
  gashapon() {
    const RED = '#e8453c';
    const SHELLS = ['#f47fb8', '#62c4f5', '#fcd535', '#9bd44a', '#f59331', '#8c5bd6'];
    const out = [
      box(0.18, 0, 0.22, 0.82, 0.5, 0.82, RED, 'plain'),
      box(0.16, 0, 0.2, 0.84, 0.04, 0.84, DARK_WOOD, 'planks'),
      // The coin slot and the handle, sticking out to be turned.
      box(0.36, 0.22, 0.2, 0.64, 0.46, 0.22, STEEL, 'plain'),
      box(0.47, 0.38, 0.19, 0.53, 0.44, 0.2, BLACK, 'plain'),
      box(0.44, 0.24, 0.13, 0.56, 0.36, 0.2, STEEL, 'plain'),
      box(0.32, 0.27, 0.11, 0.68, 0.33, 0.15, WHITE, 'plain'),
      // The chute, with a capsule waiting in it.
      box(0.38, 0.05, 0.19, 0.62, 0.17, 0.22, BLACK, 'plain'),
      box(0.45, 0.06, 0.18, 0.55, 0.11, 0.2, '#fcd535', 'plain'),
      // The globe, rounded off at the top in steps, its silver rim and its
      // red cap with a knob.
      box(0.2, 0.5, 0.24, 0.8, 0.54, 0.8, STEEL, 'plain'),
      box(0.22, 0.54, 0.26, 0.78, 0.84, 0.78, '#cfeeff', 'plain'),
      box(0.27, 0.84, 0.31, 0.73, 0.92, 0.73, '#cfeeff', 'plain'),
      box(0.31, 0.92, 0.35, 0.69, 0.97, 0.69, RED, 'plain'),
      box(0.45, 0.97, 0.45, 0.55, 1.02, 0.55, '#fcd535', 'plain'),
    ];
    // The capsules against the glass, all round: each a coloured half on a
    // white one.
    const capsule = (x, y, z, across, c) => {
      const s = 0.13;
      const [x0, x1, z0, z1] = across ? [x, x + s, z, z + 0.02] : [x, x + 0.02, z, z + s];
      out.push(box(x0, y, z0, x1, y + s / 2, z1, WHITE, 'plain'));
      out.push(box(x0, y + s / 2, z0, x1, y + s, z1, c, 'plain'));
    };
    const rows = [[0.56, [0.25, 0.43, 0.61]], [0.7, [0.33, 0.52]]];
    let i = 0;
    for (const [y, xs] of rows) {
      for (const u of xs) {
        capsule(u, y, 0.245, true, SHELLS[i % SHELLS.length]);
        capsule(1 - u - 0.13, y, 0.765, true, SHELLS[(i + 2) % SHELLS.length]);
        capsule(0.205, y, u, false, SHELLS[(i + 4) % SHELLS.length]);
        capsule(0.775, y, 1 - u - 0.13, false, SHELLS[(i + 1) % SHELLS.length]);
        i++;
      }
    }
    return out;
  },

  // A broadcast station (shared/station.js): a TV camera on a tripod, its
  // lens to the front, its glass glowing blue with a glint, a viewfinder on its
  // side, a handle and a microphone on top and the red ON AIR light.
  'broadcast-station'() {
    const BODY = '#4a4f5a';
    const out = [
      // The camera, its lens and the hood round the glass.
      box(0.3, 0.62, 0.38, 0.7, 0.86, 0.84, BODY, 'plain'),
      box(0.36, 0.64, 0.2, 0.64, 0.84, 0.38, BLACK, 'plain'),
      box(0.33, 0.62, 0.14, 0.67, 0.86, 0.2, BLACK, 'plain'),
      box(0.35, 0.64, 0.135, 0.65, 0.84, 0.14, '#5b616c', 'plain'),
      box(0.4, 0.68, 0.13, 0.6, 0.8, 0.135, '#2f6fd6', 'glow'),
      box(0.42, 0.75, 0.125, 0.47, 0.78, 0.13, '#e6f3ff', 'glow'),
      box(0.3, 0.6, 0.84, 0.7, 0.88, 0.88, BLACK, 'plain'),
      // The viewfinder on its arm, its little screen glowing.
      box(0.7, 0.72, 0.46, 0.74, 0.76, 0.52, BLACK, 'plain'),
      box(0.74, 0.68, 0.4, 0.8, 0.84, 0.62, BLACK, 'plain'),
      box(0.8, 0.7, 0.42, 0.805, 0.82, 0.6, '#9fe3b8', 'glow'),
      // The handle on two posts, a microphone along it to the front, and
      // the ON AIR light.
      box(0.46, 0.86, 0.48, 0.54, 0.92, 0.52, BLACK, 'plain'),
      box(0.46, 0.86, 0.74, 0.54, 0.92, 0.78, BLACK, 'plain'),
      box(0.46, 0.92, 0.46, 0.54, 0.96, 0.8, BLACK, 'plain'),
      box(0.32, 0.88, 0.2, 0.38, 0.94, 0.56, '#9aa1ab', 'plain'),
      box(0.31, 0.87, 0.16, 0.39, 0.95, 0.22, '#3d4048', 'plain'),
      box(0.58, 0.86, 0.4, 0.66, 0.92, 0.46, '#ff3b30', 'glow'),
      // The tripod head and its column.
      box(0.4, 0.58, 0.46, 0.6, 0.62, 0.74, BLACK, 'plain'),
      box(0.47, 0.3, 0.57, 0.53, 0.58, 0.63, STEEL, 'plain'),
      box(0.44, 0.28, 0.54, 0.56, 0.34, 0.66, BLACK, 'plain'),
    ];
    // Three legs, each going out and down in steps from the column, with a foot.
    for (const [dx, dz] of [
      [-1, 0.6],
      [1, 0.6],
      [0, -1],
    ]) {
      for (let i = 0; i < 6; i++) {
        const t = (i + 1) / 6;
        const x = 0.5 + dx * t * 0.36 * (dz < 0 ? 0 : 1);
        const z = 0.6 + (dz < 0 ? -t * 0.36 : t * 0.24);
        const y = 0.3 - t * 0.3;
        out.push(box(x - 0.025, y, z - 0.025, x + 0.025, y + 0.07, z + 0.025, STEEL, 'plain'));
      }
    }
    return out;
  },

  // A school desk (shared/school.js): a little wooden desk on a steel frame
  // at the front, a book and a pencil on it, and its chair joined on behind,
  // to sit at facing the desk.
  'school-desk'() {
    const out = [
      box(0.06, 0.62, 0.04, 0.94, 0.68, 0.44, '#d9a066', 'planks'),
      box(0.1, 0.5, 0.08, 0.9, 0.53, 0.4, STEEL, 'plain'),
      // A book open on it, and a yellow pencil.
      box(0.2, 0.68, 0.14, 0.48, 0.7, 0.34, WHITE, 'plain'),
      box(0.32, 0.68, 0.14, 0.34, 0.705, 0.34, '#3a73d8', 'plain'),
      box(0.6, 0.68, 0.22, 0.82, 0.7, 0.25, '#fcd535', 'plain'),
      // The chair's seat and back, in red.
      box(0.2, 0.42, 0.5, 0.8, 0.48, 0.9, '#e8453c', 'plain'),
      box(0.2, 0.48, 0.88, 0.8, 0.92, 0.94, '#e8453c', 'plain'),
      // The frame joining them, along the bottom.
      box(0.1, 0, 0.2, 0.14, 0.04, 0.9, STEEL, 'plain'),
      box(0.86, 0, 0.2, 0.9, 0.04, 0.9, STEEL, 'plain'),
    ];
    // The desk's legs, and the chair's.
    for (const x of [0.1, 0.86]) out.push(box(x, 0.04, 0.22, x + 0.04, 0.62, 0.26, STEEL, 'plain'));
    for (const x of [0.24, 0.72]) for (const z of [0.54, 0.84]) out.push(box(x, 0.04, z, x + 0.04, 0.42, z + 0.04, STEEL, 'plain'));
    return out;
  },

  // A study desk to do homework at: a wooden top on a leg and a stack of
  // drawers, a shelf along its back with books on it, a desk lamp glowing
  // over an open notebook, a cup of pencils, and a chair on one leg pulled
  // up to it (shared/seats.js), the same height as the school desk's.
  'study-desk'() {
    const out = [
      box(0.04, 0.62, 0.02, 0.96, 0.67, 0.5, WOOD, 'planks'),
      // A leg at the left, and the drawers at the right with their knobs.
      box(0.06, 0, 0.04, 0.12, 0.62, 0.46, WOOD, 'planks'),
      box(0.62, 0, 0.04, 0.94, 0.62, 0.46, WOOD, 'planks'),
      // The shelf along its back, books standing on it.
      box(0.04, 0.67, 0.02, 0.08, 0.98, 0.12, DARK_WOOD, 'planks'),
      box(0.92, 0.67, 0.02, 0.96, 0.98, 0.12, DARK_WOOD, 'planks'),
      box(0.04, 0.84, 0.02, 0.96, 0.87, 0.14, DARK_WOOD, 'planks'),
      box(0.04, 0.98, 0.02, 0.96, 1, 0.14, DARK_WOOD, 'planks'),
      // An open notebook with a line of writing, and a pencil beside it.
      box(0.32, 0.67, 0.22, 0.6, 0.68, 0.4, WHITE, 'plain'),
      box(0.455, 0.67, 0.22, 0.465, 0.685, 0.4, '#3a73d8', 'plain'),
      box(0.36, 0.68, 0.26, 0.44, 0.685, 0.27, '#9aa3b0', 'plain'),
      box(0.36, 0.68, 0.3, 0.42, 0.685, 0.31, '#9aa3b0', 'plain'),
      box(0.5, 0.68, 0.26, 0.57, 0.685, 0.27, '#9aa3b0', 'plain'),
      box(0.63, 0.67, 0.34, 0.65, 0.69, 0.48, '#fcd535', 'plain'),
      // A cup of pencils at the right.
      box(0.8, 0.67, 0.22, 0.88, 0.77, 0.3, '#2fc1b3', 'plain'),
      box(0.82, 0.77, 0.24, 0.83, 0.84, 0.25, '#e8453c', 'plain'),
      box(0.845, 0.77, 0.26, 0.855, 0.82, 0.27, '#fcd535', 'plain'),
      box(0.86, 0.77, 0.23, 0.87, 0.83, 0.24, '#35a852', 'plain'),
      // The desk lamp at the left: a base, an arm and its glowing shade.
      box(0.12, 0.67, 0.18, 0.24, 0.69, 0.3, '#3a73d8', 'plain'),
      box(0.17, 0.69, 0.23, 0.19, 0.92, 0.25, '#3a73d8', 'plain'),
      box(0.17, 0.9, 0.25, 0.3, 0.92, 0.27, '#3a73d8', 'plain'),
      box(0.24, 0.82, 0.2, 0.36, 0.9, 0.32, '#fcd535', 'plain'),
      box(0.25, 0.8, 0.21, 0.35, 0.82, 0.31, '#fff3b0', 'glow'),
      // The chair: a cushioned seat and back on one leg and a round foot.
      box(0.25, 0.42, 0.52, 0.75, 0.48, 0.9, '#5b8fd9', 'cloth'),
      box(0.25, 0.48, 0.88, 0.75, 0.9, 0.94, '#5b8fd9', 'cloth'),
      box(0.47, 0.04, 0.68, 0.53, 0.42, 0.74, STEEL, 'plain'),
      box(0.3, 0, 0.53, 0.7, 0.04, 0.89, STEEL, 'plain'),
    ];
    // The drawers' fronts and knobs, on the chair's side, to open sitting down.
    for (const y of [0.04, 0.24, 0.44]) {
      out.push(box(0.64, y, 0.46, 0.92, y + 0.16, 0.465, DARK_WOOD, 'planks'));
      out.push(box(0.75, y + 0.07, 0.465, 0.81, y + 0.1, 0.475, '#e0b04c', 'plain'));
    }
    // Books on the shelf, leaning a little apart.
    for (let i = 0; i < 7; i++) {
      const x = 0.1 + i * 0.07 + (i > 3 ? 0.2 : 0);
      out.push(box(x, 0.87, 0.03, x + 0.055, 0.95 + (i % 3) * 0.01, 0.13, BOOKS[i], 'plain'));
    }
    return out;
  },

  // A chalkboard (shared/school.js), hung on the wall behind it: green
  // board in a wooden frame with a tray along the bottom, a few lines of
  // chalk writing on it, a stick of chalk and a duster in the tray. Side by
  // side they join into one long board, framed only at its two ends.
  chalkboard(same) {
    const l = same(-1, 0);
    const r = same(1, 0);
    const x0 = l ? 0 : 0.04;
    const x1 = r ? 1 : 0.96;
    const CHALK = '#f4f1e6';
    const out = [
      box(x0, 0.14, 0.95, x1, 0.96, 1, DARK_WOOD, 'planks'),
      box(l ? 0 : 0.1, 0.2, 0.93, r ? 1 : 0.9, 0.9, 0.95, '#2f5d46', 'plain'),
      // The tray along the bottom.
      box(x0, 0.12, 0.86, x1, 0.16, 0.95, DARK_WOOD, 'planks'),
      // The writing: three lines of chalk, each a few words.
      box(l ? 0.06 : 0.18, 0.74, 0.925, 0.46, 0.76, 0.93, CHALK, 'plain'),
      box(0.54, 0.74, 0.925, r ? 0.9 : 0.8, 0.76, 0.93, CHALK, 'plain'),
      box(l ? 0.1 : 0.18, 0.56, 0.925, 0.62, 0.58, 0.93, CHALK, 'plain'),
      box(l ? 0.04 : 0.18, 0.38, 0.925, 0.34, 0.4, 0.93, CHALK, 'plain'),
      box(0.42, 0.38, 0.925, r ? 0.94 : 0.7, 0.4, 0.93, CHALK, 'plain'),
    ];
    // A stick of chalk and the duster in the tray, at the right-hand end.
    if (!r) out.push(box(0.56, 0.16, 0.88, 0.66, 0.18, 0.9, CHALK, 'plain'), box(0.72, 0.16, 0.87, 0.88, 0.22, 0.93, '#8b5a3c', 'cloth'), box(0.72, 0.22, 0.87, 0.88, 0.23, 0.93, '#f29bc4', 'cloth'));
    return out;
  },

  // A drawing board (shared/drawing.js): a whiteboard in a steel frame
  // between two posts on feet, a tray along its bottom with three markers in
  // it, and a crossbar low down. The picture drawn on it is laid over the
  // white at PICTURE_AT (render/drawings.js).
  'drawing-board'() {
    return [
      box(0.04, 0, 0.47, 0.09, 1.28, 0.53, STEEL, 'plain'),
      box(0.91, 0, 0.47, 0.96, 1.28, 0.53, STEEL, 'plain'),
      box(0.02, 0, 0.26, 0.11, 0.04, 0.74, BLACK, 'plain'),
      box(0.89, 0, 0.26, 0.98, 0.04, 0.74, BLACK, 'plain'),
      box(0.09, 0.14, 0.48, 0.91, 0.18, 0.52, STEEL, 'plain'),
      // The board in its frame, white in front.
      box(0.08, 0.54, 0.48, 0.92, 1.22, 0.53, STEEL, 'plain'),
      box(0.1, 0.58, 0.47, 0.9, 1.18, 0.48, WHITE, 'plain'),
      // The tray and its markers.
      box(0.1, 0.5, 0.4, 0.9, 0.54, 0.48, STEEL, 'plain'),
      box(0.2, 0.54, 0.42, 0.34, 0.57, 0.45, '#e8453c', 'plain'),
      box(0.4, 0.54, 0.42, 0.54, 0.57, 0.45, '#3a73d8', 'plain'),
      box(0.6, 0.54, 0.42, 0.74, 0.57, 0.45, '#35a852', 'plain'),
    ];
  },

  // A robot kit (shared/robokit.js): a yellow box of parts at the back, its
  // white trays sorted full of beams, wheels, motors and sensors, its lid
  // leaning on the wall behind, and a little white play mat with a black
  // line on it in front, where the robot built stands (render/robokits.js).
  'robot-kit'() {
    const YELLOW = '#ffcf1f';
    const out = [
      box(0.04, 0, 0.04, 0.96, 0.012, 0.6, WHITE, 'plain'),
      box(0.1, 0.012, 0.47, 0.9, 0.016, 0.5, BLACK, 'plain'),
      box(0.1, 0.012, 0.1, 0.13, 0.016, 0.5, BLACK, 'plain'),
      box(0.87, 0.012, 0.1, 0.9, 0.016, 0.5, BLACK, 'plain'),
      box(0.1, 0.012, 0.1, 0.9, 0.016, 0.13, BLACK, 'plain'),
      box(0.06, 0, 0.64, 0.94, 0.22, 0.9, YELLOW, 'plain'),
      box(0.08, 0.22, 0.66, 0.92, 0.23, 0.88, WHITE, 'plain'),
      // The lid, leaning back.
      box(0.06, 0.22, 0.9, 0.94, 0.56, 0.95, YELLOW, 'plain'),
      box(0.12, 0.26, 0.895, 0.88, 0.52, 0.9, '#f0b800', 'plain'),
    ];
    // The trays' walls, and what is sorted into them.
    for (const x of [0.36, 0.64]) out.push(box(x - 0.008, 0.23, 0.66, x + 0.008, 0.26, 0.88, WHITE, 'plain'));
    out.push(box(0.08, 0.23, 0.765, 0.92, 0.26, 0.775, WHITE, 'plain'));
    const bit = (x, z, w, d, h, color) => out.push(box(x, 0.23, z, x + w, 0.23 + h, z + d, color, 'plain'));
    for (let k = 0; k < 4; k++) bit(0.11 + k * 0.06, 0.675, 0.045, 0.08, 0.025, '#2f9fe8');
    for (let k = 0; k < 3; k++) bit(0.4 + k * 0.075, 0.68, 0.06, 0.06, 0.05, '#26282c');
    for (let k = 0; k < 2; k++) bit(0.68 + k * 0.11, 0.675, 0.08, 0.08, 0.06, '#f6f6f2');
    for (let k = 0; k < 3; k++) bit(0.11 + k * 0.08, 0.79, 0.06, 0.06, 0.04, '#202328');
    bit(0.4, 0.79, 0.2, 0.08, 0.03, '#a9b0b9');
    bit(0.68, 0.79, 0.2, 0.08, 0.04, '#ff8a1f');
    return out;
  },

  // A Go board (shared/go.js): a thick block of golden wood on four short
  // feet, its top ruled into a nine-by-nine grid with the star points
  // marked. A game's own lines and stones are drawn over it
  // (render/go-boards.js).
  'go-board'() {
    const KAYA = '#e2b866';
    const out = [
      box(0.06, 0.2, 0.06, 0.94, 0.46, 0.94, KAYA, 'planks'),
      ...[0.14, 0.86].flatMap((x) => [0.14, 0.86].map((z) => box(x - 0.06, 0, z - 0.06, x + 0.06, 0.2, z + 0.06, DARK_WOOD, 'planks'))),
    ];
    for (let k = 0; k < 9; k++) {
      const at = 0.14 + k * 0.09;
      out.push(box(at - 0.004, 0.46, 0.14, at + 0.004, 0.462, 0.86, BLACK, 'plain'));
      out.push(box(0.14, 0.46, at - 0.004, 0.86, 0.462, at + 0.004, BLACK, 'plain'));
    }
    for (const [a, b] of [[2, 2], [2, 6], [6, 2], [6, 6], [4, 4]]) out.push(box(0.13 + a * 0.09, 0.46, 0.13 + b * 0.09, 0.15 + a * 0.09, 0.463, 0.15 + b * 0.09, BLACK, 'plain'));
    return out;
  },

  // An upright piano (shared/piano.js): a tall cabinet of dark polished
  // wood, its keys sticking out in front between two cheeks, the music on
  // its stand, two legs at the front and three gold pedals.
  piano() {
    const CASE = '#3b2a24';
    const out = [
      box(0.04, 0.02, 0.56, 0.96, 0.96, 0.98, CASE, 'planks'),
      box(0.02, 0.96, 0.52, 0.98, 1.01, 1, CASE, 'planks'),
      box(0.04, 0, 0.54, 0.96, 0.06, 0.98, '#2a1d18', 'planks'),
      // The keybed and the cheeks either side, the fallboard behind the
      // keys and the music on its stand.
      box(0.04, 0.44, 0.28, 0.96, 0.52, 0.56, CASE, 'planks'),
      box(0.04, 0.52, 0.26, 0.1, 0.62, 0.56, CASE, 'planks'),
      box(0.9, 0.52, 0.26, 0.96, 0.62, 0.56, CASE, 'planks'),
      box(0.1, 0.52, 0.5, 0.9, 0.64, 0.56, CASE, 'planks'),
      box(0.2, 0.64, 0.53, 0.8, 0.68, 0.56, '#2a1d18', 'planks'),
      box(0.3, 0.68, 0.54, 0.7, 0.86, 0.555, WHITE, 'plain'),
      // Two legs to the front and the pedals.
      box(0.06, 0, 0.3, 0.12, 0.44, 0.36, CASE, 'planks'),
      box(0.88, 0, 0.3, 0.94, 0.44, 0.36, CASE, 'planks'),
      ...[0.4, 0.48, 0.56].map((x) => box(x, 0.06, 0.48, x + 0.04, 0.09, 0.56, '#f5c542', 'plain')),
    ];
    out.push(...pianoKeys(0.1, 0.9, 0.52, 0.29, 0.5));
    return out;
  },

  // A grand piano (shared/piano.js), shiny black: its keys at the front,
  // and behind them the body, straight on the left and curving in towards
  // its tail on the right, on three legs, its lid propped open up to the
  // right with the music on its stand.
  'grand-piano'() {
    const CASE = '#23252b';
    const out = [];
    // The body, a step narrower towards the tail on the curved side, with
    // the gold frame and strings showing inside it.
    const steps = [
      [0.22, 0.46, 0.04],
      [0.46, 0.62, 0.1],
      [0.62, 0.76, 0.2],
      [0.76, 0.88, 0.34],
      [0.88, 0.98, 0.5],
    ];
    for (const [z0, z1, x0] of steps) {
      out.push(box(x0, 0.42, z0, 0.96, 0.62, z1, CASE, 'plain'));
      out.push(box(x0 + 0.04, 0.62, Math.max(0.3, z0), 0.92, 0.625, z1 - 0.03, '#d9a441', 'plain'));
    }
    // Three legs and the pedal lyre between the front two.
    out.push(box(0.06, 0, 0.26, 0.12, 0.42, 0.32, CASE, 'plain'));
    out.push(box(0.88, 0, 0.26, 0.94, 0.42, 0.32, CASE, 'plain'));
    out.push(box(0.66, 0, 0.86, 0.72, 0.42, 0.92, CASE, 'plain'));
    out.push(box(0.46, 0.04, 0.3, 0.54, 0.42, 0.34, CASE, 'plain'));
    out.push(...[0.43, 0.48, 0.53].map((x) => box(x, 0.04, 0.26, x + 0.04, 0.07, 0.3, '#f5c542', 'plain')));
    // The keys, in their slot at the front, between cheeks: as high as an
    // upright's, so the same hands play both.
    out.push(box(0.04, 0.42, 0.04, 0.96, 0.52, 0.22, CASE, 'plain'));
    out.push(box(0.04, 0.52, 0.04, 0.08, 0.6, 0.24, CASE, 'plain'));
    out.push(box(0.92, 0.52, 0.04, 0.96, 0.6, 0.24, CASE, 'plain'));
    out.push(...pianoKeys(0.08, 0.92, 0.52, 0.05, 0.22));
    // The music stand, with the music on it.
    out.push(box(0.2, 0.62, 0.25, 0.8, 0.76, 0.28, CASE, 'plain'));
    out.push(box(0.3, 0.65, 0.245, 0.7, 0.8, 0.25, WHITE, 'plain'));
    // The lid, hinged along the straight side and propped up on a stick,
    // rising in steps towards the curved side.
    for (let i = 0; i < 11; i++) {
      const x1 = 0.96 - i * 0.06;
      out.push(box(x1 - 0.065, 0.64 + i * 0.04, 0.32, x1, 0.665 + i * 0.04, 0.96, CASE, 'plain'));
    }
    out.push(box(0.43, 0.62, 0.6, 0.45, 0.98, 0.62, '#1a1b20', 'plain'));
    return out;
  },

  // The Monster Gashapon's boxes, for its picture: the gashapon's, in a
  // purple cabinet and cap with a slime-green band (render/gashapon-model.js
  // draws it for real).
  'monster-gashapon'() {
    const COLOURS = { '#e8453c': '#5b2a86', '#fcd535': '#8ee05a' };
    return MODELS.gashapon().map((b) => (COLOURS[b[6]] ? [...b.slice(0, 6), COLOURS[b[6]], b[7]] : b));
  },

  // A scarecrow on its pole, taller than its cell like a grown-up: a red
  // shirt with a blue patch, its arms out along a crossbar with straw for
  // hands, straw poking out under it, a smiling pumpkin for a head and a
  // straw hat with a red band.
  scarecrow() {
    const RED = '#e8453c';
    const STRAW = '#f2cf62';
    return [
      box(0.46, 0, 0.46, 0.54, 1.02, 0.54, DARK_WOOD, 'planks'),
      box(0.04, 0.86, 0.47, 0.96, 0.92, 0.53, WOOD, 'planks'),
      box(0.3, 0.56, 0.36, 0.7, 0.98, 0.64, RED, 'cloth'),
      box(0.12, 0.82, 0.39, 0.3, 0.96, 0.61, RED, 'cloth'),
      box(0.7, 0.82, 0.39, 0.88, 0.96, 0.61, RED, 'cloth'),
      box(0.4, 0.68, 0.35, 0.5, 0.78, 0.36, '#3a73d8', 'cloth'),
      box(0.02, 0.8, 0.42, 0.12, 0.94, 0.58, STRAW, 'hay-side'),
      box(0.88, 0.8, 0.42, 0.98, 0.94, 0.58, STRAW, 'hay-side'),
      box(0.33, 0.48, 0.38, 0.67, 0.56, 0.62, STRAW, 'hay-side'),
      box(0.32, 0.98, 0.34, 0.68, 1.28, 0.66, '#ffffff', 'pumpkin-skin'),
      box(0.39, 1.14, 0.33, 0.46, 1.21, 0.34, BLACK, 'plain'),
      box(0.54, 1.14, 0.33, 0.61, 1.21, 0.34, BLACK, 'plain'),
      box(0.41, 1.05, 0.33, 0.59, 1.08, 0.34, BLACK, 'plain'),
      box(0.22, 1.28, 0.24, 0.78, 1.32, 0.76, STRAW, 'hay-top'),
      box(0.35, 1.32, 0.37, 0.65, 1.46, 0.63, STRAW, 'hay-top'),
      box(0.345, 1.32, 0.365, 0.655, 1.36, 0.635, RED, 'plain'),
    ];
  },

  // A wooden fence post, with two rails out to each fence beside it.
  fence(same) {
    const out = [box(0.4, 0, 0.4, 0.6, 0.94, 0.6, WOOD, 'planks'), box(0.37, 0.94, 0.37, 0.63, 1, 0.63, DARK_WOOD, 'planks')];
    for (const y of [0.3, 0.66]) {
      if (same(-1, 0)) out.push(box(0, y, 0.44, 0.4, y + 0.13, 0.56, WOOD, 'planks'));
      if (same(1, 0)) out.push(box(0.6, y, 0.44, 1, y + 0.13, 0.56, WOOD, 'planks'));
      if (same(0, -1)) out.push(box(0.44, y, 0, 0.56, y + 0.13, 0.4, WOOD, 'planks'));
      if (same(0, 1)) out.push(box(0.44, y, 0.6, 0.56, y + 0.13, 1, WOOD, 'planks'));
    }
    return out;
  },

  // A door (blocks.js DOORS): a frame round the cell with a panel in it,
  // hinged at the frame's x = 0 post, so bopping it swings the panel out to
  // lie along the wall beside it — the same door, the other way round, drawn
  // by the same model with `open` instead. Three woods: oak, walnut, blue.
  // The `same` callback also says whether the cell above (dy 1) or below
  // (dy -1) holds a door of the same kind, so two stacked one above the other
  // draw as one tall door: no lintel between them and no handle up top.
  door(open = false, frame = WOOD, panel = '#c98a52', same = () => false) {
    const up = same(0, 0, 1);
    const down = same(0, 0, -1);
    // With a door above, this half has no lintel: the panel runs on up into
    // it, and the door above keeps the head of the whole tall door.
    const out = [box(0, 0, 0.42, 0.08, 1, 0.58, frame, 'planks'), box(0.92, 0, 0.42, 1, 1, 0.58, frame, 'planks')];
    if (!up) out.push(box(0.08, 0.9, 0.42, 0.92, 1, 0.58, frame, 'planks'));
    if (open) {
      // The panel swung round the hinge post, out of the gap and along the
      // side of it, standing open into the room behind.
      out.push(box(0.02, 0, 0.5, 0.1, up ? 1 : 0.9, 1.34, panel, 'planks'));
      if (!down) out.push(box(0.78, 0.42, 0.44, 0.84, 0.48, 0.5, '#f5c542', 'plain'));
      return out;
    }
    out.push(box(0.08, 0, 0.44, 0.92, up ? 1 : 0.9, 0.56, panel, 'planks'));
    // A little golden handle on the panel's face, at hand height: only the
    // bottom half of a tall door has one.
    if (!down) out.push(box(0.8, 0.42, 0.4, 0.86, 0.48, 0.44, '#f5c542', 'plain'));
    return out;
  },
};

// The doors of each colour (blocks.js DOORS), shut and open: the same model,
// the panel in the gap or swung round the hinge out of it. The frame is a
// darker wood than the panel, so the door shows up in a wall of planks too.
for (const [key, panel, frame] of [
  ['oak', '#c98a52', DARK_WOOD],
  ['walnut', '#8b5a3c', '#5c3a24'],
  ['blue', '#5b8fd9', '#3a5fa8'],
]) {
  MODELS[`door-${key}`] = (same) => MODELS.door(false, frame, panel, same);
  MODELS[`door-${key}-open`] = (same) => MODELS.door(true, frame, panel, same);
}

// The dreamcatchers' boxes, for a picture of one where nothing can draw the thing
// itself (render/dream-model.js): a hoop in its colour, the web in it, and
// feathers hanging under it.
for (const id of DREAMCATCHERS) {
  const { key, color } = BLOCKS[id];
  MODELS[key] = () => {
    const out = [box(0.49, 0.9, 0.95, 0.51, 1, 0.97, color, 'plain'), box(0.3, 0.655, 0.955, 0.7, 0.665, 0.96, WHITE, 'plain'), box(0.495, 0.45, 0.955, 0.505, 0.87, 0.96, WHITE, 'plain')];
    for (let i = 0; i < 12; i++) {
      const [x, y] = [0.5 + Math.cos((i / 6) * Math.PI) * 0.22, 0.66 + Math.sin((i / 6) * Math.PI) * 0.22];
      out.push(box(x - 0.05, y - 0.05, 0.94, x + 0.05, y + 0.05, 0.98, color, 'plain'));
    }
    for (const [x, y] of [[0.32, 0.16], [0.5, 0.04], [0.68, 0.16]]) out.push(box(x - 0.005, y + 0.24, 0.955, x + 0.005, 0.5, 0.965, WHITE, 'plain'), box(x - 0.04, y, 0.95, x + 0.04, y + 0.26, 0.97, color, 'plain'));
    return out;
  };
}

// The boxes of the real food and kitchen things, for a picture of one where
// nothing can draw the thing itself (render/food): the colour of its plate, or
// null for one with none, and lumps on it, each [x, z, how wide, how deep, from
// how high, to how high, colour] from the middle of the cell.
const FOOD_BOXES = {
  apples: ['#a8703f', [-0.14, -0.1, 0.22, 0.22, 0.05, 0.25, '#b3202a'], [0.13, -0.1, 0.22, 0.22, 0.05, 0.25, '#c43a2c'], [0, 0.14, 0.22, 0.22, 0.05, 0.25, '#a91a26'], [0, 0, 0.21, 0.21, 0.24, 0.42, '#bd2a2c']],
  bananas: [null, [0, 0.1, 0.62, 0.12, 0.02, 0.2, '#e6b92a'], [0, -0.03, 0.62, 0.12, 0, 0.17, '#f2c833'], [0, -0.16, 0.56, 0.12, 0, 0.14, '#f6d34e'], [0.32, 0, 0.08, 0.2, 0.1, 0.3, '#6e5a24']],
  oranges: ['#8fa3a6', [0.13, 0.11, 0.21, 0.21, 0.05, 0.25, '#ee8420'], [-0.11, 0.13, 0.21, 0.21, 0.05, 0.25, '#e87a18'], [0.15, -0.13, 0.21, 0.12, 0.05, 0.24, '#f8c06a'], [-0.17, -0.1, 0.21, 0.12, 0.05, 0.22, '#f8c06a'], [0, 0.06, 0.2, 0.2, 0.24, 0.42, '#f08c28']],
  grapes: ['#cfc9bc', [-0.12, 0, 0.36, 0.3, 0.05, 0.17, '#5e3678'], [0.2, 0, 0.3, 0.28, 0.05, 0.16, '#9dbb58'], [-0.08, 0, 0.2, 0.16, 0.17, 0.22, '#6b3f86']],
  strawberries: ['#e9e6de', [-0.1, -0.08, 0.16, 0.16, 0.05, 0.18, '#d8283a'], [0.1, -0.06, 0.16, 0.16, 0.05, 0.18, '#c81f30'], [0, 0.12, 0.16, 0.16, 0.05, 0.18, '#e0384a'], [0, 0, 0.15, 0.15, 0.18, 0.28, '#d8283a']],
  'watermelon-slices': ['#c99a62', [-0.18, 0, 0.3, 0.1, 0.05, 0.3, '#e4434f'], [0.16, 0.12, 0.3, 0.1, 0.05, 0.32, '#e4434f'], [0.14, -0.16, 0.3, 0.1, 0.05, 0.28, '#ea5a62'], [-0.18, 0, 0.32, 0.12, 0.03, 0.08, '#2f6b34']],
  pineapple: ['#c99a62', [0.02, 0.1, 0.26, 0.26, 0.05, 0.4, '#c98f2c'], [0.02, 0.1, 0.16, 0.16, 0.4, 0.66, '#4f7d3a'], [-0.2, -0.18, 0.2, 0.2, 0.05, 0.1, '#f2d34f'], [0.18, -0.2, 0.2, 0.2, 0.05, 0.1, '#f6dc6a']],
  peaches: ['#d6e2e6', [-0.12, -0.1, 0.2, 0.2, 0.05, 0.23, '#f0a074'], [0.13, -0.08, 0.2, 0.2, 0.05, 0.23, '#e98a66'], [0, 0.13, 0.2, 0.2, 0.05, 0.23, '#f3b07c']],
  cherries: ['#e9e6de', [-0.09, -0.07, 0.14, 0.14, 0.05, 0.17, '#a3132b'], [0.09, -0.05, 0.14, 0.14, 0.05, 0.17, '#8e0f24'], [0, 0.1, 0.14, 0.14, 0.05, 0.17, '#b01c34'], [0, 0, 0.13, 0.13, 0.17, 0.26, '#a3132b']],
  lemons: ['#d6d9dc', [-0.12, -0.08, 0.22, 0.16, 0.05, 0.2, '#f3d430'], [0.13, -0.06, 0.22, 0.16, 0.05, 0.2, '#f6dc46'], [0, 0.13, 0.22, 0.16, 0.05, 0.2, '#ecc922'], [0, 0, 0.2, 0.15, 0.2, 0.32, '#f3d430']],
  kiwis: ['#4b5257', [0.12, 0.13, 0.2, 0.17, 0.05, 0.2, '#7a5a34'], [-0.12, 0.14, 0.2, 0.17, 0.05, 0.2, '#7a5a34'], [0.19, -0.07, 0.17, 0.1, 0.05, 0.2, '#86b93a'], [-0.19, -0.05, 0.17, 0.1, 0.05, 0.2, '#86b93a'], [0, -0.2, 0.26, 0.15, 0.05, 0.08, '#93c446']],
  blueberries: ['#e9e6de', [0, 0, 0.4, 0.4, 0.05, 0.2, '#3f4d86'], [0, 0, 0.28, 0.28, 0.2, 0.26, '#4a5a99'], [0.05, 0.05, 0.12, 0.06, 0.26, 0.3, '#4f8a3a']],
  mangoes: ['#d2ccc0', [0.02, 0.14, 0.32, 0.2, 0.05, 0.19, '#f2a531'], [-0.18, -0.08, 0.2, 0.24, 0.05, 0.15, '#f7b53c'], [0.18, -0.1, 0.2, 0.24, 0.05, 0.15, '#f7b53c']],
  'dragon-fruit': ['#2f3337', [0.02, 0.15, 0.28, 0.22, 0.05, 0.27, '#d6337a'], [-0.17, -0.08, 0.2, 0.14, 0.05, 0.24, '#f3f0ec'], [0.17, -0.1, 0.2, 0.14, 0.05, 0.24, '#f3f0ec']],

  carrots: [null, [0.22, -0.08, 0.42, 0.08, 0, 0.08, '#ea7a24'], [0.22, 0.02, 0.42, 0.08, 0, 0.08, '#e0701c'], [0.22, 0.12, 0.42, 0.08, 0, 0.08, '#ea7a24'], [0.2, 0.02, 0.38, 0.14, 0.08, 0.16, '#f08a34'], [-0.26, 0.02, 0.44, 0.26, 0.02, 0.2, '#4b7f34']],
  tomatoes: ['#cfd6d2', [0, 0.06, 0.5, 0.14, 0.06, 0.2, '#d8362a'], [-0.14, 0.2, 0.15, 0.14, 0.06, 0.2, '#e0483a'], [0.16, -0.16, 0.18, 0.16, 0.05, 0.1, '#e8604e'], [0, 0.06, 0.52, 0.03, 0.2, 0.23, '#4f7f35']],
  broccoli: ['#a8794a', [-0.03, 0.09, 0.12, 0.12, 0.05, 0.17, '#93ab5c'], [-0.03, 0.09, 0.36, 0.32, 0.15, 0.33, '#3f6a2a'], [0.27, -0.12, 0.16, 0.14, 0.05, 0.17, '#48752f'], [-0.25, -0.2, 0.16, 0.14, 0.05, 0.17, '#48752f']],
  'corn-cobs': ['#9c6d42', [0.02, -0.19, 0.42, 0.1, 0.05, 0.15, '#efc33c'], [0.02, 0, 0.42, 0.11, 0.05, 0.16, '#e9b92e'], [0.02, 0.18, 0.42, 0.11, 0.05, 0.16, '#efc33c'], [-0.2, 0.09, 0.2, 0.3, 0.04, 0.2, '#8fae52']],
  potatoes: ['#a8713a', [-0.16, -0.08, 0.24, 0.18, 0.05, 0.2, '#b98f55'], [0.14, -0.06, 0.24, 0.18, 0.05, 0.2, '#a97f48'], [0, 0.14, 0.26, 0.18, 0.05, 0.2, '#c49a5e'], [0, 0, 0.24, 0.18, 0.2, 0.34, '#b98f55']],
  onions: ['#b98552', [-0.14, 0.08, 0.22, 0.22, 0.05, 0.25, '#c98a3f'], [0.14, 0.1, 0.22, 0.22, 0.05, 0.25, '#8f3f66'], [0, -0.16, 0.22, 0.12, 0.05, 0.16, '#f0ead8']],
  cucumbers: ['#b98552', [0, 0.14, 0.6, 0.12, 0.05, 0.16, '#3f7a34'], [0.06, 0, 0.5, 0.12, 0.05, 0.16, '#4f8a3a'], [-0.14, -0.17, 0.3, 0.12, 0.05, 0.1, '#cfe3a2']],
  eggplants: [null, [-0.05, 0.13, 0.5, 0.18, 0, 0.18, '#46294f'], [0.05, -0.12, 0.5, 0.18, 0, 0.18, '#3d2246'], [0.33, 0.13, 0.12, 0.12, 0.02, 0.16, '#6b8f45'], [0.36, -0.12, 0.12, 0.12, 0.02, 0.16, '#6b8f45']],
  'bell-peppers': ['#d2ccc0', [-0.15, 0.09, 0.24, 0.24, 0.05, 0.28, '#dc3a2c'], [0.15, 0.1, 0.24, 0.24, 0.05, 0.28, '#f0bd2c'], [0, -0.16, 0.24, 0.14, 0.05, 0.22, '#4f9a36']],
  cabbage: ['#b98552', [-0.08, 0.08, 0.4, 0.38, 0.05, 0.36, '#a5c76b'], [0.22, -0.16, 0.24, 0.2, 0.05, 0.22, '#dfe8b4']],
  mushrooms: ['#a8713a', [-0.12, -0.08, 0.18, 0.18, 0.05, 0.2, '#d9c6a8'], [0.12, -0.06, 0.18, 0.18, 0.05, 0.2, '#cdb795'], [0, 0.12, 0.18, 0.18, 0.05, 0.22, '#e3d3b8']],
  'pea-pods': ['#e9e6de', [0, 0.12, 0.5, 0.09, 0.05, 0.13, '#74ab3e'], [0, 0, 0.5, 0.09, 0.05, 0.13, '#6aa034'], [0, -0.13, 0.5, 0.09, 0.05, 0.11, '#8cc054']],
  radishes: ['#d2ccc0', [0.17, 0.05, 0.12, 0.12, 0.05, 0.16, '#c22a55'], [0.18, -0.1, 0.12, 0.12, 0.05, 0.16, '#b01f48'], [0.05, -0.02, 0.12, 0.12, 0.05, 0.16, '#c22a55'], [-0.2, -0.02, 0.36, 0.3, 0.05, 0.14, '#3f7a2a']],

  pizza: ['#a87444', [0, 0, 0.74, 0.74, 0.04, 0.07, '#c98a45'], [0, 0, 0.64, 0.64, 0.07, 0.085, '#e8b04c'], [-0.15, -0.12, 0.13, 0.13, 0.085, 0.1, '#b8321f'], [0.16, -0.08, 0.13, 0.13, 0.085, 0.1, '#b8321f'], [0.02, 0.17, 0.13, 0.13, 0.085, 0.1, '#b8321f'], [0, -0.02, 0.08, 0.06, 0.085, 0.1, '#3f7a34']],
  burger: ['#8a5c38', [0.17, 0.02, 0.4, 0.4, 0.05, 0.1, '#c9853c'], [0.17, 0.02, 0.44, 0.44, 0.1, 0.13, '#6fa53a'], [0.17, 0.02, 0.4, 0.4, 0.13, 0.19, '#5a3019'], [0.17, 0.02, 0.41, 0.41, 0.19, 0.205, '#f2b632'], [0.17, 0.02, 0.4, 0.4, 0.205, 0.33, '#c9853c'], [-0.26, 0.09, 0.16, 0.16, 0.05, 0.16, STEEL], [-0.26, 0.09, 0.14, 0.14, 0.16, 0.27, '#e8b84c']],
  steak: ['#3a3d40', [0.05, 0.02, 0.46, 0.32, 0.05, 0.12, '#6a3a22'], [-0.24, 0.16, 0.14, 0.14, 0.05, 0.12, '#4f7d3a'], [0.12, -0.24, 0.3, 0.1, 0.05, 0.1, '#e8b84c']],
  'fried-chicken': ['#b58a52', [-0.17, 0.05, 0.26, 0.22, 0.05, 0.2, '#bd7a34'], [0.15, 0.06, 0.26, 0.2, 0.05, 0.2, '#a9651f'], [0, -0.13, 0.28, 0.18, 0.05, 0.2, '#c4853e'], [0, 0.02, 0.26, 0.2, 0.2, 0.28, '#bd7a34']],
  breakfast: ['#e9e6de', [-0.14, 0.1, 0.24, 0.24, 0.05, 0.07, '#fbf8f0'], [-0.14, 0.1, 0.09, 0.09, 0.07, 0.1, '#f5b52c'], [0.17, 0.12, 0.2, 0.2, 0.05, 0.08, '#c9853c'], [0.12, -0.12, 0.28, 0.08, 0.05, 0.08, '#a3422f'], [-0.14, -0.18, 0.22, 0.08, 0.05, 0.1, '#8f4a2a']],
  salad: ['#b07b48', [0, 0, 0.62, 0.62, 0.05, 0.2, '#6fa32e'], [0, 0, 0.44, 0.44, 0.2, 0.26, '#8ab648'], [-0.12, -0.05, 0.1, 0.1, 0.24, 0.3, '#d8362a'], [0.14, 0.06, 0.1, 0.1, 0.24, 0.3, '#d8362a'], [0.04, -0.14, 0.09, 0.09, 0.24, 0.29, '#f3efe6']],
  sandwiches: ['#c99a62', ...[0.12, -0.12].flatMap((z) => [[0, z, 0.46, 0.18, 0.05, 0.11, '#e6c78e'], [0, z, 0.48, 0.2, 0.11, 0.14, '#7fb544'], [0, z, 0.46, 0.18, 0.14, 0.18, '#d8362a'], [0, z, 0.46, 0.18, 0.18, 0.24, '#e6c78e']])],
  tacos: ['#c99a62', ...[-0.24, 0, 0.24].flatMap((x) => [[x, 0, 0.16, 0.4, 0.05, 0.17, '#dea648'], [x, 0, 0.08, 0.36, 0.17, 0.22, '#7fb544'], [x, -0.05, 0.06, 0.08, 0.22, 0.24, '#d8362a']])],
  sushi: ['#2b2422', ...[-0.28, -0.1, 0.08, 0.26].flatMap((x, i) => [[x, 0.08, 0.12, 0.26, 0.05, 0.12, '#f4f1e8'], [x, 0.08, 0.13, 0.28, 0.12, 0.16, i % 2 ? '#c8323a' : '#ee8458']]), [-0.18, -0.2, 0.13, 0.13, 0.05, 0.14, '#22301f'], [0, -0.2, 0.13, 0.13, 0.05, 0.14, '#22301f'], [0.18, -0.2, 0.13, 0.13, 0.05, 0.14, '#22301f']],
  bibimbap: ['#8a5932', [0, 0, 0.7, 0.7, 0.05, 0.2, '#2d2b2c'], [-0.17, 0.1, 0.24, 0.24, 0.2, 0.24, '#e2762c'], [0.17, 0.12, 0.24, 0.24, 0.2, 0.24, '#3f6a2a'], [-0.14, -0.16, 0.24, 0.2, 0.2, 0.24, '#6a351a'], [0.16, -0.14, 0.24, 0.24, 0.2, 0.24, '#d3dcaa'], [0, 0, 0.24, 0.24, 0.24, 0.26, '#fbf8f0'], [0, 0, 0.09, 0.09, 0.26, 0.29, '#f5a52c']],
  gimbap: ['#cfc9bc', ...[-0.26, -0.09, 0.08, 0.25].flatMap((x) => [[x, 0.1, 0.16, 0.06, 0.05, 0.2, '#22301f'], [x, 0.066, 0.13, 0.01, 0.065, 0.185, '#f4f1e8'], [x, 0.058, 0.06, 0.01, 0.1, 0.15, '#e2762c']]), ...[-0.2, 0.02, 0.24].flatMap((x) => [[x, -0.14, 0.16, 0.16, 0.05, 0.1, '#22301f'], [x, -0.14, 0.13, 0.13, 0.1, 0.105, '#f4f1e8'], [x, -0.14, 0.06, 0.06, 0.105, 0.11, '#e2762c']])],
  tteokbokki: ['#3a3d40', [0, 0, 0.66, 0.66, 0.05, 0.1, '#c22a14'], [-0.12, 0.08, 0.26, 0.07, 0.1, 0.15, '#e8482c'], [0.12, 0.02, 0.07, 0.26, 0.1, 0.15, '#e2401f'], [-0.08, -0.12, 0.26, 0.07, 0.1, 0.15, '#e8482c'], [0.12, 0.17, 0.12, 0.1, 0.1, 0.16, '#f7f3e8']],
  ramen: ['#2b2422', [0, 0.02, 0.62, 0.62, 0.05, 0.2, '#a3281c'], [0, 0.02, 0.54, 0.54, 0.2, 0.21, '#c98336'], [0, -0.04, 0.4, 0.3, 0.21, 0.24, '#e8c26a'], [-0.14, 0.16, 0.16, 0.1, 0.21, 0.26, '#fbf4e2'], [0.15, 0.14, 0.18, 0.14, 0.21, 0.24, '#a3604a'], [0, 0.26, 0.2, 0.03, 0.2, 0.34, '#22301f']],
  'curry-rice': ['#d0cabd', [0.17, 0, 0.4, 0.44, 0.05, 0.14, '#f4f1e8'], [-0.18, 0, 0.36, 0.46, 0.05, 0.08, '#8a480f'], [-0.2, 0.08, 0.08, 0.08, 0.08, 0.12, '#dcae52'], [-0.1, -0.08, 0.07, 0.07, 0.08, 0.12, '#d4600c'], [-0.26, -0.08, 0.08, 0.08, 0.08, 0.12, '#5c2f15']],
  dumplings: ['#c9a468', [0, 0, 0.78, 0.78, 0.035, 0.1, '#c9a468'], ...[[0, 0], [0.22, 0], [-0.22, 0], [0.11, 0.2], [-0.11, 0.2], [0.11, -0.2], [-0.11, -0.2]].map(([x, z]) => [x, z, 0.17, 0.15, 0.1, 0.17, '#e9dcc3'])],
  spaghetti: ['#d2ccc0', [0, 0, 0.5, 0.5, 0.05, 0.17, '#dcb25c'], [0, 0, 0.32, 0.32, 0.17, 0.21, '#ab2a0e'], [-0.09, 0.05, 0.1, 0.1, 0.21, 0.29, '#75391a'], [0.09, 0.06, 0.1, 0.1, 0.21, 0.29, '#75391a'], [0.02, -0.08, 0.1, 0.1, 0.21, 0.29, '#75391a']],

  'orange-juice': [null, [0.17, 0.12, 0.24, 0.24, 0.01, 0.34, '#f39a24'], [0.17, 0.12, 0.2, 0.2, 0.34, 0.46, '#dcebf2'], [-0.2, -0.08, 0.18, 0.18, 0.01, 0.25, '#f39a24'], [-0.2, -0.08, 0.19, 0.19, 0.25, 0.3, '#dcebf2'], [0.02, -0.29, 0.17, 0.12, 0, 0.16, '#f8c06a']],
  lemonade: [null, ...[[0.19, 0.09], [-0.18, -0.06]].flatMap(([x, z]) => [[x, z, 0.21, 0.21, 0.01, 0.35, '#f2e27c'], [x, z, 0.22, 0.22, 0.35, 0.42, '#dcebf2'], [x + 0.05, z, 0.02, 0.02, 0.35, 0.53, '#c9202c']]), [0.12, -0.27, 0.14, 0.1, 0, 0.13, '#f6e46a']],
  cola: [null, [0.2, 0.1, 0.16, 0.16, 0, 0.46, '#3a1a10'], [0.2, 0.1, 0.17, 0.17, 0.2, 0.32, '#d9cdae'], [0.2, 0.1, 0.07, 0.07, 0.46, 0.7, '#3a1a10'], [-0.15, -0.08, 0.2, 0.2, 0.01, 0.34, '#3a1a10'], [-0.15, -0.08, 0.21, 0.21, 0.34, 0.4, '#dcebf2']],
  milk: [null, [0.16, 0.1, 0.24, 0.24, 0, 0.36, '#f4f1ea'], [0.16, 0.1, 0.12, 0.12, 0.36, 0.55, '#f4f1ea'], [-0.17, -0.08, 0.18, 0.18, 0.01, 0.24, '#f4f1ea'], [-0.17, -0.08, 0.19, 0.19, 0.24, 0.3, '#dcebf2']],
  smoothies: [null, ...[[-0.3, '#e8627e'], [0, '#f3a83a'], [0.3, '#8fc04a']].flatMap(([x, color]) => [[x, 0, 0.19, 0.19, 0.01, 0.36, color], [x + 0.04, 0, 0.02, 0.02, 0.36, 0.48, WHITE]])],
  'bubble-tea': [null, ...[[0.2, 0.07, '#c79b6e'], [-0.19, -0.06, '#b79ccb']].flatMap(([x, z, color]) => [[x, z, 0.24, 0.24, 0.01, 0.12, '#3a1c10'], [x, z, 0.26, 0.26, 0.12, 0.46, color], [x, z, 0.24, 0.24, 0.46, 0.56, '#e6eef2'], [x, z, 0.04, 0.04, 0.56, 0.76, BLACK]])],
  'hot-chocolate': [null, [0, 0.02, 0.32, 0.32, 0, 0.36, '#b8402f'], [0, 0.02, 0.28, 0.28, 0.36, 0.38, '#5a3220'], [0, 0.02, 0.24, 0.24, 0.38, 0.46, '#fbf6ee'], [0.21, 0.02, 0.1, 0.05, 0.1, 0.28, '#b8402f']],
  'tea-set': [null, [0.12, 0.13, 0.34, 0.34, 0.01, 0.29, '#dfe5ee'], [0.12, 0.13, 0.12, 0.12, 0.29, 0.38, '#5a7fae'], [-0.13, 0.13, 0.16, 0.06, 0.12, 0.26, '#dfe5ee'], [-0.24, 0.17, 0.28, 0.28, 0, 0.03, '#dfe5ee'], [-0.24, 0.17, 0.18, 0.18, 0.03, 0.14, '#c3d2e6'], [-0.1, -0.24, 0.28, 0.28, 0, 0.03, '#dfe5ee'], [-0.1, -0.24, 0.18, 0.18, 0.03, 0.14, '#c3d2e6']],
  'fruit-punch': [null, [0, 0.06, 0.6, 0.6, 0.02, 0.26, '#dd3b4a'], [0, 0.06, 0.64, 0.64, 0.26, 0.32, '#dcebf2'], [-0.1, 0.1, 0.14, 0.14, 0.26, 0.34, '#f39a24'], [0.12, 0, 0.12, 0.12, 0.26, 0.33, '#f3d430'], [-0.32, -0.3, 0.16, 0.16, 0, 0.16, '#e8626e'], [0.32, -0.3, 0.16, 0.16, 0, 0.16, '#e8626e']],
  'coconut-drink': [null, [0, 0, 0.46, 0.46, 0, 0.08, '#b58a4e'], [0, 0, 0.52, 0.52, 0.08, 0.5, '#5f8f2c'], [0, 0, 0.36, 0.36, 0.5, 0.54, '#e6e0c4'], [0.05, 0, 0.03, 0.03, 0.54, 0.76, '#c9202c'], [-0.12, 0.05, 0.22, 0.22, 0.7, 0.76, '#d6436a']],

  'frying-pan': [null, [0, 0.1, 0.56, 0.56, 0, 0.04, '#2b2d30'], [0, 0.1, 0.6, 0.6, 0.04, 0.1, '#33363a'], [0, 0.1, 0.48, 0.48, 0.1, 0.105, '#1d1f21'], [0, -0.32, 0.07, 0.32, 0.06, 0.11, '#6e4526']],
  'cooking-pot': [null, [0, 0, 0.62, 0.62, 0, 0.3, '#3f8f93'], [0, 0, 0.64, 0.64, 0.3, 0.35, '#35797d'], [0, 0, 0.1, 0.1, 0.35, 0.42, STEEL], [-0.36, 0, 0.1, 0.18, 0.2, 0.25, '#35797d'], [0.36, 0, 0.1, 0.18, 0.2, 0.25, '#35797d']],
  kettle: [null, [0, 0, 0.5, 0.5, 0, 0.26, STEEL], [0, 0, 0.36, 0.36, 0.26, 0.36, STEEL], [0, 0, 0.08, 0.08, 0.36, 0.42, BLACK], [-0.32, 0, 0.16, 0.08, 0.16, 0.3, STEEL], [0, 0, 0.42, 0.05, 0.52, 0.57, BLACK], [-0.2, 0, 0.03, 0.04, 0.32, 0.54, STEEL], [0.2, 0, 0.03, 0.04, 0.32, 0.54, STEEL]],
  'mixing-bowl': [null, [0.08, 0.06, 0.44, 0.44, 0, 0.1, STEEL], [0.08, 0.06, 0.7, 0.7, 0.1, 0.24, STEEL], [0.08, 0.06, 0.62, 0.62, 0.24, 0.245, '#e2c47c'], [-0.08, 0, 0.05, 0.05, 0.24, 0.38, '#9aa0a6'], [-0.36, -0.14, 0.11, 0.1, 0, 0.11, '#b98558'], [-0.25, -0.27, 0.11, 0.1, 0, 0.11, '#d3b48e']],
  'cutting-board': [null, [0, 0, 0.9, 0.6, 0, 0.04, '#c99a62'], [-0.18, 0.08, 0.3, 0.1, 0.04, 0.14, '#4f8a3a'], [0.08, 0.1, 0.16, 0.1, 0.04, 0.07, '#cfe3a2'], [0.28, 0.08, 0.16, 0.16, 0.04, 0.18, '#d8362a'], [-0.06, -0.18, 0.44, 0.07, 0.04, 0.06, STEEL], [0.28, -0.18, 0.24, 0.06, 0.04, 0.08, BLACK]],
  'knife-block': [null, [0, 0.04, 0.24, 0.34, 0, 0.3, '#8a5a35'], [0, 0.1, 0.24, 0.24, 0.3, 0.4, '#8a5a35'], ...[-0.08, 0, 0.08].map((x) => [x, 0.12, 0.04, 0.06, 0.4, 0.6, BLACK])],
  grater: ['#bf925f', [-0.15, 0.06, 0.26, 0.22, 0.05, 0.53, '#b9bcbf'], [-0.15, 0.06, 0.18, 0.04, 0.53, 0.64, BLACK], [0.24, -0.1, 0.24, 0.12, 0.05, 0.15, '#dfa52e'], [-0.1, -0.23, 0.26, 0.12, 0.05, 0.08, '#e5b448']],
  utensils: [null, [0, 0, 0.3, 0.3, 0, 0.32, '#d6cbb2'], [-0.08, 0.02, 0.04, 0.04, 0.32, 0.72, '#c99a62'], [0.07, 0.05, 0.04, 0.04, 0.32, 0.66, STEEL], [0.02, -0.07, 0.04, 0.04, 0.32, 0.6, '#b98552'], [-0.08, 0.02, 0.1, 0.05, 0.68, 0.8, '#c99a62'], [0.07, 0.05, 0.1, 0.04, 0.62, 0.76, STEEL]],
  'rolling-pin': ['#dccfb2', [0, -0.08, 0.5, 0.14, 0.05, 0.16, '#d2a56c'], [-0.34, -0.08, 0.16, 0.06, 0.08, 0.13, '#b98552'], [0.34, -0.08, 0.16, 0.06, 0.08, 0.13, '#b98552'], [0.05, 0.18, 0.4, 0.26, 0.05, 0.07, '#efdcae']],
  colander: [null, [0, 0, 0.36, 0.36, 0.02, 0.1, '#e9e6de'], [0, 0, 0.68, 0.68, 0.1, 0.27, '#e9e6de'], [0, 0, 0.72, 0.72, 0.27, 0.29, '#1f3f78'], [-0.4, 0, 0.08, 0.16, 0.26, 0.28, '#1f3f78'], [0.4, 0, 0.08, 0.16, 0.26, 0.28, '#1f3f78']],
  'measuring-cups': [null, [0.12, 0.12, 0.3, 0.3, 0, 0.33, '#dcebf2'], [0.12, 0.12, 0.26, 0.26, 0.01, 0.2, '#f4f1ea'], [-0.24, -0.02, 0.2, 0.2, 0, 0.12, STEEL], [-0.12, -0.24, 0.16, 0.16, 0, 0.1, STEEL], [0.12, -0.28, 0.13, 0.13, 0, 0.08, STEEL]],
  'kitchen-scale': [null, [0, 0, 0.4, 0.34, 0, 0.3, '#8fc3b4'], [0, -0.175, 0.24, 0.01, 0.04, 0.27, '#fbf8f0'], [0, -0.185, 0.02, 0.01, 0.14, 0.24, '#c8202c'], [0, 0, 0.12, 0.12, 0.3, 0.36, STEEL], [0, 0, 0.46, 0.46, 0.36, 0.44, STEEL], [-0.06, 0, 0.16, 0.16, 0.44, 0.56, '#b3202a']],
  mortar: [null, [0, 0, 0.38, 0.38, 0, 0.06, '#8d8b86'], [0, 0, 0.56, 0.56, 0.06, 0.3, '#8d8b86'], [0, 0, 0.42, 0.42, 0.3, 0.305, '#3a2c22'], [0.12, 0.03, 0.08, 0.08, 0.3, 0.44, '#a5a29c']],
  'salt-and-pepper': [null, [0.17, 0.12, 0.17, 0.17, 0, 0.42, '#5f3a20'], [0.17, 0.12, 0.13, 0.13, 0.42, 0.62, '#5f3a20'], [-0.13, 0.17, 0.17, 0.17, 0, 0.32, '#c9a26a'], [-0.13, 0.17, 0.13, 0.13, 0.32, 0.48, '#c9a26a'], [-0.17, -0.17, 0.24, 0.24, 0, 0.07, '#4c6a7c'], [-0.17, -0.17, 0.18, 0.18, 0.07, 0.08, '#fbf8f0']],
  'spice-rack': [null, [-0.41, 0, 0.04, 0.24, 0, 0.7, '#a87343'], [0.41, 0, 0.04, 0.24, 0, 0.7, '#a87343'], ...[0, 0.35].flatMap((y) => [[0, 0, 0.8, 0.24, y, y + 0.04, '#a87343'], ...['#b8321f', '#d9a22e', '#5f7f35', '#7a4a28'].map((color, i) => [-0.29 + i * 0.193, 0, 0.13, 0.13, y + 0.04, y + 0.22, color]), ...[0, 1, 2, 3].map((i) => [-0.29 + i * 0.193, 0, 0.14, 0.14, y + 0.22, y + 0.26, STEEL])])],
  plates: [null, [0, 0, 0.8, 0.8, 0, 0.1, '#e9e6de'], [0, 0, 0.62, 0.62, 0.1, 0.16, '#dfe5ee'], [0, 0, 0.44, 0.44, 0.16, 0.36, '#e9e6de'], [0, 0, 0.45, 0.45, 0.33, 0.35, '#2f5a86']],
  'place-setting': [null, [0, 0, 0.94, 0.68, 0, 0.01, '#9fb1ae'], [0, 0, 0.5, 0.5, 0.01, 0.04, '#e9e6de'], [0, 0, 0.36, 0.36, 0.04, 0.045, WHITE], [0.33, 0, 0.04, 0.4, 0.01, 0.025, STEEL], [-0.31, 0, 0.04, 0.4, 0.01, 0.025, STEEL], [-0.38, 0, 0.04, 0.38, 0.01, 0.025, STEEL], [-0.32, 0.27, 0.12, 0.12, 0.01, 0.23, '#dcebf2']],
  toaster: [null, [0, 0, 0.68, 0.36, 0.02, 0.38, '#c9ccd0'], [0, 0, 0.62, 0.32, 0, 0.02, BLACK], [0, 0.07, 0.46, 0.07, 0.38, 0.47, '#c9853c'], [0, -0.07, 0.46, 0.07, 0.38, 0.47, '#d99a50'], [-0.36, 0, 0.04, 0.1, 0.26, 0.3, BLACK]],
  blender: [null, [0, 0, 0.32, 0.32, 0, 0.2, STEEL], [0, -0.165, 0.08, 0.01, 0.07, 0.13, BLACK], [0, 0, 0.26, 0.26, 0.2, 0.46, '#e8627e'], [0, 0, 0.3, 0.3, 0.46, 0.64, '#dcebf2'], [0, 0, 0.3, 0.3, 0.64, 0.72, BLACK]],
  'stand-mixer': [null, [0, 0.02, 0.32, 0.62, 0, 0.07, '#c8493f'], [0, 0.22, 0.2, 0.18, 0.07, 0.44, '#c8493f'], [0, 0, 0.24, 0.62, 0.44, 0.66, '#c8493f'], [0, -0.1, 0.34, 0.34, 0.08, 0.32, STEEL], [0, -0.1, 0.05, 0.05, 0.32, 0.44, STEEL]],
  'rice-cooker': [null, [0, 0, 0.62, 0.62, 0, 0.36, '#eceae4'], [0, -0.315, 0.2, 0.01, 0.1, 0.24, '#5a5e64'], [0, 0, 0.5, 0.5, 0.36, 0.42, '#f8f5ee'], [0, 0.28, 0.6, 0.08, 0.36, 0.86, '#eceae4']],
  microwave: [null, [0, 0.02, 0.96, 0.62, 0, 0.55, '#3b3e43'], [-0.1, -0.295, 0.62, 0.01, 0.08, 0.47, '#1b1d20'], [0.36, -0.295, 0.2, 0.01, 0.34, 0.46, '#2f6b4a'], [0.36, -0.295, 0.16, 0.01, 0.1, 0.3, '#8d9298']],
};
for (const [kind, [plate, ...lumps]] of Object.entries(FOOD_BOXES)) MODELS[kind] = () => [...(plate ? sweetPlate(plate) : []), ...lumps.map(([x, z, w, d, y0, y1, color]) => box(0.5 + x - w / 2, y0, 0.5 + z - d / 2, 0.5 + x + w / 2, y1, 0.5 + z + d / 2, color, 'plain'))];

// The boxes of a piece of furniture in its own layout (facing -z).
export function modelBoxes(id, same = () => false) {
  const make = MODELS[BLOCKS[id]?.model];
  return make ? make(same) : [];
}

// Quarter turns that take the model's own front (-z) round to `front`.
const turnsFor = (front) => (front + 1) % 4;

// A point of the layout turned once: -z goes to +x.
const turnPoint = (x, z) => [1 - z, x];
const turnOffset = (dx, dz) => [-dz, dx];

// A point (px, py, pz) of a piece of furniture's own layout, in the world,
// for block `id` at cell (x, y, z), turned the way it faces.
export function furniturePoint(id, x, y, z, px, py, pz, drop = 0) {
  let [ax, az] = [px, pz];
  for (let i = 0; i < turnsFor(BLOCKS[id]?.front ?? 3); i++) [ax, az] = turnPoint(ax, az);
  return [x + ax, y + py + drop, z + az];
}

// How far down the piece with block `id` is drawn, standing on the block
// `below` it: onto the top of a table or a counter, for what stands on them, or
// not at all.
export function furnitureDrop(id, below) {
  return (ON_TABLES.has(BLOCKS[id]?.model) && TOPS.get(BLOCKS[below]?.model) - 1) || 0;
}

// The boxes of the piece of furniture with block `id` at cell (x, y, z) of
// the world, where `at(x, y, z)` gives the block in any cell: turned the way
// it faces, joined up with the ones beside it, and moved into place.
export function furnitureBoxes(id, x, y, z, at) {
  const def = BLOCKS[id];
  const k = turnsFor(def.front);
  const same = (dx, dz, dy = 0) => {
    // Above or below: the doors stacked one over the other (sameDoor) join,
    // as beds join end to end.
    if (dy) return sameDoor(id, at(x, y + dy, z));
    let [ox, oz] = [dx, dz];
    for (let i = 0; i < k; i++) [ox, oz] = turnOffset(ox, oz);
    const other = BLOCKS[at(x + ox, y, z + oz)];
    return other?.model === def.model && other.front === def.front;
  };
  const drop = furnitureDrop(id, at(x, y - 1, z));
  return modelBoxes(id, same).map(([x0, y0, z0, x1, y1, z1, color, tile]) => {
    let [ax, az] = [x0, z0];
    let [bx, bz] = [x1, z1];
    for (let i = 0; i < k; i++) {
      [ax, az] = turnPoint(ax, az);
      [bx, bz] = turnPoint(bx, bz);
    }
    return [x + Math.min(ax, bx), y + y0 + drop, z + Math.min(az, bz), x + Math.max(ax, bx), y + y1 + drop, z + Math.max(az, bz), color, tile];
  });
}
