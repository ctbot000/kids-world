// Stamina (stamina.js): what a soul weapon's swings take out of you. Five
// swings from full, then none till enough has come back, which it does only
// after a rest since the last swing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Stamina, STAMINA } from '../public/js/shared/stamina.js';

test('a soul weapon swings five times from full, then waits for stamina', () => {
  const s = new Stamina(0);
  const swings = STAMINA.max / STAMINA.cost;
  assert.equal(swings, 5);
  for (let i = 0; i < swings; i++) assert.equal(s.spend(100 + i * 50), true, `swing ${i + 1}`);
  assert.equal(s.spend(400), false);
  // Refused, nothing was spent, and it is no quicker for trying.
  assert.equal(s.level(400), 0);
  const wait = s.wait(400);
  assert.equal(wait, 300 + STAMINA.rest - 400 + (STAMINA.cost / STAMINA.refill) * 1000);
  assert.equal(s.spend(400 + wait - 1), false);
  assert.equal(s.spend(400 + wait), true);
});

test('stamina comes back only after a rest, and never past full', () => {
  const s = new Stamina(0);
  s.spend(1000);
  assert.equal(s.level(1000 + STAMINA.rest), STAMINA.max - STAMINA.cost);
  assert.equal(s.level(1000 + STAMINA.rest + 500), STAMINA.max - STAMINA.cost + STAMINA.refill / 2);
  assert.equal(s.level(1e6), STAMINA.max);
  assert.equal(s.share(1e6), 1);
  assert.equal(s.wait(1e6), 0);
  s.spend(1e6);
  s.fill(1e6);
  assert.equal(s.level(1e6), STAMINA.max);
});
