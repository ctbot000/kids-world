// The animal heads of a Real Island's players (render/avatar.js: a bunny, a
// cat, a bear … standing on two legs in a T-shirt), sculpted and in fur like
// the animals that live there: a skull as big as the toy's, so every hat
// fits, with the muzzle, the nose, the ears and the eyes of the real thing.
// And their furry arms, hands and tails. All in the skull's own measure.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, toyMaterial } from '../toon.js';
import { Blob, clamp, Cone, Part, Plate, Sculpture, smooth as ss } from '../dog-sculpt.js';
import { eyeBall } from '../dog-model.js';
import { arms, restHand, stuff } from './body.js';
import { picture } from './forms.js';
import { coated, pelt, tube, worn } from './pelt.js';
import { whiskers } from './small.js';
import { rand } from './hair.js';

const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((q) => q / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const both = (fn) => [-1, 1].flatMap(fn);

// The colours of real coats, for the names the dressing-up window knows
// (shared/words.js FUR_COLORS): some no animal has, but dyed as wool is.
export const FURS = {
  white: '#e6e0d4',
  cream: '#d9c096',
  tan: '#b58a55',
  orange: '#a8652f',
  brown: '#6a4630',
  gray: '#85878c',
  pink: '#d5949c',
  mint: '#6da57a',
  lavender: '#9685ba',
  sky: '#6f9dbb',
  yellow: '#c9a448',
  charcoal: '#383a3f',
  lime: '#7da548',
};
const WHITE = '#ece7dc';
const BLACK = '#191616';
const mixed = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

// ---------------------------------------------------------------- eyes

// An eye seen from in front: its iris nearly fills it; pupil: 'round', 'slit'
// or 'bar'.
const irisOf = (hex, pupil) =>
  picture(`beast-eye|${hex}|${pupil}`, 256, 256, (g) => {
    const r = rand(23);
    const c = new THREE.Color(hex);
    const css = (k) => `#${c.clone().multiplyScalar(k).getHexString()}`;
    g.fillStyle = '#3a2a22';
    g.fillRect(0, 0, 256, 256);
    const iris = g.createRadialGradient(128, 128, 20, 128, 128, 118);
    iris.addColorStop(0, css(0.8));
    iris.addColorStop(0.35, css(1.25));
    iris.addColorStop(0.75, css(0.85));
    iris.addColorStop(0.93, css(0.3));
    iris.addColorStop(1, '#120b08');
    g.fillStyle = iris;
    g.beginPath();
    g.arc(128, 128, 118, 0, 7);
    g.fill();
    for (let i = 0; i < 220; i++) {
      const a = r() * Math.PI * 2;
      const [r0, r1] = [36 + r() * 20, 66 + r() * 46];
      g.strokeStyle = r() < 0.5 ? css(1.7) : css(0.4);
      g.globalAlpha = 0.14 + r() * 0.24;
      g.lineWidth = 0.8 + r() * 1.4;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      g.lineTo(128 + Math.cos(a + (r() - 0.5) * 0.16) * r1, 128 + Math.sin(a + (r() - 0.5) * 0.16) * r1);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#050303';
    g.beginPath();
    if (pupil === 'slit') g.ellipse(128, 128, 17, 74, 0, 0, 7);
    else if (pupil === 'bar') g.ellipse(128, 128, 78, 30, 0, 0, 7);
    else g.arc(128, 128, 54, 0, 7);
    g.fill();
  });
const eyeStuffs = new Map();
function eyeStuff(hex, pupil) {
  const key = `${hex}|${pupil}`;
  if (!eyeStuffs.has(key)) eyeStuffs.set(key, toyMaterial({ map: irisOf(hex, pupil), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.1 }));
  return eyeStuffs.get(key);
}

// The way an eye looks: out to the side by `out`, up by `up`.
const looks = (side, e) => [Math.sin(e.out) * Math.cos(e.up ?? 0) * side, Math.sin(e.up ?? 0), Math.cos(e.out) * Math.cos(e.up ?? 0)];

// The slit between the lids of an eye, cut straight in along the way it looks:
// wide, high above the middle and low below it (each times its radius); lift:
// how far its outer corner is up.
class Lids extends Part {
  constructor(c, side, e) {
    super({ tag: 'rim', reach: 0.008, cut: true, k: 0.006, side });
    this.c = c;
    this.d = looks(side, e);
    this.s = unit(cross([0, 1, 0], this.d)).map((v) => v * side);
    this.t = unit(cross(this.d, this.s)).map((v) => v * side);
    this.w = e.r * (e.wide ?? 0.98);
    this.hu = e.r * (e.high ?? 0.62);
    this.hl = e.r * (e.low ?? 0.62);
    this.lift = e.lift ?? 0;
    this.round = e.round ?? 0.72;
    this.r = e.r * 3;
  }

  at(x, y, z) {
    const { c, d, s, t } = this;
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]];
    const w = px * d[0] + py * d[1] + pz * d[2];
    if (w < 0) return Math.hypot(px, py, pz);
    const u = (px * s[0] + py * s[1] + pz * s[2]) / this.w;
    const v = px * t[0] + py * t[1] + pz * t[2] - u * this.lift * this.w;
    if (Math.abs(u) >= 1) return Math.hypot((Math.abs(u) - 1) * this.w, v);
    const q = 1 - u * u;
    return Math.max(v - this.hu * q ** this.round, -v - this.hl * q ** this.round) * 0.86;
  }
}
const lidOf = (e) =>
  geo(`beast-lid|${e.r}`, () => {
    // (Half a ball, its edge level when it is shut.)
    const g = new THREE.SphereGeometry(e.r * 1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    return g;
  });
function putEyes(skull, list, lidColor) {
  const lids = [];
  const eyes = new THREE.Group();
  skull.add(eyes);
  for (const e of list) {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(side * e.x, e.y, e.z);
      g.rotation.set(-(e.up ?? 0), side * e.out, 0, 'YXZ');
      const b = mesh(eyeBall(), eyeStuff(e.hex, e.pupil ?? 'round'), 0, 0, 0, e.r);
      b.receiveShadow = true;
      g.add(b);
      const lid = mesh(lidOf(e), stuff(lidColor, 'skin', { painted: false }));
      lid.rotation.x = -0.95;
      lids.push(lid);
      g.add(lid);
      eyes.add(g);
    }
  }
  // (Shut: down until its edge is under the slit.)
  eyes.userData.blink = (shut) => {
    for (const l of lids) l.rotation.x = shut ? 0.75 : -0.95;
  };
  return eyes;
}

// ---------------------------------------------------------------- heads

