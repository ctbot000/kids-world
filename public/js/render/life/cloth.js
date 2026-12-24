// What people wear on a Real Island is cut from clay (render/dog-sculpt.js)
// and hung on their joints: this is the tailoring, whatever the garment. Soft
// creases where cloth is pulled or bunched up, hems and collars turned over,
// seams, pockets and prints laid on, and what each point of it moves with.
import * as THREE from '../../../vendor/three.module.js';
import { bakeSurface, occlusion } from '../dog-model.js';
import { clamp, normalAt, Part, smax, smooth } from '../dog-sculpt.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- clay

// The trunk of a body, or a skirt: rings up y, each [y, half width, depth in
// front (+z), depth behind], smooth from one to the next, and flat at both
// ends. round: 2 for an oval, more for a squarer one.
export class Trunk extends Part {
  constructor(rings, o = {}) {
    super(o);
    this.y0 = rings[0][0];
    this.y1 = rings.at(-1)[0];
    this.end = o.end ?? 0.004;
    this.round = o.round ?? 2.35;
    const N = (this.N = 128);
    this.table = new Float64Array((N + 2) * 3);
    let r = 0;
    for (let i = 0; i <= N + 1; i++) {
      const y = this.y0 + ((this.y1 - this.y0) * Math.min(i, N)) / N;
      while (r < rings.length - 2 && rings[r + 1][0] < y) r++;
      const [a, b] = [rings[r], rings[r + 1]];
      const h = b[0] - a[0] || 1;
      const t = clamp((y - a[0]) / h);
      const before = rings[Math.max(0, r - 1)];
      const after = rings[Math.min(rings.length - 1, r + 2)];
      for (let k = 0; k < 3; k++) {
        const m0 = r ? ((b[k + 1] - before[k + 1]) / (b[0] - before[0])) * h : b[k + 1] - a[k + 1];
        const m1 = r < rings.length - 2 ? ((after[k + 1] - a[k + 1]) / (after[0] - a[0])) * h : b[k + 1] - a[k + 1];
        const [t2, t3] = [t * t, t * t * t];
        this.table[i * 3 + k] = (2 * t3 - 3 * t2 + 1) * a[k + 1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * m1;
      }
    }
    const wide = Math.max(...rings.map(([, w, f, b]) => Math.max(w, f, b)));
    this.axis = [0, 1, 0];
    this.c = [0, (this.y0 + this.y1) / 2, 0];
    this.r = Math.hypot(wide, (this.y1 - this.y0) / 2);
  }

  // [half width, depth in front, depth behind] at a height.
  ring(y) {
    const f = clamp((y - this.y0) / (this.y1 - this.y0)) * this.N;
    const i = Math.floor(f);
    const t = f - i;
    const T = this.table;
    return [0, 1, 2].map((k) => T[i * 3 + k] + (T[i * 3 + 3 + k] - T[i * 3 + k]) * t);
  }

  at(x, y, z) {
    const f = clamp((y - this.y0) / (this.y1 - this.y0)) * this.N;
    const i = Math.floor(f);
    const t = f - i;
    const T = this.table;
    const o = i * 3;
    const w = T[o] + (T[o + 3] - T[o]) * t;
    const k = z > 0 ? 1 : 2;
    const d = T[o + k] + (T[o + 3 + k] - T[o + k]) * t;
    const r = Math.sqrt(x * x + z * z);
    const e = this.round;
    const in_ = (Math.abs(x / w) ** e + Math.abs(z / d) ** e) ** (1 / e);
    const side = in_ < 1e-4 ? -Math.min(w, d) : (r - r / in_) * 0.94;
    return smax(side, Math.max(this.y0 - y, y - this.y1), this.end);
  }
}

// Everything beyond a plane: what a garment's openings are cut off by. n: the
// way out of the opening, through the point c.
export class Cut extends Part {
  constructor(c, n, o = {}) {
    super({ cut: true, k: 0.002, ...o });
    const l = Math.hypot(...n);
    this.n = n.map((v) => v / l);
    this.c = c;
    // (Only near its own opening, when it has a radius: a sleeve's cut must
    // not take the skirt off.)
    this.r = 1e3;
    this.reachOf = o.radius ?? Infinity;
    this.d = this.n[0] * c[0] + this.n[1] * c[1] + this.n[2] * c[2];
  }

