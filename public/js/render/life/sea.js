// What lives in and by the sea of a Real Island: reef fish, dolphins, a
// humpback whale, sea turtles, crabs, octopuses and giant clams. Their skins
// are painted on their shapes (forms.js), and what bends on them bends along
// its whole length.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, ownOf, sphere, toyMaterial } from '../toon.js';
import { Blob, Cone, clamp, smooth as ss } from '../dog-sculpt.js';
import { make } from './finish.js';
import { alongZ, blade, hull, limber, lump, picture, rayFin, shapeOf, speck, speckle, tinted } from './forms.js';
import { rand } from './hair.js';
import { pelt, solid, tube, worn } from './pelt.js';

const TAU = Math.PI * 2;
const at = (g, x, y, z) => {
  g.position.set(x, y, z);
  return g;
};
const mats = new Map();
const mat = (key, params) => {
  if (!mats.has(key)) mats.set(key, toyMaterial(params()));
  return mats.get(key);
};
const bead = () => mat('bead', () => ({ color: '#0a0707', roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03 }));
const base = () => {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const pivot = new THREE.Group();
  body.add(pivot);
  return { group, body, pivot };
};
const mix = (a, b, k) => mix.c.set(a).lerp(mix.d.set(b), clamp(k));
mix.c = new THREE.Color();
mix.d = new THREE.Color();

// ------------------------------------------------------------------ fish

// Reef fish. top, low: how far its back and its belly are from its middle
// going along it, as rings (forms.js) are given; paint: its colours.
const FISH = {
  clown: {
    long: 0.24,
    rings: [[0.5, 0, 0.004, 0.01, 0.01], [0.42, 0, 0.05, 0.1, 0.09], [0.28, 0.0, 0.085, 0.19, 0.17], [0.05, 0, 0.095, 0.235, 0.22], [-0.2, 0, 0.07, 0.18, 0.17], [-0.38, 0, 0.035, 0.105, 0.1], [-0.5, 0, 0.012, 0.09, 0.085]],
    paint(c, w, h) {
      sweep(c, w, h, '#c9591a', '#d8752a', '#e0924a');
      for (const [u, wide, bow] of [[0.26, 0.085, 0.05], [0.56, 0.1, -0.07], [0.93, 0.05, 0]]) {
        for (const [col, o] of [['#1b1410', 0.022], ['#eae6dc', 0]]) {
          c.fillStyle = col;
          c.beginPath();
          c.moveTo((u - wide / 2 - o) * w, 0);
          c.quadraticCurveTo((u - wide / 2 - o + bow) * w, h / 2, (u - wide / 2 - o) * w, h);
          c.lineTo((u + wide / 2 + o) * w, h);
          c.quadraticCurveTo((u + wide / 2 + o + bow) * w, h / 2, (u + wide / 2 + o) * w, 0);
          c.fill();
        }
      }
    },
    fin: (s, t) => (t > 0.86 ? '#1b1410' : t > 0.74 ? '#d9d2c2' : '#cf6420'),
    dorsal: [0.24, -0.42, 0.09, 0.13],
    tail: [0.17, 0.12, 0.02],
    eye: '#b5561c',
  },
  tang: {
    long: 0.27,
    rings: [[0.5, -0.03, 0.004, 0.012, 0.012], [0.43, -0.02, 0.035, 0.08, 0.07], [0.3, 0, 0.055, 0.2, 0.17], [0.08, 0, 0.065, 0.27, 0.25], [-0.18, 0, 0.05, 0.2, 0.19], [-0.38, 0, 0.022, 0.07, 0.065], [-0.5, 0, 0.012, 0.055, 0.05]],
    paint(c, w, h) {
      sweep(c, w, h, '#1f3f9e', '#2a55bb', '#3763c4');
      c.fillStyle = '#0d1020';
      c.beginPath();
      c.moveTo(0.16 * w, 0.24 * h);
      c.bezierCurveTo(0.35 * w, 0.02 * h, 0.7 * w, 0.05 * h, w, 0.4 * h);
      c.lineTo(w, 0.62 * h);
      c.bezierCurveTo(0.8 * w, 0.66 * h, 0.72 * w, 0.72 * h, 0.6 * w, 0.68 * h);
      c.bezierCurveTo(0.45 * w, 0.62 * h, 0.42 * w, 0.42 * h, 0.3 * w, 0.34 * h);
      c.fill();
      c.fillStyle = '#2a55bb';
      c.beginPath();
      c.ellipse(0.52 * w, 0.42 * h, 0.13 * w, 0.1 * h, 0.1, 0, TAU);
      c.fill();
      c.fillStyle = '#dcb52a';
      c.beginPath();
      c.moveTo(0.9 * w, 0.5 * h);
      c.lineTo(w, 0.3 * h);
      c.lineTo(w, 0.75 * h);
      c.fill();
    },
    fin: (s, t) => (t > 0.85 ? '#0d1020' : '#2a50b0'),
    tailFin: (s, t) => (s < 0.14 || s > 0.86 ? '#141624' : '#dcb52a'),
    dorsal: [0.28, -0.4, 0.06, 0.07],
    tail: [0.18, 0.17, 0.06],
    eye: '#161a2a',
  },
  yellow: {
    long: 0.23,
    rings: [[0.5, -0.05, 0.004, 0.014, 0.014], [0.42, -0.04, 0.022, 0.05, 0.05], [0.32, -0.01, 0.045, 0.17, 0.14], [0.1, 0, 0.06, 0.3, 0.27], [-0.16, 0, 0.048, 0.22, 0.2], [-0.38, 0, 0.02, 0.06, 0.055], [-0.5, 0, 0.01, 0.045, 0.045]],
    paint(c, w, h) {
      sweep(c, w, h, '#cfa012', '#dcb322', '#e2c44a');
      c.fillStyle = '#f2ecd8';
      c.fillRect(0.9 * w, 0.44 * h, 0.05 * w, 0.1 * h);
    },
    fin: () => '#d8ad1e',
    dorsal: [0.28, -0.4, 0.13, 0.17],
    tail: [0.15, 0.13, 0.04],
    eye: '#2a2012',
  },
  gramma: {
    long: 0.22,
    rings: [[0.5, 0, 0.005, 0.012, 0.014], [0.42, 0, 0.045, 0.075, 0.08], [0.25, 0, 0.07, 0.15, 0.14], [0, 0, 0.072, 0.165, 0.15], [-0.25, 0, 0.05, 0.125, 0.115], [-0.42, 0, 0.022, 0.08, 0.075], [-0.5, 0, 0.012, 0.075, 0.07]],
    paint(c, w, h) {
      const g = c.createLinearGradient(0, 0, w, 0);
      for (const [q, col] of [[0, '#6b3a96'], [0.46, '#7d3f9c'], [0.6, '#c3743e'], [0.7, '#dfb02a'], [1, '#e2bd34']]) g.addColorStop(q, col);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      shade(c, w, h);
    },
    fin: (s) => (s < 0.55 ? '#74409c' : '#d9ac30'),
    tailFin: () => '#dfb62e',
    dorsal: [0.24, -0.4, 0.09, 0.11],
    tail: [0.18, 0.14, 0.05],
    eye: '#3d1f58',
  },
  chromis: {
    long: 0.22,
    rings: [[0.5, 0, 0.005, 0.012, 0.012], [0.42, 0, 0.045, 0.09, 0.08], [0.26, 0, 0.075, 0.19, 0.17], [0.02, 0, 0.08, 0.22, 0.2], [-0.22, 0, 0.055, 0.15, 0.14], [-0.4, 0, 0.024, 0.07, 0.065], [-0.5, 0, 0.012, 0.06, 0.055]],
    paint: (c, w, h) => sweep(c, w, h, '#3f8f86', '#74b8a4', '#c2dccb'),
    fin: (s, t) => (t > 0.7 ? '#a9d0c2' : '#69aa9c'),
    dorsal: [0.22, -0.36, 0.09, 0.09],
    tail: [0.22, 0.16, 0.11],
    eye: '#2c4a48',
  },
};
const REEF = Object.keys(FISH);
const shade = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0.3)');
  g.addColorStop(0.4, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(255,255,255,0.18)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
const sweep = (c, w, h, back, side, belly) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, back);
  g.addColorStop(0.45, side);
  g.addColorStop(1, belly);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
