// The four-footed animals of a Real Island: horses, cows, sheep, deer and
// all the ones a player can ask for out of the toy box, down to an elephant,
// each a breed of the sculpted, furred and jointed rig the dogs have
// (render/dog-model.js), with the hoofs, horns, manes and trunks of its own.
// Everything in heights at the shoulders, facing +z.
import * as THREE from '../../../vendor/three.module.js';
import { geo, glowSprite } from '../toon.js';
import { DogRig } from '../dog-model.js';
import { defineBreed, DOUBLE, SHORT, SLEEK, chestPatch, crest, earsOf, legsBelow, saddle, snout, tailTip, under } from '../dog-breeds.js';
import { smooth as ss } from '../dog-sculpt.js';
import { stuff } from './body.js';
import { hairMaterial, locks, rand } from './hair.js';
import { solid, tube } from './pelt.js';

// ---------------------------------------------------------------- ways

// What a grazing animal does where a dog would bow, pant or beg: its head
// down to the grass (nk, hx: how far its neck and head bend for it to reach),
// a slow look about, a toss of its head when it is glad.
const grazer = ({ nk = 1.7, hx = 0.35, lie = 0.35 } = {}) => (pose, w, rig, glance) => {
  const t = rig.time;
  w.mouth = 0;
  w.tongue = 0;
  // Its tail hangs, and flicks now and then.
  const flick = Math.max(0, Math.sin(t * 0.55 + rig.seed)) ** 6;
  rig.wag = { rate: 5, size: 0.05 + flick * 0.4 };
  w.tail = pose === 'run' ? 0.75 : 0.42;
  w.ear = 0;
  if (pose === 'eat') {
    // Cropping: small tugs, a step of its jaw.
    Object.assign(w, { nk, hx: hx + Math.sin(t * 3.2) * 0.05, fz: 0.06, mouth: Math.max(0, Math.sin(t * 6.4)) * 0.16, hy: Math.sin(t * 0.5) * 0.25 });
    rig.bob = 0;
  } else if (pose === 'happy') {
    Object.assign(w, rig.stand());
    w.nk = -0.12 + Math.sin(t * 5) * 0.14;
    w.hx = Math.sin(t * 5 + 0.6) * 0.24;
    w.fy = Math.max(0, Math.sin(t * 5)) * 0.05;
    w.ft = 0.4 * Math.max(0, Math.sin(t * 5));
    w.tail = 0.7;
    rig.bob = Math.abs(Math.sin(t * 5)) * 0.02;
    rig.wag = { rate: 7, size: 0.3 };
  } else if (pose === 'nap' || pose === 'sleep') {
    w.nk = lie;
    w.hx = 0.2;
    w.hz = 0;
  } else if (pose === 'walk') {
    // Its head nods with its stride.
    w.nk = 0.1 + Math.sin(rig.phase * Math.PI * 4) * 0.035;
    w.hx = 0.04;
  } else if (pose === 'run') {
    w.nk = 0.22;
    w.hx = -0.18;
  } else if (pose === 'swim') {
    w.hx = -0.3;
    w.nk = -0.1;
  } else if (pose !== 'jump') {
    // Standing: looking about, then its head low, dozing.
    w.hy = glance * 0.8;
    w.nk = 0.12 + Math.sin(t * 0.21 + rig.seed) * 0.12;
  }
};
// A great cat or a bear: no wagging, no tongue out.
const hunter = ({ nk = 0.95, hx = 0.45 } = {}) => (pose, w, rig) => {
  const t = rig.time;
  w.mouth = 0;
  w.tongue = 0;
  rig.wag = { rate: 1.6, size: 0.16 };
  w.tail = 0.35;
  if (pose === 'eat') Object.assign(w, { nk, hx: hx + Math.sin(t * 5) * 0.05, mouth: Math.max(0, Math.sin(t * 7)) * 0.2 });
  if (pose === 'happy') {
    // A long stretch, its chest down, then up with a wide yawn.
    w.mouth = 0.25 + Math.max(0, Math.sin(t * 1.5)) * 0.55;
    w.ear = 0;
    rig.bob = 0;
  }
  if (pose === 'walk') w.nk = 0.22;
};

// ------------------------------------------------------------- hoofed

const HOOFED = { ...SLEEK, tail: 0.012, rough: 0.58, sheen: 0.42, cell: 0.0034, fine: 0.4 };

const HORSE = {
  size: 1.14,
  detail: 0.85,
  len: 1.05,
  elbow: 0.56,
  croup: 1.0,
  chestW: 0.135,
  waistW: 0.15,
  hipW: 0.155,
  tuck: 0.95,
  rump: 1.06,
  bone: 1.14,
  paw: 1.0,
  angle: 0.72,
  gaskin: 1.4,
  breast: 0.72,
  knee: 0.5,
  hockUp: 0.68,
  hoof: { r: 0.043 },
  neck: { len: 0.52, r0: 0.185, r1: 0.098, up: 0.88, flat: 0.52 },
  head: { len: 0.45, muzzle: 0.54, skullW: 0.08, skullH: 0.1, stop: 0.06, muzzleW: 0.057, muzzleH: 0.076, taper: 0.94, lobes: 0.7, flews: 0.1, noseW: 0.014, noseIn: 4, noseUp: 0.02, cheek: 1.15, brow: 0.7, pitch: 0.95, eyeX: 0.064, eyeY: 0.022, eyeZ: 0.86, eyeR: 0.022, eyeIn: 0.3, eyeOut: 1.12, eyeUp: 0.02, eyeHigh: 0.62, eyeLow: 0.34 },
  ear: { fine: true, type: 'prick', len: 0.12, wide: 0.034, x: 0.46, y: 0.9, z: 0.18, lean: 0.24, back: -0.02, point: 0.2, turn: 0.35, cup: 6 },
  tail: { type: 'saber', len: 0.3, r: 0.034, tipR: 0.018, set: 0.78 },
  fur: { ...HOOFED },
  poses: grazer({ nk: 1.92, hx: 0.3 }),
};
const HORSE_MANES = { bay: ['#191310', '#241a14'], chestnut: ['#8d6040', '#ab8360'], grey: ['#b9b9ba', '#8d8f93'], black: ['#0f0d0e', '#1d191b'], palomino: ['#e2d9c4', '#cbbd9e'], dun: ['#2a2018', '#4a3826'], white: ['#f4f1ec', '#dcd6cd'] };
const blazeOn = (v, w) => ss(w * 1.4, w * 0.7, Math.abs(v.fx) + (v.noise(30) - 0.5) * 0.01) * v.head * ss(-0.05, 0.08, v.fy);
const horseCoat = (palette, { socks = 0, points = 0, blaze = 0, dapple = 0, nose = '#2b2422', pad = '#2c2622', eye = '#1a0e08' } = {}) => ({
  palette,
  eye,
  nose,
  pad,
  lip: nose,
  rim: '#15100e',
  dither: 0.35,
  ...(dapple ? { pattern: 1, patScale: 9 } : {}),
  paint(v, set) {
    // Paler beneath and inside its legs, the sun on its back.
    set(1, under(v, -0.4, -0.95) * 0.5 + ss(0.06, 0.02, Math.abs(v.x)) * (v.tag.legU + v.tag.armU) * 0.5);
    if (points) set(2, (legsBelow(v, 0.4, 0.13) + snout(v, 0.45, 0.95) * 0.75 + earsOf(v) * 0.5) * points);
    else set(2, snout(v, 0.6, 1.0) * 0.5);
    if (dapple) set(3, (v.tag.torso + v.tag.thigh * 0.8 + v.tag.shoulder * 0.6) * 0.5);
    if (blaze) set(1, 0);
    if (blaze) set(3, blazeOn(v, blaze));
    if (socks) set(3, legsBelow(v, socks, 0.02) * (v.x > 0 === v.z > 0 ? 1 : 0.85));
  },
});
const HORSE_COATS = {
  bay: horseCoat(['#5d3a24', '#7d5a41', '#1c1512', '#e9e3d8'], { points: 1, blaze: 0.02 }),
  chestnut: horseCoat(['#77482c', '#976a4a', '#4f2f1e', '#ece6da'], { blaze: 0.045, socks: 0.17 }),
  grey: horseCoat(['#a7a8aa', '#c9c9c9', '#4d4e52', '#dcdcda'], { points: 0.75, dapple: 1 }),
  black: horseCoat(['#1b1718', '#2c2526', '#0e0c0d', '#ece7dd'], { blaze: 0.014 }),
  palomino: horseCoat(['#b18d5b', '#cfb48a', '#846544', '#eee8dc'], { blaze: 0.034, socks: 0.13 }),
  dun: horseCoat(['#9a7f5f', '#b9a184', '#382c22', '#e8e1d5'], { points: 0.9 }),
};
defineBreed('real-horse', { ...HORSE, coats: HORSE_COATS });
defineBreed('real-unicorn', {
  ...HORSE,
  size: 1.22,
  coats: { white: horseCoat(['#ece8e2', '#f7f4ef', '#cfc6c0', '#ffffff'], { nose: '#8d7a76', pad: '#a08c62', eye: '#26323f' }) },
});
defineBreed('real-zebra', {
  ...HORSE,
  neck: { ...HORSE.neck, len: 0.46, r0: 0.17, up: 0.84 },
  head: { ...HORSE.head, len: 0.45, skullW: 0.08 },
  ear: { ...HORSE.ear, len: 0.14, wide: 0.045, point: 0.6 },
  tail: { ...HORSE.tail, len: 0.42, r: 0.028 },
  fur: { ...HOOFED, standing: 0.085, droop: 0.05 },
  coats: {
    plains: {
      palette: ['#efe9dd', '#ddd3c0', '#1c1817', '#1f1a18'],
      nose: '#1d1817',
      pad: '#2a2422',
      eye: '#170d08',
      pattern: 5,
      patScale: 5.2,
      patAt: 0.02,
      dither: 0.12,
      paint(v, set) {
        set(1, under(v, -0.3, -0.8) * 0.5);
        set(3, 1 - under(v, -0.75, -1.05) * 0.9);
        set(2, snout(v, 0.62, 0.86));
      },
    },
  },
});

