// Real sweets (blocks.js SWEETS): donuts on a plate, a cake with a slice out
// of it, a box of chocolates, a bowl of bingsu and more, all made to look as
// the real things do (render/sweets). They stand on a table or anywhere: walk
// up, or sit down at the table, and eat one. A piece goes each time, and
// when the last of it is gone, or nobody has had any for a while, there is a
// fresh one.
//
// The island keeps how much is left of each (Sweets, run by room.js) and
// tells everyone ('sweet'), who keep the same on their page to draw it
// (render/terrain.js). None of it is saved: an island opened again has all of
// them whole.
//
// The candy bricks (blocks.js CANDY_BRICKS) are eaten in the same way, a bite
// at a time: a wall of them shows the marks of teeth till they are whole again.
// So is all the real food and drink (food.js), and the real things for a
// kitchen are drawn as the sweets are, with nothing on them to eat.
import { BITES, BLOCKS, CANDY_BRICKS, KITCHEN_TOOLS, REAL_FOODS, SOLID, SWEETS } from './blocks.js';
import { cellNear, keyOf } from './arcade.js';
import { FOOD_INFO, TOOL_KINDS } from './food.js';

// Each kind, by its block's `real`: how many pieces there are to eat (as many
// as it is made of: render/sweets/recipes.js), its icon, what having one is
// called, and the colours of its crumbs.
export const SWEET_INFO = {
  donuts: { pieces: 5, icon: '🍩', have: 'Have a donut', crumbs: ['#e2ad6a', '#f28cb8', '#5b3220'] },
  cupcakes: { pieces: 4, icon: '🧁', have: 'Have a cupcake', crumbs: ['#d99e5b', '#f7a6c4', '#8fd0ee'] },
  macarons: { pieces: 11, icon: '🌈', have: 'Have a macaron', crumbs: ['#c3a1dc', '#b8d98a', '#f5d36b'] },
  cookies: { pieces: 6, icon: '🍪', have: 'Have a cookie', crumbs: ['#c98a45', '#b5763a', '#4a2a1a'] },
  shortcake: { pieces: 6, icon: '🍰', have: 'Have a slice of strawberry cake', crumbs: ['#fff6ea', '#f3dfae', '#e0393e'] },
  'chocolate-cake': { pieces: 6, icon: '🍫', have: 'Have a slice of chocolate cake', crumbs: ['#4a2818', '#6b3d26', '#c2274a'] },
  pancakes: { pieces: 7, icon: '🥞', have: 'Have a pancake', crumbs: ['#dc9f52', '#f0cf8e', '#b5651d'] },
  'gingerbread-house': { pieces: 8, icon: '🏠', have: 'Have a piece of the gingerbread house', crumbs: ['#a4622f', '#ffffff', '#e0393e'] },
  chocolates: { pieces: 12, icon: '🍫', have: 'Have a chocolate', crumbs: ['#5a3220', '#3a1f14', '#f0e2c8'] },
  lollipops: { pieces: 5, icon: '🍭', have: 'Have a lollipop', crumbs: ['#f0569a', '#ffffff', '#58bdea'] },
  'candy-jar': { pieces: 6, icon: '🍬', have: 'Have a candy', crumbs: ['#e8453c', '#ffd23f', '#3f9be8'] },
  'gummy-bears': { pieces: 11, icon: '🐻', have: 'Have a gummy bear', crumbs: ['#e8323a', '#f7a51c', '#4db848'] },
  tanghulu: { pieces: 4, icon: '🍡', have: 'Have a stick of tanghulu', crumbs: ['#e0343c', '#f6eadb', '#f79a2e'] },
  'candy-canes': { pieces: 6, icon: '🍬', have: 'Have a candy cane', crumbs: ['#d9232e', '#ffffff'] },
  'ice-cream': { pieces: 7, icon: '🍦', have: 'Have some ice cream', crumbs: ['#f7a9c4', '#a5e0cf', '#d99e5b'] },
  parfaits: { pieces: 6, icon: '🍨', have: 'Have some parfait', crumbs: ['#fff3e6', '#f28ca6', '#6b3d26'] },
  pudding: { pieces: 7, icon: '🍮', have: 'Have a spoonful of pudding', crumbs: ['#f5cf6a', '#a85a1c'] },
  bingsu: { pieces: 8, icon: '🍧', have: 'Have a spoonful of bingsu', crumbs: ['#ffffff', '#e8f3f8', '#7a2e2a'] },
  'chocolate-fountain': { pieces: 9, icon: '🍓', have: 'Dip a treat in the chocolate', verb: 'Dip', crumbs: ['#5a3220', '#3f2114', '#e0393e'] },
};
export const SWEET_KINDS = SWEETS.map((id) => BLOCKS[id].real);
// And the candy bricks, by their block's key: BITES bites to each.
export const BRICK_INFO = {
  'chocolate-brick': { pieces: BITES, verb: 'Bite', icon: '🍫', have: 'Take a bite of the chocolate brick', crumbs: ['#7a4424', '#c08e56', '#4a2712'] },
  'gummy-brick': { pieces: BITES, verb: 'Bite', icon: '🍓', have: 'Take a bite of the gummy brick', crumbs: ['#e01426', '#ff6b6b'] },
  'peppermint-brick': { pieces: BITES, verb: 'Bite', icon: '🍬', have: 'Take a bite of the peppermint brick', crumbs: ['#fbf4ef', '#c9081f'] },
  'marshmallow-brick': { pieces: BITES, verb: 'Bite', icon: '☁️', have: 'Take a bite of the marshmallow brick', crumbs: ['#fffaf5', '#f9bccd'] },
  'caramel-brick': { pieces: BITES, verb: 'Bite', icon: '🍮', have: 'Take a bite of the caramel brick', crumbs: ['#c06a1c', '#eab064'] },
  'rainbow-brick': { pieces: BITES, verb: 'Bite', icon: '🌈', have: 'Take a bite of the rainbow brick', crumbs: ['#e6262f', '#f7cf1d', '#2fb344', '#2b56d8'] },
};
const EATEN = { ...SWEET_INFO, ...FOOD_INFO, ...BRICK_INFO, ...Object.fromEntries(TOOL_KINDS.map((kind) => [kind, { pieces: 0 }])) };
export const treatInfo = (kind) => EATEN[kind];

