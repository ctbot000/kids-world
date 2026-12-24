// Where the hands of whoever drives a Real Island's vehicle (vehicles.js) are:
// round its steering wheel, on its levers, or on the rail in front of them.
import * as THREE from '../../../vendor/three.module.js';
import { CRITTER_INFO } from '../../shared/critters.js';

// How a fist is turned to have a bar straight across in it (avatar.js).
export const FIST_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.5, 0, 0));

const mirror = (q) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);
const both = (at, q) => ({ at, q: [mirror(q), q] });

// The wheels, each { x, y, z: its middle, r, tilt: how far back it leans },
// here for the models to draw as well.
export const WHEELS = {
  car: { y: 0.7, z: 0.07, r: 0.112, tilt: 1.02 },
  bus: { y: 0.82, z: 1.05, r: 0.13, tilt: 0.85 },
  boat: { y: 0.51, z: 0.06, r: 0.105, tilt: 1.1 },
  ferry: { y: 0.6, z: 1.05, r: 0.125, tilt: 1.1 },
  mower: { y: 0.98, z: 0.03, r: 0.12, tilt: 0.8 },
  kart: { y: 0.465, z: 0.075, r: 0.1, tilt: 1.05 },
  paintvan: { y: 1.12, z: -0.02, r: 0.115, tilt: 0.85 },
};
// Hands on it as far up from its sides as `up`: the rim running through them.
function onWheel({ x = 0, y, z, r, tilt }, up = 0.62) {
  const [uy, uz] = [Math.sin(tilt), Math.cos(tilt)];
  const [c, s] = [Math.cos(up), Math.sin(up)];
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, -uz, uy), up - Math.PI / 2);
  return both([x + r * c, y + r * s * uy, z + r * s * uz], turn.multiply(FIST_Q));
}
const across = (x, y, z) => both([x, y, z], FIST_Q);
const upright = (x, y, z, lean = 0) => both([x, y, z], new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, -Math.PI / 2)).multiply(FIST_Q));

// How its driver's legs go (hip, how far apart, knee), and a friend's sitting
// behind; as where the floor is there, or the pedals.
const LEGS = {
  car: [-1.72, 0.1, 1.0],
  boat: [-1.72, 0.1, 1.0],
  kart: [-1.72, 0.12, 1.0],
  mower: [-1.35, 0.42, 1.25],
  digger: [-1.5, 0.12, 0.62],
  paintvan: [-1.62, 0.12, 1.02],
  minecart: [-2.5, 0.12, 2.62],
  sled: [-1.85, 0.14, 0.75],
  helicopter: [-2.2, 0.14, 1.78],
  balloon: [-2.0, 0.1, 2.3],
  bus: [-1.95, 0.1, 1.7],
  ferry: [-1.95, 0.1, 1.7],
};
const ALONG = [-2.0, 0.09, 1.8];

const HOLDS = new Map([
  ...Object.entries(WHEELS).map(([type, w]) => [type, onWheel(w)]),
  ['digger', upright(0.19, 1.12, 0.1)],
  ['minecart', across(0.17, 0.715, 0.43)],
  ['sled', across(0.18, 0.4, 0.39)],
  ['helicopter', upright(0.08, 0.72, 0.56)],
  ['balloon', across(0.24, 0.735, 0.9)],
].map(([type, hold]) => [CRITTER_INFO[type].ride, { ...hold, legs: LEGS[type], along: ALONG }]));

// { at: where the right hand is (the left the same the other side), q: how
// each fist is turned, left then right, legs, along }, or null: nothing to
// hold.
export const holdOf = (ride) => HOLDS.get(ride) ?? null;
