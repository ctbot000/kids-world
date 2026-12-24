// What the people of a Real Island wear on their heads, made the way the real
// things are: a cap of six panels with a stitched peak, a beanie in rib, a hat
// of plaited straw, gold and jewels, satin, felt and fur. Each is fitted to
// the head it goes on, hair and all.
import * as THREE from '../../../vendor/three.module.js';
import { geo } from '../toon.js';
import { stuff } from './body.js';
import { outOf } from './cloth.js';
import { band, joined, picture, sheet } from './forms.js';
import { coated, tube, worn } from './pelt.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const ss = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const M = () => new THREE.Matrix4();
const V3 = (p) => new THREE.Vector3(...p);
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const rand = (seed) => () => {
  seed = (seed * 16807 + 11) % 2147483647;
  return seed / 2147483647;
};
// Something put at p, looking along n (its own z), turned by spin, k its size.
const facing = (p, n, spin = 0, k = 1) =>
  M()
    .compose(V3(p), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(n).normalize()), new THREE.Vector3(k, k, k))
    .multiply(M().makeRotationZ(spin));
export const hexMix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

// ---------------------------------------------------------------- the head

// How far a head goes out every way from a place in it, hair and all: clay,
// the sculpture (without its ears and nose), pad how thick its hair is. az:
// round it from the front to the right (+x); el: up from level.
const COLS = 40;
const ROWS = 16;
const LOW = -0.5;
export class Fit {
  constructor(key, clay, pad, c = [0, 0.03, -0.01]) {
    this.key = `${key}|${pad}`;
    this.c = c;
    this.pad = pad;
    this.far = new Float32Array((COLS + 1) * (ROWS + 1));
    for (let j = 0; j <= ROWS; j++) {
      const el = LOW + ((PI / 2 - LOW) * j) / ROWS;
      for (let i = 0; i <= COLS; i++) {
        const az = (i / COLS) * TAU;
        const d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)];
        const { p } = outOf(clay, c, d);
        this.far[j * (COLS + 1) + i] = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + pad;
      }
    }
  }

  r(az, el) {
    const x = (((az / TAU) % 1) + 1) % 1 * COLS;
    const y = clamp((el - LOW) / (PI / 2 - LOW)) * ROWS;
    const [i, j] = [min(COLS - 1, Math.floor(x)), min(ROWS - 1, Math.floor(y))];
    const [s, t] = [x - i, y - j];
    const f = this.far;
    const o = j * (COLS + 1) + i;
    return (f[o] * (1 - s) + f[o + 1] * s) * (1 - t) + (f[o + COLS + 1] * (1 - s) + f[o + COLS + 2] * s) * t;
  }

  // The place that way, out from the hair by out.
  at(az, el, out = 0) {
    const r = this.r(az, el) + out;
    return [this.c[0] + sin(az) * cos(el) * r, this.c[1] + sin(el) * r, this.c[2] + cos(az) * cos(el) * r];
  }

  // How far up it is that way at the height y.
  level(az, y) {
    let [a, b] = [LOW, PI / 2];
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      if (this.c[1] + sin(m) * this.r(az, m) < y) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }
}

// ---------------------------------------------------------------- hats

const satin = (hex) => stuff(hex, 'satin');
const mix3 = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const rgb = (hex) => new THREE.Color(hex).toArray();
const round = (r, n) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r]);
// A flat strip's section, w wide and t thick, its edges rounded.
const strap = (w, t) => [[-w, -t], [-w * 1.04, 0], [-w, t], [-w * 0.5, t * 1.2], [w * 0.5, t * 1.2], [w, t], [w * 1.04, 0], [w, -t]];

// Fluff on a shape: a band of fur, a pompom. way: how its hair lies.
const FLUFF = { cell: 0.016, stretch: 3.4, locks: 0.35, rough: 0.9, fine: 0.7 };
function fluff(key, shape, colours, long, { lie = 0.35, droop = 0.25, fur = FLUFF, swirl = 0.9 } = {}) {
  return coated(key, shape(), {
    palette: colours,
    dither: 0.5,
    fur,
    lie,
    droop,
    swirl,
    way: (v) => [v.nx * 0.2, v.ny * 0.2 - 0.05, v.nz * 0.2],
    long: () => long,
    colour: (v, set) => {
      set(1, ss(0.35, 0.65, v.noise(26)) * 0.8);
      set(2, ss(0.6, 0.8, v.noise(34, 5)) * 0.7);
      set(3, ss(0.62, 0.85, v.noise(40, 9)) * 0.6);
    },
  });
}
const WHITE = ['#efeae0', '#fbf8f1', '#dcd5c8', '#f5f1e9'];
const ball = (r) => () => geo(`life-ball|${r}`, () => new THREE.SphereGeometry(r, 24, 16));

