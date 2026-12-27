// All the snow there is to play with on a Real Snow Island, where it never
// stops snowing: what lies on the ground (blanket.js) and what has been made
// of it (field.js), the balls being rolled, and whatever has been stuck on:
// carrots, coal, sticks, hats...
//
// The host keeps one, and so does every page. Whatever anyone does is a list
// of small acts, each a list of whole numbers (strokes.js, and ROLL and the
// others here): the page that does it has done it at once, the host checks
// it (room.js), does it and tells the others, who do it in the same order.
// And where two people had their hands on the same spot at the same time, the
// host sends everyone what came of it (bricks()).
//
// It is there on an island of its own (snowland.js), its big drifts and its
// first snowman put there by nature (`wild`): only what people changed of
// those is saved.
import { base64ToBytes, bytesToBase64 } from '../world.js';
import { SOLID, TERRAIN } from '../blocks.js';
import { BARE, Blanket } from './blanket.js';
import { EMPTY, Field, MID, N } from './field.js';
import { packCells, packColours, packList, unpackCells, unpackColours, unpackList } from './pack.js';
import { BALL, BANK, DYE, onField, SPECS, strike, U, validStroke } from './strokes.js';

export { MAX_BRICKS, N } from './field.js';
export { U } from './strokes.js';

// Whether an island has snow like this.
export const isSnowland = (world) => (world?.theme ?? world) === 'realsnow';

// ---------------------------------------------------------------- acts

// Besides the strokes to the snow itself:
export const ROLL = 30; // a ball lying about or rolling: where it is and how big
export const GONE = 31; // a ball that is no longer there
export const PUT = 32; // something stuck on
export const PULL = 33; // something pulled off
export const HOLD = 34; // what someone has in their hands (0: nothing)
export const THROW = 35; // a snowball thrown
export const SPLAT = 36; // where it burst

// What can be stuck on. size: how big, in blocks, and how deep in it sits;
// `colours`: how many it comes in (render/life/snow/bits.js draws them).
// grab: where to take hold of it, a rod from so far up it to so far up, so
// thick; or, `round`, how far up its middle is, how tall it is each way from
// there and how wide.
export const BITS = [
  { key: 'carrot', name: 'Carrot', icon: '🥕', size: 0.34, grab: [0, 0.25, 0.055] },
  { key: 'coal', name: 'Coal', icon: '⚫', size: 0.075, grab: [0, 0.01, 0.065] },
  { key: 'button', name: 'Button', icon: '🔘', size: 0.075, colours: 6, grab: [0, 0.01, 0.065] },
  { key: 'stick', name: 'Stick', icon: '🪵', size: 0.85, grab: [0.03, 0.62, 0.05] },
  { key: 'cone', name: 'Pine cone', icon: '🌰', size: 0.2, grab: [0.03, 0.13, 0.065] },
  { key: 'berry', name: 'Berries', icon: '🔴', size: 0.06, grab: [0, 0.02, 0.055] },
  { key: 'stone', name: 'Pebble', icon: '🪨', size: 0.12, grab: [0, 0.02, 0.07] },
  { key: 'twig', name: 'Pine twig', icon: '🌿', size: 0.45, grab: [0.03, 0.38, 0.08] },
  { key: 'scarf', name: 'Scarf', icon: '🧣', size: 0.6, colours: 6, worn: true, round: [-0.01, 0.085, 0.33] },
  { key: 'tophat', name: 'Top hat', icon: '🎩', size: 0.5, colours: 3, top: true, round: [0.17, 0.19, 0.25] },
  { key: 'woolly', name: 'Woolly hat', icon: '🧶', size: 0.5, colours: 6, top: true, round: [0.17, 0.21, 0.27] },
  { key: 'pail', name: 'Bucket hat', icon: '🪣', size: 0.5, colours: 4, top: true, round: [0.19, 0.2, 0.26] },
  { key: 'mitten', name: 'Mitten', icon: '🧤', size: 0.24, colours: 6, grab: [0, 0.15, 0.06] },
  { key: 'glasses', name: 'Sunglasses', icon: '🕶️', size: 0.4, across: true, grab: [-0.12, 0.12, 0.06] },
  { key: 'flag', name: 'Flag', icon: '🚩', size: 0.9, colours: 6, grab: [0, 0.9, 0.06] },
  { key: 'lantern', name: 'Lantern', icon: '🏮', size: 0.3, grab: [0.03, 0.2, 0.085] },
];
export const BIT_BY_KEY = Object.fromEntries(BITS.map((b, i) => [b.key, i]));

