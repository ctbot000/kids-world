// How the sweets take the light (render/sweets/). One material draws all that
// is not see-through on a plate, whatever it is made of: each corner of the
// shape says what is there (batter.js LOOKS), so china, crumb, cream and
// cherry are one draw. On top of three's physical material it has what makes
// food look like food:
//
// - Fine grain, the little holes of a crumb and crystals of sugar, read from
//   noise in space (two small 3D textures made here), so nothing needs to be
//   unwrapped or painted.
// - Light that goes in and comes out again: the edge between light and shade
//   is soft and takes the food's own colour in cream and dough, and a gummy or
//   a boiled sweet glows on the side away from the light.
// - Shade in the creases and under things (`ao`, worked out by batter.js),
//   which takes the colour of what is around it, as pink icing's folds are a
//   deeper pink and not grey.
// - The brightest whites rolled off gently rather than cut off flat, so
//   whipped cream in the sun keeps its shape.
import * as THREE from '../../../vendor/three.module.js';
import { Rng } from '../../shared/rng.js';
import { litByStudio, ToyMaterial } from '../toon.js';

// ------------------------------------------------------- noise in space

const N = 48;
const wrap = (v, n) => ((v % n) + n) % n;

// A height at every point of a cube that repeats, as a texture: which way it
// slopes in red, green and blue, and how high it is in alpha.
function relief(height, slope) {
  const out = new Uint8Array(N * N * N * 4);
  const at = (x, y, z) => height[wrap(x, N) + N * (wrap(y, N) + N * wrap(z, N))];
  const byte = (v) => Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * v)));
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = (x + N * (y + N * z)) * 4;
        out[i] = byte((at(x + 1, y, z) - at(x - 1, y, z)) * slope);
        out[i + 1] = byte((at(x, y + 1, z) - at(x, y - 1, z)) * slope);
        out[i + 2] = byte((at(x, y, z + 1) - at(x, y, z - 1)) * slope);
        out[i + 3] = byte(at(x, y, z));
      }
    }
  }
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

let grain = null;
// Lumps of every size down to a texel or two.
function grainTexture() {
  if (grain) return grain;
  const rng = new Rng(5);
  const height = new Float32Array(N * N * N);
  for (const [cells, amp] of [[6, 0.5], [12, 0.3], [24, 0.2]]) {
    const dots = Float32Array.from({ length: cells ** 3 }, () => rng.next() * 2 - 1);
    const at = (x, y, z) => dots[(x % cells) + cells * ((y % cells) + cells * (z % cells))];
    const ease = (t) => t * t * (3 - 2 * t);
    for (let z = 0; z < N; z++) {
      const fz = (z / N) * cells;
      const iz = Math.floor(fz);
      const wz = ease(fz - iz);
      for (let y = 0; y < N; y++) {
        const fy = (y / N) * cells;
        const iy = Math.floor(fy);
        const wy = ease(fy - iy);
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * cells;
          const ix = Math.floor(fx);
          const wx = ease(fx - ix);
          const a = at(ix, iy, iz) * (1 - wx) + at(ix + 1, iy, iz) * wx;
          const b = at(ix, iy + 1, iz) * (1 - wx) + at(ix + 1, iy + 1, iz) * wx;
          const c = at(ix, iy, iz + 1) * (1 - wx) + at(ix + 1, iy, iz + 1) * wx;
          const d = at(ix, iy + 1, iz + 1) * (1 - wx) + at(ix + 1, iy + 1, iz + 1) * wx;
          height[x + N * (y + N * z)] += amp * ((a * (1 - wy) + b * wy) * (1 - wz) + (c * (1 - wy) + d * wy) * wz);
        }
      }
    }
  }
  grain = relief(height, 1.6);
  return grain;
}

