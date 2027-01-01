// What the Catching Sticks machine and its room are made of (stage.js):
// carpet, painted panels, wood, powder-coated steel, foam, painted once by the
// GPU from formulas (life/textures.js); and the light on them. The room
// stands still, so how light falls in it was worked out beforehand
// (light.webp, scripts/sticks-light.mjs); what moves about in it darkens the
// floor and the walls round it, and the lights on the machine tint them.
import * as THREE from '../../../vendor/three.module.js';
import { SURFACE_GLSL, surfaces } from '../life/textures.js';
import { LIGHT } from './plan.js';

// Each surface: how wide its picture lies (metres), how high its highest
// point stands (as a share of that), and how it is painted.
const LIST = {
  // Cut-pile carpet, trodden flat: tufts of a few near colours, pressed this
  // way and that.
  carpet: { wide: 0.62, deep: 0.006, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 9.0, 3), fbm(uv + 0.4, 9.0, 3)) * 0.012;
    vec3 a = stones(q, 92.0, 1.0, 3.0);
    vec3 b = stones(q + 0.31, 148.0, 1.0, 41.0);
    float trod = fb(uv + 0.2, 4.0, 5);
    float fine = fb(uv, 120.0, 3);
    m.h = a.x * 0.5 + b.x * 0.32 + trod * 0.12 + fine * 0.1;
    float t = a.y * 0.55 + b.y * 0.45;
    m.c = tone(hex(0x85775f), hex(0x978870), hex(0xa99b81), sat(t * 0.8 + 0.1));
    m.c = mix(m.c, hex(0x665a48), step(0.94, b.y) * 0.5);
    m.c = mix(m.c, hex(0xc4b89f), step(0.95, a.y) * 0.35);
    m.c *= (0.8 + 0.24 * m.h) * (0.92 + 0.16 * trod);
    m.r = 1.0;
    m.m = 0.0;
    return m;` },
  // White panels, rolled with paint.
  panel: { wide: 0.5, deep: 0.0016, glsl: `
    M m;
    float a = fb(uv, 60.0, 4);
    float b = fb(uv + 0.5, 5.0, 4);
    m.h = a * 0.8 + b * 0.2;
    m.c = hex(0xeeeef0) * (0.975 + 0.035 * b + 0.015 * a);
    m.r = 0.52 + 0.1 * a;
    m.m = 0.0;
    return m;` },
  // Birch veneer under matt varnish: long fine streaks up the sheet, a wave
  // through them here and there.
  birch: { wide: 0.9, deep: 0.0009, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv * vec2(1.0, 1.0), 2.0, 3) * 0.05, 0.0);
    float long_ = 0.0;
    float w = 0.0;
    for (int i = 0; i < 4; i++) {
      float f = 18.0 * pow(2.0, float(i));
      float g = gnoise(vec2(q.x * f, q.y * f * 0.0625 * 1.0 + 3.0 * float(i)), vec2(f, max(1.0, floor(f * 0.0625))));
      long_ += g * pow(0.62, float(i));
      w += pow(0.62, float(i));
    }
    long_ = long_ / w * 0.5 + 0.5;
    float pore = gnoise(vec2(uv.x * 420.0, uv.y * 26.0), vec2(420.0, 26.0)) * 0.5 + 0.5;
    float cloud = fb(uv + 0.27, 3.0, 4);
    m.c = tone(hex(0xab8a64), hex(0xbb9a73), hex(0xc8a985), sat(long_ * 0.95 + cloud * 0.3 - 0.13));
    m.c *= 1.0 - 0.1 * smoothstep(0.72, 0.9, pore);
    m.h = long_ * 0.5 + pore * 0.5;
    m.r = 0.5 + 0.08 * long_;
    m.m = 0.0;
    return m;` },
  // Powder-coated steel: a fine orange peel, black.
  coat: { wide: 0.11, deep: 0.0032, glsl: `
    M m;
    float a = fb(uv, 26.0, 2);
    float b = fb(uv + 0.37, 60.0, 2);
    m.h = a * 0.75 + b * 0.25;
    m.c = vec3(0.5) * (0.97 + 0.06 * b);
    m.r = 0.5;
    m.m = 0.0;
    return m;` },
  // The same where people tread on it: scuffed grey, scratched, dust in it.
  trodden: { wide: 0.52, deep: 0.0011, glsl: `
    M m;
    float a = fb(uv, 110.0, 2);
    float dust = smoothstep(0.44, 0.78, fb(uv + 0.11, 5.0, 6));
    float rub = smoothstep(0.55, 0.85, fb(uv + 0.63, 11.0, 5));
    vec4 s = strokes(uv, 7.0, 1.5, 0.012, 0.5, 5.0);
    vec4 t = strokes(uv + 0.4, 13.0, 0.9, 0.016, 0.3, 77.0);
    float scratch = max(step(0.001, s.x) * step(0.55, s.y) * (1.0 - abs(s.z)), step(0.001, t.x) * step(0.72, t.y) * (1.0 - abs(t.z)) * 0.7);
    vec3 c = worley(uv, 34.0, 1.0);
    float chip = step(0.965, c.z) * smoothstep(0.26, 0.16, c.x);
    m.h = a * 0.6 + 0.4 - chip * 0.3;
    m.c = vec3(0.5) * (1.0 + dust * 0.75 + rub * 0.35);
    m.c = mix(m.c, vec3(1.9), scratch * 0.75);
    m.c = mix(m.c, vec3(4.2), chip * 0.8);
    m.r = 0.5 + 0.1 * dust - 0.06 * rub;
    m.m = 0.0;
    return m;` },
  // Foam rubber, its skin finely pitted.
  foam: { wide: 0.07, deep: 0.005, glsl: `
    M m;
    vec3 c = worley(uv, 46.0, 1.0);
    vec3 d = worley(uv + 0.2, 21.0, 1.0);
    float a = fb(uv, 12.0, 4);
    float pit = smoothstep(0.34, 0.1, c.x) * step(0.45, c.z) + smoothstep(0.2, 0.08, d.x) * step(0.8, d.z);
    m.h = 0.75 + a * 0.2 - pit * 0.5;
    m.c = vec3(0.5) * (0.9 + 0.3 * a) * (1.0 - 0.45 * sat(pit));
    m.r = 0.5;
    m.m = 0.0;
    return m;` },
};
export const LAYER = Object.fromEntries(Object.keys(LIST).map((k, i) => [k, i]));
const WIDE = Object.values(LIST).map((r) => r.wide);

