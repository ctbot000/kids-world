// The snow lying on a Real Snow Island (render/life/snow/), as deep as it is
// (lie.js) less what has been scooped out of it, rolled up and trodden down
// (hollows.js): one net laid over the whole island, finer than a boot's
// print near you and wider and wider further off, each knot of it put where
// the snow's top is by the GPU. And the ice of the lake, where the wind has
// swept it clear; and the turf at the bottom of a hole.
import * as THREE from '../../../../vendor/three.module.js';
import { living } from '../light.js';
import { SURFACE_GLSL } from '../textures.js';
import { BRIM, DECK, FLOE, ICE, NONE, PACKED, ROOF } from './lie.js';
import { CRUMBS, POWDER, SHEET, SNOW_DEFINES, SNOW_PARS } from './matter.js';

const { abs, ceil, floor, max, min, sqrt } = Math;

// How many places a block its lie is known at, and how many cells a patch of
// the net has a side.
const LIE = 4;
const CELLS = 8;
// By picture quality: how big the finest cells are (blocks), and how far
// from you they go.
const FINE = {
  high: { cell: 1 / 32, range: 3.4 },
  medium: { cell: 1 / 16, range: 3.6 },
  low: { cell: 1 / 8, range: 4 },
};
const LEVELS = 8;
// What is built does not run into what is beside it, be it only a little
// higher: so much is put on how high each place is for every such part.
const PART = 512;
const MOST = 6000;

export const LIE_GLSL = /* glsl */ `
  uniform sampler2D tTop;
  uniform sampler2D tLie;
  uniform sampler2D tDent;
  uniform sampler2D tSoft;
  uniform sampler2D tVeil;
  uniform vec2 uLand;
  // How much light comes in there under what is made of snow (made.js): never
  // none, as snow lets some through.
  float veilAt(vec2 p) { return mix(0.36, 1.0, textureLod(tVeil, p / uLand, 0.0).r); }
  // What is gone at a place, scooped and trodden: round about it from one
  // cell to the next, not in facets (a cubic spline, of four looks).
  vec2 dentAt(vec2 p) {
    vec2 size = vec2(textureSize(tDent, 0));
    vec2 q = p / uLand * size - 0.5;
    vec2 i = floor(q);
    vec2 f = q - i;
    vec2 e = 1.0 - f;
    vec2 w0 = e * e * e / 6.0;
    vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
    vec2 w3 = f * f * f / 6.0;
    vec2 g0 = w0 + w1;
    vec2 a = (i - 0.5 + w1 / g0) / size;
    vec2 b = (i + 1.5 + w3 / (1.0 - g0)) / size;
    return mix(mix(textureLod(tDent, b, 0.0).rg, textureLod(tDent, vec2(a.x, b.y), 0.0).rg, g0.x), mix(textureLod(tDent, vec2(b.x, a.y), 0.0).rg, textureLod(tDent, a, 0.0).rg, g0.x), g0.y);
  }
  // How much of the snow there is gone (less than none: heaped up round the
  // edge of a print), for what dentAt gives. rag: how ragged its edge is there.
  float goneOf(vec2 d, float rag) {
    float foot = smoothstep(0.16, 0.72, d.g + rag);
    float rim = smoothstep(0.02, 0.12, d.g) * (1.0 - smoothstep(0.14, 0.36, d.g + rag));
    return 1.0 - (1.0 - d.r) * (1.0 - foot * ${(1 - PACKED).toFixed(2)} + rim * 0.12);
  }
  float goneAt(vec2 p, float rag) { return goneOf(dentAt(p), rag); }
  // How high it lies, untouched: smoothly from one place it is known at to
  // the next, but not over the edge of anything: round that, down to what it
  // lies on.
  float topAt(vec2 p) {
    vec2 q = p * ${LIE.toFixed(1)} - 0.5;
    vec2 i = floor(q);
    vec2 f = q - i;
    ivec2 last = ivec2(uLand) * ${LIE} - 1;
    ivec2 a = clamp(ivec2(i), ivec2(0), last);
    ivec2 b = clamp(ivec2(i) + 1, ivec2(0), last);
    vec4 h = vec4(texelFetch(tTop, a, 0).r, texelFetch(tTop, ivec2(b.x, a.y), 0).r, texelFetch(tTop, ivec2(a.x, b.y), 0).r, texelFetch(tTop, b, 0).r);
    vec4 part = floor(h / ${PART.toFixed(1)});
    h -= part * ${PART.toFixed(1)};
    float lo = min(min(h.x, h.y), min(h.z, h.w));
    float hi = max(max(h.x, h.y), max(h.z, h.w));
    if (hi - lo > 0.8 || any(notEqual(part, part.xxxx))) {
      // From the place it is nearest to, only over to those it goes on to.
      bvec2 on = greaterThanEqual(f, vec2(0.5));
      if (on.x) { h = h.yxwz; part = part.yxwz; }
      if (on.y) { h = h.zwxy; part = part.zwxy; }
      vec2 t = min(f, 1.0 - f);
      // (A floe is all one, however steep its sides are.)
      vec4 floe = step(4.5, part);
      vec4 own = part * (1.0 - floe);
      vec3 cut = max(step(0.8 + 0.5 * abs(floe.yzw - floe.x), abs(h.yzw - h.x)) * (1.0 - floe.yzw * floe.x), vec3(notEqual(own.yzw, own.xxx)));
      vec3 falls = cut * step(0.1, h.x - h.yzw);
      float over = max(max(falls.x * t.x, falls.y * t.y), falls.z * min(t.x, t.y)) * 2.0;
      if (cut.x > 0.5) h.y = h.x;
      if (cut.y > 0.5) h.z = h.x;
      if (max(cut.x, max(cut.y, cut.z)) > 0.5) h.w = cut.x > 0.5 ? h.z : h.y;
      float at = mix(mix(h.x, h.y, t.x), mix(h.z, h.w, t.x), t.y);
      if (over <= 0.0) return at;
      float deep = texelFetch(tLie, ivec2(on.x ? b.x : a.x, on.y ? b.y : a.y), 0).b;
      return at - deep * (1.0 - sqrt(max(0.0, 1.0 - over * over)));
    }
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
  }
`;

