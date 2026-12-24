// Things people make, for a Real Island (life/vehicles.js): bodies pressed out
// of metal, moulded or carved, with their edges rounded over, found from how
// far a point is from them (shell); wheels, pipes, cushions and panes of glass;
// and a kit of such parts put together, one mesh for each thing it is made of.
import * as THREE from '../../../vendor/three.module.js';
import { gridLines, mirrorLines, normalAt, skinOver, smooth as ss } from '../dog-sculpt.js';
import { Store } from '../grain.js';
import { geo, mesh, toyMaterial } from '../toon.js';
import { stuff } from './body.js';
import { make } from './finish.js';
import { joined, lathe, shapeOf, sheet } from './forms.js';
import { glassMaterial } from './glass.js';
import { tube } from './pelt.js';

const { abs, cos, max, min, PI, sin, sqrt } = Math;

// ------------------------------------------------------------- distances

// How far (x, y, z) is from a box about (cx, cy, cz), its halves hx, hy and hz
// and its edges rounded by r; from a drum about an axis along x, y or z,
// r round and h its half length, its edges rounded by e; and from a rod.
export function rbox(x, y, z, cx, cy, cz, hx, hy, hz, r) {
  const a = abs(x - cx) - hx + r;
  const b = abs(y - cy) - hy + r;
  const c = abs(z - cz) - hz + r;
  const [p, q, s] = [max(a, 0), max(b, 0), max(c, 0)];
  return sqrt(p * p + q * q + s * s) + min(max(a, b, c), 0) - r;
}
const drum = (across, along, r, h, e) => {
  const a = across - r + e;
  const b = abs(along) - h + e;
  const [p, q] = [max(a, 0), max(b, 0)];
  return sqrt(p * p + q * q) + min(max(a, b), 0) - e;
};
export const drumX = (x, y, z, cx, cy, cz, r, h, e = 0.01) => drum(sqrt((y - cy) ** 2 + (z - cz) ** 2), x - cx, r, h, e);
export const drumY = (x, y, z, cx, cy, cz, r, h, e = 0.01) => drum(sqrt((x - cx) ** 2 + (z - cz) ** 2), y - cy, r, h, e);
export const drumZ = (x, y, z, cx, cy, cz, r, h, e = 0.01) => drum(sqrt((x - cx) ** 2 + (y - cy) ** 2), z - cz, r, h, e);
export function capsule(x, y, z, a, b, r) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const t = max(0, min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - r;
}