// Scales in rows, its gill cover, its mouth and the line along its side, over
// the colours it is painted in.
function scales(c, w, h, k) {
  k.paint(c, w, h);
  c.lineWidth = 1;
  const n = 34;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 17; j++) {
      const u = 0.24 + (i / n) * 0.76;
      const x = u * w;
      const y = ((j + (i % 2) * 0.5) / 16.5) * h;
      c.strokeStyle = 'rgba(0,0,0,0.13)';
      c.beginPath();
      c.arc(x, y, h / 25, -1.25, 1.25);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.13)';
      c.beginPath();
      c.arc(x - 1.6, y, h / 25, -1.1, 1.1);
      c.stroke();
    }
  }
  c.strokeStyle = 'rgba(20,10,5,0.5)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.ellipse(0.13 * w, 0.52 * h, 0.13 * w, 0.36 * h, 0, -1.05, 1.15);
  c.stroke();
  c.beginPath();
  c.moveTo(0, 0.53 * h);
  c.quadraticCurveTo(0.04 * w, 0.56 * h, 0.06 * w, 0.63 * h);
  c.stroke();
}
// The rays of a fin and the skin between them, for all of them.
const rays = () => picture('fish-rays', 128, 64, (c, w, h) => {
  c.fillStyle = '#c9c9c9';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i <= 16; i++) {
    c.strokeStyle = i % 2 ? '#ffffff' : '#f0f0f0';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo((i / 16) * w, h);
    c.lineTo((i / 16) * w, 0);
    c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo((i / 16) * w + 2, h);
    c.lineTo((i / 16) * w + 2, 0);
    c.stroke();
  }
});
const finny = () => mat('fins', () => ({ color: '#ffffff', map: rays(), vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }));

function fish(id) {
  const name = REEF[id % REEF.length];
  const k = FISH[name];
  const skin = mat(`fish-${name}`, () => ({ color: '#ffffff', map: picture(`fish-${name}`, 512, 256, (c, w, h) => scales(c, w, h, k)), roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25 }));
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const ring = (z) => {
    const r = k.rings;
    let i = 0;
    while (i < r.length - 2 && r[i + 1][0] > z) i++;
    const t = clamp((r[i][0] - z) / (r[i][0] - r[i + 1][0]));
    return r[i].map((v, j) => v + (r[i + 1][j] - v) * t);
  };
  const fishes = [[0, 0, 0.12, 1], [-0.22, 0.07, -0.1, 0.85], [0.21, -0.06, -0.14, 0.9]].map(([x, y, z, size]) => {
    const f = at(new THREE.Group(), x, y, z);
    f.scale.setScalar(size * k.long);
    f.userData.home = f.position.clone();
    f.add(mesh(geo(`fish|${name}`, () => hull(k.rings, { long: 30, round: 24, plump: 0.9 })), skin));
    const [z0, z1, h0, h1] = k.dorsal;
    const edge = (up, deep) => () => {
      const from = [];
      const to = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const zz = z0 + (z1 - z0) * t;
        const r = ring(zz);
        const y0 = r[1] + (up > 0 ? r[3] : -r[4]) * 0.96;
        from.push([y0, zz]);
        to.push([y0 + up * deep * (h0 + (h1 - h0) * t) * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.7)), zz - 0.05 - 0.1 * t]);
      }
      return rayFin(from, to, { color: k.fin, wave: 0.004 });
    };
    f.add(mesh(geo(`fish-dorsal|${name}`, edge(1, 1.15)), finny()));
    f.add(mesh(geo(`fish-anal|${name}`, () => {
      const from = [];
      const to = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const zz = -0.02 + (z1 + 0.02) * t;
        const r = ring(zz);
        const y0 = r[1] - r[4] * 0.96;
        from.push([y0, zz]);
        to.push([y0 - h1 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.72)), zz - 0.05 - 0.08 * t]);
      }
      return rayFin(from, to, { color: k.fin, wave: 0.004 });
    }), finny()));
    // Its fins at its sides, and the pair under its breast.
    for (const side of [-1, 1]) {
      const r = ring(0.14);
      const p = mesh(geo(`fish-side|${name}`, () => rayFin([[0.03, 0], [0, -0.01], [-0.035, 0]], [[0.085, -0.13], [0.0, -0.17], [-0.075, -0.12]], { color: k.fin })), finny(), side * r[2] * 0.94, -0.03, 0.16);
      p.rotation.set(0.25, side * -0.75, 0);
      f.add(p);
      const q = mesh(geo(`fish-under|${name}`, () => rayFin([[0, 0.04], [0, -0.02]], [[-0.13, -0.07], [-0.07, -0.13]], { color: k.fin })), finny(), side * 0.02, r[1] - r[4] * 0.9, 0.14);
      q.rotation.z = side * 0.3;
      f.add(q);
      const e = ring(0.355);
      const eye = at(solid.eye(k.eye, 0.034), side * e[2] * 0.86, e[1] + e[3] * 0.34, 0.355);
      eye.rotation.y = side * 1.35;
      f.add(eye);
    }
    const tail = at(new THREE.Group(), 0, 0, -0.47);
    const [len, high, fork] = k.tail;
    tail.add(mesh(geo(`fish-tail|${name}`, () => {
      const [, , , up, down] = k.rings.at(-1);
      const from = [];
      const to = [];
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * 2 - 1;
        from.push([t < 0 ? t * down : t * up, 0.02]);
        to.push([t * high * (1 + 0.15 * (1 - Math.abs(t))), -len - Math.abs(t) ** 1.5 * fork]);
      }
      return rayFin(from, to, { color: k.tailFin ?? k.fin, rows: 6 });
    }), finny()));
    f.add(tail);
    f.userData.tail = tail;
    body.add(f);
    return f;
  });
  return { group, body, head: body, eyes: null, fishes, height: 0.2, center: 0, shadow: 0, tiny: true, pick: 0.45, seen: 40 };
}

// ------------------------------------------------------ dolphin and whale

// How they swim: strokes of the tail that run down the whole of the body, the
// nose the way it is going.
function swim(m, dt, state) {
  const t = m.time;
  const { whale } = m;
  const pitch = state === 'sleep' ? 0 : clamp(-Math.atan2(m.vy, Math.max(m.hs, 0.5)), -1.1, 1.1);
  m.pivot.rotation.set(pitch, 0, clamp(-m.turn * 0.25, -0.35, 0.35));
  const beat = state === 'jump' ? 0.05 : state === 'sleep' ? 0.03 : 0.16;
  const rate = whale ? 1.5 : 7;
  m.bends.forEach((b, i) => {
    if (!i) return;
    b.rotation.x = Math.sin(t * rate - i * 0.75) * beat * (0.5 + i * 0.32) + (state === 'jump' ? 0.12 : 0);
    b.rotation.y = clamp(m.turn * 0.09, -0.16, 0.16);
  });
  m.bends[0].rotation.x = Math.sin(t * rate + 0.6) * beat * 0.12;
  for (const f of m.flippers) f.rotation.z = f.userData.side * (-0.28 + Math.sin(t * rate * 0.5 + 1) * (whale ? 0.16 : 0.06));
  m.body.position.y = Math.sin(t * (whale ? 0.7 : 2)) * (whale ? 0.05 : 0.02);
  if (state === 'happy') m.body.position.y += Math.abs(Math.sin(t * 5)) * 0.15;
  if (m.eyes) m.eyes.scale.y = state === 'sleep' ? 0.2 : 1;
}

