// Dreamcatchers as real ones look (blocks.js DREAMCATCHERS), each of its own
// kind: a hoop bound with suede (or bent of twigs, or of gold), a web of thread
// knotted in it the way they are really woven (webOf), beads and a charm in the
// web, and cords hanging from it with beads and feathers on, stirring in the
// air.
//
// Each is laid out as seen from the front, in blocks: x to the right, y up from
// the floor of its cell, and z out from the wall. turned() then puts it in its
// cell as all furniture is, its back to the wall at +z (shared/furniture.js).
// Everything about one is in three meshes at most: what the hoop is bound with,
// the feathers, and all the rest (each of its parts as rough and as much a
// metal as it says). What stirs is stirred by their shaders.
import * as THREE from '../../vendor/three.module.js';
import { Rng } from '../shared/rng.js';
import { ROLL_OFF } from './sweets/glaze.js';
import { litByStudio, toyFinish, ToyMaterial } from './toon.js';

// The hoop: its middle, how big, how thick, and how far out from the wall.
const HOOP = { y: 0.655, r: 0.25, thick: 0.0135, out: 0.042 };
// Where it hangs from; and all of it then made as big as its cell has room for,
// hung from there.
const NAIL = 0.948;
const SIZE = 1.125;
const TOP = 0.985;
const high = (y) => TOP - (NAIL - y) * SIZE;

// What its parts are made of: how rough, and how much a metal.
const OF = { thread: [0.55, 0], cord: [0.8, 0], glass: [0.06, 0], pearl: [0.22, 0], wood: [0.6, 0], bark: [0.95, 0], leaf: [0.6, 0], silver: [0.24, 1], gold: [0.2, 1], stone: [0.35, 0], quill: [0.45, 0], shell: [0.35, 0], beaten: [0.3, 0.5] };

// ---------------------------------------------------------------- shapes

const linear = (c) => new THREE.Color(c);

// A shape being put together: triangles with a colour, a stuff, and how they
// stir ([x, y of what they hang from, a phase, 0: with the hoop, 1: on a cord,
// 2: a feather, turning as well]).
class Shape {
  constructor() {
    Object.assign(this, { pos: [], nor: [], col: [], uv: [], stuff: [], sway: [], index: [], hang: [0, 0, 0, 0] });
  }

  vertex(p, n, c, of, uv = [0, 0]) {
    this.pos.push(...p);
    this.nor.push(...n);
    this.col.push(c.r, c.g, c.b);
    this.stuff.push(...of);
    this.uv.push(...uv);
    this.sway.push(...this.hang);
    return this.pos.length / 3 - 1;
  }

  // Rows of `across` points each, joined into a sheet (round: its last point
  // of a row to its first).
  sheet(from, rows, across, round = true) {
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < across - (round ? 0 : 1); i++) {
        const [a, b] = [from + j * across + i, from + j * across + ((i + 1) % across)];
        this.index.push(a, b, a + across, b, b + across, a + across);
      }
    }
  }

  // A tube along points: r its radius there (a number, or of how far along),
  // colour the same way. closed: round to where it began. uvs: [turns along].
  tube(points, r, colour, of, { sides = 6, closed = false, along = 0 } = {}) {
    const n = points.length;
    const rad = typeof r === 'function' ? r : () => r;
    const tint = typeof colour === 'function' ? colour : () => colour;
    const from = this.pos.length / 3;
    const rows = closed ? n + 1 : n;
    let side = null;
    // (A seam where the pattern along it begins again: one more point round.)
    const across = along ? sides + 1 : sides;
    for (let j = 0; j < rows; j++) {
      const p = points[j % n];
      const [a, b] = closed ? [points[(j - 1 + n) % n], points[(j + 1) % n]] : [points[Math.max(0, j - 1)], points[Math.min(n - 1, j + 1)]];
      const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      // Across it, the way it was across the point before.
      side ??= new THREE.Vector3(0, 0, 1);
      side = side.clone().addScaledVector(t, -side.dot(t));
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0).addScaledVector(t, -t.x);
      side.normalize();
      const up = new THREE.Vector3().crossVectors(t, side);
      const k = j / (rows - 1);
      const c = tint(k);
      for (let i = 0; i < across; i++) {
        const w = (i / sides) * Math.PI * 2;
        const dir = side.clone().multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w));
        const q = rad(k, w);
        this.vertex([p[0] + dir.x * q, p[1] + dir.y * q, p[2] + dir.z * q], dir.toArray(), c, of, [k * along + i / sides, i / sides]);
      }
    }
    this.sheet(from, rows, across, !along);
  }

  // A ball, squashed as asked.
  ball(x, y, z, r, colour, of, { sx = 1, sy = 1, sz = 1, round = 10, high = 7 } = {}) {
    const from = this.pos.length / 3;
    for (let j = 0; j <= high; j++) {
      const a = (j / high) * Math.PI;
      for (let i = 0; i < round; i++) {
        const b = (i / round) * Math.PI * 2;
        const n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
        const nn = new THREE.Vector3(n[0] / sx, n[1] / sy, n[2] / sz).normalize();
        this.vertex([x + n[0] * r * sx, y + n[1] * r * sy, z + n[2] * r * sz], nn.toArray(), colour, of);
      }
    }
    for (let j = 0; j < high; j++) {
      for (let i = 0; i < round; i++) {
        const [a, b] = [from + j * round + i, from + j * round + ((i + 1) % round)];
        // (No more than there is at its poles.)
        if (j < high - 1) this.index.push(b, b + round, a + round);
        if (j) this.index.push(a, b, a + round);
      }
    }
  }

  // A flat outline ([x, y] points, going round anticlockwise) as a plate of
  // some thickness, its edges worn round.
  plate(outline, z, thick, colour, of) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const bevel = thick * 0.42;
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
    const [p, n] = [g.attributes.position, g.attributes.normal];
    const from = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) this.vertex([p.getX(i), p.getY(i), z + bevel + p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], colour, of);
    for (let i = 0; i < p.count; i++) this.index.push(from + i);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    // Turned round to face the way furniture does, its back to the wall.
    for (let i = 0; i < n; i++) {
      this.pos[i * 3] *= -SIZE;
      this.pos[i * 3 + 1] = high(this.pos[i * 3 + 1]);
      this.pos[i * 3 + 2] = 0.5 - this.pos[i * 3 + 2] * SIZE;
      this.nor[i * 3] *= -1;
      this.nor[i * 3 + 2] *= -1;
      this.sway[i * 4] *= -SIZE;
      this.sway[i * 4 + 1] = high(this.sway[i * 4 + 1]);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aStuff', new THREE.Float32BufferAttribute(this.stuff, 2));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 4));
    g.setIndex(this.index);
    return g;
  }

  get empty() {
    return !this.index.length;
  }
}

// ---------------------------------------------------------------- hoop and web

