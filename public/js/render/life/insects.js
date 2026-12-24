// The insects of a Real Island: butterflies of five kinds with every vein and
// scale-spot of their wings painted, honeybees in their fur, and fireflies.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, sphere, toyMaterial } from '../toon.js';
import { Blob, Cone, smooth as ss } from '../dog-sculpt.js';
import { haloMaterial } from '../critter-models.js';
import { lump, picture, shapeOf, speckle, tinted } from './forms.js';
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

// ----------------------------------------------------------- butterflies

// On the picture of a wing: x out from its body (0 to 1), y from its back
// edge (1) to its front (0). The fore wing over the hind one, each from its
// root out to its tip and round.
const FORE = [[0.02, 0.47], [0.3, 0.26], [0.62, 0.1], [0.9, 0.03], [0.97, 0.06], [0.95, 0.17], [0.86, 0.32], [0.78, 0.46], [0.7, 0.55], [0.4, 0.55], [0.02, 0.53]];
const HIND = [[0.02, 0.5], [0.34, 0.47], [0.62, 0.5], [0.72, 0.6], [0.7, 0.74], [0.6, 0.87], [0.45, 0.95], [0.3, 0.95], [0.16, 0.86], [0.05, 0.68]];
const TAILED = [[0.02, 0.5], [0.34, 0.47], [0.62, 0.5], [0.7, 0.6], [0.66, 0.72], [0.57, 0.8], [0.55, 0.86], [0.56, 0.97], [0.51, 0.995], [0.48, 0.92], [0.44, 0.86], [0.3, 0.88], [0.15, 0.82], [0.05, 0.68]];
const outline = (c, w, h, pts) => {
  c.beginPath();
  const n = pts.length;
  const mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
  const s = mid(n - 1);
  c.moveTo(s[0] * w, s[1] * h);
  for (let i = 0; i < n; i++) {
    const m = mid(i);
    c.quadraticCurveTo(pts[i][0] * w, pts[i][1] * h, m[0] * w, m[1] * h);
  }
  c.closePath();
};
// Veins from a wing's root to its edge, branching.
const veins = (c, w, h, root, ends, color, wide) => {
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (const [x, y, k = 0.45] of ends) {
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(root[0] * w, root[1] * h);
    const cx = root[0] + (x - root[0]) * k;
    const cy = root[1] + (y - root[1]) * k * 0.6;
    c.quadraticCurveTo(cx * w, cy * h, x * w, y * h);
    c.stroke();
  }
};
const FORE_ENDS = [[0.92, 0.05], [0.95, 0.11], [0.92, 0.2], [0.88, 0.29], [0.83, 0.38], [0.77, 0.47], [0.62, 0.55]];
const HIND_ENDS = [[0.66, 0.53], [0.71, 0.63], [0.69, 0.74], [0.61, 0.85], [0.48, 0.93], [0.33, 0.94], [0.18, 0.86]];