const NOSE = '#1d1716';
// An ear, or any thin plate: from root up by len, its hollow facing `face`.
const ear = (root, up, face, len, r0, r1, th, o = {}) => {
  const u = unit(up);
  const v = unit(cross(u, face));
  return new Plate(root, u, v, cross(v, u), len, r0, r1, th, { tag: 'ear', hair: up, ...o });
};
const neck = (r = 0.148) => [
  new Cone([0, -0.1, -0.06], [0, -0.42, -0.06], 0.2, r, { k: 0.07, tag: 'neck' }),
  new Cone([0, -0.42, -0.06], [0, -0.72, -0.045], r, r * 1.06, { k: 0.04, tag: 'neck' }),
];
const back = (o) => ({ hair: [0, 0.15, -1], ...o });

// Each: its clay (parts, plates), its eyes, and its paint for a coat of the
// colour `c`: what palette, how long the hair (v: see pelt.js), which colour
// where, and what is bare.
const HEADS = {
  bunny: {
    parts: () => [
      new Blob([0, 0.045, -0.03], [0.262, 0.275, 0.285], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.05, 0.11], [0.198, 0.2, 0.2], back({ tag: 'face', k: 0.08 })),
      new Blob([0, -0.1, 0.225], [0.115, 0.105, 0.12], back({ tag: 'muzzle', k: 0.08 })),
      ...both((s) => [new Blob([s * 0.075, -0.135, 0.222], [0.082, 0.075, 0.088], back({ tag: 'muzzle', k: 0.05, side: s })), new Blob([s * 0.185, 0.03, 0.145], [0.075, 0.075, 0.075], back({ tag: 'lid', k: 0.05, side: s }))]),
      new Blob([0, -0.21, 0.185], [0.07, 0.05, 0.07], back({ tag: 'chin', k: 0.04 })),
      new Blob([0, -0.058, 0.338], [0.034, 0.022, 0.022], back({ tag: 'nose', k: 0.02 })),
      ...neck(),
      new Cone([0, -0.075, 0.375], [0, -0.135, 0.34], 0.005, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008 }),
      ...both((s) => [new Cone([0, -0.135, 0.34], [s * 0.05, -0.165, 0.31], 0.006, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }), new Blob([s * 0.017, -0.055, 0.366], [0.008, 0.004, 0.01], { tag: 'mouth', reach: 0.007, cut: true, k: 0.005, side: s })]),
    ],
    ears: (s) => ear([s * 0.105, 0.285, -0.05], [s * 0.2, 1, -0.16], [s * 0.42, 0, 0.9], 0.47, 0.05, 0.07, 0.013, { cup: -4, curl: 0.12 }),
    eyes: [{ x: 0.182, y: 0.03, z: 0.15, r: 0.062, hex: '#5a3418', out: 1.0, high: 0.78, low: 0.72, round: 0.5 }],
    paint: (c) => ({ palette: [c, mixed(c, WHITE, 0.8), mixed(c, '#3a2a20', 0.55), mixed(c, '#a5794c', 0.18)] }),
    long: (v) => 0.034 + 0.02 * v.tag.neck - 0.018 * v.tag.muzzle,
    colour: (v, set) => (set(3, ss(0.4, 0.7, v.noise(7)) * 0.6), set(1, v.tag.muzzle * ss(0.2, -0.4, v.ny)), set(1, v.tag.chin)),
    inner: '#c08c80',
    bareNose: '#b57c74',
    whiskers: { x: 0.07, y: -0.1, z: 0.3, len: 0.3 },
  },
  cat: {
    parts: () => [
      new Blob([0, 0.03, -0.04], [0.275, 0.268, 0.275], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.04, 0.09], [0.215, 0.18, 0.18], back({ tag: 'face', k: 0.08 })),
      new Cone([0, 0.07, 0.19], [0, -0.05, 0.292], 0.055, 0.036, back({ tag: 'bridge', k: 0.05 })),
      ...both((s) => [
        new Blob([s * 0.155, -0.075, 0.06], [0.115, 0.125, 0.135], back({ tag: 'cheek', k: 0.06, side: s, hair: [s * 0.7, -0.4, -0.7] })),
        new Blob([s * 0.05, -0.108, 0.258], [0.068, 0.054, 0.062], back({ tag: 'muzzle', k: 0.022, side: s })),
        new Blob([s * 0.116, 0.02, 0.2], [0.082, 0.078, 0.075], back({ tag: 'lid', k: 0.035, side: s })),
      ]),
      new Blob([0, -0.172, 0.215], [0.052, 0.04, 0.055], back({ tag: 'chin', k: 0.03 })),
      new Blob([0, -0.064, 0.318], [0.028, 0.017, 0.018], back({ tag: 'nose', k: 0.012 })),
      ...neck(),
      new Cone([0, -0.085, 0.33], [0, -0.13, 0.315], 0.005, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008 }),
      ...both((s) => [new Cone([0, -0.13, 0.318], [s * 0.075, -0.155, 0.268], 0.006, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }), new Blob([s * 0.014, -0.066, 0.336], [0.006, 0.005, 0.008], { tag: 'mouth', reach: 0.007, cut: true, k: 0.004, side: s })]),
    ],
    ears: (s) => ear([s * 0.165, 0.18, -0.03], [s * 0.42, 1, -0.06], [s * 0.4, 0, 0.92], 0.21, 0.1, 0.016, 0.013, { cup: -2.6 }),
    eyes: [{ x: 0.116, y: 0.02, z: 0.205, r: 0.062, hex: '#a3a83c', out: 0.3, pupil: 'slit', high: 0.6, low: 0.62, lift: 0.16, wide: 0.96 }],
    paint: (c) => ({ palette: [c, mixed(c, WHITE, 0.82), mixed(c, '#231712', 0.62), mixed(c, '#8a6a45', 0.2)] }),
    long: (v) => 0.03 + 0.035 * v.tag.cheek + 0.02 * v.tag.neck - 0.018 * (v.tag.muzzle + v.tag.bridge),
    // A tabby: an M on its brow, lines back from its eyes, rings round its neck.
    colour: (v, set) => {
      const brow = ss(0.07, 0.12, v.y) * ss(0.02, 0.1, v.z + v.y * 0.4);
      set(2, brow * ss(0.1, 0.6, Math.sin(Math.abs(v.x) * 62 + 1.2 + (v.noise(6) - 0.5) * 2)) * 0.85);
      set(2, ss(0.16, 0.21, Math.abs(v.x)) * ss(0.12, 0.02, v.y) * ss(0.2, 0.7, Math.sin(v.y * 58 + v.z * 14 + (v.noise(5) - 0.5) * 2)) * 0.8);
      set(2, ss(0.0, -0.1, v.z) * ss(0.2, 0.7, Math.sin(v.y * 34 + (v.noise(5) - 0.5) * 3)) * 0.7);
      set(1, Math.max(v.tag.muzzle, v.tag.chin));
      set(1, v.tag.neck * ss(0.0, 0.5, v.nz) * 0.9);
    },
    inner: '#c39186',
    bareNose: '#a9655c',
    whiskers: { x: 0.07, y: -0.1, z: 0.29, len: 0.33 },
  },
  bear: {
    parts: () => [
      new Blob([0, 0.045, -0.05], [0.29, 0.275, 0.275], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.03, 0.07], [0.225, 0.2, 0.2], back({ tag: 'face', k: 0.09 })),
      new Cone([0, -0.07, 0.17], [0, -0.092, 0.335], 0.122, 0.084, back({ tag: 'muzzle', k: 0.06 })),
      new Cone([0, -0.165, 0.12], [0, -0.172, 0.29], 0.075, 0.05, back({ tag: 'chin', k: 0.035 })),
      new Blob([0, -0.043, 0.408], [0.052, 0.036, 0.03], back({ tag: 'nose', k: 0.022 })),
      ...both((s) => [new Blob([s * 0.18, -0.085, 0.0], [0.13, 0.15, 0.16], back({ tag: 'cheek', k: 0.07, side: s, hair: [s * 0.5, -0.5, -0.7] })), new Blob([s * 0.108, 0.045, 0.2], [0.055, 0.05, 0.05], back({ tag: 'lid', k: 0.04, side: s }))]),
      ...neck(0.16),
      new Cone([0, -0.075, 0.435], [0, -0.125, 0.42], 0.005, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008 }),
      ...both((s) => [
        new Cone([0, -0.128, 0.42], [s * 0.075, -0.15, 0.33], 0.007, 0.007, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Cone([s * 0.075, -0.15, 0.33], [s * 0.115, -0.14, 0.2], 0.007, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Blob([s * 0.024, -0.045, 0.436], [0.011, 0.01, 0.014], { tag: 'mouth', reach: 0.007, cut: true, k: 0.006, side: s }),
      ]),
    ],
    ears: (s) => ear([s * 0.2, 0.205, -0.07], [s * 0.7, 1, -0.05], [s * 0.15, 0, 1], 0.06, 0.07, 0.08, 0.024, { cup: -2.5 }),
    eyes: [{ x: 0.108, y: 0.045, z: 0.212, r: 0.036, hex: '#4b2a14', out: 0.35 }],
    paint: (c) => ({ palette: [c, mixed(c, '#c39a68', 0.55), mixed(c, '#120c0a', 0.5), mixed(c, '#8a5c38', 0.35)] }),
    long: (v) => 0.055 + 0.03 * (v.tag.cheek + v.tag.neck) - 0.043 * Math.max(v.tag.muzzle, v.tag.chin),
    colour: (v, set) => (set(3, ss(0.35, 0.7, v.noise(6)) * 0.7), set(1, Math.max(v.tag.muzzle, v.tag.chin) * 0.85), set(2, ss(0.04, 0.0, Math.hypot(Math.abs(v.x) - 0.108, v.y - 0.045) - 0.036) * 0.6)),
    inner: '#5a4438',
    bareNose: NOSE,
  },
  puppy: {
    parts: () => [
      new Blob([0, 0.045, -0.05], [0.262, 0.265, 0.27], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.03, 0.06], [0.2, 0.185, 0.185], back({ tag: 'face', k: 0.08 })),
      new Cone([0, -0.045, 0.17], [0, -0.066, 0.375], 0.1, 0.076, back({ tag: 'muzzle', k: 0.05 })),
      new Cone([0, -0.175, 0.1], [0, -0.17, 0.3], 0.062, 0.04, back({ tag: 'chin', k: 0.03 })),
      new Blob([0, -0.02, 0.442], [0.05, 0.038, 0.032], back({ tag: 'nose', k: 0.018 })),
      ...both((s) => [
        new Cone([s * 0.05, -0.105, 0.15], [s * 0.036, -0.1, 0.372], 0.068, 0.054, back({ tag: 'muzzle', k: 0.03, side: s, hair: [s * 0.3, -0.5, -0.8] })),
        new Blob([s * 0.1, 0.05, 0.19], [0.062, 0.058, 0.058], back({ tag: 'lid', k: 0.04, side: s })),
        new Blob([s * 0.16, -0.09, 0.0], [0.11, 0.13, 0.15], back({ tag: 'cheek', k: 0.07, side: s })),
      ]),
      ...neck(),
      new Cone([0, -0.056, 0.466], [0, -0.115, 0.43], 0.005, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008 }),
      ...both((s) => [
        new Cone([0, -0.12, 0.425], [s * 0.072, -0.158, 0.34], 0.007, 0.007, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Cone([s * 0.072, -0.158, 0.34], [s * 0.115, -0.13, 0.16], 0.007, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Blob([s * 0.022, -0.02, 0.471], [0.01, 0.01, 0.014], { tag: 'mouth', reach: 0.007, cut: true, k: 0.006, side: s }),
      ]),
    ],
    ears: (s) => ear([s * 0.2, 0.185, -0.03], [s * 0.42, -1, 0.12], [s * -1, -0.4, 0.1], 0.24, 0.075, 0.09, 0.018, { cup: 1.2, curl: 0.5 }),
    eyes: [{ x: 0.1, y: 0.05, z: 0.205, r: 0.045, hex: '#5a3416', out: 0.28, high: 0.66, low: 0.6 }],
    paint: (c) => ({ palette: [c, mixed(c, WHITE, 0.45), mixed(c, '#4a2f1c', 0.4), mixed(c, '#8a5f38', 0.3)], dither: 0.4 }),
    long: (v) => 0.019 + 0.02 * v.tag.neck + 0.007 * v.tag.cheek - 0.009 * Math.max(v.tag.muzzle, v.tag.chin),
    colour: (v, set) => (set(3, ss(0.35, 0.7, v.noise(6)) * 0.6), set(1, Math.max(v.tag.muzzle, v.tag.chin) * 0.35), set(1, v.tag.neck * ss(0.2, 0.8, v.nz) * 0.6), set(2, v.tag.ear * 0.9)),
    inner: '#b98a7c',
    bareNose: NOSE,
  },
  fox: {
    parts: () => [
      new Blob([0, 0.04, -0.05], [0.265, 0.25, 0.262], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.035, 0.06], [0.2, 0.17, 0.175], back({ tag: 'face', k: 0.08 })),
      new Cone([0, -0.05, 0.16], [0, -0.1, 0.4], 0.088, 0.036, back({ tag: 'muzzle', k: 0.06 })),
      new Cone([0, -0.135, 0.12], [0, -0.142, 0.35], 0.046, 0.022, back({ tag: 'chin', k: 0.022 })),
      new Blob([0, -0.09, 0.432], [0.027, 0.022, 0.02], back({ tag: 'nose', k: 0.012 })),
      ...both((s) => [
        new Blob([s * 0.165, -0.085, 0.0], [0.125, 0.12, 0.135], back({ tag: 'cheek', k: 0.06, side: s, hair: [s * 0.8, -0.6, -0.5] })),
        new Blob([s * 0.105, 0.022, 0.18], [0.058, 0.052, 0.055], back({ tag: 'lid', k: 0.04, side: s })),
      ]),
      ...neck(),
      ...both((s) => [
        new Cone([0, -0.128, 0.425], [s * 0.034, -0.137, 0.35], 0.005, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }),
        new Cone([s * 0.034, -0.137, 0.35], [s * 0.08, -0.125, 0.18], 0.006, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }),
        new Blob([s * 0.012, -0.092, 0.45], [0.006, 0.006, 0.009], { tag: 'mouth', reach: 0.007, cut: true, k: 0.004, side: s }),
      ]),
    ],
    ears: (s) => ear([s * 0.155, 0.18, -0.05], [s * 0.34, 1, -0.06], [s * 0.42, 0, 0.9], 0.29, 0.095, 0.013, 0.013, { cup: -2.8 }),
    eyes: [{ x: 0.105, y: 0.022, z: 0.195, r: 0.042, hex: '#b87a2c', out: 0.42, pupil: 'slit', lift: 0.22, high: 0.55, low: 0.5 }],
    paint: (c) => ({ palette: [c, WHITE, '#1d1715', mixed(c, '#5a2f16', 0.35)] }),
    long: (v) => 0.034 + 0.05 * v.tag.cheek + 0.04 * v.tag.neck - 0.022 * Math.max(v.tag.muzzle, v.tag.chin),
    colour: (v, set) => {
      set(3, ss(0.35, 0.7, v.noise(6)) * 0.6);
      // White below, from the mouth back over the cheeks and down the throat.
      set(1, ss(-0.055, -0.095, v.y + Math.abs(v.x) * 0.12 + (v.noise(8) - 0.5) * 0.04) * ss(-0.12, 0.0, v.z));
      set(1, Math.max(v.tag.chin, v.tag.neck * ss(-0.1, 0.4, v.nz)));
      set(2, v.tag.muzzle * ss(0.02, 0.0, Math.abs(v.y + 0.075 + (v.z - 0.2) * 0.1 - 0.0)) * ss(0.2, 0.3, v.z) * 0.45);
      set(2, v.tag.ear * ss(0.3, -0.1, v.nz) * ss(0.26, 0.34, v.y));
    },
    inner: '#d8c8b4',
    furryInner: true,
    bareNose: '#141010',
    whiskers: { x: 0.05, y: -0.1, z: 0.35, len: 0.22, hex: '#1c1614' },
  },
  panda: {
    parts: () => [
      new Blob([0, 0.045, -0.05], [0.295, 0.275, 0.275], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.03, 0.07], [0.24, 0.205, 0.2], back({ tag: 'face', k: 0.09 })),
      new Cone([0, -0.075, 0.16], [0, -0.09, 0.29], 0.115, 0.085, back({ tag: 'muzzle', k: 0.07 })),
      new Cone([0, -0.165, 0.1], [0, -0.17, 0.25], 0.075, 0.05, back({ tag: 'chin', k: 0.035 })),
      new Blob([0, -0.045, 0.362], [0.046, 0.03, 0.028], back({ tag: 'nose', k: 0.02 })),
      ...both((s) => [new Blob([s * 0.2, -0.075, 0.0], [0.14, 0.15, 0.17], back({ tag: 'cheek', k: 0.07, side: s, hair: [s * 0.5, -0.5, -0.7] })), new Blob([s * 0.115, 0.03, 0.2], [0.06, 0.055, 0.05], back({ tag: 'lid', k: 0.04, side: s }))]),
      ...neck(0.16),
      new Cone([0, -0.07, 0.388], [0, -0.12, 0.372], 0.005, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008 }),
      ...both((s) => [
        new Cone([0, -0.122, 0.372], [s * 0.075, -0.145, 0.29], 0.007, 0.007, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Blob([s * 0.021, -0.047, 0.388], [0.01, 0.009, 0.013], { tag: 'mouth', reach: 0.007, cut: true, k: 0.006, side: s }),
      ]),
    ],
    ears: (s) => ear([s * 0.205, 0.21, -0.07], [s * 0.7, 1, -0.05], [s * 0.15, 0, 1], 0.055, 0.072, 0.08, 0.024, { cup: -2.5 }),
    eyes: [{ x: 0.115, y: 0.03, z: 0.212, r: 0.036, hex: '#3a2114', out: 0.38 }],
    paint: (c) => ({ palette: [mixed(c, WHITE, 0.35), WHITE, BLACK, mixed(c, '#8a7a60', 0.15)] }),
    long: (v) => 0.05 + 0.03 * (v.tag.cheek + v.tag.neck) - 0.036 * Math.max(v.tag.muzzle, v.tag.chin),
    colour: (v, set) => {
      set(3, ss(0.45, 0.75, v.noise(5)) * 0.5);
      // A black patch round each eye, drooping outwards; black ears.
      const [x, y] = [Math.abs(v.x) - 0.122, v.y - 0.02];
      const [a, b] = [x * 0.8 - y * 0.6, x * 0.6 + y * 0.8];
      set(2, ss(1.12, 0.9, Math.hypot(a / 0.08, b / 0.056) + (v.noise(14) - 0.5) * 0.12) * ss(0.02, 0.1, v.z));
      set(2, v.tag.ear);
      set(2, v.tag.neck * ss(-0.42, -0.5, v.y));
    },
    inner: '#1d1918',
    bareNose: NOSE,
    lid: '#1d1918',
  },
  pig: {
    parts: () => [
      new Blob([0, 0.045, -0.06], [0.272, 0.268, 0.275], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.04, 0.07], [0.225, 0.2, 0.2], back({ tag: 'face', k: 0.09 })),
      new Cone([0, -0.05, 0.16], [0, -0.066, 0.37], 0.12, 0.08, back({ tag: 'muzzle', k: 0.06 })),
      new Blob([0, -0.06, 0.41], [0.094, 0.078, 0.032], back({ tag: 'nose', k: 0.018 })),
      new Cone([0, -0.17, 0.08], [0, -0.165, 0.32], 0.075, 0.045, back({ tag: 'chin', k: 0.03 })),
      ...both((s) => [
        new Blob([s * 0.15, -0.14, 0.03], [0.12, 0.12, 0.15], back({ tag: 'cheek', k: 0.07, side: s })),
        new Blob([s * 0.138, 0.052, 0.18], [0.055, 0.048, 0.05], back({ tag: 'lid', k: 0.035, side: s })),
        new Cone([s * 0.05, 0.1, 0.215], [s * 0.18, 0.105, 0.14], 0.02, 0.018, back({ tag: 'lid', k: 0.05, side: s })),
      ]),
      ...neck(0.16),
      ...both((s) => [
        new Blob([s * 0.034, -0.058, 0.444], [0.0145, 0.022, 0.026], { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }),
        new Cone([0, -0.137, 0.385], [s * 0.065, -0.142, 0.32], 0.007, 0.007, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s }),
        new Cone([s * 0.065, -0.142, 0.32], [s * 0.135, -0.105, 0.17], 0.007, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.012, side: s }),
      ]),
    ],
    ears: (s) => ear([s * 0.17, 0.2, -0.01], [s * 0.62, 0.75, 0.5], [s * 0.15, -0.6, 0.8], 0.2, 0.1, 0.02, 0.014, { cup: -2.4, curl: 0.9 }),
    eyes: [{ x: 0.138, y: 0.052, z: 0.19, r: 0.036, hex: '#6a4a34', out: 0.55, high: 0.56, low: 0.56 }],
    paint: (c) => ({ palette: [mixed(c, '#e8d4c4', 0.3), mixed(c, '#efe2d4', 0.5), mixed(c, '#6a3f38', 0.3), mixed(c, '#b86a62', 0.35)], wet: 0.5 }),
    // (Few hairs, and thin: its skin shows.)
    long: (v) => 0.012 + 0.012 * v.tag.neck - 0.006 * v.tag.muzzle,
    colour: (v, set) => (set(3, ss(0.4, 0.75, v.noise(5)) * 0.8), set(3, v.tag.muzzle * 0.5)),
    skinny: 0.74,
    inner: '#cf8f86',
    bareNose: '#c47f78',
  },
  mouse: {
    parts: () => [
      new Blob([0, 0.02, -0.06], [0.262, 0.27, 0.28], back({ tag: 'skull', k: 0.06 })),
      new Cone([0, -0.02, 0.06], [0, -0.092, 0.33], 0.19, 0.055, back({ tag: 'face', k: 0.08 })),
      new Blob([0, -0.092, 0.37], [0.026, 0.02, 0.02], back({ tag: 'nose', k: 0.014 })),
      new Cone([0, -0.13, 0.1], [0, -0.152, 0.27], 0.07, 0.026, back({ tag: 'chin', k: 0.025 })),
      ...both((s) => [
        new Blob([s * 0.052, -0.112, 0.29], [0.05, 0.042, 0.055], back({ tag: 'muzzle', k: 0.03, side: s })),
        new Blob([s * 0.15, 0.022, 0.15], [0.062, 0.06, 0.06], back({ tag: 'lid', k: 0.05, side: s })),
        new Blob([s * 0.15, -0.1, 0.0], [0.11, 0.12, 0.14], back({ tag: 'cheek', k: 0.07, side: s })),
      ]),
      ...neck(),
      ...both((s) => [new Cone([0, -0.126, 0.352], [s * 0.05, -0.147, 0.28], 0.005, 0.005, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }), new Blob([s * 0.012, -0.094, 0.387], [0.006, 0.005, 0.008], { tag: 'mouth', reach: 0.007, cut: true, k: 0.004, side: s })]),
    ],
    ears: (s) => ear([s * 0.175, 0.2, -0.08], [s * 0.6, 1, -0.12], [s * 0.35, 0, 0.94], 0.12, 0.085, 0.135, 0.009, { cup: -1.4, curl: 0.4 }),
    eyes: [{ x: 0.148, y: 0.022, z: 0.165, r: 0.05, hex: '#1c110c', out: 0.8, high: 0.84, low: 0.8, round: 0.5 }],
    paint: (c) => ({ palette: [c, mixed(c, WHITE, 0.72), mixed(c, '#2c2320', 0.45), mixed(c, '#8a7256', 0.25)] }),
    long: (v) => 0.026 + 0.016 * v.tag.neck - 0.012 * Math.max(v.tag.muzzle, v.tag.chin) - 0.02 * v.tag.ear,
    colour: (v, set) => (set(3, ss(0.35, 0.7, v.noise(7)) * 0.7), set(2, ss(0.1, 0.25, v.y) * 0.4), set(1, Math.max(v.tag.chin, v.tag.muzzle * 0.8) * ss(0.4, -0.3, v.ny)), set(1, v.tag.neck * ss(0.1, 0.7, v.nz) * 0.8)),
    inner: '#c2948a',
    bareEar: 0.85,
    bareNose: '#b8766e',
    whiskers: { x: 0.06, y: -0.105, z: 0.31, len: 0.34, hex: '#3a332e' },
  },
  koala: {
    parts: () => [
      new Blob([0, 0.035, -0.05], [0.28, 0.275, 0.27], back({ tag: 'skull', k: 0.06 })),
      new Blob([0, -0.05, 0.07], [0.22, 0.195, 0.19], back({ tag: 'face', k: 0.09 })),
      new Blob([0, -0.13, 0.17], [0.11, 0.08, 0.1], back({ tag: 'muzzle', k: 0.06 })),
      new Blob([0, -0.19, 0.17], [0.07, 0.045, 0.07], back({ tag: 'chin', k: 0.03 })),
      new Blob([0, -0.03, 0.27], [0.05, 0.095, 0.05], back({ tag: 'nose', k: 0.02 })),
      ...both((s) => [new Blob([s * 0.18, -0.09, 0.0], [0.125, 0.14, 0.15], back({ tag: 'cheek', k: 0.07, side: s, hair: [s * 0.6, -0.5, -0.6] })), new Blob([s * 0.122, 0.03, 0.19], [0.052, 0.046, 0.05], back({ tag: 'lid', k: 0.04, side: s }))]),
      ...neck(0.16),
      ...both((s) => [new Blob([s * 0.024, -0.098, 0.31], [0.0125, 0.014, 0.018], { tag: 'mouth', reach: 0.007, cut: true, k: 0.007, side: s }), new Cone([0, -0.15, 0.275], [s * 0.075, -0.172, 0.225], 0.006, 0.006, { tag: 'mouth', reach: 0.007, cut: true, k: 0.01, side: s })]),
    ],
    ears: (s) => ear([s * 0.245, 0.13, -0.06], [s * 1, 0.62, -0.05], [s * 0.05, 0, 1], 0.07, 0.1, 0.115, 0.022, { cup: -1.6 }),
    eyes: [{ x: 0.122, y: 0.03, z: 0.2, r: 0.035, hex: '#7a4a22', out: 0.42 }],
    paint: (c) => ({ palette: [c, mixed(c, WHITE, 0.72), mixed(c, '#2e2a2a', 0.45), mixed(c, '#7a6450', 0.3)] }),
    long: (v) => 0.045 + 0.09 * v.tag.ear + 0.03 * (v.tag.cheek + v.tag.neck) - 0.03 * Math.max(v.tag.muzzle, v.tag.chin),
    colour: (v, set) => (set(3, ss(0.35, 0.7, v.noise(6)) * 0.6), set(1, Math.max(v.tag.chin, v.tag.muzzle * 0.6)), set(1, v.tag.neck * ss(0.2, 0.8, v.nz)), set(1, v.tag.ear * ss(0.0, 0.7, v.nz) * 0.9)),
    furryInner: true,
    inner: '#d8d2c8',
    bareNose: '#1c1718',
  },
  frog: {
    parts: () => [
      new Blob([0, 0.02, -0.05], [0.292, 0.225, 0.28], { tag: 'skull', k: 0.07 }),
      new Blob([0, -0.04, 0.14], [0.23, 0.125, 0.205], { tag: 'face', k: 0.07 }),
      new Blob([0, -0.13, 0.09], [0.24, 0.1, 0.22], { tag: 'chin', k: 0.05 }),
      new Blob([0, -0.24, 0.05], [0.16, 0.12, 0.16], { tag: 'chin', k: 0.07 }),
      ...both((s) => [
        new Blob([s * 0.172, 0.17, 0.085], [0.098, 0.1, 0.098], { tag: 'lid', k: 0.045, side: s }),
        new Cone([s * 0.2, 0.1, 0.02], [s * 0.2, -0.12, -0.16], 0.016, 0.022, { tag: 'fold', k: 0.03, side: s }),
        new Blob([s * 0.262, 0.0, -0.02], [0.018, 0.045, 0.045], { tag: 'drum', k: 0.012, side: s }),
      ]),
      ...neck(0.16),
      ...both((s) => [
        new Blob([s * 0.04, 0.02, 0.325], [0.009, 0.007, 0.012], { tag: 'mouth', reach: 0.007, cut: true, k: 0.006, side: s }),
        ...[0, 1, 2, 3].map((i) => {
          const at = (q) => {
            const a = (q / 4) * 1.75;
            return [s * Math.sin(a) * 0.265, -0.088 + 0.035 * (q / 4) ** 2, 0.085 + Math.cos(a) * 0.262];
          };
          return new Cone(at(i), at(i + 1), 0.008, 0.008, { tag: 'mouth', reach: 0.007, cut: true, k: 0.012, side: s });
        }),
      ]),
    ],
    eyes: [{ x: 0.183, y: 0.183, z: 0.112, r: 0.076, hex: '#c79a2e', out: 0.62, up: 0.12, pupil: 'bar', high: 0.72, low: 0.74, round: 0.5 }],
    paint: (c) => ({ palette: [c, mixed(c, '#ece6c4', 0.72), mixed(c, '#1f2a14', 0.62), mixed(c, '#8a8a3a', 0.35)], dither: 0, wet: 0.16, fur: { rough: 0.3, sheen: 0, fine: 0.12 } }),
    colour: (v, set) => {
      set(3, ss(0.4, 0.7, v.noise(5)) * 0.8);
      set(2, ss(0.55, 0.6, v.noise(9, 3)) * ss(-0.06, 0.04, v.y) * 0.85);
      set(1, v.tag.chin * ss(-0.08, -0.12, v.y));
      set(3, v.tag.fold * 0.8);
      set(2, v.tag.drum * 0.45);
    },
    wet: true,
  },
};

