// Island names rolled with 🎲 (shared/words.js randomIslandName): the same
// dice as ever, and never one of your own islands' names, which Make it would
// refuse, unless every name of that kind is yours.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ISLAND_PLACES, ISLAND_WORDS, randomIslandName } from '../public/js/shared/words.js';

// Dice that come up with these numbers in turn, then 0.
const dice = (...rolls) => () => rolls.shift() ?? 0;
const FLAT = ISLAND_WORDS.flat.flatMap((word) => ['Meadow', 'Park', 'Fields', 'Village', 'Plains'].map((place) => `${word} ${place}`));

test('a rolled island name is never one of your own islands’, whatever its capitals, unless every name of its kind is yours', () => {
  // The place first, then the word, as ever: the same names from the same dice.
  assert.equal(randomIslandName('flat', dice(0, 0)), 'Builder Meadow');
  assert.equal(randomIslandName('sunny', dice(0.99, 0.99)), `${ISLAND_WORDS.sunny.at(-1)} ${ISLAND_PLACES.at(-1)}`);
  assert.equal(randomIslandName('flat', dice(0, 0), ['Brick Park']), 'Builder Meadow', 'only the name rolled matters');
  // Yours already: another of the names left.
  assert.equal(randomIslandName('flat', dice(0, 0, 0), ['builder MEADOW']), 'Builder Park');
  const left = FLAT[17];
  const taken = FLAT.filter((name) => name !== left);
  for (let i = 0; i < 50; i++) assert.equal(randomIslandName('flat', Math.random, taken), left);
  // Every one yours: one of them all the same, for a name to change.
  for (let i = 0; i < 20; i++) assert.ok(FLAT.includes(randomIslandName('flat', Math.random, FLAT)));
});
