// The big things the AI friend builds on its own island (buddy.js), a layer
// at a time so whoever is there sees them go up: a castle, a lighthouse, a
// rocket, a statue of itself, a treehouse, a hedge maze, a Ferris wheel, a
// rainbow pyramid, a trampoline park and a birthday cake. Each comes in a
// colour of the toy bricks and in two sizes. As the toy box's stamps, a
// build is a list of cells [dx, dy, dz, block]: dy = 0 is the first layer
// above the ground, dx runs to the right and dz away from whoever looks at
// its front, which is where a door or a gate is.
//
// findSite() looks for flat open ground for one, near where everyone comes
// in (or near a friend), with its front that way; planAt() puts it there,
// the ground cleared first, then block by block (as the AI friend builds
// anything: design.js).
import * as B from '../public/js/shared/blocks.js';
import { Rng } from '../public/js/shared/rng.js';
import { MICRO_N } from '../public/js/shared/micro.js';
import { FACING, placeTemplate } from '../public/js/shared/stamps.js';
import { LAY_MAX } from '../public/js/shared/sea-bridges.js';
import { madeOver } from '../public/js/shared/snow/walk.js';
import { MAX_EDIT_CELLS, seaBridgeEdit } from '../public/js/shared/tools.js';
import { buildOrder } from './design.js';

export const COLORS = B.BRICK_COLORS.map(([key]) => key);
const brick = (key) => B.TOY_BRICKS[Math.max(0, COLORS.indexOf(key))];
const [RED, ORANGE, YELLOW, LIME, GREEN, , SKY, BLUE, PURPLE, , PINK, WHITE, GRAY, CHARCOAL, , TAN] = B.TOY_BRICKS;
const RAINBOW = [RED, ORANGE, YELLOW, LIME, GREEN, SKY, BLUE, PURPLE];
// A tent cloth near a brick colour, for flags and cabins.
const CLOTH_FOR = { red: 0, orange: 1, yellow: 2, lime: 3, green: 3, teal: 4, sky: 4, blue: 4, purple: 5, lavender: 5, pink: 6, white: 7, gray: 7, charcoal: 7, brown: 1, tan: 2 };
const cloth = (key) => B.CLOTHS[CLOTH_FOR[key] ?? 0];

class Cells {
  constructor() {
    this.map = new Map();
  }

  put(x, y, z, id) {
    this.map.set(`${x},${y},${z}`, [x, y, z, id]);
  }

  box(x0, y0, z0, x1, y1, z1, id) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.put(x, y, z, id);
  }

  // The outside of a box's walls, from y0 to y1.
  walls(x0, z0, x1, z1, y0, y1, id) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        this.put(x, y, z0, id);
        this.put(x, y, z1, id);
      }
      for (let z = z0; z <= z1; z++) {
        this.put(x0, y, z, id);
        this.put(x1, y, z, id);
      }
    }
  }

  // A round wall (or with fill, a disc) of radius r at height y, around cx, cz.
  ring(cx, cz, r, y, id, fill = false) {
    const R = Math.ceil(r);
    for (let x = -R; x <= R; x++) {
      for (let z = -R; z <= R; z++) {
        const d = Math.hypot(x, z);
        if (d <= r + 0.5 && (fill || d > r - 0.5)) this.put(cx + x, y, cz + z, id);
      }
    }
  }

  remove(x, y, z) {
    this.map.delete(`${x},${y},${z}`);
  }

  list() {
    return [...this.map.values()];
  }
}

// A stepped roof: squares smaller each layer up, to a point.
function roof(c, cx, cz, half, y, id) {
  for (let k = 0; half - k >= 0; k++) c.walls(cx - half + k, cz - half + k, cx + half - k, cz + half - k, y + k, y + k, id);
}

