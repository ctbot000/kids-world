// What can be stuck on to something made of snow (shared/snow/index.js BITS),
// as the real thing: a knobbly carrot, lumps of coal, a branch with fingers, a
// knitted scarf with its fringe... Each stands on the snow at the middle of
// its own foot, up along its y; what is under that is in the snow. What is
// the way up of a flat one (sunglasses) is its -z.
import * as THREE from '../../../../vendor/three.module.js';
import { BITS } from '../../../shared/snow/index.js';
import { hash3 } from '../build.js';
import { curve, made, Solids } from '../solids.js';
import { toWood } from '../trees.js';

const { PI, abs, cos, exp, max, min, sin, sqrt } = Math;
const TAU = PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * max(0, min(1, t)));

// The colours cloth, buttons and flags come in, and hats and buckets.
export const CLOTHS = [[190, 34, 40], [32, 76, 158], [38, 122, 74], [226, 160, 34], [122, 62, 152], [232, 112, 150]];
const HATS = [[26, 26, 30], [92, 74, 58], [96, 24, 36]];
const PAILS = [[196, 40, 36], [44, 104, 188], [236, 178, 40], [170, 178, 184]];

const COAL = made('stone', [38, 38, 42], { rough: 0.62 });
const BARK = made('oakbark', [128, 100, 78], { rough: 1 });
const CHROME = made('metal', [206, 212, 220], { rough: 0.7, metal: 1 });
const CREAM = [236, 228, 210];

// A twig off a branch: from, which way, how long and how thick, crooked.
function twig(g, from, way, long, thick, mat, seed) {
  const path = [];
  let [x, y, z] = from;
  let [a, b, c] = way;
  const n = 5;
  for (let i = 0; i <= n; i++) {
    path.push([x, y, z]);
    const k = 0.34;
    a += (hash3(seed, i, 1) - 0.5) * k;
    b += (hash3(seed, i, 2) - 0.45) * k;
    c += (hash3(seed, i, 3) - 0.5) * k;
    const l = sqrt(a * a + b * b + c * c);
    x += (a / l) * (long / n);
    y += (b / l) * (long / n);
    z += (c / l) * (long / n);
  }
  g.tube(path, path.map((_, i) => thick * (1 - 0.72 * (i / n))), mat, { sides: 6 });
  return path;
}

