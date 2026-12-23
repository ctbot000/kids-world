// The one very special present out of Santa Claus's sack (santa-special.js): a
// big golden box with a great red bow, little round holes in its sides, which
// glow red one after another as something with a shiny nose turns round and
// round in there. Its lid lifts a crack at the front, on a pair of eyes, and
// claps shut again; and in the end the lid flies off and its four sides fall
// open flat on the ground.
//
// The box stands on the ground at the group's origin, its front to +z.
import * as THREE from '../../vendor/three.module.js';
import { bake, bakeCached, geo, mesh, roundedBox, sphere, toon, torus, toyMaterial } from './toon.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const at = (x, y, z, { rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx } = {}) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// How wide it is, how high under its lid, how thick its sides are, how wide its
// ribbon, and how deep its lid.
export const BOX = { w: 0.94, h: 0.7, thick: 0.035, ribbon: 0.15, lid: 0.15 };

const made = new Map();
const own = (key, params) => {
  if (!made.has(key)) made.set(key, toyMaterial(params));
  return made.get(key);
};
const foil = () => own('foil', { color: '#f5b52c', metalness: 0.62, roughness: 0.27, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.45, emissive: new THREE.Color('#7a4300'), emissiveIntensity: 0.3 });
const pale = () => own('pale', { color: '#ffe7a0', metalness: 0.4, roughness: 0.3, clearcoat: 0.8, envMapIntensity: 1.2, emissive: new THREE.Color('#8a5a10'), emissiveIntensity: 0.25 });
const satin = () => own('satin', { color: '#d5173a', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });

// A five-pointed star of radius 1, a little raised.
const starShape = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.46 : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
};

// Where the holes are across a side, and how high.
const HOLES = [-0.3, 0, 0.3];
const HOLE_UP = 0.55;

// One side of the box, standing on its bottom edge at the origin with its
// outside to +z: { foil, stars, ribbon, rims, inside }.
function sideShapes() {
  const { w, h, thick, ribbon } = BOX;
  const out = thick / 2;
  const star = geo('special-star', starShape);
  const stars = [];
  for (const [x, y, s, turn] of [[-0.31, 0.2, 0.062, 0.2], [0.33, 0.3, 0.05, -0.25], [-0.2, 0.38, 0.034, 0.6], [0.2, 0.13, 0.04, 0.1], [-0.38, 0.43, 0.03, 0], [0.38, 0.13, 0.026, 0.4]]) stars.push({ g: star, m: at(x, y, out - 0.002, { rz: turn, sx: s, sy: s, sz: 0.05 }) });
  return {
    foil: roundedBox(w, h, thick, 0.012).clone().translate(0, h / 2, 0),
    stars: bake(stars),
    ribbon: roundedBox(ribbon, h + 0.002, 0.014, 0.005).clone().translate(0, h / 2, out + 0.002),
    rims: bake(HOLES.map((x) => ({ g: torus(0.04, 0.0075), m: at(x, HOLE_UP, x ? out + 0.002 : out + 0.01) }))),
  };
}

// The bow: four fat loops, two long tails cut to a point, and a knot.
function bowShape() {
  const parts = [];
  // A loop, a band bent round on itself, wide across y.
  const loop = (long, high, wide) => {
    const g = new THREE.TorusGeometry(1, 0.2, 10, 28).clone();
    g.scale(long, high, wide);
    g.translate(long * 0.98, 0, 0);
    return g;
  };
  const big = loop(0.135, 0.085, 0.3);
  const small = loop(0.1, 0.066, 0.26);
  for (const [g, turn, lift] of [[big, 0.1, 0.42], [big, 0.1 + Math.PI, 0.42], [small, 1.5, 0.75], [small, 1.5 + Math.PI, 0.75]]) parts.push({ g, m: at(0, 0.03, 0, { ry: turn }).multiply(at(0, 0, 0, { rz: lift })) });
  const tail = roundedBox(0.3, 0.012, 0.085, 0.004);
  for (const [turn, dip] of [[-0.75, -0.16], [Math.PI + 0.7, -0.16], [0.95, -0.12]]) parts.push({ g: tail, m: at(0, 0.03, 0, { ry: turn }).multiply(at(0, 0, 0, { rz: dip })).multiply(at(0.16, 0, 0)) });
  parts.push({ g: sphere(1, 16, 12), m: at(0, 0.045, 0, { sx: 0.062, sy: 0.052, sz: 0.062 }) });
  return bake(parts);
}

const sides = {};
const side = (key) => geo(`special-side|${key}`, () => {
  if (!sides.foil) Object.assign(sides, sideShapes());
  return sides[key];
});

