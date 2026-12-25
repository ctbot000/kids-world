// Special pieces: the bricks of gold, of jewels and of candy (blocks.js
// SPECIAL_BRICKS), and the dreamcatchers (DREAMCATCHERS). Every other block in
// the toy box is there for the taking; each of these there is only once. You
// have so many of each in your pocket (gear.pieces, shop.js): the bricks are
// bought, and cost a great deal, and Santa has one in his bag now and then;
// the dreamcatchers come from nobody but him.
//
// Put one down and it is out of your pocket; whoever or whatever takes it
// away again, it goes back into the pocket of the player who put it there.
// The island keeps track of whose each is (Pieces, run by room.js) and saves
// that with it. Only its owner may pick one up, or the island's (who may
// tidy up: the piece still goes back to whose it is).
import * as B from './blocks.js';
import { isValidCode } from './codes.js';
import { dayKey } from './daily.js';

// Every special piece there is: { key, id (of its block), name, price (in
// coins; 0: not for sale), about }. (The dearest toy weapon is 3,200.)
const piece = (id, price, about) => ({ key: B.BLOCKS[id].key, id, name: B.BLOCKS[id].name, price, about });
const [RUBY, SAPPHIRE, EMERALD, AMETHYST, DIAMOND] = B.JEWEL_BRICKS;
export const PIECES = [
  piece(B.GOLD_BRICK, 1000, 'Solid gold, polished till the whole island shows in it.'),
  piece(RUBY, 2000, 'One great ruby, cut to glow like a fire inside.'),
  piece(SAPPHIRE, 2000, 'One great sapphire, as blue as the deep sea.'),
  piece(EMERALD, 2400, 'One great emerald, green all the way down.'),
  piece(AMETHYST, 3000, 'One great amethyst, violet with a sparkle in every corner.'),
  piece(DIAMOND, 10000, 'One great diamond, flashing every colour as you walk by. The dearest thing there is!'),
  piece(B.CHOCOLATE_BRICK, 500, 'Milk chocolate with a praline middle. Take a bite!'),
  piece(B.GUMMY_BRICK, 500, 'Wobbly strawberry gummy you can see through. Take a bite!'),
  piece(B.PEPPERMINT_BRICK, 500, 'Crunchy peppermint with a red swirl. Take a bite!'),
  piece(B.MARSHMALLOW_BRICK, 500, 'Pink and white, and ever so soft. Take a bite!'),
  piece(B.CARAMEL_BRICK, 500, 'Golden caramel with a pinch of sea salt. Take a bite!'),
  piece(B.RAINBOW_BRICK, 500, 'Seven sour layers rolled in sugar. Take a bite!'),
  ...B.DREAMCATCHERS.map((id) => piece(id, 0, 'Hang it over a bed: the web catches the bad dreams, and the good ones slip through.')),
];
const BY_KEY = new Map(PIECES.map((p) => [p.key, p]));
export const pieceInfo = (key) => BY_KEY.get(key) ?? null;
export const aPiece = ({ name }) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
// "your Diamond Brick", "your 3 special bricks": some of them, in words.
export function yourPieces(some) {
  const all = Object.entries(some);
  const n = all.reduce((sum, [, m]) => sum + m, 0);
  if (n === 1) return `your ${pieceInfo(all[0][0]).name}`;
  return `your ${n} ${all.every(([key]) => pieceInfo(key).price) ? 'special bricks' : all.some(([key]) => pieceInfo(key).price) ? 'special bricks and dreamcatchers' : 'dreamcatchers'}`;
}
export const BRICKS = PIECES.filter((p) => p.price);
export const DREAMS = PIECES.filter((p) => !p.price);

// Which of them a block is (any way it faces), or '' for any other block.
const KEYS = new Array(B.BLOCK_IDS).fill('');
for (const { key, id } of PIECES) for (const face of B.BLOCKS[id].faces ?? [id]) KEYS[face] = key;
export const pieceOf = (id) => KEYS[id] ?? '';

// At most this many of one kind in a pocket.
export const PIECE_MAX = 999;
export function cleanPieces(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const { key } of PIECES) {
    const n = raw[key];
    if (Number.isInteger(n) && n > 0) out[key] = Math.min(PIECE_MAX, n);
  }
  return out;
}
export function addPieces(a, b) {
  const out = cleanPieces(a);
  for (const [key, n] of Object.entries(cleanPieces(b))) out[key] = Math.min(PIECE_MAX, (out[key] ?? 0) + n);
  return out;
}

// What you have put down on islands their server keeps for a while only
// (room.js `fleeting`), by the island's code: yours again once the server has
// let go of one (profile.js islandGone).
const LENT_MAX = 200;
export function cleanLent(raw) {
  const out = {};
  for (const [code, all] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    const pieces = cleanPieces(all);
    if (isValidCode(code) && Object.keys(pieces).length) out[code] = pieces;
  }
  return Object.fromEntries(Object.entries(out).slice(-LENT_MAX));
}
// That of two players who turn out to be one (main.js playAs).
export function addLent(a, b) {
  const out = cleanLent(a);
  for (const [code, pieces] of Object.entries(cleanLent(b))) out[code] = addPieces(out[code], pieces);
  return cleanLent(out);
}

// The special pieces an edit ([x, y, z, id, ...]) of a world puts down that
// are not there already: [key, cell] each, in its order.
export function putDown(world, cells) {
  const out = [];
  for (let i = 0; i < cells.length; i += 4) {
    const key = pieceOf(cells[i + 3]);
    if (key && pieceOf(world.get(cells[i], cells[i + 1], cells[i + 2])) !== key) out.push([key, i]);
  }
  return out;
}

