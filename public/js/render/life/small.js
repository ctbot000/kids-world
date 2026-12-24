// The smaller furry ones of a Real Island: rabbits, macaques, kangaroos and
// seals. Each is a few pelts (pelt.js) on joints, its paws put where they
// should be on the ground and its legs bent to reach them.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, sphere, toyMaterial } from '../toon.js';
import { Blob, Cone, Plate, clamp, smooth as ss } from '../dog-sculpt.js';
import { limber, picture } from './forms.js';
import { pelt, solid, tube, worn } from './pelt.js';

const at = (g, x, y, z) => {
  g.position.set(x, y, z);
  return g;
};
const norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((q) => q / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// An ear from its root along up, opening towards face.
const ear = (root, up, face, len, r0, r1, th, o) => {
  const u = norm(up);
  const v = norm(cross(u, face));
  return new Plate(root, u, v, cross(v, u), len, r0, r1, th, o);
};

// Whiskers either side of a nose: n on each side, out from (x, y, z).
export function whiskers(key, { x, y, z, len, n = 5, droop = 0.25, hex = '#d8d2c6', thick = 1 }) {
  return mesh(geo(`whiskers|${key}`, () => {
    const list = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.4) * 0.9;
        const l = len * (0.75 + 0.25 * Math.sin(i * 2.1 + 1));
        list.push(tube((t) => [side * (x + l * t * 0.92), y + (i - n / 2) * 0.0025 + Math.sin(a) * l * t * 0.55 - droop * l * t * t, z - i * 0.0035 + (0.25 - 0.5 * t) * l * t], 0.00085 * thick, 0.0002 * thick, 6, 4));
      }
    }
    return solid.join(list);
  }), solid.skin(hex, 0.5));
}

// A limb of two bones from its root, thigh long above and shin long below,
// and what is at its end; bent one way (1: its joint forwards, a knee; −1:
// backwards, an elbow).
class Limb {
  constructor(parent, root, thigh, shin, bend, parts) {
    this.root = root;
    this.l1 = thigh;
    this.l2 = shin;
    this.bend = bend;
    this.upper = at(new THREE.Group(), ...root);
    this.lower = at(new THREE.Group(), 0, -thigh, 0);
    this.end = at(new THREE.Group(), 0, -shin, 0);
    parent.add(this.upper);
    this.upper.add(parts[0], this.lower);
    this.lower.add(parts[1], this.end);
    if (parts[2]) this.end.add(parts[2]);
  }

  // Its end to (y, z), where what it hangs from is pitched by pitch about (cy,
  // cz); its foot at `tip` from flat.
  reach(y, z, { pitch = 0, cy = 0, cz = 0, tip = 0 } = {}) {
    const [, ry, rz] = this.root;
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    // Its root, out of what it hangs from.
    const hy = cy + ry * c - rz * s;
    const hz = cz + ry * s + rz * c;
    const dy = y - hy;
    const dz = z - hz;
    const { l1, l2, bend } = this;
    const d = clamp(Math.hypot(dy, dz), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995);
    const way = Math.atan2(-dz, -dy);
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const k = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    this.upper.rotation.x = way - bend * a - pitch;
    this.lower.rotation.x = bend * k;
    this.end.rotation.x = -(way - bend * a) - bend * k + tip;
  }
}

const rigged = (scale) => {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const pivot = new THREE.Group();
  body.add(pivot);
  body.scale.setScalar(scale);
  return { group, body, pivot };
};
const eyesAt = (head, list) => {
  const eyes = new THREE.Group();
  const [x, y, z, r, hex, out, tilt = 0] = list;
  eyes.position.y = y;
  for (const side of [-1, 1]) {
    const e = at(solid.eye(hex, r), side * x, 0, z);
    e.rotation.set(tilt, side * out, 0, 'YXZ');
    eyes.add(e);
  }
  head.add(eyes);
  return eyes;
};

// --------------------------------------------------------------- rabbits

const RABBIT = [
  { name: 'wild', palette: ['#8b7458', '#e6ddcc', '#5a4737', '#a9845c'], eye: '#2a1a10' },
  { name: 'white', palette: ['#ece8e0', '#f7f5f0', '#d8d2c6', '#efe9de'], eye: '#4a3a34' },
  { name: 'grey', palette: ['#84827f', '#dcd9d3', '#565452', '#96928c'], eye: '#241a14' },
  { name: 'dutch', palette: ['#2a2523', '#f0ede6', '#1b1716', '#2a2523'], eye: '#1c120d', dutch: true },
  { name: 'sand', palette: ['#c29a68', '#efe4d0', '#9a7448', '#d0ab7c'], eye: '#2e1c10' },
];
const RABBIT_SCALE = 0.92;

