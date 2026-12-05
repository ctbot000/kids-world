// What the AI friend remembers (server/memory.js), as a person does: the
// friends it knows by their logins, what it noticed about them and the times
// they had, and its own diary; memories fade unless they come back to mind,
// important ones slowest, a fading one is only half remembered, and the
// faded are forgotten. Saved and read again.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Memory, reflectMessages, REFLECT_SCHEMA, retention, whenSaid } from '../server/memory.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const dirs = [];
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))));

// A memory whose clock is set by hand.
function memory(options = {}) {
  const clock = { now: Date.UTC(2026, 11, 5, 3, 0) };
  const m = new Memory({ now: () => clock.now, ...options });
  return { m, clock, pass: (ms) => (clock.now += ms) };
}

test('times are said as a person says them: exactly lately, vaguer long ago', () => {
  const now = Date.UTC(2026, 11, 5, 12, 0);
  assert.equal(whenSaid(now - 5 * 60000, now), 'just now');
  assert.equal(whenSaid(now - HOUR, now), 'earlier today');
  assert.equal(whenSaid(now - DAY, now), 'yesterday');
  assert.equal(whenSaid(now - 3 * DAY, now), '3 days ago');
  assert.equal(whenSaid(now - 9 * DAY, now), 'last week');
  assert.equal(whenSaid(now - 20 * DAY, now), '3 weeks ago');
  assert.equal(whenSaid(now - 45 * DAY, now), 'last month');
  assert.equal(whenSaid(now - 120 * DAY, now), 'a few months ago');
  assert.equal(whenSaid(now - 400 * DAY, now), 'a long time ago');
});

test('a friend met for the first time, then again: when, how often, and what it remembers', () => {
  const { m, pass } = memory();
  assert.match(m.recall('minji_01', 'Minji').join('\n'), /never met Minji before/);
  assert.equal(m.knows('minji_01'), false);
  m.met('minji_01', 'Minji');
  assert.equal(m.knows('minji_01'), true);
  assert.match(m.recall('minji_01', 'Minji')[0], /^You met Minji for the first time just now: this is your first time playing together\.$/);
  assert.ok(m.note('minji_01', 'loves dinosaurs'));
  assert.ok(m.note('MINJI_01', 'has a puppy called Biscuit', 3), 'a username in any case');
  assert.ok(m.happened('minji_01', 'built a giant T. rex together', 'Maple Fields'));
  pass(DAY + 2 * HOUR);
  m.met('minji_01', 'Star');
  const lines = m.recall('minji_01', 'Star');
  assert.match(lines[0], /^You know Star \(who went by "Minji" before\): you first met yesterday, and this is time number 2 you play together; the time before was yesterday\.$/);
  assert.ok(lines.includes('- loves dinosaurs'));
  assert.ok(lines.includes('- has a puppy called Biscuit'));
  assert.ok(lines.includes('- yesterday: built a giant T. rex together'));
});

test('saying the same thing again freshens a memory rather than keeping it twice', () => {
  const { m } = memory();
  m.met('theo', 'Theo');
  m.note('theo', 'loves dinosaurs');
  m.note('theo', 'Loves dinosaurs!');
  m.note('theo', 'likes pink');
  assert.deepEqual(m.summary().friends[0].facts.map((f) => f.text), ['Loves dinosaurs!', 'likes pink']);
  assert.ok(m.forget('theo', 'likes pink'));
  assert.deepEqual(m.summary().friends[0].facts.map((f) => f.text), ['Loves dinosaurs!']);
  assert.equal(m.note('theo', '   '), false);
});

test('told again with more to it, memories become one; told with less, the memory is only freshened', () => {
  const { m } = memory();
  m.met('minji_01', 'Minji');
  assert.equal(m.note('minji_01', 'has a little sister', 3), true);
  assert.equal(m.note('minji_01', 'loves dinosaurs'), true);
  assert.equal(m.note('minji_01', 'Has a little sister called Jiwoo'), true, 'more to it');
  assert.equal(m.note('minji_01', 'sister called Jiwoo'), false, 'nothing new');
  assert.equal(m.note('minji_01', 'loves pink, has a cat called Mochi'), true);
  assert.equal(m.note('minji_01', 'cat called Mochi'), false, 'one of the things it said');
  assert.equal(m.note('minji_01', 'loves pink'), false);
  assert.equal(m.note('minji_01', 'has a puppy who loves dinosaurs'), true, 'about the puppy, not her');
  assert.equal(m.note('minji_01', 'is funny'), true);
  assert.equal(m.note('minji_01', 'is funny; wants a dragon next time'), true, 'one thing it knew, and another');
  const facts = m.summary().friends[0].facts;
  assert.deepEqual(facts.map((f) => f.text), ['Has a little sister called Jiwoo', 'loves dinosaurs', 'loves pink, has a cat called Mochi', 'has a puppy who loves dinosaurs', 'is funny; wants a dragon next time']);
  assert.equal(m.friends.get('minji_01').facts[0].weight, 3, 'as important as the one it grew from');
});

