// How light falls on a Real Island (render/life/index.js), on everything
// there is: one patch over three's own physical materials (living), for the
// ground, the leaves, the bricks, the animals and the people alike.
//
// The sun: shadows sharp near you (three's own map) and, further out, from a
// map of the whole island (FarShadow). The sky: from the blurred picture of
// it (atmosphere.js env), less where little of it is seen — under a roof, in
// a mine — by how much daylight reaches each block (shared/light.js, kept
// here as a picture in three dimensions, LightVolume), which holds the
// lamps' glow too. Then the weather: snow lying where it falls, wet stone
// and wet sand; and the air between, which far things fade into.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { SKY_GLSL } from './atmosphere.js';
import { SNOW_LIGHT } from './snow/matter.js';

const { ShaderChunk } = THREE;

// The far shadows where there are none. (Some picture of depths there has to
// be: with a shader that lacks one, the browser draws nothing at all.)
export const noShade = new THREE.DepthTexture(1, 1);
noShade.compareFunction = THREE.LessEqualCompare;
noShade.needsUpdate = true;

// What every material goes by, set each frame (index.js).
export const life = {
  // 1 on the island; 0 for a portrait, lit as in a studio.
  uLife: { value: 1 },
  uLifeTime: { value: 0 },
  uLightVol: { value: null },
  // (Its size in blocks, and where a point of the world is in it.)
  uVolSize: { value: new THREE.Vector3(1, 1, 1) },
  uVolMat: { value: new THREE.Matrix4() },
  uLampLight: { value: new THREE.Vector3(1, 0.6, 0.3) },
  // Out past its edge, on a sea bridge: where you are, and how lit by lamps
  // it is there (across.js).
  uGuest: { value: new THREE.Vector4() },
  tFar: { value: noShade },
  uFarMat: { value: new THREE.Matrix4() },
  uFarOn: { value: 0 },
  // Where the near shadows are drawn round, and how far out.
  uNearAt: { value: new THREE.Vector4(0, 0, 0, 40) },
  // How thick the haze is (per block), and how white the flash of lightning.
  uHaze: { value: new THREE.Vector2(0.001, 0) },
  // Under water: its colour far off, and how high its top is (w; 0: you are
  // not in it).
  uDive: { value: new THREE.Vector4() },
  uSnowy: { value: 0 },
  // How much of that lies on whoever moves about (finish.js).
  uDusting: { value: 1 },
  uWet: { value: 0 },
  // How much more of the light from all round is made out (at night).
  uFill: { value: 1 },
  // What is right in front of the camera dissolves (1), or not.
  uDissolve: { value: 1 },
  // The wind: which way, how hard, and the gusts' travel.
  uWindy: { value: new THREE.Vector4(0.8, 0.6, 0.5, 0) },
  uSunWay: { value: new THREE.Vector3(0, 1, 0) },
  uSunGlow: { value: new THREE.Vector3() },
  // The sky (atmosphere.js), for the haze.
  tSkyView: { value: null },
  uSunFlat: { value: new THREE.Vector2(1, 0) },
  uGrey: { value: new THREE.Vector4() },
};