const COW = {
  size: 1.14,
  detail: 0.9,
  len: 1.24,
  elbow: 0.5,
  croup: 1.02,
  chestW: 0.165,
  waistW: 0.205,
  hipW: 0.185,
  tuck: 1.06,
  rump: 0.98,
  bone: 1.24,
  paw: 1.0,
  angle: 0.72,
  gaskin: 1.3,
  breast: 0.6,
  knee: 0.54,
  hockUp: 0.74,
  hoof: { r: 0.048, cloven: true },
  neck: { len: 0.42, r0: 0.175, r1: 0.118, up: 0.42, flat: 0.74 },
  head: { len: 0.48, muzzle: 0.5, skullW: 0.102, skullH: 0.106, stop: 0.06, muzzleW: 0.084, muzzleH: 0.09, taper: 1.0, lobes: 0.76, flews: 0.14, noseW: 0.06, noseIn: 0.85, noseUp: -0.12, cheek: 0.85, brow: 0.7, pitch: 0.78, eyeX: 0.088, eyeY: 0.018, eyeZ: 0.84, eyeR: 0.0225, eyeIn: 0.3, eyeOut: 1.1, eyeUp: 0.02, eyeHigh: 0.56, eyeLow: 0.36 },
  ear: { fine: true, type: 'prick', len: 0.19, wide: 0.058, x: 0.92, y: 0.42, z: 0.22, lean: 3.4, back: 0.25, point: 0.55, turn: 0.15, cup: 5 },
  tail: { type: 'whip', len: 0.72, r: 0.03, tipR: 0.012, set: 0.86 },
  fur: { ...HOOFED, body: 0.011, neck: 0.013, skull: 0.012, thigh: 0.01, shoulder: 0.01, rough: 0.72, sheen: 0.34, fine: 0.55 },
  poses: grazer({ nk: 1.35, hx: 0.5 }),
  // The fold of skin down its throat, and its bony hips.
  more(put, a) {
    const { Cone, Blob, CHEST, PELVIS, NECK1 } = a;
    put(new Cone([0, a.yC - a.rC * 0.55, a.zC + a.rC * 0.95], [0, a.yC + a.rC * 0.42, a.zC + a.rC * 1.6], 0.07, 0.05, { flat: 0.34, bone: NECK1 ?? CHEST, tag: 'throat', k: 0.09, reach: 0.06 }));
    for (const side of [-1, 1]) put(new Blob([side * a.hw * 0.72, a.yR + a.rR * 0.66, a.zR + a.rR * 0.5], [0.05, 0.035, 0.05], { bone: PELVIS, tag: 'torso', k: 0.07, reach: 0.05 }));
  },
};
const cowCoat = (palette, extra = {}) => ({
  palette,
  eye: '#160c08',
  nose: '#5b4a47',
  pad: '#4a3d33',
  lip: '#5b4a47',
  rim: '#1a1210',
  dither: 0.3,
  wet: 0.2,
  paint(v, set) {
    set(1, under(v, -0.45, -0.95) * 0.7 + snout(v, 0.62, 0.9) * 0.8 + ss(0.07, 0.02, Math.abs(v.x)) * (v.tag.legU + v.tag.armU) * 0.6);
    set(2, legsBelow(v, 0.16, 0.06) * 0.5 + tailTip(v, 0.8) + crest(v, 0.2) * 0.35);
  },
  ...extra,
});
defineBreed('real-cow', {
  ...COW,
  coats: {
    // A black and white dairy cow, no two with the same patches.
    holstein: cowCoat(['#efeae2', '#f7f3ec', '#efeae2', '#191516'], {
      nose: '#4a3b3b',
      pattern: 2,
      patScale: 2.7,
      patAt: 0.47,
      dither: 0.1,
      paint(v, set) {
        set(3, 1 - legsBelow(v, 0.42, 0.06) - under(v, -0.8, -1.0) * 0.6);
        set(3, v.head * ss(0.05, 0.09, Math.abs(v.fx)) + earsOf(v));
        set(0, blazeOn(v, 0.05) + tailTip(v, 0.7) + snout(v, 0.4, 0.6));
      },
    }),
    // A Korean yellow cow, all of a warm brown.
    hanwoo: cowCoat(['#94653f', '#bd9773', '#6b452a', '#e6dac6'], { nose: '#a07c70' }),
    jersey: cowCoat(['#94724e', '#cbb596', '#443325', '#e6dccb'], { nose: '#2f2726' }),
  },
});

const WOOL = { body: 0.085, chest: 0.09, neck: 0.08, throat: 0.08, shoulder: 0.085, thigh: 0.082, tail: 0.05, skull: 0.03, cheek: 0.012, muzzle: 0.004, lip: 0.003, chin: 0.004, ear: 0.006, armU: 0.05, armL: 0.005, legU: 0.05, legL: 0.005, paw: 0.002, cell: 0.0072, stretch: 1.6, locks: 0.62, lie: 0.35, droop: 0.2, curl: 1.1 };
defineBreed('real-sheep', {
  size: 0.7,
  len: 1.24,
  elbow: 0.46,
  croup: 1.0,
  chestW: 0.17,
  waistW: 0.19,
  hipW: 0.18,
  tuck: 1.0,
  rump: 1.0,
  bone: 1.05,
  paw: 1.0,
  angle: 0.75,
  breast: 0.8,
  knee: 0.52,
  hockUp: 0.7,
  hoof: { r: 0.042, cloven: true },
  neck: { len: 0.36, r0: 0.17, r1: 0.115, up: 0.72, flat: 0.86 },
  head: { len: 0.45, muzzle: 0.48, skullW: 0.096, skullH: 0.1, stop: 0.06, muzzleW: 0.06, muzzleH: 0.07, taper: 0.88, lobes: 0.6, flews: 0.08, noseW: 0.024, noseIn: 0.9, noseUp: 0, cheek: 0.8, brow: 0.6, pitch: 0.72, eyeX: 0.08, eyeY: 0.02, eyeZ: 0.86, eyeR: 0.022, eyeIn: 0.3, eyeOut: 1.05, eyeUp: 0.02, eyeHigh: 0.6, eyeLow: 0.36 },
  ear: { fine: true, type: 'prick', len: 0.15, wide: 0.044, x: 0.9, y: 0.42, z: 0.28, lean: 3.0, back: 0.1, point: 0.45, turn: 0.2, cup: 5 },
  tail: { type: 'saber', len: 0.24, r: 0.045, tipR: 0.036 },
  fur: { ...WOOL },
  poses: grazer({ nk: 1.35, hx: 0.45 }),
  coats: {
    // White wool; a black face and legs, or white ones.
    suffolk: { palette: ['#e4dccb', '#cfc4ae', '#1f1b1a', '#f2ecdf'], eye: '#b08a3c', nose: '#141110', pad: '#26201d', rim: '#0f0c0b', dither: 0.4, paint: (v, set) => (set(1, under(v) * 0.7), set(3, saddle(v, 0.3) * 0.4), set(2, v.tag.cheek + v.tag.muzzle + v.tag.lip + v.tag.chin + v.tag.skull * ss(0.12, 0.3, v.fz) + earsOf(v) + v.tag.armL + v.tag.legL + v.tag.paw)) },
    merino: { palette: ['#e9e1d0', '#d3c8b2', '#e8dccb', '#f4eee2'], eye: '#a87f38', nose: '#c89a8c', pad: '#5a4c3e', rim: '#6a5148', dither: 0.4, paint: (v, set) => (set(1, under(v) * 0.7 + legsBelow(v, 0.2) * 0.4), set(3, saddle(v, 0.3) * 0.5), set(2, v.tag.cheek + v.tag.muzzle + earsOf(v))) },
    brown: { palette: ['#5a4332', '#42301f', '#33241a', '#70553f'], eye: '#b08a3c', nose: '#1c1512', pad: '#26201d', dither: 0.5, paint: (v, set) => (set(1, under(v) * 0.6), set(3, saddle(v, 0.2) * 0.5), set(2, v.tag.cheek + v.tag.muzzle + v.tag.skull * 0.5 + earsOf(v) + v.tag.armL + v.tag.legL)) },
  },
});