const DRAW = {
  carrot(g) {
    // (Its top cut off, and the thin end out.)
    const at = (t, a) => {
      const r = 0.047 * (1 - t) ** 0.52 * (1 + 0.045 * sin(t * 71 + sin(a * 2)) * (1 - t) + 0.05 * cos(a * 2 + t * 5) + 0.03 * sin(a * 3 - t * 11));
      return [max(0.0004, r) * min(1, t * 30 + 0.01), -0.07 + 0.36 * t];
    };
    g.skin(at, (t, a) => {
      const ring = max(0, sin(t * 71 + sin(a * 2) + 1.4)) ** 8;
      return mix(mix([232, 112, 22], [246, 146, 48], 0.5 + 0.5 * sin(t * 23 + a * 2)), [150, 70, 18], ring * 0.55);
    }, { layer: 'rind', rough: 0.62, sides: 18, rows: 40 });
  },
  coal(g) {
    const bump = (x, y, z) => 1 + 0.2 * (hash3(Math.round(x * 2.3), Math.round(y * 2.3), Math.round(z * 2.3)) - 0.5) + 0.1 * sin(x * 7 + z * 5) * cos(y * 6);
    g.ball(0, 0.006, 0, 0.044, COAL, { ry: 0.033, sides: 11, rows: 8, bump });
  },
  button(g, colour) {
    const c = CLOTHS[colour] ?? CLOTHS[0];
    const m = made('plain', c, { rough: 0.24 });
    g.lathe([[0, -0.012], [0.036, -0.012], [0.041, 0.002], [0.039, 0.011], [0.033, 0.013], [0.028, 0.0065], [0, 0.0055]], m, { sides: 26, hard: 0.2 });
    const dark = made('plain', c.map((v) => v * 0.22), { rough: 0.8 });
    const thread = made('cloth', [240, 236, 226], { rough: 1 });
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lathe([[0.0048, 0.0062], [0, 0.0063]].map(([r, y]) => [r, y]), dark, { sides: 8 }).place(x * 0.009, 0, z * 0.009).lathe([[0.0052, 0.0062], [0, 0.0064]], dark, { sides: 9 }).back();
    g.tube([[-0.009, 0.006, -0.009], [0, 0.0098, 0], [0.009, 0.006, 0.009]], 0.0022, thread, { sides: 5 });
    g.tube([[0.009, 0.006, -0.009], [0, 0.0106, 0], [-0.009, 0.006, 0.009]], 0.0022, thread, { sides: 5 });
  },
  stick(g) {
    const path = twig(g, [0, -0.2, 0], [0.06, 1, 0.03], 0.86, 0.021, BARK, 5);
    const from = (t) => {
      const k = t * 5;
      const i = min(4, Math.floor(k));
      return path[i].map((v, j) => v + (path[i + 1][j] - v) * (k - i));
    };
    twig(g, from(0.72), [0.75, 0.8, 0.12], 0.25, 0.0125, BARK, 11);
    twig(g, from(0.8), [-0.8, 0.75, -0.1], 0.22, 0.0115, BARK, 23);
    twig(g, from(0.52), [-0.45, 0.8, 0.5], 0.14, 0.008, BARK, 31);
    twig(g, from(0.93), [0.35, 0.95, -0.45], 0.14, 0.008, BARK, 47);
  },
  cone(g) {
    // Scale over scale, round and round, from the foot up.
    const n = 74;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const a = i * 2.399963;
      const r = 0.052 * sin(min(1, t * 0.86 + 0.16) * PI) ** 0.75;
      const y = 0.005 + 0.15 * t;
      const m = made('deadwood', mix([112, 72, 44], [158, 112, 74], hash3(i, 2, 3)), { rough: 0.95 });
      g.place(cos(a) * r * 0.62, y, sin(a) * r * 0.62, PI / 2 - a, { lean: 0.95 - 1.2 * t });
      g.ball(0, 0, 0.018, 0.0155, m, { ry: 0.0042, rz: 0.022, sides: 7, rows: 4 });
      g.ball(0, 0.001, 0.037, 0.0065, made('deadwood', [186, 148, 104], { rough: 1 }), { ry: 0.0048, rz: 0.0045, sides: 6, rows: 4 });
      g.back();
    }
    g.ball(0, 0.075, 0, 0.026, made('deadwood', [84, 54, 34], { rough: 1 }), { ry: 0.078, sides: 8, rows: 6 });
  },
  berry(g) {
    const red = (n) => made('plain', mix([188, 16, 22], [214, 40, 32], 0.5 + 0.5 * n[1]), { rough: 0.2 });
    g.ball(0, 0.014, 0, 0.026, red([0, 0, 0]), { sides: 16, rows: 10, mats: red });
    g.ball(0.002, 0.0395, 0.001, 0.0048, made('plain', [50, 26, 18], { rough: 0.9 }), { ry: 0.0022, sides: 7, rows: 4 });
  },
  stone(g) {
    const bump = (x, y, z) => 1 + 0.07 * sin(x * 3 + 1) * cos(z * 4) + 0.05 * sin(y * 5 + x * 2);
    g.ball(0, 0.012, 0, 0.058, made('stone', [158, 156, 152], { rough: 0.7 }), { ry: 0.034, rz: 0.046, sides: 16, rows: 10, bump });
  },
  twig(g) {
    const stem = twig(g, [0, -0.1, 0], [0.05, 1, 0.02], 0.52, 0.0085, BARK, 77);
    const side = [twig(g, stem[2], [0.75, 0.75, 0.1], 0.2, 0.0055, BARK, 81), twig(g, stem[3], [-0.8, 0.7, -0.1], 0.17, 0.005, BARK, 83)];
    for (const [k, path] of [stem, ...side].entries()) {
      const n = k ? 70 : 150;
      for (let i = 0; i < n; i++) {
        const t = (k ? 0.08 : 0.24) + (0.92 - (k ? 0.08 : 0.24)) * (i / n) + 0.06;
        const q = min(4.999, t * 5);
        const j = Math.floor(q);
        const p = path[j].map((v, d) => v + (path[j + 1][d] - v) * (q - j));
        const w = path[j + 1].map((v, d) => v - path[j][d]);
        const l = sqrt(w[0] ** 2 + w[1] ** 2 + w[2] ** 2);
        const a = i * 2.399963;
        const [u, v] = [[1, 0, 0], [0, 0, 1]];
        const o = u.map((_, d) => u[d] * cos(a) + v[d] * sin(a));
        const long = 0.062 * (0.8 + 0.4 * hash3(i, k, 4));
        const e = [0, 1, 2].map((d) => p[d] + (o[d] * 0.8 + (w[d] / l) * 0.62) * long);
        g.tube([p, e], [0.0021, 0.0007], made('plain', mix([34, 74, 44], [72, 112, 58], hash3(i, k, 9)), { rough: 0.55, flutter: 0.02 }), { sides: 3, cap: false });
      }
    }
  },
  scarf(g, colour) {
    const c = CLOTHS[colour] ?? CLOTHS[0];
    const band = (i, n) => (Math.floor((i / n) * 14) % 4 === 1 ? CREAM : c);
    const knit = (tint) => made('wool', tint, { rough: 1 });
    // Round the neck, twice over in places.
    const ring = (r, y, thick, wave, turn) => {
      const n = 60;
      const path = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU + turn;
        return [sin(a) * (r + 0.012 * sin(a * 3 + wave)), y + 0.018 * sin(a * 2 + wave) + 0.02 * cos(a), cos(a) * (r + 0.02 * exp(-((((a + 0.35) % TAU) / 0.5) ** 2)))];
      });
      g.tube(path, thick, knit(c), { sides: 10, closed: true, flat: 1.55, tints: path.map((_, i) => band(i, n)) });
    };
    ring(0.262, 0.012, 0.04, 0.4, 0);
    ring(0.284, -0.03, 0.036, 2.2, 0.5);
    // The knot, and its two ends down over the belly.
    g.ball(0.11, -0.02, 0.3, 0.052, knit(c), { ry: 0.055, rz: 0.042, sides: 12, rows: 8 });
    const end = (x, long, lean, turn) => {
      const n = 22;
      const at = (u, v) => {
        const y = -0.03 - long * v;
        const out = 0.315 + 0.16 * sin(min(1, v * long * 2.2) * 1.45) + 0.012 * sin(v * 9 + turn);
        const w = (u - 0.5) * 0.115;
        return [x + lean * v + w, y, out - w * w * 3 - 0.018 * abs(u - 0.5) + 0.008 * sin(u * 7 + v * 5)];
      };
      const thick = 0.013;
      for (let i = 0; i < n; i++) {
        const m = knit(Math.floor((i / n) * 9) % 4 === 2 ? CREAM : c);
        const strip = (off) => (u, v) => {
          const p = at(u, (i + v) / n);
          return [p[0], p[1], p[2] + off * (1 - (2 * u - 1) ** 6)];
        };
        g.sheet((u, v) => strip(thick)(u, 1 - v), 6, 1, m, { wide: 0.12, long: long / n });
        g.sheet((u, v) => strip(-0.002)(1 - u, 1 - v), 6, 1, m, { wide: 0.12, long: long / n });
      }
      for (let i = 0; i < 9; i++) {
        const p = at((i + 0.5) / 9, 1);
        const q = 0.045 + 0.02 * hash3(i, turn * 10, 3);
        g.tube([p, [p[0] + 0.004 * sin(i), p[1] - q * 0.5, p[2] + 0.006], [p[0] + 0.008 * sin(i * 3), p[1] - q, p[2] + 0.003]], [0.0062, 0.0058, 0.0035], knit(i % 3 === 1 ? CREAM : c), { sides: 5 });
      }
    };
    end(0.085, 0.42, 0.03, 0.4);
    end(0.165, 0.33, 0.07, 2.1);
  },
  tophat(g, colour) {
    const c = HATS[colour] ?? HATS[0];
    const felt = made('wool', c, { rough: 0.85 });
    const silk = made('cloth', [[168, 26, 34], [44, 40, 36], [214, 178, 92]][colour] ?? [168, 26, 34], { rough: 0.55 });
    const rim = Array.from({ length: 9 }, (_, i) => {
      const r = 0.168 + 0.105 * (i / 8);
      return [r, 0.008 + 0.022 * (i / 8) ** 2.4];
    });
    g.lathe([[0, -0.004], [0.166, -0.004], ...rim.map(([r, y]) => [r, y - 0.012]).slice(1), [0.279, 0.024], [0.276, 0.034], ...rim.slice(0, -1).reverse().map(([r, y]) => [r, y + 0.002]), [0.171, 0.03], [0.169, 0.07], [0.173, 0.2], [0.186, 0.315], [0.186, 0.328], [0.178, 0.336], [0.09, 0.332], [0, 0.33]], felt, { sides: 40, hard: 0.1 });
    g.lathe([[0.172, 0.016], [0.1765, 0.019], [0.1755, 0.066], [0.171, 0.069]], silk, { sides: 40, hard: 0.2 });
    g.ball(0.178, 0.044, 0, 0.012, silk, { ry: 0.027, rz: 0.03, sides: 9, rows: 6 });
  },
  woolly(g, colour) {
    const c = CLOTHS[colour] ?? CLOTHS[0];
    const wool = made('wool', c, { rough: 1 });
    const pale = made('wool', CREAM, { rough: 1 });
    const dome = Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * (PI / 2);
      return [0.236 * cos(a) ** 0.72 + 0.0004, 0.06 + 0.235 * sin(a) ** 1.1];
    });
    g.lathe(dome, wool, { sides: 96, ribs: 32, deep: 0.018, hard: 0.1, mats: dome.map((_, i) => (i > 2 && i < 6 ? pale : wool)) });
    // Its edge turned up.
    g.lathe([[0.225, -0.02], [0.247, -0.026], [0.258, -0.012], [0.259, 0.05], [0.25, 0.072], [0.232, 0.07]], wool, { sides: 96, ribs: 32, deep: 0.026, hard: 0.1 });
    const fluff = (x, y, z) => 0.86 + 0.32 * hash3(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9));
    g.ball(0, 0.345, 0, 0.082, pale, { sides: 26, rows: 18, bump: fluff });
  },
  pail(g, colour) {
    const c = PAILS[colour] ?? PAILS[0];
    const steel = colour === 3;
    const m = made(steel ? 'metal' : 'plain', c, { rough: steel ? 0.95 : 0.34, metal: steel ? 0.9 : 0 });
    const inside = made('plain', c.map((v) => v * 0.7), { rough: 0.5 });
    // (Upside down: its bottom up.)
    g.lathe([[0.246, 0.006], [0.258, 0], [0.266, 0.008], [0.262, 0.02], [0.25, 0.026], [0.24, 0.09], [0.236, 0.096], [0.234, 0.106], [0.231, 0.112], [0.19, 0.36], [0.186, 0.37], [0.178, 0.374], [0.172, 0.364], [0, 0.362]], m, { sides: 44, hard: 0.45 });
    g.lathe([[0.176, 0.35], [0.243, 0.004]].reverse().map(([r, y]) => [r - 0.004, y]).reverse(), inside, { sides: 30 });
    for (const s of [-1, 1]) g.ball(s * 0.256, 0.034, 0, 0.012, CHROME, { ry: 0.016, sides: 8, rows: 6 });
    const wire = curve([[-0.26, 0.034, 0], [-0.235, 0.0, 0.12], [-0.12, -0.035, 0.232], [0, -0.045, 0.262], [0.12, -0.035, 0.232], [0.235, 0.0, 0.12], [0.26, 0.034, 0]], 26);
    g.tube(wire, 0.0048, CHROME, { sides: 6 });
    g.tube(curve([[-0.062, -0.043, 0.252], [0, -0.046, 0.263], [0.062, -0.043, 0.252]], 6), 0.0125, made('wood', [210, 178, 130], { rough: 0.7 }), { sides: 9 });
  },
  mitten(g, colour) {
    const c = CLOTHS[colour] ?? CLOTHS[0];
    const wool = made('wool', c, { rough: 1 });
    const pale = made('wool', CREAM, { rough: 1 });
    g.lathe([[0.03, -0.04], [0.046, -0.04], [0.05, -0.03], [0.047, 0.03], [0.041, 0.04]], pale, { sides: 40, ribs: 16, deep: 0.04, hard: 0.1 });
    const at = (t, a) => {
      const r = 0.062 * (0.66 + 0.5 * sin(min(1, t * 1.02) * PI * 0.72 + 0.1)) * sqrt(max(0, 1 - max(0, (t - 0.72) / 0.28) ** 2.2));
      return [max(0.0005, r * (1 - 0.32 * abs(sin(a)) ** 1.6)), 0.032 + 0.165 * t];
    };
    g.skin(at, () => c, { layer: 'wool', rough: 1, sides: 24, rows: 16 });
    g.place(0.05, 0.075, 0, 0, { tip: -0.75 });
    g.ball(0, 0.03, 0, 0.024, wool, { ry: 0.05, rz: 0.02, sides: 12, rows: 9 });
    g.back();
  },
  glasses(g) {
    const frame = made('plain', [24, 24, 28], { rough: 0.22 });
    const lens = made('plain', [10, 13, 18], { rough: 0.05 });
    for (const s of [-1, 1]) {
      const rim = Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * TAU;
        const [x, z] = [cos(a), sin(a)];
        const q = 1 / (abs(x) ** 3 + abs(z) ** 3) ** (1 / 3);
        return [s * 0.088 + x * q * 0.066 * (1 - 0.1 * z), 0.03 + 0.012 * (1 - (x * q * 0.6) ** 2), z * q * 0.052 - s * x * q * 0.004];
      });
      g.tube(rim, 0.0075, frame, { sides: 8, closed: true });
      g.sheet((u, v) => {
        const [x, z] = [u * 2 - 1, v * 2 - 1];
        const k = sqrt(1 - (z * z) / 2);
        const m = sqrt(1 - (x * x) / 2);
        return [s * 0.088 + x * k * 0.069, 0.04 - 0.012 * (x * x + z * z) * 0.5, z * m * 0.055];
      }, 10, 10, lens, { both: false });
      g.sheet((u, v) => {
        const [x, z] = [1 - u * 2, v * 2 - 1];
        return [s * 0.088 + x * sqrt(1 - (z * z) / 2) * 0.069, 0.04 - 0.012 * (x * x + z * z) * 0.5, z * sqrt(1 - (x * x) / 2) * 0.055];
      }, 10, 10, lens);
      g.tube(curve([[s * 0.152, 0.03, -0.022], [s * 0.176, 0.02, -0.022], [s * 0.19, -0.05, -0.02], [s * 0.192, -0.15, -0.012]], 10), 0.0062, frame, { sides: 7 });
    }
    g.tube(curve([[-0.026, 0.038, -0.018], [0, 0.043, -0.025], [0.026, 0.038, -0.018]], 6), 0.0068, frame, { sides: 7 });
  },
  flag(g, colour) {
    const c = CLOTHS[colour] ?? CLOTHS[0];
    g.tube([[0, -0.18, 0], [0, 0.2, 0], [0, 0.6, 0], [0, 0.92, 0]], [0.0125, 0.0122, 0.0116, 0.011], made('wood', [214, 180, 132], { rough: 0.65 }), { sides: 9 });
    g.ball(0, 0.928, 0, 0.02, made('metal', [232, 188, 96], { rough: 0.5, metal: 1 }), { sides: 12, rows: 8 });
    // Three cornered, and blowing.
    const cloth = (tint, u) => made('cloth', tint, { rough: 0.95, sway: 0.05 * u, flutter: 0.5 * u });
    const at = (u, v) => [0.012 + 0.42 * u, 0.9 - 0.31 * (v + (0.5 - v) * u) + 0.012 * sin(u * 9), 0.028 * sin(u * 8) * u];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const m = cloth(c, (i + 0.5) / n);
      g.sheet((u, v) => at((i + u) / n, 1 - v), 1, 6, m, { both: true, wide: 0.05, long: 0.3 });
    }
  },
  lantern(g) {
    const tin = made('metal', [58, 62, 66], { rough: 1, metal: 0.8 });
    const flame = made('plain', [255, 176, 84], { rough: 0.5, glow: 0.62 });
    const pane = made('plain', [255, 206, 130], { rough: 0.1, glow: 0.1 });
    g.lathe([[0, -0.03], [0.078, -0.03], [0.082, -0.022], [0.082, 0.02], [0.07, 0.03], [0.056, 0.038], [0, 0.04]], tin, { sides: 24, hard: 0.5 });
    g.lathe([[0.052, 0.036], [0.062, 0.07], [0.06, 0.13], [0.046, 0.158], [0.03, 0.165]], pane, { sides: 24, hard: 0.1 });
    g.ball(0, 0.082, 0, 0.0135, flame, { ry: 0.032, sides: 10, rows: 8 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      g.tube([[cos(a) * 0.074, 0.02, sin(a) * 0.074], [cos(a) * 0.076, 0.09, sin(a) * 0.076], [cos(a) * 0.058, 0.172, sin(a) * 0.058]], 0.0042, tin, { sides: 6 });
    }
    g.lathe([[0.03, 0.16], [0.07, 0.166], [0.072, 0.176], [0.034, 0.206], [0.03, 0.224], [0.036, 0.232], [0, 0.236]], tin, { sides: 24, hard: 0.5 });
    g.tube(curve([[-0.034, 0.222, 0], [-0.05, 0.27, 0], [0, 0.312, 0], [0.05, 0.27, 0], [0.034, 0.222, 0]], 16), 0.004, tin, { sides: 6 });
  },
};