// The points of an outline, `n` of them the same way apart all along it.
function evenly(curve, n) {
  const fine = Array.from({ length: 720 }, (_, i) => curve(i / 720));
  const far = [0];
  for (let i = 1; i <= fine.length; i++) {
    const [a, b] = [fine[i - 1], fine[i % fine.length]];
    far.push(far[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const out = [];
  for (let k = 0, i = 0; k < n; k++) {
    const want = (k / n) * far.at(-1);
    while (far[i + 1] < want) i++;
    const f = (want - far[i]) / (far[i + 1] - far[i]);
    const [a, b] = [fine[i], fine[(i + 1) % fine.length]];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}
const circle = (r, cx = 0, cy = HOOP.y) => (u) => [cx + r * Math.sin(u * Math.PI * 2), cy + r * Math.cos(u * Math.PI * 2)];
const heart = (r) => (u) => {
  const t = u * Math.PI * 2;
  return [r * 1.08 * Math.sin(t) ** 3, HOOP.y + (r / 16) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.4)];
};

// The web, as it is woven: the thread goes round the hoop from knot to knot,
// and then round and round inside, each time caught on the middle of every
// thread of the round before and pulled in towards the middle. Rounds of
// knots, the first on the hoop.
function webOf(ring, [cx, cy], rounds, pull) {
  const all = [ring];
  for (let r = 0; r < rounds; r++) {
    const last = all.at(-1);
    all.push(
      last.map(([x, y], i) => {
        const [x2, y2] = last[(i + 1) % last.length];
        const k = typeof pull === 'function' ? pull(r, i) : pull;
        return [(x + x2) / 2 + (cx - (x + x2) / 2) * k, (y + y2) / 2 + (cy - (y + y2) / 2) * k];
      }),
    );
  }
  return all;
}

const THREAD = 0.0026;
function weave(s, web, colour, [cx, cy], hoop = true) {
  const tint = typeof colour === 'function' ? colour : () => colour;
  const z = HOOP.out;
  const n = web[0].length;
  for (let r = 0; r + 1 < web.length; r++) {
    const c = tint(r / (web.length - 1));
    for (let i = 0; i < n; i++) {
      const [a, k, b] = [web[r][i], web[r + 1][i], web[r][(i + 1) % n]];
      // Hanging in a little from straight, and over and under by turns.
      const bow = (p, q) => [(p[0] + q[0]) / 2 + (cx - (p[0] + q[0]) / 2) * 0.035, (p[1] + q[1]) / 2 + (cy - (p[1] + q[1]) / 2) * 0.035];
      const lift = r % 2 ? 0.0016 : -0.0016;
      s.tube([[...a, z - lift], [...bow(a, k), z], [...k, z + lift]], THREAD, c, OF.thread, { sides: 4 });
      s.tube([[...k, z + lift], [...bow(k, b), z], [...b, z - lift]], THREAD, c, OF.thread, { sides: 4 });
      // The knot.
      if (r) s.ball(...a, z, THREAD * 1.75, c, OF.thread, { round: 5, high: 3 });
    }
  }
  const last = web.at(-1);
  for (let i = 0; i < n; i++) s.tube([[...last[i], z], [...last[(i + 1) % n], z]], THREAD, tint(1), OF.thread, { sides: 4 });
  // Where it goes round the hoop.
  if (!hoop) return;
  for (let i = 0; i < n; i++) {
    const [x, y] = web[0][i];
    const [px, py] = web[0][(i + n - 1) % n];
    const [nx, ny] = web[0][(i + 1) % n];
    const t = new THREE.Vector2(nx - px, ny - py).normalize();
    for (const off of [-0.0035, 0.0035]) {
      const r = HOOP.thick + THREAD * 0.6;
      const loop = Array.from({ length: 8 }, (_, k) => {
        const w = (k / 8) * Math.PI * 2;
        return [x + t.x * off - t.y * Math.cos(w) * r, y + t.y * off + t.x * Math.cos(w) * r, z + Math.sin(w) * r];
      });
      s.tube(loop, THREAD, tint(0), OF.thread, { sides: 3, closed: true });
    }
  }
}

// ---------------------------------------------------------------- charms

const star = (x, y, r, points = 5, inner = 0.42, turn = 0) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const a = Math.PI / 2 + turn + (i / (points * 2)) * Math.PI * 2;
    const q = i % 2 ? r * inner : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  });

// A moon of beaten silver, its back along the hoop on the left, its horns
// towards the right: between a circle of R round the hoop's middle and one of r
// round (at, there), swelling out in the middle, the marks of the hammer on it.
function moon(s, R, r, at, z, colour) {
  const [rows, across] = [72, 9];
  const from = 0.6;
  const start = Math.atan2(R * Math.sin(from), R * Math.cos(from) - at);
  const place = (j, i) => {
    const [a, b] = [from + (j / (rows - 1)) * (Math.PI * 2 - 2 * from), start + (j / (rows - 1)) * (Math.PI * 2 - 2 * start)];
    const f = i / (across - 1);
    const [x0, y0, x1, y1] = [R * Math.cos(a), R * Math.sin(a), at + r * Math.cos(b), r * Math.sin(b)];
    const wide = Math.hypot(x1 - x0, y1 - y0);
    const [x, y] = [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
    const dent = noise(x * 95 + 40, y * 95 + 40);
    return new THREE.Vector3(x, HOOP.y + y, z + Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)) * wide * 0.2 + dent * 0.0022 * Math.min(1, wide * 14));
  };
  const first = s.pos.length / 3;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < across; i++) {
      const along = place(Math.min(rows - 1, j + 1), i).sub(place(Math.max(0, j - 1), i));
      const over = place(j, Math.min(across - 1, i + 1)).sub(place(j, Math.max(0, i - 1)));
      const n = new THREE.Vector3().crossVectors(over, along).normalize();
      s.vertex(place(j, i).toArray(), (n.z < 0 ? n.negate() : n).toArray(), colour, OF.beaten);
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < across - 1; i++) {
      const a = first + j * across + i;
      s.index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
}

// A flake of snow: six arms with twigs, of ice.
function flake(s, x, y, z, r, colour) {
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 3;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    s.tube([[x, y, z], [x + dx * r, y + dy * r, z]], (t) => 0.0062 * (1 - 0.45 * t), colour, OF.glass, { sides: 6 });
    for (const [at, len] of [[0.42, 0.36], [0.7, 0.24]]) {
      for (const side of [-1, 1]) {
        const b = a + side * (Math.PI / 3);
        const [px, py] = [x + dx * r * at, y + dy * r * at];
        s.tube([[px, py, z], [px + Math.cos(b) * r * len, py + Math.sin(b) * r * len, z]], (t) => 0.0045 * (1 - 0.5 * t), colour, OF.glass, { sides: 5 });
      }
    }
    s.ball(x + dx * r, y + dy * r, z, 0.0062, colour, OF.glass, { round: 8, high: 6 });
  }
  s.ball(x, y, z + 0.002, 0.012, colour, OF.glass, { sz: 0.7 });
}

// A scallop's shell, its ribs fanning out from the top it hangs by.
function scallop(s, x, y, z, r, light, dark) {
  const from = s.pos.length / 3;
  const [rows, across] = [8, 29];
  for (let j = 0; j < rows; j++) {
    const k = j / (rows - 1);
    for (let i = 0; i < across; i++) {
      const f = i / (across - 1);
      const a = -Math.PI / 2 + (f - 0.5) * 2.5;
      const rib = Math.cos(f * (across - 1) * Math.PI);
      const q = r * (0.1 + 0.9 * k) * (1 + 0.04 * rib * k) * (1 - 0.16 * Math.abs(f - 0.5) * 2);
      const bulge = Math.sin(Math.min(1, k * 1.02) * Math.PI * 0.62) * (1 - ((f - 0.5) * 2) ** 2 * 0.65);
      const n = new THREE.Vector3(Math.cos(a) * (k - 0.35) + Math.sin(a) * rib * 0.1, Math.sin(a) * (k - 0.35), 1).normalize();
      const c = light.clone().lerp(dark, Math.max(0, 0.32 * (0.5 - 0.5 * rib) + 0.4 * Math.max(0, Math.sin(k * 19)) * k));
      s.vertex([x + Math.cos(a) * q, y + Math.sin(a) * q, z + r * 0.3 * bulge + rib * 0.0009 * k], n.toArray(), c, OF.shell);
    }
  }
  // (Wound the other way: its rows go outwards from left to right.)
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < across - 1; i++) {
      const a = from + j * across + i;
      s.index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  s.ball(x, y - r * 0.02, z + 0.003, r * 0.17, dark, OF.shell, { sx: 1.5, sz: 0.6, round: 8, high: 6 });
}

