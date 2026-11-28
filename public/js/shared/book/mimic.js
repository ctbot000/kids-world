// The Golden Mimic of the Storybook: a fake golden chest found out (nod/chests.js
// keeps a story's chests: tale.js), up on its legs where the chest stood and
// hopping back and forth along its ledge, quicker and higher than any hopper
// (foes.js goldmimic). Like every foe of a story it chases nobody: where it is,
// is its clock's to say, counted from when it woke (born, on the story's
// clock), the same on every page. It takes three hits, stomps or bops, and goes
// pop in a shower of treasure (loot.js).
import { foeAt, foeBox, foeSpec } from './foes.js';
import { ledgeOf } from './maker.js';

export const BOOK_MIMIC = 'goldmimic';
// How near someone comes (from their feet to the chest's) before a fake one
// wakes: further than the Open button shows (book-game.js CHEST_NEAR).
export const BOOK_FAKE_NEAR = 2.2;
// Its hearts, and how far either way along its ledge it goes at most.
export const MIMIC_HEARTS = 3;
const MIMIC_RANGE = 6;
// A hit counts, then none more from anybody for this long (one landing, one
// hit, however the pages tell it).
export const MIMIC_HIT_MS = 450;
// Nobody this near it for this long, and off it goes in a puff of smoke.
export const MIMIC_NEAR = 30;
export const MIMIC_LONELY_MS = 20000;
// Ids of Golden Mimics, past every foe of every story.
export const MIMIC_IDS = 10000;

// A Golden Mimic woken at spot ({ x (its middle), y (its foot) }) of level, at
// born (ms on the story's clock): as a foe of the story, starting where the
// chest was (or as near it as its ledge lets it be: a chest is narrower than
// it is, and may stand right up against a wall).
export function newMimic(level, spot, id, born) {
  const spec = foeSpec(BOOK_MIMIC);
  let [x0, x1] = ledgeOf(level, spot.x, spot.y, spec, MIMIC_RANGE);
  if (x0 > x1) x0 = x1 = +((x0 + x1) / 2).toFixed(2);
  const at = Math.min(x1, Math.max(x0, spot.x));
  const span = x1 - x0;
  return { id, kind: BOOK_MIMIC, x: spot.x, y: spot.y, x0, x1, start: span > 0.01 ? (at - x0) / (2 * span) : 0, phase: 0, born, hearts: MIMIC_HEARTS, max: MIMIC_HEARTS };
}

// Where it is at t (ms on the story's clock), and its box: as foes.js has a
// foe's, from when it woke. fast: how quick the story's foes are.
export const mimicAt = (m, t, fast = 1) => foeAt({ ...m, fast }, Math.max(0, t - m.born) / 1000);
export const mimicBox = (m, pose) => foeBox(m, pose);

// For the wire: [id, x, y, x0, x1, start, born, hearts, max], and back.
export const packMimic = (m) => [m.id, +m.x.toFixed(2), +m.y.toFixed(2), m.x0, m.x1, +m.start.toFixed(4), Math.round(m.born), m.hearts, m.max];
export function readMimic(row) {
  if (!Array.isArray(row) || row.length < 9 || !row.every(Number.isFinite)) return null;
  const [id, x, y, x0, x1, start, born, hearts, max] = row;
  return { id, kind: BOOK_MIMIC, x, y, x0, x1, start, phase: 0, born, hearts, max };
}