let painted = null;
export function pictures(gl, size) {
  if (painted?.size === size && painted.gl === gl) return painted;
  painted?.dispose();
  painted = Object.assign(surfaces(gl, Object.values(LIST), size), { size, gl });
  return painted;
}
export function freePictures() {
  painted?.dispose();
  painted = null;
}

// What everything in the room goes by, set each frame (stage.js).
export const MOST_BODIES = 18;
export const MOST_STICKS = 10;
export const room = {
  tSurf: { value: null },
  tSurfRelief: { value: null },
  tLight: { value: null },
  // Which way most of the light comes from, for the relief of things.
  uLampWay: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() },
  // How strong the room's light is (the lamps' own: 1), as a camera has it.
  uExpose: { value: 1 },
  // What stands and lies about, as capsules: two ends and how thick
  // (stage.js): the people's parts, then the sticks.
  uBodies: { value: Array.from({ length: MOST_BODIES * 2 }, () => new THREE.Vector4(0, -9, 0, 0)) },
  uBodyCount: { value: 0 },
  uRods: { value: Array.from({ length: MOST_STICKS * 2 }, () => new THREE.Vector4(0, -9, 0, 0)) },
  uRodCount: { value: 0 },
  // The colour of the lights round the arc now, as bright as they shine.
  uArcLight: { value: new THREE.Vector3() },
};

