// Santa Claus on a Real Island (render/santa-model.js; his face is hairdo.js's
// putSantaBeard, his suit is in outfits.js): his sleigh in red lacquer, gilt
// and green velvet, hung with fir and holly; the harness on his reindeer; and
// candy canes of twisted sugar.
import * as THREE from '../../../vendor/three.module.js';
import { geo } from '../toon.js';
import { band, joined, sheet } from './forms.js';
import { stuff } from './body.js';
import { Sculpture } from '../dog-sculpt.js';
import { on } from './beasts.js';
import { onto } from './cloth.js';
import { rand } from './hair.js';

const { abs, cos, max, PI, sin } = Math;
const TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// What each part of the sleigh is made of (santa-model.js sleigh).
export const sleighStuff = () => ({
  paint: stuff('#7d0c14', 'paint', { painted: false }),
  gold: stuff('#dca64a', 'gilt', { painted: false }),
  lamplight: stuff('#ffd98a', 'plastic', { painted: false, glow: 2.2 }),
  pine: stuff('#48733f', 'weed', { painted: true }),
  pine2: stuff('#48733f', 'weed', { painted: true }),
  berry: stuff('#a8101a', 'plastic', { painted: false }),
  velvet: stuff('#17402b', 'plush', { painted: false }),
  dark: stuff('#2b1c12', 'leather', { painted: false }),
});
export const sackStuff = () => stuff('#8f6f45', 'cloth', { painted: false });
export const cordStuff = () => stuff('#8d1a1c', 'knit', { painted: false });
export const giftStuff = () => stuff('#e9e4dc', 'satin', {});
export const reinStuff = () => stuff('#4a1d14', 'leather', { painted: false });