  at(x, y, z) {
    const { n, c } = this;
    const out = n[0] * x + n[1] * y + n[2] * z - this.d;
    if (this.reachOf === Infinity) return -out;
    const [qx, qy, qz] = [x - c[0] - n[0] * out, y - c[1] - n[1] * out, z - c[2] - n[2] * out];
    return Math.max(-out, Math.hypot(qx, qy, qz) - this.reachOf);
  }
}

// ---------------------------------------------------------------- creases

// A crease: a soft ridge in cloth from a to b (bowed out by bow), w wide and h
// high, with a hollow either side of it, dying away at its ends.
export const crease = (a, b, w, h, bow = [0, 0, 0]) => {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const mid = [a[0] + ab[0] / 2 + bow[0], a[1] + ab[1] / 2 + bow[1], a[2] + ab[2] / 2 + bow[2]];
  const reach = Math.sqrt(l2) / 2 + Math.hypot(...bow) + w * 3.2;
  return (x, y, z, n, out) => {
    const far = (x - mid[0]) ** 2 + (y - mid[1]) ** 2 + (z - mid[2]) ** 2;
    if (far > reach * reach) return;
    const t = clamp(((x - a[0]) * ab[0] + (y - a[1]) * ab[1] + (z - a[2]) * ab[2]) / l2);
    const q = 4 * t * (1 - t);
    let vx = x - a[0] - ab[0] * t - bow[0] * q;
    let vy = y - a[1] - ab[1] * t - bow[1] * q;
    let vz = z - a[2] - ab[2] * t - bow[2] * q;
    const vn = vx * n[0] + vy * n[1] + vz * n[2];
    if (Math.abs(vn) > 0.045) return;
    vx -= n[0] * vn;
    vy -= n[1] * vn;
    vz -= n[2] * vn;
    const d = Math.sqrt(vx * vx + vy * vy + vz * vz);
    ridge(d, w, h * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.8, vx / (d || 1), vy / (d || 1), vz / (d || 1), out);
  };
};

// A crease round a limb: o, a point of its middle, and u the way along it; s
// how far along it is, tilted by tilt towards the way `mid`, where it is
// highest, and gone span round from there.
export const bunch = (o, u, s, mid, w, h, { tilt = 0, span = 1.4, r = 0.2 } = {}) => {
  const l = Math.hypot(...mid);
  const m = mid.map((v) => v / l);
  return (x, y, z, n, out) => {
    const [qx, qy, qz] = [x - o[0], y - o[1], z - o[2]];
    const along = qx * u[0] + qy * u[1] + qz * u[2];
    if (Math.abs(along - s) > w * 3 + Math.abs(tilt)) return;
    const [rx, ry, rz] = [qx - u[0] * along, qy - u[1] * along, qz - u[2] * along];
    const rad = Math.hypot(rx, ry, rz);
    if (rad > r) return;
    const c = (rx * m[0] + ry * m[1] + rz * m[2]) / (rad || 1);
    const round = Math.acos(clamp(c, -1, 1)) / span;
    if (round >= 1) return;
    const d = along - s - tilt * c;
    const way = Math.sign(d) || 1;
    ridge(Math.abs(d), w, h * (1 - round * round) ** 1.5, u[0] * way, u[1] * way, u[2] * way, out);
  };
};

function ridge(d, w, h, gx, gy, gz, out) {
  const x = d / w;
  if (x > 3) return;
  const g = Math.exp(-x * x);
  const e = (x - 1.7) / 0.75;
  const dip = Math.exp(-e * e);
  out.h += h * (g - 0.42 * dip);
  const slope = (h / w) * (-2 * x * g + 0.42 * 2 * (e / 0.75) * dip);
  out.x += gx * slope;
  out.y += gy * slope;
  out.z += gz * slope;
}

// ---------------------------------------------------------------- sewing

// A garment being made: shapes gathered up, each point with its colour (a part
// of the cloth's own) and the bones it moves with.
export class Sewing {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.bones = [];
    this.weights = [];
    this.index = [];
  }