// A starfish: five fat arms, a row of bumps down each.
function starfish(s, x, y, z, r, colour, pale) {
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k * Math.PI * 2) / 5;
    const p = (t) => [x + Math.cos(a + 0.12 * t) * r * t, y + Math.sin(a + 0.12 * t) * r * t, z + 0.002 * (1 - t)];
    s.tube([0, 0.2, 0.4, 0.6, 0.8, 0.94, 1].map(p), (t) => r * (0.24 * (1 - t) ** 0.75 + 0.035), colour, OF.stone, { sides: 8 });
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const q = p(t);
      s.ball(q[0], q[1], q[2] + r * (0.24 * (1 - t) ** 0.75 + 0.035) * 0.95, r * 0.045, pale, OF.stone, { round: 5, high: 4 });
    }
  }
  s.ball(x, y, z + 0.002, r * 0.26, colour, OF.stone, { sz: 0.85 });
}

// A leaf on its stalk, from (x, y) out along angle a, folded a little.
function leaf(s, x, y, z, a, len, colour) {
  const from = s.pos.length / 3;
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const rows = 7;
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1);
    const w = len * 0.27 * Math.sin(Math.PI * t ** 0.8) ** 0.9;
    const c = colour.clone().multiplyScalar(0.8 + 0.35 * t);
    for (const side of [-1, 0, 1]) {
      const zz = z + 0.006 * Math.sin(t * 2.6) + (side ? 0.0045 * (w / (len * 0.27)) : 0);
      s.vertex([x + dx * len * t - dy * w * side, y + dy * len * t + dx * w * side, zz], new THREE.Vector3(dy * side * 0.4, -dx * side * 0.4, 1).normalize().toArray(), side ? c : c.clone().multiplyScalar(1.25), OF.leaf);
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (const i of [0, 1]) {
      const p = from + j * 3 + i;
      s.index.push(p, p + 3, p + 1, p + 1, p + 3, p + 4);
    }
  }
}

// ---------------------------------------------------------------- feathers

// The feathers' picture: every kind a design has, side by side, each drawn
// barb by barb, its quill down the middle and its tip at the bottom.
const FEATHER = { w: 112, h: 512 };
const hash = (a, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const noise = (x, y) => {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(0, 1, x - xi), smooth(0, 1, y - yi)];
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * fx;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * fx;
  return a + (b - a) * fy;
};

const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// What colour a feather is where its barb leaves the quill at b (0: the top,
// 1: the tip), e of the way out to its edge.
const COATS = {
  plain: ({ base, tip }, b) => mix(base, tip, smooth(0.25, 1, b)),
  // Bars across it, as a hawk's or a turkey's.
  bars: ({ base, tip, ink }, b, e) => mix(mix(base, tip, smooth(0.6, 0.98, b)), ink, smooth(0.35, 0.6, Math.sin(b * 44 + noise(b * 9, e * 3) * 1.6)) * (0.85 - 0.25 * e) * (1 - smooth(0.86, 0.9, b))),
  // Rows of white spots, as a guinea fowl's.
  spots: ({ base, tip, ink }, b, e, side) => {
    const [u, v] = [b * 20, e * 3.1 + side * 0.4];
    const row = Math.floor(v);
    const at = u + (row % 2) * 0.5;
    const d = Math.hypot((at - Math.floor(at) - 0.5) * 1.05, v - row - 0.5);
    return mix(mix(base, tip, smooth(0.4, 1, b)), ink, 1 - smooth(0.2, 0.31, d));
  },
  // The end of it dipped in gold.
  dipped: ({ base, tip, ink }, b, e) => mix(mix(base, tip, smooth(0.2, 0.7, b)), ink, smooth(0.66, 0.685, b + (noise(b * 4, e * 7) - 0.5) * 0.05)),
  // An eye near its end, as a peacock's.
  eye: ({ base, tip, ink }, b, e, side, y, x) => {
    const d = Math.hypot((y - 0.8) * 4.7, x * 1.15);
    let c = mix(base, tip, smooth(0.1, 0.8, b));
    c = mix(c, [196, 142, 52], 1 - smooth(0.6, 0.72, d));
    c = mix(c, [46, 168, 152], 1 - smooth(0.42, 0.5, d));
    return mix(c, ink, 1 - smooth(0.24, 0.3, d + (y > 0.8 ? 0 : 0.05)));
  },
};

function paintFeather(data, W, at, look, seed) {
  const { w, h } = FEATHER;
  const { coat = 'plain', downy = 0 } = look;
  const c = { base: rgb(look.base), tip: rgb(look.tip ?? look.base), ink: rgb(look.ink ?? '#ffffff') };
  const [down, quill] = [rgb(look.down ?? '#f4efe6'), rgb(look.quill ?? '#efe3c8')];
  const BARBS = 105;
  // Where its barbs have come apart.
  const rng = new Rng(seed);
  const splits = [-1, 1].map(() => Array.from({ length: 4 }, () => ({ b: 0.26 + rng.next() * 0.62, deep: 0.25 + rng.next() * 0.5, wide: 0.004 + rng.next() * 0.008 })));
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w) * 2 - 1;
      const side = x < 0 ? 0 : 1;
      const d = Math.abs(x);
      // Barbs go out and down from the quill, more down the nearer the tip.
      const b = y - d * (0.075 + 0.05 * y) - d * d * 0.03;
      const barb = Math.floor(b * BARBS);
      // How wide it is there: soft and full at the top, then its vane, one side
      // a little narrower, coming to a rounded point.
      const vane = (0.6 + 0.3 * smooth(0.15, 0.55, b)) * (1 - smooth(0.68, 1.0, b) ** 1.5) ** 0.62 * (side ? 1 : 0.86);
      const soft = smooth(0.0, 0.07, b) * 0.95;
      const fluff = Math.max(downy, 1 - smooth(0.16, 0.27, b));
      const wide = vane * (1 - fluff) + Math.max(soft * (1 - smooth(0.2, 0.34, b)), downy * vane * 1.08) * fluff;
      let alpha = b < 0.93 && b > 0.004 ? 1 : 0;
      const e = d / Math.max(0.001, wide);
      // The vane's edge, each barb as long as it is, and where it has split.
      const edge = 0.94 + 0.06 * hash(barb, seed + side);
      let firm = 1 - smooth(edge - 0.03, edge + 0.02, e);
      for (const s of splits[side]) firm *= 1 - (e > 1 - s.deep ? 1 - smooth(s.wide * 0.6, s.wide, Math.abs(b - s.b) / ((e - 1 + s.deep) / s.deep + 0.1)) : 0);
      // Down: fine hairs, thinner and thinner outwards.
      const curl = b * BARBS * 1.7 + Math.sin(d * 9 + barb * 1.3) * 0.55 + noise(d * 5, b * 40 + seed) * 2.2;
      const hair = noise(curl * 1.15, d * 2.2 + seed * 3);
      const wisp = smooth(0.0, 0.16, hair - 0.92 * e ** 1.6 + 0.12) * (1 - smooth(1.0, 1.12, e));
      alpha *= firm * (1 - fluff) + wisp * fluff;
      const line = 0.5 + 0.5 * Math.cos(b * BARBS * Math.PI * 2);
      let rgbHere = COATS[coat](c, Math.max(0, b), Math.min(1, e), side, y, x);
      rgbHere = mix(rgbHere, down, (1 - downy) * (1 - smooth(0.12, 0.3, b + (hair - 0.5) * 0.1)));
      const shade = (0.87 + 0.17 * line * (1 - fluff) + 0.13 * fluff * hair) * (0.95 + 0.1 * hash(barb, side + 7)) * (side ? 1 : 0.94) * (0.9 + 0.1 * smooth(0, 0.12, d));
      rgbHere = rgbHere.map((v) => v * shade);
      // The quill.
      const q = 0.05 * (1 - 0.72 * y);
      const on = (1 - smooth(q * 0.75, q * 1.15, d)) * (y < 0.94 ? 1 : 0);
      rgbHere = mix(rgbHere, quill.map((v) => v * (0.82 + 0.25 * (1 - d / Math.max(0.01, q)))), on);
      alpha = Math.max(alpha, on * (1 - smooth(0.9, 0.93, y)));
      const k = ((h - 1 - j) * W + at + i) * 4;
      for (let v = 0; v < 3; v++) data[k + v] = Math.max(0, Math.min(255, rgbHere[v]));
      data[k + 3] = alpha * 255;
    }
  }
}

