// The pets (render/pet-models.js) of a Real Island as the animals themselves,
// young ones: a kitten, a piglet, a hamster, a reindeer fawn and a small
// dragon on the rig the dogs have, each in the coat its player chose as such
// an animal would really wear it; a rabbit; and a duckling, a penguin chick, a
// parrot and a long-tailed tit in down and feathers.
import * as THREE from '../../../vendor/three.module.js';
import { crest, defineBreed, earsOf, legsBelow, saddle, SHORT, snout, tailTip, under } from '../dog-breeds.js';
import { DogRig } from '../dog-model.js';
import { Blob, Cone, smooth as ss } from '../dog-sculpt.js';
import { geo, ownOf } from '../toon.js';
import { BARE, grazer, hide, horns, made, on, onHead, redNose } from './beasts.js';
import { stuff } from './body.js';
import { through } from './cloth.js';
import { DOWN, fowl } from './fowl.js';
import { joined, sheet } from './forms.js';
import { pelt, solid, tube, worn } from './pelt.js';
import { rabbit, whiskers } from './small.js';

const { sin, cos, min, max, abs, PI } = Math;
const TAU = PI * 2;
// (A bone of the rig, by its number there.)
const CHEST = 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));

// ---------------------------------------------------------------- on four legs

// What a young cat does that a puppy would do panting: neither its tongue nor
// much of its tail, but its back arched and its ears turning.
const feline = (pose, w, rig, glance) => {
  const t = rig.time;
  w.tongue = 0;
  w.mouth = pose === 'happy' ? 0.2 * max(0, sin(t * 2.2)) : 0;
  rig.wag = { rate: 1.9, size: pose === 'sleep' || pose === 'nap' ? 0.02 : 0.2 };
  w.ear = 0.1 * sin(t * 0.9 + rig.seed);
  if (pose === 'sit') w.tail = -0.55;
  else if (pose === 'walk') w.tail = 1.0;
  else if (pose === 'run') w.tail = 0.3;
  else if (pose === 'happy') w.tail = 1.15;
  else if (pose === 'eat') w.tail = 0.1;
  void glance;
};
const quiet = (pose, w, rig) => {
  w.tongue = 0;
  w.mouth = pose === 'eat' ? max(0, sin(rig.time * 14)) * 0.16 : 0;
  rig.wag = { rate: 9, size: pose === 'happy' ? 0.3 : 0.08 };
};

