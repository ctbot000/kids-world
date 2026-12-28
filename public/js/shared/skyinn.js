// The Dragon Hotel and the Fish Café of a Dragon Race Island (skyland.js), on
// the village green either side of the lighthouse: where its racing dragons
// sleep at night, each in a bay of its own on a bed of hay, and where they go
// for a tub of fish. Everything here goes by the island's size and seed
// alone, as its course does, so that every copy of it knows where they are;
// but a dragon only uses a bed or a table that is still there (bedReady,
// tableReady), whatever anyone has built or dug since.
//
// (u, v) are the island's own ways across, as in skyland.js; T is the front
// edge of the green, and y the height of its ground.
import * as B from './blocks.js';
import { MICRO_CELLS, MICRO_COLORS, MICRO_N, microIndex } from './micro.js';

const { atan2, ceil, floor, hypot } = Math;
const [, , , , , , , BLUE, , , , WHITE] = B.TOY_BRICKS;
const thing = (key) => [...B.REAL_FOODS, ...B.KITCHEN_TOOLS].find((id) => B.BLOCKS[id].key === key);

// The steps of the village up from the harbour, by how big the island is:
// where the first begins, and how high and how far back the green at the top is.
export function villageOf(k) {
  const head = 9 * k;
  const village = { v0: head + 3, steps: k < 1.3 ? 2 : k < 1.8 ? 3 : 4, deep: 8, rise: 5, half: 17 + 7 * (k - 1), low: 2 };
  village.top = village.low + village.steps * village.rise;
  village.vTop = village.v0 - 4 - village.steps * village.deep;
  return village;
}

// The hotel: two floors of two bays, its beds in the middle of each, between
// walls a block thick; a balcony along the front of the upper floor, and a
// stair up to it at the end by the lighthouse.
const HOTEL = { u0: -19, u1: -9, mid: -14, bays: [-18, -13], back: -12, front: -6, balcony: -3, floor: 5, stair: [-8, -7] };
// The café: a kitchen at the back, and a terrace in front of it, with places
// for two dragons, each with two tubs of fish before it.
const CAFE = { u0: 8, u1: 18, back: -12, front: -9, places: [10, 14] };
// All the ground the two of them take up: [u0, v0, u1, v1), v from T.
export const INN_GROUND = [[-20, -13, -6, 0], [7, -13, 20, 0]];
// How high over the green the tallest of it is.
export const INN_TALL = 19;

// Where everything is, in the world: each dragon's bed (`types`, in order),
// with the way in to it through the air (`door`, out in front of its bay); the
// places at the café's tubs; and the middle of each house.
export function innOf(lay, sea, types) {
  const village = villageOf(lay.k);
  const T = floor(village.vTop);
  const y = sea + village.top;
  const [dx, dz] = lay.way(0, 1);
  const spot = (u, v, h, yaw) => {
    const [x, z] = lay.at(u, v);
    return { x, y: y + h, z, yaw };
  };
  const out = atan2(dx, dz);
  const beds = new Map(types.map((type, i) => {
    const u = HOTEL.bays[i % 2] + 2;
    const h = 1 + floor(i / 2) * HOTEL.floor;
    return [type, { ...spot(u, T - 8, h, out), door: spot(u, T + 0.2, h, out) }];
  }));
  const tables = CAFE.places.map((u) => ({
    ...spot(u + 1, T - 3.5, 1, atan2(-dx, -dz)),
    tubs: [0, 1].map((k) => {
      const [x, z] = lay.cell(u + k, T - 6);
      return [x, y + 1, z];
    }),
  }));
  return { beds, tables, hotel: spot(-14, T - 7, 1, out), cafe: spot(13, T - 5, 1, out), y, T };
}

// Whether a bed still has its hay, and a table any of its fish.
export const bedReady = (world, bed) => world.get(floor(bed.x), bed.y - 1, floor(bed.z)) === B.HAY && !B.SOLID[world.get(floor(bed.x), bed.y, floor(bed.z))];
export const tableReady = (world, table) => table.tubs.some(([x, y, z]) => world.get(x, y, z) === B.FISH_TUB);

// ---------------------------------------------------------------- the signs

