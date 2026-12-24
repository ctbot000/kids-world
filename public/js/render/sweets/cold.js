// The cold sweets (shared/sweets.js): ice cream in waffle cones, parfaits,
// a caramel pudding that wobbles, and bingsu, a mountain of shaved ice with
// red beans. Each takes a tray to mix itself into, as in bakery.js.
import { raspberry } from './bakery.js';
import { Batter, blend, clamp, drips, fbm, ink, lerp, LOOKS, noise, place, smooth, TAU, times } from './batter.js';
import { board, cherry, dollop, leaves, plate, sprinkle, strawberry, strew, swirl } from './tableware.js';

const ICE = { ...LOOKS.ice, rough: 0.5, coat: 0.12, soft: 0.6, grain: 0.42, fine: 0.5, pores: 0.3 };

// A scoop of ice cream, r round, its middle at the origin: craggy where the
// scoop scraped it up, with a ragged collar round its foot. bits: things in
// it, [colour, how many].
function scoop(b, { m, r = 0.085, seed = 1, color, deep = blend(color, '#7a5a3a', 0.35), bits = null, rng, squash = 0.95 }) {
  const c = ink(color);
  const d = ink(deep);
  const k = 0.085 / r;
  const pit = (o) => smooth(0.25, 0.75, noise(o.x * 34 * k, o.y * 34 * k + seed * 3, o.z * 34 * k));
  b.surface({
    u: b.n(60, 14),
    v: b.n(34, 9),
    closeU: true,
    poles: [true, true],
    at: (s, t) => {
      const a = s * TAU;
      const h = (t - 0.5) * Math.PI;
      return [Math.sin(a) * Math.cos(h) * r, Math.sin(h) * r * squash, Math.cos(a) * Math.cos(h) * r];
    },
    push: (o) => {
      const y = o.y / r;
      const a = Math.atan2(o.x, o.z);
      const collar = Math.exp(-(((y + 0.46) / 0.17) ** 2)) * (0.14 + 0.13 * noise(Math.sin(a) * 2.4 + seed, y * 4, Math.cos(a) * 2.4) + 0.05 * noise(Math.sin(a) * 9, y * 9, Math.cos(a) * 9 + seed));
      const scraped = 0.03 * noise(o.x * 7 * k + seed, o.y * 46 * k, o.z * 7 * k);
      return r * (collar + scraped + 0.075 * fbm(o.x * 17 * k + seed, o.y * 17 * k, o.z * 17 * k, 3) - 0.055 * pit(o));
    },
    m,
    look: ICE,
    shade: (v) => v.color.copy(c).lerp(d, clamp(0.55 * pit(v) + 0.25 * noise(v.x * 60, v.y * 60, v.z * 60 + seed))),
  });
  if (!bits) return;
  const bit = new Batter(b.q);
  bit.box(0.011, 0.007, 0.009, { r: 0.0022, segs: 1, look: bits.look ?? LOOKS.chocolate });
  strew(b, bit, b.q > 0.7 ? bits.n : Math.ceil(bits.n / 3), rng, () => {
    const a = rng.next() * TAU;
    const y = rng.next() * 1.5 - 0.5;
    const q = Math.sqrt(Math.max(0, 1 - y * y));
    const n = [Math.sin(a) * q, y, Math.cos(a) * q];
    return { p: n.map((v) => v * r * 0.985), n };
  }, { m, colors: bits.colors, up: 0, s: 0.9 });
}

