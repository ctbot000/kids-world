// What the rest of the game puts in the scene, made fit for the WebGPU
// renderer while the Lost Kingdom is drawn (render/vista/host.js). Its
// standard materials need nothing (three.js turns them into node materials
// itself, keeping everything that changes on them), but:
//
//  - a material written in GLSL (a ShaderMaterial) is swapped for one made
//    here in three's shading language: the effects' particles and sword
//    sweeps as they are (effects.js), anything else as a plain glow of its
//    colour;
//  - a picture made by the WebGL renderer (the toys' studio light, toon.js)
//    means nothing to WebGPU: such a material is lit by the island's own sky
//    instead while here;
//  - a dog's coat (dog-fur.js, any animal on the dog's bones) is painted in
//    GLSL too: its skin is drawn in its coat's colours here (blended, not
//    hair by hair), and the layers of its fur are left out.
//
// Everything swapped or changed goes back as it was on restore().
import * as THREE from '../../../vendor/three.webgpu.js';
import { attribute, cameraWorldMatrix, float, Fn, max, mix, pow, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4 } from '../../../vendor/three.tsl.js';

const isShader = (m) => m && (m.isShaderMaterial || m.isRawShaderMaterial);

// The effects' particles (effects.js Layer): cards facing the camera, each
// its own picture of the atlas, size, turn and colour.
function particles(orig) {
  const u = orig.uniforms;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: orig.depthTest });
  const center = attribute('center', 'vec3');
  const colour = attribute('color', 'vec4');
  const info = attribute('info', 'vec3');
  m.positionNode = Fn(() => {
    const p = attribute('position', 'vec3');
    const right = cameraWorldMatrix.element(0).xyz;
    const up = cameraWorldMatrix.element(1).xyz;
    const c = info.z.cos();
    const s = info.z.sin();
    return center.add(right.mul(p.x.mul(c).sub(p.y.mul(s))).add(up.mul(p.x.mul(s).add(p.y.mul(c)))).mul(info.x));
  })();
  const t = texture(u.map.value, vec2(uv().x.add(info.y).div(float(u.uKinds.value)), uv().y));
  m.colorNode = vec4(t.rgb.mul(colour.rgb), 1);
  m.opacityNode = t.a.mul(colour.a);
  m.alphaTest = 0.02;
  m.fog = false;
  return m;
}

// A sword's sweep (effects.js): an arc, bright at its head, fading behind.
function slash(orig) {
  const u = orig.uniforms;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const head = uniform(0).onRenderUpdate(() => u.uHead.value);
  const trail = uniform(0.5).onRenderUpdate(() => u.uTrail.value);
  const colour = uniform(u.uColor.value);
  const ts = attribute('ts', 'vec2');
  const d = head.sub(ts.x);
  const t = d.div(trail);
  const wide = smoothstep(0, 0.12, t).mul(pow(max(float(1).sub(t), 0), 1.3));
  const inner = float(1).sub(wide);
  const across = ts.y.sub(inner).div(max(wide, 0.001));
  const hot = max(float(1).sub(smoothstep(0, 0.3, t)), smoothstep(0.62, 0.95, across));
  const shown = step(0, d).mul(step(d, trail)).mul(step(inner, ts.y));
  m.colorNode = vec4(mix(colour, vec3(1), hot), 1);
  m.opacityNode = smoothstep(0, 0.3, across).mul(float(1).sub(t.mul(t))).mul(shown);
  m.alphaTest = 0.001;
  m.fog = false;
  return m;
}

// A dog's skin (dog-fur.js FurMaterial): its coat's colours as each point
// of it has them (aCoat: how much of each), darker in the folds (aAO), the
// leather of its nose and pads (aSkin) shinier.
function furSkin(orig) {
  const u = orig.userData.uniforms;
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.82 });
  const pal = u.uPal.value.map((c) => uniform(c));
  const w = attribute('aCoat', 'vec4');
  const skin = attribute('aSkin', 'vec4');
  const ao = attribute('aAO', 'float');
  const even = pal[0].mul(w.x).add(pal[1].mul(w.y)).add(pal[2].mul(w.z)).add(pal[3].mul(w.w)).div(max(w.x.add(w.y).add(w.z).add(w.w), 1e-3));
  const col = even.mul(mix(0.42, 1, ao));
  m.colorNode = mix(col, skin.rgb.mul(mix(0.55, 1, ao)), skin.a);
  m.roughnessNode = mix(float(0.82), float(0.28), skin.a.mul(skin.a));
  return m;
}

// Anything else written in GLSL: a glow of its colour, as see-through as it was.
function glow(orig) {
  const u = orig.uniforms ?? {};
  const c = u.uColor?.value ?? u.color?.value ?? u.uTint?.value ?? u.diffuse?.value;
  const colour = c?.isColor ? c : new THREE.Color(1, 0.9, 0.7);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: orig.side });
  const opacity = u.uOpacity ?? u.opacity;
  m.colorNode = uniform(colour);
  m.opacityNode = opacity && typeof opacity.value === 'number' ? uniform(0.5).onRenderUpdate(() => opacity.value * 0.6) : float(0.35);
  m.fog = false;
  return m;
}

function replacement(orig) {
  if (orig.userData?.uniforms?.uPal) return furSkin(orig);
  const u = orig.uniforms ?? {};
  if (u.map && u.uKinds) return particles(orig);
  if (u.uHead && u.uTrail && u.uColor) return slash(orig);
  return glow(orig);
}

export class Compat {
  constructor() {
    // Each GLSL material's stand-in, made once.
    this.swaps = new Map();
    // What was changed: meshes given a stand-in (by their own), materials
    // whose studio light was taken off, meshes hidden.
    this.swapped = new Map();
    this.unlit = new Map();
    this.hidden = new Set();
  }

  // Everything under root made fit (each frame, for what has come since).
  apply(root, skip) {
    root.traverse((o) => {
      if (o === skip) return;
      if (!o.material) return;
      // A dog's fur: left out.
      if (o.geometry?.getAttribute?.('aT')) {
        if (o.visible) {
          o.visible = false;
          this.hidden.add(o);
        }
        return;
      }
      const list = Array.isArray(o.material) ? o.material : [o.material];
      let changed = false;
      const out = list.map((m) => {
        if (isShader(m) || m.userData?.uniforms?.uPal) {
          let r = this.swaps.get(m);
          if (!r) {
            r = replacement(m);
            this.swaps.set(m, r);
          }
          changed = true;
          return r;
        }
        // A WebGL picture of the studio's light: lit by the sky instead.
        if (m.envMap && (m.envMap.isRenderTargetTexture || m.envMap.mapping === THREE.CubeUVReflectionMapping)) {
          this.unlit.set(m, m.envMap);
          m.envMap = null;
        }
        return m;
      });
      if (changed) {
        if (!this.swapped.has(o)) this.swapped.set(o, o.material);
        o.material = Array.isArray(o.material) ? out : out[0];
      }
    });
  }

  // Everything back as it was.
  restore() {
    for (const [o, m] of this.swapped) o.material = m;
    for (const [m, env] of this.unlit) m.envMap = env;
    for (const o of this.hidden) o.visible = true;
    this.swapped.clear();
    this.unlit.clear();
    this.hidden.clear();
  }

  dispose() {
    this.restore();
    for (const r of this.swaps.values()) r.dispose();
    this.swaps.clear();
  }
}