const FONT = {
  A: ['###', '# #', '###', '# #', '# #'],
  C: ['###', '#  ', '#  ', '#  ', '###'],
  E: ['###', '#  ', '###', '#  ', '###'],
  F: ['###', '#  ', '###', '#  ', '#  '],
  H: ['# #', '# #', '###', '# #', '# #'],
  I: ['###', ' # ', ' # ', ' # ', '###'],
  L: ['#  ', '#  ', '#  ', '#  ', '###'],
  O: ['###', '# #', '# #', '# #', '###'],
  S: ['###', '#  ', '###', '  #', '###'],
  T: ['###', ' # ', ' # ', ' # ', ' # '],
};
// A fish swimming to the right, as tall as the letters are.
const SWIMMER = ['#     ####    ', '##  ########  ', '### ######### ', ' ######### ###', ' #############', ' #############', ' ############ ', '### ######### ', '##  ########  ', '#     ####    '];
const colour = (key) => MICRO_COLORS.findIndex((c) => c?.[0] === key);

// A board of micro bricks, two blocks high, standing at (u, y, v) in the
// middle of its foot and facing the harbour, with big letters on it ('~' for
// the fish). It is worked out in the world's own ways, so that the letters
// read the right way round on an island laid out mirrored.
function sign(plot, u, y, v, text, { board, ink }) {
  const { world, lay } = plot;
  const N = MICRO_N;
  const cols = [];
  for (const ch of text) {
    if (cols.length) cols.push(null, null);
    if (ch === '~') for (let i = 0; i < SWIMMER[0].length; i++) cols.push(SWIMMER.map((row) => (row[i] === '#' ? colour('orange') : 0)));
    else for (let i = 0; i < 6; i++) cols.push(Array.from({ length: 10 }, (_, j) => (FONT[ch][floor(j / 2)][floor(i / 2)] === '#' ? colour(ink) : 0)));
  }
  const eye = SWIMMER[0].length - 4;
  if (text.includes('~')) cols[[...text].indexOf('~') * 8 + eye][3] = colour('black');
  const wide = ceil((cols.length + 4) / N) * N;
  const [fx, fz] = lay.way(0, 1);
  const [cx, cz] = lay.at(u, v + 0.5);
  const grids = new Map();
  const dot = (i, j, deep, c) => {
    // (To the right of whoever looks at it: (fz, -fx).)
    const a = i - wide / 2 + 0.5;
    const [gx, gz] = [floor(cx * N + fz * a + fx * (deep + 0.5)), floor(cz * N - fx * a + fz * (deep + 0.5))];
    const [x, z] = [floor(gx / N), floor(gz / N)];
    const key = `${x},${y + floor(j / N)},${z}`;
    if (!grids.has(key)) grids.set(key, new Uint8Array(MICRO_CELLS));
    grids.get(key)[microIndex(gx - x * N, j % N, gz - z * N)] = c;
  };
  const left = floor((wide - cols.length) / 2);
  for (let i = 0; i < wide; i++) {
    for (let j = 0; j < 2 * N; j++) {
      const edge = i === 0 || i === wide - 1 || j === 0 || j === 2 * N - 1;
      dot(i, j, -1, colour(board));
      const c = edge ? colour('gold') : cols[i - left]?.[12 - j];
      if (c) dot(i, j, 0, c);
    }
  }
  for (const [key, grid] of grids) {
    const [x, q, z] = key.split(',').map(Number);
    world.set(x, q, z, B.MICRO);
    world.micro.set(world.index(x, q, z), grid);
  }
}

// ---------------------------------------------------------------- building them

// Both of them built on the green, in place of whatever grows there. `plot`:
// skyland.js Plot.
export function layInn(plot) {
  const { world, lay } = plot;
  const inn = innOf(lay, world.sea, [0, 1, 2, 3]);
  const { T, y } = inn;
  clearTrees(plot, T);
  for (const [u0, v0, u1, v1] of INN_GROUND) plot.level(u0, T + v0, u1, T + v1, y, B.PEBBLES);
  layHotel(plot, T, y);
  layCafe(plot, T, y);
  return inn;
}

