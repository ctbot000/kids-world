// Experience and levels: everything you do earns ⭐ experience (XP), and
// enough of it takes you up a level. XP is worked out from what the game
// already counts (stickers.js STAT_KEYS) and the stickers you have, never
// kept by itself, so it comes along to every device with a login the way
// those do, and the keeper can rank it (ranking.js). Friends see your level
// on your name tag and in the lists of players: it travels in your look
// (look.level, see words.js cleanLook).
import { STICKERS } from './stickers.js';

// XP for each one of a thing counted. cap: only this many of it earn XP,
// for what is quick to do over and over (talking, dancing), so playing is
// what takes you up, not pressing one button.
export const XP_FOR = {
  placed: { xp: 1 },
  picked: { xp: 0.5 },
  painted: { xp: 0.5 },
  hills: { xp: 2 },
  stamps: { xp: 5 },
  planted: { xp: 1 },
  sprouts: { xp: 3 },
  fruit: { xp: 2 },
  shells: { xp: 3 },
  stars: { xp: 10 },
  pearls: { xp: 10 },
  islands: { xp: 10, cap: 50 },
  gems: { xp: 10 },
  diamonds: { xp: 50 },
  petted: { xp: 2, cap: 500 },
  fed: { xp: 3 },
  invited: { xp: 5 },
  perched: { xp: 5, cap: 100 },
  adopted: { xp: 20, cap: 1 },
  tricks: { xp: 2, cap: 200 },
  petpals: { xp: 5, cap: 100 },
  spouts: { xp: 5, cap: 50 },
  slides: { xp: 5, cap: 50 },
  rides: { xp: 5 },
  searides: { xp: 10 },
  drives: { xp: 5 },
  along: { xp: 5, cap: 100 },
  flights: { xp: 5, cap: 100 },
  drilled: { xp: 0.2 },
  railed: { xp: 0.1 },
  lifts: { xp: 2, cap: 100 },
  escalators: { xp: 2, cap: 100 },
  walkways: { xp: 2, cap: 100 },
  bounces: { xp: 0.5, cap: 400 },
  ropejumps: { xp: 0.5, cap: 400 },
  ropebest: { xp: 1, cap: 100 },
  campouts: { xp: 10 },
  // Marshmallows toasted golden on a campfire (shared/mallow.js).
  toasted: { xp: 5, cap: 500 },
  freed: { xp: 50 },
  helped: { xp: 20 },
  kings: { xp: 200 },
  queens: { xp: 60 },
  beasts: { xp: 30 },
  towers: { xp: 10 },
  defended: { xp: 200 },
  said: { xp: 1, cap: 200 },
  danced: { xp: 1, cap: 100 },
  visits: { xp: 10 },
  guests: { xp: 10 },
  swims: { xp: 3 },
  nights: { xp: 10 },
  rainbows: { xp: 10 },
  tornadoes: { xp: 10 },
  steps: { xp: 0.05 },
  popped: { xp: 5 },
  // What popped monsters dropped, picked up (loot.js).
  loot: { xp: 1, cap: 2000 },
  // Critical hits landed (crits.js): luck more than doing, so a little each.
  crits: { xp: 1, cap: 500 },
  furnished: { xp: 2 },
  volcanohouses: { xp: 5 },
  laps: { xp: 10 },
  skylaps: { xp: 10 },
  dragonfish: { xp: 5 },
  dragonnaps: { xp: 5 },
  // Snow (shared/snow/): each go at shaping it, balls of it thrown, snowmen
  // given a nose, angels and igloos.
  snowwork: { xp: 1 },
  snowballs: { xp: 1, cap: 300 },
  snowmen: { xp: 20 },
  angels: { xp: 5, cap: 40 },
  igloos: { xp: 50 },
  escapes: { xp: 30 },
  races: { xp: 15 },
  racewins: { xp: 25 },
  coasters: { xp: 10 },
  sat: { xp: 2, cap: 50 },
  teas: { xp: 10, cap: 100 },
  stockbuys: { xp: 1, cap: 100 },
  stockwins: { xp: 5, cap: 100 },
  stockgain: { xp: 0.02, cap: 25000 },
  stocksheld: { xp: 5, cap: 8 },
  stockworld: { xp: 10, cap: 3 },
  wishes: { xp: 10, cap: 30 },
  slices: { xp: 1, cap: 40 },
  presents: { xp: 3, cap: 60 },
  // Real sweets eaten, a piece at a time (sweets.js).
  sweets: { xp: 1, cap: 60 },
  // Real food and drink had, the same (food.js).
  foods: { xp: 1, cap: 60 },
  // Bites out of candy bricks, on top of being sweets (special.js).
  bites: { xp: 1, cap: 60 },
  // Presents out of Santa Claus's own hands (santa.js).
  santa: { xp: 10, cap: 100 },
  // The baby reindeer he gives everyone once.
  reindeer: { xp: 20, cap: 1 },
  balloons: { xp: 0.5, cap: 30 },
  arcade: { xp: 10 },
  blobpops: { xp: 1, cap: 2000 },
  pairsfound: { xp: 3, cap: 1000 },
  // Sticks caught at Catching Sticks, and rounds with all ten (sticks.js).
  sticks: { xp: 1, cap: 2000 },
  tensticks: { xp: 10, cap: 200 },
  hideseek: { xp: 10 },
  hidden: { xp: 15 },
  seekfound: { xp: 5 },
  capsules: { xp: 2, cap: 500 },
  capsuletoys: { xp: 10 },
  monsterfigs: { xp: 3, cap: 500 },
  monstertoys: { xp: 15 },
  chests: { xp: 10 },
  // Soul weapons (shared/souls.js): parts found, weapons put together, souls
  // beaten, weapons combined, the most souls there have been in one, and parts
  // traded with friends (trades.js).
  parts: { xp: 15 },
  forged: { xp: 100 },
  souls: { xp: 250 },
  fused: { xp: 25, cap: 12 },
  soulmax: { xp: 50 },
  trades: { xp: 10, cap: 50 },
  keys: { xp: 5, cap: 500 },
  notes: { xp: 0.1, cap: 1000 },
  tunes: { xp: 10, cap: 200 },
  channels: { xp: 1, cap: 200 },
  strokes: { xp: 0.5, cap: 400 },
  gogames: { xp: 10, cap: 200 },
  gowins: { xp: 20, cap: 200 },
  gomokugames: { xp: 5, cap: 200 },
  gomokuwins: { xp: 10, cap: 200 },
  quizzes: { xp: 10 },
  quizright: { xp: 5, cap: 5000 },
  quizperfect: { xp: 25 },
  dishes: { xp: 15 },
  cookright: { xp: 3, cap: 5000 },
  studies: { xp: 10 },
  studyright: { xp: 2, cap: 5000 },
  // Facts known by heart (shared/study.js), the most there have ever been.
  byheart: { xp: 5 },
  // Typing lessons finished, and the best speed and Word Rain score there
  // have ever been (shared/typing.js).
  typed: { xp: 5, cap: 1000 },
  typewpm: { xp: 1 },
  rainbest: { xp: 2 },
  // Programs run on a robot at a robot kit (shared/robokit.js).
  robotruns: { xp: 3, cap: 500 },
  photos: { xp: 5, cap: 100 },
  sown: { xp: 2 },
  harvested: { xp: 1 },
  // Fish caught on a line (shared/fishing.js), and the longest one yet, in
  // centimetres.
  fished: { xp: 3 },
  fishcm: { xp: 0.5 },
  watered: { xp: 0.5, cap: 400 },
};

