// The great beasts of the Lost Kingdom (the eighth episode of Adventure
// Isle: isle-story.js), each guarding a Heartstone for Gloomwing: made as
// the Wild Isle's animals are (real-animals.js RealAnimal: one sculpted skin
// over the dog's bones, dog-model.js), each a breed of its own — Shadowpaw, a
// jaguar as black as night with eyes like embers; Embermane, a lion whose
// mane burns; Frostantler, a white stag with antlers of ice; and Gloomwing
// himself, a dragon of the dark, with horns, a spiny back and great wings
// — and Coralclaw, a crab (CrabRig) so old that coral grows on her shell.
import * as THREE from '../../vendor/three.module.js';
import { chestPatch, crest, defineBreed, earsOf, legsBelow, saddle, SHORT, SLEEK, snout, tailTip, under } from './dog-breeds.js';
import { smooth as ss } from './dog-sculpt.js';

// ---------------------------------------------------------------- breeds

// A big cat: long and low, a short round head, small round ears, big paws,
// a long tail.
const cat = (over = {}) => ({
  size: 0.85,
  len: 1.34,
  elbow: 0.5,
  croup: 0.97,
  chestW: 0.135,
  waistW: 0.115,
  hipW: 0.125,
  tuck: 0.74,
  rump: 0.85,
  bone: 1.3,
  paw: 1.55,
  angle: 1.05,
  neck: { len: 0.27, r0: 0.145, r1: 0.115, up: 0.42 },
  head: { len: 0.4, muzzle: 0.3, skullW: 0.14, skullH: 0.11, stop: 0.34, muzzleW: 0.066, muzzleH: 0.058, taper: 0.9, flews: 0.07, noseW: 0.03, cheek: 0.86, eyeX: 0.066, eyeY: 0.03, eyeR: 0.02, eyeOut: 0.44, eyeHigh: 0.56, pitch: 0.1 },
  ear: { type: 'prick', len: 0.07, wide: 0.072, x: 0.78, y: 0.86, z: 0.3, lean: 0.35, back: 0.05, point: 0.95, turn: 0.4, cup: 3.2 },
  tail: { type: 'saber', len: 0.95, r: 0.045, tipR: 0.034 },
  fur: { ...SLEEK },
  ...over,
});

defineBreed(
  'wild-jaguar',
  cat({
    coats: {
      // Black, with its rosettes only just showing, like a shadow.
      black: {
        palette: ['#1a191e', '#2f2a35', '#08070a'],
        eye: '#ffb02a',
        nose: '#0e0c0f',
        dither: 0.6,
        paint(v, set) {
          set(1, under(v, -0.2, -0.7) * 0.35 + snout(v, 0.2, 0.6) * 0.2);
          set(2, ss(0.62, 0.7, v.noise(26)) * (v.tag.torso + v.tag.thigh + v.tag.shoulder + v.tag.neck) * 0.8 + tailTip(v, 0.85));
        },
      },
    },
  }),
);

defineBreed(
  'wild-lion',
  cat({
    size: 0.9,
    len: 1.26,
    elbow: 0.53,
    chestW: 0.15,
    tuck: 0.78,
    head: { len: 0.44, muzzle: 0.36, skullW: 0.15, skullH: 0.12, stop: 0.3, muzzleW: 0.074, muzzleH: 0.066, taper: 0.88, flews: 0.08, noseW: 0.036, cheek: 0.85, eyeX: 0.07, eyeY: 0.032, eyeR: 0.019, eyeOut: 0.44, eyeHigh: 0.55, pitch: 0.16 },
    tail: { type: 'saber', len: 0.82, r: 0.038, tipR: 0.05 },
    coats: {
      // Tawny gold, paler beneath, the tuft of its tail glowing like an ember.
      ember: {
        palette: ['#b77a35', '#e2c08a', '#5a2a12'],
        eye: '#ffcf4a',
        nose: '#4a2a20',
        dither: 0.7,
        paint(v, set) {
          set(1, under(v, -0.15, -0.65) * 0.8 + snout(v, 0.2, 0.7) * 0.5 + chestPatch(v) * 0.4);
          set(2, tailTip(v, 0.82) + crest(v, -0.1) * 0.5 + earsOf(v) * 0.6);
        },
      },
    },
  }),
);

