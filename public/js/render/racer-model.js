// The racing dragons of a Dragon Race Island (shared/critters.js) as toys:
// what they look like wherever things are drawn as toys. On their own island
// they are drawn as living things (life/racers.js).
import * as THREE from '../../vendor/three.module.js';
import { CRITTER_INFO } from '../shared/critters.js';
import { capsule, cone, mesh, ownOf, sphere, toon, torus } from './toon.js';

const KINDS = {
  pufflewing: { back: '#33414f', belly: '#efe8da', wing: '#46586a', trim: '#e2632a', fat: 1.25, long: 1 },
  lampwing: { back: '#8d7f97', belly: '#f0e3cf', wing: '#c7a7b2', trim: '#ffc766', fat: 0.95, long: 1 },
  kelpmane: { back: '#2f8a7c', belly: '#e4e2b4', wing: '#7fd0ac', trim: '#c3a23a', fat: 0.8, long: 1.7 },
  cragram: { back: '#8a5f3f', belly: '#d9bd92', wing: '#a4637a', trim: '#b9a27c', fat: 1.1, long: 1.05 },
};

// A wing: a flat rounded leaf, out along x.
const leaf = (long, wide) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.12);
  s.quadraticCurveTo(long * 0.6, 0.3, long, -0.1);
  s.quadraticCurveTo(long * 0.8, -wide, long * 0.35, -wide * 0.9);
  s.quadraticCurveTo(0, -wide * 0.8, 0, -0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
};

const scarfToy = (color) => {
  const m = toon(color).clone();
  m.side = THREE.DoubleSide;
  return m;
};

