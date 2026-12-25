// Santa Claus as he comes to an island (shared/santa.js, santa-view.js): Santa
// himself, one of the island's own people (avatar.js) grown big and round, with
// a face, a suit and a hat of his own; his sleigh, red with gold trim and curled
// gold runners, a garland and jingle bells round it, a lantern at each front
// corner, and a sack of presents behind the seat; and five reindeer in front of
// it, in pairs behind Rudolph and his shiny red nose, on red straps with bells,
// their reins running back to Santa's hands.
//
// The sleigh faces +z, its middle on the ground at the origin.
import * as THREE from '../../vendor/three.module.js';
import { SEAT, TEAM } from '../shared/santa.js';
import { GROWN_UP } from '../shared/words.js';
import { Avatar, furry } from './avatar.js';
import { toyFigure } from './capsule-toys.js';
import { CritterModel } from './critter-models.js';
import { caneStuff, cordStuff, firGarland, giftStuff, harnessed, realCane, reinStuff, sackStuff, sleighStuff } from './life/santa.js';
import { overshoot, partyMaterials, presentShape } from './party-model.js';
import { bake, blobShadow, cone, cylinder, geo, glowSprite, lathe, mesh, roundedBox, sphere, toon, torus, toyMaterial } from './toon.js';

const RED = '#c8202f';
const GOLD = '#f0b93a';
const GREEN = '#1f6b45';
const TAU = Math.PI * 2;

// The materials of a present, and of the toy in it (capsule-toys.js), made once.
let party = null;
export const presentMaterials = () => (party ??= partyMaterials(toyMaterial));
// Polished gold; red paint with a deep shine; and burlap.
const made = new Map();
const own = (key, params) => {
  if (!made.has(key)) made.set(key, toyMaterial(params));
  return made.get(key);
};
const gold = () => own('gold', { color: GOLD, metalness: 0.75, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.5, emissive: new THREE.Color('#8a5200'), emissiveIntensity: 0.35 });
const paint = () => own('paint', { color: RED, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1 });
const burlap = () => own('burlap', { color: '#b3854f', roughness: 0.92, envMapIntensity: 0.3 });
const lamplight = () => own('lamplight', { color: '#fff0c0', roughness: 0.2, emissive: new THREE.Color('#ffc45e'), emissiveIntensity: 1.3 });

const Y = new THREE.Vector3(0, 1, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const placed = (x, y, z, { rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx } = {}) => new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v3(sx, sy, sz));
// A rod of length 1 along y, stood from a to b, r thick.
const between = (a, b, r) => {
  const d = b.clone().sub(a);
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize()), v3(r, d.length(), r));
};
// With its corners numbered, as bake() wants them.
const indexed = (g) => {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
};

// ---------------------------------------------------------------- Santa

export const SANTA_LOOK = { animal: GROWN_UP, fur: 'tan', shirt: 0, skin: 'fair', hair: 'short', hairColor: 'silver', face: 'glasses-santa', head: 'round', gender: 'boy', hat: 'santa', outfit: 'santa', shape: { key: 'santa', width: 1.34, belly: 0.15, low: 0.3 } };

// How much wider he is drawn than anyone else.
const WIDE = 1.14;

// (real: as on a Real Island, life/santa.js: him, his sleigh and his team.)
export function santaFigure(real = false) {
  if (real) return new Avatar({ ...SANTA_LOOK, shape: { key: 'santa-real', width: 1.27, belly: 0.17, low: 0.34 } }, { name: 'Santa Claus', real });
  const av = new Avatar(SANTA_LOOK, { name: 'Santa Claus' });
  // Short and wide, with a big jolly head, all its hair as white as his beard,
  // and black gloves.
  av.root.scale.set(WIDE, 1, WIDE);
  av.skull.scale.multiply(new THREE.Vector3(1.24, 1.36, 1.24));
  const hair = toon('#d9dbe4');
  av.skull.traverse((o) => {
    if (o.isMesh && o.material === hair) o.material = furry();
  });
  const glove = toon('#26212b');
  for (const hand of av.hands) hand.traverse((o) => o.isMesh && (o.material = glove));
  return av;
}