const bunny = (id) => rabbit(RABBIT[id % RABBIT.length]);
// k: { name, palette, eye, dutch } (see RABBIT).
export function rabbit(k) {
  const fur = { cell: 0.0062, stretch: 3.6, locks: 0.25, rough: 0.86, fine: k.name === 'white' ? 0.5 : 0.9 };
  const skin = (name, sculpt, long, colour, more = {}) => worn(pelt(`rabbit-${name}`, k.name, sculpt, { palette: k.palette, dither: 0.75, fur, droop: 0.15, swirl: 0.5, long, colour, ...more }), 0.4);
  const { group, body, pivot } = rigged(RABBIT_SCALE);
  const pale = (v, set) => (set(2, ss(0.45, 0.7, v.noise(26)) * 0.5), set(1, ss(-0.35, -0.8, v.ny)));
  pivot.position.set(0, 0.155, -0.06);
  pivot.add(skin('body', () => ({
    cell: 0.014,
    parts: [
      new Blob([0, 0.012, -0.05], [0.1, 0.108, 0.125], { tag: 'back', k: 0.05, hair: [0, 0, -1] }),
      new Cone([0, 0.005, -0.03], [0, -0.012, 0.13], 0.1, 0.068, { tag: 'back', k: 0.05, flow: -1 }),
      new Cone([0, -0.01, 0.11], [0, 0.062, 0.175], 0.066, 0.05, { tag: 'neck', k: 0.05, flow: -1 }),
      new Blob([0, 0.012, -0.185], [0.03, 0.036, 0.032], { tag: 'tail', k: 0.015, hair: [0, 0.3, -1] }),
    ],
  }), (v) => 0.017 + v.tag.tail * 0.012, (v, set) => {
    pale(v, set);
    set(3, v.tag.neck * ss(0.0, 0.5, v.ny) * 0.8);
    if (k.dutch) set(1, ss(0.005, 0.02, v.z));
    set(1, v.tag.tail * ss(0.35, 0.0, v.ny));
  }));
  const head = at(new THREE.Group(), 0, 0.085, 0.185);
  pivot.add(head);
  head.add(skin('head', () => ({
    cell: 0.0105,
    parts: [
      new Blob([0, 0.012, 0.022], [0.046, 0.048, 0.062], { tag: 'skull', k: 0.03, hair: [0, 0.2, -1] }),
      new Blob([0, -0.008, 0.078], [0.03, 0.032, 0.036], { tag: 'muzzle', k: 0.03, hair: [0, 0.1, -1] }),
      ...[-1, 1].map((side) => new Blob([side * 0.023, -0.012, 0.045], [0.027, 0.032, 0.042], { tag: 'cheek', k: 0.025, side, hair: [side * 0.3, -0.2, -1] })),
      new Cone([0, -0.005, 0.0], [0, -0.035, -0.035], 0.04, 0.046, { tag: 'nape', k: 0.03 }),
    ],
  }), (v) => 0.011 - v.tag.muzzle * 0.005, (v, set) => {
    pale(v, set);
    set(1, v.tag.muzzle * ss(0.1, -0.3, v.ny) * 0.8);
    // A pale ring round its eye.
    if (!k.dutch) set(1, ss(0.024, 0.015, Math.hypot(Math.abs(v.x) - 0.042, v.y - 0.022, v.z - 0.036)) * 0.45);
    else set(1, ss(0.018, 0.012, Math.abs(v.x) + Math.max(0, v.y) * 0.1) + ss(0.055, 0.068, v.z) + v.tag.nape);
  }, { bare: (v) => ['#b98d84', ss(0.106, 0.112, v.z) * ss(0.011, 0.006, Math.abs(v.x)) * ss(-0.012, -0.004, v.y)] }));
  const eyes = eyesAt(head, [0.0415, 0.021, 0.037, 0.0125, k.eye, 1.28]);
  head.add(whiskers('rabbit', { x: 0.017, y: -0.012, z: 0.092, len: 0.075 }));
  const ears = [-1, 1].map((side) => {
    const e = at(new THREE.Group(), side * 0.018, 0.048, -0.004);
    e.userData = { side };
    e.add(skin(`ear${side}`, () => ({ plates: [[ear([0, 0, 0], [side * 0.16, 1, -0.22], [side * 0.75, 0.05, 0.75], 0.13, 0.014, 0.0235, 0.0045, { tag: 'ear', cup: -14, curl: 0.4, hair: [side * 0.1, 1, -0.2] })]], mirrored: false }), (v) => 0.006 - ss(0.0, 0.4, v.nz) * 0.0035, (v, set) => (set(2, ss(0.115, 0.15, v.y) * 0.8), set(1, ss(0.1, 0.5, v.nz + v.nx * side) * 0.5)), { bare: (v) => ['#c79a8c', ss(0.2, 0.7, v.nz + v.nx * side * 0.6) * 0.6 * ss(0.022, 0.012, Math.abs(v.x - side * v.y * 0.16))] }));
    head.add(e);
    return e;
  });
  // Haunch, shin and long foot behind; a thin leg and a paw in front.
  const foot = (name, len, r) => skin(name, () => ({ cell: 0.0085, parts: [new Cone([0, 0.004, -0.012], [0, -0.004, len], r, r * 0.86, { k: 0.02, hair: [0, 0, 1] })] }), () => 0.007, (v, set) => (pale(v, set), set(1, k.dutch ? 1 : ss(0.0, -0.4, v.ny) + 0.25)));
  const hind = [-1, 1].map((side) => new Limb(pivot, [side * 0.062, -0.002, -0.085], 0.085, 0.085, 1, [
    skin('haunch', () => ({ cell: 0.0115, parts: [new Blob([0, -0.03, 0.006], [0.042, 0.075, 0.062], { tag: 'thigh', k: 0.03, hair: [0, -1, -0.6] }), new Cone([0, -0.03, 0], [0, -0.085, 0], 0.05, 0.03, { tag: 'thigh', k: 0.03 })] }), () => 0.014, pale),
    skin('shin', () => ({ cell: 0.0085, parts: [new Cone([0, 0, 0], [0, -0.085, 0], 0.03, 0.0165, { k: 0.02 })] }), () => 0.009, pale),
    foot('foot', 0.1, 0.017),
  ]));
  const fore = [-1, 1].map((side) => new Limb(pivot, [side * 0.04, -0.012, 0.115], 0.075, 0.07, -1, [
    skin('arm', () => ({ cell: 0.009, parts: [new Cone([0, 0.006, 0], [0, -0.075, 0], 0.033, 0.02, { k: 0.02 })] }), () => 0.011, pale),
    skin('wrist', () => ({ cell: 0.0075, parts: [new Cone([0, 0, 0], [0, -0.07, 0], 0.019, 0.0125, { k: 0.02 })] }), () => 0.007, pale),
    foot('paw', 0.026, 0.0135),
  ]));
  return { group, body, pivot, head, eyes, ears, hind, fore, live: hop, height: 0.42, shadow: 0.2, pick: 0.36 };
}
// Hopping: off its long back feet, stretched out, down on its front paws, its
// back feet landing past them. Sitting: nibbling, washing its face, up on its
// haunches to look about.
function hop(m, dt, state, moving) {
  const t = m.time;
  const go = state === 'hop' || (moving && state !== 'sleep');
  m.stride = (m.stride ?? 0) + ((go ? 1 : 0) - (m.stride ?? 0)) * Math.min(1, dt * 9);
  const g = m.stride;
  if (go) m.hopPhase += dt * (6.5 + m.hs * 1.2);
  const p = m.hopPhase;
  const up = Math.max(0, Math.sin(p)) * g;
  const swing = Math.cos(p) * g;
  const joy = state === 'happy' ? Math.abs(Math.sin(t * 8)) : 0;
  const sleep = state === 'sleep';
  // Up on its haunches now and then.
  const want = !go && state === 'idle' ? ss(0.75, 0.9, Math.sin(t * 0.37 + m.id)) : 0;
  m.rise = (m.rise ?? 0) + (want - (m.rise ?? 0)) * Math.min(1, dt * 4);
  const r = m.rise;
  const high = 0.155 + up * 0.13 + joy * 0.16 - (sleep ? 0.045 : 0) + r * 0.03;
  const pitch = -swing * 0.32 - r * 0.85 + (state === 'eat' ? 0.1 : 0) + (sleep ? 0.03 : 0);
  m.pivot.position.set(0, high, -0.06);
  m.pivot.rotation.set(pitch, 0, 0);
  const o = { pitch, cy: high, cz: -0.06 };
  const lift = up * 0.12 + joy * 0.15;
  for (const [i, l] of m.hind.entries()) {
    const back = swing * 0.13 * -1;
    l.reach(0.017 + lift + Math.max(0, -swing) * 0.02, -0.12 + back + (i ? 0.004 : 0), { ...o, tip: up * 0.7 * (swing < 0 ? -0.3 : 1) });
  }
  for (const [i, l] of m.fore.entries()) {
    const q = Math.sin(p + 2.4) * g;
    if (r > 0.02 || (state === 'idle' && Math.sin(t * 0.23 + m.id * 2) > 0.8)) {
      // Paws up at its chest, or washing its face with them.
      const wash = r > 0.02 ? 0 : Math.sin(t * 11 + i) * 0.03;
      const k = Math.max(r, r > 0.02 ? 0 : 1);
      l.reach(0.014 + k * (0.14 + wash + r * 0.08), 0.07 + k * (0.06 - r * 0.05), { ...o, tip: k * 1.1 });
    } else l.reach(0.014 + lift * 0.9 + Math.max(0, q) * 0.02, 0.075 + swing * 0.1 + (i ? 0.008 : 0), { ...o, tip: up * 0.6 });
  }
  const nibble = state === 'eat' ? Math.sin(t * 16) * 0.025 : 0;
  m.head.rotation.set(-pitch * 0.85 + (state === 'eat' ? 0.55 + nibble : sleep ? 0.12 : 0.02 + Math.max(0, Math.sin(t * 13)) * 0.015), state === 'idle' ? Math.sin(t * 0.7 + m.id) * 0.35 : 0, 0);
  for (const e of m.ears) {
    const s = e.userData.side;
    e.rotation.set(-0.35 - up * 0.5 - (sleep ? 0.75 : 0) + (state === 'idle' ? Math.max(0, Math.sin(t * 1.1 + s + m.id)) ** 6 * 0.5 : 0), 0, -s * 0.08 + Math.sin(t * 0.9 + s) * 0.05);
  }
  m.eyes.scale.y = sleep || Math.sin(t * 0.9 + m.id) > 0.995 ? 0.15 : 1;
}