const TABBY = { pattern: 6, patScale: 8.5, patAt: 0.16 };
const tabby = (palette, eye, nose = '#b9786c') => ({
  palette,
  eye,
  nose,
  pad: nose,
  lip: palette[1],
  rim: '#1c1512',
  dither: 0.5,
  ...TABBY,
  paint(v, set) {
    set(1, under(v, -0.2, -0.8) * 0.9 + v.tag.chin + v.tag.lip * 0.9 + snout(v, 0.4, 0.9) * 0.55 + legsBelow(v, 0.12) * 0.6 + v.tag.throat * 0.5);
    set(3, 0.9 * (1 - v.head) * (1 - v.tag.paw) + v.tag.skull * ss(0.02, 0.07, v.fy) * 0.7 + v.tag.cheek * 0.4);
    set(2, earsOf(v) * ss(0.0, -0.4, v.nz) * 0.4 + tailTip(v, 0.9) + saddle(v, 0.9) * 0.35);
  },
});
const plain = (palette, eye, nose, pad = nose, rim = '#1c1512') => ({
  palette,
  eye,
  nose,
  pad,
  lip: palette[1],
  rim,
  dither: 0.55,
  paint: (v, set) => (set(1, under(v, -0.2, -0.8) * 0.6 + v.tag.chin * 0.6), set(2, (saddle(v, 0.8) * 0.6 + earsOf(v) * 0.4 + crest(v, 0.4) * 0.3) * (0.5 + v.noise(9)))),
});
defineBreed('real-kitten', {
  size: 0.25,
  detail: 1,
  len: 1.06,
  elbow: 0.46,
  croup: 1.02,
  chestW: 0.155,
  waistW: 0.165,
  hipW: 0.16,
  tuck: 0.98,
  rump: 0.94,
  bone: 1.25,
  paw: 1.45,
  angle: 1.0,
  neck: { len: 0.2, r0: 0.16, r1: 0.14, up: 0.75 },
  head: { len: 0.47, muzzle: 0.19, skullW: 0.205, skullH: 0.178, stop: 0.36, muzzleW: 0.074, muzzleH: 0.056, taper: 0.92, flews: 0.05, noseW: 0.026, noseIn: 0.25, cheek: 0.62, brow: 0.4, pitch: 0.12, eyeX: 0.095, eyeY: 0.012, eyeR: 0.049, eyeOut: 0.3, eyeHigh: 0.72, eyeLow: 0.62 },
  ear: { fine: true, type: 'prick', len: 0.18, wide: 0.135, x: 0.66, y: 0.86, z: 0.24, lean: 0.36, back: 0.04, point: 0.12, turn: 0.4, cup: 3.6 },
  tail: { type: 'saber', len: 0.8, r: 0.055, tipR: 0.03 },
  fur: { ...SHORT, body: 0.05, chest: 0.055, neck: 0.05, throat: 0.05, thigh: 0.045, shoulder: 0.045, skull: 0.03, cheek: 0.045, muzzle: 0.012, tail: 0.06, armU: 0.035, legU: 0.035, armL: 0.022, legL: 0.022, ear: 0.018, cell: 0.0125, stretch: 3.4, locks: 0.2, rough: 0.85, sheen: 0.35 },
  poses: feline,
  coats: {
    orange: tabby(['#c98a4e', '#f1dcc0', '#8d5226', '#a4622f'], '#b7862b|slit'),
    gray: tabby(['#8f8b86', '#dedad3', '#3b3835', '#4c4845'], '#8d9a45|slit', '#8b6a62'),
    brown: tabby(['#8a7152', '#d9c6a8', '#2b211a', '#3b2d22'], '#8f9440|slit', '#8a5a4e'),
    white: plain(['#efece6', '#faf8f4', '#e2ddd3', '#ffffff'], '#6f9fc4|slit', '#d59a92', '#d8a39a'),
    cream: plain(['#e3cba6', '#f3e6d0', '#c8a67a', '#ecdcc0'], '#b7862b|slit', '#c98d80'),
    charcoal: plain(['#2c2a2c', '#3a3738', '#1a191b', '#454143'], '#c4a02f|slit', '#1a1618', '#1a1618', '#0c0a0b'),
  },
});
defineBreed('real-hamster', {
  size: 0.135,
  detail: 1.1,
  len: 1.2,
  elbow: 0.24,
  croup: 0.98,
  chestW: 0.33,
  waistW: 0.42,
  hipW: 0.42,
  tuck: 1.08,
  rump: 1.02,
  bone: 0.95,
  paw: 1.15,
  angle: 0.8,
  breast: 0.8,
  neck: { len: 0.16, r0: 0.38, r1: 0.32, up: 0.5 },
  head: { len: 0.78, muzzle: 0.24, skullW: 0.3, skullH: 0.26, stop: 0.3, muzzleW: 0.135, muzzleH: 0.115, taper: 0.8, flews: 0.05, noseW: 0.036, noseIn: 0.2, cheek: 1.05, brow: 0.1, pitch: 0.16, eyeX: 0.2, eyeY: 0.075, eyeZ: 0.95, eyeR: 0.058, eyeIn: 0.0, eyeOut: 0.9, eyeHigh: 0.95, eyeLow: 0.8 },
  ear: { fine: true, type: 'prick', len: 0.12, wide: 0.13, x: 0.8, y: 0.84, z: 0.1, lean: 0.7, back: -0.05, point: 0.92, turn: 0.5, cup: 2.8 },
  tail: { type: 'bob', len: 0.06, r: 0.03, tipR: 0.02 },
  fur: { ...SHORT, body: 0.1, chest: 0.09, neck: 0.1, throat: 0.08, thigh: 0.09, shoulder: 0.09, skull: 0.06, cheek: 0.08, muzzle: 0.025, tail: 0.04, armU: 0.05, legU: 0.05, armL: 0.02, legL: 0.02, paw: 0.01, ear: 0.012, cell: 0.024, stretch: 3, locks: 0.22, rough: 0.9, sheen: 0.3 },
  poses: quiet,
  coats: Object.fromEntries([['tan', '#b98b55', '#f3ece0', '#7c5a34'], ['orange', '#c4803f', '#f6eee2', '#8d5526'], ['cream', '#e0c79e', '#f8f1e4', '#c5a673'], ['white', '#efebe4', '#fbf9f5', '#ddd6ca'], ['gray', '#8a8681', '#ece8e1', '#4c4946'], ['brown', '#7d5b3c', '#efe4d4', '#4a3422']].map(([key, a, b, c]) => [key, { palette: [a, b, c, a], eye: '#0d0a0a', nose: '#c79488', pad: '#d3a397', lip: b, rim: '#231a17', dither: 0.6, paint: (v, set) => (set(1, under(v, -0.1, -0.55) + v.tag.chin + v.tag.lip + snout(v, 0.35, 0.8) * 0.7 + v.tag.cheek * ss(0.06, -0.14, v.fy) * 0.75 + legsBelow(v, 0.2)), set(2, crest(v, 0.7) * 0.8 + saddle(v, 0.9) * 0.45 + earsOf(v) * 0.4)) }])),
});
defineBreed('real-piglet', {
  size: 0.27,
  detail: 0.95,
  len: 1.24,
  elbow: 0.36,
  croup: 1.02,
  chestW: 0.235,
  waistW: 0.262,
  hipW: 0.235,
  tuck: 1.03,
  rump: 0.94,
  bone: 1.35,
  paw: 0.95,
  angle: 0.6,
  knee: 0.5,
  hockUp: 0.6,
  breast: 0.75,
  hoof: { r: 0.05, cloven: true },
  neck: { len: 0.24, r0: 0.2, r1: 0.17, up: 0.3 },
  head: { len: 0.56, muzzle: 0.36, skullW: 0.178, skullH: 0.17, stop: 0.36, muzzleW: 0.08, muzzleH: 0.078, taper: 1.0, flews: 0.05, noseW: 0.012, noseIn: 6, cheek: 0.95, brow: 0.4, pitch: 0.34, eyeX: 0.118, eyeY: 0.012, eyeZ: 0.92, eyeR: 0.027, eyeOut: 0.8, eyeHigh: 0.6, eyeLow: 0.5 },
  ear: { fine: true, type: 'prick', len: 0.17, wide: 0.1, x: 0.82, y: 0.78, z: 0.22, lean: 0.85, back: -0.3, point: 0.2, turn: 0.35, cup: 4 },
  tail: { type: 'curl', len: 0.24, r: 0.018, tipR: 0.009 },
  fur: { ...BARE, body: 0.008, chest: 0.007, neck: 0.009, shoulder: 0.008, thigh: 0.008, skull: 0.006, cheek: 0.004, cell: 0.0055, stretch: 9, locks: 0.02, rough: 0.6, sheen: 0.5, fine: 0.9, droop: 0.1, lie: 1.3 },
  poses: grazer({ nk: 0.75, hx: 0.35, lie: 0.15 }),
  coats: {
    pink: { palette: ['#dba698', '#eec4b6', '#c98a7e', '#e3b4a6'], eye: '#5a3f2c', nose: '#c98a80', pad: '#7a5a50', lip: '#cf938a', rim: '#a86f66', dither: 0.4, paint: (v, set) => (set(1, saddle(v, 0.3) * 0.2 + v.noise(8) * 0.35), set(2, earsOf(v) * 0.5 + snout(v, 0.5, 1) * 0.6 + legsBelow(v, 0.2) * 0.4 + under(v) * 0.3)) },
    cream: { palette: ['#e2c9ac', '#f1e2cd', '#c99f84', '#ecd9c0'], eye: '#4a3222', nose: '#c08a78', pad: '#6b4e42', lip: '#c99486', rim: '#9a6b5c', dither: 0.4, paint: (v, set) => (set(1, saddle(v, 0.3) * 0.2 + v.noise(8) * 0.35), set(2, earsOf(v) * 0.4 + snout(v, 0.5, 1) * 0.7)) },
    brown: { palette: ['#8a5636', '#a87150', '#5f3822', '#96623f'], eye: '#2a1a10', nose: '#6b4336', pad: '#2f211b', lip: '#7a4c3c', rim: '#3a241a', dither: 0.5, paint: (v, set) => (set(1, saddle(v, 0.3) * 0.2 + v.noise(8) * 0.35), set(2, legsBelow(v, 0.25) * 0.6 + snout(v, 0.4, 1) * 0.5)) },
    // (Black with a white belt, as a saddleback's.)
    charcoal: { palette: ['#2b2829', '#e6d3c8', '#1b191a', '#383436'], eye: '#1a120e', nose: '#5a4644', pad: '#1c1817', lip: '#4a3a38', rim: '#0f0d0d', dither: 0.3, paint: (v, set) => (set(2, saddle(v, 0.3) * 0.5), set(1, ss(0.02, 0.05, v.z) * ss(0.36, 0.3, v.z) * (1 - v.head) + legsBelow(v, 0.18) * 0.9 * ss(-0.1, 0.1, v.z))) },
  },
});
const fawn = (a, b, c, d, nose = '#2b2320') => ({
  palette: [a, b, c, d],
  eye: '#140c08',
  nose: '#2b2320',
  pad: nose,
  lip: b,
  rim: '#17100d',
  dither: 0.5,
  paint(v, set) {
    set(1, under(v, -0.35, -0.9) + (v.tag.neck + v.tag.throat) * 0.4 + v.tag.chin + snout(v, 0.7, 1) * 0.6 + v.tag.tail * 0.9 + ss(0.06, 0.03, v.eyeD) * v.head * 0.7);
    set(2, legsBelow(v, 0.3, 0.12) * 0.7 + crest(v, 0.5) * 0.6 + snout(v, 0.2, 0.55) * ss(0.02, 0.07, v.fy) * 0.6);
    // The white spots down either side of its back.
    const row = (y0, gap, off) => {
      const z = ((v.z + off) / gap) % 1;
      return Math.hypot((((z + 1) % 1) - 0.5) * gap, v.y - y0);
    };
    const near = min(row(0.93, 0.115, 0), row(0.83, 0.13, 0.06), row(0.73, 0.125, 0.02));
    set(3, ss(0.021, 0.014, near + (v.noise(24) - 0.5) * 0.008) * (v.tag.torso + v.tag.thigh + v.tag.shoulder) * ss(0.02, 0.06, abs(v.x)));
  },
});
defineBreed('real-fawn', {
  size: 0.44,
  detail: 1,
  len: 0.94,
  elbow: 0.6,
  croup: 1.02,
  chestW: 0.125,
  waistW: 0.13,
  hipW: 0.135,
  tuck: 0.92,
  rump: 0.94,
  bone: 0.92,
  paw: 0.95,
  knee: 0.48,
  hockUp: 0.64,
  hoof: { r: 0.042, cloven: true },
  neck: { len: 0.3, r0: 0.125, r1: 0.088, up: 0.98, flat: 0.8 },
  head: { len: 0.44, muzzle: 0.42, skullW: 0.105, skullH: 0.102, stop: 0.22, muzzleW: 0.042, muzzleH: 0.044, taper: 0.95, lobes: 0.6, flews: 0.08, noseW: 0.033, noseIn: 0.7, noseUp: 0.0, cheek: 0.9, brow: 0.5, pitch: 0.34, eyeX: 0.079, eyeY: 0.012, eyeZ: 0.95, eyeR: 0.0275, eyeIn: 0.2, eyeOut: 0.92, eyeHigh: 0.85, eyeLow: 0.72 },
  ear: { fine: true, type: 'prick', len: 0.19, wide: 0.075, x: 0.82, y: 0.62, z: 0.16, lean: 1.25, back: 0.05, point: 0.45, turn: 0.35, cup: 4.6 },
  tail: { type: 'bob', len: 0.13, r: 0.042, tipR: 0.026 },
  fur: { ...SHORT, body: 0.03, chest: 0.04, neck: 0.036, throat: 0.045, thigh: 0.028, shoulder: 0.028, tail: 0.055, armU: 0.018, legU: 0.018, armL: 0.011, legL: 0.011, skull: 0.018, cheek: 0.02, muzzle: 0.006, ear: 0.012, cell: 0.0085, stretch: 3.6, locks: 0.16, rough: 0.85, sheen: 0.3, droop: 0.4 },
  poses: (pose, w, rig, glance) => {
    grazer({ nk: 1.2, hx: 0.45, lie: 0.2 })(pose, w, rig, glance);
    if (pose === 'sit' || pose === 'beg') w.mouth = 0;
  },
  coats: { tan: fawn('#a9794c', '#ead9c0', '#6f4a2b', '#f4ecdf'), brown: fawn('#7d5638', '#dcc7ab', '#4a301e', '#efe6d8'), cream: fawn('#d6b88c', '#f3e8d5', '#a7855a', '#fbf6ee'), white: fawn('#e9e4da', '#faf8f4', '#cfc7b9', '#ffffff', '#6a5a50'), gray: fawn('#8d877f', '#e1dcd3', '#57514b', '#f4f1eb'), charcoal: fawn('#3c3735', '#8d857d', '#211e1d', '#d8d2c8') },
});

