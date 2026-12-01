// The Lost Kingdom's plants (render/vista/), in three.js's shading language:
// its trees (where the blocks have a real tree's foot, blocks.js
// WILD_TREES, each drawn as the island's own kind of tree, themes.js), the
// grass on its meadows round you, and its ferns, bushes, reeds and flowers.
// Every tree is one of a few shapes of its kind, instanced (one draw for all
// of a shape's bark, one for its leaves), leaning and swaying in the wind;
// leaves are cards of the leaf atlas (textures.js), lit as the crown they
// make, glowing a little where the sun shines through them.
import * as THREE from '../../../vendor/three.webgpu.js';
import { attribute, cameraPosition, cos, dot, float, Fn, instanceIndex, max, mix, normalWorld, positionLocal, positionWorld, pow, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vertexColor } from '../../../vendor/three.tsl.js';
import * as B from '../../shared/blocks.js';
import { Rng } from '../../shared/rng.js';
import { CARDS } from './textures.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Where a card's picture is in the atlas (4 across, 2 down; v up).
function cardUV(cell, u, v) {
  const cx = cell % 4;
  const cy = Math.floor(cell / 4);
  return [(cx + 0.02 + u * 0.96) * 0.25, 1 - (cy + 1) * 0.5 + (0.02 + v * 0.96) * 0.5];
}

