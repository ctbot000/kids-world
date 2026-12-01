// Trading parts of soul weapons with a friend on Adventure Isle (shared/trades.js):
// what each side may put in, asking and coming, a change being a new version that
// neither has said yes to, done only once both said yes to the same; at the host,
// who may trade with whom (not on the isle, not in a duel, not with the AI friend,
// nor with a page from before trading), and what both are told — and on each page,
// only parts to spare going out, what came in counted, and the sticker for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { XP_FOR } from '../public/js/shared/levels.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import * as S from '../public/js/shared/souls.js';
import { STAT_KEYS, STICKERS } from '../public/js/shared/stickers.js';
import { ASK_EVERY_MS, ASK_MS, cleanGive, cleanWants, partsIn, TRADE_KINDS, Trades } from '../public/js/shared/trades.js';

const LOOK = { animal: 'cat', fur: 'orange', shirt: 3, hat: 'none' };

// ---------------------------------------------------------------- what is sent

test('a side of a trade: real parts only, each once, in order, at most a dozen kinds', () => {
  assert.deepEqual(
    cleanGive([
      ['wild', 2, 1],
      ['star', 7, 3],
      ['star', 0, 2],
      ['star', 8, 1],
      ['moon', 0, 1],
      ['star', 0, 0],
      ['star', 1, 1.5],
      ['star', -1, 1],
      'star',
      null,
      ['book', 5, 500],
    ]),
    [
      ['star', 0, 2],
      ['star', 7, 3],
      ['wild', 2, 1],
      ['book', 5, S.PART_MAX],
    ],
    'none of a part that is not there, none of none, the most anyone keeps',
  );
  assert.deepEqual(
    cleanGive([
      ['star', 1, 1],
      ['star', 1, 4],
    ]),
    [['star', 1, 4]],
    'a part said twice, the last',
  );
  assert.deepEqual(cleanGive('star'), []);
  const lots = S.SOULS.flatMap((w) => w.parts.map((_, i) => [w.key, i, 1]));
  assert.equal(cleanGive(lots).length, TRADE_KINDS);
  assert.deepEqual(
    cleanWants([
      ['nod', 1],
      ['star', 0],
      ['star', 0],
      ['star', 9],
      ['x', 1],
    ]),
    [
      ['star', 0],
      ['nod', 1],
    ],
  );
  assert.equal(partsIn([['star', 0, 2], ['wild', 1, 3]]), 5);
});

// ---------------------------------------------------------------- the trade

test('asked, come, put in, both said yes to the same: done', () => {
  const tr = new Trades();
  assert.equal(tr.ask(1, 1, 0).why, 'self');
  const { trade: t } = tr.ask(1, 2, 0);
  assert.deepEqual([t.a, t.b, t.here, t.v], [1, 2, false, 1]);
  assert.equal(tr.ask(3, 2, 0).why, 'busy', 'asked already');
  assert.deepEqual(tr.ask(1, 3, 0), { why: 'mine', with: 2 }, 'in one already');
  assert.equal(tr.ask(1, 2, 0).trade, t, 'asked again: the same');
  // Nobody says yes before both are there.
  assert.equal(tr.give(1, t.id, [['star', 0, 1]]), t);
  assert.equal(tr.ok(1, t.id, t.v, true), null, 'not before they came');
  assert.equal(tr.join(1, t.id), null, 'only the one asked comes');
  assert.equal(tr.join(2, t.id + 1), null);
  assert.equal(tr.join(2, t.id), t);
  assert.ok(t.here);
  assert.equal(tr.join(2, t.id), null, 'once');
  // A change is a new version.
  const v = t.v;
  assert.equal(tr.give(2, t.id, [['star', 3, 2]], [['star', 0]]), t);
  assert.equal(t.v, v + 1);
  assert.deepEqual(t.wants, [[], [['star', 0]]]);
  assert.equal(tr.give(2, t.id, [['star', 3, 2]], [['star', 0]]), null, 'nothing changed');
  assert.equal(tr.give(3, t.id, [['star', 1, 1]]), null, 'nobody else');
  assert.deepEqual(tr.ok(1, t.id, v, true), null, 'yes to one changed since');
  assert.deepEqual(tr.ok(1, t.id, t.v, true), { trade: t, done: false });
  assert.deepEqual(t.ok, [true, false]);
  // What one lacks may change without it being a new trade; what is in it may not.
  tr.give(1, t.id, [['star', 0, 1]], [['star', 3]]);
  assert.deepEqual(t.ok, [true, false], 'only what they lack');
  tr.give(2, t.id, [['star', 3, 1]]);
  assert.deepEqual(t.ok, [false, false], 'a change, and neither has said yes to it');
  assert.deepEqual(t.wants[1], [['star', 0]], 'what they lack kept when not said');
  tr.ok(2, t.id, t.v, true);
  assert.equal(tr.ok(2, t.id, t.v, true), null, 'said already');
  assert.deepEqual(tr.ok(2, t.id, t.v, false), { trade: t, done: false }, 'not yet, after all');
  tr.ok(2, t.id, t.v, true);
  assert.deepEqual(tr.ok(1, t.id, t.v, true), { trade: t, done: true });
  assert.equal(tr.of(1), null, 'over');
  assert.deepEqual(t.give, [[['star', 0, 1]], [['star', 3, 1]]]);
});