defineBreed('wild-stag', {
  size: 1.1,
  len: 1.12,
  elbow: 0.66,
  croup: 1.0,
  chestW: 0.13,
  waistW: 0.115,
  hipW: 0.12,
  tuck: 0.72,
  rump: 0.85,
  bone: 0.85,
  paw: 0.5,
  angle: 1.1,
  neck: { len: 0.46, r0: 0.12, r1: 0.085, up: 1.0 },
  head: { len: 0.5, muzzle: 0.52, skullW: 0.1, skullH: 0.095, stop: 0.12, muzzleW: 0.05, muzzleH: 0.056, taper: 0.72, flews: 0.04, noseW: 0.03, cheek: 0.72, eyeX: 0.08, eyeY: 0.03, eyeR: 0.021, eyeOut: 0.7, eyeHigh: 0.48, pitch: 0.55 },
  ear: { type: 'prick', len: 0.16, wide: 0.07, x: 0.85, y: 0.62, z: 0.28, lean: 1.0, back: 0.05, point: 0.4, turn: 0.4 },
  tail: { type: 'saber', len: 0.16, r: 0.04, tipR: 0.03 },
  fur: { ...SHORT, neck: 0.05, throat: 0.07, chest: 0.04, lie: 1.4 },
  coats: {
    // As white as the snow, frosted blue on its back.
    white: {
      palette: ['#e8eef4', '#ffffff', '#8aa6bf'],
      eye: '#3a5a7a',
      nose: '#4a5866',
      dither: 0.6,
      paint(v, set) {
        set(2, saddle(v, 0.15) * 0.35 + legsBelow(v, 0.12, 0.05) * 0.5 + snout(v, 0.7, 1.0) * 0.4);
        set(1, under(v) * 0.6 + v.tag.throat * 0.5);
      },
    },
  },
});

defineBreed('wild-drake', {
  size: 1.0,
  len: 1.45,
  elbow: 0.48,
  croup: 0.95,
  chestW: 0.16,
  waistW: 0.13,
  hipW: 0.14,
  tuck: 0.8,
  rump: 0.85,
  bone: 1.35,
  paw: 1.4,
  angle: 0.95,
  neck: { len: 0.5, r0: 0.13, r1: 0.09, up: 0.7 },
  head: { len: 0.56, muzzle: 0.58, skullW: 0.11, skullH: 0.09, stop: 0.16, muzzleW: 0.055, muzzleH: 0.05, taper: 0.7, flews: 0.03, noseW: 0.03, cheek: 0.7, eyeX: 0.07, eyeY: 0.028, eyeR: 0.018, eyeOut: 0.56, eyeHigh: 0.55, pitch: 0.2 },
  ear: { type: 'prick', len: 0.1, wide: 0.05, x: 0.75, y: 0.8, z: 0.2, lean: 0.9, back: 0.3, point: 0.2, turn: 0.2 },
  tail: { type: 'saber', len: 1.25, r: 0.07, tipR: 0.015 },
  fur: { ...SLEEK, body: 0.004, neck: 0.004, tail: 0.003, lie: 2.4 },
  coats: {
    // Scales as dark as a storm cloud, a purple glow in the cracks between them.
    gloom: {
      palette: ['#2a2733', '#4b3e66', '#0d0b12'],
      eye: '#c49bff',
      nose: '#1a1520',
      dither: 0.4,
      paint(v, set) {
        set(1, ss(0.55, 0.75, v.noise(55)) * 0.55 + under(v, -0.1, -0.6) * 0.5);
        set(2, crest(v, -0.2) + saddle(v, 0.25) * 0.6 + legsBelow(v, 0.15, 0.05) * 0.6);
      },
    },
  },
});