function castle(color, big) {
  const c = new Cells();
  const h = big ? 6 : 5;
  const H = (big ? 13 : 9) >> 1;
  const wall = B.BRICK_WALL;
  c.walls(-H, -H, H, H, 0, h - 1, wall);
  // Battlements all the way round.
  for (let x = -H; x <= H; x += 2) for (const z of [-H, H]) c.put(x, h, z, wall);
  for (let z = -H; z <= H; z += 2) for (const x of [-H, H]) c.put(x, h, z, wall);
  // The gate, with a coloured arch over it.
  for (let x = -1; x <= 1; x++) for (let y = 0; y <= 2; y++) c.remove(x, y, -H);
  for (let x = -2; x <= 2; x++) c.put(x, 3, -H, brick(color));
  // A tower at each corner, with a pointed roof and a flag.
  const t = h + 3;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * H;
      const z = sz * H;
      c.walls(x - 1, z - 1, x + 1, z + 1, 0, t - 1, wall);
      c.put(x, t - 2, z - 1, B.GLASS);
      roof(c, x, z, 1, t, brick(color));
      c.put(x, t + 2, z, WHITE);
      c.put(x, t + 3, z, cloth(color));
    }
  }
  // A big castle has a keep in the middle.
  if (big) {
    c.walls(-2, -2, 2, 2, 0, h + 4, wall);
    for (let y = 0; y <= 1; y++) c.remove(0, y, -2);
    c.put(0, 3, -2, B.GLASS);
    c.put(0, h + 1, -2, B.GLASS);
    roof(c, 0, 0, 2, h + 5, brick(color));
    c.put(0, h + 8, 0, B.STAR_BLOCK);
  }
  return c.list();
}

function lighthouse(color, big) {
  const c = new Cells();
  const r = big ? 3 : 2;
  const h = big ? 16 : 12;
  for (let y = 0; y < h; y++) c.ring(0, 0, r, y, Math.floor(y / 2) % 2 ? WHITE : brick(color));
  c.ring(0, 0, r - 1, 0, B.PLANKS, true);
  // A door, and windows up the side.
  for (let y = 0; y <= 1; y++) c.remove(0, y, -r);
  for (let y = 4; y < h - 2; y += 4) c.put(0, y, -r, B.GLASS);
  // A lift inside up to the gallery.
  c.put(0, 0, 0, B.ELEVATOR);
  c.ring(0, 0, r + 1, h, B.PLANKS, true);
  c.put(0, h, 0, B.ELEVATOR);
  c.ring(0, 0, r + 1, h + 1, B.PEBBLES);
  for (let y = h + 1; y <= h + 2; y++) c.ring(0, 0, r - 1, y, B.GLASS);
  c.put(0, h + 2, 0, B.LAMP);
  c.ring(0, 0, r - 1, h + 3, brick(color), true);
  c.ring(0, 0, Math.max(0, r - 2), h + 4, brick(color), true);
  c.put(0, h + 5, 0, B.STAR_BLOCK);
  return c.list();
}

function rocket(color, big) {
  const c = new Cells();
  const r = 2;
  const h = big ? 15 : 11;
  const base = 2;
  for (let y = base; y < base + h; y++) c.ring(0, 0, r, y, (y - base) % 4 === 3 ? brick(color) : WHITE);
  for (let y = base + 3; y < base + h - 2; y += 4) c.put(0, y, -r, B.GLASS);
  // The nose.
  c.ring(0, 0, r - 1, base + h, brick(color), true);
  c.ring(0, 0, r - 1, base + h + 1, brick(color), true);
  c.put(0, base + h + 2, 0, brick(color));
  c.put(0, base + h + 3, 0, B.STAR_BLOCK);
  // Four fins it stands on, and its engine glowing between them.
  for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let k = 1; k <= 2; k++) for (let y = 0; y <= 4 - k; y++) c.put(fx * (r + k), y, fz * (r + k), brick(color));
    for (let y = 0; y < base; y++) c.put(fx * r, y, fz * r, GRAY);
  }
  c.put(0, 1, 0, B.LAMP);
  c.ring(0, 0, 1, 0, CHARCOAL, true);
  return c.list();
}