let pores = null;
// Little round holes of all sizes: 0 between them, down to -1 in the middle of
// one.
function poreTexture() {
  if (pores) return pores;
  const rng = new Rng(9);
  const height = new Float32Array(N * N * N);
  for (let k = 0; k < 520; k++) {
    const r = 1.6 + rng.next() ** 2.2 * 4.6;
    const [cx, cy, cz] = [rng.next() * N, rng.next() * N, rng.next() * N];
    const deep = 0.55 + rng.next() * 0.45;
    const squash = 0.7 + rng.next() * 0.6;
    const R = Math.ceil(r * 1.4);
    for (let z = -R; z <= R; z++) {
      for (let y = -R; y <= R; y++) {
        for (let x = -R; x <= R; x++) {
          const px = Math.floor(cx) + x;
          const py = Math.floor(cy) + y;
          const pz = Math.floor(cz) + z;
          const d = Math.hypot(px - cx, (py - cy) * squash, pz - cz) / r;
          if (d >= 1) continue;
          const i = wrap(px, N) + N * (wrap(py, N) + N * wrap(pz, N));
          height[i] = Math.min(height[i], -deep * Math.min(1, (1 - d) * 1.9));
        }
      }
    }
  }
  pores = relief(height, 0.8);
  return pores;
}

// ----------------------------------------------------------- the material

// How long the chocolate of the fountains has been running, for every one.
export const sweetTime = { value: 0 };

const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`sweets: three.js no longer has "${from.slice(0, 60)}"`);
  return text.replace(from, to);
};

// The brightest light rolled off gently.
export const ROLL_OFF = /* glsl */ `
      {
        vec3 over = max(outgoingLight - 0.62, 0.0);
        outgoingLight = min(outgoingLight, vec3(0.62)) + 0.38 * (1.0 - exp(-over / 0.38));
      }`;

