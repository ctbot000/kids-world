// What there is to pick up on a Real Island (render/life/), as the things
// themselves: fruit hanging in the trees, vegetables, shells on the beach,
// cut jewels, a pearl in its shell, a golden key. Also the same on a dish.
import * as B from '../../shared/blocks.js';
import { foodItem, isDish, plateSpots } from '../../shared/dish.js';
import { furnitureDrop } from '../../shared/furniture.js';
import { hash3 } from './build.js';
import { LEAF } from './leaves.js';
import { MATTER } from './matter.js';
import { cob, melon, pumpkin, stem } from './plants.js';
import { curve, made } from './solids.js';
import { norm } from './trees.js';

const { PI, abs, cos, exp, hypot, max, min, sin, sqrt } = Math;
const TAU = PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * max(0, min(1, t)));

const GOLD = made('metal', [255, 200, 92], { rough: 0.28, metal: 1, glow: 0.004 });
const BRASS = made('metal', [214, 168, 92], { rough: 0.55, metal: 1 });
const TIN = made('metal', [214, 220, 226], { rough: 1.0, metal: 0.8 });

const wobble = (a, k) => 0.5 + 0.25 * sin(a * 7 + k) + 0.25 * sin(a * 17 - k * 3);
// Points of a path here, where they are on the island (for g.limb, g.blade).
const there = (g, path) => path.map((p) => g.world(...p));
const way = (g, d) => {
  const o = g.world(0, 0, 0);
  const p = g.world(...d);
  return norm([p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
};
// How big things are drawn here.
const big = (g) => {
  const o = g.world(0, 0, 0);
  const p = g.world(0, 1, 0);
  return hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
};
const stalk = (g, path, r0, r1, tint = [104, 84, 52]) => stem(g, there(g, path), r0 * big(g), r1 * big(g), tint, 0, 0, 6);
const leaf = (g, path, wide, face, extra) => g.blade(there(g, path), wide.map((w) => w * big(g)), way(g, face), { which: LEAF.blade, ...extra });
// Leaves out of the top of something: [how many, how long, how wide].
function calyx(g, y, n, long, wide, tint, { rise = 0.2, droop = 0.6, from = 0.004, which = LEAF.blade, start = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * TAU;
    const [c, s] = [cos(a), sin(a)];
    const path = [0, 0.35, 0.7, 1].map((t) => [c * (from + long * t), y + long * (rise * t - droop * t * t), s * (from + long * t)]);
    leaf(g, path, [0.5, 1, 0.7, 0].map((k) => k * wide), [-c * 0.3, 1, -s * 0.3], { tint, which, fold: 0.1 });
  }
}

// Each standing on the floor at the origin, about as big as in the hand of
// someone small; `top`: how high it is, for hanging it by its stalk.
const THINGS = {
  apple: {
    top: 0.225,
    draw(g, h) {
      const [red, gold] = [[168, 22, 26], [226, 178, 76]];
      g.skin((t, a) => {
        const f = t * PI;
        const lobes = 1 + 0.025 * cos(a * 5) * (1 - t);
        return [0.122 * sin(f) ** 0.86 * (0.93 + 0.1 * t) * lobes, 0.112 - 0.11 * cos(f) - 0.05 * exp(-(((1 - t) / 0.13) ** 2)) + 0.026 * exp(-((t / 0.12) ** 2))];
      }, (t, a) => mix(gold, red, 0.35 + wobble(a, h * 9) * 0.75 + 0.5 * sin(t * PI) - 0.55 * exp(-(((1 - t) / 0.16) ** 2)) - 0.35 * max(0, cos(a - h * 6)) ** 4), { rough: 0.22, sides: 26 });
      stalk(g, [[0, 0.165, 0], [0.005, 0.21, 0.002], [0.018, 0.246, 0.006]], 0.0055, 0.0075);
      leaf(g, [[0.008, 0.225, 0.002], [0.04, 0.25, 0.02], [0.078, 0.245, 0.04], [0.11, 0.222, 0.052]], [0.004, 0.026, 0.021, 0], [-0.2, 1, 0], { tint: [84, 124, 48], fold: 0.25 });
    },
  },
  orange: {
    top: 0.215,
    draw(g) {
      g.skin((t) => [0.116 * sin(t * PI) ** 0.92, 0.106 - 0.106 * cos(t * PI) - 0.008 * exp(-(((1 - t) / 0.1) ** 2))], (t) => mix([232, 126, 24], [236, 142, 40], t), { layer: 'rind', rough: 0.5 });
      calyx(g, 0.207, 5, 0.019, 0.006, [96, 120, 58], { rise: 0.1, droop: 0.2 });
      stalk(g, [[0, 0.2, 0], [0, 0.222, 0]], 0.006, 0.005, [112, 120, 66]);
    },
  },
  peach: {
    top: 0.212,
    draw(g, h) {
      g.skin((t, a) => {
        const f = t * PI;
        const crease = exp(-((((a + PI) % TAU) - PI) ** 2) / 0.05);
        return [0.118 * sin(f) ** 0.88 * (1 - 0.075 * crease), 0.108 - 0.108 * cos(f) - 0.034 * exp(-(((1 - t) / 0.12) ** 2))];
      }, (t, a) => mix([240, 178, 102], [198, 60, 58], 0.45 + 0.5 * cos(a - 2 - h) + 0.25 * wobble(a, 3) - 0.2 * t), { rough: 1.0, sides: 30 });
      stalk(g, [[0, 0.17, 0], [0.004, 0.214, 0]], 0.007, 0.006);
      leaf(g, [[0.004, 0.205, 0], [0.05, 0.222, -0.02], [0.1, 0.21, -0.04], [0.142, 0.176, -0.052]], [0.003, 0.021, 0.017, 0], [-0.2, 1, 0], { tint: [98, 132, 58], fold: 0.3 });
    },
  },
  pear: {
    top: 0.292,
    draw(g, h) {
      g.skin((t) => {
        const f = t * PI;
        const neck = 1 - 0.5 * (1 / (1 + exp(-(t - 0.63) * 13)));
        return [0.113 * sin(f) ** 0.8 * neck, 0.142 - 0.142 * cos(f) + 0.012 * exp(-((t / 0.1) ** 2)) - 0.008 * exp(-(((1 - t) / 0.08) ** 2))];
      }, (t, a) => mix(mix([184, 184, 70], [206, 178, 78], wobble(a, h * 5) * t), [186, 104, 58], max(0, cos(a - h * 6)) ** 2 * 0.55 * sin(t * PI)), { layer: 'rind', rough: 0.55 });
      stalk(g, [[0, 0.272, 0], [0.004, 0.305, 0], [0.02, 0.34, 0.004]], 0.0055, 0.007);
    },
  },
  cherry: {
    top: 0.3,
    draw(g) {
      for (const [x, z, s] of [[-0.062, 0.01, 1], [0.062, -0.012, 0.95]]) {
        g.place(x, 0, z);
        g.skin((t) => [0.058 * s * sin(t * PI) ** 0.9, 0.054 * s * (1 - cos(t * PI)) - 0.013 * exp(-(((1 - t) / 0.14) ** 2))], (t) => mix([124, 8, 20], [92, 6, 18], t), { rough: 0.1, sides: 18, rows: 11 });
        g.back();
        stalk(g, curve([[x, 0.09, z], [x * 0.92, 0.17, z * 0.7], [x * 0.35, 0.27, z * 0.2], [0, 0.305, 0]], 7), 0.0036, 0.0048, [122, 142, 66]);
      }
      leaf(g, [[0, 0.3, 0], [0.03, 0.31, 0.04], [0.05, 0.29, 0.09], [0.06, 0.25, 0.13]], [0.003, 0.025, 0.02, 0], [0, 1, -0.2], { tint: [84, 126, 52], fold: 0.25 });
    },
  },
  shell: {
    top: 0.14,
    draw(g, h) {
      if (h < 0.55) {
        // A scallop: ribs out from its hinge, bands of colour across them.
        const warm = h < 0.3 ? [214, 134, 110] : [190, 140, 172];
        g.place(0, 0.02, 0, h * 40, { lean: 0.1 });
        const ribs = 12;
        const at = (u, v, lift) => {
          const a = (u - 0.5) * 2.45;
          const r = 0.175 * v * (1 + 0.018 * cos(u * TAU * ribs) * v);
          return [sin(a) * r, lift + 0.055 * sin(min(1, v * 0.98 + 0.02) * PI * 0.88) + 0.0042 * cos(u * TAU * ribs) * v, 0.085 - cos(a) * r];
        };
        const [nu, nv] = [ribs * 8, 14];
        for (const under of [false, true]) {
          const v0 = g.wood.pos.length / 3;
          for (let j = 0; j <= nv; j++) {
            for (let i = 0; i <= nu; i++) {
              const [u, v] = [i / nu, max(0.03, j / nv)];
              const lift = under ? -0.005 : 0;
              const p = at(u, v, lift);
              const [a0, a1, b0, b1] = [at(u - 0.004, v, lift), at(u + 0.004, v, lift), at(u, v - 0.02, lift), at(u, v + 0.02, lift)];
              const [x, y] = [a1.map((q, k) => q - a0[k]), b1.map((q, k) => q - b0[k])];
              let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
              if (n[1] < 0 !== under) n = n.map((q) => -q);
              const c = under ? [236, 224, 212] : mix([244, 232, 218], warm, (0.2 + 0.6 * (0.5 + 0.5 * sin(v * 24 + h * 9))) * v + 0.12 * cos(u * TAU * ribs));
              g.v(...p, ...n, u * 0.4, v * 0.2, made('plain', c, { rough: 0.45 }));
            }
          }
          const w = nu + 1;
          for (let j = 0; j < nv; j++) {
            for (let i = 0; i < nu; i++) {
              const q = [v0 + j * w + i, v0 + j * w + i + 1, v0 + (j + 1) * w + i + 1, v0 + (j + 1) * w + i];
              g.quad(...(under ? q.reverse() : q));
            }
          }
        }
        g.box(-0.036, 0.0, 0.078, 0.036, 0.012, 0.096, made('plain', mix([238, 222, 204], warm, 0.3), { rough: 0.45 }), { r: 0.004 });
        g.back();
        return;
      }
      // A whelk: a tube wound round and round, tighter and smaller to its tip.
      g.place(0, 0.052, 0, h * 50, { tip: PI / 2 - 0.12 });
      const n = 96;
      const path = [];
      const radii = [];
      const tints = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const k = 1 - t;
        const a = t * TAU * 5.2;
        const r = 0.044 * k ** 1.25;
        path.push([cos(a) * r, -0.08 + 0.205 * (1 - k ** 1.5), sin(a) * r]);
        radii.push(0.0035 + 0.043 * k ** 1.3 * (i < 5 ? 0.8 + 0.04 * i : 1));
        tints.push(mix([236, 214, 186], [158, 104, 72], 0.2 + 0.6 * (0.5 + 0.5 * sin(a * 6)) ** 2));
      }
      g.tube(path, radii, made('plain', [236, 214, 186], { rough: 0.4 }), { sides: 12, tints });
      g.back();
    },
  },
  'star-piece': {
    top: 0.5,
    draw(g, h) {
      // A star of amber, cut and polished, a light burning in it.
      g.place(0, 0.29, 0, h * 6, { tip: 0.12 });
      const at = (k) => {
        const r = k % 2 ? 0.115 : 0.25;
        const a = PI / 2 + (k * PI) / 5;
        return [cos(a) * r, sin(a) * r, 0];
      };
      for (const z of [0.085, -0.085]) {
        for (let k = 0; k < 10; k++) {
          const [p, q] = [at(k), at((k + 1) % 10)];
          facet(g, [[0, 0, z], p, q], made('plain', k % 2 ? [255, 186, 62] : [255, 214, 116], { rough: 0.08, glow: k % 2 ? 0.1 : 0.18 }), [0, 0, z * 9]);
        }
      }
      g.back();
    },
  },
  carrot: {
    top: 0.12,
    draw(g, h) {
      g.place(0, 0.052, 0, h * 6, { tip: PI / 2 });
      g.skin((t, a) => [0.05 * t ** 0.42 * (1 - 0.8 * max(0, t - 0.93) * 14 * (t > 0.93 ? 1 : 0) * 0.5) * (1 + 0.02 * sin(t * 60) + 0.02 * cos(a * 3 + t * 9)) + 0.001, -0.17 + 0.34 * t], (t, a) => mix([214, 96, 22], [236, 128, 38], 0.5 + 0.5 * sin(t * 47 + a)), { layer: 'rind', rough: 0.75, sides: 16, rows: 24 });
      const s = big(g);
      for (let i = 0; i < 7; i++) {
        const k = (hash3(i, 3, Math.floor(h * 999)) - 0.5) * 1.1;
        g.spray(g.world(0, 0.155, 0), way(g, [-0.18 - 0.3 * hash3(i, 9, 2), 1, k]), [0, 1, 0], 0.2 * s, 0.09 * s, LEAF.fern, { tint: [96, 124, 58], droop: 0.3, flutter: 0 });
      }
      g.back();
    },
  },
  strawberry: {
    top: 0.18,
    draw(g, h) {
      g.place(0, 0.012, 0, h * 6, { lean: 0.35 });
      const at = (t) => [0.083 * sin(min(1, t * 0.97 + 0.03) * PI) ** 0.62 * (0.42 + 0.72 * t), 0.16 * t + 0.01 * exp(-((t / 0.1) ** 2)) - 0.012 * exp(-(((1 - t) / 0.12) ** 2))];
      g.skin(at, (t) => mix([176, 14, 22], [210, 34, 30], t), { rough: 0.24, sides: 24, rows: 16 });
      const seed = made('plain', [230, 190, 96], { rough: 0.5 });
      for (let i = 0; i < 64; i++) {
        const t = 0.08 + 0.8 * (i / 64);
        const a = i * 2.399963;
        const [r, y] = at(t);
        g.ball(cos(a) * r * 1.0, y, sin(a) * r * 1.0, 0.0038, seed, { ry: 0.0056, sides: 5, rows: 4 });
      }
      calyx(g, 0.15, 9, 0.066, 0.0125, [92, 142, 52], { rise: 0.35, droop: 0.6, start: h });
      stalk(g, [[0, 0.148, 0], [0.004, 0.18, 0.002], [0.018, 0.205, 0.006]], 0.0045, 0.0045, [120, 150, 70]);
      g.back();
    },
  },
  tomato: {
    top: 0.19,
    draw(g, h) {
      g.skin((t, a) => {
        const f = t * PI;
        return [0.122 * sin(f) ** 0.82 * (1 + 0.035 * cos(a * 6 + h * 9) * (0.3 + t)), 0.094 - 0.094 * cos(f) - 0.03 * exp(-(((1 - t) / 0.13) ** 2))];
      }, (t) => mix([196, 26, 18], [208, 46, 24], t ** 3), { rough: 0.13, sides: 34 });
      calyx(g, 0.165, 6, 0.072, 0.0085, [84, 128, 50], { rise: 0.3, droop: 0.45, start: h * 3 });
      stalk(g, [[0, 0.16, 0], [0, 0.2, 0.002], [0.012, 0.222, 0.004]], 0.006, 0.0065, [98, 138, 60]);
    },
  },
  corn: {
    top: 0.12,
    draw(g, h) {
      g.place(-0.13, 0.05, 0, h * 6, { tip: -PI / 2, size: 1.35 });
      cob(g, true, 0.75);
      g.back();
    },
  },
  pumpkin: {
    top: 0.46,
    draw(g, h) {
      g.place(0, 0, 0, h * 6, { size: 1.08 });
      pumpkin(g, 1.08);
      g.back();
    },
  },
  watermelon: {
    top: 0.42,
    draw(g, h) {
      g.place(0, 0, 0, h * 6);
      melon(g, 1.05);
      g.back();
    },
  },
  pearl: {
    top: 0.16,
    draw(g, h) {
      g.place(0, 0, 0, h * 6);
      const nacre = made('plain', [206, 198, 208], { rough: 0.2 });
      const rough = made('stone', [120, 116, 112], { rough: 0.8 });
      const half = (m, k) => [[0.012, 0], [0.09, 0.012], [0.148, 0.044], [0.156, 0.06]].map(([r, y]) => [r * k, y + (1 - k) * 0.06]);
      g.lathe(half(rough, 1), rough, { sides: 40, ribs: 13, deep: 0.035 });
      g.lathe([...half(nacre, 0.95)].reverse(), nacre, { sides: 40, ribs: 13, deep: 0.02 });
      g.ball(0.01, 0.082, 0, 0.062, made('plain', [244, 238, 234], { rough: 0.09, glow: 0.01 }), { sides: 26, rows: 18 });
      g.back();
    },
  },
  'flower-bunch': {
    top: 0.5,
    draw(g, h) {
      const o = g.world(0, 0, 0);
      const paper = made('paper', [196, 168, 128], { rough: 1 });
      g.lathe([[0.03, 0.004], [0.045, 0.08], [0.09, 0.2], [0.15, 0.3]], paper, { sides: 36, ribs: 9, deep: 0.05 });
      g.lathe([[0.146, 0.3], [0.086, 0.2], [0.042, 0.08]], paper, { sides: 36, ribs: 9, deep: 0.05 });
      g.lathe([[0.049, 0.082], [0.054, 0.09], [0.056, 0.104], [0.052, 0.112]], made('cloth', [176, 52, 62]), { sides: 20 });
      const tints = [[214, 62, 84], [244, 198, 74], [238, 236, 230], [136, 104, 186], [232, 138, 70]];
      for (let i = 0; i < 11; i++) {
        const a = i * 2.399963 + h * 6;
        const d = 0.125 * sqrt((i + 0.3) / 11);
        const c = [o[0] + cos(a) * d, o[1] + 0.4 - d * 0.55 + 0.03 * hash3(i, 1, 4), o[2] + sin(a) * d];
        const axis = norm([cos(a) * d * 5, 1, sin(a) * d * 5]);
        stem(g, [[o[0] + cos(a) * 0.02, o[1] + 0.12, o[2] + sin(a) * 0.02], [c[0] * 0.6 + o[0] * 0.4, o[1] + 0.27, c[2] * 0.6 + o[2] * 0.4], c], 0.005, 0.004, [120, 150, 76], 0, 0, 5);
        blossom(g, c, axis, 0.048 + 0.012 * hash3(i, 5, 2), tints[(i + Math.floor(h * 5)) % 5], i % 3);
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + h;
        g.spray([o[0] + cos(a) * 0.06, o[1] + 0.25, o[2] + sin(a) * 0.06], norm([cos(a), 1.1, sin(a)]), [cos(a), -0.4, sin(a)], 0.17, 0.09, LEAF.fern, { tint: [104, 138, 74], flutter: 0 });
      }
    },
  },
  fish: {
    top: 0.1,
    draw(g, h) {
      // A mackerel on its side: dark waves over its blue-green back, silver
      // below.
      g.place(0, 0.034, 0, h * 6);
      const L = 0.42;
      const deep = (t) => 0.066 * sin(PI * min(1, t * 1.02) ** 0.72) ** 0.85 * (t > 0.86 ? 1 - (t - 0.86) * 3.4 : 1) + 0.0065;
      const v0 = g.wood.pos.length / 3;
      const [rows, sides] = [30, 20];
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * TAU;
          const r = i === 0 ? 0.004 : deep(t);
          const [y, z] = [cos(a) * r * 0.5, sin(a) * r];
          const back = 0.5 + 0.5 * sin(a);
          const wave = sin(t * 74 + sin(a * 2.2) * 2.6) > 0.1 ? 1 : 0;
          let c = mix([222, 226, 224], [54, 104, 106], (back - 0.52) * 4);
          if (back > 0.66 && wave && t > 0.16) c = [22, 42, 48];
          if (t < 0.2) c = mix(c, [120, 134, 132], 0.4);
          g.v(-L / 2 + L * 0.86 * t, y, z, (deep(max(0, t - 0.03)) - deep(min(1, t + 0.03))) * 12, cos(a) * 2, sin(a), t, a * 0.1, made('metal', c, { rough: 0.55, metal: 0.45 }));
        }
      }
      const w = sides + 1;
      for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) g.quad(v0 + i * w + k, v0 + i * w + k + 1, v0 + (i + 1) * w + k + 1, v0 + (i + 1) * w + k);
      for (const s of [-1, 1]) g.ball(-L / 2 + 0.042, s * 0.0185, 0.012, 0.0105, made('plain', [16, 16, 18], { rough: 0.05 }), { ry: 0.004, sides: 12, rows: 7, mats: (n) => made('plain', hypot(n[0], n[2]) > 0.72 ? [208, 190, 118] : [12, 12, 14], { rough: 0.06 }) });
      const fin = made('leather', [92, 112, 110], { rough: 0.5 });
      const flap = (pts, y = 0) => {
        for (const s of [1, -1]) {
          const ids = pts.map(([x, z]) => g.v(x, y + s * 0.0014, z, 0, s, 0, x * 3, z * 3, fin));
          let area = 0;
          pts.forEach(([x, z], i) => {
            const q = pts[(i + 1) % pts.length];
            area += x * q[1] - q[0] * z;
          });
          for (let i = 1; i + 1 < ids.length; i++) (area < 0) === (s > 0) ? g.tri(ids[0], ids[i], ids[i + 1]) : g.tri(ids[0], ids[i + 1], ids[i]);
        }
      };
      const tail = L * 0.355;
      flap([[tail, 0.004], [tail + 0.075, 0.074], [tail + 0.052, 0.018], [tail + 0.046, 0], [tail, -0.004]]);
      flap([[tail, 0.004], [tail + 0.046, 0], [tail + 0.052, -0.018], [tail + 0.075, -0.074], [tail, -0.004]]);
      flap([[-0.055, 0.058], [-0.012, 0.094], [0.02, 0.058]]);
      flap([[0.05, 0.048], [0.062, 0.07], [0.1, 0.034]]);
      flap([[0.05, -0.048], [0.062, -0.07], [0.1, -0.034]]);
      flap([[-0.115, 0.002], [-0.055, 0.016], [-0.06, -0.012]], 0.034);
      g.back();
    },
  },
  'lantern-spark': {
    top: 0.5,
    draw(g) {
      for (const [r, glow, c] of [[0.055, 1, [255, 214, 150]], [0.085, 0.24, [255, 148, 50]]]) {
        for (let i = 0; i < (r > 0.06 ? 7 : 1); i++) {
          const a = i * 2.4;
          const k = r > 0.06 ? 0.018 : r;
          g.ball(r > 0.06 ? cos(a) * 0.13 : 0, 0.3 + (r > 0.06 ? 0.1 * sin(a * 2) : 0), r > 0.06 ? sin(a) * 0.13 : 0, k, made('plain', c, { glow }), { sides: 12, rows: 8 });
        }
      }
    },
  },
  trinket: {
    top: 0.18,
    draw(g, h) {
      // A ring somebody lost, its stone catching the light.
      g.place(0, 0.072, 0, h * 6, { lean: 0.35 });
      g.tube(Array.from({ length: 36 }, (_, i) => [cos((i / 36) * TAU) * 0.07, sin((i / 36) * TAU) * 0.07, 0]), 0.0105, GOLD, { sides: 12, closed: true });
      g.place(0, 0.074, 0);
      g.lathe([[0.01, 0], [0.026, 0.02], [0.028, 0.03]], GOLD, { sides: 8 });
      g.back();
      g.place(0, 0.085, 0);
      brilliant(g, 0.036, [120, 196, 232]);
      g.back();
      g.back();
    },
  },
  'gold-key': {
    top: 0.2,
    draw(g, h) {
      g.place(0, 0.03, 0, h * 6);
      for (const [x, z] of [[-0.155, 0], [-0.115, 0.042], [-0.115, -0.042]]) g.tube(Array.from({ length: 24 }, (_, i) => [x + cos((i / 24) * TAU) * 0.034, 0, z + sin((i / 24) * TAU) * 0.034]), 0.0095, GOLD, { sides: 9, closed: true });
      g.place(-0.09, 0, 0, 0, { tip: -PI / 2 });
      g.lathe([[0, 0], [0.018, 0.002], [0.018, 0.014], [0.012, 0.018], [0.012, 0.225], [0.0165, 0.23], [0.0165, 0.24], [0.012, 0.244], [0.012, 0.29], [0, 0.294]], GOLD, { sides: 16 });
      g.back();
      for (const [x, d] of [[0.13, 0.062], [0.15, 0.048], [0.172, 0.062]]) g.box(x - 0.007, -0.006, 0.004, x + 0.007, 0.006, d, GOLD, { r: 0.002 });
      g.box(0.123, -0.006, 0.004, 0.179, 0.006, 0.022, GOLD, { r: 0.002 });
      g.back();
    },
  },
  'gold-egg': {
    top: 0.3,
    draw(g, h) {
      g.place(0, 0, 0, h * 6, { lean: 0.14 });
      g.skin((t) => [0.112 * sin(t * PI) ** 0.9 * (1.08 - 0.2 * t), 0.148 - 0.148 * cos(t * PI)], () => [255, 200, 92], { layer: 'metal', rough: 0.28, metal: 1, sides: 28, rows: 20 });
      g.back();
    },
  },
};
const JEWELS = { ruby: [208, 16, 44], sapphire: [26, 62, 206], emerald: [12, 158, 84], amethyst: [142, 64, 206], diamond: [220, 236, 246] };
for (const [key, tint] of Object.entries(JEWELS)) {
  THINGS[key] = {
    top: 0.2,
    draw(g, h) {
      g.place(0, 0.074, 0, h * 6, { lean: 0.62 });
      brilliant(g, 0.12, tint);
      g.back();
    },
  };
}