const VERT_PARS = /* glsl */ `
  attribute vec4 aPatch;
  uniform vec3 uEye;
  uniform vec3 uYou;
  uniform float uRange;
  varying float vCell;
  ${LIE_GLSL}
`;
const VERT = /* glsl */ `
  float cell = aPatch.z / ${CELLS.toFixed(1)};
  vCell = cell;
  vec2 knot = aPatch.xy + position.xz * cell;
  // (Towards the edge of its patch's distance every other knot slides over to
  // the one beside it, where the wider net's will be.)
  // (Near the camera, or near you.)
  float eyed = min(length(vec3(knot.x - uEye.x, uEye.y, knot.y - uEye.z)), length(vec3(knot.x - uYou.x, uYou.y, knot.y - uYou.z))) / (uRange * exp2(aPatch.w));
  knot -= fract(position.xz * 0.5) * 2.0 * cell * clamp((eyed - 0.72) / 0.22, 0.0, 1.0);
  vec4 lieV = textureLod(tLie, knot / uLand, 0.0);
  float topV = topAt(knot) - lieV.b * goneAt(knot, 0.0);
  topV -= 0.16 * (1.0 - smoothstep(0.0, 0.08, lieV.b)) * step(lieV.a, 0.5);
  vec3 transformed = vec3(knot.x, topV + 0.004, knot.y);
`;