// ---------------------------------------------------------------- his sleigh

// One side of it, as you see it from beside it: its top edge from the scroll at
// the front, dipping to step in over, up to the scroll at the back; and round
// under it back to the front. Each [z, y].
const TOP_EDGE = [[1.3, 1.2], [1.12, 1.02], [0.86, 0.86], [0.5, 0.75], [0.12, 0.75], [-0.28, 0.86], [-0.68, 1.06], [-1, 1.28], [-1.24, 1.46]];
const BACK_EDGE = [[-1.24, 1.46], [-1.4, 1.5], [-1.45, 1.36], [-1.34, 1.1], [-1.22, 0.82], [-1.08, 0.54], [-0.88, 0.37]];
const FRONT_EDGE = [[0.72, 0.37], [1, 0.48], [1.22, 0.7], [1.38, 0.96], [1.45, 1.18], [1.39, 1.28], [1.3, 1.2]];
const HALF = 0.62;

const line2 = (pts) => new THREE.SplineCurve(pts.map(([z, y]) => new THREE.Vector2(z, y)));
const line3 = (pts, x) => new THREE.CatmullRomCurve3(pts.map(([z, y]) => v3(x, y, z)));
// Something cut out in z and y, pushed out thick along x (its middle at 0).
const cutOut = (shape, thick, bevel) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -thick / 2 + bevel);
  g.rotateY(-Math.PI / 2);
  return indexed(g);
};
// A sheet wide along x, bent along a line of [z, y], thick.
const bent = (pts, wide, thick) => {
  const mid = line2(pts).getPoints(18);
  const [one, two] = [[], []];
  mid.forEach((p, i) => {
    const d = mid[Math.min(mid.length - 1, i + 1)].clone().sub(mid[Math.max(0, i - 1)]).normalize();
    one.push(new THREE.Vector2(p.x - d.y * thick * 0.5, p.y + d.x * thick * 0.5));
    two.unshift(new THREE.Vector2(p.x + d.y * thick * 0.5, p.y - d.x * thick * 0.5));
  });
  return cutOut(new THREE.Shape([...one, ...two]), wide, 0.012);
};
const tube = (curve, r, steps = 40) => new THREE.TubeGeometry(curve, steps, r, 8, false);

const star = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.45 : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
};

