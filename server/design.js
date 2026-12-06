// What the AI friend builds when it makes a thing up (buddy.js): its model
// designs it, whatever a friend asks for or an idea of its own, as a
// blueprint of simple shapes, part by part. A shape fills the box between
// two corners of the build's own grid with one block: all of it (a box), or
// the ball, dome, cylinder, cone, pyramid or roof that fits inside it, or a
// line from one corner to the other; later shapes go over earlier ones, so
// "air" cuts doors and windows out. compileDesign() turns the blueprint into
// blocks and buildOrder() into the order a person puts them down: part by
// part as the model listed them, each from the ground up, every layer a walk
// from one block to the next beside it.
//
// The grid: x runs left to right, y up (0 is the first layer on the ground),
// z from the front (where friends stand, and a door or a face looks) to the
// back. Wherever the model puts it, a build is moved to stand on y = 0 with
// its middle at x = z = 0, as builds.js wants.
//
// Details go in micro bricks (micro.js), MICRO_N to a block's side, on the
// same grid MICRO_N times finer: a micro shape is drawn on the blocks it is
// in (a block of bricks turns into micro bricks of its own colour, with the
// shape drawn in), or stands in the air beside them.
import * as B from '../public/js/shared/blocks.js';
import { MAX_MICRO_EDIT, MICRO_CELLS, MICRO_COLORS, MICRO_N, microIndex } from '../public/js/shared/micro.js';

export const SHAPES = ['box', 'ball', 'dome', 'cylinder', 'cone', 'pyramid', 'roof', 'line'];
export const AXES = ['y', 'x', 'z'];
// How big a build may be, along the ground and up, and in blocks (after
// what nobody can see inside is left out).
export const MAX_SIDE = 40;
export const MAX_HEIGHT = 40;
export const MAX_BLOCKS = 3500;
// How many micro bricks a build may have (after what nobody can see is left
// out), and in how many blocks of them.
export const MAX_MICRO_BRICKS = 8000;
export const MAX_MICRO_CELLS = 300;
// The most shapes and parts a blueprint is read for.
const MAX_SHAPES = 160;
const MAX_PARTS = 24;
const FAR = 64;
// Micro bricks floating together, fewer than this, are a sparkle.
const MICRO_FLOAT_BITS = 3;

const brickName = (name) => `${name.toLowerCase()} brick`;
const doorAt = (i) => B.DOORS[i];

// The blocks a blueprint may use, by name. Furniture faces the front.
export const PALETTE = new Map([
  ...B.BRICK_COLORS.map(([, name], i) => [brickName(name), B.TOY_BRICKS[i]]),
  ...B.CLOTHS.map((id) => [B.block(id).name.toLowerCase().replace(' tent cloth', ' cloth'), id]),
  ['stone', B.STONE],
  ['brick wall', B.BRICK_WALL],
  ['planks', B.PLANKS],
  ['log', B.WOOD],
  ['pebbles', B.PEBBLES],
  ['basalt', B.BASALT],
  ['glass', B.GLASS],
  ['ice', B.ICE],
  ['lamp', B.LAMP],
  ['star block', B.STAR_BLOCK],
  ['cloud', B.CLOUD],
  ['leaves', B.LEAVES],
  ['pine leaves', B.PINE_LEAVES],
  ['snowy leaves', B.SNOWY_LEAVES],
  ['palm leaves', B.PALM_LEAVES],
  ['cactus', B.CACTUS],
  ['grass', B.GRASS],
  ['dirt', B.DIRT],
  ['sand', B.SAND],
  ['snow', B.SNOW],
  ['hay', B.HAY],
  ['water', B.WATER],
  ['frosting', B.FROSTING],
  ['cookie', B.COOKIE],
  ['chocolate', B.CHOCOLATE],
  ['candy cane', B.CANDY_CANE],
  ['gummy', B.GUMMY],
  ['cotton candy', B.COTTON_CANDY],
  ['wood floor', B.PARQUET],
  ['checked tiles', B.CHECKER_FLOOR],
  ['red carpet', B.CARPETS[0]],
  ['blue carpet', B.CARPETS[1]],
  ['pink carpet', B.CARPETS[2]],
  ['green carpet', B.CARPETS[3]],
  ['striped wallpaper', B.WALLPAPERS[0]],
  ['flower wallpaper', B.WALLPAPERS[1]],
  ['dotty wallpaper', B.WALLPAPERS[2]],
  ['starry wallpaper', B.WALLPAPERS[3]],
  ['trampoline', B.TRAMPOLINE],
  ['oak door', doorAt(0)],
  ['walnut door', doorAt(1)],
  ['blue door', doorAt(2)],
  ['fence', B.FENCE],
  ['table', B.TABLE],
  ['chair', B.CHAIR],
  ['sofa', B.SOFA],
  ['bed', B.BED],
  ['bookshelf', B.BOOKSHELF],
  ['floor lamp', B.FLOOR_LAMP],
  ['potted plant', B.POTTED_PLANT],
  ['campfire', B.CAMPFIRE],
  ['present', B.PRESENT],
  ['balloons', B.BALLOONS],
  ['tulip', B.TULIP],
  ['daisy', B.DAISY],
  ['bluebell', B.BLUEBELL],
  ['pink flower', B.COSMOS],
  ['sunflower', B.SUNFLOWER],
  ['mushroom', B.MUSHROOM],
  ['tall grass', B.TALL_GRASS],
]);
for (const [name, id] of PALETTE) if (!Number.isInteger(id) || !B.BLOCKS[id]) throw new Error(`design.js: no block for "${name}"`);
export const BLOCK_NAMES = [...PALETTE.keys()];