// How a small dragon holds itself: in the air, its legs trailing.
const winged = (pose, w, rig) => {
  const t = rig.time;
  quiet(pose, w, rig);
  rig.wag = { rate: 1.4, size: 0.22 };
  w.tail = pose === 'sit' || pose === 'lie' ? -0.1 : 0.5;
  if (pose === 'fire') {
    // Up a little on its forelegs, its neck out and its jaws wide.
    Object.assign(w, { nk: 0.35, hx: -0.12 + sin(t * 26) * 0.012, mouth: 1.15, pp: -0.05 });
    rig.wag = { rate: 3, size: 0.12 };
  }
  if (rig.flying) {
    Object.assign(w, { pp: rig.flying === 'hover' ? -0.32 : clamp(rig.climb * -0.05, -0.35, 0.3), fz: 0.03, fy: 0.24, ft: 1.35, bz: -0.24, by: 0.17, bt: 1.25, gait: 0, tail: 0.25, hx: rig.flying === 'hover' ? 0.2 : 0 });
    rig.moving = null;
    rig.bob = -sin(t * rig.beat) * 0.02;
  }
};
const scaled = (a, b, c, d, eye = '#d9982b|slit', cells = 27) => hide([a, d, b, c], cells, 0.24, {
  eye,
  nose: c,
  lip: a,
  pad: c,
  rim: '#0f0c0a',
  wet: 0.5,
  paint(v, set) {
    set(1, saddle(v, 0.35) * 0.75 + crest(v, 0.5) * 0.8 + v.tag.skull * ss(0.03, 0.1, v.fy) * 0.7 + v.noise(7) * 0.25);
    set(2, under(v, -0.3, -0.7) + v.tag.throat * 0.8 + v.tag.chin + v.tag.lip * 0.3);
    set(3, 0.55);
  },
});
defineBreed('real-dragonet', {
  size: 0.3,
  detail: 1,
  len: 1.2,
  elbow: 0.42,
  croup: 0.96,
  chestW: 0.155,
  waistW: 0.145,
  hipW: 0.15,
  tuck: 0.94,
  rump: 0.9,
  bone: 1.35,
  paw: 1.5,
  angle: 1.05,
  breast: 0.8,
  neck: { len: 0.46, r0: 0.13, r1: 0.092, up: 0.95, flat: 0.9 },
  head: { len: 0.56, muzzle: 0.46, skullW: 0.125, skullH: 0.108, stop: 0.2, muzzleW: 0.062, muzzleH: 0.052, taper: 0.92, lobes: 0.4, flews: 0.05, noseW: 0.01, noseIn: 6, cheek: 1.0, brow: 1.5, pitch: 0.14, eyeX: 0.096, eyeY: 0.036, eyeZ: 0.9, eyeR: 0.034, eyeOut: 0.78, eyeHigh: 0.52, eyeLow: 0.46 },
  ear: { fine: true, type: 'prick', len: 0.12, wide: 0.05, x: 0.9, y: 0.35, z: 0.12, lean: 1.15, back: 0.5, point: 0.15, turn: 0.3, cup: 4 },
  tail: { type: 'saber', len: 1.5, r: 0.085, tipR: 0.014 },
  fur: { ...BARE, rough: 0.5, sheen: 0.55, fine: 0.12 },
  poses: winged,
  coats: { green: scaled('#5c7a43', '#cfc79a', '#26331e', '#3d5a2f'), lavender: scaled('#7b6a92', '#d8cdd6', '#332b40', '#574a70'), sky: scaled('#4f7f95', '#d3d9d2', '#1d323c', '#34596c'), pink: scaled('#b3727c', '#ecd6cc', '#4a2a30', '#8a4e5a'), orange: scaled('#b8703a', '#ecd2a6', '#4a2814', '#8d4a22'), red: scaled('#93332d', '#dcb58c', '#3a1412', '#6b201f') },
});

// The dragon of a volcano, grown: longer in the neck and the tail, deep in the
// chest, its head small on it.
defineBreed('real-dragon', {
  size: 2.9,
  detail: 0.85,
  len: 1.28,
  elbow: 0.44,
  croup: 0.98,
  chestW: 0.175,
  waistW: 0.15,
  hipW: 0.16,
  tuck: 0.86,
  rump: 0.9,
  bone: 1.5,
  paw: 1.55,
  angle: 1.05,
  breast: 1.0,
  neck: { len: 0.62, r0: 0.165, r1: 0.085, up: 0.92, flat: 0.9 },
  head: { len: 0.44, muzzle: 0.52, skullW: 0.085, skullH: 0.072, stop: 0.16, muzzleW: 0.05, muzzleH: 0.042, taper: 0.9, lobes: 0.4, flews: 0.05, noseW: 0.008, noseIn: 6, cheek: 1.1, brow: 2, pitch: 0.12, eyeX: 0.064, eyeY: 0.024, eyeZ: 0.92, eyeR: 0.0165, eyeOut: 0.85, eyeHigh: 0.45, eyeLow: 0.5 },
  ear: { fine: true, type: 'prick', len: 0.09, wide: 0.035, x: 0.9, y: 0.35, z: 0.1, lean: 1.2, back: 0.6, point: 0.12, turn: 0.3, cup: 5 },
  tail: { type: 'saber', len: 1.75, r: 0.1, tipR: 0.012 },
  fur: { ...BARE, rough: 0.5, sheen: 0.5, fine: 0.1 },
  poses: winged,
  coats: { green: scaled('#4d6238', '#b9ae83', '#1c2617', '#2f4426', '#e0a02c|slit', 34), rust: scaled('#6d3a2c', '#c4a17a', '#2a1512', '#4d211c', '#e0a02c|slit', 34), slate: scaled('#4e565c', '#b3aea0', '#1d2124', '#343b41', '#d8b13a|slit', 34) },
});

// How far forward its muzzle reaches, y up in its head's frame.
function tipOf(rig, y) {
  const f = (rig.b.field ??= solid.field(rig.b.a.parts));
  let z = rig.s.head.len * 0.7;
  while (z < 1.5 && f.at(...rig.b.a.H(0, y, z)) < 0) z += 0.003;
  return z;
}

// A pig's nose: a round pad of its own, two nostrils in it.
function snoutOn(rig, hex) {
  const h = rig.s.head;
  const my = -h.skullH * h.stop + h.muzzleH * 0.2;
  const r = h.muzzleH * 0.92;
  // (On the end of its muzzle.)
  const end = tipOf(rig, my) + 0.002;
  onHead(rig, geo('piglet-snout', () => joined([[sheet(36, 18, (u, v) => {
    const a = u * TAU;
    // From the middle of the pad out to its rim, over it, and back along its
    // muzzle.
    const t = v * 2;
    const q = t < 1 ? t * 1.02 : 1.02 - (t - 1) ** 2 * 0.07 + 0.03 * sin((t - 1) * 5) * (2 - t);
    const z = t < 1 ? end - 0.004 + 0.005 * ss(0.55, 0.92, t) : end + 0.001 - (t - 1) ** 1.4 * 0.085;
    return [sin(a) * q * r * 1.1, my + cos(a) * q * r * 0.96, z];
  }, { round: true, tint: (u, v) => (v < 0.5 ? 0.94 : 1) })]])), solid.skin(hex, 0.42));
  onHead(rig, geo('piglet-nostrils', () => solid.join([-1, 1].map((s) => solid.ball([s * r * 0.38, my + r * 0.02, end - 0.003], [r * 0.17, r * 0.27, 0.0035])))), solid.skin('#4a2420', 0.6)).castShadow = false;
}

// A fawn's first antlers: two buds in velvet, each with one tine.
const buds = (h) => {
  const [x, y] = [h.skullW * 0.42, h.skullH * 0.86];
  const c = (p, q) => ({ at: (t) => p.map((v, i) => v + (q[i] - v) * t), n: 6 });
  return [{ ...c([x, y, 0.05], [x + 0.045, y + 0.15, 0.0]), r1: 1.5 }, { ...c([x + 0.026, y + 0.08, 0.024], [x + 0.06, y + 0.115, 0.075]), r: 0.8, r1: 1.4 }];
};
// A golden bell under its chin.
function bellOn(rig) {
  const { a, s } = rig.b;
  const t = 0.42;
  const c = a.neck0.map((v, i) => v + (a.atlas[i] - v) * t);
  const r = lerp(s.neck.r0, s.neck.r1, t);
  const n = [0, a.atlas[1] - a.neck0[1], a.atlas[2] - a.neck0[2]];
  const l = Math.hypot(...n);
  const f = [0, -n[2] / l, n[1] / l];
  const at = [0, c[1] + f[1] * (r + 0.05), c[2] + f[2] * (r + 0.05)];
  on(rig, 3, geo('fawn-bell', () => joined([
    [new THREE.SphereGeometry(0.043, 24, 18), new THREE.Matrix4().makeTranslation(...at)],
    [new THREE.TorusGeometry(0.0432, 0.0042, 8, 30).rotateX(PI / 2), new THREE.Matrix4().makeTranslation(...at)],
    [new THREE.TorusGeometry(0.0125, 0.0036, 8, 16), new THREE.Matrix4().makeTranslation(at[0], at[1] + 0.047, at[2])],
    [new THREE.BoxGeometry(0.05, 0.006, 0.006), new THREE.Matrix4().makeTranslation(at[0], at[1] - 0.022, at[2] + 0.036), 0.06],
  ])), stuff('#d9a742', 'gilt'));
}