// The colours to dye snow with, in the bottle's order: 0 washes it white
// again, and ICE is plain water, that freezes.
export const DYES = [
  { key: 'white', name: 'Fresh snow', colour: '#ffffff' },
  { key: 'red', name: 'Red', colour: '#d81f3c' },
  { key: 'orange', name: 'Orange', colour: '#f2701a' },
  { key: 'yellow', name: 'Yellow', colour: '#f6c21c' },
  { key: 'green', name: 'Green', colour: '#2f9e44' },
  { key: 'teal', name: 'Teal', colour: '#12a5a0' },
  { key: 'blue', name: 'Blue', colour: '#1f62d8' },
  { key: 'purple', name: 'Purple', colour: '#7b3fc4' },
  { key: 'pink', name: 'Pink', colour: '#ee5fa7' },
  { key: 'brown', name: 'Brown', colour: '#6d4326' },
  { key: 'black', name: 'Black', colour: '#23262e' },
  { key: 'ice', name: 'Water, that freezes', colour: '#9fd8f2' },
];
export const ICED = DYES.length - 1;

// How big a rolled ball can be (its radius): any smaller and it is only
// something to throw; and up to which size one person, or two, can lift it.
export const BALL_MIN = 0.14;
export const BALL_MAX = 1.5;
export const LIFT_ALONE = 0.52;
export const LIFT_TOGETHER = 0.85;
export const MAX_BALLS = 60;
export const MAX_BITS = 800;

const ID = [1, 2 ** 31 - 1];
const WAY = [-1000, 1000];
const SEED = [0, 65535];
const SPEED = [-40 * U, 40 * U];
const ACTS = {
  [ROLL]: [ID, 'x', 'y', 'z', [Math.round(BALL_MIN * U), Math.round(BALL_MAX * U)], WAY, WAY, WAY, WAY, SEED, [0, 1]],
  [GONE]: [ID, [0, 2]],
  [PUT]: [ID, [0, BITS.length - 1], 'x', 'y', 'z', WAY, WAY, WAY, WAY, [0, 7], [50, 250], [0, 1]],
  [PULL]: [ID],
  [HOLD]: [[0, 3], [0, Math.round(LIFT_TOGETHER * U)], SEED],
  [THROW]: ['x', 'y', 'z', SPEED, SPEED, SPEED, [4, Math.round(BALL_MIN * 2 * U)]],
  [SPLAT]: ['x', 'y', 'z', [-127, 127], [-127, 127], [-127, 127], [4, 128]],
};

export function validAct(act, world) {
  if (!Array.isArray(act) || act[0] === BANK) return false;
  const spec = ACTS[act[0]];
  if (!spec) return validStroke(act, world);
  if (act.length !== spec.length + 1) return false;
  const far = { x: world.W * U, y: world.H * U, z: world.D * U };
  return spec.every((s, i) => {
    const v = act[i + 1];
    if (!Number.isInteger(v)) return false;
    return typeof s === 'string' ? v >= 0 && v <= far[s] : v >= s[0] && v <= s[1];
  });
}