// XP for each sticker earned, on top of what earned it.
export const STICKER_XP = 25;

export const MAX_LEVEL = 99;

// XP to go from a level to the next: 100 for the first, and more each time
// — and more of a stretch the higher you go (100, 220, 360, 520, 700, ...),
// so the first levels come quickly and the high ones mean a lot of playing.
export const xpToNext = (level) => 100 * level + 10 * level * (level - 1);

// The XP it takes to reach a level from nothing: all the steps up to it.
export const xpForLevel = (level) => (10 * level * (level - 1) * (level + 13)) / 3;

// More than anyone does of one thing: a count above it is taken as this.
const MOST = 10_000_000;

// Your XP, from your counts and stickers (as a profile or the keeper keeps
// them). Whole numbers only, rounded down.
export function xpOf(stats, stickers) {
  let xp = 0;
  for (const [key, { xp: each, cap = MOST }] of Object.entries(XP_FOR)) {
    const n = stats?.[key];
    if (Number.isFinite(n) && n > 0) xp += Math.min(n, cap) * each;
  }
  for (const s of STICKERS) if (stickers?.[s.key]) xp += STICKER_XP;
  return Math.floor(xp);
}

// The level for an amount of XP: 1 to start with. Level by level, there
// being no tidy way to turn the sum of the steps back the other way.
export function levelFor(xp) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

// Where you are: { xp, level, into: XP into this level, need: XP this level
// takes (0 at the top) }.
export function progressOf(stats, stickers) {
  const xp = xpOf(stats, stickers);
  const level = levelFor(xp);
  return level >= MAX_LEVEL ? { xp, level, into: 0, need: 0 } : { xp, level, into: xp - xpForLevel(level), need: xpToNext(level) };
}

// A level as the island sees it (look.level): a whole number 1 to MAX_LEVEL,
// or 0 for none.
export const cleanLevel = (n) => (Number.isInteger(n) && n >= 1 && n <= MAX_LEVEL ? n : 0);
