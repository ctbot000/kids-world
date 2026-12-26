// The racing dragons of a Dragon Race Island (shared/critters.js), as living
// things: a stout Pufflewing with a puffin's bill, a Lampwing with a moth's
// wings and glowing feelers, a Kelpmane as long as a ribbon and maned with
// weed, and a shaggy Cragram with the horns of a ram. Three of them go on the
// rig the four-footed animals have (../dog-model.js); the Kelpmane bends all
// along its body. Each has a saddle on, and wings of its own.
import * as THREE from '../../../vendor/three.module.js';
import { crest, defineBreed, legsBelow, saddle, snout, under } from '../dog-breeds.js';
import { smooth as ss } from '../dog-sculpt.js';
import { robotRider } from '../racer-model.js';
import { geo, glowSprite } from '../toon.js';
import { BARE, horns, made, on, onHead } from './beasts.js';
import { stuff as stuffOf } from './body.js';
import { alongZ, hull, joined, limber, sheet, tinted } from './forms.js';
import { hairMaterial, locks, rand } from './hair.js';
import { solid, tube } from './pelt.js';

const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const CHEST = 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const rgb = (hex) => new THREE.Color(hex).toArray();
// (Its shapes carry no colours of their own, unless said.)
const stuff = (hex, name, o = {}) => stuffOf(hex, name, { painted: false, ...o });

// How one of them holds itself: in the air stretched out, its legs trailing
// behind it; on the ground as any big animal, but with no panting.
const flier = ({ nk = 0.18 } = {}) => (pose, w, rig) => {
  const t = rig.time;
  w.tongue = 0;
  w.mouth = pose === 'eat' ? max(0, sin(t * 12)) * 0.18 : 0;
  rig.wag = { rate: 1.5, size: pose === 'happy' ? 0.4 : 0.16 };
  w.tail = pose === 'sleep' ? -0.2 : 0.42;
  if (rig.flying) {
    const d = rig.dive ?? 0;
    Object.assign(w, { pp: clamp(rig.climb * -0.045, -0.3, 0.35), nk: nk - d * 0.1, hx: 0.05 - d * 0.1, fz: -0.16, fy: 0.24, ft: 1.5, bz: -0.42, by: 0.24, bt: 1.4, gait: 0, tail: 0.12 });
    rig.moving = null;
    rig.bob = -sin(t * rig.beat) * 0.018;
    rig.wag = { rate: 2.6, size: 0.12 };
  }
};

// ---------------------------------------------------------------- the breeds

defineBreed('pufflewing', {
  size: 1.3,
  detail: 0.95,
  len: 1.22,
  elbow: 0.36,
  croup: 0.94,
  chestW: 0.25,
  waistW: 0.255,
  hipW: 0.22,
  tuck: 1.02,
  rump: 0.92,
  bone: 1.5,
  paw: 1.9,
  angle: 0.9,
  breast: 1.05,
  neck: { len: 0.42, r0: 0.24, r1: 0.165, up: 1.1, flat: 0.95 },
  head: { len: 0.46, muzzle: 0.2, skullW: 0.2, skullH: 0.19, stop: 0.12, muzzleW: 0.09, muzzleH: 0.09, taper: 0.9, lobes: 0.3, flews: 0.02, noseW: 0.008, noseIn: 7, cheek: 0.95, brow: 0.4, pitch: 0.06, eyeX: 0.158, eyeY: 0.05, eyeZ: 0.62, eyeR: 0.044, eyeOut: 0.75, eyeHigh: 0.7, eyeLow: 0.6 },
  ear: { fine: true, type: 'prick', len: 0.06, wide: 0.03, x: 0.8, y: 0.2, z: 0.0, lean: 1.3, back: 0.6, point: 0.3, turn: 0.3, cup: 4 },
  tail: { type: 'otter', len: 1.0, r: 0.13, tipR: 0.04 },
  fur: { ...BARE, body: 0.034, chest: 0.04, neck: 0.036, throat: 0.034, thigh: 0.03, shoulder: 0.03, skull: 0.02, cheek: 0.024, tail: 0.04, armU: 0.018, legU: 0.018, cell: 0.013, stretch: 3.2, locks: 0.16, rough: 0.8, sheen: 0.5, fine: 0.5 },
  poses: flier({ nk: 0.3 }),
  coats: {
    // A sea bird's: ink above, cream below, a pale cheek.
    ink: {
      palette: ['#26303c', '#efe8da', '#151b23', '#d9691f'],
      eye: '#3a1d12',
      nose: '#33302c',
      pad: '#d9742c',
      lip: '#efe8da',
      rim: '#c2452a',
      dither: 0.5,
      paint(v, set) {
        set(1, under(v, 0.1, -0.35) + v.tag.throat + v.tag.chin + v.tag.chest * ss(0.35, -0.1, v.chestUp));
        set(1, v.tag.cheek * 0.98 + v.tag.skull * ss(0.1, 0.02, v.fy) * ss(0.02, 0.07, abs(v.fx)));
        set(2, v.tag.skull * ss(0.1, 0.15, v.fy) + v.tag.tail * 0.5);
        set(3, legsBelow(v, 0.21, 0.05));
      },
    },
  },
});

defineBreed('lampwing', {
  size: 1.34,
  detail: 0.95,
  len: 1.16,
  elbow: 0.46,
  croup: 0.97,
  chestW: 0.16,
  waistW: 0.13,
  hipW: 0.145,
  tuck: 0.86,
  rump: 0.92,
  bone: 1.05,
  paw: 1.15,
  angle: 1,
  breast: 0.95,
  neck: { len: 0.44, r0: 0.17, r1: 0.11, up: 0.98, flat: 0.92 },
  head: { len: 0.42, muzzle: 0.34, skullW: 0.135, skullH: 0.125, stop: 0.3, muzzleW: 0.058, muzzleH: 0.052, taper: 0.9, lobes: 0.4, flews: 0.05, noseW: 0.022, noseIn: 0.4, cheek: 0.85, brow: 0.3, pitch: 0.14, eyeX: 0.106, eyeY: 0.02, eyeZ: 0.86, eyeR: 0.044, eyeOut: 0.65, eyeHigh: 0.85, eyeLow: 0.8 },
  ear: { fine: true, type: 'prick', len: 0.15, wide: 0.06, x: 0.84, y: 0.4, z: 0.08, lean: 1.2, back: 0.4, point: 0.3, turn: 0.3, cup: 4 },
  tail: { type: 'saber', len: 1.05, r: 0.07, tipR: 0.03 },
  fur: { ...BARE, body: 0.03, chest: 0.11, neck: 0.12, throat: 0.1, thigh: 0.03, shoulder: 0.05, skull: 0.022, cheek: 0.045, tail: 0.075, armU: 0.018, legU: 0.018, ear: 0.02, armL: 0.01, legL: 0.01, cell: 0.012, stretch: 3.4, locks: 0.28, rough: 0.86, sheen: 0.7, fine: 0.6 },
  poses: flier(),
  coats: {
    // Dusk: a soft mauve-grey, its ruff and belly cream.
    dusk: {
      palette: ['#8d7f97', '#f0e3cf', '#54465f', '#c9b0b0'],
      eye: '#1d1420',
      nose: '#4a3a44',
      pad: '#5b4a55',
      lip: '#cdb9b4',
      rim: '#2a1d2b',
      dither: 0.6,
      paint(v, set) {
        set(3, saddle(v, 0.3) * 0.4);
        set(1, v.tag.neck * 0.95 + v.tag.throat + v.tag.chest * 0.95 + v.tag.chin + under(v, 0, -0.5) * 0.8);
        set(2, legsBelow(v, 0.2, 0.08) * 0.9 + v.tag.skull * ss(0.06, 0.13, v.fy) * 0.7 + v.tag.ear * 0.6);
      },
    },
  },
});