const shapes = new Map();
// The shape of one of them (shared by all alike).
export function bitShape(kind, colour = 0) {
  const { key, colours = 1 } = BITS[kind];
  const c = colour % colours;
  const name = `${key}|${c}`;
  let g = shapes.get(name);
  if (!g) {
    const s = new Solids();
    DRAW[key](s, c);
    g = toWood(s.wood);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    shapes.set(name, g);
  }
  return g;
}

const tmpM = new THREE.Matrix4();
const tmpP = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();

// Those no snow lies on: they would be all white with it.
const CLEAN = new Set(['carrot', 'coal', 'button', 'berry', 'stone', 'cone', 'glasses', 'mitten']);

// All those stuck on now, one kind and colour to a mesh.
export class Bits {
  // materials: { snowy, clean }, matter.js's, for snow to lie on or not;
  // lift(x, y, z): how much higher the ground is drawn there than it is, for
  // those stuck in it.
  constructor(snow, materials, far, lift) {
    this.snow = snow;
    this.materials = materials;
    this.far = far;
    this.lift = lift;
    this.group = new THREE.Group();
    this.group.name = 'stuck on snow';
    this.sets = new Map();
    this.had = -1;
    // Where the flames of the lanterns are: [x, y, z].
    this.lanterns = [];
  }

