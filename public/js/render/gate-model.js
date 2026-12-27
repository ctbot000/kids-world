// A bridge gate as itself (blocks.js BRIDGE_GATE, shared/bridges.js), not
// made of boxes: two round wooden posts on stone feet, a red beam across
// their tops under a dark cap, a tie beam below it and a golden star in the
// middle, and between the posts a mist of light that swirls and shimmers —
// the way over the sea to the island the gate leads to, in that island's
// colours (sky blue for a sunny one, pink for a candy one…), or grey and
// faint while it leads nowhere yet.
//
// Laid out in a cell's units, its foot in the middle of the floor at the
// origin, facing -z like all furniture (shared/furniture.js): you cross it
// from in front. Taller than its cell, as a gate is. The mist moves by
// group.userData.tick(time), which render/terrain.js calls.
import * as THREE from '../../vendor/three.module.js';
import { at, bake, roundedBox } from './gashapon-model.js';

// How each part takes the light: three's physical material settings.
export const GATE_FINISH = {
  wood: { color: '#c98a52', roughness: 0.5, clearcoat: 0.35, envMapIntensity: 0.6 },
  stone: { color: '#a3a9b1', roughness: 0.75, envMapIntensity: 0.4 },
  red: { color: '#e8453c', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.9 },
  cap: { color: '#3b2a24', roughness: 0.45, clearcoat: 0.5, envMapIntensity: 0.6 },
  gold: { color: '#f2c03a', metalness: 0.9, roughness: 0.25, envMapIntensity: 1.1 },
};

// The mist's two colours for the kind of island a gate leads to
// (worldgen.js THEMES), and for one leading nowhere yet ('').
export const MIST = {
  '': ['#b9c0c8', '#eef1f4'],
  sunny: ['#5fc4f0', '#9ff0e0'],
  real: ['#4f86a0', '#dbe6e6'],
  snowy: ['#cfe8ff', '#ffffff'],
  realsnow: ['#a9c6de', '#f6fbff'],
  candy: ['#ff9fd2', '#c9a6ff'],
  desert: ['#ffcf5c', '#ffb48a'],
  volcano: ['#ff7a1f', '#ffd23f'],
  park: ['#ffd23f', '#ff8fc8'],
  race: ['#fff07a', '#9fd8ff'],
  skyrace: ['#ffc65a', '#7fc3dc'],
  zoo: ['#9bd44a', '#ffe27a'],
  escape: ['#a27bff', '#62e0d0'],
  flat: ['#8fe36b', '#a8e6ff'],
  grow: ['#7fe0a0', '#5fd0c8'],
};
export const mistOf = (theme) => MIST[theme] ?? MIST.sunny;

// How big it is: the posts' half spread and height, and the mist between.
export const GATE = { spread: 0.42, height: 2.16, mist: { w: 0.74, h: 1.74, y: 0.08 } };

const MIST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Swirling bands of the two colours, ripples of light rising through them,
// soft at the edges and fainter for a gate that leads nowhere; drawn with
// its colour already times its alpha.
const MIST_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - vec2(0.5, 0.42)) * vec2(1.0, 2.2);
    float r = length(p);
    float a = atan(p.y, p.x);
    float swirl = 0.5 + 0.5 * sin(a * 3.0 + r * 12.0 - uTime * 2.1);
    float rise = 0.5 + 0.5 * sin(vUv.y * 16.0 - uTime * 2.6 + sin(vUv.x * 8.0 + uTime * 0.7) * 1.6);
    vec3 col = mix(uA, uB, swirl) + vec3(1.0) * pow(rise, 8.0) * 0.45;
    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
    float alpha = edge * (0.42 + 0.3 * swirl) * uStrength;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// The mist's material, for one kind of island ('' for none).
function mistMaterial(theme) {
  const [a, b] = mistOf(theme);
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uStrength: { value: theme ? 1 : 0.55 } },
    vertexShader: MIST_VERT,
    fragmentShader: MIST_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// Materials for every part, each made by `make` from its settings. The
// mists, one for each kind of island, are made as they are first needed
// (mist(theme)), all moved by the same ticks.
export function gateMaterials(make = (f) => new THREE.MeshPhysicalMaterial({ metalness: 0, ...f })) {
  const out = {};
  for (const [k, f] of Object.entries(GATE_FINISH)) out[k] = make(f);
  const mists = new Map();
  out.mist = (theme = '') => {
    const key = theme && MIST[theme] ? theme : theme ? 'sunny' : '';
    if (!mists.has(key)) mists.set(key, mistMaterial(key));
    return mists.get(key);
  };
  out.mists = mists;
  // A sea bridge's pennants, in the first colour of the mist of the island
  // it leads to (grey for none yet), made as they are first needed.
  const flags = new Map();
  out.flag = (theme = '') => {
    const key = MIST[theme] ? theme : '';
    if (!flags.has(key)) flags.set(key, make({ color: mistOf(key)[0], roughness: 0.6, sheen: 0.4, side: THREE.DoubleSide }));
    return flags.get(key);
  };
  return out;
}

// A five-pointed star standing up, facing -z: outer radius r, d deep.
function starShape(r, d) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    if (i === 0) s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
    else s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

const shapes = {};