defineBreed('cragram', {
  size: 1.42,
  detail: 0.95,
  len: 1.18,
  elbow: 0.46,
  croup: 0.98,
  chestW: 0.2,
  waistW: 0.19,
  hipW: 0.19,
  tuck: 0.95,
  rump: 0.95,
  bone: 1.45,
  paw: 1.25,
  angle: 0.8,
  breast: 1.05,
  hoof: { r: 0.062, cloven: true },
  neck: { len: 0.36, r0: 0.22, r1: 0.15, up: 0.82, flat: 0.86 },
  head: { len: 0.5, muzzle: 0.48, skullW: 0.13, skullH: 0.125, stop: 0.1, muzzleW: 0.075, muzzleH: 0.08, taper: 0.9, lobes: 0.6, flews: 0.08, noseW: 0.03, noseIn: 0.7, cheek: 0.95, brow: 1.4, pitch: 0.42, eyeX: 0.104, eyeY: 0.02, eyeZ: 0.84, eyeR: 0.027, eyeOut: 0.6, eyeHigh: 0.65, eyeLow: 0.55 },
  ear: { fine: true, type: 'prick', len: 0.13, wide: 0.05, x: 0.9, y: 0.2, z: 0.2, lean: 1.6, back: 0.2, point: 0.4, turn: 0.25, cup: 5 },
  tail: { type: 'saber', len: 0.95, r: 0.085, tipR: 0.03 },
  fur: { ...BARE, body: 0.085, chest: 0.13, neck: 0.11, throat: 0.12, thigh: 0.08, shoulder: 0.07, skull: 0.03, cheek: 0.035, tail: 0.1, armU: 0.07, legU: 0.07, armL: 0.035, legL: 0.035, chin: 0.05, muzzle: 0.012, ear: 0.03, cell: 0.017, stretch: 5.5, locks: 0.75, rough: 0.9, sheen: 0.35, fine: 0.4, droop: 0.7 },
  poses: flier({ nk: 0.1 }),
  coats: {
    // Heather and peat: a red-brown fleece, paler down its front.
    heather: {
      palette: ['#8a5f3f', '#d9bd92', '#4b3226', '#a97b50'],
      eye: '#c08a2e|slit',
      nose: '#33241d',
      pad: '#2c211b',
      lip: '#5a4031',
      rim: '#1f1511',
      dither: 0.6,
      paint(v, set) {
        set(3, saddle(v, 0.25) * 0.6 * (0.5 + v.noise(6)));
        set(1, v.tag.throat * 0.8 + v.tag.chest * ss(0.2, -0.3, v.chestUp) * 0.8 + v.tag.chin * 0.8 + under(v, -0.2, -0.8) * 0.5);
        set(2, legsBelow(v, 0.24, 0.08) + snout(v, 0.1, 0.5) * 0.85 + crest(v, 0.5) * 0.4);
      },
    },
  },
});

// ---------------------------------------------------------------- wings

// A pair of wings, an arm and a hand each side, folded along its back or
// spread and beating. make(side) builds { arm, hand } shapes, out along x and
// back along -z; at: [across, up, along], where they grow; elbow: how far out
// the hand begins.
function wingsOn(bone, from, at, elbow, make, size = 1) {
  return [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    arm.scale.setScalar(size);
    bone.add(arm);
    const hand = new THREE.Group();
    hand.position.set(side * elbow, 0, 0);
    arm.add(hand);
    const parts = make(side);
    for (const [to, list] of [[arm, parts.arm], [hand, parts.hand]]) {
      for (const [g, m] of list) {
        const o = new THREE.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        o.raycast = () => {};
        to.add(o);
      }
    }
    arm.userData = { side, hand };
    return arm;
  });
}
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion();
const e0 = new THREE.Euler();
// Shut, each lies back along its flank, its upper side out and its back edge
// up over its back (tilt: how far over, 0 flat to its side).
const shutAt = (side, tilt) => {
  const x = new THREE.Vector3(side * 0.14, -0.1, -1).normalize();
  const z = new THREE.Vector3(side * sin(tilt), -cos(tilt), 0.2);
  z.addScaledVector(x, -z.dot(x)).normalize();
  if (side < 0) x.negate();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
};
// m: { wings, beat (how fast), deep (how far up and down), shut: how far over
// its back they lie, slim: how narrow they fold }.
function beatWings(m, dt, time, { air, dive, glide, happy }) {
  const ease = min(1, dt * 7);
  m.open = (m.open ?? 0) + ((air ? 1 : happy ? 0.7 : 0) - (m.open ?? 0)) * ease;
  m.tuck = (m.tuck ?? 0) + ((air ? dive : 0) - (m.tuck ?? 0)) * min(1, dt * 5);
  m.rest = (m.rest ?? 0) + ((air ? glide : 0) - (m.rest ?? 0)) * min(1, dt * 4);
  m.at = (m.at ?? time) + dt * m.beat * (1 - 0.72 * m.rest);
  const o = m.open;
  const k = m.deep * (1 - 0.86 * max(m.rest, m.tuck));
  const beat = sin(m.at);
  for (const w of m.wings) {
    const { side, hand } = w.userData;
    q0.copy((w.userData.shut ??= shutAt(side, m.shut)));
    // (Drawn in close in a dive, its tips behind it.)
    q1.setFromEuler(e0.set(-0.1 * cos(m.at) * k, side * (0.08 + m.tuck * 0.78), side * (0.12 + beat * k - m.tuck * 0.06), 'YXZ'));
    w.quaternion.copy(q0).slerp(q1, o);
    w.scale.z = w.scale.x * lerp(m.slim ?? 0.6, 1, o);
    q0.setFromEuler(e0.set(0, side * 0.1, side * -0.04, 'YXZ'));
    q1.setFromEuler(e0.set(0, side * m.tuck * 0.5, side * (0.05 - max(0, cos(m.at)) * 0.55 * k), 'YXZ'));
    hand.quaternion.copy(q0).slerp(q1, o);
  }
}

// Its saddle and straps, whoever rides it: a pad over its back in its own
// colour, a seat, a girth, and a bar to hold.
function tack(rig, z, colour) {
  const { b, size } = rig;
  const [, by, bz] = b.place[1];
  const zs = z / size;
  const f = (rig.b.field ??= solid.field(b.a.parts));
  const field = (x, y, q) => f.at(x, y, q);
  const s = new THREE.Group();
  s.position.set(0, -by, -bz);
  const y = rig.backAt(zs) + 0.03;
  s.add(new THREE.Mesh(geo(`racer-pad|${b.key}`, () => solid.drape(field, zs, 0.25, 0.05)), stuff(colour, 'cloth')));
  s.add(new THREE.Mesh(geo(`racer-seat|${b.key}`, () => solid.saddleSeat(field, zs, y + 0.02, 0.05)), stuff('#5a3823', 'leather')));
  s.add(new THREE.Mesh(geo(`racer-bar|${b.key}`, () => tube((t) => [sin((t - 0.5) * PI) * 0.13, y + 0.13 + cos((t - 0.5) * PI) * 0.03, zs + 0.24], 0.013, 0.013, 14, 8)), stuff('#b98a4e', 'wood')));
  s.traverse((m) => {
    if (m.isMesh) ((m.castShadow = true), (m.raycast = () => {}));
  });
  rig.bones[1].add(s);
  return s;
}