defineBreed('real-reindeer', {
  size: 1.13,
  detail: 0.9,
  len: 1.14,
  elbow: 0.55,
  croup: 0.99,
  chestW: 0.135,
  waistW: 0.145,
  hipW: 0.14,
  tuck: 0.92,
  rump: 0.92,
  bone: 1.0,
  paw: 1.05,
  knee: 0.48,
  hockUp: 0.66,
  hoof: { r: 0.048, cloven: true },
  neck: { len: 0.42, r0: 0.155, r1: 0.098, up: 0.62, flat: 0.72 },
  head: { len: 0.44, muzzle: 0.54, skullW: 0.08, skullH: 0.082, stop: 0.1, muzzleW: 0.05, muzzleH: 0.054, taper: 0.95, lobes: 0.62, flews: 0.1, noseW: 0.03, noseIn: 0.8, noseUp: -0.05, cheek: 0.82, brow: 0.6, pitch: 0.7, eyeX: 0.068, eyeY: 0.02, eyeZ: 0.86, eyeR: 0.021, eyeIn: 0.3, eyeOut: 1.05, eyeHigh: 0.6, eyeLow: 0.36 },
  ear: { fine: true, type: 'prick', len: 0.13, wide: 0.044, x: 0.85, y: 0.6, z: 0.2, lean: 1.5, back: 0.1, point: 0.5, turn: 0.35, cup: 5 },
  tail: { type: 'bob', len: 0.13, r: 0.04, tipR: 0.03 },
  fur: { ...SHORT, body: 0.03, chest: 0.05, neck: 0.055, throat: 0.11, thigh: 0.026, shoulder: 0.028, tail: 0.05, armU: 0.015, legU: 0.015, locks: 0.14, droop: 0.5 },
  poses: grazer({ nk: 1.45, hx: 0.45 }),
  coats: {
    brown: { palette: ['#5f4635', '#c9bba6', '#3a2a20', '#e7dfd1'], eye: '#1a100a', nose: '#2b2320', pad: '#241d1a', dither: 0.5, paint: (v, set) => (set(2, legsBelow(v, 0.42, 0.12) * 0.8 + snout(v, 0.0, 0.4) * 0.5), set(1, (v.tag.neck + v.tag.throat) * 0.95 + v.tag.chest * 0.6), set(3, v.tag.throat * ss(0.2, -0.4, v.ny) * 0.8 + v.tag.tail + ss(-0.35, -0.46, v.z) * v.tag.torso * 0.8 + under(v, -0.7, -1.0) * 0.7 + legsBelow(v, 0.09, 0.02) * 0.6 + snout(v, 0.85, 1.0) * 0.6)) },
    grey: { palette: ['#8d8378', '#d9d2c6', '#5a5048', '#f0ebe2'], eye: '#1a100a', nose: '#3a302c', pad: '#2a2320', dither: 0.5, paint: (v, set) => (set(2, legsBelow(v, 0.42, 0.12) * 0.8 + snout(v, 0.0, 0.4) * 0.5), set(1, v.tag.neck + v.tag.throat + v.tag.chest * 0.6), set(3, v.tag.tail + ss(-0.35, -0.46, v.z) * v.tag.torso * 0.8 + under(v, -0.7, -1.0) * 0.7)) },
  },
});

defineBreed('real-giraffe', {
  size: 1.86,
  detail: 0.85,
  len: 0.86,
  elbow: 0.62,
  croup: 0.88,
  chestW: 0.115,
  waistW: 0.12,
  hipW: 0.115,
  tuck: 0.94,
  rump: 0.92,
  bone: 0.84,
  paw: 0.85,
  angle: 0.8,
  knee: 0.52,
  hockUp: 0.66,
  shank: 0.022,
  hoof: { r: 0.04, cloven: true },
  neck: { len: 0.72, r0: 0.128, r1: 0.056, up: 1.12, flat: 0.66 },
  head: { len: 0.27, muzzle: 0.56, skullW: 0.046, skullH: 0.05, stop: 0.12, muzzleW: 0.027, muzzleH: 0.031, taper: 0.82, lobes: 0.62, flews: 0.1, noseW: 0.008, noseIn: 4, noseUp: 0.02, cheek: 0.8, brow: 0.8, pitch: 0.5, eyeX: 0.041, eyeY: 0.012, eyeZ: 0.84, eyeR: 0.0145, eyeIn: 0.25, eyeOut: 1.05, eyeUp: 0.0, eyeHigh: 0.6, eyeLow: 0.34 },
  ear: { fine: true, type: 'prick', len: 0.075, wide: 0.022, x: 0.95, y: 0.5, z: 0.2, lean: 2.6, back: 0.2, point: 0.4, turn: 0.2, cup: 8, thick: 0.006 },
  tail: { type: 'whip', len: 0.4, r: 0.018, tipR: 0.008, set: 0.8 },
  fur: { ...HOOFED, standing: 0.05, droop: 0.05, cell: 0.0026 },
  poses: grazer({ nk: 0.75, hx: 0.05, lie: 0.05 }),
  coats: {
    masai: {
      palette: ['#d9bf90', '#eee0c2', '#5e3a20', '#7c4a22'],
      eye: '#130b07',
      nose: '#4a3a34',
      pad: '#3a2e26',
      pattern: 4,
      patScale: 8.5,
      patAt: 0.1,
      dither: 0.16,
      paint(v, set) {
        set(3, 1 - legsBelow(v, 0.3, 0.1) - under(v, -0.7, -1.0) * 0.6 - v.head * 0.75 - v.tag.ear);
        set(2, crest(v, 0.86) * 0.8 + tailTip(v, 0.75));
        set(1, legsBelow(v, 0.28, 0.08) * 0.7 + snout(v, 0.4, 0.8) * 0.6);
      },
    },
  },
});