// One flat face, facing away from `mid` (its corners any way round).
function facet(g, pts, mat, out) {
  const [a, b, c] = pts;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
  if (flip) n = n.map((v) => -v);
  const ids = pts.map((p) => g.v(p[0], p[1], p[2], n[0], n[1], n[2], p[0] * 2, p[1] * 2, mat));
  for (let i = 1; i + 1 < ids.length; i++) flip ? g.tri(ids[0], ids[i + 1], ids[i]) : g.tri(ids[0], ids[i], ids[i + 1]);
}
// A cut stone, its girdle at the origin: a table, a crown and a pavilion of
// facets, some deep and some alight, as the light comes back out of it.
function brilliant(g, r, tint) {
  const at = (rad, y, k) => [cos((k / 16) * TAU) * rad * r, y * r, sin((k / 16) * TAU) * rad * r];
  const m = (i, s) => {
    const k = [0.34, 1.0, 0.55, 1.25, 0.42, 0.8, 1.1, 0.5][i % 8];
    return made('plain', tint.map((v) => min(255, v * k + 26 * (k > 0.9 ? 1 : 0))), { rough: 0.05, glow: s * (k > 0.9 ? 0.05 : 0.008) });
  };
  const table = Array.from({ length: 8 }, (_, i) => at(0.56, 0.36, i * 2 + 1));
  facet(g, table, m(1, 1), [0, 1, 0]);
  for (let i = 0; i < 8; i++) {
    const [t0, t1] = [table[i], table[(i + 1) % 8]];
    const k = i * 2 + 1;
    const out = (p) => [p[0], 0.4 * r, p[2]];
    const kite = at(0.82, 0.19, k + 1);
    facet(g, [t0, kite, t1], m(i * 3, 1), out(kite));
    facet(g, [t0, at(1, 0, k), kite], m(i * 5 + 1, 1), out(kite));
    facet(g, [t1, kite, at(1, 0, k + 2)], m(i * 5 + 3, 1), out(kite));
    facet(g, [kite, at(1, 0, k), at(1, 0, k + 1)], m(i * 3 + 2, 1), out(kite));
    facet(g, [kite, at(1, 0, k + 1), at(1, 0, k + 2)], m(i * 3 + 5, 1), out(kite));
    const foot = [0, -0.72 * r, 0];
    for (const j of [0, 1]) {
      const [p, q] = [at(1, 0, k + j), at(1, 0, k + j + 1)];
      facet(g, [foot, p, q], m(i * 7 + j * 3, 1), [p[0], -0.5 * r, p[2]]);
    }
  }
}
// A flower's head, petals round a middle: a daisy, a rose, a five-petalled one.
function blossom(g, c, axis, r, tint, sort) {
  const [n, layers] = [[15, 1], [6, 3], [5, 1]][sort];
  const u = norm(abs(axis[1]) > 0.9 ? [1, 0, 0] : [axis[2], 0, -axis[0]]);
  const v = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
  for (let l = 0; l < layers; l++) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + l * 0.5;
      const o = [0, 1, 2].map((k) => u[k] * cos(a) + v[k] * sin(a));
      const long = r * (1 - l * 0.24);
      const lift = l * 0.5 + 0.12;
      const path = [0, 0.4, 0.8, 1].map((t) => [0, 1, 2].map((k) => c[k] + o[k] * long * t * cos(lift) + axis[k] * (long * t * sin(lift) - long * 0.25 * t * t * (l ? -0.4 : 1))));
      const wide = (PI * r) / n * (sort === 0 ? 0.95 : 1.25);
      g.blade(path, [0.5, 1, 0.8, 0.15].map((k) => k * wide), axis, { tint: tint.map((q) => q * (0.82 + 0.18 * ((i + l) % 2))), which: LEAF.petal, up: axis, flutter: 0 });
    }
  }
  if (sort !== 1) g.ball(c[0] - g.world(0, 0, 0)[0], c[1] - g.world(0, 0, 0)[1], c[2] - g.world(0, 0, 0)[2], r * 0.26, made('crumb', [226, 172, 48]), { sides: 10, rows: 6 });
}