const wetSkin = (key, map, bump = null, more = {}) => mat(key, () => ({ color: '#ffffff', map: map(), ...(bump ? { bumpMap: bump(), bumpScale: 2.2 } : {}), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, ...more }));

const DOLPHIN = [[0.92, -0.045, 0.01, 0.01, 0.012], [0.88, -0.045, 0.032, 0.02, 0.026], [0.8, -0.045, 0.038, 0.025, 0.032], [0.73, -0.04, 0.048, 0.036, 0.042], [0.685, -0.03, 0.074, 0.085, 0.062], [0.62, -0.015, 0.103, 0.118, 0.09], [0.5, 0, 0.142, 0.148, 0.128], [0.3, 0, 0.176, 0.182, 0.17], [0.05, 0, 0.184, 0.194, 0.182], [-0.2, 0, 0.152, 0.17, 0.152], [-0.42, 0.005, 0.1, 0.125, 0.105], [-0.62, 0.01, 0.05, 0.082, 0.068], [-0.78, 0.01, 0.022, 0.044, 0.04], [-0.86, 0.01, 0.008, 0.012, 0.012]];

function dolphin(id = 0) {
  const { group, body, pivot } = base();
  const skin = wetSkin('dolphin', () => picture('dolphin', 1024, 512, (c, w, h) => {
    const r = rand(4);
    sweep(c, w, h, '#4b5661', '#76838f', '#d3d6d6');
    // Its dark cape, its pale belly, and the soft edge between.
    for (let i = 0; i < 46; i++) {
      const k = i / 46;
      c.globalAlpha = 0.06;
      c.fillStyle = '#434d58';
      c.beginPath();
      c.moveTo(0, 0);
      for (let x = 0; x <= 1.001; x += 0.05) c.lineTo(x * w, (0.2 + 0.14 * k + 0.13 * Math.sin(x * Math.PI) - 0.09 * Math.sin(x * 9)) * h);
      c.lineTo(w, 0);
      c.fill();
      c.fillStyle = '#dcdedd';
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= 1.001; x += 0.05) c.lineTo(x * w, (0.8 - 0.12 * k + 0.1 * Math.cos(x * 7 + 0.6) * ss(0, 0.3, x) - 0.06 + 0.22 * ss(0.7, 1, x)) * h);
      c.lineTo(w, h);
      c.fill();
    }
    c.globalAlpha = 1;
    speckle(c, w, h, r, { n: 500, a: 1, b: 9, color: '#2e3842', alpha: 0.05, long: 2 });
    // Rake marks, as they all have.
    c.strokeStyle = 'rgba(210,220,225,0.16)';
    for (let i = 0; i < 16; i++) {
      const x = (0.25 + r() * 0.6) * w;
      const y = (0.1 + r() * 0.5) * h;
      const a = r() * 1.2 - 0.6;
      for (let j = 0; j < 4; j++) {
        c.lineWidth = 0.8 + r();
        c.beginPath();
        c.moveTo(x, y + j * 5);
        c.lineTo(x + Math.cos(a) * 60, y + j * 5 + Math.sin(a) * 60);
        c.stroke();
      }
    }
    // Its mouth, that always looks like a smile, and the shade round its eye.
    c.strokeStyle = 'rgba(28,30,36,0.85)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0.52 * h);
    c.bezierCurveTo(0.05 * w, 0.5 * h, 0.1 * w, 0.52 * h, 0.13 * w, 0.6 * h);
    c.quadraticCurveTo(0.145 * w, 0.615 * h, 0.158 * w, 0.575 * h);
    c.stroke();
    const g = c.createRadialGradient(0.2 * w, 0.535 * h, 2, 0.2 * w, 0.535 * h, 0.04 * w);
    g.addColorStop(0, 'rgba(35,40,48,0.75)');
    g.addColorStop(1, 'rgba(35,40,48,0)');
    c.fillStyle = g;
    c.fillRect(0.14 * w, 0.42 * h, 0.12 * w, 0.24 * h);
    // Its blowhole.
    c.fillStyle = 'rgba(20,22,28,0.9)';
    c.beginPath();
    c.ellipse(0.222 * w, 0, 0.007 * w, 0.045 * h, 0, 0, TAU);
    c.fill();
  }));
  const joints = [[0, 0, 0.1], [0, 0, -0.1], [0, 0.005, -0.35], [0, 0.01, -0.58], [0, 0.01, -0.77]];
  const m = limber(geo('dolphin', () => hull(DOLPHIN, { long: 72, round: 36 })), skin, joints, alongZ(joints));
  pivot.add(m);
  const { bones } = m.userData;
  const dark = mat('dolphin-fin', () => ({ color: '#4f5b67', roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }));
  const dorsal = mesh(geo('dolphin-dorsal', () => blade({ span: 0.22, lead: (s) => 0.13 - 0.23 * s ** 0.85, trail: (s) => -0.11 - 0.06 * s + 0.07 * Math.sin(s * Math.PI), thick: 0.032 }).rotateZ(Math.PI / 2)), dark, 0, 0.165, 0.0);
  bones[1].add(at(new THREE.Group(), 0, 0, 0.1).add(dorsal));
  const flippers = [-1, 1].map((side) => {
    const f = at(new THREE.Group(), side * 0.135, -0.1, 0.36);
    f.userData = { side };
    const b = mesh(geo(`dolphin-flipper${side}`, () => blade({ side, span: 0.3, lead: (s) => 0.07 - 0.2 * s ** 1.5, trail: (s) => -0.055 - 0.13 * s + 0.03 * Math.sin(s * Math.PI), thick: 0.026, lift: (s) => -0.05 * s })), dark);
    b.rotation.y = side * 0.35;
    f.add(b);
    pivot.add(f);
    return f;
  });
  const flukes = at(new THREE.Group(), 0, 0, 0.0);
  for (const side of [-1, 1]) flukes.add(mesh(geo(`dolphin-fluke${side}`, () => blade({ side, span: 0.27, lead: (s) => 0.07 - 0.17 * s ** 1.2, trail: (s) => -0.055 - 0.075 * s - 0.03 * Math.sin(s * Math.PI), thick: 0.024 })), dark));
  bones[4].add(flukes);
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    const e = at(solid.eye('#2a2320', 0.0165), side * 0.1165, -0.012, 0.56);
    e.rotation.y = side * 1.25;
    eyes.add(e);
  }
  const head = new THREE.Group();
  head.add(eyes);
  pivot.add(head);
  void id;
  return { group, body, pivot, head, eyes: null, tail: bones[4], bends: bones, flippers, live: swim, height: 0.45, center: 0, shadow: 0, pick: 0.6, seen: 90 };
}