// A cap: six panels sewn together under a button, and a stitched peak.
function cap(F, hex) {
  const rim = (a) => 0.112 + 0.055 * cos(a) - 0.012 * cos(2 * a);
  const g = geo(`hat-cap|${F.key}`, () => {
    const list = [];
    const els = new Map();
    const low = (a) => {
      const k = Math.round(a * 1e4);
      if (!els.has(k)) els.set(k, F.level(a, rim(a)));
      return els.get(k);
    };
    // How far off the nearest seam is.
    const seam = (a) => abs((((a / (TAU / 6)) % 1) + 1.5) % 1 - 0.5) * (TAU / 6);
    const dome = (a, v) => {
      const e = low(a);
      const near = seam(a) * cos(min(1.4, e + (PI / 2 - e) * v)) * 0.3;
      // (Its front stands up by itself, a little.)
      const puff = 0.012 + 0.03 * sin(PI * min(1, v * 1.05)) * (0.6 + 0.4 * cos(a)) - 0.0045 * Math.exp(-((near / 0.007) ** 2)) + 0.0025 * Math.exp(-(((near - 0.016) / 0.006) ** 2));
      return F.at(a, e + (PI / 2 - e) * v, puff);
    };
    list.push([
      sheet(96, 18, (u, v) => dome(u * TAU, v), {
        th: 0.008,
        round: true,
        tint: (u, v, back) => {
          if (back) return 0.55;
          const e = low(u * TAU);
          const near = seam(u * TAU) * cos(min(1.4, e + (PI / 2 - e) * v)) * 0.3;
          return 1 - 0.32 * Math.exp(-((near / 0.0045) ** 2)) - 0.1 * ss(0.12, 0, v);
        },
      }),
    ]);
    // Its peak, bent down at both sides, with rows of stitches round it.
    const half = 1.06;
    list.push([
      sheet(40, 26, (u, v) => {
        const a = (u * 2 - 1) * half;
        const b = dome(a, 0);
        const long = 0.255 * max(0, cos((a / half) * (PI / 2))) ** 0.62;
        const x = b[0] * (1 + 0.03 * v);
        return [x, b[1] + 0.004 - 0.038 * v - 0.052 * v * v - 0.95 * x * x * (0.25 + 0.75 * v), b[2] - 0.006 + long * v];
      }, {
        th: 0.015,
        tint: (u, v, back) => (back ? 0.62 : 1) * (1 - 0.24 * max(...[0.2, 0.36, 0.52, 0.68, 0.84].map((q) => ss(0.024, 0.006, abs(v - q))))),
      }),
    ]);
    const top = F.at(0, PI / 2, 0.014);
    list.push([geo('hat-button', () => new THREE.SphereGeometry(1, 16, 10)), M().compose(V3(top), new THREE.Quaternion(), new THREE.Vector3(0.026, 0.014, 0.026)), 0.95]);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      const p = dome(a, 0.6);
      const n = add(p, F.c, -1);
      list.push([geo('hat-eyelet', () => new THREE.TorusGeometry(0.0085, 0.0034, 6, 14)), facing(add(p, n, 0.012), n), 0.72]);
      list.push([geo('hat-hole', () => new THREE.CircleGeometry(0.007, 10)), facing(add(p, n, 0.013), n), 0.1]);
    }
    // The band inside, over the brow.
    list.push([band(Array.from({ length: 72 }, (_, i) => {
      const a = (i / 72) * TAU;
      return { p: add(dome(a, 0), [0, 0.012, 0], 1), n: [sin(a), 0, cos(a)] };
    }), strap(0.014, 0.003), { closed: true }), null, 0.7]);
    return joined(list);
  });
  return [[g, stuff(hex, 'twill')]];
}