// Folded, a wing hangs down along its flank, from its front edge.
const shut = (s) => {
  const x = new THREE.Vector3(0.12, -0.05 * s, -s).normalize();
  const z = new THREE.Vector3(-0.32 * s, 0.95, 0);
  z.addScaledVector(x, -z.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
};
const spread = new THREE.Quaternion();
const euler = new THREE.Euler();

function racer(type) {
  const k = KINDS[type];
  const { seat, z: seatZ } = CRITTER_INFO[type].ride;
  const [back, belly, wing, trim] = [k.back, k.belly, k.wing, k.trim].map((c) => toon(c));
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const r = 0.42 * k.fat;
  // (Its back where its rider sits, a blanket and a cushion under them.)
  const y = seat - 0.065 - r;
  body.add(mesh(capsule(r, 0.9 * k.long, 18), back, 0, y, -0.1).rotateX(Math.PI / 2));
  body.add(mesh(capsule(r * 0.86, 0.8 * k.long, 16), belly, 0, y - r * 0.24, -0.06).rotateX(Math.PI / 2));
  const head = new THREE.Group();
  head.position.set(0, y + 0.62, 0.72 * k.long);
  body.add(head);
  body.add(mesh(capsule(r * 0.5, 0.5, 14), back, 0, y + 0.34, 0.58 * k.long).rotateX(0.5));
  head.add(mesh(sphere(0.27 * (k.fat > 1.2 ? 1.2 : 1), 20, 16), back, 0, 0, 0));
  head.add(mesh(sphere(0.17, 16, 12), belly, 0, -0.06, 0.2));
  const eyes = new THREE.Group();
  for (const s of [-1, 1]) eyes.add(mesh(sphere(0.045, 10, 8), toon('#1d1a18'), s * 0.18, 0.06, 0.19));
  head.add(eyes);
  if (type === 'pufflewing') head.add(mesh(cone(0.16, 0.42, 16), trim, 0, -0.03, 0.42).rotateX(Math.PI / 2));
  for (const s of [-1, 1]) {
    if (type === 'lampwing') {
      head.add(mesh(capsule(0.016, 0.34, 8), belly, s * 0.13, 0.36, 0.08).rotateZ(-s * 0.3));
      head.add(mesh(sphere(0.055, 12, 10), trim, s * 0.19, 0.56, 0.08));
    }
    if (type === 'cragram') head.add(mesh(torus(0.15, 0.05), trim, s * 0.27, 0.05, -0.04).rotateY(Math.PI / 2));
    if (type === 'kelpmane') head.add(mesh(cone(0.05, 0.36, 10), trim, s * 0.12, 0.28, -0.12).rotateX(-0.8));
  }
  // Spines down its back, but where anyone sits.
  for (const z of [0.42, 0.24, -0.86, -1.04]) body.add(mesh(cone(0.08, 0.26, 8), type === 'kelpmane' ? trim : wing, 0, y + r * (z < -0.5 && k.long < 1.2 ? 0.8 : 1) + 0.05, z * (z > 0 ? k.long : 1)));
  const pad = ownOf(toon('#ff6f6f'));
  const saddle = new THREE.Group();
  saddle.position.set(0, y + r, seatZ);
  saddle.add(mesh(sphere(), pad, 0, -0.03, 0, 0.36, 0.09, 0.3), mesh(sphere(), toon('#ffcf3f'), 0, 0.03, -0.02, 0.2, 0.035, 0.165));
  saddle.visible = false;
  body.add(saddle);
  const legs = [];
  for (const [x, z] of [[-1, 0.36], [1, 0.36], [-1, -0.46], [1, -0.46]]) {
    const l = new THREE.Group();
    l.position.set(x * r * 0.62, y - r * 0.4, z * k.long);
    l.add(mesh(capsule(0.12, 0.5, 12), type === 'pufflewing' ? trim : back, 0, -0.42, 0), mesh(sphere(0.15, 12, 10), type === 'pufflewing' ? trim : back, 0, -(y - r * 0.4) + 0.13, 0.06));
    body.add(l);
    legs.push(l);
  }
  const tail = new THREE.Group();
  tail.position.set(0, y, -0.6 * k.long);
  tail.add(mesh(cone(0.24 * k.fat, 1.1 * k.long, 14), back, 0, 0, -0.5 * k.long).rotateX(-Math.PI / 2));
  body.add(tail);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * r * 0.8, y + r * 0.6, 0.3 * k.long);
    w.quaternion.copy(shut(s));
    const m = mesh(ownOf(leaf(1.7, 0.95)), wing, 0, 0, 0);
    m.scale.x = s;
    m.material = m.material.clone();
    m.material.side = THREE.DoubleSide;
    w.add(m);
    w.userData = { wing: s, shut: shut(s) };
    body.add(w);
    return w;
  });
  const time = { t: Math.random() * 9, open: 0 };
  const robot = robotRider({ tin: toon('#c9d3de'), dark: toon('#4a4e57'), strap: toon('#6b452d'), glass: toon('#7ff3ff', { emissive: 0.4 }), scarf: scarfToy(k.trim) }, y + r - 0.02, -0.1);
  body.add(robot);
  return {
    robot,
    saddle,
    pad,
    group,
    body,
    head,
    eyes,
    legs,
    tail,
    height: 2.1,
    pick: 1.4,
    center: 1.2,
    shadow: 0.9,
    seen: 200,
    live(c, dt, state, moving) {
      time.t += dt;
      const air = state === 'fly';
      time.open += ((air ? 1 : 0) - time.open) * Math.min(1, dt * 7);
      const beat = Math.sin(time.t * 7);
      for (const w of wings) {
        const s = w.userData.wing;
        w.quaternion.copy(w.userData.shut).slerp(spread.setFromEuler(euler.set(0, s * 0.1, s * (0.1 + beat * 0.55))), time.open);
      }
      legs.forEach((l, i) => (l.rotation.x = air ? 0.9 : moving ? Math.sin(time.t * 8 + (i % 3 ? Math.PI : 0)) * 0.5 : 0));
      tail.rotation.y = Math.sin(time.t * 1.6) * 0.2;
      eyes.scale.y = state === 'sleep' ? 0.12 : 1;
      robot.userData.wave(time.t, air);
      if (state === 'eat') head.rotation.x = 0.5 + Math.sin(time.t * 8) * 0.08;
      if (state === 'happy') body.position.y = Math.abs(Math.sin(time.t * 8)) * 0.2;
    },
  };
}