const WHALE = [[1.82, -0.1, 0.05, 0.02, 0.04], [1.76, -0.1, 0.17, 0.05, 0.12], [1.6, -0.09, 0.29, 0.11, 0.25], [1.3, -0.06, 0.42, 0.2, 0.41], [0.95, -0.03, 0.52, 0.32, 0.53], [0.5, 0, 0.58, 0.44, 0.56], [0, 0, 0.57, 0.5, 0.52], [-0.5, 0, 0.46, 0.46, 0.41], [-1.0, 0.01, 0.31, 0.35, 0.3], [-1.45, 0.02, 0.17, 0.23, 0.2], [-1.85, 0.03, 0.075, 0.13, 0.12], [-2.1, 0.03, 0.03, 0.05, 0.05], [-2.16, 0.03, 0.01, 0.015, 0.015]];
function whale() {
  const { group, body, pivot } = base();
  const pleats = (c, w, h, col, wide) => {
    // From its chin back past its flippers to its middle.
    for (let i = 0; i < 15; i++) {
      const v = 0.035 + (i / 14) * 0.41;
      c.strokeStyle = col;
      c.lineWidth = wide;
      c.beginPath();
      for (let x = 0.01; x <= 0.56 - i * 0.012; x += 0.02) c.lineTo(x * w, (1 - v * ss(-0.02, 0.1, x) - 0.02 * Math.sin(x * 14 + i)) * h);
      c.stroke();
    }
  };
  const skin = wetSkin('whale', () => picture('whale', 2048, 1024, (c, w, h) => {
    const r = rand(8);
    sweep(c, w, h, '#2b333c', '#37414b', '#4a555f');
    speckle(c, w, h, r, { n: 900, a: 3, b: 30, color: '#1b2027', alpha: 0.12, long: 2.5 });
    speckle(c, w, h, r, { n: 500, a: 3, b: 26, color: '#54606b', alpha: 0.1, long: 2.5 });
    // Its white throat and belly, torn at the edge.
    c.fillStyle = '#d9dad5';
    for (let i = 0; i < 2600; i++) {
      const u = r() * 0.82;
      const top = 0.4 - 0.3 * ss(0.45, 0.82, u) + 0.05 * Math.sin(u * 31) + 0.03 * Math.sin(u * 77);
      const v = r() * top * (0.7 + 0.45 * r());
      c.globalAlpha = 0.5;
      c.beginPath();
      c.ellipse(u * w, (1 - v) * h, 8 + r() * 34, 4 + r() * 13, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    pleats(c, w, h, 'rgba(38,44,52,0.85)', 7);
    speckle(c, w, h, r, { n: 260, a: 2, b: 9, color: '#c9ccc6', alpha: 0.5, inside: (u, v) => u < 0.2 || (u > 0.8 && v < 0.6) });
    c.strokeStyle = 'rgba(200,206,206,0.2)';
    for (let i = 0; i < 60; i++) {
      c.lineWidth = 1 + r() * 2;
      const x = r() * w;
      const y = r() * h * 0.6;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 40, y + (r() - 0.5) * 60, x + 60 + r() * 60, y + (r() - 0.5) * 90);
      c.stroke();
    }
    // The long line of its mouth, turned down to under its eye.
    c.strokeStyle = 'rgba(12,14,18,0.95)';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(0, 0.55 * h);
    c.bezierCurveTo(0.08 * w, 0.44 * h, 0.16 * w, 0.43 * h, 0.225 * w, 0.52 * h);
    c.quadraticCurveTo(0.245 * w, 0.56 * h, 0.25 * w, 0.62 * h);
    c.stroke();
    for (const u of [0.225, 0.236]) {
      c.fillStyle = '#0d0f13';
      c.beginPath();
      c.ellipse(u * w, 0, 0.004 * w, 0.03 * h, 0.2, 0, TAU);
      c.fill();
    }
  }), () => picture('whale-bump', 1024, 512, (c, w, h) => {
    const r = rand(9);
    c.fillStyle = '#909090';
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, r, { n: 1500, a: 1, b: 7, color: '#ffffff', alpha: 0.08 });
    speckle(c, w, h, r, { n: 1500, a: 1, b: 7, color: '#000000', alpha: 0.08 });
    pleats(c, w, h, '#202020', 4);
  }, { data: true }), { bumpScale: 6 });
  const joints = [[0, 0, 0.6], [0, 0, 0.0], [0, 0, -0.65], [0, 0.02, -1.25], [0, 0.03, -1.8]];
  const m = limber(geo('whale', () => hull(WHALE, { long: 96, round: 48 })), skin, joints, alongZ(joints));
  pivot.add(m);
  const { bones } = m.userData;
  const dark = mat('whale-fin', () => ({ color: '#ffffff', vertexColors: true, roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.25 }));
  const two = (g, line) => tinted(g, (x, y, z) => mix('#2b323b', '#d3d5d0', ss(0.0, -0.006, y - line(x)) * (0.75 + 0.5 * (speck(x, y, z, 9) - 0.5)) + ss(0.62, 0.75, speck(x, y, z, 7, 3)) * 0.4));
  // The knobs on its head, each with a hair in it on a real one.
  pivot.add(mesh(geo('whale-knobs', () => {
    const r = rand(3);
    const list = [];
    for (let i = 0; i < 34; i++) {
      const z = 1.12 + r() * 0.62;
      const q = WHALE.findIndex((o) => o[0] < z);
      const k = (WHALE[q - 1][0] - z) / (WHALE[q - 1][0] - WHALE[q][0]);
      const [, y, w, up] = WHALE[q - 1].map((v, j) => v + (WHALE[q][j] - v) * k);
      const a = (i % 3 ? (r() < 0.5 ? -1 : 1) * (0.8 + r() * 0.5) : (r() - 0.5) * 0.3);
      list.push(solid.ball([Math.sin(a) * w * 0.955, y + Math.cos(a) * up * 0.955, z], [0.026 + r() * 0.012, 0.022, 0.03]));
    }
    return solid.join(list);
  }), mat('whale-knob', () => ({ color: '#39434d', roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.25 }))));
  bones[2].add(mesh(geo('whale-hump', () => blade({ span: 0.17, lead: (s) => 0.3 - 0.36 * s, trail: (s) => -0.2 + 0.02 * s, thick: 0.09 }).rotateZ(Math.PI / 2)), mat('whale-dark', () => ({ color: '#29303a', roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.25 })), 0, 0.42, 0.0));
  const flippers = [-1, 1].map((side) => {
    const f = at(new THREE.Group(), side * 0.47, -0.3, 0.72);
    f.userData = { side };
    const b = mesh(geo(`whale-flipper${side}`, () => two(blade({ side, span: 1.25, rows: 40, cols: 14, lead: (s) => 0.15 - 0.42 * s ** 1.4 + 0.02 * Math.sin(s * 42), trail: (s) => -0.13 - 0.35 * s ** 1.3, thick: 0.07, lift: (s) => -0.16 * s * s }), (x) => -0.16 * (x / 1.25) ** 2)), dark);
    b.rotation.y = side * 0.3;
    f.add(b);
    pivot.add(f);
    return f;
  });
  for (const side of [-1, 1]) bones[4].add(mesh(geo(`whale-fluke${side}`, () => two(blade({ side, span: 0.82, rows: 40, cols: 14, lead: (s) => 0.16 - 0.38 * s ** 1.15, trail: (s) => -0.17 - 0.14 * s - 0.12 * Math.sin(s * Math.PI) + 0.012 * Math.sin(s * 50), thick: 0.065 }), () => 0)), dark, 0, 0, -0.1));
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    const e = at(solid.eye('#2b2420', 0.034), side * 0.44, -0.06, 0.98);
    e.position.x = side * 0.512;
    e.rotation.y = side * 1.3;
    eyes.add(e);
  }
  const head = new THREE.Group();
  head.add(eyes);
  pivot.add(head);
  return { group, body, pivot, head, eyes: null, tail: bones[4], bends: bones, flippers, whale: true, live: swim, height: 1.1, center: 0, shadow: 0, pick: 1.2, seen: 160 };
}

