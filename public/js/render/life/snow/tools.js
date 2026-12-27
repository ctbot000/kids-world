// What snow is worked with on a Real Snow Island (js/snow/kit.js), as the
// real thing: a snow shovel, a trowel, a wooden board to pat with, a knife, a
// bottle to spray from, and moulds of see-through plastic. Those with a
// handle lie along their y, their business end up it (the shovel's edge at
// 0, its grip at the top); the moulds stand as what comes out of them does.
import * as THREE from '../../../../vendor/three.module.js';
import { Field } from '../../../shared/snow/field.js';
import { BIT_BY_KEY, DYES, ICED } from '../../../shared/snow/index.js';
import { MOLDS } from '../../../shared/snow/molds.js';
import { toyMaterial } from '../../toon.js';
import { curve, made, Solids } from '../solids.js';
import { toWood } from '../trees.js';
import { bitShape } from './bits.js';
import { netOf } from './net.js';

const { PI, max, min, sqrt } = Math;

const ASH = made('wood', [214, 182, 134], { rough: 0.72 });
const STEEL = made('metal', [196, 202, 210], { rough: 0.62, metal: 1 });
const DARK = made('plain', [34, 36, 42], { rough: 0.55 });
const RED = made('plain', [198, 36, 34], { rough: 0.32 });

// How long the shovel is.
export const SHOVEL = 0.98;

