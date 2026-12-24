// People as they really are, for a Real Island (render/avatar.js with `real`):
// the same joints, poses, hats and clothes as the toy ones, in flesh and cloth
// (body.js), with faces and hair of their own (face.js), and animals' heads
// in fur (masks.js).
import * as THREE from '../../../vendor/three.module.js';
import { arms, fleshHand, legs, print, putShoe, restHand, rig, stuff, tee, trousers, wear } from './body.js';
import { clayOf, faceOf, headShape, putBrows, putEyes } from './face.js';
import { putExtra, putGlasses } from './extras.js';
import { putBeard, putSantaBeard, putHair } from './hairdo.js';
import { realArm } from './arms.js';
import { putShoeExtras, putSkates, putWings, realMug, redress } from './gear.js';
import { covers, longSleeves, putOutfit } from './outfits.js';
import { Fit, putHat } from './hats.js';
import { animalHead, animalTail, crownOf, furLimbs, furry, FURS, handHex } from './masks.js';
import { worn } from './pelt.js';

const BLUE = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  return b > r * 1.25 && b >= g;
};

// How thick an animal's neck is in its collar.
const WILD = 0.064;

// An avatar's joints given a body. look: its look; B: its build
// (render/avatar.js BUILDS); c: its colours.
export function fleshOut(av, look, B, c) {
  av.bones = rig(av, B, c.pivot);
  const { animal } = c;
  const { outfit } = look;
  const hex = animal ? handHex(animal, c.skin) : c.skin;
  // (Santa in black leather gloves.)
  const gloved = String(look.face).includes('santa');
  const skin = gloved ? stuff('#1d1a1e', 'leather', {}) : animal && furry(animal) ? stuff(hex, 'wool') : stuff(hex, 'skin', animal === 'frog' ? { roughness: 0.3, clearcoat: 0.5 } : {});
  // Arms and hands, in fur if it has any.
  const fur = animal && furry(animal) ? furLimbs(animal, c.skin, B, longSleeves(outfit)) : null;
  if (fur) av.body.add(worn(fur.sleeve, 0.6, (g, m) => wear(av, g, m)));
  else wear(av, arms(B), skin);
  av.hands.forEach((hand, i) => {
    const side = i ? 1 : -1;
    const { rest, piano, grip, fist } = hand.userData;
    if (fur) {
      const p = fur.paws[i];
      rest.geometry = p.geometry;
      rest.material = p.skinMaterial;
      rest.add(...worn(p, 0.12).children.slice(1));
    } else {
      rest.geometry = restHand(B.hand, side);
      rest.material = skin;
    }
    for (const h of [piano, grip, fist]) if (h) fleshHand(h, side, skin);
  });
  const jeans = !c.frog && BLUE(c.pants);
  // (Under a dress, bare legs, or an animal's in white tights.)
  if (outfit === 'dress' && !animal) wear(av, legs(B), skin);
  else if (outfit === 'dress' && !c.frog) wear(av, trousers(B, 'plain'), stuff('#ece6e2', 'jersey'));
  else wear(av, trousers(B, jeans ? 'jeans' : 'plain'), jeans ? stuff('#4d6388', 'denim') : c.frog ? skin : stuff(c.pants, 'twill'));
  if (!covers(outfit)) wear(av, tee(B, animal ? WILD : 0), outfit === 'armor' ? stuff('#a9aeb5', 'mail') : stuff(c.shirt, 'jersey'));
  if (!covers(outfit) && outfit !== 'armor' && outfit !== 'dungarees') wear(av, print(B), stuff(pale(c.shirt), 'jersey', { roughness: 0.6 }));
  const smart = outfit === 'tuxedo' && !c.bought;
  av.knees.forEach((knee, i) => putShoe(knee, B, i ? 1 : -1, smart ? { upper: '#1b191d', sole: '#121114', trim: '#1b191d' } : c.shoes, smart || (outfit === 'santa' && !c.bought) ? 'leather' : 'cloth'));
}

