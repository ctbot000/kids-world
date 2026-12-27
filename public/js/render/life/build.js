// What is built on a Real Island (render/life/): every block one can build
// with, in what it would be made of if it were real. Walls of brick, cut
// stone and painted masonry, floors of oak and marble, papered walls with a
// skirting board, windows of glass in their frames, lamps, bales of hay, and
// a gingerbread house's biscuit, icing and chocolate.
import * as B from '../../shared/blocks.js';
import { NATURAL } from './ground.js';
import { fills, isCrown, isTreeWood, isWood } from './kinds.js';
import { bytes, HALF } from './matter.js';
import { isSheet } from './snow/lie.js';
import { made, Solids } from './solids.js';

const { PI, cos, max, min, sin } = Math;
const ID = Object.fromEntries([...B.BLOCKS].map((b, i) => [b?.key, i]));

// The six ways a face can look, and which way is across it and which up (as
// matter.js finds a block's edges).
export const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const U = [2, 2, 0, 0, 0, 0];
const V = [1, 1, 2, 2, 1, 1];
const forward = (d) => d >> 1 === 2 === !(d & 1);

export function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Shapes on the faces of blocks, as well as those of solids.js.
export class Works extends Solids {
  // The point (u, v) of face d of the cell at (x, y, z), lifted off it.
  spot(x, y, z, d, u, v, lift) {
    const p = [x, y, z];
    p[d >> 1] += d & 1 ? -lift : 1 + lift;
    p[U[d]] += u;
    p[V[d]] += v;
    return p;
  }

  // Part of face d, from (u0, v0) to (u1, v1): turn: its picture on its
  // side; edge: which of its edges are free (bits: -u, +u, -v, +v).
  pane(x, y, z, d, mat, { u0 = 0, v0 = 0, u1 = 1, v1 = 1, lift = 0, turn = false, edge = 0, shift = 0, own = false } = {}) {
    const n = DIR[d];
    const ids = [];
    this.edge = edge;
    for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
      const p = this.spot(x, y, z, d, u, v, lift);
      const [a, b] = own ? [u, v] : [p[U[d]] + shift, p[V[d]] + shift * 0.6];
      ids.push(this.v(p[0], p[1], p[2], n[0], n[1], n[2], turn ? b : a, turn ? a : b, mat));
    }
    this.edge = 0;
    if (forward(d)) this.quad(ids[0], ids[1], ids[2], ids[3]);
    else this.quad(ids[3], ids[2], ids[1], ids[0]);
  }

  // A shape laid on face d: its corners, going round, [u, v] each.
  shape(x, y, z, d, points, mat, lift = 0.002) {
    const n = DIR[d];
    let area = 0;
    points.forEach(([u, v], i) => {
      const q = points[(i + 1) % points.length];
      area += u * q[1] - q[0] * v;
    });
    const ids = points.map(([u, v]) => {
      const p = this.spot(x, y, z, d, u, v, lift);
      return this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[U[d]], p[V[d]], mat);
    });
    const ccw = area > 0 === forward(d);
    for (let i = 1; i + 1 < ids.length; i++) ccw ? this.tri(ids[0], ids[i], ids[i + 1]) : this.tri(ids[0], ids[i + 1], ids[i]);
  }

  // A star, a disc: laid on face d about (u, v).
  star(x, y, z, d, u, v, r, mat, { points = 5, turn = 0, inner = 0.42, lift = 0.002 } = {}) {
    for (let i = 0; i < points; i++) {
      const at = (k, rad) => {
        const a = PI / 2 + turn + (k / points) * PI * 2;
        return [u + cos(a) * rad, v + sin(a) * rad];
      };
      this.shape(x, y, z, d, [[u, v], at(i - 0.5, r * inner), at(i, r), at(i + 0.5, r * inner)], mat, lift);
    }
  }
  disc(x, y, z, d, u, v, r, mat, { lift = 0.002, sides = 10 } = {}) {
    this.shape(x, y, z, d, Array.from({ length: sides }, (_, k) => [u + cos((k / sides) * PI * 2) * r, v + sin((k / sides) * PI * 2) * r]), mat, lift);
  }

  // Everything until `back` is put on face d of the cell at (x, y, z): out
  // of it is up (y), across it is x, up it is -z.
  onFace(x, y, z, d) {
    const n = DIR[d];
    const down = [0, 0, 0];
    down[V[d]] = -1;
    const across = [n[1] * down[2] - n[2] * down[1], n[2] * down[0] - n[0] * down[2], n[0] * down[1] - n[1] * down[0]];
    this.stack.push(this.m);
    this.m = [across[0], n[0], down[0], across[1], n[1], down[1], across[2], n[2], down[2], ...this.spot(x, y, z, d, 0.5, 0.5, 0)];
    return this;
  }
}

// ---------------------------------------------------------------- finishes

const paint = (colour, rough = 1) => {
  // (House paint, not a toy's: a little of its brightness taken off.)
  const [r, g, b] = bytes(colour);
  const grey = r * 0.3 + g * 0.59 + b * 0.11;
  return made('painted', [r, g, b].map((v) => (v * 0.86 + grey * 0.14) * 0.93), { rough });
};
const stoneWall = made('masonry');
const brick = made('brick');
const oak = made('planks');
const beam = made('timber');
const beamEnd = made('rings');
const grey = made('timber', [170, 172, 180]);
const straw = made('straw');
const ice = made('ice', [HALF, HALF, HALF], { rough: 0.7 });
const asphalt = made('grit', [74, 75, 78], { rough: 1.05 });
const white = made('plaster', [226, 222, 212]);
const skirting = made('plain', [236, 233, 225], { rough: 0.7 });
const iron = made('metal', [58, 56, 54], { rough: 1.1, metal: 0.8 });
const brass = made('metal', [236, 190, 104], { rough: 0.3, metal: 1 });
const steel = made('metal', [176, 180, 186], { rough: 0.8, metal: 1 });
const darkWood = made('wood', [104, 74, 48], { rough: 0.9 });
const biscuit = made('crumb', [206, 150, 88]);
const dark = made('plain', [58, 34, 22], { rough: 0.5 });
const cocoa = made('plain', [86, 52, 34], { rough: 0.62 });
const icing = made('plain', [244, 158, 192], { rough: 0.5 });
const cloth = (c) => made('cloth', bytes(c).map((v) => v * 0.92));
const wool = (c) => made('wool', bytes(c).map((v) => v * 0.86));
const paperOf = (c) => made('paper', c, { rough: 0.95 });