// Sauce run over a scoop (r round, its middle at the origin) and down it.
export function sauce(b, { m, r, seed = 1, color, look = LOOKS.ganache, n = 9, thick = 0.0045, most = 1.05 }) {
  const run = drips(seed, n, 0.26, 0.2);
  b.surface({
    u: b.n(72, 18),
    v: b.n(18, 7),
    closeU: true,
    poles: [false, true],
    at: (s, t) => {
      const a = s * TAU;
      const far = 0.5 + most * run(a) * 0.85;
      const h = far * (1 - t);
      const lip = Math.sqrt(clamp(1 - (1 - clamp((far - h) / 0.12)) ** 2));
      const rr = r * (1.035 + 0.03 * noise(Math.sin(a) * h * 2, seed, Math.cos(a) * h * 2)) + thick * (lip * (1 + 0.6 * Math.exp(-(((far - h - 0.14) / 0.1) ** 2)) * run(a)) - 0.8 * (1 - lip));
      return [Math.sin(a) * Math.sin(h) * rr, Math.cos(h) * rr * 0.96, Math.cos(a) * Math.sin(h) * rr];
    },
    m,
    look,
    color,
  });
}

// A waffle cone, its tip at y = 0, h high and r across its open top.
function cone(b, { m, h = 0.27, r = 0.074 }) {
  const pale = ink('#d9a052');
  const brown = ink('#9a5a1f');
  // Lines both ways round it, raised where the iron's grooves were.
  const N = 9;
  const line = (x) => Math.exp(-((Math.abs(x - Math.round(x)) / 0.13) ** 2));
  const raised = (a, y) => Math.max(line((a / TAU) * N + (y / h) * 4.2), line((a / TAU) * N - (y / h) * 4.2)) * smooth(0.04, 0.16, y / h);
  const wide = (y) => 0.007 + (r - 0.007) * (y / h) ** 0.94;
  const fine = b.q > 0.7;
  b.surface({
    u: b.n(63, 12),
    v: b.n(32, 6),
    closeU: true,
    poles: [true, false],
    at: (s, t) => {
      const a = s * TAU;
      const y = t * h;
      const w = t === 0 ? 0 : wide(y) + (fine ? 0.0028 * raised(a, y) : 0);
      return [Math.sin(a) * w, y, Math.cos(a) * w];
    },
    m,
    look: { ...LOOKS.crust, rough: 0.6, coat: 0.15, grain: 0.35, pores: 0.1, soft: 0.25 },
    shade: (v) => {
      const e = raised(v.s * TAU, v.t * h);
      v.color.copy(brown).lerp(pale, 0.35 + 0.6 * e + 0.2 * noise(v.x * 24, v.y * 24, v.z * 24));
    },
  });
  // Its rim, and what shows inside.
  b.turned([[r + 0.001, h - 0.001], [r + 0.0022, h + 0.002], [r - 0.001, h + 0.004], [r - 0.004, h + 0.002], [r - 0.012, h - 0.03]], { segs: 36, m, look: LOOKS.crust, color: '#c98f45' });
}

const VANILLA = '#dfd0a6';
const PINK = '#dd93a2';
const MINT = '#9fd0b2';
const COCOA = '#6e4128';

export function iceCream(tray) {
  const { solid: b, rng } = tray;
  // A little wooden rack with a cone standing in each of its three holes.
  const Y = 0.2;
  board(b, 0.84, 0.25, { h: 0.024, fill: [8, 1, 36], m: place(0, Y, 0) });
  for (const x of [-1, 1]) board(b, 0.25, 0.024, { h: Y + 0.012, fill: [4, 30, 1], m: times(place(x * 0.4, (Y + 0.012) / 2, 0, 0, Math.PI / 2, 0)) });
  const foot = 0.055;
  const cones = [
    [-0.255, () => {
      tray.piece();
      const m = place(-0.255, foot + 0.27 + 0.056, 0);
      scoop(b, { m, seed: 2, color: PINK, deep: '#b34a63', rng, bits: { n: 26, colors: ['#b3203a', '#c93a50', '#8e1730'], look: LOOKS.berry } });
      strew(b, sprinkle(b), b.q > 0.7 ? 54 : 18, rng, () => dome(rng, 0.0885), { m, up: 0.002 });
    }],
    [0, () => {
      tray.piece();
      scoop(b, { m: place(0, foot + 0.27 + 0.054, 0), seed: 5, color: COCOA, deep: '#2c1408', rng });
      tray.piece();
      const m = place(0.003, foot + 0.27 + 0.176, 0.002, 0.05, 0, 0.03);
      scoop(b, { m, r: 0.079, seed: 8, color: VANILLA, deep: '#b99a5e', rng });
      sauce(b, { m, r: 0.079, seed: 3, color: '#2f150a' });
      cherry(b, { m: times(m, place(0, 0.074, 0, 0.1, 0.8, 0)), r: 0.027 });
      // A rolled wafer stuck in it.
      wafer(b, times(m, place(0.045, 0.05, 0.02, 0.35, 0, -0.5)));
    }],
    [0.255, () => {
      tray.piece();
      const m = place(0.255, foot + 0.27 + 0.056, 0);
      scoop(b, { m, seed: 11, color: MINT, deep: '#5f9a7c', rng, bits: { n: 44, colors: ['#2f160b', '#3d1e10'] } });
      wafer(b, times(m, place(0.04, 0.062, -0.01, 0.1, 0, -0.42)));
    }],
  ];
  for (const [x, top] of cones) {
    tray.piece();
    cone(b, { m: place(x, foot, 0, 0, x * 9, 0) });
    top();
  }
}