// --------------------------------------------------------------- monkeys

const MONKEY = [
  { name: 'olive', palette: ['#7d6a4c', '#b9aa8e', '#54452f', '#94805c'], face: '#c79480' },
  { name: 'brown', palette: ['#6b523a', '#a8967c', '#443223', '#80654a'], face: '#c08d78' },
  { name: 'grey', palette: ['#807a6c', '#c4bfb2', '#56524a', '#969080'], face: '#cb9c88' },
];
function monkey(id) {
  const k = MONKEY[id % MONKEY.length];
  const fur = { cell: 0.0068, stretch: 4, locks: 0.3, rough: 0.86, fine: 0.85 };
  const skin = (name, sculpt, long, colour, more = {}) => worn(pelt(`monkey-${name}`, k.name, sculpt, { palette: k.palette, dither: 0.7, fur, droop: 0.35, swirl: 0.5, long, colour, wet: 0.5, ...more }), 0.5);
  const coat = (v, set) => (set(2, ss(0.45, 0.7, v.noise(20)) * 0.5), set(3, ss(0.0, 0.7, v.ny) * 0.5));
  const { group, body, pivot } = rigged(1);
  // Upright from its hips, along y.
  pivot.add(skin('body', () => ({
    cell: 0.016,
    parts: [
      new Blob([0, 0.02, 0.0], [0.082, 0.075, 0.075], { tag: 'back', k: 0.05, hair: [0, -1, 0] }),
      new Cone([0, 0.03, 0.0], [0, 0.2, 0.0], 0.078, 0.076, { tag: 'back', k: 0.05, flow: -1 }),
      new Blob([0, 0.075, 0.03], [0.065, 0.085, 0.055], { tag: 'belly', k: 0.05, hair: [0, -1, 0] }),
      new Cone([-0.05, 0.215, 0.0], [0.05, 0.215, 0.0], 0.046, 0.046, { tag: 'back', k: 0.05, hair: [0, -1, 0] }),
      new Cone([0, 0.21, 0.0], [0, 0.285, 0.022], 0.05, 0.042, { tag: 'neck', k: 0.04, flow: -1 }),
    ],
  }), (v) => 0.02 - v.tag.belly * 0.008, (v, set) => (coat(v, set), set(1, ss(0.2, 0.75, v.nz) * ss(-0.05, 0.03, v.z)))));
  const head = at(new THREE.Group(), 0, 0.3, 0.03);
  pivot.add(head);
  const face = (v) => ss(0.064, 0.05, Math.hypot(v.x * 0.98, (v.y + 0.002) * 0.86)) * ss(0.028, 0.05, v.z) * ss(0.048, 0.034, v.y);
  head.add(skin('head', () => ({
    cell: 0.0095,
    parts: [
      new Blob([0, 0.03, 0.004], [0.062, 0.058, 0.066], { tag: 'skull', k: 0.03, hair: [0, 0.3, -1] }),
      new Blob([0, -0.006, 0.026], [0.046, 0.044, 0.045], { tag: 'face', k: 0.03, hair: [0, 0.2, -1] }),
      new Blob([0, -0.02, 0.062], [0.029, 0.025, 0.028], { tag: 'muzzle', k: 0.028 }),
      new Cone([-0.026, 0.026, 0.056], [0.026, 0.026, 0.056], 0.012, 0.012, { tag: 'face', k: 0.016 }),
      new Cone([0, 0.016, 0.066], [0, -0.004, 0.082], 0.0075, 0.0095, { tag: 'muzzle', k: 0.012 }),
      new Cone([0, 0.0, -0.01], [0, -0.05, -0.02], 0.046, 0.044, { tag: 'nape', k: 0.03 }),
      ...[-1, 1].map((side) => new Blob([side * 0.0225, 0.0125, 0.0655], [0.0125, 0.0095, 0.012], { cut: true, k: 0.01 })),
      new Cone([-0.017, -0.0275, 0.088], [0.017, -0.0275, 0.088], 0.0022, 0.0022, { cut: true, k: 0.004 }),
    ],
  }), (v) => (0.015 + v.tag.skull * 0.004) * (1 - face(v) * 0.96) + ss(0.045, 0.06, Math.abs(v.x)) * ss(0.02, -0.03, v.y) * 0.012, (v, set) => (coat(v, set), set(1, ss(0.03, -0.03, v.y) * ss(-0.01, 0.03, v.z))), { bare: (v) => [k.face, face(v) * 0.94] }));
  const eyes = eyesAt(head, [0.0215, 0.0135, 0.0575, 0.0098, '#6b4421', 0.18]);
  for (const side of [-1, 1]) {
    head.add(mesh(sphere(1, 8, 6), solid.skin('#3a2620', 0.6), side * 0.0048, -0.0085, 0.0905, 0.0022, 0.0028, 0.002));
    const e = at(new THREE.Group(), side * 0.06, 0.018, -0.002);
    e.add(skin(`ear${side}`, () => ({ mirrored: false, plates: [[ear([0, -0.006, 0], [side * 0.35, 1, -0.3], [side * 0.45, 0, 0.9], 0.02, 0.011, 0.015, 0.0032, { tag: 'ear', cup: -10 })]] }), () => 0.002, coat, { bare: () => [k.face, 0.85] }));
    head.add(e);
  }
  const hand = (name, len) => skin(name, () => ({
    cell: 0.0062,
    parts: [
      new Blob([0, -0.006, 0.016], [0.0165, 0.0095, 0.024], { k: 0.012 }),
      ...[-1.1, -0.4, 0.35, 1.05].map((q) => new Cone([q * 0.0095, -0.006, 0.03], [q * 0.0155, -0.011, 0.034 + len * (1 - Math.abs(q) * 0.16)], 0.0055, 0.0042, { k: 0.005 })),
      new Cone([-0.012, -0.006, 0.01], [-0.027, -0.009, 0.026], 0.0055, 0.004, { k: 0.006 }),
    ],
    mirrored: false,
  }), (v) => ss(0.03, 0.0, v.z) * 0.006, coat, { bare: (v) => [k.face === '#c79480' ? '#4d3a30' : '#46352c', 0.9 * ss(0.0, 0.02, v.z)] });
  const limb = (name, len, r0, r1) => skin(name, () => ({ cell: 0.0105, parts: [new Cone([0, 0, 0], [0, -len, 0], r0, r1, { k: 0.02 })] }), () => 0.015, coat);
  const arms = [-1, 1].map((side) => new Limb(pivot, [side * 0.072, 0.215, 0.004], 0.125, 0.12, -1, [limb('arm', 0.125, 0.033, 0.023), limb('forearm', 0.12, 0.024, 0.0155), hand('hand', 0.03)]));
  const legs = [-1, 1].map((side) => new Limb(pivot, [side * 0.052, 0.01, 0.0], 0.135, 0.13, 1, [limb('thigh', 0.135, 0.05, 0.03), limb('shin', 0.13, 0.03, 0.0165), hand('foot', 0.036)]));
  // Its tail, as long as itself.
  const joints = [0, 1, 2, 3, 4, 5].map((i) => [0, 0, -i * 0.085]);
  const tailCoat = pelt('monkey-tail', k.name, () => ({ cell: 0.0105, parts: joints.slice(1).map((j, i) => new Cone(joints[i], j, 0.0165 - i * 0.0016, 0.015 - i * 0.0016, { k: 0.005 })) }), { palette: k.palette, dither: 0.7, fur, droop: 0.1, swirl: 0.3, long: () => 0.011, colour: (v, set) => (coat(v, set), set(2, ss(-0.1, -0.4, v.z) * 0.6)) });
  const tail = at(new THREE.Group(), 0, 0.02, -0.06);
  const along = (x, y, z) => -z / 0.085;
  const core = limber(tailCoat.geometry, tailCoat.skinMaterial, joints, along);
  tail.add(core);
  pivot.add(tail);
  return { group, body, pivot, head, eyes, arms, legs, tail, tailBones: core.userData.bones, live: swing, height: 0.52, pick: 0.36, center: 0.28, shadow: 0.17 };
}
// Sitting with its hands on its knees, scratching, picking at what it eats;
// going about on all fours.
function swing(m, dt, state, moving) {
  const t = m.time;
  const go = moving || state === 'walk' || state === 'hop';
  m.four = (m.four ?? 0) + ((go ? 1 : 0) - (m.four ?? 0)) * Math.min(1, dt * 7);
  const f = m.four;
  if (go) m.hopPhase += dt * (5 + m.hs * 3.2);
  const p = m.hopPhase;
  const joy = state === 'happy' ? Math.abs(Math.sin(t * 8)) * 0.14 : 0;
  const sleep = state === 'sleep';
  const pitch = 0.12 + f * 1.28 + (sleep ? 0.35 : 0) + (state === 'eat' ? 0.08 : 0) + Math.sin(t * 1.4) * 0.012;
  const y = 0.078 + f * 0.185 + joy + Math.abs(Math.sin(p)) * 0.012 * f;
  const z = -0.05 - f * 0.05;
  m.pivot.position.set(0, y, z);
  m.pivot.rotation.set(pitch, 0, 0);
  const o = { pitch, cy: y, cz: z };
  const mix = (a, b, k) => a + (b - a) * k;
  for (const [i, l] of m.legs.entries()) {
    const q = p + i * Math.PI;
    l.reach(mix(0.014 + joy, 0.014 + Math.max(0, Math.cos(q)) * 0.045, f), mix(0.125, z + 0.02 + Math.sin(q) * 0.09, f), o);
  }
  const scratch = !go && state === 'idle' && Math.sin(t * 0.7 + m.id) > 0.6;
  for (const [i, l] of m.arms.entries()) {
    const q = p + (1 - i) * Math.PI + 0.35;
    let [ty, tz, tip] = [0.175 + joy, 0.13, 0.9];
    if (scratch && i) [ty, tz, tip] = [0.4 + Math.sin(t * 15) * 0.018, 0.03, 2.4];
    else if (state === 'eat' && !i) [ty, tz, tip] = [0.24 + Math.max(0, Math.sin(t * 2.4)) * 0.11, 0.14, 0.4];
    else if (state === 'eat') [ty, tz, tip] = [0.03, 0.17, 0.3];
    else if (state === 'happy') [ty, tz, tip] = [0.45 + Math.sin(t * 11 + i * 2) * 0.05, 0.1, -1.2];
    l.reach(mix(ty, 0.012 + Math.max(0, Math.cos(q)) * 0.045, f), mix(tz, 0.165 + Math.sin(q) * 0.09, f), { ...o, tip: mix(tip, 0, f) });
  }
  m.head.rotation.set(-pitch * (sleep ? 0.2 : 0.96) + (state === 'eat' ? 0.25 + Math.sin(t * 9) * 0.03 : 0.04), !go && !sleep ? Math.sin(Math.floor(t * 0.8 + m.id) * 7.3) * 0.5 : 0, 0);
  if (!go) {
    m.gaze = (m.gaze ?? 0) + (m.head.rotation.y - (m.gaze ?? 0)) * Math.min(1, dt * 7);
    m.head.rotation.y = m.gaze;
  }
  m.tail.rotation.x = -pitch;
  m.tailBones.forEach((b, i) => {
    b.rotation.x = mix(i ? 0.02 : 0.35, i ? 0.3 - i * 0.16 : 0.55, f) + Math.sin(t * 1.2 - i * 0.7) * 0.04;
    b.rotation.y = Math.sin(t * 1.1 + m.id - i * 0.6) * (0.12 + f * 0.05) + (1 - f) * (i ? 0.28 : 0);
  });
  m.eyes.scale.y = sleep ? 0.12 : 1;
}