// What an animal's coat is painted with, from its colour.
function paintOf(kind, hex) {
  const h = HEADS[kind];
  const eye = h.eyes[0];
  const p = h.paint(hex);
  return {
    dither: 0.7,
    droop: 0.12,
    swirl: 0.4,
    fur: { cell: 0.0108, stretch: 4, locks: 0.2, rough: 0.82, fine: 0.8 },
    ...p,
    long: h.wet
      ? undefined
      : (v) => {
          // (Shorter and shorter towards the eyes, the nose and the mouth.)
          const e = Math.hypot(Math.abs(v.x) - eye.x, v.y - eye.y, v.z - eye.z - eye.r * 0.4) / eye.r;
          return Math.max(0.0025, h.long(v) * (0.12 + 0.88 * ss(1.0, 2.6, e)) * (1 - v.tag.nose) * ss(-0.42, -0.31, v.y) * (1 - 0.8 * ss(0.2, 0.7, v.tag.mouth)));
        },
    colour: h.colour,
    bare: (v) => {
      if (v.tag.mouth > 0.4) return ['#1a100e', ss(0.4, 0.85, v.tag.mouth) * 0.95];
      if (v.tag.rim > 0.3) return ['#241814', ss(0.3, 0.8, v.tag.rim) * 0.9];
      if (h.wet) return null;
      const inside = v.tag.ear * ss(0.15, 0.75, v.nz) * (h.furryInner ? 0 : 0.75);
      if (v.tag.nose > 0.35) return [h.bareNose, ss(0.35, 0.6, v.tag.nose)];
      if (inside > 0.02) return [h.inner, inside * 0.9];
      if (h.bareEar && v.tag.ear) return [mixed(hex, h.inner, 0.6), v.tag.ear * h.bareEar];
      return h.skinny ? [p.palette[v.noise(4) > 0.6 ? 3 : 0], h.skinny] : null;
    },
  };
}