// A small dragon's wings: an arm and three long fingers, and skin between
// them. Each is a shoulder with a wrist on it, folded or spread by wingsOf.
const ARM = 0.42;
const FINGERS = [[0.98, 0.1], [0.92, -0.42], [0.72, -0.86], [0.42, -1.3]];
function wingsOf(rig, coat, wide = 1) {
  const { a } = rig.b;
  const tone = { rust: '#9a5a3c', slate: '#7d8488', green: '#7a8a4a', lavender: '#9a86ae', sky: '#6fa0b4', pink: '#cc8d92', orange: '#cf8a4c', red: '#a8493c' }[coat] ?? '#7a8a4a';
  const bone = stuff(tone, 'leather', { painted: false });
  const skin = stuff(tone, 'skin', { side: THREE.DoubleSide, glow: 0.05 });
  const at = [0.075, a.yC + a.rC * 0.62, a.zC - 0.06];
  const p = rig.b.place[CHEST];
  return [-1, 1].map((s) => {
    const arm = new THREE.Group();
    arm.position.set(s * at[0] - p[0], at[1] - p[1], at[2] - p[2]);
    arm.scale.setScalar(wide);
    rig.bones[CHEST].add(arm);
    const hand = new THREE.Group();
    hand.position.set(s * ARM, 0, 0.04);
    arm.add(hand);
    const mesh = (to, key, m, make) => {
      const o = new THREE.Mesh(geo(`dragonet-${key}|${s}`, make), m);
      o.castShadow = true;
      o.receiveShadow = true;
      o.raycast = () => {};
      to.add(o);
      return o;
    };
    const line = (pts, r0, r1) => tube((t) => {
      const c = through(pts, 12);
      const i = min(11, Math.floor(t * 12));
      return c[i].map((v, k) => lerp(v, c[i + 1][k], t * 12 - i));
    }, r0, r1, 14, 9);
    mesh(arm, 'arm', bone, () => solid.join([line([[0, 0, 0], [s * ARM * 0.5, 0.014, 0.045], [s * ARM, 0, 0.04]], 0.03, 0.019), solid.ball([s * ARM, 0, 0.04], [0.023, 0.021, 0.023]), line([[s * ARM, 0, 0.045], [s * (ARM + 0.01), 0.012, 0.085], [s * (ARM - 0.012), 0.012, 0.115]], 0.011, 0.002)]));
    // (Each finger bows a little as it goes out.)
    const tip = ([l, q], t) => [s * cos(q) * l * t, 0.02 * sin(t * PI), sin(q) * l * t + 0.03 * sin(t * PI)];
    mesh(hand, 'fingers', bone, () => solid.join(FINGERS.map((f) => tube((t) => tip(f, t), 0.0125, 0.0035, 16, 7))));
    // The skin between two of them, scalloped at its edge and hollow.
    const veins = (u, v) => {
      const a = abs(((u * 2 + 0.35 * sin(v * 7 + u * 3)) % 1) - 0.5);
      const b = abs(((v * 4 + u * 1.6 + 0.3 * sin(u * 9)) % 1) - 0.5);
      return 0.72 + 0.36 * (1 - v) * sin(u * PI) - 0.16 * ss(0.1, 0.0, a) - 0.12 * ss(0.12, 0.0, b);
    };
    const web = (from, to) => sheet(26, 26, (u, v) => {
      const [p0, p1] = [tip(from, v), tip(to, v)];
      const sag = sin(u * PI);
      return p0.map((c, i) => lerp(c, p1[i], u) * (i === 1 ? 1 : 1 - 0.13 * sag * v * v) - (i === 1 ? 0.035 * sag * v : 0));
    }, { tint: veins });
    mesh(hand, 'web', skin, () => joined([0, 1, 2].map((i) => [web(FINGERS[i], FINGERS[i + 1])])));
    // And from the last of them back to its side.
    const flap = mesh(arm, 'flap', skin, () => sheet(12, 12, (u, v) => {
      const last = tip(FINGERS[3], v);
      const end = [s * ARM + last[0], last[1], 0.04 + last[2]];
      const side = [s * 0.01, -0.02 * v, -0.3 * v];
      const sag = sin(u * PI);
      return [lerp(side[0], end[0], u), lerp(side[1], end[1], u) - 0.03 * sag * v + 0.004, lerp(side[2] + 0.02 * u, end[2], u) * (1 - 0.12 * sag * v)];
    }, { tint: veins }));
    arm.userData = { side: s, hand, flap };
    return arm;
  });
}
// Spines from its brow to its tail, horns, and claws.
function spinesOn(rig, coat) {
  const { a } = rig.b;
  const hex = { rust: '#331a15', slate: '#262b2f', green: '#2f3a22', lavender: '#3e3450', sky: '#21404e', pink: '#6b3a42', orange: '#6b3517', red: '#40100f' }[coat] ?? '#2f3a22';
  const mat = solid.horn(hex, 0.5);
  const spine = (p, n, h) => {
    const g = new THREE.ConeGeometry(h * 0.34, h, 7);
    g.deleteAttribute('uv');
    g.scale(0.42, 1, 1);
    g.translate(0, h * 0.4, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n).normalize()));
    g.translate(...p);
    return g;
  };
  const up = (p) => {
    // (To where its back is, over a point inside it.)
    const f = (rig.b.field ??= solid.field(a.parts));
    let y = p[1];
    while (y < p[1] + 0.6 && f.at(0, y, p[2]) < 0) y += 0.006;
    return [0, y - 0.012, p[2]];
  };
  const seg = (bone, from, to, n, h0, h1, lean) => on(rig, bone, geo(`dragonet-spines|${rig.s.key}|${bone}`, () => solid.join(Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return spine(up(from.map((v, k) => lerp(v, to[k], t))), lean, lerp(h0, h1, t));
  }))), mat);
  const hips = [0, a.yC * 0.96, a.zB];
  const chest = [0, a.yC, a.zC];
  seg(1, [0, hips[1], hips[2] + 0.02], [0, chest[1], lerp(hips[2], chest[2], 0.5)], 4, 0.055, 0.07, [0, 1, -0.5]);
  seg(CHEST, [0, chest[1], lerp(hips[2], chest[2], 0.5)], chest, 4, 0.07, 0.075, [0, 1, -0.5]);
  const nk = (t) => a.neck0.map((v, i) => v + (a.atlas[i] - v) * t);
  seg(3, nk(0.05), nk(0.5), 3, 0.07, 0.06, [0, 0.75, -0.8]);
  seg(4, nk(0.5), nk(1), 3, 0.06, 0.05, [0, 0.75, -0.8]);
  const j = a.tailParts.joints;
  for (let i = 0; i < 4; i++) {
    const d = j[i + 1].map((v, k) => v - j[i][k]);
    const n = [0, abs(d[2]) + 0.02, d[1] * Math.sign(-d[2] || 1) - 0.12];
    on(rig, 11 + i, geo(`dragonet-tail|${rig.s.key}|${i}`, () => solid.join(Array.from({ length: 4 }, (_, q) => {
      const t = (q + 0.5) / 4;
      const r = lerp(rig.s.tail.r, 0.014, (i + t) / 4);
      const l = Math.hypot(n[1], n[2]);
      return spine(j[i].map((v, k) => v + d[k] * t + (n[k] / l) * r * 0.8), n, lerp(0.06, 0.026, (i + t) / 4));
    }))), mat);
  }
  // A blade like an arrow's at the end of its tail.
  const e = j[4].map((v, k) => v - j[3][k]);
  const el = Math.hypot(...e);
  on(rig, 14, geo(`dragonet-spade|${rig.s.key}`, () => sheet(10, 14, (u, v) => {
    const w = 0.075 * sin(min(1, v * 1.25) * PI * 0.5) * (1 - v) ** 0.8 * 1.7;
    const at = j[4].map((c, k) => c + (e[k] / el) * (v * 0.17 - 0.02));
    return [at[0] + (u * 2 - 1) * w, at[1] + 0.012 * (1 - (u * 2 - 1) ** 2), at[2]];
  }, { th: 0.008 })), mat);
  const curl = (h) => {
    const [x, y] = [h.skullW * 0.5, h.skullH * 0.72];
    const pts = [[x, y, 0.06], [x + 0.03, y + 0.07, 0.0], [x + 0.055, y + 0.1, -0.09], [x + 0.06, y + 0.155, -0.16]];
    const c = through(pts, 14);
    return [{ at: (t) => c[Math.round(t * 14)], n: 14 }];
  };
  horns(rig, curl, 0.024, 0.003, solid.horn('#c9b88f', 0.45));
  onHead(rig, geo(`dragonet-nostrils|${rig.s.key}`, () => {
    const h = rig.s.head;
    const my = -h.skullH * h.stop;
    return solid.join([-1, 1].map((q) => solid.ball([q * h.muzzleW * 0.46, my + h.muzzleH * 0.62, h.len * 0.965], [0.009, 0.007, 0.012])));
  }), solid.skin('#0d0a09', 0.6)).castShadow = false;
}

