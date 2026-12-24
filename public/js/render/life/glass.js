// Glass on a Real Island (render/life/): clear panes with the sky and the sun
// in them, more so the flatter you look along them, and coloured jelly.
// Also what has a picture of its own on it (a door's number, a sign), printed
// on card or enamel.
import * as THREE from '../../../vendor/three.module.js';
import { living } from './light.js';

// aTint: a colour, and how much of what is behind it that hides.
export function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.045, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide, envMapIntensity: 1.25 });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTint;\nvarying vec4 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTint;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = pow(vTint.rgb, vec3(2.2));')
      .replace('#include <normal_fragment_maps>', `
        // (No pane is quite flat, and jelly less than any.)
        float jelly = step(0.7, vTint.a);
        vec3 along = step(abs(inverseTransformDirection(normal, viewMatrix)), vec3(0.5));
        normal = normalize(normal + (viewMatrix * vec4(sin(vLife.yzx * 2.7 + 1.3) * cos(vLife.zxy * 3.9), 0.0)).xyz * mix(0.012, 0.13, jelly));
        // (Alone in its picture, a cube of jelly is round at its edges.)
        vec3 round_ = fract(vLife) * 2.0 - 1.0;
        round_ *= pow(abs(round_), vec3(7.0)) * along * jelly * (1.0 - uLife);
        normal = normalize(normal + (viewMatrix * vec4(round_, 0.0)).xyz * 0.9);`)
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `
        float edgeOn = 0.04 + 0.96 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 5.0);
        float hides = vTint.a;
        // (Light goes round inside jelly, and comes out brightest where it is
        // thin, and in slow clouds.)
        float cloud = sin(vLife.x * 3.1 + sin(vLife.y * 4.3)) * sin(vLife.y * 3.7 + sin(vLife.z * 3.3)) * sin(vLife.z * 2.9 + sin(vLife.x * 3.9));
        vec3 glow = totalDiffuse * (0.82 + 0.3 * cloud + 1.5 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.0));
        vec3 outgoingLight = mix(totalDiffuse, glow, jelly) * hides + totalSpecular;
        // (In its picture, a window's light on it.)
        float across = dot(fract(vLife), vec3(1.0, 1.0, -1.0) * along);
        outgoingLight += (1.0 - uLife) * (1.0 - jelly) * (0.34 * smoothstep(0.09, 0.07, abs(across - 0.86)) + 0.26 * smoothstep(0.04, 0.02, abs(across - 1.04)));
        diffuseColor.a = hides + (1.0 - hides) * edgeOn;`);
  };
  m.customProgramCacheKey = () => 'life glass';
  return living(m);
}

export function glassGeometry(p) {
  if (!p.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
  g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(p.tint), 4, true));
  g.setIndex(p.idx);
  return g;
}

// Faces with one of the toy box's own pictures on them (render/atlas.js):
// tiles, the stack of them.
export function printMaterial(tiles) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tTiles = { value: tiles };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aPrint;\nattribute vec4 aTint;\nvarying vec3 vPrint;\nvarying vec4 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPrint = aPrint;\nvTint = aTint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray tTiles;\nvarying vec3 vPrint;\nvarying vec4 vTint;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = texture(tTiles, vPrint).rgb * pow(vTint.rgb, vec3(2.2)) * 0.86;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vTint.a * 3.0;');
  };
  m.customProgramCacheKey = () => 'life print';
  return living(m);
}
