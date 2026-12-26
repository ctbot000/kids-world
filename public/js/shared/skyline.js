// A race course through the air (skyland.js lays it, skyrace.js races round
// it): a smooth closed line through its points, measured along its length.
const { hypot, max, min } = Math;

const SAMPLES = 24;

export class CourseLine {
  // points: [{ x, y, z }, …], going round, the first of them the start.
  constructor(points) {
    this.points = points;
    const n = points.length;
    const at = (i) => points[((i % n) + n) % n];
    // Through each point the way its neighbours lie (Catmull-Rom).
    const curve = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
    const line = [];
    // How far round each point is.
    this.knots = [];
    let s = 0;
    let last = null;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 0; k < SAMPLES; k++) {
        const t = k / SAMPLES;
        const p = { x: curve(a.x, b.x, c.x, d.x, t), y: curve(a.y, b.y, c.y, d.y, t), z: curve(a.z, b.z, c.z, d.z, t) };
        if (last) s += hypot(p.x - last.x, p.y - last.y, p.z - last.z);
        p.s = s;
        if (k === 0) this.knots.push(s);
        line.push(p);
        last = p;
      }
    }
    this.line = line;
    this.length = s + hypot(line[0].x - last.x, line[0].y - last.y, line[0].z - last.z);
  }

  // Where it is `s` blocks round, and the way it goes there (tx, ty, tz).
  at(s) {
    const { length, line } = this;
    const q = ((s % length) + length) % length;
    let lo = 0;
    let hi = line.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (line[mid].s <= q) lo = mid;
      else hi = mid - 1;
    }
    const a = line[lo];
    const b = line[(lo + 1) % line.length];
    const end = lo + 1 < line.length ? b.s : length;
    const t = min(1, max(0, (q - a.s) / max(1e-6, end - a.s)));
    // (The way it goes, eased from one bit of it to the next.)
    const c = line[(lo + line.length - 1) % line.length];
    const e = line[(lo + 2) % line.length];
    const way = (k) => (b[k] - c[k]) * (1 - t) + (e[k] - a[k]) * t;
    const [dx, dy, dz] = [way('x'), way('y'), way('z')];
    const len = hypot(dx, dy, dz) || 1;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tx: dx / len, ty: dy / len, tz: dz / len };
  }

  // The part of it nearest to a place (with y null, as seen from above): how
  // far off it is (d), and how far round (s).
  nearest(x, y, z) {
    let best = { d: Infinity, s: 0 };
    for (const p of this.line) {
      const d = hypot(p.x - x, y === null ? 0 : p.y - y, p.z - z);
      if (d < best.d) best = { d, s: p.s, y: p.y };
    }
    return best;
  }
}
