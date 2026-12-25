// How each of the real sweets is made (bakery.js, candy.js, cold.js,
// fountain.js), and what comes of it: corners and triangles as plain numbers,
// with nothing to do with drawing them yet, so that they can be mixed in a
// worker, off to one side of the game (oven.js).
//
// Each can be made finely, for close up, or coarsely, for further off. Laid
// out in a cell's units, its foot in the middle of the floor at the origin,
// facing -z like all furniture.
import { Rng } from '../../shared/rng.js';
import { BRICK_RECIPES } from '../special/candy-shapes.js';
import { Batter, openness } from './batter.js';
import * as bakery from './bakery.js';
import * as candy from './candy.js';
import * as cold from './cold.js';
import { chocolateFountain } from './fountain.js';

// By its kind (the `real` of its block).
const RECIPES = {
  donuts: bakery.donuts,
  cupcakes: bakery.cupcakes,
  macarons: bakery.macarons,
  cookies: bakery.cookies,
  shortcake: bakery.shortcake,
  'chocolate-cake': bakery.chocolateCake,
  pancakes: bakery.pancakes,
  'gingerbread-house': bakery.gingerbreadHouse,
  chocolates: candy.chocolates,
  lollipops: candy.lollipops,
  'candy-jar': candy.candyJar,
  'gummy-bears': candy.gummyBears,
  tanghulu: candy.tanghulu,
  'candy-canes': candy.candyCanes,
  'ice-cream': cold.iceCream,
  parfaits: cold.parfaits,
  pudding: cold.pudding,
  bingsu: cold.bingsu,
  'chocolate-fountain': chocolateFountain,
};
export const RECIPE_KINDS = Object.keys(RECIPES);
// (The candy bricks go in the same oven.)
Object.assign(RECIPES, BRICK_RECIPES);

// What a sweet is mixed on: a Batter for each material it is made of
// (glaze.js), drawn in this order, cut into pieces together.
export const PARTS = ['solid', 'flow', 'gel', 'clear'];
class Tray {
  constructor(kind, q) {
    this.q = q;
    this.rng = new Rng(kind.length * 97 + kind.charCodeAt(0));
    for (const part of PARTS) this[part] = new Batter(q);
    this.pieces = 0;
    // How high the floor is under it, for the shade there; and whether it is
    // all in the open, with no shade to work out.
    this.floor = 0;
    this.open = false;
  }

  piece() {
    this.pieces++;
    for (const part of PARTS) this[part].piece();
  }
}

export const FINE = 1;
export const COARSE = 0.36;
// The last few mixed, for how they look with fewer pieces left: a fine one is
// a few megabytes of numbers.
const KEPT = 4;
const trays = new Map();
export function trayOf(kind, q) {
  const key = `${kind}|${q}`;
  let t = trays.get(key);
  if (t) trays.delete(key);
  else {
    t = new Tray(kind, q);
    RECIPES[kind](t);
  }
  trays.set(key, t);
  if (trays.size > KEPT) trays.delete(trays.keys().next().value);
  return t;
}

// One of them with `left` pieces of it there, as { left, light, parts }:
// light is how light it is in each corner of each part of it (openness), and
// parts, if the `whole` of it is wanted, the rest: by part, its corners and
// triangles (Batter.buffers) and where its triangles end with none, one, two
// and so on of its pieces there.
export function bake(kind, q, left, whole = true) {
  const tray = trayOf(kind, q);
  const n = Math.min(left, tray.pieces);
  // (Glass neither darkens what is near it nor is darkened.)
  const batters = [tray.solid, tray.flow, tray.gel];
  const [solid, flow, gel] = tray.open ? batters.map((b) => new Uint8Array(b.pos.length / 3).fill(255)) : openness(batters, n, { through: 2, floor: tray.floor });
  if (!whole) return { left: n, light: { solid, flow, gel }, parts: null };
  const parts = {};
  for (const part of PARTS) {
    if (!tray[part].idx.length) continue;
    parts[part] = { ...tray[part].buffers(), ends: Array.from({ length: tray.pieces + 1 }, (_, i) => tray[part].end(i)) };
  }
  return { left: n, light: { solid, flow, gel }, parts };
}

// Every piece of memory in what bake makes, to hand over from one thread to
// another instead of copying it.
export const memoryOf = ({ light, parts }) => [...Object.values(light), ...Object.values(parts ?? {}).flatMap((p) => Object.values(p))].filter(ArrayBuffer.isView).map((a) => a.buffer);