export const LIFE_PARS = /* glsl */ `
  precision highp sampler3D;
  uniform float uLife;
  uniform float uLifeTime;
  uniform sampler3D uLightVol;
  uniform vec3 uVolSize;
  uniform mat4 uVolMat;
  uniform vec3 uLampLight;
  uniform vec4 uGuest;
  uniform sampler2DShadow tFar;
  uniform mat4 uFarMat;
  uniform float uFarOn;
  uniform vec4 uNearAt;
  uniform vec2 uHaze;
  uniform vec4 uDive;
  uniform float uSnowy;
  uniform float uDusting;
  uniform float uWet;
  uniform float uFill;
  uniform float uDissolve;
  uniform vec3 uSunWay;
  uniform vec3 uSunGlow;
  ${SKY_GLSL}
  // How much daylight and lamplight reach a place (0 to 1).
  vec2 levelsAt(vec3 p) {
    if (uLife < 0.5) return vec2(1.0, 0.0);
    vec3 uvw = (uVolMat * vec4(p, 1.0)).xyz;
    vec3 out_ = max(abs(uvw - 0.5) - 0.5, 0.0) * uVolSize;
    vec2 l = texture(uLightVol, uvw).rg;
    float past = clamp(max(out_.x, max(out_.y, out_.z)), 0.0, 1.0);
    return past > 0.0 ? mix(l, vec2(1.0, uGuest.w * smoothstep(9.0, 3.0, distance(p, uGuest.xyz))), past) : l;
  }
  float skyShare(float l) { return pow(0.83, (1.0 - l) * 15.0) * smoothstep(0.0, 0.12, l); }
  vec3 lampShare(float l) { return uLampLight * pow(0.76, (1.0 - l) * 15.0) * smoothstep(0.0, 0.1, l); }
  // The sun on the whole island, from far.
  float farShadow(vec3 p) {
    if (uFarOn < 0.5) return 1.0;
    vec3 c = (uFarMat * vec4(p, 1.0)).xyz;
    if (any(greaterThan(abs(c.xy - 0.5), vec2(0.497))) || c.z > 1.0) return 1.0;
    vec2 t = 1.0 / vec2(textureSize(tFar, 0));
    float s = 0.0;
    for (int i = 0; i < 4; i++) s += texture(tFar, vec3(c.xy + (vec2(float(i & 1), float(i >> 1)) - 0.5) * 1.5 * t, c.z));
    return s * 0.25;
  }
  float sunShare(float near_, vec3 p) {
    if (uLife < 0.5) return near_;
    float edge = smoothstep(uNearAt.w * 0.82, uNearAt.w, distance(p.xz, uNearAt.xz));
    if (edge <= 0.0) return near_;
    return mix(near_, farShadow(p), edge);
  }
  // What water swallows of each colour, a block.
  const vec3 SWALLOW = vec3(0.46, 0.085, 0.062);
  // The air between the camera and p, and the light in it.
  vec3 throughAir(vec3 col, vec3 p) {
    if (uLife < 0.5) return col;
    vec3 ray = p - cameraPosition;
    float d = length(ray);
    vec3 dir = ray / max(d, 1e-4);
    if (uDive.w > 0.0) {
      // (Water, if that is where you are: all the bluer the further off.)
      vec3 T = exp(-SWALLOW * d);
      return col * T * exp(-SWALLOW * max(0.0, uDive.w - p.y) * 0.5) + uDive.rgb * (1.0 - T) * (0.75 + 0.5 * dir.y);
    }
    float f = 1.0 - exp(-d * uHaze.x);
    vec3 air = skyAir(normalize(vec3(dir.x, max(dir.y, 0.015), dir.z)));
    air += uSunGlow * pow(max(dot(dir, uSunWay), 0.0), 8.0);
    return mix(col, air, f) + uHaze.y * vec3(0.7, 0.8, 1.0) * f;
  }
  // Fine even noise for each pixel (Jimenez's interleaved gradient noise).
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void dissolve(vec3 p) {
    if (uDissolve < 0.5 || uLife < 0.5) return;
    float along = -(viewMatrix * vec4(p, 1.0)).z;
    if (along < 2.4 && grain(gl_FragCoord.xy) > smoothstep(0.7, 2.4, along)) discard;
  }
  float lifeHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float lifeNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lifeHash(i), lifeHash(i + vec2(1, 0)), f.x), mix(lifeHash(i + vec2(0, 1)), lifeHash(i + vec2(1, 1)), f.x), f.y);
  }
`;

const VERT_PARS = 'varying vec3 vLife;\n';
export const LIFE_VERT = /* glsl */ `
  vec4 lifeAt = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    lifeAt = batchingMatrix * lifeAt;
  #endif
  #ifdef USE_INSTANCING
    lifeAt = instanceMatrix * lifeAt;
  #endif
  lifeAt = modelMatrix * lifeAt;
  vLife = lifeAt.xyz;
`;