// The sleigh's parts, fused into one shape for each material: { key: shape }.
const sleighShapes = (real = false) => {
  const parts = {};
  const put = (key, g, m = new THREE.Matrix4()) => (parts[key] ??= []).push({ g: indexed(g), m });
  const side = new THREE.Shape();
  side.moveTo(...TOP_EDGE[0]);
  side.splineThru(TOP_EDGE.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
  side.splineThru(BACK_EDGE.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
  side.lineTo(...FRONT_EDGE[0]);
  side.splineThru(FRONT_EDGE.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
  const panel = cutOut(side, 0.09, 0.02);
  const starShape = cutOut(star(), 0.5, 0.12);
  for (const s of [-1, 1]) {
    const x = s * HALF;
    put('paint', panel, placed(x, 0, 0));
    // Gold along its edges, a bead at the end of each scroll, and a star on it.
    put('gold', tube(line3(TOP_EDGE, x), 0.038, 48));
    put('gold', tube(line3(BACK_EDGE, x), 0.03));
    put('gold', tube(line3([BACK_EDGE.at(-1), [0, 0.355], FRONT_EDGE[0]], x), 0.026, 12));
    put('gold', tube(line3(FRONT_EDGE, x), 0.03));
    for (const [z, y] of [[1.38, 1.19], [-1.36, 1.41]]) put('gold', sphere(1, 14, 10), placed(x, y, z, { sx: 0.075, sy: 0.05, sz: 0.05 }));
    put('gold', starShape, placed(x + s * 0.05, 0.62, -0.62, { sx: 0.12, sy: 0.125, sz: 0.125 }));
    put('gold', torus(1, 0.09), placed(x + s * 0.05, 0.62, -0.62, { ry: Math.PI / 2, sx: 0.18, sy: 0.18, sz: 0.18 }));
    // The runner, along the ground and curling up in front, on its struts.
    const rx = s * 0.52;
    put('gold', tube(line3([[-1.42, 0.13], [-1.18, 0.05], [-0.4, 0.042], [0.6, 0.042], [1.12, 0.08], [1.52, 0.27], [1.72, 0.58], [1.64, 0.88], [1.42, 0.94], [1.32, 0.79], [1.42, 0.7]], rx), 0.042, 64));
    for (const z of [-0.8, -0.05, 0.62]) {
      put('gold', cylinder(1, 1, 1, 8), between(v3(rx, 0.05, z - 0.06), v3(x * 0.94, 0.39, z + 0.04), 0.026));
      put('gold', sphere(1, 10, 8), placed(rx, 0.06, z - 0.06, { sx: 0.05 }));
    }
    // A lantern on the front corner: gold, with a light in it.
    const [ly, lz] = [1.36, 1.3];
    put('gold', cylinder(0.06, 0.075, 0.035, 14), placed(x, ly, lz));
    put('lamplight', cylinder(0.05, 0.05, 0.13, 14), placed(x, ly + 0.08, lz));
    for (let i = 0; i < 4; i++) put('gold', cylinder(0.007, 0.007, 0.13, 6), placed(x + Math.cos((i * TAU) / 4 + 0.8) * 0.056, ly + 0.08, lz + Math.sin((i * TAU) / 4 + 0.8) * 0.056));
    put('gold', cone(0.08, 0.075, 14), placed(x, ly + 0.182, lz));
    put('gold', torus(0.024, 0.007), placed(x, ly + 0.235, lz));
    // A garland hung along it in swags, with red berries and gold balls.
    const top = line2(TOP_EDGE);
    const swags = 3;
    for (let i = 0; i <= 54 && !real; i++) {
      const u = 0.09 + (i / 54) * 0.82;
      const p = top.getPoint(u);
      const hang = Math.abs(Math.sin((i / 54) * swags * Math.PI)) * 0.15;
      const [y, z] = [p.y - 0.035 - hang, p.x];
      const wild = Math.sin(i * 12.9) * 0.5 + 0.5;
      put(i % 2 ? 'pine' : 'pine2', sphere(1, 7, 5), placed(x + s * (0.065 + 0.012 * wild), y, z, { rx: i, rz: i * 2.1, sx: 0.04, sy: 0.052 + 0.014 * wild, sz: 0.04 }));
      if (i % 4 === 2) put('berry', sphere(1, 9, 7), placed(x + s * 0.112, y - 0.012 + 0.03 * wild, z, { sx: 0.02 }));
    }
    for (let i = 0; i <= swags; i++) {
      const p = top.getPoint(0.09 + (i / swags) * 0.82);
      put('gold', sphere(1, 14, 10), placed(x + s * 0.11, p.y - 0.045, p.x, { sx: 0.05 }));
    }
  }
  // Between the runners; the floor, the back and the front, each bent up.
  for (const z of [-0.8, 0.62]) put('gold', cylinder(0.022, 0.022, 1.04, 8), placed(0, 0.21, z - 0.01, { rz: Math.PI / 2 }));
  put('paint', roundedBox(HALF * 2, 0.07, 1.72, 0.02), placed(0, 0.4, -0.06));
  put('paint', bent([[-0.86, 0.38], [-1.06, 0.56], [-1.2, 0.84], [-1.32, 1.12], [-1.4, 1.36], [-1.36, 1.46]], HALF * 2, 0.06));
  put('paint', bent([[0.68, 0.38], [0.98, 0.5], [1.2, 0.72], [1.35, 0.97], [1.41, 1.17], [1.36, 1.24]], HALF * 2, 0.06));
  put('gold', cylinder(0.034, 0.034, HALF * 2, 10), placed(0, 1.47, -1.37, { rz: Math.PI / 2 }));
  put('gold', cylinder(0.034, 0.034, HALF * 2, 10), placed(0, 1.25, 1.36, { rz: Math.PI / 2 }));
  // Jingle bells across the front.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.22;
    put('gold', sphere(1, 14, 10), placed(x, 1.05, 1.45, { sx: 0.052 }));
    put('dark', roundedBox(0.06, 0.008, 0.02, 0.003), placed(x, 1.012, 1.48, { rx: 0.4 }));
  }
  // The seat, buttoned green velvet, and its back.
  put('paint', roundedBox(HALF * 2 - 0.1, 0.3, 0.56, 0.03), placed(0, 0.55, -0.1));
  put('velvet', roundedBox(HALF * 2 - 0.12, 0.13, 0.62, 0.055), placed(0, 0.745, -0.08));
  put('velvet', roundedBox(HALF * 2 - 0.12, 0.66, 0.13, 0.055), placed(0, 1.06, -0.43, { rx: -0.14 }));
  put('gold', tube(line3([[-0.45, 0.72], [-0.5, 1.2], [-0.51, 1.4]], -HALF + 0.08), 0.022, 10));
  put('gold', tube(line3([[-0.45, 0.72], [-0.5, 1.2], [-0.51, 1.4]], HALF - 0.08), 0.022, 10));
  put('gold', cylinder(0.024, 0.024, HALF * 2 - 0.14, 8), placed(0, 1.4, -0.51, { rz: Math.PI / 2 }));
  for (const y of [0.95, 1.2]) for (let i = 0; i < 4; i++) put('gold', sphere(1, 8, 6), placed((i - 1.5) * 0.26, y, -0.375 - (y - 1.06) * 0.14, { sx: 0.016 }));
  return Object.fromEntries(Object.entries(parts).map(([k, list]) => [k, bake(list)]));
};

// The sack, slumped in the back, tied round with a cord but open at the top,
// and what sticks up out of it: two candy canes.
const sackShape = () => {
  const g = lathe([[0, 0], [0.3, 0.01], [0.42, 0.1], [0.46, 0.28], [0.43, 0.5], [0.37, 0.68], [0.34, 0.78], [0.38, 0.88], [0.42, 0.93], [0.4, 0.955], [0.35, 0.9], [0.3, 0.82], [0, 0.8]], 34).clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const k = 1 + 0.045 * Math.sin(a * 5 + y * 7) + 0.03 * Math.sin(a * 11 - y * 12) + 0.03 * Math.sin(y * 16 + a * 2);
    p.setXYZ(i, x * k * 1.12, y + 0.02 * Math.sin(a * 3) * y, z * k * 0.62);
  }
  g.computeVertexNormals();
  return g;
};
const CANES = [[0.3, 0.02, -0.28, 0.5], [-0.33, -0.05, 0.35, 2.4]];
const caneHook = () => new THREE.CatmullRomCurve3([v3(0, -0.2, 0), v3(0, 0.12, 0), v3(0, 0.3, 0), v3(0.02, 0.38, 0), v3(0.08, 0.42, 0), v3(0.14, 0.38, 0), v3(0.155, 0.31, 0)]);
const canes = () => {
  const [red, white] = [[], []];
  for (const [x, z, tilt, turn] of CANES) {
    const at = placed(x, 0.86, z, { rz: tilt, ry: turn });
    const hook = caneHook();
    const steps = 18;
    for (let i = 0; i < steps; i++) (i % 2 ? red : white).push({ g: cylinder(1, 1, 1, 8), m: at.clone().multiply(between(hook.getPointAt(i / steps), hook.getPointAt((i + 1.12) / steps > 1 ? 1 : (i + 1.12) / steps), 0.026)) });
  }
  return { red: bake(red), white: bake(white) };
};

// Where a real garland hangs, down one side of it.
const SWAGS = 3;
const garlandAt = (s) => {
  const top = line2(TOP_EDGE);
  return Array.from({ length: 73 }, (_, i) => {
    const p = top.getPoint(0.09 + (i / 72) * 0.82);
    return { p: v3(s * (HALF + 0.07), p.y - 0.035 - Math.abs(Math.sin((i / 72) * SWAGS * Math.PI)) * 0.15, p.x), out: v3(s, 0, 0) };
  });
};
const hollyShape = () => {
  const parts = [];
  for (const s of [-1, 1]) garlandAt(s).forEach(({ p }, i) => {
    if (i % 5 === 2) for (let k = 0; k < 3; k++) parts.push({ g: sphere(1, 12, 9), m: placed(p.x + s * (0.034 + 0.006 * (k % 2)), p.y + 0.018 * Math.sin(k * 2.1 + i), p.z + 0.018 * Math.cos(k * 2.1 + i), { sx: 0.0115 }) });
  });
  return bake(parts);
};

function sleigh(real = false) {
  const g = new THREE.Group();
  g.name = "Santa's sleigh";
  const shapes = {};
  const names = ['paint', 'gold', 'lamplight', 'pine', 'pine2', 'berry', 'velvet', 'dark'];
  // (All of them made the first time any is asked for.)
  let all = null;
  for (const k of names) if (!real || !['pine', 'pine2', 'berry'].includes(k)) shapes[k] = geo(`santa-sleigh|${real}|${k}`, () => (all ??= sleighShapes(real))[k]);
  const mats = real ? sleighStuff() : { paint: paint(), gold: gold(), lamplight: lamplight(), pine: toon('#2c7a45'), pine2: toon('#3d9455'), berry: toon('#e0303f'), velvet: own('velvet', { color: GREEN, roughness: 0.85, envMapIntensity: 0.4 }), dark: toon('#4a3512') };
  if (real) {
    shapes.pine = firGarland('sleigh', [...garlandAt(-1), ...garlandAt(1)]);
    shapes.berry = geo('santa-holly', hollyShape);
  }
  for (const k of names) if (shapes[k]) g.add(new THREE.Mesh(shapes[k], mats[k]));
  // The sack, the presents peeping out of it, and the candy canes.
  const sack = new THREE.Group();
  sack.position.set(0, 0.44, -0.77);
  sack.rotation.x = -0.12;
  sack.add(new THREE.Mesh(geo('santa-sack', sackShape), real ? sackStuff() : burlap()));
  sack.add(mesh(torus(0.36, 0.022), real ? cordStuff() : toon('#c23a2c'), 0, 0.74, 0, 1.1, 0.64, 1).rotateX(Math.PI / 2));
  const gloss = real ? giftStuff() : presentMaterials().gloss;
  for (const [v, x, y, z, s, rx, ry, rz] of [[0, -0.16, 0.74, 0.02, 0.44, 0.12, 0.4, 0.18], [1, 0.17, 0.72, -0.02, 0.42, -0.1, -0.3, -0.22], [2, 0.0, 0.92, -0.03, 0.4, 0.2, 0.9, 0.05], [3, 0.3, 0.68, 0.08, 0.3, 0.3, 0.2, -0.5], [4, -0.32, 0.7, -0.06, 0.3, -0.2, 0.8, 0.5]]) {
    const { box, lid, lidY } = presentShape(v);
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, rz);
    p.scale.setScalar(s);
    p.add(new THREE.Mesh(box, gloss), mesh(lid, gloss, 0, lidY, 0));
    sack.add(p);
  }
  let two = null;
  if (real) CANES.forEach(([x, z, tilt, turn], i) => {
    const cane = new THREE.Mesh(realCane(`sack|${i}`, caneHook(), 0.026), caneStuff());
    cane.applyMatrix4(placed(x, 0.86, z, { rz: tilt, ry: turn }));
    sack.add(cane);
  });
  else for (const [k, color] of [['red', '#e0303f'], ['white', '#fbfaf6']]) sack.add(new THREE.Mesh(geo(`santa-cane|${k}`, () => (two ??= canes())[k]), toon(color)));
  g.add(sack);
  // The lanterns' glow, brighter in the dark (santa-view.js).
  const glows = [-1, 1].map((s) => {
    const glow = glowSprite('#ffc766');
    glow.position.set(s * HALF, 1.44, 1.3);
    g.add(glow);
    return glow;
  });
  return { group: g, sack, glows };
}

