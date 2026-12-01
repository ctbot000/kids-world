// What is built or lies about on an island of the Lost Kingdom (render/vista/),
// drawn over its blocks: the kingdom's old dressed stone (BRICK_WALL), each
// block a stone of its own with worn edges, mossy on top in the jungle and
// frosted in the peaks, a column a block across drawn round, in drums;
// boulders as real rocks, logs as logs, camp posts as poles, hay as straw,
// lamps as braziers with fire in them, glow crystals glowing. Everything of
// a kind is one instanced mesh for the whole island, made again whenever
// blocks change (a gate opened).
import * as THREE from '../../../vendor/three.webgpu.js';
import { RoundedBoxGeometry } from '../../../vendor/three-addons/geometries/RoundedBoxGeometry.js';
import { abs, attribute, float, Fn, fract, min, mix, mx_noise_float, normalWorld, positionWorld, pow, sin, smoothstep, texture, time, uv, vec2, vec3 } from '../../../vendor/three.tsl.js';
import * as B from '../../shared/blocks.js';

const hash = (x, y, z) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// The kinds drawn, and which blocks are each.
function kindOf(id) {
  if (id === B.BRICK_WALL || id === B.STONE || id === B.MASS) return 'stone';
  if (id === B.BASALT) return 'dark';
  if (id === B.BOULDER) return 'rock';
  if (id === B.LOGS) return 'log';
  if (id === B.WOOD) return 'post';
  if (id === B.PLANKS || id === B.FENCE) return 'plank';
  if (id === B.HAY) return 'hay';
  if (id === B.LAMP) return 'lamp';
  if (id === B.CRYSTAL) return 'crystal';
  if (id === B.ICE) return 'ice';
  return null;
}

// A rough rock: a ball pushed in and out by noise, flattened a little.
function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(0.62, 3);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 4.3 + seed * 3);
    const k = 1 + n * 0.22 + (hash(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40) + seed) - 0.5) * 0.06;
    v.multiplyScalar(k);
    v.y *= 0.82;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// A brazier: a stone bowl on a short foot (the fire is drawn on its own).
function brazierGeometry() {
  const pts = [
    [0.0, 0.0],
    [0.22, 0.0],
    [0.16, 0.08],
    [0.12, 0.32],
    [0.34, 0.48],
    [0.4, 0.6],
    [0.32, 0.6],
    [0.2, 0.52],
    [0.0, 0.5],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 14);
}