// Claws, one out of each toe (dog-model.js pawParts), curving to the ground.
const PAWS = [[19, -1, 1], [24, 1, 1], [28, -1, 0.94], [32, 1, 0.94]];
function clawsOn(rig, long = 0.05) {
  const { pts } = rig.b.a;
  for (const [i, [bone, side, k]] of PAWS.entries()) {
    const at = i < 2 ? pts.fPaw : pts.hPaw;
    const w = 0.04 * rig.s.paw * k;
    on(rig, bone, geo(`claws|${rig.s.key}|${bone}`, () => solid.join([[-0.72, 0.72], [-0.26, 1.08], [0.26, 1.08], [0.72, 0.72]].map(([dx, dz]) => {
      const x = side * abs(at[0]) + dx * w;
      const y = at[1] * 0.62;
      const z = at[2] + dz * w * 1.24 + w * 0.32;
      return tube((t) => [x + dx * long * 0.25 * t, max(0.004, y + long * (0.12 * sin(t * PI) - 0.5 * t)), z + long * t * 0.92], long * 0.2, long * 0.025, 8, 8);
    }))), solid.horn('#221d19', 0.35));
  }
}

// The big dragon one rides (shared/critters.js), as a critter (CritterModel).
export function drake(id) {
  const coat = ['green', 'rust', 'slate'][id % 3];
  const m = made('real-dragon', coat, 2.9, { seat: 2.99, z: 0.11, pick: 2, center: 2.2 });
  const rig = m.dogRig;
  spinesOn(rig, coat);
  clawsOn(rig);
  rig.beat = 4.2;
  const wings = { dog: rig, wings: wingsOf(rig, coat, 1.55) };
  rig.group.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = true;
  });
  const h = rig.s.head;
  const tip = new THREE.Object3D();
  tip.position.set(0, -h.skullH * h.stop - h.muzzleH * 0.4, h.len * 1.02);
  rig.headFrame.add(tip);
  const v = new THREE.Vector3();
  return {
    ...m,
    height: 3.85,
    shadow: 1.6,
    seen: 200,
    // Where its flames come out, in the world, as drawn now.
    mouth: () => tip.getWorldPosition(v),
    live(c, dt, state, moving) {
      const air = state === 'fly';
      rig.flying = air ? 'fly' : null;
      rig.climb = c.vy * 0.4;
      const go = c.hs > 6 ? 'run' : moving || c.hs > 0.4 ? 'walk' : 'idle';
      rig.play(dt, state === 'fire' ? 'fire' : air ? 'stand' : state === 'idle' || state === 'walk' || state === 'hop' ? go : state, air ? 0 : c.hs);
      flapping(wings, dt, air, state);
    },
  };
}

const QUADS = {
  kitten: { breed: 'real-kitten', height: 0.42 },
  hamster: { breed: 'real-hamster', height: 0.2 },
  piglet: { breed: 'real-piglet', height: 0.36 },
  reindeer: { breed: 'real-fawn', height: 0.66 },
  dragon: { breed: 'real-dragonet', height: 0.5 },
};
function onLegs(kind, coat, collar) {
  const { breed } = QUADS[kind];
  const size = { kitten: 0.25, hamster: 0.135, piglet: 0.27, reindeer: 0.44, dragon: 0.3 }[kind];
  const dog = new DogRig(breed, coat, size, collar);
  const out = { group: dog.group, body: dog.body, roll: dog.roll, head: dog.bones[5], eyes: dog.eyes, legs: [], ears: [], tail: null, band: dog.band, height: dog.height, pick: max(0.22, dog.height * 0.45), dog };
  if (kind === 'kitten') onHead(dog, whiskers('kitten', { x: 0.04, y: -0.075, z: 0.44, len: 0.26, thick: 0.8 }).geometry, stuff('#e9e4da', 'plastic', { painted: false })).castShadow = false;
  if (kind === 'hamster') onHead(dog, whiskers('hamster', { x: 0.07, y: -0.09, z: 0.72, len: 0.34, thick: 1 }).geometry, stuff('#d9d2c6', 'plastic', { painted: false })).castShadow = false;
  if (kind === 'piglet') snoutOn(dog, { pink: '#d2938a', cream: '#c98f7e', brown: '#7a4c40', charcoal: '#6a5350' }[coat] ?? '#d2938a');
  if (kind === 'reindeer') {
    horns(dog, buds, 0.0165, 0.011, stuff('#8a6a4a', 'plush', { painted: false }));
    Object.assign(out, redNose(dog));
    bellOn(dog);
  }
  if (kind === 'dragon') {
    spinesOn(dog, coat);
    clawsOn(dog, 0.055);
    out.wings = wingsOf(dog, coat);
    dog.beat = 9;
  }
  dog.group.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = true;
  });
  // The ones that fly, on what a dog would do.
  out.play = (dt, pose, m) => {
    const air = pose === 'fly' || pose === 'hover';
    if (kind === 'reindeer') {
      dog.play(dt, pose === 'fly' ? 'run' : pose === 'hover' ? 'walk' : pose, pose === 'fly' ? max(m.hs, 6) : pose === 'hover' ? 1.4 : m.hs);
      const tip = air ? clamp(-m.vy * 0.07, -0.4, 0.4) : 0;
      out.tip = (out.tip ?? 0) + (tip - (out.tip ?? 0)) * min(1, dt * 6);
      dog.body.rotation.x = out.tip;
      out.glow.scale.setScalar((0.13 + m.dark * 0.42) * (1 + 0.08 * sin(dog.time * 3.1)) * (pose === 'sleep' || pose === 'nap' ? 0.45 : 1));
      out.nose.material.emissiveIntensity = 0.4 + m.dark * 1.6;
      return;
    }
    if (kind === 'dragon') {
      dog.flying = air ? pose : null;
      dog.climb = m.vy;
      dog.play(dt, air ? 'stand' : pose, air ? 0 : m.hs);
      flapping(out, dt, air, pose);
      return;
    }
    dog.play(dt, pose, m.hs);
  };
  return out;
}
// Beating, or folded: its wrist up over its shoulder and its fingers together
// back along its flank, the skin between them standing on edge.
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion();
const turnTo = new THREE.Euler();
const FOLDED = [-1, 1].map((s) => {
  const arm = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 1.2, s * 0.72, 'YXZ'));
  const x = new THREE.Vector3(0.1, -0.2, -0.97).normalize();
  const y = new THREE.Vector3(-1, 0.25, 0).addScaledVector(x, 0.1).normalize();
  y.addScaledVector(x, -x.dot(y)).normalize();
  const z = x.clone().cross(y);
  if (s < 0) {
    x.set(x.x, -x.y, -x.z);
    y.x *= -1;
    z.x *= -1;
  }
  const hand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).premultiply(arm.clone().invert());
  return { arm, hand };
});
function flapping(m, dt, air, pose) {
  const t = m.dog.time;
  m.open = (m.open ?? 0) + ((air ? 1 : pose === 'happy' || pose === 'beg' ? 0.75 : 0) - (m.open ?? 0)) * min(1, dt * 7);
  const o = m.open;
  const beat = sin(t * m.dog.beat) * o;
  for (const w of m.wings) {
    const { side, hand, flap } = w.userData;
    const shut = FOLDED[side < 0 ? 0 : 1];
    q0.setFromEuler(turnTo.set(0, side * 0.12, side * (0.1 + beat * 0.62), 'YXZ'));
    w.quaternion.copy(shut.arm).slerp(q0, o);
    q1.setFromEuler(turnTo.set(0, side * 0.05, side * (-max(0, cos(t * m.dog.beat)) * 0.5 * o + 0.06), 'YXZ'));
    hand.quaternion.copy(shut.hand).slerp(q1, o);
    hand.scale.set(lerp(0.88, 1, o), 1, lerp(0.3, 1, o));
    flap.visible = o > 0.5;
  }
}

// ---------------------------------------------------------------- a rabbit

const RABBITS = {
  white: { name: 'white', palette: ['#ece8e0', '#f7f5f0', '#d8d2c6', '#efe9de'], eye: '#4a3a34' },
  cream: { name: 'pet-cream', palette: ['#e2c9a2', '#f6ecdc', '#c6a679', '#ead6b6'], eye: '#3a2416' },
  brown: { name: 'wild', palette: ['#8b7458', '#e6ddcc', '#5a4737', '#a9845c'], eye: '#2a1a10' },
  gray: { name: 'grey', palette: ['#84827f', '#dcd9d3', '#565452', '#96928c'], eye: '#241a14' },
  charcoal: { name: 'dutch', palette: ['#2a2523', '#f0ede6', '#1b1716', '#2a2523'], eye: '#1c120d', dutch: true },
  // (Nothing is pink: a lilac's as near as fur comes.)
  pink: { name: 'pet-lilac', palette: ['#c7aaa6', '#f1e4e0', '#a58884', '#d4bab4'], eye: '#4a3340' },
};

// ---------------------------------------------------------------- birds

