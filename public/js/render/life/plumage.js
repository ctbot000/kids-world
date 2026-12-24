// Feathers, one by one: the wings and tails of the birds of a Real Island
// (render/life/fowl.js) are made of them, laid over each other in rows as
// they are on a real wing, all of a wing in one shape.
import * as THREE from '../../../vendor/three.module.js';
import { toyMaterial } from '../toon.js';

// A feather's vane, close up: its shaft, and its barbs slanting off it.
let barbs = null;
function vane() {
  if (barbs) return barbs;
  const W = 64;
  const H = 128;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const s = Math.abs((x + 0.5) / W - 0.5) * 2;
      const t = (y + 0.5) / H;
      const line = Math.sin((t * 60 - s * 14) * Math.PI) * 0.5 + Math.sin((t * 23 - s * 6 + 0.3) * Math.PI) * 0.5;
      let v = 0.86 + line * 0.09 - s * 0.07;
      if (s < 0.07) v = 1.05;
      else if (s < 0.13) v = 0.72;
      const i = (y * W + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, Math.round(v * 240)));
      data[i + 3] = 255;
    }
  }
  barbs = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  barbs.colorSpace = THREE.SRGBColorSpace;
  barbs.magFilter = THREE.LinearFilter;
  barbs.minFilter = THREE.LinearMipmapLinearFilter;
  barbs.generateMipmaps = true;
  barbs.anisotropy = 4;
  barbs.needsUpdate = true;
  return barbs;
}

let material = null;
export function plumeMaterial() {
  material ??= toyMaterial({ color: '#ffffff', map: vane(), vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  return material;
}

// A colour along a feather from its stops ([how far, colour] …), or one all
// along.
const c0 = new THREE.Color();
const c1 = new THREE.Color();
function ramp(stops, t) {
  if (typeof stops === 'string') return c0.set(stops);
  let i = 0;
  while (i < stops.length - 1 && stops[i + 1][0] <= t) i++;
  c0.set(stops[i][1]);
  if (i < stops.length - 1) c0.lerp(c1.set(stops[i + 1][1]), (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]));
  return c0;
}

const A = new THREE.Vector3();
const F = new THREE.Vector3();
const X = new THREE.Vector3();
const P = new THREE.Vector3();
const N = new THREE.Vector3();

export class Plumage {
  constructor() {
    Object.assign(this, { position: [], normal: [], color: [], uv: [], index: [] });
    this.n = 0;
  }

  // A feather from at, lying along way with its face looking to face: len
  // long, w wide; bend: how far its tip hangs down off straight, cup: how far
  // its edges do, point: how narrow its tip is (0 round, 1 sharp).
  add(at, way, face, len, w, stops, { bend = 0.06, cup = 0.12, point = 0.35, seg = 6 } = {}) {
    A.set(...way).normalize();
    F.set(...face);
    F.addScaledVector(A, -F.dot(A)).normalize();
    X.crossVectors(F, A).normalize();
    // (Each a little lighter or darker than the next.)
    const own = 0.93 + 0.14 * (((this.n++ * 0.618) % 1) ** 1);
    const from = this.position.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const wide = t < 0.3 ? 0.35 + 0.65 * Math.sin((t / 0.3) * Math.PI * 0.5) : t > 0.62 ? Math.max(0.03, 1 - ((t - 0.62) / 0.38) ** (2.6 - point * 1.4)) : 1;
      const half = (w / 2) * wide;
      const drop = bend * len * t * t;
      const col = ramp(stops, t);
      for (const s of [-1, 0, 1]) {
        P.set(...at).addScaledVector(A, len * t).addScaledVector(F, -drop - (s ? cup * half : 0)).addScaledVector(X, s * half);
        N.copy(F).addScaledVector(X, s * 0.45).addScaledVector(A, bend * t * 1.5).normalize();
        this.position.push(P.x, P.y, P.z);
        this.normal.push(N.x, N.y, N.z);
        this.color.push(col.r * own, col.g * own, col.b * own);
        this.uv.push(s * 0.5 + 0.5, t);
      }
      if (i) {
        const k = from + i * 3;
        for (const e of [0, 1]) this.index.push(k + e - 3, k + e, k + e - 2, k + e - 2, k + e, k + e + 1);
      }
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}

// An open wing on one side, out along x: its arm, with its secondaries and
// the rows of coverts over them, and its hand, with its primaries fanned from
// straight back to nearly straight out. o: { arm, hand: how long each is; sec,
// pri: how long their feathers are; n: how many of each; w: how wide; out: how
// far round the last primary points; colors: { sec, pri, cov, small } }.
export function armFeathers(side, o) {
  const g = new Plumage();
  const { sec, pri, cov, small } = { cov: o.colors.sec, small: o.colors.cov, ...o.colors };
  void pri;
  const n = o.n[0];
  const lead = o.lead ?? 0.12;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = side * u * o.arm;
    g.add([x, -i * 0.0012, 0], [side * (0.02 + u * 0.12), 0, -1], [0, 1, 0], o.sec * (1.04 - u * 0.12), o.w * 1.15, sec);
  }
  // The coverts, row over row, each shorter than the last.
  for (const [k, len, up, z] of [[n, 0.56, 0.016, 0.02], [Math.round(n * 1.3), 0.36, 0.027, 0.045], [Math.round(n * 1.6), 0.24, 0.034, 0.075], [Math.round(n * 1.8), 0.17, 0.03, 0.105]]) {
    for (let i = 0; i < k; i++) {
      const u = (i + 0.5) / k;
      g.add([side * u * o.arm * 1.02, up * o.sec, z * o.sec * 2 * (lead / 0.12) + 0.002 * (i % 2)], [side * (0.05 + u * 0.12), 0, -1], [0, 1, 0], o.sec * len, (o.arm / k) * 1.9, len > 0.4 ? cov : small, { cup: 0.2, bend: 0.14, point: 0, seg: 4 });
    }
  }
  return g.build();
}
export function handFeathers(side, o) {
  const g = new Plumage();
  const { sec, pri, cov, small } = { cov: o.colors.sec, small: o.colors.cov, ...o.colors };
  void sec;
  const n = o.n[1];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const a = 0.14 + u ** 0.9 * (o.out ?? 1.25);
    // The longest is not quite the last.
    const len = o.pri * (0.72 + 0.28 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) - (u > 0.9 ? 0.04 : 0));
    g.add([side * (0.03 + u * 0.94) * o.hand, -0.006 - i * 0.0014, 0.01 + u * 0.03], [side * Math.sin(a), 0, -Math.cos(a)], [0, 1, 0], len, o.w * (1 - u * 0.18), pri, { point: 0.55, bend: 0.05, seg: 8 });
  }
  for (const [k, len, up, z] of [[n, 0.4, 0.01, 0.02], [n, 0.26, 0.018, 0.05], [n, 0.18, 0.02, 0.075]]) {
    for (let i = 0; i < k; i++) {
      const u = i / (k - 1);
      const a = 0.14 + u * (o.out ?? 1.25) * 0.85;
      g.add([side * (0.02 + u * 0.9) * o.hand, up * o.sec, z * o.sec * 1.6 * (1 - u * 0.6)], [side * Math.sin(a), 0, -Math.cos(a)], [0, 1, 0], o.sec * len, (o.hand / k) * 2.1, len > 0.3 ? cov : small, { cup: 0.2, bend: 0.12, point: 0.1, seg: 4 });
    }
  }
  return g.build();
}

