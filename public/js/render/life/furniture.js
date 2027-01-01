// The furniture of a Real Island (render/life/): each piece of the toy box's
// (shared/furniture.js), as big and in the same place, made as a joiner, an
// upholsterer or a potter would. What has no making of its own here has its
// boxes made up in real wood, steel and cloth, their edges rounded off.
import * as B from '../../shared/blocks.js';
import { furnitureDrop, modelBoxes } from '../../shared/furniture.js';
import { MICRO_N, MICRO_RGB, microIndex } from '../../shared/micro.js';
import { DIR, hash3 } from './build.js';
import { LEAF } from './leaves.js';
import { bytes, MATTER } from './matter.js';
import { curve, made } from './solids.js';

const { PI, cos, max, min, sin } = Math;

// How far each piece is turned, from facing -z, to face the way it does.
const TURN = [-PI / 2, PI, PI / 2, 0];

// ---------------------------------------------------------------- materials

const wood = (c, rough = 0.72) => made('wood', bytes(c).map((v) => v * 0.84), { rough });
const cloth = (c, rough = 1) => made('cloth', bytes(c).map((v) => v * 0.88), { rough });
const smooth = (c, rough = 0.5, glow = 0) => made('plain', bytes(c), { rough, glow });
const OAK = wood([196, 144, 92]);
const WALNUT = wood([112, 76, 50]);
const EBONY = wood([58, 42, 34], 0.5);
const STEEL = made('metal', [186, 190, 196], { rough: 0.6, metal: 1 });
const BRUSHED = made('metal', [172, 175, 180], { rough: 0.95, metal: 1 });
const BRASS = made('metal', [222, 178, 98], { rough: 0.5, metal: 1 });
const IRON = made('metal', [52, 51, 50], { rough: 1, metal: 0.8 });
const BLACK = smooth([34, 35, 38], 0.55);
const LACQUER = smooth([14, 14, 16], 0.1);
const CHINA = smooth([240, 238, 231], 0.2);
const RUBBER = smooth([30, 30, 32], 1);
const PAPER = made('paper', [240, 237, 228]);
const GRANITE = made('marble', [92, 90, 88], { rough: 0.4 });
const BRICK = made('brick');
const LINEN = cloth([238, 234, 224]);
const screenOf = (c) => made('plain', bytes(c), { rough: 0.25, glow: 0.2 });

const NAMED = {
  '#c9ced6': STEEL,
  '#9aa3ad': BRUSHED,
  '#7f8893': BRUSHED,
  '#a9b0b9': BRUSHED,
  '#d9d5cc': smooth([205, 200, 188], 0.7),
  '#f5c542': BRASS,
  '#e0b04c': BRASS,
  '#f2c03a': BRASS,
  '#d9a441': BRASS,
  '#2c2f36': BLACK,
  '#23252b': LACQUER,
  '#1a1b20': LACQUER,
  '#f7f5ef': smooth([238, 236, 230], 0.45),
};
const cache = new Map();
// What a box of the toy box's is made of, by its colour and its tile.
function finish(colour, tile) {
  const key = colour + tile;
  let m = cache.get(key);
  if (m) return m;
  const c = bytes(colour);
  if (tile === 'glow') m = screenOf(colour);
  else if (tile === 'planks') m = colour === '#3b2a24' || colour === '#2a1d18' ? wood(c.map((v) => v * 0.9), 0.28) : wood(c);
  else if (tile === 'cloth') m = cloth(c);
  else if (tile === 'pebbles') m = GRANITE;
  else if (tile === 'glass') m = smooth([22, 26, 30], 0.08);
  else if (tile === 'brick-wall') m = BRICK;
  else if (tile === 'wood-side') m = made('oakbark', [180, 160, 140]);
  else if (tile === 'dirt' || tile === 'cookie') m = made('crumb', tile === 'dirt' ? [84, 62, 44] : [206, 150, 88]);
  else if (tile.startsWith('hay')) m = made('straw');
  else if (tile === 'pumpkin-skin') m = made('rind', [226, 118, 30], { rough: 0.5 });
  else if (tile === 'stone') m = made('stone', [150, 148, 142]);
  else m = NAMED[colour] ?? smooth(c.map((v) => v * 0.92), 0.5);
  cache.set(key, m);
  return m;
}
// Boxes made up as they are, their edges off.
function boxes(w, list) {
  for (const [x0, y0, z0, x1, y1, z1, colour, tile] of list) {
    if (tile === 'leaves') continue;
    const least = min(x1 - x0, y1 - y0, z1 - z0);
    w.box(x0, y0, z0, x1, y1, z1, finish(colour, tile), { r: min(0.014, least * 0.3), shift: (x0 * 3.1 + y0 * 1.7 + z0) % 1 });
  }
}

// ---------------------------------------------------------------- parts

// A turned leg.
const leg = (w, x, z, h, m, k = 1) => {
  w.place(x, 0, z);
  w.lathe([[0.014 * k, 0], [0.02 * k, 0.02], [0.016 * k, 0.05], [0.026 * k, h * 0.3], [0.03 * k, h * 0.62], [0.02 * k, h * 0.72], [0.031 * k, h * 0.76], [0.031 * k, h * 0.8], [0.024 * k, h * 0.82], [0.03 * k, h * 0.86], [0.03 * k, h]], m, { sides: 12 });
  w.back();
};
const rod = (w, a, b, r, m, sides = 8) => w.tube([a, b], r, m, { sides });
const knob = (w, x, y, z, m, s = 1) => {
  // (Out of a face looking to -z.)
  w.place(x, y, z, 0, { lean: -PI / 2, size: s });
  w.lathe([[0.012, 0], [0.008, 0.008], [0.007, 0.016], [0.017, 0.024], [0.018, 0.032], [0.01, 0.04], [0, 0.041]], m, { sides: 12, hard: 0.2 });
  w.back();
};
// A panel with a frame about it, looking to -z at z: shaker doors.
const panel = (w, x0, y0, x1, y1, z, m, { bar = 0.055, deep = 0.012 } = {}) => {
  w.box(x0, y0, z, x1, y1, z + 0.02, m, { r: 0.002 });
  w.box(x0, y0, z - deep, x0 + bar, y1, z + 0.002, m, { r: 0.003 });
  w.box(x1 - bar, y0, z - deep, x1, y1, z + 0.002, m, { r: 0.003 });
  w.box(x0 + bar, y0, z - deep, x1 - bar, y0 + bar, z + 0.002, m, { r: 0.003, grain: 0 });
  w.box(x0 + bar, y1 - bar, z - deep, x1 - bar, y1, z + 0.002, m, { r: 0.003, grain: 0 });
};
const handle = (w, a, b, out, r, m) => {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  w.tube(curve([[ax, ay, az], [ax, ay, az - out * 0.8], [ax + (bx - ax) * 0.08, ay + (by - ay) * 0.08, az - out], [ax + (bx - ax) * 0.92, ay + (by - ay) * 0.92, bz - out], [bx, by, bz - out * 0.8], [bx, by, bz]], 14), r, m, { sides: 8 });
};
// A picture painted on canvas: a colour for each point of it.
const painting = (w, x0, y0, x1, y1, z, at, nx = 16, ny = 12, glow = 0) => {
  const v0 = w.wood.pos.length / 3;
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const [u, v] = [i / nx, j / ny];
      w.v(x1 + (x0 - x1) * u, y0 + (y1 - y0) * v, z, 0, 0, -1, u, v, made(glow ? 'plain' : 'paper', at(u, v), { rough: glow ? 0.2 : 0.9, glow }));
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = v0 + j * (nx + 1) + i;
      w.quad(a, a + 1, a + nx + 2, a + nx + 1);
    }
  }
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * max(0, min(1, t)));
// A little seascape at evening: sky, sun, a headland, the sea, a meadow.
const seascape = (u, v) => {
  const wob = 0.02 * sin(u * 31 + v * 17) + 0.015 * sin(v * 53 - u * 11);
  if (v > 0.46) {
    let c = mix([244, 196, 142], [96, 144, 190], (v - 0.46) / 0.5 + wob * 2);
    const d = Math.hypot((u - 0.7) * 1.25, v - 0.6);
    c = mix([255, 236, 190], c, d / 0.13 - 0.4);
    const cloud = sin(u * 9 + v * 22) * sin(u * 4.3 - v * 13) > 0.5 ? 0.45 : 0;
    c = mix(c, [250, 226, 206], cloud);
    if (v < 0.46 + 0.16 * max(0, sin((u + 0.05) * 3.2)) * (u < 0.55 ? 1 : 0) + wob) c = [92, 104, 118];
    return c;
  }
  if (v > 0.24 + 0.08 * sin(u * 3 + 1)) return mix([64, 104, 128], [214, 186, 150], (Math.abs(u - 0.7) < 0.1 ? 0.55 : 0.1) + wob * 8);
  return mix([88, 112, 58], [148, 146, 74], v * 3 + wob * 10);
};
// A coral reef: what is on the televisions.
const reef = (seed) => (u, v) => {
  const wob = 0.03 * sin(u * 23 + v * 9 + seed) + 0.02 * sin(v * 41 - u * 17);
  let c = mix([18, 74, 116], [92, 184, 206], v * 1.1 + wob * 3 + 0.12 * sin(u * 7 + v * 3 + seed));
  const floor = 0.2 + 0.05 * sin(u * 8 + seed) + 0.03 * sin(u * 21);
  if (v < floor) c = mix([150, 138, 104], [206, 196, 150], v / floor + wob * 6);
  for (const [x, h, w, tint] of [[0.12, 0.52, 0.09, [176, 78, 70]], [0.3, 0.36, 0.12, [196, 142, 74]], [0.8, 0.5, 0.11, [150, 82, 128]], [0.93, 0.62, 0.07, [96, 132, 74]]]) {
    const d = Math.abs(u - x - 0.03 * sin(v * 19 + x * 30)) / (w * (0.65 + 0.35 * sin(v * 33 + x * 50)));
    if (v < h && d < 1) c = mix(tint, c, max(0, d - 0.5) * 1.4);
  }
  for (const [x, y, r, tint] of [[0.5, 0.56, 0.1, [238, 132, 40]], [0.66, 0.74, 0.055, [240, 206, 84]], [0.38, 0.8, 0.045, [240, 206, 84]]]) {
    const [a, b] = [(u - x) / r, (v - y) / (r * 0.75)];
    if (a * a + b * b < 1) c = Math.abs(a) < 0.16 ? [244, 240, 232] : tint;
    else if (a > 0.8 && a < 1.7 && Math.abs(b) < (a - 0.8) * 0.9) c = tint;
  }
  return c;
};
// A frame of moulding round it, `T` wide.
const moulding = (w, x0, y0, x1, y1, z0, z1, T, m) => {
  for (const [a, b, c, d] of [[x0, y0, x1, y0 + T], [x0, y1 - T, x1, y1], [x0, y0, x0 + T, y1], [x1 - T, y0, x1, y1]]) w.box(a, b, z0, c, d, z1, m, { r: T * 0.3 });
  for (const [a, b, c, d] of [[x0 + T, y0 + T, x1 - T, y0 + T * 1.25], [x0 + T, y1 - T * 1.25, x1 - T, y1 - T], [x0 + T, y0 + T, x0 + T * 1.25, y1 - T], [x1 - T * 1.25, y0 + T, x1 - T, y1 - T]]) w.box(a, b, z0 + 0.012, c, d, z1, m, { r: 0.004 });
};