// An animal's head on a skull: puts it there and gives { eyes (blinking by
// userData.blink), sway (what swings) }.
export function animalHead(skull, kind, hex) {
  if (kind === 'alien') return alienHead(skull, hex);
  const h = HEADS[kind];
  const eye = h.eyes[0];
  const p = pelt(`mask-${kind}`, hex, () => ({
    cell: 0.024,
    grid: {
      margin: 0.04,
      xNear: [[0, 0.2, 0.0155], [eye.x - eye.r, eye.x + eye.r, 0.011]],
      yNear: [[-0.21, 0.02, 0.0135], [eye.y - eye.r, eye.y + eye.r, 0.011]],
      zNear: [[0.14, 0.47, 0.0145]],
    },
    parts: [...h.parts(), ...both((s) => h.eyes.map((e) => new Lids([s * e.x, e.y, e.z], s, e)))],
    plates: h.ears ? [[h.ears(1)], [h.ears(-1)]] : [],
    mirrored: true,
  }), paintOf(kind, hex));
  skull.add(worn(p, 0.42));
  if (h.whiskers) skull.add(whiskers(`mask-${kind}`, { n: 6, droop: 0.2, ...h.whiskers, thick: 1.9 }));
  return { eyes: putEyes(skull, h.eyes, h.lid ?? mixed(hex, '#3a2a22', 0.45)), sway: [] };
}