defineBreed('real-camel', {
  size: 1.3,
  detail: 0.9,
  len: 1.02,
  elbow: 0.58,
  croup: 0.98,
  chestW: 0.135,
  waistW: 0.15,
  hipW: 0.125,
  tuck: 0.9,
  rump: 0.82,
  bone: 1.05,
  paw: 1.05,
  angle: 0.9,
  knee: 0.5,
  hockUp: 0.62,
  hoof: { r: 0.062, cloven: true },
  neck: { len: 0.56, r0: 0.13, r1: 0.075, up: 0.62, flat: 0.72 },
  head: { len: 0.38, muzzle: 0.52, skullW: 0.066, skullH: 0.066, stop: 0.12, muzzleW: 0.044, muzzleH: 0.05, taper: 0.92, lobes: 0.75, flews: 0.28, noseW: 0.012, noseIn: 3, cheek: 0.8, brow: 0.9, pitch: 0.2, eyeX: 0.058, eyeY: 0.02, eyeZ: 0.86, eyeR: 0.0195, eyeOut: 1.0, eyeUp: 0.0, eyeHigh: 0.3, eyeLow: 0.36 },
  ear: { fine: true, type: 'prick', len: 0.055, wide: 0.026, x: 0.8, y: 0.75, z: 0.14, lean: 0.9, back: 0.3, point: 0.6, turn: 0.4, cup: 6 },
  tail: { type: 'whip', len: 0.42, r: 0.022, tipR: 0.012, set: 0.6 },
  fur: { ...SHORT, body: 0.022, neck: 0.03, throat: 0.075, chest: 0.04, skull: 0.022, thigh: 0.016, shoulder: 0.028, armU: 0.03, locks: 0.24, droop: 0.4 },
  poses: grazer({ nk: 1.75, hx: 0.65 }),
  // One great hump.
  more(put, a) {
    put(new a.Blob([0, 1.04, a.zL + 0.05], [0.085, 0.2, 0.19], { bone: a.SPINE, tag: 'torso', k: 0.16, reach: 0.12, hair: [0, -0.6, -0.4] }));
  },
  coats: {
    sand: { palette: ['#b88e5c', '#d3b286', '#8a6238', '#e4cfab'], eye: '#1c100a', nose: '#4c3a30', pad: '#6a543c', dither: 0.6, paint: (v, set) => (set(2, saddle(v, 0.9) * 0.6 + v.tag.throat * 0.6 + crest(v, 0.4) * 0.5 + v.tag.skull * 0.25), set(1, under(v) * 0.5 + legsBelow(v, 0.45, 0.1) * 0.6)) },
  },
});

// -------------------------------------------------------- cats and bears

const CAT = {
  size: 1.02,
  len: 1.34,
  elbow: 0.5,
  croup: 0.98,
  chestW: 0.145,
  waistW: 0.125,
  hipW: 0.135,
  tuck: 0.78,
  rump: 0.88,
  bone: 1.35,
  paw: 1.6,
  angle: 1.05,
  neck: { len: 0.28, r0: 0.15, r1: 0.12, up: 0.42 },
  head: { len: 0.43, muzzle: 0.33, skullW: 0.138, skullH: 0.112, stop: 0.36, muzzleW: 0.092, muzzleH: 0.077, taper: 0.98, lobes: 0.8, flews: 0.16, noseUp: 0.0, noseW: 0.034, noseIn: 0.86, cheek: 0.9, eyeX: 0.064, eyeY: 0.032, eyeR: 0.0235, eyeOut: 0.36, eyeHigh: 0.55, eyeLow: 0.45, eyeSink: 0.6, pitch: 0.14, chinUp: 0.16, chinIn: 0.45 },
  ear: { fine: true, type: 'prick', len: 0.05, wide: 0.058, x: 0.88, y: 0.72, z: 0.28, lean: 0.7, back: 0.05, point: 0.95, turn: 0.45, cup: 3.2 },
  // (The broad straight bridge of a big cat's nose.)
  more(put, a) {
    put(new a.Cone(a.H(0, a.my + a.mh * 1.15, a.SL * 0.8), a.H(0, a.my + a.mh * 0.72, a.HL - 0.045), 0.026, 0.023, { flat: 1.5, bone: a.HEAD, tag: 'muzzle', k: 0.03, reach: 0.03, hair: [0, 0.1, -1] }));
  },
  tail: { type: 'saber', len: 0.88, r: 0.04, tipR: 0.03 },
  poses: hunter(),
};
defineBreed('real-lion', {
  ...CAT,
  fur: { ...SLEEK, body: 0.011, neck: 0.05, throat: 0.06, chest: 0.03, shoulder: 0.014, skull: 0.014, cheek: 0.02, ear: 0.014, rough: 0.8, sheen: 0.3, droop: 0.6, lie: 1.0, locks: 0.32, cell: 0.0052 },
  coats: {
    tawny: { palette: ['#b5874f', '#dcc198', '#6b4020', '#8a5a2c'], eye: '#b8862c', nose: '#3a241f', pad: '#3a2a24', dither: 0.6, paint: (v, set) => (set(1, under(v, -0.15, -0.7) * 0.8 + snout(v, 0.2, 0.6) * 0.65 + legsBelow(v, 0.3) * 0.35 + v.tag.chin), set(2, (v.tag.neck + v.tag.throat) * 0.85 + v.tag.chest * 0.6 + tailTip(v, 0.88)), set(3, (v.tag.neck + v.tag.cheek * 0.5) * ss(0.35, 0.8, v.neckT) * 0.8)) },
  },
});
defineBreed('real-tiger', {
  ...CAT,
  size: 1.02,
  fur: { ...SHORT, body: 0.018, cheek: 0.05, throat: 0.035, neck: 0.024, tail: 0.02, rough: 0.78 },
  coats: {
    amur: {
      palette: ['#b4764a', '#ece3d4', '#1a1412', '#17120f'],
      eye: '#a98d2e',
      nose: '#8f5a50',
      rim: '#17110f',
      pad: '#3a2a26',
      pattern: 6,
      patScale: 5.4,
      patAt: 0.12,
      dither: 0.2,
      paint(v, set) {
        set(1, under(v, -0.25, -0.7) + v.tag.chin + v.tag.lip * 0.9 + v.tag.throat * 0.8 + v.tag.chest * 0.5 + v.tag.cheek * ss(0.0, -0.1, v.fy) + ss(0.06, 0.02, Math.abs(v.x)) * (v.tag.legU + v.tag.armU));
        set(1, ss(0.13, 0.08, v.browD) * v.head * 0.95 + ss(0.1, 0.06, v.eyeD) * ss(0.0, -0.03, v.eyeUp) * 0.9);
        // Black bars down its cheeks.
        set(2, v.tag.cheek * ss(0.55, 0.85, Math.sin((v.fz + v.fy * 0.35) * 62)) * ss(0.02, 0.06, Math.abs(v.fx) - 0.2) * ss(0.62, 0.5, v.fz) * 0.95);
        set(3, 0.93 * (1 - v.head) * (1 - v.tag.paw * 0.7) + v.tag.skull * ss(0.03, 0.07, v.fy) * 0.85 + v.tag.cheek * ss(0.05, 0.0, v.fz - 0.42) * 0.6);
        set(2, earsOf(v) * ss(0.0, -0.4, v.nz) * 0.9 + tailTip(v, 0.93));
      },
    },
  },
});

