// The shapes of the special bricks (shared/special.js) of gold and of jewels:
// a cube with its edges worn round, cast in gold, and one cut in facets, its
// own cut for each kind of jewel; and the stud on top of each. As plain
// numbers, a cell across, its middle at the origin.
//
// A jewel's cut is a list of facets, each its way out and how far from the
// middle it lies, with every one of its signs: [1, 0.2, 0] is four facets, two
// on the +x side and two on the -x side. The shader (precious.js) follows the
// light about inside the same list, so what shines through is the back of
// what is seen.

const HALF = 0.5;
export const STUD_R = 0.25;
export const STUD_H = 0.13;

const { SQRT1_2, abs, cos, hypot, max, sin, PI } = Math;
const norm = (v) => {
  const l = hypot(...v);
  return v.map((x) => x / l);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- cuts

// Facets all round each side: tilted from it by `a` radians and passing
// through the point `u` out from its middle and `d` below it; straight
// towards its edges, or towards its corners (diagonal).
const AXES = [0, 1, 2];
function tilted(a, u, d, diagonal = false) {
  const out = [];
  for (const i of AXES) {
    const [j, k] = AXES.filter((x) => x !== i);
    for (const [cj, ck] of diagonal ? [[SQRT1_2, SQRT1_2]] : [[1, 0], [0, 1]]) {
      const n = [0, 0, 0];
      n[i] = cos(a);
      n[j] = sin(a) * cj;
      n[k] = sin(a) * ck;
      out.push([...n, cos(a) * (HALF - d) + sin(a) * u]);
    }
  }
  return out;
}
// The flat top of each side, `d` below the cell's.
const tables = (d = 0) => [[1, 0, 0, HALF - d], [0, 1, 0, HALF - d], [0, 0, 1, HALF - d]];
// A facet along each edge, and at each corner: how far out they lie.
const alongEdges = (h) => [[SQRT1_2, SQRT1_2, 0, h], [SQRT1_2, 0, SQRT1_2, h], [0, SQRT1_2, SQRT1_2, h]];
const atCorners = (h) => [[...norm([1, 1, 1]), h]];

// How each kind of jewel is cut.
export const CUTS = {
  // Steps, one inside the other, with the corners off.
  ruby: [...tables(), ...tilted(0.16, 0.3, 0), ...tilted(0.2, 0.345, 0, true), ...tilted(0.42, 0.4, 0.016), ...alongEdges(0.652), ...atCorners(0.742)],
  // A big star: broad facets to the corners, narrow ones to the edges.
  sapphire: [...tables(), ...tilted(0.2, 0.26, 0, true), ...tilted(0.13, 0.33, 0), ...tilted(0.46, 0.43, 0.02, true), ...alongEdges(0.656), ...atCorners(0.75)],
  // Eight-sided steps, as an emerald is always cut.
  emerald: [...tables(), ...tilted(0.12, 0.27, 0), ...tilted(0.12, 0.31, 0, true), ...tilted(0.3, 0.36, 0.011), ...tilted(0.34, 0.41, 0.012, true), ...alongEdges(0.65), ...atCorners(0.725)],
  // A small table, four broad facets round it to the corners, and steps.
  amethyst: [...tables(), ...tilted(0.12, 0.2, 0, true), ...tilted(0.26, 0.36, 0.012), ...tilted(0.36, 0.44, 0.03, true), ...alongEdges(0.65), ...atCorners(0.735)],
  // As a brilliant is: a small table, a star round it, and kites to the edge.
  diamond: [...tables(), ...tilted(0.14, 0.2, 0), ...tilted(0.17, 0.215, 0, true), ...tilted(0.31, 0.36, 0.02), ...tilted(0.4, 0.4, 0.026, true), ...alongEdges(0.648), ...atCorners(0.735)],
};

// Every facet of a cut there is, each sign of it: [x, y, z, how far].
export function facetsOf(cut) {
  const out = [];
  for (const [x, y, z, h] of cut) {
    for (const sx of x ? [1, -1] : [1]) for (const sy of y ? [1, -1] : [1]) for (const sz of z ? [1, -1] : [1]) out.push([x * sx, y * sy, z * sz, h]);
  }
  return out;
}

// The corners of each facet, going round, cut off a big square of it by all
// the rest.
export function cutFaces(facets) {
  const faces = [];
  for (const [i, f] of facets.entries()) {
    const n = f.slice(0, 3);
    const u = norm(cross(n, abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const v = cross(n, u);
    let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => AXES.map((k) => n[k] * f[3] + (u[k] * a + v[k] * b) * 2));
    for (const [j, g] of facets.entries()) {
      if (j === i) continue;
      const out = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const da = dot(g, a) - g[3];
        const db = dot(g, b) - g[3];
        if (da <= 1e-9) out.push(a);
        if (da < -1e-9 !== db < -1e-9 && abs(da - db) > 1e-12) {
          const t = da / (da - db);
          out.push(AXES.map((x) => a[x] + (b[x] - a[x]) * t));
        }
      }
      poly = out;
      if (poly.length < 3) break;
    }
    // (Corners on top of one another, and slivers, left out.)
    poly = poly.filter((p, k) => hypot(...AXES.map((x) => p[x] - poly[(k + 1) % poly.length][x])) > 1e-5);
    if (poly.length < 3) continue;
    let area = 0;
    for (let k = 1; k + 1 < poly.length; k++) area += dot(n, cross(AXES.map((x) => poly[k][x] - poly[0][x]), AXES.map((x) => poly[k + 1][x] - poly[0][x])));
    if (area < 1e-6) continue;
    faces.push({ n, poly });
  }
  return faces;
}

class Mesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.index = [];
  }

  v(p, n) {
    this.position.push(...p);
    this.normal.push(...n);
    return this.position.length / 3 - 1;
  }

  // A flat face, its corners going round to the left seen from outside.
  face(poly, n) {
    const ids = poly.map((p) => this.v(p, n));
    for (let i = 1; i + 1 < ids.length; i++) this.index.push(ids[0], ids[i], ids[i + 1]);
  }

  out() {
    return { position: new Float32Array(this.position), normal: new Float32Array(this.normal), index: new Uint16Array(this.index) };
  }
}

