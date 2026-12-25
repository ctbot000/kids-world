// What every special brick (shared/special.js) has in common to be drawn:
// many of a kind at once (instanced), each in its own place, lit as the
// blocks round it are. A toy brick's light is worked out corner by corner
// (render/mesher.js faceLight); so is theirs, and goes along with each as
// numbers for its shader: how much of the sky and of the lamps reaches each
// corner of each side, and how deep in a corner it is.
import * as THREE from '../../../vendor/three.module.js';
import { AIR, LAVA, OPAQUE, SPECIAL, STONE, WATER } from '../../shared/blocks.js';
import { hash3 } from '../../shared/rng.js';
import { LIGHT_GLSL, SNOW_GLSL } from '../block-light.js';
import { toyFinish } from '../toon.js';

// The island's light as it is now, set each frame (Terrain.setLighting): what
// the blocks' own shaders go by.
const NAMES = ['uDaylight', 'uSunColor', 'uLampColor', 'uAmbient', 'uFogColor', 'uFogNear', 'uFogFar', 'uTime', 'uNearFade', 'uSnow'];
export const brickLight = Object.fromEntries(NAMES.map((k) => [k, { value: k.endsWith('Color') || k === 'uAmbient' ? new THREE.Color(1, 1, 1) : 0 }]));
export function lightBricks(uniforms) {
  for (const k of NAMES) {
    const { value } = uniforms[k];
    if (value.isColor) brickLight[k].value.copy(value);
    else brickLight[k].value = value;
  }
}
// Broad daylight, for a picture of one on its own (Renderer.portrait), and
// back to the island's: what it gives is called afterwards.
export function brickStudio() {
  const was = Object.fromEntries(NAMES.map((k) => [k, brickLight[k].value.isColor ? brickLight[k].value.clone() : brickLight[k].value]));
  Object.assign(brickLight.uDaylight, { value: 1 });
  brickLight.uSunColor.value.set(1, 1, 1);
  Object.assign(brickLight.uFogNear, { value: 1e4 });
  Object.assign(brickLight.uFogFar, { value: 2e4 });
  brickLight.uNearFade.value = 0;
  brickLight.uSnow.value = 0;
  return () => {
    for (const k of NAMES) {
      if (was[k].isColor) brickLight[k].value.copy(was[k]);
      else brickLight[k].value = was[k];
    }
  };
}

export const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`special bricks: three.js no longer has "${from.slice(0, 60)}"`);
  return text.replace(from, () => to);
};

// ---------------------------------------------------------------- where each is

const AXES = [0, 1, 2];
// Its six sides, +x -x +y -y +z -z, and the four corners of each: along the
// next axis after the side's own (0 or 1), and along the one after that.
const SIDES = AXES.flatMap((i) => [1, -1].map((s) => ({ n: AXES.map((k) => (k === i ? s : 0)), j: (i + 1) % 3, k: (i + 2) % 3 })));

// The block at a cell, as the island's edge is drawn: past it, the sea bed.
function around(world) {
  const { D, H, W, blocks, sea } = world;
  const wet = world.theme === 'volcano' ? LAVA : WATER;
  return (x, y, z) => {
    if (y < 0) return STONE;
    if (y >= H) return AIR;
    if (x < 0 || z < 0 || x >= W || z >= D) return y <= sea ? (y < sea ? STONE : wet) : AIR;
    return blocks[(x * D + z) * H + y];
  };
}

// Whether anything of the one at [x, y, z] is to be seen: not with a block (or
// another of these) against every side.
export function inSight(at, x, y, z) {
  return SIDES.some(({ n }) => {
    const id = at(x + n[0], y + n[1], z + n[2]);
    return !OPAQUE[id] && !SPECIAL[id];
  });
}