// Geometry in the making: positions, normals, uvs, shade (in the colour).
class Shape {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }

  vertex(p, n, u, v, shade = 1) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.col.push(shade, shade, shade);
    return this.pos.length / 3 - 1;
  }

  // A limb along points, radius radii[i] at each, sides round.
  tube(points, radii, sides = 7, shade = 1) {
    const first = norm(sub(points[1], points[0]));
    let a = norm(cross(first, Math.abs(first[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    let v = 0;
    const rings = [];
    for (let i = 0; i < points.length; i++) {
      const dir = norm(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]));
      const d = a[0] * dir[0] + a[1] * dir[1] + a[2] * dir[2];
      a = norm([a[0] - dir[0] * d, a[1] - dir[1] * d, a[2] - dir[2] * d]);
      const b = cross(dir, a);
      if (i) v += len(sub(points[i], points[i - 1])) / 1.6;
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const t = (s / sides) * Math.PI * 2;
        const n = [a[0] * Math.cos(t) + b[0] * Math.sin(t), a[1] * Math.cos(t) + b[1] * Math.sin(t), a[2] * Math.cos(t) + b[2] * Math.sin(t)];
        ring.push(this.vertex(add(points[i], n, radii[i]), n, (s / sides) * Math.max(1, Math.round(radii[0] * 4)), v, shade));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let s = 0; s < sides; s++) {
        const p = rings[i][s];
        const q = rings[i][s + 1];
        const r = rings[i + 1][s];
        const t = rings[i + 1][s + 1];
        this.idx.push(p, q, r, q, t, r);
      }
    }
  }

  // A card of the atlas at p, w by h, facing n, turned by roll about it;
  // normal: what it is lit as facing; bottom: p is its middle bottom;
  // bend: how far it curls over towards n as it goes (a frond, a blade).
  card(cell, p, n, w, h, roll, normal, shade = 1, bottom = false, bend = 0) {
    n = norm(n);
    const helper = Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
    let u = norm(cross(helper, n));
    let v = cross(n, u);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    [u, v] = [add(u.map((x) => x * cr), v, sr), add(v.map((x) => x * cr), u, -sr)];
    const o = bottom ? p : add(p, v, -h / 2);
    const rows = bend ? 4 : 1;
    const base = this.pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const up = add(add(o, v, h * t), n, bend * t * t * h);
      for (const sx of [0, 1]) {
        const [cu, cv] = cardUV(cell, sx, t);
        this.vertex(add(up, u, w * (sx - 0.5)), normal ?? n, cu, cv, shade);
      }
    }
    for (let r = 0; r < rows; r++) {
      const a = base + r * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function limb(rng, from, dir, l, { steps = 4, droop = 0, wander = 0.15 } = {}) {
  const pts = [from];
  let d = norm(dir);
  let p = from;
  for (let i = 1; i <= steps; i++) {
    d = norm([d[0] + rng.range(-wander, wander), d[1] - droop + rng.range(-wander, wander) * 0.5, d[2] + rng.range(-wander, wander)]);
    p = add(p, d, l / steps);
    pts.push(p);
  }
  return pts;
}
const taper = (n, r0, r1) => Array.from({ length: n }, (_, i) => r0 + (r1 - r0) * (i / (n - 1)));

// Leaf cards round a crown: on its skin and some inside, lit as facing out
// from its middle, darker the deeper in they are.
function crown(shape, rng, cell, centre, radii, count, size, { droop = 0, flat = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const y = rng.range(-0.7, 1);
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * Math.pow(rng.next(), 0.35);
    const p = [centre[0] + Math.cos(a) * r * radii[0], centre[1] + y * radii[1], centre[2] + Math.sin(a) * r * radii[2]];
    const rel = [(p[0] - centre[0]) / radii[0], (p[1] - centre[1]) / radii[1], (p[2] - centre[2]) / radii[2]];
    const out = norm(rel);
    const depth = Math.min(1, len(rel));
    const facing = norm(add([out[0], out[1] * (1 - flat) + flat, out[2]], [rng.range(-0.7, 0.7), rng.range(-0.4, 0.8), rng.range(-0.7, 0.7)]));
    const s = size * rng.range(0.8, 1.25);
    const shade = 0.42 + 0.58 * depth * (0.7 + 0.3 * Math.max(0, out[1]));
    shape.card(cell, p, facing, s, s, rng.range(0, Math.PI * 2), norm(add(out, [0, 0.35, 0])), shade, false, droop);
  }
}

// Each kind of tree: (rng) → { bark: Shape, leaves: Shape }.
const GROW = {
  // A jungle giant: a straight trunk flaring into buttresses at its foot,
  // limbs spreading up top under a wide flat crown in layers.
  canopy(rng) {
    const bark = new Shape();
    const leaves = new Shape();
    const h = rng.range(7, 9.5);
    const lean = [rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25)];
    const trunk = limb(rng, [0, -0.3, 0], [lean[0] * 0.2, 1, lean[2] * 0.2], h, { steps: 6, wander: 0.05 });
    bark.tube(trunk, taper(trunk.length, 0.42, 0.22), 9);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      bark.tube([[Math.cos(a) * 0.2, 1.4, Math.sin(a) * 0.2], [Math.cos(a) * 0.7, 0.5, Math.sin(a) * 0.7], [Math.cos(a) * 1.1, -0.2, Math.sin(a) * 1.1]], [0.16, 0.13, 0.07], 5, 0.9);
    }
    const top = trunk.at(-1);
    const n = rng.int(3, 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const l = limb(rng, add(top, [0, -0.8, 0]), [Math.cos(a), 0.8, Math.sin(a)], rng.range(2.2, 3.2), { steps: 3, wander: 0.2 });
      bark.tube(l, taper(l.length, 0.18, 0.06), 6);
      crown(leaves, rng, CARDS.broad, add(l.at(-1), [0, 0.4, 0]), [2.3, 1.1, 2.3], 34, 1.9, { flat: 0.4 });
    }
    crown(leaves, rng, CARDS.broad, add(top, [0, 0.8, 0]), [2.6, 1.2, 2.6], 30, 2.0, { flat: 0.4 });
    return { bark, leaves };
  },
  // A tall emergent tree: high over the rest, its crown an umbrella.
  emergent(rng) {
    const bark = new Shape();
    const leaves = new Shape();
    const h = rng.range(11, 14);
    const trunk = limb(rng, [0, -0.3, 0], [0, 1, 0], h, { steps: 7, wander: 0.05 });
    bark.tube(trunk, taper(trunk.length, 0.36, 0.18), 9, 1.05);
    const top = trunk.at(-1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const l = limb(rng, add(top, [0, -1.2, 0]), [Math.cos(a), 0.45, Math.sin(a)], rng.range(2.4, 3.2), { steps: 3, wander: 0.12 });
      bark.tube(l, taper(l.length, 0.14, 0.05), 5);
      crown(leaves, rng, CARDS.broad, l.at(-1), [2.0, 0.8, 2.0], 26, 1.7, { flat: 0.55 });
    }
    return { bark, leaves };
  },
  // A palm: a slender curving trunk in rings, its fronds arching down.
  palm(rng) {
    const bark = new Shape();
    const leaves = new Shape();
    const h = rng.range(6, 8.5);
    const bendDir = rng.range(0, Math.PI * 2);
    const bendBy = rng.range(0.4, 1.2);
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([Math.cos(bendDir) * bendBy * t * t, -0.3 + h * t, Math.sin(bendDir) * bendBy * t * t]);
    }
    bark.tube(pts, taper(pts.length, 0.24, 0.15), 8, 1);
    const top = pts.at(-1);
    const n = rng.int(11, 14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.15, 0.15);
      const dir = norm([Math.cos(a), rng.range(-0.1, 0.5), Math.sin(a)]);
      // Each frond flat along its way out, curling down.
      frond(leaves, top, dir, rng.range(3.2, 4.2), rng.range(1.1, 1.5), rng.range(0.6, 1.1));
    }
    // Coconuts under the fronds.
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, Math.PI * 2);
      const c = add(top, [Math.cos(a) * 0.25, -0.25, Math.sin(a) * 0.25]);
      bark.tube([add(c, [0, -0.15, 0]), c, add(c, [0, 0.15, 0])], [0.05, 0.17, 0.05], 6, 0.6);
    }
    return { bark, leaves };
  },
  // A fir: a cone of drooping branches all the way up, snow on its tiers in the peaks.
  fir(rng) {
    const bark = new Shape();
    const leaves = new Shape();
    const h = rng.range(6.5, 9.5);
    const trunk = limb(rng, [0, -0.3, 0], [0, 1, 0], h, { steps: 5, wander: 0.02 });
    bark.tube(trunk, taper(trunk.length, 0.26, 0.04), 7);
    const tiers = rng.int(9, 12);
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers;
      const y = 1.2 + f * (h - 1.0);
      const r = (1 - f) * rng.range(2.1, 2.6) + 0.3;
      const n = Math.max(5, Math.round(12 * (1 - f) + 4));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3) + t;
        const dir = norm([Math.cos(a), -0.35, Math.sin(a)]);
        const p = [Math.cos(a) * 0.1, y, Math.sin(a) * 0.1];
        leaves.card(CARDS.fir, p, add(dir, [0, 1.4, 0]), r * 0.62, r * 1.05, a + Math.PI / 2, norm([dir[0], 0.6, dir[2]]), 0.45 + 0.45 * (1 - f * 0.4), true, 0);
      }
    }
    return { bark, leaves };
  },
  // A pine: a tall bare trunk, its needles in clumps up top.
  pine(rng) {
    const bark = new Shape();
    const leaves = new Shape();
    const h = rng.range(8, 10.5);
    const trunk = limb(rng, [0, -0.3, 0], [rng.range(-0.1, 0.1), 1, rng.range(-0.1, 0.1)], h, { steps: 6, wander: 0.07 });
    bark.tube(trunk, taper(trunk.length, 0.3, 0.08), 8, 0.95);
    const n = rng.int(5, 7);
    for (let i = 0; i < n; i++) {
      const at = trunk[Math.min(trunk.length - 1, 3 + Math.floor(rng.range(0, 3.2)))];
      const a = rng.range(0, Math.PI * 2);
      const l = limb(rng, at, [Math.cos(a), 0.35, Math.sin(a)], rng.range(1.2, 2.2), { steps: 3, wander: 0.15 });
      bark.tube(l, taper(l.length, 0.09, 0.03), 5);
      crown(leaves, rng, CARDS.needles, l.at(-1), [1.3, 0.7, 1.3], 16, 1.3, { flat: 0.35 });
    }
    crown(leaves, rng, CARDS.needles, add(trunk.at(-1), [0, 0.2, 0]), [1.4, 0.9, 1.4], 18, 1.4, { flat: 0.3 });
    return { bark, leaves };
  },
  // A dead tree: grey bare limbs.
  snag(rng) {
    const bark = new Shape();
    const h = rng.range(4.5, 6.5);
    const trunk = limb(rng, [0, -0.3, 0], [rng.range(-0.15, 0.15), 1, rng.range(-0.15, 0.15)], h, { steps: 5, wander: 0.12 });
    bark.tube(trunk, taper(trunk.length, 0.3, 0.06), 7, 0.8);
    for (let i = 0; i < rng.int(4, 6); i++) {
      const at = trunk[rng.int(2, trunk.length - 2)];
      const a = rng.range(0, Math.PI * 2);
      const l = limb(rng, at, [Math.cos(a), rng.range(0.2, 0.9), Math.sin(a)], rng.range(1.2, 2.4), { steps: 3, wander: 0.25 });
      bark.tube(l, taper(l.length, 0.1, 0.02), 5, 0.8);
    }
    return { bark, leaves: null };
  },
};