// Somewhere on the upper half of a ball r round.
const dome = (rng, r) => {
  const a = rng.next() * TAU;
  const y = 0.25 + 0.75 * rng.next();
  const q = Math.sqrt(1 - y * y);
  const n = [Math.sin(a) * q, y, Math.cos(a) * q];
  return { p: n.map((v) => v * r), n };
};

// A wafer rolled into a stick with chocolate wound round it, up from the
// origin.
function wafer(b, m, len = 0.13) {
  const fine = b.q > 0.7;
  const n = fine ? 10 : 5;
  b.tube(Array.from({ length: fine ? 31 : 11 }, (_, i, l = fine ? 30 : 10) => [0, -0.04 + (len * i) / l, 0]), { r: 0.0098, sides: n, twist: fine ? 3 : 2, caps: 1, m, look: { ...LOOKS.crust, rough: 0.55, grain: 0.3, pores: 0 }, paint: (i) => (i / n < 0.3 ? '#4a2412' : '#cf9a56') });
}

// -------------------------------------------------------------- parfaits

export function parfaits(tray) {
  const { solid: b, clear: g, rng } = tray;
  const fine = b.q > 0.7;
  const some = (n) => (fine ? n : Math.ceil(n / 3));
  const FOOT = 0.09;
  const H = 0.43;
  const wide = (y) => 0.052 + 0.058 * smooth(FOOT - 0.03, H, y) + 0.004 * Math.sin((y - FOOT) * 9);
  const glass = (m) => g.turned([
    [0, 0.001], [0.083, 0.001], [0.088, 0.004], [0.084, 0.009], [0.04, 0.018], [0.016, 0.028], [0.011, 0.045], [0.014, 0.06], [0.03, 0.074], [wide(FOOT) - 0.006, FOOT - 0.006],
    ...[0.1, 0.14, 0.2, 0.27, 0.34, 0.4].map((y) => [wide(y), y]), [wide(H), H - 0.004], [wide(H) - 0.002, H], [wide(H) - 0.005, H - 0.003],
    ...[0.4, 0.34, 0.27, 0.2, 0.14, 0.108].map((y) => [wide(y) - 0.006, y]), [0.03, 0.092], [0, 0.088],
  ], { segs: 44, least: 20, m, look: LOOKS.glass });
  // Layers against the glass from y0 up: [top, colour, look, lumps].
  const fill = (m, y0, layers, seed) => {
    let y = y0;
    layers.forEach(([to, color, look, lumps = 0], i) => {
      const edge = (a, k) => (k === 0 ? 0 : 0.005 * noise(Math.sin(a) * 2.2 + seed + k * 7, k * 3, Math.cos(a) * 2.2));
      const low = y;
      const last = i === layers.length - 1;
      const c = ink(color);
      const d = blend(color, '#4a2a18', 0.3);
      b.surface({
        u: b.n(44, 14),
        v: b.n(last ? 14 : 7, last ? 6 : 3),
        closeU: true,
        poles: [false, last],
        at: (s, t) => {
          const a = s * TAU;
          const k = last ? Math.min(1, t / 0.6) : t;
          const yy = lerp(low + edge(a, i), to + edge(a, i + 1) * (last ? 0 : 1), k);
          const r = (wide(yy) - 0.0078) * (last && t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1);
          return [Math.sin(a) * r, last && t > 0.6 ? yy + 0.006 * Math.sin(((t - 0.6) / 0.4) * Math.PI) : yy, Math.cos(a) * r];
        },
        push: lumps ? (o) => -lumps * smooth(-0.2, 0.6, noise(o.x * 60, o.y * 60, o.z * 60 + seed)) : null,
        m,
        look,
        shade: (v) => v.color.copy(c).lerp(d, clamp(0.12 + 0.5 * noise(v.x * 40 + seed, v.y * 40, v.z * 40)) * (lumps ? 1 : 0.4)),
      });
      y = to;
    });
  };
  const cream = '#ddd3c2';
  const whip = LOOKS.cream;
  const oats = { ...LOOKS.crust, grain: 0.9, pores: 0.4 };
  const jam = { ...LOOKS.berry, rough: 0.12, soft: 0.8 };

  // One with strawberries, and one with chocolate, a little behind it.
  const pink = place(-0.17, 0, -0.06, 0, 0.3, 0);
  const brown = place(0.18, 0, 0.05, 0, -0.4, 0);
  glass(pink);
  glass(brown);
  tray.piece();
  fill(brown, FOOT, [[0.135, '#3a1a0c', LOOKS.ganache], [0.19, '#6b4028', { ...whip, soft: 0.2 }], [0.235, '#3b2013', oats, 0.006]], 3);
  tray.piece();
  fill(brown, 0.236, [[0.285, cream, whip], [0.325, '#4a2210', LOOKS.ganache], [0.385, '#6b4028', { ...whip, soft: 0.2 }], [H - 0.004, cream, whip]], 5);
  tray.piece();
  {
    const m = times(brown, place(0, H, 0));
    scoop(b, { m: times(m, place(-0.03, 0.035, 0.03)), r: 0.07, seed: 4, color: COCOA, deep: '#2c1408', rng });
    swirl(b, { m: times(m, place(0.02, 0.005, -0.03)), r: 0.052, h: 0.125, turns: 2.6, rope: 0.037, ridges: 6, color: cream });
    const at = times(m, place(0.02, 0.005, -0.03));
    sauceLines(b, at, rng);
    cherry(b, { m: times(at, place(0, 0.118, 0, 0.1, 1.2, 0)), r: 0.027 });
    wafer(b, times(m, place(-0.052, 0.05, -0.02, -0.12, 0, 0.32)), 0.2);
    wafer(b, times(m, place(-0.03, 0.05, -0.045, -0.22, 0.4, 0.16)), 0.21);
  }
  tray.piece();
  fill(pink, FOOT, [[0.14, '#b3122c', jam], [0.185, cream, whip], [0.23, '#c58f4c', oats, 0.006]], 7);
  tray.piece();
  fill(pink, 0.231, [[0.28, cream, whip], [0.318, '#c21f38', jam], [H - 0.004, cream, whip]], 9);
  // Slices of strawberry pressed against the glass.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.2;
    const y = 0.365;
    const r = wide(y) - 0.0075;
    const heart = ink('#f3c6bb');
    const edge = ink('#c8203a');
    b.ball({ r: [0.0235, 0.03, 0.0035], w: 14, h: 6, m: times(pink, place(Math.sin(a) * r, y, Math.cos(a) * r, -0.13, a, 0)), look: LOOKS.berry, shade: (v) => v.color.copy(heart).lerp(edge, smooth(0.3, 0.92, Math.hypot(v.x / 0.0235, v.y / 0.03))) });
  }
  tray.piece();
  {
    const m = times(pink, place(0, H, 0));
    scoop(b, { m: times(m, place(0.03, 0.036, 0.028)), r: 0.071, seed: 6, color: PINK, deep: '#b34a63', rng, bits: { n: 18, colors: ['#b3203a', '#8e1730'], look: LOOKS.berry } });
    swirl(b, { m: times(m, place(-0.028, 0.004, -0.028)), r: 0.05, h: 0.115, turns: 2.5, rope: 0.036, ridges: 6, color: cream });
    strawberry(b, { m: times(m, place(-0.028, 0.158, -0.028, 0.2, 1, -0.1, 0.086)), seed: 5 });
    raspberry(b, { m: times(m, place(0.05, 0.04, -0.055, 0.5, 0, -0.4)), r: 0.024, seed: 3 });
    leaves(b, { m: times(m, place(0.012, 0.075, -0.07, -0.6, 0.4, 0, 0.12)), seed: 4 });
    wafer(b, times(m, place(0.0, 0.06, 0.055, 0.2, 0, -0.2)), 0.2);
    strew(b, sprinkle(b), some(20), rng, () => { const a = rng.next() * TAU; const t = 0.15 + 0.6 * rng.next(); const r = 0.082 * (1 - t) ** 0.85 + 0.006; return { p: [-0.028 + Math.sin(a) * r, 0.004 + 0.115 * t + 0.012, -0.028 + Math.cos(a) * r], n: [Math.sin(a), 0.7, Math.cos(a)] }; }, { m, colors: ['#e05a78', '#e8e0d2', '#f0b8c6'], up: 0.002 });
  }
}