// Someone from another planet: a great smooth skull, eyes like black pools,
// two slits for a nose, and feelers with a glow at their tips.
const alienParts = () => [
  new Blob([0, 0.075, -0.045], [0.322, 0.262, 0.31], { tag: 'skull', k: 0.08 }),
  new Cone([0, 0.0, 0.07], [0, -0.215, 0.13], 0.2, 0.07, { tag: 'face', k: 0.09 }),
  new Cone([0, 0.02, 0.24], [0, -0.09, 0.262], 0.02, 0.02, { tag: 'face', k: 0.05 }),
  ...both((s) => [
    new Blob([s * 0.135, -0.1, 0.12], [0.065, 0.05, 0.07], { tag: 'cheek', k: 0.06, side: s }),
    new Cone([s * 0.05, 0.055, 0.25], [s * 0.235, 0.085, 0.14], 0.03, 0.026, { tag: 'brow', k: 0.05, side: s }),
    new Blob([s * 0.3, -0.03, -0.03], [0.02, 0.06, 0.035], { tag: 'ear', k: 0.03, side: s }),
  ]),
  ...neck(0.115),
  ...both((s) => [
    new Blob([s * 0.132, -0.012, 0.232], [0.088, 0.055, 0.06], { tag: 'rim', reach: 0.008, cut: true, k: 0.02, side: s }),
    new Cone([s * 0.012, -0.095, 0.29], [s * 0.017, -0.118, 0.285], 0.0045, 0.0055, { tag: 'mouth', reach: 0.007, cut: true, k: 0.006, side: s }),
    new Cone([0, -0.178, 0.215], [s * 0.05, -0.174, 0.2], 0.005, 0.0045, { tag: 'mouth', reach: 0.007, cut: true, k: 0.008, side: s }),
  ]),
];
function alienHead(skull, hex) {
  const p = pelt('mask-alien', hex, () => ({
    cell: 0.022,
    grid: { margin: 0.04, xNear: [[0, 0.2, 0.013]], yNear: [[-0.2, 0.08, 0.011]], zNear: [[0.12, 0.36, 0.013]] },
    parts: alienParts(),
  }), {
    palette: [mixed(hex, '#b8b49a', 0.35), mixed(hex, '#e8e4cc', 0.55), mixed(hex, '#1c2418', 0.6), mixed(hex, '#7a6a8a', 0.4)],
    dither: 0,
    wet: 0.3,
    fur: { rough: 0.42, sheen: 0.2, fine: 0.12 },
    bare: (v) => (v.tag.mouth > 0.4 ? ['#1a1410', ss(0.4, 0.85, v.tag.mouth) * 0.95] : null),
    colour: (v, set) => (set(3, ss(0.45, 0.72, v.noise(4.5)) * 0.7), set(2, ss(0.62, 0.7, v.noise(17)) * ss(0.12, 0.25, v.y) * 0.6), set(1, ss(0.0, -0.2, v.y) * 0.4), set(2, ss(1.35, 0.9, Math.hypot((Math.abs(v.x) - 0.132) / 0.088, (v.y + 0.012) / 0.055)) * ss(0.1, 0.18, v.z) * 0.55)),
  });
  skull.add(worn(p, 0.42));
  const eyes = new THREE.Group();
  const wet = stuffOf('alien-eye', () => toyMaterial({ color: '#0b0a10', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01, envMapIntensity: 1.3 }));
  for (const s of [-1, 1]) {
    const e = mesh(eyeBall(), wet, s * 0.13, -0.008, 0.195, 0.082, 0.05, 0.056);
    e.rotation.set(0, s * 0.42, s * 0.3, 'YXZ');
    eyes.add(e);
  }
  skull.add(eyes);
  const skin = stuff(mixed(hex, '#4a4a3a', 0.3), 'skin', { painted: false });
  const glow = stuffOf('alien-glow', () => toyMaterial({ color: '#d8f0a0', emissive: new THREE.Color('#c8f27a'), emissiveIntensity: 0.9, roughness: 0.25, clearcoat: 0.6 }));
  const sway = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.13, 0.275, -0.02);
    g.rotation.z = -s * 0.32;
    g.add(mesh(geo(`alien-feeler|${s}`, () => tube((t) => [s * 0.03 * Math.sin(t * 3), t * 0.27, -0.03 * t * t], 0.02, 0.009, 16, 9)), skin));
    g.add(mesh(geo('alien-bulb', () => new THREE.SphereGeometry(1, 18, 14)), glow, s * 0.004, 0.285, -0.03, 0.03, 0.036, 0.03));
    Object.assign(g.userData, { side: s, rest: g.rotation.z });
    sway.push(g);
    skull.add(g);
  }
  return { eyes, sway };
}
const others = new Map();
const stuffOf = (key, make) => {
  if (!others.has(key)) others.set(key, make());
  return others.get(key);
};