// A palm frond: a strip of the frond picture from `at` out along dir,
// curving down, flat across, length l, wide w, drooping by droop.
function frond(shape, at, dir, l, w, droop) {
  const rows = 6;
  const base = shape.pos.length / 3;
  const across = norm(cross(dir, [0, 1, 0]));
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const p = add(add(at, dir, l * t), [0, 1, 0], -droop * t * t * l * 0.6 + 0.3 * t * (1 - t));
    for (const sx of [0, 1]) {
      const [cu, cv] = cardUV(CARDS.frond, sx, t);
      shape.vertex(add(p, across, w * (sx - 0.5)), norm([dir[0] * 0.3, 1, dir[2] * 0.3]), cu, cv, 0.75 + 0.25 * t);
    }
  }
  for (let r = 0; r < rows; r++) {
    const a = base + r * 2;
    shape.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}

// How the island's trees are lit and move: the wind, the sun through the
// leaves, and the frost on them (the peaks').
export function plantUniforms() {
  return {
    gust: uniform(0.6),
    sunDir: uniform(new THREE.Vector3(0, 1, 0)),
    sunColor: uniform(new THREE.Color(1, 1, 1)),
    frost: uniform(0),
    reach: uniform(30),
  };
}

// Swaying in the wind: more the higher up (h: how high from the foot, in
// blocks), each tree in its own time.
function sway(u, h, flutter = 0) {
  const phase = float(instanceIndex).mul(1.618);
  const t = time.mul(1.1).add(phase);
  const k = pow(max(h, 0).div(8), 2).mul(u.gust);
  const dx = sin(t).mul(0.12).add(sin(t.mul(2.3)).mul(0.04)).mul(k);
  const dz = cos(t.mul(0.8)).mul(0.08).mul(k);
  const f = sin(time.mul(7).add(positionLocal.x.mul(3)).add(positionLocal.z.mul(2)).add(phase)).mul(flutter).mul(u.gust);
  return vec3(dx.add(f.mul(0.04)), f.mul(0.03), dz.add(f.mul(0.04)));
}