// Each beast by the kind of monster it is (as real-animals.js ANIMALS has
// them): its breed and coat, its size, its parts and its boss's bubble.
export const KINGDOM_ANIMALS = {
  shadowpaw: { breed: 'wild-jaguar', coat: () => 'black', size: 1.6, extra: 'shadowpaw', boss: { bubble: 2.5, y: 1.1, reach: 6 } },
  coralclaw: { crab: 1.4, giant: true, palette: 'coral', extra: 'coralclaw', boss: { bubble: 2.4, y: 1.0, reach: 6 } },
  embermane: { breed: 'wild-lion', coat: () => 'ember', size: 1.7, extra: 'embermane', boss: { bubble: 2.7, y: 1.3, reach: 7 } },
  frostantler: { breed: 'wild-stag', coat: () => 'white', size: 1.6, extra: 'frostantler', boss: { bubble: 2.9, y: 1.6, reach: 6.5 } },
  gloomwing: { breed: 'wild-drake', coat: () => 'gloom', size: 2.1, extra: 'gloomwing', boss: { bubble: 3.2, y: 1.6, reach: 8 } },
};

// The crab's colours: coral red and orange, pale beneath.
export const CRAB_PALETTES = {
  coral: { top: 0xb8402e, mid: 0xf07a4a, leg: 0xd8643a, claw: 0xc84a32 },
};

// ---------------------------------------------------------------- parts

let mats = null;
function materials() {
  mats ??= {
    ember: new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff6a1a, emissiveIntensity: 2.2, roughness: 0.8 }),
    mane: new THREE.MeshStandardMaterial({ color: 0x8a3a12, emissive: 0xff8a2a, emissiveIntensity: 0.9, roughness: 0.9 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x5ac8ff, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92 }),
    horn: new THREE.MeshStandardMaterial({ color: 0x2a2430, roughness: 0.5 }),
    wing: new THREE.MeshStandardMaterial({ color: 0x3a2f4a, roughness: 0.75, side: THREE.DoubleSide }),
    bone: new THREE.MeshStandardMaterial({ color: 0x241f2c, roughness: 0.6 }),
    glowPurple: new THREE.MeshBasicMaterial({ color: 0xd6a8ff }),
    glowAmber: new THREE.MeshBasicMaterial({ color: 0xffb02a }),
    coral: new THREE.MeshStandardMaterial({ color: 0xff8a7a, roughness: 0.7 }),
    coralB: new THREE.MeshStandardMaterial({ color: 0xffd2a0, roughness: 0.7 }),
    barnacle: new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }),
  };
  return mats;
}

