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
import { BLOCKS, SWEETS } from './blocks.js';
import { cellNear, keyOf } from './arcade.js';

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

// Which kind of sweet a block is, or null for one that is none.
const BY_ID = new Map(SWEETS.flatMap((id) => BLOCKS[id].faces.map((face) => [face, BLOCKS[id].real])));
export const sweetOf = (id) => BY_ID.get(id) ?? null;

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

// How much is left of every sweet on an island: the island's own, which
// answers a tap with what happened (tap), and each page's copy, which hears of
// it (hear). Times are each one's own clock, in ms.
export class Sweets {
  constructor() {
    // By cell key, of what has been eaten from: { sweet, left, at }.
    this.eaten = new Map();
  }

  // How many pieces are left of the kind of sweet in a cell.
  left(sweet, key, now) {
    const s = this.eaten.get(key);
    if (!s) return SWEET_INFO[sweet].pieces;
    // (Another kind there now, or time for a fresh one.)
    if (s.sweet === sweet && now - s.at < (s.left ? SWEET_BACK_MS : FRESH_MS)) return s.left;
    this.eaten.delete(key);
    return SWEET_INFO[sweet].pieces;
  }

  // When somebody last had a piece of it, while it is not whole again; null if it is.
  ateAt(sweet, key, now) {
    return this.left(sweet, key, now) < SWEET_INFO[sweet].pieces ? this.eaten.get(key).at : null;
  }

  // Somebody has a piece of block `id` in a cell: what to tell everyone,
  // { left }, or null where there is none to have.
  tap(id, key, now) {
    const sweet = sweetOf(id);
    if (!sweet) return null;
    const left = this.left(sweet, key, now) - 1;
    if (left < 0) return null;
    this.eaten.set(key, { sweet, left, at: now });
    return { left };
  }

  // The same, as the island tells it. Whether it made sense.
  hear(id, key, { left }, now) {
    const sweet = sweetOf(id);
    if (!sweet || !Number.isInteger(left)) return false;
    this.eaten.set(key, { sweet, left: Math.max(0, Math.min(SWEET_INFO[sweet].pieces - 1, left)), at: now });
    return true;
  }
}
