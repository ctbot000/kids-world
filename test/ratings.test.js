// Players' stars for the episodes of Adventure Isle's story (shared/
// ratings.js): what a rating is, how each episode was liked, and the keeper
// keeping each player's latest for each episode, only from a logged-in player
// whose copy of the isle's world of them says they saw it told to its end,
// never over a file it cannot read; and the admin page's list of them. The
// protocol is driven without WebRTC. (In a page, end to end: e2e.test.js.)
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Reassembler, sendText } from '../public/js/shared/framing.js';
import { EPISODES, toldKey } from '../public/js/shared/isle-story.js';
import { KEEPER_VERSION } from '../public/js/shared/keeper.js';
import { cleanRating, ratingSummary, STAR_WORDS, STARS, starsText } from '../public/js/shared/ratings.js';
import { adminHandler } from '../server/admin.js';
import { createIdentity, Keeper, KeeperStore } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';

const dirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-ratings-'));
  dirs.push(dir);
  return dir;
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))));

const TABLET = 'a1'.repeat(16);
const PHONE = 'b2'.repeat(16);
const GUEST = 'd4'.repeat(16);
const PASSWORD = 'rocket-apple7';

async function page(keeper, device, nonce) {
  const replies = [];
  const pieces = new Reassembler();
  const conn = keeper.connection({ id: `page-${Math.random()}`, peer: 'page', pc: { close() {} } });
  conn.dc = {
    isOpen: () => !conn.closed,
    sendMessage: (piece) => {
      const text = pieces.accept(piece);
      if (text != null) replies.push(JSON.parse(text));
    },
    close() {},
  };
  keeper.conns.set(conn.id, conn);
  const say = async (msg) => {
    const parts = [];
    sendText({ send: (part) => parts.push(part) }, JSON.stringify(msg));
    const before = replies.length;
    for (const part of parts) await keeper.receive(conn, part);
    return replies.length > before ? replies.at(-1) : null;
  };
  await say({ t: 'hello', v: KEEPER_VERSION, nonce: nonce.repeat(16) });
  await say({ t: 'me', device });
  return { conn, say };
}

async function keeperWith(clock) {
  const dir = await tempDir();
  const now = () => clock.t;
  const store = await new KeeperStore(dir, { now }).open();
  const keeper = new Keeper({ store, identity: await createIdentity(dir), log: () => {}, now });
  await keeper.loadKey();
  return { dir, store, keeper };
}

// The isle's world of a player as their page sends it: these episodes seen
// told to their end.
const toldThrough = (page, name, ...episodes) => page.say({ t: 'adventure', profile: { name, stats: Object.fromEntries(episodes.map((n) => [toldKey(n), 1])) } });

test('a rating is a whole number of stars from one to five for an episode the story has', () => {
  assert.equal(STARS, 5);
  assert.equal(STAR_WORDS.length, STARS + 1, 'a word for each number of stars');
  assert.deepEqual(cleanRating({ episode: 2, stars: 4, journey: 3 }), { episode: 2, stars: 4, journey: 3 });
  assert.deepEqual(cleanRating({ episode: 1, stars: 5 }), { episode: 1, stars: 5, journey: 1 }, 'the first journey unless it says');
  assert.deepEqual(cleanRating({ episode: EPISODES.length, stars: 1, journey: 1e9, extra: 'x' }), { episode: EPISODES.length, stars: 1, journey: 999 });
  for (const episode of [0, EPISODES.length + 1, 1.5, '1', null, -1]) assert.equal(cleanRating({ episode, stars: 3 }), null, `episode ${episode}`);
  for (const stars of [0, 6, 2.5, '3', null, NaN]) assert.equal(cleanRating({ episode: 1, stars }), null, `stars ${stars}`);
  assert.equal(cleanRating({ episode: 1, stars: 3, journey: 0 }).journey, 1);
  assert.equal(cleanRating(null), null);
  assert.equal(cleanRating('5 stars'), null);
  assert.equal(starsText(4), '★★★★☆');
  assert.equal(starsText(1), '★☆☆☆☆');
});

test('each episode’s ratings are summed up in the story’s order: how many, the average and how many gave each number of stars', () => {
  const summary = ratingSummary([
    { episode: 1, stars: 5 },
    { episode: 1, stars: 4 },
    { episode: 1, stars: 4 },
    { episode: 3, stars: 2 },
    { episode: 3, stars: 9 },
    { episode: 99, stars: 5 },
  ]);
  assert.deepEqual(
    summary.map((s) => s.episode),
    EPISODES.map((e) => e.n),
  );
  assert.deepEqual(summary[0], { episode: 1, count: 3, average: 13 / 3, stars: [0, 0, 0, 2, 1] });
  assert.deepEqual(summary[1], { episode: 2, count: 0, average: 0, stars: [0, 0, 0, 0, 0] }, 'none yet');
  assert.deepEqual(summary[2], { episode: 3, count: 1, average: 2, stars: [0, 1, 0, 0, 0] }, 'nothing that is no rating counted');
});