// A garland of fir along a line of points { p, out } (out: away from what it
// hangs on): twigs every which way, needles all along each.
export const firGarland = (key, line) =>
  geo(`life-garland|${key}`, () => {
    const r = rand(77);
    const position = [];
    const normal = [];
    const color = [];
    const index = [];
    const quad = (a, d, w, n, c) => {
      const from = position.length / 3;
      const b = a.clone().add(d);
      for (const [p, k, dim] of [[a, 1, 0.55], [a, -1, 0.55], [b, 0.35, 1.2], [b, -0.35, 1.2]]) {
        const q = p.clone().addScaledVector(w, k);
        position.push(q.x, q.y, q.z);
        normal.push(n.x, n.y, n.z);
        color.push(c[0] * dim, c[1] * dim, c[2] * dim);
      }
      index.push(from, from + 1, from + 2, from + 1, from + 3, from + 2, from + 2, from + 1, from, from + 2, from + 3, from + 1);
    };
    const total = line.length;
    line.forEach(({ p, out }, i) => {
      const next = line[Math.min(total - 1, i + 1)].p.clone().sub(line[max(0, i - 1)].p).normalize();
      for (let j = 0; j < 8; j++) {
        // A twig, out and along.
        const a = r() * TAU;
        const up = V(0, 1, 0);
        const d = next.clone().multiplyScalar(0.7).addScaledVector(out, 0.35 + 0.6 * abs(sin(a))).addScaledVector(up, 0.75 * cos(a)).normalize();
        const long = 0.055 + 0.04 * r();
        const tone = 0.7 + 0.6 * r();
        const c = [tone * (0.9 + 0.3 * r()), tone, tone * (0.85 + 0.3 * r())];
        const side = V(0, 0, 0).crossVectors(d, out).normalize();
        const over = V(0, 0, 0).crossVectors(side, d);
        quad(p, d.clone().multiplyScalar(long), side.clone().multiplyScalar(0.0016), out, [0.9, 0.55, 0.35]);
        for (let k = 0; k < 15; k++) {
          const t = (k + 0.5) / 15;
          const b = k * 2.4 + r();
          const way = side.clone().multiplyScalar(cos(b)).addScaledVector(over, sin(b));
          const n = way.clone().addScaledVector(out, 0.7).normalize();
          const needle = d.clone().multiplyScalar(0.62).add(way).normalize().multiplyScalar(0.03 * (1.1 - 0.5 * t));
          quad(p.clone().addScaledVector(d, long * t), needle, V(0, 0, 0).crossVectors(needle, n).normalize().multiplyScalar(0.0022), n, c);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    return g;
  });

// A candy cane along a curve, r thick: red twisted round white.
export const realCane = (key, curve, r) =>
  geo(`life-cane|${key}`, () => {
    const N = 120;
    const frames = curve.computeFrenetFrames(N);
    const at = curve.getSpacedPoints(N);
    return sheet(20, N, (u, v) => {
      const i = Math.round(v * N);
      const a = u * TAU;
      const k = r * (v < 0.03 || v > 0.97 ? 0.55 : 1);
      const n = frames.normals[i].clone().multiplyScalar(cos(a) * k).addScaledVector(frames.binormals[i], sin(a) * k);
      return [at[i].x + n.x, at[i].y + n.y, at[i].z + n.z];
    }, { round: true, tint: (u, v) => {
      const q = (((u + v * 11) % 1) + 1) % 1;
      return q < 0.42 ? [0.72, 0.03, 0.05] : q > 0.52 && q < 0.6 ? [0.8, 0.12, 0.13] : [0.95, 0.92, 0.88];
    } });
  });
export const caneStuff = () => stuff('#ffffff', 'plastic', {});

// The harness on a reindeer (beasts.js): a girth and a collar of red leather
// with a gold edge, bells all over its back, and its nose, if it is Rudolph.
export function harnessed(m) {
  const rig = m.dogRig;
  // (Its body alone: the straps go round behind its forelegs.)
  const field = new Sculpture(rig.b.a.parts.filter((p) => ['torso', 'chest', 'neck', 'throat'].includes(p.tag)));
  // Round it at z, leaning: { p, n } off its coat.
  const round = (z, y, lean, out, n = 64) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const d = [sin(a), cos(a), -lean * cos(a)];
    const far = [d[0] * 0.5, y + d[1] * 0.6, z + d[2] * 0.6];
    const l = Math.hypot(...d);
    const hit = onto(field, far, d.map((v) => -v / l), 0.8);
    return { p: hit.p.map((v, k) => v + hit.n[k] * out), n: hit.n };
  });
  const flat = (w, th) => [[-w, -th], [0, -th], [w, -th], [w, th], [0, th], [-w, th]].map(([a, b]) => [a, b]);
  const { b } = rig;
  const [zg, yg] = [b.a.zF - 0.36, 0.76];
  const [zc, yc] = [b.a.zF - 0.02, 0.92];
  const strap = geo('life-santa-strap', () => joined([
    [band(round(zg, yg, 0.05, 0.026), flat(0.034, 0.005), { closed: true, across: [0, 0, 1] })],
    [band(round(zc, yc, 0.75, 0.034), flat(0.03, 0.007), { closed: true, across: [0, 0.6, 0.8] })],
  ]));
  const edge = geo('life-santa-edge', () => joined([-1, 1].flatMap((s) => [
    [band(round(zg + s * 0.033, yg, 0.05, 0.029), flat(0.0035, 0.004), { closed: true, across: [0, 0, 1] })],
  ])));
  const bells = geo('life-santa-bells', () => joined(round(zg, yg, 0.05, 0.05, 40).filter((_, i) => i <= 9 || i >= 31).filter((_, i) => i % 2 === 0).map(({ p }) => {
    const ball = new THREE.SphereGeometry(0.026, 18, 14);
    return [ball, new THREE.Matrix4().makeTranslation(...p)];
  })));
  on(rig, 1, strap, stuff('#8a1417', 'leather', {}));
  on(rig, 1, edge, stuff('#dca64a', 'gilt', {}));
  on(rig, 1, bells, stuff('#e2b04c', 'gold', {}));
  return m;
}
