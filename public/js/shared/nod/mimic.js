// The Golden Mimic of the Land of Nod: a fake golden chest found out (chests.js),
// up on its feet as a fright of the dream (foes.js), after whoever woke it. Like
// every fright it guards itself, and has its ways in: bop its bite back just as
// it flashes, bop the fool's gold it spits right back at it, or slam down beside
// it and over it goes. Three hearts, and it is stuffed with treasure (loot.js).
// And the Wooden Mimic, a fake wooden chest found out: two hearts, no fool's
// gold to spit, the same ways in otherwise.
import { addFrights } from './foes.js';

export const NOD_MIMIC = 'goldmimic';
export const NOD_WOOD_MIMIC = 'woodmimic';
// The one out of a fake chest, golden or not; and whether a kind is either.
export const nodMimicOf = (gold) => (gold ? NOD_MIMIC : NOD_WOOD_MIMIC);
export const isNodMimic = (kind) => kind === NOD_MIMIC || kind === NOD_WOOD_MIMIC;
// How near someone comes to a fake golden chest before it wakes: a little
// further than its 🔒 button shows (nod/chests-view.js), and it is bigger here.
export const NOD_FAKE_NEAR = 3;
// Nobody this near it for this long, and off it goes in a puff of smoke.
export const MIMIC_NEAR = 30;
export const MIMIC_LONELY_MS = 20000;

addFrights({
  [NOD_MIMIC]: {
    name: 'Golden Mimic',
    icon: '👑',
    hearts: 3,
    radius: 0.7,
    height: 1.1,
    speed: 3.2,
    style: 'come',
    range: [1.6, 3.4],
    guard: 'all',
    slam: 'flip',
    // (Not out among a dream's frights: only ever out of a fake golden chest.)
    mimic: true,
    moves: [
      { k: 'lunge', near: 0, far: 3.6, windup: 560, len: 3.2, speed: 11, w: 0.6, b: 1, rest: 400, every: 1200, flash: true },
      { k: 'shot', near: 2, far: 14, windup: 720, n: 3, fan: 0.4, speed: 8, len: 18, r: 0.42, b: 0.8, rest: 300, every: 1500, back: true, look: 'coin' },
      { k: 'leap', near: 3, far: 10, windup: 620, ms: 700, high: 3.5, r: 2, b: 1, rest: 300, every: 1500, open: 'spent' },
    ],
    told: 'A Golden Mimic! That golden chest was a fake! Bop its bite back just as it flashes, bop its fool’s gold right back at it, or slam down beside it to flip it over. Your golden key is still yours.',
  },
  // (Added last of all, after the Golden Mimic, so no older kind's wire index moves.)
  [NOD_WOOD_MIMIC]: {
    name: 'Wooden Mimic',
    icon: '🧰',
    hearts: 2,
    radius: 0.7,
    height: 1.1,
    speed: 3,
    style: 'come',
    range: [1.6, 3.2],
    guard: 'all',
    slam: 'flip',
    mimic: true,
    moves: [
      { k: 'lunge', near: 0, far: 3.4, windup: 620, len: 3, speed: 10, w: 0.6, b: 1, rest: 500, every: 1300, flash: true },
      { k: 'leap', near: 3, far: 10, windup: 700, ms: 700, high: 3.2, r: 1.8, b: 1, rest: 400, every: 1700, open: 'spent' },
    ],
    told: 'A Wooden Mimic! That treasure chest was a fake! Bop its bite back just as it flashes, or slam down beside it to flip it over. Your key is still yours.',
  },
});