// A statue of the AI friend itself: spiky blue hair, big headphones, and a
// T-shirt in the colour asked for.
function robot(color, big) {
  const c = new Cells();
  const s = big ? 2 : 1;
  const box = (x0, y0, z0, x1, y1, z1, id) => c.box(x0 * s, y0 * s, z0 * s, x1 * s + s - 1, y1 * s + s - 1, z1 * s + s - 1, id);
  // Shoes, legs, a shirt, arms and hands.
  box(-2, 0, -1, -1, 0, 1, CHARCOAL);
  box(1, 0, -1, 2, 0, 1, CHARCOAL);
  box(-2, 1, 0, -1, 3, 1, BLUE);
  box(1, 1, 0, 2, 3, 1, BLUE);
  box(-3, 4, 0, 3, 8, 1, brick(color));
  box(-4, 6, 0, -4, 8, 1, brick(color));
  box(4, 6, 0, 4, 8, 1, brick(color));
  box(-4, 4, 0, -4, 5, 1, TAN);
  box(4, 4, 0, 4, 5, 1, TAN);
  // The head: eyes and a smile on the front, hair on top.
  box(-2, 9, -1, 2, 13, 2, TAN);
  box(-1, 11, -1, -1, 11, -1, CHARCOAL);
  box(1, 11, -1, 1, 11, -1, CHARCOAL);
  box(-1, 10, -1, 1, 10, -1, PINK);
  box(-2, 14, -1, 2, 14, 2, B.TOY_BRICKS[7]);
  for (const [x, z] of [[-2, 0], [0, -1], [2, 1], [0, 2], [-1, 1], [1, 0]]) box(x, 15, z, x, 15, z, B.TOY_BRICKS[7]);
  // Headphones, with the band over the top.
  box(-3, 10, 0, -3, 12, 1, CHARCOAL);
  box(3, 10, 0, 3, 12, 1, CHARCOAL);
  box(-3, 13, 0, -3, 15, 0, CHARCOAL);
  box(3, 13, 0, 3, 15, 0, CHARCOAL);
  box(-3, 16, 0, 3, 16, 0, CHARCOAL);
  return c.list();
}

function treehouse(color, big) {
  const c = new Cells();
  const up = big ? 8 : 6;
  const P = big ? 4 : 3;
  c.box(-1, 0, 0, 0, up - 1, 1, B.WOOD);
  c.box(-P, up, -P + 1, P - 1, up, P, B.PLANKS);
  // A hut on the platform, with a door, windows and a roof.
  const hx0 = -P + 1;
  const hx1 = P - 2;
  const hz0 = -P + 2;
  const hz1 = P - 1;
  c.walls(hx0, hz0, hx1, hz1, up + 1, up + 3, B.PLANKS);
  for (let y = up + 1; y <= up + 2; y++) c.remove(0, y, hz0);
  c.put(hx0, up + 2, 1, B.GLASS);
  c.put(hx1, up + 2, 1, B.GLASS);
  for (let k = 0; hx0 + k <= hx1 - k; k++) c.walls(hx0 + k - 1, hz0 - 1 + k, hx1 - k + 1, hz1 + 1 - k, up + 4 + k, up + 4 + k, brick(color));
  // Leaves round the back and top, and lanterns at the front corners.
  for (let x = -P - 1; x <= P; x++) {
    for (let z = 0; z <= P + 2; z++) {
      for (let y = up + 2; y <= up + 6 + (big ? 2 : 0); y++) {
        const d = Math.hypot(x + 0.5, (y - up - 4) * 1.4, z - P - 1);
        if (d < P + 0.5 && !c.map.has(`${x},${y},${z}`)) c.put(x, y, z, B.LEAVES);
      }
    }
  }
  c.put(-P, up + 1, -P + 1, B.LAMP);
  c.put(P - 1, up + 1, -P + 1, B.LAMP);
  // A lift up the front of the trunk, and steps to the side.
  c.put(-1, 0, -1, B.ELEVATOR);
  c.put(-1, up, -1, B.ELEVATOR);
  for (let k = 0; k < up; k++) c.put(P + up - 1 - k, k, 0, B.PLANKS);
  return c.list();
}

