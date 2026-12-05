// Micro bricks: tiny bricks, MICRO_N to a block's side, for the details a
// whole brick is too big for (a face, a window frame, a flower, a sign).
// A cell holding any is a MICRO block (blocks.js), and what is in it is the
// world's (world.micro: the cell's index to MICRO_CELLS bytes, each a colour
// of MICRO_COLORS, 0 for none). The 🔬 Micro tool adds, takes away and paints
// them, a plate of them at a time (microBrush), and the room keeps, saves and
// passes them on (room.js micro), as it does a drawing board's picture.
//
// A micro brick is named by where it is in the whole world, in micro bricks:
// [gx, gy, gz], so block (x, y, z) holds gx from x * MICRO_N up to the next.
import { AIR, MICRO, OPAQUE } from './blocks.js';
import { raycast } from './raycast.js';
import { base64ToBytes, bytesToBase64 } from './world.js';

export const MICRO_N = 8;
export const MICRO_CELLS = MICRO_N * MICRO_N * MICRO_N;
// How many blocks of micro bricks an island keeps, and how many micro bricks
// one change may touch (a Big plate is 4 by 4).
export const MAX_MICRO = 4096;
export const MAX_MICRO_EDIT = 64;

// The colours, 1 on (0 is no brick): the toy bricks' sixteen first, then
// what details want — black for eyes, skin tones, gold and the like.
export const MICRO_COLORS = [
  null,
  ['red', 'Red', '#e8453c'],
  ['orange', 'Orange', '#f59331'],
  ['yellow', 'Yellow', '#fcd535'],
  ['lime', 'Lime', '#9bd44a'],
  ['green', 'Green', '#35a852'],
  ['teal', 'Teal', '#2fc1b3'],
  ['sky', 'Sky Blue', '#62c4f5'],
  ['blue', 'Blue', '#3a73d8'],
  ['purple', 'Purple', '#8c5bd6'],
  ['lavender', 'Lavender', '#c3a9f2'],
  ['pink', 'Pink', '#f47fb8'],
  ['white', 'White', '#f7f5ef'],
  ['gray', 'Gray', '#a3a7ad'],
  ['charcoal', 'Charcoal', '#4a4e57'],
  ['brown', 'Brown', '#8b5a3c'],
  ['tan', 'Tan', '#e2c393'],
  ['black', 'Black', '#1c1d22'],
  ['peach', 'Peach', '#f6c9a8'],
  ['cocoa', 'Cocoa', '#6b4430'],
  ['gold', 'Gold', '#e0b23a'],
  ['silver', 'Silver', '#cfd5dc'],
  ['dark-green', 'Dark Green', '#1f6b3a'],
  ['navy', 'Navy', '#24306b'],
  ['maroon', 'Maroon', '#8a2333'],
];
export const MICRO_COLOR_COUNT = MICRO_COLORS.length - 1;
export const MICRO_RGB = MICRO_COLORS.map((c) => (c ? [1, 3, 5].map((i) => parseInt(c[2].slice(i, i + 2), 16)) : [0, 0, 0]));

export const MICRO_MODES = [
  { key: 'add', name: 'Add', icon: '➕' },
  { key: 'remove', name: 'Take away', icon: '➖' },
  { key: 'paint', name: 'Paint', icon: '🎨' },
];
// How wide a plate each size puts down, takes away or paints.
export const MICRO_SIZES = [1, 2, 4];

// A micro brick's place in its block's bytes.
export const microIndex = (i, j, k) => i + MICRO_N * (j + MICRO_N * k);

const cellOf = (g) => Math.floor(g / MICRO_N);
const inCell = (g) => g - cellOf(g) * MICRO_N;

// The colour of the micro brick at [gx, gy, gz] (0 for none). A whole
// opaque block counts as filled (-1), so what touches it is not drawn.
export function microAt(world, gx, gy, gz) {
  const x = cellOf(gx);
  const y = cellOf(gy);
  const z = cellOf(gz);
  const id = world.get(x, y, z);
  if (id === MICRO) {
    const grid = world.micro.get(world.index(x, y, z));
    return grid ? grid[microIndex(inCell(gx), inCell(gy), inCell(gz))] : 0;
  }
  return OPAQUE[id] ? -1 : 0;
}

// ---------------------------------------------------------------- saving

// A block's micro bricks as text: runs of (length, colour) bytes, base64.
export function encodeMicro(grid) {
  const out = [];
  for (let i = 0; i < MICRO_CELLS; ) {
    const c = grid[i];
    let n = 1;
    while (i + n < MICRO_CELLS && n < 255 && grid[i + n] === c) n++;
    out.push(n, c);
    i += n;
  }
  return bytesToBase64(Uint8Array.from(out));
}