// The fire in a brazier: three crossed sheets, flickering.
function flameGeometry() {
  const g = new THREE.BufferGeometry();
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const c = Math.cos(a) * 0.3;
    const s = Math.sin(a) * 0.3;
    const v = pos.length / 3;
    pos.push(-c, 0, -s, c, 0, s, c, 0.9, s, -c, 0.9, -s);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

// A cluster of crystals, pointing up and out.
function crystalGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.OctahedronGeometry(0.22, 0);
    g.scale(0.8, 2.4 + (i % 3) * 0.6, 0.8);
    const a = (i / 5) * Math.PI * 2;
    g.rotateZ(i ? 0.35 : 0);
    g.rotateY(a);
    g.translate(Math.cos(a) * (i ? 0.18 : 0), 0.5, Math.sin(a) * (i ? 0.18 : 0));
    parts.push(g.toNonIndexed());
  }
  const pos = [];
  for (const p of parts) pos.push(...p.getAttribute('position').array);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export class VistaBuild {
  constructor(world, ground, look, textures, u) {
    this.world = world;
    this.ground = ground;
    this.look = look;
    this.u = u;
    this.group = new THREE.Group();
    this.group.name = 'vista build';
    const stoneColour = new THREE.Color().setRGB(...look.stone, THREE.SRGBColorSpace);
    const rockColour = new THREE.Color().setRGB(...look.rock, THREE.SRGBColorSpace);
    // The geometry of each kind (columns' drums and capitals, too).
    this.geo = {
      stone: new RoundedBoxGeometry(1, 1, 1, 2, 0.045),
      drum: new THREE.CylinderGeometry(0.38, 0.4, 1, 16, 1),
      capital: new RoundedBoxGeometry(0.98, 0.3, 0.98, 2, 0.05),
      dark: new RoundedBoxGeometry(1, 1, 1, 2, 0.05),
      rock: [rockGeometry(1), rockGeometry(2.3), rockGeometry(3.7)],
      log: new THREE.CylinderGeometry(0.4, 0.4, 1.02, 14, 1),
      post: new THREE.CylinderGeometry(0.17, 0.2, 1.0, 9, 1),
      plank: new RoundedBoxGeometry(1, 0.22, 1, 1, 0.03),
      hay: new RoundedBoxGeometry(0.96, 0.8, 0.96, 2, 0.12),
      lamp: brazierGeometry(),
      flame: flameGeometry(),
      crystal: crystalGeometry(),
      ice: new RoundedBoxGeometry(1, 1, 1, 2, 0.08),
    };
    const stoneTex = textures.stone;
    // Old stone, from all three sides; each block its own shade (instanceTint).
    const stoneMat = (colour, mossy, laid = true) => {
      const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
      const tri = Fn(() => {
        const n = pow(abs(normalWorld), vec3(4));
        const w = n.div(n.x.add(n.y).add(n.z));
        const p = positionWorld.mul(0.5);
        return texture(stoneTex.map, p.zy).r.mul(w.x).add(texture(stoneTex.map, p.xz).r.mul(w.y)).add(texture(stoneTex.map, p.xy).r.mul(w.z));
      });
      const shade = tri();
      const tint = attribute('instanceTint', 'vec3');
      // Mortar between the stones: dark lines round each block's faces (how
      // near the edges of its face this point is, across it).
      const f = fract(positionWorld);
      const edge = min(f, vec3(1).sub(f));
      const n = abs(normalWorld);
      const across = min(min(edge.x.add(n.x), edge.y.add(n.y)), edge.z.add(n.z));
      const mortar = laid ? smoothstep(0.02, 0.07, across) : float(1);
      const base = vec3(colour.r, colour.g, colour.b).mul(tint).mul(shade.mul(0.9).add(0.55)).mul(mix(0.42, 1, mortar));
      const up = smoothstep(0.55, 0.9, normalWorld.y);
      const patch = smoothstep(0.3, 0.75, mx_noise_float(positionWorld.mul(0.6)).mul(0.5).add(0.5));
      const moss = up.mul(patch).mul(float(mossy));
      const frost = up.mul(float(look.frost ?? 0)).mul(0.8);
      m.colorNode = mix(mix(base, vec3(0.16, 0.3, 0.08), moss.mul(0.9)), vec3(0.88, 0.92, 0.98), frost);
      m.roughnessNode = mix(float(0.86), float(0.97), moss);
      return m;
    };
    this.mat = {
      stone: stoneMat(stoneColour, look.moss ?? 0),
      dark: stoneMat(new THREE.Color().setRGB(0.24, 0.21, 0.2, THREE.SRGBColorSpace), 0),
      rock: stoneMat(rockColour, Math.min(1, (look.moss ?? 0) * 1.2), false),
      log: (() => {
        const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
        m.colorNode = texture(textures.bark.map, uv().mul(vec2(2, 1))).rgb.mul(vec3(0.62, 0.48, 0.34));
        m.normalMap = textures.bark.normalMap;
        return m;
      })(),
      plank: (() => {
        const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
        const grain = mx_noise_float(vec3(positionWorld.x.mul(0.6), positionWorld.y.mul(6), positionWorld.z.mul(14))).mul(0.12).add(1);
        m.colorNode = vec3(0.5, 0.36, 0.22).mul(grain);
        return m;
      })(),
      hay: (() => {
        const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
        const straw = mx_noise_float(vec3(positionWorld.x.mul(10), positionWorld.y.mul(2), positionWorld.z.mul(10))).mul(0.2).add(1);
        m.colorNode = vec3(0.78, 0.64, 0.3).mul(straw);
        return m;
      })(),
      crystal: (() => {
        const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.1 });
        m.colorNode = vec3(0.55, 0.35, 0.9);
        m.emissiveNode = vec3(1.6, 0.9, 3.2).mul(sin(time.mul(1.7)).mul(0.25).add(1));
        return m;
      })(),
      ice: (() => {
        const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.08, metalness: 0, clearcoat: 1 });
        m.colorNode = vec3(0.62, 0.8, 0.95);
        return m;
      })(),
      flame: (() => {
        const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
        const f = Fn(() => {
          const p = uv();
          const t = time.mul(2.4).add(float(attribute('instanceTint', 'vec3').x).mul(20));
          const n = mx_noise_float(vec3(p.x.mul(4), p.y.mul(3).sub(t), t.mul(0.3))).mul(0.5).add(0.5);
          const shape = smoothstep(0.5, 0.1, abs(p.x.sub(0.5))).mul(smoothstep(1, 0.15, p.y));
          return shape.mul(n.mul(1.4)).mul(smoothstep(0, 0.12, p.y));
        });
        const k = f();
        m.colorNode = mix(vec3(4, 0.9, 0.1), vec3(6, 3.6, 1.2), k).mul(k);
        m.opacityNode = k;
        m.fog = false;
        return m;
      })(),
    };
    this.mat.lamp = this.mat.dark;
    this.mat.post = this.mat.log;
    this.mat.drum = this.mat.stone;
    this.mat.capital = this.mat.stone;
    this.meshes = [];
    this.build();
  }

  // Everything built, made again.
  build() {
    for (const m of this.meshes) {
      this.group.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.meshes = [];
    const { world, ground } = this;
    const { W, D, H } = world;
    const cols = ground.cols;
    const list = new Map();
    const put = (kind, matrix, tint) => {
      if (!list.has(kind)) list.set(kind, []);
      list.get(kind).push([matrix, tint]);
    };
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const S = new THREE.Vector3();
    const P = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    const at = (x, y, z) => world.get(x, y, z);
    const same = (x, y, z, k) => kindOf(at(x, y, z)) === k;
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const floor = cols.height[x * D + z];
        for (let y = Math.max(1, floor - 1); y < H; y++) {
          const id = at(x, y, z);
          if (!id) continue;
          if (B.TERRAIN[id] && y < floor) continue;
          const kind = kindOf(id);
          if (!kind) continue;
          const h = hash(x, y, z);
          const h2 = hash(x + 7, y * 3, z + 11);
          const tint = [0.72 + h * 0.34 + h2 * 0.06, 0.72 + h * 0.32, 0.72 + h * 0.28 - h2 * 0.04];
          if (kind === 'stone') {
            // Hidden all round (inside a wall): not drawn.
            if (same(x + 1, y, z, 'stone') && same(x - 1, y, z, 'stone') && same(x, y, z + 1, 'stone') && same(x, y, z - 1, 'stone') && same(x, y + 1, z, 'stone') && same(x, y - 1, z, 'stone')) continue;
            // A column a block across standing on its own: round, in drums.
            const alone = (yy) => !kindOf(at(x + 1, yy, z)) && !kindOf(at(x - 1, yy, z)) && !kindOf(at(x, yy, z + 1)) && !kindOf(at(x, yy, z - 1));
            // (Only a column standing on the ground: a battlement on a wall is a block.)
            let foot = y;
            while (foot > floor && same(x, foot - 1, z, 'stone') && alone(foot - 1)) foot--;
            if (alone(y) && foot === floor) {
              Q.setFromAxisAngle(Y, h * 6.28);
              M.compose(P.set(x + 0.5, y + 0.5, z + 0.5), Q, S.set(1, 1, 1));
              put('drum', M.clone(), tint);
              if (!kindOf(at(x, y + 1, z))) {
                M.compose(P.set(x + 0.5, y + 0.92, z + 0.5), Q, S.set(1, 1, 1));
                put('capital', M.clone(), tint);
              }
              continue;
            }
            M.compose(P.set(x + 0.5, y + 0.5, z + 0.5), Q.identity(), S.set(1, 1, 1));
            put('stone', M.clone(), tint);
          } else if (kind === 'rock') {
            Q.setFromEuler(new THREE.Euler(h * 0.6, h * 6.28, (h - 0.5) * 0.5));
            const k = 1.05 + h * 0.3;
            M.compose(P.set(x + 0.5, y + 0.42, z + 0.5), Q, S.set(k, k, k));
            put(`rock${Math.floor(h * 3)}`, M.clone(), tint);
          } else if (kind === 'log') {
            const alongX = same(x + 1, y, z, 'log') || same(x - 1, y, z, 'log');
            Q.setFromEuler(new THREE.Euler(alongX ? 0 : Math.PI / 2, 0, alongX ? Math.PI / 2 : 0));
            M.compose(P.set(x + 0.5, y + 0.45, z + 0.5), Q, S.set(1, 1, 1));
            put('log', M.clone(), tint);
          } else if (kind === 'post') {
            Q.setFromAxisAngle(Y, h * 6.28);
            M.compose(P.set(x + 0.5, y + 0.5, z + 0.5), Q, S.set(1, 1, 1));
            put('post', M.clone(), tint);
          } else if (kind === 'plank') {
            M.compose(P.set(x + 0.5, y + 0.11, z + 0.5), Q.identity(), S.set(1, 1, 1));
            put('plank', M.clone(), tint);
          } else if (kind === 'hay') {
            Q.setFromAxisAngle(Y, (h - 0.5) * 0.3);
            M.compose(P.set(x + 0.5, y + 0.4, z + 0.5), Q, S.set(1, 1, 1));
            put('hay', M.clone(), tint);
          } else if (kind === 'lamp') {
            M.compose(P.set(x + 0.5, y, z + 0.5), Q.identity(), S.set(1, 1, 1));
            put('lamp', M.clone(), tint);
            M.compose(P.set(x + 0.5, y + 0.48, z + 0.5), Q.setFromAxisAngle(Y, h * 6.28), S.set(1, 1, 1));
            put('flame', M.clone(), [h, h, h]);
          } else if (kind === 'crystal') {
            M.compose(P.set(x + 0.5, y, z + 0.5), Q.setFromAxisAngle(Y, h * 6.28), S.set(1.3, 1.3, 1.3));
            put('crystal', M.clone(), tint);
          } else if (kind === 'ice') {
            M.compose(P.set(x + 0.5, y + 0.5, z + 0.5), Q.identity(), S.set(1, 1, 1));
            put('ice', M.clone(), tint);
          } else if (kind === 'dark') {
            M.compose(P.set(x + 0.5, y + 0.5, z + 0.5), Q.identity(), S.set(1, 1, 1));
            put('dark', M.clone(), tint);
          }
        }
      }
    }
    for (const [kind, items] of list) {
      const geo = kind.startsWith('rock') ? this.geo.rock[Number(kind.slice(4))] : this.geo[kind];
      const mat = kind.startsWith('rock') ? this.mat.rock : this.mat[kind];
      const g = geo.clone();
      const tints = new Float32Array(items.length * 3);
      items.forEach(([, t], i) => tints.set(t, i * 3));
      g.setAttribute('instanceTint', new THREE.InstancedBufferAttribute(tints, 3));
      const mesh = new THREE.InstancedMesh(g, mat, items.length);
      items.forEach(([m], i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = kind !== 'flame';
      mesh.receiveShadow = kind !== 'flame';
      if (kind === 'flame') mesh.renderOrder = 3;
      mesh.computeBoundingSphere();
      mesh.name = `vista ${kind}`;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  dispose() {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
    for (const g of Object.values(this.geo)) (Array.isArray(g) ? g : [g]).forEach((x) => x.dispose());
    for (const m of new Set(Object.values(this.mat))) m.dispose();
  }
}

