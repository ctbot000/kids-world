// The birds of a Real Island: songbirds, gulls, owls, ducks, chicks,
// penguins and flamingos, down soft on their bodies and every feather of
// their wings and tails laid in its place (plumage.js). Each is sculpted in
// lengths of its own body and drawn at its size.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, sphere, toyMaterial } from '../toon.js';
import { Blob, Cone, smooth as ss } from '../dog-sculpt.js';
import { pelt, solid, tube, worn } from './pelt.js';
import { armFeathers, handFeathers, plumeMaterial, shutWing, tailFeathers } from './plumage.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const DOWN = { cell: 0.0135, stretch: 3.2, locks: 0.12, rough: 0.85, fine: 0.5 };
const at = (g, x, y, z) => {
  g.position.set(x, y, z);
  return g;
};
const bead = () => (at.bead ??= toyMaterial({ color: '#0b0808', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }));

// Its beak: along z from its face, len long, bent down by hook, r thick at
// its root; flat: wider than it is high.
export function beak(key, { len, r, hook = 0.1, flat = 0.8, deep = 1, color, tip = null, tipAt = 0.7 }) {
  const g = new THREE.Group();
  const make = (from, to, a, b) => tube((t) => {
    const q = from + (to - from) * t;
    return [0, -hook * len * q ** 2.4, len * q];
  }, a, b, 10, 12);
  const cut = tip ? tipAt : 1;
  const rAt = (t) => r * (1 - t * 0.86);
  const up = mesh(geo(`fowl-beak|${key}`, () => make(0, cut, rAt(0), rAt(cut))), solid.skin(color, 0.35), 0, 0, 0, flat, deep, 1);
  g.add(up);
  if (tip) g.add(mesh(geo(`fowl-beaktip|${key}`, () => make(cut - 0.03, 1, rAt(cut) * 1.02, rAt(1))), solid.skin(tip, 0.35), 0, 0, 0, flat, deep, 1));
  // The lower half, a shade darker.
  const low = mesh(geo(`fowl-beaklow|${key}`, () => tube((t) => [0, 0, len * 0.86 * t], r * 0.72, r * 0.16, 6, 10)), solid.skin(color, 0.45), 0, -r * 0.5 * deep, 0, flat * 0.92, deep * 0.6, 1);
  g.add(low);
  g.userData.low = low;
  return g;
}

// Two legs: thin scaled shanks, three toes ahead and one behind, webbed or
// not. Standing on y 0, `high` up to where they go into its body.
function shanks({ x, high, r, toe, web = false, color, z = 0, claw = '#2a2420', split = false }) {
  const key = `${x}|${high}|${r}|${toe}|${web}|${z}`;
  const one = (side) => geo(`fowl-leg|${key}|${side}`, () => {
    const parts = [tube((t) => [side * x, high * (1 - t) + r, z - 0.02 * Math.sin(t * Math.PI)], r * 1.15, r * 0.9, 8, 8)];
    for (const a of [-0.5, 0, 0.5]) parts.push(tube((t) => [side * x + Math.sin(a) * toe * t, r * (1 - t * 0.35) + Math.sin(t * Math.PI) * r * 0.35, z + Math.cos(a) * toe * t], r * 0.85, r * 0.5, 6, 7));
    parts.push(tube((t) => [side * x, r * (1 - t * 0.3), z - toe * 0.45 * t], r * 0.75, r * 0.45, 4, 6));
    if (web) {
      const g = new THREE.BufferGeometry();
      const p = [side * x, r * 0.7, z];
      for (const a of [-0.5, 0, 0.5]) p.push(side * x + Math.sin(a) * toe * 0.93, r * 0.45, z + Math.cos(a) * toe * 0.93);
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
      parts.push(g);
    }
    return solid.join(parts);
  });
  const g = new THREE.Group();
  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.y = high;
    leg.add(at(mesh(one(side), solid.skin(color, 0.6)), 0, -high, 0));
    g.add(leg);
    return leg;
  });
  if (split) g.userData.legs = legs;
  void claw;
  return g;
}

// A bird of any kind, put together: body, head and the rest in groups that
// turn about where they do on a bird. o: { size, stand (how high its middle
// is), body, head (pelts), neck: [y, z] where its head turns, eye: [x, y, z,
// r, colour], beak, wing (as plumage.js has it), shoulder: [x, y, z], tail,
// rump: [y, z], legs }.
export function fowl(o) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pivot = new THREE.Group();
  pivot.position.y = o.stand * o.size;
  pivot.scale.setScalar(o.size);
  body.add(pivot);
  pivot.add(worn(o.body, o.size));
  const head = new THREE.Group();
  head.position.set(0, ...o.neck);
  pivot.add(head);
  if (o.head) head.add(worn(o.head, o.size * 0.5));
  const eyes = new THREE.Group();
  if (o.eye) {
    const [x, y, z, r, color] = o.eye;
    eyes.position.y = y;
    for (const side of [-1, 1]) {
      if (color) {
        const e = solid.eye(color, r);
        e.position.set(side * x, 0, z);
        e.rotation.set(0, side * (o.eyeOut ?? 1.1), 0);
        eyes.add(e);
      } else eyes.add(mesh(sphere(1, 14, 10), bead(), side * x, 0, z, r * 0.8, r, r));
    }
    head.add(eyes);
  }
  if (o.beak) {
    const b = beak(o.key, o.beak);
    b.position.set(0, ...o.beak.at);
    b.rotation.x = o.beak.down ?? 0;
    head.add(b);
  }
  const mat = plumeMaterial();
  const plume = (parent, key, make) => {
    const m = mesh(geo(`fowl-${key}|${o.key}`, make), mat);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const wings = [];
  const folded = [];
  if (o.wing) {
    const [sx, sy, sz] = o.shoulder;
    for (const side of [-1, 1]) {
      const arm = at(new THREE.Group(), side * sx, sy, sz);
      arm.userData.wing = side;
      pivot.add(arm);
      plume(arm, `arm${side}`, () => armFeathers(side, o.wing));
      arm.add(mesh(geo(`fowl-bone|${o.key}|${side}`, () => tube((t) => [side * t * o.wing.arm, 0.004, 0.02 - Math.sin(t * Math.PI) * 0.03 + (o.wing.lead ?? 0.12) * o.wing.sec * 1.2], (o.wing.thick ?? 0.05) * 1.1, (o.wing.thick ?? 0.05) * 0.6, 8, 8)), solid.skin(o.wing.bone, 0.85)));
      const hand = at(new THREE.Group(), side * o.wing.arm, 0, 0);
      arm.add(hand);
      plume(hand, `hand${side}`, () => handFeathers(side, o.wing));
      arm.userData.hand = hand;
      arm.visible = false;
      wings.push(arm);
      const f = plume(pivot, `shut${side}`, () => shutWing(side, { ...o.wing, ...o.shut }));
      f.position.set(0, ...o.shut.at);
      f.rotation.x = o.shut.tilt ?? 0;
      folded.push(f);
    }
  }
  const tail = at(new THREE.Group(), 0, ...(o.rump ?? [0, -0.5]));
  pivot.add(tail);
  if (o.tail) plume(tail, 'tail', () => tailFeathers(o.tail));
  const legs = o.legs ? shanks({ ...o.legs }) : new THREE.Group();
  body.add(legs);
  return { group: g, body, pivot, head, eyes, tail, wings, folded, legs, bird: o, height: o.height, shadow: o.shadow, pick: o.pick ?? 0.38, flapRate: o.rate, live: o.live ?? flight };
}