function maze(color, big, seed) {
  const c = new Cells();
  const n = big ? 7 : 5;
  const side = 2 * n + 1;
  const off = -n;
  const open = new Set();
  const rng = new Rng(seed);
  const stack = [[0, 0]];
  const seen = new Set(['0,0']);
  open.add('1,1');
  while (stack.length) {
    const [x, z] = stack.at(-1);
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, z + b, a, b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(`${a},${b}`));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [a, b, dx, dz] = next[Math.floor(rng.next() * next.length)];
    seen.add(`${a},${b}`);
    open.add(`${2 * x + 1 + dx},${2 * z + 1 + dz}`);
    open.add(`${2 * a + 1},${2 * b + 1}`);
    stack.push([a, b]);
  }
  // Ways in at the front and out at the back.
  open.add(`${n},0`);
  open.add(`${n},${side - 1}`);
  for (let x = 0; x < side; x++) {
    for (let z = 0; z < side; z++) {
      if (open.has(`${x},${z}`)) continue;
      const corner = (x === 0 || x === side - 1) && (z === 0 || z === side - 1);
      c.put(x + off, 0, z + off, B.LEAVES);
      c.put(x + off, 1, z + off, corner ? brick(color) : B.LEAVES);
      if (corner) c.put(x + off, 2, z + off, B.LAMP);
    }
  }
  // A star piece to find in the middle.
  c.put(0, 0, 0, brick(color));
  c.put(0, 1, 0, B.STAR_PIECE);
  return c.list();
}

const RAINBOW_KEYS = ['red', 'orange', 'yellow', 'green', 'sky', 'blue', 'purple', 'pink'];

function ferrisWheel(color, big) {
  const c = new Cells();
  const R = big ? 7 : 5;
  const hub = R + 2;
  for (let x = -R - 1; x <= R + 1; x++) {
    for (let y = -R - 1; y <= R + 1; y++) {
      const d = Math.hypot(x, y);
      if (Math.abs(d - R) < 0.5) c.put(x, hub + y, 0, brick(color));
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    for (let t = 1; t < R; t++) c.put(Math.round(Math.cos(a) * t), hub + Math.round(Math.sin(a) * t), 0, WHITE);
    // A cabin hanging under each spoke's end.
    const x = Math.round(Math.cos(a) * R);
    const y = hub + Math.round(Math.sin(a) * R) - 1;
    for (const z of [-1, 1]) c.put(x, y, z, cloth(RAINBOW_KEYS[k]));
  }
  c.put(0, hub, 0, B.LAMP);
  // A frame each side, from the ground up to the hub.
  for (const z of [-2, 2]) {
    for (let y = 0; y <= hub; y++) {
      const spread = Math.round(((hub - y) / hub) * (R - 1));
      c.put(-spread, y, z, GRAY);
      c.put(spread, y, z, GRAY);
    }
    c.put(0, hub, Math.sign(z), GRAY);
  }
  return c.list();
}
function pyramid(color, big) {
  const c = new Cells();
  const L = big ? 7 : 5;
  for (let y = 0; y <= L; y++) {
    const r = L - y;
    const id = y === 0 ? brick(color) : RAINBOW[(y - 1) % RAINBOW.length];
    c.walls(-r, -r, r, r, y, y, id);
    // Hollow inside, with a way in.
    if (r > 1) c.walls(-r + 1, -r + 1, r - 1, r - 1, y, y, id);
  }
  for (let y = 0; y <= 1; y++) for (let k = 0; k <= 1; k++) c.remove(0, y, -L + k);
  c.put(0, 0, 0, B.LAMP);
  c.put(0, L + 1, 0, B.STAR_BLOCK);
  return c.list();
}

function trampolinePark(color, big) {
  const c = new Cells();
  const H = big ? 5 : 4;
  c.box(-H + 1, 0, -H + 1, H - 1, 0, H - 1, B.TRAMPOLINE);
  c.walls(-H, -H, H, H, 0, 1, brick(color));
  for (let x = -1; x <= 1; x++) for (let y = 0; y <= 1; y++) c.remove(x, y, -H);
  // A tower at the back to jump off, with steps up its side.
  const top = big ? 7 : 5;
  c.box(-1, 0, H + 1, 1, top, H + 3, brick(color));
  c.walls(-1, H + 1, 1, H + 3, top + 1, top + 1, WHITE);
  for (let k = 0; k < top; k++) c.put(2 + top - 1 - k, k, H + 2, B.PLANKS);
  c.put(0, top + 1, H + 1, B.LAMP);
  c.remove(0, top + 1, H + 1);
  c.put(-1, 2, -H, B.LAMP);
  c.put(1, 2, -H, B.LAMP);
  return c.list();
}

function cake(color, big) {
  const c = new Cells();
  const tiers = big ? [6, 4, 2] : [4, 3, 1];
  let y = 0;
  tiers.forEach((r, i) => {
    const h = i === tiers.length - 1 ? 2 : 3;
    for (let k = 0; k < h; k++) c.ring(0, 0, r, y + k, k === h - 1 ? B.FROSTING : i % 2 ? B.CHOCOLATE : B.COOKIE, true);
    // Coloured dots round the edge.
    c.ring(0, 0, r, y + 1, brick(color));
    for (let k = 0; k < h; k++) c.ring(0, 0, r - 1, y + k, k === h - 1 ? B.FROSTING : i % 2 ? B.CHOCOLATE : B.COOKIE, true);
    y += h;
  });
  // Candles on top.
  const top = tiers.at(-1);
  for (const [x, z] of top > 1 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, 0]]) {
    c.put(x, y, z, B.CANDY_CANE);
    c.put(x, y + 1, z, B.LAMP);
  }
  return c.list();
}