const BEAR = {
  size: 1.02,
  len: 1.24,
  elbow: 0.44,
  croup: 1.0,
  chestW: 0.2,
  waistW: 0.2,
  hipW: 0.2,
  tuck: 0.96,
  rump: 0.95,
  bone: 1.7,
  paw: 1.85,
  angle: 0.75,
  neck: { len: 0.3, r0: 0.18, r1: 0.13, up: 0.4, flat: 0.92 },
  head: { len: 0.47, muzzle: 0.42, skullW: 0.13, skullH: 0.11, stop: 0.26, muzzleW: 0.07, muzzleH: 0.066, taper: 0.86, flews: 0.08, noseW: 0.038, cheek: 0.75, eyeX: 0.066, eyeY: 0.034, eyeR: 0.0175, eyeOut: 0.4, eyeHigh: 0.55, pitch: 0.24, chinUp: 0.12, chinIn: 0.4 },
  ear: { fine: true, type: 'prick', len: 0.05, wide: 0.055, x: 0.82, y: 0.8, z: 0.2, lean: 0.4, back: 0.0, point: 0.95, turn: 0.4, cup: 3.4 },
  tail: { type: 'bob', len: 0.1, r: 0.04, tipR: 0.03 },
  fur: { ...DOUBLE, body: 0.06, chest: 0.065, neck: 0.06, throat: 0.06, shoulder: 0.06, thigh: 0.06, tail: 0.05, skull: 0.022, cheek: 0.03, armU: 0.055, armL: 0.05, legU: 0.055, legL: 0.05, paw: 0.03, ear: 0.026, muzzle: 0.007, lie: 1.1, locks: 0.24 },
  poses: hunter({ nk: 1.05, hx: 0.5 }),
};
defineBreed('real-polarbear', {
  ...BEAR,
  coats: { ivory: { palette: ['#ece4d0', '#f8f3e6', '#d5c8a6'], eye: '#150d09', nose: '#17120f', pad: '#1c1613', dither: 0.6, paint: (v, set) => (set(1, saddle(v, 0.2) * 0.6 + v.tag.skull * 0.4), set(2, under(v) * 0.5 + legsBelow(v, 0.15) * 0.4)) } },
});
defineBreed('real-panda', {
  ...BEAR,
  size: 0.98,
  len: 1.12,
  elbow: 0.42,
  neck: { len: 0.24, r0: 0.18, r1: 0.15, up: 0.5, flat: 0.95 },
  head: { len: 0.44, muzzle: 0.32, skullW: 0.165, skullH: 0.145, stop: 0.36, muzzleW: 0.068, muzzleH: 0.062, taper: 0.9, flews: 0.06, noseW: 0.034, cheek: 1.0, eyeX: 0.074, eyeY: 0.018, eyeR: 0.0175, eyeOut: 0.4, eyeHigh: 0.55, pitch: 0.2, chinUp: 0.12, chinIn: 0.4 },
  ear: { fine: true, type: 'prick', len: 0.075, wide: 0.075, x: 0.82, y: 0.86, z: 0.26, lean: 0.55, back: 0.0, point: 0.95, turn: 0.35, cup: 3.0 },
  fur: { ...BEAR.fur, cheek: 0.07, skull: 0.04, ear: 0.035 },
  coats: { giant: { palette: ['#ece6d8', '#f7f3ea', '#141214'], eye: '#120b08', nose: '#121010', pad: '#1a1615', dither: 0.4, paint: (v, set) => (set(1, saddle(v, 0.2) * 0.4), set(2, v.tag.armU + v.tag.armL + v.tag.legL + v.tag.legU + v.tag.thigh * ss(0.62, 0.45, v.y) + v.tag.paw + earsOf(v) + v.tag.shoulder * 0.95 + (v.tag.torso + v.tag.chest) * ss(0.16, 0.24, v.z) * ss(0.42, 0.34, v.z)), set(2, v.head * ss(1.12, 0.88, Math.hypot((v.eyeOut * 0.7 - v.eyeUp * 0.71 - 0.035) / 0.125, (v.eyeOut * 0.71 + v.eyeUp * 0.7) / 0.078, Math.max(0, v.eyeD - 0.16) * 20)))) } },
});

// --------------------------------------------------------- thick hides

const BARE = { body: 0, chest: 0, neck: 0, throat: 0, skull: 0, cheek: 0, muzzle: 0, lip: 0, chin: 0, ear: 0, tail: 0, thigh: 0, shoulder: 0, armU: 0, armL: 0, legU: 0, legL: 0, paw: 0, rough: 0.78, sheen: 0.4 };
const hide = (palette, scale, wide, extra = {}) => ({
  palette,
  pattern: 7,
  patScale: scale,
  patAt: wide,
  dither: 0,
  eye: '#24170e',
  nose: palette[2],
  lip: palette[2],
  pad: palette[2],
  rim: palette[3],
  wet: 0.6,
  paint(v, set) {
    set(1, saddle(v, 0.2) * 0.5 + v.tag.skull * 0.3 + v.noise(6) * 0.25);
    set(2, under(v) * 0.5 + legsBelow(v, 0.12) * 0.5);
    // The creases, wherever there are any.
    set(3, 0.4);
  },
  ...extra,
});
defineBreed('real-elephant', {
  size: 1.72,
  len: 1.06,
  elbow: 0.42,
  croup: 0.97,
  chestW: 0.2,
  waistW: 0.235,
  hipW: 0.2,
  tuck: 1.02,
  rump: 0.94,
  bone: 2.3,
  paw: 1.0,
  angle: 0.42,
  knee: 0.52,
  hockUp: 0.5,
  breast: 0.7,
  hoof: { r: 0.082, round: true },
  neck: { len: 0.2, r0: 0.2, r1: 0.16, up: 0.5, flat: 0.85 },
  head: { len: 0.42, muzzle: 0.28, skullW: 0.145, skullH: 0.18, stop: 0.3, muzzleW: 0.075, muzzleH: 0.085, taper: 0.8, flews: 0.05, noseW: 0.012, noseIn: 4, cheek: 0.95, brow: 0.9, pitch: 0.55, eyeX: 0.123, eyeY: 0.0, eyeZ: 0.8, eyeR: 0.0135, eyeOut: 1.05, eyeHigh: 0.4, eyeLow: 0.4 },
  ear: { fine: true, type: 'drop', len: 0.04, wide: 0.02, x: 0.7, y: 0.3, z: 0.24 },
  tail: { type: 'whip', len: 0.5, r: 0.022, tipR: 0.009, set: 0.7 },
  fur: { ...BARE, fine: 0.2 },
  poses: grazer({ nk: 0.25, hx: 0.1, lie: 0.1 }),
  coats: { grey: hide(['#7a736d', '#8d857d', '#655f5a', '#47423e'], 46, 0.36) },
});
defineBreed('real-rhino', {
  size: 1.3,
  len: 1.42,
  elbow: 0.42,
  croup: 0.98,
  chestW: 0.215,
  waistW: 0.245,
  hipW: 0.215,
  tuck: 1.0,
  rump: 0.95,
  bone: 2.2,
  paw: 1.0,
  angle: 0.55,
  knee: 0.52,
  hockUp: 0.56,
  breast: 0.75,
  hoof: { r: 0.072, round: true },
  neck: { len: 0.3, r0: 0.21, r1: 0.16, up: 0.06, flat: 0.8 },
  head: { len: 0.56, muzzle: 0.52, skullW: 0.12, skullH: 0.12, stop: 0.18, muzzleW: 0.086, muzzleH: 0.088, taper: 0.98, lobes: 0.8, flews: 0.1, noseW: 0.014, noseIn: 5, cheek: 0.8, brow: 1.1, pitch: 0.62, eyeX: 0.107, eyeY: 0.0, eyeZ: 0.95, eyeR: 0.0145, eyeOut: 1.1, eyeHigh: 0.4, eyeLow: 0.4 },
  ear: { fine: true, type: 'prick', len: 0.115, wide: 0.05, x: 0.68, y: 0.86, z: 0.12, lean: 0.55, back: 0.0, point: 0.55, turn: 0.45, cup: 6, thick: 0.013 },
  tail: { type: 'whip', len: 0.36, r: 0.02, tipR: 0.01, set: 0.6 },
  fur: { ...BARE, fine: 0.26 },
  poses: grazer({ nk: 0.55, hx: 0.2, lie: 0.1 }),
  // Its hump over its shoulders, and the folds of its armour.
  more(put, a) {
    put(new a.Blob([0, a.yC + a.rC * 0.7, a.zC + 0.06], [0.13, 0.13, 0.2], { bone: a.CHEST, tag: 'torso', k: 0.12, reach: 0.12 }));
  },
  coats: { grey: hide(['#857c73', '#968c81', '#6d655d', '#4c463f'], 38, 0.32) },
});
defineBreed('real-hippo', {
  size: 1.12,
  len: 1.5,
  elbow: 0.32,
  croup: 0.98,
  chestW: 0.25,
  waistW: 0.29,
  hipW: 0.25,
  tuck: 1.02,
  rump: 0.94,
  bone: 2.0,
  paw: 1.0,
  angle: 0.55,
  knee: 0.52,
  hockUp: 0.6,
  breast: 0.8,
  hoof: { r: 0.07, round: true },
  neck: { len: 0.26, r0: 0.25, r1: 0.2, up: 0.12, flat: 0.9 },
  head: { len: 0.6, muzzle: 0.5, skullW: 0.145, skullH: 0.125, stop: 0.16, muzzleW: 0.135, muzzleH: 0.11, taper: 1.14, lobes: 1.0, flews: 0.18, noseW: 0.014, noseIn: 6, cheek: 0.8, brow: 1.4, pitch: 0.36, eyeX: 0.112, eyeY: 0.075, eyeZ: 0.72, eyeR: 0.0175, eyeOut: 0.95, eyeHigh: 0.4, eyeLow: 0.4 },
  ear: { fine: true, type: 'prick', len: 0.05, wide: 0.034, x: 0.72, y: 0.95, z: 0.14, lean: 0.8, back: 0.1, point: 0.9, turn: 0.5, cup: 6, thick: 0.013 },
  tail: { type: 'bob', len: 0.16, r: 0.026, tipR: 0.014, set: 0.4 },
  fur: { ...BARE, rough: 0.42, sheen: 0.7, fine: 0.12 },
  poses: grazer({ nk: 0.55, hx: 0.4, lie: 0.1 }),
  coats: {
    river: hide(['#75625f', '#625354', '#a67f78', '#52454a'], 44, 0.1, {
      nose: '#8a6664',
      lip: '#a37a74',
      wet: 0.35,
      paint(v, set) {
        set(1, saddle(v, 0.1) * 0.8 + v.tag.skull * 0.5);
        set(2, under(v) * 0.7 + v.tag.lip * 0.6 + v.tag.chin * 0.8 + ss(0.05, 0.02, v.eyeD) * 0.6 + earsOf(v) * 0.6);
        set(3, 0.22);
      },
    }),
  },
});

