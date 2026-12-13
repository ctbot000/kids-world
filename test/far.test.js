// The islands at the far ends of an island's sea bridges, as a page knows
// them (far.js): your own from their saves, anyone else's seen live from
// its own room (room.js peek), kept up as it changes, and walked onto.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/js/shared/blocks.js';
import { diffCells, FarIslands } from '../public/js/far.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { World } from '../public/js/shared/world.js';

const HOME = { code: '123456', name: 'Sunny Cove', theme: 'sunny' };

// A link to an island as net.js's are, played by hand: what it starts with
// and sends kept, and what it hears passed on.
class FakeLink extends EventTarget {
  constructor(code) {
    super();
    this.code = code;
    this.sent = [];
    this.closed = false;
  }
  start(first) {
    this.first = first();
  }
  send(msg) {
    this.sent.push(msg);
  }
  close() {
    this.closed = true;
  }
  hear(msg) {
    this.dispatchEvent(new CustomEvent('message', { detail: msg }));
  }
}

// A friend's island with a sea bridge on its east edge, leading to `to`
// (or nowhere), and the friend on it.
function friendIsland(code, to = HOME) {
  const room = new Room({ code, theme: 'candy', name: 'Candy Bay', seed: 7 });
  const w = room.world;
  const z = Math.floor(w.D / 2);
  const y = w.sea + 2;
  for (let q = -2; q <= 2; q++) w.set(w.W - 1, y - 1, z + q, B.PLANKS);
  w.set(w.W - 1, y, z, B.turnedTo(B.SEA_BRIDGE, 2));
  const friend = page(room);
  room.receive(friend, { t: 'join', protocol: PROTOCOL, name: 'Brave Fox', look: { animal: 'fox' } });
  if (to) room.receive(friend, { t: 'bridge', at: [w.W - 1, y, z], to });
  return { room, friend, at: [w.W - 1, y, z] };
}

// A connection to `room` (a page): what it hears kept.
function page(room) {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.all = (t) => c.inbox.filter((m) => m.t === t);
  room.attach(c);
  return c;
}

// The islands seen from Sunny Cove: `own` its own (by code), any other
// through a FakeLink to its room in `rooms`, its messages passed on by hand
// (pass).
function farFrom(own = {}, rooms = {}) {
  const links = [];
  const fars = new FarIslands({
    here: HOME.code,
    own: (code) => own[code] ?? null,
    connect: (code) => {
      const link = new FakeLink(code);
      links.push(link);
      return link;
    },
  });
  const events = [];
  for (const type of ['change', 'cells', 'joined', 'refused']) fars.addEventListener(type, (e) => events.push({ type, ...e.detail }));
  // A link's first message and anything it sent since, delivered to its
  // room; and all its room said back, to it.
  const pass = (link) => {
    const room = rooms[link.code].room;
    link.conn ??= page(room);
    if (!link.delivered) {
      link.delivered = 0;
      room.receive(link.conn, link.first);
    }
    for (; link.delivered < link.sent.length; link.delivered++) room.receive(link.conn, link.sent[link.delivered]);
    link.heard ??= 0;
    for (; link.heard < link.conn.inbox.length; link.heard++) link.hear(link.conn.inbox[link.heard]);
  };
  return { fars, links, events, pass };
}