export const PROJECTS = [
  { key: 'castle', name: 'castle', icon: '🏰', about: 'a castle with towers, a gate and flags', make: castle },
  { key: 'lighthouse', name: 'lighthouse', icon: '🗼', about: 'a striped lighthouse with a lamp on top and a lift inside', make: lighthouse },
  { key: 'rocket', name: 'rocket', icon: '🚀', about: 'a rocket ready to fly to the stars', make: rocket },
  { key: 'statue', name: 'statue of itself', icon: '🤖', about: 'a giant statue of you, with headphones', make: robot },
  { key: 'treehouse', name: 'treehouse', icon: '🌳', about: 'a treehouse with a hut, a lift and steps', make: treehouse },
  { key: 'maze', name: 'hedge maze', icon: '🌿', about: 'a hedge maze with a star piece hidden in the middle', make: maze },
  { key: 'ferris-wheel', name: 'Ferris wheel', icon: '🎡', about: 'a Ferris wheel with rainbow cabins', make: ferrisWheel },
  { key: 'pyramid', name: 'rainbow pyramid', icon: '🔺', about: 'a rainbow pyramid with a glowing room inside', make: pyramid },
  { key: 'trampolines', name: 'trampoline park', icon: '🤸', about: 'a trampoline park with a tower to jump from', make: trampolinePark },
  { key: 'cake', name: 'birthday cake', icon: '🎂', about: 'a giant birthday cake with candles', make: cake },
];
export const PROJECT_KEYS = PROJECTS.map((p) => p.key);
export const projectByKey = (key) => PROJECTS.find((p) => p.key === key) ?? null;

// A project's cells, centred on 0, 0.
export function projectCells(key, color = 'red', big = false, seed = 1) {
  const p = projectByKey(key);
  return p ? p.make(COLORS.includes(color) ? color : 'red', big, seed) : [];
}

// A stamp's cells about its middle, as a build's are: its template starts at
// the feet of whoever puts it down.
export function aboutMiddle(cells) {
  const middle = (k) => {
    const at = cells.map((c) => c[k]);
    return Math.round((Math.min(...at) + Math.max(...at)) / 2);
  };
  const [x, z] = [middle(0), middle(2)];
  return cells.map(([dx, dy, dz, id]) => [dx - x, dy, dz - z, id]);
}

// How far from its middle a build reaches, in any direction along the ground.
export function reachOf(cells) {
  let r = 0;
  for (const [x, , z] of cells) r = Math.max(r, Math.abs(x), Math.abs(z));
  return r;
}

const MAX_BUMP = 3;
const SITE_STEP = 2;
// How high above the ground trees are cleared away.
const CLEAR_UP = 14;

// What clears away for a build: trees, flowers, fruit and grass, and a desert's
// palms and cacti.
export const clears = (id) => id !== B.AIR && (B.TREE_PART[id] === 1 || B.KIND[id] === B.K_PLANT || B.FRUIT_ITEMS.includes(id) || id === B.CACTUS || id === B.PALM_LEAVES);

// The natural ground of a column under any trees and flowers, or -1 where it
// is anything else: water, sea, or something somebody built.
function groundOf(world, x, z) {
  for (let y = world.top(x, z); y > 0; y--) {
    const id = world.get(x, y, z);
    if (id === B.AIR || clears(id)) continue;
    return B.TERRAIN[id] && y > world.sea && !B.isWater(world.get(x, y + 1, z)) ? y : -1;
  }
  return -1;
}