// A block's name in a blueprint, read kindly: "Red Brick", "red bricks" and
// "red" (a brick) are all the red brick; null for one it does not know.
export function blockOf(name) {
  if (typeof name !== 'string') return null;
  const n = name.toLowerCase().replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (n === 'air' || n === 'empty' || n === 'nothing') return B.AIR;
  if (PALETTE.has(n)) return PALETTE.get(n);
  const one = n.replace(/s$/, '');
  if (PALETTE.has(one)) return PALETTE.get(one);
  if (PALETTE.has(`${one} brick`)) return PALETTE.get(`${one} brick`);
  if (n === 'wood' || n === 'trunk' || n === 'tree trunk') return B.WOOD;
  if (n === 'window' || n === 'window glass') return B.GLASS;
  if (n === 'door') return doorAt(0);
  return null;
}

// What nobody sees through: a cell with these all round it is left out.
const SEE_THROUGH = new Set([B.GLASS, B.ICE, B.LEAVES, B.PINE_LEAVES, B.SNOWY_LEAVES, B.PALM_LEAVES, B.WATER, B.CLOUD]);
const opaque = (id) => B.KIND[id] === 1 && !SEE_THROUGH.has(id);

// The micro bricks' colours by name (as the 🔬 Micro tool shows them), and
// what else a friend or a model may call them.
export const MICRO_COLOR_NAMES = MICRO_COLORS.slice(1).map(([, name]) => name.toLowerCase());
const microNamed = (key) => MICRO_COLORS.findIndex((c) => c?.[0] === key);
const MICRO_WORDS = new Map([
  ...MICRO_COLORS.slice(1).flatMap(([key, name], i) => [
    [key.replace(/-/g, ' '), i + 1],
    [name.toLowerCase(), i + 1],
  ]),
  ...Object.entries({ grey: 'gray', 'light gray': 'silver', 'light grey': 'silver', 'dark gray': 'charcoal', 'dark grey': 'charcoal', 'light blue': 'sky', cyan: 'teal', turquoise: 'teal', aqua: 'teal', violet: 'purple', 'light purple': 'lavender', lilac: 'lavender', beige: 'tan', cream: 'tan', skin: 'peach', 'dark brown': 'cocoa', chocolate: 'cocoa', golden: 'gold', 'light green': 'lime', 'dark blue': 'navy', 'dark red': 'maroon', magenta: 'pink', rose: 'pink' }).map(([word, key]) => [word, microNamed(key)]),
]);

// A micro brick's colour in a blueprint (1 on, micro.js's), read kindly
// ("Sky Blue", "dark-green", "grey"): 0 for air, null for one it does not know.
export function microColorOf(name) {
  if (typeof name !== 'string') return null;
  const n = name.toLowerCase().replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim().replace(/( micro)?( bricks?)?$/, '');
  if (n === 'air' || n === 'empty' || n === 'nothing') return 0;
  return MICRO_WORDS.get(n) ?? null;
}

// The colour of micro bricks a block turns into when something is drawn on
// it: a toy brick its own, a few others the nearest; 0 for one nothing can
// be drawn on (glass, leaves, lamps, doors, furniture...).
const DRAWN_ON = new Map([
  ...B.BRICK_COLORS.map(([key], i) => [B.TOY_BRICKS[i], microNamed(key)]),
  ...B.CLOTHS.map((id) => [id, microNamed(B.block(id).name.split(' ')[0].toLowerCase())]),
  ...[B.STONE, B.PEBBLES].map((id) => [id, microNamed('gray')]),
  [B.BASALT, microNamed('charcoal')],
  [B.BRICK_WALL, microNamed('maroon')],
  ...[B.PLANKS, B.PARQUET, B.SAND, B.COOKIE].map((id) => [id, microNamed('tan')]),
  ...[B.WOOD, B.DIRT].map((id) => [id, microNamed('brown')]),
  [B.CHOCOLATE, microNamed('cocoa')],
  [B.GRASS, microNamed('green')],
  [B.HAY, microNamed('yellow')],
  ...[B.SNOW, B.FROSTING, B.CHECKER_FLOOR].map((id) => [id, microNamed('white')]),
  ...[B.GUMMY, B.COTTON_CANDY].map((id) => [id, microNamed('pink')]),
  ...B.CARPETS.map((id, i) => [id, microNamed(['red', 'blue', 'pink', 'green'][i])]),
]);
for (const [id, c] of DRAWN_ON) if (!(c > 0) || B.block(id).kind !== 'solid') throw new Error(`design.js: block ${B.block(id).key} cannot be drawn on`);
export const drawnOnAs = (id) => DRAWN_ON.get(id) ?? 0;

const POINT = { type: 'array', items: { type: 'integer' }, minItems: 3, maxItems: 3 };
// One shape of a blueprint, as the model writes it.
export const SHAPE_SCHEMA = {
  type: 'object',
  properties: {
    shape: { type: 'string', enum: SHAPES },
    from: POINT,
    to: POINT,
    block: { type: 'string', enum: ['air', ...BLOCK_NAMES] },
    micro: { type: 'boolean' },
    color: { type: 'string', enum: ['air', ...MICRO_COLOR_NAMES] },
    hollow: { type: 'boolean' },
    axis: { type: 'string', enum: AXES },
    flip: { type: 'boolean' },
  },
  required: ['shape', 'from', 'to'],
};
// A whole blueprint: a name for the build, and its parts in the order they
// are built, each with a few words to say as it starts (or none).
export const DESIGN_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    parts: {
      type: 'array',
      items: {
        type: 'object',
        properties: { part: { type: 'string' }, say: { type: 'string' }, shapes: { type: 'array', items: SHAPE_SCHEMA } },
        required: ['part', 'shapes'],
      },
    },
  },
  required: ['name', 'parts'],
};