test('memories fade unless they come back to mind; important ones last; the faded are forgotten', () => {
  const { m, pass, clock } = memory();
  m.met('minji_01', 'Minji');
  m.note('minji_01', 'likes the colour green', 1);
  m.note('minji_01', 'loves dinosaurs', 2);
  m.note('minji_01', 'birthday is in May', 3);
  pass(6 * DAY);
  let lines = m.recall('minji_01', 'Minji');
  assert.ok(lines.includes('- likes the colour green (you only half remember this)'), 'a little thing fades first');
  assert.ok(lines.includes('- loves dinosaurs'));
  assert.ok(lines.includes('- birthday is in May'));
  // Come back to mind just now: it lasts longer than before.
  const fact = m.friends.get('minji_01').facts.find((f) => f.text === 'loves dinosaurs');
  assert.equal(fact.recalls, 1);
  assert.equal(fact.seen, clock.now);
  m.recall('minji_01', 'Minji');
  assert.equal(fact.recalls, 1, 'not again within a few hours');
  pass(70 * DAY);
  lines = m.recall('minji_01', 'Minji');
  assert.ok(!lines.some((l) => l.includes('green')), 'forgotten');
  assert.ok(lines.includes('- birthday is in May'), 'an important one lasts');
  m.prune();
  assert.ok(!m.friends.get('minji_01').facts.some((f) => f.text.includes('green')));
  assert.ok(retention({ weight: 3, at: 0, seen: 0, recalls: 0 }, 30 * DAY) > retention({ weight: 2, at: 0, seen: 0, recalls: 0 }, 30 * DAY));
  assert.ok(retention({ weight: 2, at: 0, seen: 0, recalls: 4 }, 30 * DAY) > retention({ weight: 2, at: 0, seen: 0, recalls: 0 }, 30 * DAY));
});

test('its diary, and what it remembers, are saved and read again', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-memory-'));
  dirs.push(dir);
  const file = join(dir, 'ai-friend-memory.json');
  const { m, pass } = memory({ file });
  m.met('minji_01', 'Minji');
  m.note('minji_01', 'loves dinosaurs', 3);
  m.write('I built a giant T. rex for Minji on Maple Fields.');
  pass(HOUR);
  m.write('I visited Theo’s island, and played with a friend.');
  assert.deepEqual(m.lately(), ['- earlier today: I built a giant T. rex for Minji on Maple Fields.', '- just now: I visited Theo’s island, and played with a friend.']);
  await m.save();
  const kept = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(kept.friends.minji_01.facts[0].text, 'loves dinosaurs');
  const again = new Memory({ file, now: () => m.now() });
  await again.load();
  assert.equal(again.knows('minji_01'), true);
  assert.ok(again.recall('minji_01', 'Minji').includes('- loves dinosaurs'));
  assert.equal(again.diary.length, 2);
  assert.deepEqual(again.summary({ friends: 1, diary: 1 }).diary.map((d) => d.text), ['I visited Theo’s island, and played with a friend.']);
});

test('looking back, its model is told what happened and what it knows already, and answers in a set shape', () => {
  const [system, user] = reflectMessages('Pip 🤖', { where: 'the island "Maple Fields"', said: ['Minji: I love dinosaurs', 'Pip 🤖 (you): Me too!'], done: ['you started building a T. rex for Minji'], known: [['About Minji:', 'You met Minji for the first time just now: this is your first time playing together.']] });
  assert.match(system.content, /Pip 🤖/);
  assert.match(user.content, /What happened:\n- you started building a T\. rex for Minji/);
  assert.match(user.content, /Minji: I love dinosaurs/);
  assert.match(user.content, /About Minji:/);
  assert.match(user.content, /Never remember passwords/);
  assert.deepEqual(REFLECT_SCHEMA.required, ['friends', 'diary']);
});