// ------------------------------------------------ what no dog ever had

// Puts a shape, laid out where it is on the standing animal, onto a bone.
function on(rig, bone, geometry, material, shade = true) {
  const m = new THREE.Mesh(geometry, material);
  const p = rig.b.place[bone];
  m.position.set(-p[0], -p[1], -p[2]);
  m.castShadow = shade;
  m.receiveShadow = true;
  m.raycast = () => {};
  rig.bones[bone].add(m);
  return m;
}
// The same, laid out in its head's own frame (from the back of its skull,
// forward along +z).
function headFrame(rig) {
  if (!rig.headFrame) {
    rig.headFrame = new THREE.Group();
    rig.headFrame.rotation.x = rig.s.head.pitch;
    rig.bones[5].add(rig.headFrame);
  }
  return rig.headFrame;
}
function onHead(rig, geometry, material) {
  const f = headFrame(rig);
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.raycast = () => {};
  f.add(m);
  return m;
}

// How far a point of the standing animal is from its skin.
const fieldOf = (rig) => (rig.b.field ??= solid.field(rig.b.a.parts));

// The nostrils of a long nose: a dark hollow in each side of it. way: which
// way each looks from the middle of its muzzle; back: how far from its tip.
function nostrils(rig, size, { way = [0.8, 0.32, 0.5], back = 0.09, tall = 1.5, turn = 0.5 } = {}) {
  const h = rig.s.head;
  const f = fieldOf(rig);
  const my = -h.skullH * h.stop;
  const d = new THREE.Vector3(...way).normalize();
  let r = 0;
  while (r < 0.4 && f.at(...rig.b.a.H(d.x * r, my + d.y * r, h.len * (1 - back) + d.z * r)) < 0) r += 0.002;
  const g = geo('real-nostril', () => solid.ball([0, 0, 0], [1, 1, 1]));
  for (const side of [-1, 1]) {
    const m = onHead(rig, g, solid.skin('#0d0908', 0.7));
    m.position.set(side * d.x * (r - size * 0.12), my + d.y * (r - size * 0.12), h.len * (1 - back) + d.z * (r - size * 0.12));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(side * d.x, d.y, d.z));
    m.rotateZ(side * turn);
    m.scale.set(size * 0.62, size * tall, size * 0.3);
    m.castShadow = false;
  }
}

// Horse hair: along the top of its neck, falling to one side, a forelock
// between its ears; and a long tail.
const MANE = { neck: 64, brow: 9, tail: 58 };
function horsehair(rig, colors, { stand = false, long = 1 } = {}) {
  const { a, s } = rig.b;
  const key = `${s.key}|${colors[0]}|${stand}`;
  const mat = hairMaterial();
  const make = (part, list) => geo(`real-hair|${key}|${part}`, () => locks(list()));
  const nx = a.atlas[1] - a.neck0[1];
  const nz = a.atlas[2] - a.neck0[2];
  const nl = Math.hypot(nx, nz);
  const way = [0, nx / nl, nz / nl];
  const up = [0, way[2], -way[1]];
  const r = rand(9);
  const pick = () => colors[r() < 0.7 ? 0 : 1];
  if (!stand) {
    // (Each half of its neck carries its own share.)
    for (const [bone, from, to] of [[3, 0.02, 0.5], [4, 0.5, 1.04]]) {
      on(rig, bone, make(`neck${bone}`, () => Array.from({ length: MANE.neck / 2 }, (_, i) => {
        const t = from + (to - from) * ((i + r()) / (MANE.neck / 2));
        const rad = s.neck.r0 + (s.neck.r1 - s.neck.r0) * Math.min(1, t) - 0.012;
        const at = [0.004 + (r() - 0.5) * 0.014, a.neck0[1] + way[1] * nl * t + up[1] * rad, a.neck0[2] + way[2] * nl * t + up[2] * rad];
        return { at, out: [0.35 + r() * 0.3, up[1] * 0.9, up[2] * 0.9 + (r() - 0.5) * 0.3], flat: [1, 0.35, -0.1], len: (0.2 + r() * 0.1) * long * (1 - Math.abs(t - 0.45) * 0.35), w: 0.05, fall: 0.42, color: pick(), wave: 0.05 };
      })), mat);
    }
    const f = geo(`real-hair|${key}|brow`, () => locks(Array.from({ length: MANE.brow }, (_, i) => ({ at: [(i / (MANE.brow - 1) - 0.5) * 0.045, s.head.skullH * 0.86, 0.035 + r() * 0.03], out: [(r() - 0.5) * 0.25, 0.35, 0.9], flat: [(r() - 0.5) * 0.4, 1, 0.1], len: 0.13 + r() * 0.05, w: 0.032, fall: 0, color: pick(), wave: 0.05, lift: [0, -0.35, 0.1] }))));
    onHead(rig, f, mat);
  }
  // Its tail: from all along the dock, hanging to its hocks.
  const j = a.tailParts.joints;
  for (let i = 0; i < 4; i++) {
    on(rig, 11 + i, make(`tail${i}`, () => Array.from({ length: Math.round(MANE.tail / 4) }, () => {
      const t = r();
      const p = j[i].map((v, k) => v + (j[i + 1][k] - v) * t);
      const q = (r() - 0.5) * 2.6;
      return { at: [p[0] + Math.sin(q) * 0.014, p[1] + 0.008, p[2] - Math.cos(q) * 0.014], out: [Math.sin(q) * 0.3, -0.25, -0.75], flat: [Math.sin(q), 0.15, -Math.cos(q)], len: (0.52 - i * 0.05 + r() * 0.1) * long, w: 0.055, fall: 0.5, color: pick(), wave: 0.035 };
    })), mat);
  }
}

// A tuft at the end of a thin tail (a cow's, a lion's).
function tuft(rig, colors, { n = 16, len = 0.17, w = 0.03, spread = 0.35 } = {}) {
  const j = rig.b.a.tailParts.joints;
  const g = geo(`real-tuft|${rig.s.key}|${colors[0]}`, () => {
    const r = rand(4);
    const d = j[4].map((v, k) => v - j[3][k]);
    return locks(Array.from({ length: n }, () => {
      const q = r() * 6.28;
      const t = 0.35 + r() * 0.65;
      return { at: j[3].map((v, k) => v + d[k] * t), out: [d[0] * 9 + Math.cos(q) * spread, d[1] * 9, d[2] * 9 + Math.sin(q) * spread], flat: [Math.cos(q), 0.1, Math.sin(q)], len: len * (0.7 + r() * 0.5), w, fall: 0.35, color: colors[r() < 0.7 ? 0 : 1], wave: 0.05 };
    }), 4);
  });
  on(rig, 14, g, hairMaterial());
}

