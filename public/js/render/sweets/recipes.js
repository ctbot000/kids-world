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
import * as fruits from '../food/fruits.js';
import * as vegetables from '../food/vegetables.js';
import * as dishes from '../food/dishes.js';
import * as rice from '../food/rice.js';
import * as drinks from '../food/drinks.js';
import * as tools from '../food/tools.js';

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
  apples: fruits.apples,
  bananas: fruits.bananas,
  oranges: fruits.oranges,
  grapes: fruits.grapes,
  strawberries: fruits.strawberries,
  'watermelon-slices': fruits.watermelon,
  pineapple: fruits.pineapple,
  peaches: fruits.peaches,
  cherries: fruits.cherries,
  lemons: fruits.lemons,
  kiwis: fruits.kiwis,
  blueberries: fruits.blueberries,
  mangoes: fruits.mangoes,
  'dragon-fruit': fruits.dragonFruit,
  carrots: vegetables.carrots,
  tomatoes: vegetables.tomatoes,
  broccoli: vegetables.broccoli,
  'corn-cobs': vegetables.cornCobs,
  potatoes: vegetables.potatoes,
  onions: vegetables.onions,
  cucumbers: vegetables.cucumbers,
  eggplants: vegetables.eggplants,
  'bell-peppers': vegetables.bellPeppers,
  cabbage: vegetables.cabbage,
  mushrooms: vegetables.mushrooms,
  'pea-pods': vegetables.peaPods,
  radishes: vegetables.radishes,
  pizza: dishes.pizza,
  burger: dishes.burger,
  steak: dishes.steak,
  'fried-chicken': dishes.friedChicken,
  breakfast: dishes.breakfast,
  salad: dishes.salad,
  sandwiches: dishes.sandwiches,
  tacos: dishes.tacos,
  sushi: rice.sushi,
  bibimbap: rice.bibimbap,
  gimbap: rice.gimbap,
  tteokbokki: rice.tteokbokki,
  ramen: rice.ramen,
  'curry-rice': rice.curryRice,
  dumplings: rice.dumplings,
  spaghetti: rice.spaghetti,
  'orange-juice': drinks.orangeJuice,
  lemonade: drinks.lemonade,
  cola: drinks.cola,
  milk: drinks.milkBottle,
  smoothies: drinks.smoothies,
  'bubble-tea': drinks.bubbleTea,
  'hot-chocolate': drinks.hotChocolate,
  'tea-set': drinks.teaSet,
  'fruit-punch': drinks.fruitPunch,
  'coconut-drink': drinks.coconut,
  'frying-pan': tools.fryingPan,
  'cooking-pot': tools.cookingPot,
  kettle: tools.kettle,
  'mixing-bowl': tools.mixingBowl,
  'cutting-board': tools.cuttingBoard,
  'knife-block': tools.knifeBlock,
  grater: tools.grater,
  utensils: tools.utensils,
  'rolling-pin': tools.rollingPin,
  colander: tools.colander,
  'measuring-cups': tools.measuringCups,
  'kitchen-scale': tools.kitchenScale,
  mortar: tools.mortar,
  'salt-and-pepper': tools.saltAndPepper,
  'spice-rack': tools.spiceRack,
  plates: tools.plates,
  'place-setting': tools.placeSetting,
  toaster: tools.toaster,
  blender: tools.blender,
  'stand-mixer': tools.standMixer,
  'rice-cooker': tools.riceCooker,
  microwave: tools.microwave,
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

  // What make mixes in is there only while from `lo` to `hi` pieces are left:
  // how high a drink stands after each sip.
  only(lo, hi, make) {
    const from = PARTS.map((part) => this[part].idx.length);
    make();
    PARTS.forEach((part, i) => {
      const to = this[part].idx.length;
      if (to > from[i]) this[part].spells.push([lo, hi, from[i], to]);
    });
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
// triangles, and which of those there are with none, one, two and so on of
// its pieces there (Batter.buffers).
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
    parts[part] = tray[part].buffers(tray.pieces);
  }
  return { left: n, light: { solid, flow, gel }, parts };
}

// Every piece of memory in what bake makes, to hand over from one thread to
// another instead of copying it.
export const memoryOf = ({ light, parts }) => [...Object.values(light), ...Object.values(parts ?? {}).flatMap((p) => Object.values(p))].filter(ArrayBuffer.isView).map((a) => a.buffer);