// The skin of whatever at(x, y, z) says how far off it is, between the corners
// lo and hi, its points `cell` apart; tint: how much of its colour each keeps.
export function shell(at, lo, hi, cell, { mirrored = true, tint = null } = {}) {
  const body = { at };
  const m = cell * 1.5;
  const xs = mirrored ? mirrorLines(hi[0] + m, cell) : gridLines(lo[0] - m, hi[0] + m, cell);
  const { points, tris } = skinOver(body, xs, gridLines(lo[1] - m, hi[1] + m, cell), gridLines(lo[2] - m, hi[2] + m, cell), { mirrored });
  const normals = new Float32Array(points.length);
  const color = tint && new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    let [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    let n = null;
    for (let k = 0; k < 2; k++) {
      n = normalAt(body, x, y, z, 0.003);
      const d = max(-cell, min(cell, at(x, y, z)));
      x -= n[0] * d;
      y -= n[1] * d;
      z -= n[2] * d;
    }
    points.set([x, y, z], i);
    normals.set(n, i);
    if (color) {
      const c = tint(x, y, z, n);
      color.set(typeof c === 'number' ? [c, c, c] : c, i);
    }
  }
  const g = shapeOf(points, normals, tris);
  if (color) g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

// A thin line along a skin: points put down onto it and a tube run through them
// (the gap round a door, a strip of trim).
export function seam(at, points, r, { proud = 0, sides = 6, per = 6 } = {}) {
  const body = { at };
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const n = (points.length - 1) * per;
  const down = Array.from({ length: n + 1 }, (_, i) => {
    let q = curve.getPoint(i / n).toArray();
    for (let k = 0; k < 6; k++) {
      const w = normalAt(body, ...q, 0.003);
      const d = at(...q) - proud;
      q = q.map((v, j) => v - w[j] * d);
    }
    return q;
  });
  return tube((t) => down[Math.round(t * n)], r, r, n, sides);
}

// A sheet laid over a skin: at(u, v) near it, put down onto it (a stripe, a
// panel of another colour).
export function laid(at, cols, rows, where, { proud = 0.002, tint = null } = {}) {
  const body = { at };
  return sheet(cols, rows, (u, v) => {
    let q = where(u, v);
    for (let k = 0; k < 6; k++) {
      const w = normalAt(body, ...q, 0.003);
      const d = at(...q) - proud;
      q = q.map((c, j) => c - w[j] * d);
    }
    return q;
  }, { tint });
}

// ---------------------------------------------------------------- pipes

// A pipe bent smoothly through points. closed: round to where it began.
export function pipe(points, r, { per = 8, sides = 8, closed = false, r1 = r } = {}) {
  if (points.length === 2 && !closed) return tube((t) => points[0].map((v, i) => v + (points[1][i] - v) * t), r, r1, 1, sides);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  if (closed) {
    const g = new THREE.TubeGeometry(curve, points.length * per, r, sides, true);
    g.deleteAttribute('uv');
    return g;
  }
  return tube((t) => curve.getPoint(t).toArray(), r, r1, (points.length - 1) * per, sides);
}

// A pipe round a rectangle with its corners rounded, lying in x and y.
export function hoopOf(w, h, corner, r, sides = 8) {
  const pts = [];
  for (let c = 0; c < 4; c++) {
    const [sx, sy] = [c === 0 || c === 3 ? 1 : -1, c < 2 ? 1 : -1];
    for (let k = 0; k <= 5; k++) {
      const a = ((c + k / 5) * PI) / 2;
      pts.push([sx * (w - corner) + cos(a) * corner, sy * (h - corner) + sin(a) * corner, 0]);
    }
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5), 72, r, sides, true);
  g.deleteAttribute('uv');
  return g;
}

export const at3 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

// Turned on a lathe, its axis along x, y or z.
export function turned(points, axis = 'y', n = 28) {
  const g = lathe(points, n);
  g.deleteAttribute('uv');
  if (axis === 'x') g.rotateZ(-PI / 2);
  if (axis === 'z') g.rotateX(PI / 2);
  return g;
}

// A plain box with its edges just rounded, for all the little pieces.
export const slab = (hx, hy, hz, r = min(hx, hy, hz) * 0.35) => geo(`slab|${hx}|${hy}|${hz}|${r}`, () => {
  // (Each face, and round its edges three rows of points.)
  const k = 3;
  const line = (h) => [...Array.from({ length: k + 1 }, (_, i) => -h + r - r * cos((i / k) * PI * 0.5) * 1), ...Array.from({ length: k + 1 }, (_, i) => h - r + r * sin((i / k) * PI * 0.5))];
  const position = [];
  const normal = [];
  const index = [];
  const h = [hx, hy, hz];
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const [lu, lv] = [line(h[u]), line(h[v])];
    for (const side of [-1, 1]) {
      const from = position.length / 3;
      for (const b of lv) {
        for (const a of lu) {
          const p = [0, 0, 0];
          p[axis] = side * h[axis];
          p[u] = a;
          p[v] = b;
          // (Drawn in onto the rounded box.)
          const q = p.map((c, i) => max(-h[i] + r, min(h[i] - r, c)));
          let n = p.map((c, i) => c - q[i]);
          const l = Math.hypot(...n) || 1;
          n = n.map((c) => c / l);
          position.push(...q.map((c, i) => c + n[i] * r));
          normal.push(...n);
        }
      }
      const W = lu.length;
      for (let j = 1; j < lv.length; j++) {
        for (let i = 1; i < W; i++) {
          const o = from + j * W + i;
          if (side > 0) index.push(o, o - 1, o - W - 1, o, o - W - 1, o - W);
          else index.push(o, o - W - 1, o - 1, o, o - W, o - W - 1);
        }
      }
    }
  }
  return shapeOf(position, normal, index);
});