// What stands on a column's ground: 0 nothing, 1 what clears away, or -1
// something else, which somebody put there (a rug, a torch: groundOf sees
// only what is solid).
function standsOn(world, x, g, z) {
  let on = 0;
  for (let y = g + 1; y <= g + CLEAR_UP; y++) {
    const id = world.get(x, y, z);
    if (id === B.AIR) continue;
    if (!clears(id)) return -1;
    on = 1;
  }
  return on;
}

// How many steps further off a spot may be (findSite's open) for ground one
// block more even, and for each column with nothing growing on it.
const EVEN_STEPS = 3;
const BARE_STEPS = 0.5;

// Open ground for something reaching r from its middle, near where everyone
// comes in (or near, a friend's x and z, a few steps from them) but not in
// the way: natural ground in every column (trees and flowers clear away;
// never water or anything built), no more than a step or two up or down, and
// no further than far from near. The nearest there is, or with open, a level
// and empty one a little further off sooner than one on a slope, in the woods
// or in somebody's garden. Returns { x, z, r, base, facing } with its front
// towards that spot, or null when there is no room.
export function findSite(world, r, { avoid = [], random = Math.random, near = null, far = Infinity, open = false } = {}) {
  const { W, D } = world;
  const ground = new Int16Array(W * D);
  const grown = new Uint8Array(W * D);
  // (Nor anything made of snow: shared/snow/.)
  const made = (x, g, z) => world.foot && madeOver(world.foot.field, x, z, g + 1);
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const g = groundOf(world, x, z);
      const on = g >= 0 && made(x, g, z) ? -1 : open && g >= 0 ? standsOn(world, x, g, z) : 0;
      ground[x * D + z] = on < 0 ? -1 : g;
      grown[x * D + z] = on === 1 ? 1 : 0;
    }
  }
  const sp = near ?? world.spawn;
  const gap = near ? r + 3 : r + 8;
  const m = r + 1;
  // How far off something to keep clear of is: for a stamp, which is all there
  // at once, along the ground's own axes, or it could stand in a corner of it.
  const off = open ? (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz)) : Math.hypot;
  const spots = [];
  for (let x = m; x < W - m; x += SITE_STEP) {
    for (let z = m; z < D - m; z += SITE_STEP) {
      const d = Math.hypot(x - sp.x, z - sp.z);
      if (d < gap || d > far + r || avoid.some((a) => off(x - a.x, z - a.z) < r + a.r + 3)) continue;
      spots.push({ x, z, d: d + random() * (near ? 3 : 8) });
    }
  }
  spots.sort((a, b) => a.d - b.d);
  let best = null;
  for (const { x, z, d } of spots) {
    // (In order: none further off is better.)
    if (best && d >= best.cost) break;
    let lo = Infinity;
    let hi = -Infinity;
    let good = true;
    let plants = 0;
    for (let dx = -m; dx <= m && good; dx++) {
      for (let dz = -m; dz <= m && good; dz++) {
        const k = (x + dx) * D + (z + dz);
        const g = ground[k];
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
        plants += grown[k];
        good = g >= 0 && hi - lo <= MAX_BUMP;
      }
    }
    if (!good) continue;
    const cost = open ? d + (hi - lo) * EVEN_STEPS + plants * BARE_STEPS : d;
    if (!best || cost < best.cost) best = { x, z, base: hi + 1, cost };
  }
  if (!best) return null;
  // Its front towards where everyone comes in.
  const { x, z, base } = best;
  const fx = sp.x - x;
  const fz = sp.z - z;
  const want = Math.abs(fx) > Math.abs(fz) ? [-Math.sign(fx), 0] : [0, -Math.sign(fz)];
  const facing = FACING.findIndex(({ f }) => f[0] === want[0] && f[1] === want[1]);
  return { x, z, r, base, facing };
}

// How high over the sea the shore a Sea Bridge starts from is, at most.
const SHORE_UP = 3;