// ---------------------------------------------------------------- his team

// What never moves by itself in a model, group by group, fused into one shape
// for each material: five reindeer are a lot to draw. key: whose shapes they are.
function fuse(model, key) {
  const moves = new Set();
  const note = (v) => {
    if (v?.isObject3D) moves.add(v);
    else if (Array.isArray(v)) v.forEach(note);
  };
  Object.values(model).forEach(note);
  const groups = [];
  model.group.traverse((o) => groups.push(o));
  groups.forEach((g, i) => {
    const kinds = new Map();
    for (const o of g.children) {
      if (!o.isMesh || o.children.length || !o.visible || moves.has(o) || !o.geometry.index || o.material.transparent) continue;
      if (!kinds.has(o.material)) kinds.set(o.material, []);
      kinds.get(o.material).push(o);
    }
    let n = 0;
    for (const [material, list] of kinds) {
      n++;
      if (list.length < 2) continue;
      const shape = geo(`fused|${key}|${i}|${n}`, () => bake(list.map((o) => (o.updateMatrix(), { g: o.geometry, m: o.matrix.clone() }))));
      for (const o of list) o.removeFromParent();
      g.add(new THREE.Mesh(shape, material));
    }
  });
}

// A reindeer of his, strapped up: a red band round its middle with bells on it.
// Which of them is the red-nosed one goes by its number (critter-models.js).
const NUMBERS = [1, 2, 3, 4, 6];
function reindeer(i, real = false) {
  const m = new CritterModel('reindeer', NUMBERS[i], real ? 'real' : undefined);
  if (real) return harnessed(m);
  const strap = geo('santa-strap', () => bake([{ g: torus(1, 0.075), m: placed(0, 0, 0.16, { sx: 0.312, sy: 0.286, sz: 0.55 }) }, { g: torus(1, 0.075), m: placed(0, 0.04, 0.42, { rx: -0.35, sx: 0.262, sy: 0.27, sz: 0.5 }) }]));
  const bells = geo('santa-bells', () => bake(Array.from({ length: 7 }, (_, j) => ({ g: sphere(1, 12, 9), m: placed(Math.sin((j - 3) * 0.42) * 0.335, Math.cos((j - 3) * 0.42) * 0.308, 0.16, { sx: 0.036 }) }))));
  m.pivot.add(new THREE.Mesh(strap, toon(RED)), new THREE.Mesh(bells, gold()));
  fuse(m, `santa-deer|${i === 0}`);
  return m;
}