// ------------------------------------------------------------- materials

const own = new Map();
const once = (key, build) => {
  let m = own.get(key);
  if (!m) own.set(key, (m = build()));
  return m;
};
// Car paint: a colour with a clear coat over it that the sky lies in.
export const lacquer = (color, flake = 0) => once(`lacquer|${color}|${flake}`, () => {
  const m = make(toyMaterial({ color, vertexColors: true }), 'paint');
  m.roughness = flake ? 0.5 : 0.62;
  m.metalness = flake;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.035;
  return m;
});
export const chrome = () => once('chrome', () => {
  const m = make(toyMaterial({ color: '#e3e6e8', vertexColors: true }), 'paint');
  m.metalness = 1;
  m.roughness = 0.09;
  m.clearcoat = 0;
  return m;
});
export const alloy = (color = '#b8bcc0', rough = 0.38) => once(`alloy|${color}|${rough}`, () => {
  const m = make(toyMaterial({ color, vertexColors: true }), 'steel');
  m.roughness = rough;
  return m;
});
export const rubber = (color = '#26262a') => stuff(color, 'rubber');
export const plastic = (color) => stuff(color, 'plastic');
export const hide = (color) => stuff(color, 'leather');
export const glazing = () => once('glass', glassMaterial);
// Varnished wood, wet to look at.
export const varnish = (color) => once(`varnish|${color}`, () => {
  const m = make(toyMaterial({ color, vertexColors: true }), 'wood');
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.05;
  m.roughness = 0.55;
  return m;
});
// A lamp's glass, lit from behind as bright as its emissiveIntensity says.
export function lampGlass(color, glow = color, k = 3) {
  const m = make(toyMaterial({ color, vertexColors: true }), 'gem');
  m.emissive = new THREE.Color(glow).multiplyScalar(k);
  m.emissiveIntensity = 0.35;
  return m;
}

// A pane: a shape made of glass. tint: its colour, and how much it hides.
export function pane(g, tint = [0.86, 0.95, 0.93, 0.07]) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set(tint, i * 4);
  g.setAttribute('aTint', new THREE.BufferAttribute(a, 4));
  return g;
}

// ------------------------------------------------------------------ kits

const kits = new Store();
// A thing put together of parts: build(add) adds each (add(what it is made of,
// its shape, where it goes, its tint)), once for every one of the kind; made
// of: the materials by those names, which may be each one's own.
export function kit(parent, key, madeOf, build) {
  let made = kits.get(key);
  if (!made) {
    const lists = new Map();
    build((what, g, m = null, tint = 1) => {
      if (!lists.has(what)) lists.set(what, []);
      lists.get(what).push([g, m, tint]);
    });
    made = [...lists].map(([what, list]) => {
      const g = joined(list);
      return [what, what.startsWith('glass') ? pane(g, what === 'glass' ? undefined : [0.2, 0.24, 0.27, 0.55]) : g];
    });
    kits.set(key, made);
  }
  return made.map(([what, g]) => {
    const m = mesh(g, what.startsWith('glass') ? glazing() : madeOf[what]);
    m.receiveShadow = true;
    if (what.startsWith('glass')) {
      m.castShadow = false;
      m.userData.clear = true;
    }
    parent.add(m);
    return m;
  });
}

// ---------------------------------------------------------------- wheels