// ---------------------------------------------------------------- blocks

// Which of a face's edges are free: worn round there.
function edges(c, d) {
  const { world, x, y, z } = c;
  const n = DIR[d];
  let bits = 0;
  [[U[d], -1], [U[d], 1], [V[d], -1], [V[d], 1]].forEach(([axis, s], k) => {
    const p = [x, y, z];
    p[axis] += s;
    if (!c.fills(p[0], p[1], p[2])) bits |= 1 << k;
    else if (c.fills(p[0] + n[0], p[1] + n[1], p[2] + n[2])) return;
  });
  return bits;
}
// A plain block: what each open face is made of.
function cube(c, finish) {
  for (let d = 0; d < 6; d++) {
    if (!c.open[d]) continue;
    const f = typeof finish === 'function' ? finish(d) : finish;
    if (f) c.w.pane(c.x, c.y, c.z, d, f.mat ?? f, { turn: f.turn ?? false, edge: edges(c, d), shift: f.shift ?? 0, own: f.own ?? false });
  }
}
// Something on each open face (sides only, if said).
function each(c, put, sides = false) {
  for (let d = 0; d < 6; d++) if (c.open[d] && !(sides && d >> 1 === 1)) put(d);
}

// Beams along whichever way they run on: up, or along a row.
function timber(c, mat, end) {
  const { id, world, x, y, z } = c;
  const same = (a, b, e) => world.get(x + a, y + b, z + e) === id;
  let way = 1;
  if (!same(0, 1, 0) && !same(0, -1, 0)) way = same(1, 0, 0) || same(-1, 0, 0) ? 0 : same(0, 0, 1) || same(0, 0, -1) ? 2 : 1;
  cube(c, (d) => (d >> 1 === way ? { mat: end } : { mat, turn: V[d] !== way }));
}

// A strip of wood along the foot of a papered wall, where there is a floor.
function skirt(c, d) {
  const n = DIR[d];
  const { w, world, x, y, z } = c;
  if (!c.fills(x + n[0], y - 1, z + n[2]) || NATURAL[world.get(x + n[0], y - 1, z + n[2])]) return;
  const t = 0.018;
  if (d >> 1 === 0) {
    const px = d & 1 ? x - t : x + 1;
    w.box(px, y, z, px + t, y + 0.11, z + 1, skirting, { r: 0.006, skip: 0b110000 });
  } else {
    const pz = d & 1 ? z - t : z + 1;
    w.box(x, y, pz, x + 1, y + 0.11, pz + t, skirting, { r: 0.006, skip: 0b000011 });
  }
}
const papered = (ground, motif) => (c) => {
  cube(c, (d) => (d >> 1 === 1 ? white : ground));
  each(c, (d) => {
    motif(c, d);
    skirt(c, d);
  }, true);
};

function lamp(c, on = true) {
  const { w, x, y, z } = c;
  const glass = on ? made('paper', [255, 206, 138], { rough: 0.5, glow: 0.3 }) : made('paper', [206, 200, 186], { rough: 0.5 });
  each(c, (d) => w.pane(x, y, z, d, glass, { u0: 0.04, v0: 0.04, u1: 0.96, v1: 0.96, lift: -0.035 }));
  // Its frame, and the bars across its panes.
  const T = 0.075;
  for (const a of [0, 1 - T]) {
    for (const b of [0, 1 - T]) {
      w.box(x, y + a, z + b, x + 1, y + a + T, z + b + T, darkWood, { r: 0.012 });
      w.box(x + a, y, z + b, x + a + T, y + 1, z + b + T, darkWood, { r: 0.012 });
      w.box(x + a, y + b, z, x + a + T, y + b + T, z + 1, darkWood, { r: 0.012 });
    }
  }
  each(c, (d) => {
    w.onFace(x, y, z, d);
    w.box(-0.44, -0.04, -0.016, 0.44, -0.012, 0.016, darkWood, { r: 0.004 });
    w.box(-0.016, -0.04, -0.44, 0.016, -0.012, 0.44, darkWood, { r: 0.004 });
    w.back();
  });
}

// Bands slanting across a face: every other one of them.
function stripes(c, d, mat, n = 4, wide = 0.5) {
  const { w, x, y, z } = c;
  for (let i = -n; i < n; i++) {
    const a = i / n;
    const b = a + wide / n;
    // Between the lines v = u + a and v = u + b, inside the square.
    const pts = [];
    const add = (u, v) => pts.push([u, v]);
    if (b <= -1 || a >= 1) continue;
    if (a >= 0) {
      add(0, a);
      add(1 - a, 1);
      if (b < 1) add(1 - b, 1);
      else add(0, 1);
      if (b < 1) add(0, b);
    } else {
      add(-a, 0);
      add(1, 1 + a);
      if (b <= 0) {
        add(1, 1 + b);
        add(-b, 0);
      } else {
        add(1, 1);
        add(1 - b, 1);
        add(0, b);
        add(0, 0);
      }
    }
    w.shape(x, y, z, d, pts, mat, 0.0008);
  }
}

function crate(c, open) {
  const { w, x, y, z } = c;
  cube(c, (d) => ({ mat: made('planks', [170, 150, 128]), turn: d >> 1 !== 1 }));
  const m = made('wood', [150, 104, 62]);
  each(c, (d) => {
    w.onFace(x, y, z, d);
    const T = 0.1;
    for (const s of [-1, 1]) {
      w.box(-0.5, 0, s * (0.5 - T / 2) - T / 2, 0.5, 0.022, s * (0.5 - T / 2) + T / 2, m, { r: 0.005 });
      w.box(s * (0.5 - T / 2) - T / 2, 0, -0.4, s * (0.5 - T / 2) + T / 2, 0.022, 0.4, m, { r: 0.005 });
    }
    if (d !== 2) {
      w.place(0, 0, 0, PI / 4);
      w.box(-0.55, 0, -T / 2, 0.55, 0.018, T / 2, m, { r: 0.005 });
      w.back();
    }
    w.back();
  });
}