// --------------------------------------------------------------- turtles

// The edge of a turtle's shell going round it (a: 0 its front, half a turn
// its back): a heart drawn to a point behind.
const rim = (a) => {
  const c = Math.cos(a);
  return 0.265 * (1 + 0.1 * c - 0.02 * Math.cos(2 * a)) * (1 + 0.32 * Math.max(0, -c) ** 7) * (1 - 0.05 * Math.max(0, c) ** 12);
};
function scutes(c, w, h) {
  const r = rand(6);
  // (x −0.32 to 0.32, z −0.4 to 0.4 on the picture.)
  const X = (x) => (x / 0.64 + 0.5) * w;
  const Y = (z) => (0.5 - z / 0.8) * h;
  c.fillStyle = '#231c12';
  c.fillRect(0, 0, w, h);
  const plate = (pts, [fx, fz], base, streak) => {
    const [mx, mz] = [pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length];
    const path = () => {
      c.beginPath();
      // (Drawn in from its edges, for the seam between it and the next.)
      for (const [x, z] of pts) c.lineTo(X(mx + (x - mx) * 0.965), Y(mz + (z - mz) * 0.965));
      c.closePath();
    };
    c.save();
    path();
    c.clip();
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU;
      const l = 0.06 + r() * 0.12;
      c.strokeStyle = streak[Math.floor(r() * streak.length)];
      c.globalAlpha = 0.28 + r() * 0.4;
      c.lineWidth = 2 + r() * 7;
      c.beginPath();
      const s = 0.012 + r() * 0.05;
      c.moveTo(X(fx + Math.cos(a) * s), Y(fz + Math.sin(a) * s));
      c.quadraticCurveTo(X(fx + Math.cos(a + 0.1) * l * 0.6), Y(fz + Math.sin(a + 0.1) * l * 0.6), X(fx + Math.cos(a) * l), Y(fz + Math.sin(a) * l));
      c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(216,196,140,0.35)';
    c.lineWidth = 2;
    path();
    c.stroke();
  };
  const olive = ['#7d6a3a', '#a58a4a', '#4b4022', '#c0a45e', '#5d5530', '#33290f'];
  const base = '#6d5d33';
  // Five down its middle, four down each side, and the little ones all round.
  const mid = [0.255, 0.165, 0.045, -0.085, -0.2, -0.3];
  const half = [0.06, 0.088, 0.094, 0.084, 0.05, 0.022];
  for (let i = 0; i < 5; i++) plate([[-half[i] * 0.62, mid[i]], [half[i] * 0.62, mid[i]], [half[i] * 1.12, (mid[i] + mid[i + 1]) / 2], [half[i + 1] * 0.62, mid[i + 1]], [-half[i + 1] * 0.62, mid[i + 1]], [-half[i] * 1.12, (mid[i] + mid[i + 1]) / 2]], [0, mid[i + 1] + 0.03], base, olive);
  const inner = (a) => [Math.sin(a) * rim(a) * 0.83, Math.cos(a) * rim(a) * 1.18 * 0.83];
  const cut = [0.32, 0.98, 1.62, 2.22, 2.8];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const p = [];
      const v = (j) => [half[j] * 1.12, (mid[j] + mid[j + 1]) / 2];
      p.push(i ? v(i) : [half[0] * 0.62, mid[0]], ...(i ? [] : [v(0)]), [half[i + 1] * 0.62, mid[i + 1]], v(i + 1));
      for (let q = 6; q >= 0; q--) p.push(inner(cut[i] + ((cut[i + 1] - cut[i]) * q) / 6));
      const list = p.map(([x, z]) => [x * s, z]);
      const f = v(i + 1);
      plate(list, [s * (f[0] + 0.03), f[1] + 0.03], base, olive);
    }
    for (let i = 0; i < 12; i++) {
      const p = [];
      const a0 = 0.05 + (i / 12) * (Math.PI - 0.05);
      const a1 = 0.05 + ((i + 1) / 12) * (Math.PI - 0.05);
      for (let q = 0; q <= 3; q++) p.push([Math.sin(a0 + ((a1 - a0) * q) / 3), Math.cos(a0 + ((a1 - a0) * q) / 3) * 1.18, a0 + ((a1 - a0) * q) / 3, 1.02]);
      for (let q = 3; q >= 0; q--) p.push([Math.sin(a0 + ((a1 - a0) * q) / 3), Math.cos(a0 + ((a1 - a0) * q) / 3) * 1.18, a0 + ((a1 - a0) * q) / 3, 0.85]);
      plate(p.map(([x, z, a, k]) => [s * x * rim(a) * k, z * rim(a) * k]), [s * Math.sin(a1) * rim(a1) * 0.86, Math.cos(a1) * rim(a1) * 1.01], '#7b6a3c', olive);
    }
  }
}
function turtle() {
  const { group, body, pivot } = base();
  pivot.position.y = 0.13;
  const shell = mat('turtle-shell', () => ({ color: '#ffffff', map: picture('turtle-shell', 1024, 1280, scutes), roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 }));
  pivot.add(mesh(geo('turtle-shell', () => {
    const position = [];
    const uv = [];
    const index = [];
    const R = 18;
    const N = 48;
    for (let i = 0; i <= R; i++) {
      const q = i / R;
      for (let j = 0; j < N; j++) {
        const a = (j / N) * TAU;
        const r = rim(a) * Math.sin((q * Math.PI) / 2) ** 0.92;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r * 1.18;
        // A low dome, a ridge down its middle, its edge turned up a little.
        const y = 0.118 * Math.cos((q * Math.PI) / 2) ** 0.85 + 0.012 * Math.exp(-((x / 0.03) ** 2)) * (1 - q * q) + 0.012 * ss(0.85, 1, q) - 0.015 * Math.max(0, -Math.cos(a)) * q;
        position.push(x, y, z);
        uv.push(x / 0.64 + 0.5, z / 0.8 + 0.5);
        if (i) {
          const k = i * N + j;
          const n = i * N + ((j + 1) % N);
          index.push(k, n, k - N, n, n - N, k - N);
        }
      }
    }
    return shapeOf(position, null, index, uv);
  }), shell));
  // Its belly plates, cream, and the soft skin between them and its shell.
  pivot.add(mesh(geo('turtle-under', () => tinted(lump([new Blob([0, 0.0, 0.0], [0.235, 0.062, 0.29], { k: 0.02 }), new Blob([0, -0.03, 0.0], [0.19, 0.036, 0.25], { k: 0.04 })], 0.022), (x, y, z) => mix('#d9c791', '#a8945c', speck(x, y, z, 24) * 0.8 + ss(-0.02, 0.02, y)))), make(toyMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6 }), 'skin')));
  const scaly = { palette: ['#5e5838', '#8d8252', '#413c26', '#c9bb86'], dither: 0, pattern: 7, patAt: 0.16, wet: 0.4, fur: { rough: 0.45, sheen: 0.6, fine: 0.25 } };
  const colour = (v, set) => (set(1, ss(0.0, -0.05, v.ny) * 0.7), set(2, ss(0.55, 0.7, v.noise(18)) * 0.6), set(3, 0.75));
  const head = at(new THREE.Group(), 0, 0.02, 0.38);
  pivot.add(head);
  head.add(worn(pelt('turtle-head', 'green', () => ({
    cell: 0.013,
    parts: [
      new Blob([0, 0.012, 0.0], [0.06, 0.054, 0.078], { tag: 'head', k: 0.02 }),
      new Cone([0, 0.0, 0.05], [0, -0.012, 0.086], 0.042, 0.02, { tag: 'beak', k: 0.02 }),
      new Cone([0, 0.0, -0.03], [0, -0.005, -0.16], 0.05, 0.075, { tag: 'neck', k: 0.03 }),
      ...[-1, 1].map((side) => new Blob([side * 0.052, 0.026, 0.034], [0.018, 0.018, 0.022], { cut: true, k: 0.012 })),
    ],
  }), { ...scaly, patScale: 40, colour, bare: (v) => ['#4b4229', (v.tag.beak ?? 0) * ss(0.075, 0.09, v.z)] })));
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    const e = at(solid.eye('#241c12', 0.0155), side * 0.044, 0.026, 0.036);
    e.rotation.y = side * 1.1;
    eyes.add(e);
  }
  head.add(eyes);
  const paddle = (side, front) => pelt(`turtle-${front ? 'front' : 'back'}${side}`, 'green', () => ({
    cell: 0.013,
    mirrored: false,
    parts: front
      ? [new Cone([0, 0, 0], [side * 0.09, 0, 0.03], 0.05, 0.05, { k: 0.03 }), ...[0, 1, 2, 3].map((i) => new Blob([side * (0.12 + i * 0.05), -i * 0.004, 0.028 - i * 0.034 - i * i * 0.006], [0.05 - i * 0.004, 0.014 - i * 0.002, 0.052 - i * 0.008], { k: 0.03 }))]
      : [new Cone([0, 0, 0], [side * 0.05, 0, -0.03], 0.042, 0.036, { k: 0.03 }), new Blob([side * 0.085, 0, -0.065], [0.045, 0.012, 0.05], { k: 0.03 })],
  }), { ...scaly, patScale: 34, colour });
  const flippers = [[1, 0.17, 0.2, true], [-1, 0.17, 0.2, true], [1, 0.14, -0.21, false], [-1, 0.14, -0.21, false]].map(([side, x, z, front]) => {
    const f = at(new THREE.Group(), side * x, -0.022, z);
    f.userData = { side, front };
    f.add(worn(paddle(side, front)));
    pivot.add(f);
    return f;
  });
  pivot.add(mesh(geo('turtle-tail', () => tube((t) => [0, -0.02 - t * 0.015, -0.27 - t * 0.09], 0.024, 0.006, 6, 8)), solid.skin('#6b6440', 0.55)));
  return { group, body, pivot, head, eyes, flippers, height: 0.32, shadow: 0.3, pick: 0.45 };
}