// Where an act is done (in blocks), or null if nowhere in particular.
export function placeOf(act) {
  const spec = ACTS[act[0]] ?? SPECS[act[0]];
  const i = spec.indexOf('x');
  const k = spec.indexOf('z');
  if (i < 0) return null;
  const j = spec.indexOf('y');
  return [act[i + 1] / U, j < 0 ? null : act[j + 1] / U, act[k + 1] / U];
}

// How a thing stuck on is turned (a quaternion) to stand out along a way (a
// unit vector), turned about that by `spin`.
export function turnTo(nx, ny, nz, spin = 0) {
  let [x, y, z, w] = ny < -0.9999 ? [1, 0, 0, 0] : [nz, 0, -nx, 1 + ny];
  const l = Math.hypot(x, y, z, w);
  [x, y, z, w] = [x / l, y / l, z / l, w / l];
  const s = Math.sin(spin / 2);
  const c = Math.cos(spin / 2);
  return [x * c - z * s, w * s + y * c, x * s + z * c, w * c - y * s];
}

// ---------------------------------------------------------------- the snow

const inside = (field, x, y, z) => field.sample(x, y, z) > MID;

export class Snow {
  constructor(world, { wild = null } = {}) {
    this.world = world;
    this.field = new Field(world);
    this.blanket = new Blanket(world);
    // Balls by id: { id, x, y, z, r (blocks), q, seed, moving }.
    this.balls = new Map();
    // Things stuck on by id: { id, kind, x, y, z, q, colour, size, ground }.
    this.bits = new Map();
    // How often that has changed.
    this.stuck = 0;
    // What nature put there, and what the field was like then.
    this.wild = Array.isArray(wild) ? wild : [];
    this.nature = new Map();
    this.wildBits = new Set();
    this.grow();
  }

  // Puts there what nature does.
  grow() {
    this.field.wilding = true;
    for (const act of this.wild) {
      this.apply(act);
      if (act[0] === PUT) this.wildBits.add(act[1]);
    }
    this.field.wilding = false;
    this.nature = new Map(this.field.bricks);
  }

  // Does an act: how much more made snow there is than before (blocks), or
  // less. fallen(bit): hears of each thing that has nothing to hold on to
  // any more; took: as Blanket.work.
  apply(act, { fallen = null, took = null } = {}) {
    const what = act[0];
    if (onField(act)) {
      const more = strike(this.field, act);
      if (what !== DYE && more < 0) this.loosen(fallen);
      return more;
    }
    if (what < ROLL && what !== BANK) {
      this.blanket.strike(act, took);
      return 0;
    }
    if (what === BANK) return strike(this.field, act);
    if (what === ROLL) {
      const [, id, x, y, z, r, a, b, c, d, seed, moving] = act;
      const had = this.balls.get(id);
      if (!had && this.balls.size >= MAX_BALLS) return 0;
      const l = Math.sqrt(a * a + b * b + c * c + d * d) || 1;
      const ball = had ?? { id };
      Object.assign(ball, { x: x / U, y: y / U, z: z / U, r: r / U, q: l > 1 ? [a / l, b / l, c / l, d / l] : [0, 0, 0, 1], seed, moving: moving === 1 });
      this.balls.set(id, ball);
    } else if (what === GONE) {
      this.balls.delete(act[1]);
    } else if (what === PUT) {
      const [, id, kind, x, y, z, a, b, c, d, colour, size, ground] = act;
      if (this.bits.has(id) || this.bits.size >= MAX_BITS) return 0;
      const l = Math.sqrt(a * a + b * b + c * c + d * d) || 1;
      this.bits.set(id, { id, kind, x: x / U, y: y / U, z: z / U, q: l > 1 ? [a / l, b / l, c / l, d / l] : [0, 0, 0, 1], colour, size: size / 100, ground: ground === 1 });
      this.stuck++;
    } else if (what === PULL) {
      if (this.bits.delete(act[1])) this.stuck++;
    }
    return 0;
  }