test('the keeper keeps a logged-in player’s latest stars for each episode they saw told to its end, and only theirs', async () => {
  const clock = { t: Date.UTC(2026, 10, 29, 3) };
  const { store, keeper } = await keeperWith(clock);

  // Nobody rates without logging in.
  const guest = await page(keeper, GUEST, '11');
  const refused = await guest.say({ t: 'rate', rating: { episode: 1, stars: 5 } });
  assert.equal(refused.t, 'error');
  assert.match(refused.text, /Log in to rate an episode/);

  const tablet = await page(keeper, TABLET, '22');
  const made = await tablet.say({ t: 'make-login', username: 'Otter Fan', password: PASSWORD, profile: { name: 'Sunny Otter', look: { animal: 'cat' } } });
  const phone = await page(keeper, PHONE, '33');
  const other = await phone.say({ t: 'make-login', username: 'Brave Fox', password: PASSWORD, profile: { name: 'Brave Fox' } });

  // Not an episode they saw told to its end, as far as the keeper knows: not yet.
  const early = await tablet.say({ t: 'rate', rating: { episode: 1, stars: 5 } });
  assert.equal(early.code, 'early');
  assert.match(early.text, /Episode 1/);
  await toldThrough(tablet, 'Sunny Otter', 1);
  assert.equal((await tablet.say({ t: 'rate', rating: { episode: 2, stars: 5 } })).code, 'early', 'nor another one');
  // Nothing that is no rating.
  for (const rating of [{ episode: 1, stars: 6 }, { episode: 1, stars: 0 }, { episode: 10, stars: 3 }, 'five']) {
    const bad = await tablet.say({ t: 'rate', rating });
    assert.equal(bad.code, 'bad', JSON.stringify(rating));
  }
  assert.deepEqual(await store.ratings(), []);

  // Kept, under their name and username, and said on the admin page's recent activity.
  clock.t += 1000;
  const kept = await tablet.say({ t: 'rate', rating: { episode: 1, stars: 4, journey: 1 } });
  assert.deepEqual(kept, { t: 'kept', what: 'rate', episode: 1, stars: 4 });
  assert.deepEqual(await store.ratings(), [{ player: made.player, name: 'Sunny Otter', username: 'Otter Fan', episode: 1, stars: 4, journey: 1, at: clock.t }]);
  assert.deepEqual(keeper.recent[0], { at: clock.t, device: made.player, what: 'rating', player: 'Sunny Otter', episode: 1, stars: 4 });

  // Their latest for an episode is the one that counts; each episode has its own.
  await toldThrough(tablet, 'Sunny Otter', 1, 2);
  clock.t += 1000;
  await tablet.say({ t: 'rate', rating: { episode: 2, stars: 3 } });
  clock.t += 1000;
  await tablet.say({ t: 'rate', rating: { episode: 1, stars: 5, journey: 2 } });
  await toldThrough(phone, 'Brave Fox', 1);
  clock.t += 1000;
  await phone.say({ t: 'rate', rating: { episode: 1, stars: 2 } });
  const all = await store.ratings();
  assert.deepEqual(
    all.map((r) => [r.name, r.episode, r.stars, r.journey]),
    [
      ['Brave Fox', 1, 2, 1],
      ['Sunny Otter', 1, 5, 2],
      ['Sunny Otter', 2, 3, 1],
    ],
    'the latest first',
  );
  assert.equal(all[0].player, other.player);
  assert.deepEqual(
    ratingSummary(all).slice(0, 2).map((s) => [s.count, s.average]),
    [
      [2, 3.5],
      [1, 3],
    ],
  );

  // One there that cannot be read is never written over: the rating fails,
  // and the file is just as it was.
  const file = store.path(made.player, 'ratings.json');
  await writeFile(file, '{"1":{"stars":5,');
  const damaged = await tablet.say({ t: 'rate', rating: { episode: 2, stars: 1 } });
  assert.equal(damaged.t, 'error');
  assert.notEqual(damaged.code, 'bad', 'not a refusal: the page tries again later');
  assert.equal(await readFile(file, 'utf8'), '{"1":{"stars":5,');
  assert.deepEqual(
    (await store.ratings()).map((r) => r.name),
    ['Brave Fox'],
    'the admin page shows what it can',
  );

  // A player's ratings go with their copies.
  assert.equal(await store.deleteDevice(other.player), true);
  assert.deepEqual(await store.ratings(), []);
});

test('the admin page lists every rating, the latest first', async () => {
  const clock = { t: Date.UTC(2026, 10, 29, 3) };
  const { store, keeper } = await keeperWith(clock);
  const tablet = await page(keeper, TABLET, '22');
  await tablet.say({ t: 'make-login', username: 'Otter Fan', password: PASSWORD, profile: { name: 'Sunny Otter' } });
  await toldThrough(tablet, 'Sunny Otter', 1);
  await tablet.say({ t: 'rate', rating: { episode: 1, stars: 5 } });
  const web = createGameServer({ log: () => {}, publicAdventure: false, admin: adminHandler({ store, keeper }) });
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  try {
    const url = `http://127.0.0.1:${web.address().port}/admin/api/ratings`;
    const res = await fetch(url);
    assert.equal(res.status, 200);
    const { ratings } = await res.json();
    assert.deepEqual(
      ratings.map((r) => [r.name, r.username, r.episode, r.stars]),
      [['Sunny Otter', 'Otter Fan', 1, 5]],
    );
    assert.equal((await fetch(url, { method: 'POST', headers: { 'X-Kids-World-Admin': '1' } })).status, 405);
  } finally {
    await web.shutdown();
  }
});