const int = (v, far) => (Number.isFinite(v) ? Math.max(-far, Math.min(far, Math.round(v))) : null);
const point = (p, far) => (Array.isArray(p) && p.length === 3 ? p.map((v) => int(v, far)) : null);

// Whether a cell (its middle) is inside a shape filling the box lo..hi.
function insideOf(shape, lo, hi, axis, flip) {
  const size = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
  const mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const r = size.map((s) => s / 2);
  // How far along an axis (0 at its start, 1 at its end), the middle of the cell.
  const along = (p, a) => (p[a] - lo[a] + 0.5) / size[a];
  const sq = (v) => v * v;
  const a = AXES.indexOf(axis) === -1 ? 1 : [1, 0, 2][AXES.indexOf(axis)];
  const [u, v] = [0, 1, 2].filter((k) => k !== a);
  switch (shape) {
    case 'ball':
      return (p) => sq((p[0] - mid[0]) / r[0]) + sq((p[1] - mid[1]) / r[1]) + sq((p[2] - mid[2]) / r[2]) <= 1.0001;
    case 'dome':
      // Half a ball standing on its flat side (or, flipped, hanging from it).
      return (p) => {
        const t = flip ? 1 - along(p, 1) : along(p, 1);
        return sq((p[0] - mid[0]) / r[0]) + sq(t) + sq((p[2] - mid[2]) / r[2]) <= 1.0001;
      };
    case 'cylinder':
      return (p) => sq((p[u] - mid[u]) / r[u]) + sq((p[v] - mid[v]) / r[v]) <= 1.0001;
    case 'cone':
    case 'pyramid': {
      const round = shape === 'cone';
      return (p) => {
        const t = flip ? 1 - along(p, a) : along(p, a);
        const k = 1 - t;
        const ru = Math.max(0.5, r[u] * k);
        const rv = Math.max(0.5, r[v] * k);
        return round ? sq((p[u] - mid[u]) / ru) + sq((p[v] - mid[v]) / rv) <= 1.0001 : Math.abs(p[u] - mid[u]) <= ru + 1e-4 && Math.abs(p[v] - mid[v]) <= rv + 1e-4;
      };
    }
    case 'roof': {
      // A ridge along the axis (x unless it says z), sloping down both sides.
      const ridge = axis === 'z' ? 2 : 0;
      const across = ridge === 0 ? 2 : 0;
      return (p) => {
        const t = flip ? 1 - along(p, 1) : along(p, 1);
        return Math.abs(p[across] - mid[across]) <= Math.max(0.5, r[across] * (1 - t) + 0.25);
      };
    }
    default:
      return () => true;
  }
}

// The cells of one shape: a list of [x, y, z] (in micro bricks for a micro
// shape, its corners as far out as far).
export function shapeCells(s, far = FAR) {
  const from = point(s?.from, far);
  const to = point(s?.to, far) ?? from;
  if (!from || !to || from.includes(null) || to.includes(null)) return [];
  const shape = SHAPES.includes(s.shape) ? s.shape : 'box';
  if (shape === 'line') {
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), Math.abs(to[2] - from[2]));
    const out = [];
    const seen = new Set();
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      const p = [0, 1, 2].map((k) => Math.round(from[k] + (to[k] - from[k]) * t));
      const key = p.join(',');
      if (!seen.has(key)) {
        seen.add(key);
        out.push(p);
      }
    }
    return out;
  }
  const lo = [0, 1, 2].map((k) => Math.min(from[k], to[k]));
  const hi = [0, 1, 2].map((k) => Math.max(from[k], to[k]));
  if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 80000) return [];
  const inside = insideOf(shape, lo, hi, AXES.includes(s.axis) ? s.axis : 'y', s.flip === true);
  const set = new Set();
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) if (inside([x, y, z])) set.add(key(x, y, z));
  const out = [];
  for (const k of set) {
    const [x, y, z] = k.split(',').map(Number);
    if (s.hollow === true && [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([dx, dy, dz]) => set.has(key(x + dx, y + dy, z + dz)))) continue;
    out.push([x, y, z]);
  }
  return out;
}

