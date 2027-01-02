// The hang-glider from the shop, open over whoever hangs from it
// (avatar.js hangUnder): a wide swept sail in bright stripes on a keel, two
// leading edges and a cross-bar, with a mast over it, wires, and the bar under
// it to hold on to.
//
// Laid out round whoever wears it: the origin at their feet, +z ahead.
import * as THREE from '../../vendor/three.module.js';
import { stuff } from './life/body.js';
import { cylinder, geo, mesh, sphere, toon } from './toon.js';

// hang: how high the chest hangs; tip: how far forward the body is tipped to
// lie along; reach: how far forward (so, tipped over, down) the arms go to the
// bar. sail: how high the sail is over the feet; bar: where the bar is.
export const GLIDER = { hang: 0.72, tip: 1.3, reach: 1.25, sail: 1.5, bar: [0.44, 0.52], half: 1.9 };

const STRIPES = ['#ff5a4f', '#ffd23a', '#3fb6ff', '#ff5a4f', '#ffffff'];
// As sailcloth on a Real Island.
const SAILCLOTH = ['#b3342c', '#dba52f', '#2d6f9e', '#b3342c', '#e9e5dc'];

// The sail's nose, and its tips, swept back; and how high it billows.
const NOSE = 0.95;
const TIP = -0.55;
const TAIL = -0.5;

// The sail's top at u (0, the keel, to 1, a tip) and v (0, the leading edge,
// to 1, the trailing one), on the side it is.
function sailAt(u, v, side) {
  const front = NOSE + (TIP - NOSE) * u;
  const back = TAIL + (TIP - 0.16 - TAIL) * u + 0.16 * Math.sin(Math.PI * u);
  const y = 0.12 * u + 0.15 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * Math.sin(Math.PI * Math.min(1, 0.15 + v * 0.85));
  return [side * GLIDER.half * u, y, front + (back - front) * v];
}

// One stripe of one side, from u0 to u1, seen from above and below.
const stripe = (side, u0, u1) =>
  geo(`glider-sail${side}|${u0}|${u1}`, () => {
    const at = [];
    const index = [];
    const [N, M] = [4, 8];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) at.push(...sailAt(u0 + ((u1 - u0) * i) / N, j / M, side));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j;
        const [b, c, d] = [a + 1, a + M + 1, a + M + 2];
        index.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((at.length / 3) * 2).fill(0), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });

const UP = new THREE.Vector3(0, 1, 0);

// A tube from a to b.
function tube(a, b, r, material) {
  const from = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(from);
  const len = along.length();
  const m = mesh(cylinder(r, r, 1, 8), material, 0, 0, 0, 1, len, 1);
  m.position.copy(from).addScaledVector(along, 0.5);
  m.quaternion.setFromUnitVectors(UP, along.divideScalar(len));
  return m;
}

// real: as the real thing, of sailcloth and aluminium (a Real Island).
export function gliderModel(real = false) {
  const g = new THREE.Group();
  const top = new THREE.Group();
  top.position.y = GLIDER.sail;
  // Nose down a little, to show its stripes from behind.
  top.rotation.x = 0.14;
  g.add(top);
  const metal = real ? stuff('#b9bec5', 'steel', { painted: false }) : toon('#dfe5ec');
  const dark = real ? stuff('#1f2226', 'plastic', { painted: false }) : toon('#3b4250');
  const cloth = (i) => (real ? stuff(SAILCLOTH[i], 'cloth', { painted: false, side: THREE.DoubleSide }) : toon(STRIPES[i], { side: THREE.DoubleSide }));
  for (const side of [-1, 1]) {
    STRIPES.forEach((_, i) => top.add(mesh(stripe(side, i / STRIPES.length, (i + 1) / STRIPES.length), cloth(i))));
    top.add(tube(sailAt(0, 0, side), sailAt(1, 0, side), 0.022, metal));
    top.add(tube([0, -0.02, 0.2], [side * GLIDER.half * 0.5, 0.03, sailAt(0.5, 0, side)[2]], 0.016, metal));
    // Wires from the top of the mast.
    top.add(tube([0, 0.42, 0.2], sailAt(0.62, 0.05, side), 0.005, dark));
  }
  top.add(tube([0, 0, NOSE], [0, 0, TAIL - 0.12], 0.022, metal), tube([0, 0, 0.2], [0, 0.42, 0.2], 0.014, metal));
  top.add(mesh(sphere(0.045, 12, 8), real ? dark : toon('#ff5a4f'), 0, 0, NOSE));
  // Down to the bar, a side each, and the bar between them.
  const [y, z] = GLIDER.bar;
  for (const side of [-1, 1]) g.add(tube([side * 0.03, GLIDER.sail, 0.2], [side * 0.42, y, z], 0.016, metal));
  g.add(tube([-0.42, y, z], [0.42, y, z], 0.02, dark));
  // The strap you hang by.
  g.add(tube([0, GLIDER.sail, 0.02], [0, GLIDER.hang + 0.1, 0], 0.012, dark));
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}