// The shore to lay a Sea Bridge from (tools.js seaBridgeEdit), the nearest to
// a friend's x and z: low, natural ground they can walk to (or, up a tree or
// a tower, say, of the land they are on), with nothing but open sea from there
// straight out to the island's edge, as wide as its planks and a step either
// side, and nobody (people, x and z each) in its way. Returns { x, y, z,
// cells }, the ground it starts on and the edit that lays it, or null.
export function findShore(world, near, people = []) {
  const { W, D, sea } = world;
  const top = new Int16Array(W * D);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) top[x * D + z] = world.top(x, z);
  // The land they are on (or nearest to), not a rock out at sea.
  let from = -1;
  let least = Infinity;
  for (let k = 0; k < top.length; k++) {
    const d = Math.hypot(Math.floor(k / D) - near.x, (k % D) - near.z);
    if (top[k] >= sea && d < least) [from, least] = [k, d];
  }
  if (from < 0) return null;
  // All of it reached from there, going up or down so many blocks at a step.
  const reached = (climb) => {
    const land = new Uint8Array(W * D);
    land[from] = 1;
    for (const next = [from]; next.length; ) {
      const k = next.pop();
      const z = k % D;
      for (const [to, there] of [[k - D, k >= D], [k + D, k < top.length - D], [k - 1, z > 0], [k + 1, z < D - 1]]) {
        if (!there || land[to] || top[to] < sea || Math.abs(top[to] - top[k]) > climb) continue;
        land[to] = 1;
        next.push(to);
      }
    }
    return land;
  };
  // Open sea (a volcano's is lava), with nothing on it or over it.
  const open = (x, z) => {
    const id = world.get(x, sea, z);
    if (top[x * D + z] >= sea || !(B.isWater(id) || B.KIND[id] === B.K_LAVA)) return false;
    for (let y = sea + 1; y <= sea + SHORE_UP + 3; y++) if (world.get(x, y, z) !== B.AIR) return false;
    return true;
  };
  const [walked, land] = [reached(1), reached(Infinity)];
  const low = (x, z) => {
    const g = top[x * D + z];
    return land[x * D + z] === 1 && g <= sea + SHORE_UP && B.TERRAIN[world.get(x, g, z)] === 1;
  };
  const shores = [];
  FACING.forEach(({ f, r }, facing) => {
    const [long, side] = f[0] ? [W, D] : [D, W];
    for (let c = 3; c < side - 3; c++) {
      // From the edge in, over open sea, to the land.
      for (let a = 0; a < Math.min(long, LAY_MAX); a++) {
        const out = f[0] + f[1] > 0 ? long - 1 - a : a;
        const [x, z] = f[0] ? [out, c] : [c, out];
        let way = true;
        for (let q = -3; q <= 3 && way; q++) way = open(x + q * r[0], z + q * r[1]) || low(x + q * r[0], z + q * r[1]);
        if (!way) break;
        if (!low(x, z)) continue;
        const y = top[x * D + z];
        const inWay = people.some((p) => (p.x - x - 0.5) * f[0] + (p.z - z - 0.5) * f[1] > -2 && Math.abs((p.x - x - 0.5) * r[0] + (p.z - z - 0.5) * r[1]) < 4);
        if (a && !inWay) shores.push({ x, y, z, facing, cost: Math.hypot(x - near.x, z - near.z) + (y - sea) * EVEN_STEPS + (walked[x * D + z] ? 0 : W + D) });
        break;
      }
    }
  });
  shores.sort((a, b) => a.cost - b.cost);
  for (const { x, y, z, facing } of shores) {
    const { cells } = seaBridgeEdit(world, { x, y, z, nx: 0, ny: 1, nz: 0, id: world.get(x, y, z) }, facing);
    if (cells.length) return { x, y, z, cells };
  }
  return null;
}