// A blueprint as blocks: { name, cells: [[x, y, z, id, part]] in the order to
// build them, micro: its micro bricks as steps of a few at a time, [x, y, z,
// MICRO, part, [gx, gy, gz, colour, ...]] (the block they are in, and up to
// a page's change of them, in micro bricks), in the order to put them down,
// bricks: how many, parts: [{ part, say }], size: [w, h, d], shift: what
// was added to its coordinates to stand it on the ground with its middle at
// 0, 0, floating: the names of parts floating in the air, loose: of parts
// with micro bricks floating, touching no block, looseAt: each such piece in
// words, with its corners on the blueprint's grid, problems: [words] }. cells
// and micro are empty when there is nothing to build (problems says why).
// shift given (a blueprint changed from one built with it): moved by that
// instead, so what stays the same lands where it was.
export function compileDesign(design, { maxBlocks = MAX_BLOCKS, maxSide = MAX_SIDE, maxHeight = MAX_HEIGHT, maxBricks = MAX_MICRO_BRICKS, maxMicroCells = MAX_MICRO_CELLS, shift: given = null } = {}) {
  const N = MICRO_N;
  const problems = [];
  const parts = [];
  const map = new Map();
  // The blocks of micro bricks: { x, y, z, color, part } by cell, a colour
  // (0 for none) and a part for each micro brick in it.
  const grids = new Map();
  const gridAt = (x, y, z) => {
    const g = { x, y, z, color: new Uint8Array(MICRO_CELLS), part: new Uint8Array(MICRO_CELLS) };
    grids.set(`${x},${y},${z}`, g);
    return g;
  };
  const list = Array.isArray(design?.parts) ? design.parts.slice(0, MAX_PARTS) : [];
  let shapes = 0;
  let undrawable = 0;
  const unknown = new Set();
  for (const p of list) {
    const k = parts.length;
    parts.push({ part: typeof p?.part === 'string' ? p.part.slice(0, 40) : `part ${k + 1}`, say: typeof p?.say === 'string' ? p.say : '' });
    for (const s of Array.isArray(p?.shapes) ? p.shapes : []) {
      if (++shapes > MAX_SHAPES) break;
      // In micro bricks (a "color" with no "block" is one too).
      if (s?.micro === true || (s?.block === undefined && typeof s?.color === 'string')) {
        const color = microColorOf(s.color ?? s.block);
        if (color === null) {
          unknown.add(String(s.color ?? s.block));
          continue;
        }
        for (const [gx, gy, gz] of shapeCells(s, FAR * N)) {
          const [x, y, z] = [gx, gy, gz].map((g) => Math.floor(g / N));
          const at = `${x},${y},${z}`;
          let g = grids.get(at);
          if (!g) {
            const b = map.get(at);
            if (b) {
              // Drawn on a block: it turns into micro bricks of its colour.
              const fill = drawnOnAs(b[3]);
              if (!fill) {
                undrawable++;
                continue;
              }
              map.delete(at);
              g = gridAt(x, y, z);
              g.color.fill(fill);
              g.part.fill(b[4]);
            } else if (!color) continue;
            else g = gridAt(x, y, z);
          }
          const j = microIndex(gx - x * N, gy - y * N, gz - z * N);
          g.color[j] = color;
          g.part[j] = k;
        }
        continue;
      }
      const id = blockOf(s?.block);
      if (id === null) {
        unknown.add(String(s?.block));
        continue;
      }
      for (const [x, y, z] of shapeCells(s)) {
        const at = `${x},${y},${z}`;
        // A block over micro bricks takes their place, as air cuts them away.
        grids.delete(at);
        if (id === B.AIR) map.delete(at);
        else map.set(at, [x, y, z, id, k]);
      }
    }
  }
  if (shapes > MAX_SHAPES) problems.push(`only the first ${MAX_SHAPES} shapes are used`);
  if (unknown.size) problems.push(`unknown blocks or colours left out: ${[...unknown].slice(0, 6).join(', ')}`);
  if (undrawable) problems.push(`${undrawable} micro bricks were on blocks nothing can be drawn on (glass, leaves, lamps, doors, furniture...) and are left out`);
  let cells = [...map.values()];
  let micro = [...grids.values()].filter((g) => g.color.some(Boolean));
  const none = { name: '', cells: [], micro: [], bricks: 0, parts, floating: [], loose: [], looseAt: [] };
  if (!cells.length && !micro.length) return { ...none, size: [0, 0, 0], problems: [...problems, 'there are no blocks in it'] };
  if (micro.length > maxMicroCells) return { ...none, size: [0, 0, 0], problems: [...problems, `it has micro bricks in ${micro.length} blocks, more than ${maxMicroCells}: keep micro bricks to the details`] };
  // Stood on the ground, its middle at 0, 0.
  const all = [...cells, ...micro.map((g) => [g.x, g.y, g.z])];
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((c) => c[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...all.map((c) => c[k])));
  const shift = Array.isArray(given) && given.length === 3 && given.every(Number.isInteger) ? given : [-Math.round((lo[0] + hi[0]) / 2), -lo[1], -Math.round((lo[2] + hi[2]) / 2)];
  cells = cells.map(([x, y, z, id, k]) => [x + shift[0], y + shift[1], z + shift[2], id, k]);
  for (const g of micro) [g.x, g.y, g.z] = [g.x + shift[0], g.y + shift[1], g.z + shift[2]];
  const size = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
  if (size[0] > maxSide || size[2] > maxSide || size[1] > maxHeight) {
    return { ...none, size, problems: [...problems, `it is ${size[0]} wide, ${size[1]} tall and ${size[2]} deep, more than ${maxSide} wide or deep or ${maxHeight} tall`] };
  }
  // What floats (before what is inside goes, as that joins it on), a block
  // of micro bricks counting as a block.
  const at = new Map(cells.map((c) => [`${c[0]},${c[1]},${c[2]}`, c[3]]));
  // Micro bricks floating just off it pressed on, as a sticker is.
  let bricks = microBricks(micro, at, parts);
  if (bricks.pieces.length && pressOn(micro, at, bricks.pieces)) {
    micro = micro.filter((g) => g.color.some(Boolean));
    bricks = microBricks(micro, at, parts);
  }
  const floating = floatingParts({ cells: [...cells, ...micro.map((g) => [g.x, g.y, g.z, B.MICRO, g.part[g.color.findIndex(Boolean)]])], parts });
  if (bricks.count > maxBricks) return { ...none, size, problems: [...problems, `it takes ${bricks.count} micro bricks, more than ${maxBricks} (a block drawn on takes 64 for each side that shows): keep micro bricks to the details`] };
  // What nobody can see, inside a solid shape, is left out.
  const hidden = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].every(([dx, dy, dz]) => opaque(at.get(`${x + dx},${y + dy},${z + dz}`) ?? B.AIR)) && (y === 0 || opaque(at.get(`${x},${y - 1},${z}`) ?? B.AIR));
  cells = cells.filter(([x, y, z, id]) => !opaque(id) || !hidden(x, y, z));
  if (cells.length > maxBlocks) return { ...none, size, problems: [...problems, `it takes ${cells.length} blocks, more than ${maxBlocks}`] };
  const name = typeof design?.name === 'string' ? design.name.trim().slice(0, 40) : '';
  // Where each loose piece is, on the blueprint's own grid.
  const back = (g) => g.map((v, k) => v - shift[k] * MICRO_N).join(',');
  const looseAt = bricks.pieces.map(({ parts: names, colors, n, lo, hi }) => `${n} ${colors.map((c) => MICRO_COLOR_NAMES[c - 1]).join(' and ')} micro bricks of the ${names.join(' and ')}, from [${back(lo)}] to [${back(hi)}]`);
  return { name, cells: buildOrder(cells), micro: buildOrder(bricks.steps), bricks: bricks.count, parts, size, shift, floating, loose: bricks.loose, looseAt, problems };
}