// No tree with its crown in a wall: those near by go, all up their trunks.
function clearTrees(plot, T) {
  const { world, lay } = plot;
  for (const [u0, v0, u1, v1] of INN_GROUND) {
    for (let u = u0 - 3; u < u1 + 3; u++) {
      for (let v = T + v0 - 3; v < T + v1; v++) {
        const [x, z] = lay.cell(u, v);
        for (let y = world.sea; y < world.H; y++) {
          const id = world.get(x, y, z);
          if (id === B.WILD_PINE || id === B.WILD_BIRCH || id === B.TREE_CORE) world.set(x, y, z, B.AIR);
        }
      }
    }
  }
}

function layHotel(plot, T, y) {
  const { u0, u1, mid, bays, floor: up } = HOTEL;
  const [back, front, balcony] = [T + HOTEL.back, T + HOTEL.front, T + HOTEL.balcony];
  const eaves = y + up * 2;
  for (const f of [y, y + up]) {
    // The floor, and the balcony (or the porch under it).
    for (let u = u0; u <= u1; u++) for (let v = back; v <= balcony; v++) plot.set(u, f, v, v > front ? B.PLANKS : B.PARQUET);
    // The walls, on a footing of stone, between posts.
    for (let q = f + 1; q < f + up; q++) {
      const wall = q === y + 1 ? B.STONE : WHITE;
      for (let u = u0; u <= u1; u++) plot.set(u, q, back, u === u0 || u === u1 || u === mid ? B.WOOD : wall);
      for (const u of [u0, mid, u1]) for (let v = back + 1; v <= front; v++) plot.set(u, q, v, v === front ? B.WOOD : u !== mid && q === f + 3 && (v - back) % 2 === 0 ? B.GLASS : wall);
    }
    for (const u of bays) {
      // A bed of hay as big as a dragon, and lamps up in the corners.
      for (let a = u; a < u + 4; a++) for (let v = back + 2; v <= front - 1; v++) plot.set(a, f, v, B.HAY);
      plot.set(u, f + 4, back + 1, B.LAMP);
      plot.set(u + 3, f + 4, back + 1, B.LAMP);
      // (Braces in the top corners of the way in.)
      plot.set(u, f + 4, front, B.WOOD);
      plot.set(u + 3, f + 4, front, B.WOOD);
    }
  }
  // The posts of the balcony, up to the eaves, and a rail between them where
  // no dragon goes in.
  for (const u of [u0, mid, u1]) {
    for (let q = y + 1; q < eaves; q++) if (q !== y + up) plot.set(u, q, balcony, B.WOOD);
  }
  for (let v = front + 1; v < balcony; v++) plot.set(u0, y + up + 1, v, B.FENCE);
  plot.set(u1, y + up + 1, balcony - 1, B.FENCE);
  // The front desk, by the post in the middle, with a lamp on it.
  plot.face(mid, y + 1, front + 1, B.COUNTER, 0, 1);
  plot.set(mid, y + 2, front + 1, B.LAMP);
  // The stair, up to the end of the balcony.
  for (let i = 0; i < up; i++) for (const u of HOTEL.stair) for (let q = y; q <= y + 1 + i; q++) plot.set(u, q, T - 1 - i, q === y + 1 + i ? B.PLANKS : B.STONE);
  // The ceiling, and the roof over it all, its ridge along the front.
  for (let u = u0; u <= u1; u++) for (let v = back; v <= balcony; v++) plot.set(u, eaves, v, B.PLANKS);
  let ridge = eaves;
  for (let r = 0; ; r++) {
    const [lo, hi] = [back - 1 + r, balcony + 1 - r];
    if (lo > hi) break;
    ridge = eaves + r;
    for (let u = u0 - 1; u <= u1 + 1; u++) {
      if (lo === hi) plot.set(u, ridge, lo, B.PLANKS);
      else {
        plot.face(u, ridge, lo, B.ROOF_TILE, 0, -1);
        plot.face(u, ridge, hi, B.ROOF_TILE, 0, 1);
      }
    }
    for (const u of [u0, u1]) for (let v = lo + 1; v < hi; v++) plot.set(u, ridge, v, WHITE);
  }
  sign(plot, mid + 0.5, ridge + 1, floor((back + balcony) / 2), 'HOTEL', { board: 'navy', ink: 'yellow' });
}