// The watering can, of galvanised tin.
function wateringCan(g) {
  g.place(0, 0, 0, 0.7);
  g.lathe([[0, 0.006], [0.16, 0.006], [0.166, 0], [0.17, 0.012], [0.162, 0.022], [0.15, 0.27], [0.157, 0.276], [0.157, 0.29], [0.148, 0.292], [0.146, 0.25], [0, 0.25]], TIN, { sides: 34 });
  g.lathe([[0.1565, 0.1], [0.161, 0.106], [0.156, 0.112]], TIN, { sides: 34 });
  g.tube(curve([[0.14, 0.05, 0], [0.22, 0.12, 0], [0.3, 0.27, 0], [0.36, 0.36, 0]], 10), [0.03, 0.028, 0.025, 0.022, 0.02, 0.018, 0.017, 0.016, 0.015, 0.015, 0.015], TIN, { sides: 14 });
  g.tube([[0.28, 0.23, 0], [0.145, 0.24, 0]], 0.006, TIN, { sides: 7 });
  g.place(0.352, 0.348, 0, 0, { tip: -0.72 });
  g.lathe([[0.016, 0], [0.05, 0.052], [0.052, 0.058], [0.046, 0.066], [0, 0.07]], BRASS, { sides: 24 });
  for (let i = 0; i < 19; i++) g.ball(cos(i * 2.4) * 0.0095 * sqrt(i), 0.0675, sin(i * 2.4) * 0.0095 * sqrt(i), 0.0028, made('plain', [18, 16, 12]), { sides: 5, rows: 3 });
  g.back();
  g.tube(curve([[-0.145, 0.25, 0], [-0.12, 0.42, 0], [0.02, 0.47, 0], [0.12, 0.4, 0], [0.142, 0.27, 0]], 16), 0.0115, TIN, { sides: 10 });
  g.tube(curve([[-0.155, 0.24, 0], [-0.25, 0.22, 0], [-0.25, 0.1, 0], [-0.162, 0.05, 0]], 12), 0.0105, TIN, { sides: 10 });
  g.back();
}