const GEMS = {
  [B.RUBY_ROCK ?? ID['ruby-rock']]: [196, 18, 42],
  [ID['sapphire-rock']]: [24, 60, 196],
  [ID['emerald-rock']]: [16, 150, 78],
  [ID['amethyst-rock']]: [136, 62, 196],
  [ID['diamond-rock']]: [206, 232, 240],
};
// Crystals grown out of a rock's open faces.
function crystals(c, tint, { n = 6, size = 1, glow = 0.015 } = {}) {
  const { w, x, y, z } = c;
  const m = made('plain', tint, { rough: 0.16, glow });
  each(c, (d) => {
    // (The more of the rock's edges are free, the rounder its skin.)
    const e = edges(c, d);
    const free = (e & 1) + ((e >> 1) & 1) + ((e >> 2) & 1) + ((e >> 3) & 1);
    for (let i = 0; i < n; i++) {
      const h = (k) => hash3(x * 7 + i * 13 + k, y * 11 + d * 5, z * 3 + k * 17);
      const s = (0.035 + 0.055 * h(1)) * size;
      const wide = 0.78 - free * 0.12;
      w.onFace(x, y, z, d);
      w.place((h(2) - 0.5) * wide, -0.05 - free * 0.045, (h(3) - 0.5) * wide, h(4) * 6.28, { lean: (h(5) - 0.5) * 1.1, tip: (h(6) - 0.5) * 1.1 });
      w.lathe([[s * 0.72, 0], [s, s * 1.1], [s * 0.92, s * 2.1], [0, s * 3.1]], m, { sides: 6, hard: 2 });
      w.back();
      w.back();
    }
  });
}

const flower = (c, d, u, v, r, petal, turn) => {
  const { w, x, y, z } = c;
  const leaf = paperOf([112, 134, 92]);
  for (const s of [-1, 1]) {
    const a = turn + s * 1.1 - PI / 2;
    w.shape(x, y, z, d, [[u, v], [u + cos(a - 0.25) * r * 1.2, v + sin(a - 0.25) * r * 1.2], [u + cos(a) * r * 1.9, v + sin(a) * r * 1.9], [u + cos(a + 0.25) * r * 1.2, v + sin(a + 0.25) * r * 1.2]], leaf, 0.0008);
  }
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * PI * 2;
    w.disc(x, y, z, d, u + cos(a) * r * 0.62, v + sin(a) * r * 0.62, r * 0.46, paperOf(petal.map((q) => q * (0.94 + 0.06 * (i % 2)))), { lift: 0.0012 + i * 0.0001, sides: 7 });
  }
  w.disc(x, y, z, d, u, v, r * 0.34, paperOf([222, 178, 92]), { lift: 0.0024, sides: 8 });
};

// A roof's slope (blocks.js ROOFS): from its foot, at its front, up to the
// top of the cell at its back, in courses of slates or tiles each lying over
// the one below it, or a mat of turf with its grass blowing about. Drawn with
// what is built, not the furniture: a roof is seen from far off.
const slateOf = [104, 114, 128];
const tileOf = [186, 88, 62];
const turfOf = [104, 138, 66];
const board = made('planks', [150, 124, 98]);
function slope(c, kind) {
  const { w, world, x, y, z, id } = c;
  const { front } = B.BLOCKS[id];
  // Up it is -z in here, its foot at +z.
  w.place(x + 0.5, y, z + 0.5, [PI / 2, 0, -PI / 2, PI][front]);
  // Its underside, and its ends, where nothing goes on beside it.
  const up = -PI / 4;
  const side = [[0, -1], [1, 0], [0, 1], [-1, 0]][front];
  const goesOn = (s) => B.BLOCKS[world.get(x + side[0] * s, y, z + side[1] * s)]?.front === front;
  const L = Math.SQRT2;
  w.place(0, 0.5, 0, 0, { lean: -up });
  w.box(-0.5, -0.075, -L / 2, 0.5, -0.02, L / 2, board, { r: 0.004 });
  const h = (i, k) => hash3(x * 9 + i, y * 13 + k, z * 9 + front);
  if (kind === 'turf') {
    // One sheet of grass from cell to cell: how high it lies and how green it
    // is come from where it is in the world, so no seams show.
    const at = (a, b) => {
      const [X, Y, Z] = w.world(a, 0, b);
      const q = X + Z * 1.7 + Y * 2.3;
      return 0.5 + 0.25 * sin(X * 1.9 + Z * 1.3 + Y) + 0.25 * sin(Z * 2.7 - X * 0.8 + q * 0.3);
    };
    const sod = made('wool', turfOf.map((q) => q * 0.8), { rough: 1.1 });
    w.sheet((u, v) => {
      const [a, b] = [u - 0.5, (0.5 - v) * (L + 0.02)];
      return [a, 0.05 + 0.075 * at(a, b), b];
    }, 6, 8, sod, { both: true });
    w.box(-0.5, -0.02, L / 2 - 0.05, 0.5, 0.06, L / 2 + 0.02, made('wool', [92, 74, 50], { rough: 1.1 }), { r: 0.02 });
    for (let i = 0; i < 90; i++) {
      const [a, b] = [h(i, 2) - 0.5, (h(i, 3) - 0.5) * L];
      const green = at(a, b);
      const tall = 0.12 + 0.2 * h(i, 4) * (0.6 + 0.8 * green);
      const wide = 0.012 + 0.012 * h(i, 8);
      const dry = h(i, 9) > 0.86;
      const blade = made('wool', dry ? [176, 160, 88] : turfOf.map((q, k) => q * (0.72 + 0.4 * h(i, 5) + 0.3 * green) + (k === 1 ? 12 : 0)), { rough: 1 });
      const turn = h(i, 6) * PI;
      const [cx, cz] = [cos(turn) * wide, sin(turn) * wide];
      // (Up, not out from the slope of it: grass grows up.)
      const [lx, ly, lz] = [(h(i, 7) - 0.5) * 0.12, tall * 0.8, -tall * 0.6 + 0.05 * h(i, 10)];
      const y0 = 0.05 + 0.075 * green;
      const n = [0, 0.8, 0.6];
      const ids = [[a - cx, y0, b - cz], [a + cx, y0, b + cz], [a + lx, y0 + ly, b + lz]].map(([px, py, pz], k) => w.v(px, py, pz, ...n, k * 0.02, py, blade));
      w.tri(ids[0], ids[1], ids[2]);
      w.tri(ids[2], ids[1], ids[0]);
    }
  } else {
    const slate = kind === 'slate';
    const rows = slate ? 5 : 4;
    const cols = slate ? 4 : 5;
    const deep = L / rows;
    for (let i = 0; i < rows; i++) {
      // (From the foot of it up; every other row half a slate along.)
      const foot = L / 2 - i * deep;
      const shift = slate && (i + y * rows) % 2 ? 0.5 / cols : 0;
      for (let j = shift ? -1 : 0; j < cols; j++) {
        const a = max(-0.5, -0.5 + j / cols + shift) + 0.004;
        const b = min(0.5, -0.5 + (j + 1) / cols + shift) - 0.004;
        if (b - a < 0.02) continue;
        const own = h(i * 7 + j + 20, 8);
        const mat = made(slate ? 'stone' : 'plaster', (slate ? slateOf : tileOf).map((q) => q * (0.78 + 0.4 * own)), { rough: slate ? 0.75 : 0.95 });
        const low = foot + 0.03 + 0.012 * h(i * 7 + j, 9);
        if (slate) {
          w.place(0, 0, low, 0, { lean: 0.07 });
          w.box(a, -0.01, -deep - 0.06, b, 0.024, 0, mat, { r: 0.004 });
          w.back();
        } else {
          // Each tile bowed across, as half a pipe is.
          w.place((a + b) / 2, -0.015, low, 0, { lean: 0.09 });
          w.sheet((u, v) => {
            const q = (u - 0.5) * PI;
            return [sin(q) * (b - a) * 0.5, 0.012 + cos(q) * 0.062, -v * (deep + 0.05)];
          }, 6, 1, mat, { both: true });
          w.back();
        }
      }
    }
  }
  w.back();
  // A board along each end of it.
  for (const s of [-1, 1]) {
    if (goesOn(s)) continue;
    w.place(s * 0.5, 0.5, 0, 0, { lean: -up });
    w.box(-0.03, -0.12, -L / 2 - 0.02, 0.03, 0.07, L / 2 + 0.02, darkWood, { r: 0.008 });
    w.back();
  }
  w.back();
}

