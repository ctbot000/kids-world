// What the ready-made models are of on a Real Island (render/life/): chests of
// oak and iron, a rocking chair of beech, a fan of enamel and chrome, and
// people, animals and their things of skin, fur, wool and leather, in place
// of toy vinyl (render/toon.js). Each keeps its shape and its colour, and gets
// the surface of the real thing (matter.js), laid on from three sides.
import * as THREE from '../../../vendor/three.module.js';
import { lifePatch } from './light.js';
import { MATTER, WIDE } from './matter.js';
import { SURFACE_GLSL } from './textures.js';

// Each stuff: which surface, how big it lies (1: as on a block), how rough
// and how much a metal it is, how much of the toy's bright colour is left,
// how much of its varnish, and whether it has a grain to run along a part.
const S = (layer, o = {}) => ({ layer: MATTER[layer], size: 1, rough: null, metal: 0, vivid: 0.86, coat: 0, deep: 1, ...o });
const STUFF = {
  wood: S('wood', { size: 0.45, rough: 0.62, grain: true, coat: 0.12, deep: 0.9 }),
  bark: S('oakbark', { size: 0.35, rough: 0.95, deep: 1.3 }),
  cut: S('rings', { size: 0.09, rough: 0.8 }),
  gold: S('metal', { rough: 0.34, metal: 1, vivid: 0.95 }),
  steel: S('metal', { rough: 0.42, metal: 1, vivid: 0.7 }),
  iron: S('metal', { rough: 0.62, metal: 0.85, vivid: 0.6, deep: 1.6 }),
  gilt: S('metal', { size: 0.7, rough: 0.2, metal: 1, vivid: 0.9, deep: 0.4 }),
  // A knight's plate, and the rings of mail under it.
  armour: S('metal', { size: 0.6, rough: 0.26, metal: 1, vivid: 0.7, deep: 0.5 }),
  mail: S('jersey', { size: 2.6, rough: 0.5, metal: 0.9, vivid: 0.6, deep: 2.6 }),
  stone: S('stone', { size: 0.4, rough: 0.9, vivid: 0.7, deep: 1.4 }),
  grit: S('grit', { size: 0.4, rough: 1, vivid: 0.85 }),
  cloth: S('cloth', { size: 0.3, rough: 0.95, vivid: 0.78 }),
  wool: S('wool', { size: 0.4, rough: 1, vivid: 0.78 }),
  denim: S('denim', { rough: 0.92, vivid: 0.66, deep: 0.9 }),
  twill: S('twill', { rough: 0.95, vivid: 0.75, deep: 0.8 }),
  jersey: S('jersey', { rough: 0.95, vivid: 0.76, deep: 0.8 }),
  leather: S('leather', { size: 0.35, rough: 0.6, vivid: 0.75 }),
  // Chunky rib and other hand knitting; plush, velvet and felt; satin; straw.
  knit: S('jersey', { size: 3.4, rough: 1, vivid: 0.78, deep: 1.7 }),
  plush: S('wool', { size: 0.16, rough: 1, vivid: 0.86, deep: 0.5 }),
  satin: S('cloth', { size: 0.09, rough: 0.42, vivid: 0.88, deep: 0.12 }),
  straw: S('straw', { size: 0.12, rough: 0.8, vivid: 0.9, deep: 0.5 }),
  card: S('plain', { rough: 0.5, vivid: 0.9 }),
  petal: S('plain', { rough: 0.6, vivid: 1 }),
  pearl: S('plain', { rough: 0.24, vivid: 1, coat: 0.6 }),
  gem: S('plain', { rough: 0.05, vivid: 1, coat: 1 }),
  paper: S('paper', { size: 0.5, rough: 0.85, vivid: 0.85 }),
  paint: S('plain', { rough: 0.4, vivid: 0.84, coat: 0.35 }),
  plastic: S('plain', { rough: 0.45, vivid: 0.86, coat: 0.15 }),
  rubber: S('plain', { rough: 0.85, vivid: 0.7 }),
  foam: S('leather', { size: 0.07, rough: 1, vivid: 0.86, deep: 0.35 }),
  weed: S('plain', { rough: 0.5, vivid: 0.72 }),
  // Horn, hoof and antler, streaked along.
  horn: S('wood', { size: 0.12, rough: 0.5, vivid: 1, deep: 0.4 }),
  // Skin and hide: fine-grained, no shine but a little.
  skin: S('leather', { size: 0.12, rough: 0.62, vivid: 0.9, deep: 0.22 }),
};