// (Down, shorter about the eyes and at the root of the bill.)
const faceDown = (long, eye, bill) => (v) => long * ss(eye[3] * 0.9, eye[3] * 3.2, Math.hypot(abs(v.x) - eye[0], v.y - eye[1], v.z - eye[2])) * (1 - 0.75 * ss(bill * 0.72, bill, v.z));
const paintOf = (palette, long, colour, o = {}) => ({ palette, dither: 0.6, fur: { cell: 0.013, stretch: 4, locks: 0.3, rough: 0.92, fine: 0.7 }, droop: 0.2, swirl: 1.2, lie: 0.7, long: typeof long === 'function' ? long : () => long, colour, ...o });
const DUCKLINGS = { yellow: ['#e0bb4c', '#f1d983', '#7a6235'], cream: ['#e6d3a8', '#f6ecd2', '#a08c62'], white: ['#efe9da', '#fbf8f0', '#d6ccb4'], brown: ['#8d7346', '#dcbd66', '#57452b'] };
function duckling(coat) {
  const c = DUCKLINGS[coat] ?? DUCKLINGS.yellow;
  const wild = coat === 'brown';
  return fowl({
    key: `duckling-${coat}`,
    size: 0.24,
    stand: 0.44,
    walks: true,
    look: 0.8,
    dip: 0.5,
    floats: -0.07,
    body: pelt('duckling', coat, () => ({
      cell: 0.036,
      parts: [
        new Blob([0, 0, 0.02], [0.27, 0.25, 0.36], { tag: 'back', k: 0.1, hair: [0, -0.35, -0.9] }),
        new Cone([0, 0.02, -0.22], [0, 0.1, -0.42], 0.17, 0.05, { tag: 'rump', k: 0.1, flow: 1 }),
        new Cone([0, 0.08, 0.2], [0, 0.34, 0.33], 0.18, 0.125, { tag: 'neck', k: 0.12, flow: -1 }),
        ...[-1, 1].map((side) => new Blob([side * 0.24, 0.03, 0.0], [0.045, 0.09, 0.17], { tag: 'wing', side, k: 0.025, hair: [0, -0.2, -1] })),
      ],
    }), paintOf(c, 0.095, (v, set) => (set(1, ss(0.02, -0.15, v.y) * 0.9 + (v.tag.neck ?? 0) * 0.4), set(2, wild ? ss(0.02, 0.12, v.y) * ss(0.36, 0.2, v.z) * 0.95 : ss(0.12, 0.3, v.y) * ss(0.15, -0.2, v.z) * 0.35)))),
    head: pelt('duckling-head', coat, () => ({ cell: 0.03, parts: [new Blob([0, 0.05, 0.03], [0.155, 0.15, 0.175], { tag: 'crown', k: 0.05, hair: [0, 0.1, -1] }), new Blob([0, 0.0, 0.1], [0.11, 0.09, 0.12], { tag: 'cheek', k: 0.06, hair: [0, 0, -1] })] }), paintOf(c, faceDown(0.055, [0.136, 0.07, 0.125, 0.032], 0.2), (v, set) => (set(1, ss(0.06, -0.02, v.y) * 0.8), wild && set(2, ss(0.09, 0.13, v.y) + ss(0.022, 0.012, abs(v.y - 0.055 - v.z * 0.05)) * ss(0.05, 0.1, abs(v.x)))))),
    neck: [0.4, 0.35],
    eye: [0.136, 0.07, 0.13, 0.032],
    beak: { at: [0.005, 0.18], len: 0.26, r: 0.082, hook: -0.1, flat: 1.3, deep: 0.62, color: wild ? '#6d5f4c' : '#d98f45', down: 0.12 },
    rump: [0.1, -0.4],
    legs: { x: 0.03, high: 0.07, r: 0.0065, toe: 0.044, web: true, color: wild ? '#6b5a3c' : '#d48a3f' },
    height: 0.3,
    shadow: 0.13,
    rate: 20,
  });
}

// An emperor's chick: silver down, a black head and a white face. (The coat
// tints its down, no more than down can be.)
const CHICKS = { charcoal: '#8d9096', blue: '#8a9bb0', gray: '#a9a9a6', brown: '#a08f7c', lavender: '#a39bb0', mint: '#9bafa3' };
function pup(coat) {
  const grey = CHICKS[coat] ?? CHICKS.charcoal;
  const tone = new THREE.Color(grey);
  const palette = [grey, `#${tone.clone().lerp(new THREE.Color('#e9e8e4'), 0.55).getHexString()}`, '#19191c', '#f1f0ec'];
  const scale = 0.44;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const pivot = new THREE.Group();
  pivot.scale.setScalar(scale);
  body.add(pivot);
  const fur = { cell: 0.0125, stretch: 4.2, locks: 0.34, rough: 0.92, fine: 0.75 };
  const wear = (shape, sculpt, long, colour, k = 1, to = pivot) => {
    const o = pelt(shape, coat, sculpt, { palette, dither: 0.5, fur, droop: 0.45, swirl: 1.1, lie: 0.7, long: typeof long === 'function' ? long : () => long, colour });
    to.add(worn(o, scale * k));
  };
  wear('penguin-chick', () => ({ cell: 0.036, parts: [new Cone([0, 0.22, -0.02], [0, 0.44, 0], 0.23, 0.25, { tag: 'body', k: 0.1, hair: [0, -1, 0] }), new Cone([0, 0.46, 0], [0, 0.68, 0.02], 0.24, 0.16, { tag: 'body', k: 0.1, hair: [0, -1, 0] }), new Cone([0, 0.16, -0.17], [0, 0.07, -0.26], 0.09, 0.03, { tag: 'tail', k: 0.06 })] }), 0.062, (v, set) => set(1, ss(0.02, 0.2, v.z) * 0.75));
  const head = new THREE.Group();
  head.position.set(0, 0.79, 0.03);
  pivot.add(head);
  wear('penguin-chick-head', () => ({ cell: 0.026, parts: [new Blob([0, 0.06, 0.02], [0.15, 0.142, 0.155], { tag: 'head', k: 0.04, hair: [0, -0.3, -1] })] }), faceDown(0.028, [0.112, 0.075, 0.108, 0.022], 0.17), (v, set) => {
    set(2, 1);
    // Its white face, round each eye and under its chin.
    set(3, ss(0.098, 0.075, Math.hypot((abs(v.x) - 0.088) * 0.85, (v.y - 0.05) * 0.85, max(0, 0.02 - v.z) * 0.9)) * ss(-0.03, 0.01, v.z));
    set(3, ss(-0.01, -0.05, v.y) * ss(-0.02, 0.03, v.z));
  }, 0.5, head);
  const b = new THREE.Mesh(geo('penguin-chick-beak', () => tube((t) => [0, 0.042 - 0.026 * t * t, 0.14 + 0.115 * t], 0.03, 0.005, 10, 10)), solid.horn('#1f1d22', 0.4));
  head.add(b);
  const eyes = new THREE.Group();
  eyes.position.y = 0.075;
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(geo('penguin-chick-eye', () => solid.ball([0, 0, 0], [0.02, 0.023, 0.023])), solid.skin('#0b0909', 0.12));
    e.position.set(side * 0.114, 0, 0.112);
    eyes.add(e);
  }
  head.add(eyes);
  const flippers = [-1, 1].map((side) => {
    const f = new THREE.Group();
    f.position.set(side * 0.2, 0.62, 0);
    f.userData = { side, wing: side };
    wear(`penguin-chick-flipper${side}`, () => ({ cell: 0.022, mirrored: false, parts: [new Cone([side * 0.01, 0, 0], [side * 0.06, -0.3, -0.01], 0.06, 0.036, { flat: 0.4, tag: 'fin', k: 0.02 })] }), 0.026, () => {}, 0.4, f);
    pivot.add(f);
    return f;
  });
  const feet = [-1, 1].map((side) => {
    const f = new THREE.Group();
    f.position.set(side * 0.045, 0.02, 0.02);
    f.userData = { side };
    f.add(new THREE.Mesh(geo('penguin-chick-foot', () => solid.join([solid.ball([0, -0.006, 0.022], [0.028, 0.014, 0.044]), ...[-0.4, 0, 0.4].map((q) => tube((t) => [sin(q) * (0.022 + 0.04 * t), -0.006, 0.036 + cos(q) * 0.04 * t], 0.0105, 0.006, 4, 7))])), solid.skin('#2b292c', 0.7)));
    body.add(f);
    return f;
  });
  return { group: g, body, pivot, head, eyes, flippers, feet, height: 0.44, shadow: 0.17, pick: 0.3, center: 0.22, live: toddle };
}
// Rocking from foot to foot; gliding on its tummy; paddling; asleep on its feet.
function toddle(m, dt, state, moving) {
  const t = m.time;
  const { pivot, head, flippers, feet, body } = m;
  body.position.y = 0;
  body.rotation.set(0, 0, 0);
  pivot.rotation.set(0, 0, 0);
  pivot.position.y = 0;
  head.rotation.set(0, 0, 0);
  let out = 0.06 + max(0, sin(t * 0.6)) ** 8 * 0.5;
  const go = moving && state !== 'swim';
  if (state === 'slide') {
    pivot.rotation.x = 1.42;
    pivot.position.set(0, 0.085, -0.1);
    head.rotation.x = -1.1;
    out = 0.9;
  } else {
    pivot.position.z = 0;
    if (state === 'swim') {
      pivot.rotation.x = 0.95;
      pivot.position.set(0, -0.05 + sin(t * 2.4) * 0.012, -0.08);
      head.rotation.x = -0.8;
      out = 0.6 + sin(t * 9) * 0.4;
    } else if (go) {
      m.walk = (m.walk ?? 0) + dt * (9 + min(m.hs, 9) * 1.3);
      body.rotation.z = sin(m.walk) * 0.17;
      pivot.rotation.y = sin(m.walk) * 0.12;
      body.position.y = abs(sin(m.walk)) * 0.012;
      out = 0.42;
    } else if (state === 'happy') {
      body.position.y = abs(sin(t * 9)) * 0.06;
      out = 0.7 + sin(t * 20) * 0.5;
      head.rotation.x = -0.25;
    } else if (state === 'eat') {
      pivot.rotation.x = 0.5;
      head.rotation.x = 0.35 + max(0, sin(t * 9)) * 0.35;
    } else if (state === 'sleep') head.rotation.x = 0.5;
    else head.rotation.set(sin(t * 0.7) * 0.08, sin(t * 0.45 + m.id) * 0.7, 0);
  }
  for (const f of flippers) f.rotation.z = f.userData.side * out;
  feet.forEach((f, i) => {
    f.visible = state !== 'swim' && state !== 'slide';
    f.position.y = 0.02 + (go ? max(0, sin(m.walk + (i ? 0 : PI))) * 0.022 : 0);
    f.position.z = 0.02 + (go ? cos(m.walk + (i ? 0 : PI)) * 0.03 : 0);
  });
  m.eyes.scale.y = state === 'sleep' || sin(t * 0.8 + m.id) > 0.995 ? 0.12 : 1;
}

