// Snow in hand and on its way (render/life/snow/): the balls that are rolled
// about, each as lumpy as it will be once it is set down
// (shared/snow/strokes.js bulge), handfuls and shovelfuls being carried, and
// snowballs flying.
import * as THREE from '../../../../vendor/three.module.js';
import { bulge } from '../../../shared/snow/strokes.js';

const { hypot, round, sqrt } = Math;

// How many knots a face of the cube has, that a ball is blown up from.
const SIDES = 26;
const shapes = new Map();

// A ball's shape, a block in radius: seed says how it bulges.
export function ballShape(seed) {
  let g = shapes.get(seed);
  if (g) return g;
  const n = SIDES + 1;
  const pos = new Float32Array(6 * n * n * 3);
  const lean = new Int8Array(6 * n * n * 4);
  const idx = [];
  const at = (x, y, z) => {
    const l = hypot(x, y, z);
    const k = bulge(seed, x / l, y / l, z / l);
    return [(x / l) * k, (y / l) * k, (z / l) * k];
  };
  let o = 0;
  for (let f = 0; f < 6; f++) {
    const axis = f >> 1;
    const s = f & 1 ? -1 : 1;
    const from = o;
    // (Its knots as evenly spread as they go over the ball.)
    const spot = (u, v) => {
      const p = [0, 0, 0];
      p[axis] = s;
      p[(axis + 1) % 3] = Math.tan((u * Math.PI) / 4);
      p[(axis + 2) % 3] = Math.tan((v * Math.PI) / 4) * s;
      return at(...p);
    };
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const u = (i / SIDES) * 2 - 1;
        const v = (j / SIDES) * 2 - 1;
        const p = spot(u, v);
        const [a, b, c, d] = [spot(u - 0.02, v), spot(u + 0.02, v), spot(u, v - 0.02), spot(u, v + 0.02)];
        const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const h = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
        const nor = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]];
        const l = sqrt(nor[0] ** 2 + nor[1] ** 2 + nor[2] ** 2) || 1;
        pos.set(p, o * 3);
        lean.set([round((nor[0] / l) * 127), round((nor[1] / l) * 127), round((nor[2] / l) * 127), 34], o * 4);
        o++;
      }
    }
    for (let j = 0; j < SIDES; j++) {
      for (let i = 0; i < SIDES; i++) {
        const a = from + j * n + i;
        idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aLean', new THREE.BufferAttribute(lean, 4, true));
  g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(o * 4).map((_, i) => (i % 4 === 3 ? 0 : 255)), 4, true));
  g.setAttribute('aOpen', new THREE.BufferAttribute(new Uint8Array(o).fill(250), 1, true));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.12);
  if (shapes.size > 40) {
    const [first] = shapes.keys();
    shapes.get(first).dispose();
    shapes.delete(first);
  }
  shapes.set(seed, g);
  return g;
}

// All the balls lying or rolling about.
export class Balls {
  // material: made.js madeMaterial, loose; lift(x, y, z): as SnowView's.
  constructor(snow, material, lift) {
    this.snow = snow;
    this.material = material;
    this.lift = lift;
    this.group = new THREE.Group();
    this.group.name = 'snow balls';
    this.meshes = new Map();
    // Snowballs in the air: { mesh, x, y, z, vx, vy, vz, r }.
    this.flying = [];
  }

  mesh(seed, r) {
    const m = new THREE.Mesh(ballShape(seed), this.material);
    m.castShadow = m.receiveShadow = true;
    m.scale.setScalar(r);
    return m;
  }

  // mine: the ball this page itself is pushing (its id), already where it is.
  update(dt, mine = 0) {
    const { meshes } = this;
    for (const b of this.snow.balls.values()) {
      let m = meshes.get(b.id);
      if (!m || m.userData.seed !== b.seed) {
        if (m) this.group.remove(m);
        m = this.mesh(b.seed, b.r);
        m.userData.seed = b.seed;
        m.position.set(b.x, b.y, b.z);
        m.quaternion.set(...b.q);
        meshes.set(b.id, m);
        this.group.add(m);
      }
      // (One a friend pushes comes a few times a second: it goes there evenly.)
      const k = b.id === mine ? 1 : 1 - Math.exp(-dt * 14);
      tmpV.set(b.x, b.y, b.z);
      if (m.position.distanceToSquared(tmpV) > 9) m.position.copy(tmpV);
      else m.position.lerp(tmpV, k);
      m.quaternion.slerp(tmpQ.set(...b.q), k);
      m.scale.setScalar(m.scale.x + (b.r - m.scale.x) * k);
      m.visible = b.hidden !== true;
    }
    for (const [id, m] of meshes) {
      if (this.snow.balls.has(id)) continue;
      this.group.remove(m);
      meshes.delete(id);
    }
  }

  dispose() {
    for (const m of this.meshes.values()) this.group.remove(m);
    this.meshes.clear();
    this.group.removeFromParent();
  }
}

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