// The robot up on one when it races with nobody else.
const pilot = (scarf, y, z) => robotRider({ tin: stuff('#c3ccd4', 'steel'), dark: stuff('#3b4048', 'iron'), strap: stuff('#6b4227', 'leather'), glass: stuff('#8fe6f2', 'gem', { glow: 0.35 }), scarf: stuff(scarf, 'cloth', { side: THREE.DoubleSide }) }, y, z);

// ------------------------------------------------------------ the builders

// One on the rig: what it is as a critter, and how it moves.
function built(breed, coat, { seat, z, wings, extra = null, beat = 5.4, deep = 0.55, shut, slim, cloth, scarf = '#d2572f', height, dress = null }) {
  const size = { pufflewing: 1.3, lampwing: 1.34, cragram: 1.42 }[breed];
  const m = made(breed, coat, size, { pick: 1.5, center: 1.3 });
  const rig = m.dogRig;
  tack(rig, z, cloth);
  const parts = extra?.(rig) ?? {};
  const p = rig.b.place[CHEST];
  const { a } = rig.b;
  const w = { wings: wingsOn(rig.bones[CHEST], p, [0.09, a.yC + a.rC * 0.66, a.zC - 0.07], wings.elbow, wings.make, wings.size ?? 1), beat, deep, shut, slim };
  rig.beat = beat;
  // (On its back as it stands: the rig's body carries it.)
  const robot = pilot(scarf, seat - 0.34, z);
  const spine = rig.b.place[1];
  robot.position.set(0, (seat - 0.36) / size - spine[1], z / size - spine[2]);
  robot.scale.setScalar(1.15 / size);
  rig.bones[1].add(robot);
  rig.group.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = true;
  });
  return {
    ...m,
    robot,
    height,
    seat,
    shadow: 1.1,
    seen: 260,
    live(c, dt, state, moving) {
      const air = state === 'fly';
      rig.flying = air ? 'fly' : null;
      rig.climb = c.vy * 0.4;
      const dive = air ? clamp((-c.vy - 4) / 6) : 0;
      rig.dive = dive;
      const go = c.hs > 6 ? 'run' : moving || c.hs > 0.4 ? 'walk' : 'idle';
      rig.play(dt, air ? 'stand' : state === 'idle' || state === 'walk' || state === 'hop' ? go : state, air ? 0 : c.hs);
      // (Fast and level it glides, a beat now and then.)
      const glide = air ? clamp((c.hs - 11) / 7) * (c.vy < 1.5 ? 0.75 : 0) : 0;
      beatWings(w, dt, rig.time, { air, dive, glide, happy: state === 'happy' });
      dress?.(parts, rig, dt, { air, dive });
      if (robot.visible) robot.userData.wave(rig.time, air);
      // Leaning into its turns.
      const lean = air ? clamp(-c.turn * 0.36, -0.85, 0.85) : 0;
      m.lean = (m.lean ?? 0) + (lean - (m.lean ?? 0)) * min(1, dt * 5);
      rig.body.rotation.z += m.lean;
    },
  };
}

// The stripes of a puffin's bill, from its root to its tip, and a frill of
// yellow at the corner of its mouth.
function bill(rig) {
  const h = rig.s.head;
  const [y0, z0] = [-0.03, h.len * 0.62];
  const [L, H] = [0.32, 0.17];
  const band = (t) => (t < 0.1 ? rgb('#e9c04a') : t < 0.42 ? rgb('#46586e') : t < 0.5 ? rgb('#f0d27a') : t < 0.66 ? rgb('#e2632a') : t < 0.71 ? rgb('#f3b45a') : rgb('#d9481f'));
  const half = (up) => sheet(26, 22, (u, v) => {
    // u from its root to its tip, v over the top from one side to the other.
    const a = (v - 0.5) * PI;
    const deep = H * (1 - u ** 1.9) ** 0.62 * (up ? 1 : 0.62);
    const wide = lerp(0.105, 0.02, u ** 0.8);
    const y = cos(a) * deep;
    const drop = 0.1 * u ** 2.2;
    return [sin(a) * wide * (0.75 + 0.25 * cos(a)), y0 + (up ? y : -y) - drop, z0 + u * L];
  }, { tint: (u) => band(clamp(u * 1.04)) });
  const mat = solid.skin('#ffffff', 0.36).clone();
  mat.vertexColors = true;
  const top = onHead(rig, geo('puffle-bill', () => half(true)), mat);
  const low = onHead(rig, geo('puffle-bill-low', () => half(false)), mat);
  mat.side = THREE.DoubleSide;
  onHead(rig, geo('puffle-gape', () => solid.join([-1, 1].map((s) => solid.ball([s * 0.1, y0 - 0.02, z0 + 0.0], [0.022, 0.036, 0.026])))), solid.skin('#eeb63e', 0.5));
  return { top, low };
}

// A feathered wing: an arm with its short feathers, a hand with its long ones
// fanned out, dark above with a pale edge.
const FEATHER = { ink: ['#1d2630', '#33414f', '#cfd6d8'] };
function quills(side, arm) {
  // Each: where it grows, which way it points, how long and how wide.
  const [dark, mid, pale] = FEATHER.ink.map(rgb);
  const plume = (x, y, z, turn, len, wide, tone) => {
    const [s, c] = [sin(turn), cos(turn)];
    return [sheet(4, 9, (u, v) => {
      const w = wide * (0.35 + 0.65 * sin(min(1, v * 1.7 + 0.12) * PI * 0.5)) * (v > 0.75 ? Math.sqrt(max(0, 1 - ((v - 0.75) / 0.26) ** 2)) : 1);
      const a = (u - 0.5) * w;
      const l = v * len;
      return [side * (x + l * s + a * c), y - 0.045 * v * v + 0.012 * (1 - (u * 2 - 1) ** 2), z - l * c + a * s];
    }, { tint: (u, v) => mix3(tone ? mid : dark, pale, ss(0.88, 0.98, v) * 0.65).map((q) => q * (0.86 + 0.14 * abs(u * 2 - 1))) })];
  };
  const list = [];
  if (arm) {
    for (let i = 0; i < 9; i++) list.push(plume(0.03 + (i / 8) * 0.44, -0.004 * i, 0.0, 0.04 + i * 0.03, 0.5, 0.115, 0));
    for (let i = 0; i < 9; i++) list.push(plume(0.02 + (i / 8) * 0.46, 0.022, 0.035, 0.06 + i * 0.02, 0.27, 0.1, 1));
    for (let i = 0; i < 9; i++) list.push(plume(0.02 + (i / 8) * 0.46, 0.036, 0.06, 0.06 + i * 0.02, 0.15, 0.09, 1));
  } else {
    for (let i = 0; i < 9; i++) list.push(plume(0.02 + (i / 8) * 0.36, -0.03 - 0.003 * i, 0.0, 0.24 + (i / 8) ** 0.9 * 1.08, 0.52 + 0.24 * sin((i / 8) * PI * 0.62), 0.11, 0));
    for (let i = 0; i < 8; i++) list.push(plume(0.0 + (i / 7) * 0.36, 0.016, 0.03, 0.2 + (i / 7) * 0.9, 0.27, 0.09, 1));
    for (let i = 0; i < 7; i++) list.push(plume(0.0 + (i / 6) * 0.34, 0.03, 0.05, 0.2 + (i / 6) * 0.9, 0.15, 0.08, 1));
  }
  return joined(list);
}
const painted = (side = THREE.DoubleSide, roughness = 0.7) => {
  const key = `racer|${side}|${roughness}`;
  painted.all ??= new Map();
  if (!painted.all.has(key)) {
    const m = solid.skin('#ffffff', roughness).clone();
    m.vertexColors = true;
    m.side = side;
    painted.all.set(key, m);
  }
  return painted.all.get(key);
};
const limb = (key, pts, r0, r1) => geo(key, () => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return tube((t) => c.getPoint(t).toArray(), r0, r1, 14, 9);
});