export const RACER_BUILDERS = Object.fromEntries(Object.keys(KINDS).map((type) => [type, () => racer(type)]));

// A robot up on a racing dragon when nobody else is (game.js shows it): a
// kettle of a thing with a round head, flying goggles and a long scarf. of:
// what each part of it is made of ({ tin, dark, strap, glass, scarf }), and y
// and z where on the dragon it sits.
export function robotRider(of, y, z) {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  const add = (geometry, material, at = [0, 0, 0], scale = [1, 1, 1], turn = null) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.scale.set(...scale);
    if (turn) m.rotation.set(...turn);
    m.castShadow = true;
    m.raycast = () => {};
    g.add(m);
    return m;
  };
  add(new THREE.LatheGeometry([[0.001, 0], [0.13, 0.01], [0.175, 0.08], [0.18, 0.2], [0.14, 0.34], [0.06, 0.4], [0.001, 0.405]].map(([r, h]) => new THREE.Vector2(r, h)), 28), of.tin);
  add(new THREE.TorusGeometry(0.182, 0.012, 8, 32), of.dark, [0, 0.14, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  add(new THREE.SphereGeometry(0.155, 28, 20), of.tin, [0, 0.55, 0.02], [1, 0.92, 1]);
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 16), of.dark, [0, 0.41, 0]);
  // Its goggles, pushed down over its eyes, on a strap round its head.
  add(new THREE.TorusGeometry(0.152, 0.017, 8, 36), of.strap, [0, 0.57, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    add(new THREE.TorusGeometry(0.047, 0.016, 10, 24), of.strap, [s * 0.057, 0.575, 0.16], [1, 1, 1], [0, s * 0.3, 0]);
    add(new THREE.SphereGeometry(0.043, 16, 12), of.glass, [s * 0.057, 0.575, 0.152], [1, 1, 0.4], [0, s * 0.3, 0]);
    // Arms to the bar, and legs down either side.
    const arm = new THREE.CatmullRomCurve3([[s * 0.16, 0.3, 0], [s * 0.23, 0.2, 0.14], [s * 0.1, 0.13, 0.33]].map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(arm, 14, 0.026, 8), of.dark);
    add(new THREE.SphereGeometry(0.043, 12, 10), of.tin, [s * 0.1, 0.13, 0.33]);
    const leg = new THREE.CatmullRomCurve3([[s * 0.09, 0.05, 0.05], [s * 0.32, 0.0, 0.14], [s * 0.38, -0.26, 0.06]].map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(leg, 14, 0.033, 8), of.dark);
    add(new THREE.SphereGeometry(0.06, 14, 10), of.tin, [s * 0.38, -0.29, 0.1], [0.8, 0.7, 1.4]);
  }
  // A key in its back, to wind it up by.
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), of.dark, [0, 0.24, -0.21], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.04, 0.013, 8, 18), of.dark, [s * 0.045, 0.24, -0.27]);
  add(new THREE.TorusGeometry(0.085, 0.034, 10, 24), of.scarf, [0, 0.42, 0.01], [1, 1, 0.9], [Math.PI / 2, 0, 0]);
  const tail = new THREE.PlaneGeometry(0.11, 0.74, 2, 14);
  const p = tail.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i) / 0.74;
    p.setXYZ(i, p.getX(i) + 0.05 * Math.sin(t * 6), 0.02 * Math.cos(t * 9) - 0.08 * t, -t * 0.72);
  }
  tail.computeVertexNormals();
  const scarf = add(tail, of.scarf, [0.05, 0.43, -0.07]);
  g.visible = false;
  g.userData.wave = (time, air) => scarf.rotation.set(air ? 0.1 * Math.sin(time * 9) : -1.1, 0.14 * Math.sin(time * 7), 0.1 * Math.sin(time * 5));
  return g;
}