// A beanie in rib, turned up round its edge, with a pompom of wool.
function beanie(F, hex) {
  const rim = (a) => 0.1 + 0.035 * cos(a);
  const ribs = 34;
  const rib = (a) => abs(cos((a * ribs) / 2)) ** 0.7;
  const g = geo(`hat-beanie|${F.key}`, () => {
    const low = (a) => F.level(a, rim(a));
    const top = (a, v) => {
      const e = low(a) + 0.08;
      const el = e + (PI / 2 - e) * v;
      // Loose at the back, and gathered at the top.
      const slack = 0.016 + 0.05 * sin(PI * v ** 1.3) * (1 - 0.35 * cos(a)) + 0.045 * v * v;
      return F.at(a, el, slack + 0.011 * rib(a) * (1 - ss(0.75, 1, v)) - 0.012 * ss(0.88, 1, v));
    };
    const cuff = (a, v) => {
      const e = low(a) - 0.02;
      return F.at(a, e + 0.36 * v, 0.02 + 0.03 * sin(PI * clamp(v * 1.1 - 0.05)) ** 0.5 + 0.0125 * rib(a));
    };
    const shade = (a, k) => 1 - k * (1 - rib(a)) ** 1.5;
    return joined([
      [sheet(ribs * 7, 16, (u, v) => top(u * TAU, v), { round: true, tint: (u, v) => shade(u * TAU, 0.55 * (1 - ss(0.8, 1, v))) * (0.72 + 0.28 * ss(0.05, 0.28, v)) })],
      [sheet(ribs * 7, 9, (u, v) => cuff(u * TAU, v), { round: true, th: 0.01, tint: (u) => shade(u * TAU, 0.6) })],
    ]);
  });
  const wool = [hexMix(hex, '#ffffff', 0.55), hexMix(hex, '#ffffff', 0.75), hexMix(hex, '#ffffff', 0.35), '#f3eee4'];
  const p = fluff(`pompom|${hex}`, ball(0.052), wool, 0.05, { droop: 0.12, fur: { ...FLUFF, cell: 0.02, locks: 0.5 } });
  const pom = worn(p, 0.36);
  pom.position.set(...F.at(0, PI / 2, 0.1));
  return [[g, stuff(hex, 'knit')], pom];
}

// Plaited straw, round and round, with a ribbon about its crown.
function straw(F) {
  const tilt = (a) => 0.105 + 0.03 * cos(a);
  const rows = 15;
  const plait = (a, r) => 0.0032 * abs(sin(r * PI)) ** 0.8 + 0.0012 * sin(a * 88 + Math.floor(r) * PI);
  const g = geo(`hat-straw|${F.key}`, () => {
    const low = (a) => F.level(a, tilt(a));
    const wall = (a, v, out = 0) => {
      const e = low(a);
      // Up its sides, over its edge and in to a top with a dent in it.
      const el = e + (PI / 2 - e) * v;
      const lift = 0.015 + 0.055 * sin(PI * v ** 0.9) - 0.035 * ss(0.72, 1, v);
      return F.at(a, el, lift + out);
    };
    const tone = (a, r, back) => (back ? 0.72 : 1) * (0.72 + 0.28 * abs(sin(r * PI)) ** 0.6) * (0.92 + 0.08 * sin(a * 88 + Math.floor(r) * PI)) * (0.94 + 0.06 * sin(Math.floor(r) * 2.7 + 1));
    const list = [[sheet(132, 60, (u, v) => wall(u * TAU, v, plait(u * TAU, v * 12)), { round: true, tint: (u, v) => tone(u * TAU, v * 12) })]];
    list.push([
      sheet(132, rows * 5, (u, v) => {
        const a = u * TAU;
        const b = wall(a, 0);
        const out = 0.235 * (1 + 0.06 * cos(2 * a)) * v;
        const wave = 0.02 * sin(a * 2 + 0.7) * v * v + 0.012 * sin(a * 5 + 2) * v * v;
        const k = plait(a, v * rows);
        return [b[0] + sin(a) * out, b[1] - 0.012 - 0.07 * v * v + 0.03 * ss(0.8, 1, v) + wave + k, b[2] + cos(a) * out];
      }, { round: true, th: 0.007, tint: (u, v, back) => tone(u * TAU, v * rows, back) }),
      null,
      1,
    ]);
    return joined(list);
  });
  const ribbon = geo(`hat-ribbon|${F.key}`, () => {
    const at = (a, y) => {
      const e = F.level(a, tilt(a) + y);
      return F.at(a, e, 0.028 + 0.02 * ss(0, 0.1, y));
    };
    const list = [[sheet(80, 5, (u, v) => at(u * TAU, 0.004 + 0.075 * v), { round: true, th: 0.004, tint: (u, v) => 0.86 + 0.14 * sin(PI * v) })]];
    // A flat bow at the side, and its two ends.
    const a = 1.75;
    const p = add(at(a, 0.042), [sin(a), 0, cos(a)], 0.008);
    const m = facing(p, [sin(a), 0.12, cos(a)]);
    for (const s of [-1, 1]) {
      list.push([sheet(12, 4, (u, v) => {
        const t = u * PI;
        return [s * (0.012 + 0.085 * sin(t * 0.5)), (v - 0.5) * (0.04 + 0.03 * sin(t)) * s, 0.013 * sin(t) + 0.004];
      }, { th: 0.004 }), m]);
      list.push([sheet(8, 4, (u, v) => [s * (0.01 + u * 0.075), -u * 0.055 - (v - 0.5) * 0.05 * s - (u > 0.98 ? 0.012 * sin(v * PI) : 0), 0.004 + 0.006 * sin(u * 5)].map((q) => q), { th: 0.004 }), m, 0.88]);
    }
    list.push([geo('hat-knot', () => new THREE.SphereGeometry(1, 14, 10)), m.clone().multiply(M().makeScale(0.02, 0.034, 0.014)), 0.95]);
    return joined(list);
  });
  return [[g, stuff('#ecd9ac', 'straw')], [ribbon, satin('#a83c52')]];
}