  // Puts in a point, with what it moves with: weigh(x, y, z) gives [[bone, how
  // much] …].
  point(p, n, c, w) {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    if (typeof c === 'number') this.color.push(c, c, c);
    else this.color.push(c[0], c[1], c[2]);
    const list = w.filter(([, k]) => k > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = list.reduce((s, [, k]) => s + k, 0) || 1;
    for (let i = 0; i < 4; i++) {
      this.bones.push(list[i]?.[0] ?? 0);
      this.weights.push(list[i] ? list[i][1] / sum : 0);
    }
    return this.position.length / 3 - 1;
  }

  get count() {
    return this.position.length / 3;
  }

  // The skin of a sculpture: cell, how fine; creases in it; cuts, the
  // openings, which are hollowed a little; paint(x, y, z, n) a colour or a grey.
  skin(parts, cell, { creases = [], cuts = [], paint = null, weigh, mirrored = false, grid = {}, deep = 0.02, shade = 1 }) {
    const m = bakeSurface([...parts, ...cuts], { x: cell, y: cell, z: cell, margin: cell * 2, ...grid }, { mirrored });
    const at = this.count;
    const out = { h: 0, x: 0, y: 0, z: 0 };
    for (let i = 0; i < m.count; i++) {
      const p = [m.points[i * 3], m.points[i * 3 + 1], m.points[i * 3 + 2]];
      const n = [m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]];
      let dark = 1;
      // (Inside an opening: in, and in the dark.)
      let open = null;
      for (const c of cuts) {
        if (c.bare ? c.bare(p, n, cell) : -c.at(...p) > -cell * 0.6 && n[0] * c.n[0] + n[1] * c.n[1] + n[2] * c.n[2] > 0.6) open = c;
      }
      const w = weigh(p[0], p[1], p[2], n);
      if (open?.bare) {
        dark = 0.3;
      } else if (open) {
        for (let k = 0; k < 3; k++) p[k] -= open.n[k] * deep + (p[k] - open.c[k]) * 0.08;
        dark = 0.12;
      } else {
        out.h = out.x = out.y = out.z = 0;
        for (const c of creases) c(p[0], p[1], p[2], n, out);
        const ao = shade ? 1 - (1 - occlusion([m.sculpture], p[0], p[1], p[2], n)) * shade : 1;
        // (In the bottom of a crease it is a little darker, too.)
        dark = ao * clamp(1 + out.h * 28, 0.72, 1.06);
        for (let k = 0; k < 3; k++) p[k] += n[k] * out.h;
        n[0] -= out.x;
        n[1] -= out.y;
        n[2] -= out.z;
        const l = Math.hypot(...n) || 1;
        for (let k = 0; k < 3; k++) n[k] /= l;
      }
      const c = paint?.(p[0], p[1], p[2], n) ?? 1;
      this.point(p, n, typeof c === 'number' ? c * dark : c.map((v) => v * dark), w);
    }
    for (const t of m.tris) this.index.push(t + at);
    return m.sculpture;
  }