const BLOCK = {
  'roof-slate': (c) => slope(c, 'slate'),
  'roof-tile': (c) => slope(c, 'tile'),
  'roof-turf': (c) => slope(c, 'turf'),
  stone: (c) => cube(c, stoneWall),
  'brick-wall': (c) => cube(c, brick),
  planks: (c) => cube(c, oak),
  'escape-floor': (c) => cube(c, oak),
  wood: (c) => timber(c, beam, beamEnd),
  'katsura-wood': (c) => timber(c, grey, beamEnd),
  ice: (c) => cube(c, ice),
  lamp: (c) => lamp(c),
  'escape-lamp': (c) => lamp(c),
  'sky-lantern': (c) => lamp(c),
  'lantern-lamp-on': (c) => lamp(c),
  'lantern-lamp': (c) => lamp(c, false),
  'star-block': (c) => {
    cube(c, made('metal', [214, 166, 84], { rough: 0.42, metal: 1 }));
    const glow = made('paper', [255, 214, 120], { rough: 0.4, glow: 0.42 });
    each(c, (d) => {
      c.w.star(c.x, c.y, c.z, d, 0.5, 0.48, 0.37, brass, { lift: 0.004, inner: 0.46 });
      c.w.star(c.x, c.y, c.z, d, 0.5, 0.48, 0.32, glow, { lift: 0.007, inner: 0.44 });
    });
  },
  cloud: (c) => {
    // Billows heaped on one another, soft and bright through and through.
    const m = made('plain', [250, 251, 255], { rough: 1.1, glow: 0.004 });
    const { w, x, y, z } = c;
    cube(c, m);
    each(c, (d) => {
      const h = (i, k) => hash3(x * 5 + i, y * 7 + d, z * 3 + k);
      for (const [u, v] of [[0.26, 0.28], [0.74, 0.3], [0.3, 0.74], [0.72, 0.72], [0.5, 0.5]]) {
        const i = Math.round(u * 50 + v * 9);
        const p = w.spot(x, y, z, d, u + (h(i, 1) - 0.5) * 0.12, v + (h(i, 2) - 0.5) * 0.12, u === 0.5 ? -0.1 : -0.2);
        w.ball(p[0], p[1], p[2], 0.31 + 0.07 * h(i, 3), m, { sides: 14, rows: 10 });
      }
    });
  },
  frosting: (c) => {
    const { w, x, y, z } = c;
    cube(c, (d) => (d === 2 ? icing : biscuit));
    each(c, (d) => {
      // It has run down the sides, further here than there.
      const n = 6;
      const drip = (k) => 0.62 - 0.2 * hash3(Math.round((d >> 1 === 0 ? z : x) * n + k), y, d >> 1);
      for (let k = 0; k < n; k++) {
        const [a, b] = [k / n, (k + 1) / n];
        const [p, q] = [drip(k), drip(k + 1)];
        const m = (p + q) / 2 - 0.05;
        w.shape(x, y, z, d, [[a, 1.001], [a, p], [(a + b) / 2, m], [b, q], [b, 1.001]], icing, 0.012);
      }
    }, true);
    if (c.open[2]) {
      const tints = [[232, 72, 72], [250, 206, 70], [96, 170, 230], [246, 246, 244], [120, 196, 110]];
      for (let i = 0; i < 9; i++) {
        const [u, v] = [hash3(x, i, z), hash3(z, i + 9, x)];
        w.place(x + 0.08 + 0.84 * u, y + 1.004, z + 0.08 + 0.84 * v, u * 9);
        w.box(-0.032, 0, -0.008, 0.032, 0.014, 0.008, made('plain', tints[i % 5], { rough: 0.5 }), { r: 0.006 });
        w.back();
      }
    }
  },
  cookie: (c) => {
    const { w, x, y, z } = c;
    cube(c, biscuit);
    each(c, (d) => {
      for (let i = 0; i < 6; i++) {
        const p = w.spot(x, y, z, d, 0.1 + 0.8 * hash3(x + i * 3, y + d, z), 0.1 + 0.8 * hash3(x, y + d * 3, z + i), -0.008);
        const r = 0.035 + 0.03 * hash3(x, y + i, z + d);
        w.ball(p[0], p[1], p[2], r, dark, { ry: r * 0.8, sides: 7, rows: 5 });
      }
    });
  },
  'candy-cane': (c) => {
    cube(c, made('plain', [246, 242, 236], { rough: 0.24 }));
    const red = made('plain', [204, 24, 34], { rough: 0.24 });
    each(c, (d) => stripes(c, d, red));
  },
  chocolate: (c) => {
    const { w, x, y, z } = c;
    cube(c, cocoa);
    each(c, (d) => {
      for (const u of [0, 0.5]) {
        for (const v of [0, 0.5]) {
          const at = (a, b, l) => w.spot(x, y, z, d, u + a, v + b, l);
          const lo = [[0.02, 0.02], [0.48, 0.02], [0.48, 0.48], [0.02, 0.48]].map(([a, b]) => at(a, b, 0));
          const hi = [[0.075, 0.075], [0.425, 0.075], [0.425, 0.425], [0.075, 0.425]].map(([a, b]) => at(a, b, 0.035));
          slab(w, lo, hi, cocoa, DIR[d]);
        }
      }
    });
  },
  hay: (c) => {
    const { w, x, y, z } = c;
    cube(c, straw);
    const twine = made('cloth', [176, 72, 48]);
    each(c, (d) => {
      for (const v of [0.28, 0.72]) w.pane(x, y, z, d, twine, { v0: v - 0.012, v1: v + 0.012, lift: 0.003 });
    }, true);
    if (c.open[2]) for (const v of [0.28, 0.72]) w.pane(x, y, z, 2, twine, { v0: v - 0.012, v1: v + 0.012, lift: 0.003 });
  },
  elevator: (c) => {
    const { w, x, y, z } = c;
    cube(c, (d) => (d >> 1 === 1 ? made('metal', [120, 124, 130], { rough: 1, metal: 1 }) : steel));
    const yellow = made('plain', [236, 180, 32], { rough: 0.7 });
    const black = made('plain', [28, 28, 30], { rough: 0.8 });
    each(c, (d) => {
      const side = d >> 1 !== 1;
      const bands = side ? [[0, 0, 1, 0.1], [0, 0.9, 1, 1]] : [[0, 0, 1, 0.09], [0, 0.91, 1, 1]];
      for (const [u0, v0, u1, v1] of bands) {
        w.pane(x, y, z, d, yellow, { u0, v0, u1, v1, lift: 0.0015 });
        for (let k = 0; k < 6; k++) w.shape(x, y, z, d, [[k / 6, v0], [(k + 0.5) / 6, v0], [min(1, (k + 1) / 6), v1], [(k + 0.5) / 6, v1]], black, 0.0022);
      }
      if (side) return;
      w.shape(x, y, z, d, [[0.22, 0.46], [0.44, 0.46], [0.33, 0.7]], made('plain', [44, 190, 92], { glow: 0.12 }), 0.002);
      w.shape(x, y, z, d, [[0.56, 0.62], [0.78, 0.62], [0.67, 0.38]], made('plain', [214, 52, 44], { glow: 0.12 }), 0.002);
    });
  },
  trampoline: (c) => {
    const { w, x, y, z, world } = c;
    const mat = made('cloth', [34, 35, 38], { rough: 0.9 });
    const pad = made('leather', [32, 84, 176], { rough: 0.8 });
    w.box(x, y + 0.86, z, x + 1, y + 0.9, z + 1, mat, { r: 0.004 });
    const on = (a, b) => world.get(x + a, y, z + b) === ID.trampoline;
    for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 2], [0, -1, 2]]) {
      if (on(a, b)) continue;
      const [px, pz] = [x + 0.5 + a * 0.4, z + 0.5 + b * 0.4];
      w.box(px - (a ? 0.1 : 0.5), y + 0.86, pz - (b ? 0.1 : 0.5), px + (a ? 0.1 : 0.5), y + 0.95, pz + (b ? 0.1 : 0.5), pad, { r: 0.035 });
      const e = [x + 0.5 + a * 0.47, z + 0.5 + b * 0.47];
      w.tube(a ? [[e[0], y + 0.84, z], [e[0], y + 0.84, z + 1]] : [[x, y + 0.84, e[1]], [x + 1, y + 0.84, e[1]]], 0.026, steel, { sides: 7 });
      for (const s of [-0.42, 0.42]) {
        const f = a ? [e[0], z + 0.5 + s] : [x + 0.5 + s, e[1]];
        w.tube([[f[0], y + 0.84, f[1]], [f[0], y + 0.02, f[1]]], 0.022, steel, { sides: 7 });
        w.cyl(f[0], y, y + 0.05, f[1], 0.034, made('plain', [30, 30, 32]), { sides: 8 });
      }
    }
  },
  parquet: (c) => {
    const { w, x, y, z } = c;
    each(c, (d) => {
      const e = edges(c, d);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          const across = (i + j) % 2 === 1;
          for (let k = 0; k < 4; k++) {
            const [a, b] = [k / 8, (k + 1) / 8];
            const h = hash3(x * 8 + i * 4 + k, y * 5 + d, z * 8 + j);
            const m = made('wood', [176 + 34 * h, 124 + 30 * h, 74 + 24 * h].map((v) => v * 0.94), { rough: 0.62 });
            const [u0, u1, v0, v1] = across ? [i / 2, (i + 1) / 2, j / 2 + a, j / 2 + b] : [i / 2 + a, i / 2 + b, j / 2, (j + 1) / 2];
            w.pane(x, y, z, d, m, { u0: u0 + 0.0015, u1: u1 - 0.0015, v0: v0 + 0.0015, v1: v1 - 0.0015, turn: across, shift: h * 9, edge: e });
          }
        }
      }
      w.pane(x, y, z, d, dark, { lift: -0.003 });
    });
  },
  'checker-floor': (c) => {
    const { w, x, y, z } = c;
    each(c, (d) => {
      const e = edges(c, d);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          const h = hash3(x * 2 + i, y * 3 + d, z * 2 + j);
          const m = made('marble', (i + j) % 2 ? [56, 60, 68] : [232, 229, 222], { rough: 0.5 });
          w.pane(x, y, z, d, m, { u0: i / 2 + 0.002, u1: (i + 1) / 2 - 0.002, v0: j / 2 + 0.002, v1: (j + 1) / 2 - 0.002, shift: h * 7, edge: e });
        }
      }
      w.pane(x, y, z, d, made('plaster', [150, 146, 138]), { lift: -0.003 });
    });
  },
  'wallpaper-stripes': papered(paperOf([240, 226, 222]), (c, d) => {
    for (let i = 0; i < 5; i++) {
      c.w.pane(c.x, c.y, c.z, d, paperOf([222, 160, 176]), { u0: i / 5 + 0.03, u1: i / 5 + 0.11, lift: 0.0008 });
      c.w.pane(c.x, c.y, c.z, d, paperOf([206, 136, 156]), { u0: i / 5 + 0.145, u1: i / 5 + 0.152, lift: 0.0008 });
    }
  }),
  'wallpaper-flowers': papered(paperOf([240, 230, 200]), (c, d) => {
    const tints = [[206, 92, 122], [94, 114, 178], [156, 100, 170], [214, 120, 88]];
    [[0.25, 0.25], [0.75, 0.25], [0, 0.5], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75], [0.5, 0.001], [0, 0.001]].forEach(([u, v], i) => {
      if (u < 0.05 || v < 0.05) return;
      flower(c, d, u, v, i === 3 ? 0.085 : 0.066, tints[i % 4], i * 1.3);
    });
  }),
  'wallpaper-dots': papered(paperOf([176, 202, 218]), (c, d) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.w.disc(c.x, c.y, c.z, d, (i + (j % 2 ? 0.75 : 0.25)) / 4, (j + 0.5) / 4, 0.026, paperOf([242, 243, 240]), { lift: 0.0009, sides: 9 });
  }),
  'wallpaper-stars': papered(paperOf([38, 46, 88]), (c, d) => {
    const gold = made('metal', [220, 180, 104], { rough: 0.55, metal: 1 });
    for (let i = 0; i < 9; i++) {
      const h = (k) => hash3(c.x * 3 + i, c.y * 5 + k, c.z * 7 + d);
      c.w.star(c.x, c.y, c.z, d, 0.08 + 0.84 * h(1), 0.08 + 0.84 * h(2), 0.018 + 0.03 * h(3) ** 2, gold, { turn: h(4) * 2, lift: 0.0009 });
    }
  }),
  'wallpaper-party': papered(paperOf([244, 236, 214]), (c, d) => {
    const tints = [[226, 92, 92], [92, 156, 220], [244, 190, 70], [116, 184, 112], [190, 120, 200]];
    for (let i = 0; i < 16; i++) {
      const h = (k) => hash3(c.x * 3 + i, c.y * 5 + k, c.z * 7 + d);
      const [u, v, a] = [0.05 + 0.9 * h(1), 0.05 + 0.9 * h(2), h(3) * 6];
      const [p, q] = [cos(a) * 0.022, sin(a) * 0.022];
      c.w.shape(c.x, c.y, c.z, d, [[u - p + q * 0.3, v - q - p * 0.3], [u + p + q * 0.3, v + q - p * 0.3], [u + p - q * 0.3, v + q + p * 0.3], [u - p - q * 0.3, v - q + p * 0.3]], paperOf(tints[i % 5]), 0.0009);
    }
  }),
  bomb: (c) => {
    const { w, x, y, z } = c;
    const iron = made('metal', [84, 88, 96], { rough: 0.72, metal: 0.25 });
    [[0.32, 0.3, 0.3], [0.7, 0.36, 0.27], [0.5, 0.72, 0.3]].forEach(([u, v, r], i) => {
      w.ball(x + u, y + r, z + v, r * 0.98, iron, { sides: 18, rows: 12 });
      w.place(x + u, y + r, z + v, i * 2.1, { lean: 0.35 });
      w.cyl(0, r * 0.9, r * 1.16, 0, 0.07, iron, { sides: 10 });
      w.tube([[0, r * 1.1, 0], [0.01, r * 1.4, 0.01], [0.07, r * 1.55, 0.03]], 0.012, made('cloth', [196, 176, 140]), { sides: 6 });
      w.ball(0.07, r * 1.56, 0.03, 0.018, made('plain', [255, 150, 50], { glow: 0.5 }), { sides: 6, rows: 4 });
      w.back();
    });
  },
  'race-track': (c) => cube(c, asphalt),
  'escape-wall': (c) => cube(c, made('painted', [70, 54, 108])),
  'escape-trim': (c) => cube(c, brass),
  'escape-crate': (c) => crate(c, false),
  'escape-crate-open': (c) => crate(c, true),
  'map-paper': (c) => cube(c, paperOf([222, 202, 152])),
  'map-x': (c) => {
    cube(c, paperOf([222, 202, 152]));
    const red = paperOf([184, 34, 28]);
    each(c, (d) => {
      c.w.shape(c.x, c.y, c.z, d, [[0.16, 0.24], [0.24, 0.16], [0.84, 0.76], [0.76, 0.84]], red, 0.001);
      c.w.shape(c.x, c.y, c.z, d, [[0.76, 0.16], [0.84, 0.24], [0.24, 0.84], [0.16, 0.76]], red, 0.0013);
    });
  },
  crystal: (c) => crystal(c, [150, 84, 226]),
  'crystal-blue': (c) => crystal(c, [70, 168, 232]),
  mass: (c) => cube(c, stoneWall),
  'wild-lighthouse': (c) => cube(c, stoneWall),
  'lightning-rod': (c) => {
    c.w.box(c.x + 0.2, c.y, c.z + 0.2, c.x + 0.8, c.y + 0.3, c.z + 0.8, stoneWall, { r: 0.03 });
    c.w.cyl(c.x + 0.5, c.y + 0.3, c.y + 1.5, c.z + 0.5, 0.03, made('metal', [196, 122, 82], { rough: 0.6, metal: 1 }), {});
  },
};
for (const colour of ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white']) {
  const m = cloth(B.BLOCKS[ID[`cloth-${colour}`]].color);
  BLOCK[`cloth-${colour}`] = (c) => cube(c, m);
}
for (const colour of ['red', 'blue', 'pink', 'green']) {
  const m = wool(B.BLOCKS[ID[`carpet-${colour}`]].color);
  BLOCK[`carpet-${colour}`] = (c) => cube(c, m);
}
for (const id of B.TOY_BRICKS) {
  const m = paint(B.BLOCKS[id].color);
  BLOCK[B.BLOCKS[id].key] = (c) => cube(c, m);
}
for (const colour of ['red', 'yellow', 'green', 'blue']) {
  const tint = bytes(B.BLOCKS[ID[`escape-button-${colour}`]].color);
  for (const on of ['', '-on']) {
    BLOCK[`escape-button-${colour}${on}`] = (c) => {
      cube(c, made('metal', tint.map((v) => v * 0.45), { rough: 0.9, metal: 0.4 }));
      const m = made('plain', tint, { rough: 0.35, glow: on ? 0.35 : 0 });
      each(c, (d) => {
        c.w.onFace(c.x, c.y, c.z, d);
        c.w.cyl(0, 0, 0.03, 0, 0.32, steel, { sides: 24 });
        c.w.lathe([[0.27, 0.02], [0.27, on ? 0.04 : 0.09], [0.2, on ? 0.06 : 0.125], [0, on ? 0.066 : 0.135]], m, { sides: 24, hard: 0.3 });
        c.w.back();
      });
    };
  }
  BLOCK[`star-tile-${colour}`] = (c) => {
    cube(c, made('marble', tint.map((v) => v * 0.24), { rough: 0.6 }));
    each(c, (d) => c.w.star(c.x, c.y, c.z, d, 0.5, 0.48, 0.36, made('plain', tint, { rough: 0.3, glow: 0.04 })));
  };
}