// A party hat rolled from printed card, a fringe of tinsel round it, a tuft
// on its point, and elastic under the chin.
function party(F, hex) {
  const map = picture(`party|${hex}`, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, w, h);
    const r = rand(41);
    // Stripes going up slantwise, and confetti on them.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? hexMix(hex, '#ffffff', 0.82) : hexMix(hex, '#ffffff', 0.12);
      ctx.beginPath();
      const x = (i / 10) * w;
      ctx.moveTo(x, h);
      ctx.lineTo(x + w / 10, h);
      ctx.lineTo(x + w / 10 + w * 0.12, 0);
      ctx.lineTo(x + w * 0.12, 0);
      ctx.fill();
    }
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = ['#e9b93a', '#2f86c9', '#d8434e', '#3fa66a', '#ffffff'][i % 5];
      ctx.save();
      ctx.translate(r() * w, r() * h);
      ctx.rotate(r() * TAU);
      ctx.fillRect(-4, -1.6, 8, 3.2);
      ctx.restore();
    }
  }, { repeat: true });
  // Where it sits, up on the hair a little to one side.
  const c = F.at(0.5, 1.32, -0.03 - F.pad * 0.35);
  const up = V3([0.13, 1, 0.02]).normalize();
  const m = M().compose(V3(c), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up), new THREE.Vector3(1, 1, 1));
  const [R, H] = [0.155, 0.4];
  const card = geo('hat-party', () => sheet(48, 8, (u, v) => {
    // (One edge of it laps over the other.)
    const r = R * (1 - v) + 0.004 * v + 0.004 * u;
    return [sin(u * TAU) * r, v * H, cos(u * TAU) * r];
  }, { th: 0.003, uv: (u, v) => [u, v], tint: (u, v, back) => (back ? 0.8 : 1) }));
  const print = stuff('#ffffff', 'card', { map, painted: true });
  const out = [[card, print, m]];
  const gold = ['#c9a03a', '#f2d57a', '#8f6a1e', '#fff1b8'];
  const fringe = worn(fluff('party-fringe', () => geo('party-ring', () => new THREE.TorusGeometry(R + 0.002, 0.008, 6, 48).rotateX(PI / 2)), gold, 0.03, { droop: 0.5, fur: { ...FLUFF, rough: 0.35 } }), 0.36);
  fringe.applyMatrix4(m);
  const tuft = worn(fluff('party-tuft', ball(0.018), gold, 0.05, { droop: 0, fur: { ...FLUFF, rough: 0.35 } }), 0.36);
  tuft.applyMatrix4(m.clone().multiply(M().makeTranslation(0, H, 0)));
  out.push(fringe, tuft);
  return out;
}