  // A shape of any other kind, put where it goes by a matrix.
  add(g, matrix, c, weigh) {
    const at = this.count;
    const { position, normal, color, index } = g.attributes ? { ...g.attributes, index: g.index } : g;
    const q = new THREE.Matrix3().getNormalMatrix(matrix);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(q).normalize();
      const own = typeof c === 'function' ? c(p.x, p.y, p.z, n) : c;
      const tint = color ? [color.getX(i), color.getY(i), color.getZ(i)].map((v, k) => v * (typeof own === 'number' ? own : own[k])) : own;
      this.point([p.x, p.y, p.z], [n.x, n.y, n.z], tint, weigh(p.x, p.y, p.z));
    }
    if (index) for (let i = 0; i < index.count; i++) this.index.push(index.getX(i) + at);
    else for (let i = 0; i < position.count; i++) this.index.push(i + at);
    return this;
  }

  // A strip swept along points (each { p, n: the way out of the cloth }), its
  // section given as [out across, out from the cloth] points; closed: end to end.
  sweep(line, section, c, weigh, { closed = false, across = null } = {}) {
    const at = this.count;
    const m = section.length;
    const N = line.length;
    const pts = [];
    const d = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const a = line[closed ? (i + N - 1) % N : Math.max(0, i - 1)].p;
      const b = line[closed ? (i + 1) % N : Math.min(N - 1, i + 1)].p;
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const n = line[i].n;
      if (line[i].a) side.set(...line[i].a);
      else if (across) side.set(...across);
      else side.set(...n).cross(d).normalize();
      pts.push(section.map(([u, v]) => [line[i].p[0] + side.x * u + n[0] * v, line[i].p[1] + side.y * u + n[1] * v, line[i].p[2] + side.z * u + n[2] * v]));
    }
    // Which way each face of it looks, from its own points.
    const mid = pts.map((row) => row.reduce((s, p) => [s[0] + p[0] / m, s[1] + p[1] / m, s[2] + p[2] / m], [0, 0, 0]));
    const nor = [];
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const before = pts[closed ? (i + N - 1) % N : Math.max(0, i - 1)];
      const after = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
      for (let j = 0; j < m; j++) {
        const [a, b] = [pts[i][(j + m - 1) % m], pts[i][(j + 1) % m]];
        e1.set(after[j][0] - before[j][0], after[j][1] - before[j][1], after[j][2] - before[j][2]);
        e2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        e1.cross(e2).normalize();
        const p = pts[i][j];
        if (e1.x * (p[0] - mid[i][0]) + e1.y * (p[1] - mid[i][1]) + e1.z * (p[2] - mid[i][2]) < 0) e1.negate();
        nor.push([e1.x, e1.y, e1.z]);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < m; j++) {
        const p = pts[i][j];
        this.point(p, nor[i * m + j], typeof c === 'function' ? c(i, j) : c, weigh(line[i].p[0], line[i].p[1], line[i].p[2], line[i].n));
      }
    }
    const last = closed ? N : N - 1;
    for (let i = 0; i < last; i++) {
      for (let j = 0; j < m; j++) {
        const i1 = (i + 1) % N;
        const j1 = (j + 1) % m;
        const q = [at + i * m + j, at + i1 * m + j, at + i1 * m + j1, at + i * m + j1];
        // Whichever way round looks out.
        const P = (k) => pts[Math.floor((k - at) / m)][(k - at) % m];
        const [A, B, D] = [P(q[0]), P(q[1]), P(q[3])];
        e1.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
        e2.set(D[0] - A[0], D[1] - A[1], D[2] - A[2]);
        e1.cross(e2);
        const o = nor[i * m + j];
        if (e1.x * o[0] + e1.y * o[1] + e1.z * o[2] >= 0) this.index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        else this.index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      }
    }
    return this;
  }

  // A thin sheet laid over a sculpture: rows by cols points, each found by
  // spot(u, v) (u across, v up, 0 to 1) → { p, n } or null, th thick, its
  // edges sewn down.
  patch(cols, rows, spot, th, c, weigh) {
    const at = this.count;
    const got = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const { p, n } = spot(i / cols, j / rows);
        const edge = i === 0 || j === 0 || i === cols || j === rows ? 0.15 : 1;
        got.push(p.map((v, k) => v + n[k] * th * edge));
        this.point(got.at(-1), n, typeof c === 'function' ? c(i / cols, j / rows) : c, weigh(p[0], p[1], p[2], n));
      }
    }
    const W = cols + 1;
    const [a, b, d] = [got[0], got[1], got[W]];
    const face = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V(d[0] - a[0], d[1] - a[1], d[2] - a[2]));
    const n = this.normal.slice(at * 3, at * 3 + 3);
    const flip = face.x * n[0] + face.y * n[1] + face.z * n[2] < 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const q = [at + j * W + i, at + j * W + i + 1, at + (j + 1) * W + i + 1, at + (j + 1) * W + i];
        if (flip) this.index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        else this.index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    }
    return this;
  }

  // Everything so far, as one shape. matrix: moved by it, first.
  done(matrix = null) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bones, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4));
    g.setIndex(this.index);
    if (matrix) g.applyMatrix4(matrix);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- finding places