function crystal(c, tint) {
  const { w, x, y, z } = c;
  const m = made('plain', tint, { rough: 0.14, glow: 0.12 });
  for (let i = 0; i < 7; i++) {
    const h = (k) => hash3(x * 7 + i * 13 + k, y * 11, z * 3 + k * 17);
    const s = i ? 0.09 + 0.07 * h(1) : 0.2;
    w.place(x + 0.5 + (i ? (h(2) - 0.5) * 0.5 : 0), y - 0.05, z + 0.5 + (i ? (h(3) - 0.5) * 0.5 : 0), h(4) * 6.28, { lean: i ? (h(5) - 0.5) * 1.3 : 0, tip: i ? (h(6) - 0.5) * 1.3 : 0 });
    w.lathe([[s * 0.8, 0], [s, s * 1.4], [s * 0.94, s * 3.4], [0, s * 4.6]], m, { sides: 6, hard: 2 });
    w.back();
  }
}

// A slab from four corners below to four above, its sides sloping in.
function slab(w, lo, hi, mat, out) {
  const face = (p) => {
    const e = [0, 1, 2].map((k) => p[1][k] - p[0][k]);
    const f = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const mid = [0, 1, 2].map((k) => (hi[0][k] + hi[2][k]) / 2 - out[k] * 0.4);
    const s = n[0] * (p[0][0] - mid[0]) + n[1] * (p[0][1] - mid[1]) + n[2] * (p[0][2] - mid[2]) < 0;
    if (s) n = n.map((v) => -v);
    const ids = p.map((q) => w.v(q[0], q[1], q[2], n[0], n[1], n[2], q[0] + q[1], q[2] + q[1], mat));
    if (s) w.quad(ids[3], ids[2], ids[1], ids[0]);
    else w.quad(ids[0], ids[1], ids[2], ids[3]);
  };
  face(hi);
  for (let i = 0; i < 4; i++) face([lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]);
}