// Pieces of micro bricks floating close to the build (microBricks' pieces)
// pressed onto it, as a sticker is pressed on: a face drawn on the front of
// a head's box floats in front of the head where the head is round, all but
// its middle. Each piece goes across its flattest side (a face drawn flat,
// front to back), else the way it touches soonest, within PRESS_FAR: each
// row of it along that way until it touches the build (not the ground); a
// row with nothing ahead goes as far as the nearest that touched. Changes
// grids (compileDesign's, adding to them where it must); whether it moved
// any.
const PRESS_FAR = 3 * MICRO_N;
const PRESS_WAYS = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0]];
function pressOn(grids, at, pieces) {
  const N = MICRO_N;
  const cellOf = (v) => Math.floor(v / N);
  const byCell = new Map(grids.map((g) => [`${g.x},${g.y},${g.z}`, g]));
  const brick = (x, y, z) => {
    const g = byCell.get(`${cellOf(x)},${cellOf(y)},${cellOf(z)}`);
    return g ? [g, microIndex(x - g.x * N, y - g.y * N, z - g.z * N)] : [null, 0];
  };
  // The bricks of the pieces still floating: in the way, but nothing to touch.
  const floating = new Set(pieces.flatMap((p) => p.bricks.map((b) => b.join())));
  let moved = false;
  for (const piece of pieces) {
    const its = new Set(piece.bricks.map((b) => b.join()));
    // Something to touch: a block or a micro brick of the build. In the way:
    // the ground, and another piece still floating.
    const solid = (x, y, z) => {
      if (at.has(`${cellOf(x)},${cellOf(y)},${cellOf(z)}`)) return true;
      const [g, j] = brick(x, y, z);
      return Boolean(g?.color[j]) && !floating.has(`${x},${y},${z}`);
    };
    const inWay = (x, y, z) => y < 0 || (floating.has(`${x},${y},${z}`) && !its.has(`${x},${y},${z}`));
    const size = [0, 1, 2].map((k) => piece.hi[k] - piece.lo[k] + 1);
    let best = null;
    for (const d of PRESS_WAYS) {
      const across = d[0] ? [1, 2] : d[1] ? [0, 2] : [0, 1];
      const rows = new Map();
      for (const b of piece.bricks) {
        const k = `${b[across[0]]},${b[across[1]]}`;
        if (!rows.has(k)) rows.set(k, { at: [b[across[0]], b[across[1]]], bricks: [] });
        rows.get(k).bricks.push(b);
      }
      for (const row of rows.values()) {
        for (let n = 0; n < PRESS_FAR; n++) {
          const next = row.bricks.map(([x, y, z]) => [x + d[0] * (n + 1), y + d[1] * (n + 1), z + d[2] * (n + 1)]);
          if (next.some((q) => solid(...q))) {
            row.go = n;
            break;
          }
          if (next.some((q) => inWay(...q))) break;
        }
      }
      const touch = [...rows.values()].filter((r) => r.go !== undefined);
      if (!touch.length) continue;
      const soonest = Math.min(...touch.map((r) => r.go));
      const thick = size[d[0] ? 0 : d[1] ? 1 : 2];
      if (!best || thick < best.thick || (thick === best.thick && soonest < best.soonest)) best = { d, rows: [...rows.values()], touch, soonest, thick };
    }
    if (!best) continue;
    const { d } = best;
    const moves = [];
    for (const row of best.rows) {
      // A row with nothing ahead: as far as the nearest one that touched.
      const go = row.go ?? best.touch.reduce((a, r) => (Math.hypot(r.at[0] - row.at[0], r.at[1] - row.at[1]) < Math.hypot(a.at[0] - row.at[0], a.at[1] - row.at[1]) ? r : a)).go;
      for (const [x, y, z] of row.bricks) moves.push([...brick(x, y, z), [x + d[0] * go, y + d[1] * go, z + d[2] * go]]);
    }
    const put = moves.map(([g, j, to]) => [to, g.color[j], g.part[j]]);
    for (const [g, j] of moves) [g.color[j], g.part[j]] = [0, 0];
    for (const [[x, y, z], color, part] of put) {
      let [g, j] = brick(x, y, z);
      if (!g) {
        g = { x: cellOf(x), y: cellOf(y), z: cellOf(z), color: new Uint8Array(MICRO_CELLS), part: new Uint8Array(MICRO_CELLS) };
        grids.push(g);
        byCell.set(`${g.x},${g.y},${g.z}`, g);
        j = microIndex(x - g.x * N, y - g.y * N, z - g.z * N);
      }
      [g.color[j], g.part[j]] = [color, part];
    }
    for (const k of its) floating.delete(k);
    moved = true;
  }
  return moved;
}