// ---------------------------------------------------------------- all of it

const REINS = 24;
// Parts no bigger than this (blocks, from their middle) cast no shadow.
const TINY = 0.2;
const tmp = { a: v3(0, 0, 0), b: v3(0, 0, 0), d: v3(0, 0, 0), q: new THREE.Quaternion(), s: v3(1, 1, 1), m: new THREE.Matrix4() };

export class SantaModel {
  constructor(real = false) {
    // Laid out in the island's own places, each part put where it is: the group
    // itself stays at its corner.
    this.group = new THREE.Group();
    this.group.name = 'Santa Claus';
    this.group.visible = false;
    this.team = [];
    this.shadows = [];
    this.riding = null;
    this.todo = [
      () => {
        this.sleigh = sleigh(real);
        // (Its shadow as long as it is.)
        this.shadow = blobShadow(1, 0.24);
        this.group.add(this.sleigh.group);
        this.shadows.push(this.shadow);
      },
      () => {
        this.santa = santaFigure(real);
        this.wide = real ? 1 : WIDE;
        this.group.add(this.santa.root);
        this.shadows.push(this.santa.shadow);
      },
      ...TEAM.map((_, i) => () => {
        const m = reindeer(i, real);
        this.team.push(m);
        this.group.add(m.group);
        this.shadows.push(m.shadow);
      }),
      () => {
        this.reins = new THREE.InstancedMesh(cylinder(1, 1, 1, 6), real ? reinStuff() : toon('#7c2a22'), REINS);
        this.reins.frustumCulled = false;
        this.reins.count = 0;
        this.group.add(this.reins, ...this.shadows);
        this.group.updateMatrixWorld(true);
        // (A bell, a hoof, a button: too small for its shadow to be told from
        // that of what it is on, so it is not drawn.)
        this.group.traverse((o) => {
          if (!o.isMesh || o.isInstancedMesh) return;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < TINY) o.userData.noShadow = true;
        });
        this.group.visible = true;
      },
    ];
  }

  // Makes a bit more of it, a bit a frame, so that nothing stops still as he
  // comes: whether it is all there.
  make() {
    this.todo.shift()?.();
    return !this.todo.length;
  }

  // Santa up on his seat, or down on his own two feet.
  seat(riding) {
    if (riding === this.riding) return;
    this.riding = riding;
    const { root } = this.santa;
    root.rotation.set(0, 0, 0);
    if (riding) {
      root.position.set(0, SEAT.up, SEAT.ahead);
      this.sleigh.group.add(root);
    } else this.group.add(root);
  }

  // The reins and straps, from what each is tied to as it is now.
  harness() {
    let n = 0;
    const run = (a, b, r) => {
      if (n >= REINS) return;
      tmp.d.subVectors(b, a);
      const long = tmp.d.length();
      if (long < 1e-4) return;
      tmp.q.setFromUnitVectors(Y, tmp.d.multiplyScalar(1 / long));
      tmp.m.compose(tmp.a.addVectors(a, b).multiplyScalar(0.5), tmp.q, tmp.s.set(r, long, r));
      this.reins.setMatrixAt(n++, tmp.m);
    };
    // A point of the sleigh, or of a reindeer's back, where it is now.
    const on = (group, x, y, z) => v3(x, y, z).applyMatrix4(group.matrix);
    const [first, ...pairs] = this.team;
    for (const m of this.team) m.group.updateMatrix();
    const body = this.sleigh.group;
    body.updateMatrix();
    const rows = [[pairs[2], pairs[3]], [pairs[0], pairs[1]]];
    // The strap up the middle that pulls, and from it to each of them.
    let from = on(body, 0, 0.5, 1.2);
    for (const [l, r] of rows) {
      const at = on(l.group, 0, 0.72, -0.1).add(on(r.group, 0, 0.72, -0.1)).multiplyScalar(0.5);
      run(from, at, 0.022);
      for (const m of [l, r]) run(at, on(m.group, 0, 0.72, 0.16), 0.016);
      from = at;
    }
    run(from, on(first.group, 0, 0.62, -0.12), 0.022);
    // And the reins: from his hands (or the rail, with him down) over the front
    // rail, along the outside of each pair, to Rudolph's collar.
    for (const side of [1, -1]) {
      let last = on(body, side * 0.14, 1.27, 1.36);
      if (this.riding) {
        const hand = this.santa.hands[side === 1 ? 0 : 1];
        hand.updateWorldMatrix(true, false);
        run(tmp.b.setFromMatrixPosition(hand.matrixWorld), last, 0.013);
      }
      for (const [l, r] of rows) {
        const next = on((side === 1 ? l : r).group, side * 0.2, 1.2, 0.5);
        run(last, next, 0.013);
        last = next;
      }
      run(last, on(first.group, side * 0.16, 1.2, 0.5), 0.013);
    }
    this.reins.count = n;
    this.reins.instanceMatrix.needsUpdate = true;
  }

  // His tummy shaking as he talks and laughs: how much, 0 to 1.
  shake(k) {
    this.santa.root.scale.set(this.wide * (1 + 0.035 * k), 1 - 0.02 * k, this.wide * (1 + 0.05 * k));
  }

  dispose() {
    this.todo = [];
    this.group.removeFromParent();
    this.santa?.dispose();
    this.reins?.dispose();
    for (const m of this.team) m.dispose();
    this.shadow?.geometry.dispose();
    this.shadow?.material.dispose();
  }
}