// ----------------------------------------------------------------- crabs

const CRAB = [
  { top: '#7e3420', mid: '#b25a34', under: '#dcc4a2', leg: '#9c4a2c', tip: '#231512' },
  { top: '#5c5a34', mid: '#8a8450', under: '#d9cfae', leg: '#77703f', tip: '#28231a' },
  { top: '#3f4a58', mid: '#7a6a5e', under: '#d6cdc0', leg: '#5c6672', tip: '#c27a4e' },
];
function crab(id) {
  const n = id % CRAB.length;
  const k = CRAB[n];
  const { group, body, pivot } = base();
  pivot.position.y = 0.1;
  const shell = make(toyMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.34 }), 'skin');
  shell.roughness = 0.36;
  const own = (crab.mats ??= shell);
  const tint = (x, y, z) => {
    const m = speck(x, y, z, 34) * 0.6 + speck(x, y, z, 90, 5) * 0.4;
    const c = mix(k.top, k.mid, ss(0.42, 0.72, m));
    return mix(c.getHex(), k.under, ss(0.004, -0.018, y));
  };
  pivot.add(mesh(geo(`crab-shell|${n}`, () => {
    const parts = [new Blob([0, 0.012, 0.0], [0.158, 0.056, 0.112], { k: 0.02 }), new Blob([0, 0.03, 0.022], [0.115, 0.05, 0.072], { k: 0.03 }), new Blob([0, -0.01, -0.02], [0.125, 0.045, 0.092], { k: 0.03 })];
    for (const side of [-1, 1]) {
      // The bumps over its heart and stomach, and the teeth along its edge.
      parts.push(new Blob([side * 0.05, 0.052, 0.03], [0.036, 0.022, 0.032], { k: 0.02, side }));
      parts.push(new Blob([side * 0.045, 0.05, -0.045], [0.034, 0.02, 0.026], { k: 0.02, side }));
      for (let i = 0; i < 5; i++) {
        const a = 0.42 + i * 0.25;
        parts.push(new Cone([side * Math.sin(a) * 0.142, 0.012, Math.cos(a) * 0.1], [side * Math.sin(a) * 0.172, 0.014, Math.cos(a) * 0.112 + 0.012], 0.013, 0.003, { k: 0.008, side }));
      }
    }
    return tinted(lump(parts, 0.0085), tint);
  }), own));
  const legged = (key, hex) => mat(`crab-${key}-${n}`, () => ({ color: hex, roughness: 0.4 }));
  // Eyes on stalks, and feelers between them.
  const head = at(new THREE.Group(), 0, 0.03, 0.102);
  pivot.add(head);
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    head.add(mesh(geo(`crab-stalk${side}`, () => tube((t) => [side * (0.038 + 0.01 * t), 0.045 * t, 0.012 * Math.sin(t * 2)], 0.0085, 0.007, 6, 8)), legged('leg', k.leg)));
    eyes.add(mesh(sphere(1, 14, 10), bead(), side * 0.049, 0.053, 0.012, 0.0125, 0.0155, 0.0125));
    head.add(mesh(geo(`crab-feeler${side}`, () => tube((t) => [side * (0.014 + 0.022 * t), 0.004 + 0.02 * Math.sin(t * 2), 0.01 + t * 0.055], 0.0028, 0.0008, 6, 5)), legged('leg', k.leg)));
  }
  head.add(eyes);
  // Its pincers: an arm out and forward, a fat hand, a finger that snaps.
  const claws = [-1, 1].map((side) => {
    const c = at(new THREE.Group(), side * 0.125, 0.0, 0.075);
    c.userData = { side };
    const big = side > 0 ? 1.16 : 0.94;
    const tips = (x, y, z) => mix(tint(x, y + 0.006, z).getHex(), k.tip, ss(0.165, 0.195, z));
    c.add(mesh(geo(`crab-claw|${n}|${side}`, () => tinted(lump([
      new Cone([0, 0, 0], [0, 0.012, 0.055], 0.02, 0.026, { k: 0.012 }),
      new Cone([0, 0.012, 0.058], [0, 0.004, 0.086], 0.024, 0.026, { k: 0.008 }),
      new Blob([0, 0.0, 0.125], [0.03 * big, 0.038 * big, 0.048], { k: 0.014 }),
      new Cone([0, -0.014, 0.15], [-side * 0.006, -0.012, 0.215], 0.02 * big, 0.004, { k: 0.012 }),
      ...[0, 1, 2].map((i) => new Blob([0, -0.001, 0.168 + i * 0.012], [0.005, 0.005, 0.004], { k: 0.004 })),
    ], 0.0075, { mirrored: false }), tips)), own));
    const jaw = at(new THREE.Group(), 0, 0.018 * big, 0.142);
    jaw.add(mesh(geo(`crab-jaw|${n}|${side}`, () => tinted(lump([new Cone([0, 0, 0], [0, 0.012, 0.03], 0.015 * big, 0.013 * big, { k: 0.012 }), new Cone([0, 0.012, 0.03], [-side * 0.006, -0.014, 0.074], 0.013 * big, 0.003, { k: 0.01 })], 0.0065, { mirrored: false }), (x, y, z) => mix(tint(x, y + 0.02, z).getHex(), k.tip, ss(0.03, 0.055, z)))), own));
    c.add(jaw);
    c.userData.jaw = jaw;
    pivot.add(c);
    return c;
  });
  // Eight legs to walk on, each up, out, and down to a point.
  const legs = [];
  for (const side of [-1, 1]) {
    [0.05, 0.012, -0.03, -0.068].forEach((z, i) => {
      const leg = at(new THREE.Group(), side * (0.135 - Math.abs(i - 1.2) * 0.012), 0.004, z);
      const way = [0.42, 0.1, -0.25, -0.62][i];
      const far = [0.92, 1.08, 1.05, 0.88][i];
      const p = (r, y) => [side * r * far * Math.cos(way), y, r * far * Math.sin(way)];
      const line = (a, b, r0, r1) => tube((t) => a.map((v, j) => v + (b[j] - v) * t + (j === 1 ? Math.sin(t * Math.PI) * 0.004 : 0)), r0, r1, 6, 8);
      const [q0, q1, q2, q3] = [p(0, 0), p(0.088, 0.048), p(0.138, 0.006), p(0.166, -0.1)];
      leg.add(mesh(geo(`crab-leg|${side}|${i}`, () => solid.join([line(q0, q1, 0.013, 0.0115), line(q1, q2, 0.0115, 0.0095)])), legged('leg', k.leg)));
      leg.add(mesh(geo(`crab-toe|${side}|${i}`, () => line(q2, q3, 0.0092, 0.0022)), legged('toe', `#${mix(k.leg, k.tip, 0.45).getHexString()}`)));
      leg.userData.side = side;
      pivot.add(leg);
      legs.push(leg);
    });
  }
  return { group, body, pivot, head, eyes, claws, legs, height: 0.25, shadow: 0.2, pick: 0.35, seen: 40 };
}

