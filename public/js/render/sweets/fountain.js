// The chocolate fountain (shared/sweets.js): warm chocolate running down three
// tiers of steel for ever, with strawberries, marshmallows and cookies round
// it to dip. What runs is mixed on tray.flow, a material that moves
// (glaze.js), so nothing has to be made again as it does.
import { Batter, blend, clamp, fbm, ink, lerp, LOOKS, noise, place, smooth, TAU, times } from './batter.js';
import { leaves, plate, strawberry } from './tableware.js';

const CHOCOLATE = '#5c2f17';

export function chocolateFountain(tray) {
  const { solid: b, flow: f, rng } = tray;
  // The foot, and the bowl it all runs into.
  const steel = { look: LOOKS.steel, color: '#b9bcc0' };
  const BOWL = 0.235;
  const Y = 0.1;
  plate(b, 0.47, { lip: 0.02, band: '#b98a3c' });
  b.turned([[0, 0.012], [0.15, 0.012], [0.155, 0.02], [0.13, 0.05], [0.12, 0.07], [0.17, 0.084], [0.215, 0.104], [BOWL, 0.142], [BOWL + 0.004, 0.147], [BOWL + 0.001, 0.151], [BOWL - 0.008, 0.148], [BOWL - 0.02, 0.12], [0.16, 0.1]], { segs: 60, least: 36, ...steel });
  // Three tiers, each a dish upside down, and what runs off them.
  const TIERS = [[0.158, 0.31], [0.112, 0.45], [0.068, 0.575]];
  b.turned([[0.03, Y], [0.03, 0.6]], { segs: 20, ...steel });
  const run = { look: { ...LOOKS.ganache, rough: 0.16, coat: 1, grain: 0.34, fine: 0.1 }, color: CHOCOLATE };
  // The pool, rippling where the lowest curtain falls into it.
  f.turned([[BOWL - 0.012, Y + 0.028], [0.2, Y + 0.03], [0.186, Y + 0.036], [0.172, Y + 0.04], [0.158, Y + 0.034], [0.12, Y + 0.03], [0.04, Y + 0.03]], { segs: 64, least: 36, ...run });
  TIERS.forEach(([r, y], i) => {
    // Under its edge: steel.
    b.turned([[0.03, y - 0.016], [r * 0.7, y - 0.012], [r - 0.004, y - 0.022]], { segs: 48, flip: true, ...steel });
    const below = i === 0 ? Y + 0.034 : TIERS[i - 1][1] + 0.012;
    const fall = i === 0 ? r + 0.006 : r + 0.004;
    // Over the top of the dish, round its edge and down in a curtain that
    // draws in a little as it falls, in folds.
    const rows = [];
    const N = 16;
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      rows.push([fall - 0.012 * Math.sin(t * Math.PI * 0.5) * (1 - t) - 0.01 * (1 - t) * (i ? 1 : 0.6), lerp(below, y - 0.012, t)]);
    }
    rows.push([r + 0.007, y - 0.002], [r + 0.003, y + 0.007], [r - 0.01, y + 0.013], [r * 0.72, y + 0.021], [r * 0.45, y + 0.03], [0.034, y + 0.04]);
    f.turned(rows, {
      segs: 88,
      ripple: (a, t) => 0.028 * (1 - smooth(0.55, 0.85, t)) * (noise(Math.sin(a) * 4 + i * 5, t * 0.6, Math.cos(a) * 4) + 0.55 * noise(Math.sin(a) * 11, t * 0.5 + i, Math.cos(a) * 11)),
      ...run,
    });
  });
  // The top, where it wells up.
  f.turned([[0.034, 0.612], [0.037, 0.622], [0.036, 0.64], [0.028, 0.654], [0.014, 0.662], [0, 0.664]], { segs: 30, ...run });
  f.turned([[0.042, 0.606], [0.037, 0.618], [0.034, 0.63]], { segs: 30, ...run });

  // What there is to dip, in a ring round it: strawberries and marshmallows on
  // sticks, some of them dipped already, and pieces of pretzel and cookie.
  const N = 9;
  for (let k = 0; k < N; k++) {
    tray.piece();
    const a = (k / N) * TAU + 0.35;
    const m = place(Math.sin(a) * 0.348, 0.018, Math.cos(a) * 0.348, 0, a + 0.4 * (rng.next() - 0.5), 0);
    if (k % 3 === 0) berries(b, m, k);
    else if (k % 3 === 1) marshmallows(b, m, k);
    else cookiesToDip(b, m, k);
  }
}

// A strawberry dipped to its shoulders, lying on its side, and one not yet.
function berries(b, m, seed) {
  const lie = times(m, place(-0.052, 0.043, 0.01, 1.38, 0.5, 0, 0.094));
  strawberry(b, { m: lie, seed });
  const other = times(m, place(0.056, 0.043, 0, 1.38, -0.7, 0, 0.094));
  strawberry(b, { m: other, seed: seed + 3, leaf: false });
  leaves(b, { m: times(other, place(0, 0.41, 0)), seed: seed + 3 });
  dipped(b, other, seed);
}

