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
import * as B from '../public/js/shared/blocks.js';

export const SHAPES = ['box', 'ball', 'dome', 'cylinder', 'cone', 'pyramid', 'roof', 'line'];
export const AXES = ['y', 'x', 'z'];
// How big a build may be, along the ground and up, and in blocks (after
// what nobody can see inside is left out).
export const MAX_SIDE = 40;
export const MAX_HEIGHT = 40;
export const MAX_BLOCKS = 3500;
// The most shapes and parts a blueprint is read for.
const MAX_SHAPES = 160;
const MAX_PARTS = 24;
const FAR = 64;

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

const POINT = { type: 'array', items: { type: 'integer' }, minItems: 3, maxItems: 3 };
// One shape of a blueprint, as the model writes it.
export const SHAPE_SCHEMA = {
  type: 'object',
  properties: {
    shape: { type: 'string', enum: SHAPES },
    from: POINT,
    to: POINT,
    block: { type: 'string', enum: ['air', ...BLOCK_NAMES] },
    hollow: { type: 'boolean' },
    axis: { type: 'string', enum: AXES },
    flip: { type: 'boolean' },
  },
  required: ['shape', 'from', 'to', 'block'],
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

const int = (v) => (Number.isFinite(v) ? Math.max(-FAR, Math.min(FAR, Math.round(v))) : null);
const point = (p) => (Array.isArray(p) && p.length === 3 ? p.map(int) : null);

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

// The cells of one shape: a list of [x, y, z].
export function shapeCells(s) {
  const from = point(s?.from);
  const to = point(s?.to) ?? from;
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
// build them, parts: [{ part, say }], size: [w, h, d], shift: what was
// added to its coordinates to stand it on the ground with its middle at 0,
// 0, floating: the names of parts floating in the air, problems: [words] }.
// cells is empty when there is nothing to build (problems says why). shift
// given (a blueprint changed from one built with it): moved by that instead,
// so what stays the same lands where it was.
export function compileDesign(design, { maxBlocks = MAX_BLOCKS, maxSide = MAX_SIDE, maxHeight = MAX_HEIGHT, shift: given = null } = {}) {
  const problems = [];
  const parts = [];
  const map = new Map();
  const list = Array.isArray(design?.parts) ? design.parts.slice(0, MAX_PARTS) : [];
  let shapes = 0;
  const unknown = new Set();
  for (const p of list) {
    const k = parts.length;
    parts.push({ part: typeof p?.part === 'string' ? p.part.slice(0, 40) : `part ${k + 1}`, say: typeof p?.say === 'string' ? p.say : '' });
    for (const s of Array.isArray(p?.shapes) ? p.shapes : []) {
      if (++shapes > MAX_SHAPES) break;
      const id = blockOf(s?.block);
      if (id === null) {
        unknown.add(String(s?.block));
        continue;
      }
      for (const [x, y, z] of shapeCells(s)) {
        const at = `${x},${y},${z}`;
        if (id === B.AIR) map.delete(at);
        else map.set(at, [x, y, z, id, k]);
      }
    }
  }
  if (shapes > MAX_SHAPES) problems.push(`only the first ${MAX_SHAPES} shapes are used`);
  if (unknown.size) problems.push(`unknown blocks left out: ${[...unknown].slice(0, 6).join(', ')}`);
  let cells = [...map.values()];
  if (!cells.length) return { name: '', cells: [], parts, size: [0, 0, 0], floating: [], problems: [...problems, 'there are no blocks in it'] };
  // Stood on the ground, its middle at 0, 0.
  const lo = [0, 1, 2].map((k) => Math.min(...cells.map((c) => c[k])));
  const hi = [0, 1, 2].map((k) => Math.max(...cells.map((c) => c[k])));
  const shift = Array.isArray(given) && given.length === 3 && given.every(Number.isInteger) ? given : [-Math.round((lo[0] + hi[0]) / 2), -lo[1], -Math.round((lo[2] + hi[2]) / 2)];
  cells = cells.map(([x, y, z, id, k]) => [x + shift[0], y + shift[1], z + shift[2], id, k]);
  const size = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
  if (size[0] > maxSide || size[2] > maxSide || size[1] > maxHeight) {
    return { name: '', cells: [], parts, size, floating: [], problems: [...problems, `it is ${size[0]} wide, ${size[1]} tall and ${size[2]} deep, more than ${maxSide} wide or deep or ${maxHeight} tall`] };
  }
  // What floats (before what is inside goes, as that joins it on).
  const floating = floatingParts({ cells, parts });
  // What nobody can see, inside a solid shape, is left out.
  const at = new Map(cells.map((c) => [`${c[0]},${c[1]},${c[2]}`, c[3]]));
  const hidden = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].every(([dx, dy, dz]) => opaque(at.get(`${x + dx},${y + dy},${z + dz}`) ?? B.AIR)) && (y === 0 || opaque(at.get(`${x},${y - 1},${z}`) ?? B.AIR));
  cells = cells.filter(([x, y, z, id]) => !opaque(id) || !hidden(x, y, z));
  if (cells.length > maxBlocks) return { name: '', cells: [], parts, size, floating: [], problems: [...problems, `it takes ${cells.length} blocks, more than ${maxBlocks}`] };
  const name = typeof design?.name === 'string' ? design.name.trim().slice(0, 40) : '';
  return { name, cells: buildOrder(cells), parts, size, shift, floating, problems };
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
export const DESIGN_GUIDE = `You design builds for Kids World, a cozy 3D block game for children: models made of 1-metre toy blocks, like LEGO or voxel art.

THE GRID
- x runs left to right, y up (y = 0 is the first layer standing on the ground), z from the FRONT (small z, where the children stand and look from) to the BACK (big z).
- A door, a face, the front of a car or an animal's head looks to the front (small z) unless something else makes more sense.

SHAPES
Each shape fills the box between two corners "from" and "to" (both corners included, so from [0,0,0] to [3,1,2] is 4 wide, 2 tall, 3 deep) with one block:
- box: the whole box. Walls, floors, legs, beams.
- ball: the ball (or egg shape) that fits in the box. Heads, bodies, tree tops, clouds.
- dome: the top half of a ball standing on the bottom of the box ("flip": true hangs it down). Roofs of round towers, igloos, jelly fish.
- cylinder: a round pillar that fits in the box, along "axis" (y = standing up, the default; x or z = lying down, like a log or a wheel).
- cone: a cone with its round base at the start of "axis" and its point at the end ("flip": true points it the other way). Tower roofs, pine trees, horns, carrots.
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
- Sizes: small is about 6 to 10 blocks across, medium about 12 to 18, big about 20 to 30. Never more than ${MAX_SIDE} wide or deep or ${MAX_HEIGHT} tall, and at most about ${MAX_BLOCKS} blocks: make big solid shapes hollow.
- Everything must touch: no floating bits, except clouds, balloons or stars meant to float.
- Something to do in it or on it is fun: a door to go in, a room, stairs, a slide, a trampoline, a lookout on top.

BLOCKS
air, ${BLOCK_NAMES.join(', ')}.
Furniture (doors, tables, chairs, sofa, bed, bookshelf...) faces the front. A door is one block wide and two tall: a box of "oak door" from [x,y,z] to [x,y+1,z], with y the first layer above the floor (y = 1 over a floor at y = 0, or y = 0 straight on the ground).

EXAMPLE: a small red house, 7 wide and 7 deep.
{"name": "Cozy Cottage", "parts": [
 {"part": "floor", "say": "First the floor!", "shapes": [{"shape": "box", "from": [-3,0,0], "to": [3,0,6], "block": "planks"}]},
 {"part": "walls", "say": "", "shapes": [{"shape": "box", "from": [-3,1,0], "to": [3,4,6], "block": "red brick", "hollow": true}, {"shape": "box", "from": [-2,1,1], "to": [2,4,5], "block": "air"}, {"shape": "box", "from": [0,1,0], "to": [0,2,0], "block": "oak door"}, {"shape": "box", "from": [-2,2,0], "to": [-1,3,0], "block": "glass"}, {"shape": "box", "from": [1,2,0], "to": [2,3,0], "block": "glass"}]},
 {"part": "roof", "say": "Now a roof on top!", "shapes": [{"shape": "roof", "from": [-4,5,-1], "to": [4,8,7], "block": "blue brick", "axis": "z"}, {"shape": "roof", "from": [-3,5,0], "to": [3,7,6], "block": "air", "axis": "z"}]},
 {"part": "chimney", "say": "", "shapes": [{"shape": "box", "from": [2,6,4], "to": [2,9,4], "block": "stone"}]},
 {"part": "inside", "say": "", "shapes": [{"shape": "box", "from": [-2,1,5], "to": [-2,1,5], "block": "bed"}, {"shape": "box", "from": [0,4,3], "to": [0,4,3], "block": "lamp"}]}
]}`;