// Which kind of sweet a block is, or of real food or kitchen thing, or null for
// one that is none; and which kind of thing to eat, with the candy bricks
// among them.
const BY_ID = new Map([...SWEETS, ...REAL_FOODS, ...KITCHEN_TOOLS].flatMap((id) => BLOCKS[id].faces.map((face) => [face, BLOCKS[id].real])));
export const sweetOf = (id) => BY_ID.get(id) ?? null;
const BRICK_BY_ID = new Map(CANDY_BRICKS.map((id) => [id, BLOCKS[id].key]));
export const treatOf = (id) => BY_ID.get(id) ?? BRICK_BY_ID.get(id) ?? null;

// A fresh one: this long after somebody last had a piece of it, or soon
// after the last of it is gone.
export const SWEET_BACK_MS = 90_000;
export const FRESH_MS = 4_000;

// How far from a sweet you can have some: on your feet, and sitting at its table.
const REACH = 2.2;
const SEATED_REACH = 3.4;

// The sweet beside a body with something left of it, the nearest one: { x, y,
// z, kind: 'sweet', sweet, key } of its cell, or null. One on a table is a row
// above your feet.
export function sweetNear(world, body, sweets, now, seated = false) {
  const pick = (id, x, y, z) => {
    const sweet = sweetOf(id);
    return sweet && sweets.left(sweet, keyOf(x, y, z), now) > 0 ? { kind: 'sweet', sweet } : null;
  };
  return cellNear(world, body, pick, seated ? SEATED_REACH : REACH, 1, seated ? 3 : 2);
}

// The candy brick you face, to take a bite of: the first block in front of you,
// at the height of your mouth, or, looking over it, down at your feet. { x, y, z,
// kind: 'sweet', sweet, key }, or null.
const BITE_REACH = 1.6;
export function candyNear(world, body, yaw, sweets, now) {
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  for (const up of [1.05, 0.4]) {
    const y = Math.floor(body.y + up);
    for (let d = 0; d <= BITE_REACH; d += 0.1) {
      const [x, z] = [Math.floor(body.x + dx * d), Math.floor(body.z + dz * d)];
      const id = world.get(x, y, z);
      if (!SOLID[id]) continue;
      const sweet = BRICK_BY_ID.get(id);
      const key = keyOf(x, y, z);
      if (!sweet || sweets.left(sweet, key, now) < 1) return null;
      return { x, y, z, kind: 'sweet', sweet, key };
    }
  }
  return null;
}

// How much is left of every sweet on an island: the island's own, which
// answers a tap with what happened (tap), and each page's copy, which hears of
// it (hear). Times are each one's own clock, in ms.
export class Sweets {
  constructor() {
    // By cell key, of what has been eaten from: { sweet, left, at } (sweet:
    // its kind, treatOf).
    this.eaten = new Map();
  }

  // How many pieces are left of the kind of sweet in a cell.
  left(sweet, key, now) {
    const s = this.eaten.get(key);
    if (!s) return EATEN[sweet].pieces;
    // (Another kind there now, or time for a fresh one.)
    if (s.sweet === sweet && now - s.at < (s.left ? SWEET_BACK_MS : FRESH_MS)) return s.left;
    this.eaten.delete(key);
    return EATEN[sweet].pieces;
  }

  // When somebody last had a piece of it, while it is not whole again; null if it is.
  ateAt(sweet, key, now) {
    return this.left(sweet, key, now) < EATEN[sweet].pieces ? this.eaten.get(key).at : null;
  }

  // Somebody has a piece of block `id` in a cell: what to tell everyone,
  // { left }, or null where there is none to have.
  tap(id, key, now) {
    const sweet = treatOf(id);
    if (!sweet) return null;
    const left = this.left(sweet, key, now) - 1;
    if (left < 0) return null;
    this.eaten.set(key, { sweet, left, at: now });
    return { left };
  }

  // The same, as the island tells it. Whether it made sense.
  hear(id, key, { left }, now) {
    const sweet = treatOf(id);
    if (!sweet || !EATEN[sweet].pieces || !Number.isInteger(left)) return false;
    this.eaten.set(key, { sweet, left: Math.max(0, Math.min(EATEN[sweet].pieces - 1, left)), at: now });
    return true;
  }
}