// ---------------------------------------------------------------- glass

// Panes to see through (glass.js draws them): corners, which way each faces,
// its colour and how much of it.
export class Panes {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.tint = [];
    this.idx = [];
  }

  quad(p, n, tint) {
    const v = this.pos.length / 3;
    for (const q of p) {
      this.pos.push(...q);
      this.nor.push(...n);
      this.tint.push(...tint);
    }
    this.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }

  // The face d of a cell, or a sheet inside it (lift below 0).
  face(w, x, y, z, d, tint, lift = 0) {
    const p = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => w.spot(x, y, z, d, u, v, lift));
    if (!forward(d)) p.reverse();
    this.quad(p, DIR[d], tint);
  }

  // Along the edge of a face that is at (u, v): green, as thick glass is
  // where you look into it the long way.
  edge(w, x, y, z, d, u, v) {
    const span = (t) => (t === 0.5 ? [0, 1] : t ? [1 - EDGE, 1] : [0, EDGE]);
    const [u0, u1] = span(u);
    const [v0, v1] = span(v);
    const p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([a, b]) => w.spot(x, y, z, d, a, b, 0.001));
    if (!forward(d)) p.reverse();
    this.quad(p, DIR[d], RIM);
  }
}
const EDGE = 0.03;
const RIM = [96, 158, 134, 118];