test('nothing in it is no trade; a present is', () => {
  const tr = new Trades();
  const { trade: t } = tr.ask(1, 2, 0);
  tr.join(2, t.id);
  assert.equal(tr.ok(1, t.id, t.v, true), null, 'nothing in it');
  tr.give(2, t.id, [['nod', 2, 1]]);
  tr.ok(1, t.id, t.v, true);
  assert.ok(tr.ok(2, t.id, t.v, true).done, 'something given for nothing');
});

test('asked by each other at once: the second comes to the first', () => {
  const tr = new Trades();
  const { trade: t } = tr.ask(1, 2, 0);
  const back = tr.ask(2, 1, 5);
  assert.deepEqual(back, { trade: t, joined: true });
  assert.ok(t.here);
});

test('stopped by either, someone gone, or never come: over', () => {
  const tr = new Trades();
  const { trade: t } = tr.ask(1, 2, 0);
  assert.equal(tr.close(3, t.id), null, 'not theirs to stop');
  assert.equal(tr.close(2, t.id), t, 'not now');
  assert.equal(tr.list.size, 0);
  const { trade: u } = tr.ask(1, 2, 0);
  assert.equal(tr.left(5), null);
  assert.equal(tr.left(2), u);
  assert.equal(tr.of(1), null, 'free again');
  const { trade: late } = tr.ask(1, 2, 1000);
  const { trade: came } = tr.ask(3, 4, 1000);
  tr.join(4, came.id);
  assert.deepEqual(tr.expire(1000 + ASK_MS - 1), []);
  assert.deepEqual(tr.expire(1000 + ASK_MS), [late], 'the one asked never came');
  assert.equal(tr.of(3), came, 'come, it waits as long as they like');
});

// ---------------------------------------------------------------- your parts