// How a bird moves: about on the ground (hopping, or walking with its head
// nodding), pecking, looking round, asleep with its head sunk; and flying, its
// hands bending on the upstroke, banking as it turns, its legs away.
export function flight(m, dt, state, moving, air) {
  const t = m.time;
  const { bird: o, pivot, tail, head, wings, folded, legs, body } = m;
  const flying = state === 'fly' || (state === 'happy' && air > 0.3);
  let open = flying;
  let a = 0;
  let bend = 0;
  const rest = o.lean ?? 0;
  if (flying) {
    pivot.rotation.set(clamp(-m.vy * 0.12, -0.45, 0.45) + (o.level ?? 0), 0, clamp(-m.turn * 0.35, -0.6, 0.6));
    const beat = t * m.flapRate;
    const glide = o.glide && (o.glide === 'soar' ? m.vy <= 0.6 : m.vy < -0.5 || t % 2.4 > 1.4);
    if (glide) {
      a = 0.13 + Math.sin(t * 1.3) * 0.05;
      bend = -0.2 + Math.sin(t * 0.9) * 0.04;
    } else {
      a = Math.sin(beat) * (o.beat ?? 0.8) + 0.1;
      // (Folding up at the wrist as the wing comes up.)
      bend = -Math.max(0, Math.cos(beat)) * 0.75 + 0.12;
      if (!o.glide) open = (t * 2.4) % 1 < 0.65 || m.vy > 0.8;
    }
    body.position.y = Math.sin(beat) * -0.012 * (o.size / 0.2);
    tail.rotation.x = 0.04;
    head.rotation.x = m.headRest - (o.level ?? 0) * 0.6 + (o.stretch ?? 0);
  } else {
    pivot.rotation.set(rest, 0, 0);
    tail.rotation.x = (o.tailUp ?? 0) + Math.max(0, Math.sin(t * 2.3)) ** 12 * 0.3;
    if (state === 'eat') {
      pivot.rotation.x = rest + (o.dip ?? 0.45);
      head.rotation.x = Math.max(0, Math.sin(t * 9)) * 0.7;
    } else if (state === 'hop' || moving) {
      if (o.walks) {
        body.rotation.z = Math.sin(t * 9) * 0.07;
        head.position.z = o.neck[1] + Math.sin(t * 18) * 0.05;
      } else body.position.y = Math.abs(Math.sin(t * 14)) * 0.07;
    } else if (state === 'swim') {
      body.position.y = (o.floats ?? -0.12) + Math.sin(t * 2.2) * 0.012;
      body.rotation.z = Math.sin(t * 1.7) * 0.03;
      head.rotation.y = Math.sin(t * 0.6 + m.id) * 0.4;
    } else if (state === 'sleep') {
      head.rotation.x = 0.35;
      head.position.y = o.neck[0] - 0.06;
    } else {
      // Looking about in quick turns.
      const beat = Math.floor(t * 0.9 + m.id);
      const to = Math.sin(beat * 12.9898) * (o.look ?? 0.7);
      m.gaze = (m.gaze ?? 0) + (to - (m.gaze ?? 0)) * Math.min(1, dt * 12);
      head.rotation.y = m.gaze;
      head.rotation.z = Math.sin(beat * 7.1) * 0.12;
    }
    if (state === 'happy') {
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.08;
      open = Math.sin(t * 9) > 0;
      a = 0.7 + Math.sin(t * 26) * 0.4;
    }
    if (state !== 'sleep') head.position.y = o.neck[0];
  }
  for (const w of wings) {
    const s = w.userData.wing;
    w.visible = open;
    w.rotation.set(0, s * (o.sweep ?? 0.05), s * a);
    w.userData.hand.rotation.set(0, s * (o.sweep ?? 0.05) * 3, s * bend);
  }
  for (const f of folded) f.visible = !open;
  legs.visible = !flying && state !== 'swim';
  if (m.eyes) m.eyes.scale.y = state === 'sleep' ? 0.15 : 1;
}

// ------------------------------------------------------------ songbirds