function layCafe(plot, T, y) {
  const { u0, u1 } = CAFE;
  const [back, front] = [T + CAFE.back, T + CAFE.front];
  const inside = (u, v, q, id) => plot.face(u, y + q, v, id, 0, 1);
  for (let u = u0; u <= u1; u++) for (let v = back; v < T; v++) plot.set(u, y, v, v <= front ? B.PARQUET : B.PLANKS);
  // The kitchen: walls at its back and ends, open along the front over a
  // counter, with a way in at the end of it.
  for (let q = 1; q <= 3; q++) {
    for (let u = u0; u <= u1; u++) plot.set(u, y + q, back, u === u0 || u === u1 ? B.WOOD : q === 1 ? B.STONE : BLUE);
    for (const u of [u0, u1]) for (let v = back + 1; v <= front; v++) plot.set(u, y + q, v, v === front ? B.WOOD : q === 1 ? B.STONE : q === 2 ? B.GLASS : BLUE);
  }
  for (let u = u0 + 1; u < u1 - 1; u++) inside(u, front, 1, B.COUNTER);
  // What there is to eat (the fish for people), along the counter.
  for (const [u, id] of [[u0 + 1, thing('sushi')], [u0 + 3, thing('gimbap')], [u0 + 5, thing('lemonade')], [u0 + 7, thing('sushi')]]) inside(u, front, 2, id);
  // Where the cook works, between two tanks of live fish.
  for (const [i, id] of [B.FISH_TANK, B.FISH_TANK, B.COUNTER, B.STOVE, B.STOVE, B.COUNTER, B.COUNTER, B.FISH_TANK, B.FISH_TANK].entries()) inside(u0 + 1 + i, back + 1, 1, id);
  inside(u0 + 3, back + 1, 2, thing('cutting-board'));
  inside(u0 + 4, back + 1, 2, thing('cooking-pot'));
  inside(u0 + 5, back + 1, 2, thing('frying-pan'));
  // The roof, its lamps, and a striped awning out over the counter.
  for (let u = u0; u <= u1; u++) {
    for (let v = back; v <= front; v++) plot.set(u, y + 4, v, B.PLANKS);
    plot.set(u, y + 4, front + 1, (u - u0) % 2 ? WHITE : BLUE);
  }
  for (const u of [u0 + 2, u1 - 2]) plot.set(u, y + 3, back + 1, B.LAMP);
  sign(plot, (u0 + u1 + 1) / 2, y + 5, front, 'FISH~CAFE', { board: 'blue', ink: 'white' });

  // The terrace: the dragons' tubs, and a table for whoever comes with them.
  for (const u of CAFE.places) for (const k of [0, 1]) plot.set(u + k, y + 1, T - 6, B.FISH_TUB);
  plot.set(u1 - 1, y + 1, T - 5, B.TABLE);
  inside(u1 - 1, T - 5, 2, thing('sushi'));
  plot.face(u1 - 1, y + 1, T - 4, B.CHAIR, 0, -1);
  plot.face(u1 - 1, y + 1, T - 6, B.CHAIR, 0, 1);
  // A rail round its corners, and lanterns on them.
  for (let v = T - 7; v < T; v++) plot.set(u1, y + 1, v, B.FENCE);
  plot.set(u1 - 1, y + 1, T - 1, B.FENCE);
  for (const [u, v] of [[u0, T - 1], [u1, T - 1], [u1, T - 8]]) {
    plot.set(u, y + 1, v, B.WOOD);
    plot.set(u, y + 2, v, B.WOOD);
    plot.set(u, y + 3, v, B.LAMP);
  }
}

// ---------------------------------------------------------------- finding the way

// How a dragon at c stands to a bed: how far out from it along the way in, how
// far to the side, and whether it is in its bay (or right at the door of it).
export function bayOf(bed, c) {
  const [ox, oz] = [bed.door.x - bed.x, bed.door.z - bed.z];
  const long = hypot(ox, oz);
  const [x, z] = [c.x - bed.x, c.z - bed.z];
  const out = (x * ox + z * oz) / long;
  const side = Math.abs(x * oz - z * ox) / long;
  return { out, long, inside: side < 1 && out > -1 && out < long + 0.4 && Math.abs(c.y - bed.y) < 1.2 };
}

// Whether someone at c, on the ground or over it, is at one of the houses.
export const nearHouse = (house, c) => hypot(c.x - house.x, c.z - house.z) < 10 && c.y > house.y - 3 && c.y < house.y + 14;