// The surface as the weather has left it: snow lying on it, or rain
// running off it. (n: which way it faces, in the world.)
const WEATHERED = /* glsl */ `
  vec3 lifeN = inverseTransformDirection(normal, viewMatrix);
  vec2 lifeLevel = levelsAt(vLife + lifeN * LIFE_OFF);
  float lifeOpen = smoothstep(0.72, 0.95, lifeLevel.x) * uLife;
  #ifndef LIFE_DRY
  if (uWet > 0.001) {
    float wet = uWet * lifeOpen * (0.35 + 0.65 * smoothstep(-0.2, 0.7, lifeN.y));
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.62), vec3(1.0), diffuseColor.rgb), wet * smoothstep(0.25, 0.8, roughnessFactor));
    roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.28), wet * 0.75);
  }
  #ifdef LIFE_MOVES
    float coat = uSnowy * uDusting;
  #else
    float coat = uSnowy;
  #endif
  if (coat > 0.001) {
    float bumpy = lifeNoise(vLife.xz * 1.7) * 0.5 + lifeNoise(vLife.xz * 6.0 + 9.0) * 0.3 + lifeNoise(vLife.xz * 19.0) * 0.2;
    float lie = smoothstep(0.92 - coat * 0.75, 1.1 - coat * 0.7, lifeN.y * 0.72 + bumpy * 0.42) * smoothstep(0.0, 0.3, coat) * lifeOpen;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95) * (0.93 + 0.07 * bumpy), lie);
    roughnessFactor = mix(roughnessFactor, 0.72, lie);
    metalnessFactor *= 1.0 - lie;
  }
  #endif
`;

const SHADOW_CALL = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';

// three's sky light and reflections, less where little sky is seen, and
// the lamps'.
const SKYLIGHT = /* glsl */ `
  #include <lights_fragment_maps>
  {
    float seen = skyShare(lifeLevel.x);
    #if defined( USE_ENVMAP ) && defined( STANDARD )
      iblIrradiance *= seen * uFill;
      radiance *= mix(seen, 1.0, 0.06);
      #ifdef USE_CLEARCOAT
        clearcoatRadiance *= mix(seen, 1.0, 0.06);
      #endif
    #endif
    irradiance += lampShare(lifeLevel.y);
    #ifdef LIFE_SKIN
      // Light goes a little way into skin and comes out redder, most seen where
      // it only grazes it.
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.32, 0.9, 0.76), smoothstep(0.62, 0.02, dot(geometryNormal, directLight.direction)));
      #endif
      irradiance *= vec3(1.1, 0.98, 0.92);
    #endif
    #ifdef LIFE_HAIR
      // Hairs shine across, not along: a pale streak where the sun bounces off
      // them, and one of their own colour, lower, that has been through them.
      #if NUM_DIR_LIGHTS > 0
      {
        vec3 hairAlong = normalize(vFlow);
        vec3 hairHalf = normalize(directLight.direction + geometryViewDir);
        float off1 = dot(normalize(hairAlong + geometryNormal * (0.1 + 0.16 * (hairTone - 0.5))), hairHalf);
        float off2 = dot(normalize(hairAlong - geometryNormal * (0.12 - 0.22 * (hairTone - 0.5))), hairHalf);
        float lit = smoothstep(-0.1, 0.5, dot(geometryNormal, directLight.direction)) * (0.35 + 0.65 * hairTone);
        reflectedLight.directSpecular += directLight.color * lit * (0.028 * pow(max(0.0, 1.0 - off1 * off1), 60.0) + diffuseColor.rgb * 0.36 * pow(max(0.0, 1.0 - off2 * off2), 16.0));
      }
      #endif
    #endif
    #ifdef LIFE_SNOW
    ${SNOW_LIGHT}
    #endif
    #ifdef LIFE_THIN
      // Sunlight coming through a leaf from behind it, yellower for it.
      #if NUM_DIR_LIGHTS > 0
        float behind = saturate(-dot(geometryNormal, directLight.direction) * 0.8 + 0.2);
        float glare = pow(saturate(-dot(geometryViewDir, directLight.direction)), 5.0);
        reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.15, 1.2, 0.55) * (0.5 * behind + 1.5 * glare * (0.35 + 0.65 * behind));
      #endif
      irradiance += lampShare(lifeLevel.y) * 0.4;
    #endif
  }
`;

// Without a shadow map (the plainest picture): the sun shines wherever the
// far map lets it, but for deep inside.
const LIGHTS = ShaderChunk.lights_fragment_begin
  .replace(SHADOW_CALL, `sunShare( ${SHADOW_CALL.replace('getShadow', 'NEAR_SHADOW')}, vLife )`)
  .replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
		#ifndef USE_SHADOWMAP
			directLight.color *= uLife < 0.5 ? 1.0 : smoothstep( 0.12, 0.42, lifeLevel.x ) * farShadow( vLife );
		#endif`,
  );