// ------------------------------------------------------- arms, hands, tails

// Whether its arms are furry.
export const furry = (kind) => Boolean(HEADS[kind] && !HEADS[kind].wet && !HEADS[kind].skinny);
// The colour its bare arms (or the fine fur of its jointed hands) are.
export const handHex = (kind, hex) => (kind === 'panda' ? '#221e1d' : kind === 'fox' ? '#241c19' : kind === 'pig' ? mixed(hex, '#e8cfc0', 0.35) : kind === 'alien' ? mixed(hex, '#b8b49a', 0.35) : hex);

const LIMB = {
  // (How far up the arm from its end: 0 at the wrist, 1 at the shoulder.)
  panda: (v, set) => set(2, 1),
  fox: (v, set) => set(2, ss(0.62, 0.42, v.up + (v.noise(40) - 0.5) * 0.12)),
  cat: (v, set) => set(2, ss(0.2, 0.7, Math.sin(v.up * 34 + (v.noise(16) - 0.5) * 3)) * 0.75),
  bunny: (v, set) => set(1, ss(0.2, 0.0, v.up) * 0.7),
  mouse: (v, set) => set(1, ss(0.2, 0.0, v.up) * 0.6),
};
// Fur over an arm's or a hand's own shape. way: which way it lies.
export function furLimbs(kind, hex, B, covered = false) {
  const h = HEADS[kind];
  const own = LIMB[kind];
  const paint = {
    ...h.paint(hex),
    dither: 0.7,
    droop: 0.05,
    swirl: 0.5,
    fur: { cell: 0.0058, stretch: 3.6, locks: 0.22, rough: 0.84, fine: 0.85 },
  };
  const colour = (v, set) => {
    set(3, ss(0.35, 0.7, v.noise(18)) * 0.6);
    own?.(v, set);
  };
  const long = kind === 'bear' || kind === 'koala' || kind === 'panda' ? 0.017 : 0.0115;
  // (Pressed flat under a sleeve, a short one or a long one.)
  const sleeve = coated(`arms|${kind}|${hex}|${B.key}|${covered}`, arms(B), { ...paint, colour, long: (v) => Math.max(0.001, long * (covered ? ss(0.12, 0.02, v.up) : ss(0.72, 0.56, v.up))), way: (v) => [Math.sign(v.x), -1, 0] }, (v) => {
    v.up = clamp((v.y - (B.hip + B.shoulder[0] - (B.arm[0] + B.arm[1]) * 0.72)) / ((B.arm[0] + B.arm[1]) * 0.72));
  });
  const paws = [-1, 1].map((side) => coated(`paw|${kind}|${hex}|${B.hand}|${side}`, restHand(B.hand, side), { ...paint, colour, long: (v) => long * 0.55 * ss(-0.095, -0.03, v.y), way: () => [0, -1, 0] }, (v) => (v.up = 0)));
  return { sleeve, paws };
}

