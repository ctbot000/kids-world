// What people make of snow on a Real Snow Island (shared/snow/field.js),
// drawn as the real thing: heaps, balls, walls, whatever has been carved,
// each with a smooth skin of its own (net.js) that is as grainy, crumbly or
// iced over as its snow is, runs into what lies on the ground at its foot
// (cover.js), and is lit as much as it is open to the sky.
//
// It comes in groups of 4 × 4 × 4 blocks, a mesh each. A stroke only sends
// the GPU those few bricks of the snow it has changed.
import * as THREE from '../../../../vendor/three.module.js';
import { EMPTY } from '../../../shared/snow/field.js';
import { DYES, ICED } from '../../../shared/snow/index.js';
import { living } from '../light.js';
import { LIE_GLSL } from './cover.js';
import { LAND, NONE } from './lie.js';
import { CRUMBS, POWDER, SNOW_DEFINES, SNOW_PARS } from './matter.js';
import { changed, netOf, OPEN_REACH, Openness } from './net.js';

const { abs, ceil, floor, hypot, max, min, round } = Math;

const G = 4;
// By picture quality: how far from you its net has a knot to every cell, and
// to every other one (blocks).
const FINE = { high: [24, 64], medium: [14, 40], low: [8, 24] };
// How far off a change in a brick shows in the next one's net, by how fine
// that is (cells).
const REACH = { 1: 4, 2: 7, 4: 14 };
// How long a frame may take over what is not in your hands just now (ms).
const SPARE = 2.2;
// How long after the last change the far shadows are seen to (seconds).
const LULL = 1.2;

const dyes = DYES.map((d) => new THREE.Color(d.colour).toArray());
const now = () => performance.now();