const CLEAR = [196, 222, 214, 14];
const FRAME = 0.055;
const sash = made('plain', [228, 226, 218], { rough: 0.75 });
// A window: one pane down the middle of a wall of glass, in a frame where
// the glass stops; a block of glass anywhere else.
function glass(c, panes) {
  const { w, world, x, y, z } = c;
  const same = (d) => world.get(x + DIR[d][0], y + DIR[d][1], z + DIR[d][2]) === B.GLASS;
  const free = DIR.map((_, d) => c.open[d] && !same(d));
  const thin = [0, 1, 2].map((a) => free[a * 2] && free[a * 2 + 1]);
  const way = thin[0] && thin[2] ? -1 : thin[1] ? 1 : thin[0] ? 0 : thin[2] ? 2 : -1;
  if (way >= 0) {
    // A roof light or a glass floor lies along the top of its cell.
    const mid = way === 1 ? 0.93 : 0.5;
    for (const s of [0, 1]) panes.face(w, x, y, z, way * 2 + s, CLEAR, s ? 0.012 - mid : mid - 0.988);
    for (const axis of [0, 1, 2]) {
      if (axis === way) continue;
      for (const end of [0, 1]) {
        if (same(axis * 2 + (end ? 0 : 1))) continue;
        const p0 = [x, y, z];
        const p1 = [x + 1, y + 1, z + 1];
        p1[way] = p0[way] + mid + 0.05;
        p0[way] += mid - 0.05;
        if (end) p0[axis] = p1[axis] - FRAME;
        else p1[axis] = p0[axis] + FRAME;
        w.box(...p0, ...p1, sash, { r: 0.008 });
      }
    }
    return;
  }
  // Round a corner: half a pane each way from a post.
  const a = same(0) !== same(1) ? (same(0) ? 1 : -1) : 0;
  const b = same(4) !== same(5) ? (same(4) ? 1 : -1) : 0;
  if (a && b && world.get(x + a, y, z + b) !== B.GLASS) {
    const [mx, mz] = [x + 0.5, z + 0.5];
    const run = (x0, z0, x1, z1, n) => {
      const t = [n[0] * 0.012, n[2] * 0.012];
      const p = (s) => [[x0 + s * t[0], y, z0 + s * t[1]], [x1 + s * t[0], y, z1 + s * t[1]], [x1 + s * t[0], y + 1, z1 + s * t[1]], [x0 + s * t[0], y + 1, z0 + s * t[1]]];
      // (Which way round, by which way it faces.)
      const turn = (x1 - x0) * n[2] - (z1 - z0) * n[0] > 0;
      panes.quad(turn ? p(1) : p(1).reverse(), n, CLEAR);
      panes.quad(turn ? p(-1).reverse() : p(-1), n.map((v) => -v), CLEAR);
    };
    run(mx, mz, mx + a * 0.5, mz, [0, 0, 1]);
    run(mx, mz, mx, mz + b * 0.5, [1, 0, 0]);
    w.box(mx - 0.05, y, mz - 0.05, mx + 0.05, y + 1, mz + 0.05, sash, { r: 0.008 });
    for (const [end, y0] of [[2, y + 1 - FRAME], [3, y]]) {
      if (same(end)) continue;
      w.box(mx, y0, mz - 0.05, mx + a * 0.5, y0 + FRAME, mz + 0.05, sash, { r: 0.008 });
      w.box(mx - 0.05, y0, mz, mx + 0.05, y0 + FRAME, mz + b * 0.5, sash, { r: 0.008 });
    }
    return;
  }
  for (let d = 0; d < 6; d++) {
    if (!free[d]) continue;
    panes.face(w, x, y, z, d, CLEAR);
    for (const [u, v] of [[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1]]) {
      const at = w.spot(x, y, z, d, u, v, 0);
      const mid = w.spot(x, y, z, d, 0.5, 0.5, 0);
      if (free[DIR.findIndex((n) => n.every((q, i) => q === Math.sign(Math.round((at[i] - mid[i]) * 2))))]) panes.edge(w, x, y, z, d, u, v);
    }
  }
}