// The bytes back, or null if the text is not a whole block of them.
export function decodeMicro(text) {
  if (typeof text !== 'string' || text.length > 2048) return null;
  const bytes = base64ToBytes(text);
  const grid = new Uint8Array(MICRO_CELLS);
  let at = 0;
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const n = bytes[i];
    const c = bytes[i + 1];
    if (n < 1 || at + n > MICRO_CELLS || c > MICRO_COLOR_COUNT) return null;
    grid.fill(c, at, at + n);
    at += n;
  }
  return at === MICRO_CELLS ? grid : null;
}

export const isEmptyMicro = (grid) => grid.every((c) => c === 0);

// Every block of micro bricks as [x, y, z, text] rows.
export function packMicro(world) {
  const rows = [];
  for (const [k, grid] of world.micro) {
    const y = k % world.H;
    const z = Math.floor(k / world.H) % world.D;
    const x = Math.floor(k / (world.H * world.D));
    rows.push([x, y, z, encodeMicro(grid)]);
  }
  return rows;
}

// The rows put back into the world's MICRO blocks (anything that does not
// fit is left out). A MICRO block left without any is taken away.
export function unpackMicro(world, rows) {
  world.micro.clear();
  for (const row of Array.isArray(rows) ? rows.slice(0, MAX_MICRO) : []) {
    if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger)) continue;
    const [x, y, z, text] = row;
    if (world.get(x, y, z) !== MICRO) continue;
    const grid = decodeMicro(text);
    if (grid && !isEmptyMicro(grid)) world.micro.set(world.index(x, y, z), grid);
  }
  for (let k = 0; k < world.blocks.length; k++) if (world.blocks[k] === MICRO && !world.micro.has(k)) world.blocks[k] = AIR;
}

// ---------------------------------------------------------------- changes

// A change as sent: flat [gx, gy, gz, colour, ...], at most MAX_MICRO_EDIT,
// or null.
export function validMicro(world, v) {
  if (!Array.isArray(v) || v.length % 4 !== 0 || v.length === 0 || v.length / 4 > MAX_MICRO_EDIT) return null;
  for (let i = 0; i < v.length; i += 4) {
    const [gx, gy, gz, c] = [v[i], v[i + 1], v[i + 2], v[i + 3]];
    if (![gx, gy, gz, c].every(Number.isInteger) || c < 0 || c > MICRO_COLOR_COUNT) return null;
    if (!world.inBounds(cellOf(gx), cellOf(gy), cellOf(gz)) || cellOf(gy) === 0) return null;
  }
  return v;
}

// Puts a change into the world. A micro brick goes only into a MICRO block or
// into air (which becomes one, unless the island has all it can keep or
// may(x, y, z) says no); a block left with none turns back into air.
// Returns { done: the micro bricks changed, [gx, gy, gz, colour, ...],
// cells: the blocks changed, [x, y, z, block, ...] }; world.onMicro(x, y, z)
// hears of every block whose micro bricks changed.
export function applyMicro(world, v, may = null) {
  const done = [];
  const touched = new Map();
  for (let i = 0; i < v.length; i += 4) {
    const [gx, gy, gz, c] = [v[i], v[i + 1], v[i + 2], v[i + 3]];
    const x = cellOf(gx);
    const y = cellOf(gy);
    const z = cellOf(gz);
    if (!world.inBounds(x, y, z) || y === 0) continue;
    const k = world.index(x, y, z);
    let grid = world.micro.get(k);
    const id = world.blocks[k];
    if (id !== MICRO || !grid) {
      if (c === 0 || id !== AIR || world.micro.size >= MAX_MICRO || (may && !may(x, y, z))) continue;
      grid = new Uint8Array(MICRO_CELLS);
      world.micro.set(k, grid);
      world.set(x, y, z, MICRO);
    }
    const j = microIndex(inCell(gx), inCell(gy), inCell(gz));
    if (grid[j] === c) continue;
    grid[j] = c;
    done.push(gx, gy, gz, c);
    touched.set(k, [x, y, z]);
  }
  const cells = [];
  for (const [k, [x, y, z]] of touched) {
    const grid = world.micro.get(k);
    if (grid && isEmptyMicro(grid)) world.set(x, y, z, AIR);
    cells.push(x, y, z, world.blocks[k]);
    world.onMicro?.(x, y, z);
  }
  return { done, cells };
}

// What is there now at each micro brick of a change, as the change would put
// it: to put a page's copy right after the room said no.
export function currentMicro(world, v) {
  const out = [];
  for (let i = 0; i < v.length; i += 4) out.push(v[i], v[i + 1], v[i + 2], Math.max(0, microAt(world, v[i], v[i + 1], v[i + 2])));
  return out;
}

// ---------------------------------------------------------------- aiming