// Shadows and dark corners of what moves: how much light is left at p, facing
// n. a: of the lamps' (soft, as of something wide), b: of all the rest.
const SHADES = /* glsl */ `
  uniform vec4 uBodies[${MOST_BODIES * 2}];
  uniform int uBodyCount;
  uniform vec4 uRods[${MOST_STICKS * 2}];
  uniform int uRodCount;
  uniform vec3 uLampWay;
  // The nearest a ray from p towards w passes by the line from a to b, as an
  // angle; and how near p itself is to it.
  vec2 pastOne(vec3 p, vec3 n, vec3 w, vec3 a, vec3 b, float r, float soft) {
    vec3 ba = b - a;
    vec3 pa = p - a;
    float baba = dot(ba, ba);
    float oad = dot(pa, w);
    float dba = dot(w, ba);
    float oaba = dot(pa, ba);
    vec2 th = vec2(dba * oaba - oad * baba, oaba - oad * dba) / max(baba - dba * dba, 1e-5);
    th = vec2(max(th.x, 1e-3), clamp(th.y, 0.0, 1.0));
    float d = length(pa + w * th.x - ba * th.y) - r;
    float lit = smoothstep(-soft, soft, d / th.x);
    // (Thinner than the lamp is wide from here: only some of it is hidden.)
    lit = mix(1.0, lit, clamp(1.5 * r / (soft * th.x + 1e-4), 0.0, 1.0));
    float h = clamp(oaba / baba, 0.0, 1.0);
    vec3 to = ba * h - pa;
    float l2 = dot(to, to);
    float l = sqrt(l2);
    float o = max(0.0, dot(to, n) / l * 0.8 + 0.2) * min(1.0, r * r / l2 + 0.35 * r / l * smoothstep(8.0 * r, 0.0, l));
    return vec2(lit, 1.0 - clamp(o, 0.0, 0.92));
  }
  vec2 shadesAt(vec3 p, vec3 n) {
    vec2 s = vec2(1.0);
    // (Too far off for any of them to tell.)
    vec3 c = p - vec3(0.0, 0.9, 0.0) - uLampWay * min(0.0, dot(p - vec3(0.0, 0.9, 0.0), uLampWay));
    if (dot(c, c) > 2.0) return s;
    for (int i = 0; i < uBodyCount; i++) s *= pastOne(p, n, uLampWay, uBodies[i * 2].xyz, uBodies[i * 2 + 1].xyz, uBodies[i * 2].w, 0.24);
    for (int i = 0; i < uRodCount; i++) s *= pastOne(p, n, uLampWay, uRods[i * 2].xyz, uRods[i * 2 + 1].xyz, uRods[i * 2].w, 0.24);
    return mix(s, vec2(1.0), smoothstep(1.2, 2.0, dot(c, c)));
  }
`;

const ROOM_VERT = /* glsl */ `
  vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vPlace = aPlace;
`;
const sheetOf = (s) => ({
  // From the two measures along the surface to where it is in the picture.
  scale: new THREE.Vector4(s.w / (s.u1 - s.u0) / LIGHT.width, s.h / (s.v1 - s.v0) / LIGHT.height, (s.x - (s.u0 * s.w) / (s.u1 - s.u0)) / LIGHT.width, (s.y - (s.v0 * s.h) / (s.v1 - s.v0)) / LIGHT.height),
  edge: new THREE.Vector4((s.x - 1) / LIGHT.width, (s.y - 1) / LIGHT.height, (s.x + s.w + 1) / LIGHT.width, (s.y + s.h + 1) / LIGHT.height),
});