function gateShapes() {
  if (shapes.gate) return shapes.gate;
  const { spread, height } = GATE;
  const parts = { wood: [], stone: [], red: [], cap: [], gold: [] };
  for (const side of [-1, 1]) {
    parts.stone.push({ g: new THREE.CylinderGeometry(0.095, 0.11, 0.08, 16), m: at(side * spread, 0.04, 0) });
    parts.wood.push({ g: new THREE.CylinderGeometry(0.06, 0.07, height - 0.08, 16), m: at(side * spread, 0.08 + (height - 0.08) / 2, 0) });
  }
  // The red beam across the tops, its dark cap over it, and the tie beam a
  // little lower, through the posts.
  parts.red.push({ g: roundedBox(1.14, 0.13, 0.17, 0.03), m: at(0, height - 0.02, 0) });
  parts.cap.push({ g: roundedBox(1.32, 0.07, 0.24, 0.025), m: at(0, height + 0.08, 0) });
  parts.red.push({ g: roundedBox(0.98, 0.07, 0.1, 0.02), m: at(0, height - 0.3, 0) });
  // A golden star between the beams, on the side you cross from and the other.
  for (const z of [-0.075, 0.075]) parts.gold.push({ g: starShape(0.085, 0.03), m: at(0, height - 0.16, z) });
  const body = {};
  for (const [k, l] of Object.entries(parts)) if (l.length) body[k] = bake(l);
  const { w, h, y } = GATE.mist;
  const mist = new THREE.PlaneGeometry(w, h);
  mist.translate(0, y + h / 2, 0);
  shapes.gate = { body, mist };
  return shapes.gate;
}

// A whole bridge gate in the materials given (gateMaterials), its mist in
// the colours of the kind of island it leads to (`theme`, '' for none).
export function gateModel(materials, theme = '') {
  const s = gateShapes();
  const group = new THREE.Group();
  group.name = 'bridge-gate';
  for (const [k, g] of Object.entries(s.body)) {
    const m = new THREE.Mesh(g, materials[k]);
    m.userData.shared = true;
    group.add(m);
  }
  const mistMat = materials.mist(theme);
  const mist = new THREE.Mesh(s.mist, mistMat);
  mist.renderOrder = 4;
  mist.userData.shared = true;
  group.add(mist);
  // (Every gate's mist of one colour is the one material: they swirl in
  // step, so none jumps as another goes out of sight.)
  group.userData.together = true;
  group.userData.tick = (time) => {
    mistMat.uniforms.uTime.value = time;
  };
  return group;
}

// A sea bridge's arch (blocks.js SEA_BRIDGE, shared/sea-bridges.js): two
// square stone towers astride the bridge's planks, two cells out either side
// of its middle, with pointed dark caps, a wooden beam across their tops
// with a red board and a golden star on it, a lantern hanging inside each
// tower, and a pennant flying from each cap in the colours of the island it
// leads to (grey while it leads nowhere). Laid out as the gate is, its foot
// in the middle of its cell, facing -z, back along the planks; far wider and
// taller than its cell.
export const ARCH = { spread: 2, height: 3.3, tower: 0.78 };

function archShapes() {
  if (shapes.arch) return shapes.arch;
  const { spread, height, tower } = ARCH;
  const parts = { wood: [], stone: [], red: [], cap: [], gold: [] };
  for (const side of [-1, 1]) {
    const x = side * spread;
    parts.stone.push({ g: roundedBox(tower, height, tower, 0.06), m: at(x, height / 2 - 0.5, 0) });
    parts.stone.push({ g: roundedBox(tower + 0.16, 0.14, tower + 0.16, 0.04), m: at(x, height - 0.5, 0) });
    parts.cap.push({ g: new THREE.ConeGeometry(tower * 0.78, 0.8, 4), m: at(x, height - 0.03, 0, 0, Math.PI / 4) });
    parts.wood.push({ g: new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), m: at(x, height + 0.6, 0) });
    // The lantern, hanging from the beam just inside the tower.
    parts.gold.push({ g: roundedBox(0.2, 0.28, 0.2, 0.04), m: at(x - side * 0.62, height - 1.32, 0) });
    parts.wood.push({ g: new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), m: at(x - side * 0.62, height - 0.98, 0) });
  }
  parts.wood.push({ g: roundedBox(spread * 2 + 0.6, 0.22, 0.3, 0.05), m: at(0, height - 0.72, 0) });
  parts.red.push({ g: roundedBox(1.5, 0.42, 0.12, 0.04), m: at(0, height - 1.04, 0) });
  for (const z of [-0.07, 0.07]) parts.gold.push({ g: starShape(0.13, 0.03), m: at(0, height - 1.04, z) });
  const body = {};
  for (const [k, l] of Object.entries(parts)) if (l.length) body[k] = bake(l);
  // A pennant: a long triangle off its pole.
  const flag = new THREE.BufferGeometry();
  flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.16, 0, 0, -0.16, 0, 0.62, 0, 0], 3));
  flag.computeVertexNormals();
  shapes.arch = { body, flag };
  return shapes.arch;
}

// A whole sea bridge's arch in the materials given (gateMaterials), its
// pennants in the colours of the kind of island it leads to (`theme`, ''
// for none). They flutter by group.userData.tick(time).
export function seaArchModel(materials, theme = '') {
  const s = archShapes();
  const group = new THREE.Group();
  group.name = 'sea-bridge';
  for (const [k, g] of Object.entries(s.body)) {
    const m = new THREE.Mesh(g, materials[k]);
    m.userData.shared = true;
    group.add(m);
  }
  const flags = [];
  for (const side of [-1, 1]) {
    const f = new THREE.Mesh(s.flag, materials.flag(theme));
    f.position.set(side * ARCH.spread, ARCH.height + 0.78, 0);
    f.userData.shared = true;
    group.add(f);
    flags.push(f);
  }
  group.userData.tick = (time) => {
    flags.forEach((f, i) => {
      f.rotation.y = Math.PI / 2 + Math.sin(time * 2.4 + i) * 0.35;
      f.updateMatrix();
    });
  };
  return group;
}