// A tube along fn(t) (t 0 to 1), r0 to r1 thick.
function tube(fn, r0, r1, steps = 16, sides = 8) {
  class C extends THREE.Curve {
    getPoint(t, out = new THREE.Vector3()) {
      return out.set(...fn(t));
    }
  }
  const g = new THREE.TubeGeometry(new C(), steps, 1, sides, false);
  const p = g.getAttribute('position');
  const ring = sides + 1;
  for (let i = 0; i <= steps; i++) {
    const c = new THREE.Vector3(...fn(i / steps));
    const r = r0 + (r1 - r0) * (i / steps);
    for (let s = 0; s < ring; s++) {
      const k = i * ring + s;
      const v = new THREE.Vector3(p.getX(k), p.getY(k), p.getZ(k)).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

// A wing: bones fanning out from the shoulder, the skin between them.
function wing(side) {
  const g = new THREE.Group();
  const m = materials();
  const geos = [];
  const tips = [
    [side * 1.0, 0.55, -0.2],
    [side * 1.25, 0.15, -0.45],
    [side * 1.05, -0.2, -0.7],
    [side * 0.6, -0.35, -0.75],
  ];
  const elbow = [side * 0.42, 0.42, 0.02];
  const arm = tube((t) => [elbow[0] * t, elbow[1] * t, elbow[2] * t], 0.05, 0.035, 6, 6);
  geos.push(arm);
  g.add(new THREE.Mesh(arm, m.bone));
  for (const tip of tips) {
    const f = tube((t) => [elbow[0] + (tip[0] - elbow[0]) * t, elbow[1] + (tip[1] - elbow[1]) * t + Math.sin(t * Math.PI) * 0.06, elbow[2] + (tip[2] - elbow[2]) * t], 0.028, 0.008, 8, 5);
    geos.push(f);
    g.add(new THREE.Mesh(f, m.bone));
  }
  // The skin: a fan of triangles from the elbow between the fingers, and
  // from the shoulder to the last of them.
  const pos = [];
  const pts = [[0, 0, 0], elbow, ...tips];
  for (let i = 2; i < pts.length - 1; i++) pos.push(...elbow, ...pts[i], ...pts[i + 1]);
  pos.push(0, 0, 0, ...elbow, ...tips[tips.length - 1]);
  pos.push(0, 0, 0, ...tips[tips.length - 1], 0, -0.1, -0.5);
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.computeVertexNormals();
  geos.push(skin);
  g.add(new THREE.Mesh(skin, m.wing));
  return { group: g, geos };
}

// The parts a beast of the kingdom has that a dog has not, added to its
// rig (dog-model.js DogRig): on its head (frame: the head's own frame, from
// the back of the skull forward along +z; h: the breed's head), its neck,
// back and tail. Returns what it made, to be disposed, and anything that
// moves (wings) for update; or null for a kind not of the kingdom.
export function kingdomParts(rig, kind, frame, h) {
  if (!Object.hasOwn(KINGDOM_ANIMALS, kind) || KINGDOM_ANIMALS[kind].crab) return null;
  const m = materials();
  const HL = h.len;
  const SL = HL * (1 - h.muzzle);
  const geos = [];
  const moving = { wings: [] };
  const put = (geo, mat, parent = frame) => {
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const eyes = (mat) => {
    for (const side of [-1, 1]) {
      const eye = put(new THREE.SphereGeometry(h.eyeR * 1.1, 10, 8), mat);
      eye.position.set(side * h.eyeX, h.eyeY, (h.eyeZ ?? 0.93) * SL + 0.004);
      eye.userData.noShadow = true;
    }
  };
  if (kind === 'shadowpaw') eyes(m.glowAmber);
  if (kind === 'embermane') {
    // A mane of flames: tufts all round the head and down the neck.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const ring = i % 2 ? 0.95 : 1.15;
      const tuft = put(new THREE.ConeGeometry(0.045, 0.2 * ring, 6), i % 3 ? m.mane : m.ember);
      tuft.position.set(Math.cos(a) * h.skullW * 1.05, h.skullH * 0.2 + Math.sin(a) * h.skullH * 1.15, SL * 0.15);
      tuft.rotation.set(-Math.PI / 2 + 0.35, 0, -a + Math.PI / 2);
      tuft.rotateX(0.4);
    }
    for (const neck of [rig.bones[3], rig.bones[4]]) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 1.6 - Math.PI * 0.8 + Math.PI / 2;
        const tuft = put(new THREE.ConeGeometry(0.06, 0.26, 6), i % 2 ? m.mane : m.ember, neck);
        tuft.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0);
        tuft.rotation.set(0, 0, a - Math.PI / 2);
        tuft.rotateX(-0.6);
      }
    }
    eyes(m.glowAmber);
  }
  if (kind === 'frostantler') {
    // Antlers of ice, branching up and out, glowing faintly.
    for (const side of [-1, 1]) {
      const main = (t) => [side * (h.skullW * 0.45 + t * 0.32), h.skullH * 0.55 + t * 0.6, SL * 0.4 - t * 0.12 + Math.sin(t * 2.4) * 0.05];
      put(tube(main, 0.028, 0.009, 14, 7), m.ice);
      for (const [at, out, up, back] of [[0.3, 0.12, 0.16, 0.12], [0.55, 0.16, 0.2, -0.05], [0.75, 0.1, 0.22, 0.08], [0.9, 0.06, 0.12, -0.08]]) {
        const s = main(at);
        put(tube((t) => [s[0] + side * out * t, s[1] + up * t, s[2] + back * t], 0.016, 0.004, 6, 5), m.ice);
      }
    }
  }
  if (kind === 'gloomwing') {
    // Horns sweeping back, spines down its back and tail, eyes of purple fire.
    for (const side of [-1, 1]) {
      put(tube((t) => [side * (h.skullW * 0.4 + t * 0.06), h.skullH * 0.5 + t * 0.12 - t * t * 0.05, SL * 0.3 - t * 0.28], 0.03, 0.004, 10, 6), m.horn);
    }
    eyes(m.glowPurple);
    const spine = (bone, n, size) => {
      for (let i = 0; i < n; i++) {
        const s = put(new THREE.ConeGeometry(size, size * 3, 5), m.horn, bone);
        s.position.set(0, size * 1.6, -0.05 + (i / n) * 0.15);
        s.rotation.x = -0.4;
      }
    };
    for (const b of [1, 2, 3, 4]) spine(rig.bones[b], 2, 0.035);
    for (const b of [11, 12, 13]) spine(rig.bones[b], 1, 0.025);
    // Great wings, folded a little, from the shoulders.
    for (const side of [-1, 1]) {
      const w = wing(side);
      geos.push(...w.geos);
      w.group.position.set(side * 0.08, 0.12, 0.05);
      w.group.scale.setScalar(0.95);
      rig.bones[2].add(w.group);
      w.group.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      moving.wings.push({ group: w.group, side });
    }
  }
  return { geos, moving };
}