// How each kind is coloured: cap, back, breast, belly, cheek, and its wings.
const SONG = {
  tit: { palette: ['#7d8a52', '#e0c64a', '#17171b', '#eeebe0'], colour: (v, set) => (set(1, ss(0.02, -0.12, v.y) + ss(0.15, 0.35, v.z) * ss(0.2, 0.0, v.y)), set(2, ss(0.05, 0.03, Math.abs(v.x)) * ss(-0.05, -0.15, v.y))), head: (v, set) => (set(2, 1), set(3, ss(0.02, -0.03, v.y - 0.05) * ss(-0.13, -0.08, v.y) * ss(0.1, 0.13, Math.abs(v.x)) * ss(0.19, 0.12, v.z))), wing: { sec: [[0, '#5c6a78'], [0.85, '#7f8d9a'], [1, '#c9d2d8']], pri: [[0, '#3b434d'], [0.9, '#5b6570']], cov: [[0, '#5c6a78'], [0.72, '#6e7c8a'], [0.8, '#f2f0e8']], small: '#73806a', bone: '#7d8a52' }, tail: '#48535f', edge: '#e9ecec', beak: '#24242a' },
  robin: { palette: ['#7a6a4d', '#c65f2a', '#6d7580', '#ece4d4'], colour: (v, set) => (set(3, ss(0.0, -0.2, v.y)), set(1, ss(0.08, 0.28, v.z) * ss(0.24, 0.1, v.y) * ss(-0.34, -0.2, v.y))), head: (v, set) => set(1, ss(0.0, 0.08, v.z) * ss(0.16, 0.08, v.y) + ss(0.0, -0.08, v.y) * ss(-0.1, 0.02, v.z)), wing: { sec: [[0, '#5e523c'], [1, '#83755a']], pri: '#4f4534', cov: '#6d604a', small: '#7a6a4d', bone: '#7a6a4d' }, tail: '#5e523c', beak: '#2b2622' },
  flycatcher: { palette: ['#2f55a4', '#f0efe9', '#141723', '#4f7fce'], colour: (v, set) => (set(3, ss(0.15, 0.3, v.y) * 0.6), set(2, ss(0.1, 0.25, v.z) * ss(-0.05, 0.05, v.y)), set(1, ss(0.02, -0.08, v.y))), head: (v, set) => (set(3, ss(0.08, 0.18, v.y)), set(2, ss(0.1, 0.03, v.y) * ss(-0.12, 0.0, v.z))), wing: { sec: [[0, '#25396c'], [1, '#3a63b4']], pri: '#1c2540', cov: '#3157a6', small: '#3c67bd', bone: '#2f55a4' }, tail: '#2b4c94', beak: '#15151a' },
  whiteeye: { palette: ['#7f9042', '#d9c652', '#cfcbbd', '#f3f1ea'], colour: (v, set) => (set(2, ss(0.02, -0.12, v.y)), set(1, ss(0.2, 0.36, v.z) * ss(0.12, 0.0, v.y))), head: (v, set) => (set(1, ss(-0.02, -0.1, v.y) + ss(0.12, 0.22, v.z) * 0.5), set(3, ss(0.085, 0.07, Math.hypot(Math.abs(v.x) - 0.19, v.y - 0.075, v.z - 0.13)))), wing: { sec: [[0, '#4d5530'], [1, '#8a9a4c']], pri: '#454b30', cov: '#75853f', small: '#84943f', bone: '#7f9042' }, tail: '#5e6a35', beak: '#3a3a3c' },
  bullfinch: { palette: ['#858a94', '#c4574a', '#131217', '#efece6'], colour: (v, set) => (set(3, ss(-0.2, -0.34, v.z)), set(1, ss(0.08, -0.04, v.y) * ss(-0.3, -0.12, v.z))), head: (v, set) => (set(1, ss(0.02, -0.06, v.y)), set(2, ss(0.07, 0.11, v.y) + ss(0.16, 0.21, v.z))), wing: { sec: [[0, '#17161c'], [1, '#26252d']], pri: '#17161c', cov: [[0, '#1d1c23'], [0.7, '#26252d'], [0.8, '#d9d7d2']], small: '#80858f', bone: '#858a94' }, tail: '#17161c', beak: '#17161a', thick: 1.35 },
  goldfinch: { palette: ['#c9a436', '#e4cc62', '#1a1814', '#f1ede0'], colour: (v, set) => (set(1, ss(0.0, -0.15, v.y)), set(3, ss(-0.22, -0.36, v.z) * ss(0.0, -0.1, v.y))), head: (v, set) => set(2, ss(0.13, 0.17, v.y) * ss(-0.06, 0.05, v.z)), wing: { sec: [[0, '#1f1c17'], [0.86, '#2c2822'], [0.92, '#e8e2d0']], pri: '#1c1914', cov: [[0, '#2a251d'], [0.7, '#2f2a22'], [0.78, '#ece6d6']], small: '#b99734', bone: '#c9a436' }, tail: '#211e19', beak: '#c98a4a' },
};
const SONGS = Object.keys(SONG);

function bird(id) {
  const name = SONGS[id % SONGS.length];
  const k = SONG[name];
  const paint = (colour, long) => ({ palette: k.palette, dither: 0.35, fur: DOWN, droop: 0.05, long, colour });
  return fowl({
    key: name,
    size: 0.2,
    stand: 0.8,
    lean: -0.42,
    level: 0.12,
    tailUp: 0.1,
    body: pelt('songbird', name, () => ({
      cell: 0.03,
      parts: [
        new Cone([0, 0.0, -0.42], [0, 0.04, 0.12], 0.13, 0.29, { tag: 'back', k: 0.1, flow: -1 }),
        new Blob([0, -0.03, 0.12], [0.275, 0.3, 0.32], { tag: 'breast', k: 0.1, hair: [0, -0.5, -0.9] }),
        new Cone([0, 0.1, 0.22], [0, 0.26, 0.36], 0.21, 0.17, { tag: 'neck', k: 0.1, flow: -1 }),
        new Cone([0.1, -0.2, -0.02], [0.12, -0.36, -0.04], 0.085, 0.03, { tag: 'thigh', side: 1, k: 0.05 }),
        new Cone([-0.1, -0.2, -0.02], [-0.12, -0.36, -0.04], 0.085, 0.03, { tag: 'thigh', side: -1, k: 0.05 }),
      ],
    }), paint(k.colour, (v) => 0.035 + v.tag.breast * 0.02)),
    head: pelt('songbird-head', name, () => ({
      cell: 0.022,
      parts: [
        new Blob([0, 0.05, 0.04], [0.195, 0.185, 0.215], { tag: 'crown', k: 0.05, hair: [0, 0.1, -1] }),
        new Blob([0, -0.02, 0.05], [0.18, 0.15, 0.18], { tag: 'cheek', k: 0.06, hair: [0, -0.4, -1] }),
        new Cone([0, 0.0, 0.0], [0, -0.12, -0.1], 0.165, 0.18, { tag: 'nape', k: 0.06 }),
      ],
    }), paint(k.head, () => 0.03)),
    neck: [0.32, 0.4],
    eye: [0.175, 0.07, 0.135, 0.034],
    beak: { at: [0.03, 0.225], len: 0.16, r: 0.052 * (k.thick ?? 1), hook: 0.12, flat: 0.8, deep: k.thick ?? 1, color: k.beak, down: 0.42 },
    wing: { arm: 0.36, hand: 0.32, sec: 0.34, pri: 0.66, w: 0.12, n: [6, 8], out: 1.2, colors: k.wing, bone: k.wing.bone, thick: 0.045 },
    shoulder: [0.2, 0.16, 0.12],
    shut: { long: 0.72, high: 0.42, round: 0.285, at: [0.02, 0.12], tilt: 0 },
    rump: [0.03, -0.44],
    tail: { n: 7, len: 0.52, w: 0.1, spread: 0.2, short: 0.12, stops: k.tail, outer: k.edge },
    legs: { x: 0.026, high: 0.085, r: 0.0042, toe: 0.032, color: '#5b4a42' },
    height: 0.3,
    shadow: 0.13,
    rate: 26,
  });
}