function featherPicture(looks) {
  const W = FEATHER.w * looks.length;
  const data = new Uint8Array(W * FEATHER.h * 4);
  looks.forEach((look, i) => paintFeather(data, W, i * FEATHER.w, look, 11 + i * 7));
  const t = new THREE.DataTexture(data, W, FEATHER.h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// One hanging from (x, y), `len` long and `wide` across: its vane bowed over
// its quill, the whole of it bending to one side and out from the wall. pic:
// [which of the design's kinds, of how many].
const WHITE = new THREE.Color(1, 1, 1);
function feather(vane, bits, x, y, z, { len, wide, bend = 0, tilt = 0, pic, quill }) {
  const [rows, cols] = [13, 7];
  const spine = (t) => {
    const a = tilt + bend * t;
    // (Going round a gentle arc.)
    const r = Math.abs(bend) > 0.01 ? [(Math.cos(tilt) - Math.cos(a)) / bend, (Math.sin(a) - Math.sin(tilt)) / bend] : [Math.sin(tilt) * t, Math.cos(tilt) * t];
    return { p: [x + r[0] * len, y - r[1] * len, z + 0.02 * Math.sin(t * 2.4) * (len / 0.24)], a };
  };
  const from = vane.pos.length / 3;
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1);
    const { p, a } = spine(t);
    const [ax, ay] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < cols; i++) {
      const f = (i / (cols - 1)) * 2 - 1;
      const fold = 0.17 * wide * (1 - Math.cos(f * 1.35));
      const n = new THREE.Vector3(ax * f * 0.42, ay * f * 0.42, 1).normalize();
      vane.vertex([p[0] + ax * f * wide * 0.5, p[1] + ay * f * wide * 0.5, p[2] - fold], n.toArray(), WHITE, [0.6, 0], [(pic[0] + (f * 0.5 + 0.5) * 0.98 + 0.01) / pic[1], 1 - t]);
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = from + j * cols + i;
      vane.index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const stem = Array.from({ length: 7 }, (_, i) => {
    const { p } = spine(i * 0.145);
    return [p[0], p[1], p[2] + 0.0004];
  });
  bits.tube(stem, (t) => 0.0021 * (1 - 0.75 * t), quill, OF.quill, { sides: 5 });
}

// ---------------------------------------------------------------- the designs

// Each: how its hoop is (shape: round or a heart; bound: the colours it is
// bound in, along it; or twigs, or metal), its web (n knots on the hoop, rounds
// of them, how far each is pulled in, and the thread's colour, or two, from
// the hoop in), beads in the web ([round, which knot, colour, stuff, size]),
// its charm (done to its bits), what hangs from it (cords: how far round from
// the bottom, how long, the beads down it, [colour, stuff, size], and the
// feathers on it), and the kinds of feather.
const bead = (colour, of = 'glass', size = 0.0105, sy = 0.9) => [colour, of, size, sy];
const DESIGNS = {
  moon: {
    bound: ['#2b3474'],
    thread: ['#f0f3fb', '#c9d3f2'],
    web: { n: 12, rounds: 5, pull: 0.2, r: 0.172, x: 0.062 },
    knots: [[2, 1, '#7f9bea', 'glass', 0.009], [2, 5, '#e9edf6', 'silver', 0.008], [3, 9, '#7f9bea', 'glass', 0.008], [1, 8, '#e9edf6', 'silver', 0.008]],
    charm(s) {
      moon(s, HOOP.r - 0.01, 0.177, 0.062, HOOP.out - 0.004, linear('#eef1f6'));
      s.plate(star(0.062, HOOP.y, 0.034), HOOP.out + 0.001, 0.009, linear('#f3d37a'), OF.beaten);
    },
    cords: [
      { a: -56, long: 0.05, beads: [bead('#e9edf6', 'silver', 0.009), bead('#4c62c4')], feathers: [{ len: 0.17, wide: 0.05, bend: -0.35, kind: 1 }] },
      { a: -28, long: 0.075, beads: [bead('#4c62c4'), bead('#e9edf6', 'silver', 0.008), bead('#8fa6ef', 'glass', 0.009)], star: 0.02, feathers: [] },
      { a: 0, long: 0.055, beads: [bead('#e9edf6', 'silver', 0.01), bead('#4c62c4', 'glass', 0.013), bead('#e9edf6', 'silver', 0.008)], feathers: [{ len: 0.25, wide: 0.066, bend: 0.22, kind: 0 }, { len: 0.15, wide: 0.046, bend: -0.5, tilt: -0.24, kind: 1 }, { len: 0.14, wide: 0.044, bend: 0.5, tilt: 0.28, kind: 1 }] },
      { a: 28, long: 0.095, beads: [bead('#8fa6ef', 'glass', 0.009), bead('#4c62c4')], star: 0.024, feathers: [] },
      { a: 56, long: 0.045, beads: [bead('#4c62c4'), bead('#e9edf6', 'silver', 0.009)], feathers: [{ len: 0.18, wide: 0.05, bend: 0.32, kind: 1 }] },
    ],
    feathers: [{ base: '#39479e', tip: '#1d2559', ink: '#e9edfb', coat: 'spots', down: '#cfd7f1' }, { base: '#eef1fa', tip: '#a9b6e6', down: '#ffffff' }],
  },
  rainbow: {
    bound: ['#e5383b', '#f3722c', '#f9c74f', '#58b368', '#3a9bd9', '#4a5bd0', '#8b4fc6'],
    thread: ['#fdfaf2', '#fdfaf2'],
    web: { n: 14, rounds: 7, pull: 0.17 },
    knots: ['#e5383b', '#f3722c', '#f9c74f', '#58b368', '#3a9bd9', '#4a5bd0', '#8b4fc6'].map((c, i) => [3, i * 2, c, 'glass', 0.009]),
    charm(s) {
      s.ball(0, HOOP.y, HOOP.out, 0.02, linear('#fbf6ea'), OF.pearl, { sz: 0.8, round: 18, high: 12 });
    },
    cords: ['#e5383b', '#f3722c', '#f9c74f', '#58b368', '#3a9bd9', '#4a5bd0', '#8b4fc6'].map((c, i) => ({ a: (i - 3) * 20.5, long: 0.05 + 0.018 * (3 - Math.abs(i - 3)) * 0.6, beads: [bead('#fbf6ea', 'pearl', 0.007), bead(c), bead('#fbf6ea', 'pearl', 0.007)], feathers: [{ len: 0.165 + 0.026 * (3 - Math.abs(i - 3)), wide: 0.05, bend: (i - 3) * 0.12, kind: i }] })),
    feathers: ['#e5383b', '#f3722c', '#f9c74f', '#58b368', '#3a9bd9', '#4a5bd0', '#8b4fc6'].map((base) => ({ base, tip: base, down: '#fffaf0', ink: '#ffffff' })),
  },
  snow: {
    bound: ['#e3ebf3'],
    thread: ['#d6e8f6', '#ffffff'],
    // (Every other knot pulled in further: a star of six points in the web.)
    web: { n: 12, rounds: 5, pull: (r, i) => (i % 2 ? 0.27 : 0.12) + r * 0.012 },
    knots: Array.from({ length: 6 }, (_, i) => [2, i * 2, '#cfeaff', 'glass', 0.0095]),
    charm(s) {
      flake(s, 0, HOOP.y, HOOP.out + 0.004, 0.062, linear('#bfe2f8'));
    },
    cords: [
      { a: -58, long: 0.05, beads: [bead('#d8efff', 'glass', 0.012), bead('#eef3f8', 'silver', 0.007)], feathers: [{ len: 0.17, wide: 0.075, bend: -0.3, kind: 0 }] },
      { a: -30, long: 0.1, beads: [bead('#eef3f8', 'silver', 0.008), bead('#bfe3fb', 'glass', 0.012)], flake: 0.026, feathers: [] },
      { a: 0, long: 0.05, beads: [bead('#d8efff', 'glass', 0.014), bead('#eef3f8', 'silver', 0.008), bead('#bfe3fb', 'glass', 0.011)], feathers: [{ len: 0.25, wide: 0.092, bend: 0.12, kind: 0 }, { len: 0.17, wide: 0.05, bend: -0.45, tilt: -0.26, kind: 1 }, { len: 0.16, wide: 0.05, bend: 0.45, tilt: 0.3, kind: 1 }] },
      { a: 30, long: 0.08, beads: [bead('#bfe3fb', 'glass', 0.012), bead('#eef3f8', 'silver', 0.008)], flake: 0.03, feathers: [] },
      { a: 58, long: 0.055, beads: [bead('#eef3f8', 'silver', 0.007), bead('#d8efff', 'glass', 0.012)], feathers: [{ len: 0.18, wide: 0.075, bend: 0.3, kind: 0 }] },
    ],
    feathers: [{ base: '#ffffff', tip: '#f1f7fd', down: '#ffffff', downy: 0.94, quill: '#f6f3ea' }, { base: '#ffffff', tip: '#b9d9f1', down: '#ffffff' }],
  },
  sunset: {
    bound: ['#f7b538', '#ef7b31', '#d64550', '#8a3a68', '#d64550', '#ef7b31'],
    thread: ['#ffd27a', '#f0743e'],
    web: { n: 13, rounds: 7, pull: 0.165 },
    knots: [[1, 3, '#f2a52b', 'glass', 0.0105], [2, 8, '#e2463c', 'glass', 0.01], [3, 11, '#f7cf5b', 'glass', 0.009], [4, 5, '#e2463c', 'glass', 0.008], [2, 1, '#3aa6a0', 'stone', 0.0095]],
    charm(s) {
      s.ball(0, HOOP.y, HOOP.out + 0.002, 0.021, linear('#f08a24'), OF.glass, { sz: 0.7, round: 18, high: 12 });
    },
    cords: [
      { a: -60, long: 0.045, beads: [bead('#3aa6a0', 'stone'), bead('#f2a52b')], feathers: [{ len: 0.18, wide: 0.052, bend: -0.34, kind: 1 }] },
      { a: -31, long: 0.06, beads: [bead('#e2463c', 'glass', 0.011), bead('#7a4425', 'wood', 0.01), bead('#f2a52b', 'glass', 0.009)], feathers: [{ len: 0.2, wide: 0.055, bend: -0.2, kind: 0 }] },
      { a: 0, long: 0.055, beads: [bead('#7a4425', 'wood', 0.012), bead('#3aa6a0', 'stone', 0.013), bead('#7a4425', 'wood', 0.011)], feathers: [{ len: 0.255, wide: 0.068, bend: 0.2, kind: 0 }, { len: 0.16, wide: 0.05, bend: -0.45, tilt: -0.26, kind: 1 }, { len: 0.155, wide: 0.048, bend: 0.5, tilt: 0.28, kind: 2 }] },
      { a: 31, long: 0.06, beads: [bead('#f2a52b', 'glass', 0.009), bead('#7a4425', 'wood', 0.01), bead('#e2463c', 'glass', 0.011)], feathers: [{ len: 0.2, wide: 0.055, bend: 0.24, kind: 0 }] },
      { a: 60, long: 0.05, beads: [bead('#f2a52b'), bead('#3aa6a0', 'stone')], feathers: [{ len: 0.175, wide: 0.052, bend: 0.34, kind: 2 }] },
    ],
    feathers: [{ base: '#f0923b', tip: '#c3402f', ink: '#5d2519', coat: 'bars', down: '#ffe6bd' }, { base: '#fbd06b', tip: '#ea6a2c', down: '#fff1d0' }, { base: '#e0604a', tip: '#7c2f62', down: '#ffdcc4' }],
  },
  forest: {
    twigs: ['#6f4b2c', '#85603a', '#5c3d24'],
    thread: ['#d9c7a0', '#d9c7a0'],
    web: { n: 11, rounds: 6, pull: 0.18 },
    knots: [[1, 2, '#8a5a30', 'wood', 0.011], [2, 7, '#5f8f3c', 'glass', 0.0095], [3, 4, '#8a5a30', 'wood', 0.009], [2, 10, '#c0392f', 'glass', 0.008]],
    charm(s, rng) {
      // Leaves along the hoop, thickest low on one side and at the top, and
      // berries among them.
      const [light, dark] = [linear('#7fae48'), linear('#3f7433')];
      for (let i = 0; i < 26; i++) {
        const u = i < 17 ? 0.3 + (i / 17) * 0.36 : 0.9 + ((i - 17) / 9) * 0.17;
        const [x, y] = circle(HOOP.r)(u);
        const out = Math.atan2(y - HOOP.y, x);
        leaf(s, x, y, HOOP.out + 0.012 + rng.next() * 0.008, out + (i % 2 ? 1 : -1) * (0.7 + rng.next() * 0.7), 0.042 + rng.next() * 0.022, light.clone().lerp(dark, rng.next()));
      }
      for (const u of [0.38, 0.4, 0.45, 0.55, 0.57, 0.97, 0.99]) {
        const [x, y] = circle(HOOP.r + (rng.next() - 0.5) * 0.026)(u);
        s.ball(x, y, HOOP.out + 0.024, 0.0095, linear('#c42b26'), OF.glass);
      }
      s.ball(0, HOOP.y, HOOP.out, 0.019, linear('#7c4f2a'), OF.wood, { sz: 0.8, round: 16, high: 10 });
    },
    cords: [
      { a: -57, long: 0.05, beads: [bead('#8a5a30', 'wood', 0.011), bead('#5f8f3c', 'glass', 0.01)], feathers: [{ len: 0.18, wide: 0.052, bend: -0.3, kind: 1 }] },
      { a: -29, long: 0.07, beads: [bead('#5b3a20', 'wood', 0.01), bead('#c9a15f', 'wood', 0.012), bead('#5b3a20', 'wood', 0.01)], feathers: [{ len: 0.18, wide: 0.055, bend: -0.2, kind: 0 }] },
      { a: 0, long: 0.055, beads: [bead('#c9a15f', 'wood', 0.013), bead('#5f8f3c', 'glass', 0.011), bead('#5b3a20', 'wood', 0.011)], feathers: [{ len: 0.255, wide: 0.07, bend: 0.18, kind: 0 }, { len: 0.17, wide: 0.05, bend: -0.45, tilt: -0.24, kind: 2 }, { len: 0.15, wide: 0.048, bend: 0.45, tilt: 0.28, kind: 1 }] },
      { a: 29, long: 0.06, beads: [bead('#5b3a20', 'wood', 0.01), bead('#c9a15f', 'wood', 0.012)], feathers: [{ len: 0.19, wide: 0.055, bend: 0.22, kind: 0 }] },
      { a: 57, long: 0.045, beads: [bead('#5f8f3c', 'glass', 0.01), bead('#8a5a30', 'wood', 0.011)], feathers: [{ len: 0.18, wide: 0.052, bend: 0.3, kind: 2 }] },
    ],
    feathers: [{ base: '#c39a68', tip: '#8a5d36', ink: '#3f2817', coat: 'bars', down: '#f0e4cf' }, { base: '#7f9a4c', tip: '#3f5f2d', down: '#e6ead0' }, { base: '#5a4030', tip: '#2e2019', ink: '#f1e8d8', coat: 'spots', down: '#d9cbb6' }],
  },
  ocean: {
    bound: ['#2aa3ad', '#1f7f9c'],
    thread: ['#e9fbf8', '#8fd8d8'],
    web: { n: 13, rounds: 6, pull: 0.175 },
    knots: [[1, 1, '#fdf8ee', 'pearl', 0.0105], [1, 6, '#fdf8ee', 'pearl', 0.009], [2, 10, '#58c6cf', 'glass', 0.0105], [3, 4, '#fdf8ee', 'pearl', 0.0085], [2, 4, '#2c7fb0', 'glass', 0.0095]],
    charm(s) {
      starfish(s, 0, HOOP.y, HOOP.out + 0.004, 0.046, linear('#ef8a5b'), linear('#ffd9bd'));
    },
    cords: [
      { a: -58, long: 0.05, beads: [bead('#fdf8ee', 'pearl', 0.01), bead('#58c6cf')], feathers: [{ len: 0.17, wide: 0.05, bend: -0.32, kind: 1 }] },
      { a: -30, long: 0.095, beads: [bead('#2c7fb0', 'glass', 0.01), bead('#fdf8ee', 'pearl', 0.0095)], shell: 0.034, feathers: [] },
      { a: 0, long: 0.05, beads: [bead('#fdf8ee', 'pearl', 0.012), bead('#58c6cf', 'glass', 0.013), bead('#fdf8ee', 'pearl', 0.01)], feathers: [{ len: 0.265, wide: 0.08, bend: 0.12, kind: 0 }, { len: 0.16, wide: 0.05, bend: -0.45, tilt: -0.27, kind: 1 }, { len: 0.16, wide: 0.05, bend: 0.45, tilt: 0.3, kind: 1 }] },
      { a: 30, long: 0.085, beads: [bead('#fdf8ee', 'pearl', 0.0095), bead('#2c7fb0', 'glass', 0.01)], shell: 0.038, feathers: [] },
      { a: 58, long: 0.05, beads: [bead('#58c6cf'), bead('#fdf8ee', 'pearl', 0.01)], feathers: [{ len: 0.175, wide: 0.05, bend: 0.32, kind: 1 }] },
    ],
    feathers: [{ base: '#4aa07a', tip: '#2f8f86', ink: '#1c2c80', coat: 'eye', down: '#d9f1ea', quill: '#e7dfb8' }, { base: '#f7fbfa', tip: '#3fb4bd', down: '#ffffff' }],
  },
  heart: {
    heart: true,
    bound: ['#d9587f'],
    thread: ['#ffe9ef', '#ffffff'],
    web: { n: 14, rounds: 6, pull: 0.175, y: HOOP.y + 0.012 },
    knots: [[1, 3, '#f48fb0', 'glass', 0.01], [1, 10, '#f48fb0', 'glass', 0.01], [2, 6, '#fff4f0', 'pearl', 0.0095], [3, 1, '#c8274d', 'glass', 0.0085], [3, 11, '#fff4f0', 'pearl', 0.008]],
    charm(s) {
      const small = (u) => {
        const [x, y] = heart(0.034)(u);
        return [x, HOOP.y + 0.012 + (y - HOOP.y)];
      };
      s.plate(evenly((u) => small(1 - u), 40), HOOP.out - 0.004, 0.015, linear('#c8274d'), OF.glass);
    },
    cords: [
      { u: 0.335, long: 0.05, beads: [bead('#fff4f0', 'pearl', 0.009), bead('#f48fb0')], feathers: [{ len: 0.17, wide: 0.05, bend: 0.3, kind: 1 }] },
      { u: 0.415, long: 0.055, beads: [bead('#c8274d', 'glass', 0.01), bead('#fff4f0', 'pearl', 0.009)], feathers: [{ len: 0.175, wide: 0.052, bend: 0.24, kind: 0 }] },
      { u: 0.5, long: 0.04, beads: [bead('#fff4f0', 'pearl', 0.01), bead('#c8274d', 'glass', 0.0125), bead('#fff4f0', 'pearl', 0.009)], feathers: [{ len: 0.22, wide: 0.066, bend: 0.16, kind: 0 }, { len: 0.15, wide: 0.046, bend: -0.45, tilt: -0.26, kind: 1 }, { len: 0.145, wide: 0.046, bend: 0.45, tilt: 0.3, kind: 1 }] },
      { u: 0.585, long: 0.055, beads: [bead('#fff4f0', 'pearl', 0.009), bead('#c8274d', 'glass', 0.01)], feathers: [{ len: 0.175, wide: 0.052, bend: -0.24, kind: 0 }] },
      { u: 0.665, long: 0.05, beads: [bead('#f48fb0'), bead('#fff4f0', 'pearl', 0.009)], feathers: [{ len: 0.17, wide: 0.05, bend: -0.3, kind: 1 }] },
    ],
    feathers: [{ base: '#f28aa8', tip: '#c93763', down: '#fff0f3' }, { base: '#fffafa', tip: '#f7b6c8', down: '#ffffff' }],
  },
  gold: {
    metal: '#e8b84a',
    thread: ['#f6dc93', '#f6dc93'],
    web: { n: 16, rounds: 7, pull: 0.16, r: 0.205 },
    knots: Array.from({ length: 8 }, (_, i) => [2, i * 2, i % 2 ? '#e8b84a' : '#e58a1f', i % 2 ? 'gold' : 'glass', 0.0085]),
    charm(s) {
      const sun = Array.from({ length: 32 }, (_, i) => {
        const a = Math.PI / 2 + (i / 32) * Math.PI * 2;
        const r = i % 2 ? 0.026 : i % 4 ? 0.037 : 0.046;
        return [Math.cos(a) * r, HOOP.y + Math.sin(a) * r];
      });
      s.plate(sun, HOOP.out - 0.004, 0.009, linear('#f0c053'), OF.beaten);
      s.ball(0, HOOP.y, HOOP.out + 0.005, 0.02, linear('#e58a1f'), OF.glass, { sz: 0.6, round: 18, high: 12 });
    },
    cords: [
      { a: -60, long: 0.05, chain: true, beads: [bead('#e8b84a', 'gold', 0.01), bead('#e58a1f')], feathers: [{ len: 0.18, wide: 0.054, bend: -0.3, kind: 0 }] },
      { a: -31, long: 0.07, chain: true, beads: [bead('#e58a1f', 'glass', 0.011), bead('#e8b84a', 'gold', 0.009)], feathers: [{ len: 0.18, wide: 0.054, bend: -0.2, kind: 0 }] },
      { a: 0, long: 0.055, chain: true, beads: [bead('#e8b84a', 'gold', 0.012), bead('#e58a1f', 'glass', 0.014), bead('#e8b84a', 'gold', 0.01)], feathers: [{ len: 0.255, wide: 0.07, bend: 0.15, kind: 0 }, { len: 0.16, wide: 0.05, bend: -0.45, tilt: -0.26, kind: 0 }, { len: 0.155, wide: 0.05, bend: 0.45, tilt: 0.3, kind: 0 }] },
      { a: 31, long: 0.07, chain: true, beads: [bead('#e8b84a', 'gold', 0.009), bead('#e58a1f', 'glass', 0.011)], feathers: [{ len: 0.185, wide: 0.054, bend: 0.2, kind: 0 }] },
      { a: 60, long: 0.05, chain: true, beads: [bead('#e58a1f'), bead('#e8b84a', 'gold', 0.01)], feathers: [{ len: 0.175, wide: 0.054, bend: 0.3, kind: 0 }] },
    ],
    feathers: [{ base: '#fdf6e6', tip: '#f3e3bd', ink: '#d29a2e', coat: 'dipped', down: '#ffffff' }],
  },
};
export const DREAM_KINDS = Object.keys(DESIGNS);

// ---------------------------------------------------------------- one of them

// How many turns the binding goes round the hoop.
const TURNS = 74;

function build(kind) {
  const d = DESIGNS[kind];
  const rng = new Rng(97 + DREAM_KINDS.indexOf(kind) * 31);
  const [bits, bound, vane] = [new Shape(), new Shape(), new Shape()];
  const z = HOOP.out;
  const outline = d.heart ? heart(HOOP.r) : circle(HOOP.r);

  // The hoop.
  if (d.bound) {
    const ring = evenly(outline, d.heart ? 128 : 96).map((p) => [...p, z]);
    const colours = d.bound.map(linear);
    // (Each colour a length of it, or all of it one; two of them going round
    // each other by turns.)
    const tint = (k) => (colours.length === 1 ? colours[0] : colours.length === 2 ? colours[0].clone().lerp(colours[1], 0.5 + 0.5 * Math.sin(k * Math.PI * 12)) : colours[Math.floor((k * colours.length + 0.5) % colours.length)]);
    bound.tube(ring, HOOP.thick, tint, OF.cord, { sides: 8, closed: true, along: TURNS });
  } else if (d.twigs) {
    const N = 96;
    d.twigs.forEach((c, i) => {
      const col = linear(c);
      const twig = evenly(outline, N).map(([x, y], j) => {
        const w = (j / N) * Math.PI * 2 * 7 + (i * Math.PI * 2) / 3;
        const out = Math.atan2(y - HOOP.y, x);
        const q = 0.0085 * Math.cos(w);
        return [x + Math.cos(out) * q, y + Math.sin(out) * q, z + 0.0085 * Math.sin(w)];
      });
      bits.tube(twig, (k) => 0.0072 + 0.0016 * Math.abs(Math.sin(k * 47 + i * 2)) ** 8 + 0.0006 * Math.sin(k * 130 + i), (k) => col.clone().multiplyScalar(0.82 + 0.3 * hash(Math.floor(k * 60), i)), OF.bark, { sides: 5, closed: true });
    });
  } else {
    // Two rings of metal, a finer one inside, and little balls between them.
    const col = linear(d.metal);
    bits.tube(evenly(outline, 96).map((p) => [...p, z]), 0.0095, col, OF.gold, { sides: 8, closed: true });
    bits.tube(evenly(circle(d.web.r + 0.008), 72).map((p) => [...p, z]), 0.0052, col, OF.gold, { sides: 6, closed: true });
    for (let i = 0; i < 32; i++) {
      const [x, y] = circle((HOOP.r + d.web.r + 0.008) / 2)(i / 32);
      bits.ball(x, y, z, 0.0125, i % 4 ? col : linear('#e58a1f'), i % 4 ? OF.gold : OF.glass, { round: 8, high: 5 });
    }
  }

  // The web in it, with its beads and its charm.
  const mid = [d.web.x ?? 0, d.web.y ?? HOOP.y];
  const ring = evenly(d.web.r ? circle(d.web.r, d.web.x ?? 0) : outline, d.web.n * 2).filter((_, i) => i % 2);
  const web = webOf(ring, mid, d.web.rounds, d.web.pull);
  const [far, near] = d.thread.map(linear);
  weave(bits, web, (t) => far.clone().lerp(near, t), mid, !d.web.r);
  for (const [r, i, c, of, size] of d.knots) bits.ball(...web[r][i], z + 0.001, size * 1.25, linear(c), OF[of]);
  if (kind === 'moon') {
    // The web is laced to the moon on one side, and to a thinner ring on the other.
    bits.tube(evenly(circle(d.web.r + 0.003, d.web.x), 84).map((p) => [...p, z]), 0.0045, linear('#e4e8f0'), OF.silver, { sides: 8, closed: true });
  }
  d.charm(bits, rng);

  // The cord it hangs by, its bead, and the nail.
  const top = outline(0)[1];
  const cord = linear(d.bound ? d.bound[0] : d.metal ?? '#8a6a44');
  const loop = d.metal ? OF.gold : OF.cord;
  for (const side of [-1, 1]) bits.tube([[side * 0.003, top + HOOP.thick * 0.6, z], [side * 0.0125, (top + NAIL) / 2 + 0.004, z - 0.008], [side * 0.004, NAIL - 0.004, 0.016], [0, NAIL + 0.002, 0.014]], 0.0032, cord, loop, { sides: 5 });
  bits.ball(0, top + HOOP.thick + 0.006, z, 0.0105, linear(d.cords.at(-1).beads.at(-1)[0]), OF[d.cords.at(-1).beads.at(-1)[1]]);
  bits.ball(0, NAIL, 0.018, 0.0085, linear('#c9a24a'), OF.gold, { sz: 0.7 });
  bits.tube([[0, NAIL, 0], [0, NAIL, 0.02]], 0.0035, linear('#c9a24a'), OF.gold, { sides: 6 });

  // What hangs from it.
  d.cords.forEach((c, i) => {
    const [x, y0] = c.u !== undefined ? outline(c.u) : [HOOP.r * Math.sin((c.a * Math.PI) / 180), HOOP.y - HOOP.r * Math.cos((c.a * Math.PI) / 180)];
    const y = y0 - HOOP.thick * 0.7;
    const phase = i * 1.9 + 0.7;
    bits.hang = [x, y0, phase, 1];
    const end = y - c.long;
    // Tied on: a turn or two round the hoop.
    bits.hang = [0, 0, 0, 0];
    const knot = Array.from({ length: 10 }, (_, k) => {
      const w = (k / 10) * Math.PI * 2;
      return [x, y0 + Math.cos(w) * (HOOP.thick + 0.003), z + Math.sin(w) * (HOOP.thick + 0.003)];
    });
    bits.tube(knot, 0.0034, cord, loop, { sides: 5, closed: true });
    bits.hang = [x, y0, phase, 1];
    if (c.chain) for (let k = 0; k * 0.0085 < c.long; k++) bits.ball(x, y - k * 0.0085, z, 0.0042, linear(d.metal), OF.gold, { sx: k % 2 ? 0.6 : 1, sz: k % 2 ? 1 : 0.6, round: 5, high: 4 });
    else bits.tube([[x, y0, z + HOOP.thick * 0.6], [x, y, z + 0.004], [x, end, z]], 0.0029, cord, OF.cord, { sides: 5 });
    // The beads, one under another, low on it.
    let at = end + 0.004;
    for (const [colour, of, size, sy] of [...c.beads].reverse()) {
      at += size * sy;
      bits.ball(x, at, z, size, linear(colour), OF[of], { sy });
      at += size * sy + 0.0012;
    }
    if (c.star) bits.plate(star(x, end - c.star * 0.9, c.star), z - 0.003, 0.0075, linear('#e4e8f0'), OF.beaten);
    if (c.flake) flake(bits, x, end - c.flake, z, c.flake, linear('#bfe2f8'));
    if (c.shell) scallop(bits, x, end - 0.002, z - 0.004, c.shell, linear('#fdeee0'), linear('#e79a7c'));
    c.feathers.forEach((f, k) => {
      bits.hang = vane.hang = [x, y0, phase + k * 1.3, 2];
      feather(vane, bits, x, end + 0.006, z + 0.003 * (c.feathers.length - k), { ...f, wide: f.wide * 1.18, pic: [f.kind, d.feathers.length], quill: linear(d.feathers[f.kind].quill ?? '#efe3c8') });
    });
    bits.hang = [0, 0, 0, 0];
  });
  return { bits: bits.geometry(), bound: bound.empty ? null : bound.geometry(), vane: vane.geometry(), picture: featherPicture(d.feathers) };
}

// ---------------------------------------------------------------- how it is drawn

// The time it stirs by (seconds), and the stir itself: all of it a little to and
// fro on its nail, each cord on its own, and the feathers turning on theirs.
const now = { value: 0 };
const STIR = /* glsl */ `
  attribute vec4 aSway;
  attribute vec2 aStuff;
  varying vec2 vStuff;
  uniform float uNow;
  vec2 about(vec2 p, vec2 pivot, float a) {
    vec2 q = p - pivot;
    float s = sin(a);
    float c = cos(a);
    return pivot + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  }
  float dreamTurn() {
    float own = aSway.z + modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3 + modelMatrix[3].y;
    return step(1.5, aSway.w) * 0.34 * (sin(uNow * 0.83 + own) + 0.4 * sin(uNow * 1.9 + own * 2.0));
  }
`;
const STIR_AT = /* glsl */ `
  {
    float own = aSway.z + modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3 + modelMatrix[3].y;
    float on = step(0.5, aSway.w);
    float turn = dreamTurn();
    vec2 q = vec2(transformed.x - aSway.x, transformed.z - ${(0.5 - HOOP.out * SIZE).toFixed(4)});
    vec2 r = vec2(q.x * cos(turn) + q.y * sin(turn), -q.x * sin(turn) + q.y * cos(turn));
    transformed.x += (r.x - q.x);
    transformed.z += (r.y - q.y);
    float swing = on * (0.045 * sin(uNow * 1.27 + own) + 0.02 * sin(uNow * 2.3 + own * 1.7));
    transformed.xy = about(transformed.xy, aSway.xy, swing);
    transformed.z -= on * 0.05 * (0.5 + 0.5 * sin(uNow * 0.9 + own * 1.3)) * (aSway.y - transformed.y);
    transformed.xy = about(transformed.xy, vec2(0.0, ${TOP.toFixed(3)}), 0.011 * sin(uNow * 0.7 + modelMatrix[3].x + modelMatrix[3].z));
    vStuff = aStuff;
  }
`;
// (Light comes through a feather, so one turned from it is not so dark.)
const TURN_NORMAL = /* glsl */ `
  {
    float turn = 0.5 * dreamTurn();
    objectNormal.xz = vec2(objectNormal.x * cos(turn) + objectNormal.z * sin(turn), -objectNormal.x * sin(turn) + objectNormal.z * cos(turn));
  }
`;

class DreamMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    shader.uniforms.uNow = now;
    shader.vertexShader = STIR + shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${TURN_NORMAL}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${STIR_AT}`);
    shader.fragmentShader = `varying vec2 vStuff;\n${shader.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vStuff.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vStuff.y;');
    super.onBeforeCompile(shader);
    // (On a Real Island bright light is rolled off for all there is, at the end.)
    if (toyFinish.key !== 'life') shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `${ROLL_OFF}\n#include <opaque_fragment>`);
  }

  customProgramCacheKey() {
    return `${super.customProgramCacheKey()}|dream`;
  }
}