// A tyre about the x axis: r out to its tread, w wide, `bore` in to its rim.
// tread: 'road' (blocks and grooves), 'turf' (bars like a tractor's) or 'slick'.
export const tyre = (r, w, bore, tread = 'road') => geo(`tyre|${r}|${w}|${bore}|${tread}`, () => {
  const N = tread === 'slick' ? 48 : 96;
  const wall = r - bore;
  // Round from its bead inside, over the shoulder, across, and back in.
  const side = [[0, 0.8], [0.14, 0.9], [0.4, 1.02], [0.62, 1.03], [0.8, 0.97], [0.92, 0.88], [0.985, 0.76]];
  const across = [-0.64, -0.5, -0.36, -0.22, -0.08, 0.08, 0.22, 0.36, 0.5, 0.64];
  const prof = [...side.map(([k, x]) => [bore + wall * k, (-x * w) / 2, 0]), ...across.map((x) => [r, (x * w) / 2, 1]), ...side.map(([k, x]) => [bore + wall * k, (x * w) / 2, 0]).reverse()];
  const deep = min(0.09 * wall, 0.012) + (tread === 'turf' ? wall * 0.12 : 0);
  const cut = (i, x, on) => {
    const q = (2 * x) / w;
    if (tread === 'slick') return 0;
    if (tread === 'turf') {
      const s = (i / N) * 24 + abs(q) * 1.6 + (q > 0 ? 0.5 : 0);
      return on && s % 1 > 0.42 ? deep : 0;
    }
    if (on && (abs(abs(q) - 0.29) < 0.08)) return deep;
    return on && (i + (abs(q) > 0.29 ? 2 : 0)) % 4 === 0 ? deep * 0.75 : 0;
  };
  return sheet(N, prof.length - 1, (u, v) => {
    const [q, x, on] = prof[Math.round(v * (prof.length - 1))];
    const i = Math.round(u * N) % N;
    const a = u * PI * 2;
    const R = q - cut(i, x, on);
    return [x, cos(a) * R, sin(a) * R];
  }, { round: true, tint: (u, v) => {
    const [q, x, on] = prof[Math.round(v * (prof.length - 1))];
    return cut(Math.round(u * N) % N, x, on) ? 0.55 : on ? 1.15 : 0.9 + 0.1 * ss(bore, r, q);
  } });
});

// A wheel in a group of its own to turn about the x axis, `out` the side its
// face is on. face(add): what is on the rim.
export function wheelOn(parent, x, y, z, r, w, { tread = 'road', bore = r * 0.62, key, madeOf, face }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.r = r;
  const out = Math.sign(x) || 1;
  const tread3 = mesh(tyre(r, w, bore, tread), rubber());
  tread3.receiveShadow = true;
  g.add(tread3);
  kit(g, `wheel|${key}|${r}|${w}|${out}`, madeOf, (add) => face(add, { r, w, bore, out }));
  parent.add(g);
  return g;
}

// A pressed steel rim with a dish in it, holes round it, nuts, and a cap.
export function steelRim(add, { w, bore, out }, { rim = 'rim', cap = 'chrome', holes = 8, dish = 0.3, capR = 0.42, nuts = 5 } = {}) {
  const h = w * 0.42;
  const X = (list) => turned(list.map(([r, x]) => [r, out * x]), 'x', 36);
  add(rim, X([[bore, -h * 0.8], [bore * 1.04, h * 1.12], [bore * 1.06, h * 1.02], [bore * 0.97, h * 0.96], [bore * 0.9, h * 0.62], [bore * 0.8, h * (1 - dish * 1.6)], [bore * 0.62, h * (1 - dish)], [bore * 0.46, h * (1 - dish * 0.7)], [bore * 0.2, h * (1 - dish * 0.65)], [0.0001, h * (1 - dish * 0.65)]]));
  // (Behind it, the drum and the back of the rim.)
  add(rim, X([[bore * 1.04, -h], [bore * 0.6, -h * 0.8], [0.0001, -h * 0.8]].reverse()), null, 0.35);
  for (let i = 0; i < holes; i++) {
    const a = ((i + 0.5) / holes) * PI * 2;
    add(rim, new THREE.SphereGeometry(1, 10, 8), at3(out * h * (1 - dish * 1.18), sin(a) * bore * 0.68, cos(a) * bore * 0.68, 0, 0, 0, [bore * 0.03, bore * 0.1, bore * 0.1]), 0.02);
  }
  for (let i = 0; i < nuts; i++) {
    const a = (i / nuts) * PI * 2;
    add(cap, turned([[0.0001, 0.5], [0.8, 0.45], [1, 0.2], [1, -0.5]].map(([r, y]) => [r * bore * 0.045, y * bore * 0.1]), 'x', 6), at3(out * h * (1 - dish * 0.55), sin(a) * bore * (capR + 0.07), cos(a) * bore * (capR + 0.07), 0, out < 0 ? PI : 0));
  }
  add(cap, X([[bore * capR, h * (1 - dish * 0.72)], [bore * capR, h * (1 - dish * 0.3)], [bore * capR * 0.86, h * (1.02 - dish * 0.05)], [bore * capR * 0.45, h * 1.12], [0.0001, h * 1.15]]));
}