function pale(hex) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v) => Math.round(v + (255 - v) * 0.72);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, '0')).join('')}`;
}

// The colours of real skin and hair, for the names in shared/words.js.
export const SKINS = { fair: '#e0b194', light: '#d2a07c', golden: '#c9986f', tan: '#a3714a', brown: '#7a4e32', deep: '#4f3120' };
export const HAIRS = { black: '#1b1716', brown: '#49301f', chestnut: '#70402a', blonde: '#b8925a', ginger: '#a4522a', silver: '#a5a7ab', pink: '#bd6b8c', purple: '#725a9f', blue: '#4478a8', green: '#4d8a68' };
export { animalTail, FURS };

// An animal's head and what goes with it (life/masks.js).
export function realAnimal(av, look, hex) {
  return animalHead(av.skull, look.animal, hex);
}

// A person's head: the face on its skull, eyes and eyelids, brows and hair.
// Gives { lids, sway } as render/avatar.js moves them.
export function realHead(av, look, B, { skin, hairColor, head, place, covered, fall }) {
  const grown = look.animal === 'grownup';
  const girl = look.gender === 'girl';
  const f = faceOf(grown, girl, head);
  const stuffed = stuff(skin, 'skin');
  const { skull } = av;
  const m = new THREE.Matrix4().makeTranslation(...place.at).multiply(new THREE.Matrix4().makeScale(place.k, place.k, place.k));
  wear(av, headShape(f, look.hair !== 'bob' && look.hair !== 'long', B, m), stuffed);
  const lids = putEyes(skull, f, stuffed);
  const extra = grown ? (look.face ?? 'none') : 'none';
  // (Santa's all white: santa-model.js.)
  const santa = extra.includes('santa');
  if (santa) hairColor = '#ebe8e1';
  const tone = `#${new THREE.Color(hairColor).multiplyScalar(santa ? 1 : 0.4).getHexString()}`;
  putBrows(skull, f, tone, santa ? 2.3 : 1);
  const sway = putHair(skull, f, B, look.hair, hairColor, { covered, fall });
  if (santa) putSantaBeard(skull, f, B, hairColor);
  if (extra.includes('beard') || extra === 'moustache') putBeard(skull, f, B, hairColor, { beard: extra.includes('beard') });
  const shades = look.acc === 'sunglasses';
  if (shades || extra.includes('glasses')) putGlasses(skull, f, shades);
  return { f, lids, sway };
}

// How thick each way of wearing hair is on top, under a hat and without one.
const BULK = { short: 0.03, spiky: 0.05, curly: 0.075, bob: 0.036, long: 0.036, ponytail: 0.03, pigtails: 0.03, bun: 0.03 };
const fits = new Map();
// The hat on that head. f: a person's face (realHead); without one, an animal's.
export function realHat(av, look, shirt, f = null) {
  if (!look.hat || look.hat === 'none') return null;
  const under = f ? (BULK[look.hair] ?? 0.03) : look.animal === 'frog' || look.animal === 'alien' || look.animal === 'pig' ? 0.012 : 0.034;
  const key = f ? f.key : look.animal;
  if (!fits.has(`${key}|${under}`)) fits.set(`${key}|${under}`, new Fit(key, f ? clayOf(f).smoothed : crownOf(look.animal), under));
  return putHat(av.skull, look.hat, fits.get(`${key}|${under}`), shirt);
}

// An accessory on, over its clothes.
export function realExtra(av, look, B) {
  const animal = look.animal !== 'kid' && look.animal !== 'grownup';
  putExtra(av, look.acc, B, look, animal ? WILD : 0, animal && furry(look.animal));
}

// Clothes from the shop on, over it all or in its place (fleshOut).
export function realOutfit(av, look, B) {
  const animal = look.animal !== 'kid' && look.animal !== 'grownup';
  return putOutfit(av, look.outfit, B, animal ? WILD : 0);
}

// Flying gear on somebody's back.
export function realWings(av, look, B, caped) {
  return putWings(av, look.wings, B, look.animal !== 'kid' && look.animal !== 'grownup' ? WILD : 0, caped);
}
export { putShoeExtras, putSkates, realArm, realMug, redress };