const KEY = new Map(Object.keys(THINGS).map((k) => [[...B.BLOCKS].findIndex((b) => b?.key === k), k]));
const FRUIT = new Set(B.FRUIT_ITEMS);
// Whether the thing block `id` is is drawn here.
export const isThing = (id) => KEY.has(id);

// A thing at the origin of g as it is now placed: what lies on a dish.
export function thing(g, id, own = 0.3) {
  THINGS[KEY.get(id)]?.draw(g, own);
}

// Everything to pick up in the columns [x0, x1) by [z0, z1), and the food on
// the dishes there (dishes: Map "x,y,z" → its keys), made in g (a Growth).
export function itemsIn(g, world, ground, x0, z0, x1, z1, dishes = null) {
  const { D, H, blocks } = world;
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      const base = (x * D + z) * H;
      for (let y = 1; y < H; y++) {
        const id = blocks[base + y];
        if (!id) continue;
        const own = hash3(x, y, z);
        const key = KEY.get(id);
        const floor = B.TERRAIN[blocks[base + y - 1]] && ground.top[x * D + z] === y - 1 ? ground.surfaceIn(x, z, x + 0.5, z + 0.5) : y;
        if (key && FRUIT.has(id) && world.get(x, y + 1, z)) {
          // Hanging by its stalk from the leaves over it.
          const { draw, top } = THINGS[key];
          const [ox, oz] = [(own - 0.5) * 0.3, (hash3(z, x, y) - 0.5) * 0.3];
          const s = 1.12;
          g.place(x + 0.5 + ox, y + 0.8 - top * s, z + 0.5 + oz, own * TAU, { lean: (own - 0.5) * 0.3, size: s });
          draw(g, own);
          g.back();
          stem(g, [[x + 0.5 + ox, y + 0.78, z + 0.5 + oz], [x + 0.5 + ox * 0.9, y + 0.95, z + 0.5 + oz], [x + 0.5 + ox * 0.6, y + 1.25, z + 0.5 + oz * 0.8]], 0.007, 0.016, [96, 80, 58], 0, 0, 5);
        } else if (key) {
          g.place(x + 0.5, floor - 0.004, z + 0.5, 0, { size: 1.15 });
          THINGS[key].draw(g, own);
          g.back();
        } else if (id === B.WATERING_CAN) {
          g.place(x + 0.5, floor - 0.004, z + 0.5);
          wateringCan(g);
          g.back();
        } else if (dishes && isDish(id)) {
          const food = dishes.get(`${x},${y},${z}`);
          if (!food?.length) continue;
          const at = y + furnitureDrop(id, blocks[base + y - 1]);
          for (const [i, [dx, dz, size]] of plateSpots(food.length).entries()) {
            const piece = KEY.get(foodItem(food[i]));
            if (!piece) continue;
            const big = piece === 'pumpkin' || piece === 'watermelon' ? 0.52 : piece === 'fish' || piece === 'corn' || piece === 'carrot' ? 0.72 : 0.95;
            g.place(x + 0.5 + dx * 0.85, at + 0.05, z + 0.5 + dz * 0.85, i * 2.1 + own, { size: big * (0.55 + size) });
            THINGS[piece].draw(g, 0.2 + i * 0.27);
            g.back();
          }
        }
      }
    }
  }
}