// ------------------------------------------------------------------ gulls

const gullPaint = (long) => ({ palette: ['#f1f0ec', '#a9b0b8', '#dcdcd8'], dither: 0.2, fur: DOWN, droop: 0.05, long: () => long, colour: (v, set) => (set(1, (v.tag.back ?? 0) * ss(0.06, 0.13, v.y) * ss(-0.42, -0.3, v.z) * ss(0.34, 0.24, v.z)), set(2, ss(-0.1, -0.2, v.y) * 0.4)) });
function seagull() {
  return fowl({
    key: 'gull',
    size: 0.46,
    stand: 0.5,
    walks: true,
    lean: -0.08,
    level: 0.02,
    glide: 'soar',
    beat: 0.62,
    dip: 0.35,
    sweep: 0.1,
    body: pelt('gull', 'herring', () => ({
      cell: 0.028,
      parts: [
        new Cone([0, 0.03, -0.44], [0, 0.0, 0.1], 0.09, 0.2, { tag: 'back', k: 0.08, flow: -1 }),
        new Blob([0, -0.03, 0.1], [0.19, 0.2, 0.3], { tag: 'breast', k: 0.1, hair: [0, -0.3, -1] }),
        new Cone([0, 0.03, 0.26], [0, 0.18, 0.4], 0.15, 0.1, { tag: 'neck', k: 0.1, flow: -1 }),
      ],
    }), gullPaint(0.022)),
    head: pelt('gull-head', 'herring', () => ({
      cell: 0.018,
      parts: [
        new Blob([0, 0.05, 0.04], [0.088, 0.09, 0.12], { tag: 'crown', k: 0.04, hair: [0, 0, -1] }),
        new Cone([0, 0.03, 0.02], [0, -0.09, -0.06], 0.085, 0.105, { tag: 'nape', k: 0.05 }),
        new Blob([0, 0.03, 0.13], [0.045, 0.045, 0.06], { tag: 'crown', k: 0.04, hair: [0, 0, -1] }),
      ],
    }), gullPaint(0.014)),
    neck: [0.24, 0.42],
    eye: [0.074, 0.07, 0.085, 0.0165, '#d8c56a'],
    beak: { at: [0.028, 0.15], len: 0.16, r: 0.034, hook: 0.2, flat: 0.62, color: '#e2b53a', tip: '#c9492e', tipAt: 0.72 },
    wing: { arm: 0.5, hand: 0.46, sec: 0.3, pri: 0.66, w: 0.105, n: [11, 10], out: 1.32, colors: { sec: [[0, '#a4abb4'], [0.86, '#a9b0b8'], [0.92, '#f3f2ee']], pri: [[0, '#a4abb4'], [0.42, '#8a9099'], [0.5, '#1c1c20'], [0.94, '#1c1c20'], [1, '#efeeea']], cov: '#a9b0b8', small: '#b2b8c0' }, bone: '#b9bec5', thick: 0.034 },
    shoulder: [0.12, 0.1, 0.14],
    shut: { long: 0.68, high: 0.4, round: 0.2, at: [0.0, 0.12], tilt: 0.03 },
    rump: [0.05, -0.42],
    tail: { n: 9, len: 0.32, w: 0.1, spread: 0.34, short: 0.08, stops: '#f2f1ed' },
    legs: { x: 0.042, high: 0.13, r: 0.006, toe: 0.055, web: true, color: '#c98d7d', z: -0.02 },
    floats: -0.16,
    height: 0.44,
    shadow: 0.2,
    pick: 0.45,
    rate: 9,
  });
}

// ------------------------------------------------------------------- owls