// Webbed feet, three long toes and the skin between them, on each of its paws.
const PAWS = [[19, -1, 'fPaw'], [24, 1, 'fPaw'], [28, -1, 'hPaw'], [32, 1, 'hPaw']];
function webbed(rig, hex) {
  const { pts } = rig.b.a;
  for (const [bone, side, paw] of PAWS) {
    const at = pts[paw];
    on(rig, bone, geo(`racer-web|${rig.s.key}|${bone}`, () => {
      const x = side * abs(at[0]);
      const toe = (a, t) => [x + sin(a) * 0.23 * t, 0.012 + 0.045 * (1 - t) ** 1.4, at[2] - 0.03 + cos(a) * 0.26 * t];
      const skin = sheet(18, 8, (u, v) => {
        const a = (u - 0.5) * 1.5;
        const p = toe(a, v * (0.9 - 0.1 * abs(sin(u * TAU))));
        return [p[0], p[1] - 0.004, p[2]];
      }, { th: 0.008 });
      return solid.join([skin, ...[-0.72, 0, 0.72].map((a) => tube((t) => toe(a, t), 0.028, 0.013, 10, 8))]);
    }), solid.skin(hex, 0.5));
  }
}
// Plates down its spine, from its neck to its tail: high ones at its
// shoulders, small ones at either end.
function plates(rig, hex, high) {
  const { a } = rig.b;
  const f = (rig.b.field ??= solid.field(a.parts));
  const mat = solid.horn(hex, 0.55);
  const one = (z, y0, h, lean) => {
    let y = y0;
    while (y < y0 + 0.7 && f.at(0, y, z) < 0) y += 0.006;
    const g = sheet(6, 8, (u, v) => [0, y - 0.02 + v * h, z + (u - 0.5) * h * 1.15 * (1 - v ** 1.6) - v * h * lean], { th: 0.022 });
    return g;
  };
  const span = (bone, z0, z1, n, h0, h1) => on(rig, bone, geo(`racer-plates|${rig.s.key}|${bone}`, () => solid.join(Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return one(lerp(z0, z1, t), a.yC * 0.9, lerp(h0, h1, t), 0.7);
  }))), mat);
  // (None under the saddle.)
  span(CHEST, a.zC + 0.06, a.zC - 0.08, 2, high, high);
  span(0, a.zB + 0.16, a.zB + 0.02, 2, high * 0.8, high * 0.7);
  const j = a.tailParts.joints;
  for (let i = 0; i < 3; i++) {
    const d = j[i + 1].map((v, k) => v - j[i][k]);
    const l = Math.hypot(d[1], d[2]);
    const up = [0, -d[2] / l, d[1] / l];
    on(rig, 11 + i, geo(`racer-tailplates|${rig.s.key}|${i}`, () => solid.join(Array.from({ length: 3 }, (_, q) => {
      const t = (q + 0.5) / 3;
      const r = lerp(rig.s.tail.r, rig.s.tail.tipR, (i + t) / 4);
      const h = high * lerp(0.7, 0.25, (i + t) / 3);
      return sheet(5, 7, (u, v) => {
        const along = (u - 0.5) * h * 1.15 * (1 - v ** 1.6) + v * h * 0.6;
        return j[i].map((c, k) => c + d[k] * t + up[k] * (r * 0.85 + v * h) + (d[k] / l) * along);
      }, { th: 0.018 });
    }))), mat);
  }
}

function pufflewing() {
  return built('pufflewing', 'ink', {
    seat: 1.62,
    z: -0.1,
    height: 2.3,
    cloth: '#d2572f',
    scarf: '#f0b92e',
    beat: 9.5,
    deep: 0.6,
    shut: 0.75,
    slim: 0.62,
    wings: {
      elbow: 0.5,
      size: 1.12,
      make: (side) => ({
        arm: [[geo(`puffle-arm|${side}`, () => quills(side, true)), painted()], [limb(`puffle-bone|${side}`, [[0, 0, 0.03], [side * 0.25, 0.02, 0.07], [side * 0.5, 0, 0.04]], 0.055, 0.036), stuff('#2a3541', 'leather')]],
        hand: [[geo(`puffle-hand|${side}`, () => quills(side, false)), painted()], [limb(`puffle-wrist|${side}`, [[0, 0, 0.03], [side * 0.2, 0.01, 0.03], [side * 0.42, -0.01, -0.03]], 0.036, 0.014), stuff('#2a3541', 'leather')]],
      }),
    },
    extra(rig) {
      const parts = bill(rig);
      webbed(rig, '#dd6d22');
      plates(rig, '#e2a23c', 0.085);
      // A stub of a fan for a tail, and two tufts over its eyes.
      on(rig, 13, geo('puffle-fan', () => {
        const [, , e] = [0, 0, rig.b.a.tailParts.joints[3]];
        const [dark, mid, pale] = FEATHER.ink.map(rgb);
        return joined(Array.from({ length: 9 }, (_, i) => {
          const a = ((i - 4) / 4) * 0.95;
          return [sheet(4, 8, (u, v) => {
            const w = 0.1 * (0.4 + 0.6 * sin(min(1, v * 1.6 + 0.1) * PI * 0.5)) * (v > 0.8 ? Math.sqrt(max(0, 1 - ((v - 0.8) / 0.21) ** 2)) : 1);
            const q = (u - 0.5) * w;
            return [e[0] + sin(a) * v * 0.36 + cos(a) * q, e[1] + 0.012 * (i % 2) + 0.01, e[2] - cos(a) * v * 0.36 + sin(a) * q];
          }, { tint: (u, v) => mix3(i % 2 ? dark : mid, pale, ss(0.86, 0.97, v) * 0.7) })];
        }));
      }), painted());
      const r = rand(5);
      const h = rig.s.head;
      onHead(rig, geo('puffle-tufts', () => locks([-1, 1].flatMap((s) => Array.from({ length: 16 }, (_, i) => ({ at: [s * (h.skullW * 0.62 + r() * 0.02), h.skullH * 0.72 + r() * 0.03, 0.2 - i * 0.007], out: [s * 0.5, 0.6, -0.9], len: 0.26 + r() * 0.12, w: 0.022, fall: 0.2, color: '#e9c04a' }))))), hairMaterial());
      return parts;
    },
  });
}