const WINGS = {
  monarch: {
    paint(c, w, h, r) {
      for (const [pts, ends, root] of [[HIND, HIND_ENDS, [0.05, 0.55]], [FORE, FORE_ENDS, [0.03, 0.5]]]) {
        c.save();
        outline(c, w, h, pts);
        c.clip();
        const g = c.createRadialGradient(0.05 * w, 0.5 * h, 0, 0.05 * w, 0.5 * h, 0.95 * w);
        g.addColorStop(0, '#a8531a');
        g.addColorStop(0.4, '#d47820');
        g.addColorStop(1, '#dd9237');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        veins(c, w, h, root, ends, '#17100c', w * 0.013);
        c.lineWidth = w * 0.13;
        c.strokeStyle = '#17100c';
        outline(c, w, h, pts);
        c.stroke();
        if (pts === FORE) {
          c.fillStyle = '#17100c';
          c.beginPath();
          c.moveTo(0.6 * w, 0);
          c.quadraticCurveTo(0.66 * w, 0.2 * h, 0.9 * w, 0.27 * h);
          c.lineTo(w, 0);
          c.fill();
          c.fillStyle = '#e6d9bd';
          for (const [x, y, s] of [[0.72, 0.13, 0.02], [0.77, 0.17, 0.018], [0.81, 0.21, 0.013], [0.68, 0.1, 0.012]]) dot(c, x * w, y * h, s * w);
        }
        c.restore();
        edgeDots(c, w, h, pts, '#efe6d4', r, 0.03, 0.0095);
        edgeDots(c, w, h, pts, '#efe6d4', r, 0.055, 0.008);
      }
    },
    body: '#1b1512',
  },
  swallowtail: {
    hind: TAILED,
    paint(c, w, h, r) {
      for (const [pts, ends, root] of [[TAILED, HIND_ENDS, [0.05, 0.55]], [FORE, FORE_ENDS, [0.03, 0.5]]]) {
        c.save();
        outline(c, w, h, pts);
        c.clip();
        c.fillStyle = '#d9c169';
        c.fillRect(0, 0, w, h);
        speckle(c, w, h, r, { n: 500, a: 2, b: 7, color: '#efe0a0', alpha: 0.3 });
        veins(c, w, h, root, ends, '#17140f', w * 0.016);
        c.lineWidth = w * 0.2;
        c.strokeStyle = '#17140f';
        outline(c, w, h, pts);
        c.stroke();
        c.fillStyle = '#17140f';
        if (pts === FORE) {
          for (const [x, y, a, b] of [[0.32, 0.34, 0.022, 0.09], [0.44, 0.27, 0.022, 0.09], [0.55, 0.21, 0.02, 0.08]]) {
            c.beginPath();
            c.ellipse(x * w, y * h, a * w, b * h, 0.35, 0, TAU);
            c.fill();
          }
        } else {
          for (let i = 0; i < 6; i++) {
            const [x, y] = [0.61 - i * 0.055 + (i > 3 ? -0.02 : 0), 0.61 + i * 0.05];
            const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, 0.035 * w);
            g.addColorStop(0, '#6f96c4');
            g.addColorStop(1, 'rgba(60,90,140,0)');
            c.fillStyle = g;
            dot(c, x * w, y * h, 0.035 * w);
          }
          c.fillStyle = '#b8452a';
          dot(c, 0.33 * w, 0.8 * h, 0.03 * w);
        }
        c.restore();
        edgeDots(c, w, h, pts, '#e2cd7c', r, 0.03, 0.015, pts === FORE ? 0.95 : 0.8);
      }
    },
    body: '#2a2418',
  },
  white: {
    paint(c, w, h, r) {
      for (const [pts, ends, root] of [[HIND, HIND_ENDS, [0.05, 0.55]], [FORE, FORE_ENDS, [0.03, 0.5]]]) {
        c.save();
        outline(c, w, h, pts);
        c.clip();
        c.fillStyle = pts === FORE ? '#eeece2' : '#eae7d6';
        c.fillRect(0, 0, w, h);
        veins(c, w, h, root, ends, 'rgba(150,146,126,0.45)', w * 0.006);
        const g = c.createRadialGradient(0, 0.5 * h, 0, 0, 0.5 * h, 0.35 * w);
        g.addColorStop(0, 'rgba(90,86,76,0.6)');
        g.addColorStop(1, 'rgba(90,86,76,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(48,44,42,0.88)';
        if (pts === FORE) {
          c.beginPath();
          c.moveTo(0.78 * w, 0);
          c.quadraticCurveTo(0.8 * w, 0.12 * h, 0.95 * w, 0.22 * h);
          c.lineTo(w, 0);
          c.fill();
          dot(c, 0.62 * w, 0.27 * h, 0.03 * w);
          dot(c, 0.6 * w, 0.42 * h, 0.028 * w);
        } else dot(c, 0.5 * w, 0.52 * h, 0.025 * w);
        speckle(c, w, h, r, { n: 260, a: 1, b: 3, color: '#a8a490', alpha: 0.25 });
        c.restore();
      }
    },
    body: '#4a463e',
  },
  peacock: {
    paint(c, w, h, r) {
      for (const [pts, ends, root] of [[HIND, HIND_ENDS, [0.05, 0.55]], [FORE, FORE_ENDS, [0.03, 0.5]]]) {
        c.save();
        outline(c, w, h, pts);
        c.clip();
        const g = c.createRadialGradient(0.05 * w, 0.5 * h, 0, 0.05 * w, 0.5 * h, 0.95 * w);
        g.addColorStop(0, '#5a2a1c');
        g.addColorStop(0.35, '#9a3420');
        g.addColorStop(0.85, '#a23a24');
        g.addColorStop(1, '#4a2c22');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        veins(c, w, h, root, ends, 'rgba(50,20,14,0.5)', w * 0.007);
        c.lineWidth = w * 0.07;
        c.strokeStyle = '#4b3a30';
        outline(c, w, h, pts);
        c.stroke();
        const [x, y, s] = pts === FORE ? [0.8, 0.17, 0.085] : [0.54, 0.66, 0.085];
        for (const [k, col] of [[1.35, pts === FORE ? '#d3ad5a' : '#8d8478'], [1.05, '#15100f'], [0.7, '#37589c'], [0.42, '#7c9bd0'], [0.2, '#1c1a2c']]) {
          c.fillStyle = col;
          c.beginPath();
          c.ellipse(x * w, y * h, s * k * w, s * k * h * 1.02, 0.3, 0, TAU);
          c.fill();
        }
        if (pts === FORE) {
          c.fillStyle = '#17110f';
          for (const [a, b, q] of [[0.4, 0.27, 0.05], [0.6, 0.18, 0.045]]) {
            c.beginPath();
            c.ellipse(a * w, b * h, q * w, q * 1.4 * h, 0.5, 0, TAU);
            c.fill();
          }
          c.fillStyle = '#d3ad5a';
          for (const [a, b] of [[0.5, 0.22], [0.69, 0.13]]) {
            c.beginPath();
            c.ellipse(a * w, b * h, 0.034 * w, 0.05 * h, 0.5, 0, TAU);
            c.fill();
          }
        }
        speckle(c, w, h, r, { n: 700, a: 1, b: 4, color: '#d08a5a', alpha: 0.12 });
        c.restore();
      }
    },
    body: '#2c1d17',
  },
  morpho: {
    paint(c, w, h, r) {
      for (const [pts, ends, root] of [[HIND, HIND_ENDS, [0.05, 0.55]], [FORE, FORE_ENDS, [0.03, 0.5]]]) {
        c.save();
        outline(c, w, h, pts);
        c.clip();
        const g = c.createRadialGradient(0.1 * w, 0.5 * h, 0, 0.1 * w, 0.5 * h, 0.9 * w);
        g.addColorStop(0, '#123a72');
        g.addColorStop(0.3, '#1f6cc0');
        g.addColorStop(0.7, '#3f97dc');
        g.addColorStop(1, '#2a68b0');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        veins(c, w, h, root, ends, 'rgba(12,28,60,0.65)', w * 0.007);
        c.lineWidth = w * 0.14;
        c.strokeStyle = '#120f16';
        outline(c, w, h, pts);
        c.stroke();
        c.restore();
        edgeDots(c, w, h, pts, '#d9dfe6', r, 0.032, 0.006);
      }
    },
    shine: true,
    body: '#15131a',
  },
};
const BUTTERFLIES = Object.keys(WINGS);
const dot = (c, x, y, s) => {
  c.beginPath();
  c.arc(x, y, s, 0, TAU);
  c.fill();
};
// Small pale spots just inside a wing's outer edge.
function edgeDots(c, w, h, pts, color, r, into, size, stretch = 1) {
  c.save();
  outline(c, w, h, pts);
  c.clip();
  c.fillStyle = color;
  const n = pts.length;
  const [mx, my] = [0.45, pts === FORE ? 0.32 : 0.7];
  for (let i = 1; i < n - 2; i++) {
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t;
      const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      if (x < 0.5 && y < 0.6) continue;
      const l = Math.hypot(mx - x, my - y);
      c.beginPath();
      c.ellipse((x + ((mx - x) / l) * into) * w, (y + ((my - y) / l) * into) * h, size * w * stretch * (0.8 + r() * 0.4), size * h * 1.1, 0, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

function butterfly(id) {
  const name = BUTTERFLIES[id % BUTTERFLIES.length];
  const k = WINGS[name];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const wing = mat(`butterfly-${name}`, () => ({
    color: '#ffffff', roughness: k.shine ? 0.35 : 0.72, metalness: k.shine ? 0.35 : 0, side: THREE.DoubleSide, alphaTest: 0.5,
    map: picture(`butterfly-${name}`, 512, 512, (c, w, h) => {
      // (The colour runs on past the edge, so that none of the empty shows.)
      c.clearRect(0, 0, w, h);
      k.paint(c, w, h, rand(3));
    }),
  }));
  const LEN = 0.135;
  const shape = geo('butterfly-wing', () => {
    const position = [];
    const uv = [];
    const index = [];
    const N = 8;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const x = i / N;
        const y = j / N;
        // A little bowed, and bent along the front edge.
        position.push(x * LEN, 0.012 * Math.sin(x * 2.4) - 0.01 * x * x - 0.012 * (y - 0.45) ** 2 * 3, (0.5 - y) * LEN * 1.42);
        uv.push(x, 1 - y);
        if (i && j) {
          const q = i * (N + 1) + j;
          index.push(q, q - N - 2, q - 1, q, q - N - 1, q - N - 2);
        }
      }
    }
    return shapeOf(position, null, index, uv);
  });
  const wings = [-1, 1].map((side) => {
    const w = new THREE.Group();
    w.userData.wing = side;
    const m = mesh(shape, wing, side * 0.003, 0.004, 0.0);
    m.scale.x = side;
    w.add(m);
    body.add(w);
    return w;
  });
  body.add(worn(pelt('butterfly-body', name, () => ({
    cell: 0.0042,
    parts: [
      new Blob([0, 0.0, 0.016], [0.0092, 0.0098, 0.017], { tag: 'thorax', k: 0.006, hair: [0, 0, -1] }),
      new Cone([0, 0.0, 0.0], [0, -0.005, -0.062], 0.0068, 0.0032, { tag: 'abdomen', k: 0.006 }),
      new Blob([0, 0.0015, 0.0375], [0.0062, 0.006, 0.0062], { tag: 'head', k: 0.004, hair: [0, 0, -1] }),
    ],
  }), { palette: [k.body, '#8a7a62', '#0d0a09'], dither: 0.7, fur: { cell: 0.0014, stretch: 4, rough: 0.9 }, long: (v) => 0.0012 + (v.tag.thorax ?? 0) * 0.004, colour: (v, set) => set(1, (v.tag.thorax ?? 0) * 0.35 + ss(0.4, 0.9, Math.sin(v.z * 700)) * (v.tag.abdomen ?? 0) * 0.4) }), 0.1));
  const dark = mat('butterfly-legs', () => ({ color: '#191412', roughness: 0.5 }));
  body.add(mesh(geo('butterfly-bits', () => {
    const list = [];
    for (const side of [-1, 1]) {
      list.push(tube((t) => [side * (0.0022 + 0.026 * t), 0.006 + 0.014 * Math.sin(t * 1.5), 0.041 + 0.047 * t], 0.0007, 0.0005, 10, 5));
      list.push(solid.ball([side * 0.0285, 0.02, 0.089], [0.0014, 0.0014, 0.0032]));
      list.push(solid.ball([side * 0.0046, 0.0022, 0.0405], [0.0026, 0.0032, 0.0028]));
      for (let i = 0; i < 3; i++) list.push(tube((t) => [side * (0.005 + 0.017 * Math.sin(t * 1.6)), -0.005 - 0.022 * t * t, 0.02 - i * 0.008 + (1 - i) * 0.012 * t], 0.0008, 0.0004, 8, 5));
    }
    // Its tongue, rolled up.
    list.push(tube((t) => [0, -0.004 - 0.0025 * Math.cos(t * 9) * (1 - t * 0.6), 0.044 + 0.0025 * Math.sin(t * 9) * (1 - t * 0.6)], 0.0006, 0.0004, 20, 5));
    return solid.join(list);
  }), dark));
  return { group, body, head: body, eyes: null, wings, height: 0.2, shadow: 0, tiny: true };
}

// ------------------------------------------------------------------ bees

const clearWing = () => mat('bee-wing', () => ({
  color: '#ffffff', roughness: 0.18, metalness: 0, transparent: true, side: THREE.DoubleSide, depthWrite: false, iridescence: 0.6, iridescenceIOR: 1.4,
  map: picture('bee-wing', 256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const path = () => {
      c.beginPath();
      c.moveTo(0, 0.52 * h);
      c.bezierCurveTo(0.3 * w, 0.2 * h, 0.7 * w, 0.02 * h, 0.94 * w, 0.18 * h);
      c.bezierCurveTo(1.02 * w, 0.4 * h, 0.9 * w, 0.72 * h, 0.66 * w, 0.88 * h);
      c.bezierCurveTo(0.4 * w, 0.98 * h, 0.15 * w, 0.8 * h, 0, 0.56 * h);
    };
    path();
    c.fillStyle = 'rgba(214,206,186,0.3)';
    c.fill();
    c.save();
    path();
    c.clip();
    c.strokeStyle = 'rgba(70,46,26,0.8)';
    c.lineWidth = 3;
    for (const q of [[0, 0.53, 0.5, 0.2, 0.95, 0.2], [0, 0.54, 0.4, 0.42, 0.86, 0.45], [0, 0.55, 0.35, 0.62, 0.72, 0.8], [0.42, 0.42, 0.48, 0.56, 0.46, 0.68], [0.62, 0.2, 0.66, 0.34, 0.63, 0.45], [0.72, 0.44, 0.7, 0.6, 0.6, 0.72]]) {
      c.beginPath();
      c.moveTo(q[0] * w, q[1] * h);
      c.quadraticCurveTo(q[2] * w, q[3] * h, q[4] * w, q[5] * h);
      c.stroke();
    }
    c.lineWidth = 5;
    path();
    c.stroke();
    c.restore();
  }),
}));
// A pair of wings a side: the front one longer, hooked to the one behind.
function clearWings(pivot, { x, y, z, length, width }) {
  const plate = geo('bee-wing-shape', () => shapeOf([0, 0, 0.5, 1, 0, 0.5, 1, 0, -0.5, 0, 0, -0.5], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], [0, 1, 1, 1, 1, 0, 0, 0]));
  return [-1, 1].map((side) => {
    const w = at(new THREE.Group(), side * x, y, z);
    w.userData.wing = side;
    for (const [k, turn, back] of [[1, 0.35, 0], [0.7, 0.75, -0.12]]) {
      const m = mesh(plate, clearWing(), 0, back * 0.02, back * length);
      m.scale.set(side * length * k, 1, width * 2 * k);
      m.rotation.y = side * turn;
      m.castShadow = false;
      w.add(m);
    }
    pivot.add(w);
    return w;
  });
}
function bee() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const pivot = at(new THREE.Group(), 0, 0.055, 0);
  pivot.scale.setScalar(0.62);
  body.add(pivot);
  pivot.add(worn(pelt('bee-body', 'honey', () => ({
    cell: 0.0085,
    parts: [
      new Blob([0, 0.006, 0.026], [0.034, 0.033, 0.034], { tag: 'thorax', k: 0.012, hair: [0, 0.5, -1] }),
      new Blob([0, -0.006, -0.046], [0.0345, 0.034, 0.045], { tag: 'abdomen', k: 0.012, hair: [0, 0, -1] }),
      new Cone([0, -0.008, -0.07], [0, -0.016, -0.108], 0.026, 0.006, { tag: 'abdomen', k: 0.014, flow: 1 }),
    ],
  }), {
    palette: ['#a8742a', '#2a1c12', '#c79a4e', '#7d5522'], dither: 0.5, fur: { cell: 0.0032, stretch: 4, rough: 0.7, fine: 0.8 }, droop: 0.05, swirl: 0.9,
    long: (v) => 0.003 + (v.tag.thorax ?? 0) * 0.014,
    colour: (v, set) => (set(2, v.tag.thorax ?? 0), set(1, (v.tag.abdomen ?? 0) * ss(0.05, 0.35, Math.sin((v.z + 0.01) * 330)) + ss(-0.09, -0.1, v.z))),
  }), 0.16));
  const head = at(new THREE.Group(), 0, 0.0, 0.066);
  pivot.add(head);
  head.add(worn(pelt('bee-head', 'honey', () => ({ cell: 0.006, parts: [new Blob([0, 0, 0], [0.0265, 0.026, 0.0165], { k: 0.01, hair: [0, 1, 0.2] })] }), { palette: ['#2c2016', '#8a6a3a'], dither: 0.8, fur: { cell: 0.003, stretch: 4 }, long: () => 0.0055, colour: (v, set) => set(1, 0.35) }), 0.06));
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    const e = mesh(sphere(1, 16, 12), mat('bee-eye', () => ({ color: '#1a100c', roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.1 })), side * 0.0205, 0.003, 0.004, 0.0085, 0.0165, 0.0115);
    e.rotation.z = side * -0.15;
    eyes.add(e);
  }
  head.add(eyes);
  const dark = mat('bee-legs', () => ({ color: '#2a1b12', roughness: 0.42 }));
  pivot.add(mesh(geo('bee-bits', () => {
    const list = [];
    for (const side of [-1, 1]) {
      list.push(tube((t) => [side * (0.006 + 0.02 * t), 0.012 + 0.02 * Math.min(1, t * 2.4) - 0.012 * Math.max(0, t - 0.42), 0.078 + 0.034 * Math.max(0, t - 0.3)], 0.0019, 0.0015, 12, 6));
      for (let i = 0; i < 3; i++) list.push(tube((t) => [side * (0.016 + 0.038 * Math.sin(t * 2.1)), -0.022 - 0.05 * t ** 1.4, 0.045 - i * 0.022 + (1 - i) * 0.03 * t - (i === 2 ? 0.02 * t : 0)], i === 2 ? 0.0052 : 0.0036, 0.0016, 10, 6));
    }
    return solid.join(list);
  }), dark));
  // (The pollen on its back legs.)
  for (const side of [-1, 1]) pivot.add(mesh(sphere(1, 10, 8), mat('pollen', () => ({ color: '#c98f22', roughness: 0.95 })), side * 0.052, -0.047, -0.016, 0.0095, 0.0125, 0.0095));
  const wings = clearWings(pivot, { x: 0.014, y: 0.034, z: 0.03, length: 0.108, width: 0.022 });
  return { group, body, pivot, head, eyes: null, wings, folded: [], legs: null, tail: null, height: 0.13, shadow: 0, tiny: true, flapRate: 48 };
}