// A lion's mane: locks all round its neck from its brow and cheeks back over
// its shoulders and down its chest, darker the further back.
function mane(rig, colors) {
  const { a, s } = rig.b;
  const f = fieldOf(rig);
  const nx = a.atlas[1] - a.neck0[1];
  const nz = a.atlas[2] - a.neck0[2];
  const nl = Math.hypot(nx, nz);
  const way = new THREE.Vector3(0, nx / nl, nz / nl);
  const up = new THREE.Vector3(0, way.z, -way.y);
  const mat = hairMaterial();
  for (const [bone, from, to, n] of [[3, -0.5, 0.45, 150], [4, 0.45, 1.05, 110], [5, 1.05, 1.42, 80]]) {
    on(rig, bone, geo(`real-mane|${bone}`, () => {
      const r = rand(bone + 20);
      const list = [];
      for (let i = 0; i < n; i++) {
        const t = from + (to - from) * ((i + r()) / n);
        const q = i * 2.39996;
        const d = up.clone().multiplyScalar(Math.cos(q)).add(new THREE.Vector3(Math.sin(q), 0, 0));
        // (None over its face, nor low on its back.)
        if (t > 1.1 && Math.cos(q) < -0.2) continue;
        if (t < -0.2 && Math.cos(q) > 0.3) continue;
        const c = new THREE.Vector3(...a.neck0).addScaledVector(way, nl * t);
        let far = 0;
        while (far < 0.5 && f.at(c.x + d.x * far, c.y + d.y * far, c.z + d.z * far) < 0) far += 0.004;
        const p = c.addScaledVector(d, far - 0.008);
        const dark = Math.max(0, 1 - t) * 0.8 + Math.max(0, -Math.cos(q)) * 0.35;
        list.push({ at: [p.x, p.y, p.z], out: [d.x * 1.0, d.y * 1.0 - 0.05, d.z + (t > 1 ? -0.25 : -0.55)], flat: [d.x, d.y, d.z], len: (0.17 + r() * 0.08) * (t > 1.05 ? 0.62 : 1), w: 0.062, fall: 0.24, color: colors[Math.min(colors.length - 1, Math.floor((dark + r() * 0.4) * colors.length))], wave: 0.07 });
      }
      return locks(list, 5);
    }), mat);
  }
}

// A pair of horns, or antlers: each a curve out from the side of its skull.
function horns(rig, curves, r0, r1, material) {
  const g = geo(`real-horns|${rig.s.key}|${curves.name}|${r0}`, () => {
    const parts = [];
    for (const side of [-1, 1]) for (const c of curves(rig.s.head)) parts.push(tube((t) => { const p = c.at(t); return [p[0] * side, p[1], p[2]]; }, r0 * (c.r ?? 1), r1 * (c.r1 ?? 1), c.n ?? 14, 9));
    return solid.join(parts);
  });
  return onHead(rig, g, material);
}
const bez = (a, b, c, d) => (t) => a.map((_, i) => a[i] * (1 - t) ** 3 + 3 * b[i] * t * (1 - t) ** 2 + 3 * c[i] * t * t * (1 - t) + d[i] * t ** 3);

function cowHorns(h) {
  const x = h.skullW * 0.62;
  const y = h.skullH * 0.72;
  // (Up is back, in the frame of a head that hangs.)
  return [{ at: bez([x, y, 0.03], [x + 0.08, y + 0.02, 0.02], [x + 0.13, y + 0.06, -0.01], [x + 0.11, y + 0.13, -0.05]) }];
}
// One reindeer in four has a red nose, and it glows in the dark.
export function redNose(rig) {
  const h = rig.s.head;
  const at = [0, -h.skullH * h.stop + h.muzzleH * 0.42, h.len * 1.0];
  const nose = onHead(rig, geo('red-nose', () => new THREE.SphereGeometry(1, 24, 16)), stuff('#c0121a', 'gem', { glow: 0.55, painted: false }));
  nose.position.set(...at);
  nose.scale.set(0.037, 0.03, 0.026);
  const glow = glowSprite('#ff3a2a', 0.45);
  glow.position.set(0, at[1], at[2] + 0.03);
  glow.scale.setScalar(0.2);
  rig.headFrame.add(glow);
  return { nose, glow };
}
// A reindeer's: a long beam sweeping back and up, then forward, with tines
// off it, and the shovel over its brow.
function reindeerAntlers(h) {
  const x = h.skullW * 0.5;
  const y = h.skullH * 0.8;
  const beam = bez([x, y, 0.07], [x + 0.12, y + 0.22, -0.18], [x + 0.26, y + 0.44, -0.2], [x + 0.14, y + 0.66, 0.02]);
  const tine = (t, d, r = 0.7) => {
    const p = beam(t);
    return { at: bez(p, [p[0] + d[0] * 0.4, p[1] + d[1] * 0.3, p[2] + d[2] * 0.4], [p[0] + d[0] * 0.8, p[1] + d[1] * 0.7, p[2] + d[2] * 0.8], [p[0] + d[0], p[1] + d[1], p[2] + d[2]]), r, r1: 0.6, n: 7 };
  };
  return [{ at: beam, n: 20 }, tine(0.06, [-0.03, 0.08, 0.17], 0.8), tine(0.16, [0.02, 0.14, 0.16], 0.75), tine(0.55, [0.02, 0.06, -0.12], 0.6), tine(0.78, [0.0, 0.13, -0.03], 0.6), tine(0.88, [0.02, 0.12, 0.03], 0.55), tine(0.68, [-0.04, 0.12, 0.05], 0.55)];
}
function ossicones(h) {
  return [{ at: bez([h.skullW * 0.45, h.skullH * 0.75, 0.035], [h.skullW * 0.5, h.skullH * 1.2, 0.03], [h.skullW * 0.55, h.skullH * 1.6, 0.024], [h.skullW * 0.55, h.skullH * 2.0, 0.018]), n: 8 }];
}
function rhinoHorns(h) {
  const my = -h.skullH * h.stop + h.muzzleH;
  return [
    { at: bez([0, my - 0.02, h.len * 0.86], [0, my + 0.1, h.len * 0.93], [0, my + 0.2, h.len * 0.92], [0, my + 0.31, h.len * 0.82]), r: 1 },
    { at: bez([0, my - 0.0, h.len * 0.62], [0, my + 0.05, h.len * 0.65], [0, my + 0.09, h.len * 0.64], [0, my + 0.13, h.len * 0.6]), r: 0.75 },
  ];
}

// An elephant's trunk: rings of hide one after another, each turning on the
// one before, so that it sways, curls to its mouth, and lifts to spray; and
// its great ears, fanning.
function trunk(rig) {
  const h = rig.s.head;
  const N = 12;
  const L = 0.074;
  const skin = rig.skin.material;
  const put = (parent, g) => {
    const m = new THREE.Mesh(g, skin);
    m.castShadow = true;
    m.receiveShadow = true;
    m.raycast = () => {};
    parent.add(m);
    return m;
  };
  const f = new THREE.Group();
  headFrame(rig).add(f);
  const SL = h.len * (1 - h.muzzle);
  f.position.set(0, -h.skullH * 0.12, SL * 0.86);
  let at = f;
  const joints = [];
  const r = (t) => 0.026 + 0.068 * (1 - t) ** 1.15;
  for (let i = 0; i < N; i++) {
    const j = new THREE.Group();
    j.position.z = i ? L : 0;
    at.add(j);
    put(j, geo(`real-trunk|${i}`, () => solid.ring(r(i / N), r((i + 1) / N), L, i, N)));
    joints.push(j);
    at = j;
  }
  for (const [i, side] of [-1, 1].entries()) {
    const ear = put(headFrame(rig), geo(`real-flap|${side}`, () => solid.flap(side, 0.36, 0.42)));
    ear.position.set(side * h.skullW * 0.9, -h.skullH * 0.22, SL * 0.5);
    ear.rotation.set(-h.pitch * 0.75, side * -0.8, 0, 'YXZ');
    joints[`ear${i}`] = ear;
  }
  // Down from its brow at rest, its tip turned in.
  const rest = joints.map((_, i) => (i === 0 ? 0.62 : i < 3 ? 0.2 : i < 8 ? -0.01 : -0.14));
  rig.trunk = (time, pose, dt, spray) => {
    const mouth = pose === 'eat' ? (Math.sin(time * 1.3) + 1) / 2 : 0;
    const high = spray || pose === 'swim' || pose === 'happy';
    joints.forEach((j, i) => {
      const x = high ? (i === 0 ? 0.1 : -0.26) : mouth > 0.45 ? (i < 3 ? rest[i] : 0.4) : rest[i];
      j.rotation.x += (x - j.rotation.x) * Math.min(1, dt * 5);
      j.rotation.y = Math.sin(time * 0.9 - i * 0.35) * 0.05;
    });
    const fan = Math.max(0, Math.sin(time * 0.5)) * Math.sin(time * 2.4) * 0.16;
    joints.ear0.rotation.y = 0.8 + fan;
    joints.ear1.rotation.y = -(0.8 + fan);
  };
  joints.forEach((j, i) => (j.rotation.x = rest[i]));
}
function tusks(h) {
  const y = -h.skullH * h.stop - h.muzzleH * 0.55;
  return [{ at: bez([h.muzzleW * 0.95, y + 0.02, h.len * 0.72], [h.muzzleW * 1.5, y - 0.04, h.len * 1.0], [h.muzzleW * 1.7, y + 0.03, h.len * 1.3], [h.muzzleW * 1.3, y + 0.2, h.len * 1.5]), n: 16 }];
}