// ---------------------------------------------------------------- pieces

const PIECES = {
  chair(w) {
    const m = OAK;
    for (const x of [0.21, 0.79]) for (const z of [0.21, 0.79]) leg(w, x, z, 0.46, m);
    for (const x of [0.21, 0.79]) rod(w, [x, 0.17, 0.21], [x, 0.17, 0.79], 0.011, m);
    rod(w, [0.21, 0.22, 0.5], [0.79, 0.22, 0.5], 0.011, m);
    w.pillow(0.14, 0.455, 0.14, 0.86, 0.51, 0.86, m, { r: 0.024 });
    w.pillow(0.19, 0.5, 0.18, 0.81, 0.565, 0.755, cloth([168, 52, 46]), { r: 0.03, puff: 0.014 });
    for (const x of [0.2, 0.8]) w.tube(curve([[x, 0.48, 0.8], [x, 0.75, 0.815], [x * 1.02 - 0.01, 1.05, 0.875]], 5), [0.021, 0.022, 0.021, 0.02, 0.018, 0.016], m, { sides: 9 });
    for (const [y, z] of [[0.66, 0.812], [0.83, 0.832], [1.0, 0.862]]) w.box(0.2, y - 0.035, z - 0.011, 0.8, y + 0.035, z + 0.011, m, { r: 0.009 });
  },

  sofa(w, { same }) {
    const left = same(-1, 0);
    const right = same(1, 0);
    const c = cloth([84, 112, 150]);
    const x0 = left ? 0 : 0.03;
    const x1 = right ? 1 : 0.97;
    const [a, b] = [left ? 0.004 : 0.17, right ? 0.996 : 0.83];
    w.pillow(x0, 0.08, 0.13, x1, 0.36, 0.95, c, { r: 0.03 });
    w.pillow(x0, 0.3, 0.76, x1, 0.94, 0.96, c, { r: 0.07 });
    w.pillow(a, 0.34, 0.09, b, 0.5, 0.76, c, { r: 0.055, puff: 0.022 });
    w.place((a + b) / 2, 0.47, 0.78, 0, { lean: 0.1 });
    w.pillow(-(b - a) / 2 + 0.003, 0, -0.15, (b - a) / 2 - 0.003, 0.41, 0.03, c, { r: 0.07 });
    w.back();
    if (!left) w.pillow(0.02, 0.1, 0.09, 0.18, 0.68, 0.95, c, { r: 0.065 });
    if (!right) w.pillow(0.82, 0.1, 0.09, 0.98, 0.68, 0.95, c, { r: 0.065 });
    for (const x of [left ? null : 0.1, right ? null : 0.9]) {
      if (x === null) continue;
      for (const z of [0.17, 0.89]) {
        w.place(x, 0, z);
        w.lathe([[0.017, 0], [0.028, 0.09]], WALNUT, { sides: 10 });
        w.back();
      }
    }
    // A cushion thrown in the corner of it.
    if (!left && !right) {
      w.place(0.66, 0.6, 0.58, 0.2, { lean: 0.32, tip: 0.7 });
      w.pillow(-0.14, -0.14, -0.05, 0.14, 0.14, 0.05, cloth([204, 158, 74]), { r: 0.05 });
      w.back();
    }
  },

  bed(w, { same }) {
    const back = same(0, 1);
    const front = same(0, -1);
    const z0 = front ? 0 : 0.05;
    const z1 = back ? 1 : 0.94;
    for (const x of [0.05, 0.91]) w.box(x, 0.16, z0, x + 0.04, 0.33, z1, OAK, { r: 0.008, grain: 2 });
    w.box(0.09, 0.2, z0, 0.91, 0.24, z1, OAK, { r: 0.004, grain: 2 });
    w.pillow(0.085, 0.24, z0 + 0.01, 0.915, 0.46, z1, LINEN, { r: front || back ? 0.03 : 0.05 });
    const quilt = cloth([196, 132, 150]);
    const top = back ? 1 : 0.62;
    w.pillow(0.062, 0.3, front ? -0.004 : 0.055, 0.938, 0.545, top, quilt, { r: 0.045, puff: 0.016 });
    if (!back) {
      w.pillow(0.06, 0.5, 0.53, 0.94, 0.556, 0.64, LINEN, { r: 0.022 });
      w.place(0.5, 0.545, 0.78, 0, { lean: 0.16 });
      w.pillow(-0.34, -0.07, -0.13, 0.34, 0.06, 0.13, LINEN, { r: 0.055, puff: 0.035 });
      w.back();
      // The headboard.
      for (const x of [0.07, 0.93]) leg(w, x, 0.955, 0.9, OAK, 1.1);
      for (const x of [0.07, 0.93]) w.ball(x, 0.925, 0.955, 0.032, OAK, { sides: 12, rows: 8 });
      w.box(0.08, 0.32, 0.94, 0.92, 0.82, 0.97, OAK, { r: 0.006, grain: 0 });
      w.box(0.08, 0.8, 0.93, 0.92, 0.87, 0.98, OAK, { r: 0.016 });
    }
    if (!front) {
      for (const x of [0.07, 0.93]) leg(w, x, 0.04, 0.58, OAK, 1.1);
      for (const x of [0.07, 0.93]) w.ball(x, 0.6, 0.04, 0.028, OAK, { sides: 12, rows: 8 });
      w.box(0.08, 0.2, 0.028, 0.92, 0.5, 0.054, OAK, { r: 0.006, grain: 0 });
      w.box(0.08, 0.48, 0.02, 0.92, 0.53, 0.062, OAK, { r: 0.014 });
    }
  },

  bookshelf(w, { x: cx, y: cy, z: cz }) {
    const m = WALNUT;
    w.box(0.05, 0, 0.93, 0.95, 1, 0.97, m, { r: 0.002 });
    for (const x of [0.04, 0.92]) w.box(x, 0, 0.5, x + 0.04, 1, 0.97, m, { r: 0.006 });
    for (const y of [0.02, 0.33, 0.65, 0.955]) w.box(0.08, y, 0.51, 0.92, y + 0.035, 0.94, m, { r: 0.005 });
    w.box(0.08, 0, 0.53, 0.92, 0.03, 0.55, m, { r: 0.002 });
    const covers = [[122, 34, 32], [32, 56, 96], [186, 146, 62], [44, 86, 62], [84, 54, 104], [176, 92, 44], [206, 196, 176], [40, 98, 104], [68, 44, 34]];
    [0.055, 0.365, 0.685].forEach((y, row) => {
      let x = 0.09;
      for (let k = 0; x < 0.86; k++) {
        const h = (n) => hash3(cx * 31 + k * 7 + n, cy * 17 + row, cz * 13 + n * 3);
        const wide = 0.026 + 0.034 * h(1);
        const tall = 0.17 + 0.075 * h(2);
        const deep = 0.02 + 0.05 * h(3);
        if (x + wide > 0.9) break;
        if (h(4) > 0.93) {
          x += 0.06;
          continue;
        }
        const c = covers[Math.floor(h(5) * covers.length)];
        const cover = made('cloth', c, { rough: 0.8 });
        const lean = h(6) > 0.86 ? 0.13 : 0;
        w.place(x + wide / 2, y, 0.56 + deep, 0, { tip: lean });
        w.box(-wide / 2, 0, 0, wide / 2, tall, 0.2, cover, { r: 0.005 });
        w.box(-wide / 2 + 0.004, tall - 0.004, 0.006, wide / 2 - 0.004, tall + 0.0005, 0.196, PAPER, { r: 0 });
        for (const f of [0.16, 0.78]) w.box(-wide / 2 - 0.0006, tall * f, -0.0008, wide / 2 + 0.0006, tall * f + 0.006, 0.004, BRASS, { r: 0 });
        w.back();
        x += wide + 0.003 + lean * 0.16;
      }
    });
  },

  counter(w, { same }) {
    const l = same(-1, 0) ? 0 : 0.02;
    const r = same(1, 0) ? 1 : 0.98;
    const m = smooth([222, 220, 211], 0.75);
    w.box(l + 0.01, 0, 0.16, r - 0.01, 0.09, 1, BLACK, { r: 0 });
    w.box(l, 0.09, 0.11, r, 0.87, 1, m, { r: 0.004 });
    for (const [a, b] of [[l + 0.008, 0.496], [0.504, r - 0.008]]) panel(w, a, 0.1, b, 0.86, 0.095, m);
    handle(w, [0.465, 0.6, 0.085], [0.465, 0.76, 0.085], 0.03, 0.006, STEEL);
    handle(w, [0.535, 0.6, 0.085], [0.535, 0.76, 0.085], 0.03, 0.006, STEEL);
    w.box(l && l - 0.01, 0.87, 0.035, r === 1 ? 1 : r + 0.01, 0.95, 1, GRANITE, { r: l && r < 1 ? 0.012 : 0.004 });
  },

  stove(w) {
    w.box(0.02, 0.05, 0.1, 0.98, 0.87, 1, BRUSHED, { r: 0.01 });
    w.box(0.04, 0, 0.16, 0.96, 0.06, 0.98, BLACK, { r: 0 });
    w.box(0.05, 0.12, 0.075, 0.95, 0.63, 0.11, BRUSHED, { r: 0.012 });
    w.box(0.15, 0.2, 0.07, 0.85, 0.54, 0.08, smooth([16, 17, 19], 0.06), { r: 0.006 });
    handle(w, [0.12, 0.595, 0.078], [0.88, 0.595, 0.078], 0.045, 0.012, STEEL);
    for (const x of [0.16, 0.32, 0.5, 0.68, 0.84]) {
      w.place(x, 0.75, 0.1, 0, { lean: -PI / 2 });
      w.lathe([[0.036, 0], [0.036, 0.012], [0.029, 0.018], [0.027, 0.048], [0.02, 0.052], [0, 0.052]], x === 0.5 ? STEEL : BLACK, { sides: 18 });
      w.back();
    }
    w.box(0.02, 0.87, 0.07, 0.98, 0.895, 1, smooth([20, 20, 22], 0.2), { r: 0.006 });
    for (const [x, z] of [[0.28, 0.32], [0.72, 0.32], [0.28, 0.74], [0.72, 0.74]]) {
      w.place(x, 0.895, z);
      w.lathe([[0.075, 0], [0.07, 0.012], [0.05, 0.014], [0.048, 0.022], [0.03, 0.026], [0, 0.026]], IRON, { sides: 18 });
      for (let k = 0; k < 4; k++) {
        w.place(0, 0, 0, (k * PI) / 2);
        w.box(0.03, 0.03, -0.006, 0.165, 0.042, 0.006, IRON, { r: 0.003 });
        w.box(0.153, 0, -0.006, 0.165, 0.04, 0.006, IRON, { r: 0.003 });
        w.back();
      }
      w.tube(Array.from({ length: 16 }, (_, k) => [cos((k / 16) * 2 * PI) * 0.1, 0.036, sin((k / 16) * 2 * PI) * 0.1]), 0.006, IRON, { sides: 6, closed: true });
      w.back();
    }
  },

  fridge(w) {
    const m = smooth([226, 230, 230], 0.42);
    w.box(0.07, 0.03, 0.17, 0.93, 1, 1, m, { r: 0.012 });
    w.box(0.09, 0, 0.2, 0.91, 0.04, 0.96, BLACK, { r: 0 });
    w.pillow(0.06, 0.05, 0.1, 0.94, 0.605, 0.175, m, { r: 0.026 });
    w.pillow(0.06, 0.618, 0.1, 0.94, 0.995, 0.175, m, { r: 0.026 });
    handle(w, [0.84, 0.3, 0.1], [0.84, 0.57, 0.1], 0.045, 0.011, STEEL);
    handle(w, [0.84, 0.65, 0.1], [0.84, 0.88, 0.1], 0.045, 0.011, STEEL);
    w.box(0.22, 0.74, 0.0965, 0.4, 0.9, 0.0985, PAPER, { r: 0 });
    painting(w, 0.235, 0.755, 0.385, 0.885, 0.0955, seascape, 10, 8);
    for (const [x, c] of [[0.31, [196, 48, 42]], [0.5, [232, 186, 60]]]) {
      w.place(x, x < 0.4 ? 0.895 : 0.72, 0.097, 0, { lean: -PI / 2 });
      w.lathe([[0.016, 0], [0.016, 0.008], [0.012, 0.012], [0, 0.012]], smooth(c, 0.4), { sides: 14 });
      w.back();
    }
  },

  fireplace(w, { fire }) {
    w.box(0.01, 0, 0.32, 0.2, 0.88, 1, BRICK, { r: 0.006 });
    w.box(0.8, 0, 0.32, 0.99, 0.88, 1, BRICK, { r: 0.006 });
    w.box(0.2, 0.6, 0.32, 0.8, 0.88, 1, BRICK, { r: 0.004 });
    const soot = made('masonry', [82, 78, 76]);
    w.box(0.2, 0, 0.93, 0.8, 0.6, 1, soot, { r: 0 });
    for (const x of [0.195, 0.79]) w.box(x, 0, 0.36, x + 0.015, 0.6, 0.94, soot, { r: 0 });
    w.box(0.2, 0, 0.22, 0.8, 0.03, 0.93, made('stone', [118, 114, 108]), { r: 0.008 });
    w.box(-0.02, 0.88, 0.25, 1.02, 0.965, 1, WALNUT, { r: 0.018 });
    w.box(0.02, 0.845, 0.29, 0.98, 0.885, 0.36, WALNUT, { r: 0.01 });
    const bark = made('oakbark', [150, 134, 118]);
    for (const [a, b, r] of [[[0.27, 0.09, 0.56], [0.73, 0.085, 0.6], 0.045], [[0.29, 0.085, 0.74], [0.72, 0.09, 0.7], 0.05], [[0.34, 0.17, 0.72], [0.67, 0.165, 0.58], 0.04]]) w.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.006, (a[2] + b[2]) / 2], b], [r, r * 1.05, r * 0.95], bark, { sides: 10 });
    for (let i = 0; i < 9; i++) w.ball(0.32 + 0.045 * i, 0.045, 0.62 + 0.05 * sin(i * 2.4), 0.026, made('crumb', [255, 96, 26], { glow: 0.18 + 0.12 * sin(i * 5) ** 2 }), { sides: 6, rows: 4 });
    for (const x of [0.29, 0.71]) {
      rod(w, [x, 0.03, 0.46], [x, 0.24, 0.46], 0.01, IRON);
      w.ball(x, 0.25, 0.46, 0.018, BRASS, { sides: 10, rows: 7 });
    }
    fire(0.5, 0.12, 0.64, 0.42);
  },

  picture(w) {
    moulding(w, 0.14, 0.28, 0.86, 0.86, 0.945, 1, 0.055, BRASS);
    painting(w, 0.19, 0.33, 0.81, 0.81, 0.972, seascape, 28, 20);
  },
  'picture-frame'(w) {
    moulding(w, 0.12, 0.28, 0.88, 0.88, 0.935, 1, 0.06, WALNUT);
    w.box(0.17, 0.33, 0.95, 0.83, 0.83, 0.96, PAPER, { r: 0 });
    painting(w, 0.2, 0.36, 0.8, 0.8, 0.948, seascape, 22, 16);
  },

  table(w, { same }) {
    const l = same(-1, 0);
    const r = same(1, 0);
    const f = same(0, -1);
    const b = same(0, 1);
    const [x0, x1, z0, z1] = [l ? 0 : 0.02, r ? 1 : 0.98, f ? 0 : 0.02, b ? 1 : 0.98];
    w.box(x0, 0.775, z0, x1, 0.82, z1, OAK, { r: l || r || f || b ? 0.003 : 0.012, grain: l || r ? 0 : f || b ? 2 : 0 });
    if (!f) w.box(l ? 0 : 0.1, 0.68, 0.085, r ? 1 : 0.9, 0.775, 0.105, OAK, { r: 0.003 });
    if (!b) w.box(l ? 0 : 0.1, 0.68, 0.895, r ? 1 : 0.9, 0.775, 0.915, OAK, { r: 0.003 });
    if (!l) w.box(0.085, 0.68, f ? 0 : 0.1, 0.105, 0.775, b ? 1 : 0.9, OAK, { r: 0.003 });
    if (!r) w.box(0.895, 0.68, f ? 0 : 0.1, 0.915, 0.775, b ? 1 : 0.9, OAK, { r: 0.003 });
    for (const [x, z, sx, sz] of [[0.105, 0.105, l, f], [0.895, 0.105, r, f], [0.105, 0.895, l, b], [0.895, 0.895, r, b]]) {
      if (sx || sz) continue;
      leg(w, x, z, 0.7, OAK, 1.35);
      w.box(x - 0.042, 0.66, z - 0.042, x + 0.042, 0.776, z + 0.042, OAK, { r: 0.004 });
    }
  },

  'floor-lamp'(w) {
    w.place(0.5, 0, 0.5);
    w.lathe([[0, 0], [0.165, 0], [0.17, 0.012], [0.15, 0.028], [0.03, 0.04], [0.014, 0.07], [0.012, 0.7], [0.02, 0.71], [0.012, 0.74], [0.012, 0.8]], BRASS, { sides: 28 });
    const shade = made('cloth', [255, 224, 178], { glow: 0.2 });
    w.lathe([[0.25, 0.64], [0.165, 0.985]], shade, { sides: 32 });
    w.lathe([[0.162, 0.985], [0.247, 0.64]], made('cloth', [255, 232, 196], { glow: 0.36 }), { sides: 32 });
    for (const [y, r] of [[0.64, 0.25], [0.985, 0.165]]) w.tube(Array.from({ length: 32 }, (_, k) => [cos((k / 32) * 2 * PI) * r, y, sin((k / 32) * 2 * PI) * r]), 0.0055, cloth([206, 178, 132]), { sides: 5, closed: true });
    w.ball(0, 0.83, 0, 0.042, made('plain', [255, 236, 206], { glow: 0.8 }), { sides: 14, rows: 9 });
    for (let k = 0; k < 3; k++) rod(w, [0, 0.965, 0], [cos(k * 2.094) * 0.166, 0.965, sin(k * 2.094) * 0.166], 0.003, BRASS, 5);
    w.back();
  },

  'potted-plant'(w, { x, y, z }) {
    w.place(0.5, 0, 0.5);
    const clay = made('plaster', [186, 104, 70], { rough: 0.95 });
    w.lathe([[0, 0.002], [0.24, 0.002], [0.25, 0.03], [0.232, 0.032], [0.225, 0.02], [0, 0.02]], clay, { sides: 28 });
    w.lathe([[0.145, 0.018], [0.2, 0.3], [0.222, 0.302], [0.226, 0.37], [0.206, 0.374], [0.196, 0.33], [0, 0.33]], clay, { sides: 28, mats: [clay, clay, clay, clay, clay, clay, made('crumb', [74, 54, 38])] });
    w.lathe([[0.198, 0.336], [0, 0.345]], made('crumb', [74, 54, 38]), { sides: 20 });
    w.back();
    // Broad leaves on their stalks, the young ones upright in the middle.
    // (Leaves are put where they stand on the island: a plant has no front.)
    const [X, Y, Z] = w.world(0.5, 0.34, 0.5);
    for (let i = 0; i < 15; i++) {
      const h = (k) => hash3(x * 7 + i, y * 5 + k, z * 3 + i * 11);
      const a = i * 2.4 + h(1) * 0.5;
      const out = 0.25 + 0.75 * min(1, i / 9);
      const tall = 0.2 + 0.36 * (1 - i / 17) + 0.06 * h(2);
      const [c, s] = [cos(a), sin(a)];
      const reach = 0.06 + 0.15 * out;
      const foot = [X + c * reach, Y + tall, Z + s * reach];
      w.limb([[X + c * 0.03, Y, Z + s * 0.03], [X + c * reach * 0.7, Y + tall * 0.6, Z + s * reach * 0.7], foot], [0.0085, 0.007, 0.005], 6, { layer: MATTER.stalk, tint: [96, 124, 62], rough: 0.7 });
      const long = 0.2 + 0.08 * h(3);
      const rise = 0.75 - 1.05 * out;
      const path = [];
      const widths = [];
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        path.push([foot[0] + c * long * t * (0.5 + 0.5 * out), foot[1] + long * (rise * t - 0.5 * out * t * t), foot[2] + s * long * t * (0.5 + 0.5 * out)]);
        widths.push(0.068 * sin(PI * min(1, t * 0.94 + 0.06)) ** 0.7 * (1 - 0.35 * t));
      }
      const g = 0.8 + 0.35 * h(4);
      w.blade(path, widths, [-c * 0.6, 1, -s * 0.6], { tint: [58 * g, 104 * g, 48 * g], shade: 0.75 + 0.25 * (1 - i / 15), fold: -0.3 });
    }
  },

  'tea-table'(w) {
    w.place(0.5, 0, 0.5);
    w.lathe([[0.2, 0], [0.21, 0.02], [0.07, 0.07], [0.035, 0.12], [0.045, 0.3], [0.03, 0.36], [0.05, 0.5], [0.1, 0.74]], WALNUT, { sides: 24 });
    // The cloth hangs in folds.
    const folds = made('cloth', [240, 236, 228]);
    w.lathe([[0.462, 0.5], [0.452, 0.6], [0.444, 0.7]], folds, { sides: 72, ribs: 14, deep: 0.035, hard: -1 });
    w.lathe([[0.444, 0.7], [0.442, 0.752], [0.432, 0.771], [0.41, 0.778], [0, 0.78]], folds, { sides: 72, ribs: 14, deep: 0.004, hard: -1 });
    w.back();
    const plate = (x, z, r, y = 0.78) => {
      w.place(x, y, z);
      w.lathe([[0, 0], [r * 0.6, 0], [r, 0.014], [r * 1.0, 0.018], [r * 0.62, 0.007], [0, 0.006]], CHINA, { sides: 26 });
      w.lathe([[r * 0.995, 0.0183], [r * 0.93, 0.0168]], made('metal', [222, 184, 110], { rough: 0.5, metal: 1 }), { sides: 26 });
      w.back();
    };
    const cup = (x, z, turn) => {
      plate(x, z, 0.085);
      w.place(x, 0.788, z, turn);
      w.lathe([[0.02, 0], [0.024, 0.006], [0.038, 0.024], [0.046, 0.062], [0.044, 0.063], [0.036, 0.026], [0, 0.012]], CHINA, { sides: 22 });
      w.lathe([[0.0425, 0.052], [0, 0.052]], smooth([128, 62, 26], 0.08), { sides: 22 });
      w.tube(curve([[0.042, 0.052, 0], [0.066, 0.056, 0], [0.07, 0.034, 0], [0.038, 0.022, 0]], 10), 0.0045, CHINA, { sides: 6 });
      w.back();
    };
    cup(0.21, 0.3, 2.4);
    cup(0.79, 0.3, 0.8);
    w.place(0.47, 0.78, 0.62);
    w.lathe([[0.055, 0], [0.062, 0.008], [0.1, 0.045], [0.112, 0.09], [0.096, 0.14], [0.058, 0.166], [0.056, 0.17], [0, 0.17]], CHINA, { sides: 30, hard: 0.2 });
    w.lathe([[0.056, 0.17], [0.05, 0.186], [0.02, 0.196], [0.01, 0.2], [0.016, 0.21], [0.012, 0.224], [0, 0.227]], CHINA, { sides: 24, hard: 0.2 });
    w.tube(curve([[0.095, 0.06, 0], [0.15, 0.08, 0], [0.168, 0.14, 0], [0.196, 0.168, 0]], 10), [0.028, 0.026, 0.023, 0.021, 0.019, 0.017, 0.016, 0.0145, 0.014, 0.013, 0.013], CHINA, { sides: 12 });
    w.tube(curve([[-0.088, 0.142, 0], [-0.15, 0.162, 0], [-0.178, 0.11, 0], [-0.14, 0.05, 0], [-0.098, 0.05, 0]], 14), 0.0095, CHINA, { sides: 9 });
    w.lathe([[0.1125, 0.086], [0.1125, 0.094]], BRASS, { sides: 30 });
    w.back();
    plate(0.5, 0.24, 0.125);
    const biscuit = made('crumb', [208, 152, 88]);
    [[0.46, 0.798, 0.21, 0.1], [0.545, 0.798, 0.245, 0], [0.49, 0.8, 0.29, 0], [0.505, 0.824, 0.24, 0.12]].forEach(([x, y, z, tip], i) => {
      w.place(x, y, z, i, { tip });
      w.lathe([[0, 0], [0.042, 0.002], [0.047, 0.011], [0.04, 0.021], [0, 0.024]], biscuit, { sides: 16, hard: -1 });
      for (let k = 0; k < 6; k++) w.ball(cos(k * 2.4) * 0.024, 0.0215, sin(k * 2.4) * 0.024, 0.0062, smooth([52, 30, 20], 0.5), { sides: 6, rows: 4 });
      w.back();
    });
  },

  tv(w) {
    w.box(0.3, 0, 0.42, 0.7, 0.014, 0.62, BLACK, { r: 0.006 });
    w.box(0.46, 0.01, 0.49, 0.54, 0.2, 0.52, BLACK, { r: 0.006 });
    w.box(0.03, 0.16, 0.452, 0.97, 0.745, 0.487, BLACK, { r: 0.008 });
    w.box(0.2, 0.24, 0.48, 0.8, 0.6, 0.53, BLACK, { r: 0.02 });
    painting(w, 0.045, 0.185, 0.955, 0.733, 0.4505, seascape, 34, 22, 0.13);
    w.box(0.49, 0.168, 0.4505, 0.51, 0.1745, 0.453, made('plain', [214, 40, 30], { glow: 0.3 }), { r: 0 });
  },
  'wall-tv'(w) {
    w.box(0.015, 0.175, 0.94, 0.985, 0.825, 1, BLACK, { r: 0.008 });
    painting(w, 0.03, 0.2, 0.97, 0.81, 0.9385, reef(1), 36, 24, 0.13);
    w.box(0.49, 0.183, 0.9385, 0.51, 0.19, 0.941, made('plain', [214, 40, 30], { glow: 0.3 }), { r: 0 });
  },
  'retro-tv'(w) {
    const m = wood([138, 92, 58], 0.45);
    w.box(0.08, 0.12, 0.3, 0.92, 0.74, 0.86, m, { r: 0.03, grain: 0 });
    for (const [x, z] of [[0.15, 0.37], [0.85, 0.37], [0.15, 0.79], [0.85, 0.79]]) {
      w.place(x, 0, z, 0, { lean: z < 0.5 ? 0.16 : -0.16, tip: x < 0.5 ? -0.16 : 0.16 });
      w.lathe([[0.012, 0], [0.012, 0.02], [0.022, 0.14]], WALNUT, { sides: 10, mats: [BRASS, BRASS, WALNUT] });
      w.back();
    }
    // Its tube, bulging out of a surround of old plastic.
    const cream = smooth([206, 196, 170], 0.55);
    w.pillow(0.13, 0.165, 0.275, 0.69, 0.695, 0.32, smooth([70, 66, 60], 0.5), { r: 0.02 });
    const at = reef(4);
    w.sheet((u, v) => {
      const [a, b] = [u * 2 - 1, v * 2 - 1];
      const [p, q] = [a * Math.sqrt(1 - (b * b) / 9), b * Math.sqrt(1 - (a * a) / 9)];
      return [0.41 - p * 0.245, 0.43 + q * 0.23, 0.2745 - 0.022 * (1 - 0.5 * (a * a + b * b))];
    }, 26, 20, smooth([20, 24, 26], 0.08));
    const n = w.wood.tint.length / 4 - 27 * 21;
    for (let j = 0; j <= 20; j++) {
      for (let i = 0; i <= 26; i++) {
        const [r, g, b] = at(i / 26, j / 20);
        const grey = r * 0.3 + g * 0.59 + b * 0.11;
        const t = w.wood.tint;
        const k = (n + j * 27 + i) * 4;
        [r, g, b].forEach((v, q) => (t[k + q] = grey * 0.55 + v * 0.45));
        t[k + 3] = 80;
      }
    }
    for (const y of [0.59, 0.45]) {
      w.place(0.79, y, 0.3, 0, { lean: -PI / 2 });
      w.lathe([[0.052, 0], [0.052, 0.006], [0.04, 0.009], [0.036, 0.034], [0.028, 0.04], [0, 0.04]], cream, { sides: 22, mats: [BRASS, BRASS, cream, cream, cream, cream] });
      w.back();
    }
    for (let i = 0; i < 7; i++) w.box(0.725, 0.19 + i * 0.022, 0.292, 0.865, 0.2 + i * 0.022, 0.305, smooth([48, 38, 30], 0.8), { r: 0.003 });
    w.place(0.5, 0.74, 0.6);
    w.lathe([[0.075, 0], [0.07, 0.03], [0.04, 0.055], [0, 0.06]], BLACK, { sides: 18 });
    w.back();
    for (const s of [-1, 1]) {
      w.tube([[0.5 + s * 0.02, 0.79, 0.6], [0.5 + s * 0.14, 0.94, 0.6], [0.5 + s * 0.27, 1.09, 0.6]], [0.005, 0.0038, 0.0028], STEEL, { sides: 6 });
      w.ball(0.5 + s * 0.27, 1.09, 0.6, 0.008, STEEL, { sides: 8, rows: 6 });
    }
  },

  'arcade-blob': (w) => arcade(w, [58, 46, 92], (u, v) => {
    const d = Math.hypot((u - 0.5) * 1.35, (v - 0.44) * (v < 0.44 ? 1.6 : 1));
    if (d < 0.27) return Math.hypot((Math.abs(u - 0.5) - 0.085) * 1.35, v - 0.5) < 0.034 ? [20, 14, 26] : Math.hypot(u - 0.41, v - 0.6) < 0.05 ? [255, 236, 250] : mix([240, 128, 208], [134, 48, 130], d * 3.4);
    if (v < 0.2) return (Math.floor(u * 12) + Math.floor(v * 18)) % 2 ? [36, 104, 84] : [48, 138, 104];
    return sin(u * 91) * sin(v * 73) > 0.93 ? [220, 230, 255] : mix([22, 18, 62], [70, 40, 118], v);
  }),
  'arcade-pairs': (w) => arcade(w, [32, 82, 84], (u, v) => {
    const [i, j] = [Math.floor(u * 4), Math.floor(v * 3)];
    const [a, b] = [u * 4 - i - 0.5, v * 3 - j - 0.5];
    if (max(Math.abs(a), Math.abs(b)) > 0.4) return [18, 44, 58];
    const k = (i * 7 + j * 5) % 6;
    if (k > 3) return Math.abs(a) + Math.abs(b) < 0.26 ? [232, 190, 90] : [148, 34, 44];
    return Math.hypot(a, b) < 0.27 ? [[222, 70, 84], [240, 180, 50], [72, 150, 220], [98, 180, 90]][k] : [240, 236, 224];
  }),

  // (Black steel and sticks of black foam, as the one you play at is:
  // ../sticks/machine.js.)
  'arcade-sticks'(w) {
    const coat = smooth([25, 25, 28], 0.55);
    const foam = smooth([21, 21, 23], 1);
    const lit = (c, glow = 0.5) => made('plain', c, { rough: 0.3, glow });
    w.place(0.5, 0, 0.5);
    w.lathe([[0.475, 0], [0.475, 0.036], [0.375, 0.036], [0.375, 0]], coat, { sides: 48 });
    // The half ring overhead, its ends shut.
    w.lathe([[0.475, 0.9], [0.475, 0.955], [0.395, 0.955], [0.395, 0.9], [0.475, 0.9]], coat, { sides: 32, from: 0, to: PI });
    for (const s of [-1, 1]) w.box(s * 0.435 - 0.04, 0.9, -0.005, s * 0.435 + 0.04, 0.955, 0.004, coat, { r: 0 });
    for (let i = 0; i < 16; i++) {
      w.place(0, 0.9275, 0, ((i + 0.5) / 16 - 0.5) * 3.06);
      for (const k of [-1, 0, 1]) w.box(k * 0.014 - 0.0042, -0.0055, 0.3925, k * 0.014 + 0.0042, 0.0055, 0.3955, lit(mix([40, 226, 255], [70, 104, 255], 0.5 + 0.5 * sin(i * 0.5)), 0.7), { r: 0 });
      w.back();
    }
    for (const d of [-84, -66.5, -49, -31.5, -14, 14, 31.5, 49, 66.5, 84]) {
      const a = (d * PI) / 180;
      const [x, z] = [sin(a) * 0.435, cos(a) * 0.435];
      w.tube([[x, 0.898, z], [x + sin(d) * 0.003, 0.8, z], [x + sin(d) * 0.012, 0.69, z + cos(d) * 0.006]], 0.0125, foam, { sides: 10 });
      w.cyl(x, 0.896, 0.902, z, 0.009, STEEL, { sides: 10 });
    }
    w.back();
    // The post, and what is on it.
    w.box(0.435, 0, 0.865, 0.565, 0.955, 0.985, coat, { r: 0.004 });
    w.box(0.41, 0.875, 0.858, 0.59, 0.9, 0.97, coat, { r: 0.003 });
    painting(w, 0.447, 0.735, 0.553, 0.841, 0.8635, (u, v) => {
      const [x, y] = [u * 2 - 1, v * 2 - 1];
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      if (r > 1 || Math.abs(r - 0.62) < 0.05) return [25, 25, 28];
      if (r < 0.5 && (r < 0.18 || cos(a * 11) > 0.1)) return [22, 20, 26];
      return mix(mix([70, 120, 255], [255, 130, 214], 0.5 + 0.5 * sin(a * 2 + 0.6)), [240, 246, 255], r < 0.62 ? 0.65 : 0.25);
    }, 30, 30, 0.45);
    painting(w, 0.462, 0.655, 0.538, 0.702, 0.8635, (u, v) => {
      const x = u * 2 - Math.floor(u * 2);
      const [dx, dy] = [Math.abs(x - 0.5), Math.abs(v - 0.5)];
      return dx < 0.34 && dy < 0.42 && (dx > 0.2 || dy > 0.3) ? [255, 52, 62] : [12, 4, 6];
    }, 28, 14, 0.5);
    for (const [y, c] of [[0.585, [255, 96, 84]], [0.435, [84, 238, 140]]]) {
      w.place(0.5, y, 0.866, 0, { lean: -PI / 2 });
      w.lathe([[0.031, 0], [0.027, 0.008], [0.016, 0.013], [0, 0.015]], lit(c, 0.55), { sides: 22, hard: -1 });
      w.back();
    }
    // The wire basket the sticks come out of.
    w.place(0.87, 0, 0.9);
    for (const [y, r] of [[0.006, 0.05], [0.07, 0.055], [0.14, 0.062]]) w.tube(Array.from({ length: 20 }, (_, i) => [cos((i / 20) * PI * 2) * r, y, sin((i / 20) * PI * 2) * r]), y > 0.1 ? 0.003 : 0.0018, IRON, { sides: 5, closed: true });
    for (let i = 0; i < 14; i++) {
      const [c, s] = [cos((i / 14) * PI * 2), sin((i / 14) * PI * 2)];
      rod(w, [c * 0.05, 0.005, s * 0.05], [c * 0.062, 0.14, s * 0.062], 0.0014, IRON);
    }
    for (const [x, z, lean] of [[-0.016, 0.01, 0.03], [0.018, -0.012, -0.02]]) w.tube([[x, 0.008, z], [x - lean, 0.23, z + lean * 0.5]], 0.0125, foam, { sides: 10 });
    w.back();
  },

  'broadcast-station'(w) {
    const body = smooth([46, 48, 54], 0.7);
    w.box(0.31, 0.62, 0.38, 0.69, 0.86, 0.86, body, { r: 0.02 });
    w.box(0.29, 0.64, 0.8, 0.71, 0.88, 0.89, BLACK, { r: 0.015 });
    w.place(0.5, 0.74, 0.39, 0, { lean: -PI / 2 });
    w.lathe([[0.1, 0], [0.1, 0.05], [0.092, 0.054], [0.092, 0.1], [0.108, 0.104], [0.108, 0.19], [0.1, 0.192], [0.128, 0.26], [0.122, 0.26], [0.092, 0.19], [0.088, 0.185], [0.05, 0.2], [0, 0.204]], BLACK, { sides: 32, hard: 0.8, mats: [BLACK, BLACK, BLACK, BLACK, BLACK, BLACK, BLACK, BLACK, BLACK, BLACK, smooth([20, 26, 58], 0.03), smooth([24, 34, 78], 0.03), smooth([24, 34, 78], 0.03)] });
    w.back();
    w.box(0.7, 0.72, 0.47, 0.75, 0.75, 0.51, BLACK, { r: 0.004 });
    w.box(0.745, 0.67, 0.41, 0.79, 0.85, 0.62, BLACK, { r: 0.01 });
    w.box(0.7895, 0.69, 0.43, 0.7925, 0.83, 0.6, screenOf([120, 190, 196]), { r: 0 });
    w.tube(curve([[0.5, 0.86, 0.48], [0.5, 0.93, 0.5], [0.5, 0.945, 0.63], [0.5, 0.93, 0.77], [0.5, 0.86, 0.79]], 14), 0.016, BLACK, { sides: 9 });
    w.tube([[0.35, 0.9, 0.56], [0.35, 0.9, 0.3]], 0.016, BRUSHED, { sides: 12 });
    w.tube([[0.35, 0.9, 0.33], [0.35, 0.9, 0.13]], [0.032, 0.034], made('wool', [62, 62, 66]), { sides: 12 });
    w.cyl(0.62, 0.86, 0.9, 0.44, 0.024, made('plain', [255, 44, 30], { rough: 0.3, glow: 0.5 }), { sides: 14 });
    w.box(0.42, 0.57, 0.48, 0.58, 0.625, 0.74, BLACK, { r: 0.01 });
    w.cyl(0.5, 0.44, 0.58, 0.6, 0.045, BRUSHED, { sides: 16 });
    w.tube([[0.52, 0.6, 0.72], [0.56, 0.54, 1.0]], [0.011, 0.013], BLACK, { sides: 8 });
    for (let i = 0; i < 3; i++) {
      const a = PI / 2 + i * 2.094 + PI;
      const [c, s] = [cos(a), sin(a)];
      w.tube([[0.5 + c * 0.04, 0.48, 0.6 + s * 0.04], [0.5 + c * 0.19, 0.24, 0.6 + s * 0.19]], 0.018, BLACK, { sides: 9 });
      w.tube([[0.5 + c * 0.18, 0.255, 0.6 + s * 0.18], [0.5 + c * 0.335, 0.012, 0.6 + s * 0.335]], 0.012, STEEL, { sides: 8 });
      w.ball(0.5 + c * 0.335, 0.014, 0.6 + s * 0.335, 0.018, RUBBER, { sides: 8, rows: 6 });
      rod(w, [0.5, 0.3, 0.6], [0.5 + c * 0.15, 0.3, 0.6 + s * 0.15], 0.006, STEEL);
    }
    w.cyl(0.5, 0.28, 0.46, 0.6, 0.013, STEEL, { sides: 10 });
  },

  'go-board'(w) {
    const kaya = made('wood', [206, 158, 92], { rough: 0.55 });
    w.box(0.06, 0.2, 0.06, 0.94, 0.46, 0.94, kaya, { r: 0.008, grain: 0 });
    for (const x of [0.17, 0.83]) {
      for (const z of [0.17, 0.83]) {
        w.place(x, 0, z);
        w.lathe([[0.03, 0], [0.05, 0.03], [0.062, 0.09], [0.05, 0.14], [0.06, 0.2]], WALNUT, { sides: 8, ribs: 4, deep: 0.09 });
        w.back();
      }
    }
    for (let k = 0; k < 9; k++) {
      const at = 0.14 + k * 0.09;
      w.box(at - 0.0022, 0.4595, 0.14, at + 0.0022, 0.4607, 0.86, BLACK, { r: 0 });
      w.box(0.14, 0.4595, at - 0.0022, 0.86, 0.4607, at + 0.0022, BLACK, { r: 0 });
    }
    for (const [a, b] of [[2, 2], [2, 6], [6, 2], [6, 6], [4, 4]]) {
      w.place(0.14 + a * 0.09, 0.4597, 0.14 + b * 0.09);
      w.lathe([[0.0095, 0], [0.0095, 0.0013], [0, 0.0013]], BLACK, { sides: 12 });
      w.back();
    }
  },

  dish(w) {
    w.place(0.5, 0, 0.5);
    w.lathe([[0, 0.002], [0.14, 0.002], [0.15, 0.012], [0.2, 0.03], [0.285, 0.066], [0.29, 0.074], [0.28, 0.077], [0.21, 0.055], [0.18, 0.05], [0, 0.05]], CHINA, { sides: 40, hard: 0.2 });
    w.back();
  },

  'pet-bed'(w) {
    const cane = made('wood', [176, 128, 78], { rough: 1 });
    w.place(0.5, 0, 0.5);
    for (let k = 0; k < 6; k++) {
      const [r, y] = [0.36 + 0.055 * sin((k / 5) * 1.5), 0.024 + k * 0.036];
      const n = 44;
      // (Woven: in and out of its stakes, one row against the next.)
      w.tube(Array.from({ length: n }, (_, i) => {
        const a = (i / n) * PI * 2;
        const rr = r + 0.012 * (i % 2 === k % 2 ? 1 : -1);
        return [cos(a) * rr, y, sin(a) * rr];
      }), 0.02, cane, { sides: 7, closed: true });
    }
    w.lathe([[0.36, 0.012], [0, 0.014]], cane, { sides: 24 });
    const soft = made('wool', [206, 156, 168]);
    w.lathe([[0, 0.03], [0.3, 0.04], [0.36, 0.1], [0.34, 0.165], [0.24, 0.19], [0, 0.17]], soft, { sides: 28, hard: -1 });
    w.back();
    w.pillow(0.32, 0.17, 0.6, 0.68, 0.29, 0.8, made('wool', [240, 228, 220]), { r: 0.055, puff: 0.02 });
  },

  // A tub of fish for a dragon: oak staves with two iron hoops, and fish
  // heaped in it, silver, blue and orange, some with their tails in the air.
  'fish-tub'(w) {
    w.place(0.5, 0, 0.5);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const h = hash3(i, 5, 11);
      w.place(0, 0, 0, (i / n) * PI * 2);
      w.box(-0.066, 0, 0.4, 0.066, 0.5 + 0.012 * h, 0.448, made('wood', [142 + 30 * h, 100 + 24 * h, 62 + 16 * h], { rough: 0.9 }), { r: 0.007, shift: h * 5 });
      w.back();
    }
    for (const y of [0.11, 0.4]) w.lathe([[0.445, y - 0.02], [0.4555, y - 0.02], [0.4555, y + 0.02], [0.445, y + 0.02]], IRON, { sides: 48 });
    w.lathe([[0.41, 0.36], [0, 0.36]], smooth([50, 74, 84], 0.15), { sides: 32 });
    // Each one: [x, y, z, turned, its nose down by, size, back, belly].
    const kinds = [[[70, 104, 132], [222, 228, 230]], [[196, 98, 58], [246, 214, 190]], [[96, 112, 120], [230, 232, 228]], [[56, 86, 108], [214, 222, 226]]];
    const fish = (x, y, z, yaw, lean, size, [back, belly]) => {
      // (Made standing on its tail, its back to -z, and laid down.)
      w.place(x, y, z, yaw, { lean: lean + PI / 2, size });
      w.skin((t, a) => {
        const v = 1 - t;
        const fat = 0.078 * sin(PI * min(1, v * 1.04) ** 0.72) + 0.01;
        return [fat * Math.hypot(0.62 * cos(a), sin(a)), t * 0.42 - 0.21];
      }, (t, a) => {
        const c = mix(belly, back, 0.35 - sin(a) * 0.9);
        return c.map((q) => q * (0.9 + 0.12 * sin(t * 58) * sin(a * 7)));
      }, { rough: 0.16, metal: 0.25, sides: 16, rows: 14 });
      const fin = made('plain', back.map((q) => q * 0.8), { rough: 0.35 });
      w.sheet((u, v) => [0, -0.19 - v * (0.11 - 0.05 * sin(u * PI)), (u - 0.5) * (0.05 + 0.15 * v)], 6, 4, fin, { both: true });
      w.sheet((u, v) => [0, 0.06 - u * 0.17 - v * 0.03, -0.06 - v * 0.045 * sin(u * PI)], 6, 2, fin, { both: true });
      for (const s of [-1, 1]) {
        w.ball(s * 0.031, 0.152, -0.018, 0.016, smooth([236, 226, 180], 0.1), { sides: 10, rows: 6 });
        w.ball(s * 0.0395, 0.154, -0.018, 0.0105, LACQUER, { sides: 10, rows: 6 });
      }
      w.back();
    };
    for (let i = 0; i < 15; i++) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => hash3(i, k, 29));
      const ring = i < 8 ? 0.24 : i < 13 ? 0.13 : 0.03;
      const at = (i / (i < 8 ? 8 : 5)) * PI * 2 + a;
      fish(cos(at) * ring, 0.41 + (i < 8 ? 0 : i < 13 ? 0.08 : 0.15) + 0.03 * b, sin(at) * ring, c * PI * 2, (d - 0.5) * 0.7, 0.85 + 0.3 * b, kinds[i % 4]);
    }
    // Two gone in head first.
    fish(0.2, 0.55, -0.16, 0.6, 1.25, 1, kinds[0]);
    fish(-0.2, 0.56, 0.12, 2.6, 1.05, 1.05, kinds[1]);
    w.back();
  },

  'hot-tub'(w) {
    w.place(0.5, 0, 0.5);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const h = hash3(i, 7, 3);
      w.place(0, 0, 0, (i / n) * PI * 2);
      w.box(-0.056, 0.03, 0.42, 0.056, 0.7, 0.475, made('wood', [150 + 26 * h, 98 + 20 * h, 60 + 14 * h], { rough: 0.85 }), { r: 0.007, shift: h * 5 });
      w.back();
    }
    for (const y of [0.16, 0.56]) w.lathe([[0.474, y - 0.018], [0.4835, y - 0.018], [0.4835, y + 0.018], [0.474, y + 0.018]], made('metal', [150, 146, 140], { rough: 0.8, metal: 1 }), { sides: 52 });
    w.lathe([[0.4, 0.7], [0.4, 0.735], [0.41, 0.742], [0.49, 0.742], [0.5, 0.735], [0.5, 0.71], [0.49, 0.7]], wood([172, 118, 76]), { sides: 52 });
    w.lathe([[0.42, 0.63], [0, 0.63]], smooth([58, 136, 146], 0.05, 0.012), { sides: 40 });
    w.back();
  },

  'desk-chair'(w) {
    const c = made('cloth', [52, 74, 112]);
    w.place(0.5, 0, 0.5);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + 0.3;
      const [s, q] = [sin(a), cos(a)];
      w.tube([[0, 0.115, 0], [s * 0.16, 0.1, q * 0.16], [s * 0.31, 0.075, q * 0.31]], [0.03, 0.022, 0.016], STEEL, { sides: 8 });
      for (const o of [-0.016, 0.016]) {
        w.place(s * 0.315 + q * o, 0.032, q * 0.315 - s * o, a, { tip: PI / 2 });
        w.cyl(0, -0.009, 0.009, 0, 0.031, RUBBER, { sides: 14, r: 0.006 });
        w.back();
      }
    }
    w.cyl(0, 0.1, 0.3, 0, 0.027, BLACK, { sides: 14 });
    w.cyl(0, 0.28, 0.44, 0, 0.017, STEEL, { sides: 14 });
    w.box(-0.1, 0.425, -0.12, 0.1, 0.45, 0.14, BLACK, { r: 0.01 });
    w.back();
    w.pillow(0.17, 0.445, 0.15, 0.83, 0.575, 0.8, c, { r: 0.055, puff: 0.012 });
    w.tube(curve([[0.5, 0.44, 0.6], [0.5, 0.45, 0.86], [0.5, 0.6, 0.885], [0.5, 0.78, 0.87]], 10), 0.016, BLACK, { sides: 8, flat: 1.8 });
    w.place(0.5, 0.79, 0.8, 0, { lean: -0.12 });
    w.pillow(-0.3, -0.21, -0.055, 0.3, 0.24, 0.055, c, { r: 0.055 });
    w.back();
    for (const x of [0.11, 0.89]) {
      w.tube(curve([[0.5 + (x - 0.5) * 0.5, 0.44, 0.5], [x, 0.45, 0.5], [x, 0.6, 0.52], [x, 0.7, 0.5]], 10), 0.013, BLACK, { sides: 8 });
      w.pillow(x - 0.035, 0.69, 0.32, x + 0.035, 0.725, 0.64, RUBBER, { r: 0.017 });
    }
  },

  fence(w, { same }) {
    const m = made('wood', [150, 134, 114], { rough: 1.1 });
    w.box(0.42, -0.1, 0.42, 0.58, 0.93, 0.58, m, { r: 0.014 });
    w.box(0.395, 0.93, 0.395, 0.605, 0.955, 0.605, m, { r: 0.008 });
    w.place(0.5, 0.955, 0.5, PI / 4);
    w.lathe([[0.135, 0], [0, 0.055]], m, { sides: 4, hard: 2 });
    w.back();
    for (const y of [0.3, 0.68]) {
      if (same(-1, 0)) w.box(0, y, 0.468, 0.42, y + 0.11, 0.512, m, { r: 0.006, shift: y });
      if (same(1, 0)) w.box(0.58, y, 0.468, 1, y + 0.11, 0.512, m, { r: 0.006, shift: y });
      if (same(0, -1)) w.box(0.468, y, 0, 0.512, y + 0.11, 0.42, m, { r: 0.006, shift: y });
      if (same(0, 1)) w.box(0.468, y, 0.58, 0.512, y + 0.11, 1, m, { r: 0.006, shift: y });
    }
  },

  scarecrow(w) {
    const pole = made('wood', [138, 116, 92], { rough: 1.1 });
    const straw = made('straw', [206, 196, 180]);
    w.box(0.47, -0.1, 0.47, 0.53, 1.05, 0.53, pole, { r: 0.01 });
    w.box(0.04, 0.87, 0.48, 0.96, 0.92, 0.52, pole, { r: 0.01 });
    const shirt = made('cloth', [150, 50, 42]);
    w.pillow(0.31, 0.52, 0.37, 0.69, 0.98, 0.63, shirt, { r: 0.09, n: 3 });
    for (const s of [-1, 1]) {
      w.tube([[0.5 + s * 0.12, 0.89, 0.5], [0.5 + s * 0.26, 0.885, 0.5], [0.5 + s * 0.4, 0.87, 0.5]], [0.1, 0.086, 0.082], shirt, { sides: 12 });
      const tuft = (x, y, z, dx, dy, dz, n) => {
        for (let i = 0; i < n; i++) {
          const h = (k) => hash3(i * 5 + k, x * 97, k * 7 + z * 31) - 0.5;
          rod(w, [x + h(1) * 0.08, y + h(2) * 0.08, z + h(3) * 0.08], [x + dx + h(4) * 0.13, y + dy + h(5) * 0.13, z + dz + h(6) * 0.13], 0.0042, straw, 4);
        }
      };
      tuft(0.5 + s * 0.38, 0.87, 0.5, s * 0.13, -0.05, 0, 22);
      if (s > 0) tuft(0.5, 0.56, 0.5, 0, -0.14, 0, 44);
      w.place(0.5 + s * 0.11, 0.73, 0.366, 0);
      if (s < 0) w.box(-0.045, -0.05, -0.004, 0.055, 0.05, 0.02, cloth([64, 88, 132]), { r: 0.002 });
      w.back();
    }
    const skin = made('rind', [218, 116, 34], { rough: 0.55 });
    w.place(0.5, 0.97, 0.5);
    w.lathe(Array.from({ length: 11 }, (_, i) => [0.185 * sin((i / 10) * PI) ** 0.75, 0.155 - 0.155 * cos((i / 10) * PI)]), skin, { sides: 40, ribs: 10, deep: 0.045, hard: -1 });
    const cut = made('plain', [46, 24, 10], { rough: 1 });
    const face = (pts) => {
      const ids = pts.map(([x, y]) => {
        const z = -Math.sqrt(max(0.002, 0.194 ** 2 - x * x - ((y - 0.155) * 1.15) ** 2)) - 0.004;
        return w.v(x, y, z, x * 4, y - 0.155, -1, x, y, cut);
      });
      for (let i = 1; i + 1 < ids.length; i++) w.tri(ids[0], ids[i + 1], ids[i]);
    };
    for (const s of [-1, 1]) face(s > 0 ? [[0.04, 0.18], [0.1, 0.18], [0.07, 0.23]] : [[-0.1, 0.18], [-0.04, 0.18], [-0.07, 0.23]]);
    for (let i = 0; i < 6; i++) {
      const at = (k) => [(k / 6 - 0.5) * 0.2, 0.09 + 0.32 * (k / 6 - 0.5) ** 2 * 0.8];
      const [p, q] = [at(i), at(i + 1)];
      face([[p[0], p[1]], [q[0], q[1]], [q[0], q[1] + 0.026], [p[0], p[1] + 0.026]]);
    }
    w.lathe([[0.3, 0.27], [0.31, 0.285], [0.17, 0.3], [0.16, 0.33], [0.145, 0.44], [0.1, 0.47], [0, 0.472]], straw, { sides: 30 });
    w.lathe([[0.166, 0.3], [0.163, 0.345]], cloth([150, 40, 36]), { sides: 30 });
    w.back();
  },

  'grand-piano'(w, { list }) {
    // Its body, straight down the bass side and curving in on the other.
    const outline = curve([[0.96, 0.22], [0.96, 0.6], [0.955, 0.84], [0.9, 0.96], [0.76, 0.995], [0.62, 0.95], [0.53, 0.84], [0.42, 0.72], [0.24, 0.63], [0.1, 0.52], [0.045, 0.38], [0.04, 0.22]], 44);
    w.slab(outline, 0.42, 0.62, LACQUER, { r: 0.006 });
    const inner = outline.map(([x, z]) => [0.52 + (x - 0.52) * 0.9, 0.56 + (z - 0.56) * 0.9]).map(([x, z]) => [x, max(z, 0.31)]);
    w.slab(inner, 0.6, 0.6235, BRASS);
    for (let i = 0; i < 22; i++) {
      const x = 0.9 - i * 0.036;
      const far = max(0.4, 0.93 - i * 0.026);
      w.box(x - 0.0012, 0.63, 0.33, x + 0.0012, 0.6324, far, i < 7 ? made('metal', [186, 124, 76], { rough: 0.5, metal: 1 }) : STEEL, { r: 0 });
    }
    w.place(0.955, 0.632, 0, 0, { tip: -0.62 });
    w.slab(outline.map(([x, z]) => [x - 0.955, max(z, 0.3)]), 0, 0.016, LACQUER, { r: 0.004 });
    w.back();
    rod(w, [0.3, 0.62, 0.52], [0.42, 1.0, 0.52], 0.007, LACQUER);
    for (const [x, z] of [[0.1, 0.29], [0.9, 0.29], [0.72, 0.88]]) {
      w.place(x, 0, z);
      w.lathe([[0.016, 0.045], [0.022, 0.08], [0.028, 0.3], [0.042, 0.34], [0.045, 0.42]], LACQUER, { sides: 14 });
      w.cyl(0, 0, 0.05, 0, 0.02, BRASS, { sides: 12, r: 0.012 });
      w.back();
    }
    for (const x of [0.47, 0.53]) rod(w, [x, 0.08, 0.31], [x, 0.42, 0.31], 0.008, LACQUER);
    w.box(0.43, 0.05, 0.28, 0.57, 0.085, 0.34, LACQUER, { r: 0.006 });
    for (const x of [0.46, 0.5, 0.54]) w.box(x - 0.009, 0.05, 0.215, x + 0.009, 0.062, 0.3, BRASS, { r: 0.005 });
    // The keys, their slip and cheeks, and the music, as they are.
    boxes(w, list.filter((b) => b[5] <= 0.29));
  },

  computer(w, { list }) {
    boxes(w, list.slice(10));
    w.place(0.5, 0, 0.73);
    w.lathe([[0, 0], [0.13, 0], [0.135, 0.006], [0.12, 0.012], [0, 0.014]], BLACK, { sides: 28 });
    w.back();
    w.box(0.47, 0.01, 0.745, 0.53, 0.46, 0.765, BLACK, { r: 0.008 });
    w.pillow(0.06, 0.22, 0.612, 0.94, 0.82, 0.668, BLACK, { r: 0.012 });
    w.box(0.078, 0.244, 0.6105, 0.922, 0.802, 0.613, screenOf([22, 28, 40]), { r: 0 });
    boxes(w, list.slice(4, 10).map((b) => [b[0], b[1], 0.6095, b[3], b[4], 0.612, b[6], b[7]]));
  },
};