// One turn of the suede it is bound with: rounded over, dark where it goes
// under the next, its nap a little uneven.
function binding() {
  const [W, H] = [32, 64];
  const shade = new Uint8Array(W * H * 4);
  const high = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = ((x + 0.5) / W) * 2 - 1;
      const round = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3.2));
      const nap = 0.94 + 0.08 * hash(x, y) + 0.05 * hash(x >> 2, (y >> 2) + 50);
      const s = 255 * Math.min(1, (0.42 + 0.58 * round) * nap);
      const k = (y * W + x) * 4;
      shade.set([s, s, s, 255], k);
      high.set([round * 235, round * 235, round * 235, 255], k);
    }
  }
  return [shade, high].map((data, i) => {
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 8;
    if (!i) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
}

// What they are made of, all of them: their bits, and what their hoops are
// bound with. (The feathers of each design are of its own: featherOf.)
export function dreamMaterials() {
  const [map, bumpMap] = binding();
  const made = (params) => litByStudio(new DreamMaterial({ vertexColors: true, metalness: 0, ...params }));
  const out = {
    bits: made({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.2, envMapIntensity: 1, side: THREE.DoubleSide }),
    bound: made({ roughness: 0.85, map, bumpMap, bumpScale: 1.4, envMapIntensity: 0.6 }),
  };
  for (const kind of DREAM_KINDS) out[`feather-${kind}`] = made({ roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.38, envMapIntensity: 0.6, sheen: 0.35, sheenRoughness: 0.5 });
  return out;
}

const kept = new Map();

// A whole one, `key` its block's (dreamcatcher-moon), in dreamMaterials.
export function dreamModel(materials, key) {
  const kind = key.replace('dreamcatcher-', '');
  if (!kept.has(kind)) kept.set(kind, build(kind));
  const shape = kept.get(kind);
  const feathers = materials[`feather-${kind}`];
  if (feathers.map !== shape.picture) {
    feathers.map = shape.picture;
    feathers.needsUpdate = true;
  }
  const group = new THREE.Group();
  group.name = key;
  for (const [g, m] of [[shape.bits, materials.bits], [shape.bound, materials.bound], [shape.vane, feathers]]) {
    if (!g) continue;
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.shared = true;
    group.add(mesh);
  }
  // (All by the same clock, each at its own time in it: STIR.)
  group.userData.together = true;
  group.userData.tick = (time) => {
    now.value = time;
  };
  return group;
}
