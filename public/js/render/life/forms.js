// More ways to shape the living things of a Real Island (besides pelt.js):
// long round bodies with their skin painted on them (hull), fins and flippers
// (blade), limbs that bend smoothly along their whole length (limber), and
// shapes of clay with no fur (lump); and pictures painted with a canvas.
import * as THREE from '../../../vendor/three.module.js';
import { bakeSurface } from '../dog-model.js';
import { noise } from '../dog-sculpt.js';

// ------------------------------------------------------------- pictures

const pictures = new Map();
// A picture w by h that draw(ctx, w, h) paints, kept by its key; null with no
// page to paint on (the tests). data: numbers, not colours.
export function picture(key, w, h, draw, { data = false, repeat = false } = {}) {
  if (typeof document === 'undefined') return null;
  let p = pictures.get(key);
  if (p) return p;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  p = new THREE.CanvasTexture(c);
  p.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  p.anisotropy = 8;
  if (repeat) p.wrapS = p.wrapT = THREE.RepeatWrapping;
  pictures.set(key, p);
  return p;
}

// Speckles, blotches and scratches over what is painted so far: n of them,
// from a to b big, in a colour.
export function speckle(ctx, w, h, r, { n, a, b, color, alpha = 0.3, long = 1, way = 0, inside = null }) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    if (inside && !inside(x / w, 1 - y / h)) continue;
    const s = a + (b - a) * r() ** 2;
    ctx.globalAlpha = alpha * (0.4 + 0.6 * r());
    ctx.beginPath();
    ctx.ellipse(x, y, s * long, s, way + (r() - 0.5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- bodies

export function shapeOf(position, normal, index, uv = null) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (!normal) g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// The ring at t (0 to 1) of a list of them, [z, y, half its width, how far up,
// how far down], smoothly from one to the next. Rings are told apart by where
// they are along z, so u in the picture goes evenly from nose to tail.
export function ringAt(rings, t) {
  const from = rings[0][0];
  const to = rings.at(-1)[0];
  const z = from + (to - from) * t;
  let i = 0;
  while (i < rings.length - 2 && (rings[i + 1][0] - z) * Math.sign(to - from) < 0) i++;
  const k = (z - rings[i][0]) / (rings[i + 1][0] - rings[i][0]);
  const at = (q) => rings[Math.min(rings.length - 1, Math.max(0, q))];
  const out = [z];
  for (let j = 1; j < 5; j++) out.push(spline(at(i - 1)[j], at(i)[j], at(i + 1)[j], at(i + 2)[j], k));
  for (let j = 2; j < 5; j++) out[j] = Math.max(0.0005, out[j]);
  return out;
}

// A round body through its rings, nose to tail. In its picture u goes from
// its nose (0) to its tail (1) and v from its belly (0) up either side to its
// back (1). plump: how square its cross-section is.
export function hull(rings, { long = 48, round = 28, plump = 1, ease = 1.6 } = {}) {
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= long; i++) {
    // (Closer together at its ends, where it turns in.)
    const q = i / long;
    const t = q < 0.5 ? 0.5 * (2 * q) ** ease : 1 - 0.5 * (2 * (1 - q)) ** ease;
    const [z, y, w, up, down] = ringAt(rings, t);
    for (let j = 0; j < round; j++) {
      const ang = (j / round) * Math.PI * 2;
      const a = ang <= Math.PI ? ang : Math.PI * 2 - ang;
      const s = Math.sin(a) ** plump * (ang <= Math.PI ? 1 : -1);
      position.push(w * s, y - Math.cos(a) * (a < Math.PI / 2 ? down : up), z);
      uv.push(t, a / Math.PI);
      if (i) {
        const k = i * round + j;
        const n = i * round + ((j + 1) % round);
        index.push(k, n, k - round, n, n - round, k - round);
      }
    }
  }
  return shapeOf(position, null, index, uv);
}

// A fin: its span out along x from 0 to span, lead(s) and trail(s) where its
// front and back edges are along z, thick at its middle; lift(s) how far up it
// bends. Its picture: u out along its span, v from its back edge to its front.
export function blade({ span, lead, trail, thick, lift = () => 0, side = 1, rows = 14, cols = 10 }) {
  const position = [];
  const uv = [];
  const index = [];
  for (const face of [1, -1]) {
    const from = position.length / 3;
    for (let i = 0; i <= rows; i++) {
      const s = i / rows;
      const f = lead(s);
      const b = trail(s);
      const th = thick * (1 - s * 0.75) * (s > 0.93 ? Math.sqrt(Math.max(0, 1 - ((s - 0.93) / 0.07) ** 2)) : 1);
      for (let j = 0; j <= cols; j++) {
        // Round in front, thin behind.
        const c = j / cols;
const d = 1 - c;
        const h = 5 * th * (0.2969 * Math.sqrt(d) - 0.126 * d - 0.3516 * d * d + 0.2843 * d ** 3 - 0.1036 * d ** 4);
        position.push(side * s * span, lift(s) + face * Math.max(0, h), b + (f - b) * c);
        uv.push(s, c);
        if (i && j) {
          const k = from + i * (cols + 1) + j;
          if (face * side > 0) index.push(k, k - 1, k - cols - 2, k, k - cols - 2, k - cols - 1);
          else index.push(k, k - cols - 2, k - 1, k, k - cols - 1, k - cols - 2);
        }
      }
    }
  }
  return shapeOf(position, null, index, uv);
}

// A fin of rays and skin between them, thin as paper, in the plane of its
// body (x 0): from the points of base out to the points of edge (both [y, z]
// …). Its picture: u along its base, v out.
export function rayFin(base, edge, { rows = 4, wave = 0, color = null } = {}) {
  const position = [];
  const uv = [];
  const colors = [];
  const index = [];
  const n = 18;
  const on = (list, t) => {
    const q = t * (list.length - 1);
    const i = Math.min(list.length - 2, Math.floor(q));
    const at = (k) => list[Math.min(list.length - 1, Math.max(0, k))];
    return [0, 1].map((j) => spline(at(i - 1)[j], at(i)[j], at(i + 1)[j], at(i + 2)[j], q - i));
  };
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const a = on(base, i / n);
    const b = on(edge, i / n);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      position.push(Math.sin(i * 1.3) * wave * t, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      uv.push(i / n, t);
      if (color) {
        c.set(color(i / n, t));
        colors.push(c.r, c.g, c.b);
      }
      if (i && j) {
        const k = i * (rows + 1) + j;
        index.push(k, k - 1, k - rows - 2, k, k - rows - 2, k - rows - 1);
      }
    }
  }
  const g = shapeOf(position, null, index, uv);
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

// A shape of clay (the parts of dog-sculpt.js) with no fur on it. tint(x, y,
// z, tag) gives its colour there.
export function lump(parts, cell, { mirrored = true, grid = {}, tint = null } = {}) {
  const m = bakeSurface(parts, { x: cell, y: cell, z: cell, margin: cell * 2, ...grid }, { mirrored });
  const g = shapeOf(Array.from(m.points), Array.from(m.normals), Array.from(m.tris));
  if (tint) tinted(g, tint, m.sculpture.parts);
  return g;
}

// Colours for each point of a shape: tint(x, y, z, near) gives a hex or a
// THREE.Color; near(tag) how much a point belongs to the parts of that tag.
export function tinted(g, tint, parts = []) {
  const p = g.attributes.position;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const near = (tag) => {
      let a = 0;
      let all = 0;
      for (const q of parts) {
        const k = Math.exp((-2 * Math.max(0, q.at(x, y, z))) / q.reach);
        all += k;
        if (q.tag === tag) a += k;
      }
      return all ? a / all : 0;
    };
    c.set(tint(x, y, z, near));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}
export const speck = (x, y, z, q, d = 0) => noise(x * q + d, y * q - d, z * q + d * 0.5);

// ------------------------------------------------------- bending smoothly

const IDENTITY = new THREE.Matrix4();
const weighed = new WeakSet();
// A shape that bends along a chain of joints ([x, y, z] …): along(x, y, z)
// tells how far down the chain a point is (0 at the first joint, 1 at the
// next …). Gives its mesh, with its bones, each hung on the one before it, in
// userData.bones.
export function limber(geometry, material, joints, along) {
  if (!weighed.has(geometry)) {
    weighed.add(geometry);
    const p = geometry.attributes.position;
    const ids = new Uint16Array(p.count * 4);
    const weights = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const s = Math.min(joints.length - 1, Math.max(0, along(p.getX(i), p.getY(i), p.getZ(i))));
      const k = Math.min(joints.length - 1, Math.max(1, Math.round(s)));
      const t = Math.min(1, Math.max(0, s - (k - 0.5)));
      ids.set([k - 1, k, 0, 0], i * 4);
      weights.set([1 - t * t * (3 - 2 * t), t * t * (3 - 2 * t), 0, 0], i * 4);
    }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius *= 1.6;
  }
  const bones = joints.map((at, i) => {
    const b = new THREE.Bone();
    const from = i ? joints[i - 1] : [0, 0, 0];
    b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    return b;
  });
  bones.forEach((b, i) => i && bones[i - 1].add(b));
  const inverses = joints.map((at) => new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
  const m = new THREE.SkinnedMesh(geometry, material);
  m.add(bones[0]);
  m.bind(new THREE.Skeleton(bones, inverses), IDENTITY);
  m.boundingBox = geometry.boundingBox;
  m.boundingSphere = geometry.boundingSphere;
  m.castShadow = true;
  m.receiveShadow = true;
  m.raycast = () => {};
  m.userData.bones = bones;
  return m;
}
// How far along joints that lie one after another on z a point is.
export const alongZ = (joints) => (x, y, z) => {
  if (z >= joints[0][2]) return 0;
  for (let i = 1; i < joints.length; i++) if (z >= joints[i][2]) return i - (z - joints[i][2]) / (joints[i - 1][2] - joints[i][2]);
  return joints.length - 1 + (joints.at(-1)[2] - z) * 4;
};

// ---------------------------------------------------------------- sheets

// A sheet of cloth, paper, straw or leaf: at(u, v) → [x, y, z], both 0 to 1,
// cols by rows of them (u to the right and v up, seen from its front); th: how
// thick, with a back of its own; round: its sides are the same line; tint(u,
// v, back): a grey or a colour.
export function sheet(cols, rows, at, { th = 0, round = false, tint = null, uv = null } = {}) {
  const W = cols + 1;
  const P = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) P.push(at(i / cols, j / rows));
  const get = (i, j) => P[j * W + i];
  const N = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const l = get(i > 0 ? i - 1 : round ? cols - 1 : 0, j);
      const r = get(i < cols ? i + 1 : round ? 1 : cols, j);
      const d = get(i, Math.max(0, j - 1));
      const u = get(i, Math.min(rows, j + 1));
      const [ax, ay, az] = [r[0] - l[0], r[1] - l[1], r[2] - l[2]];
      const [bx, by, bz] = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      N.push([ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]);
    }
  }
  // (Where a row is all one point, which way its neighbours look, together.)
  for (const [j, near] of [[0, 1], [rows, rows - 1]]) {
    const [a, b] = [get(0, j), get(Math.floor(cols / 2), j)];
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-6) continue;
    const n = [0, 0, 0];
    for (let i = 0; i < cols; i++) for (let k = 0; k < 3; k++) n[k] += N[near * W + i][k];
    for (let i = 0; i <= cols; i++) N[j * W + i] = n;
  }
  const position = [];
  const normal = [];
  const color = [];
  const uvs = [];
  const index = [];
  for (const back of th ? [0, 1] : [0]) {
    const from = back * P.length;
    const s = back ? -1 : 1;
    for (let q = 0; q < P.length; q++) {
      const [i, j] = [q % W, Math.floor(q / W)];
      const n = N[q];
      const l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k++) position.push(P[q][k] + ((s * n[k]) / l) * th * 0.5);
      for (let k = 0; k < 3; k++) normal.push((s * n[k]) / l);
      const c = tint ? tint(i / cols, j / rows, back) : 1;
      if (typeof c === 'number') color.push(c, c, c);
      else color.push(...c);
      uvs.push(...(uv ? uv(i / cols, j / rows, back) : [i / cols, j / rows]));
      if (i && j) {
        const k = from + q;
        if (back) index.push(k, k - W - 1, k - 1, k, k - W, k - W - 1);
        else index.push(k, k - 1, k - W - 1, k, k - W - 1, k - W);
      }
    }
  }
  if (th) {
    const from = P.length;
    const sew = (a, b) => index.push(a, a + from, b + from, a, b + from, b);
    for (let i = 0; i < cols; i++) {
      sew(i, i + 1);
      sew(rows * W + i + 1, rows * W + i);
    }
    if (!round) {
      for (let j = 0; j < rows; j++) {
        sew((j + 1) * W, j * W);
        sew(j * W + cols, (j + 1) * W + cols);
      }
    }
  }
  const g = shapeOf(position, normal, index, uvs);
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