test('only parts to spare go, never the one a weapon still wants; what comes is kept, the new ones said', () => {
  const souls = S.cleanSouls({ parts: { star: [2, 1, 0, 0, 0, 0, 0, 0], nod: [1, 1, 1, 1, 1, 3] }, made: ['nod'] });
  assert.deepEqual(S.spareParts(souls), [
    ['star', 0, 1],
    ['nod', 0, 1],
    ['nod', 1, 1],
    ['nod', 2, 1],
    ['nod', 3, 1],
    ['nod', 4, 1],
    ['nod', 5, 3],
  ]);
  const wanted = S.partsWanted(souls);
  assert.deepEqual(
    wanted.filter(([k]) => k === 'star'),
    [2, 3, 4, 5, 6, 7].map((i) => ['star', i]),
  );
  assert.ok(!wanted.some(([k]) => k === 'nod'), 'put together already');
  assert.ok(wanted.some(([k]) => k === 'book'), 'none found yet, every one');
  const done = S.tradeParts(
    souls,
    [
      ['star', 0, 2],
      ['star', 1, 1],
      ['nod', 5, 3],
    ],
    [
      ['star', 2, 1],
      ['star', 0, 1],
      ['wild', 4, 2],
    ],
  );
  assert.deepEqual(done.gave, [
    ['star', 0, 1],
    ['nod', 5, 3],
  ]);
  assert.deepEqual(done.got, [
    ['star', 2, 1],
    ['star', 0, 1],
    ['wild', 4, 2],
  ]);
  assert.deepEqual(done.fresh, [
    ['star', 2],
    ['wild', 4],
  ]);
  assert.deepEqual(souls.parts.star, [2, 1, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(souls.parts.nod, [1, 1, 1, 1, 1, 0]);
  assert.deepEqual(souls.parts.wild, [0, 0, 0, 0, 2, 0]);
  // Never more than anyone keeps; and nothing left of a weapon, none of it.
  const full = S.cleanSouls({ parts: { star: [S.PART_MAX, 0, 0, 0, 0, 0, 0, 0] }, held: ['rainbow'] });
  full.parts.rainbow = [1, 0, 0, 0, 0, 0, 0];
  const capped = S.tradeParts(full, [['rainbow', 0, 1]], [['star', 0, 5]]);
  assert.deepEqual(capped, { gave: [['rainbow', 0, 1]], got: [], fresh: [] });
  assert.equal(full.parts.rainbow, undefined);
});

test('a trade on your page: counted, with a sticker and XP for it', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  try {
    const { Profile } = await import('../public/js/profile.js');
    const p = new Profile('adventure');
    p.data.gear.souls.parts = { star: [3, 0, 0, 0, 0, 0, 0, 0] };
    const nothing = p.tradeParts([['star', 1, 1]], []);
    assert.deepEqual(nothing, { gave: [], got: [], fresh: [] });
    assert.equal(p.data.stats.trades, 0, 'nothing changed hands');
    const done = p.tradeParts([['star', 0, 2], ['moon', 1, 1]], [['star', 5, 1]]);
    assert.deepEqual(done.gave, [['star', 0, 2]]);
    assert.deepEqual(p.data.gear.souls.parts.star, [1, 0, 0, 0, 0, 1, 0, 0]);
    assert.equal(p.data.stats.trades, 1);
    assert.ok(p.data.stickers.swapsies, 'Swapsies');
    assert.ok(STAT_KEYS.includes('trades') && XP_FOR.trades.xp > 0);
    assert.ok(STICKERS.find((s) => s.key === 'swapsies').test({ trades: 1 }));
    assert.deepEqual(new Profile('adventure').data.gear.souls.parts.star, [1, 0, 0, 0, 0, 1, 0, 0], 'kept');
  } finally {
    delete globalThis.localStorage;
  }
});

// ---------------------------------------------------------------- at the host

function isle(opts = {}) {
  const time = { t: 1_000_000 };
  const room = new Room({ code: '717171', adventure: true, shared: true, stage: 1, seed: 9, now: () => time.t, ...opts });
  const join = (name, extra = { trade: true }) => {
    const c = { inbox: [], close() {} };
    c.send = (text) => c.inbox.push(JSON.parse(text));
    c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
    c.all = (t) => c.inbox.filter((m) => m.t === t);
    room.attach(c);
    room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: LOOK, tickets: [], ...extra });
    c.pid = c.inbox.find((m) => m.t === 'welcome').you;
    return c;
  };
  return { room, time, join };
}

test('on the isle: asked, come, put in, both say yes, and the parts change hands on both pages; everyone hears', () => {
  const { room, time, join } = isle();
  const a = join('Keen Owl');
  const b = join('Brave Fox');
  const c = join('Happy Panda');
  const say = (conn, msg) => room.receive(conn, { t: 'trade', ...msg });
  say(a, { op: 'ask', to: b.pid });
  const asked = b.last('trade').s;
  assert.deepEqual([asked.a, asked.b, asked.here], [a.pid, b.pid, false]);
  assert.deepEqual(a.last('trade').s, asked, 'both told');
  assert.equal(c.all('trade').length, 0, 'nobody else');
  say(b, { op: 'join', id: asked.id });
  assert.ok(a.last('trade').s.here);
  say(a, { op: 'give', id: asked.id, give: [['star', 0, 2]], wants: [['star', 3]] });
  say(b, { op: 'give', id: asked.id, give: [['star', 3, 1]], wants: [['star', 0]] });
  const s = b.last('trade').s;
  assert.deepEqual(s.give, [[['star', 0, 2]], [['star', 3, 1]]]);
  assert.deepEqual(s.wants, [[['star', 3]], [['star', 0]]]);
  say(a, { op: 'ok', id: s.id, v: s.v - 1, on: true });
  assert.deepEqual(b.last('trade').s.ok, [false, false], 'yes to what it was before: nothing');
  say(a, { op: 'ok', id: s.id, v: s.v, on: true });
  assert.deepEqual(b.last('trade').s.ok, [true, false]);
  say(c, { op: 'ok', id: s.id, v: s.v, on: true });
  say(c, { op: 'close', id: s.id });
  assert.ok(room.trades.of(a.pid), 'not theirs');
  say(b, { op: 'ok', id: s.id, v: s.v, on: true });
  for (const conn of [a, b]) assert.deepEqual(conn.last('trade'), { t: 'trade', s: null, done: { id: s.id, a: a.pid, b: b.pid, give: s.give } });
  assert.deepEqual(c.last('soul'), { t: 'soul', op: 'traded', pid: a.pid, with: b.pid }, 'everyone hears');
  assert.equal(room.trades.list.size, 0);
  // Asking again is not too often.
  say(a, { op: 'ask', to: c.pid });
  assert.equal(room.trades.of(c.pid), null);
  time.t += ASK_EVERY_MS;
  say(a, { op: 'ask', to: c.pid });
  assert.ok(room.trades.of(c.pid));
});

