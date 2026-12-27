// The moulds to pack snow into and turn out (snow/strokes.js MOLD): a brick
// for walls and igloos, buckets for castles, and a few shapes for fun. Each
// says how far inside it a point is (less than none: outside), in blocks,
// with its foot at y = 0 and its front to +z. up: how high its middle is;
// reach: how far it goes from there.
const { abs, cos, max, min, PI, round, sin, sqrt } = Math;

// The two run into one another over k, both inside ...
const both = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - (h * h * k) / 4;
};
// ... or either.
const either = (a, b, k) => -both(-a, -b, k);

// A brick: soft round its two faces, so that the joints of a wall show, but
// nearly square the other way, so that no chinks are left between them.
const brick = (x, y, z, w, h, d, r, s) => {
  const p = abs(x) - w + s;
  const q = abs(y - h) - h + s;
  const [u, v] = [max(p, 0), max(q, 0)];
  const a = r - s + sqrt(u * u + v * v) + min(max(p, q), 0);
  const c = abs(z) - d + r;
  const [m, n] = [max(a, 0), max(c, 0)];
  return r - sqrt(m * m + n * n) - min(max(a, c), 0);
};
const egg = (x, y, z, a, b, c) => {
  const [p, q, r] = [x / a, y / b, z / c];
  const k = sqrt(p * p + q * q + r * r);
  // (How far it is, about: exact enough near the surface.)
  const [s, t, u] = [p / a, q / b, r / c];
  const g = sqrt(s * s + t * t + u * u);
  return g > 1e-6 ? (k * (1 - k)) / g : min(a, b, c);
};
// Round, wider at the foot than at the top.
const drum = (x, y, z, r0, r1, h, soft) => {
  const lean = (r0 - r1) / h;
  const side = (r0 - lean * y - sqrt(x * x + z * z)) / sqrt(1 + lean * lean);
  return both(side, min(y, h - y), soft);
};

// Inside a shape with these corners, on the flat.
const inPolygon = (points) => (x, y) => {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    const ex = bx - ax;
    const ey = by - ay;
    const wx = x - ax;
    const wy = y - ay;
    const t = min(1, max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    const dx = wx - ex * t;
    const dy = wy - ey * t;
    best = min(best, dx * dx + dy * dy);
    if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
  }
  return inside ? sqrt(best) : -sqrt(best);
};
// (Rounded: browsers do not all agree on the last digit of a sine, and a mould
// has to come out the same for everyone.)
const corner = (x, y) => [round(x * 4096) / 4096, round(y * 4096) / 4096];
const star = inPolygon(Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.155 : 0.31;
  return corner(r * sin((i * PI) / 5), r * cos((i * PI) / 5));
}));
const heart = inPolygon(Array.from({ length: 30 }, (_, i) => {
  const t = (i / 30) * 2 * PI;
  return corner(0.0178 * 16 * sin(t) ** 3, 0.0178 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2));
}));
// Thick, lying on its back: what is up on the picture is -z here, so it
// stands up the right way when it is put on a wall.
const slab = (flat, thick) => (x, y, z) => both(flat(x, -z), min(y, thick - y), 0.06);

export const MOLDS = [
  { key: 'brick', name: 'Brick', up: 0.16, reach: 0.36, inside: (x, y, z) => brick(x, y, z, 0.27, 0.158, 0.158, 0.115, 0.035) },
  { key: 'bucket', name: 'Bucket', up: 0.25, reach: 0.42, inside: (x, y, z) => drum(x, y, z, 0.3, 0.235, 0.5, 0.05) },
  {
    key: 'tower',
    name: 'Castle tower',
    up: 0.36,
    reach: 0.5,
    inside(x, y, z) {
      const wall = drum(x, y, z, 0.31, 0.29, 0.72, 0.03);
      if (y < 0.4) return wall;
      // The battlements: hollow inside, with four gaps across.
      const well = both(drum(x, y - 0.54, z, 0.17, 0.17, 1, 0.02), 1, 0.01);
      const gap = both(min(0.075 - min(abs(x), abs(z)), y - 0.57), 1, 0.01);
      return both(wall, -max(well, gap), 0.03);
    },
  },
  { key: 'cone', name: 'Pointed roof', up: 0.24, reach: 0.44, inside: (x, y, z) => drum(x, y, z, 0.35, 0.045, 0.6, 0.05) },
  { key: 'dome', name: 'Bowl', up: 0.15, reach: 0.4, inside: (x, y, z) => both(egg(x, y, z, 0.35, 0.35, 0.35), y, 0.04) },
  {
    key: 'duck',
    name: 'Snow duck',
    up: 0.32,
    reach: 0.5,
    inside(x, y, z) {
      const body = egg(x, y - 0.19, z + 0.03, 0.21, 0.2, 0.28);
      const tail = egg(x, y - 0.3 + (z + 0.27) * 0.5, z + 0.27, 0.1, 0.075, 0.13);
      const head = egg(x, y - 0.47, z - 0.1, 0.165, 0.16, 0.165);
      const beak = egg(x, y - 0.44, z - 0.27, 0.09, 0.05, 0.1);
      return both(either(either(either(body, tail, 0.08), head, 0.05), beak, 0.02), y - 0.01, 0.03);
    },
  },
  {
    key: 'bear',
    name: 'Snow bear',
    up: 0.32,
    reach: 0.52,
    inside(x, y, z) {
      const s = abs(x);
      const body = egg(x, y - 0.2, z, 0.23, 0.22, 0.2);
      const head = egg(x, y - 0.5, z - 0.02, 0.19, 0.17, 0.17);
      const ear = egg(s - 0.14, y - 0.66, z, 0.075, 0.075, 0.06);
      const nose = egg(x, y - 0.46, z - 0.17, 0.085, 0.065, 0.07);
      const paw = egg(s - 0.13, y - 0.07, z - 0.17, 0.085, 0.075, 0.1);
      const arm = egg(s - 0.21, y - 0.26, z - 0.08, 0.07, 0.11, 0.09);
      return both(either(either(either(either(either(body, head, 0.05), ear, 0.03), nose, 0.03), paw, 0.03), arm, 0.03), y - 0.01, 0.03);
    },
  },
  { key: 'star', name: 'Star', up: 0.09, reach: 0.36, flat: true, inside: slab(star, 0.18) },
  { key: 'heart', name: 'Heart', up: 0.09, reach: 0.38, flat: true, inside: slab(heart, 0.18) },
];
export const MOLD_BY_KEY = Object.fromEntries(MOLDS.map((m, i) => [m.key, i]));
