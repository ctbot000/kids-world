// A marshmallow on a stick for a Real Island (see render/mallow-model.js, the
// toy one's shape and the same handles): a green twig whittled to a point,
// and the marshmallow soft and dusty on it, that swells, browns in patches
// and blisters as it toasts.
import * as THREE from '../../../vendor/three.module.js';
import { mallowColor } from '../../shared/mallow.js';
import { geo, ownOf } from '../toon.js';
import { stuff } from './body.js';
import { sheet } from './forms.js';
import { noise } from '../dog-sculpt.js';
import { tube } from './pelt.js';

const { cos, PI, sin } = Math;

const twig = (LEN) => geo('mallow-twig', () => {
  const at = (t) => [0.006 * sin(t * 7) * (1 - t), -0.03 + t * (LEN + 0.1), 0.005 * sin(t * 5 + 1) * (1 - t)];
  const g = tube(at, 0.0125, 0.0065, 40, 9);
  // Bark as far as the hand and a little on; whittled white from there up.
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / LEN;
    const bark = y < 0.62 + 0.03 * sin(i * 1.7);
    const k = 0.8 + 0.3 * noise(p.getX(i) * 260, y * 30, p.getZ(i) * 260);
    const base = bark ? [0.13, 0.085, 0.045] : [0.62, 0.46, 0.27];
    for (let j = 0; j < 3; j++) c[i * 3 + j] = base[j] * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
});

// The marshmallow, stood on end round the stick: `puff` 0 to 1 as it is
// toasted; lumps all over it.
const pillow = () => geo('mallow-pillow', () => sheet(40, 26, (u, v) => {
  const a = u * PI * 2;
  const h = (v - 0.5) * 2;
  const r = 0.048 * (1 - Math.abs(h) ** 5) ** 0.36;
  const k = 1 + 0.035 * noise(cos(a) * 3 + 5, h * 2.2, sin(a) * 3) + 0.03 * (1 - h * h);
  return [cos(a) * r * k, h * 0.0475 * (1 - 0.12 * (1 - r / 0.048) ** 2), -sin(a) * r * k];
}, { round: true, tint: (u, v) => {
  const a = u * PI * 2;
  const n = 0.5 + 0.5 * noise(cos(a) * 4 + 9, v * 7, sin(a) * 4);
  return [1, 1 - 0.05 * n, 1 - 0.1 * n];
} }));

export function realMallow(LEN, brown = 0) {
  const g = new THREE.Group();
  g.name = 'marshmallow';
  const mallow = ownOf(stuff('#ffffff', 'foam'));
  const stick = new THREE.Mesh(twig(LEN), stuff('#ffffff', 'wood'));
  const soft = new THREE.Mesh(pillow(), mallow);
  soft.position.y = LEN;
  stick.castShadow = soft.castShadow = true;
  g.add(stick, soft);
  g.userData.setBrown = (b) => {
    mallow.color.set(mallowColor(b));
    const puff = Math.min(1, b);
    soft.scale.set(1 + 0.14 * puff, 1 - 0.05 * puff, 1 + 0.12 * puff);
    soft.position.y = LEN - 0.006 * puff;
  };
  g.userData.setBrown(brown);
  return g;
}