const FRAG_PARS = /* glsl */ `
  ${SURFACE_GLSL}
  uniform sampler2DArray tSnow;
  uniform sampler2DArray tSnowRelief;
  uniform sampler2DArray tGround;
  uniform sampler2DArray tGroundRelief;
  uniform float uPixel;
  varying float vCell;
  ${LIE_GLSL}
  ${SNOW_PARS}
  vec3 cColour;
  float cRough;
  // A surface's tilt and shade, as fine as can be seen from there.
  vec4 bumps(int layer, vec2 p) { return texture(tSnowRelief, vec3(p, float(layer))); }
  void coverAt(vec3 p) {
    vec3 toEye = cameraPosition - p;
    float dist = length(toEye);
    vec3 V = toEye / dist;
    sPixel = dist * uPixel;
    vec4 lie = texture2D(tLie, p.xz / uLand);
    float rest = lie.b;
    if (rest < 0.02 && lie.a < 0.5) discard;
    vec4 soft = texture2D(tSoft, p.xz / 7.3);
    vec4 fine = texture2D(tSoft, p.xz / 0.71);
    float rag = (fine.r - 0.5) * 0.16 + (soft.a - 0.5) * 0.08;
    vec2 dent = dentAt(p.xz);
    float near = 1.0 - smoothstep(34.0, 60.0, dist);
    float gone = goneOf(dent, rag);
    vec2 lean = vec2(0.0);
    float o = 0.0;
    if (near > 0.0) {
      float e = max(0.04, sPixel);
      lean = vec2(goneAt(p.xz + vec2(e, 0.0), rag) - goneAt(p.xz - vec2(e, 0.0), rag), goneAt(p.xz + vec2(0.0, e), rag) - goneAt(p.xz - vec2(0.0, e), rag)) * rest / (2.0 * e) * near;
      if (gone > 0.02) {
        // How far what is round it stands over it.
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 2.39996;
          float r = i < 6 ? 0.13 : 0.32;
          o += max(0.0, (gone - goneOf(texture2D(tDent, (p.xz + vec2(cos(a), sin(a)) * r) / uLand).rg, rag)) * rest / r - 0.08);
        }
        o *= near / 12.0;
      }
    }
    vec2 slope = lie.xy - lean;
    float steepness = length(lean);
    // (A net drawn over the edge of a drop is no snow: it is nowhere near
    // where that lies.)
    if (lie.a < 0.5 && abs(p.y - topAt(p.xz) + rest * gone) > 0.1 + 0.45 * vCell) discard;
    float foot = smoothstep(0.16, 0.72, dent.g + rag);
    float broken = clamp(steepness * 0.8 + dent.r * 1.6, 0.0, 1.0) * (1.0 - foot * 0.75);
    // What the wind has done to it: long low ripples across its way, softer
    // in some places than others.
    vec2 w = vec2(p.x * 0.8 + p.z * 0.6, p.z * 0.8 - p.x * 0.6);
    vec2 q = vec2(w.x * 0.19, w.y * 0.062) + soft.r * 0.12;
    float r0 = texture2D(tSoft, q).g;
    vec2 blown = vec2(texture2D(tSoft, q + vec2(0.012, 0.0)).g - r0, texture2D(tSoft, q + vec2(0.0, 0.012)).g - r0) * vec2(0.19, 0.062) / 0.012 * 0.16;
    blown = vec2(blown.x * 0.8 - blown.y * 0.6, blown.x * 0.6 + blown.y * 0.8);
    slope += blown * smoothstep(0.35, 0.65, soft.g) * (1.0 - foot) * (1.0 - 0.7 * broken) * smoothstep(0.08, 0.25, rest);
    vec4 powder = bumps(${POWDER}, p.xz / 2.3);
    vec4 grit = bumps(${POWDER}, vec2(p.x * 0.6 - p.z * 0.8, p.x * 0.8 + p.z * 0.6) / 0.47);
    vec4 crumbs = bumps(${CRUMBS}, p.xz / 1.35);
    vec2 bump = (powder.xy * 2.0 - 1.0) * 0.34 + (grit.xy * 2.0 - 1.0) * 0.3;
    bump = mix(bump * (1.0 - 0.6 * foot), (crumbs.xy * 2.0 - 1.0) * 1.25, broken);
    // (The side of a hole is broken snow too, not that of the top drawn out.)
    float wall = smoothstep(0.6, 1.5, steepness);
    bump *= 1.0 - wall;
    vec3 N = normalize(vec3(-slope.x + bump.x, 1.0, -slope.y + bump.y));
    if (wall > 0.0) {
      bool across = abs(lean.x) > abs(lean.y);
      vec4 side = bumps(${CRUMBS}, (across ? p.zy : p.xy) / 1.1);
      vec2 t = (side.xy * 2.0 - 1.0) * 0.95 * wall;
      N = normalize(N + (across ? vec3(0.0, t.y, t.x) : vec3(t, 0.0)));
      crumbs.a = mix(crumbs.a, side.a, wall);
    }
    float open = mix(mix(1.0, min(1.0, powder.a * 2.0), 0.25), min(1.0, crumbs.a * 2.0), broken);
    // (Under what stands over it, made of snow: made.js.)
    sOpen = clamp(open / (1.0 + o * 2.6), 0.08, 1.0) * veilAt(p.xz);
    float deep = rest * (1.0 - gone);
    cColour = mix(vec3(0.895, 0.92, 0.95), vec3(0.86, 0.895, 0.94), max(foot, 0.4 * broken));
    cRough = mix(0.84, 0.7, foot);
    sSnow = 1.0;
    sAmid = 1.0;
    // Down to the turf: last year's grass, lying flat, white with frost.
    float bare = (1.0 - smoothstep(0.014, 0.06, deep + (fine.b - 0.5) * 0.05)) * step(lie.a, 0.5) * step(0.05, rest);
    if (bare > 0.0) {
      vec2 t = p.xz / 2.3;
      vec4 a = texture(tGround, vec3(t, 0.0));
      vec4 b = texture(tGround, vec3(p.xz / 1.9, 1.0));
      vec4 r = texture(tGroundRelief, vec3(t, 0.0));
      float m = smoothstep(0.35, 0.6, fine.r + (a.a - 0.5) * 0.6);
      float grey = dot(fromS(a.rgb), vec3(0.3, 0.6, 0.1));
      vec3 c = mix(fromS(b.rgb) * 0.7, grey * vec3(1.75, 1.3, 0.72), m);
      float frost = smoothstep(0.42, 0.85, a.a + (fine.a - 0.5) * 0.7);
      c = mix(c, vec3(0.62, 0.66, 0.7), frost * 0.5);
      cColour = mix(cColour, c, bare);
      cRough = mix(cRough, 0.92, bare);
      N = normalize(mix(N, normalize(vec3(-lie.x + (r.x * 2.0 - 1.0), 1.0, -lie.y + (r.y * 2.0 - 1.0))), bare));
      sSnow *= 1.0 - bare * (1.0 - frost * 0.4);
    }
    // Ice, where there is no snow on it: dark water shows through, with
    // cracks going down into it, each seen from where you are.
    float ice = (1.0 - smoothstep(0.004, 0.028, deep + (fine.g - 0.5) * 0.03)) * step(0.5, lie.a);
    if (ice > 0.0) {
      vec2 way = V.xz / max(V.y, 0.25);
      vec3 c0 = texture(tSnow, vec3(p.xz / 6.1, float(${SHEET}))).rgb;
      vec3 c1 = texture(tSnow, vec3((p.xz - way * 0.07) / 6.1, float(${SHEET}))).rgb;
      vec3 c2 = texture(tSnow, vec3((p.xz - way * 0.2) / 6.1, float(${SHEET}))).rgb;
      vec3 c3 = texture(tSnow, vec3((p.xz - way * 0.42) / 4.3 + 0.37, float(${SHEET}))).rgb;
      c0 = fromS(c0); c1 = fromS(c1); c2 = fromS(c2); c3 = fromS(c3);
      float cracks = clamp(c0.r * 0.9 + c1.r * 0.42 + c2.r * 0.26 + c3.r * 0.14, 0.0, 1.0);
      float milk = c0.b * c0.b * 0.75;
      vec3 c = mix(vec3(0.012, 0.042, 0.055), vec3(0.03, 0.1, 0.12), soft.r);
      c = mix(c, vec3(0.3, 0.42, 0.47), milk * 0.55);
      c += c1.g * vec3(0.16, 0.2, 0.21) + c3.g * vec3(0.05, 0.07, 0.075);
      c = mix(c, vec3(0.62, 0.72, 0.76), cracks * 0.72);
      // (Rime, thin as breath, wherever the snow has just gone.)
      float rime = smoothstep(0.3, 0.75, fine.g * 0.6 + soft.b * 0.5);
      c = mix(c, vec3(0.6, 0.67, 0.72), rime * 0.24);
      cColour = mix(cColour, c, ice);
      cRough = mix(cRough, 0.1 + 0.3 * rime + 0.25 * cracks + 0.18 * milk, ice);
      vec2 t = (bumps(${SHEET}, p.xz / 6.1).xy * 2.0 - 1.0) * 0.35;
      N = normalize(mix(N, normalize(vec3(t.x, 1.0, t.y)), ice));
      sSnow *= 1.0 - ice * (1.0 - 0.3 * rime);
      sOpen = mix(sOpen, veilAt(p.xz), ice);
    }
    sWorld = N;
  }
`;