// By the names the models' own parts go by.
const NAMED = [
  [/^wood|^trunk|^plank/, 'wood'],
  [/bark/, 'bark'],
  [/^cut$/, 'cut'],
  [/gold|brass|coin|bronze|^pale$/, 'gold'],
  [/iron|truss/, 'iron'],
  [/chrome|steel|^step$/, 'steel'],
  [/stone|pebble|castle/i, 'stone'],
  [/ash|sand/, 'grit'],
  [/cloth|cushion|velvet|^seat$|satin|sack|silk|cord/, 'cloth'],
  [/^gloss|paper|flake/, 'paper'],
  [/rail|rubber/, 'rubber'],
  [/plant|leaf/, 'weed'],
  [/ruby|sapphire|emerald|amethyst|diamond|pearl|eye|bird|beak|fish|orange|^feather/, null],
];
// (A name that means something else on one kind of model.)
const BY_KIND = { clock: { dark: 'wood', hand: 'iron' }, rocking: { dark: 'wood' }, swing: { dark: 'wood', seat: 'plastic' }, stock: { stone: 'stone', pale: 'gold' }, tank: { yellow: null, blue: null, pink: null, red: null, roof: 'stone', rim: 'plastic' }, gashapon: { yellow: 'plastic' }, dream: { bits: null, bound: null } };

// A kind of model's materials (by its parts' names), each made of what the
// real thing would be.
export function dress(kind, materials) {
  for (const [k, m] of Object.entries(materials)) {
    if (!m?.isMaterial) continue;
    if (m.isMeshBasicMaterial) {
      // (What glows, brighter than what only has a colour: ../unlit.js.)
      if (m.blending === THREE.NormalBlending && k !== 'arrow') m.color.multiplyScalar(1.7);
      continue;
    }
    if (!m.isMeshStandardMaterial) continue;
    const own = BY_KIND[kind];
    const name = own && k in own ? own[k] : m.transparent ? null : (NAMED.find(([re]) => re.test(k))?.[1] ?? (NAMED.some(([re, v]) => v === null && re.test(k)) ? null : m.metalness > 0.5 ? 'steel' : 'paint'));
    make(m, name);
  }
  return materials;
}

// One material made of `name` (STUFF).
export function make(m, name) {
  const s = STUFF[name];
  if (!s) return m;
  m.userData.matter = s;
  if (name === 'skin') m.defines = { ...m.defines, LIFE_SKIN: '' };
  m.metalness = s.metal;
  m.roughness = s.rough ?? m.roughness;
  m.clearcoat = s.coat;
  m.clearcoatRoughness = 0.3;
  m.envMapIntensity = 1;
  m.needsUpdate = true;
  return m;
}

// ---------------------------------------------------------------- shader

const VERT_PARS = /* glsl */ `
  attribute vec3 aGrain;
  varying vec3 vToy;
  varying vec3 vToyN;
  flat varying vec3 vToyX;
  flat varying vec3 vToyY;
  flat varying vec3 vToyZ;
`;
// Its own place on the thing, y along its grain, as big as it really is.
const VERT = /* glsl */ `
  {
    vec3 size = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
    vec3 gy = dot(aGrain, aGrain) > 0.1 ? normalize(aGrain) : vec3(0.0, 1.0, 0.0);
    vec3 gx = normalize(abs(gy.y) > 0.9 ? cross(vec3(0.0, 0.0, 1.0), gy) * -1.0 : cross(vec3(0.0, 1.0, 0.0), gy));
    vec3 gz = cross(gx, gy);
    vec3 at = position * size;
    vec3 n = normal / size;
    vToy = vec3(dot(at, gx), dot(at, gy), dot(at, gz));
    vToyN = vec3(dot(n, gx), dot(n, gy), dot(n, gz));
    mat3 mv = mat3(modelViewMatrix);
    #ifdef USE_SKINNING
      mv = mv * mat3(skinMatrix);
    #endif
    vToyX = normalize(mv * (gx / size));
    vToyY = normalize(mv * (gy / size));
    vToyZ = normalize(mv * (gz / size));
  }
`;
const FRAG_PARS = /* glsl */ `
  ${SURFACE_GLSL}
  uniform sampler2DArray tMatter;
  uniform sampler2DArray tMatterRelief;
  // Which surface (-1: none), how wide its picture lies, how deep, how vivid.
  uniform vec4 uToy;
  varying vec3 vToy;
  varying vec3 vToyN;
  flat varying vec3 vToyX;
  flat varying vec3 vToyY;
  flat varying vec3 vToyZ;
  vec4 toyRelief;
  vec3 toyLean;
`;
const COLOUR = /* glsl */ `
  #include <color_fragment>
  toyRelief = vec4(0.5, 0.5, 0.5, 0.0);
  toyLean = vec3(0.0);
  diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, uToy.w), 0.0);
  if (uToy.x > -0.5) {
    vec3 w = dot(vToyN, vToyN) > 1e-6 ? vToyN : cross(dFdx(vToy), dFdy(vToy));
    w = normalize(w);
    w = pow(abs(w), vec3(4.0));
    w /= w.x + w.y + w.z;
    vec3 p = vToy / uToy.y;
    vec4 c = texture(tMatter, vec3(p.zy, uToy.x)) * w.x + texture(tMatter, vec3(p.xz, uToy.x)) * w.y + texture(tMatter, vec3(p.xy, uToy.x)) * w.z;
    vec4 rx = texture(tMatterRelief, vec3(p.zy, uToy.x));
    vec4 ry = texture(tMatterRelief, vec3(p.xz, uToy.x));
    vec4 rz = texture(tMatterRelief, vec3(p.xy, uToy.x));
    toyRelief = rx * w.x + ry * w.y + rz * w.z;
    vec2 a = (rx.xy * 2.0 - 1.0) * w.x;
    vec2 b = (ry.xy * 2.0 - 1.0) * w.y;
    vec2 d = (rz.xy * 2.0 - 1.0) * w.z;
    toyLean = (vToyX * (b.x + d.x) + vToyY * (a.y + d.y) + vToyZ * (a.x + b.y)) * uToy.z;
    diffuseColor.rgb = min(diffuseColor.rgb * fromS(c.rgb) * 2.0, vec3(1.0));
  }
`;