const DRAW = {
  shovel(g) {
    // The blade: wide, a little dished, ribbed down its back, with a strip of
    // metal along its edge.
    const at = (off) => (u, v) => {
      const x = (u - 0.5) * 0.31 * (1 - 0.1 * v ** 3);
      const e = (2 * u - 1) ** 2;
      return [x, 0.012 + 0.34 * v, 0.028 * e + 0.05 * v ** 2.2 - 0.02 + off];
    };
    g.sheet((u, v) => at(0.004)(u, v), 12, 12, RED, { wide: 0.3, long: 0.34 });
    g.sheet((u, v) => at(-0.004)(1 - u, v), 12, 12, RED, { wide: 0.3, long: 0.34 });
    const rim = [];
    for (let i = 0; i <= 10; i++) rim.push(at(0)(0, i / 10));
    for (let i = 1; i <= 12; i++) rim.push(at(0)(i / 12, 1));
    for (let i = 1; i <= 10; i++) rim.push(at(0)(1, 1 - i / 10));
    g.tube(rim, 0.0065, RED, { sides: 7 });
    for (const x of [0.28, 0.72]) g.tube(Array.from({ length: 9 }, (_, i) => at(0.004)(x, 0.1 + 0.85 * (i / 8))), 0.0045, RED, { sides: 6 });
    g.tube(Array.from({ length: 13 }, (_, i) => at(0)(i / 12, 0)), 0.0072, STEEL, { sides: 7 });
    // The socket, the shaft and its grip.
    g.tube([[0, 0.17, 0.012], [0, 0.27, 0.022], [0, 0.4, 0.03]], [0.013, 0.021, 0.022], RED, { sides: 12 });
    g.tube([[0, 0.36, 0.028], [0, 0.6, 0.033], [0, 0.88, 0.033]], 0.0145, ASH, { sides: 12 });
    g.tube([[0, 0.85, 0.033], [0, 0.885, 0.033]], [0.019, 0.02], RED, { sides: 12 });
    g.tube(curve([[0, 0.88, 0.033], [-0.05, 0.905, 0.033], [-0.056, 0.955, 0.033], [-0.05, 0.972, 0.033]], 12), 0.0105, RED, { sides: 9 });
    g.tube(curve([[0, 0.88, 0.033], [0.05, 0.905, 0.033], [0.056, 0.955, 0.033], [0.05, 0.972, 0.033]], 12), 0.0105, RED, { sides: 9 });
    g.tube([[-0.054, 0.968, 0.033], [0.054, 0.968, 0.033]], 0.0135, RED, { sides: 11 });
  },
  trowel(g) {
    g.lathe([[0, -0.066], [0.011, -0.064], [0.0165, -0.05], [0.0145, -0.02], [0.0165, 0.014], [0.0135, 0.046], [0.0105, 0.052], [0, 0.052]], ASH, { sides: 16, hard: 0.3 });
    g.lathe([[0.0115, 0.04], [0.0125, 0.042], [0.011, 0.066], [0.007, 0.07]], STEEL, { sides: 14, hard: 0.4 });
    g.tube(curve([[0, 0.062, 0], [0, 0.09, -0.004], [0, 0.112, -0.013], [0, 0.135, -0.014]], 10), 0.0055, STEEL, { sides: 8 });
    const at = (off) => (u, v) => {
      const e = 2 * u - 1;
      const w = 0.047 * min(1, sqrt(max(0, 1 - max(0, (v - 0.45) / 0.555) ** 2.4)) + 0.02) * (0.86 + 0.14 * min(1, v * 6));
      return [e * w, 0.11 + 0.185 * v, 0.016 * e * e - 0.014 + 0.008 * v + off];
    };
    g.sheet(at(0.0015), 10, 16, STEEL, { wide: 0.09, long: 0.18 });
    g.sheet((u, v) => at(-0.0015)(1 - u, v), 10, 16, STEEL, { wide: 0.09, long: 0.18 });
  },
  // (Its board lies flat, below the hand on its grip.)
  board(g) {
    g.box(-0.062, -0.052, -0.125, 0.062, -0.034, 0.125, ASH, { r: 0.005, grain: 2 });
    g.box(-0.014, -0.036, -0.062, 0.014, -0.012, -0.036, ASH, { r: 0.004 });
    g.box(-0.014, -0.036, 0.036, 0.014, -0.012, 0.062, ASH, { r: 0.004 });
    g.tube([[0, 0, -0.082], [0, 0.003, -0.03], [0, 0.003, 0.03], [0, 0, 0.082]], [0.0135, 0.0165, 0.0165, 0.0135], ASH, { sides: 12 });
  },
  knife(g) {
    g.lathe([[0, -0.062], [0.009, -0.06], [0.0135, -0.045], [0.0115, -0.01], [0.0135, 0.03], [0.0105, 0.05], [0, 0.05]], ASH, { sides: 14, hard: 0.3 });
    g.lathe([[0.0095, 0.046], [0.0108, 0.048], [0.0105, 0.062], [0.006, 0.064]], STEEL, { sides: 12, hard: 0.4 });
    // (A palette knife's: thin, wide and round at the end.)
    const line = [];
    const half = (t) => 0.0135 * min(1, 0.5 + t * 3) * sqrt(max(0, 1 - max(0, (t - 0.86) / 0.14) ** 2));
    for (let i = 0; i <= 16; i++) line.push([half(i / 16), 0.058 + 0.15 * (i / 16)]);
    for (let i = 15; i > 0; i--) line.push([-half(i / 16), 0.058 + 0.15 * (i / 16)]);
    g.place(0, 0, 0, 0, { lean: -PI / 2 });
    g.slab(line.map(([x, y]) => [x, y]), -0.0011, 0.0011, STEEL, { r: 0.0004 });
    g.back();
  },
  // (Upright, its nozzle to +z, the hand round its neck.)
  bottle(g, dye) {
    const ice = dye === ICED;
    const c = ice ? [172, 208, 226] : new THREE.Color(DYES[dye]?.colour ?? '#fff').convertLinearToSRGB().toArray().map((v) => v * 255);
    const wet = made('plain', c, { rough: 0.12 });
    const pale = made('plain', [232, 236, 240], { rough: 0.3 });
    g.lathe([[0, -0.192], [0.036, -0.192], [0.042, -0.184], [0.042, -0.092]], wet, { sides: 26, hard: 0.4 });
    g.lathe([[0.042, -0.092], [0.041, -0.08], [0.028, -0.05], [0.0165, -0.036], [0.0165, -0.026]], made('plain', c.map((v) => 150 + v * 0.41), { rough: 0.1 }), { sides: 26, hard: 0.2 });
    g.lathe([[0.0165, -0.03], [0.021, -0.029], [0.021, -0.006], [0.0165, -0.002], [0, 0]], DARK, { sides: 20, ribs: 18, deep: 0.03, hard: 0.4 });
    g.box(-0.0125, -0.004, -0.032, 0.0125, 0.026, 0.05, DARK, { r: 0.006 });
    g.tube([[0, 0.013, 0.046], [0, 0.013, 0.064]], [0.0085, 0.0065], pale, { sides: 12 });
    g.tube(curve([[0, 0.0, 0.034], [0, -0.022, 0.04], [0, -0.046, 0.032]], 8), [0.0062, 0.006, 0.0058, 0.0056, 0.0054, 0.0052, 0.005, 0.0048, 0.0045], pale, { sides: 8 });
  },
};