// A moth's wing: a broad soft sheet, banded, with a round eye on it like a
// lamp in the dark, scalloped along its edge.
const MOTH = { dusk: { base: '#b79aa6', pale: '#f2dfc4', dark: '#54405c', eye: '#f4b04a', ring: '#3a2742' } };
function mothSheet(side, hand) {
  const c = Object.fromEntries(Object.entries(MOTH.dusk).map(([k, v]) => [k, rgb(v)]));
  const reach = hand ? 0.86 : 0.42;
  return sheet(72, 64, (u, v) => {
    // u out along its front edge, v back from it. (The hand's begins a way in,
    // under the arm's, so nothing shows between them as it beats.)
    const x = hand ? u * (reach + 0.12) - 0.12 : u * reach;
    const wave = 0.03 * abs(sin(u * PI * (hand ? 4 : 2)));
    const deep = hand ? lerp(0.86, 0.2, u ** 1.5) : lerp(0.72, 0.86, u);
    const sweep = hand ? -0.34 * u * u : 0;
    return [side * (x + (hand ? 0.1 * v * u : 0)), 0.05 * sin((hand ? max(0, x / reach) : u) * PI * 0.5) * (1 - v) - 0.05 * v * v - (hand ? 0.01 * ss(0.05, -0.04, x) : 0), 0.06 * (1 - u * (hand ? 1 : 0)) + sweep - v * (deep - wave * v)];
  }, {
    tint: (u, v) => {
      let q = mix3(c.dark, c.base, ss(0.0, 0.16, v));
      q = mix3(q, c.pale, 0.75 * ss(0.05, 0.0, abs(v - 0.42 - 0.06 * sin(u * 9))) + 0.6 * ss(0.9, 1, v));
      q = mix3(q, c.dark, 0.7 * ss(0.05, 0.0, abs(v - 0.8 - 0.03 * sin(u * 14))));
      // (Veins, fanned from its root.)
      q = mix3(q, c.dark, 0.25 * ss(0.12, 0, abs(((u * 7) % 1) - 0.5)));
      if (hand) {
        const d = Math.hypot((u - 0.42) * 1.25, (v - 0.58) * 0.9);
        q = mix3(q, c.ring, ss(0.17, 0.15, d));
        q = mix3(q, c.eye, ss(0.125, 0.11, d));
        q = mix3(q, c.pale, ss(0.055, 0.03, Math.hypot((u - 0.39) * 1.25, (v - 0.55) * 0.9)));
      }
      return q;
    },
  });
}
let lit = null;
const lampLight = () => (lit ??= stuff('#ffc766', 'gem', { glow: 1.1 }));
function lampwing() {
  return built('lampwing', 'dusk', {
    seat: 1.66,
    z: -0.1,
    height: 2.4,
    cloth: '#5b6fae',
    scarf: '#d8402f',
    beat: 7.2,
    deep: 0.72,
    shut: 0.8,
    slim: 0.5,
    wings: {
      elbow: 0.42,
      size: 1.3,
      make: (side) => ({
        arm: [[geo(`lamp-arm|${side}`, () => mothSheet(side, false)), painted(THREE.DoubleSide, 0.85)], [limb(`lamp-bone|${side}`, [[0, 0, 0.05], [side * 0.22, 0.05, 0.08], [side * 0.42, 0.05, 0.06]], 0.042, 0.028), stuff('#6a5874', 'leather')]],
        hand: [[geo(`lamp-hand|${side}`, () => mothSheet(side, true)), painted(THREE.DoubleSide, 0.85)], [limb(`lamp-wrist|${side}`, [[0, 0.05, 0.06], [side * 0.4, 0.06, 0.0], [side * 0.86, 0.05, -0.28]], 0.028, 0.008), stuff('#6a5874', 'leather')]],
      }),
    },
    extra(rig) {
      plates(rig, '#e9cfa6', 0.1);
      // Its feelers, combed like a moth's, a light at the end of each.
      const h = rig.s.head;
      // (Its head's own frame, which the first thing put on it makes.)
      onHead(rig, geo('lamp-nostrils', () => solid.join([-1, 1].map((q) => solid.ball([q * h.muzzleW * 0.4, -h.skullH * h.stop + h.muzzleH * 0.55, h.len * 0.96], [0.007, 0.006, 0.01])))), solid.skin('#2a1d2b', 0.6)).castShadow = false;
      const frame = rig.headFrame;
      const feelers = [-1, 1].map((s) => {
        const g = new THREE.Group();
        g.position.set(s * h.skullW * 0.42, h.skullH * 0.82, h.len * 0.3);
        const at = (t) => [s * (0.05 * t + 0.16 * t * t), 0.34 * t - 0.12 * t * t, 0.05 + 0.2 * t * t];
        const stalk = new THREE.Mesh(geo(`lamp-feeler|${s}`, () => solid.join([tube(at, 0.0125, 0.007, 14, 7), ...Array.from({ length: 11 }, (_, i) => {
          const t = 0.18 + i * 0.07;
          const l = 0.075 * sin(((i + 1) / 12) * PI) + 0.018;
          const p = at(t);
          return [-1, 1].map((q) => tube((k) => [p[0] + q * l * k * 0.8, p[1] - l * k * 0.35, p[2] + l * k * 0.5], 0.0042, 0.002, 4, 5));
        }).flat()])), stuff('#e8d6bd', 'leather'));
        const tip = new THREE.Mesh(geo('lamp-tip', () => new THREE.SphereGeometry(0.036, 18, 14)), lampLight());
        tip.position.set(...at(1.03));
        const glow = glowSprite('#ffbe5c', 0.55);
        glow.position.copy(tip.position);
        glow.scale.setScalar(0.34);
        g.add(stalk, tip, glow);
        for (const o of [stalk, tip]) o.raycast = () => {};
        frame.add(g);
        return { g, glow, s };
      });
      return { feelers };
    },
    dress({ feelers }, rig, dt, { air, dive }) {
      const t = rig.time;
      for (const { g, glow, s } of feelers) {
        const back = air ? 0.75 + dive * 0.5 : 0;
        g.rotation.x += (-back + 0.07 * sin(t * 1.7 + s) - g.rotation.x) * min(1, dt * 5);
        g.rotation.z = s * 0.05 * sin(t * 1.1);
        glow.scale.setScalar(0.34 * (1 + 0.12 * sin(t * 2.6 + s)));
      }
    },
  });
}