const OWL = {
  eagle: { palette: ['#8a6a44', '#c9a878', '#3b2a1c', '#d9c4a0'], tufts: true, eye: '#d97a1e', wing: ['#5a4430', '#a5855c', '#6e5439'] },
  tawny: { palette: ['#7c5a3c', '#cbb494', '#3e2b1e', '#b59b78'], eye: '#1a100b', wing: ['#4f3826', '#a08361', '#694c34'] },
  barn: { palette: ['#c39a5e', '#f3ede1', '#7d756b', '#f6f1e6'], eye: '#140d0a', wing: ['#a9874f', '#dcc290', '#bb9458'] },
  snowy: { palette: ['#eeece7', '#fbfaf7', '#59524c', '#faf8f4'], eye: '#dfb52c', wing: ['#e6e3dc', '#fbfaf6', '#eeece6'] },
};
const OWLS = Object.keys(OWL);
// (Where it never stops snowing, only one of them is at home.)
function owl(id, theme) {
  const name = theme === 'realsnow' ? 'snowy' : OWLS[id % OWLS.length];
  const k = OWL[name];
  const bars = [[0, k.wing[0]], [0.18, k.wing[1]], [0.3, k.wing[0]], [0.48, k.wing[1]], [0.6, k.wing[0]], [0.78, k.wing[1]], [0.9, k.wing[0]], [1, k.wing[1]]];
  const barsOf = [[0, k.wing[2]], [0.55, k.wing[2]], [0.75, k.wing[1]], [1, k.wing[0]]];
  const paint = (colour, long) => ({ palette: k.palette, dither: 0.4, fur: { ...DOWN, cell: 0.012 }, droop: 0.4, long, colour });
  const face = (v) => Math.hypot(Math.abs(v.x) - 0.12, v.y - 0.06);
  return fowl({
    key: `owl-${name}`,
    size: 0.36,
    stand: 0.52,
    lean: 0,
    level: 0.95,
    stretch: -0.5,
    glide: 'soft',
    beat: 0.7,
    dip: 0.2,
    look: 1.4,
    sweep: 0.04,
    body: pelt('owl', name, () => ({
      cell: 0.032,
      parts: [
        new Cone([0, -0.34, -0.08], [0, 0.12, 0.0], 0.14, 0.29, { tag: 'back', k: 0.1, flow: -1, hair: [0, -1, -0.1] }),
        new Blob([0, -0.02, 0.06], [0.275, 0.36, 0.23], { tag: 'breast', k: 0.1, hair: [0, -1, 0.1] }),
        new Cone([0.11, -0.3, 0.05], [0.115, -0.47, 0.07], 0.085, 0.06, { tag: 'thigh', side: 1, k: 0.06, hair: [0, -1, 0] }),
        new Cone([-0.11, -0.3, 0.05], [-0.115, -0.47, 0.07], 0.085, 0.06, { tag: 'thigh', side: -1, k: 0.06, hair: [0, -1, 0] }),
      ],
    }), paint((v, set) => (set(1, ss(-0.02, 0.12, v.z)), set(2, ss(0.62, 0.75, v.noise(17)) * (name === 'barn' ? 0.25 : 0.8) * (name === 'snowy' ? 0.7 : 1))), () => 0.045)),
    head: pelt(k.tufts ? 'owl-head-tufts' : 'owl-head', name, () => ({
      cell: 0.028,
      grid: { zNear: [[0.1, 0.3, 0.02]] },
      parts: [
        new Blob([0, 0.07, 0.0], [0.27, 0.235, 0.225], { tag: 'crown', k: 0.05, hair: [0, -0.5, -0.7] }),
        new Blob([0, -0.08, 0.0], [0.25, 0.16, 0.2], { tag: 'nape', k: 0.08, hair: [0, -1, 0] }),
        ...(k.tufts ? [-1, 1].map((side) => new Cone([side * 0.15, 0.24, 0.05], [side * 0.22, 0.4, 0.0], 0.05, 0.012, { tag: 'tuft', side, k: 0.05 })) : []),
        ...[-1, 1].map((side) => new Blob([side * 0.12, 0.065, 0.29], [0.125, 0.14, 0.1], { cut: true, k: 0.05 })),
      ],
    }), paint((v, set) => {
      const f = face(v);
      set(2, ss(0.6, 0.75, v.noise(21)) * 0.6);
      if (v.z > 0.05) {
        set(1, ss(0.17, 0.15, f));
        set(2, ss(0.02, 0.0, Math.abs(f - 0.165)) * (name === 'snowy' ? 0 : 0.9) + ss(0.075, 0.055, f) * 0.8);
        set(3, ss(0.05, 0.02, Math.abs(v.x)) * ss(0.2, 0.1, Math.abs(v.y)));
      }
      set(2, v.tag.tuft ?? 0);
    }, (v) => (v.z > 0.05 ? 0.012 + ss(0.1, 0.2, face(v)) * 0.03 : 0.045))),
    neck: [0.42, 0.03],
    eye: [0.115, 0.07, 0.187, 0.052, k.eye],
    eyeOut: 0.22,
    beak: { at: [0.02, 0.225], len: 0.12, r: 0.032, hook: 0.7, flat: 0.8, color: name === 'barn' ? '#d9c6ae' : '#3a322c', down: 0.95 },
    wing: { arm: 0.62, hand: 0.42, sec: 0.52, pri: 0.7, w: 0.17, n: [9, 9], out: 1.2, colors: { sec: bars, pri: bars, cov: barsOf, small: barsOf }, bone: k.palette[0], thick: 0.05 },
    shoulder: [0.2, 0.18, 0.02],
    shut: { long: 0.86, high: 0.62, round: 0.3, at: [0.1, 0.0], tilt: -1.18, tipUp: 0.0 },
    rump: [-0.34, -0.1],
    tailUp: -1.0,
    tail: { n: 7, len: 0.34, w: 0.13, spread: 0.24, short: 0.1, stops: bars },
    legs: { x: 0.045, high: 0.03, r: 0.012, toe: 0.045, color: k.palette[1], z: 0.02 },
    height: 0.46,
    shadow: 0.2,
    pick: 0.42,
    rate: 10,
  });
}

// ------------------------------------------------------------------ ducks