// For a material whose edges are given by its alpha, sample by sample
// (alphaToCoverage): what is under it stays as solid as it was, or the page
// behind the canvas would show through along every leaf.
export function solidEdges(m) {
  return Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
}

// A shader of three's own physical (or standard) material made to live here.
export function lifePatch(shader, { extra = '' } = {}) {
  Object.assign(shader.uniforms, life);
  shader.vertexShader = (VERT_PARS + shader.vertexShader).replace('#include <fog_vertex>', `#include <fog_vertex>\n${LIFE_VERT}`);
  let f = shader.fragmentShader;
  if (!f.includes('#include <lights_fragment_begin>')) {
    // (A plain material: only the air in front of it.)
    shader.fragmentShader = `varying vec3 vLife;\n${LIFE_PARS}\n${f}`.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vLife);').replace('#include <fog_fragment>', '');
    return;
  }
  f = `varying vec3 vLife;\n#ifndef LIFE_OFF\n#define LIFE_OFF 0.55\n#endif\n#ifndef NEAR_SHADOW\n#define NEAR_SHADOW getShadow\n#endif\n${f}`
    .replace('#include <common>', `#include <common>\n${LIFE_PARS}`)
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n#ifdef LIFE_DISSOLVE\ndissolve(vLife);\n#endif')
    .replace('#include <lights_physical_fragment>', `${WEATHERED}\n${extra}\n#include <lights_physical_fragment>`)
    // (A normal come to nothing between two that are opposite would leave a
    // hole in the picture, which the glow round bright things blows up.)
    .replace('#include <lights_fragment_begin>', `normal = dot(normal, normal) > 0.2 ? normal : vec3(0.0, 0.0, 1.0);\n${LIGHTS}`)
    .replace('#include <lights_fragment_maps>', SKYLIGHT)
    .replace('#include <opaque_fragment>', 'outgoingLight = clamp(throughAir(outgoingLight, vLife), 0.0, 400.0);\n#include <opaque_fragment>')
    .replace('#include <fog_fragment>', '');
  shader.fragmentShader = f;
}

// A material of three's made to live on the island, whatever its own shader
// does first. extra: more GLSL for the surface, after the weather.
export function living(material, { extra = '', defines = {} } = {}) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.defines = { ...(material.defines ?? {}), ...defines };
  material.onBeforeCompile = function (shader, gl) {
    before.call(this, shader, gl);
    lifePatch(shader, { extra });
    // (Of what stands somewhere else than on the island: across.js.)
    Object.assign(shader.uniforms, this.userData.there);
  };
  material.customProgramCacheKey = () => `${key}|life|${extra.length}|${before.toString().length}`;
  return material;
}

// ---------------------------------------------------------------- daylight

// How much daylight and lamplight reach every block (shared/light.js), as a
// picture in three dimensions for the shaders to look up (levelsAt). A
// block of the land itself holds the light of the brightest place beside
// it, so slopes are lit evenly; anything built keeps its own dark, which
// shades the corners round it a little, as corners are.
export class LightVolume {
  // to: what is lit by it (life: the island); place: where its cells are, if
  // not where they say (across.js).
  constructor(gl, world, light, natural, { to = life, place = null } = {}) {
    this.gl = gl;
    this.to = to;
    this.world = world;
    this.light = light;
    this.natural = natural;
    const { W, D, H } = world;
    this.data = new Uint8Array(W * D * H * 2);
    this.texture = new THREE.Data3DTexture(this.data, H, D, W);
    Object.assign(this.texture, { format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, generateMipmaps: false });
    this.fill(0, 0, W, D);
    this.texture.needsUpdate = true;
    to.uLightVol.value = this.texture;
    to.uVolSize.value.set(H, D, W);
    to.uVolMat.value.set(0, 1 / H, 0, 0, 0, 0, 1 / D, 0, 1 / W, 0, 0, 0, 0, 0, 0, 1);
    if (place) to.uVolMat.value.multiply(tmpM.copy(place).invert());
  }