// A surface of the room's. Its shape has, at each point, how far along the
// surface it is both ways (aPlace xy, in the room's own measures). sheet: which
// part of the light's picture is its; layer: what it is made of; gloss: 0 for
// what shines nothing back.
export function roomMaterial(layer, sheet, { color = '#ffffff', rough = 1, turned = false, shades = 1, map = null, tint = 1, gloss = 1, unevenly = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, map });
  const at = sheetOf(LIGHT[sheet]);
  const own = { uSheet: { value: at.scale }, uSheetEdge: { value: at.edge }, uLayer: { value: LAYER[layer] ?? -1 }, uWide: { value: WIDE[LAYER[layer]] ?? 1 }, uRough: { value: rough }, uTint: { value: tint } };
  m.defines = { ...m.defines, SHADES: shades, GLOSS: gloss, ...(turned ? { TURNED: 1 } : {}) };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, room, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPlace;\nvarying vec3 vPlace;\nvarying vec3 vAt;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${ROOM_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${SURFACE_GLSL}
        ${SHADES}
        uniform sampler2DArray tSurf;
        uniform sampler2DArray tSurfRelief;
        uniform sampler2D tLight;
        uniform vec4 uSheet;
        uniform vec4 uSheetEdge;
        uniform float uLayer;
        uniform float uWide;
        uniform float uRough;
        uniform float uTint;
        uniform float uExpose;
        uniform vec3 uArcLight;
        varying vec3 vPlace;
        varying vec3 vAt;
        vec4 surfRelief;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        surfRelief = vec4(0.5, 0.5, 1.0, 0.498);
        if (uLayer > -0.5) {
          vec2 st = vPlace.xy / uWide;
          #ifdef TURNED
            st = st.yx;
          #endif
          vec4 s = texture(tSurf, vec3(st, uLayer));
          // (The same picture again, bigger and turned, so that it is not seen
          // to repeat.)
          vec4 s2 = texture(tSurf, vec3(mat2(0.36, 0.2, -0.2, 0.36) * st + 0.37, uLayer));
          diffuseColor.rgb *= fromS(s.rgb) * mix(1.0, dot(fromS(s2.rgb), vec3(0.33)) / max(0.02, dot(fromS(textureLod(tSurf, vec3(st, uLayer), 12.0).rgb), vec3(0.33))), 0.45);
          surfRelief = texture(tSurfRelief, vec3(st, uLayer));
          #ifdef TURNED
            surfRelief.xy = surfRelief.yx;
          #endif
        }
        ${unevenly}`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(surfRelief.b * uRough, 0.06, 1.0);')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          // Which way the surface's two measures run, seen from here.
          vec3 px = dFdx(-vViewPosition);
          vec3 py = dFdy(-vViewPosition);
          vec2 tx = dFdx(vPlace.xy);
          vec2 ty = dFdy(vPlace.xy);
          vec3 cx = cross(py, normal);
          vec3 cy = cross(normal, px);
          vec3 T = cx * tx.x + cy * ty.x;
          vec3 B = cx * tx.y + cy * ty.y;
          float big = max(dot(T, T), dot(B, B));
          if (big > 0.0) normal = normalize(normal + (T * (surfRelief.x * 2.0 - 1.0) + B * (surfRelief.y * 2.0 - 1.0)) / sqrt(big));
        }`,
      )
      // No lamp of the scene's shines on it: its light is in the picture.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_(POINT|SPOT|DIR|RECT_AREA|HEMI)_LIGHTS > 0 \)/g, '#if 0'))
      .replace(
        '#include <lights_fragment_maps>',
        /* glsl */ `
        {
          vec2 at = clamp(vPlace.xy * uSheet.xy + uSheet.zw, uSheetEdge.xy, uSheetEdge.zw);
          vec3 root = texture2D(tLight, at).rgb;
          root += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 200.0;
          vec3 lit = root * root * ${LIGHT.most.toFixed(3)};
          vec3 flatN = normalize(vPlaceN);
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          #if SHADES > 0
            vec2 shade = shadesAt(vAt + flatN * 0.002, flatN);
          #else
            vec2 shade = vec2(1.0);
          #endif
          float lean = 1.0 + 0.85 * (dot(wn, uLampWay) - dot(flatN, uLampWay));
          lit *= mix(1.0, shade.x, 0.5) * mix(1.0, shade.y, 0.85) * lean;
          // The lights round the arc, on what is near it: a half circle of them.
          vec3 m = vec3(vAt.x, vAt.y - 2.235, vAt.z);
          float r = length(m.xz);
          vec2 way = r > 1e-3 ? m.xz / r : vec2(0.0, -1.0);
          way.y = min(way.y, 0.0);
          way = normalize(way + vec2(0.0, -1e-3));
          vec3 to = vec3(way.x, 0.0, way.y) * 0.62 - m;
          float d2 = dot(to, to) + 0.05;
          lit += uArcLight * uTint * (0.25 + 0.75 * max(0.0, dot(flatN, to) / sqrt(d2))) / d2;
          irradiance += lit * uExpose * PI * ((surfRelief.a >= 0.499 ? (surfRelief.a - 0.5) * 2.0 : surfRelief.a * 2.008));
          #if GLOSS > 0 && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
            radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(dot(lit, vec3(0.33)) * 22.0, 0.0, 1.0);
          #endif
        }`,
      );
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlaceN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlaceN = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = `varying vec3 vPlaceN;\n${shader.fragmentShader}`;
  };
  m.customProgramCacheKey = () => `sticks-room|${shades}|${gloss}|${turned ? 1 : 0}|${unevenly}`;
  return m;
}