const VERT_PARS = /* glsl */ `
  attribute vec4 aLean;
  attribute vec4 aTint;
  attribute float aOpen;
  varying vec3 vLean;
  varying vec3 vOwn;
  varying vec4 vTint;
  varying vec2 vWay;
`;
const VERT = /* glsl */ `
  vec3 transformed = position;
  vLean = aLean.xyz;
  // (A ball's grain turns with it.)
  #ifdef LOOSE
    vOwn = position * length(modelMatrix[0].xyz);
  #else
    vOwn = (modelMatrix * vec4(position, 1.0)).xyz;
  #endif
  vTint = aTint;
  vWay = vec2(max(0.0, aLean.w), aOpen);
`;
const FRAG_PARS = /* glsl */ `
  uniform sampler2DArray tSnowRelief;
  uniform float uPixel;
  #ifdef LOOSE
    uniform mat4 modelMatrix;
  #endif
  varying vec3 vLean;
  varying vec3 vOwn;
  varying vec4 vTint;
  varying vec2 vWay;
  ${LIE_GLSL}
  ${SNOW_PARS}
  vec3 cColour;
  float cRough;
  // The grain of it from one side: how it tilts there (xy), how deep in.
  vec3 grit(vec2 p, float crumbs) {
    vec4 a = texture(tSnowRelief, vec3(p / 1.7, float(${POWDER})));
    vec4 b = texture(tSnowRelief, vec3(vec2(p.x * 0.6 - p.y * 0.8, p.x * 0.8 + p.y * 0.6) / 0.47, float(${POWDER})));
    vec4 c = texture(tSnowRelief, vec3(p / 1.15, float(${CRUMBS})));
    vec3 fine = vec3((a.xy * 2.0 - 1.0) * 0.36 + (b.xy * 2.0 - 1.0) * 0.32, 0.75 + 0.25 * min(1.0, a.a * 2.0));
    return mix(fine, vec3((c.xy * 2.0 - 1.0) * 1.15, min(1.0, c.a * 2.0)), crumbs);
  }
  void madeAt(vec3 at) {
    sPixel = distance(cameraPosition, at) * uPixel;
    vec3 p = vOwn;
    vec3 N = normalize(vLean);
    float ice = smoothstep(0.05, 0.75, vTint.a);
    float rough = vWay.x;
    vec4 soft = texture2D(tSoft, p.xz / 7.3 + p.y / 11.0);
    float crumbs = smoothstep(0.12, 0.7, rough + (soft.b - 0.5) * 0.35) * 0.85 * (1.0 - ice);
    vec3 w = N * N;
    w *= w;
    w /= w.x + w.y + w.z;
    vec3 bump = vec3(0.0);
    float pit = 0.0;
    if (w.y > 0.02) { vec3 g = grit(p.xz, crumbs); bump += vec3(g.x, 0.0, g.y) * w.y; pit += g.z * w.y; }
    if (w.x > 0.02) { vec3 g = grit(p.zy + 3.7, crumbs); bump += vec3(0.0, g.y, g.x) * w.x; pit += g.z * w.x; }
    if (w.z > 0.02) { vec3 g = grit(p.xy + 8.1, crumbs); bump += vec3(g.x, g.y, 0.0) * w.z; pit += g.z * w.z; }
    float foot = 1.0;
    #ifdef LOOSE
      N = normalize(mat3(modelMatrix) * normalize(N + bump));
    #else
      // At its foot it runs into the snow on the ground.
      vec4 lie = texture2D(tLie, p.xz / uLand);
      float ground = topAt(p.xz) - lie.b * goneAt(p.xz, 0.0);
      foot = smoothstep(-0.02, 0.13, p.y - ground + (soft.a - 0.5) * 0.05);
      // (In under a roof of it, no more light gets to the walls than to the
      // floor beside them.)
      float within = mix(1.0, veilAt(p.xz + N.xz * 0.35), 1.0 - smoothstep(0.0, 0.45, N.y));
      // (And what lies on its back the wind has been over, as over that.)
      vec2 w0 = vec2(p.x * 0.8 + p.z * 0.6, p.z * 0.8 - p.x * 0.6);
      vec2 q = vec2(w0.x * 0.19, w0.y * 0.062) + soft.r * 0.12;
      float r0 = texture2D(tSoft, q).g;
      vec2 blown = vec2(texture2D(tSoft, q + vec2(0.012, 0.0)).g - r0, texture2D(tSoft, q + vec2(0.0, 0.012)).g - r0) * vec2(0.19, 0.062) / 0.012 * 0.16;
      blown = vec2(blown.x * 0.8 - blown.y * 0.6, blown.x * 0.6 + blown.y * 0.8);
      N = normalize(mix(normalize(vec3(-lie.x, 1.0, -lie.y)), N, foot));
      N = normalize(N + bump * (1.0 - 0.85 * ice) * (0.75 + 0.25 * foot) - vec3(blown.x, 0.0, blown.y) * smoothstep(0.35, 0.8, N.y) * (1.0 - ice));
    #endif
    // Handled snow is a little closer and greyer than what has just fallen.
    cColour = mix(vec3(0.895, 0.92, 0.95), vec3(0.87, 0.9, 0.94), foot * (1.0 - 0.5 * crumbs));
    cColour *= vTint.rgb;
    cRough = 0.8;
    sSnow = 1.0;
    if (ice > 0.0) {
      vec3 c = mix(vec3(0.2, 0.36, 0.43), vec3(0.62, 0.74, 0.79), 0.35 * soft.r + 0.4 * soft.a);
      cColour = mix(cColour, c, ice * 0.72);
      cRough = mix(cRough, 0.07 + 0.12 * soft.b, ice);
      sSnow = 1.0 - 0.75 * ice;
    }
    sOpen = clamp(vWay.y * mix(pit, 1.0, ice), 0.04, 1.0);
    #ifndef LOOSE
      sOpen = min(sOpen, within);
    #endif
    sWorld = N;
  }
`;