export class Cover {
  // lie: lie.js; hollows: hollows.js; snow: matter.js snowPictures; ground:
  // the ground's pictures; noise: noisePictures.
  constructor(gl, world, { lie, hollows, snow, ground, noise, quality }) {
    this.gl = gl;
    this.world = world;
    this.lie = lie;
    const { W, D } = world;
    const [w, d] = [W * LIE, D * LIE];
    this.top = new Float32Array(w * d);
    this.how = new Uint16Array(w * d * 4);
    this.topTexture = new THREE.DataTexture(this.top, w, d, THREE.RedFormat, THREE.FloatType);
    this.howTexture = new THREE.DataTexture(this.how, w, d, THREE.RGBAFormat, THREE.HalfFloatType);
    this.howTexture.magFilter = this.howTexture.minFilter = THREE.LinearFilter;
    // At which corners the land under it may lie lower (../ground.js).
    this.sunk = new Uint8Array((W + 1) * (D + 1));
    this.sunkTexture = new THREE.DataTexture(this.sunk, W + 1, D + 1, THREE.RedFormat, THREE.UnsignedByteType);
    Object.assign(this.sunkTexture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1 });
    // How many columns with any there are up to each (from the corner), to
    // know at once whether a patch has.
    this.sums = new Uint32Array((W + 1) * (D + 1));
    this.lay(0, 0, W, D);
    this.uniforms = {
      tTop: { value: this.topTexture },
      tLie: { value: this.howTexture },
      tDent: { value: hollows.texture },
      tVeil: { value: null },
      tSoft: { value: noise.soft },
      tSnow: { value: snow.colour },
      tSnowRelief: { value: snow.relief },
      tGround: { value: ground.colour },
      tGroundRelief: { value: ground.relief },
      uLand: { value: new THREE.Vector2(W, D) },
      uEye: { value: new THREE.Vector3() },
      uYou: { value: new THREE.Vector3() },
      uRange: { value: 5 },
      uPixel: { value: 0.001 },
      uMark: { value: new THREE.Vector4() },
      uMarkOn: { value: 0 },
    };
    this.material = this.makeMaterial();
    this.mesh = null;
    this.setQuality(quality);
    this.frustum = new THREE.Frustum();
    this.box = new THREE.Box3();
    this.view = new THREE.Matrix4();
  }

  makeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    m.defines = { ...m.defines, ...SNOW_DEFINES };
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', VERT);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
        .replace('#include <map_fragment>', 'coverAt(vLife);\ndiffuseColor.rgb = marked(cColour, vLife, sPixel);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(sWorld, 0.0)).xyz);');
    };
    m.customProgramCacheKey = () => 'life snow cover';
    return living(m);
  }

  setQuality(quality) {
    const { cell, range } = FINE[quality] ?? FINE.low;
    this.cell = cell;
    this.range = range;
    if (this.mesh) return;
    const g = new THREE.InstancedBufferGeometry();
    const pos = [];
    const idx = [];
    for (let k = 0; k <= CELLS; k++) for (let i = 0; i <= CELLS; i++) pos.push(i, 0, k);
    for (let k = 0; k < CELLS; k++) {
      for (let i = 0; i < CELLS; i++) {
        const a = k * (CELLS + 1) + i;
        const b = a + CELLS + 1;
        if ((i + k) & 1) idx.push(a, b, a + 1, a + 1, b, b + 1);
        else idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.patches = new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST), 4);
    this.patches.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPatch', this.patches);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'snow cover';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    // (Before the ground it lies on, which it hides nearly all of.)
    this.mesh.renderOrder = -1;
  }

  // How it lies over [x0, x1) by [z0, z1), worked out afresh.
  lay(x0, z0, x1, z1) {
    const { how, lie, top } = this;
    const { W, D } = this.world;
    x0 = max(0, x0);
    z0 = max(0, z0);
    x1 = min(W, x1);
    z1 = min(D, z1);
    if (x1 <= x0 || z1 <= z0) return;
    this.heights(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    this.slopes(x0, z0, x1, z1);
    this.count();
    for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) this.sunk[k * (W + 1) + i] = lie.sinks(i, k) ? 255 : 0;
    this.sunkTexture.needsUpdate = true;
    this.sendRows(this.topTexture, top, 1, x0, z0, x1, z1);
    this.sendRows(this.howTexture, how, 4, x0, z0, x1, z1);
  }

  heights(x0, z0, x1, z1) {
    const { how, lie, top } = this;
    const { W, D, sea } = this.world;
    const half = THREE.DataUtils.toHalfFloat;
    const w = W * LIE;
    for (let x = max(0, x0); x < min(W, x1); x++) {
      for (let z = max(0, z0); z < min(D, z1); z++) {
        const c = x * D + z;
        const kind = lie.kind[c];
        const part = PART * (kind === DECK ? 1 + (floor(lie.level[c]) % 3) : kind === ROOF ? 4 : kind === FLOE || kind === BRIM ? 5 : 0);
        for (let k = 0; k < LIE; k++) {
          for (let i = 0; i < LIE; i++) {
            const at = (z * LIE + k) * w + x * LIE + i;
            const any = lie.look(x + (i + 0.5) / LIE, z + (k + 0.5) / LIE, x, z);
            top[at] = (any ? lie.at.bed + lie.at.rest : sea - 2) + part;
            how[at * 4 + 2] = any ? half(lie.at.rest) : 0;
            how[at * 4 + 3] = any && (lie.at.kind === ICE || lie.at.kind === FLOE || lie.at.kind === BRIM) ? 15360 : 0;
          }
        }
      }
    }
  }

  slopes(x0, z0, x1, z1) {
    const { how, lie, top } = this;
    const { W, D } = this.world;
    const half = THREE.DataUtils.toHalfFloat;
    const w = W * LIE;
    // The place beside one, or itself where the snow does not go on to there.
    const next = (x, z, i, k, di, dk) => {
      const at = (z * LIE + k) * w + x * LIE + i;
      const [ni, nk] = [i + di, k + dk];
      if (ni >= 0 && nk >= 0 && ni < LIE && nk < LIE) return at + di + dk * w;
      const [nx, nz] = [x + (ni < 0 ? -1 : ni >= LIE ? 1 : 0), z + (nk < 0 ? -1 : nk >= LIE ? 1 : 0)];
      if (nx < 0 || nz < 0 || nx >= W || nz >= D || !lie.linked(x * D + z, nx * D + nz)) return at;
      return at + di + dk * w;
    };
    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        if (lie.kind[x * D + z] === NONE) continue;
        for (let k = 0; k < LIE; k++) {
          for (let i = 0; i < LIE; i++) {
            const at = (z * LIE + k) * w + x * LIE + i;
            const [e, f, n, s] = [next(x, z, i, k, 1, 0), next(x, z, i, k, -1, 0), next(x, z, i, k, 0, 1), next(x, z, i, k, 0, -1)];
            const gx = e === f ? 0 : ((top[e] - top[f]) * LIE) / (e - f);
            const gz = n === s ? 0 : ((top[n] - top[s]) * LIE) / ((n - s) / w);
            how[at * 4] = half(max(-3, min(3, gx)));
            how[at * 4 + 1] = half(max(-3, min(3, gz)));
          }
        }
      }
    }
  }

  count() {
    const { sums } = this;
    const { W, D } = this.world;
    const { kind } = this.lie;
    for (let x = 0; x < W; x++) {
      let row = 0;
      for (let z = 0; z < D; z++) {
        if (kind[x * D + z] !== NONE) row++;
        sums[(x + 1) * (D + 1) + z + 1] = sums[x * (D + 1) + z + 1] + row;
      }
    }
  }

  any(x, z, size) {
    const { W, D } = this.world;
    const [x0, z0, x1, z1] = [max(0, floor(x)), max(0, floor(z)), min(W, ceil(x + size)), min(D, ceil(z + size))];
    if (x1 <= x0 || z1 <= z0) return false;
    const { sums } = this;
    const n = D + 1;
    return sums[x1 * n + z1] - sums[x0 * n + z1] - sums[x1 * n + z0] + sums[x0 * n + z0] > 0;
  }

  // Sends only that part of a picture again, once it is there.
  sendRows(texture, data, each, x0, z0, x1, z1) {
    const { gl } = this;
    const had = gl && gl.properties.get(texture).__webglTexture;
    if (!had) {
      texture.needsUpdate = true;
      return;
    }
    const w = this.world.W * LIE;
    const n = (x1 - x0) * LIE;
    const ctx = gl.getContext();
    gl.state.activeTexture(ctx.TEXTURE0);
    gl.state.bindTexture(ctx.TEXTURE_2D, had);
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 4);
    ctx.pixelStorei(ctx.UNPACK_ROW_LENGTH, w);
    ctx.pixelStorei(ctx.UNPACK_SKIP_PIXELS, x0 * LIE);
    ctx.pixelStorei(ctx.UNPACK_SKIP_ROWS, z0 * LIE);
    ctx.texSubImage2D(ctx.TEXTURE_2D, 0, x0 * LIE, z0 * LIE, n, (z1 - z0) * LIE, each === 1 ? ctx.RED : ctx.RGBA, each === 1 ? ctx.FLOAT : ctx.HALF_FLOAT, data);
    ctx.pixelStorei(ctx.UNPACK_ROW_LENGTH, 0);
    ctx.pixelStorei(ctx.UNPACK_SKIP_PIXELS, 0);
    ctx.pixelStorei(ctx.UNPACK_SKIP_ROWS, 0);
    gl.state.unbindTexture();
  }

  // Each frame: which patches of the net are seen, and how fine each is.
  // you: where you stand.
  update(camera, height, you) {
    const { frustum, uniforms, view } = this;
    for (const [p, u] of [[camera.position, uniforms.uEye.value], [you, uniforms.uYou.value]]) u.set(p.x, max(0, p.y - (this.lie.top(p.x, p.z) ?? this.world.sea + 1)), p.z);
    uniforms.uRange.value = this.range;
    uniforms.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / max(1, height);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.n = 0;
    const size = this.cell * CELLS * 2 ** (LEVELS - 1);
    const { W, D } = this.world;
    for (let x = 0; x < W; x += size * 2) for (let z = 0; z < D; z += size * 2) this.pick(x, z, LEVELS - 1);
    this.mesh.geometry.instanceCount = this.n;
    this.patches.clearUpdateRanges();
    this.patches.addUpdateRange(0, this.n * 4);
    this.patches.needsUpdate = true;
  }

  pick(x, z, level) {
    const { box, frustum, patches, uniforms, world } = this;
    const eyes = [uniforms.uEye.value, uniforms.uYou.value];
    const size = this.cell * CELLS * 2 ** level;
    for (let q = 0; q < 4; q++) {
      const qx = x + (q & 1) * size;
      const qz = z + (q >> 1) * size;
      if (!this.any(qx, qz, size)) continue;
      box.min.set(qx, world.sea, qz);
      box.max.set(qx + size, world.sea + 44, qz + size);
      if (!frustum.intersectsBox(box)) continue;
      let near = 1e9;
      for (const eye of eyes) {
        const dx = max(0, abs(eye.x - qx - size / 2) - size / 2);
        const dz = max(0, abs(eye.z - qz - size / 2) - size / 2);
        near = min(near, sqrt(dx * dx + dz * dz + eye.y * eye.y));
      }
      if (level > 0 && near < this.range * 2 ** (level - 1)) this.pick(qx, qz, level - 1);
      else if (this.n < MOST) patches.setXYZW(this.n++, qx, qz, size, level);
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.topTexture.dispose();
    this.howTexture.dispose();
    this.sunkTexture.dispose();
  }
}