test('nobody trades with the AI friend, a page from before trading, someone gone, or someone trading already', () => {
  const { room, time, join } = isle();
  const a = join('Keen Owl');
  const old = join('Old Page', {});
  const pip = join('Pip', { ai: true, trade: true });
  const b = join('Brave Fox');
  const c = join('Happy Panda');
  const ask = (from, to) => {
    time.t += ASK_EVERY_MS;
    room.receive(from, { t: 'trade', op: 'ask', to });
    return from.last('notice')?.text ?? '';
  };
  assert.match(ask(a, old.pid), /Old Page has to reload/);
  assert.match(ask(a, pip.pid), /not on this island/);
  assert.match(ask(a, a.pid), /not on this island/);
  assert.match(ask(a, 999), /not on this island/);
  assert.equal(room.trades.list.size, 0);
  ask(a, b.pid);
  assert.match(ask(c, b.pid), /Brave Fox is trading with somebody else/);
  assert.match(ask(a, c.pid), /Finish trading with Brave Fox first/);
  // Asked by each other at once, it is one trade.
  ask(b, a.pid);
  assert.ok(room.trades.of(a.pid).here);
  assert.equal(room.trades.list.size, 1);
});

test('stopped, gone, or never come: both told, and why', () => {
  const { room, time, join } = isle();
  const a = join('Keen Owl');
  const b = join('Brave Fox');
  room.receive(a, { t: 'trade', op: 'ask', to: b.pid });
  const { id } = b.last('trade').s;
  room.receive(b, { t: 'trade', op: 'close', id });
  for (const conn of [a, b]) assert.deepEqual(conn.last('trade').end, { id, a: a.pid, b: b.pid, here: false, by: b.pid }, 'not now');
  time.t += ASK_EVERY_MS;
  room.receive(a, { t: 'trade', op: 'ask', to: b.pid });
  const late = b.last('trade').s;
  for (let i = 0; i < ASK_MS / 1000; i++) {
    time.t += 1000;
    room.tick();
  }
  assert.deepEqual(a.last('trade').end, { id: late.id, a: a.pid, b: b.pid, here: false, late: true }, 'never came');
  time.t += ASK_EVERY_MS;
  room.receive(b, { t: 'trade', op: 'ask', to: a.pid });
  const s = a.last('trade').s;
  room.receive(a, { t: 'trade', op: 'join', id: s.id });
  room.detach(b);
  assert.deepEqual(a.last('trade').end, { id: s.id, a: b.pid, b: a.pid, here: true, gone: b.pid }, 'gone from the island');
  assert.equal(room.trades.list.size, 0);
});

test('back in the middle of a trade, a page is told of it again; a page that cannot trade is out of it', () => {
  const { room, join } = isle();
  const a = join('Keen Owl');
  const b = join('Brave Fox');
  room.receive(a, { t: 'trade', op: 'ask', to: b.pid });
  const { id } = b.last('trade').s;
  room.receive(b, { t: 'trade', op: 'join', id });
  room.receive(b, { t: 'trade', op: 'give', id, give: [['nod', 1, 1]] });
  // Fox's page reloads: the same player, a new page, that page told of the trade.
  const token = b.inbox.find((m) => m.t === 'welcome').token;
  const again = join('Brave Fox', { trade: true, token });
  assert.equal(again.pid, b.pid);
  assert.deepEqual(again.last('trade').s.give[1], [['nod', 1, 1]]);
  assert.ok(room.trades.of(a.pid));
  // And once more on a page from before trading: the trade is off, and Owl hears so.
  const old = join('Brave Fox', { token });
  assert.equal(old.pid, b.pid);
  assert.equal(room.trades.of(a.pid), null);
  assert.deepEqual(a.last('trade').end, { id, a: a.pid, b: b.pid, here: true, gone: b.pid });
});

test('only on the isle, and never in a duel with a soul', () => {
  const home = new Room({ code: '123456', theme: 'flat', seed: 7 });
  const duel = isle({ soul: 'star' });
  for (const room of [home, duel.room]) {
    const join = (name) => {
      const c = { inbox: [], close() {}, send: (text) => c.inbox.push(JSON.parse(text)) };
      room.attach(c);
      room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: LOOK, tickets: [], trade: true });
      c.pid = c.inbox.find((m) => m.t === 'welcome')?.you;
      return c;
    };
    const a = join('Keen Owl');
    const b = join('Brave Fox');
    room.receive(a, { t: 'trade', op: 'ask', to: b.pid });
    assert.equal(room.trades.list.size, 0);
  }
});