export class SweetMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    super.onBeforeCompile(shader);
    shader.uniforms.uGrain = { value: grainTexture() };
    shader.uniforms.uPores = { value: poreTexture() };
    shader.uniforms.uSweetTime = sweetTime;
    let vs = shader.vertexShader;
    vs = swap(vs, '#include <common>', /* glsl */ `#include <common>
      attribute vec4 finish;
      attribute vec4 micro;
      attribute float ao;
      varying vec3 vSweetAt;
      varying vec4 vFinish;
      varying vec4 vMicro;
      varying float vAo;`);
    vs = swap(vs, '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vSweetAt = position;
      vFinish = finish;
      vMicro = micro;
      vAo = ao;`);
    shader.vertexShader = vs;

    let fs = shader.fragmentShader;
    fs = swap(fs, '#include <common>', /* glsl */ `#include <common>
      uniform highp sampler3D uGrain;
      uniform highp sampler3D uPores;
      uniform float uSweetTime;
      uniform mat3 normalMatrix;
      varying vec3 vSweetAt;
      varying vec4 vFinish;
      varying vec4 vMicro;
      varying float vAo;
      // How far the light goes in here, and how much of it comes through.
      float sweetSoft = 0.0;
      float sweetThrough = 0.0;
      vec3 sweetDice(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
      }`);
    // What is too fine to be in the shape: grain, holes and sugar.
    fs = swap(fs, '#include <color_fragment>', /* glsl */ `#include <color_fragment>
      vec3 sweetAt = vSweetAt;
      #ifdef SWEET_FLOW
        // (It runs down: over the ground of a tier outwards, as fast.)
        sweetAt.y += uSweetTime * 0.16 + length(vSweetAt.xz) * -0.9;
      #endif
      sweetSoft = min(vFinish.z, 0.6) / 0.6;
      sweetThrough = smoothstep(0.6, 1.0, vFinish.z);
      float sweetFine = mix(2.5, 17.0, vMicro.y);
      vec4 sweetGrain = texture(uGrain, sweetAt * sweetFine) * 2.0 - 1.0;
      vec4 sweetPores = texture(uPores, sweetAt * mix(6.0, 26.0, vMicro.y)) * 2.0 - 1.0;
      float sweetHole = clamp(-sweetPores.a, 0.0, 1.0) * vMicro.z;
      // Uneven in colour as it is in height, and darker down in the holes.
      diffuseColor.rgb *= 1.0 + sweetGrain.a * (0.05 + 0.34 * vMicro.x);
      diffuseColor.rgb *= mix(vec3(1.0), diffuseColor.rgb * 0.75 + 0.05, sweetHole * 0.85);
      float sweetPixel = length(fwidth(vSweetAt)) * 230.0;
      float sweetCrystal = vMicro.w * (1.0 - smoothstep(0.5, 1.6, sweetPixel));
      vec3 sweetFacet = sweetDice(floor(vSweetAt * 230.0 + sweetGrain.xyz * 1.6)) * 2.0 - 1.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86), vMicro.w * (0.2 + 0.24 * max(0.0, sweetFacet.x)));`);
    fs = swap(fs, '#include <roughnessmap_fragment>', /* glsl */ `
      float roughnessFactor = roughness * clamp(vFinish.x + sweetGrain.a * 0.12 * vMicro.x + sweetHole * 0.2, 0.03, 1.0);
      roughnessFactor = mix(roughnessFactor, 0.24, sweetCrystal * step(0.35, sweetFacet.z));`);
    fs = swap(fs, '#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vFinish.w;');
    fs = swap(fs, '#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      {
        vec3 slope = sweetGrain.xyz * vMicro.x * 1.15 + sweetPores.xyz * vMicro.z * 1.25;
        slope = normalMatrix * slope;
        slope -= normal * dot(slope, normal);
        normal = normalize(normal - slope);
        normal = normalize(normal + normalMatrix * sweetFacet * sweetCrystal * 0.85);
      }`);
    // Its clear coat, only where there is one.
    fs = swap(fs, '#include <lights_physical_fragment>', swap(THREE.ShaderChunk.lights_physical_fragment, 'material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * vFinish.y;') + /* glsl */ `
      // (Crumb and flour have next to no shine of their own.)
      float sweetDull = 1.0 - 0.8 * smoothstep(0.7, 0.95, vFinish.x) * (1.0 - sweetCrystal);
      material.specularColor *= sweetDull;
      material.specularColorBlended *= sweetDull;
      material.specularF90 *= sweetDull;`);
    // Light round the edge of the shade, in the food's own colour, and light
    // out of the far side of what it shines through.
    fs = swap(
      fs,
      '#include <lights_physical_pars_fragment>',
      swap(
        THREE.ShaderChunk.lights_physical_pars_fragment,
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
        /* glsl */ `
        float sweetNL = dot(geometryNormal, directLight.direction);
        vec3 sweetWrap = sweetSoft * 0.62 * sqrt(clamp(material.diffuseContribution, 0.0, 1.0));
        vec3 sweetLit = clamp((sweetNL + sweetWrap) / ((1.0 + sweetWrap) * (1.0 + sweetWrap)), 0.0, 1.0);
        vec3 sweetSun = directLight.color * sweetLit;
        // Through a gummy: brightest at its far side from the light, and when
        // looking towards it.
        float sweetFar = 0.5 - 0.5 * sweetNL;
        float sweetToward = pow(saturate(dot(geometryViewDir, -normalize(directLight.direction + geometryNormal * 0.4))), 3.0);
        vec3 sweetGlow = directLight.color * (0.95 * sweetFar * sweetFar + 0.9 * sweetToward);
        sweetSun = mix(sweetSun, sweetSun * 0.3 + sweetGlow, sweetThrough);
        reflectedLight.directDiffuse += sweetSun * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );`,
      ),
    );
    // Shade in creases, tinted by what bounces about in them.
    fs = swap(fs, '#include <aomap_fragment>', /* glsl */ `
      {
        float open = clamp(vAo, 0.0, 1.0);
        vec3 c = clamp(material.diffuseColor, 0.0, 1.0);
        vec3 a = 2.0404 * c - 0.3324;
        vec3 b = -4.7951 * c + 0.6417;
        vec3 d = 2.7552 * c + 0.6903;
        vec3 shade = max(vec3(open), ((open * a + b) * open + d) * open);
        // (Light gets into the folds of what it shines through.)
        shade = mix(shade, vec3(1.0), 0.45 * sweetThrough);
        reflectedLight.indirectDiffuse *= shade;
        reflectedLight.directDiffuse *= mix(vec3(1.0), shade, 0.6);
        float glint = computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), open, material.roughness);
        reflectedLight.indirectSpecular *= glint;
        reflectedLight.directSpecular *= smoothstep(0.1, 0.6, open);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= open;
          clearcoatSpecularDirect *= smoothstep(0.1, 0.6, open);
        #endif
      }`);
    // What light shines through is seen into: deep in colour where it is
    // thick, pale and bright at its thin edges, with the room bent by it
    // inside. (In the gel material, not OPAQUE, what is behind it is added in
    // its own colour as it is drawn: see sweetMaterials; and so is what shines
    // off it, which is made that much less of.)
    fs = swap(fs, 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', /* glsl */ `
      if (sweetThrough > 0.0) {
        float thick = saturate(dot(geometryNormal, geometryViewDir));
        vec3 gel = pow(clamp(material.diffuseColor, 0.0003, 1.0), vec3(mix(0.5, 1.2, thick)));
        vec3 behind = irradiance * RECIPROCAL_PI * 0.6;
        #ifdef USE_ENVMAP
          vec3 bent = refract(-geometryViewDir, geometryNormal, 0.72);
          behind += getIBLRadiance(bent, bent, 0.4) * 0.9;
        #endif
        totalDiffuse = mix(totalDiffuse, totalDiffuse * 0.6 + gel * behind * mix(0.5, 1.0, vAo), sweetThrough);
        #ifndef OPAQUE
          totalDiffuse *= 0.72;
        #endif
      }
      #ifndef OPAQUE
        totalSpecular *= 0.6;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularDirect *= 0.6;
          clearcoatSpecularIndirect *= 0.6;
        #endif
      #endif
      vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;`);
    // Less of a toy's bright rim, and the brightest light rolled off.
    fs = swap(fs, 'uRimColor * uRim * toyRim', 'uRimColor * uRim * 0.4 * vAo * toyRim');
    fs = swap(fs, '#include <opaque_fragment>', `${ROLL_OFF}\n#include <opaque_fragment>`);
    // (Drawn straight on to the screen, at low quality, colours are mixed as
    // the eye sees them and not as light adds up, which would make a gel far
    // too bright.)
    fs = swap(fs, '#include <colorspace_fragment>', /* glsl */ `#include <colorspace_fragment>
      #ifndef OPAQUE
        if (linearToOutputTexel(vec4(0.5)).r > 0.6) gl_FragColor.rgb *= 0.72;
      #endif`);
    shader.fragmentShader = fs;
  }

  customProgramCacheKey() {
    return 'sweets';
  }
}