// Coralclaw's coral: branches and barnacles grown all over her shell.
export function coralGrowth(root) {
  const m = materials();
  const geos = [];
  const rand = (() => {
    let s = 41;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.45;
    const base = [Math.cos(a) * r * 0.7, 0.2 + (1 - r) * 0.05, Math.sin(a) * r * 0.5];
    for (let b = 0; b < 3; b++) {
      const dir = [rand() - 0.5, 0.6 + rand() * 0.5, rand() - 0.5];
      const g = tube((t) => [base[0] + dir[0] * t * 0.22, base[1] + dir[1] * t * 0.22, base[2] + dir[2] * t * 0.22], 0.026, 0.012, 5, 5);
      geos.push(g);
      const mesh = new THREE.Mesh(g, i % 2 ? m.coral : m.coralB);
      mesh.castShadow = true;
      root.add(mesh);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.3 + rand() * 0.35;
    const g = new THREE.CylinderGeometry(0.02, 0.035, 0.035, 7);
    geos.push(g);
    const mesh = new THREE.Mesh(g, m.barnacle);
    mesh.position.set(Math.cos(a) * r * 0.7, 0.18 + (0.75 - r) * 0.1, Math.sin(a) * r * 0.5);
    root.add(mesh);
  }
  return geos;
}

// Each frame: the wings beating slowly, or wide when it leaps or breathes.
export function moveParts(moving, time, state) {
  if (!moving?.wings.length) return;
  const wide = state === 'leap' || state === 'stomp' || state === 'breath' || state === 'puff' ? 1 : 0;
  for (const { group, side } of moving.wings) {
    const beat = Math.sin(time * (wide ? 7 : 1.6)) * (wide ? 0.45 : 0.12);
    group.rotation.set(0, side * (0.3 - wide * 0.25), side * (0.55 - wide * 0.4 + beat));
  }
}