// What lives does to a toy's shader (toon.js toyFinish.patch): the surface it
// is made of, then the island's light, weather and air. m: its material.
// (The pictures are the same for all, and may be others on the next island,
// where the toys made here still are.)
const PICTURES = { tMatter: { value: null }, tMatterRelief: { value: null } };
export function toyPatch(pictures) {
  PICTURES.tMatter.value = pictures.colour;
  PICTURES.tMatterRelief.value = pictures.relief;
  return (shader, m) => {
    const s = m.userData.matter;
    Object.assign(shader.uniforms, PICTURES, {
      uToy: { value: s ? new THREE.Vector4(s.layer, WIDE[s.layer] * s.size, s.deep, s.vivid) : new THREE.Vector4(-1, 1, 0, 0.9) },
    });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
    // (Out here the sky itself lights them, all as much as each other.)
    shader.fragmentShader = shader.fragmentShader
      .replaceAll('* envMapIntensity * uStudio', '')
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uToy.x > -0.5) roughnessFactor = clamp(roughnessFactor * toyRelief.b * 2.0, 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + toyLean);');
    lifePatch(shader);
    shader.fragmentShader = `#define LIFE_MOVES\n${shader.fragmentShader}`;
  };
}

// ---------------------------------------------------------------- the grain

// Which way the grain runs in each part of a shape: along it, whichever way
// it lies. Parts are found by what joins up (a model's shapes are many
// pieces of wood in one).
const grained = new WeakSet();
export function grain(geometry) {
  if (grained.has(geometry) || geometry.attributes.aGrain) return;
  grained.add(geometry);
  const p = geometry.attributes.position;
  const n = p.count;
  const root = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const at = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    if (at.has(k)) root[find(i)] = find(at.get(k));
    else at.set(k, i);
  }
  const { index } = geometry;
  const m = index ? index.count : n;
  for (let i = 0; i < m; i += 3) {
    const a = find(index ? index.getX(i) : i);
    root[find(index ? index.getX(i + 1) : i + 1)] = a;
    root[find(index ? index.getX(i + 2) : i + 2)] = a;
  }
  const parts = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!parts.has(r)) parts.set(r, []);
    parts.get(r).push(i);
  }
  const out = new Int8Array(n * 3);
  for (const list of parts.values()) {
    const mid = [0, 0, 0];
    for (const i of list) [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, k) => (mid[k] += v / list.length));
    const c = [0, 0, 0, 0, 0, 0];
    for (const i of list) {
      const [x, y, z] = [p.getX(i) - mid[0], p.getY(i) - mid[1], p.getZ(i) - mid[2]];
      c[0] += x * x;
      c[1] += y * y;
      c[2] += z * z;
      c[3] += x * y;
      c[4] += x * z;
      c[5] += y * z;
    }
    // (Its longest way: the matrix's greatest axis, found by going round.)
    let v = [c[0] + 1e-9, c[1] + 2e-9, c[2] + 1e-9];
    for (let k = 0; k < 24; k++) {
      const q = [c[0] * v[0] + c[3] * v[1] + c[4] * v[2], c[3] * v[0] + c[1] * v[1] + c[5] * v[2], c[4] * v[0] + c[5] * v[1] + c[2] * v[2]];
      const l = Math.hypot(...q) || 1;
      v = q.map((a) => a / l);
    }
    for (const i of list) for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round(v[k] * 127);
  }
  geometry.setAttribute('aGrain', new THREE.BufferAttribute(out, 3, true));
}

// Every wooden part of a model given its grain.
export function grainModel(model) {
  model.traverse((o) => {
    if (o.isMesh && o.material?.userData?.matter?.grain) grain(o.geometry);
  });
}