// Shapes joined into one: [[shape, where it goes (or null), tint] …], a tint
// a grey or a colour over its own.
export function joined(parts) {
  const position = [];
  const normal = [];
  const color = [];
  const index = [];
  const v = new THREE.Vector3();
  const q = new THREE.Matrix3();
  for (const [g, m, tint = 1] of parts) {
    const from = position.length / 3;
    const { position: p, normal: n, color: c } = g.attributes;
    if (m) q.getNormalMatrix(m);
    const own = typeof tint === 'number' ? [tint, tint, tint] : tint;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (m) v.applyMatrix4(m);
      position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i);
      if (m) v.applyMatrix3(q).normalize();
      normal.push(v.x, v.y, v.z);
      color.push(own[0] * (c ? c.getX(i) : 1), own[1] * (c ? c.getY(i) : 1), own[2] * (c ? c.getZ(i) : 1));
    }
    const flip = m && m.determinant() < 0;
    const count = g.index ? g.index.count : p.count;
    const at = (i) => from + (g.index ? g.index.getX(i) : i);
    for (let i = 0; i < count; i += 3) index.push(at(i), at(i + (flip ? 2 : 1)), at(i + (flip ? 1 : 2)));
  }
  const g = shapeOf(position, normal, index);
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

// A band along a line of places p, each with the way out of what it lies on
// (n), wide and thick as section says ([across, out] points, all round it).
export function band(line, section, { closed = false, tint = null, across = null } = {}) {
  const N = line.length;
  const M = section.length;
  const d = new THREE.Vector3();
  const side = new THREE.Vector3();
  // Its outside is out whichever way round its section is given, and
  // whichever way across is.
  let flip = section.reduce((s, [x, y], i) => {
    const [a, b] = section[(i + 1) % M];
    return s + x * b - a * y;
  }, 0) > 0;
  if (across) {
    const [a, b] = [line[0].p, line[1].p];
    const n = line[0].n;
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    side.set(n[1] * d.z - n[2] * d.y, n[2] * d.x - n[0] * d.z, n[0] * d.y - n[1] * d.x);
    if (side.x * across[0] + side.y * across[1] + side.z * across[2] < 0) flip = !flip;
  }
  const of = (j) => (flip ? M - 1 - (j % M) : j % M);
  const place = (i, j) => {
    const a = line[closed ? (i + N - 1) % N : Math.max(0, i - 1)].p;
    const b = line[closed ? (i + 1) % N : Math.min(N - 1, i + 1)].p;
    const { p, n, wide = 1, thick = 1 } = line[closed ? i % N : i];
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (across) side.set(...across);
    else side.set(n[1] * d.z - n[2] * d.y, n[2] * d.x - n[0] * d.z, n[0] * d.y - n[1] * d.x).normalize();
    const [u, w] = section[of(j)];
    return [p[0] + side.x * u * wide + n[0] * w * thick, p[1] + side.y * u * wide + n[1] * w * thick, p[2] + side.z * u * wide + n[2] * w * thick];
  };
  const cols = closed ? N : N - 1;
  return sheet(cols, M, (u, v) => place(Math.round(u * cols), Math.round(v * M) % M), { round: closed, tint: tint && ((u, v) => tint(u, of(Math.round(v * M)))) });
}

// Something turned: its outline [r, y] from end to end, whichever way it is
// told, its outside out.
export function lathe(points, n = 36, k = 1) {
  let area = 0;
  const all = [...points, [0, points.at(-1)[1]], [0, points[0][1]]];
  all.forEach(([r, y], i) => {
    const [a, b] = all[(i + 1) % all.length];
    area += r * b - a * y;
  });
  // (A ring's outline comes back near to where it began, off the axis.)
  if (Math.min(points[0][0], points.at(-1)[0]) > 1e-6) {
    area = 0;
    points.forEach(([r, y], i) => {
      const [a, b] = points[(i + 1) % points.length];
      area += r * b - a * y;
    });
  }
  const pts = (area < 0 ? [...points].reverse() : points).map(([r, y]) => new THREE.Vector2(r * k, y * k));
  return new THREE.LatheGeometry(pts, n);
}