  // Returns whether there was anything to change.
  update() {
    if (this.had === this.snow.stuck) return false;
    this.had = this.snow.stuck;
    const by = new Map();
    this.lanterns = [];
    for (const b of this.snow.bits.values()) {
      const { key, colours = 1 } = BITS[b.kind];
      const name = `${b.kind}|${b.colour % colours}`;
      if (!by.has(name)) by.set(name, []);
      by.get(name).push(b);
      if (key === 'lantern') this.lanterns.push(new THREE.Vector3(0, 0.08, 0).applyMatrix4(this.placed(b)).toArray());
    }
    for (const [name, list] of by) {
      let set = this.sets.get(name);
      if (!set || set.instanceMatrix.count < list.length) {
        this.drop(name);
        const [kind, colour] = name.split('|').map(Number);
        set = new THREE.InstancedMesh(bitShape(kind, colour), this.materials[CLEAN.has(BITS[kind].key) ? 'clean' : 'snowy'], Math.ceil(list.length * 1.5) + 3);
        set.name = `bit ${BITS[kind].key}`;
        set.castShadow = set.receiveShadow = true;
        set.frustumCulled = false;
        this.sets.set(name, set);
        this.group.add(set);
      }
      list.forEach((b, i) => set.setMatrixAt(i, this.placed(b)));
      set.count = list.length;
      set.instanceMatrix.needsUpdate = true;
    }
    for (const name of [...this.sets.keys()]) if (!by.has(name)) this.drop(name);
    return true;
  }

  // Where one of them goes.
  placed(b) {
    const up = b.ground ? (this.lift(b.x, b.y, b.z) ?? 0) : 0;
    return tmpM.compose(tmpP.set(b.x, b.y + up, b.z), tmpQ.set(...b.q), tmpS.setScalar(b.size));
  }

  drop(name) {
    const set = this.sets.get(name);
    if (!set) return;
    this.group.remove(set);
    set.dispose();
    this.sets.delete(name);
  }

  dispose() {
    for (const name of [...this.sets.keys()]) this.drop(name);
    this.group.removeFromParent();
  }
}