// Gold round the head, beaded, with a pearl on every point and stones let in.
function crown(F) {
  const n = 8;
  const y0 = (a) => 0.168 + 0.02 * cos(a);
  const peak = (a) => {
    const t = abs((((a / (TAU / n)) % 1) + 1.5) % 1 - 0.5) * 2;
    return max(0, 1 - t * 1.25) ** 1.5 + 0.2 * Math.exp(-(((t - 1) / 0.28) ** 2));
  };
  const spot = (a, h, out = 0) => {
    const p = F.at(a, F.level(a, y0(a)), 0.014 + out);
    return [p[0] * (1 + h * 0.2), y0(a) + h, F.c[2] + (p[2] - F.c[2]) * (1 + h * 0.2)];
  };
  const gold = geo(`hat-crown|${F.key}`, () => {
    const list = [
      [sheet(192, 12, (u, v) => {
        const a = u * TAU;
        const h = (0.062 + 0.125 * peak(a)) * v;
        return spot(a, h, 0.0035 * sin(clamp(h / 0.062) * PI) ** 2);
      }, { round: true, th: 0.011, tint: (u, v) => 1 - 0.25 * ss(0.03, 0, abs(v * (0.062 + 0.125 * peak(u * TAU)) - 0.062)) })],
    ];
    const bead = geo('crown-bead', () => new THREE.SphereGeometry(1, 8, 6));
    for (const h of [0.004, 0.058]) {
      for (let i = 0; i < 84; i++) {
        const p = spot((i / 84) * TAU, h, 0.006);
        list.push([bead, M().makeScale(0.0072, 0.0072, 0.0072).setPosition(...p)]);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const p = spot(a, 0.031, 0.006);
      list.push([geo('crown-bezel', () => new THREE.TorusGeometry(0.021, 0.0045, 8, 22)), facing(p, [sin(a), 0, cos(a)]).multiply(M().makeScale(i % 2 ? 0.8 : 1.1, i % 2 ? 0.8 : 0.95, 1))]);
      // (Curled gold beside each point.)
      for (const s of [-1, 1]) {
        const q = spot(a + s * 0.17, 0.088, 0.002);
        list.push([geo('crown-curl', () => new THREE.TorusGeometry(0.012, 0.004, 6, 14, 5)), facing(q, [sin(a), 0, cos(a)], s > 0 ? 0.6 : 2.2)]);
      }
    }
    return joined(list);
  });
  const out = [[gold, stuff('#e2b35a', 'gilt')]];
  const pearls = geo(`crown-pearls|${F.key}`, () => joined(Array.from({ length: n }, (_, i) => [geo('crown-pearl', () => new THREE.SphereGeometry(0.0165, 14, 10)), M().makeTranslation(...spot((i / n) * TAU, 0.2))])));
  out.push([pearls, stuff('#efe6da', 'pearl')]);
  ['#8e0f22', '#123c8c', '#0d6b45'].forEach((hex, k) => {
    const cut = geo(`crown-gems|${F.key}|${k}`, () => {
      // (A round stone with its flat faces cut, each its own way out.)
      const gem = geo('crown-gem', () => new THREE.IcosahedronGeometry(0.02, 1));
      const g = joined([0, 1, 2, 3, 4, 5, 6, 7].filter((i) => [0, 1, 2, 1, 0, 1, 2, 1][i] === k).map((i) => {
        const a = (i / n) * TAU;
        return [gem, facing(spot(a, 0.031, 0.007), [sin(a), 0, cos(a)]).multiply(M().makeScale(i % 2 ? 0.8 : 1.12, i % 2 ? 0.8 : 0.95, 0.6))];
      }));
      return g;
    });
    out.push([cut, stuff(hex, 'gem', { glow: 0.12 })]);
  });
  return out;
}

// A flower of the island's own, a hibiscus, tucked in over the ear.
export function hibiscus(size = 1) {
  const petals = geo('hibiscus', () => {
    const list = [];
    for (let i = 0; i < 5; i++) {
      const petal = sheet(14, 14, (u, v) => {
        const s = u * 2 - 1;
        const wide = 0.115 * sin(PI * clamp(0.1 + v * 0.66)) ** 1.1;
        const ruffle = 0.013 * sin(s * 8 + i * 2 + v * 5) * ss(0.35, 1, v);
        const x = s * wide * (1 - 0.1 * v);
        const y = 0.012 + 0.165 * v * (1 - 0.1 * s * s);
        return [x, y, 0.012 + 0.075 * sin(v * 1.7) - 0.055 * v * v + ruffle + 0.012 * s * (1 - v * 0.4) - 0.25 * x * x];
      }, {
        tint: (u, v) => {
          const s = u * 2 - 1;
          const vein = 0.1 * abs(sin(s * 17 + v * 2)) ** 6;
          return mix3(rgb('#6d0f2c'), rgb('#dc5f7d'), ss(0.1, 0.42, v) * (1 - vein)).map((q) => q * (0.86 + 0.14 * v));
        },
      });
      list.push([petal, M().makeRotationZ((i / 5) * TAU)]);
    }
    return joined(list);
  });
  const middle = geo('hibiscus-middle', () => {
    const list = [[tube((t) => [0.012 * t * t, 0.018 * t * t, 0.13 * t], 0.0065, 0.004, 8, 7), null, rgb('#e9c9a0')]];
    const r = rand(5);
    const seed = geo('hibiscus-seed', () => new THREE.SphereGeometry(0.0052, 6, 5));
    for (let i = 0; i < 34; i++) {
      const t = 0.45 + 0.5 * r();
      const a = r() * TAU;
      list.push([seed, M().makeTranslation(0.012 * t * t + cos(a) * 0.014, 0.018 * t * t + sin(a) * 0.014, 0.13 * t), rgb('#e0a92e')]);
    }
    for (let i = 0; i < 5; i++) list.push([seed, M().makeTranslation(0.012 + cos(i * 1.257) * 0.009, 0.018 + sin(i * 1.257) * 0.009, 0.137), rgb('#a3182f')]);
    return joined(list);
  });
  const leaves = geo('hibiscus-leaves', () => joined([-0.9, 2.5].map((a, i) => [leafShape(0.15 - i * 0.03, 0.05), M().makeRotationZ(a).multiply(M().makeTranslation(0, 0.05, -0.006))])));
  const g = new THREE.Group();
  g.add(...[[petals, thin(stuff('#ffffff', 'petal'))], [middle, stuff('#ffffff', 'petal')], [leaves, thin(stuff('#4c7a34', 'weed'))]].map(([a, b]) => new THREE.Mesh(a, b)));
  g.scale.setScalar(size);
  return g;
}
// (Light comes through it.)
const thin = (m) => {
  if (!m.defines?.LIFE_THIN) {
    m.defines = { ...m.defines, LIFE_THIN: '' };
    m.side = THREE.DoubleSide;
    m.needsUpdate = true;
  }
  return m;
};
// A leaf, pointed, its veins pressed in.
function leafShape(long, wide) {
  return sheet(10, 14, (u, v) => {
    const s = u * 2 - 1;
    const w = wide * sin(PI * clamp(0.04 + v * 0.96) ** 0.75);
    return [s * w, v * long, 0.02 * sin(v * 2.4) + 0.3 * abs(s) * w * 0.5 + 0.002 * sin(v * 40 - abs(s) * 9)];
  }, { th: 0.002, tint: (u, v) => 0.82 + 0.18 * abs(sin(v * 20 - abs(u * 2 - 1) * 4.5)) + 0.25 * ss(0.06, 0, abs(u * 2 - 1)) });
}

// A bow of satin ribbon: two loops, two ends and the knot that holds them.
export function satinBow(hex, size = 1) {
  const g = geo('satin-bow', () => {
    const list = [];
    for (const s of [-1, 1]) {
      // A loop: out, round and back, as wide as the ribbon, pinched at the knot.
      for (const [long, wide, lean, tone] of [[0.17, 0.1, 0.16, 1], [0.135, 0.082, -0.3, 0.92]]) {
        const loop = sheet(26, 8, (u, v) => {
          const t = u * TAU;
          const out = 0.5 - 0.5 * cos(t);
          const w = wide * (0.28 + 0.72 * ss(0, 0.75, out)) * (v - 0.5);
          const pleat = 0.006 * sin(v * 15) * (1 - ss(0.1, 0.7, out));
          return [s * (0.012 + long * out), w + 0.012 * sin(t), 0.034 * sin(t) * (0.5 + 0.5 * out) + pleat + 0.01];
        }, { th: 0.003, tint: (u, v) => tone * (0.72 + 0.28 * ss(0, 0.5, 0.5 - 0.5 * cos(u * TAU))) * (0.94 + 0.06 * sin(v * 15)) });
        list.push([loop, M().makeRotationZ(s * lean)]);
      }
      list.push([
        sheet(18, 6, (u, v) => {
          const w = (0.03 + 0.045 * ss(0, 0.6, u)) * (v - 0.5) * 2;
          // (Its end cut to a swallow's tail.)
          const y = -0.02 - 0.19 * u + (u > 0.94 ? 0.035 * (1 - abs(v - 0.5) * 2) : 0);
          return [s * (0.02 + 0.075 * u) + w * 0.9, y + w * 0.25 * s, 0.006 + 0.018 * sin(u * 6) * u];
        }, { th: 0.003, tint: (u) => 0.75 + 0.25 * ss(0, 0.35, u) }),
        null,
        0.94,
      ]);
    }
    list.push([sheet(20, 10, (u, v) => {
      const a = u * TAU;
      const y = v * 2 - 1;
      const r = 0.026 * Math.sqrt(max(0, 1 - y * y * 0.72));
      return [sin(a) * r * (1 + 0.05 * sin(y * 9)), y * 0.036, 0.012 + cos(a) * r * 0.9];
    }, { round: true, tint: (u, v) => 0.85 + 0.15 * abs(sin(v * 9)) })]);
    return joined(list);
  });
  const m = new THREE.Mesh(g, satin(hex));
  m.scale.setScalar(size);
  return m;
}

// A seedling come up out of the hair: a stalk, two leaves and a bud.
function sprout(F) {
  const base = F.at(0, PI / 2, -0.02);
  const way = (t) => [base[0] + 0.02 * sin(t * 2.2), base[1] + 0.17 * t, base[2] + 0.012 * t];
  const stalk = geo(`hat-stalk|${F.key}`, () => joined([[tube(way, 0.0085, 0.006, 10, 8)], [geo('hat-bud', () => new THREE.SphereGeometry(1, 10, 8)), M().compose(V3(way(1.05)), new THREE.Quaternion(), new THREE.Vector3(0.009, 0.017, 0.009)), [0.95, 1.1, 0.7]]]));
  const leaves = geo(`hat-leaves|${F.key}`, () => joined([[1.2, 0.17], [-1.05, 0.15]].map(([a, long], i) => [
    leafShape(long, 0.052),
    M().makeTranslation(...way(1)).multiply(M().makeRotationZ(-a)).multiply(M().makeRotationY(i ? 0.5 : -0.5)),
  ])));
  return [[stalk, stuff('#7fa34f', 'weed')], [leaves, thin(stuff('#5d9440', 'weed'))]];
}

// Headphones: a padded band over the head, and a cushioned cup on each ear.
function headphones(F, hex, ear) {
  const out = 0.014 + F.pad * 0.8;
  const over = (t) => {
    // t: how far round from one ear (-1) to the other (1).
    const a = t * 1.42;
    const side = a < 0 ? -PI / 2 : PI / 2;
    return F.at(side, PI / 2 - abs(a), out + 0.02 * ss(0.9, 1.4, abs(a)));
  };
  const at = Array.from({ length: 49 }, (_, i) => over((i / 48) * 2 - 1));
  const line = (inset) => at.map((p, i) => {
    const a = at[max(0, i - 1)];
    const b = at[min(48, i + 1)];
    const n = V3([-(b[1] - a[1]), b[0] - a[0], 0]).normalize();
    return { p: [p[0] + n.x * inset, p[1] + n.y * inset, ear[2]], n: [n.x, n.y, 0] };
  });
  const cup = (s) => {
    const x = F.at((s * PI) / 2, F.level((s * PI) / 2, ear[1]), 0)[0];
    return M().makeTranslation(x + s * 0.012, ear[1], ear[2]).multiply(M().makeRotationY((s * PI) / 2)).multiply(M().makeRotationX(0.06));
  };
  const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(PI / 2);
  const shell = geo(`phones-shell|${F.key}`, () => joined([
    [band(line(0.012).map((q, i) => ({ ...q, wide: 1 - 0.35 * ss(16, 24, abs(i - 24)) })), strap(0.034, 0.007), { across: [0, 0, 1] })],
    ...[-1, 1].flatMap((s) => [
      [lathe([[0.098, 0.034], [0.104, 0.046], [0.1, 0.064], [0.086, 0.076], [0.066, 0.08], [0.062, 0.076], [0, 0.076]]), cup(s).multiply(M().makeScale(0.86, 1.1, 1))],
      // The arm that holds it.
      [band([0.42, 0.28, 0.14, 0.02].map((h) => ({ p: [0, h * 0.42 + 0.0, 0.058 + 0.02 * ss(0.42, 0.1, h) - 0.06 * h], n: [0, 0, 1] })), strap(0.016, 0.006)), cup(s)],
    ]),
  ]));
  const soft = geo(`phones-pads|${F.key}`, () => joined([
    [band(line(-0.004).slice(9, 40), strap(0.03, 0.012), { across: [0, 0, 1], tint: (u) => 0.8 + 0.2 * abs(sin(u * PI * 9)) })],
    ...[-1, 1].flatMap((s) => [
      [new THREE.TorusGeometry(0.07, 0.03, 12, 36), cup(s).multiply(M().makeScale(0.88, 1.12, 1))],
      [new THREE.CircleGeometry(0.06, 20), cup(s).multiply(M().makeTranslation(0, 0, 0.012)), 0.4],
    ]),
  ]));
  const steel = geo(`phones-steel|${F.key}`, () => joined([-1, 1].flatMap((s) => [
    [new THREE.TorusGeometry(0.101, 0.0042, 8, 40), cup(s).multiply(M().makeTranslation(0, 0, 0.054)).multiply(M().makeScale(0.86, 1.1, 1))],
    [new THREE.TorusGeometry(0.064, 0.003, 8, 32), cup(s).multiply(M().makeTranslation(0, 0, 0.079)).multiply(M().makeScale(0.86, 1.1, 1))],
  ])));
  return [[shell, stuff(hex, 'plastic', { roughness: 0.5 })], [soft, stuff('#26242a', 'leather')], [steel, stuff('#c9ccd2', 'steel')]];
}

// Santa's: red plush flopping over, thick white fur round it and on its end.
function santa(F, hex = '#a81722') {
  const rim = (a) => 0.118 + 0.035 * cos(a);
  const edge = (a, out) => F.at(a, F.level(a, rim(a)), out);
  const path = [[0, 0.13, -0.01], [0, 0.24, -0.02], [0.01, 0.345, -0.045], [0.07, 0.43, -0.08], [0.175, 0.44, -0.11], [0.275, 0.36, -0.12], [0.335, 0.24, -0.11], [0.362, 0.11, -0.095]];
  const wide = [0, 0.262, 0.21, 0.16, 0.118, 0.088, 0.062, 0.036];
  const felt = geo(`hat-santa|${F.key}`, () => {
    const c = new THREE.CatmullRomCurve3(path.map(V3), false, 'centripetal');
    const side = new THREE.Vector3(0, 0, 1);
    const ring = (a, v) => {
      const t = v;
      const p = c.getPoint(t);
      const d = c.getTangent(t);
      const q = t * (wide.length - 1);
      const i = min(wide.length - 2, Math.floor(q));
      const f = q - i;
      const x = new THREE.Vector3().crossVectors(d, side).normalize();
      // (Slack in it: folds round it, deepest where it bends over.)
      const fold = 1 + 0.07 * sin(v * 26 + 1.4 * sin(a + 1)) * ss(0.2, 0.45, v) * (1 - ss(0.85, 1, v)) + 0.05 * sin(a * 3 + v * 7) * ss(0.1, 0.4, v);
      const w = (wide[i] * (1 - f) + wide[i + 1] * f) * fold;
      const own = [p.x + x.x * sin(a) * w, p.y + x.y * sin(a) * w, p.z + side.z * cos(a) * w * 1.08 + x.z * sin(a) * w];
      return mix3(edge(a, 0.012), own, ss(0.02, 0.24, v));
    };
    return sheet(64, 54, (u, v) => ring(u * TAU, v), { round: true, tint: (u, v) => 0.86 + 0.14 * sin(v * 26 + 1.4 * sin(u * TAU + 1)) });
  });
  const trim = fluff(`santa-trim|${F.key}`, () => geo(`santa-ring|${F.key}`, () => {
    const line = Array.from({ length: 64 }, (_, i) => {
      const a = (i / 64) * TAU;
      return { p: edge(a, 0.018), n: [sin(a), 0, cos(a)] };
    });
    return band(line, round(1, 12).map(([x, y]) => [x * 0.048, y * 0.03]), { closed: true });
  }), WHITE, 0.028, { droop: 0.15 });
  const pom = worn(fluff('santa-pom', ball(0.045), WHITE, 0.042, { droop: 0.12 }), 0.36);
  pom.position.set(...path.at(-1));
  return [[felt, stuff(hex, 'plush')], worn(trim, 0.36), pom];
}

// ---------------------------------------------------------------- on

// Puts a hat on a skull. F: the head it goes on (Fit); hex: the colour of the
// shirt it goes with; ear: where the ears are; side: where a flower or a bow goes.
export function putHat(skull, kind, F, hex, ear = [0.28, -0.05, -0.02]) {
  const g = new THREE.Group();
  const put = (list) => {
    for (const o of list) {
      if (!Array.isArray(o)) {
        g.add(o);
        continue;
      }
      const m = new THREE.Mesh(o[0], o[1]);
      if (o[2]) m.applyMatrix4(o[2]);
      g.add(m);
    }
  };
  const pin = (o, az, y, out, spin) => {
    const el = F.level(az, y);
    const p = F.at(az, el, out);
    o.applyMatrix4(facing(p, [sin(az), 0.25, cos(az) + 0.25], spin));
    g.add(o);
  };
  switch (kind) {
    case 'cap':
      put(cap(F, hex));
      break;
    case 'beanie':
      put(beanie(F, hex));
      break;
    case 'straw':
      put(straw(F));
      break;
    case 'party':
      put(party(F, hex));
      break;
    case 'crown':
      put(crown(F));
      break;
    case 'santa':
      put(santa(F));
      break;
    case 'sprout':
      put(sprout(F));
      break;
    case 'headphones':
      put(headphones(F, hex, ear));
      break;
    case 'flower':
      pin(hibiscus(), 1.12, 0.14, 0.012, 0.3);
      break;
    case 'bow':
      pin(satinBow('#c23f68'), 0.72, 0.285, 0.03, -0.35);
      break;
    default:
      return null;
  }
  g.traverse((o) => {
    if (!o.isMesh || o.userData.noShadow) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  skull.add(g);
  return g;
}