// Chocolate run in lines over a swirl of cream standing at m.
function sauceLines(b, m, rng) {
  for (let k = 0; k < 5; k++) {
    const a0 = (k / 5) * TAU + rng.next();
    const pts = Array.from({ length: b.n(9, 5) }, (_, i, l = b.n(9, 5)) => {
      const t = i / (l - 1);
      const y = 0.118 * (1 - 0.62 * t);
      const r = 0.09 * (1 - y / 0.135) ** 0.85 + 0.007;
      const a = a0 + 0.5 * t;
      return [Math.sin(a) * r, y + 0.006, Math.cos(a) * r];
    });
    b.tube(pts, { r: (t) => 0.0042 * (0.7 + 0.75 * t), sides: b.q > 0.7 ? 6 : 4, caps: 2, m, look: LOOKS.ganache, color: '#2f150a' });
  }
}

// --------------------------------------------------------------- pudding

export function pudding(tray) {
  const { solid: b, gel } = tray;
  const top = plate(b, 0.41, { band: '#c9a24a' });
  const caramel = { ...LOOKS.gummy, rough: 0.05, coat: 1, grain: 0, soft: 0.86 };
  const amber = '#5a2a02';
  const custard = { rough: 0.2, coat: 0.65, soft: 0.6, metal: 0, grain: 0.05, fine: 0.3, pores: 0, sugar: 0 };
  const yolk = ink('#e6bb59');
  const baked = ink('#cf8f35');
  const H = 0.205;
  const N = 6;
  const cut = TAU / N;
  // Its side, from the plate up to where the caramel is.
  const side = [[0.216, 0], [0.222, 0.006], [0.219, 0.03], [0.21, 0.07], [0.199, 0.12], [0.19, 0.16], [0.185, H - 0.022], [0.181, H - 0.009], [0.172, H - 0.002], [0.15, H], [0.1, H], [0.05, H], [0, H]];
  const run = drips(4, 11, 0.2, 0.16);
  const at = (y) => {
    for (let i = 1; i < side.length; i++) if (side[i][1] >= y) return lerp(side[i - 1][0], side[i][0], (y - side[i - 1][1]) / (side[i][1] - side[i - 1][1] || 1));
    return 0.17;
  };
  // Caramel run off it on to the plate.
  gel.surface({
    u: b.n(80, 20),
    v: 10,
    closeU: true,
    at: (s, t) => {
      const a = s * TAU;
      const r = lerp(0.01, 0.262 + 0.03 * noise(Math.sin(a) * 1.5, 2, Math.cos(a) * 1.5) + 0.01 * noise(Math.sin(a) * 4, 7, Math.cos(a) * 4), 1 - t);
      return [Math.sin(a) * r, top + 0.0008 + 0.0042 * Math.sin(Math.min(1, t * 9) * (Math.PI / 2)) + 0.006 * smooth(0.27, 0.29, r), Math.cos(a) * r];
    },
    look: caramel,
    color: '#713c03',
  });
  for (let i = 0; i < N; i++) {
    tray.piece();
    const phi = [0, 1, 5, 2, 4, 3][i] * cut + 0.26;
    const m = place(0, top, 0);
    b.turned(side, { segs: 12, from: phi, arc: cut, m, look: custard, shade: (v) => v.color.copy(yolk).lerp(baked, 0.5 * smooth(0.11, 0.2, v.y) + 0.12 * noise(v.x * 9, v.y * 9, v.z * 9)) });
    // Caramel over it and down it.
    gel.surface({
      u: b.n(22, 6),
      v: b.n(16, 7),
      arc: cut,
      at: (s, t) => {
        const a = phi + s * cut;
        const down = 0.016 + 0.135 * run(a);
        if (t < 0.55) {
          const k = t / 0.55;
          const y = H - 0.006 - down * (1 - k);
          const lip = Math.sqrt(clamp(1 - (1 - clamp(k * 5)) ** 2));
          const r = at(y) + 0.0036 * lip * (1 + 0.6 * run(a) * Math.exp(-(((k - 0.16) / 0.12) ** 2)));
          return [Math.sin(a) * r, y, Math.cos(a) * r];
        }
        const k = (t - 0.55) / 0.45;
        const r = 0.182 * (1 - k);
        return [Math.sin(a) * r, H + 0.0035 * Math.sin(Math.min(1, k * 5) * (Math.PI / 2)), Math.cos(a) * r];
      },
      m,
      look: caramel,
      color: amber,
    });
    // Where a spoon went through it: smooth, with a few little bubbles.
    for (const way of [-1, 1]) {
      const a = way > 0 ? phi + cut : phi;
      b.surface({
        u: b.n(16, 4),
        v: b.n(14, 4),
        flip: way > 0,
        at: (s, t) => {
          const y = t * (H - 0.0008);
          const r = s * (at(y) - 0.0009);
          return [Math.sin(a) * r, y, Math.cos(a) * r];
        },
        push: (o) => -0.0004 + 0.0014 * noise(o.x * 14, o.y * 14 + i, o.z * 14),
        m,
        look: { ...custard, coat: 0.4, pores: 0.14 },
        shade: (v) => v.color.copy(yolk).lerp(baked, 0.55 * smooth(H - 0.03, H, v.y)),
      });
    }
  }
  tray.piece();
  swirl(b, { m: place(0, top + H + 0.001, 0), r: 0.05, h: 0.062, turns: 2, rope: 0.037, ridges: 7, color: '#ddd3c2' });
  cherry(b, { m: place(0.002, top + H + 0.066, 0, 0.08, 2.4, 0), r: 0.036 });
  leaves(b, { m: place(0.052, top + H + 0.045, -0.035, -0.4, 0.8, 0.5, 0.13), seed: 2 });
}