// An arcade machine: a painted cabinet, its sides cut to a curve, with a
// screen set back in the dark, a stick and two buttons, and its name lit up.
function arcade(w, tint, game) {
  const side = [[0.99, 0.02], [0.99, 0.97], [0.36, 0.97], [0.335, 0.83], [0.44, 0.78], [0.4, 0.4], [0.24, 0.32], [0.23, 0.26], [0.33, 0.2], [0.33, 0.02]];
  const paint = smooth(tint, 0.35);
  const trim = smooth([24, 24, 28], 0.6);
  for (const x of [0.06, 0.91]) {
    // (Its outline is drawn flat, then stood up on its edge.)
    w.place(x, 0, 0, 0, { tip: PI / 2 });
    w.slab(side.map(([z, y]) => [y, z]), -0.03, 0, paint, { edge: trim });
    w.back();
  }
  w.box(0.09, 0.02, 0.35, 0.91, 0.27, 0.98, paint, { r: 0 });
  w.box(0.09, 0.8, 0.4, 0.91, 0.96, 0.98, trim, { r: 0 });
  w.box(0.09, 0.02, 0.9, 0.91, 0.96, 0.985, trim, { r: 0 });
  w.box(0.13, 0.06, 0.342, 0.4, 0.22, 0.352, trim, { r: 0.004 });
  for (const x of [0.2, 0.33]) w.box(x - 0.02, 0.12, 0.337, x + 0.02, 0.17, 0.345, BRUSHED, { r: 0.004 });
  // The panel its stick and buttons are on.
  w.place(0.5, 0.29, 0.33, 0, { lean: -0.3 });
  w.box(-0.41, -0.02, -0.1, 0.41, 0.012, 0.11, trim, { r: 0.006 });
  w.lathe([[0.032, 0.012], [0.03, 0.018], [0.008, 0.02], [0.007, 0.1]], STEEL, { sides: 16 });
  w.ball(0, 0.115, 0, 0.026, smooth([176, 28, 28], 0.15), { sides: 16, rows: 11 });
  [[0.2, [36, 120, 60]], [-0.2, [40, 78, 160]]].forEach(([x, c]) => {
    w.place(x, 0.01, 0);
    w.lathe([[0.03, 0], [0.03, 0.01], [0.023, 0.011], [0.022, 0.019], [0, 0.021]], smooth(c, 0.2), { sides: 18, mats: [trim, trim, smooth(c, 0.2), smooth(c, 0.2), smooth(c, 0.2)] });
    w.back();
  });
  w.back();
  w.place(0.5, 0.58, 0.47, 0, { lean: 0.1 });
  w.box(-0.41, -0.2, 0.0, 0.41, 0.22, 0.03, trim, { r: 0 });
  painting(w, -0.31, -0.16, 0.31, 0.18, -0.002, game, 44, 30, 0.15);
  w.back();
  // Its name: letters nobody can quite make out, lit from behind.
  painting(w, 0.1, 0.845, 0.9, 0.95, 0.352, (u, v) => {
    const k = Math.floor(u * 9.5);
    const ink = u > 0.05 && u < 0.95 && v > 0.2 && v < 0.8 && (u * 9.5 - k < 0.72) && !(((k * 7) % 3 === 0 && v > 0.42 && v < 0.6 && u * 9.5 - k > 0.3) || ((k * 5) % 4 === 1 && Math.hypot(u * 9.5 - k - 0.36, (v - 0.5) * 1.4) < 0.17));
    return ink ? [255, 214, 120] : mix(tint, [24, 20, 40], 0.3 + v * 0.3);
  }, 90, 12, 0.22);
}