// ------------------------------------------------------------- kangaroos

const ROO = [
  { name: 'red', palette: ['#a3714c', '#dac5a8', '#7b5239', '#b68560'] },
  { name: 'grey', palette: ['#857a6d', '#cfc6b8', '#5c534a', '#968a7c'] },
];
function kangaroo(id) {
  const k = ROO[id % ROO.length];
  const fur = { cell: 0.0072, stretch: 3.8, locks: 0.2, rough: 0.84, fine: 0.7 };
  const skin = (name, sculpt, long, colour, more = {}) => worn(pelt(`roo-${name}`, k.name, sculpt, { palette: k.palette, dither: 0.6, fur, droop: 0.3, swirl: 0.4, long, colour, wet: 0.35, ...more }), 0.9);
  const coat = (v, set) => (set(2, ss(0.5, 0.75, v.noise(14)) * 0.45), set(3, ss(0.2, 0.9, v.ny) * 0.5));
  const { group, body, pivot } = rigged(1);
  // From its hips up to its shoulders, along y; leaning as pivot does.
  pivot.add(skin('body', () => ({
    cell: 0.022,
    parts: [
      new Blob([0, 0.0, 0.0], [0.15, 0.16, 0.15], { tag: 'back', k: 0.08, hair: [0, -1, 0] }),
      new Cone([0, 0.03, 0.0], [0, 0.31, 0.02], 0.145, 0.085, { tag: 'back', k: 0.08, flow: -1 }),
      new Blob([0, 0.07, 0.07], [0.115, 0.15, 0.085], { tag: 'belly', k: 0.08, hair: [0, -1, 0] }),
      new Blob([0, 0.3, 0.02], [0.088, 0.075, 0.075], { tag: 'back', k: 0.06, hair: [0, -1, 0] }),
      new Cone([0, 0.32, 0.03], [0, 0.49, 0.065], 0.066, 0.042, { tag: 'neck', k: 0.05, flow: -1 }),
      new Cone([-0.055, 0.105, 0.135], [0.055, 0.105, 0.135], 0.014, 0.014, { tag: 'belly', k: 0.03, hair: [0, -1, 0] }),
    ],
  }), () => 0.017, (v, set) => (coat(v, set), set(1, ss(0.25, 0.75, v.nz) * ss(0.02, 0.06, v.z)))));
  const skull = (scale) => {
    const h = new THREE.Group();
    h.scale.setScalar(scale);
    h.add(skin('head', () => ({
      cell: 0.0115,
      parts: [
        new Blob([0, 0.012, 0.02], [0.046, 0.05, 0.066], { tag: 'skull', k: 0.03, hair: [0, 0.2, -1] }),
        new Cone([0, 0.004, 0.06], [0, -0.022, 0.155], 0.04, 0.0245, { tag: 'muzzle', k: 0.03, flow: -1 }),
        new Blob([0, -0.022, 0.05], [0.036, 0.034, 0.055], { tag: 'cheek', k: 0.03, hair: [0, 0, -1] }),
        new Cone([0, 0.0, 0.0], [0, -0.045, -0.02], 0.043, 0.042, { tag: 'nape', k: 0.03 }),
      ],
    }), (v) => 0.009 - v.tag.muzzle * 0.004, (v, set) => (coat(v, set), set(1, ss(0.0, -0.5, v.ny) + ss(0.012, 0.004, Math.abs(v.y + 0.016 + (v.z - 0.07) * 0.1)) * ss(0.05, 0.08, v.z) * 0.8)), { bare: (v) => ['#231c1a', ss(0.158, 0.17, v.z) * ss(-0.034, -0.026, v.y)] }));
    const eyes = eyesAt(h, [0.0415, 0.022, 0.058, 0.0112, '#1d120c', 1.12]);
    for (const side of [-1, 1]) {
      const e = at(new THREE.Group(), side * 0.028, 0.05, 0.0);
      e.userData = { side };
      e.add(skin(`ear${side}`, () => ({ mirrored: false, plates: [[ear([0, 0, 0], [side * 0.34, 1, -0.12], [side * 0.5, 0, 0.85], 0.085, 0.0135, 0.026, 0.0042, { tag: 'ear', cup: -12, hair: [0, 1, 0] })]] }), (v) => 0.006 - ss(0, 0.4, v.nz) * 0.004, (v, set) => (coat(v, set), set(1, ss(0.0, 0.5, v.nz) * 0.7)), { bare: (v) => ['#c3a08c', ss(0.2, 0.7, v.nz) * 0.45] }));
      h.add(e);
    }
    return { h, eyes };
  };
  const main = skull(1);
  const head = at(main.h, 0, 0.5, 0.06);
  pivot.add(head);
  if (id % 3 === 0) {
    // A joey, looking out of its pouch.
    const joey = skull(0.58);
    joey.h.position.set(0, 0.165, 0.155);
    joey.h.rotation.x = 0.1;
    pivot.add(joey.h);
  }
  const limb = (name, parts, long = 0.013) => skin(name, () => ({ cell: 0.0135, parts }), () => long, (v, set) => (coat(v, set), set(2, ss(-0.05, -0.12, v.y) * 0.4)));
  const legs = [-1, 1].map((side) => new Limb(pivot, [side * 0.1, 0.01, 0.0], 0.23, 0.25, 1, [
    limb('thigh', [new Blob([0, -0.05, 0.0], [0.062, 0.115, 0.1], { k: 0.05, hair: [0, -1, 0] }), new Cone([0, -0.08, 0], [0, -0.23, 0.0], 0.07, 0.042, { k: 0.05 })]),
    limb('shin', [new Cone([0, 0, 0], [0, -0.13, 0.002], 0.042, 0.028, { k: 0.03 }), new Cone([0, -0.13, 0.002], [0, -0.25, 0], 0.028, 0.019, { k: 0.03 })], 0.009),
    (() => {
      const f = new THREE.Group();
      f.add(limb('foot', [new Cone([0, 0.0, -0.01], [0, -0.012, 0.13], 0.021, 0.02, { k: 0.02, hair: [0, 0, 1] }), new Cone([0, -0.012, 0.13], [0, -0.02, 0.225], 0.02, 0.0125, { k: 0.02, hair: [0, 0, 1] }), new Cone([side * 0.014, -0.014, 0.12], [side * 0.024, -0.02, 0.185], 0.011, 0.008, { k: 0.01, hair: [0, 0, 1] })], 0.006));
      f.add(mesh(geo(`roo-claws${side}`, () => solid.join([tube((q) => [0, -0.02 - 0.006 * q, 0.228 + 0.034 * q], 0.0072, 0.0018, 4, 7), tube((q) => [side * 0.025, -0.021 - 0.004 * q, 0.188 + 0.02 * q], 0.005, 0.0015, 4, 7)])), solid.horn('#2a2320')));
      return f;
    })(),
  ]));
  const arms = [-1, 1].map((side) => new Limb(pivot, [side * 0.078, 0.305, 0.035], 0.12, 0.115, -1, [
    limb('arm', [new Cone([0, 0.0, 0], [0, -0.12, 0], 0.034, 0.02, { k: 0.02 })], 0.011),
    limb('forearm', [new Cone([0, 0, 0], [0, -0.115, 0], 0.021, 0.0135, { k: 0.02 })], 0.008),
    (() => {
      const f = new THREE.Group();
      f.add(limb('paw', [new Blob([0, -0.004, 0.012], [0.0145, 0.0095, 0.02], { k: 0.01 }), ...[-1, 0, 1].map((q) => new Cone([q * 0.008, -0.005, 0.025], [q * 0.012, -0.01, 0.046], 0.0052, 0.004, { k: 0.005 }))], 0.003));
      return f;
    })(),
  ]));
  // The thick tail it leans on.
  const joints = [0, 1, 2, 3, 4, 5].map((i) => [0, 0, -i * 0.15]);
  const r = [0.092, 0.066, 0.05, 0.039, 0.029, 0.019];
  const tp = pelt('roo-tail', k.name, () => ({ cell: 0.0185, parts: joints.slice(1).map((j, i) => new Cone(joints[i], j, r[i], r[i + 1], { k: 0.02 })) }), { palette: k.palette, dither: 0.6, fur, droop: 0.2, swirl: 0.3, long: () => 0.012, colour: (v, set) => (coat(v, set), set(2, ss(-0.3, -0.75, v.z) * 0.6)) });
  const tail = at(new THREE.Group(), 0, -0.02, -0.09);
  const core = limber(tp.geometry, tp.skinMaterial, joints, (x, y, z) => -z / 0.15);
  tail.add(core);
  pivot.add(tail);
  return { group, body, pivot, head, eyes: main.eyes, legs, arms, tail, tailBones: core.userData.bones, live: bound, height: 1.12, pick: 0.45, center: 0.6, shadow: 0.26 };
}
// Great bounds on its back feet, leaning into them, its tail going up as its
// feet come down; standing, propped on its tail; bent down to graze.
function bound(m, dt, state, moving) {
  const t = m.time;
  const go = moving || state === 'walk' || state === 'hop';
  m.four = (m.four ?? 0) + ((go ? 1 : 0) - (m.four ?? 0)) * Math.min(1, dt * 6);
  const f = m.four;
  if (go) m.hopPhase += dt * (5.6 + m.hs * 0.5);
  const p = m.hopPhase;
  const up = Math.max(0, Math.sin(p)) * f;
  const swing = Math.cos(p) * f;
  const joy = state === 'happy' ? Math.abs(Math.sin(t * 7)) * 0.22 : 0;
  const sleep = state === 'sleep';
  m.down = (m.down ?? 0) + ((state === 'eat' ? 1 : 0) - (m.down ?? 0)) * Math.min(1, dt * 3);
  const d = m.down * (1 - f);
  const pitch = 0.22 + f * 0.62 + d * 1.12 + (sleep ? 0.4 : 0) - swing * 0.08;
  const y = 0.4 + up * 0.34 + joy - (sleep ? 0.2 : 0) - f * 0.03 - d * 0.03;
  m.pivot.position.set(0, y, -0.08);
  m.pivot.rotation.set(pitch, 0, 0);
  const o = { pitch, cy: y, cz: -0.08 };
  for (const [i, l] of m.legs.entries()) {
    // Pushed off behind, swung through in front.
    const fy = 0.034 + (up > 0 ? up * 0.3 : 0) + joy;
    const fz = -0.13 + f * (0.06 - swing * 0.26) + (i ? 0.008 : 0) - d * 0.02;
    l.reach(fy, fz, { ...o, tip: f * (up * 0.55 * (swing > 0 ? 1.4 : -0.35)) });
  }
  for (const [i, l] of m.arms.entries()) {
    if (d > 0.5) l.reach(0.02, 0.33 + i * 0.02, { ...o });
    else l.reach(y + 0.12 - f * 0.02 + Math.sin(t * 1.5 + i) * 0.01 + joy * 0.2, 0.17 + f * 0.17, { ...o, tip: 1.0 });
  }
  m.head.rotation.set(-pitch + 0.1 + d * 0.75 + (sleep ? 0.4 : 0) + (state === 'eat' ? Math.sin(t * 7) * 0.03 : 0), !go && !sleep && state !== 'eat' ? Math.sin(t * 0.5 + m.id) * 0.6 : 0, 0);
  m.tail.rotation.x = -pitch;
  const reach = [0.62, -0.24, -0.2, -0.12, -0.05, 0];
  m.tailBones.forEach((b, i) => {
    b.rotation.x = (reach[i] ?? 0) * -1 * (1 - f) + (i ? 0.02 : 0.05) * f + swing * (i ? 0.06 : -0.16);
    b.rotation.x *= i ? 1 : 1;
    b.rotation.y = Math.sin(t * 0.9 + m.id - i * 0.5) * 0.035;
  });
  m.eyes.scale.y = sleep ? 0.12 : 1;
}