// A cow's udder, between her back legs.
function udder(rig) {
  const { a } = rig.b;
  const g = geo('real-udder', () => {
    const y = a.yL - a.rL * 0.98;
    const z = a.zR + 0.09;
    const parts = [solid.ball([0, y - 0.01, z], [0.095, 0.075, 0.12])];
    for (const x of [-0.045, 0.045]) for (const dz of [-0.045, 0.05]) parts.push(tube((t) => [x * (1 + t * 0.12), y - 0.055 - t * 0.05, z + dz], 0.013, 0.009, 5, 8));
    return solid.join(parts);
  });
  on(rig, 0, g, solid.skin('#d3a091', 0.6));
}

// --------------------------------------------------------------- saddles

// A saddle for whoever rides it: a woven blanket over its back in the colour
// of its rider's shirt, a leather seat with a pommel and a cantle on it, and
// a girth round its belly. top: how high its rider sits.
function saddleOn(rig, seat, z = 0) {
  const { b, size } = rig;
  const back = b.place[1];
  const s = new THREE.Group();
  s.position.set(0, -back[1], -back[2]);
  const zs = z / size;
  const f = fieldOf(rig);
  const field = (x, y, zz) => f.at(x, y, zz);
  const shape = geo(`real-saddle|${b.key}`, () => solid.drape(field, zs, 0.23, 0.02));
  const pad = solid.cloth('#ff6f6f').clone();
  pad.userData = { ...solid.cloth('#ff6f6f').userData };
  s.add(new THREE.Mesh(shape, pad));
  const y = rig.backAt(zs) + 0.02;
  const lift = seat / size - y;
  const leather = geo(`real-seat|${b.key}`, () => solid.saddleSeat(field, zs, y, Math.max(0.03, lift)));
  s.add(new THREE.Mesh(leather, solid.leather('#6b3f22')));
  s.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.raycast = () => {};
    }
  });
  s.visible = false;
  rig.bones[1].add(s);
  return { saddle: s, pad };
}

// ------------------------------------------------------------- builders

function made(breed, coat, size, { seat = null, z = 0, extra = null, pick = 0.75, center = 0.75 } = {}) {
  const rig = new DogRig(breed, coat, size, '#ffffff');
  rig.collar.visible = false;
  extra?.(rig);
  const { a } = rig.b;
  // What whoever rides along behind sits on, never drawn.
  const s = seat ? saddleOn(rig, seat, z) : { saddle: null, pad: null };
  rig.group.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = true;
  });
  return {
    group: rig.group,
    body: rig.body,
    head: rig.bones[5],
    neck: rig.bones[4],
    eyes: rig.eyes,
    ears: [rig.bones[7], rig.bones[9]],
    tongue: rig.tongue,
    tail: rig.bones[11],
    legs: [],
    ...(seat ? s : {}),
    height: rig.height,
    shadow: Math.max(0.2, ((a.zF - a.zB) / 2) * size),
    pick,
    center,
    seen: seat ? 110 : 70,
    dogRig: rig,
    owned: seat ? [rig, s.pad] : [rig],
  };
}
const pickOf = (list, id) => list[id % list.length];

// (For the pets: companions.js.)
export { BARE, fieldOf, grazer, hide, horns, hunter, made, nostrils, on, onHead };

export const BEASTS = {
  pony(id) {
    const coat = pickOf(['bay', 'chestnut', 'grey', 'palomino', 'black', 'dun'], id);
    return made('real-horse', coat, 1.14, { seat: 1.13, extra: (rig) => (horsehair(rig, HORSE_MANES[coat]), nostrils(rig, 0.0115)) });
  },
  unicorn(id) {
    return made('real-unicorn', 'white', 1.22, {
      seat: 1.21,
      extra(rig) {
        horsehair(rig, HORSE_MANES.white, { long: 1.35 });
        nostrils(rig, 0.0115);
        const h = rig.s.head;
        const g = geo('real-alicorn', () => solid.twist([0, h.skullH * 0.62, h.len * 0.3], [0, 0.93, 0.62], 0.36, 0.021));
        onHead(rig, g, solid.horn('#efe3c6', 0.35));
      },
    });
  },
  zebra: () => made('real-zebra', 'plains', 1.14, { seat: 1.13, extra: (rig) => (tuft(rig, ['#1c1817', '#3a322e'], { len: 0.2, n: 18 }), nostrils(rig, 0.0115)) }),
  cow(id) {
    const coat = pickOf(['holstein', 'hanwoo', 'jersey'], id);
    return made('real-cow', coat, 1.14, {
      seat: 1.15,
      extra(rig) {
        tuft(rig, coat === 'holstein' ? ['#efeae2', '#d8d0c4'] : ['#3a2718', '#5a3d24'], { len: 0.16, n: 18 });
        horns(rig, cowHorns, 0.019, 0.005, solid.horn('#cfc0a0', 0.45));
        udder(rig);
        nostrils(rig, 0.012, { way: [0.5, 0.2, 0.85], back: 0.12, tall: 1.2, turn: 0.9 });
      },
    });
  },
  sheep: (id) => made('real-sheep', pickOf(['suffolk', 'merino', 'suffolk', 'brown'], id), 0.7, { pick: 0.5, center: 0.4 }),
  reindeer: (id) => made('real-reindeer', pickOf(['brown', 'grey'], id), 1.13, { seat: 1.13, extra: (rig) => {
    horns(rig, reindeerAntlers, 0.017, 0.006, solid.horn('#8d7458', 0.7));
    if (id % 4 === 1) redNose(rig);
  } }),
  giraffe: () =>
    made('real-giraffe', 'masai', 1.86, {
      seat: 1.66,
      z: -0.14,
      center: 1.4,
      pick: 1,
      extra(rig) {
        tuft(rig, ['#1d1512', '#3a2a20'], { len: 0.16, n: 14, w: 0.02 });
        horns(rig, ossicones, 0.0125, 0.0115, solid.horn('#5a3c24', 0.9));
        nostrils(rig, 0.006);
      },
    }),
  camel: () => made('real-camel', 'sand', 1.2, { seat: 1.35, z: -0.05, center: 1, extra: (rig) => (tuft(rig, ['#7a5632', '#9a7348'], { len: 0.1, n: 12, w: 0.02 }), nostrils(rig, 0.009, { way: [0.45, 0.6, 0.6], tall: 1.7, turn: 1.2 })) }),
  lion: () => made('real-lion', 'tawny', 1.02, { seat: 1.05, extra: (rig) => (mane(rig, ['#a57c4c', '#8a5c34', '#6a4226', '#4a2d1b', '#35211a']), tuft(rig, ['#4a2c18', '#6b4020'], { len: 0.1, n: 16, w: 0.022 })) }),
  tiger: () => made('real-tiger', 'amur', 1.02, { seat: 1.05 }),
  polarbear: () => made('real-polarbear', 'ivory', 1.0, { seat: 1.05 }),
  panda: () => made('real-panda', 'giant', 0.98, { seat: 1.03 }),
  elephant: () =>
    made('real-elephant', 'grey', 1.66, {
      seat: 1.72,
      z: -0.08,
      center: 1.1,
      pick: 1.1,
      extra(rig) {
        trunk(rig);
        horns(rig, tusks, 0.021, 0.006, solid.horn('#e9dfc6', 0.35));
        tuft(rig, ['#1b1716', '#2c2624'], { len: 0.12, n: 10, w: 0.018 });
      },
    }),
  rhino: () => made('real-rhino', 'grey', 1.3, { seat: 1.36, z: -0.05, center: 0.9, pick: 0.95, extra: (rig) => (horns(rig, rhinoHorns, 0.052, 0.006, solid.horn('#4c443c', 0.75)), nostrils(rig, 0.015, { way: [0.9, 0.1, 0.45] })) }),
  hippo: () => made('real-hippo', 'river', 1.06, { seat: 1.1, z: -0.05, center: 0.75, pick: 0.95, extra: (rig) => nostrils(rig, 0.017, { way: [0.45, 0.85, 0.35], tall: 1.5, turn: 0.9 }) }),
};