export class SpecialBox {
  constructor() {
    const { w, h, thick, ribbon, lid } = BOX;
    this.group = new THREE.Group();
    this.group.name = 'A very special present';
    // Everything in it, to be shaken about its middle.
    this.body = new THREE.Group();
    this.group.add(this.body);
    this.body.add(mesh(roundedBox(w, 0.03, w, 0.01), foil(), 0, 0.016, 0));
    // Its four sides, each hinged along the ground.
    this.holes = [];
    this.sides = [0, 1, 2, 3].map((i) => {
      const turn = new THREE.Group();
      turn.rotation.y = (i * TAU) / 4;
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.002, w / 2 - thick / 2);
      hinge.add(new THREE.Mesh(side('foil'), foil()), new THREE.Mesh(side('stars'), pale()), new THREE.Mesh(side('ribbon'), satin()), new THREE.Mesh(side('rims'), pale()));
      HOLES.forEach((x, j) => {
        // Dark inside, until a shiny nose goes by.
        const hole = new THREE.Mesh(geo('special-hole', () => new THREE.CircleGeometry(0.036, 20)), new THREE.MeshBasicMaterial({ color: '#2a0f0a', toneMapped: false }));
        hole.position.set(x, HOLE_UP, thick / 2 + (x ? 0.0015 : 0.0105));
        // Which way it is from the middle of the box, for the nose to go round by.
        hole.userData.way = (i * TAU) / 4 + Math.atan2(x, w / 2);
        hinge.add(hole);
        this.holes.push(hole);
      });
      turn.add(hinge);
      this.body.add(turn);
      return hinge;
    });
    // Its lid, hinged along the back of it.
    this.lid = new THREE.Group();
    this.lid.position.set(0, h, -w / 2);
    const top = new THREE.Group();
    top.position.z = w / 2;
    const wide = w + 0.07;
    top.add(mesh(roundedBox(wide, lid, wide, 0.022), foil(), 0, lid / 2 - 0.012, 0));
    const bands = geo('special-lid-bands', () => bake([{ g: roundedBox(ribbon, lid + 0.012, wide + 0.016, 0.006), m: at(0, lid / 2 - 0.012, 0) }, { g: roundedBox(wide + 0.016, lid + 0.012, ribbon, 0.006), m: at(0, lid / 2 - 0.012, 0) }]));
    top.add(new THREE.Mesh(bands, satin()));
    const star = geo('special-star', starShape);
    top.add(new THREE.Mesh(bakeCached('special-lid-stars', [[-0.3, 0.28, 0.06], [0.31, 0.3, 0.045], [0.28, -0.3, 0.06], [-0.32, -0.27, 0.042], [-0.19, 0.4, 0.03], [0.4, -0.18, 0.03]].map(([x, z, s]) => ({ g: star, m: at(x, lid - 0.014, z, { rx: -Math.PI / 2, rz: x * 3, sx: s, sy: s, sz: 0.05 }) }))), pale()));
    this.bow = mesh(geo('special-bow', bowShape), satin(), 0, lid - 0.012, 0, 1.4);
    top.add(this.bow);
    this.lid.add(top);
    this.top = top;
    this.body.add(this.lid);
    this.reset();
  }

  reset() {
    this.peek(0);
    this.fall(0);
    this.nose(null);
  }

  // Its lid lifted at the front, 0 (shut) to 1.
  peek(k) {
    this.lid.rotation.x = -0.62 * k;
  }

  // Something with a glowing nose in there, facing `way` round (radians; null:
  // keeping still in the dark), shining through the holes it goes by.
  nose(way, bright = 1) {
    for (const hole of this.holes) {
      let k = 0;
      if (way !== null) {
        const off = hole.userData.way - way;
        const d = off - TAU * Math.floor((off + Math.PI) / TAU);
        k = Math.exp(-((d / 0.62) ** 2)) * bright;
      }
      hole.material.color.setRGB(0.024 + 1.8 * k, 0.005 + 0.2 * k, 0.003 + 0.11 * k);
    }
  }

  // Burst open, e seconds ago: the lid up and away, turning over, and the sides
  // fallen open with a bounce (0: shut).
  fall(e) {
    const fly = e / 1.1;
    this.top.visible = fly < 1;
    this.top.position.set(fly * 0.9, fly * 4.2 - fly * fly * 1.5, BOX.w / 2 - fly * 0.8);
    this.top.rotation.set(fly * -5, fly * 2, fly * 3.4);
    this.top.scale.setScalar(Math.max(0.001, 1 - fly ** 4));
    // (Falling like a door, quicker and quicker, and up a little off the ground.)
    this.sides.forEach((hinge, i) => {
      const t = clamp((e - 0.03 - i * 0.025) / 0.34, 0, 1);
      const bounce = e > 0.4 ? Math.abs(Math.sin((e - 0.4) * 9)) * Math.exp(-(e - 0.4) * 6) * 0.3 : 0;
      hinge.rotation.x = (Math.PI / 2 - 0.03) * t * t - (t >= 1 ? bounce : 0);
    });
  }

  dispose() {
    this.group.removeFromParent();
    for (const hole of this.holes) hole.material.dispose();
  }
}