// ------------------------------------------------------------- fireflies

function firefly() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const pivot = at(new THREE.Group(), 0, 0.04, 0);
  pivot.scale.setScalar(0.7);
  body.add(pivot);
  const shell = mat('firefly-shell', () => ({ color: '#ffffff', vertexColors: true, roughness: 0.42, clearcoat: 0.25 }));
  // Its wing cases, dark with a pale edge, a little open over its lantern.
  const cases = [-1, 1].map((side) => {
    const c = at(new THREE.Group(), side * 0.004, 0.012, 0.03);
    c.add(mesh(geo(`firefly-case${side}`, () => tinted(lump([new Blob([side * 0.0125, 0.0, -0.045], [0.0145, 0.0085, 0.052], { k: 0.006 }), new Blob([side * 0.01, -0.012, -0.045], [0.018, 0.011, 0.055], { cut: true, k: 0.004 })], 0.0042, { mirrored: false }), (x, y, z) => (Math.abs(x) < 0.0035 || Math.abs(x) > 0.0225 || z < -0.089 ? '#a88a4c' : Math.sin(x * 900) > 0.6 ? '#3a2e26' : '#241c18'))), shell));
    c.rotation.y = side * 0.12;
    pivot.add(c);
    return c;
  });
  void cases;
  pivot.add(mesh(geo('firefly-body', () => tinted(lump([new Blob([0, 0, -0.012], [0.0165, 0.0115, 0.042], { k: 0.006 }), new Blob([0, 0.006, 0.038], [0.0195, 0.0085, 0.0165], { k: 0.005 }), new Blob([0, 0.0, 0.054], [0.0095, 0.0075, 0.0085], { k: 0.004 })], 0.0042), (x, y, z) => (z > 0.05 ? '#1a1412' : z > 0.024 ? (Math.abs(x) < 0.006 ? '#2a1a16' : '#b5604a') : '#2e231c'))), shell));
  const lantern = mesh(sphere(1, 16, 12), mat('firefly-lantern', () => ({ color: '#dfe88a', emissive: '#c4e84a', emissiveIntensity: 2.2, roughness: 0.4 })), 0, -0.004, -0.058, 0.0165);
  lantern.userData.size = 0.0165;
  pivot.add(lantern);
  const halo = new THREE.Sprite(haloMaterial());
  halo.scale.setScalar(12);
  halo.raycast = () => {};
  lantern.add(halo);
  const head = at(new THREE.Group(), 0, 0.0, 0.058);
  pivot.add(head);
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) eyes.add(mesh(sphere(1, 12, 8), mat('bee-eye', () => ({ color: '#1a100c', roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.1 })), side * 0.0078, 0.001, 0.002, 0.0048));
  head.add(eyes);
  pivot.add(mesh(geo('firefly-bits', () => {
    const list = [];
    for (const side of [-1, 1]) {
      list.push(tube((t) => [side * (0.003 + 0.022 * t), 0.004 + 0.008 * Math.sin(t * 2), 0.06 + 0.03 * t], 0.0011, 0.0007, 8, 5));
      for (let i = 0; i < 3; i++) list.push(tube((t) => [side * (0.01 + 0.024 * Math.sin(t * 1.9)), -0.006 - 0.022 * t, 0.034 - i * 0.02 + (1 - i) * 0.014 * t], 0.0016, 0.0008, 8, 5));
    }
    return solid.join(list);
  }), mat('butterfly-legs', () => ({ color: '#191412', roughness: 0.5 }))));
  const wings = clearWings(pivot, { x: 0.006, y: 0.016, z: 0.012, length: 0.088, width: 0.02 });
  return { group, body, pivot, head, eyes: null, wings, lantern, folded: [], legs: null, tail: null, height: 0.1, shadow: 0, tiny: true, flapRate: 24 };
}

export const INSECTS = { butterfly, bee, firefly };