// ---------------------------------------------------------------- from Santa

// What else is in a present of his besides the toy (santa.js): the first of a
// day has a brick in it, any other a dreamcatcher two times out of three, one
// you have none of while there is one. The bricks are mostly candy ones and
// gold; a jewel on Christmas Eve and Christmas Day. `have`: your pieces; `day`:
// the day of your last brick from him (dayKey). null: nothing else.
const JEWELS = B.JEWEL_BRICKS.map((id) => B.BLOCKS[id].key);
const CANDIES = B.CANDY_BRICKS.map((id) => B.BLOCKS[id].key);
const GOLD = B.BLOCKS[B.GOLD_BRICK].key;
const CHRISTMAS = /-12-2[45]$/;
const oneOf = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
export function giftPiece({ have = {}, day = '', now = Date.now(), rand = Math.random } = {}) {
  const today = dayKey(now);
  if (day !== today) {
    if (CHRISTMAS.test(today)) return { key: rand() < 0.1 ? 'diamond-brick' : oneOf(JEWELS.slice(0, 4), rand), brick: true };
    const r = rand();
    return { key: r < 0.5 ? oneOf(CANDIES, rand) : r < 0.85 ? GOLD : r < 0.98 ? oneOf(JEWELS.slice(0, 4), rand) : 'diamond-brick', brick: true };
  }
  if (rand() < 1 / 3) return null;
  const fresh = DREAMS.filter((p) => !have[p.key]);
  return { key: oneOf(fresh.length ? fresh : DREAMS, rand).key, brick: false };
}

// ---------------------------------------------------------------- whose each is

// The special pieces put down on an island: which, where, and by whom (a
// player's number there; 0: nobody's), and what is still to be given back.
export class Pieces {
  constructor() {
    // By the cell's number in the world: { x, y, z, key, by }.
    this.down = new Map();
    // By player: how many of each are on their way back.
    this.owed = new Map();
    // How many were put down or taken away so far.
    this.changes = 0;
  }

  // A cell of the island changed from one block to another, by the hand of
  // player `by`.
  changed(k, x, y, z, before, after, by) {
    const [had, has] = [pieceOf(before), pieceOf(after)];
    if (had === has) return;
    this.changes++;
    if (had) {
      const p = this.down.get(k);
      this.down.delete(k);
      if (p?.by) this.owe(p.by, p.key);
    }
    if (has) this.down.set(k, { x, y, z, key: has, by });
  }

  owe(pid, key, n = 1) {
    if (!this.owed.has(pid)) this.owed.set(pid, {});
    const all = this.owed.get(pid);
    all[key] = Math.min(PIECE_MAX, (all[key] ?? 0) + n);
  }

  // What a player is owed, handed over: { key: n, ... }.
  pay(pid) {
    const all = this.owed.get(pid);
    this.owed.delete(pid);
    return all ?? null;
  }

  // The first piece an edit takes away that is somebody else's than player
  // pid's: { key, by }, or null.
  notTheirs(world, cells, pid) {
    if (!this.down.size) return null;
    for (let i = 0; i < cells.length; i += 4) {
      if (!world.inBounds(cells[i], cells[i + 1], cells[i + 2])) continue;
      const p = this.down.get(world.index(cells[i], cells[i + 1], cells[i + 2]));
      if (p?.by && p.by !== pid && pieceOf(cells[i + 3]) !== p.key) return p;
    }
    return null;
  }

  // Whether a player has any here, or on their way back.
  has(pid) {
    return this.owed.has(pid) || [...this.down.values()].some((p) => p.by === pid);
  }

  // Moved along with a world that grew (room.js resizeWorld).
  moved(world, dx, dz) {
    const out = new Pieces();
    for (const p of this.down.values()) out.down.set(world.index(p.x + dx, p.y, p.z + dz), { ...p, x: p.x + dx, z: p.z + dz });
    out.owed = this.owed;
    out.changes = this.changes;
    return out;
  }

  save() {
    return {
      ...(this.down.size ? { pieces: [...this.down.values()].map((p) => [p.x, p.y, p.z, p.key, p.by]) } : {}),
      ...(this.owed.size ? { owed: [...this.owed] } : {}),
    };
  }

  // (Only those still there: the rest of a save may have been changed.)
  load(world, { pieces, owed }) {
    for (const [x, y, z, key, by] of rows(pieces)) {
      if (!Number.isInteger(by) || ![x, y, z].every(Number.isInteger) || !world.inBounds(x, y, z) || !key || pieceOf(world.get(x, y, z)) !== key) continue;
      this.down.set(world.index(x, y, z), { x, y, z, key, by });
    }
    for (const [pid, all] of rows(owed)) if (Number.isInteger(pid)) for (const [key, n] of Object.entries(cleanPieces(all))) this.owe(pid, key, n);
  }
}
const rows = (list) => (Array.isArray(list) ? list.filter(Array.isArray) : []);

// What the owner of an island has put down on it, by its save: theirs again
// when the island is let go of. { key: n, ... } (A copy of an island, from a
// file, has none of anybody's: withoutPieces.)
export function piecesIn(save) {
  const out = {};
  for (const [, , , key, by] of rows(save?.pieces)) if (by === save.host && BY_KEY.has(key)) out[key] = (out[key] ?? 0) + 1;
  for (const [pid, all] of rows(save?.owed)) if (pid === save.host) for (const [key, n] of Object.entries(cleanPieces(all))) out[key] = (out[key] ?? 0) + n;
  return cleanPieces(out);
}
export const withoutPieces = ({ pieces, owed, ...save }) => save;