// ------------------------------------------------------------ the fittings

// A round lamp looking along +z: its bowl, the ring it sits in, and its glass
// ('lens'), with ribs moulded in it.
export function headlamp(add, x, y, z, r, { ring = 'chrome', lens = 'lens', deep = 1, m = null } = {}) {
  const place = (g) => [g, m ? m.clone().multiply(at3(x, y, z)) : at3(x, y, z)];
  add(ring, ...place(turned([[r * 0.93, r * 0.28], [r * 1.02, r * 0.34], [r * 1.13, r * 0.24], [r * 1.16, r * 0.02], [r * 1.1, -r * 0.3 * deep], [r * 0.8, -r * 0.9 * deep], [r * 0.3, -r * 1.25 * deep], [0.0001, -r * 1.3 * deep]], 'z', 30)));
  add(lens, ...place(sheet(40, 8, (u, v) => {
    const q = r * 0.96 * (1 - v);
    const a = u * PI * 2;
    const px = cos(a) * q;
    return [px, sin(a) * q, r * 0.22 + r * 0.2 * (1 - (q / r) ** 2) + r * 0.012 * cos((px / r) * 34) * ss(0, 0.2, v)];
  }, { round: true })));
}

// A cushion of leather about its middle, its top drawn in into pleats `pleat`
// apart across it (or, deep: down it).
export const cushion = (hx, hy, hz, { pleat = 0.07, r = min(hx, hy, hz) * 0.8, way = 'x', cell = 0.013, puff = 0.012 } = {}) => geo(`cushion|${hx}|${hy}|${hz}|${pleat}|${r}|${way}|${puff}`, () => shell((x, y, z) => {
  const q = way === 'x' ? x : z;
  const inside = min(ss(hx, hx * 0.72, abs(x)), ss(hz, hz * 0.72, abs(z)));
  const fold = pleat ? abs(cos((q / pleat) * PI)) : 1;
  // (Drawn in at each seam, plump between.)
  return rbox(x, y, z, 0, 0, 0, hx, hy, hz, r) + inside * (0.011 * (1 - fold ** 0.5) * ss(-hy * 0.2, hy * 0.6, y) - puff * ss(0, hy, y));
}, [-hx, -hy, -hz], [hx, hy + puff, hz], cell, { tint: (x, y, z) => {
  const q = way === 'x' ? x : z;
  const edge = max(abs(x) / hx, abs(z) / hz);
  return pleat ? 1 - 0.45 * ss(0.2, 0.0, abs(cos((q / pleat) * PI))) * ss(0.95, 0.8, edge) * ss(0, hy * 0.5, y) : 1;
} }));

// A steering wheel facing +y, r round: its rim, three spokes and its boss.
export function steering(add, m, r, { rim = 'black', spoke = 'chrome' } = {}) {
  const torus = new THREE.TorusGeometry(r, r * 0.095, 10, 40);
  torus.deleteAttribute('uv');
  add(rim, torus, m.clone().multiply(at3(0, 0, 0, PI / 2)));
  for (const a of [PI / 2, PI * 1.17, PI * 1.83]) add(spoke, slab(r * 0.47, r * 0.02, r * 0.085), m.clone().multiply(at3(cos(a) * r * 0.5, -r * 0.03, sin(a) * r * 0.5, 0, -a, 0)));
  add(spoke, turned([[0.0001, r * 0.1], [r * 0.16, r * 0.07], [r * 0.23, r * 0.0], [r * 0.23, -r * 0.1]], 'y', 24), m);
}