// What stands in the room and is lit as it stands (the machine, the sticks,
// the table): three's own material, by the light of the room all round it
// (environment) and one lamp with shadows; its surface laid on from three
// sides by its own measures.
export function thingMaterial(layer, { color = '#ffffff', rough = 1, metal = 0, deep = 1, shine = 1, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: metal, ...rest });
  const own = { uLayer: { value: LAYER[layer] ?? -1 }, uWide: { value: WIDE[LAYER[layer]] ?? 1 }, uRough: { value: rough }, uDeep: { value: deep }, uShine: { value: shine } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { tSurf: room.tSurf, tSurfRelief: room.tSurfRelief }, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;\nvarying vec3 vOwnN;\nvarying vec3 vOwnX;\nvarying vec3 vOwnY;\nvarying vec3 vOwnZ;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOwn = position;
        vOwnN = normal;
        mat3 ownMv = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          ownMv = ownMv * mat3(instanceMatrix);
        #endif
        vOwnX = ownMv[0];
        vOwnY = ownMv[1];
        vOwnZ = ownMv[2];`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${SURFACE_GLSL}
        uniform sampler2DArray tSurf;
        uniform sampler2DArray tSurfRelief;
        uniform float uLayer;
        uniform float uWide;
        uniform float uRough;
        uniform float uDeep;
        uniform float uShine;
        varying vec3 vOwn;
        varying vec3 vOwnN;
        varying vec3 vOwnX;
        varying vec3 vOwnY;
        varying vec3 vOwnZ;
        float ownRough;
        float ownShade;
        vec3 ownLean;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 w = pow(abs(normalize(vOwnN)), vec3(6.0));
          w /= w.x + w.y + w.z;
          vec3 p = vOwn / uWide;
          vec3 c = texture(tSurf, vec3(p.zy, uLayer)).rgb * w.x + texture(tSurf, vec3(p.xz, uLayer)).rgb * w.y + texture(tSurf, vec3(p.xy, uLayer)).rgb * w.z;
          vec4 rx = texture(tSurfRelief, vec3(p.zy, uLayer));
          vec4 ry = texture(tSurfRelief, vec3(p.xz, uLayer));
          vec4 rz = texture(tSurfRelief, vec3(p.xy, uLayer));
          vec4 r = rx * w.x + ry * w.y + rz * w.z;
          ownRough = r.b;
          ownShade = r.a * 2.0;
          vec2 a = (rx.xy * 2.0 - 1.0) * w.x;
          vec2 b = (ry.xy * 2.0 - 1.0) * w.y;
          vec2 d = (rz.xy * 2.0 - 1.0) * w.z;
          ownLean = (normalize(vOwnX) * (b.x + d.x) + normalize(vOwnY) * (a.y + d.y) + normalize(vOwnZ) * (a.x + b.y)) * uDeep;
          // (Painted round a middle grey, for any colour to be laid on it.)
          diffuseColor.rgb *= fromS(c) * 2.0;
        }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ownRough * 2.0 * uRough, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + ownLean);')
      // (How much of the room a surface this rough gives back, for a camera
      // that lets black be black.)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= uShine;\nreflectedLight.directSpecular *= uShine;');
  };
  m.customProgramCacheKey = () => 'sticks-thing';
  return m;
}