  // Things stuck on whose snow has gone fall off.
  loosen(fallen = null) {
    for (const bit of this.bits.values()) {
      if (bit.ground || this.holds(bit)) continue;
      this.bits.delete(bit.id);
      this.stuck++;
      fallen?.(bit);
    }
  }

  // Whether there is still snow behind a thing (its own way in is -y).
  holds(bit) {
    const [x, y, z, w] = bit.q;
    const ux = 2 * (x * y - z * w);
    const uy = 1 - 2 * (x * x + z * z);
    const uz = 2 * (y * z + x * w);
    for (const far of [0.03, 0.09]) if (inside(this.field, bit.x - ux * far, bit.y - uy * far, bit.z - uz * far)) return true;
    return false;
  }

  // A block has been put down or taken away: snow makes room for it.
  blockSet(x, y, z, id, was) {
    const { field, world } = this;
    if (SOLID[id] && !TERRAIN[id]) {
      const b = field.brick(x, y, z);
      if (b) {
        field.put(b.key, x, y, z, EMPTY, null);
        this.loosen();
      }
    }
    if (SOLID[id] !== SOLID[was] && y >= world.top(x, z)) this.blanket.bare(x, z);
  }

  // The snow of a page's own copy of an island (or Pip's), as it was sent,
  // keeping up with the blocks put down in it from then on. (The island's:
  // room.js.)
  static copy(world, save) {
    const snow = Snow.load(world, save);
    world.snow = snow;
    world.onSet = (x, y, z, before, after) => snow.blockSet(x, y, z, after, before);
    return snow;
  }

  // How a ball would be written as an act.
  static roll(b) {
    return [ROLL, b.id, Math.round(b.x * U), Math.round(b.y * U), Math.round(b.z * U), Math.round(b.r * U), ...b.q.map((v) => Math.round(v * 1000)), b.seed, b.moving ? 1 : 0];
  }

  // The same ball set down for good, as a stroke.
  static settle(b) {
    return [BALL, Math.round(b.x * U), Math.round(b.y * U), Math.round(b.z * U), Math.max(6, Math.min(128, Math.round(b.r * U))), ...b.q.map((v) => Math.round(v * 1000)), b.seed];
  }

  static put(b) {
    return [PUT, b.id, b.kind, Math.round(b.x * U), Math.round(b.y * U), Math.round(b.z * U), ...b.q.map((v) => Math.round(v * 1000)), b.colour, Math.round(b.size * 100), b.ground ? 1 : 0];
  }

  // ------------------------------------------------ bricks, as they are

  // The bricks with these keys as text, to send to someone: null for one
  // that is empty.
  bricks(keys) {
    return keys.map((key) => {
      const b = this.field.bricks.get(key);
      return [key, b ? bytesToBase64(packBrick(b)) : 0];
    });
  }

  // Puts bricks that came like that in place. Throws if they are not bricks.
  setBricks(rows) {
    const { H, D, W } = this.world;
    const made = rows.slice(0, 4096).map(([key, text]) => {
      if (!Number.isSafeInteger(key) || key < 0 || key >= W * H * D) throw new Error('no such snow');
      return [key, text ? unpackBrick(base64ToBytes(text)) : { d: EMPTY, c: null }];
    });
    for (const [key, { d, c }] of made) this.setBrick(key, d, c);
    this.loosen();
  }

  setBrick(key, d, c) {
    const { H, D } = this.world;
    const y = key % H;
    const xz = (key - y) / H;
    return this.field.put(key, (xz - (xz % D)) / D, y, xz % D, d, c);
  }

  // ------------------------------------------------ a save