// A brick cut from a jewel, and the stud on it: a flat table and a ring of
// facets down from it.
export function jewelShape(kind) {
  const m = new Mesh();
  for (const { n, poly } of cutFaces(facetsOf(CUTS[kind]))) m.face(poly, n);
  return m.out();
}
export function jewelStud(sides = 12) {
  const m = new Mesh();
  const ring = (r, y, half = 0) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + half) / sides) * PI * 2;
    return [sin(a) * r, HALF + y, cos(a) * r];
  });
  const low = ring(STUD_R, -0.02);
  const mid = ring(STUD_R, STUD_H * 0.42);
  const top = ring(STUD_R * 0.68, STUD_H, 0.5);
  const flat = (poly) => m.face(poly, norm(cross(AXES.map((x) => poly[1][x] - poly[0][x]), AXES.map((x) => poly[2][x] - poly[0][x]))));
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    flat([low[i], low[j], mid[j], mid[i]]);
    flat([mid[i], mid[j], top[i]]);
    flat([mid[j], top[j], top[i]]);
  }
  m.face(top, [0, 1, 0]);
  return m.out();
}

// ---------------------------------------------------------------- gold

// How far in a golden brick's edges start to turn.
export const WORN = 0.045;

// A cube with its edges and corners worn round, in `steps` strips.
export function goldShape(steps = 3, worn = WORN) {
  const m = new Mesh();
  const inner = HALF - worn;
  // Lines across a side: at its rounded edges, close together.
  const line = [];
  for (let i = 0; i <= steps; i++) line.push([-inner, -sin(((steps - i) / steps) * (PI / 4)), cos(((steps - i) / steps) * (PI / 4))]);
  for (let i = 0; i <= steps; i++) line.push([inner, sin((i / steps) * (PI / 4)), cos((i / steps) * (PI / 4))]);
  const N = line.length;
  for (const axis of AXES) {
    const [j, k] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const s of [1, -1]) {
      const ids = [];
      for (const [cu, tu, wu] of line) {
        for (const [cv, tv, wv] of line) {
          // The way out there, from the middle of the rounded corner.
          const n = [0, 0, 0];
          n[axis] = s;
          n[j] = tu / max(wu, 1e-6);
          n[k] = tv / max(wv, 1e-6);
          const w = norm(n);
          const p = [0, 0, 0];
          p[axis] = s * inner + w[axis] * worn;
          p[j] = cu + w[j] * worn;
          p[k] = cv + w[k] * worn;
          ids.push(m.v(p, w));
        }
      }
      for (let a = 0; a + 1 < N; a++) {
        for (let b = 0; b + 1 < N; b++) {
          const [q, r, t, o] = [ids[a * N + b], ids[(a + 1) * N + b], ids[(a + 1) * N + b + 1], ids[a * N + b + 1]];
          if (s > 0) m.index.push(q, r, t, q, t, o);
          else m.index.push(q, t, r, q, o, t);
        }
      }
    }
  }
  return m.out();
}

// Its stud: a round one, its top edge worn round too.
export function goldStud(sides = 28) {
  const m = new Mesh();
  const worn = 0.022;
  const rows = [[STUD_R, -0.02, 1, 0], [STUD_R, STUD_H - worn, 1, 0]];
  for (let i = 1; i <= 3; i++) {
    const a = (i / 3) * (PI / 2);
    rows.push([STUD_R - worn + cos(a) * worn, STUD_H - worn + sin(a) * worn, cos(a), sin(a)]);
  }
  const ids = rows.map(([r, y, out, up]) =>
    Array.from({ length: sides + 1 }, (_, i) => {
      const a = (i / sides) * PI * 2;
      return m.v([sin(a) * r, HALF + y, cos(a) * r], [sin(a) * out, up, cos(a) * out]);
    }),
  );
  for (let j = 0; j + 1 < ids.length; j++) for (let i = 0; i < sides; i++) m.index.push(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j][i], ids[j + 1][i + 1], ids[j + 1][i]);
  const mid = m.v([0, HALF + STUD_H, 0], [0, 1, 0]);
  const last = ids.at(-1);
  for (let i = 0; i < sides; i++) m.index.push(mid, last[i], last[i + 1]);
  return m.out();
}
