// Shapes for everything on a Real Island that is made, not grown (render/
// life/): boxes with their edges rounded off, things turned on a lathe, bent
// tubes, balls and cloth, each corner carrying what it is made of (matter.js).
// They pile up in one list, to be drawn in one go.
import { HALF, MATTER } from './matter.js';

const { PI, abs, cos, hypot, max, min, sin, sqrt } = Math;

// What a shape is made of, in full. layer: a surface (matter.js MATTER, by
// name); tint: its colour, [r, g, b] in bytes; rough, metal: how rough and
// how metallic; glow: 0 to 1; sway, phase, flutter: how it gives in the wind.
export function made(layer, tint = [HALF, HALF, HALF], { rough = 1, metal = 0, glow = 0, sway = 0, phase = 0, flutter = 0 } = {}) {
  return { layer: typeof layer === 'string' ? MATTER[layer] : layer, tint, rough: min(255, rough * 127.5), metal: metal * 255, glow: sqrt(glow) * 255, sway, phase, flutter };
}
const own = (m, more) => ({ ...m, ...more });

export class Solids {
  constructor() {
    this.wood = { pos: [], nor: [], map: [], tint: [], surf: [], sway: [], idx: [] };
    // Where things are put: turned about y, then moved (place).
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    this.stack = [];
    // Which of a face's edges are free (build.js, for blocks).
    this.edge = 0;
  }

  // Everything until `back` is put at (x, y, z), turned (yaw), leaned (about
  // x, then about z) and sized.
  place(x, y, z, yaw = 0, { lean = 0, tip = 0, size = 1, sx = size, sy = size, sz = size } = {}) {
    this.stack.push(this.m);
    const [cy, sn] = [cos(yaw), sin(yaw)];
    const [cl, sl] = [cos(lean), sin(lean)];
    const [ct, st] = [cos(tip), sin(tip)];
    // R = Ry * Rx * Rz, scaled.
    const r = [
      cy * ct + sn * sl * st, -cy * st + sn * sl * ct, sn * cl,
      cl * st, cl * ct, -sl,
      -sn * ct + cy * sl * st, sn * st + cy * sl * ct, cy * cl,
    ];
    const q = [r[0] * sx, r[1] * sy, r[2] * sz, r[3] * sx, r[4] * sy, r[5] * sz, r[6] * sx, r[7] * sy, r[8] * sz];
    const o = this.m;
    const n = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = o[i * 3] * q[j] + o[i * 3 + 1] * q[3 + j] + o[i * 3 + 2] * q[6 + j];
    for (let i = 0; i < 3; i++) n[9 + i] = o[i * 3] * x + o[i * 3 + 1] * y + o[i * 3 + 2] * z + o[9 + i];
    this.m = n;
    return this;
  }

  back() {
    this.m = this.stack.pop();
    return this;
  }