// The material of all that is made of snow. shared: the cover's own uniforms;
// loose: of a ball that is rolled about, which runs into nothing.
export function madeMaterial(shared, loose = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.defines = { ...m.defines, ...SNOW_DEFINES, ...(loose ? { LOOSE: 1 } : {}) };
  m.onBeforeCompile = (shader) => {
    const { tTop, tLie, tDent, tSoft, tSnowRelief, tVeil, uLand, uPixel, uMark, uMarkOn } = shared;
    Object.assign(shader.uniforms, { tTop, tLie, tDent, tSoft, tSnowRelief, tVeil, uLand, uPixel, uMark, uMarkOn });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aLean.xyz;')
      .replace('#include <begin_vertex>', VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `madeAt(vLife);\ndiffuseColor.rgb = ${loose ? 'cColour' : 'marked(cColour, vLife, sPixel)'};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(sWorld, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => (loose ? 'life snow ball' : 'life snow made');
  // (It does not dissolve right before the camera: you look closely at what
  // you are making. The camera keeps out of it, index.js clear.)
  return living(m);
}

// ---------------------------------------------------------------- a group

// The nets of the bricks in one group, all in one geometry, each in a slot of
// its own there with a little room to grow.
class Group {
  constructor(key, x, y, z) {
    this.key = key;
    this.x = x;
    this.y = y;
    this.z = z;
    this.step = 0;
    this.nets = new Map();
    this.slots = new Map();
    this.mesh = null;
    this.knots = 0;
    this.corners = 0;
  }

  // A brick's net as it is now (null: none).
  set(key, net) {
    if (net) this.nets.set(key, net);
    else this.nets.delete(key);
    const { mesh } = this;
    if (!mesh) return;
    let slot = this.slots.get(key);
    if (slot && (!net || net.n > slot.n || net.idx.length > slot.m)) {
      this.write(slot, null);
      this.slots.delete(key);
      slot = null;
    }
    if (!net) return;
    if (!slot) {
      const g = mesh.geometry;
      slot = { v: this.knots, i: this.corners, n: room(net.n), m: room(net.idx.length) };
      if (slot.v + slot.n > g.attributes.position.count || slot.i + slot.m > g.index.count) {
        this.lay();
        return;
      }
      this.knots += slot.n;
      this.corners += slot.m;
      g.setDrawRange(0, this.corners);
      this.slots.set(key, slot);
    }
    this.write(slot, net);
  }

  write(slot, net) {
    const { attributes, index } = this.mesh.geometry;
    const { v, i, m } = slot;
    if (net) {
      attributes.position.array.set(net.pos, v * 3);
      attributes.aLean.array.set(net.lean, v * 4);
      attributes.aTint.array.set(net.tint, v * 4);
      attributes.aOpen.array.set(net.open, v);
      for (const [name, each] of [['position', 3], ['aLean', 4], ['aTint', 4], ['aOpen', 1]]) send(attributes[name], v * each, net.n * each);
    }
    const to = index.array;
    const n = net ? net.idx.length : 0;
    for (let k = 0; k < n; k++) to[i + k] = net.idx[k] + v;
    to.fill(v, i + n, i + m);
    send(index, i, m);
  }

  // Only how much light gets to a brick's has changed.
  light(key) {
    const slot = this.slots.get(key);
    const net = this.nets.get(key);
    if (!slot || !net) return;
    const { aOpen } = this.mesh.geometry.attributes;
    aOpen.array.set(net.open, slot.v);
    send(aOpen, slot.v, net.n);
  }

  // All of it laid out afresh.
  lay() {
    let n = 0;
    let m = 0;
    for (const net of this.nets.values()) {
      n += room(net.n);
      m += room(net.idx.length);
    }
    n = ceil(n * 1.3) + 1200;
    m = ceil(m * 1.3) + 6000;
    const g = new THREE.BufferGeometry();
    const attribute = (T, each, unit) => Object.assign(new THREE.BufferAttribute(new T(n * each), each, unit), { usage: THREE.DynamicDrawUsage });
    g.setAttribute('position', attribute(Float32Array, 3, false));
    g.setAttribute('aLean', attribute(Int8Array, 4, true));
    g.setAttribute('aTint', attribute(Uint8Array, 4, true));
    g.setAttribute('aOpen', attribute(Uint8Array, 1, true));
    g.setIndex(Object.assign(new THREE.BufferAttribute(new Uint32Array(m), 1), { usage: THREE.DynamicDrawUsage }));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(G / 2, G / 2, G / 2), G * 0.95);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.3, -0.3, -0.3), new THREE.Vector3(G + 0.3, G + 0.3, G + 0.3));
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.slots.clear();
    this.knots = 0;
    this.corners = 0;
    for (const [key, net] of this.nets) {
      const slot = { v: this.knots, i: this.corners, n: room(net.n), m: room(net.idx.length) };
      this.knots += slot.n;
      this.corners += slot.m;
      this.slots.set(key, slot);
      this.write(slot, net);
    }
    for (const a of [...Object.values(g.attributes), g.index]) a.clearUpdateRanges();
    g.setDrawRange(0, this.corners);
  }
}

const room = (n) => ceil((n * 1.2 + 24) / 24) * 24;
function send(attribute, from, many) {
  attribute.addUpdateRange(from, many);
  attribute.needsUpdate = true;
  // (Once it is sent, those are done with.)
  attribute.onUploadCallback = clearRanges;
}
function clearRanges() {
  this.clearUpdateRanges();
}

// ---------------------------------------------------------------- them all

export class Made {
  // cover: cover.js; far: ../light.js FarShadow.
  constructor(gl, world, snow, { cover, lie, far, quality }) {
    this.gl = gl;
    this.world = world;
    this.field = snow.field;
    this.lie = lie;
    this.far = far;
    this.cover = cover;
    this.group = new THREE.Group();
    this.group.name = 'made snow';
    this.material = madeMaterial(cover.uniforms);
    this.open = new Openness(this.field);
    this.groups = new Map();
    // Each brick as it was last looked at: { d, c }.
    this.seen = new Map();
    // Groups being drawn finer or plainer, or for the first time.
    this.jobs = new Map();
    // Bricks whose light is to be worked out again, and columns of the ground.
    this.dim = new Set();
    this.shaded = new Set();
    this.quiet = 0;
    this.stale = false;
    const { W, D } = world;
    this.veil = new Uint8Array(W * D * 16).fill(255);
    this.veilTexture = new THREE.DataTexture(this.veil, W * 4, D * 4, THREE.RedFormat, THREE.UnsignedByteType);
    Object.assign(this.veilTexture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1 });
    this.veilTexture.needsUpdate = true;
    cover.uniforms.tVeil.value = this.veilTexture;
    this.setQuality(quality);
    for (const key of this.field.bricks.keys()) this.field.fresh.add(key);
    this.started = false;
  }

  setQuality(quality) {
    this.ranges = FINE[quality] ?? FINE.low;
  }

  // Whether some of it is still to be drawn as it should be.
  get busy() {
    return this.jobs.size > 0;
  }

  groupAt(x, y, z, make) {
    const { W, H, D } = this.world;
    if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) return null;
    const key = ((x >> 2) * 1024 + (z >> 2)) * 1024 + (y >> 2);
    let g = this.groups.get(key);
    if (!g && make) this.groups.set(key, (g = new Group(key, x & ~3, y & ~3, z & ~3)));
    return g;
  }

  // How far a group is from the nearer of you and the camera.
  distance(g, eyes) {
    let best = 1e9;
    for (const p of eyes) best = min(best, hypot(max(0, abs(p.x - g.x - G / 2) - G / 2), max(0, abs(p.y - g.y - G / 2) - G / 2), max(0, abs(p.z - g.z - G / 2) - G / 2)));
    return best;
  }

  // How fine a group should be at that distance, being this fine now.
  wants(distance, step) {
    const [a, b] = this.ranges;
    const slack = (s) => (step === s ? 1.12 : 1);
    return distance < a * slack(1) ? 1 : distance < b * slack(2) * slack(1) ? 2 : 4;
  }

  update(dt, camera, you) {
    const eyes = [camera.position, you];
    this.quiet += dt;
    this.look(eyes);
    // What is new comes first, all at once if you are waiting for it.
    const until = now() + (this.started ? SPARE : 250);
    for (const g of this.groups.values()) {
      if (this.jobs.has(g.key)) continue;
      const step = this.wants(this.distance(g, eyes), g.step);
      if (step !== g.step) this.jobs.set(g.key, { g, step, keys: this.places(g), nets: new Map(), far: 0 });
    }
    if (this.jobs.size) {
      for (const j of this.jobs.values()) j.far = this.distance(j.g, eyes) + (j.g.step ? 8 : 0);
      for (const j of [...this.jobs.values()].sort((a, b) => a.far - b.far)) {
        if (now() > until) break;
        this.work(j, until);
      }
    }
    this.started = true;
    this.light(until);
    if (this.stale && this.quiet > LULL && !this.jobs.size) {
      this.stale = false;
      this.far.dirty = true;
    }
  }

  // Which bricks have changed since the last time, and what of the nets that
  // changes: those are drawn again at once.
  look(eyes) {
    const { field, seen } = this;
    if (!field.fresh.size) return;
    const again = new Map();
    const { H, D } = this.world;
    for (const key of field.fresh) {
      const b = field.bricks.get(key) ?? null;
      const was = seen.get(key) ?? null;
      const d = b ? b.d : EMPTY;
      const shape = changed(was ? was.d : EMPTY, d);
      const colour = (was?.c ?? null) !== (b?.c ?? null) ? changed(was?.c ?? EMPTY, b?.c ?? EMPTY) : null;
      if (b) seen.set(key, { d, c: b.c });
      else seen.delete(key);
      if (!shape && !colour) continue;
      const box = !shape ? colour : !colour ? shape : shape.map((v, i) => (i & 1 ? max(v, colour[i]) : min(v, colour[i])));
      const y = key % H;
      const xz = (key - y) / H;
      const z = xz % D;
      const x = (xz - z) / D;
      if (shape) {
        this.open.forget(key);
        this.dimRound(x, y, z);
      }
      for (let a = -1; a <= 1; a++) {
        const i = a < 0 ? box[0] : a ? 15 - box[1] : 0;
        for (let c = -1; c <= 1; c++) {
          const k = c < 0 ? box[4] : c ? 15 - box[5] : 0;
          for (let e = -1; e <= 1; e++) {
            const j = e < 0 ? box[2] : e ? 15 - box[3] : 0;
            const g = this.groupAt(x + a, y + e, z + c, !a && !c && !e);
            if (!g) continue;
            const job = this.jobs.get(g.key);
            const reach = REACH[job ? 4 : g.step || 1];
            if (max(i, j, k) >= reach) continue;
            const to = ((x + a) * D + z + c) * H + y + e;
            if (g.step) again.set(to, g);
            // (And in what is being made ready.)
            if (job) job.keys.add(to);
          }
        }
      }
    }
    field.fresh.clear();
    this.quiet = 0;
    this.stale = true;
    // (A brick at the edge of what there is of a new group.)
    for (const [key, g] of again) {
      const y = key % H;
      const xz = (key - y) / H;
      const z = xz % D;
      this.redo(g, key, (xz - z) / D, y, z, eyes);
    }
  }

  // Which bricks of a group may have a net: those with snow in them, and
  // those right before one that has.
  places(g) {
    const keys = new Set();
    const { H, D } = this.world;
    const { field } = this;
    for (let x = g.x; x < g.x + G; x++) {
      for (let z = g.z; z < g.z + G; z++) {
        for (let y = g.y; y < g.y + G; y++) {
          let some = false;
          for (let n = 0; n < 8 && !some; n++) some = field.brick(x + (n & 1), y + ((n >> 1) & 1), z + (n >> 2)) !== undefined;
          if (some) keys.add((x * D + z) * H + y);
        }
      }
    }
    return keys;
  }

  net(g, x, y, z, step) {
    const net = netOf(this.field, x, y, z, step, dyes, ICED, this.low(x, y, z));
    if (!net) return null;
    this.bake(net, x, y, z);
    // (By the group's corner.)
    const { pos } = net;
    const [a, b, c] = [x - g.x, y - g.y, z - g.z];
    if (a || b || c) {
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += a;
        pos[i + 1] += b;
        pos[i + 2] += c;
      }
    }
    net.at = [x, y, z];
    return net;
  }

  // How open each knot of a net (still by its own brick's corner) is.
  bake(net, x, y, z, by = [0, 0, 0]) {
    net.open ??= new Uint8Array(net.n);
    if (!this.open.look(x, y, z)) {
      net.open.fill(255);
      return;
    }
    const { lean, pos } = net;
    for (let i = 0; i < net.n; i++) net.open[i] = 255 * this.open.at(x + pos[i * 3] - by[0], y + pos[i * 3 + 1] - by[1], z + pos[i * 3 + 2] - by[2], lean[i * 4] / 127, lean[i * 4 + 1] / 127, lean[i * 4 + 2] / 127);
  }

  // Under what height a brick's snow is in the ground.
  low(x, y, z) {
    const { lie } = this;
    const { W, D } = this.world;
    let any = false;
    for (let a = -1; a <= 1 && !any; a++) {
      for (let b = -1; b <= 1 && !any; b++) {
        const [i, k] = [x + a, z + b];
        any = i >= 0 && k >= 0 && i < W && k < D && lie.kind[i * D + k] === LAND && y <= lie.tops[i * D + k];
      }
    }
    if (!any) return null;
    return (px, pz) => {
      const c = floor(px) * D + floor(pz);
      if (px < 0 || pz < 0 || px >= W || pz >= D || lie.kind[c] === NONE || !lie.look(px, pz, floor(px), floor(pz))) return -9;
      return lie.at.bed - 0.06;
    };
  }

  redo(g, key, x, y, z) {
    const net = this.net(g, x, y, z, g.step);
    if (!g.mesh) {
      if (net) g.nets.set(key, net);
      if (net) this.show(g);
      return;
    }
    g.set(key, net);
    if (!g.nets.size) this.hide(g);
    else this.twin(g);
  }

  // The far shadow's own of a mesh has the same shape as it does.
  twin(g) {
    const twin = this.far.twins.get(g.mesh);
    if (twin) twin.geometry = g.mesh.geometry;
  }

  show(g) {
    if (g.mesh) return;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    mesh.name = 'made snow';
    mesh.position.set(g.x, g.y, g.z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    g.mesh = mesh;
    g.lay();
    this.group.add(mesh);
    this.far.add(mesh);
  }

  hide(g) {
    if (!g.mesh) return;
    this.far.remove(g.mesh);
    this.group.remove(g.mesh);
    g.mesh.geometry.dispose();
    g.mesh = null;
    g.slots.clear();
  }

  // Goes on with a group's nets at another fineness, and puts them in the
  // place of those there when all are done.
  work(j, until) {
    const { H, D } = this.world;
    const { g } = j;
    for (const key of j.keys) {
      if (now() > until) return;
      j.keys.delete(key);
      const y = key % H;
      const xz = (key - y) / H;
      const z = xz % D;
      const net = this.net(g, (xz - z) / D, y, z, j.step);
      if (net) j.nets.set(key, net);
      else j.nets.delete(key);
    }
    this.jobs.delete(g.key);
    g.step = j.step;
    g.nets = j.nets;
    if (!g.nets.size) {
      this.hide(g);
      if (!this.places(g).size) this.groups.delete(g.key);
      return;
    }
    if (g.mesh) g.lay();
    else this.show(g);
    this.twin(g);
  }

  // ------------------------------------------------ its light

  dimRound(x, y, z) {
    const r = ceil(OPEN_REACH);
    const { W, H, D } = this.world;
    for (let a = -r; a <= r; a++) {
      for (let c = -r; c <= r; c++) {
        if (a * a + c * c > 10 || x + a < 0 || z + c < 0 || x + a >= W || z + c >= D) continue;
        const column = (x + a) * D + z + c;
        const top = this.lie.tops[column];
        if (abs(top - y) <= r) this.shaded.add(column);
        for (let b = -r; b <= r; b++) {
          const key = column * H + y + b;
          if (y + b >= 0 && y + b < H && this.seen.has(key)) this.dim.add(key);
        }
      }
    }
  }

  light(until) {
    const { H, D } = this.world;
    for (const key of this.dim) {
      if (now() > until) return;
      this.dim.delete(key);
      const y = key % H;
      const xz = (key - y) / H;
      const z = xz % D;
      const x = (xz - z) / D;
      const g = this.groupAt(x, y, z);
      const net = g?.nets.get(key);
      if (!net) continue;
      this.bake(net, x, y, z, [x - g.x, y - g.y, z - g.z]);
      g.light(key);
    }
    let n = 0;
    for (const column of this.shaded) {
      if (now() > until) break;
      this.shaded.delete(column);
      const z = column % D;
      this.shadow((column - z) / D, z);
      n++;
    }
    if (n) this.veilTexture.needsUpdate = true;
  }

  // How much what is made of snow keeps the light off the ground in a column.
  shadow(x, z) {
    const { lie, open, veil, world } = this;
    const w = world.W * 4;
    const y = lie.tops[x * world.D + z];
    const some = y > 0 && open.look(x, min(world.H - 1, y), z);
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 4; i++) {
        let v = 1;
        if (some) {
          const [px, pz] = [x + (i + 0.5) / 4, z + (k + 0.5) / 4];
          const top = lie.look(px, pz, x, z) ? lie.at.bed + lie.at.rest : y;
          // (Dark under the snow itself, and so along the foot of it.)
          let h = top;
          while (h < top + 1 && this.field.sample(px, h + 0.1, pz) > 31.5) h += 0.25;
          v = open.at(px, h, pz, 0, 1, 0) * (h > top ? 0.4 : 1);
        }
        veil[(z * 4 + k) * w + x * 4 + i] = round(v * 255);
      }
    }
  }

  // How open it is under made snow there: 1 in the open (for who stands
  // there, and for the camera).
  shelter(px, pz) {
    const { W, D } = this.world;
    const x = floor(px * 4);
    const z = floor(pz * 4);
    if (x < 0 || z < 0 || x >= W * 4 || z >= D * 4) return 1;
    return this.veil[z * W * 4 + x] / 255;
  }

  dispose() {
    for (const g of this.groups.values()) this.hide(g);
    this.groups.clear();
    this.material.dispose();
    this.veilTexture.dispose();
    this.group.removeFromParent();
  }
}