  // Works out the columns [x0, x1) by [z0, z1) afresh.
  fill(x0, z0, x1, z1) {
    const { data, light, natural, world } = this;
    const { W, D, H, blocks } = world;
    const { sky, lamp } = light;
    const beside = [-D * H, D * H, -H, H, -1, 1];
    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        const base = (x * D + z) * H;
        for (let y = 0; y < H; y++) {
          const i = base + y;
          let s = sky[i];
          let l = lamp[i];
          if (natural[blocks[i]] || blocks[i] === B.WATER) {
            for (let k = 0; k < 6; k++) {
              if ((k === 0 && x === 0) || (k === 1 && x === W - 1) || (k === 2 && z === 0) || (k === 3 && z === D - 1) || (k === 4 && y === 0) || (k === 5 && y === H - 1)) continue;
              const j = i + beside[k];
              // (Only of land and air: a wall of a house lets none through.)
              if (sky[j] > s) s = sky[j];
              if (lamp[j] > l) l = lamp[j];
            }
          }
          data[i * 2] = s * 17;
          data[i * 2 + 1] = l * 17;
        }
      }
    }
  }

  // The light changed in these chunks ("cx,cz"): only they are sent again.
  update(keys, size) {
    const { gl, world, texture } = this;
    const { W, D, H } = world;
    const list = [...keys].map((k) => k.split(',').map(Number)).filter(([cx, cz]) => cx >= 0 && cz >= 0 && cx * size < W && cz * size < D);
    if (!list.length) return;
    for (const [cx, cz] of list) this.fill(cx * size, cz * size, Math.min(W, (cx + 1) * size), Math.min(D, (cz + 1) * size));
    if (!gl.properties.get(texture).__webglTexture || list.length > 60) {
      texture.needsUpdate = true;
      return;
    }
    const ctx = gl.getContext();
    gl.state.activeTexture(ctx.TEXTURE0);
    gl.state.bindTexture(ctx.TEXTURE_3D, gl.properties.get(texture).__webglTexture);
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 1);
    for (const [cx, cz] of list) {
      const n = Math.min(size, D - cz * size);
      for (let x = cx * size; x < Math.min(W, (cx + 1) * size); x++) {
        const from = (x * D + cz * size) * H * 2;
        ctx.texSubImage3D(ctx.TEXTURE_3D, 0, 0, cz * size, x, H, n, 1, ctx.RG, ctx.UNSIGNED_BYTE, this.data, from);
      }
    }
    gl.state.unbindTexture();
  }

  dispose() {
    this.texture.dispose();
    if (this.to.uLightVol.value === this.texture) this.to.uLightVol.value = null;
  }
}

// ---------------------------------------------------------------- shadows

const casterMaterials = new Map();
// What casts a far shadow, drawn only for how deep it is. map: a cut-out's
// picture (leaves), its see-through parts left out.
function casterMaterial(map, bend = null) {
  const key = `${map?.uuid}|${bend?.uuid}`;
  let m = casterMaterials.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map, alphaTest: map ? 0.4 : 0, side: THREE.DoubleSide, colorWrite: false });
    casterMaterials.set(key, m);
  }
  return m;
}

// The sun's shadows over the whole island, past where the near ones reach:
// drawn now and then, as the sun moves or something is built.
export class FarShadow {
  // to, place: as LightVolume's.
  constructor(gl, world, size, { to = life, place = null } = {}) {
    this.gl = gl;
    this.world = world;
    this.to = to;
    this.place = place ?? new THREE.Matrix4();
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = true;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
    this.way = new THREE.Vector3(0, 0, 0);
    this.twins = new Map();
    this.dirty = true;
    this.wait = 0;
    this.setSize(size);
  }