// A tail, from its root at 0 out behind (−z), in the measure render/avatar.js
// draws the toy's.
const TAILS = {
  bunny: () => ({ parts: [new Blob([0, 0.03, -0.045], [0.06, 0.066, 0.055], { tag: 'tail', k: 0.02, hair: [0, 0.6, -1] })], long: 0.045, pale: (v) => ss(0.4, -0.3, v.ny) }),
  bear: () => ({ parts: [new Cone([0, 0.0, 0.0], [0, -0.01, -0.06], 0.05, 0.035, { tag: 'tail', k: 0.02 })], long: 0.04 }),
  panda: () => ({ parts: [new Cone([0, 0.0, 0.0], [0, -0.02, -0.075], 0.05, 0.035, { tag: 'tail', k: 0.02 })], long: 0.045 }),
  cat: () => ({ line: (t) => [0.03 * Math.sin(t * 5), -0.02 + 0.5 * t ** 1.7, -0.02 - 0.32 * Math.sin(Math.min(1, t * 1.25) * 1.9)], r: [0.032, 0.02], long: 0.02, dark: (v, t) => Math.max(ss(0.86, 0.94, t), ss(0.3, 0.8, Math.sin(t * 46)) * 0.8) }),
  fox: () => ({ line: (t) => [0.02 * Math.sin(t * 4), 0.02 - 0.18 * t + 0.42 * t * t, -0.02 - 0.42 * t], r: [0.03, 0.03], fat: (t) => 1 + 1.5 * Math.sin(Math.PI * Math.min(1, t * 1.05) ** 0.9), long: 0.055, pale: (v, t) => ss(0.76, 0.84, t + (v.noise(20) - 0.5) * 0.08) }),
  mouse: () => ({ line: (t) => [0.05 * Math.sin(t * 5), -0.02 + 0.32 * t ** 2.2, -0.02 - 0.36 * Math.sin(t * 1.9)], r: [0.018, 0.005], long: 0, bare: '#b98a80' }),
  puppy: () => ({ line: (t) => [0, 0.0 + 0.3 * t ** 1.3, -0.01 - 0.24 * Math.sin(t * 1.9)], r: [0.036, 0.016], long: 0.024 }),
  pig: () => ({ line: (t) => [0.034 * Math.sin(t * 11) * Math.min(1, t * 5), 0.02 + 0.034 * Math.cos(t * 11) * Math.min(1, t * 5) - 0.02 * t, -0.01 - 0.085 * t], r: [0.014, 0.006], long: 0.004, bare: null }),
};
export function animalTail(kind, hex) {
  const make = TAILS[kind];
  if (!make) return null;
  const o = make();
  const N = 22;
  const where = (v) => {
    // (How far along it a point is.)
    let best = 0;
    let least = 1e9;
    for (let i = 0; i <= N; i++) {
      const p = o.line(i / N);
      const d = (p[0] - v.x) ** 2 + (p[1] - v.y) ** 2 + (p[2] - v.z) ** 2;
      if (d < least) [least, best] = [d, i / N];
    }
    return best;
  };
  const parts = () => {
    if (!o.line) return o.parts;
    const at = (t) => o.r[0] + (o.r[1] - o.r[0]) * t;
    return Array.from({ length: N }, (_, i) => {
      const [t0, t1] = [i / N, (i + 1) / N];
      return new Cone(o.line(t0), o.line(t1), at(t0) * (o.fat?.(t0) ?? 1), at(t1) * (o.fat?.(t1) ?? 1), { tag: 'tail', k: 0.012 });
    });
  };
  const h = HEADS[kind];
  const paint = h.paint(hex);
  const p = pelt(`tail-${kind}`, hex, () => ({ cell: kind === 'mouse' || kind === 'pig' ? 0.0075 : 0.013, parts: parts(), mirrored: false }), {
    dither: 0.7,
    droop: 0.1,
    swirl: 0.4,
    fur: { cell: 0.008, stretch: 3.6, locks: 0.22, rough: 0.84, fine: 0.85 },
    ...paint,
    long: o.long ? () => o.long : undefined,
    colour: (v, set) => {
      set(3, ss(0.35, 0.7, v.noise(16)) * 0.6);
      const t = o.line ? where(v) : 0;
      if (kind === 'panda') set(1, 1);
      if (o.dark) set(2, o.dark(v, t));
      if (o.pale) set(1, o.pale(v, t));
    },
    bare: (v) => (o.bare ? [o.bare, 0.95] : kind === 'pig' ? [paint.palette[0], 0.8] : null),
  });
  const g = new THREE.Group();
  g.add(worn(p, 0.35));
  return g;
}

// An animal's head without its ears and its face, for a hat to go on.
const crowns = new Map();
export function crownOf(kind) {
  if (!crowns.has(kind)) {
    const parts = kind === 'alien' ? alienParts() : HEADS[kind].parts();
    crowns.set(kind, new Sculpture(parts.filter((p) => !p.cut && !['ear', 'nose', 'muzzle', 'chin', 'lid'].includes(p.tag))));
  }
  return crowns.get(kind);
}