// Where a line from p along d first meets a sculpture, and the way out there.
export function onto(sculpture, p, d, far = 0.6) {
  let t = 0;
  for (let i = 0; i < 60 && t < far; i++) {
    const h = sculpture.at(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t);
    if (h < 2e-5) break;
    t += Math.max(h * 0.9, 1e-5);
  }
  const q = [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  return { p: q, n: normalAt(sculpture, ...q, 0.003) };
}

// Where a line from a place inside a sculpture comes out of it.
export function outOf(sculpture, p, d) {
  let t = 0;
  for (let i = 0; i < 60; i++) {
    const h = sculpture.at(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t);
    if (h > -2e-5) break;
    t += Math.max(-h * 0.9, 1e-5);
  }
  const q = [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  return { p: q, n: normalAt(sculpture, ...q, 0.003) };
}

// The edge of a sculpture round an opening: N points, from the middle c
// outwards in the plane of u and v, starting at u.
// An opening for a neck to come up through: an oval r = [half width, half
// depth] about c, up along an axis that leans forward by lean, from deep under c.
export class Hole extends Part {
  constructor(c, r, { deep = 0.07, lean = 0, ...o } = {}) {
    super({ cut: true, k: 0.002, ...o });
    this.c = c;
    this.a = r;
    this.deep = deep;
    this.r = 1e3;
    this.n = [0, Math.cos(lean), Math.sin(lean)];
    this.f = [0, -Math.sin(lean), Math.cos(lean)];
  }

  // A point as [across, forwards, up its axis], and back.
  in(x, y, z) {
    const { c, f, n } = this;
    const [dy, dz] = [y - c[1], z - c[2]];
    return [x - c[0], dy * f[1] + dz * f[2], dy * n[1] + dz * n[2]];
  }

  out(u, v, w) {
    const { c, f, n } = this;
    return [c[0] + u, c[1] + f[1] * v + n[1] * w, c[2] + f[2] * v + n[2] * w];
  }

  at(x, y, z) {
    const { a } = this;
    const [u, v, w] = this.in(x, y, z);
    // (Narrower the deeper it goes, so it never comes out through the back.)
    const s = Math.max(0.2, 1 + (Math.min(0, w) / this.deep) * 0.65);
    return Math.max((Math.hypot(u / a[0], v / a[1]) - s) * Math.min(...a), -this.deep - w);
  }

  // Whether a point of what is left is on its wall or its floor.
  bare(p, n, cell) {
    if (this.at(...p) > cell * 0.6) return false;
    const [u, v, w] = this.in(...p);
    const l = Math.hypot(u / this.a[0], v / this.a[1]) || 1;
    const nv = n[1] * this.f[1] + n[2] * this.f[2];
    return ((n[0] * u) / this.a[0] + (nv * v) / this.a[1]) / l < -0.5 || (n[1] > 0.6 && w < cell - this.deep);
  }
}
// The edge of such a hole in a sculpture, all the way round: where its wall
// comes out through the top. Each point: p, n (the way out of the cloth), a
// (along the cloth, away from the hole).
export function rimOf(sculpture, hole, N = 44, top = 0.2) {
  return Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const [u, v] = [Math.cos(a) * hole.a[0], Math.sin(a) * hole.a[1]];
    let w = top;
    for (let q = 0; q < 90 && w > -hole.deep; q++) {
      const h = sculpture.at(...hole.out(u, v, w));
      if (h < 2e-5) break;
      w -= Math.max(h * 0.7, 1e-5);
    }
    const p = hole.out(u, v, w);
    const n = normalAt(sculpture, ...p, 0.006);
    const o = [Math.cos(a), Math.sin(a) * hole.f[1] - 0.3 * hole.n[1], Math.sin(a) * hole.f[2] - 0.3 * hole.n[2]];
    const k = o[0] * n[0] + o[1] * n[1] + o[2] * n[2];
    const t = o.map((e, q) => e - n[q] * k);
    const l = Math.hypot(...t) || 1;
    return { p, n, a: t.map((e) => e / l) };
  });
}

export function edgeOf(sculpture, c, u, v, N = 40) {
  return Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const d = [0, 1, 2].map((k) => u[k] * Math.cos(a) + v[k] * Math.sin(a));
    let r = 0;
    for (let q = 0; q < 50; q++) {
      const h = sculpture.at(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r);
      if (h > -2e-5) break;
      r += Math.max(-h * 0.9, 1e-5);
    }
    return { p: [0, 1, 2].map((k) => c[k] + d[k] * r), n: d };
  });
}

// Along a few points, in even steps, as a smooth curve.
export function through(points, n) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal');
  return Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n).toArray());
}

export { smooth };