// ---------------------------------------------------------------- a present opened

// A present he hands someone, opening by itself where it lands: { group, v
// (which of the PRESENTS), open(e): how it looks e seconds after it is opened
// (less than 0: shut), its toy, hopping out, and add(piece, flat): something
// else in it (`also`, from then on), coming up over the toy: a brick, or a
// dreamcatcher, which is `flat` and seen from its front (shared/special.js) }.
// `real`: wrapped as on a Real Island.
export function giftModel(toy, v, real = false) {
  const { gloss: toyGloss, figure } = presentMaterials();
  const gloss = real ? giftStuff() : toyGloss;
  const { box, lid, lidY } = presentShape(v);
  const group = new THREE.Group();
  group.name = "Santa's present";
  const top = new THREE.Mesh(lid, gloss);
  const inside = toyFigure(toy, figure);
  inside.visible = false;
  group.add(new THREE.Mesh(box, gloss), top, inside);
  const out = { group, toy: inside, also: null };
  out.add = (piece, flat) => {
    const also = new THREE.Group();
    // (Its middle in the middle, and its front to whoever it is for.)
    if (flat) {
      piece.rotation.y = Math.PI;
      piece.position.set(0, -0.5, 0.45);
    }
    also.userData = { flat, size: flat ? 0.8 : 0.36, done: () => piece.userData.dispose?.() };
    also.add(piece);
    group.add(also);
    out.also = also;
  };
  out.open = (e) => {
    const fly = Math.max(0, e / 0.8);
    top.visible = fly < 1;
    top.position.set(fly * 0.6, lidY + fly * 2.3 - fly * fly * 1.2, fly * -0.25);
    top.rotation.set(fly * 1.6, 0, fly * -2.8);
    top.scale.setScalar(Math.max(0.001, 1 - fly ** 3));
    inside.visible = e > 0;
    const rise = e < 0.5 ? overshoot(Math.max(0, e / 0.5)) : 1;
    inside.position.set(0, lidY - 0.12 + rise * 0.3 + (e > 0.5 ? Math.abs(Math.sin((e - 0.5) * 5)) * 0.16 : 0), 0);
    inside.rotation.y = e * 2.4;
    inside.scale.setScalar(Math.max(0.001, 0.62 * rise));
    const { also } = out;
    if (!also) return;
    const { flat, size } = also.userData;
    const up = e < 0.35 ? 0 : e < 1 ? overshoot((e - 0.35) / 0.65) : 1;
    also.visible = up > 0;
    also.position.set(0, lidY + up * (flat ? 1.12 : 0.95) + Math.sin(e * 2.6) * 0.03, 0);
    also.rotation.y = flat ? Math.sin(e * 1.7) * 0.55 : 0.6 + e * 1.5;
    also.scale.setScalar(Math.max(0.001, size * up));
  };
  out.open(-1);
  return out;
}