// Parrots: an Amazon, a blue-and-gold macaw, a scarlet macaw and a sun conure.
const PARROTS = {
  green: { palette: ['#4e8a35', '#7fae42', '#d7b53a', '#2f6a5a'], head: (v, set) => (set(2, ss(0.03, 0.12, v.z) * ss(0.0, 0.08, v.y)), set(3, ss(0.13, 0.19, v.z) * ss(0.03, 0.1, v.y))), body: (v, set) => set(1, ss(0.05, -0.25, v.y)), wing: { sec: [[0, '#2f6a35'], [0.7, '#3d7f3a'], [1, '#2a4f8a']], pri: [[0, '#27553a'], [0.5, '#2a4a86'], [1, '#1c2440']], cov: [[0, '#3f7d31'], [1, '#5d983c']], small: [[0, '#4e8a35'], [1, '#6fa340']], bone: '#4e8a35' }, tail: [[0, '#3f7d31'], [0.8, '#7fae42'], [1, '#c9b43a']], beak: '#4a4340', long: 0.62, eye: '#c9782a' },
  blue: { palette: ['#2c74b8', '#d8a22c', '#f0ece2', '#1f5f8f'], head: (v, set) => (set(3, ss(0.12, 0.18, v.z) * ss(0.02, 0.08, v.y) * 0.5), set(2, ss(0.085, 0.05, Math.hypot(v.y - 0.03, (v.z - 0.12) * 0.8)) * ss(0.06, 0.1, abs(v.x)))), body: (v, set) => set(1, ss(-0.02, 0.14, v.z) + ss(0.0, -0.12, v.y)), wing: { sec: [[0, '#1d4f8f'], [1, '#2c74b8']], pri: [[0, '#1c4a86'], [1, '#17305f']], cov: [[0, '#2766a6'], [1, '#3a87c8']], small: [[0, '#2c74b8'], [1, '#4a97d2']], bone: '#2c74b8' }, tail: [[0, '#1d4f8f'], [1, '#2c74b8']], beak: '#1c1a1c', long: 1.3, eye: '#d8c98a' },
  red: { palette: ['#b3222a', '#c9363a', '#f0e9dd', '#8d161f'], head: (v, set) => set(2, ss(0.085, 0.05, Math.hypot(v.y - 0.03, (v.z - 0.12) * 0.8)) * ss(0.06, 0.1, abs(v.x))), body: (v, set) => (set(1, ss(0.05, -0.2, v.y) * 0.6), set(3, ss(0.6, 0.8, v.noise(14)) * 0.4)), wing: { sec: [[0, '#1d4f8f'], [1, '#2766a6']], pri: [[0, '#1c4a86'], [1, '#17305f']], cov: [[0, '#d2a52e'], [0.75, '#dfb63c'], [1, '#3d7f3a']], small: [[0, '#b3222a'], [1, '#c9363a']], bone: '#b3222a' }, tail: [[0, '#a51f28'], [0.7, '#b3222a'], [1, '#2766a6']], beak: '#d9cbb0', long: 1.4, eye: '#d8c98a' },
  yellow: { palette: ['#dba62a', '#d4652a', '#e8c548', '#5f9440'], head: (v, set) => set(1, ss(0.0, 0.13, v.z) * 0.9 + ss(0.05, -0.05, v.y) * 0.4), body: (v, set) => (set(1, ss(0.05, -0.18, v.y) * ss(-0.1, 0.1, v.z) * 0.85), set(2, ss(0.1, 0.25, v.y) * 0.5)), wing: { sec: [[0, '#4f8a3a'], [1, '#2f5f7a']], pri: [[0, '#3f7a3a'], [1, '#1f3f5a']], cov: [[0, '#dba62a'], [0.6, '#cfae38'], [1, '#5f9440']], small: [[0, '#dba62a'], [1, '#e8c548']], bone: '#dba62a' }, tail: [[0, '#8f9a3a'], [1, '#3a6a7a']], beak: '#1f1c1c', long: 0.85, eye: '#5a4632' },
};
// A parrot's bill: short, deep and hooked, the lower half shut inside it.
function hookedBill(hex) {
  const g = new THREE.Group();
  const horn = solid.skin(hex, 0.38);
  const upper = new THREE.Mesh(geo('parrot-bill', () => sheet(28, 22, (u, v) => {
    // Along an arc from its brow over and down to its point.
    const a = v * 2.05;
    const R = 0.098;
    const w = 0.062 * (1 - v ** 2.2) ** 0.62 + 0.0008;
    const c = [0, 0.07 - R + cos(a) * R, 0.012 + sin(a) * R * 1.08];
    const q = u * TAU;
    const n = [0, cos(a), sin(a)];
    const deep = w * lerp(1.0, 0.8, v);
    return [-sin(q) * w * 0.82, c[1] + n[1] * cos(q) * deep, c[2] + n[2] * cos(q) * deep];
  }, { round: true })), horn);
  const lower = new THREE.Mesh(geo('parrot-bill-low', () => solid.ball([0, -0.062, 0.035], [0.043, 0.036, 0.05])), horn);
  const cere = new THREE.Mesh(geo('parrot-cere', () => solid.ball([0, 0.056, 0.006], [0.046, 0.024, 0.026])), solid.skin('#d8d2c8', 0.7));
  g.add(upper, lower, cere);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}
function parrot(coat) {
  const k = PARROTS[coat] ?? PARROTS.green;
  const key = `parrot-${coat}`;
  const paint = (colour, long) => ({ palette: k.palette, dither: 0.25, fur: DOWN, droop: 0.05, long: typeof long === 'function' ? long : () => long, colour });
  const bird = fowl({
    key,
    size: 0.3,
    stand: 0.42,
    lean: -0.62,
    hang: -1.02,
    level: 0.08,
    tailUp: 0.1 + max(0, k.long - 0.6) * 0.75,
    look: 0.8,
    beat: 0.75,
    body: pelt('parrot', coat, () => ({
      cell: 0.032,
      parts: [
        new Cone([0, 0.02, -0.42], [0, 0.02, 0.08], 0.09, 0.2, { tag: 'back', k: 0.1, flow: -1 }),
        new Blob([0, -0.03, 0.1], [0.2, 0.205, 0.28], { tag: 'breast', k: 0.1, hair: [0, -0.3, -1] }),
        new Cone([0, 0.06, 0.22], [0, 0.2, 0.36], 0.165, 0.14, { tag: 'neck', k: 0.1, flow: -1 }),
        ...[-1, 1].map((side) => new Cone([side * 0.08, -0.14, -0.06], [side * 0.08, -0.26, -0.12], 0.07, 0.04, { tag: 'thigh', side, k: 0.05 })),
      ],
    }), paint(k.body, 0.03)),
    head: pelt('parrot-head', coat, () => ({
      cell: 0.024,
      parts: [
        new Blob([0, 0.06, 0.04], [0.135, 0.14, 0.165], { tag: 'crown', k: 0.05, hair: [0, 0.1, -1] }),
        new Blob([0, 0.02, 0.1], [0.105, 0.105, 0.105], { tag: 'cheek', k: 0.05, hair: [0, -0.2, -1] }),
      ],
    }), paint(k.head, faceDown(0.02, [0.118, 0.08, 0.11, 0.028], 0.2))),
    neck: [0.24, 0.38],
    eye: [0.12, 0.08, 0.112, 0.027, k.eye],
    wing: { arm: 0.42, hand: 0.36, sec: 0.36, pri: 0.62, w: 0.115, n: [8, 9], out: 1.15, colors: k.wing, bone: k.wing.bone, thick: 0.045 },
    shoulder: [0.16, 0.14, 0.12],
    shut: { long: 0.8, high: 0.34, round: 0.225, at: [0.03, 0.14], tilt: 0 },
    rump: [0.03, -0.4],
    tail: { n: 9, len: k.long, w: 0.085, spread: 0.1, short: 0.5, stops: k.tail },
    legs: { x: 0.03, high: 0.07, r: 0.0085, toe: 0.04, color: '#7d766e' },
    height: 0.42,
    shadow: 0.13,
    rate: 17,
  });
  const bill = hookedBill(k.beak);
  bill.position.set(0, 0.03, 0.168);
  bird.head.add(bill);
  return bird;
}