// -------------------------------------------------------------- octopuses

const OCTO = ['#a8553c', '#8d6a4a', '#7c4a52', '#b0763e'];
const ARM = 0.46;
// How it moves: its arms curling over the sand, streaming out behind it when
// it jets along, wound in when it sleeps; pale one moment and dark the next
// when it is happy, as they do.
function writhe(m, dt, state) {
  const t = m.time;
  const jet = state === 'swim';
  const asleep = state === 'sleep';
  m.jet = (m.jet ?? 0) + ((jet ? 1 : 0) - (m.jet ?? 0)) * Math.min(1, dt * 4);
  const j = m.jet;
  m.body.position.y = (jet ? Math.sin(t * 3.4) * 0.02 : 0) + (state === 'happy' ? Math.abs(Math.sin(t * 6)) * 0.12 : 0);
  m.pivot.rotation.x = j * -1.15;
  m.pivot.position.y = 0.1 + j * 0.06;
  const puff = jet ? Math.sin(t * 7) * 0.07 : Math.sin(t * 2) * 0.025;
  m.sac.scale.set(1 + puff, 1 - puff * 0.5, 1 + puff);
  m.arms.forEach((arm, i) => {
    arm.userData.bones.forEach((b, q) => {
      const wave = asleep ? 0 : Math.sin(t * (state === 'happy' ? 5 : 1.5) + i * 1.9 - q * 0.9);
      // (Out along the ground from its root, then up at the tip.)
      const rest = asleep ? 0.05 : q === 0 ? 0 : q === 1 ? 0.12 : -0.13 - q * 0.04;
      const side = (asleep ? 0.75 : 0.24 + 0.22 * Math.sin(t * 0.6 + i * 2.4)) * (i % 2 ? 1 : -1) * (q ? 0.8 : 0.2);
      const spread = q === 0 ? 1.12 * j : -0.05 * j + Math.sin(t * 7 - q) * 0.07 * j;
      b.rotation.set((rest + wave * 0.1 * (q ? 1 : 0.3)) * (1 - j) + spread, side * (1 - j * 0.85) + wave * 0.12 * (1 - j), 0);
    });
  });
  const c = m.skin.color;
  if (state === 'happy') c.set(m.color).lerp(mix.d.set('#efe6d8'), 0.5 + 0.5 * Math.sin(t * 4));
  else c.lerp(mix.d.set(m.color), Math.min(1, dt * 3));
  m.eyes.scale.y = asleep ? 0.2 : 1;
}
function octopus(id) {
  const color = OCTO[id % OCTO.length];
  const { group, body, pivot } = base();
  pivot.position.y = 0.1;
  const skin = ownOf(make(toyMaterial({ color, vertexColors: true, roughness: 0.4 }), 'skin'));
  skin.roughness = 0.42;
  const blotch = (x, y, z) => {
    const v = speck(x, y, z, 15) * 0.6 + speck(x, y, z, 60, 3) * 0.4;
    return mix('#8a7a70', '#ffffff', ss(0.3, 0.68, v));
  };
  const head = new THREE.Group();
  pivot.add(head);
  head.add(mesh(geo('octopus-head', () => {
    const parts = [
      new Blob([0, 0.075, 0.03], [0.092, 0.082, 0.092], { k: 0.05 }),
      new Cone([0, 0.0, 0.0], [0, 0.05, 0.01], 0.125, 0.085, { k: 0.05 }),
      ...[-1, 1].map((side) => new Blob([side * 0.066, 0.128, 0.062], [0.036, 0.038, 0.04], { k: 0.03, side })),
    ];
    const r = rand(2);
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU;
      parts.push(new Blob([Math.sin(a) * 0.09, 0.03 + r() * 0.1, 0.03 + Math.cos(a) * 0.088], [0.008, 0.008, 0.008], { k: 0.012 }));
    }
    return tinted(lump(parts, 0.012, { mirrored: false }), blotch);
  }), skin));
  // The great soft bag behind its head, that fills and empties as it breathes.
  const sac = at(new THREE.Group(), 0, 0.13, -0.02);
  sac.add(mesh(geo('octopus-sac', () => {
    const parts = [new Blob([0, 0.12, -0.1], [0.125, 0.165, 0.13], { k: 0.05, pitch: 0.55 }), new Cone([0, 0.0, 0.0], [0, 0.07, -0.06], 0.085, 0.11, { k: 0.06 })];
    const r = rand(7);
    for (let i = 0; i < 30; i++) {
      const a = r() * TAU;
      const b = 0.5 + r() * 1.7;
      parts.push(new Blob([Math.sin(a) * Math.sin(b) * 0.125, 0.12 + Math.cos(b) * 0.155, -0.1 + Math.cos(a) * Math.sin(b) * 0.13], [0.0055, 0.0055, 0.0055], { k: 0.02 }));
    }
    return tinted(lump(parts, 0.014, { mirrored: false }), blotch);
  }), skin));
  head.add(sac);
  const eyes = at(new THREE.Group(), 0, 0.136, 0);
  for (const side of [-1, 1]) {
    const e = at(solid.eye('#c9a24a', 0.021), side * 0.083, 0, 0.076);
    e.rotation.y = side * 0.85;
    // (Its pupil lies on its side: a slot.)
    e.scale.set(1.15, 0.85, 1);
    eyes.add(e);
  }
  head.add(eyes);
  const joints = [0, 1, 2, 3, 4, 5, 6].map((i) => [0, 0, (i / 6.4) * ARM]);
  const along = (x, y, z) => (z / ARM) * 6.4;
  const thick = (t) => 0.036 * (1 - t) ** 0.85 + 0.004 * (1 - t ** 10);
  const armShape = geo('octopus-arm', () => {
    const position = [];
    const index = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * TAU;
        const r = thick(t) * (1 + 0.05 * Math.sin(t * 60 + j));
        position.push(Math.cos(a) * r, Math.sin(a) * r * (Math.sin(a) < 0 ? 0.72 : 1), t * ARM);
        if (i) {
          const k = i * 12 + j;
          const n = i * 12 + ((j + 1) % 12);
          index.push(k, k - 12, n, n, k - 12, n - 12);
        }
      }
    }
    return tinted(shapeOf(position, null, index), (x, y, z) => mix(blotch(x, y, z).getHex(), '#f0ddcf', ss(-0.001, -0.012, y) * 0.8));
  });
  const cups = geo('octopus-cups', () => {
    const list = [];
    for (let i = 0; i < 22; i++) {
      const t = 0.05 + (i / 22) ** 0.92 * 0.88;
      const r = thick(t);
      for (const s of [-1, 1]) {
        const c = new THREE.TorusGeometry(r * 0.21, r * 0.1, 6, 10);
        c.rotateX(Math.PI / 2);
        c.translate(s * r * 0.36, -r * 0.71, t * ARM + s * 0.003);
        list.push(c);
      }
    }
    return solid.join(list);
  });
  const pale = solid.skin('#e2c8b8', 0.45);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * TAU;
    const g = at(new THREE.Group(), Math.sin(a) * 0.082, -0.055, Math.cos(a) * 0.082);
    g.rotation.y = a;
    const arm = limber(armShape, skin, joints, along);
    const under = limber(cups, pale, joints, along);
    under.userData.bones.forEach((b, q) => (b.rotation.order = arm.userData.bones[q].rotation.order));
    // (The cups ride on the arm's own bones.)
    under.remove(under.userData.bones[0]);
    under.bind(arm.skeleton, new THREE.Matrix4());
    g.add(arm, under);
    pivot.add(g);
    return arm;
  });
  return { group, body, pivot, head, eyes, arms, tentacles: [], sac, skin, color, live: writhe, height: 0.5, shadow: 0.25, pick: 0.4 };
}