// A build at a site, as a person puts it down: { clear, blocks }, what to
// clear and fill first (a flat list x, y, z, block, as edits are: the trees
// and flowers off the site, the ground filled up level under it), then each
// block, one by one in the order of cells ([dx, dy, dz, block, part], as
// design.js lists them): [{ x, y, z, id, part }]. With micro (design.js's
// steps of micro bricks), each part's go after its blocks, a step each:
// { x, y, z, id: MICRO, part, micro: [gx, gy, gz, colour, ...] }.
export function planAt(world, cells, site, micro = []) {
  const placed = placeTemplate(cells.map(([x, y, z, id]) => [x, y, z, id]), site.x, site.base, site.z, site.facing);
  const clear = [];
  const m = site.r + 1;
  const up = Math.max(CLEAR_UP, ...cells.map((c) => c[1] + 2), ...micro.map((c) => c[1] + 2));
  for (let x = site.x - m; x <= site.x + m; x++) {
    for (let z = site.z - m; z <= site.z + m; z++) {
      const g = groundOf(world, x, z);
      if (g < 0) continue;
      for (let y = g + 1; y < site.base + up; y++) if (world.inBounds(x, y, z) && clears(world.get(x, y, z))) clear.push(x, y, z, B.AIR);
      const id = world.get(x, g, z);
      for (let y = g + 1; y < site.base; y++) clear.push(x, y, z, id);
    }
  }
  const blocks = [];
  placed.forEach(([x, y, z, id], i) => {
    if (world.inBounds(x, y, z)) blocks.push({ x, y, z, id, part: cells[i][4] ?? 0 });
  });
  if (!micro.length) return { clear, blocks };
  // Each part's micro bricks after its blocks.
  const steps = [];
  for (const [, , , , part, bricks] of micro) {
    const v = placeMicro(bricks, site.x, site.base, site.z, site.facing);
    const [x, y, z] = [v[0], v[1], v[2]].map((g) => Math.floor(g / MICRO_N));
    if (world.inBounds(x, y, z) && y > 0) steps.push({ x, y, z, id: B.MICRO, part, micro: v });
  }
  const out = [];
  let s = 0;
  for (const c of blocks) {
    while (s < steps.length && steps[s].part < c.part) out.push(steps[s++]);
    out.push(c);
  }
  return { clear, blocks: [...out, ...steps.slice(s)] };
}

// A stamp put on a site, as one edit: its blocks, and then the ground round
// them evened out and cleared (as much of it as one edit holds).
export function stampAt(world, cells, site) {
  const { clear, blocks } = planAt(world, cells, site);
  const its = blocks.map(({ x, y, z, id }) => [x, y, z, id]);
  const ground = Array.from({ length: clear.length / 4 }, (_, i) => clear.slice(i * 4, i * 4 + 4));
  // Each cell once, as the last of them leaves it (a flower gone, then earth
  // in its place), the stamp's own over the ground's and first in the edit.
  const all = new Map();
  for (const c of [...its, ...ground, ...its]) all.set(world.index(c[0], c[1], c[2]), c);
  return [...all.values()].slice(0, MAX_EDIT_CELLS).flat();
}

// Micro bricks of a build ([gx, gy, gz, colour, ...], design.js's) where
// placeTemplate puts their blocks, each block's turned with it: along a
// world axis that runs the other way, a block's bricks run the other way.
export function placeMicro(bricks, x, y, z, facing) {
  const N = MICRO_N;
  const { f, r } = FACING[((facing % 4) + 4) % 4];
  const out = [];
  for (let i = 0; i < bricks.length; i += 4) {
    const [gx, gy, gz, c] = [bricks[i], bricks[i + 1], bricks[i + 2], bricks[i + 3]];
    const [bx, by, bz] = [gx, gy, gz].map((g) => Math.floor(g / N));
    const [ix, iy, iz] = [gx - bx * N, gy - by * N, gz - bz * N];
    const wx = x + bx * r[0] + bz * f[0];
    const wz = z + bx * r[1] + bz * f[1];
    const jx = r[0] ? (r[0] > 0 ? ix : N - 1 - ix) : f[0] > 0 ? iz : N - 1 - iz;
    const jz = r[1] ? (r[1] > 0 ? ix : N - 1 - ix) : f[1] > 0 ? iz : N - 1 - iz;
    out.push(wx * N + jx, (y + by) * N + iy, wz * N + jz, c);
  }
  return out;
}

// A ready-made build as design.js's cells, in the order to build it:
// [dx, dy, dz, block, part], all one part.
export function projectPlan(key, color, big, seed) {
  return buildOrder(projectCells(key, color, big, seed).map(([x, y, z, id]) => [x, y, z, id, 0]));
}