const shapes = new Map();
export function toolShape(key, more = 0) {
  const name = `${key}|${more}`;
  let g = shapes.get(name);
  if (!g) {
    // (A stick to draw with is as good as any.)
    if (key === 'stick') return bitShape(BIT_BY_KEY.stick, 0);
    const s = new Solids();
    DRAW[key](s, more);
    g = toWood(s.wood);
    g.computeBoundingSphere();
    shapes.set(name, g);
  }
  return g;
}

// ---------------------------------------------------------------- moulds

// A shape in snow with nothing round it, to see one of the moulds (or what
// comes out of it) by: { snow, shell }, geometries with its foot at y = 0;
// shell is as much bigger as the plastic is thick.
const turned = new Map();
export function moldShape(which) {
  let had = turned.get(which);
  if (had) return had;
  const m = MOLDS[which];
  // (Twice as big as it is, for its edges to be as crisp as they are.)
  const K = 2;
  const make = (thick) => {
    const field = new Field({ W: 64, D: 64, H: 64 });
    field.wilding = true;
    const [X, Y, Z] = [24, 24, 24];
    const R = Math.ceil((m.reach + 0.1) * K * 16);
    const top = Math.ceil((m.up + m.reach + 0.1) * K * 16);
    field.work(X * 16 - R, Y * 16 - 8, Z * 16 - R, X * 16 + R, Y * 16 + top, Z * 16 + R, true, (v, i, j, k) => {
      const d = (m.inside((i + 0.5) / 16 / K - X / K, (j + 0.5) / 16 / K - Y / K, (k + 0.5) / 16 / K - Z / K) + thick) * K * 16;
      return max(0, min(63, 31.5 + d * 15.75));
    });
    const pos = [];
    const lean = [];
    const idx = [];
    for (const b of [...field.bricks.values()]) {
      const net = netOf(field, b.x, b.y, b.z, 1, dyes, ICED);
      if (!net) continue;
      const from = pos.length / 3;
      const o = [b.x - X, b.y - Y, b.z - Z];
      for (let i = 0; i < net.n; i++) {
        pos.push(...o.map((v, a) => (net.pos[i * 3 + a] + v) / K));
        lean.push(net.lean[i * 4], net.lean[i * 4 + 1], net.lean[i * 4 + 2], 20);
      }
      for (const v of net.idx) idx.push(v + from);
    }
    return { pos, lean, idx };
  };
  const snow = make(0);
  const shell = make(0.012);
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(snow.pos, 3));
  s.setAttribute('aLean', new THREE.BufferAttribute(new Int8Array(snow.lean), 4, true));
  const n = snow.pos.length / 3;
  s.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => (i % 4 === 3 ? 0 : 255)), 4, true));
  s.setAttribute('aOpen', new THREE.BufferAttribute(new Uint8Array(n).fill(250), 1, true));
  s.setIndex(snow.idx);
  const p = new THREE.BufferGeometry();
  p.setAttribute('position', new THREE.Float32BufferAttribute(shell.pos, 3));
  p.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(shell.lean).map((v, i) => (i % 4 === 3 ? 0 : v)), 4, true));
  p.setIndex(shell.idx);
  for (const g of [s, p]) {
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  had = { snow: s, shell: p, up: m.up, tall: s.boundingBox.max.y };
  turned.set(which, had);
  return had;
}
const dyes = DYES.map((d) => new THREE.Color(d.colour).toArray());

// Their plastic, each its own colour.
const PLASTIC = ['#ffb300', '#ff5a3c', '#2f8fff', '#ff4f9a', '#26c281', '#ffd21f', '#9a6bff', '#ffcf2e', '#ff5570'];
const plastics = new Map();
export function plastic(which) {
  let m = plastics.get(which);
  if (!m) {
    m = toyMaterial({ color: PLASTIC[which % PLASTIC.length], transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
    plastics.set(which, m);
  }
  return m;
}
// What is not there yet, only where it would go.
let ghostly = null;
export function ghost() {
  ghostly ??= toyMaterial({ color: '#8fd0ff', transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.4 });
  return ghostly;
}
