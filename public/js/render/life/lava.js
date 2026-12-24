// Lava on a Real Island (render/life/): slow and thick, a dark crust broken
// into plates that drift, and the melt shining out between them. Its rim
// sags where nothing holds it in.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { living } from './light.js';

const N = 5;
const FULL = 0.9;
const SAG = 0.44;
const REACH = 0.4;

export function lavaMaterial(noise) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { tCrust: { value: noise.web }, tSoft: { value: noise.soft } });
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tCrust;
      uniform sampler2D tSoft;
      // The crust at a spot of one of its sides: how hot, its cracks, its
      // finer cracks, its grit.
      vec4 lavaAt(vec2 at, float t) {
        vec2 bend = texture(tSoft, at * 0.06 + t * 0.0006).rg - 0.5;
        at += bend * 1.6;
        return vec4(texture(tSoft, at * 0.035 - t * 0.0011).r, texture(tCrust, at * 0.085).r, texture(tCrust, at * 0.29 + 0.3).r, texture(tSoft, at * 0.9).b);
      }`);
  };
  m.customProgramCacheKey = () => 'life lava';
  return living(m, {
    defines: { LIFE_DRY: '' },
    extra: /* glsl */ `
    {
      // (Its top drifts, its sides creep down; one goes over into the other.)
      float t = uLifeTime;
      vec3 way = pow(abs(lifeN), vec3(9.0));
      way /= way.x + way.y + way.z;
      vec4 crust = lavaAt(vLife.xz + t * vec2(0.021, 0.012), t) * way.y + lavaAt(vec2(vLife.z, vLife.y + t * 0.16), t) * way.x + lavaAt(vec2(vLife.x, vLife.y + t * 0.16), t) * way.z;
      float heat = crust.x;
      float web = crust.y;
      float fine = crust.z;
      float grit = crust.w;
      float open_ = smoothstep(0.78 - 0.62 * smoothstep(0.42, 0.66, heat), 1.0, web + 0.16 * fine * web);
      open_ = max(open_, 0.55 * smoothstep(0.85, 1.05, fine) * smoothstep(0.46, 0.6, heat));
      vec3 px = dFdx(-vViewPosition);
      vec3 py = dFdy(-vViewPosition);
      float h = -0.06 * smoothstep(0.1, 0.8, web) - 0.016 * fine + 0.03 * grit;
      vec3 r1 = cross(py, normal);
      vec3 r2 = cross(normal, px);
      float det = dot(px, r1);
      normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
      diffuseColor.rgb = vec3(0.03, 0.027, 0.026) * (0.5 + 1.1 * grit) * (1.0 - 0.7 * open_);
      roughnessFactor = 0.82 - 0.2 * grit;
      metalnessFactor = 0.0;
      vec3 melt = mix(vec3(0.75, 0.025, 0.001), vec3(1.0, 0.13, 0.006), smoothstep(0.05, 0.6, open_));
      melt = mix(melt, vec3(1.0, 0.3, 0.03), smoothstep(0.6, 1.0, open_));
      totalEmissiveRadiance += melt * (pow(open_, 1.4) * 4.2 + 0.14 * smoothstep(0.35, 0.9, web) * smoothstep(0.35, 0.6, heat)) * mix(0.42, 1.0, uLife);
    }`,
  });
}

// The lava in the columns [x0, x1) by [z0, z1), as one surface, or null.
export function lavaIn(world, x0, z0, x1, z1) {
  const { D, H, blocks } = world;
  const pos = [];
  const nor = [];
  const idx = [];
  const free = (x, y, z) => {
    const id = world.get(x, y, z);
    return id !== B.LAVA && !B.OPAQUE[id];
  };
  // How high it stands at (px, pz) in layer y: down towards any open side.
  const at = (px, y, pz) => {
    const [cx, cz] = [Math.floor(px), Math.floor(pz)];
    let d = REACH;
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let z = cz - 1; z <= cz + 1; z++) {
        if (!free(x, y, z)) continue;
        d = Math.min(d, Math.hypot(Math.max(x - px, 0, px - x - 1), Math.max(z - pz, 0, pz - z - 1)));
      }
    }
    return y + FULL - SAG * (1 - d / REACH) ** 2;
  };
  // How steeply its top falls there, along x (1, 0) or z (0, 1): to its very
  // rim, and no further.
  const fall = (px, y, pz, a, b) => {
    const e = 0.04;
    const [i, k] = [Math.floor(px), Math.floor(pz)];
    const step = (s) => {
      const [qx, qz] = [px + a * e * s, pz + b * e * s];
      const out = (Math.floor(qx) !== i || Math.floor(qz) !== k) && free(Math.floor(qx), y, Math.floor(qz));
      return out ? [at(px, y, pz), 0] : [at(qx, y, qz), e];
    };
    const [[h0, d0], [h1, d1]] = [step(-1), step(1)];
    return (h0 - h1) / (d0 + d1 || 1);
  };
  const v = (x, y, z, a, b, c) => {
    const l = Math.hypot(a, b, c) || 1;
    pos.push(x, y, z);
    nor.push(a / l, b / l, c / l);
    return pos.length / 3 - 1;
  };
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      const base = (x * D + z) * H;
      for (let y = 1; y < H; y++) {
        if (blocks[base + y] !== B.LAVA) continue;
        const over = blocks[base + y + 1] === B.LAVA;
        if (!over) {
          const v0 = pos.length / 3;
          for (let i = 0; i <= N; i++) {
            for (let k = 0; k <= N; k++) {
              const [px, pz] = [x + Math.min(0.9999, i / N), z + Math.min(0.9999, k / N)];
              v(x + i / N, at(px, y, pz), z + k / N, fall(px, y, pz, 1, 0), 1, fall(px, y, pz, 0, 1));
            }
          }
          for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) idx.push(v0 + i * (N + 1) + k, v0 + i * (N + 1) + k + 1, v0 + (i + 1) * (N + 1) + k + 1, v0 + i * (N + 1) + k, v0 + (i + 1) * (N + 1) + k + 1, v0 + (i + 1) * (N + 1) + k);
        }
        if (free(x, y - 1, z)) {
          const v0 = pos.length / 3;
          for (const [i, k] of [[0, 0], [1, 0], [1, 1], [0, 1]]) v(x - 0.02 + i * 1.04, y, z - 0.02 + k * 1.04, 0, -1, 0);
          idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
        }
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!free(x + dx, y, z + dz)) continue;
          const rows = [0, 0.3, 0.65, 1];
          const v0 = pos.length / 3;
          const foot = blocks[base + y - 1] === B.LAVA || free(x, y - 1, z) ? 0 : 0.07;
          // (Round a corner of it, its two sides meet.)
          const turns = [free(x - Math.abs(dz), y, z - Math.abs(dx)), free(x + Math.abs(dz), y, z + Math.abs(dx))];
          for (const t of rows) {
            for (let k = 0; k <= N; k++) {
              const s = k / N;
              const [ex, ez] = dx ? [x + (dx > 0 ? 1 : 0), z + s] : [x + s, z + (dz > 0 ? 1 : 0)];
              const top = over ? y + 1 : at(dx ? x + (dx > 0 ? 0.9999 : 0) : ex, y, dz ? z + (dz > 0 ? 0.9999 : 0) : ez);
              const py = y + (top - y) * t;
              const out = over || t < 1 ? 0.02 + foot * (1 - t) ** 2 + 0.025 * Math.sin((ex + ez) * 5 + py * 1.3) : 0;
              const side = k === 0 && turns[0] ? -1 : k === N && turns[1] ? 1 : 0;
              v(ex + (dx || side) * out, py, ez + (dz || side) * out, dx || side, (over ? 0 : 0.45 * t) + foot * 4 * (1 - t), dz || side);
            }
          }
          const cw = dx > 0 || dz < 0;
          for (let r = 0; r + 1 < rows.length; r++) {
            for (let k = 0; k < N; k++) {
              const [a, b, c, d] = [v0 + r * (N + 1) + k, v0 + (r + 1) * (N + 1) + k, v0 + (r + 1) * (N + 1) + k + 1, v0 + r * (N + 1) + k + 1];
              if (cw) idx.push(a, b, c, a, c, d);
              else idx.push(a, c, b, a, d, c);
            }
          }
        }
      }
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