// A long-tailed tit of the snowy north: a ball of white with a long black tail.
const TITS = { white: ['#f4f2ed', '#ffffff', '#c98f86', '#3a3432'], pink: ['#f1e6e2', '#fbf4f1', '#cf8f8a', '#4a3a3a'], cream: ['#f1e7d3', '#fbf6ea', '#c9a07a', '#43372c'] };
function longTail(coat) {
  const palette = TITS[coat] ?? TITS.white;
  const fur = { cell: 0.018, stretch: 4.4, locks: 0.3, rough: 0.92, fine: 0.65 };
  const paint = (long, colour) => ({ palette, dither: 0.35, fur, droop: 0.1, swirl: 0.9, lie: 0.75, long: typeof long === 'function' ? long : () => long, colour });
  return fowl({
    key: `longtail-${coat}`,
    size: 0.21,
    stand: 0.42,
    lean: -0.32,
    level: 0.1,
    tailUp: 0.05,
    body: pelt('longtail', coat, () => ({
      cell: 0.034,
      parts: [
        new Blob([0, 0.0, 0.0], [0.29, 0.3, 0.33], { tag: 'back', k: 0.12, hair: [0, -0.3, -1] }),
        new Blob([0, -0.05, 0.1], [0.26, 0.26, 0.26], { tag: 'breast', k: 0.1, hair: [0, -0.6, -0.8] }),
        new Cone([0, 0.1, 0.16], [0, 0.24, 0.27], 0.22, 0.19, { tag: 'neck', k: 0.12, flow: -1 }),
      ],
    }), paint(0.075, (v, set) => (set(1, ss(0.0, 0.25, v.z)), set(2, ss(0.06, 0.16, v.y) * ss(0.02, -0.12, v.z) * ss(0.2, 0.08, abs(v.x)) * 0.55), set(3, ss(0.12, 0.2, v.y) * ss(0.07, -0.02, v.z) * ss(0.07, 0.04, abs(v.x)) * 0.9)))),
    head: pelt('longtail-head', coat, () => ({ cell: 0.028, parts: [new Blob([0, 0.05, 0.03], [0.21, 0.2, 0.215], { tag: 'crown', k: 0.05, hair: [0, 0.1, -1] })] }), paint(faceDown(0.055, [0.172, 0.06, 0.165, 0.033], 0.23), (v, set) => set(1, ss(0.0, 0.1, v.z)))),
    neck: [0.24, 0.28],
    eye: [0.172, 0.06, 0.168, 0.033],
    beak: { at: [0.02, 0.222], len: 0.1, r: 0.036, hook: 0.1, flat: 0.8, color: '#1d1b1c', down: 0.12 },
    wing: { arm: 0.34, hand: 0.3, sec: 0.32, pri: 0.56, w: 0.11, n: [6, 8], out: 1.2, colors: { sec: [[0, '#2a2624'], [0.7, '#3a3432'], [1, '#efece6']], pri: '#231f1e', cov: [[0, '#2f2a28'], [1, '#4a403c']], small: [[0, palette[2]], [1, '#e9ddd6']], bone: palette[0] }, bone: palette[0], thick: 0.045 },
    shoulder: [0.2, 0.12, 0.08],
    shut: { long: 0.62, high: 0.3, round: 0.3, at: [0.0, 0.08], tilt: 0 },
    rump: [0.04, -0.28],
    tail: { n: 9, len: 1.15, w: 0.062, spread: 0.1, short: 0.4, stops: [[0, '#221f1e'], [1, '#1a1817']], outer: '#eceae4' },
    legs: { x: 0.026, high: 0.072, r: 0.0042, toe: 0.03, color: '#2f2826' },
    height: 0.3,
    shadow: 0.12,
    rate: 30,
  });
}

// A bird or a rabbit doing what a pet does (shared/pets.js petPose), by what
// such an animal does by itself (its live()) and what the whole of it does.
const STATE = { walk: 'idle', run: 'idle', spin: 'idle', sit: 'idle', perch: 'idle', lie: 'idle', beg: 'happy', jump: 'happy', nap: 'sleep', hover: 'fly', roll: 'idle' };
function byItself(kind, parts, ring) {
  const m = { ...parts, id: 0, time: Math.random() * 10, hs: 0, vy: 0, turn: 0, hopPhase: 0, headRest: 0 };
  const { group } = parts;
  // (Turned as a whole about its middle: over, and round.)
  const turn = new THREE.Group();
  const mid = parts.height * 0.42;
  turn.position.y = mid;
  const inner = new THREE.Group();
  inner.position.y = -mid;
  turn.add(inner);
  for (const c of [...group.children]) inner.add(c);
  group.add(turn);
  const out = { group, body: parts.body, roll: turn, head: parts.head, eyes: parts.eyes, legs: [], ears: [], tail: null, band: ring, height: parts.height, pick: max(0.2, parts.height * 0.6) };
  let last = null;
  const { lean, tailUp } = parts.bird ?? {};
  out.play = (dt, pose, o) => {
    // (Upright on a head or an arm, its tail hanging down behind it.)
    if (parts.bird?.hang) Object.assign(parts.bird, pose === 'perch' ? { lean: parts.bird.hang, tailUp: 0.05 } : { lean, tailUp });
    m.time += dt;
    m.hs = o.hs;
    m.vy = o.vy;
    const yaw = group.rotation.y;
    if (last !== null && dt > 0) {
      const d = yaw - last - TAU * Math.floor((yaw - last + PI) / TAU);
      m.turn += (d / dt - m.turn) * min(1, dt * 6);
    }
    last = yaw;
    const moving = pose === 'walk' || pose === 'run' || pose === 'spin';
    const state = pose === 'slide' && kind !== 'penguin' ? 'swim' : STATE[pose] ?? pose;
    m.body.position.y = 0;
    m.body.rotation.set(0, 0, 0);
    // (Its head level, however it leans.)
    m.head.rotation.set(state === 'fly' ? 0 : -(parts.bird?.lean ?? 0) * 0.85, 0, 0);
    parts.live(m, dt, state, moving, state === 'fly' ? 1 : 0);
    const k = clamp((o.since - 0.15) / 1.3);
    const e = k * k * (3 - 2 * k);
    turn.rotation.set(pose === 'roll' ? e * TAU : 0, pose === 'spin' ? e * TAU * 2 : 0, 0);
    turn.position.y = mid + (pose === 'roll' ? sin(e * PI) * 0.24 : pose === 'beg' ? abs(sin(m.time * 8)) * 0.03 : 0) - (pose === 'lie' || pose === 'sleep' || pose === 'nap' ? mid * (kind === 'bunny' ? 0 : 0.12) : 0);
  };
  return out;
}

// What a player's shirt colours on one: a ring on a bird's leg, a ribbon
// round a rabbit's neck.
function ringOn(kind, parts, color) {
  const material = ownOf(stuff('#ff6f6f', 'plastic', { painted: false }));
  material.userData = { ...stuff('#ff6f6f', 'plastic', { painted: false }).userData };
  material.color.set(color);
  const put = (to, r, th, at, tip = 0, wide = 1) => {
    const o = new THREE.Mesh(geo(`pet-ring|${r}|${th}`, () => new THREE.TorusGeometry(r, th, 10, 36).rotateX(PI / 2)), material);
    o.position.set(...at);
    o.rotation.x = tip;
    o.scale.x = wide;
    o.castShadow = true;
    to.add(o);
  };
  if (kind === 'bunny') put(parts.pivot, 0.062, 0.0055, [0, 0.036, 0.152], 0.8);
  else if (kind === 'penguin') put(parts.flippers[1], 0.082, 0.01, [0.028, -0.12, 0], 0, 0.62);
  else if (parts.legs?.isObject3D) {
    const { x, high, r } = parts.bird.legs;
    put(parts.legs, r * 1.3, r * 0.42, [x, high * 0.4, -0.008]);
  }
  return material;
}

const BIRDS = { duckling, penguin: pup, parrot, tit: longTail };
export function realPet(kind, coat, collar) {
  if (QUADS[kind]) return onLegs(kind, coat, collar);
  const parts = kind === 'bunny' ? rabbit(RABBITS[coat] ?? RABBITS.white) : BIRDS[kind]?.(coat);
  return parts ? byItself(kind, parts, ringOn(kind, parts, collar)) : null;
}