  setSize(size) {
    if (size === this.size) return;
    this.size = size;
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
    this.to.uFarOn.value = 0;
    this.to.tFar.value = noShade;
    if (!size) return;
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, generateMipmaps: false });
    this.dirty = true;
  }

  // A mesh (or many of one, instanced) that casts them.
  add(mesh, { map = null, material = null, geometry = mesh.geometry } = {}) {
    let twin;
    if (mesh.isInstancedMesh) {
      twin = new THREE.InstancedMesh(geometry, material ?? casterMaterial(map), 1);
      twin.instanceMatrix = mesh.instanceMatrix;
      twin.count = mesh.count;
      twin.frustumCulled = false;
    } else twin = new THREE.Mesh(geometry, material ?? casterMaterial(map));
    twin.matrixAutoUpdate = false;
    mesh.updateWorldMatrix(true, false);
    twin.matrix.copy(mesh.matrixWorld);
    twin.matrixWorldNeedsUpdate = true;
    this.scene.add(twin);
    this.twins.set(mesh, twin);
    this.dirty = true;
    return twin;
  }

  remove(mesh) {
    const twin = this.twins.get(mesh);
    if (!twin) return;
    this.scene.remove(twin);
    this.twins.delete(mesh);
    this.dirty = true;
  }

  // The shaders it is drawn with, sent ahead (paint.js): of all that casts
  // them, and of what may come to (samples, index.js).
  sendAhead(samples) {
    if (!this.target) return;
    this.gl.setRenderTarget(this.target);
    const each = (f) => {
      this.scene.traverse(f);
      for (const o of samples) f(Object.create(o, { material: { value: o.customDepthMaterial } }));
    };
    this.gl.compile({ traverse: each, traverseVisible() {} }, this.camera, this.scene);
  }

  // way: towards the sun (or the moon) now.
  update(dt, way) {
    if (!this.target) return;
    this.wait -= dt;
    const turned = way.angleTo(this.way) > 0.011;
    if (!turned && !(this.dirty && this.wait <= 0)) return;
    this.dirty = false;
    this.wait = 0.4;
    this.way.copy(way);
    const { camera, gl, place, to, world } = this;
    const mid = tmpV.set(world.W / 2, world.sea + 6, world.D / 2).applyMatrix4(place);
    camera.position.copy(mid).addScaledVector(way, 400);
    camera.up.set(0, 1, 0);
    camera.lookAt(mid);
    camera.updateMatrixWorld(true);
    // As tight round the island as it fits.
    const box = tmpBox.makeEmpty();
    for (const x of [0, world.W]) for (const z of [0, world.D]) for (const y of [world.sea - 4, world.H - 6]) box.expandByPoint(tmpP.set(x, y, z).applyMatrix4(place).applyMatrix4(camera.matrixWorldInverse));
    Object.assign(camera, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: Math.max(1, -box.max.z - 60), far: -box.min.z + 20 });
    camera.updateProjectionMatrix();
    const was = { target: gl.getRenderTarget(), auto: gl.shadowMap.autoUpdate, clear: gl.autoClear };
    gl.shadowMap.autoUpdate = false;
    gl.autoClear = true;
    gl.setRenderTarget(this.target);
    gl.render(this.scene, camera);
    gl.setRenderTarget(was.target);
    gl.shadowMap.autoUpdate = was.auto;
    gl.autoClear = was.clear;
    // (Pulled a little towards the sun, so nothing shades itself.)
    const slack = 0.35 / (camera.far - camera.near);
    to.uFarMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - slack, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    to.tFar.value = this.target.depthTexture;
    to.uFarOn.value = 1;
  }

  dispose() {
    this.setSize(0);
    this.scene.clear();
    this.twins.clear();
  }
}

const tmpV = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpBox = new THREE.Box3();

// ---------------------------------------------------------------- a film's eye

// How light becomes a picture: as film and a good camera's take it (AgX,
// after Troy Sobotka's), with a photograph's contrast and colour.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
  /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    const mat3 IN = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
    const mat3 OUT = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
    const mat3 TO2020 = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
    const mat3 TO709 = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
    color = IN * (TO2020 * color);
    color = clamp((log2(max(color, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
    vec3 x2 = color * color;
    vec3 x4 = x2 * x2;
    color = 15.5 * x4 * x2 - 40.14 * x4 * color + 31.96 * x4 - 6.868 * x2 * color + 0.4298 * x2 + 0.1191 * color - 0.00232;
    // A photograph's look: deeper shades, richer colour.
    color = pow(max(vec3(0.0), color * 1.06), vec3(1.2));
    float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = l + 1.28 * (color - l);
    color = OUT * color;
    color = pow(max(vec3(0.0), color), vec3(2.2));
    return clamp(TO709 * color, 0.0, 1.0);
  }`,
);
