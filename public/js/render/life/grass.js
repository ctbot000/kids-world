// The grass of a Real Island (render/life/): blade by blade near you, thinner
// and broader further off, until the turf's own picture (ground.js) takes
// over. Where it grows, how thick and how tall is what the island's blocks
// say (Ground.lawn): long in a meadow, short where it is mown, sparse under
// the trees, none on a path. It leans with the wind, gusts running over it,
// and away from whoever walks through it.
import * as THREE from '../../../vendor/three.module.js';
import { MEADOW_GLSL } from './ground.js';
import { life, living } from './light.js';

const TILE = 4;
// The blades in layers, each reaching less far and growing between those of
// the one before: how many to a block's square, how far out, how many joints.
const LAYERS = {
  high: [
    { per: 14, reach: 80, joints: 2, wide: 1.05 },
    { per: 40, reach: 34, joints: 2, wide: 1 },
    { per: 150, reach: 12, joints: 3, wide: 0.85 },
  ],
  medium: [
    { per: 11, reach: 52, joints: 2, wide: 1.2 },
    { per: 42, reach: 20, joints: 2, wide: 1.1 },
  ],
  low: [{ per: 11, reach: 26, joints: 1, wide: 1.5 }],
};

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A square of blades, each vertex: where its blade stands and how far up and
// across it is (the shader bends it).
function tuft({ per, joints }, seed) {
  const r = seeded(seed);
  const n = Math.round(per * TILE * TILE);
  const pos = [];
  const blade = [];
  const idx = [];
  // In drifts of a few together, as grass comes up.
  const clumps = Array.from({ length: Math.ceil(n / 9) }, () => [r() * TILE, r() * TILE, r() * 6.28]);
  for (let i = 0; i < n; i++) {
    const [cx, cz, ca] = clumps[i % clumps.length];
    const a = r() * 6.28;
    const d = r() * r() * 0.42;
    const x = (cx + Math.cos(a) * d + TILE) % TILE;
    const z = (cz + Math.sin(a) * d + TILE) % TILE;
    const turn = ca + (r() - 0.5) * 2.6;
    const v = pos.length / 3;
    const own = r();
    for (let j = 0; j <= joints; j++) {
      const t = j / joints;
      for (const side of j === joints ? [0] : [-1, 1]) {
        pos.push(x, t, z);
        blade.push(side, turn, own, r());
        blade[blade.length - 1] = i / n;
      }
    }
    for (let j = 0; j < joints; j++) {
      const b = v + j * 2;
      if (j === joints - 1) idx.push(b, b + 1, b + 2);
      else idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
  }
  return { pos: new Float32Array(pos), blade: new Float32Array(blade), idx };
}

const VERT_PARS = /* glsl */ `
  attribute vec4 aBlade;
  attribute vec2 aTile;
  uniform sampler2D tCorners;
  uniform sampler2D tLawn;
  uniform vec2 uLand;
  uniform vec2 uReach;
  uniform float uWide;
  uniform vec4 uWindy;
  uniform vec4 uFeet[4];
  varying vec3 vBlade;
  ${MEADOW_GLSL}
  float skinAt(vec2 p, out vec2 slope) {
    ivec2 c = ivec2(clamp(floor(p), vec2(0.0), uLand - 1.0));
    vec4 k = texelFetch(tCorners, c.yx, 0);
    vec2 f = p - floor(p);
    slope = vec2(mix(k.y - k.x, k.w - k.z, f.y), mix(k.z - k.x, k.w - k.y, f.x));
    return mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y);
  }
`;

const VERT = /* glsl */ `
  vec2 root = position.xz + aTile;
  float own = aBlade.z;
  float up = position.y;
  vec4 lawn = texture2D(tLawn, root.yx / uLand.yx);
  vec2 slope;
  float foot = skinAt(root, slope);
  vec3 eye = vec3(root.x, foot, root.y) - cameraPosition;
  float away = length(eye);
  float keep = 1.0 - smoothstep(uReach.y * (0.55 + 0.38 * aBlade.w), uReach.y * (0.62 + 0.38 * aBlade.w), away);
  if (lawn.r < 0.12 + own * 0.86 || max(abs(slope.x), abs(slope.y)) > 1.5) keep = 0.0;
  vec4 soft = texture2D(tSoft, root / 23.0);
  float tall = (0.2 + 0.2 * own + 0.18 * smoothstep(0.35, 0.7, soft.r)) * (0.32 + 1.75 * lawn.g) * mix(0.6, 1.0, lawn.r);
  // One in thirty stands up in seed.
  bool seedy = fract(own * 71.7) > 0.966 && lawn.g > 0.3;
  if (seedy) tall *= 1.7;
  tall *= keep;
  float wide = (0.0065 + 0.0065 * fract(own * 13.7)) * uWide * (1.0 + away * 0.1);
  float a = aBlade.y;
  vec2 across = vec2(cos(a), sin(a));
  vec2 lean = vec2(-across.y, across.x) * (0.25 + 0.55 * fract(own * 37.0));
  // The wind: leaning with it, gusts running over the meadow, each blade
  // trembling on its own.
  vec2 gustAt = root / 31.0 - uWindy.xy * uWindy.w * 0.055 * (0.6 + 0.4 * uWindy.z);
  float gust = texture2D(tSoft, gustAt).g * 1.5 - 0.35;
  float quiver = sin(uWindy.w * (3.1 + 2.0 * own) + root.x * 2.3 + root.y * 1.7) * 0.12;
  lean += uWindy.xy * uWindy.z * (max(gust, 0.0) * 1.15 + quiver);
  for (int i = 0; i < 4; i++) {
    vec2 from = root - uFeet[i].xz;
    float d = length(from);
    float near = smoothstep(0.75, 0.15, d) * step(abs(uFeet[i].y - foot), 1.2) * uFeet[i].w;
    lean += from / max(d, 0.05) * near * 1.9;
    tall *= 1.0 - near * 0.35;
  }
  float bow = length(lean);
  vec2 dir = lean / max(bow, 1e-4);
  bow = min(bow, 1.35);
  float reach_ = tall * sin(bow * up * 0.95) * 0.92;
  float rise = tall * up * cos(bow * up * 0.62);
  float w = wide * (seedy ? 0.3 + 0.75 * smoothstep(0.55, 0.8, up) : (1.0 - up * up * 0.55)) * aBlade.x * step(1e-4, tall);
  vec3 transformed = vec3(root.x + across.x * w + dir.x * reach_, foot - 0.03 + rise, root.y + across.y * w + dir.y * reach_);
  vBlade = vec3(up, seedy ? 1.0 : 0.0, own);
`;

const NORMAL = /* glsl */ `
  vec3 objectNormal;
  {
    vec2 r_ = position.xz + aTile;
    vec2 s_;
    skinAt(r_, s_);
    float a_ = aBlade.y;
    vec3 side_ = normalize(vec3(-sin(a_) + cos(a_) * aBlade.x * 0.7, 0.55, cos(a_) + sin(a_) * aBlade.x * 0.7));
    objectNormal = normalize(mix(side_, normalize(vec3(-s_.x, 1.0, -s_.y)), 0.62));
  }
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3(1.0, 0.0, 0.0);
  #endif
`;

export class Grass {
  constructor(world, ground, noise, quality) {
    this.world = world;
    this.ground = ground;
    this.group = new THREE.Group();
    this.group.name = 'grass';
    this.shared = {
      tCorners: { value: ground.cornerTexture },
      tLawn: { value: ground.lawnTexture },
      tSoft: { value: noise.soft },
      uLand: { value: new THREE.Vector2(world.W, world.D) },
      uFeet: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 0)) },
      uWindy: life.uWindy,
    };
    this.layers = [];
    this.setQuality(quality);
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    this.clear();
    this.layers = (LAYERS[quality] ?? LAYERS.low).map((def, i) => {
      const { pos, blade, idx } = tuft(def, 7 + i * 31);
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aBlade', new THREE.BufferAttribute(blade, 4));
      // (Without one three.js shades every face flat.)
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(pos.length).fill(127), 3, true));
      g.setIndex(idx);
      const across = Math.ceil((def.reach * 2) / TILE) + 3;
      const tiles = new THREE.InstancedBufferAttribute(new Float32Array(across * across * 2), 2);
      tiles.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aTile', tiles);
      g.instanceCount = 0;
      const uniforms = { ...this.shared, uReach: { value: new THREE.Vector2(0, def.reach) }, uWide: { value: def.wide } };
      const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
          .replace('#include <beginnormal_vertex>', NORMAL)
          .replace('#include <begin_vertex>', VERT);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vBlade;\n${MEADOW_GLSL}`)
          .replace('#include <map_fragment>', `
            vec3 green = mix(vec3(0.06, 0.092, 0.018), vec3(0.185, 0.25, 0.058), vBlade.x * (0.72 + 0.5 * fract(vBlade.z * 7.3)));
            green = mix(green, vec3(0.27, 0.235, 0.105), step(0.9, fract(vBlade.z * 29.3)) * 0.75 * vBlade.x);
            green = mix(green, vec3(0.36, 0.29, 0.16), vBlade.y * smoothstep(0.55, 0.8, vBlade.x));
            diffuseColor.rgb = green * meadow(vLife.xz) * mix(0.42, 1.0, smoothstep(0.0, 0.55, vBlade.x));`)
          // (A blade is the same from either side.)
          .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
      };
      m.customProgramCacheKey = () => 'life grass';
      living(m, { defines: { LIFE_THIN: 1 } });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      return { def, mesh, tiles };
    });
  }

  // Which squares of it are in sight. feet: those walking about near, each
  // { x, y, z }.
  update(camera, feet = []) {
    const eye = camera.position;
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const { W, D } = this.world;
    const f = this.shared.uFeet.value;
    for (let i = 0; i < 4; i++) {
      const p = feet[i];
      if (p) f[i].set(p.x, p.y, p.z, 1);
      else f[i].w = 0;
    }
    for (const { def, mesh, tiles } of this.layers) {
      let n = 0;
      const r = def.reach;
      for (let x = Math.floor((eye.x - r) / TILE); x <= (eye.x + r) / TILE; x++) {
        for (let z = Math.floor((eye.z - r) / TILE); z <= (eye.z + r) / TILE; z++) {
          if (x < 0 || z < 0 || x * TILE >= W || z * TILE >= D) continue;
          const cx = (x + 0.5) * TILE;
          const cz = (z + 0.5) * TILE;
          const d = Math.hypot(cx - eye.x, cz - eye.z);
          if (d > r + 3 || !this.grows(x, z)) continue;
          sphere.center.set(cx, this.heightAt(x, z), cz);
          sphere.radius = 5.5;
          if (!frustum.intersectsSphere(sphere)) continue;
          tiles.setXY(n++, x * TILE, z * TILE);
        }
      }
      mesh.geometry.instanceCount = n;
      mesh.visible = n > 0;
      tiles.clearUpdateRanges();
      tiles.addUpdateRange(0, n * 2);
      tiles.needsUpdate = true;
    }
  }

  // Whether any grass grows in a square at all, and how high it lies there.
  grows(x, z) {
    return this.map(x, z).any;
  }

  heightAt(x, z) {
    return this.map(x, z).y;
  }

  map(x, z) {
    this.known ??= new Map();
    const k = x * 1000 + z;
    let v = this.known.get(k);
    if (!v) {
      const { W, D } = this.world;
      const { ground } = this;
      let any = false;
      let y = 0;
      let n = 0;
      for (let a = x * TILE; a < Math.min(W, (x + 1) * TILE); a++) {
        for (let b = z * TILE; b < Math.min(D, (z + 1) * TILE); b++) {
          if (ground.lawn[(a * D + b) * 4]) any = true;
          y += ground.top[a * D + b];
          n++;
        }
      }
      v = { any, y: y / (n || 1) };
      this.known.set(k, v);
    }
    return v;
  }

  // The lawn has changed.
  changed() {
    this.known = null;
  }

  clear() {
    for (const { mesh } of this.layers) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.layers = [];
  }

  dispose() {
    this.clear();
    this.group.removeFromParent();
  }
}

const frustum = new THREE.Frustum();
const sphere = new THREE.Sphere();
const m4 = new THREE.Matrix4();