// A wing shut against its side: a shield of coverts, the secondaries under
// it, and the tips of the primaries lying back over the tail. at: its
// shoulder; o: as above, with long, high: how big the whole of it is.
export function shutWing(side, o) {
  const g = new Plumage();
  const { sec, pri, cov, small } = { cov: o.colors.sec, small: o.colors.cov, ...o.colors };
  const { long, high } = o;
  // (Round the side of its body, which is `round` across.)
  const round = o.round;
  const lay = (z, d) => {
    // d: how far down its side; 0 at the top of the back.
    const a = 0.5 + d * 1.25;
    return { at: [side * Math.sin(a) * round * (1 - Math.max(0, -z - long * 0.4) * 0.9 / long), Math.cos(a) * round * 0.92, z], face: [side * Math.sin(a), Math.cos(a), 0] };
  };
  // Its primaries, one under another.
  for (let i = 0; i < 6; i++) {
    const p = lay(-long * 0.2, 0.42 + i * 0.035);
    g.add([p.at[0] - side * (0.012 + i * 0.002), p.at[1], p.at[2]], [-side * 0.24, o.tipUp ?? 0.02, -1], p.face, long * (0.98 - i * 0.07), o.w * 1.05, pri, { point: 0.6, bend: 0.02, seg: 8 });
  }
  for (let i = 0; i < 6; i++) {
    const p = lay(-long * 0.12, 0.14 + i * 0.12 * (high / 0.4));
    g.add([p.at[0], p.at[1], p.at[2]], [-side * 0.16, -0.05 + (5 - i) * 0.015, -1], p.face, long * (0.66 - i * 0.03), o.w * 1.5, sec, { point: 0.05, bend: 0.06 });
  }
  for (const [k, z, len, wide, c, off] of [[6, -0.02, 0.34, 1.5, cov, 0.012], [6, 0.07, 0.26, 1.4, small, 0.02], [5, 0.15, 0.2, 1.3, small, 0.026], [4, 0.22, 0.17, 1.2, small, 0.022]]) {
    for (let i = 0; i < k; i++) {
      const p = lay(z * long, 0.08 + (i / (k - 1)) * 0.72 * (high / 0.4));
      g.add([p.at[0] + p.face[0] * off, p.at[1] + p.face[1] * off, p.at[2]], [-side * 0.12, -0.08, -1], p.face, long * len, o.w * wide, c, { point: 0, bend: 0.16, cup: 0.3, seg: 4 });
    }
  }
  return g.build();
}

// A tail of n feathers spread to either side by spread, the outer ones
// shorter by short.
export function tailFeathers({ n, len, w, spread, short = 0, stops, outer = null, up = 0 }) {
  const g = new Plumage();
  for (let i = 0; i < n; i++) {
    // From the outermost in, so that the middle ones lie on top.
    const u = ((n - 1 - i) % 2 ? -1 : 1) * (1 - Math.floor(i / 2) / Math.max(1, (n - 1) / 2));
    const a = u * spread;
    g.add([u * w * 0.35, i * 0.0016, 0], [Math.sin(a), up, -Math.cos(a)], [0, 1, 0], len * (1 - short * Math.abs(u) ** 1.3), w, outer && Math.abs(u) > 0.8 ? outer : stops, { point: 0.15, bend: 0.03, seg: 8 });
  }
  return g.build();
}