// The light at each corner of each side of the one at [x, y, z], into `out`
// (12 whole numbers) from `o`. Each corner is 16 bits of them: the sky's light
// and the lamps', in quarters of a level, and how open it is (0 to 3).
const corners = new Float32Array(SIDES.length * 4 * 3);
export function litSides(at, light, x, y, z, out, o) {
  let best = [0, 0];
  const covered = [];
  for (const [s, { n, j, k }] of SIDES.entries()) {
    const f = [x + n[0], y + n[1], z + n[2]];
    covered[s] = OPAQUE[at(...f)] === 1;
    for (let c = 0; c < 4; c++) {
      const a = [...f];
      a[j] += c & 1 ? 1 : -1;
      const b = [...f];
      b[k] += c & 2 ? 1 : -1;
      const ab = [...a];
      ab[k] = b[k];
      const [s1, s2] = [OPAQUE[at(...a)], OPAQUE[at(...b)]];
      const s3 = s1 && s2 ? 1 : OPAQUE[at(...ab)];
      let [sky, lamp, count] = [0, 0, 0];
      for (const [shut, p] of [[covered[s], f], [s1, a], [s2, b], [s3, ab]]) {
        if (shut) continue;
        sky += light.skyAt(...p);
        lamp += light.lampAt(...p);
        count++;
      }
      const i = (s * 4 + c) * 3;
      corners[i] = count ? sky / count : 0;
      corners[i + 1] = count ? lamp / count : 0;
      corners[i + 2] = s1 && s2 ? 0 : 3 - (s1 + s2 + s3);
      if (!covered[s]) best = [Math.max(best[0], corners[i]), Math.max(best[1], corners[i + 1])];
    }
  }
  for (let s = 0; s < 6; s++) {
    for (let c = 0; c < 4; c += 2) {
      let two = 0;
      for (const [k, shift] of [[c, 0], [c + 1, 16]]) {
        const i = (s * 4 + k) * 3;
        // (Against a block: only the worn edge there is seen, down in the
        // groove between them.)
        const [sky, lamp, open] = covered[s] ? [best[0] * 0.8, best[1] * 0.8, 0] : [corners[i], corners[i + 1], corners[i + 2]];
        two += (Math.round(sky * 4) | (Math.round(lamp * 4) << 6) | (open << 12)) * 2 ** shift;
      }
      out[o + s * 2 + c / 2] = two;
    }
  }
}

// Those at `cells` ([x, y, z] each) of an island, as numbers for the shader:
// spot (the middle of its cell, and a number all its own, 0 to 1) and lit.
export function layOut(world, light, cells) {
  const at = around(world);
  const spot = new Float32Array(cells.length * 4);
  const lit = new Uint32Array(cells.length * 12);
  for (const [i, [x, y, z]] of cells.entries()) {
    spot.set([x + 0.5, y + 0.5, z + 0.5, hash3(73, x, y, z)], i * 4);
    litSides(at, light, x, y, z, lit, i * 12);
  }
  return { spot, lit };
}
// One on its own, out in the open. (Its number is over 1: it is in nobody's
// way, so it is seen from however near.)
const OPEN = 60 | (3 << 12);
export const alone = (own = 1.417) => ({ spot: new Float32Array([0, 0, 0, own]), lit: new Uint32Array(12).fill(OPEN + OPEN * 65536) });

export const seen = (world) => {
  const at = around(world);
  return (x, y, z) => inSight(at, x, y, z);
};

// Many of one shape (`base`, a geometry kept by whoever made it), each where
// and as lit as layOut says. Let go of with drop().
export function many(base, { spot, lit }) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a);
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
  const three = new THREE.InstancedInterleavedBuffer(lit, 12);
  for (const [i, k] of ['litA', 'litB', 'litC'].entries()) g.setAttribute(k, new THREE.InterleavedBufferAttribute(three, 4, i * 4));
  g.instanceCount = spot.length / 4;
  if (base.drawRange.count !== Infinity) g.setDrawRange(base.drawRange.start, base.drawRange.count);
  return g;
}
// (Letting go of a geometry frees all it holds, so what is shared is taken
// out of it first.)
export function drop(g) {
  for (const k of Object.keys(g.attributes)) if (!/^(spot|lit[ABC])$/.test(k)) g.deleteAttribute(k);
  g.setIndex(null);
  g.dispose();
}

// ---------------------------------------------------------------- their shader