// ------------------------------------------------------------------ clams

const FOLDS = 5;
const fan = (a) => 0.5 + 0.5 * Math.cos((a / 1.25) * FOLDS * Math.PI);
function clam(id) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  // (Resting on its hinge, open to the light above.)
  const lean = at(new THREE.Group(), 0, 0.05, -0.02);
  lean.rotation.x = -0.95;
  body.add(lean);
  const chalk = make(toyMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 'stone');
  const own = (clam.mats ??= chalk);
  const flesh = mat(`clam-${id % 3}`, () => ({ color: '#ffffff', roughness: 0.32, clearcoat: 0.5, side: THREE.DoubleSide, map: picture(`clam-${id % 3}`, 512, 128, (c, w, h) => {
    const [deep, bright, dot] = [['#123a6b', '#2b86b8', '#8fe0e6'], ['#2b4a34', '#5d8f58', '#d5e27a'], ['#4a2f5e', '#7d5aa0', '#9fd0e8']][id % 3];
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bright);
    g.addColorStop(0.35, deep);
    g.addColorStop(1, '#3a2c28');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const r = rand(id + 3);
    speckle(c, w, h, r, { n: 380, a: 1.5, b: 6, color: dot, alpha: 0.75, inside: (u, v) => v > 0.35 });
    speckle(c, w, h, r, { n: 200, a: 1, b: 7, color: '#0a1420', alpha: 0.5 });
  }) }));
  const pearl = new THREE.Group();
  pearl.add(mesh(sphere(1, 24, 16), mat('pearl', () => ({ color: '#ece6de', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.7, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 380] })), 0, 0.0, 0.1, 0.042));
  lean.add(pearl);
  const shells = [-1, 1].map((side) => {
    const s = at(new THREE.Group(), 0, 0, -0.1);
    s.userData.side = side;
    s.add(mesh(geo(`clam-shell${side}`, () => {
      const position = [];
      const color = [];
      const index = [];
      const R = 26;
      const N = 80;
      for (let i = 0; i <= R; i++) {
        const q = i / R;
        for (let j = 0; j <= N; j++) {
          const a = (j / N - 0.5) * 2.5;
          const f = fan(a);
          const long = 0.33 * (0.72 + 0.28 * Math.cos(a * 0.9)) * (1 + 0.09 * f * q);
          const r = q * long;
          // Deep in its middle, ribbed, with scales up the ribs; its lips
          // fitting the other's.
          const y = side * (0.125 * Math.sin(Math.PI * Math.min(1, 0.08 + q * 0.92)) ** 0.7 * (1 - 0.25 * (a / 1.25) ** 2) * (0.8 + 0.35 * f) + 0.012 * f * ((q * 9) % 1) ** 3 * ss(0.15, 0.4, q)) + (f - 0.5) * 0.035 * q ** 3;
          position.push(Math.sin(a) * r, y, Math.cos(a) * r);
          const m = speck(position.at(-3), y, position.at(-1), 26);
          const c = mix('#a89f8c', '#d9d2c2', ss(0.3, 0.7, m) * 0.8 + ((q * 9) % 1) * 0.3);
          c.lerp(mix.d.set('#6d7a54'), ss(0.6, 0.75, speck(position.at(-3), y, position.at(-1), 14, 4)) * 0.6);
          color.push(c.r, c.g, c.b);
          if (i && j) {
            const k = i * (N + 1) + j;
            if (side > 0) index.push(k, k - 1, k - N - 2, k, k - N - 2, k - N - 1);
            else index.push(k, k - N - 2, k - 1, k, k - N - 1, k - N - 2);
          }
        }
      }
      const g = shapeOf(position, null, index);
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      return g;
    }), own));
    // Its mantle, bright and spotted, folded over the inside of its lip.
    s.add(mesh(geo(`clam-mantle${side}`, () => {
      const position = [];
      const uv = [];
      const index = [];
      const N = 96;
      const R = 7;
      for (let i = 0; i <= R; i++) {
        const q = i / R;
        for (let j = 0; j <= N; j++) {
          const a = (j / N - 0.5) * 2.36;
          const f = fan(a);
          const long = 0.33 * (0.72 + 0.28 * Math.cos(a * 0.9)) * (1 + 0.09 * f);
          const r = long * (0.995 - q * 0.5) + Math.sin(a * 41) * 0.003 * (1 - q);
          const y = side * (0.004 + 0.02 * Math.sin(q * Math.PI) + Math.sin(a * 23 + side) * 0.006 * (1 - q) + 0.05 * q * q) + (f - 0.5) * 0.035 * (1 - q) ** 2;
          position.push(Math.sin(a) * r, y, Math.cos(a) * r);
          uv.push(j / N, 1 - q);
          if (i && j) {
            const k = i * (N + 1) + j;
            index.push(k, k - 1, k - N - 2, k, k - N - 2, k - N - 1);
          }
        }
      }
      return shapeOf(position, null, index, uv);
    }), flesh));
    lean.add(s);
    return s;
  });
  return { group, body, head: body, eyes: new THREE.Group(), pearl, shells, height: 0.3, shadow: 0.42, pick: 0.42, center: 0.15 };
}

export const SEA = { fish, dolphin, whale, turtle, crab, octopus, clam };