test('an island of your own at the far end is as it was saved; anyone else’s is seen live, kept up as it changes', () => {
  const mine = new Room({ code: '222222', theme: 'snowy', name: 'Snow Peak', seed: 3 });
  const friend = friendIsland('654321');
  const { fars, links, events, pass } = farFrom({ 222222: mine.exportSave() }, { 654321: friend });
  fars.set(['222222', '654321']);
  // Yours: there, and walked onto as it is opened.
  const own = fars.get('222222');
  assert.ok(own.own && own.ready);
  assert.equal(own.world.name, 'Snow Peak');
  assert.equal(own.link, null);
  // Anyone else's: looked at, from here.
  const far = fars.get('654321');
  assert.equal(far.world, null);
  assert.equal(far.ready, false);
  assert.equal(links.length, 1);
  assert.deepEqual(links[0].first, { t: 'peek', protocol: PROTOCOL, from: HOME.code, code: '654321' });
  pass(links[0]);
  assert.ok(far.ready);
  assert.equal(far.world.name, 'Candy Bay');
  assert.equal(far.lanes.length, 1, 'its sea bridge back');
  assert.equal(far.lanes[0].to.code, HOME.code);
  assert.ok(events.some((e) => e.type === 'change' && e.far === far));
  assert.equal(friend.room.players.size, 1, 'nobody new there');
  // Built on there: changed here too, where it changed.
  const w = friend.room.world;
  const [x, z] = [10, 12];
  const y = w.top(x, z) + 1;
  friend.room.receive(friend.friend, { t: 'edit', seq: 1, kind: 'build', cells: [x, y, z, B.PLANKS] });
  pass(links[0]);
  assert.equal(far.world.get(x, y, z), B.PLANKS);
  assert.deepEqual(events.filter((e) => e.type === 'cells').at(-1)?.cells, [x, y, z, B.PLANKS]);
  // Its bridge leading elsewhere now: not back here any more.
  friend.room.receive(friend.friend, { t: 'bridge', at: friend.at, to: { code: '777777', name: 'Moon Base', theme: 'space' } });
  pass(links[0]);
  assert.equal(far.lanes[0].to.code, '777777');
  // Seen again (as after its page came back): the same world, changed only
  // where it changed.
  const version = far.version;
  const before = far.world;
  links[0].hear({ ...links[0].conn.all('welcome')[0] });
  assert.equal(far.world, before);
  assert.equal(far.version, version);
  // Their times of day: yours as saved, standing still until you open it;
  // anyone else's going on as it does there.
  assert.equal(own.env.time, mine.exportSave().env.time);
  assert.equal(far.env.time, +friend.room.env.time.toFixed(5));
  const [mineAt, farAt] = [own.env.time, far.env.time];
  fars.tick(10);
  assert.equal(own.env.time, mineAt);
  assert.notEqual(far.env.time, farAt);
  // Not led to any more: let go.
  fars.set(['222222']);
  assert.equal(fars.get('654321'), null);
  assert.ok(links[0].closed);
  fars.close();
});

test('an island none of whose sea bridges leads back is not seen, and looked at again later', () => {
  const lonely = friendIsland('333333', null);
  const { fars, links, pass } = farFrom({}, { 333333: lonely });
  fars.set(['333333']);
  pass(links[0]);
  const far = fars.get('333333');
  assert.equal(far.ready, false);
  assert.equal(far.why, 'unjoined');
  assert.equal(far.world, null);
  assert.ok(links[0].closed, 'let go until it is looked at again');
  assert.ok(far.timer);
  fars.close();
});

test('walked over onto an island seen live: let in on the very link it was seen by, or not', () => {
  const friend = friendIsland('654321');
  const { fars, links, events, pass } = farFrom({}, { 654321: friend });
  fars.set(['654321']);
  pass(links[0]);
  const far = fars.get('654321');
  // A passcode: not let in, and still seen.
  friend.room.passcode = '1234';
  assert.ok(fars.join(far, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'panda' } }));
  pass(links[0]);
  assert.equal(events.at(-1).type, 'refused');
  assert.equal(events.at(-1).msg.code, 'passcode');
  assert.equal(fars.get('654321'), far);
  // With it: in.
  fars.join(far, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'panda' }, passcode: '1234' });
  pass(links[0]);
  const joined = events.at(-1);
  assert.equal(joined.type, 'joined');
  assert.ok(joined.msg.you > 0);
  assert.equal(friend.room.players.size, 2);
  // Its link is the island's now (main.js): not seen from here any more.
  assert.equal(fars.take(far), links[0]);
  assert.equal(fars.get('654321'), null);
  assert.equal(links[0].closed, false);
  fars.close();
  assert.equal(links[0].closed, false, 'closing the rest leaves it be');
});

test('the island you walked over from is known as it was, seen live from then on unless it is yours', () => {
  const friend = friendIsland('654321');
  const { fars, links, pass } = farFrom({}, { 654321: friend });
  const seen = friend.room.world;
  fars.seed('654321', { world: seen, bridges: [] });
  const far = fars.get('654321');
  assert.equal(far.world, seen);
  assert.equal(far.ready, false, 'until it says it can be walked onto');
  pass(links[0]);
  assert.equal(far.world, seen, 'the same world, kept up');
  assert.ok(far.ready);
  fars.close();
});

test('the cells two worlds the same size differ in', () => {
  const a = new World({ W: 8, H: 6, D: 5, sea: 2 });
  const b = new World({ W: 8, H: 6, D: 5, sea: 2 });
  b.set(3, 4, 2, B.STONE);
  b.set(7, 0, 4, B.SAND);
  a.set(1, 1, 1, B.GRASS);
  assert.deepEqual(diffCells(a, b), [1, 1, 1, 0, 3, 4, 2, B.STONE, 7, 0, 4, B.SAND]);
  assert.deepEqual(diffCells(b, b), []);
});
