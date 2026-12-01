// The Lost Kingdom's water (render/vista/), in three.js's shading language:
// the sea out to the horizon, rolling in gentle swells, and the ponds and
// streams up on the land, with their falls. You see into it: what is under
// the water (the scene already drawn behind it) shows through, bent by the
// waves and tinted the deeper it goes, until it is the deep colour of the
// sea; the sky and the sun shine off it, and it foams white where it laps
// the shore. And the lava of Ashfall Canyon's cracks, glowing and crusting
// over as it creeps along.
import * as THREE from '../../../vendor/three.webgpu.js';
import { abs, add, cameraFar, cameraNear, clamp, exp, float, Fn, fract, max, mix, mx_noise_float, normalize, perspectiveDepthToViewZ, positionLocal, positionView, positionWorld, screenUV, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4, viewportDepthTexture, viewportSharedTexture, cameraViewMatrix } from '../../../vendor/three.tsl.js';

// The water's top, under the top of its blocks (as the Wild Isle's).
export const WATER_DROP = 0.2;

// Its ripples: a picture of bumps that repeats, two of them drifting
// across each other.
export function rippleTexture() {
  const S = 256;
  const h = new Float32Array(S * S);
  const hashi = (x, y, s) => {
    let k = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, p, s) => {
    const fx = (x / S) * p;
    const fy = (y / S) * p;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const u = fx - x0;
    const v = fy - y0;
    const su = u * u * (3 - 2 * u);
    const sv = v * v * (3 - 2 * v);
    const w = (a) => ((a % p) + p) % p;
    const a = hashi(w(x0), w(y0), s);
    const b = hashi(w(x0 + 1), w(y0), s);
    const c = hashi(w(x0), w(y0 + 1), s);
    const d = hashi(w(x0 + 1), w(y0 + 1), s);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = noise(x, y, 8, 3) * 0.5 + noise(x, y, 16, 5) * 0.3 + noise(x, y, 32, 7) * 0.2;
  const data = new Uint8Array(S * S * 4);
  const at = (x, y) => h[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 6;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 6;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * S + x) * 4;
      data[i] = (-dx / l) * 127.5 + 127.5;
      data[i + 1] = (-dy / l) * 127.5 + 127.5;
      data[i + 2] = (1 / l) * 127.5 + 127.5;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// The water's material for an island of this look: the sea and its inland
// water alike (uv.x on a vertex: how much it rises and falls with the swell).
export function waterMaterial(look, ripples, uniforms) {
  const deep = uniform(new THREE.Color().setRGB(...look.sea.deep, THREE.SRGBColorSpace));
  const shallow = uniform(new THREE.Color().setRGB(...look.sea.shallow, THREE.SRGBColorSpace));
  const clear = float(look.sea.clear);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, roughness: 0.04, metalness: 0 });
  // Swells rolling in, dying away close in to the middle of the island.
  const swell = Fn(() => {
    const p = positionLocal.toVar();
    // (Gone before the edge of the plane round the island, where the still sea goes on.)
    const fade = clamp(float(1).sub(positionLocal.xz.sub(uniforms.centre).length().sub(70).div(60)), 0, 1).mul(uv().x);
    const t = time.mul(uniforms.speed);
    const w1 = sin(p.x.mul(0.55).add(p.z.mul(0.42)).sub(t.mul(1.3))).mul(0.12);
    const w2 = sin(p.x.mul(-0.33).add(p.z.mul(0.71)).sub(t.mul(1.7))).mul(0.08);
    const w3 = sin(p.x.mul(0.94).sub(p.z.mul(0.2)).sub(t.mul(2.3))).mul(0.05);
    p.y.addAssign(w1.add(w2).add(w3).mul(fade).mul(uniforms.swell));
    return p;
  });
  m.positionNode = swell();
  // The ripples, two pictures of them drifting across each other.
  const rippleNormal = Fn(() => {
    const p = positionWorld.xz;
    const t = time.mul(uniforms.speed);
    const a = texture(ripples, p.mul(0.07).add(vec2(t.mul(0.012), t.mul(0.007)))).xyz.mul(2).sub(1);
    const b = texture(ripples, p.mul(0.13).add(vec2(t.mul(-0.009), t.mul(0.014)))).xyz.mul(2).sub(1);
    const c = texture(ripples, p.mul(0.023).add(vec2(t.mul(0.004), t.mul(-0.003)))).xyz.mul(2).sub(1);
    const n = vec3(a.x.add(b.x).add(c.x.mul(1.5)), 4, a.y.add(b.y).add(c.y.mul(1.5)));
    return normalize(n);
  });
  const nWorld = rippleNormal();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(nWorld, 0)).xyz);
  // How much water lies between the top and what is under it, along the view.
  const thickness = Fn(() => {
    const bent = screenUV.add(nWorld.xz.mul(0.035));
    const under = perspectiveDepthToViewZ(viewportDepthTexture(bent).x, cameraNear, cameraFar);
    const straight = perspectiveDepthToViewZ(viewportDepthTexture(screenUV).x, cameraNear, cameraFar);
    // (Bent only where what it would show is under the water too.)
    const use = positionView.z.sub(under).greaterThan(0).select(bent, screenUV);
    const z = positionView.z.sub(under).greaterThan(0).select(under, straight);
    return vec3(use, max(positionView.z.sub(z), 0));
  });
  const th = thickness();
  const depth = th.z;
  // Clear water shows what is under it, tinted more the deeper it is.
  const seen = viewportSharedTexture(th.xy).rgb;
  const absorb = exp(depth.mul(float(0.55).sub(clear.mul(0.4))).negate());
  const tint = mix(deep, shallow, exp(depth.mul(0.16).negate()));
  const body = mix(tint.mul(0.55), seen.mul(mix(vec3(1), shallow.mul(1.6), 0.45)), absorb);
  // Foam where it laps the shore, flickering as the water moves.
  const foamNoise = mx_noise_float(vec3(positionWorld.xz.mul(1.6), time.mul(uniforms.speed).mul(0.6))).mul(0.5).add(0.5);
  const foam = smoothstep(0.55, 0.0, depth).mul(smoothstep(0.35, 0.75, foamNoise)).mul(0.85).mul(uniforms.foam);
  m.colorNode = mix(vec3(0, 0, 0), vec3(0.95, 0.97, 1), foam);
  // The water's own body (what shows through, or its deep colour) as light
  // of its own, under the reflections of the sky and the sun.
  m.emissiveNode = body.mul(float(1).sub(foam));
  m.roughnessNode = mix(float(0.035), float(0.6), foam);
  m.opacityNode = float(1);
  m.depthWrite = true;
  return m;
}