// Chocolate on the lower two thirds of a strawberry put at m (tableware.js),
// its edge wavy where it was held.
function dipped(b, m, seed) {
  b.surface({
    u: b.n(34, 10),
    v: b.n(18, 6),
    closeU: true,
    poles: [true, false],
    at: (s, t) => {
      const a = s * TAU;
      const top = 0.66 + 0.06 * noise(Math.sin(a) * 1.6 + seed, 1, Math.cos(a) * 1.6);
      const y = t * top;
      const r = 0.42 * Math.sin(Math.min(1, y * 0.98 + 0.02) ** 0.72 * Math.PI) ** 0.62 * (0.78 + 0.32 * y) * (1 + 0.05 * noise(Math.sin(a) * 1.4 + seed * 3 + 9, y * 2, Math.cos(a) * 1.4));
      const lip = Math.sqrt(clamp(1 - (1 - clamp((1 - t) / 0.09)) ** 2));
      return [Math.sin(a) * (r + 0.035 * lip - 0.01), y - 0.55 - 0.03 * (1 - t), Math.cos(a) * (r + 0.035 * lip - 0.01)];
    },
    m,
    look: LOOKS.ganache,
    color: '#3a1a0c',
  });
}

function marshmallows(b, m, seed) {
  const look = { ...LOOKS.cream, rough: 0.75, coat: 0, soft: 0.6, grain: 0.12, fine: 0.7 };
  const one = (at, color, choc) => {
    const r = 0.034;
    const h = 0.058;
    const c = ink(color);
    b.turned([[0, 0], [r * 0.8, 0], [r * 0.96, 0.004], [r * 1.03, 0.014], [r * 1.0, h * 0.5], [r * 1.02, h - 0.012], [r * 0.94, h - 0.003], [r * 0.78, h], [0, h]], { segs: 26, m: at, look, color: c, push: (o) => 0.0016 * noise(o.x * 30 + seed, o.y * 30, o.z * 30) });
    if (choc) b.turned([[0, -0.0025], [r * 0.85, -0.0025], [r * 1.05, 0.003], [r * 1.12, 0.014], [r * 1.09, h * 0.42], [r * 1.05, h * 0.47], [r * 0.99, h * 0.48]], { segs: 26, m: at, look: LOOKS.ganache, color: '#3a1a0c', ripple: (a, t) => (t > 0.6 ? 0.03 * noise(Math.sin(a) * 3 + seed, t, Math.cos(a) * 3) : 0) });
  };
  one(times(m, place(-0.048, 0.034, 0.012, Math.PI / 2, 0.7, 0)), '#ddd6cb', true);
  one(times(m, place(0.036, 0, 0.022, 0, 0, 0)), '#e2a9b8', false);
  one(times(m, place(0.02, 0, -0.056, 0, 0.6, 0)), '#ddd6cb', false);
}

// Round butter cookies, half in chocolate, leaning in a row.
function cookiesToDip(b, m, seed) {
  const gold = ink('#d59c4e');
  const brown = ink('#9b5c22');
  const cookie = new Batter(b.q);
  const r = 0.05;
  cookie.turned([[0, 0], [r * 0.94, 0], [r, 0.004], [r, 0.011], [r * 0.95, 0.0155], [r * 0.5, 0.017], [0, 0.0165]], { segs: 30, ripple: (a, t) => (t > 0.15 && t < 0.8 ? 0.025 * Math.cos(a * 16) : 0), look: { ...LOOKS.crust, pores: 0.4 }, shade: (v) => v.color.copy(gold).lerp(brown, clamp(0.8 * smooth(0.6, 1, Math.hypot(v.x, v.z) / r) + 0.4 * fbm(v.x * 40, v.y * 40, v.z * 40, 2))) });
  for (let k = 0; k < 4; k++) {
    const at = times(m, place(-0.062 + k * 0.036, 0.05, 0.006 * noise(k, seed, 0), 0, 0.2 * noise(k, seed, 4), -1.18 + 0.04 * k));
    b.again(cookie, { m: at });
    if (k % 2) continue;
    // Its half in chocolate, a hair thicker than it is.
    b.surface({
      u: b.n(20, 8),
      v: 6,
      at: (s, t) => {
        const a = Math.PI + (s - 0.5) * Math.PI * 1.06;
        const w = r * 1.05;
        const row = [[0, -0.0022], [w * 0.95, -0.0022], [w, 0.003], [w, 0.012], [w * 0.95, 0.0182], [w * 0.5, 0.0196], [0, 0.0192]][Math.round(t * 6)];
        return [Math.sin(a) * row[0], row[1], Math.cos(a) * row[0]];
      },
      m: at,
      look: LOOKS.chocolate,
      color: blend('#3a1a0c', '#6f3d1f', k ? 1 : 0),
    });
  }
}
