// Things as a Real Island draws them, on their own, for the pictures in the
// toy box (Renderer.portrait): a block, or a stamp's blocks on a clod of
// turf, stood in a little world with nothing else in it.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { World } from '../../shared/world.js';
import { Ground } from './ground.js';
import { Plots } from './plots.js';
import { treeAlone } from './trees.js';

// High over where the sea would be, or it would be drawn as under water.
const UP = 30;
const EDGE = 3;
// (The map of far shadows, which nothing here is on.)
const nowhere = { add() {}, remove() {} };

// life: the island, whose stuffs it is made of; cells: [x, y, z, block]
// each. { group, box, dispose }, or null for what is not to be seen on its own.
export function standing(life, cells) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const c of cells) {
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], c[i]);
      hi[i] = Math.max(hi[i], c[i]);
    }
  }
  const world = new World({ W: hi[0] - lo[0] + 1 + EDGE * 2, D: hi[2] - lo[2] + 1 + EDGE * 2, H: Math.max(64, UP + hi[1] - lo[1] + 4), theme: 'real' });
  for (const [x, y, z, id] of cells) world.set(x - lo[0] + EDGE, y - lo[1] + UP, z - lo[2] + EDGE, id);
  const group = new THREE.Group();
  const ground = new Ground(world, new Uint8Array(world.W * world.D));
  const centre = { x: world.W / 2, y: UP, z: world.D / 2 };
  const turf = [];
  ground.update(centre, Infinity, (px, pz, g) => {
    if (!g) return;
    turf.push(g);
    if (g.index?.count) group.add(new THREE.Mesh(g, life.land.material));
  });
  const plots = new Plots(world, ground, life.mats, nowhere, life.atlas, 'high');
  // (What grows is made a second time over, finely: hence twice.)
  for (let i = 0; i < 4 && (i === 0 || plots.busy); i++) plots.update(centre, Infinity);
  plots.update(centre, Infinity);
  group.add(plots.group);
  const pool = [];
  for (const [x, y, z, id] of cells) {
    const at = [x - lo[0] + EDGE, y - lo[1] + UP, z - lo[2] + EDGE];
    if (B.isTreeFoot(id)) for (const part of treeAlone(ground, life.mats, [...at, id])) group.add(part);
    else if (id === B.WATER) pool.push(at);
  }
  if (pool.length) group.add(new THREE.Mesh(waterOf(world, pool), (waters ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0, envMapIntensity: 1.3, transparent: true, opacity: 0.93 }))));
  const dispose = () => {
    plots.dispose();
    for (const g of turf) g.dispose();
    ground.cornerTexture.dispose();
    ground.lawnTexture.dispose();
  };
  // What there is of it (a fire's flames are no size of their own).
  const box = new THREE.Box3();
  group.traverseVisible((o) => {
    if (!o.isMesh || o.name === 'fires') return;
    o.geometry.computeBoundingBox();
    box.union(box1.copy(o.geometry.boundingBox).applyMatrix4(o.matrix));
  });
  if (!box.isEmpty()) return { group, box, dispose };
  dispose();
  return null;
}
const box1 = new THREE.Box3();
let waters = null;

// Water in a few cells: its sides, darker the deeper, and its top a little
// below their brim, all in ripples for the light to catch on.
const FINE = 12;
const SHALLOW = new THREE.Color(0x86ccc9);
const DEEP = new THREE.Color(0x0d5a72);
const ripple = (x, z) => Math.sin(x * 9.1 + z * 4.3) * 0.5 + Math.sin(z * 13.7 - x * 6.1 + 1.7) * 0.32 + Math.sin(x * 21.3 + z * 17.9 + 0.6) * 0.18;
function waterOf(world, cells) {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const tone = new THREE.Color();
  const floor = Math.min(...cells.map(([, y]) => y));
  for (const [x, y, z] of cells) {
    const open = (a, b, c) => world.get(x + a, y + b, z + c) === B.AIR;
    const brim = open(0, 1, 0);
    // A face of it: at(u, v) a spot on it, out the way it looks; it leans
    // from side to side as the ripples run over it.
    const face = (at, out, depth) => {
      const v = pos.length / 3;
      for (let i = 0; i <= FINE; i++) {
        for (let j = 0; j <= FINE; j++) {
          const p = at(i / FINE, j / FINE);
          const [a, b] = out[1] ? [p[0], p[2]] : [p[0] + p[2], p[1] * 0.45];
          const lean = out[1] ? 0.2 : 0.07;
          const du = (ripple(a + 0.02, b) - ripple(a - 0.02, b)) * lean;
          const dv = (ripple(a, b + 0.02) - ripple(a, b - 0.02)) * lean;
          const n = out[1] ? [-du, 1, -dv] : [out[0] - du * Math.abs(out[2]), -dv, out[2] - du * Math.abs(out[0])];
          const long = Math.hypot(...n);
          pos.push(...p);
          nor.push(n[0] / long, n[1] / long, n[2] / long);
          const under = depth(p[1]) + ripple(a * 0.7 + 2, b * 0.7) * 0.06;
          tone.copy(SHALLOW).lerp(DEEP, Math.min(1, Math.max(0, under)));
          col.push(tone.r, tone.g, tone.b);
          if (i < FINE && j < FINE) {
            const c = v + i * (FINE + 1) + j;
            idx.push(c, c + 1, c + FINE + 2, c, c + FINE + 2, c + FINE + 1);
          }
        }
      }
    };
    const top = y + (brim ? 0.86 : 1);
    const deep = (at) => 0.28 + (top - at) / (y + 1 - floor);
    const up = (v) => y + (top - y) * v;
    const rim = (p, v) => (v === 1 && brim ? [p[0], top + ripple(p[0], p[2]) * 0.012, p[2]] : p);
    if (brim) face((u, v) => [x + u, top + ripple(x + u, z + v) * 0.012, z + v], [0, 1, 0], () => 0.3);
    if (open(0, 0, 1)) face((u, v) => rim([x + 1 - u, up(v), z + 1], v), [0, 0, 1], deep);
    if (open(0, 0, -1)) face((u, v) => rim([x + u, up(v), z], v), [0, 0, -1], deep);
    if (open(1, 0, 0)) face((u, v) => rim([x + 1, up(v), z + u], v), [1, 0, 0], deep);
    if (open(-1, 0, 0)) face((u, v) => rim([x, up(v), z + 1 - u], v), [-1, 0, 0], deep);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