// The falls: sheets of white water, streaming down.
export function fallsMaterial(uniforms) {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, roughness: 0.3, metalness: 0, depthWrite: false });
  const streak = Fn(() => {
    const p = uv();
    const t = time.mul(uniforms.speed);
    const n = mx_noise_float(vec3(p.x.mul(6), p.y.mul(1.2).add(t.mul(2.2)), 0.5)).mul(0.5).add(0.5);
    const fine = mx_noise_float(vec3(p.x.mul(22), p.y.mul(3).add(t.mul(3.5)), 2.1)).mul(0.5).add(0.5);
    return n.mul(0.65).add(fine.mul(0.35));
  });
  const s = streak();
  m.colorNode = mix(vec3(0.55, 0.72, 0.8), vec3(0.97, 0.99, 1), s);
  m.emissiveNode = vec3(0.1, 0.13, 0.15).mul(uniforms.day);
  m.opacityNode = smoothstep(0.25, 0.7, s).mul(0.75).add(0.2);
  return m;
}

// Lava: glowing orange-yellow where it flows, crusting dark as it creeps.
export function lavaMaterial(uniforms) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const flow = Fn(() => {
    const p = positionWorld.xz;
    const t = time.mul(uniforms.speed).mul(0.25);
    const a = mx_noise_float(vec3(p.mul(0.45), t)).mul(0.5).add(0.5);
    const b = mx_noise_float(vec3(p.mul(1.3).add(vec2(t.mul(0.7), 0)), t.mul(1.5))).mul(0.5).add(0.5);
    return a.mul(0.6).add(b.mul(0.4));
  });
  const f = flow();
  const crust = smoothstep(0.42, 0.62, f);
  m.colorNode = mix(vec3(0.9, 0.35, 0.05), vec3(0.08, 0.05, 0.04), crust);
  m.emissiveNode = mix(vec3(9, 3.2, 0.5), vec3(0.6, 0.12, 0.02), crust).mul(mix(1, 0.85, sin(time.mul(2).add(f.mul(9))).mul(0.5).add(0.5)));
  m.positionNode = positionLocal.add(vec3(0, abs(sin(time.mul(1.2).add(positionLocal.x.mul(0.8)).add(positionLocal.z))).mul(0.04), 0));
  return m;
}

// ---------------------------------------------------------------- geometry

// A ring of sea from a square inner edge (meeting the plane round the
// island) out to the horizon, ever coarser.
function seaRing(W, D, y, half, far) {
  const cx = W / 2;
  const cz = D / 2;
  const pos = [];
  const idx = [];
  const steps = 48;
  const radii = [half, half * 1.6, half * 3, half * 8, far];
  for (let r = 0; r < radii.length; r++) {
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const k = r === 0 ? half / Math.max(Math.abs(c), Math.abs(sn)) : radii[r];
      pos.push(cx + c * k, y, cz + sn * k);
    }
  }
  for (let r = 0; r < radii.length - 1; r++) {
    for (let s = 0; s < steps; s++) {
      const a = r * steps + s;
      const b = r * steps + ((s + 1) % steps);
      const c = (r + 1) * steps + s;
      const d = (r + 1) * steps + ((s + 1) % steps);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

// A quad over each column of `top` (by column, 0 for none) and round it,
// where its neighbours have none of their own: the land hides the rest.
function surfaces(W, D, tops, keep) {
  const level = new Int16Array(W * D);
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const top = tops[x * D + z];
      if (!keep(top)) continue;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
          const k = nx * D + nz;
          if (tops[k] && tops[k] !== top) continue;
          level[k] = Math.max(level[k], top);
        }
      }
    }
  }
  const pos = [];
  const idx = [];
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const top = level[x * D + z];
      if (!top) continue;
      const y = top - WATER_DROP;
      const v = pos.length / 3;
      pos.push(x, y, z, x + 1, y, z, x + 1, y, z + 1, x, y, z + 1);
      idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// A sheet down each side where a column's liquid (tops) stands over its