// A door: casing round the opening, and in it a leaf of rails, stiles and
// panels, shut, or swung round its hinges into the room behind.
function door(w, { same, open, colour }) {
  const up = same(0, 0, 1);
  const down = same(0, 0, -1);
  const m = colour === 'blue' ? smooth([62, 96, 142], 0.6) : colour === 'walnut' ? WALNUT : OAK;
  const frame = colour === 'blue' ? smooth([226, 224, 216], 0.6) : colour === 'walnut' ? wood([84, 56, 38]) : wood([140, 98, 62]);
  for (const x of [0, 0.93]) w.box(x, 0, 0.4, x + 0.07, 1, 0.6, frame, { r: 0.006, skip: 0b001100 });
  if (!up) w.box(0.07, 0.92, 0.4, 0.93, 1, 0.6, frame, { r: 0.006 });
  const top = up ? 1 : 0.915;
  const wide = 0.85;
  if (open) w.place(0.05, 0, 0.545, -PI / 2);
  else w.place(0.075, 0, 0.5);
  const T = 0.022;
  const S = 0.11;
  const y0 = down ? 0 : 0.008;
  // Two stiles, its rails, and a field raised in each panel.
  for (const x of [0, wide - S]) w.box(x, y0, -T, x + S, top, T, m, { r: 0.003, grain: 1, skip: (up ? 8 : 0) | (down ? 4 : 0) });
  const rails = [down ? null : [y0, 0.2], up && down ? null : up ? [0.86, 1] : down ? [0, 0.1] : [0.44, 0.56], up ? null : [top - 0.12, top]].filter(Boolean);
  for (const [a, b] of rails) w.box(S, a, -T, wide - S, b, T, m, { r: 0.003, grain: 0, shift: a });
  const gaps = [];
  let from = y0;
  for (const [a, b] of [...rails].sort((p, q) => p[0] - q[0])) {
    if (a > from + 0.02) gaps.push([from, a]);
    from = b;
  }
  if (from < top - 0.02) gaps.push([from, top]);
  for (const [a, b] of gaps) {
    w.box(S, a, -0.008, wide - S, b, 0.008, m, { r: 0, grain: 1, shift: 0.3 });
    w.box(S + 0.05, a + 0.05, -0.016, wide - S - 0.05, b - 0.05, 0.016, m, { r: 0.008, grain: 1, shift: 0.3 });
  }
  if (!down) {
    for (const s of [-1, 1]) {
      w.place(wide - 0.055, up ? 0.94 : 0.5, s * T, 0, { lean: (s * PI) / 2 });
      w.lathe([[0.026, 0], [0.026, 0.004], [0.01, 0.008], [0.009, 0.028], [0.024, 0.036], [0.027, 0.05], [0.018, 0.062], [0, 0.065]], BRASS, { sides: 18, hard: 0.2 });
      w.back();
    }
  }
  w.back();
}