  save() {
    const list = [];
    for (const [key, b] of this.field.bricks) if (this.nature.get(key) !== b) list.push([key, (b.packed ??= packBrick(b))]);
    for (const key of this.nature.keys()) if (!this.field.bricks.has(key)) list.push([key, new Uint8Array(0)]);
    list.sort((a, b) => a[0] - b[0]);
    // The hollows in the ground's: the deepest, if there are too many.
    const holes = [];
    for (const [key, t] of [...this.blanket.tiles]) if (this.blanket.settle(key, t)) holes.push([key, t, Blanket.much(t)]);
    holes.sort((a, b) => b[2] - a[2]);
    const dug = holes.filter((h) => h[2] > 200).slice(0, 2500).sort((a, b) => a[0] - b[0]).map(([key, t]) => [key, packCells(t.d.map((v) => v >> 2), N, N, 1)]);
    const out = { v: 1, wild: this.wild };
    if (list.length) out.made = bytesToBase64(packList(list));
    if (dug.length) out.dug = bytesToBase64(packList(dug));
    if (this.balls.size) out.balls = [...this.balls.values()].map((b) => Snow.roll({ ...b, moving: false }).slice(1));
    const bits = [...this.bits.values()].filter((b) => !this.wildBits.has(b.id)).map((b) => Snow.put(b).slice(1));
    if (bits.length) out.bits = bits;
    const off = [...this.wildBits].filter((id) => !this.bits.has(id));
    if (off.length) out.off = off;
    return out;
  }

  // From a save, or what a host sent: whatever in it makes no sense is left
  // out.
  static load(world, save, wild = null) {
    const list = Array.isArray(save?.wild) ? save.wild.slice(0, 400).filter((a) => validWild(a, world)) : wild;
    const snow = new Snow(world, { wild: list });
    if (!save || typeof save !== 'object') return snow;
    const each = (text, f) => {
      if (typeof text !== 'string') return;
      try {
        for (const [key, bytes] of unpackList(base64ToBytes(text))) f(key, bytes);
      } catch {
        // Cut short: what came before that is still good.
      }
    };
    const { W, H, D } = world;
    each(save.made, (key, bytes) => {
      if (key >= W * H * D || snow.field.made > 8192) return;
      if (!bytes.length) return snow.setBrick(key, EMPTY, null);
      const { d, c } = unpackBrick(bytes);
      const b = snow.setBrick(key, d, c);
      if (b) b.packed = bytes.slice();
      return b;
    });
    each(save.dug, (key, bytes) => {
      if (key >= W * D) return;
      const d = unpackCells(bytes, N, N, 1).map((v) => (v * BARE) / 63);
      snow.blanket.tiles.set(key, { d, at: 0 });
      snow.blanket.fresh.add(key);
    });
    const rows = (what, most, list) => {
      for (const row of Array.isArray(list) ? list.slice(0, most) : []) {
        const act = Array.isArray(row) ? [what, ...row] : null;
        if (act && validAct(act, world)) snow.apply(act);
      }
    };
    rows(ROLL, MAX_BALLS, save.balls);
    for (const id of Array.isArray(save.off) ? save.off : []) if (snow.bits.delete(id)) snow.stuck++;
    rows(PUT, MAX_BITS, save.bits);
    snow.loosen();
    return snow;
  }
}

const validWild = (act, world) => Array.isArray(act) && (act[0] === BANK ? act.length === SPECS[BANK].length + 1 && act.every(Number.isInteger) : validAct(act, world));

// A brick as bytes: whether it has colours, how long its shape is, its
// shape, its colours.
function packBrick(b) {
  const shape = packCells(b.d);
  const colours = b.c ? packColours(b.d, b.c) : [];
  if (!colours.length) return Uint8Array.from([0, ...shape]);
  return Uint8Array.from([1, shape.length & 255, shape.length >> 8, ...shape, ...colours]);
}

function unpackBrick(bytes) {
  if (!bytes[0]) return { d: unpackCells(bytes.subarray(1)), c: null };
  const n = bytes[1] | (bytes[2] << 8);
  const d = unpackCells(bytes.subarray(3, 3 + n));
  const c = unpackColours(d, bytes.subarray(3 + n));
  return { d, c: c.some((v) => v) ? c : null };
}