const DUCK = {
  drake: { palette: ['#a9a59d', '#5b3425', '#16211d', '#efece4'], head: ['#1c4a36', '#2f7a55', '#efece4', '#123226'], wing: { sec: [[0, '#7d7468'], [0.45, '#7d7468'], [0.5, '#2c4a94'], [0.85, '#33519c'], [0.88, '#141318'], [0.95, '#efece4']], pri: '#5f564c', cov: '#8b8377', small: '#958d81' }, bill: '#c2b23c', tail: '#dcd8cf' },
  hen: { palette: ['#8a6a48', '#b79a72', '#3f2d1f', '#cdb48e'], head: ['#957553', '#6d5138', '#c2a681', '#4a3524'], wing: { sec: [[0, '#6b533b'], [0.45, '#6b533b'], [0.5, '#2c4a94'], [0.85, '#33519c'], [0.88, '#141318'], [0.95, '#e6dfd0']], pri: '#5a4531', cov: [[0, '#5b432e'], [0.7, '#6f543a'], [0.9, '#bfa27a']], small: [[0, '#5b432e'], [0.65, '#6f543a'], [0.85, '#c2a681']] }, bill: '#a8743c', tail: '#a58a66' },
};
function duck(id) {
  const name = id % 2 ? 'hen' : 'drake';
  const k = DUCK[name];
  const paint = (palette, colour, long) => ({ palette, dither: name === 'hen' ? 0.8 : 0.3, fur: { ...DOWN, sheen: 0.5, rough: 0.7 }, droop: 0.05, long: () => long, colour });
  return fowl({
    key: name,
    size: 0.42,
    stand: 0.44,
    walks: true,
    lean: -0.05,
    beat: 0.7,
    glide: 'soar',
    dip: 0.3,
    body: pelt('duck', name, () => ({
      cell: 0.03,
      parts: [
        new Cone([0, 0.06, -0.46], [0, -0.01, -0.08], 0.09, 0.235, { tag: 'back', k: 0.1, flow: -1 }),
        new Cone([0, -0.01, -0.08], [0, 0.0, 0.2], 0.235, 0.215, { tag: 'back', k: 0.1, flow: -1 }),
        new Blob([0, 0.0, 0.26], [0.2, 0.21, 0.2], { tag: 'breast', k: 0.1, hair: [0, -0.5, -0.9] }),
        new Cone([0, 0.08, 0.32], [0, 0.32, 0.4], 0.14, 0.085, { tag: 'neck', k: 0.08, flow: -1 }),
      ],
    }), paint(k.palette, name === 'drake' ? (v, set) => (set(3, ss(0.0, -0.12, v.y) * 0.4), set(1, ss(0.14, 0.24, v.z)), set(2, ss(-0.3, -0.36, v.z)), set(3, v.tag.neck * ss(0.21, 0.24, v.y) * ss(0.3, 0.27, v.y))) : (v, set) => (set(2, ss(0.5, 0.72, v.noise(24)) * 0.85), set(1, ss(0.62, 0.8, v.noise(24, 5)) + ss(0.0, -0.15, v.y) * 0.5)), 0.02)),
    head: pelt('duck-head', name, () => ({
      cell: 0.02,
      parts: [
        new Blob([0, 0.07, 0.045], [0.093, 0.1, 0.125], { tag: 'crown', k: 0.04, hair: [0, 0, -1] }),
        new Cone([0, 0.03, 0.02], [0, -0.16, -0.04], 0.085, 0.09, { tag: 'nape', k: 0.05 }),
        new Blob([0, 0.045, 0.13], [0.05, 0.05, 0.06], { tag: 'crown', k: 0.05, hair: [0, 0, -1] }),
      ],
    }), { ...paint(k.head, name === 'drake' ? (v, set) => (set(1, ss(0.02, 0.16, v.y) * 0.7), set(3, ss(0.55, 0.7, v.noise(12)) * 0.5), set(2, ss(-0.13, -0.15, v.y))) : (v, set) => (set(2, ss(0.03, -0.04, v.y) * 0.7 + 0.2), set(3, ss(0.12, 0.15, v.y) + ss(0.022, 0.012, Math.abs(v.y - 0.085)) * 0.8)), 0.014), fur: { ...DOWN, rough: name === 'drake' ? 0.34 : 0.8, fine: 0.3 } }),
    neck: [0.4, 0.4],
    eye: [0.08, 0.09, 0.08, 0.0175],
    beak: { at: [0.045, 0.16], len: 0.19, r: 0.042, hook: 0.06, flat: 1.15, deep: 0.62, color: k.bill, down: 0.12 },
    wing: { arm: 0.42, hand: 0.36, sec: 0.32, pri: 0.52, w: 0.12, n: [9, 9], out: 1.25, colors: k.wing, bone: k.palette[0], thick: 0.04 },
    shoulder: [0.16, 0.12, 0.16],
    shut: { long: 0.62, high: 0.44, round: 0.245, at: [0.0, 0.12], tilt: 0.1 },
    rump: [0.08, -0.46],
    tailUp: 0.3,
    tail: { n: 8, len: 0.2, w: 0.09, spread: 0.3, short: 0.15, stops: k.tail },
    legs: { x: 0.055, high: 0.09, r: 0.0085, toe: 0.06, web: true, color: '#d0702c', z: -0.02 },
    floats: -0.115,
    height: 0.42,
    shadow: 0.22,
    pick: 0.38,
    rate: 13,
  });
}

// ----------------------------------------------------------------- chicks

function chick() {
  const paint = (long) => ({ palette: ['#e2c060', '#f0d98c', '#c79c42'], dither: 0.6, fur: { cell: 0.012, stretch: 4.2, locks: 0.3, rough: 0.9, fine: 0.7 }, droop: 0.2, swirl: 1.4, lie: 0.7, long: () => long, colour: (v, set) => (set(2, ss(0.1, 0.3, v.y) * ss(0.1, -0.2, v.z) * 0.6), set(1, ss(0.0, -0.2, v.y) * 0.7)) });
  return fowl({
    key: 'chick',
    size: 0.15,
    stand: 0.62,
    walks: true,
    look: 0.9,
    dip: 0.6,
    body: pelt('chick', 'yellow', () => ({ cell: 0.05, parts: [new Blob([0, 0, 0], [0.31, 0.32, 0.38], { tag: 'back', k: 0.1, hair: [0, -0.4, -0.8] }), new Cone([0, 0.12, 0.12], [0, 0.32, 0.24], 0.22, 0.17, { tag: 'neck', k: 0.12, flow: -1 }), ...[-1, 1].map((side) => new Blob([side * 0.29, 0.05, -0.02], [0.05, 0.13, 0.2], { tag: 'wing', side, k: 0.03, hair: [0, -0.2, -1] }))] }), paint(0.11)),
    head: pelt('chick-head', 'yellow', () => ({ cell: 0.04, parts: [new Blob([0, 0.05, 0.03], [0.215, 0.2, 0.22], { tag: 'crown', k: 0.05, hair: [0, 0.2, -1] })] }), paint(0.07)),
    neck: [0.36, 0.28],
    eye: [0.19, 0.08, 0.15, 0.036],
    beak: { at: [0.02, 0.22], len: 0.14, r: 0.055, hook: 0.1, flat: 0.8, color: '#dca566', down: 0.2 },
    rump: [0.06, -0.36],
    legs: { x: 0.022, high: 0.05, r: 0.0048, toe: 0.028, color: '#d59a52' },
    height: 0.2,
    shadow: 0.1,
    rate: 20,
  });
}

// --------------------------------------------------------------- penguins