// Glass, and sugar boiled as clear as glass: next to nothing of its own to
// see but what shines off it, and more of it at its edges.
class GlassMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    super.onBeforeCompile(shader);
    let fs = shader.fragmentShader;
    fs = swap(fs, '#include <opaque_fragment>', /* glsl */ `
      {
        float edge = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.5);
        vec3 shine = max(outgoingLight - totalDiffuse * (1.0 - material.clearcoat * Fcc), 0.0);
        float body = opacity * (0.35 + 1.9 * edge);
        gl_FragColor = vec4(min(shine, vec3(1.0)) + diffuseColor.rgb * body * 0.75, min(1.0, body + 0.25 * max(shine.r, max(shine.g, shine.b))));
      }`);
    // (What it gives off is already as strong as it should be, on the screen
    // itself too: turned into the screen's colours, a faint shine laid over
    // what is there would be a bright one.)
    fs = swap(fs, '#include <premultiplied_alpha_fragment>', '');
    fs = swap(fs, '#include <colorspace_fragment>', '');
    shader.fragmentShader = fs;
  }

  customProgramCacheKey() {
    return 'sweets-glass';
  }
}

// What food is made of, whatever it is, and what is a gel (gummies, grapes:
// something of what is behind them shows): it is drawn as itself and itself
// times what is there already, so a white plate shows red through a red gummy.
// In a picture of its own, with nothing behind it, it is as good as solid.
export const FOOD = { color: '#ffffff', vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 0.75 };
export const GEL = { ...FOOD, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

// The materials of all the sweets there are, lit by the studio as every toy
// is: what is solid, what flows (a fountain's chocolate), what is a gel, and
// what is clear (a glass, a jar, a shell of sugar).
export function sweetMaterials() {
  return {
    solid: litByStudio(new SweetMaterial(FOOD)),
    flow: litByStudio(new SweetMaterial({ ...FOOD, defines: { SWEET_FLOW: '' } })),
    gel: litByStudio(new SweetMaterial(GEL)),
    clear: litByStudio(new GlassMaterial({ color: '#eaf4f6', metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1, transparent: true, opacity: 0.12, premultipliedAlpha: true, depthWrite: false })),
  };
}