const VERT_PARS = /* glsl */ `
  attribute vec4 spot;
  attribute uvec4 litA;
  attribute uvec4 litB;
  attribute uvec4 litC;
  // Where on the brick (its middle at the origin) and which way it faces
  // there, a number all its own, and the light: the sky's, the lamps', and how
  // open it is.
  varying vec3 vBrick;
  varying vec3 vBrickN;
  flat varying float vBrickOwn;
  varying vec3 vBrickLit;
  vec3 brickCorner(uint v) { return vec3(float(v & 63u), float((v >> 6) & 63u), float((v >> 12) & 3u)) / vec3(60.0, 60.0, 3.0); }
  vec3 brickSide(int side, vec2 at) {
    uvec4 four = side < 2 ? litA : side < 4 ? litB : litC;
    uvec2 two = (side & 1) == 0 ? four.xy : four.zw;
    return mix(mix(brickCorner(two.x & 65535u), brickCorner(two.x >> 16), at.x), mix(brickCorner(two.y & 65535u), brickCorner(two.y >> 16), at.x), at.y);
  }
`;
const VERT = /* glsl */ `
  {
    vBrick = position;
    vBrickN = normal;
    vBrickOwn = spot.w;
    vec3 way = abs(normal);
    int i = way.y >= way.x && way.y >= way.z ? 1 : way.x >= way.z ? 0 : 2;
    // (The stud on it is lit as its top is.)
    if (position.y > 0.47 && max(abs(position.x), abs(position.z)) < 0.27) i = 1;
    vBrickLit = brickSide(i * 2 + (normal[i] < 0.0 ? 1 : 0), clamp(vec2(position[(i + 1) % 3], position[(i + 2) % 3]) + 0.5, 0.0, 1.0));
    transformed += spot.xyz;
  }
`;
const FRAG_PARS = /* glsl */ `
  varying vec3 vBrick;
  varying vec3 vBrickN;
  flat varying float vBrickOwn;
  varying vec3 vBrickLit;
  float brickHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
`;

// The light three has worked out (the sun, the sky, the studio's), made what
// the blocks round it get: less where little of the sky is seen, and the
// lamps' where they are.
const TOY_LIGHT = /* glsl */ `
  // How much of the daylight there is by these levels, and of the lamps' (no
  // more than the dark of night leaves out).
  vec3 brickDay(float sky) { return uSunColor * uDaylight * curve(sky); }
  vec3 brickGlow(float sky, float lamp) {
    float day = uDaylight * curve(sky);
    return max(uLampColor * pow(curve(lamp), 1.25) * (1.0 - 0.8 * day), uAmbient * (1.0 - day));
  }
`;
const TOY_LIT = /* glsl */ `
  {
    vec3 day = brickDay(vBrickLit.x);
    vec3 glow = brickGlow(vBrickLit.x, vBrickLit.y);
    float open = mix(0.52, 1.0, vBrickLit.z);
    // (The toys' sun and sky are never as low as the blocks' at night.)
    float fair = 4.1 / (1.85 + 2.25 * clamp((uStudio - 0.3) / 0.7, 0.0, 1.0));
    reflectedLight.directDiffuse *= day * fair * open;
    reflectedLight.directSpecular *= day * fair * open;
    irradiance *= (day * fair + glow) * open;
    vec3 round = (day + glow) * open / max(uStudio, 0.001);
    iblIrradiance *= round;
    radiance *= round;
    clearcoatRadiance *= round;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularDirect *= day * fair * open;
    #endif
    brickRound = round;
  }
`;
// On a Real Island its own light has been at work already (life/light.js);
// but nothing there shines back a room lit by lamps, as metal and glass do.
// (And the sky it shines back is a clear one down to the ground: the trees
// along the edge of it, and the light and dark of the ground, are put in
// here, or there would be next to nothing to see in polished gold.)
const LIFE_LIGHT = /* glsl */ `
  float brickScene(vec3 d, float rough) {
    float a = atan(d.z, d.x);
    float soft = 0.03 + rough * 0.3;
    float ridge = 0.17 + 0.07 * sin(a * 3.0 + 1.0) + 0.045 * sin(a * 7.0 + 2.0) + 0.03 * sin(a * 17.0) + 0.015 * sin(a * 41.0);
    float trees = smoothstep(-0.02 - soft, 0.02, d.y) * smoothstep(ridge + soft, ridge - soft, d.y);
    vec2 at = d.xz / max(-d.y, 0.08);
    float ground = 1.0 + 0.45 * smoothstep(0.0, 0.2, -d.y) * (sin(at.x * 2.1 + 0.7) * sin(at.y * 1.7) + 0.5 * sin(at.x * 5.3) * sin(at.y * 4.9 + 1.0)) * (1.0 - rough);
    return mix(d.y < 0.0 ? ground : 1.12, 0.34, trees * (1.0 - 0.4 * rough));
  }
  // And indoors, a room: a lamp overhead, two walls lighter than the others,
  // a dark floor.
  float brickRoom(vec3 d, float rough) {
    float soft = 0.03 + rough * 0.5;
    float wall = (0.13 + 0.12 * smoothstep(-0.7, 0.7, d.y)) * mix(0.5, 1.3, smoothstep(-soft, soft, abs(d.x) - abs(d.z)));
    wall = mix(wall, 0.05, smoothstep(-0.45 + soft, -0.45 - soft, d.y));
    vec2 at = d.xz / max(d.y, 0.02) - vec2(0.3, -0.24);
    float lamp = smoothstep(0.5 + soft * 2.0, 0.5 - soft, length(at)) * step(0.0, d.y);
    return wall + lamp * mix(2.4, 0.7, smoothstep(0.0, 0.6, rough));
  }
`;
const LIFE_LIT = /* glsl */ `
  {
    float open = mix(0.4, 1.0, vBrickLit.z);
    vec3 back = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
    vec3 lamps = lampShare(lifeLevel.y) * brickRoom(back, material.roughness);
    radiance = radiance * open * brickScene(back, material.roughness) + lamps;
    clearcoatRadiance = clearcoatRadiance * open + lamps;
    iblIrradiance *= open;
    irradiance *= open;
    brickRound = vec3(skyShare(lifeLevel.x) * open);
  }
`;