function penguin() {
  const fur = { cell: 0.0095, stretch: 3, locks: 0.08, rough: 0.6, fine: 0.35 };
  const palette = ['#23262e', '#f0eee8', '#d99a2e', '#33373f'];
  const scale = 0.62;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pivot = new THREE.Group();
  pivot.scale.setScalar(scale);
  body.add(pivot);
  const front = (v) => Math.atan2(Math.abs(v.x), v.z);
  pivot.add(worn(pelt('penguin', 'king', () => ({
    cell: 0.032,
    parts: [
      new Cone([0, 0.18, -0.03], [0, 0.5, 0.0], 0.17, 0.225, { tag: 'body', k: 0.1, hair: [0, -1, 0] }),
      new Cone([0, 0.5, 0.0], [0, 0.88, 0.02], 0.225, 0.115, { tag: 'body', k: 0.1, hair: [0, -1, 0] }),
      new Blob([0, 0.4, 0.06], [0.2, 0.28, 0.18], { tag: 'body', k: 0.08, hair: [0, -1, 0] }),
      new Cone([0, 0.14, -0.14], [0, 0.03, -0.24], 0.08, 0.02, { tag: 'tail', k: 0.06 }),
    ],
  }), { palette, dither: 0.12, fur, droop: 0.4, long: () => 0.016, colour: (v, set) => (set(3, ss(0.55, 0.7, v.noise(20)) * 0.5), set(1, ss(1.25, 1.1, front(v)) * (1 - v.tag.tail)), set(2, ss(0.68, 0.84, v.y) * ss(1.2, 1.0, front(v)) * 0.95)) }), scale));
  const head = at(new THREE.Group(), 0, 0.93, 0.02);
  pivot.add(head);
  head.add(worn(pelt('penguin-head', 'king', () => ({
    cell: 0.022,
    parts: [new Blob([0, 0.06, 0.02], [0.105, 0.1, 0.13], { tag: 'head', k: 0.04, hair: [0, -0.2, -1] }), new Cone([0, 0.03, 0.0], [0, -0.1, 0.0], 0.1, 0.12, { tag: 'head', k: 0.05, hair: [0, -1, 0] })],
  }), { palette, dither: 0.12, fur, droop: 0.3, long: () => 0.012, colour: (v, set) => set(2, ss(0.075, 0.05, Math.hypot((v.y - 0.0) * 0.72, v.z + 0.025)) * ss(0.05, 0.08, Math.abs(v.x))) }), scale * 0.4));
  const b = beak('penguin', { len: 0.2, r: 0.026, hook: 0.22, flat: 0.8, color: '#26242a' });
  b.position.set(0, 0.06, 0.12);
  head.add(b);
  const eyes = new THREE.Group();
  eyes.position.y = 0.08;
  for (const side of [-1, 1]) eyes.add(mesh(sphere(1, 12, 10), bead(), side * 0.086, 0, 0.075, 0.014, 0.016, 0.016));
  head.add(eyes);
  const flippers = [-1, 1].map((side) => {
    const f = at(new THREE.Group(), side * 0.19, 0.68, 0.0);
    f.userData = { side, wing: side };
    f.add(worn(pelt(`penguin-flipper${side}`, 'king', () => ({ cell: 0.02, mirrored: false, parts: [new Cone([side * 0.01, 0, 0], [side * 0.05, -0.36, -0.02], 0.055, 0.03, { flat: 0.32, tag: 'fin', k: 0.02 })] }), { palette, dither: 0.1, fur, droop: 0.2, long: () => 0.008, colour: (v, set) => set(1, ss(0.0, -0.3, v.nx * side) * 0.9) }), scale * 0.4));
    pivot.add(f);
    return f;
  });
  const feet = [-1, 1].map((side) => {
    const f = at(new THREE.Group(), side * 0.055, 0.03, 0.02);
    f.userData = { side };
    f.add(mesh(geo('penguin-foot', () => solid.join([solid.ball([0, -0.008, 0.03], [0.038, 0.018, 0.06]), ...[-0.35, 0, 0.35].map((a) => tube((t) => [Math.sin(a) * (0.03 + 0.055 * t), -0.008, 0.05 + Math.cos(a) * 0.055 * t], 0.014, 0.008, 4, 7))])), solid.skin('#2e2a2c', 0.7)));
    body.add(f);
    return f;
  });
  return { group: g, body, pivot, head, eyes, flippers, feet, height: 0.72, shadow: 0.2, pick: 0.42, center: 0.36, seen: 70 };
}

// -------------------------------------------------------------- flamingos

function flamingo() {
  const pink = ['#e79a92', '#f3bcb2', '#d8685f', '#f6d3c9'];
  const paint = (long, colour) => ({ palette: pink, dither: 0.4, fur: DOWN, droop: 0.1, long: () => long, colour });
  const scale = 0.62;
  const g = new THREE.Group();
  const body = at(new THREE.Group(), 0, 0, 0);
  g.add(body);
  const pivot = at(new THREE.Group(), 0, 0.78, 0);
  pivot.scale.setScalar(scale);
  body.add(pivot);
  pivot.add(worn(pelt('flamingo', 'pink', () => ({
    cell: 0.032,
    parts: [
      new Cone([0, 0.04, -0.34], [0, 0.0, 0.05], 0.07, 0.19, { tag: 'back', k: 0.1, flow: -1 }),
      new Blob([0, 0.0, 0.08], [0.185, 0.19, 0.24], { tag: 'breast', k: 0.1, hair: [0, -0.4, -1] }),
      ...[-1, 1].map((side) => new Cone([side * 0.09, -0.12, 0.0], [side * 0.075, -0.32, 0.0], 0.075, 0.03, { tag: 'thigh', side, k: 0.05 })),
    ],
  }), paint(0.03, (v, set) => (set(1, ss(0.0, 0.2, v.z) * 0.6 + ss(0.0, -0.15, v.y) * 0.4), set(3, ss(0.6, 0.75, v.noise(12)) * 0.5)))), scale));
  const wingOf = { long: 0.6, high: 0.46, round: 0.2, w: 0.13, colors: { sec: [[0, '#e08a80'], [1, '#ec9f95']], pri: '#26211f', cov: [[0, '#d8685f'], [1, '#e98c80']], small: [[0, '#e2867b'], [1, '#f2b2a6']] } };
  for (const side of [-1, 1]) {
    const f = mesh(geo(`flamingo-wing${side}`, () => shutWing(side, wingOf)), plumeMaterial(), 0, 0.02, 0.08);
    f.rotation.x = 0.1;
    pivot.add(f);
  }
  pivot.add(at(mesh(geo('flamingo-tail', () => tailFeathers({ n: 7, len: 0.2, w: 0.08, spread: 0.3, short: 0.1, stops: '#ec9f95' })), plumeMaterial()), 0, 0.05, -0.34));
  // Its neck, an S from its breast to its head.
  const neck = at(new THREE.Group(), 0, 0.02, 0.24);
  pivot.add(neck);
  const s = [[0, 0, 0], [0, 0.02, 0.14], [0, 0.16, 0.2], [0, 0.3, 0.14], [0, 0.44, 0.06], [0, 0.6, 0.06], [0, 0.72, 0.13], [0, 0.76, 0.2]];
  neck.add(worn(pelt('flamingo-neck', 'pink', () => ({
    cell: 0.024,
    parts: [
      ...s.slice(0, -1).map((p, i) => new Cone(p, s[i + 1], 0.07 - i * 0.0052, 0.0648 - i * 0.0052, { tag: 'neck', k: 0.03, flow: -1 })),
      new Blob([0, 0.755, 0.235], [0.045, 0.05, 0.07], { tag: 'head', k: 0.03, hair: [0, 0, -1] }),
    ],
  }), paint(0.012, (v, set) => (set(1, ss(0.2, 0.6, v.y) * 0.7), set(3, v.tag.head * 0.4)))), scale));
  const head = at(new THREE.Group(), 0, 0.75, 0.29);
  neck.add(head);
  const b = beak('flamingo', { len: 0.2, r: 0.034, hook: 0.85, flat: 0.8, deep: 1.15, color: '#ead0c0', tip: '#1d1918', tipAt: 0.6 });
  b.rotation.x = 0.55;
  head.add(b);
  const eyes = new THREE.Group();
  eyes.position.y = 0.02;
  for (const side of [-1, 1]) {
    const e = solid.eye('#d9b23a', 0.012);
    e.position.set(side * 0.042, 0, -0.045);
    e.rotation.y = side * 1.3;
    eyes.add(e);
  }
  head.add(eyes);
  const legs = [-1, 1].map((side) => {
    const l = at(new THREE.Group(), side * 0.05, 0.62, 0);
    l.add(at(mesh(geo('flamingo-leg', () => solid.join([
      tube((t) => [0, 0.62 - t * 0.3, 0], 0.011, 0.01, 6, 8),
      solid.ball([0, 0.31, 0], [0.017, 0.022, 0.018]),
      tube((t) => [0, 0.31 - t * 0.3, 0], 0.0095, 0.0085, 6, 8),
      ...[-0.5, 0, 0.5].map((a) => tube((t) => [Math.sin(a) * 0.08 * t, 0.009, Math.cos(a) * 0.08 * t], 0.0085, 0.005, 5, 6)),
    ])), solid.skin('#dd8d86', 0.6)), 0, -0.62, 0));
    body.add(l);
    return l;
  });
  return { group: g, body, head, neck, eyes, legs, height: 1.35, shadow: 0.2, pick: 0.5, center: 0.8, seen: 80 };
}