// A ram's horns, wound once round beside its ears, ringed all along.
const ramHorn = (h) => {
  const [x, y, z] = [h.skullW * 0.5, h.skullH * 0.68, 0.1];
  return [{
    n: 40,
    at: (t) => {
      const a = 1.0 - t * 5.9;
      const r = lerp(0.27, 0.1, t);
      return [x + 0.05 + 0.26 * t, y - 0.06 + sin(a) * r, z - 0.17 + cos(a) * r];
    },
  }];
};
// A leathery wing: three long fingers and the skin between them.
const FINGERS = [[1.02, 0.08], [0.94, -0.5], [0.7, -1.02], [0.46, -1.5]];
const tipOf = ([l, q], t) => [cos(q) * l * t, 0.03 * sin(t * PI) - 0.05 * t * t, sin(q) * l * t];
function skinWing(side, hand) {
  const [deep, warm] = [rgb('#5a3148'), rgb('#a4637a')];
  const tone = (u, v) => mix3(warm, deep, clamp(0.25 + 0.6 * v - 0.3 * sin(u * PI)));
  const web = (a, b) => [sheet(16, 18, (u, v) => {
    const [p, q] = [tipOf(a, v), tipOf(b, v)];
    const sag = sin(u * PI);
    const w = p.map((c, i) => lerp(c, q[i], u) * (i === 1 ? 1 : 1 - 0.15 * sag * v * v));
    return [side * w[0], w[1] - 0.03 * sag * v, w[2]];
  }, { tint: tone })];
  if (hand) return joined([0, 1, 2].map((i) => web(FINGERS[i], FINGERS[i + 1])));
  return sheet(14, 16, (u, v) => {
    const end = tipOf(FINGERS[3], v);
    const p = [lerp(0.0, 0.46 + end[0], u), lerp(0, end[1], u), lerp(-0.34 * v, 0.02 + end[2], u)];
    return [side * p[0], p[1] - 0.03 * sin(u * PI) * v, p[2] * (1 - 0.14 * sin(u * PI) * v)];
  }, { tint: tone });
}
function cragram() {
  const bone = stuff('#6d4353', 'leather');
  return built('cragram', 'heather', {
    seat: 1.78,
    z: -0.1,
    height: 2.55,
    cloth: '#3f7f6b',
    scarf: '#e8e2d0',
    beat: 6.2,
    deep: 0.62,
    shut: 0.7,
    slim: 0.34,
    wings: {
      elbow: 0.46,
      size: 1.18,
      make: (side) => ({
        arm: [[geo(`crag-arm|${side}`, () => skinWing(side, false)), painted(THREE.DoubleSide, 0.62)], [limb(`crag-bone|${side}`, [[0, 0, 0], [side * 0.22, 0.03, 0.06], [side * 0.46, 0, 0.02]], 0.058, 0.036), bone]],
        hand: [
          [geo(`crag-hand|${side}`, () => skinWing(side, true)), painted(THREE.DoubleSide, 0.62)],
          [geo(`crag-fingers|${side}`, () => solid.join(FINGERS.map((f) => tube((t) => { const p = tipOf(f, t); return [side * p[0], p[1] + 0.006, p[2]]; }, 0.024, 0.007, 14, 7)))), bone],
        ],
      }),
    },
    extra(rig) {
      const h = rig.s.head;
      horns(rig, ramHorn, 0.078, 0.018, solid.horn('#c4ad84', 0.6));
      // Ridges round them, all the way along.
      onHead(rig, geo('crag-ridges', () => {
        const c = ramHorn(h)[0];
        return solid.join([-1, 1].flatMap((s) => Array.from({ length: 24 }, (_, i) => {
          const t = 0.03 + i * 0.036;
          const [p, q] = [c.at(t), c.at(t + 0.01)];
          const g = new THREE.TorusGeometry(lerp(0.078, 0.018, t) * 1.01, 0.008, 6, 18);
          g.deleteAttribute('uv');
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3((q[0] - p[0]) * s, q[1] - p[1], q[2] - p[2]).normalize()));
          g.translate(p[0] * s, p[1], p[2]);
          return g;
        })));
      }), solid.horn('#8d7650', 0.7));
      plates(rig, '#6d5a40', 0.17);
      // A leaf of the same skin as its wings at the end of its tail.
      const end = rig.b.a.tailParts.joints[3];
      on(rig, 13, geo('crag-leaf', () => {
        const [deep, warm] = [rgb('#5a3148'), rgb('#a4637a')];
        return joined([[sheet(20, 18, (u, v) => {
          const wide = 0.24 * sin(min(1, v * 1.15) * PI) ** 0.8 * (1 - 0.25 * v) + 0.012;
          const a = u * 2 - 1;
          return [end[0] + a * wide, end[1] + 0.035 * (1 - a * a) + 0.03 * v, end[2] + 0.06 - v * 0.56 - 0.05 * abs(a)];
        }, { tint: (u, v) => mix3(warm, deep, clamp(0.2 + 0.7 * abs(u * 2 - 1) + 0.25 * sin(v * 26))) })]]);
      }), painted(THREE.DoubleSide, 0.62));
      // Its forelock, and a beard.
      const r = rand(9);
      onHead(rig, geo('crag-locks', () => locks([
        ...Array.from({ length: 40 }, () => ({ at: [(r() - 0.5) * h.skullW * 1.1, h.skullH * (0.8 + r() * 0.12), 0.02 + r() * 0.16], out: [(r() - 0.5) * 0.6, 0.5, 0.8], len: 0.2 + r() * 0.12, w: 0.03, fall: 0.5, color: r() < 0.5 ? '#6b452d' : '#8f6240' })),
        ...Array.from({ length: 34 }, () => ({ at: [(r() - 0.5) * 0.08, -h.skullH * 0.62 - r() * 0.02, h.len * (0.42 + r() * 0.3)], out: [(r() - 0.5) * 0.4, -1, 0.1], len: 0.18 + r() * 0.12, w: 0.026, fall: 0.8, color: r() < 0.5 ? '#d9bd92' : '#b3906a' })),
      ])), hairMaterial());
      return {};
    },
  });
}

// ---------------------------------------------------------------- a Kelpmane