// The micro bricks of a build's blocks of them (compileDesign's grids, its
// blocks by cell in at), as steps of up to a page's change at a time: each
// block's bricks of each part from the bottom up, [x, y, z, MICRO, part,
// [gx, gy, gz, colour, ...]]. What nobody can see is left out. With them:
// count, and the micro bricks floating, touching neither a block nor the
// ground through the others: loose, the parts they are of, and pieces, each
// piece's { parts, colors, n, lo, hi, bricks: [[gx, gy, gz]] }.
function microBricks(grids, at, parts) {
  const N = MICRO_N;
  // Cells by number, for speed: a build's cells are well within ±256.
  const key = (x, y, z) => ((x + 256) * 512 + (y + 256)) * 512 + (z + 256);
  const byCell = new Map(grids.map((g) => [key(g.x, g.y, g.z), g]));
  const blocks = new Map([...at].map(([k, id]) => [key(...k.split(',').map(Number)), id]));
  const cellOf = (v) => Math.floor(v / N);
  const gridOf = (gx, gy, gz) => byCell.get(key(cellOf(gx), cellOf(gy), cellOf(gz)));
  const colorAt = (gx, gy, gz) => {
    const g = gridOf(gx, gy, gz);
    return g ? g.color[microIndex(gx - g.x * N, gy - g.y * N, gz - g.z * N)] : 0;
  };
  const blockAt = (gx, gy, gz) => blocks.get(key(cellOf(gx), cellOf(gy), cellOf(gz))) ?? B.AIR;
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // Floating: flooded from every brick on the ground or beside a block.
  const seen = new Map(grids.map((g) => [g, new Uint8Array(MICRO_CELLS)]));
  const queue = [];
  const visit = (gx, gy, gz) => {
    const g = gridOf(gx, gy, gz);
    if (!g) return false;
    const j = microIndex(gx - g.x * N, gy - g.y * N, gz - g.z * N);
    if (!g.color[j] || seen.get(g)[j]) return false;
    seen.get(g)[j] = 1;
    queue.push([gx, gy, gz]);
    return true;
  };
  const each = (fn) => {
    for (const g of grids) for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (g.color[microIndex(i, j, k)]) fn(g, g.x * N + i, g.y * N + j, g.z * N + k, microIndex(i, j, k));
  };
  const spread = (piece = null) => {
    while (queue.length) {
      const [x, y, z] = queue.pop();
      piece?.push([x, y, z]);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (dx || dy || dz) visit(x + dx, y + dy, z + dz);
    }
  };
  each((g, gx, gy, gz) => {
    if (gy === 0 || SIDES.some(([dx, dy, dz]) => blockAt(gx + dx, gy + dy, gz + dz) !== B.AIR)) visit(gx, gy, gz);
  });
  spread();
  // Each piece touching nothing (but a sparkle or two), with its parts,
  // colours and corners, for the designer to find it.
  const pieces = [];
  each((g, gx, gy, gz, j) => {
    if (seen.get(g)[j]) return;
    const piece = [];
    visit(gx, gy, gz);
    spread(piece);
    if (piece.length < MICRO_FLOAT_BITS) return;
    const names = new Set();
    const colors = new Set();
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const b of piece) {
      const h = gridOf(...b);
      const m = microIndex(b[0] - h.x * N, b[1] - h.y * N, b[2] - h.z * N);
      names.add(parts[h.part[m]]?.part ?? 'a part');
      colors.add(h.color[m]);
      for (let k = 0; k < 3; k++) [lo[k], hi[k]] = [Math.min(lo[k], b[k]), Math.max(hi[k], b[k])];
    }
    pieces.push({ parts: [...names], colors: [...colors], n: piece.length, lo, hi, bricks: piece });
  });
  // What shows: a brick with a side open to the air.
  const shows = (gx, gy, gz) => SIDES.some(([dx, dy, dz]) => {
    if (gy + dy < 0) return false;
    if (colorAt(gx + dx, gy + dy, gz + dz)) return false;
    return !opaque(blockAt(gx + dx, gy + dy, gz + dz));
  });
  const steps = [];
  let count = 0;
  for (const g of grids) {
    const byPart = new Map();
    // From the bottom up, row by row.
    for (let j = 0; j < N; j++) {
      for (let k = 0; k < N; k++) {
        for (let i = 0; i < N; i++) {
          const m = microIndex(i, j, k);
          const c = g.color[m];
          const [gx, gy, gz] = [g.x * N + i, g.y * N + j, g.z * N + k];
          if (!c || !shows(gx, gy, gz)) continue;
          if (!byPart.has(g.part[m])) byPart.set(g.part[m], []);
          byPart.get(g.part[m]).push(gx, gy, gz, c);
          count++;
        }
      }
    }
    for (const [part, v] of byPart) for (let i = 0; i < v.length; i += MAX_MICRO_EDIT * 4) steps.push([g.x, g.y, g.z, B.MICRO, part, v.slice(i, i + MAX_MICRO_EDIT * 4)]);
  }
  return { steps, count, loose: [...new Set(pieces.flatMap((p) => p.parts))], pieces };
}