function barkMaterial(bark, u, tint) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  m.positionNode = positionLocal.add(sway(u, positionLocal.y));
  m.colorNode = texture(bark.map, uv()).rgb.mul(vertexColor().rgb).mul(vec3(...tint));
  m.normalMap = bark.normalMap;
  return m;
}

function leafMaterial(atlas, u, colour) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.75, metalness: 0, alphaTest: 0.5 });
  m.positionNode = positionLocal.add(sway(u, positionLocal.y, 1));
  const t = texture(atlas, uv());
  const leaf = t.rgb.mul(vertexColor().rgb).mul(attribute('instanceTint', 'vec3')).mul(colour);
  // Frost on what faces up, in the peaks.
  const frosted = mix(leaf, vec3(0.8, 0.86, 0.95), smoothstep(0.55, 0.95, normalWorld.y).mul(t.r).mul(u.frost).mul(0.45));
  m.colorNode = frosted;
  m.opacityNode = t.a;
  // The sun shining through the leaves towards you.
  const toEye = positionWorld.sub(cameraPosition).normalize();
  const through = pow(max(dot(toEye, u.sunDir), 0), 4).mul(0.55);
  m.emissiveNode = leaf.mul(u.sunColor).mul(through).mul(0.5);
  return m;
}

// The island's trees: feet [x, y, z] of its WILD_TREES; ground for where
// the skin is under each.
export class VistaTrees {
  constructor(world, ground, feet, look, textures, u) {
    this.group = new THREE.Group();
    this.group.name = 'vista trees';
    this.geos = [];
    this.mats = [];
    const VARIANTS = 3;
    // Every foot, as which kind of tree it is drawn.
    const bySpecies = new Map();
    for (const [x, y, z] of feet) {
      const model = B.BLOCKS[world.get(x, y, z)]?.model ?? 'oak';
      const kind = look.trees[model] ?? 'canopy';
      // (In the jungle, every so often a giant over the rest.)
      const h = ((x * 73856093) ^ (z * 19349663)) >>> 0;
      const species = kind === 'canopy' && h % 7 === 0 ? 'emergent' : kind;
      if (!bySpecies.has(species)) bySpecies.set(species, []);
      bySpecies.get(species).push([x, y, z, h]);
    }
    const leafColours = look.leaf.map((c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
    const tint = look.trees.oak === 'snag' ? [0.55, 0.5, 0.48] : [0.95, 0.88, 0.8];
    for (const [species, list] of bySpecies) {
      for (let v = 0; v < VARIANTS; v++) {
        const mine = list.filter((f) => f[3] % VARIANTS === v);
        if (!mine.length) continue;
        const rng = new Rng(9901 + v * 31 + species.length * 7);
        const { bark, leaves } = GROW[species](rng);
        const barkGeo = bark.geometry();
        const barkMat = barkMaterial(textures.bark, u, species === 'snag' ? [0.75, 0.72, 0.7] : tint);
        const trunks = new THREE.InstancedMesh(barkGeo, barkMat, mine.length);
        trunks.castShadow = trunks.receiveShadow = true;
        this.geos.push(barkGeo);
        this.mats.push(barkMat);
        let crowns = null;
        if (leaves) {
          const leafGeo = leaves.geometry();
          const leafMat = leafMaterial(textures.leaves, u, leafColours[v % leafColours.length]);
          crowns = new THREE.InstancedMesh(leafGeo, leafMat, mine.length);
          crowns.castShadow = crowns.receiveShadow = true;
          const tints = new Float32Array(mine.length * 3);
          crowns.geometry.setAttribute('instanceTint', new THREE.InstancedBufferAttribute(tints, 3));
          this.geos.push(leafGeo);
          this.mats.push(leafMat);
        }
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const s = new THREE.Vector3();
        const p = new THREE.Vector3();
        mine.forEach(([x, y, z, h], i) => {
          const fy = ground.surfaceIn(x, z, x + 0.5, z + 0.5) ?? y + 1;
          p.set(x + 0.5, fy, z + 0.5);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((h % 360) * Math.PI) / 180);
          const k = 0.85 + ((h >>> 9) % 100) / 300;
          s.set(k, k * (0.92 + ((h >>> 5) % 17) / 100), k);
          m.compose(p, q, s);
          trunks.setMatrixAt(i, m);
          if (crowns) {
            crowns.setMatrixAt(i, m);
            const tone = 0.82 + ((h >>> 13) % 40) / 100;
            const warm = ((h >>> 17) % 30) / 300;
            crowns.geometry.getAttribute('instanceTint').setXYZ(i, tone + warm, tone, tone - warm);
          }
        });
        trunks.computeBoundingSphere();
        this.group.add(trunks);
        if (crowns) {
          crowns.computeBoundingSphere();
          this.group.add(crowns);
        }
      }
    }
  }

  dispose() {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

// ---------------------------------------------------------------- grass

// A clump of blades: thin curved strips, dark at the foot and light at the tip.
function clumpGeometry(rng, count) {
  const pos = [];
  const nrm = [];
  const col = [];
  const idx = [];
  for (let b = 0; b < count; b++) {
    const a = rng.range(0, Math.PI * 2);
    const lean = rng.range(0.15, 0.6);
    const h = rng.range(0.22, 0.55);
    const w = rng.range(0.02, 0.034);
    const ox = rng.range(-0.14, 0.14);
    const oz = rng.range(-0.14, 0.14);
    const dir = [Math.cos(a), Math.sin(a)];
    const side = [-dir[1], dir[0]];
    const tone = rng.range(0.8, 1.2);
    const base = pos.length / 3;
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = h * t;
      const out = lean * h * t * t;
      const ww = w * (1 - t * 0.9);
      for (const sx of [-1, 1]) {
        pos.push(ox + dir[0] * out + side[0] * ww * sx, y, oz + dir[1] * out + side[1] * ww * sx);
        nrm.push(dir[0] * 0.3, 1, dir[1] * 0.3);
        const k = (0.3 + 0.7 * t) * tone;
        col.push(k, k, k);
      }
    }
    for (let s = 0; s < segs; s++) {
      const q = base + s * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

const GRASS_CHUNK = 16;
function hash(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The grass on the meadows round you, in squares of the island: those near
// enough drawn, thinning and shrinking towards the edge of where it grows.
export class VistaGrass {
  constructor(world, ground, look, u, { density = 6, reach = 30 } = {}) {
    this.reach = reach;
    this.group = new THREE.Group();
    this.group.name = 'vista grass';
    this.geometry = clumpGeometry(new Rng(5), 11);
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
    this.cam = uniform(new THREE.Vector3());
    const offset = attribute('offset', 'vec4');
    const tone = attribute('look', 'vec4');
    const place = Fn(() => {
      const c = cos(offset.w);
      const s = sin(offset.w);
      const p = positionLocal.toVar();
      p.xz.assign(vec2(p.x.mul(c).sub(p.z.mul(s)), p.x.mul(s).add(p.z.mul(c))));
      const d = offset.xz.sub(this.cam.xz).length();
      const fade = float(1).sub(smoothstep(u.reach.mul(0.65), u.reach, d));
      p.mulAssign(vec3(1, tone.x.mul(fade), 1).mul(mix(0.55, 1, fade)));
      const t = time.mul(1.6).add(offset.x.mul(0.3)).add(offset.z.mul(0.2));
      const k = p.y.mul(p.y).mul(u.gust).mul(1.4);
      p.x.addAssign(sin(t).mul(k).add(sin(t.mul(2.7)).mul(k).mul(0.3)));
      p.z.addAssign(cos(t.mul(0.9)).mul(k).mul(0.6));
      return p.add(offset.xyz);
    });
    m.positionNode = place();
    const base = new THREE.Color().setRGB(...look.grass, THREE.SRGBColorSpace).multiplyScalar(1.6);
    m.colorNode = vertexColor().rgb.mul(tone.yzw).mul(vec3(base.r, base.g, base.b));
    const toEye = positionWorld.sub(cameraPosition).normalize();
    m.emissiveNode = vertexColor().rgb.mul(vec3(base.r, base.g, base.b)).mul(u.sunColor).mul(pow(max(dot(toEye, u.sunDir), 0), 4).mul(0.35));
    this.material = m;
    this.chunks = [];
    this.build(world, ground, look, density);
  }

  build(world, ground, look, density) {
    const { W, D } = world;
    const cols = ground.cols;
    const per = density * (look.grassDensity ?? 1);
    for (let cx = 0; cx < W; cx += GRASS_CHUNK) {
      for (let cz = 0; cz < D; cz += GRASS_CHUNK) {
        const off = [];
        const tones = [];
        for (let x = cx; x < Math.min(W, cx + GRASS_CHUNK); x++) {
          for (let z = cz; z < Math.min(D, cz + GRASS_CHUNK); z++) {
            const k = x * D + z;
            const kind = cols.kind[k];
            const wood = ground.wood[k];
            const n = kind === 0 ? per * Math.max(0.3, 1 - wood * 0.6) : kind === 1 ? per * 0.35 : kind === 3 ? per * 0.05 : 0;
            if (n <= 0 || cols.water[k]) continue;
            const top = cols.height[k];
            const above = world.get(x, top, z);
            if (B.SOLID[above] || B.KIND[above] === B.K_TREE) continue;
            const count = Math.floor(n) + (hash(x, z, 3) < n % 1 ? 1 : 0);
            for (let i = 0; i < count; i++) {
              const px = x + hash(x * 7 + i, z, 21);
              const pz = z + hash(x, z * 7 + i, 23);
              const s = ground.surfaceIn(x, z, px, pz);
              if (s === null || Math.abs(s - top) > 0.9) continue;
              off.push(px, s - 0.02, pz, hash(x + i, z, 25) * Math.PI * 2);
              const r = hash(x, z + i, 27);
              const tall = 0.7 + hash(x + i, z + i, 29) * 0.75;
              const straw = hash(x * 3 + i, z * 5, 31) < 0.15 ? 1 : 0;
              tones.push(tall, straw ? 1.5 : 0.85 + r * 0.25, straw ? 1.2 : 0.95 + r * 0.12, straw ? 0.55 : 0.75 + r * 0.25);
            }
          }
        }
        if (!off.length) continue;
        const g = new THREE.InstancedBufferGeometry();
        g.index = this.geometry.index;
        for (const name of ['position', 'normal', 'color']) g.setAttribute(name, this.geometry.getAttribute(name));
        g.setAttribute('offset', new THREE.InstancedBufferAttribute(new Float32Array(off), 4));
        g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(tones), 4));
        g.instanceCount = off.length / 4;
        const midH = cols.height[Math.min(W - 1, cx + 8) * D + Math.min(D - 1, cz + 8)];
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx + GRASS_CHUNK / 2, midH, cz + GRASS_CHUNK / 2), GRASS_CHUNK * 0.9 + 8);
        const mesh = new THREE.Mesh(g, this.material);
        mesh.receiveShadow = true;
        this.chunks.push({ mesh, x: cx + GRASS_CHUNK / 2, z: cz + GRASS_CHUNK / 2 });
        this.group.add(mesh);
      }
    }
  }

  update(camera, reach) {
    this.cam.value.copy(camera.position);
    for (const c of this.chunks) c.mesh.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < reach + GRASS_CHUNK * 0.75;
  }

  dispose() {
    for (const c of this.chunks) c.mesh.geometry.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ---------------------------------------------------------------- small plants

// What each small plant block is drawn as: a card of the atlas, how many
// round its middle, how big, how it stands; and its colour.
const SMALL = {
  fern: { cell: CARDS.fern, count: 7, w: 0.55, h: 1.0, tilt: 0.75, colour: [0.2, 0.42, 0.12] },
  bush: { cell: CARDS.round, count: 9, w: 1.1, h: 1.1, tilt: 0.3, colour: [0.18, 0.34, 0.1], round: true },
  reeds: { cell: CARDS.blades, count: 5, w: 0.8, h: 1.6, tilt: 0.1, colour: [0.42, 0.5, 0.22] },
  blades: { cell: CARDS.blades, count: 4, w: 0.8, h: 0.9, tilt: 0.25, colour: [0.32, 0.48, 0.15] },
  flower: { cell: CARDS.petals, count: 3, w: 0.5, h: 0.5, tilt: 1.1, colour: [1, 1, 1], flower: true },
  bramble: { cell: CARDS.round, count: 12, w: 1.2, h: 1.2, tilt: 0.3, colour: [0.12, 0.22, 0.08], round: true },
};

const FLOWERS = [
  [1, 0.95, 0.9],
  [1, 0.82, 0.2],
  [0.75, 0.55, 1],
  [1, 0.45, 0.5],
  [0.55, 0.7, 1],
];

function smallOf(id) {
  if (id === B.FERN) return 'fern';
  if (id === B.BUSH) return 'bush';
  if (id === B.REEDS) return 'reeds';
  if (id === B.TALL_GRASS) return 'blades';
  if (B.KIND[id] === B.K_PLANT) return id === B.MUSHROOM ? null : 'flower';
  return null;
}

// A plant's cards round its middle.
function smallGeometry(kind, rng) {
  const d = SMALL[kind];
  const s = new Shape();
  for (let i = 0; i < d.count; i++) {
    const a = (i / d.count) * Math.PI * 2 + rng.range(-0.3, 0.3);
    if (d.round) {
      const p = [Math.cos(a) * 0.25, rng.range(0.3, 0.75), Math.sin(a) * 0.25];
      s.card(d.cell, p, norm([Math.cos(a), rng.range(0, 1), Math.sin(a)]), d.w, d.h, rng.range(0, 6.28), norm([Math.cos(a), 0.6, Math.sin(a)]), rng.range(0.6, 1));
    } else if (d.flower) {
      s.card(d.cell, [Math.cos(a) * 0.15, rng.range(0.15, 0.35), Math.sin(a) * 0.15], [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], d.w, d.h, rng.range(0, 6.28), [0, 1, 0], 1);
    } else {
      const dir = norm([Math.cos(a) * d.tilt, 1, Math.sin(a) * d.tilt]);
      const facing = norm(cross(dir, [-Math.sin(a), 0, Math.cos(a)]));
      s.card(d.cell, [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], facing, d.w, d.h * rng.range(0.8, 1.2), 0, norm([Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4]), rng.range(0.7, 1), true, d.tilt * 0.4);
    }
  }
  return s.geometry();
}

// The island's ferns, bushes, reeds, flowers and brambles (the gates' too).
export class VistaSmallPlants {
  constructor(world, ground, textures, u) {
    this.world = world;
    this.ground = ground;
    this.textures = textures;
    this.u = u;
    this.group = new THREE.Group();
    this.group.name = 'vista small plants';
    this.geos = new Map();
    this.mats = new Map();
    this.rebuild();
  }

  rebuild() {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      c.geometry.dispose();
      c.dispose();
    }
    const { world, ground } = this;
    const lists = new Map();
    for (let x = 0; x < world.W; x++) {
      for (let z = 0; z < world.D; z++) {
        for (let y = world.H - 2; y > world.sea; y--) {
          const id = world.get(x, y, z);
          if (!id) continue;
          const kind = id === B.BRAMBLE ? 'bramble' : smallOf(id);
          if (!kind) {
            if (B.SOLID[id]) break;
            continue;
          }
          if (!lists.has(kind)) lists.set(kind, []);
          lists.get(kind).push([x, y, z, id]);
        }
      }
    }
    for (const [kind, list] of lists) {
      if (!this.geos.has(kind)) this.geos.set(kind, smallGeometry(kind, new Rng(77 + kind.length)));
      if (!this.mats.has(kind)) this.mats.set(kind, leafMaterial(this.textures.leaves, this.u, new THREE.Color().setRGB(...SMALL[kind].colour, THREE.SRGBColorSpace)));
      const mesh = new THREE.InstancedMesh(this.geos.get(kind), this.mats.get(kind), list.length);
      const tints = new Float32Array(list.length * 3);
      mesh.geometry = this.geos.get(kind).clone();
      mesh.geometry.setAttribute('instanceTint', new THREE.InstancedBufferAttribute(tints, 3));
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const p = new THREE.Vector3();
      const s = new THREE.Vector3();
      list.forEach(([x, y, z, id], i) => {
        const h = hash(x, z, y);
        // A bramble fills its block; the rest stand on the ground.
        const fy = kind === 'bramble' ? y : (ground.surfaceIn(x, z, x + 0.5, z + 0.5) ?? y);
        p.set(x + 0.5, Math.abs(fy - y) < 1.2 ? fy : y, z + 0.5);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h * Math.PI * 2);
        const k = kind === 'bramble' ? 1.05 : 0.8 + h * 0.5;
        s.set(k, k, k);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
        const c = kind === 'flower' ? FLOWERS[id % FLOWERS.length] : [0.85 + h * 0.3, 0.9 + h * 0.15, 0.85];
        mesh.geometry.getAttribute('instanceTint').setXYZ(i, c[0], c[1], c[2]);
      });
      mesh.castShadow = kind === 'bush' || kind === 'bramble';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
  }

  dispose() {
    for (const c of this.group.children) c.geometry.dispose();
    for (const g of this.geos.values()) g.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}