// A block of micro bricks: each a tile a hand across.
function micro(w, world, x, y, z) {
  const grid = world.micro?.get((x * world.D + z) * world.H + y);
  if (!grid) return;
  const N = MICRO_N;
  const s = 1 / N;
  const has = (i, j, k) => {
    if (i >= 0 && j >= 0 && k >= 0 && i < N && j < N && k < N) return grid[microIndex(i, j, k)] > 0;
    const [a, b, c] = [x + Math.floor(i / N), y + Math.floor(j / N), z + Math.floor(k / N)];
    const id = world.get(a, b, c);
    if (id !== B.MICRO) return B.FILLS[id] === 1;
    const g = world.micro.get((a * world.D + c) * world.H + b);
    return Boolean(g && g[microIndex((i + N) % N, (j + N) % N, (k + N) % N)]);
  };
  const mats = [];
  for (let k = 0; k < N; k++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = grid[microIndex(i, j, k)];
        if (!c) continue;
        const h = 0.92 + 0.1 * hash3(x * N + i, y * N + j, z * N + k);
        const m = (mats[c * 8 + Math.floor(h * 60) % 8] ??= made('plain', MICRO_RGB[c].map((v) => v * h * 0.95), { rough: 0.62 }));
        for (let d = 0; d < 6; d++) {
          const n = DIR[d];
          if (has(i + n[0], j + n[1], k + n[2])) continue;
          const p = [0, 1, 2].map((a) => [i, j, k][a] * s + (n[a] > 0 ? s : 0));
          const [u, v] = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]][d];
          const ids = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => {
            const q = [...p];
            q[u] += a * s;
            q[v] += b * s;
            return w.v(x + q[0], y + q[1], z + q[2], n[0], n[1], n[2], q[u], q[v], m);
          });
          if ((d >> 1 === 2) === !(d & 1)) w.quad(ids[0], ids[1], ids[2], ids[3]);
          else w.quad(ids[3], ids[2], ids[1], ids[0]);
        }
      }
    }
  }
}