// The 26 cells around one: by a face, an edge or a corner.
const AROUND = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dz) => [dx, dy, dz]))).filter((d) => d.some(Boolean));

// Fewer blocks than this floating together are a sparkle or a star, there
// to float (the guide says they may), not a part that came loose.
export const FLOAT_BITS = 8;

// The parts of a build ({ cells, parts }, all its cells) with blocks
// floating in the air: touching nothing that stands on the ground, through
// the blocks next to them. A block touching another only at an edge or a
// corner is joined on, as it looks (a slanting line is drawn so). Their
// names, or [] when everything stands but for little bits (FLOAT_BITS).
export function floatingParts({ cells, parts }) {
  const key = (c) => `${c[0]},${c[1]},${c[2]}`;
  const at = new Map(cells.map((c) => [key(c), c]));
  const seen = new Set();
  // Every block joined to the ones in queue, through the blocks around.
  const spread = (queue, found = null) => {
    while (queue.length) {
      const [x, y, z] = queue.pop();
      for (const [dx, dy, dz] of AROUND) {
        const k = `${x + dx},${y + dy},${z + dz}`;
        if (seen.has(k) || !at.has(k)) continue;
        seen.add(k);
        queue.push(at.get(k));
        found?.push(at.get(k));
      }
    }
  };
  const ground = cells.filter((c) => c[1] === 0);
  for (const c of ground) seen.add(key(c));
  spread([...ground]);
  // What is left floats, in pieces: big ones name their parts.
  const names = new Set();
  for (const c of cells) {
    if (seen.has(key(c))) continue;
    seen.add(key(c));
    const piece = [c];
    spread([c], piece);
    if (piece.length >= FLOAT_BITS) for (const p of piece) names.add(parts[p[4]]?.part ?? `part ${p[4] + 1}`);
  }
  return [...names];
}