// ----------------------------------------------------------------- seals

function seal(id = 0) {
  const k = id % 2 ? { name: 'dark', palette: ['#4e4a46', '#8f887c', '#2e2b29', '#a59d8f'] } : { name: 'pale', palette: ['#8b867c', '#c9c2b2', '#55514b', '#494540'] };
  const { group, body, pivot } = rigged(1);
  // Short wet hair, spotted.
  const paint = { palette: k.palette, dither: 0.25, fur: { cell: 0.0058, stretch: 4, locks: 0.06, rough: 0.36, sheen: 0.8, fine: 0.35 }, pattern: 1, patScale: 21, droop: 0.05, swirl: 0.2, wet: 0.2, long: () => 0.005, colour: (v, set) => (set(1, ss(-0.1, -0.7, v.ny)), set(3, 0.8 * ss(-0.75, -0.2, v.ny))) };
  const skin = (name, sculpt, more = {}) => worn(pelt(`seal-${name}`, k.name, sculpt, { ...paint, ...more }), 0.8);
  pivot.add(skin('body', () => ({
    cell: 0.021,
    parts: [
      new Cone([0, 0.095, -0.46], [0, 0.145, -0.12], 0.052, 0.148, { k: 0.08, flow: -1 }),
      new Cone([0, 0.145, -0.12], [0, 0.17, 0.12], 0.148, 0.142, { k: 0.08, flow: -1 }),
      new Cone([0, 0.17, 0.12], [0, 0.265, 0.27], 0.138, 0.092, { k: 0.06, flow: -1 }),
      new Blob([0, 0.07, 0.0], [0.142, 0.068, 0.28], { k: 0.06, hair: [0, 0, -1] }),
    ],
  })));
  const head = at(new THREE.Group(), 0, 0.305, 0.31);
  pivot.add(head);
  head.add(skin('head', () => ({
    cell: 0.0135,
    parts: [
      new Blob([0, 0.012, 0.018], [0.083, 0.077, 0.092], { k: 0.04, hair: [0, 0, -1] }),
      new Cone([0, 0.0, 0.0], [0, -0.045, -0.05], 0.08, 0.094, { k: 0.04 }),
      new Cone([0, -0.008, 0.08], [0, -0.014, 0.12], 0.046, 0.032, { tag: 'muzzle', k: 0.035, flow: -1 }),
      ...[-1, 1].map((side) => new Blob([side * 0.019, -0.021, 0.122], [0.0215, 0.0185, 0.0215], { tag: 'muzzle', k: 0.012, side })),
      new Blob([0, -0.04, 0.108], [0.022, 0.013, 0.024], { tag: 'muzzle', k: 0.012 }),
    ],
  }), { patScale: 30, bare: (v) => ['#1f1b1a', ss(0.0165, 0.01, Math.hypot(v.x * 0.9, (v.y - 0.0) * 1.2)) * ss(0.126, 0.136, v.z)] }));
  const eyes = eyesAt(head, [0.0515, 0.022, 0.0795, 0.0185, '#150e0b', 0.62]);
  head.add(whiskers('seal', { x: 0.025, y: -0.02, z: 0.132, len: 0.085, n: 7, droop: 0.4, hex: '#cfc8ba' }));
  // Its flippers: webbed, with a claw to each finger.
  const flipper = (name, side, front) => {
    const f = new THREE.Group();
    const dir = front ? [side * 0.62, -0.12, -0.35] : [side * 0.22, 0.0, -1];
    const l = Math.hypot(...dir);
    const d = dir.map((q) => q / l);
    const len = front ? 0.17 : 0.17;
    f.add(skin(`${name}${side}`, () => ({
      cell: 0.0095,
      mirrored: false,
      parts: [0, 1, 2, 3, 4].map((i) => {
        const q = (i / 4 - 0.5) * 0.62;
        const w = [d[0] * Math.cos(q) - d[2] * Math.sin(q) * side, d[1], d[2] * Math.cos(q) + d[0] * Math.sin(q) * side];
        const n = len * (front ? 1 - i * 0.07 : 0.86 + Math.abs(i - 2) * 0.07);
        return new Cone([0, 0, 0], w.map((v) => v * n), 0.026, 0.0095, { k: 0.014 });
      }),
    }), { patScale: 26, colour: (v, set) => set(2, 0.45) }));
    return f;
  };
  const flippers = [-1, 1].map((side) => {
    const f = at(flipper('front', side, true), side * 0.115, 0.085, 0.13);
    f.userData.side = side;
    pivot.add(f);
    return f;
  });
  const tail = at(new THREE.Group(), 0, 0.09, -0.47);
  for (const side of [-1, 1]) tail.add(at(flipper('back', side, false), side * 0.022, 0, 0));
  pivot.add(tail);
  const ball = at(new THREE.Group(), 0, 0.2, 0.13);
  ball.add(mesh(sphere(1, 32, 24), toyMaterial({ color: '#ffffff', roughness: 0.42, clearcoat: 0.4, map: picture('beach-ball', 256, 64, (c, w, h) => ['#d9d4c8', '#b8352c', '#d9d4c8', '#2c5a9c', '#d9d4c8', '#d9a52c'].forEach((q, i) => {
    c.fillStyle = q;
    c.fillRect((i / 6) * w, 0, w / 6 + 1, h);
  })) }), 0, 0, 0, 0.1));
  ball.visible = false;
  head.add(ball);
  return { group, body, pivot, head, eyes, flippers, tail, ball, height: 0.46, shadow: 0.32, pick: 0.45 };
}

export const SMALL = { bunny, monkey, kangaroo, seal };