// Micro bricks are drawn with what is built, not the furniture, on a Dragon
// Race Island: the signs of its hotel and café (shared/skyinn.js) are read
// from far off.
const microFar = (world) => world.theme === 'skyrace';
export function microIn(w, world, x0, z0, x1, z1) {
  if (!microFar(world)) return;
  const { D, H } = world;
  for (const k of world.micro?.keys() ?? []) {
    const [x, z, y] = [Math.floor(k / (D * H)), Math.floor(k / H) % D, k % H];
    if (x >= x0 && x < x1 && z >= z0 && z < z1 && world.blocks[k] === B.MICRO) micro(w, world, x, y, z);
  }
}

// The furniture in the columns [x0, x1) by [z0, z1), made in w (a Growth,
// trees.js). fires: where flames stand is put there, [x, y, z, how tall].
export function furnitureIn(w, world, x0, z0, x1, z1, fires) {
  const { D, H, blocks } = world;
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      const base = (x * D + z) * H;
      for (let y = 0; y < H; y++) {
        const id = blocks[base + y];
        if (!id || B.KIND[id] !== B.K_FURNITURE || B.ROOF[id]) continue;
        const def = B.BLOCKS[id];
        if (def.real) continue;
        if (id === B.MICRO) {
          if (!microFar(world)) micro(w, world, x, y, z);
          continue;
        }
        const front = def.front ?? 3;
        const turns = (front + 1) % 4;
        const same = (dx, dz, dy = 0) => {
          if (dy) return B.sameDoor(id, world.get(x, y + dy, z));
          let [ox, oz] = [dx, dz];
          for (let i = 0; i < turns; i++) [ox, oz] = [-oz, ox];
          const other = B.BLOCKS[world.get(x + ox, y, z + oz)];
          return other?.model === def.model && other.front === def.front;
        };
        const yaw = TURN[front] ?? 0;
        const y1 = y + furnitureDrop(id, world.get(x, y - 1, z));
        w.place(x + 0.5, y1, z + 0.5, yaw);
        w.place(-0.5, 0, -0.5);
        const fire = (a, b, c, tall) => fires.push([...w.world(a, b, c), tall]);
        const list = modelBoxes(id, same);
        const ctx = { same, list, fire, x, y, z, id };
        const leaf = /^door-(\w+?)(-open)?$/.exec(def.model);
        if (leaf) door(w, { ...ctx, colour: leaf[1], open: Boolean(leaf[2]) });
        else if (PIECES[def.model]) PIECES[def.model](w, ctx);
        else boxes(w, list);
        w.back();
        w.back();
      }
    }
  }
}