// Cells ([x, y, z, id, part]) in the order a person builds them: part by
// part, each from the ground up, every layer a walk from block to nearest
// block, starting next to where the last one went.
export function buildOrder(cells) {
  const out = [];
  const groups = new Map();
  for (const c of cells) {
    const key = c[4] * 1000 + c[1];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  let last = null;
  for (const key of [...groups.keys()].sort((a, b) => a - b)) {
    const left = groups.get(key);
    // Begin at the block nearest the last one put down (or the front left).
    let i = 0;
    let best = Infinity;
    for (let k = 0; k < left.length; k++) {
      const c = left[k];
      const d = last ? Math.abs(c[0] - last[0]) + Math.abs(c[2] - last[2]) + Math.abs(c[1] - last[1]) * 0.5 : c[2] * 100 + c[0];
      if (d < best) {
        best = d;
        i = k;
      }
    }
    while (left.length) {
      const c = left[i];
      left[i] = left[left.length - 1];
      left.pop();
      out.push(c);
      last = c;
      i = 0;
      best = Infinity;
      for (let k = 0; k < left.length; k++) {
        const o = left[k];
        const d = Math.abs(o[0] - c[0]) + Math.abs(o[2] - c[2]);
        if (d < best) {
          best = d;
          i = k;
          if (d <= 1) break;
        }
      }
    }
  }
  return out;
}

// The model's instructions for designing, with one small worked example.
export const DESIGN_GUIDE = `You design builds for Kids World, a cozy 3D block game for children: models made of 1-metre toy blocks, like LEGO or voxel art, with tiny micro bricks for the details.

THE GRID
- x runs left to right, y up (y = 0 is the first layer standing on the ground), z from the FRONT (small z, where the children stand and look from) to the BACK (big z).
- A door, a face, the front of a car or an animal's head looks to the front (small z) unless something else makes more sense.

SHAPES
Each shape fills the box between two corners "from" and "to" (both corners included, so from [0,0,0] to [3,1,2] is 4 wide, 2 tall, 3 deep) with one block:
- box: the whole box. Walls, floors, legs, beams.
- ball: the ball (or egg shape) that fits in the box. Heads, bodies, tree tops, clouds.
- dome: the top half of a ball standing on the bottom of the box ("flip": true hangs it down). Roofs of round towers, igloos, jelly fish.
- cylinder: a round pillar that fits in the box, along "axis" (y = standing up, the default; x or z = lying down, like a log or a wheel).
- cone: a cone with its round base at the low end of "axis" (its smaller x, y or z, whichever of "from" and "to" has it) and its point at the high end ("flip": true points it the other way: down, or to the smaller x or z). Tower roofs, pine trees, horns, carrots, beaks.
- pyramid: like a cone, but square.
- roof: a sloping house roof filling the box, its ridge along "axis" (x, the default, or z).
- line: a line of blocks from "from" to "to", even slanting. Poles, tails, antennas, legs of a spider, the edges of a frame.
"hollow": true keeps only the outside skin of a shape (a hollow house, a hollow ball); use it for big shapes with a room inside.
Shapes are put down in the order listed, each over what is there: a later shape with "block": "air" cuts away (doors, windows, rooms, a mouth).

PARTS
Group the shapes in parts, in the order a person would build them: from the ground up, big shapes first, small details (eyes, windows, flowers, lamps) last. Give each part a short name, and in "say" a few cheerful words to say to your friends as you start it: always for the first part, then for about one part in three ("" for the rest).

MAKE IT GREAT
- Make it look like the thing at a glance: get the outline and the proportions right, and give it the details that make it what it is (a T. rex's big head, small arms and long tail; a car's wheels and windows; a castle's towers and battlements).
- Pick 2 to 4 main colours that suit it, and a few for details. Lamps or star blocks make it glow at night.
- Draw its small details in micro bricks (see below), always, without being asked: a face (eyes, a nose, a smile, whiskers), buttons, spots and stripes, window frames, a name or a word on a sign. A detail a whole block would make clumsy is a micro detail.
- Sizes: small is about 6 to 10 blocks across, medium about 12 to 18, big about 20 to 30. Never more than ${MAX_SIDE} wide or deep or ${MAX_HEIGHT} tall, and at most about ${MAX_BLOCKS} blocks: make big solid shapes hollow.
- Everything must touch: no floating bits, except clouds, balloons or stars meant to float.
- Something to do in it or on it is fun: a door to go in, a room, stairs, a slide, a trampoline, a lookout on top.

BLOCKS
air, ${BLOCK_NAMES.join(', ')}.
Furniture (doors, tables, chairs, sofa, bed, bookshelf...) faces the front. A door is one block wide and two tall: a box of "oak door" from [x,y,z] to [x,y+1,z], with y the first layer above the floor (y = 1 over a floor at y = 0, or y = 0 straight on the ground).

MICRO BRICKS
Tiny bricks, 8 to a block's side, in their own colours.
- A micro shape has "micro": true and a "color" instead of a "block"; every shape works in micro bricks too. Its "from" and "to" count micro bricks on the same grid, 8 to a block: the block at [x,y,z] holds micro bricks [8x..8x+7, 8y..8y+7, 8z..8z+7]. So [0,0,0] to [7,7,7] is exactly the block at [0,0,0], micro y = 0 is on the ground, and the front of a block at z = 0 is micro z = 0.
- Draw on a block: micro bricks inside a block of bricks (or stone, planks, logs, snow, sand, grass...) turn that block into micro bricks of its own colour, with yours drawn in. Eyes on the front of a head whose front is at z = 0 go at micro z = 0, on its front layer. Or stand a detail in the air just in front of a block (micro z = -1) to make it stick out.
- Glass, leaves, lamps, star blocks, doors and furniture cannot be drawn on.
- Micro bricks must touch a block, the ground or each other: none floating in the air. Keep the front of a door clear: a block with micro bricks in it is solid.
- Keep micro bricks for the details, about ${MAX_MICRO_BRICKS} at most: a block drawn on costs 64 for each side of it that shows. Only when the build is to be made of micro bricks, make all of it of them, toy-sized: 1 to 4 blocks across and tall (8 to 32 micro bricks). Otherwise build it of blocks, with its small details in micro bricks.
- Colours: ${MICRO_COLOR_NAMES.join(', ')}. "air" cuts micro bricks away.

EXAMPLE of micro bricks: a robot's face, drawn on the front (z = 0) of its head, a box of gray brick from [-2,4,0] to [2,7,3]. The head is micro x -16 to 23 (its middle at 3.5) and micro y 32 to 63.
{"part": "face", "say": "Now a happy face!", "shapes": [
 {"shape": "box", "micro": true, "from": [-7,50,0], "to": [-4,53,0], "color": "black"},
 {"shape": "box", "micro": true, "from": [11,50,0], "to": [14,53,0], "color": "black"},
 {"shape": "box", "micro": true, "from": [-2,39,0], "to": [9,40,0], "color": "red"},
 {"shape": "box", "micro": true, "from": [-4,41,0], "to": [-3,42,0], "color": "red"},
 {"shape": "box", "micro": true, "from": [10,41,0], "to": [11,42,0], "color": "red"}
]}

EXAMPLE: a small red house, 7 wide and 7 deep.
{"name": "Cozy Cottage", "parts": [
 {"part": "floor", "say": "First the floor!", "shapes": [{"shape": "box", "from": [-3,0,0], "to": [3,0,6], "block": "planks"}]},
 {"part": "walls", "say": "", "shapes": [{"shape": "box", "from": [-3,1,0], "to": [3,4,6], "block": "red brick", "hollow": true}, {"shape": "box", "from": [-2,1,1], "to": [2,4,5], "block": "air"}, {"shape": "box", "from": [0,1,0], "to": [0,2,0], "block": "oak door"}, {"shape": "box", "from": [-2,2,0], "to": [-1,3,0], "block": "glass"}, {"shape": "box", "from": [1,2,0], "to": [2,3,0], "block": "glass"}]},
 {"part": "roof", "say": "Now a roof on top!", "shapes": [{"shape": "roof", "from": [-4,5,-1], "to": [4,8,7], "block": "blue brick", "axis": "z"}, {"shape": "roof", "from": [-3,5,0], "to": [3,7,6], "block": "air", "axis": "z"}]},
 {"part": "chimney", "say": "", "shapes": [{"shape": "box", "from": [2,6,4], "to": [2,9,4], "block": "stone"}]},
 {"part": "inside", "say": "", "shapes": [{"shape": "box", "from": [-2,1,5], "to": [-2,1,5], "block": "bed"}, {"shape": "box", "from": [0,4,3], "to": [0,4,3], "block": "lamp"}]}
]}`;