// ---------------------------------------------------------------- bingsu

export function bingsu(tray) {
  const { solid: b, rng } = tray;
  const fine = b.q > 0.7;
  const some = (n) => (fine ? n : Math.ceil(n / 3));
  // A deep bowl of pale blue china.
  const R = 0.34;
  const H = 0.19;
  const blue = ink('#8fb3bf');
  const white = ink('#d8d5cd');
  b.turned([
    [0, 0.014], [0.118, 0.014], [0.122, 0], [0.138, 0], [0.142, 0.016], [0.19, 0.034], [0.25, 0.074], [0.3, 0.124], [R - 0.012, 0.166], [R, H - 0.003], [R - 0.001, H], [R - 0.006, H + 0.001], [R - 0.012, H - 0.004], [R - 0.024, 0.166], [0.286, 0.126], [0.236, 0.08], [0.17, 0.046], [0.08, 0.034], [0, 0.032],
  ], { segs: 64, least: 40, look: LOOKS.china, shade: (v) => v.color.copy(v.t > 0.52 || v.y > H - 0.012 ? white : blue).lerp(white, v.t > 0.52 ? 0 : 0.35 * smooth(0.1, 0.6, noise(v.x * 5, v.y * 9, v.z * 5))) });
  // Shaved ice, heaped higher and higher: each heap hides the one before.
  const ice = ink('#d6dadb');
  const milk = ink('#dcd3c3');
  const HEAPS = [[0.255, 0.11, 0.075], [0.285, 0.13, 0.13], [0.3, 0.15, 0.19], [0.312, 0.165, 0.265]];
  const high = (k) => (x, z) => {
    const [r, y0, h] = HEAPS[k];
    const d = Math.min(1, Math.hypot(x, z) / r);
    return y0 + h * (1 - d ** 1.7) ** 0.95 + 0.014 * fbm(x * 13 + k * 5, k, z * 13, 3) * (1 - d * 0.6);
  };
  const heap = (k) => {
    const y = high(k);
    b.surface({
      u: b.n(64, 16),
      v: b.n(26, 8),
      closeU: true,
      poles: [false, true],
      at: (s, t) => {
        const a = s * TAU;
        const r = HEAPS[k][0] * (1 - t);
        return [Math.sin(a) * r, y(Math.sin(a) * r, Math.cos(a) * r), Math.cos(a) * r];
      },
      push: (o) => 0.0045 * noise(o.x * 55 + k, o.y * 55, o.z * 55),
      look: { ...LOOKS.ice, rough: 0.72, coat: 0, soft: 0.6, grain: 0.55, fine: 0.7, pores: 0.5, sugar: 0.16 },
      shade: (v) => v.color.copy(ice).lerp(milk, clamp(0.45 + 0.7 * noise(v.x * 6, v.y * 3 + k, v.z * 6))),
    });
  };
  // (And what melts of it, in the bottom of the bowl.)
  b.turned([[0.212, 0.0655], [0.206, 0.0672], [0.19, 0.0665], [0.12, 0.066], [0, 0.066]], { segs: 48, look: LOOKS.milk, color: '#d8d0c2' });
  for (let k = 0; k < 4; k++) {
    tray.piece();
    heap(k);
  }
  const floor = high(3);
  const slope = (x, z) => {
    const e = 0.02;
    return [(floor(x - e, z) - floor(x + e, z)) / (2 * e), 1, (floor(x, z - e) - floor(x, z + e)) / (2 * e)];
  };
  const spot = (r0, r1, a0 = 0, a1 = TAU) => () => {
    const a = lerp(a0, a1, rng.next());
    const r = lerp(r0, r1, Math.sqrt(rng.next()));
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    return { p: [x, floor(x, z), z], n: slope(x, z) };
  };
  // Sweet red beans over the top of it, in their syrup.
  tray.piece();
  const bean = new Batter(b.q);
  bean.ball({ r: [0.0165, 0.0108, 0.0115], w: 9, h: 6, look: { ...LOOKS.berry, rough: 0.3, coat: 0.8, soft: 0.25 }, push: (o) => 0.0006 * noise(o.x * 200, o.y * 200, o.z * 200) });
  dollop(b, { m: place(0, floor(0, 0) - 0.05, 0), r: 0.135, h: 0.062, wavy: 0.3, lumps: 0.02, seed: 4, look: { ...LOOKS.berry, soft: 0.15 }, color: '#3d120f' });
  strew(b, bean, some(150), rng, () => {
    const a = rng.next() * TAU;
    const r = 0.148 * Math.sqrt(rng.next());
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const y = floor(0, 0) - 0.05 + 0.064 * Math.sqrt(Math.max(0, 1 - (r / 0.15) ** 2));
    return { p: [x, Math.max(y, floor(x, z)) + 0.006 * rng.next(), z], n: [x * 5, 1, z * 5] };
  }, { colors: ['#4a1512', '#5d1d17', '#6e271c', '#3c100e'], up: 0.003, s: 1.05 });
  // Rice cakes dusted in flour, green, pink and white.
  tray.piece();
  const cake = new Batter(b.q);
  cake.box(0.04, 0.034, 0.04, { r: 0.009, segs: 2, look: { ...LOOKS.dough, rough: 0.7, coat: 0, soft: 0.55, grain: 0.1, pores: 0 } });
  strew(b, cake, 15, rng, spot(0.17, 0.225), { colors: ['#ddd8cd', '#ddd8cd', '#e3a9b5', '#a9c79a'], up: 0.012 });
  // Strawberries cut in half, leaning on it all round.
  tray.piece();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.35;
    const r = 0.232;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    half(b, times(place(x, floor(x, z) + 0.036, z, 0, a, 0), place(0, 0, 0, -0.42, 0, 0.45 * noise(k * 3, 2, 2), 0.108)), k);
  }
  strew(b, almond(b), some(26), rng, spot(0.12, 0.27), { colors: ['#e3c48f', '#d9b47a', '#ecd6aa'], up: 0.004 });
  // A scoop of green tea ice cream on the very top, and a sprig of mint.
  tray.piece();
  const peak = place(0, floor(0, 0) + 0.075, 0);
  scoop(b, { m: peak, r: 0.082, seed: 9, color: '#a3b56a', deep: '#66803a', rng });
  leaves(b, { m: times(peak, place(0.012, 0.082, 0, 0.2, 0, 0, 0.17)), seed: 6 });
  strawberry(b, { m: times(peak, place(-0.055, 0.075, -0.03, 0.6, 0.6, 0.5, 0.066)), seed: 8, leaf: false });
}