// ---------------------------------------------------------------- a plot of it

// What is built in the columns [x0, x1) by [z0, z1): solid shapes, panes of
// glass, and faces with a picture on them (`prints`: [x, y, z, d, tile, tint]).
export function builtIn(world, x0, z0, x1, z1) {
  const w = new Works();
  const panes = new Panes();
  const prints = [];
  const { D, H, blocks } = world;
  const fill = (x, y, z) => {
    if (x < 0 || z < 0 || x >= world.W || z >= D) return y < world.sea;
    return y < 0 || (y < H && fills(world, x, y, z));
  };
  // (Seen from across the sea, it is as any island: across.js.)
  const snowy = Boolean(world.snow);
  const c = { w, world, x: 0, y: 0, z: 0, id: 0, open: new Array(6), fills: fill };
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      const base = (x * D + z) * H;
      for (let y = 0; y < H; y++) {
        const id = blocks[base + y];
        if (!id) continue;
        const kind = B.KIND[id];
        // (A roof is furniture, but drawn with what is built. A special brick
        // is drawn as on any island: ../special/.)
        if ((kind !== B.K_SOLID && kind !== B.K_GLASS && !B.ROOF[id]) || B.SPECIAL[id]) continue;
        const gems = GEMS[id];
        if (NATURAL[id] && !gems) continue;
        const key = B.ROOF[id] ? `roof-${B.BLOCKS[id].roof}` : B.BLOCKS[id].key;
        const draw = BLOCK[key];
        if (!draw && (isCrown(id) || B.TREE_PART[id] || B.isTreeFoot(id) || id === B.CACTUS || id === B.BOULDER || id === B.LOGS || id === B.BRAMBLE)) continue;
        let any = false;
        for (let d = 0; d < 6; d++) any = (c.open[d] = !fill(x + DIR[d][0], y + DIR[d][1], z + DIR[d][2])) || any;
        if (!any) continue;
        // (Of ice on water, its top is drawn with the snow lying about on it,
        // and a floe all of it: snow/cover.js.)
        if (id === B.ICE && snowy && isSheet(world, x, y, z)) {
          c.open[2] = false;
          if (y === world.sea || !c.open.includes(true)) continue;
        }
        if ((isWood(id) || id === B.TOY_BRICKS[11]) && isTreeWood(world, x, y, z)) continue;
        c.x = x;
        c.y = y;
        c.z = z;
        c.id = id;
        if (gems) crystals(c, gems);
        else if (id === B.GLASS) glass(c, panes);
        else if (key === 'gummy') {
          for (let d = 0; d < 6; d++) if (c.open[d] && world.get(x + DIR[d][0], y + DIR[d][1], z + DIR[d][2]) !== id) panes.face(w, x, y, z, d, [58, 190, 84, 200]);
        } else if (draw) draw(c);
        else each(c, (d) => prints.push(x, y, z, d, id));
      }
    }
  }
  return { w, panes, prints };
}
