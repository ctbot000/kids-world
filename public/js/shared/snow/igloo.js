// Where each brick of an igloo goes (moulds.js brick): row on row, each
// leaning in a little more than the last, with a way in, and a cap to close
// it at the top.
import { MOLD_BY_KEY } from './molds.js';

const { atan2, ceil, cos, hypot, max, PI, round, sin } = Math;

const LONG = 0.54;
const HIGH = 0.312;
// How big an igloo is, to the middle of its wall (blocks), by size.
export const IGLOOS = [1.45, 1.8, 2.3];
const DOOR = { wide: 1.02, high: 1.02 };

// The turn with these for its x, y and z.
function turned(x, y, z) {
  const [m00, m10, m20] = x;
  const [m01, m11, m21] = y;
  const [m02, m12, m22] = z;
  const t = m00 + m11 + m22;
  let q;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s];
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
  }
  const l = hypot(...q);
  return q.map((v) => v / l);
}

// All its bricks in the order they are laid: { which (mould), x, y, z (its
// foot, from the middle of the igloo's floor), q, size }. yaw: which way its
// door looks.
export function iglooBricks(R, yaw = 0) {
  const out = [];
  const step = HIGH / R;
  const brick = MOLD_BY_KEY.brick;
  for (let row = 0; ; row++) {
    const low = row * step;
    const mid = low + step / 2;
    const r = R * cos(mid);
    if (r < 0.36 || mid > PI / 2) {
      // The last hole, closed with a lid.
      const size = max(0.9, (r + 0.2) / 0.33);
      out.push({ which: MOLD_BY_KEY.dome, x: 0, y: R * sin(low) - 0.1, z: 0, q: [0, 0, 0, 1], size: Math.min(2.4, size) });
      break;
    }
    const n = ceil((2 * PI * r) / LONG - 0.15);
    const start = (row % 2) * 0.5;
    const top = R * sin(low + step);
    for (let i = 0; i < n; i++) {
      const a = ((i + start) / n) * 2 * PI;
      const off = a > PI ? a - 2 * PI : a;
      if (top < DOOR.high + 0.12 && Math.abs(off) * r < DOOR.wide / 2 + 0.05) continue;
      const w = yaw + a;
      const [s, c] = [sin(w), cos(w)];
      const nor = [s * cos(low), sin(low), c * cos(low)];
      const up = [-s * sin(mid), cos(mid), -c * sin(mid)];
      const z = [s * cos(mid), sin(mid), c * cos(mid)];
      const x = [c, 0, -s];
      out.push({ which: brick, x: nor[0] * R, y: nor[1] * R - (row ? 0 : 0.05), z: nor[2] * R, q: turned(x, up, z), size: 1, row, a: off });
    }
  }
  // (Each row from one side of the door round to the other.)
  return out.sort((p, q) => (p.row ?? 99) - (q.row ?? 99) || ((p.a ?? 0) < 0 ? p.a + 2 * PI : p.a ?? 0) - ((q.a ?? 0) < 0 ? q.a + 2 * PI : q.a ?? 0));
}

export const yawTo = (dx, dz) => atan2(dx, dz);
export const roundTo = (v, step) => round(v / step) * step;