// The ray (as raycast.js's, its direction a unit vector) into the grid: a
// hit as raycast's, and with it `micro`, the micro brick met
// { g: [gx, gy, gz], n: [nx, ny, nz] } — inside a MICRO block, the first
// micro brick it meets there (a MICRO block it only passes through does not
// stop it); on any other block, the micro brick of it just under the point
// hit, as if it were made of them.
export function microRaycast(world, ox, oy, oz, dx, dy, dz, maxDist, stopAt) {
  const len = Math.hypot(dx, dy, dz);
  if (!(len > 0)) return null;
  dx /= len;
  dy /= len;
  dz /= len;
  let micro = null;
  const hit = raycast(world, ox, oy, oz, dx, dy, dz, maxDist, (id, x, y, z, start, dist) => {
    if (id !== MICRO) return stopAt(id, x, y, z, start, dist);
    micro = walkCell(world, x, y, z, ox + dx * dist, oy + dy * dist, oz + dz * dist, dx, dy, dz);
    return Boolean(micro);
  });
  if (!hit) return null;
  if (hit.id !== MICRO) {
    const px = ox + dx * hit.dist;
    const py = oy + dy * hit.dist;
    const pz = oz + dz * hit.dist;
    const n = [hit.nx, hit.ny, hit.nz];
    // Just inside the block hit, and not past its sides.
    const g = [px, py, pz].map((p, a) => {
      const cell = [hit.x, hit.y, hit.z][a];
      return Math.min(cell * MICRO_N + MICRO_N - 1, Math.max(cell * MICRO_N, Math.floor((p - n[a] * 1e-4) * MICRO_N)));
    });
    micro = { g, n };
  }
  return { ...hit, micro };
}

// One block's micro bricks walked through from the point the ray came in at,
// micro brick by micro brick: the first one there, or null.
function walkCell(world, x, y, z, px, py, pz, dx, dy, dz) {
  const grid = world.micro.get(world.index(x, y, z));
  if (!grid) return null;
  const N = MICRO_N;
  const o = [px * N - x * N, py * N - y * N, pz * N - z * N];
  const d = [dx, dy, dz];
  const g = o.map((v, a) => Math.min(N - 1, Math.max(0, Math.floor(v))));
  const step = d.map((v) => (v > 0 ? 1 : -1));
  const tDelta = d.map((v) => (v !== 0 ? Math.abs(1 / v) : Infinity));
  const tMax = d.map((v, a) => (v !== 0 ? (v > 0 ? g[a] + 1 - o[a] : o[a] - g[a]) * tDelta[a] : Infinity));
  // Which side it came in by: the side of the block it crossed last.
  let n = [0, 0, 0];
  const edge = o.map((v) => Math.min(Math.abs(v), Math.abs(N - v)));
  const a0 = edge.indexOf(Math.min(...edge));
  if (edge[a0] < 1e-3) n[a0] = -step[a0];
  for (let i = 0; i < 3 * N + 3; i++) {
    if (grid[microIndex(g[0], g[1], g[2])]) {
      if (!n.some(Boolean)) n = [0, 1, 0];
      return { g: [x * N + g[0], y * N + g[1], z * N + g[2]], n };
    }
    const a = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
    g[a] += step[a];
    if (g[a] < 0 || g[a] >= N) return null;
    tMax[a] += tDelta[a];
    n = [0, 0, 0];
    n[a] = -step[a];
  }
  return null;
}

// The micro bricks a tap with the 🔬 Micro tool changes at a micro hit
// ({ g, n }, microRaycast's): a square plate size wide, lined up on the micro
// grid, flat against the side tapped — in front of it to add, in it to take
// away or paint. Flat [gx, gy, gz, colour, ...]: a remove's colour is 0.
export function microBrush(hit, mode, size, color) {
  const { g, n } = hit;
  if (!n.some(Boolean)) return [];
  const at = mode === 'add' ? g.map((v, a) => v + n[a]) : g;
  const flat = n.findIndex((v) => v !== 0);
  const lo = at.map((v, a) => (a === flat ? v : Math.floor(v / size) * size));
  const hi = at.map((v, a) => (a === flat ? v : lo[a] + size - 1));
  const out = [];
  for (let gx = lo[0]; gx <= hi[0]; gx++) for (let gy = lo[1]; gy <= hi[1]; gy++) for (let gz = lo[2]; gz <= hi[2]; gz++) out.push(gx, gy, gz, mode === 'remove' ? 0 : color);
  return out;
}

// The change a brush plate makes to this world: only micro bricks that
// change, and painting only those there.
export function microEdit(world, plate, mode) {
  const out = [];
  for (let i = 0; i < plate.length; i += 4) {
    const now = microAt(world, plate[i], plate[i + 1], plate[i + 2]);
    if (now < 0) continue;
    if (mode === 'add' && now !== 0) continue;
    if (mode !== 'add' && now === 0) continue;
    if (now === plate[i + 3]) continue;
    out.push(plate[i], plate[i + 1], plate[i + 2], plate[i + 3]);
  }
  return out;
}