// What makes a toy material's shader (render/toon.js) one for many bricks at
// once, lit as blocks are. Called once all else is done to it. inside: more
// GLSL, with the light worked out but nothing yet lit by it (brickRound: how
// much of what is all round is seen here).
export function brickShader(shader, { inside = '' } = {}) {
  const life = toyFinish.key === 'life';
  shader.vertexShader = swap(swap(shader.vertexShader, '#include <common>', `#include <common>\n${VERT_PARS}`), '#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
  let f = shader.fragmentShader;
  if (life) {
    f = swap(f, '#include <common>', `#include <common>\n${FRAG_PARS}\n${LIFE_LIGHT}`);
    f = swap(f, '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vBrickOwn < 1.0) dissolve(vLife);');
  } else {
    Object.assign(shader.uniforms, brickLight);
    f = swap(f, '#include <common>', `#include <common>\n${FRAG_PARS}\n${LIGHT_GLSL}\n${SNOW_GLSL}\n${TOY_LIGHT}`);
    f = swap(f, '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vBrickOwn < 1.0) nearFade(vViewPosition.z);');
    // Snow lies on it as it does on the blocks, and the haze is before it.
    f = swap(f, '#include <opaque_fragment>', /* glsl */ `
      if (uSnow > 0.0) {
        vec3 lying = max(brickDay(vBrickLit.x), brickGlow(vBrickLit.x, vBrickLit.y)) * mix(0.8, 1.0, vBrickLit.z);
        outgoingLight = snowy(outgoingLight, lying, snowCover(vBrick + 0.5 + floor(vBrickOwn * vec3(97.0, 0.0, 61.0)), vBrickLit.x, vBrick.y > 0.505));
      }
      outgoingLight = fogged(outgoingLight, vViewPosition.z);
      #include <opaque_fragment>`);
  }
  f = swap(f, '#include <lights_fragment_end>', `vec3 brickRound;\n${life ? LIFE_LIT : TOY_LIT}\n${inside}\n#include <lights_fragment_end>`);
  shader.fragmentShader = f;
}

// A toy material of any kind, made one for many bricks at once.
export function asBricks(m, options) {
  const { customProgramCacheKey: key, onBeforeCompile: before } = m;
  m.onBeforeCompile = function (shader, gl) {
    before.call(this, shader, gl);
    brickShader(shader, options);
  };
  m.customProgramCacheKey = function () {
    return `${key.call(this)}|bricks|${toyFinish.key}`;
  };
  return m;
}

// What casts their shadows (three draws them again for that, with this).
export function brickDepth() {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 spot;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += spot.xyz;');
  };
  m.customProgramCacheKey = () => 'special bricks depth';
  return m;
}