  // Where a point of what is being put stands on the island.
  world(x, y, z) {
    const m = this.m;
    return [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]];
  }

  v(x, y, z, nx, ny, nz, u, v, mat, sway = mat.sway) {
    const w = this.wood;
    const m = this.m;
    w.pos.push(m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]);
    let a = m[0] * nx + m[1] * ny + m[2] * nz;
    let b = m[3] * nx + m[4] * ny + m[5] * nz;
    let c = m[6] * nx + m[7] * ny + m[8] * nz;
    const l = hypot(a, b, c) || 1;
    a /= l;
    b /= l;
    c /= l;
    w.nor.push(a, b, c);
    w.map.push(u, v);
    w.tint.push(mat.tint[0], mat.tint[1], mat.tint[2], mat.glow);
    w.surf.push(mat.layer, mat.rough, mat.metal, this.edge);
    w.sway.push(sway, mat.phase, mat.flutter);
    return w.pos.length / 3 - 1;
  }

  tri(a, b, c) {
    this.wood.idx.push(a, b, c);
  }

  quad(a, b, c, d) {
    this.wood.idx.push(a, b, c, a, c, d);
  }

  // A box from one corner to the other, its edges rounded off by r. grain:
  // which way its wood's grain runs (0 x, 1 y, 2 z; its longest side if not
  // said). shift: where in its picture it begins.
  box(x0, y0, z0, x1, y1, z1, mat, { r = 0.012, grain = -1, shift = 0, skip = 0 } = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (y1 < y0) [y0, y1] = [y1, y0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
    r = min(r, dx * 0.45, dy * 0.45, dz * 0.45);
    if (grain < 0) grain = dy >= dx && dy >= dz ? 1 : dx >= dz ? 0 : 2;
    const lo = [x0, y0, z0];
    const hi = [x1, y1, z1];
    const f = [];
    // Each face's four corners, drawn in by r from the box's own.
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      for (const s of [0, 1]) {
        const ids = [];
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const p = [0, 0, 0];
          p[a] = s ? hi[a] : lo[a];
          p[b] = i ? hi[b] - r : lo[b] + r;
          p[c] = j ? hi[c] - r : lo[c] + r;
          const n = [0, 0, 0];
          n[a] = s ? 1 : -1;
          // (Its picture: v along the grain, if the face has it.)
          const [ua, va] = grain === b ? [c, b] : grain === c ? [b, c] : [b, c];
          ids.push(this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[ua] + shift, p[va] + shift * 0.7, mat));
        }
        f.push(ids);
        if (skip & (1 << (a * 2 + s))) continue;
        if (s) this.quad(ids[0], ids[1], ids[2], ids[3]);
        else this.quad(ids[3], ids[2], ids[1], ids[0]);
      }
    }
    if (r < 0.0015) return this;
    // Along each edge a strip from face to face, and a bit at each corner.
    // Corner (i, j) of face f[a * 2 + s]: b at i, c at j.
    const at = (a, s, i, j) => f[a * 2 + s][i ? (j ? 2 : 1) : j ? 3 : 0];
    for (let a = 0; a < 3; a++) {
      // (Edges along axis c, between the faces across a and b.)
      const b = (a + 1) % 3;
      for (const s of [0, 1]) {
        for (const t of [0, 1]) {
          const p0 = at(a, s, t, 0);
          const p1 = at(a, s, t, 1);
          const q0 = at(b, t, 0, s);
          const q1 = at(b, t, 1, s);
          if (s === t) this.quad(p0, q0, q1, p1);
          else this.quad(p1, q1, q0, p0);
        }
      }
    }
    for (const i of [0, 1]) {
      for (const j of [0, 1]) {
        for (const k of [0, 1]) {
          const a = at(0, i, j, k);
          const b = at(1, j, k, i);
          const c = at(2, k, i, j);
          if ((i + j + k) % 2) this.tri(a, b, c);
          else this.tri(a, c, b);
        }
      }
    }
    return this;
  }

  // A box as soft as a cushion: its edges rounded off by r all the way round,
  // its top and bottom swelling by `puff`.
  pillow(x0, y0, z0, x1, y1, z1, mat, { r = 0.04, puff = 0, k = 2, n = 2 } = {}) {
    const mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    r = min(r, h[0], h[1], h[2]);
    const line = (a) => {
      const out = [];
      for (let i = 0; i <= k; i++) out.push(-(h[a] - r) - r * Math.tan((PI / 4) * (1 - i / k)));
      const m = max(1, puff ? 4 : h[a] - r > 0.001 ? 1 : 0, n && puff ? n : 0);
      for (let i = 1; i < m; i++) out.push((h[a] - r) * (-1 + (2 * i) / m));
      return [...out, ...out.slice(0, k + 1).map((v) => -v).reverse()];
    };
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      const B = line(b);
      const C = line(c);
      for (const s of [1, -1]) {
        const v0 = this.wood.pos.length / 3;
        for (const u of B) {
          for (const w of C) {
            const q = [0, 0, 0];
            q[a] = s * h[a];
            q[b] = u;
            q[c] = w;
            const inner = q.map((v, i) => max(-(h[i] - r), min(h[i] - r, v)));
            let d = [q[0] - inner[0], q[1] - inner[1], q[2] - inner[2]];
            const l = hypot(...d) || 1;
            d = d.map((v) => v / l);
            const p = [0, 1, 2].map((i) => mid[i] + inner[i] + d[i] * r);
            const nn = [...d];
            if (puff) {
              const [fu, fw] = [(p[0] - mid[0]) / h[0], (p[2] - mid[2]) / h[2]];
              const swell = puff * (1 - fu * fu) * (1 - fw * fw) * ((p[1] - mid[1]) / h[1]);
              p[1] += swell;
              if (abs(d[1]) > 0.5) {
                nn[0] += (d[1] * 2 * fu * (1 - fw * fw) * puff) / h[0];
                nn[2] += (d[1] * 2 * fw * (1 - fu * fu) * puff) / h[2];
              }
            }
            const uv = a === 1 ? [p[0], p[2]] : a === 0 ? [p[2], p[1]] : [p[0], p[1]];
            this.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], uv[0], uv[1], mat);
          }
        }
        const w = C.length;
        for (let i = 0; i + 1 < B.length; i++) {
          for (let j = 0; j + 1 < C.length; j++) {
            const q = v0 + i * w + j;
            if (s > 0) this.quad(q, q + w, q + w + 1, q + 1);
            else this.quad(q, q + 1, q + w + 1, q + w);
          }
        }
      }
    }
    return this;
  }

  // A flat thing of any outline ([x, z] points going round), from y0 to y1,
  // its sides smooth.
  slab(outline, y0, y1, mat, { edge = mat, r = 0 } = {}) {
    const n = outline.length;
    let area = 0;
    outline.forEach(([x, z], i) => {
      const q = outline[(i + 1) % n];
      area += x * q[1] - q[0] * z;
    });
    const O = area > 0 ? outline : [...outline].reverse();
    const mid = O.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
    const out = O.map((p, i) => {
      const a = O[(i + n - 1) % n];
      const b = O[(i + 1) % n];
      const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    for (const s of [1, -1]) {
      const y = s > 0 ? y1 : y0;
      const c = this.v(mid[0], y, mid[1], 0, s, 0, mid[1], mid[0], mat);
      const rim = O.map((p, i) => this.v(p[0] - out[i][0] * r, y, p[1] - out[i][1] * r, 0, s, 0, p[1], p[0], mat));
      for (let i = 0; i < n; i++) s > 0 ? this.tri(c, rim[(i + 1) % n], rim[i]) : this.tri(c, rim[i], rim[(i + 1) % n]);
    }
    let along = 0;
    const ids = [];
    for (let i = 0; i <= n; i++) {
      const p = O[i % n];
      if (i) along += hypot(p[0] - O[i - 1][0], p[1] - O[i - 1][1]);
      const [a, b] = out[i % n];
      ids.push([this.v(p[0] - a * r, y0, p[1] - b * r, a, -0.7 * (r ? 1 : 0), b, y0, along, edge), this.v(p[0], y0 + r, p[1], a, 0, b, y0 + r, along, edge), this.v(p[0], y1 - r, p[1], a, 0, b, y1 - r, along, edge), this.v(p[0] - a * r, y1, p[1] - b * r, a, 0.7 * (r ? 1 : 0), b, y1, along, edge)]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) this.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
    return this;
  }

  // Turned on a lathe about the y axis: a profile of [radius, height], from
  // the bottom up (or round and back inside). ribs: how many, and how deep.
  lathe(profile, mat, { sides = 14, from = 0, to = PI * 2, ribs = 0, deep = 0, mats = null, sway = null, turns = 0, hard = 0.6 } = {}) {
    const n = profile.length;
    const v0 = this.wood.pos.length / 3;
    let along = 0;
    const big = max(...profile.map((p) => p[0]));
    const round_ = turns || max(0.2, big * 2 * PI);
    // Which way it faces between each point and the next.
    const face = [];
    for (let i = 0; i + 1 < n; i++) {
      const dr = profile[i + 1][0] - profile[i][0];
      const dy = profile[i + 1][1] - profile[i][1];
      const l = hypot(dr, dy) || 1;
      face.push([dy / l, -dr / l]);
    }
    const rows = [];
    for (let i = 0; i < n; i++) {
      if (i) along += hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
      const a = face[max(0, i - 1)];
      const b = face[min(n - 2, i)];
      // A sharp turn in it is an edge: two rows there, one facing each way.
      const sharp = a[0] * b[0] + a[1] * b[1] < hard;
      for (const f of sharp ? [a, b] : [[a[0] + b[0], a[1] + b[1]]]) rows.push([profile[i][0], profile[i][1], f[0], f[1], along, i]);
      if (sharp) rows[rows.length - 1].push(true);
    }
    const ring = sides + 1;
    for (const [r, y, nr, ny, l, i] of rows) {
      const m = mats ? mats[i] : mat;
      for (let k = 0; k <= sides; k++) {
        const t = from + ((to - from) * k) / sides;
        const rr = r * (1 + (ribs ? deep * cos(t * ribs) : 0));
        // (Which way a rib's side faces: the slope of it round the ring.)
        const lean = ribs ? (-deep * ribs * sin(t * ribs)) / (1 + deep * cos(t * ribs)) : 0;
        const q = nr / hypot(1, lean);
        this.v(cos(t) * rr, y, sin(t) * rr, (cos(t) + sin(t) * lean) * q, ny, (sin(t) - cos(t) * lean) * q, (k / sides) * round_, l, m, sway ? sway(y) : m.sway);
      }
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      if (rows[i + 1][6]) continue;
      for (let k = 0; k < sides; k++) {
        const a = v0 + i * ring + k;
        if (rows[i][0] > 1e-5) this.tri(a, a + ring, a + 1);
        if (rows[i + 1][0] > 1e-5) this.tri(a + 1, a + ring, a + ring + 1);
      }
    }
    return this;
  }

  // Any rounded thing: at(t, a) says how far out and how high its skin is, t
  // from its foot (0) to its top (1), a round it; tint(t, a) its colour there.
  skin(at, tint, { layer = 'plain', rough = 0.4, metal = 0, sides = 22, rows = 14, glow = 0 } = {}) {
    const p = (t, a) => {
      const [r, y] = at(t, a);
      return [cos(a) * r, y, sin(a) * r];
    };
    const v0 = this.wood.pos.length / 3;
    const e = 0.012;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      // (At its two ends, which way it faces is taken from just inside.)
      const s = max(0.02, min(0.98, t));
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * PI * 2;
        const q = p(t, a);
        const [d0, d1, c0, c1] = [p(s - e, a), p(s + e, a), p(s, a - 0.05), p(s, a + 0.05)];
        const u = [d1[0] - d0[0], d1[1] - d0[1], d1[2] - d0[2]];
        const w = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
        this.v(q[0], q[1], q[2], u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0], a * 0.12, t * 0.3, made(layer, tint(t, a), { rough, metal, glow }));
      }
    }
    const w = sides + 1;
    for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) this.quad(v0 + i * w + k, v0 + (i + 1) * w + k, v0 + (i + 1) * w + k + 1, v0 + i * w + k + 1);
    return this;
  }

  // A cylinder standing up, its rims rounded off by r.
  cyl(x, y0, y1, z, radius, mat, { r = 0.01, sides = 14, top = radius, turns = 0 } = {}) {
    r = min(r, radius * 0.45, (y1 - y0) * 0.45);
    this.place(x, 0, z);
    this.lathe([[0, y0], [radius - r, y0], [radius, y0 + r], [top, y1 - r], [top - r, y1], [0, y1]], mat, { sides, turns });
    return this.back();
  }

  // A ball, or an egg: its radii.
  ball(x, y, z, rx, mat, { ry = rx, rz = rx, sides = 14, rows = 8, bump = null, from = 0, to = PI, mats = null } = {}) {
    const v0 = this.wood.pos.length / 3;
    for (let i = 0; i <= rows; i++) {
      const t = from + ((to - from) * i) / rows;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * PI * 2;
        const n = [sin(t) * cos(a), -cos(t), sin(t) * sin(a)];
        const b = bump ? bump(n[0], n[1], n[2]) : 1;
        this.v(x + n[0] * rx * b, y + n[1] * ry * b, z + n[2] * rz * b, n[0] / rx, n[1] / ry, n[2] / rz, (k / sides) * PI * 2 * rx, (i / rows) * PI * ry, mats ? mats(n) : mat);
      }
    }
    const ring = sides + 1;
    for (let i = 0; i < rows; i++) {
      for (let k = 0; k < sides; k++) {
        const a = v0 + i * ring + k;
        if (i || from > 0.001) this.tri(a, a + ring, a + 1);
        if (i < rows - 1 || to < PI - 0.001) this.tri(a + 1, a + ring, a + ring + 1);
      }
    }
    return this;
  }

  // A tube along a path of points; radii: one, or one for each.
  tube(path, radii, mat, { sides = 8, cap = true, closed = false, flat = 1, tints = null } = {}) {
    const n = path.length;
    const v0 = this.wood.pos.length / 3;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const nrm = (a) => {
      const l = hypot(...a) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const way = (i) => nrm(sub(path[closed ? (i + 1) % n : min(n - 1, i + 1)], path[closed ? (i - 1 + n) % n : max(0, i - 1)]));
    let d = way(0);
    let u = nrm(crs(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    let along = 0;
    const R = (i) => (Array.isArray(radii) ? radii[i % n] : radii);
    const total = closed ? n + 1 : n;
    for (let q = 0; q < total; q++) {
      const i = q % n;
      d = way(i);
      const k0 = u[0] * d[0] + u[1] * d[1] + u[2] * d[2];
      u = nrm([u[0] - d[0] * k0, u[1] - d[1] * k0, u[2] - d[2] * k0]);
      const w = crs(d, u);
      if (q) along += hypot(...sub(path[i], path[(i - 1 + n) % n]));
      const r = R(i);
      const m = tints ? own(mat, { tint: tints[i] }) : mat;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * PI * 2;
        const c = cos(a);
        const s = sin(a) * flat;
        const o = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
        this.v(path[i][0] + o[0] * r, path[i][1] + o[1] * r, path[i][2] + o[2] * r, u[0] * c * flat + w[0] * sin(a), u[1] * c * flat + w[1] * sin(a), u[2] * c * flat + w[2] * sin(a), (k / sides) * max(0.05, r * 2 * PI), along, m);
      }
    }
    const ring = sides + 1;
    for (let i = 0; i + 1 < total; i++) for (let k = 0; k < sides; k++) this.quad(v0 + i * ring + k, v0 + i * ring + k + 1, v0 + (i + 1) * ring + k + 1, v0 + (i + 1) * ring + k);
    if (cap && !closed) {
      for (const [i, s] of [[0, -1], [n - 1, 1]]) {
        if (R(i) < 0.002) continue;
        d = way(i);
        const c0 = this.v(path[i][0], path[i][1], path[i][2], d[0] * s, d[1] * s, d[2] * s, 0, 0, mat);
        const rim = [];
        for (let k = 0; k <= sides; k++) {
          const from = (v0 + i * ring + k) * 3;
          const p = this.wood.pos;
          // (Already where they go: put back as they were.)
          const id = this.v(0, 0, 0, d[0] * s, d[1] * s, d[2] * s, cos((k / sides) * 6.28) * R(i), sin((k / sides) * 6.28) * R(i), mat);
          p[id * 3] = p[from];
          p[id * 3 + 1] = p[from + 1];
          p[id * 3 + 2] = p[from + 2];
          rim.push(id);
        }
        for (let k = 0; k < sides; k++) s > 0 ? this.tri(c0, rim[k], rim[k + 1]) : this.tri(c0, rim[k + 1], rim[k]);
      }
    }
    return this;
  }

  // A sheet over a grid of points at(u, v) (0 to 1 each way), both sides if
  // `both`: a cushion's top, a flag, a page.
  sheet(at, nu, nv, mat, { both = false, wide = 1, long = 1 } = {}) {
    const P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv));
    const ring = nu + 1;
    const nor = (i, j) => {
      const a = P[j * ring + max(0, i - 1)];
      const b = P[j * ring + min(nu, i + 1)];
      const c = P[max(0, j - 1) * ring + i];
      const d = P[min(nv, j + 1) * ring + i];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    };
    for (const s of both ? [1, -1] : [1]) {
      const v0 = this.wood.pos.length / 3;
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i <= nu; i++) {
          const n = nor(i, j);
          const p = P[j * ring + i];
          this.v(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, (i / nu) * wide, (j / nv) * long, mat);
        }
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const a = v0 + j * ring + i;
          if (s > 0) this.quad(a, a + 1, a + ring + 1, a + ring);
          else this.quad(a, a + ring, a + ring + 1, a + 1);
        }
      }
    }
    return this;
  }
}

// A path's points along a curve through a few.
export function curve(points, n) {
  const out = [];
  const m = points.length - 1;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * m;
    const k = min(m - 1, Math.floor(x));
    const t = x - k;
    const [a, b, c, d] = [points[max(0, k - 1)], points[k], points[k + 1], points[min(m, k + 2)]];
    out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  return out;
}