// ------------------------------------------------------------------ eagles

// A sea eagle, dark brown with white shoulders, legs and tail and a great
// yellow beak: nobody's to tame (monsters.js), so not one of the FOWL.
const eaglePaint = (long, colour) => ({ palette: ['#33241b', '#f0ece2', '#4d382a', '#1f1612'], dither: 0.5, fur: { ...DOWN, locks: 0.3 }, droop: 0.05, long: () => long, colour });
export function eagle() {
  return fowl({
    key: 'eagle',
    size: 0.74,
    stand: 0.52,
    lean: -0.5,
    level: 0.03,
    glide: 'soar',
    beat: 0.72,
    sweep: 0.06,
    body: pelt('eagle', 'sea', () => ({
      cell: 0.028,
      parts: [
        new Cone([0, 0.03, -0.42], [0, 0.0, 0.12], 0.1, 0.205, { tag: 'back', k: 0.08, flow: -1 }),
        new Blob([0, -0.03, 0.12], [0.2, 0.205, 0.29], { tag: 'breast', k: 0.1, hair: [0, -0.3, -1] }),
        new Cone([0, 0.03, 0.28], [0, 0.1, 0.46], 0.16, 0.112, { tag: 'neck', k: 0.1, flow: -1 }),
        new Cone([0.095, -0.13, -0.08], [0.1, -0.3, -0.12], 0.085, 0.045, { tag: 'thigh', k: 0.05, hair: [0, -1, -0.2] }),
        new Cone([-0.095, -0.13, -0.08], [-0.1, -0.3, -0.12], 0.085, 0.045, { tag: 'thigh', k: 0.05, hair: [0, -1, -0.2] }),
      ],
    }), eaglePaint(0.026, (v, set) => (set(2, 0.6 * ss(0.5, 0.75, v.noise(14))), set(1, (v.tag.thigh ?? 0) * ss(-0.12, -0.18, v.y) + ss(-0.26, -0.34, v.z)), set(3, 0.4 * ss(0.05, -0.1, v.y) * ss(-0.1, 0.1, v.z))))),
    head: pelt('eagle-head', 'sea', () => ({
      cell: 0.017,
      parts: [
        new Blob([0, 0.045, 0.05], [0.09, 0.088, 0.125], { tag: 'crown', k: 0.04, hair: [0, 0, -1] }),
        new Cone([0, 0.03, 0.02], [0, -0.07, -0.07], 0.09, 0.115, { tag: 'nape', k: 0.05 }),
        new Blob([0, 0.085, 0.1], [0.072, 0.025, 0.06], { tag: 'brow', k: 0.02, hair: [0, 0, -1] }),
      ],
    }), eaglePaint(0.02, (v, set) => (set(2, 0.7 * ss(0.4, 0.7, v.noise(30))), set(1, ss(0.08, 0.13, v.z) * ss(0.06, 0.1, v.y))))),
    neck: [0.12, 0.47],
    eye: [0.072, 0.068, 0.115, 0.017, '#e0b84a'],
    beak: { at: [0.034, 0.145], len: 0.125, r: 0.056, hook: 0.42, flat: 0.62, deep: 1.05, color: '#e3a72c', down: 0.12 },
    wing: { arm: 0.5, hand: 0.42, sec: 0.42, pri: 0.62, w: 0.145, n: [12, 9], out: 1.3, colors: { sec: [[0, '#2a1d16'], [0.9, '#3d2c21'], [1, '#5a4432']], pri: [[0, '#2a1d16'], [0.6, '#1c1310'], [1, '#17100d']], cov: [[0, '#3a291f'], [0.8, '#4a3629'], [1, '#5e4836']], small: '#efeae0', bone: '#efeae0' }, bone: '#efeae0', thick: 0.044 },
    shoulder: [0.13, 0.1, 0.18],
    shut: { long: 0.68, high: 0.42, round: 0.22, at: [0.0, 0.14], tilt: 0.03 },
    rump: [0.05, -0.42],
    tail: { n: 9, len: 0.4, w: 0.12, spread: 0.5, short: 0.06, stops: '#f3efe6' },
    legs: { x: 0.075, high: 0.1, r: 0.0145, toe: 0.085, color: '#dca12f', z: -0.06, split: true },
    height: 0.75,
    shadow: 0.3,
    pick: 0.6,
    rate: 7.5,
  });
}

export const FOWL = { bird, seagull, owl, duck, chick, penguin, flamingo };