// neighbour's (or the sea's), from the one's top down to the other's.
function sheets(W, D, tops, floor) {
  const pos = [];
  const uvs = [];
  const idx = [];
  const topOf = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? floor(-1) : tops[x * D + z] || floor(x * D + z));
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const hi = tops[x * D + z];
      if (!hi) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const lo = topOf(x + dx, z + dz);
        if (!lo || lo >= hi) continue;
        const ex = dx > 0 ? x + 1 : dx < 0 ? x : null;
        const ez = dz > 0 ? z + 1 : dz < 0 ? z : null;
        const a = ex !== null ? [ex, z] : [x, ez];
        const b = ex !== null ? [ex, z + 1] : [x + 1, ez];
        const y0 = hi - WATER_DROP;
        const y1 = lo - WATER_DROP - 0.05;
        const out = 0.06;
        const v = pos.length / 3;
        pos.push(a[0] + dx * out, y0, a[1] + dz * out, b[0] + dx * out, y0, b[1] + dz * out, b[0] + dx * out * 3, y1, b[1] + dz * out * 3, a[0] + dx * out * 3, y1, a[1] + dz * out * 3);
        const along = ex !== null ? z : x;
        uvs.push(along, 0, along + 1, 0, along + 1, y0 - y1, along, y0 - y1);
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// The water (and lava) of a world: cols from real-ground.js groundColumns;
// lava: each column's top of lava (0 for none).
export class VistaWater {
  constructor(world, cols, lava, look) {
    const { W, D, sea } = world;
    this.uniforms = {
      centre: uniform(new THREE.Vector2(W / 2, D / 2)),
      swell: uniform(1),
      speed: uniform(1),
      foam: uniform(1),
      day: uniform(1),
    };
    this.ripples = rippleTexture();
    this.material = waterMaterial(look, this.ripples, this.uniforms);
    this.group = new THREE.Group();
    this.group.name = 'vista water';
    const top = sea + 1 - WATER_DROP;
    const inner = new THREE.PlaneGeometry(W + 160, D + 160, (W + 160) / 2, (D + 160) / 2);
    inner.rotateX(-Math.PI / 2);
    inner.translate(W / 2, top, D / 2);
    const iu = inner.getAttribute('uv');
    for (let i = 0; i < iu.count; i++) iu.setXY(i, 1, 0);
    const near = new THREE.Mesh(inner, this.material);
    near.frustumCulled = false;
    near.renderOrder = 2;
    const far = new THREE.Mesh(seaRing(W, D, top, (W + 160) / 2, 3000), this.material);
    far.frustumCulled = false;
    far.renderOrder = 2;
    this.group.add(near, far);
    const inland = surfaces(W, D, cols.water, (t) => t > sea + 1);
    if (inland) {
      const m = new THREE.Mesh(inland, this.material);
      m.renderOrder = 2;
      this.group.add(m);
    }
    const seaTop = (k) => (k < 0 || cols.height[k] <= sea ? sea + 1 : 0);
    const highWater = new Int16Array(W * D);
    for (let k = 0; k < W * D; k++) highWater[k] = cols.water[k] > sea + 1 ? cols.water[k] : 0;
    const falls = sheets(W, D, highWater, seaTop);
    if (falls) {
      this.fallsMaterial = fallsMaterial(this.uniforms);
      const m = new THREE.Mesh(falls, this.fallsMaterial);
      m.renderOrder = 3;
      this.group.add(m);
    }
    // Lava, in Ashfall Canyon's cracks.
    if (lava.some((t) => t)) {
      this.lavaMaterial = lavaMaterial(this.uniforms);
      const pools = surfaces(W, D, lava, (t) => t > 0);
      if (pools) this.group.add(new THREE.Mesh(pools, this.lavaMaterial));
      const drops = sheets(W, D, lava, () => 0);
      if (drops) this.group.add(new THREE.Mesh(drops, this.lavaMaterial));
    }
  }

  update(day, weather) {
    this.uniforms.day.value = day;
    this.uniforms.swell.value = weather === 'clear' || weather === 'rainbow' ? 1 : 1.6;
  }

  dispose() {
    for (const m of this.group.children) m.geometry.dispose();
    this.material.dispose();
    this.fallsMaterial?.dispose();
    this.lavaMaterial?.dispose();
    this.ripples.dispose();
  }
}