// Rings of its body nose to tail, facing +z: [z, y, half its width, up, down].
const KELP = [[1.62, 0.0, 0.035, 0.03, 0.03], [1.52, 0.005, 0.1, 0.075, 0.06], [1.36, 0.02, 0.125, 0.1, 0.085], [1.2, 0.04, 0.17, 0.16, 0.12], [1.05, 0.04, 0.175, 0.17, 0.14], [0.9, 0.02, 0.15, 0.15, 0.14], [0.65, 0, 0.2, 0.2, 0.2], [0.3, 0, 0.27, 0.27, 0.27], [-0.1, 0, 0.29, 0.28, 0.29], [-0.6, 0, 0.26, 0.25, 0.26], [-1.2, 0, 0.21, 0.2, 0.21], [-1.9, 0, 0.15, 0.15, 0.15], [-2.6, 0, 0.09, 0.1, 0.1], [-3.2, 0, 0.035, 0.05, 0.05]];
const JOINTS = [1.05, 0.65, 0.3, -0.1, -0.55, -1.0, -1.5, -2.0, -2.5, -2.95].map((z) => [0, 0, z]);
// Fronds of weed: long, wavy-edged, olive to gold.
function fronds(list) {
  const [root, gold] = [rgb('#3f4a1c'), rgb('#c3a23a')];
  return joined(list.map(({ at, side, len, wide, lean, back }, n) => [sheet(4, 14, (u, v) => {
    const w = wide * sin(min(1, v * 1.3 + 0.1) * PI * 0.55) * (1 - v ** 3) + 0.002;
    const a = (u - 0.5) * w * (1 + 0.25 * sin(v * 22 + n + (u > 0.5 ? 2 : 0)));
    const up = len * (v * 0.75 - 0.5 * v * v * lean);
    return [at[0] + side * (0.3 * lean * len * v) + (u - 0.5) * 0.02 * sin(v * 17 + n), at[1] + up, at[2] - len * back * v + a];
  }, { tint: (u, v) => mix3(root, gold, v ** 1.2).map((q) => q * (0.85 + 0.2 * sin(v * 19 + n))) })]));
}
const hold = new THREE.Matrix4();
const at4 = new THREE.Matrix4();
function kelpmane(id) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(body);
  body.add(pivot);
  const size = 1.22;
  pivot.scale.setScalar(size);
  const skin = painted(THREE.FrontSide, 0.34);
  const shape = geo('kelpmane', () => {
    const [back, mid, pale, spot] = ['#1f5a55', '#2f8a7c', '#e4e2b4', '#e0a83c'].map(rgb);
    const c = new THREE.Color();
    return tinted(hull(KELP, { long: 130, round: 36 }), (x, y, z) => {
      const r = Math.hypot(x, y) || 1;
      const up = y / r;
      let q = mix3(mid, back, ss(0.0, 0.8, up));
      q = mix3(q, pale, ss(-0.25, -0.6, up + 0.08 * sin(z * 21)));
      // Bands across it, fading down its sides, and a row of gold spots.
      q = mix3(q, back, 0.55 * ss(0.3, 0.9, sin(z * 9)) * ss(-0.3, 0.3, up));
      const near = Math.hypot((((z * 3.2) % 1) + 1) % 1 - 0.5, (up - 0.12) * 1.1);
      q = mix3(q, spot, ss(0.2, 0.13, near) * (z < 0.8 ? 1 : 0));
      // (Scales: a fine net of darker edges.)
      const n = abs(sin(z * 46 + (x > 0 ? 1 : -1) * Math.atan2(y, abs(x)) * 9)) * abs(sin(z * 46 - (x > 0 ? 1 : -1) * Math.atan2(y, abs(x)) * 9));
      return c.setRGB(...q.map((v) => v * (0.8 + 0.24 * ss(0, 0.25, n))));
    });
  });
  const m = limber(shape, skin, JOINTS, alongZ(JOINTS));
  pivot.add(m);
  const { bones } = m.userData;
  const put = (bone, g, mat, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, mat);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    o.raycast = () => {};
    bones[bone].add(o);
    return o;
  };
  // Its mane of weed: all the way down its back, longest behind its head.
  const weed = painted(THREE.DoubleSide, 0.42);
  const manes = JOINTS.map(([, , z], i) => {
    const next = JOINTS[i + 1]?.[2] ?? -3.3;
    const r = rand(40 + i);
    const long = i < 2 ? 0.52 : lerp(0.46, 0.16, i / 9);
    return put(i, geo(`kelp-mane|${i}`, () => {
      const list = [];
      const n = i < 3 ? 13 : 8;
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const zz = lerp(0, next - z, t);
        const q = KELP.findIndex((ring) => ring[0] < z + zz);
        const [a, b] = [KELP[max(0, q - 1)], KELP[max(1, q)]];
        const up = lerp(a[3], b[3], clamp((a[0] - z - zz) / (a[0] - b[0])));
        const side = k % 2 ? 1 : -1;
        list.push({ at: [side * 0.025, up - 0.02, zz], side, len: long * (0.75 + 0.5 * r()), wide: 0.1 + 0.04 * r(), lean: 0.4 + 0.6 * r(), back: 0.7 + 0.5 * r() });
      }
      return fronds(list);
    }), weed);
  });
  // Its head: horns like driftwood, a beard of weed, two long whiskers, eyes.
  const head = new THREE.Group();
  head.position.set(0, 0, 0);
  bones[0].add(head);
  const eyes = new THREE.Group();
  for (const s of [-1, 1]) {
    const e = solid.eye('#e6a52a|slit', 0.045);
    e.position.set(s * 0.137, 0.075, 0.2);
    e.rotation.y = s * 1.0;
    eyes.add(e);
  }
  head.add(eyes);
  const horn = solid.horn('#cbb893', 0.55);
  const add = (g, mat) => {
    const o = new THREE.Mesh(g, mat);
    o.castShadow = true;
    o.raycast = () => {};
    head.add(o);
    return o;
  };
  add(geo('kelp-horns', () => solid.join([-1, 1].flatMap((s) => [
    tube((t) => [s * (0.07 + 0.12 * t), 0.17 + 0.24 * t - 0.05 * t * t, 0.06 - 0.34 * t], 0.028, 0.006, 14, 8),
    tube((t) => [s * (0.115 + 0.13 * t), 0.255 + 0.03 * t, -0.08 + 0.05 * t], 0.013, 0.004, 8, 7),
  ]))), horn);
  add(geo('kelp-brows', () => solid.join([-1, 1].map((s) => tube((t) => [s * (0.1 + 0.06 * t), 0.13 - 0.01 * t, 0.29 - 0.17 * t], 0.018, 0.026, 8, 8)))), stuff('#1f5a55', 'leather'));
  add(geo('kelp-nose', () => solid.join([-1, 1].map((s) => solid.ball([s * 0.045, 0.072, 0.49], [0.012, 0.01, 0.018])))), solid.skin('#10211f', 0.5));
  // (Its mouth, a dark line along either side.)
  add(geo('kelp-mouth', () => solid.join([-1, 1].map((s) => tube((t) => [s * (0.03 + 0.105 * t ** 0.7), -0.012 - 0.03 * t, 0.555 - 0.36 * t], 0.0065, 0.004, 12, 6)))), solid.skin('#12302c', 0.6));
  add(geo('kelp-beard', () => fronds(Array.from({ length: 9 }, (_, i) => ({ at: [((i % 3) - 1) * 0.035, -0.085, 0.36 - i * 0.03], side: (i % 3) - 1, len: -0.2 - 0.03 * (i % 4), wide: 0.06, lean: 0.25, back: -0.35 })))), weed);
  const whiskers = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.075, 0.03, 0.45);
    const o = new THREE.Mesh(geo(`kelp-whisker|${s}`, () => tube((t) => [s * (0.2 * t + 0.1 * sin(t * PI)), 0.05 * sin(t * PI * 1.4), -0.72 * t], 0.0135, 0.004, 18, 7)), stuff('#d8c078', 'leather'));
    o.raycast = () => {};
    g.add(o);
    head.add(g);
    return g;
  });
  // Two pairs of flippers for its feet, webbed; and wings like a flying
  // fish's: rays, and clear green skin between them.
  const flip = (bone, z, k) => [-1, 1].map((s) => {
    const o = put(bone, geo(`kelp-foot|${s}|${k}`, () => sheet(12, 12, (u, v) => {
      const w = lerp(0.07, 0.17, v) * (1 + 0.1 * cos(u * TAU * 2));
      return [s * (0.08 + 0.2 * v) * k, (-0.24 * v + 0.03 * sin(u * PI)) * k, ((u - 0.35) * w + 0.05 * v) * k];
    }, { th: 0.02, tint: (u, v) => mix3(rgb('#2f8a7c'), rgb('#163f3b'), v * 0.8 + 0.2 * abs(sin(u * PI * 3))) })), painted(THREE.DoubleSide, 0.45), s * 0.15, -0.1, z);
    return o;
  });
  const feet = [...flip(2, 0.05, 1.15), ...flip(5, 0.0, 0.95)];
  const film = painted(THREE.DoubleSide, 0.3);
  const ray = [[0.98, 0.12], [1.12, -0.16], [1.06, -0.44], [0.86, -0.74], [0.6, -1.06], [0.4, -1.42]];
  const fin = (s) => joined(ray.slice(0, -1).map((a, i) => [sheet(8, 16, (u, v) => {
    const [p, q] = [tipOf(a, v), tipOf(ray[i + 1], v)];
    const sag = sin(u * PI);
    const w = p.map((c, k) => lerp(c, q[k], u) * (k === 1 ? 1 : 1 - 0.1 * sag * v * v));
    return [s * w[0], w[1] + 0.012 * sag, w[2]];
  }, { tint: (u, v) => mix3(mix3(rgb('#1f6a62'), rgb('#7fd0ac'), v), rgb('#e6c25a'), 0.8 * ss(0.86, 1, v) + 0.35 * ss(0.12, 0, min(u, 1 - u))) })]));
  const wings = {
    wings: wingsOn(bones[2], [0, 0, 0.3], [0.17, 0.13, 0.36], 0.24, (s) => ({
      arm: [[limb(`kelp-bone|${s}`, [[0, 0, 0], [s * 0.12, 0.03, 0.03], [s * 0.24, 0, 0]], 0.05, 0.034), stuff('#1f5a55', 'leather')]],
      hand: [[geo(`kelp-fin|${s}`, () => fin(s)), film], [geo(`kelp-rays|${s}`, () => solid.join(ray.map((f) => tube((t) => { const p = tipOf(f, t); return [s * p[0], p[1] + 0.004, p[2]]; }, 0.017, 0.004, 12, 6)))), stuff('#1f5a55', 'leather')]],
    }), 1.12),
    beat: 5.6,
    deep: 0.5,
    shut: 0.8,
    slim: 0.32,
  };
  // The end of its tail, a leaf of the same.
  const tail = put(9, geo('kelp-tail', () => fronds([-2, -1, 0, 1, 2].flatMap((k) => [1, -1].map((s) => ({ at: [0, 0, -0.15], side: s * 0.5, len: 0.34 - abs(k) * 0.04, wide: 0.12, lean: k * 0.7, back: 1.5 }))))), weed);
  // Its saddle, where its back is broadest.
  put(3, geo('kelp-pad', () => sheet(20, 8, (u, v) => {
    const a = (u - 0.5) * 2.5;
    return [sin(a) * 0.325, cos(a) * 0.31, (0.5 - v) * 0.48];
  }, { th: 0.02 })), stuff('#c98a2e', 'cloth'), 0, 0, -0.02);
  put(3, geo('kelp-seat', () => sheet(16, 14, (u, v) => {
    const a = (u - 0.5) * 1.5;
    const rise = 0.07 * (2 * v - 1) ** 2;
    return [sin(a) * 0.3, 0.02 + cos(a) * 0.33 + rise, (0.5 - v) * 0.4];
  }, { th: 0.03 })), stuff('#5a3823', 'leather'), 0, 0, -0.02);
  const robot = pilot('#2f7fb8', 0.33, 0.02);
  robot.scale.setScalar(0.94);
  bones[3].add(robot);
  const lift = 0.36 * size;
  let clock = Math.random() * 10 + id;
  const pose = { air: 0, lean: 0, pitch: 0 };
  return {
    robot,
    group,
    body,
    pivot,
    head,
    eyes,
    legs: [],
    ears: [],
    tail,
    height: 1.9,
    pick: 1.5,
    center: 1.0,
    seat: 1.5,
    shadow: 1.0,
    seen: 260,
    live(c, dt, state, moving) {
      const air = state === 'fly';
      const swim = state === 'swim' || state === 'dive';
      const go = moving || c.hs > 0.4;
      const sleep = state === 'sleep';
      clock += dt * (air ? 3.2 + c.hs * 0.12 : go ? 5 : sleep ? 0.6 : 1.3);
      pose.air += ((air || swim ? 1 : 0) - pose.air) * min(1, dt * 5);
      const dive = air ? clamp((-c.vy - 4) / 6) : 0;
      // On the ground it stands with its neck up and its tail in curves behind
      // it; in the air it is one long wave.
      const a = pose.air;
      const wave = (i) => sin(clock * 1.35 - i * 0.78);
      const up = sleep ? 0.05 : 0.5;
      const neck = [-up * 1.35, up * 0.5, up * 1.15];
      bones.forEach((b, i) => {
        const side = (go && !air ? 0.2 : air ? 0.1 : 0.05) * sin(clock - i * 0.7) * (i > 2 ? 1 : 0.15);
        const curl = i > 3 ? 0.34 * sin(i * 1.25 + 0.6) * (1 - a) : 0;
        b.rotation.y = side + curl - clamp(c.turn * 0.09, -0.16, 0.16) * a * (i > 2 ? 1 : -0.4);
        b.rotation.x = lerp(i < 3 ? neck[i] : 0, (i > 3 ? 0.085 : 0.02) * wave(i) + (i === 0 ? 0.06 : 0), a);
      });
      if (state === 'eat') bones[0].rotation.x -= 0.7 + 0.1 * sin(clock * 6);
      // (Its bones go back from its head: it is held at its saddle.)
      hold.identity();
      for (const b of bones.slice(0, 4)) hold.multiply(at4.compose(b.position, b.quaternion, b.scale));
      at4.makeTranslation(0, 0, JOINTS[3][2]).multiply(hold.invert()).decompose(m.position, m.quaternion, m.scale);
      if (robot.visible) robot.userData.wave(clock, air);
      eyes.scale.y = sleep ? 0.1 : 1;
      manes.forEach((o, i) => {
        o.rotation.z = 0.12 * sin(clock * 1.7 - i * 0.8) * (0.5 + a);
        o.rotation.x = -a * (0.24 + 0.06 * sin(clock * 3.1 - i));
      });
      for (const [i, w] of whiskers.entries()) w.rotation.set(0.12 * sin(clock * 1.9 + i), 0.15 * sin(clock * 1.3 + i) * (i ? 1 : -1), 0);
      feet.forEach((f, i) => {
        const s = i % 2 ? 1 : -1;
        f.rotation.x = lerp(go ? 0.5 * sin(clock * 1.6 + (i > 1 ? 1.6 : 0) + (s > 0 ? PI : 0)) : 0, 1.15, a);
      });
      const glide = air ? clamp((c.hs - 11) / 7) * (c.vy < 1.5 ? 0.75 : 0) : 0;
      beatWings(wings, dt, clock, { air: air || swim, dive, glide: swim ? 1 : glide, happy: state === 'happy' });
      const pitch = air ? clamp(-c.vy * 0.045, -0.42, 0.45) : 0;
      pose.pitch += (pitch - pose.pitch) * min(1, dt * 5);
      pose.lean += ((air ? clamp(-c.turn * 0.36, -0.85, 0.85) : 0) - pose.lean) * min(1, dt * 5);
      body.position.y = lift + (air ? 0.04 * sin(clock * 1.35) + 0.55 * a : 0);
      body.rotation.set(pose.pitch, 0, pose.lean);
      if (state === 'happy') body.position.y += abs(sin(clock * 3)) * 0.16;
    },
  };
}

export const RACERS = { pufflewing, lampwing, kelpmane, cragram };