const almond = (b) => {
  const s = new Batter(b.q);
  s.ball({ r: [0.015, 0.0016, 0.0095], w: 10, h: 4, look: { ...LOOKS.crust, rough: 0.6, pores: 0, grain: 0.2, soft: 0.4 } });
  return s;
};

// Half a strawberry, as tall as 1, its cut side to +z: red at its skin and
// pale at its heart.
function half(b, m, seed) {
  const heart = ink('#f2d3c4');
  const flesh = ink('#e4697a');
  const skin = ink('#c5142a');
  const wide = (y) => 0.42 * Math.sin(clamp(y * 0.98 + 0.02) ** 0.72 * Math.PI) ** 0.62 * (0.78 + 0.32 * y);
  b.surface({ u: b.n(16, 6), v: b.n(12, 5), at: (s, t) => { const a = Math.PI / 2 + s * Math.PI; const r = wide(t); return [Math.sin(a) * r, t - 0.55, Math.cos(a) * r]; }, m, look: LOOKS.berry, color: skin });
  b.surface({
    u: b.n(12, 6),
    v: b.n(12, 5),
    at: (s, t) => [(s * 2 - 1) * wide(t), t - 0.55, 0.004],
    m,
    look: { ...LOOKS.berry, coat: 0.6 },
    shade: (v) => {
      const d = Math.hypot(v.x / 0.42, (v.y + 0.02) / 0.52);
      v.color.copy(heart).lerp(flesh, smooth(0.12, 0.5, d + 0.08 * noise(v.x * 9, v.y * 9, seed))).lerp(skin, smooth(0.66, 0.98, d));
    },
  });
}
