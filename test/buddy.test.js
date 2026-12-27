// The AI friend: invited to an island of this server, it comes in under its
// own name and look, says hello and answers what friends say (with what the
// model was told about it), builds when asked, walks after its friend and
// flies to one far away and bops a monster coming at one, asked for their
// MBTI, asks a friend a few questions first and
// remembers the answers by their username; it goes home when asked, when left alone, and stays away from an island
// whose owner sent it home. The admin page changes its settings, shows the
// islands it is on with what is said there, has it say something there as
// its own words, talks with it there as a player would (the model's answer
// said on the island), and sends it home from one. It keeps an island of its own,
// where it builds what the model picks block by block, kept over a
// restart, and the admin page sees what it is doing there. The keeper lists it as a player to invite and
// passes invitations on to it. The model here is a stand-in; visiting a
// browser's island peer to peer is in e2e.test.js.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Reassembler, sendText } from '../public/js/shared/framing.js';
import { KEEPER_VERSION } from '../public/js/shared/keeper.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import * as B from '../public/js/shared/blocks.js';
import { ALONE_MS, asAsked, askedFor, Buddy, BYE_MS, callsOf, DEFAULT_NAME, isGoodbye, languageOf, madeOfMicro, plainAsk, sameBuild, systemPrompt, tidySay, whenReal, withoutMicro } from '../server/buddy.js';
import { PUBLIC_ISLAND_NAME, PublicAdventure } from '../server/adventure.js';
import { blockOf, compileDesign, microColorOf } from '../server/design.js';
import { MICRO_N, microAt } from '../public/js/shared/micro.js';
import { HEAP } from '../public/js/shared/snow/strokes.js';
import { World } from '../public/js/shared/world.js';
import { isSeaArch, laneOf } from '../public/js/shared/sea-bridges.js';
import { FACING, stampByKey, STAMPS } from '../public/js/shared/stamps.js';
import { adminHandler } from '../server/admin.js';
import { changeSettings, dayOf, defaultSettings, FriendControl, TokenUsage, USAGE_FILE } from '../server/friend.js';
import { createIdentity, Keeper, KeeperStore } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';
import { Ollama } from '../server/llm.js';
import { friendWho, isMbtiAsk, nextQuestion, People, plainPick, QUESTIONS, questionsLeft, questionText, typeOf } from '../server/personality.js';
import { CHAT_MAX } from '../public/js/shared/words.js';

const dirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-buddy-'));
  dirs.push(dir);
  return dir;
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))));

const buddies = [];
after(() => buddies.forEach((b) => b.stop()));

// A model that answers with answer(prompt, ask), and remembers what it was asked.
function model(answer = () => ({ say: '', action: 'none', stamp: 'none' })) {
  const asked = [];
  return {
    model: 'stand-in',
    asked,
    problem: async () => '',
    chat: async (messages) => {
      const prompt = messages.at(-1).content;
      asked.push(prompt);
      return answer(prompt);
    },
  };
}

// An island of "this server": its room, ticking, in the server's rooms map.
function server(options = {}) {
  const room = new Room({ code: '482753', theme: 'flat', name: 'Maple Fields', seed: 7, ...options });
  const timer = setInterval(() => room.tick(), 100);
  after(() => clearInterval(timer));
  return { room, rooms: new Map([[room.code, { room }]]), island: { code: room.code, name: room.world.name, theme: 'flat', size: 'small', server: true } };
}

// A child's page on the island.
function child(room, name = 'Minji', look = { animal: 'bunny', pet: { kind: 'puppy', coat: 'tan', name: 'Biscuit' } }, join = {}) {
  const heard = [];
  const conn = { send: (text) => heard.push(JSON.parse(text)) };
  room.attach(conn);
  room.receive(conn, { t: 'join', protocol: PROTOCOL, name, look, ...join });
  const me = heard.find((m) => m.t === 'welcome').you;
  return { conn, heard, me, say: (msg) => room.receive(conn, msg), of: (t) => heard.filter((m) => m.t === t) };
}

// Its pauses in talking a tenth as long as a child sees them, so a test
// waits for what it says and does, not for it to type.
const PAUSES = 0.1;
function friend(options) {
  const buddy = new Buddy({ log: () => {}, wander: false, tickMs: 20, pauses: PAUSES, ...options });
  buddies.push(buddy);
  return buddy;
}

async function eventually(fn, timeout = 15000) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${fn}`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const buddyIn = (room) => [...room.players.values()].find((p) => p.name === DEFAULT_NAME && p.online);
const away = (a, b) => Math.hypot(a.s[0] - b.s[0], a.s[2] - b.s[2]);

test('invited, it comes in under its name and look, says hello, answers a friend in their language and builds when asked', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = model((prompt) => {
    if (prompt.includes('invited you')) return { say: 'Pip: Hi Minji! Thanks for inviting me!', action: 'wave', stamp: 'none' };
    if (prompt.includes('Minji: 같이 집 짓자')) return { say: '좋아! 집을 지을게! 🏠', action: 'build', stamp: 'house' };
    return { say: 'Yay!', action: 'none', stamp: 'none' };
  });
  const at = Date.UTC(2026, 9, 10, 12, 0);
  const buddy = friend({ llm, rooms, now: () => at });
  await buddy.start();
  assert.equal(buddy.invited(island, 'Minji'), '');
  const pip = await eventually(() => buddyIn(room));
  assert.equal(pip.look.pet.kind, 'dragon', 'with a pet of its own');
  assert.equal(pip.look.animal, 'kid');

  const hello = await eventually(() => minji.of('say').find((m) => m.pid === pip.id));
  assert.equal(hello.text, 'Hi Minji! Thanks for inviting me!', 'without its name in front');
  assert.ok(minji.of('emote').some((m) => m.pid === pip.id && m.e === 'wave'));
  assert.match(llm.asked[0], /Friends here: Minji \(the island owner, \d+ steps away, with a pet puppy called Biscuit\)/);
  assert.match(llm.asked[0], /Write "say" in English/);
  assert.ok(llm.asked[0].includes(whenReal(at)), 'told the real date and time, so it can say what time it is');
  assert.match(llm.asked[0], /In the game it is (day|night)/);
  assert.match(llm.asked[0], /Outside the game it is \w+day, October \d{1,2}, 2026, \d{1,2}:\d{2} [AP]M\./);

  minji.say({ t: 'say', text: '같이 집 짓자' });
  const answer = await eventually(() => minji.of('say').find((m) => m.pid === pip.id && m.text.startsWith('좋아')));
  assert.ok(answer);
  assert.match(llm.asked.at(-1), /Minji: 같이 집 짓자\n\nMinji just said: "같이 집 짓자"\nAnswer Minji\..*\nWrite "say" in Korean\./);
  const built = await eventually(() => minji.of('edit').find((m) => m.by === pip.id));
  assert.equal(built.kind, 'stamp');
  assert.ok(built.cells.length > 100, 'a whole house');

  assert.match(systemPrompt(DEFAULT_NAME), /AI friend/);
  assert.match(systemPrompt(DEFAULT_NAME), /Never ask for personal things/);
  assert.match(systemPrompt(DEFAULT_NAME), /When a child asks what time or day it is, tell them the real one/);
});

test('it walks after its friend facing the way it goes, and flies to one far away', async () => {
  const { room, rooms, island } = server({ theme: 'sunny', size: 'big', seed: 3 });
  const minji = child(room);
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  const me = room.players.get(minji.me);
  const spawn = room.world.spawn;
  const goTo = (dx, dz, fly = 0) => {
    const x = spawn.x + dx;
    const z = spawn.z + dz;
    const y = (fly ? 12 : 1) + room.world.top(Math.floor(x), Math.floor(z));
    minji.say({ t: 'm', s: [x, y, z, 0, 0, fly] });
  };
  goTo(8, 0);
  // Facing the way it walks, as a page's player does (yaw atan2(dx, dz)).
  const facing = [];
  let last = [...pip.s];
  await eventually(() => {
    const [dx, dz] = [pip.s[0] - last[0], pip.s[2] - last[2]];
    if (Math.hypot(dx, dz) > 0.3) {
      facing.push(Math.sin(pip.s[3]) * dx + Math.cos(pip.s[3]) * dz > 0);
      last = [...pip.s];
    }
    return away(pip, me) < 4.5;
  });
  assert.ok(facing.length >= 3 && facing.every(Boolean), `forwards, not backwards: ${facing}`);
  let flew = false;
  goTo(-30, 35, 1);
  await eventually(() => {
    flew ||= (pip.s[5] & 1) === 1;
    return away(pip, me) < 4.5;
  }, 20000);
  assert.ok(flew, 'flew there');
});

test('on a Real Snow Island it knows what was made of snow before it came and what is made since, and walks over a heap to its friend', async () => {
  const { room, rooms, island } = server({ theme: 'realsnow', seed: 5 });
  const minji = child(room);
  const me = room.players.get(minji.me);
  const go = { x: Math.sin(me.s[3]), z: Math.cos(me.s[3]) };
  const from = [...me.s];
  // A wall of snow heaped up, three blocks off, across the way she looks.
  let n = 0;
  const wall = (off) => {
    for (let side = -4; side <= 4; side++) {
      const [x, z] = [from[0] + go.x * off + go.z * side, from[2] + go.z * off - go.x * side];
      const y = room.world.top(Math.floor(x), Math.floor(z)) + 0.9;
      minji.say({ t: 'snow', go: ++n, acts: [1, 2].map((seed) => [HEAP, Math.round(x * 64), Math.round(y * 64), Math.round(z * 64), 420, 0, 0, seed * 99]) });
    }
  };
  wall(3);
  assert.ok(room.snow.snow.field.bricks.size > 5, 'something is made');
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  const visit = buddy.visits.get(island.code);
  await eventually(() => visit.body);
  const same = () => {
    const [a, b] = [room.snow.snow.field.bricks, visit.world.snow.field.bricks];
    return a.size === b.size && [...a].every(([key, brick]) => b.has(key) && Buffer.compare(Buffer.from(brick.d), Buffer.from(b.get(key).d)) === 0);
  };
  await eventually(same);
  const before = room.snow.snow.field.bricks.size;
  wall(4);
  assert.ok(room.snow.snow.field.bricks.size > before);
  await eventually(same);
  minji.say({ t: 'snow', undo: true });
  await eventually(same);

  // She is on the other side of it now, and it comes over it to her.
  await eventually(() => away(pip, me) < 4.5);
  const beyond = [from[0] + go.x * 9, from[2] + go.z * 9];
  minji.say({ t: 'm', s: [beyond[0], room.world.top(Math.floor(beyond[0]), Math.floor(beyond[1])) + 1, beyond[1], 0, 0, 0] });
  let high = 0;
  await eventually(() => {
    const b = visit.body;
    if (b.onGround) high = Math.max(high, b.y - room.world.top(Math.floor(b.x), Math.floor(b.z)) - 1);
    return away(pip, me) < 4.5;
  });
  assert.ok(high > 0.4, `over it, not through it: ${high}`);
});

test('at hide and seek it hides where it is instead of following its friend, and goes along again once the round is over', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  const me = room.players.get(minji.me);
  const spawn = room.world.spawn;
  const goTo = (dx, dz) => minji.say({ t: 'm', s: [spawn.x + dx, room.world.top(Math.floor(spawn.x + dx), Math.floor(spawn.z + dz)) + 1, spawn.z + dz, 0, 0, 0] });
  goTo(6, 0);
  await eventually(() => away(pip, me) < 4.5);
  // Minji is it: Pip stays put while she walks off.
  minji.say({ t: 'hideseek', op: 'start' });
  assert.deepEqual(room.hideseek.round.hiders, [pip.id]);
  const hid = [...pip.s];
  goTo(-14, 0);
  await new Promise((done) => setTimeout(done, 1500));
  assert.ok(Math.hypot(pip.s[0] - hid[0], pip.s[2] - hid[2]) < 1, 'still where it hid');
  // The round stopped: it comes along again.
  minji.say({ t: 'hideseek', op: 'stop' });
  await eventually(() => away(pip, me) < 4.5);
});

test('it bops a monster coming at a friend', async () => {
  const { room, rooms, island } = server({ theme: 'sunny', seed: 5 });
  const minji = child(room);
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  const me = room.players.get(minji.me);
  minji.say({ t: 'm', s: [pip.s[0] + 6, pip.s[1], pip.s[2], 0, 0, 0] });
  // Monsters let in by Minji, the island's owner: everyone hears, Pip too.
  minji.say({ t: 'host', cmd: 'settings', settings: { monsters: true } });
  assert.equal(room.settings.monsters, true);
  const w = room.world;
  // Between them: Minji stands in the start's safe place, which a monster
  // keeps out of, so one put down further off goes round its edge, away up
  // the hills, rather than at her.
  const [mx, mz] = [(me.s[0] + pip.s[0]) / 2, (me.s[2] + pip.s[2]) / 2];
  const m = room.monsters.add(w, mx, w.groundBelow(Math.floor(mx), Math.floor(me.s[1]) + 2, Math.floor(mz)) + 1, mz);
  assert.ok(m);
  const bopped = await eventually(() => minji.heard.find((x) => (x.t === 'mhit' || x.t === 'pop') && x.by === pip.id));
  assert.ok(bopped);
});

test('it goes home when asked or left alone, and stays away from an island whose owner sent it home', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = model((prompt) => (prompt.includes('Minji: bye Pip') ? { say: 'Bye bye! See you!', action: 'leave', stamp: 'none' } : { say: '', action: 'none', stamp: 'none' }));
  let later = 0;
  const buddy = friend({ llm, rooms, wander: true, now: () => Date.now() + later });
  await buddy.start();
  buddy.invited(island, 'Minji');
  await eventually(() => buddyIn(room));
  minji.say({ t: 'say', text: 'bye Pip' });
  await eventually(() => minji.of('say').some((m) => m.text === 'Bye bye! See you!'));
  await eventually(() => !buddyIn(room) && buddy.visits.size === 0);
  // Goodbye in Korean, by the name children write: home, whatever the model does.
  buddy.invited(island, 'Minji');
  await eventually(() => buddyIn(room));
  minji.say({ t: 'say', text: '잘가 핍' });
  await eventually(() => !buddyIn(room) && buddy.visits.size === 0);
  assert.match(llm.asked.at(-1), /saying goodbye to you/);

  // Invited back: the owner sends it home, and it does not come back by itself.
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  minji.say({ t: 'host', cmd: 'kick', pid: pip.id });
  await eventually(() => buddy.visits.size === 0);
  assert.ok(buddy.avoid.get(island.code) > Date.now() + 20 * 3600000);
  assert.equal(buddy.wanderOnce(), null);

  // By itself to the loneliest open island, and home once everyone has gone:
  // not straight away, but once it has waited a while alone for someone to
  // come (its clock moved on past that here).
  const other = server({ code: '111222', name: 'Candy Cove', theme: 'candy' });
  rooms.set(other.room.code, { room: other.room });
  const joon = child(other.room, 'Joon');
  const visit = buddy.wanderOnce();
  assert.equal(visit?.island.code, '111222');
  await eventually(() => buddyIn(other.room));
  other.room.detach(joon.conn);
  await eventually(() => visit.aloneSince);
  await new Promise((done) => setTimeout(done, 200));
  assert.equal(buddy.visits.size, 1, 'not straight away');
  later += ALONE_MS;
  await eventually(() => buddy.visits.size === 0);
});

test('it never comes to the shared isle, Adventure Isle — invited, by itself, or once it is conquered', async () => {
  const rooms = new Map();
  const isle = new PublicAdventure({ rooms, log: () => {} }).start();
  const [entry] = [...rooms.values()];
  const ticks = setInterval(() => entry.room.tick(), 100);
  after(() => clearInterval(ticks));
  child(entry.room, 'Minji');
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();

  // Invited to the isle, it says why it will not come, and stays home — a
  // page's invitation too, which knows the island only by its name.
  const invite = { code: entry.room.code, name: PUBLIC_ISLAND_NAME, theme: 'sunny', size: 'small', server: true };
  assert.match(buddy.invited(invite, 'Minji'), /leaves 🌟 Adventure Isle to everyone/);
  assert.match(buddy.invited({ ...invite, code: '654321', server: false }, 'Minji'), /Adventure Isle/);
  assert.equal(buddy.visits.size, 0);

  // By itself, it does not drop in on the isle either: with nowhere else to
  // go, it stays home.
  assert.equal(buddy.wanderOnce(), null);

  // Any other island is as ever: with one to go to, it goes.
  const other = server({ code: '111222', name: 'Candy Cove', theme: 'candy' });
  rooms.set(other.room.code, { room: other.room });
  child(other.room, 'Joon');
  const visit = buddy.wanderOnce();
  assert.equal(visit?.island.code, '111222');
  await eventually(() => buddyIn(other.room));
  visit.end('stopped', { quiet: true });
  await eventually(() => buddy.visits.size === 0);

  // The isle conquered: its island stays open a while for whoever is on it,
  // and the next stage's takes its place — neither is for the friend.
  entry.room.adventure.win(entry.room.monsters);
  isle.tick();
  assert.equal(entry.room.public, false, 'conquered, so no longer the public one');
  const next = [...rooms.values()].find((e) => e.public).room;
  assert.notEqual(next.code, entry.room.code);
  child(next, 'Brave Fox');
  assert.match(buddy.invited({ ...invite, code: entry.room.code }, 'Minji'), /Adventure Isle/);
  assert.equal(buddy.wanderOnce(), null);
  assert.equal(buddy.visits.size, 0);
});

test('it never comes to the CTB island, the CTB team’s office — invited or by itself', async () => {
  const ctb = server({ code: '333444', name: 'CTB', theme: 'sunny' });
  ctb.room.watchable = true;
  child(ctb.room, 'Minji');
  const rooms = new Map([[ctb.room.code, { room: ctb.room }]]);
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  // Invited there (on this server, or by a page that knows it only by its name), it says why not.
  assert.match(buddy.invited({ ...ctb.island, code: ctb.room.code }, 'Minji'), /doesn't visit the CTB island/);
  assert.match(buddy.invited({ code: '654321', name: 'CTB', theme: 'sunny', size: 'small', server: false }, 'Minji'), /CTB island/);
  assert.match(buddy.invited({ code: '654321', name: 'Somewhere', theme: 'sunny', size: 'small', server: false, watch: true }, 'Minji'), /CTB island/);
  // By itself, it does not drop in either.
  assert.equal(buddy.wanderOnce(), null);
  assert.equal(buddy.visits.size, 0);
});

test('the keeper lists it as playing now while it can come, and passes invitations on to it', async () => {
  const dir = await tempDir();
  const store = await new KeeperStore(dir).open();
  let later = 0;
  const keeper = new Keeper({ store, identity: await createIdentity(dir), log: () => {}, now: () => Date.now() + later });
  await keeper.loadKey();
  const { room, rooms } = server();
  child(room);
  const buddy = friend({ llm: model(), rooms, keeper, maxVisits: 1 });
  await buddy.start();

  const replies = [];
  const pieces = new Reassembler();
  const conn = keeper.connection({ id: 'page', peer: 'page', pc: { close() {} } });
  conn.dc = { isOpen: () => true, sendMessage: (piece) => (piece = pieces.accept(piece)) != null && replies.push(JSON.parse(piece)), close() {} };
  keeper.conns.set(conn.id, conn);
  const say = async (msg) => {
    const parts = [];
    sendText({ send: (part) => parts.push(part) }, JSON.stringify(msg));
    for (const part of parts) await keeper.receive(conn, part);
    return replies.at(-1);
  };
  await say({ t: 'hello', v: KEEPER_VERSION, nonce: '11'.repeat(16) });
  await say({ t: 'me', device: 'a1'.repeat(16) });
  await say({ t: 'make-login', username: 'minji', password: 'rocket-apple7', profile: { name: 'Minji', look: { animal: 'bunny' } } });

  let list = await say({ t: 'players' });
  assert.deepEqual(list.players.map((p) => [p.name, p.online]), [[DEFAULT_NAME, true]]);
  const invite = { code: room.code, name: 'Maple Fields', theme: 'flat', size: 'small', server: true };
  assert.deepEqual(await say({ t: 'invite', to: buddy.id, island: invite }), { t: 'kept', what: 'invite', to: buddy.id });
  await eventually(() => buddyIn(room));
  list = await say({ t: 'players' });
  assert.equal(list.players[0].online, false, 'busy: as many islands as it visits at once');
  later += 16000;
  const busy = await say({ t: 'invite', to: buddy.id, island: { ...invite, code: '999999' } });
  assert.equal(busy.code, 'friend-busy');
  assert.match(busy.text, /other islands/);

  // Its model asleep: not playing now, and invitations say so.
  buddy.llm.problem = async () => 'Ollama is not running';
  await buddy.check();
  assert.equal((await say({ t: 'players' })).players[0].online, false);
});

test('it knows a build asked for again, put another way, from a new one', () => {
  for (const [a, b, same] of [
    ['a big happy face of Daisy on the ground', 'a big happy face of Daisy lying flat on the ground, with petals', true],
    ['a red race car', 'a blue race car', true],
    ['a castle', 'a castle with a moat', true],
    ['a house for my puppy', 'a house for my kitten', false],
    ['a big happy face of Daisy', 'a cozy little hideout house inside a big flower', false],
    ['a unicorn', 'another unicorn', false],
  ]) {
    assert.equal(sameBuild(a, b), same, `${a} / ${b}`);
  }
});

test('it knows a build said to be made of micro bricks, and takes that out where its friend did not ask for it', () => {
  for (const [what, made, without] of [
    ['a cute robot with big eyes, made of micro bricks', true, 'a cute robot with big eyes'],
    ['a tiny birdhouse made of micro bricks: a red roof', true, 'a tiny birdhouse: a red roof'],
    ['a micro-brick birdhouse with a red roof', true, 'a birdhouse with a red roof'],
    ['a castle built entirely from micro bricks, with flags', true, 'a castle, with flags'],
    ['a robot with micro brick eyes', false, 'a robot with eyes'],
    ['a big red dragon', false, 'a big red dragon'],
  ]) {
    assert.equal(madeOfMicro(what), made, what);
    assert.equal(withoutMicro(what), without);
  }
});

test('an answer in JSON means what it says: a field filled in with "none" is empty, and a stamp named is one to put down', () => {
  const calls = (a) => callsOf(a, { who: 'Minji' }).map((c) => [c.name, ...Object.values(c.args)]);
  // As the local model wrote them (gemma4, 2026-12-25).
  assert.deepEqual(calls({ say: 'Oh no, does it hurt?', action: 'hearts', stamp: 'none', build: 'none', remember: 'none' }), [['say', 'Oh no, does it hurt?'], ['do', 'hearts']]);
  assert.deepEqual(calls({ say: 'Sure! A pretty fountain!', action: 'none', stamp: 'fountain', build: '', remember: '' }), [['say', 'Sure! A pretty fountain!'], ['stamp', 'fountain']]);
  assert.deepEqual(calls({ say: 'OK!', action: 'follow', stamp: 'none', build: 'None.' }), [['say', 'OK!'], ['do', 'follow']]);
  assert.deepEqual(calls({ say: 'A castle!', action: 'build', stamp: 'none', build: 'a tall castle', remember: 'loves castles' }), [['say', 'A castle!'], ['build', 'a tall castle'], ['remember', 'Minji', 'loves castles']]);
  // Told only to build: what, its friend's own words say.
  assert.deepEqual(calls({ say: '', action: 'build', stamp: 'none', build: 'none' }), [['build', '']]);
  assert.deepEqual(calls({ say: 'Look!', action: 'build', stamp: 'house', build: 'a house' }), [['say', 'Look!'], ['stamp', 'house']], 'a stamp rather than a build of the same');
  assert.deepEqual(calls({ say: 'Hi', action: 'none', stamp: 'none', build: 'nothing', remember: '없음' }), [['say', 'Hi']]);
  assert.deepEqual(calls({ say: 'Hi', action: 'none', build: 'a noble knight', remember: 'no longer likes cats' }), [['say', 'Hi'], ['build', 'a noble knight'], ['remember', 'Minji', 'no longer likes cats']], 'words that only start like one');
  assert.deepEqual(calls(null), []);
  // Too long for one line of the chat, it is two, broken between sentences.
  const [first, second] = ["Oh, a giant pink unicorn? That sounds super cool! But that's too hard for me today. 🦄", 'Can I build you a big birthday cake instead?'];
  assert.deepEqual(calls({ say: `${first} ${second}`, action: 'none', stamp: 'none' }), [['say', first], ['say', second]]);
  assert.deepEqual(calls({ say: `${'a very long sentence '.repeat(7)}end.`, action: 'none', stamp: 'none' }).map(([, text]) => text.length), [151], 'one sentence stays whole (and is cut to fit as it is said)');
});

test('asked in so many words to stop building or to take something away, it is known without its model', () => {
  const stop = { ask: 'stop' };
  for (const text of ['stop building pls', 'Stop!', 'please stop it', 'stop that now', "don't build it", '그만 만들어', '이제 그만 지어', '그만해', '이제 그만!', '멈춰!', '만들지 마']) assert.deepEqual(plainAsk(text), stop, text);
  const down = (which) => ({ ask: 'down', which });
  for (const [text, which] of [['can you take the rocket away?', 'rocket'], ['remove the big castle please', 'castle'], ['take it down', ''], ['tear that down now!', ''], ['get rid of it', ''], ['로켓 치워줘', 'rocket'], ['그 성 좀 치워줘', 'castle'], ['케이크 없애줘', 'birthday cake'], ['이거 치워', '']]) assert.deepEqual(plainAsk(text), down(which), text);
  // Told not to, asked something else, or not clear what about: its model's to answer.
  for (const text of ["don't stop building!", 'do not take it down', 'stop following me', 'can you stop that monster?', 'take me away from here', 'remove that monster!', '로켓 치우지 마', '성 없애지 마', '그만 따라와', '나 그만 울게', 'build me a rocket', '로켓 만들어줘', '유니콘 치워줘', 'what is it?', '']) assert.equal(plainAsk(text), null, text);
});

test('asked in so many words for something it can make without a design, it makes that, whatever its local model filled in', () => {
  const names = ['pip', '핍'];
  const stamp = (key) => ({ stamp: key });
  const ready = (key, big = false) => ({ ready: key, big });
  for (const [text, thing] of [
    ...[['ok then put a fountain here', stamp('fountain')], ['can you make a sea bridge?', stamp('sea-bridge')], ['put a bridge over the sea please', stamp('sea-bridge')], ['make a friend bridge', stamp('friend-bridge')], ['make a bridge', stamp('bridge')], ['Pip, make a bouncy castle!!', stamp('bouncy-castle')], ['make a palm tree', stamp('palm')], ['can you make a hedge maze', ready('maze')], ['build a big red castle pls', ready('castle', true)], ['make a treehouse', ready('treehouse')]],
    ...[['그럼 여기 분수 만들어줘', stamp('fountain')], ['바다 다리 놔줘', stamp('sea-bridge')], ['바다에 다리 놔줘', stamp('sea-bridge')], ['바다 위에 다리 만들어줘', stamp('sea-bridge')], ['바다를 건너는 다리 지어줘!', stamp('sea-bridge')], ['다리 하나 만들어줘', stamp('bridge')], ['눈사람을 만들어 줄래?', stamp('snowman')], ['핍아 로켓 만들어줘', ready('rocket')], ['생일 케이크 만들어줘', ready('cake')], ['나무집 만들어줘', ready('treehouse')], ['커다란 분홍색 성 만들어 줘!', ready('castle', true)]],
  ])
    assert.deepEqual(askedFor(text, names), thing, text);
  // Every stamp there is, by its name in the toy box: a new one needs its
  // words too, or a small model turns it down. (The pyramid it builds.)
  for (const { key, name } of STAMPS) assert.deepEqual(askedFor(`put a ${name.toLowerCase()} here`, names), key === 'pyramid' ? ready(key) : stamp(key), name);
  for (const text of ['make the rocket red', 'build an ice cream tree', 'i want to build a house', 'did you make that house?', "don't make a rocket", 'what is a fountain?', 'make a fountain and a house', '로켓 만들지 마', '로켓 만들었어', '과자집 만들어줘', '나 좀 놔줘', '유니콘 만들어줘']) assert.equal(askedFor(text, names), null, text);

  const answered = (say, build = '', key = '') => ({ says: [say], action: 'none', build: build ? { what: build, size: 'medium' } : null, stamp: key, stop: false, change: null, takeDown: null, remember: [] });
  const does = (reply, heard, about = {}) => {
    const { build, stamp: put } = asAsked(reply, heard, { names, ...about });
    return build?.what ?? put;
  };
  assert.equal(does(answered('I can stamp one for you!'), 'put a fountain here'), 'fountain', 'promised, and left out');
  assert.equal(does(answered('A fountain!', 'sparkly fountain'), 'put a fountain here'), 'fountain', 'a stamp as something to build');
  assert.equal(does(answered('A snowman!', 'small snowman white and blue'), 'yes please!'), 'snowman', 'offered, and agreed to');
  assert.equal(does(answered('A cake!', '', 'birthday-party'), '그럼 케이크 만들어줘'), 'birthday cake', 'a stamp for something it builds');
  assert.equal(does(answered('A castle!', 'big pink castle'), '커다란 분홍색 성 만들어줘'), 'big pink castle', 'as its model has it, colour and all');
  // Its model's to answer: asked back, not allowed to build, or nothing it can make.
  assert.equal(does(answered('A small one or a big one? ⛄'), 'make a snowman'), '');
  assert.equal(does(answered('Only Minji builds here!'), 'make a snowman', { mayBuild: false }), '');
  assert.equal(does(answered('A tree!', 'ice cream tree'), 'make an ice cream tree'), 'ice cream tree');
  assert.equal(does(answered('It is a rocket!'), 'what is that?'), '');
});

test('it types what it says for a moment, less the time its model took to answer', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  let ahead = 0;
  let answered = 0;
  // A slow model: ten seconds by its clock.
  const llm = model(() => {
    ahead += 10000;
    answered = Date.now();
    return { say: `Hi Minji! ${'I missed you so much! '.repeat(4)}`, action: 'none', stamp: 'none' };
  });
  const buddy = friend({ llm, rooms, now: () => Date.now() + ahead, pauses: 1 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  await eventually(() => minji.of('say').some((m) => m.text.startsWith('Hi Minji!')));
  assert.ok(Date.now() - answered < 1500, `said ${Date.now() - answered} ms after the answer, not three seconds`);
});

test('a ready-made build is known by its name in English or Korean, with its colour and size', async () => {
  const { room, rooms, island } = server({ size: 'big' });
  child(room);
  const buddy = friend({ llm: model(), rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const visit = buddy.visits.get(island.code);
  await eventually(() => visit.body);
  const built = [];
  visit.startBuild = (want) => built.push(want.ready);
  const known = (what) => {
    built.length = 0;
    visit.sorryAt = 0;
    visit.readyMade({ what, size: 'medium', for: 0 });
    return built[0] ? `${built[0].big ? 'big ' : ''}${built[0].key}` : '';
  };
  // As the local model wrote them, or might.
  assert.deepEqual(['커다란 성', '분홍색 성', '성', '멋진 성을', 'a big castle with tall towers', '파란색 로켓', '트램폴린', '방방', '트리하우스', '거대한 케익', 'a rainbow pyramid'].map(known), ['big castle', 'castle', 'castle', 'castle', 'big castle', 'rocket', 'trampolines', 'trampolines', 'treehouse', 'big cake', 'pyramid']);
  assert.deepEqual(['유니콘', '완성된 그림', '성공한 고양이', '별성', 'a unicorn'].map(known), ['', '', '', '', ''], 'nothing it knows');
  known('a big blue rocket');
  assert.equal(built[0].color, 'blue');
});

test('while the local model stands in for its own, its log says so and why, once', async () => {
  const logged = [];
  const llm = { ...model(), model: 'glm', instead: '' };
  const buddy = friend({ llm, log: (text) => logged.push(text) });
  await buddy.start();
  await buddy.check();
  Object.assign(llm, { model: 'gemma', instead: 'Z.ai answered 429: Insufficient balance' });
  await buddy.check();
  await buddy.check();
  Object.assign(llm, { model: 'glm', instead: '' });
  await buddy.check();
  await buddy.check();
  assert.deepEqual(logged, [
    `AI friend: ${DEFAULT_NAME} is awake, with glm.`,
    `AI friend: ${DEFAULT_NAME} is awake, with gemma, on this computer (Z.ai answered 429: Insufficient balance).`,
    `AI friend: ${DEFAULT_NAME} is awake, with glm.`,
  ]);
});

test('what it says is one tidy line, without its name in front, short enough for a bubble', () => {
  assert.equal(tidySay('Pip 🤖: Hello\nfriend!', DEFAULT_NAME), 'Hello friend!');
  assert.equal(tidySay('Pip: "Let\'s build!"', DEFAULT_NAME), "Let's build!");
  const long = tidySay('a'.repeat(300), DEFAULT_NAME);
  assert.equal([...long].length, 120);
  assert.ok(long.endsWith('…'));
  assert.equal(tidySay(42, DEFAULT_NAME), '');
});

test('it notices goodbyes and answers in their language', () => {
  for (const text of ['bye Pip', 'Goodbye!', 'go away', '잘가 핍', '안녕히 가', '바이바이']) assert.ok(isGoodbye(text), text);
  for (const text of ['hi Pip', '안녕 핍', "let's build"]) assert.ok(!isGoodbye(text), text);
  assert.equal(languageOf('같이 놀자'), 'Korean');
  assert.equal(languageOf('hello'), 'English');
  assert.equal(languageOf('こんにちは'), 'the same language they wrote in');
});

test('a type takes two answers that agree for each letter, or a third where they do not', () => {
  for (const text of ["What's my MBTI?", '내 mbti 뭐야?', '나 엠비티아이 알려줘', '내 성격 유형은?']) assert.ok(isMbtiAsk(text), text);
  for (const text of ['hi Pip', "let's build"]) assert.ok(!isMbtiAsk(text), text);
  const answers = {};
  const asked = [];
  // E, N, a tie on T/F broken by a third answer, P.
  const picks = { EI0: 'a', EI1: 'a', SN0: 'b', SN1: 'b', TF0: 'a', TF1: 'b', TF2: 'a', JP0: 'b', JP1: 'b' };
  assert.equal(questionsLeft(answers), 8);
  for (let q = nextQuestion(answers); q; q = nextQuestion(answers)) {
    assert.equal(typeOf(answers), '', 'not known before the last answer');
    asked.push(q.id);
    answers[q.id] = picks[q.id];
  }
  assert.deepEqual(asked, ['EI0', 'SN0', 'TF0', 'JP0', 'EI1', 'SN1', 'TF1', 'JP1', 'TF2']);
  assert.equal(typeOf(answers), 'ENTP');
  assert.equal(plainPick(nextQuestion({}), '1'), 'a');
  assert.equal(plainPick(nextQuestion({}), '② '), 'b');
  assert.equal(plainPick(nextQuestion({}), '1 and 2'), '');
  // Every question fits in a chat line, in both languages.
  for (const q of QUESTIONS) for (const lang of ['English', 'Korean']) assert.ok([...questionText(q, lang)].length <= CHAT_MAX, questionText(q, lang));
});

test('asked for their MBTI, it asks a friend questions until it knows, remembers the answers and tells them next time at once', async () => {
  const dir = await tempDir();
  const peopleFile = join(dir, 'ai-friend-people.json');
  // The island's clock two seconds on for each line said (it answers with
  // two), past its limit on how fast anyone talks.
  let skew = 0;
  const { room, rooms, island } = server({ now: () => Date.now() + skew });
  const logins = async () => [{ device: 'minji-device', login: { username: 'minji_01' } }, { device: 'theo-device', login: { username: 'theo' } }];
  let minji = child(room, 'Minji', undefined, { friendWho: friendWho('minji-device') });
  const llm = model((prompt) => {
    if (prompt.includes('The child said: "친구들이랑 노는 게 좋아"')) return { pick: 'a' };
    if (prompt.includes('The child said:')) return { pick: 'none' };
    return { say: '음!', action: 'none', stamp: 'none' };
  });
  const buddy = friend({ llm, rooms, peopleFile, logins });
  await buddy.start();
  assert.equal(buddy.invited(island, 'Minji'), '');
  let pip = await eventually(() => buddyIn(room));
  await eventually(() => minji.of('say').find((m) => m.pid === pip.id));
  // Each line said, the next once it has answered: what its model was told,
  // and what it said (its answer, then any question on a line of its own).
  const pipLines = () => minji.of('say').filter((m) => m.pid === pip.id).map((m) => m.text);
  let question = '';
  const said = async (text) => {
    const before = llm.asked.length;
    const answered = pipLines().length;
    skew += 2000;
    minji.say({ t: 'say', text });
    await eventually(() => pipLines().length > answered);
    const prompt = llm.asked.slice(before).find((p) => p.includes('Write "say"'));
    question = '';
    if (/right after, by itself/.test(prompt)) question = await eventually(() => pipLines().length > answered + 1 && pipLines().at(-1));
    return prompt;
  };

  let prompt = await said('내 MBTI 뭐야?');
  assert.match(prompt, /Minji is asking for their MBTI, but you do not know them well enough yet\. Say you will ask a few fun questions first to find out \(8 at most\), and nothing more: you ask the first question right after, by itself\./);
  assert.equal(question, '바쁜 하루가 끝나면 뭐가 더 좋아? ① 친구들이랑 왁자지껄 노는 것? ② 혼자 조용히 쉬는 것?', 'the question word for word, after what the model said');
  prompt = await said('같이 집 짓자');
  assert.match(prompt, /did not pick a choice yet\. Say one short, friendly thing back to what they said, in your own words \(not theirs\), and nothing more: you ask the question again right after/);
  prompt = await said('MBTI 알려줘!');
  assert.match(prompt, /Minji is asking for their MBTI again\. Say you need a few more answers first \(8 at most\)/);
  assert.match(question, /^바쁜 하루가/);
  assert.match(question, /^바쁜 하루가/);
  prompt = await said('친구들이랑 노는 게 좋아');
  assert.match(prompt, /Minji answered your question to find their MBTI: playing with lots of friends\. Say something short and kind about that answer, and nothing more: you ask the next question \(7 more at most\)/);
  assert.match(question, /^어떤 이야기가 더 좋아\?/);
  assert.match(prompt, /Write "say" in Korean\./);
  for (const text of ['2', '1']) prompt = await said(text);
  assert.match(prompt, /Write "say" in Korean\./, 'a bare "1" answered in the language the question was asked in');
  const kept = JSON.parse(await readFile(peopleFile, 'utf8'));
  assert.deepEqual(kept.people.minji_01, { username: 'minji_01', answers: { EI0: 'a', SN0: 'b', TF0: 'a' }, at: kept.people.minji_01.at }, 'saved by username as they answer');

  // Pip goes, and a new one starts from the same file: it carries on
  // where they left off, then tells them.
  buddy.stop();
  await eventually(() => !buddyIn(room));
  const again = friend({ llm, rooms, peopleFile, logins });
  await again.start();
  assert.deepEqual(again.people.answersOf('MINJI_01'), { EI0: 'a', SN0: 'b', TF0: 'a' });
  assert.equal(again.invited(island, 'Minji'), '');
  pip = await eventually(() => buddyIn(room));
  await eventually(() => minji.of('say').find((m) => m.pid === pip.id));
  prompt = await said('What is my MBTI?');
  assert.match(prompt, /Minji is asking for their MBTI, but you do not know them well enough yet\. Say you will finish the questions you started last time \(5 at most\)/);
  assert.equal(question, 'On a day off, what do you like? (1) planning the day ahead, or (2) seeing what happens?');
  for (const text of ['2', '1', '②', '2번', '2']) prompt = await said(text);
  assert.match(prompt, /the next question \(1 more at most\)/);
  assert.match(question, /^In a game, what makes you happiest\?/, 'a third question where two answers disagree');
  prompt = await said('1');
  assert.equal(question, '', 'no more questions');
  assert.match(prompt, /Minji just answered your last question to find their MBTI \(.+\)\. From their answers to your questions, their own MBTI is ENTP \(a quick inventor full of new ideas\); yours is not asked\. Tell them in your own words, like "Your MBTI is ENTP: you are a quick inventor full of new ideas! Just for fun!"/);
  prompt = await said('Hi Pip');
  assert.match(prompt, /Friends here: Minji \([^)]*MBTI ENTP\)/, 'remembered as it talks with them');

  const later = new People({ file: peopleFile });
  await later.load();
  assert.equal(later.typeOf('MINJI_01'), 'ENTP', 'known by username, whatever the case');
  assert.equal(later.typeOf('Minji'), '', 'and not by the name they go by');
  prompt = await said('내 MBTI 뭐였지?');
  assert.match(prompt, /Minji is asking for their MBTI\. From their answers to your questions, their own MBTI is ENTP .*like "너의 MBTI는 ENTP! 새 아이디어가 가득한 발명가야!/);

  // The island hears who everyone is, but only the AI friend is told.
  assert.ok(room.players.get(pip.id).ai);
  assert.equal(minji.of('friendWho').length, 0);
  assert.ok(!JSON.stringify(minji.heard).includes(friendWho('minji-device')));

  // Minji goes by another name now, and Theo takes the name Minji: it goes
  // by their usernames. A guest, also of a name it knows, starts afresh.
  minji.say({ t: 'leave' });
  await eventually(() => !room.onlinePlayers().some((p) => p.id === minji.me));
  const theo = child(room, 'Minji', undefined, { friendWho: friendWho('theo-device') });
  minji = theo;
  await eventually(() => minji.of('say').some((m) => m.pid === pip.id));
  prompt = await said('What is my MBTI?');
  assert.match(prompt, /Minji is asking for their MBTI, but you do not know them well enough yet\. Say you will ask a few fun questions first/, 'the name is another\'s');
  assert.doesNotMatch(prompt, /MBTI ENTP/);
  minji.say({ t: 'leave' });
  await eventually(() => !room.onlinePlayers().some((p) => p.id === theo.me));
  minji = child(room, 'Star', undefined, { friendWho: friendWho('minji-device') });
  await eventually(() => minji.of('say').some((m) => m.pid === pip.id));
  prompt = await said('What is my MBTI?');
  assert.match(prompt, /Star is asking for their MBTI\. From their answers to your questions, their own MBTI is ENTP/, 'known under a new name');
  assert.match(prompt, /Star \([^)]*MBTI ENTP\)/);
  minji.say({ t: 'leave' });
  const star = minji;
  await eventually(() => !room.onlinePlayers().some((p) => p.id === star.me));
  minji = child(room, 'Star');
  await eventually(() => minji.of('say').some((m) => m.pid === pip.id));
  prompt = await said('What is my MBTI?');
  assert.match(prompt, /you do not know them well enough yet/, 'a guest is not known by a name');
  await said('1');
  assert.deepEqual([...again.people.people.keys()], ['minji_01'], 'and is not saved');
});

test('it finds a friend’s username at the keeper, and a changed one soon after', async () => {
  const store = await new KeeperStore(join(await tempDir(), 'keep')).open();
  const device = KeeperStore.deviceId('ab'.repeat(16));
  await store.makeLogin(device, 'rocket-apple7', { name: 'Sunny Otter' }, { username: 'Otter Fan 7' });
  let at = 1000;
  const buddy = friend({ llm: model(), keeper: { store }, now: () => at });
  assert.equal(await buddy.usernameOf(friendWho(device)), 'Otter Fan 7');
  assert.equal(await buddy.usernameOf(friendWho('nobody')), '', 'a hash of no login');
  await store.makeLogin(device, 'rocket-apple7', null, { username: 'Otter Fan 8' });
  assert.equal(await buddy.usernameOf(friendWho(device)), 'Otter Fan 7', 'as it last read them');
  at += 61000;
  assert.equal(await buddy.usernameOf(friendWho(device)), 'Otter Fan 8');
});

test('the admin page saves its settings and applies them, shows where it is and what is said, has it say something, and sends it home', async () => {
  const dir = await tempDir();
  const store = await new KeeperStore(join(dir, 'keep')).open();
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = { ...model((prompt) => (prompt.includes('Admin: hi from the admin page') ? { say: 'Hello from your AI friend!', action: 'wave', stamp: 'none' } : { say: 'Hi Minji!', action: 'none', stamp: 'none' })), url: 'http://127.0.0.1:11434', models: async () => ['gemma3:4b', 'llama3.2:3b'] };
  const control = new FriendControl({ dir: store.dir, llm, env: {}, make: (s) => friend({ llm, rooms, name: s.name, wander: s.wander, maxVisits: s.maxVisits }) });
  after(() => control.stop());
  await control.start();
  const web = createGameServer({ log: () => {}, admin: adminHandler({ store, friend: control }) });
  after(() => web.close());
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${web.address().port}/admin/api/friend`;
  const put = (body, headers = { 'X-Kids-World-Admin': '1' }) => fetch(base, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

  let state = await (await fetch(base)).json();
  assert.deepEqual(state.settings, { on: true, name: DEFAULT_NAME, model: 'glm-5.4', wander: true, maxVisits: 2, home: true, homeBuilds: true });
  assert.equal(state.saved, false, 'from the environment until saved');
  assert.equal(state.ready, true);
  assert.deepEqual(state.models, ['gemma3:4b', 'llama3.2:3b']);

  // Invited, it is on the island, with what was said there.
  control.buddy.invited(island, 'Minji');
  await eventually(() => minji.of('say').some((m) => m.text === 'Hi Minji!'));
  state = await (await fetch(base)).json();
  assert.equal(state.visits.length, 1);
  assert.equal(state.visits[0].invitedBy, 'Minji');
  assert.deepEqual(state.visits[0].players, ['Minji']);
  assert.deepEqual(state.visits[0].chat.at(-1), { name: DEFAULT_NAME, text: 'Hi Minji!', mine: true });
  assert.equal(state.stats.answers, 1);
  assert.match(state.history[0].text, /off to "Maple Fields", invited by Minji/);
  // The model log: what it was sent, word for word, and what came back.
  const { calls } = await (await fetch(`${base}/llm`)).json();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].state, 'answered');
  assert.equal(calls[0].about, 'what to say on “Maple Fields”');
  assert.deepEqual(calls[0].messages.map((m) => m.role), ['system', 'user']);
  assert.match(calls[0].messages[1].content, /Friends here: Minji/);
  // What came back, as the tools it called (a model that calls none answers
  // in JSON, its schema in the log too).
  assert.deepEqual(calls[0].answer.calls.map((c) => [c.name, c.args]), [['say', { text: 'Hi Minji!' }]]);
  assert.ok(calls[0].tools.includes('build') && calls[0].tools.includes('remember'));
  assert.ok(calls[0].schema.properties.say);
  assert.equal((await fetch(`${base}/llm`, { method: 'POST', headers: { 'X-Kids-World-Admin': '1' } })).status, 405);

  // Settings: checked, saved, and applied; a new name from its next visit on.
  assert.equal((await put({ name: 'Bolt 🤖' }, {})).status, 403, 'only with the admin header');
  assert.equal((await put({ maxVisits: 9 })).status, 400);
  assert.equal((await put({ name: '   ' })).status, 400);
  state = await (await put({ name: 'Bolt 🤖', model: 'llama3.2:3b', wander: false, maxVisits: 3 })).json();
  assert.deepEqual(state.settings, { on: true, name: 'Bolt 🤖', model: 'llama3.2:3b', wander: false, maxVisits: 3, home: true, homeBuilds: true });
  assert.equal(llm.model, 'llama3.2:3b');
  assert.equal(control.buddy.name, 'Bolt 🤖');
  assert.equal(control.buddy.wander, false);
  assert.equal(state.visits[0].chat.at(-1).name, DEFAULT_NAME, 'the island knows it by the name it came with');
  assert.deepEqual(JSON.parse(await readFile(join(store.dir, 'ai-friend.json'), 'utf8')), state.settings);

  // Said there as its own words, under the name the island knows, and marked as from the admin page.
  const say = (code, text) => fetch(`${base}/visits/${code}/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kids-World-Admin': '1' }, body: JSON.stringify({ text }) });
  assert.equal((await say(island.code, '   ')).status, 400);
  assert.equal((await say(island.code, 'x'.repeat(121))).status, 400);
  assert.equal((await say('999999', 'Hello')).status, 404);
  const asked = llm.asked.length;
  assert.equal((await say(island.code, '간식 시간이야! 🍪')).status, 200);
  const pid = buddyIn(room).id;
  await eventually(() => minji.of('say').some((m) => m.pid === pid && m.text === '간식 시간이야! 🍪'));
  state = await (await fetch(base)).json();
  assert.deepEqual(state.visits[0].chat.at(-1), { name: DEFAULT_NAME, text: '간식 시간이야! 🍪', mine: true, admin: true });
  assert.equal(llm.asked.length, asked, 'without asking the model');
  assert.ok(!state.history.some((e) => e.text.includes('간식')), 'what was said is not in what it did');
  // What it says next, the model sees as its own.
  minji.say({ t: 'say', text: 'yay cookies' });
  await eventually(() => llm.asked.length > asked);
  assert.match(llm.asked.at(-1), /Pip 🤖 \(you\): 간식 시간이야! 🍪\nMinji: yay cookies/);
  await eventually(() => minji.of('say').filter((m) => m.pid === pid && m.text === 'Hi Minji!').length === 2);

  // Talked with from the page, as a player would be: the admin's line reaches
  // only it and the page, the model is asked about it, and its answer is said
  // on the island and shown as its own.
  const chat = (code, text) => fetch(`${base}/visits/${code}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kids-World-Admin': '1' }, body: JSON.stringify({ text }) });
  assert.equal((await chat(island.code, '   ')).status, 400);
  assert.equal((await chat(island.code, 'x'.repeat(121))).status, 400);
  assert.equal((await chat('999999', 'hello')).status, 404);
  assert.equal((await chat(island.code, 'hi from the admin page')).status, 200);
  await eventually(() => minji.of('say').some((m) => m.pid === pid && m.text === 'Hello from your AI friend!'));
  assert.ok(!minji.of('say').some((m) => m.text === 'hi from the admin page'), 'the admin’s line is not said on the island');
  assert.match(llm.asked.at(-1), /Admin: hi from the admin page\n\nAdmin just said: "hi from the admin page"\nAnswer Admin\./);
  assert.match(llm.asked.at(-1), /"Admin" is not a player on the island/);
  state = await (await fetch(base)).json();
  assert.deepEqual(state.visits[0].chat.at(-2), { name: 'Admin', text: 'hi from the admin page', mine: false, admin: true });
  assert.deepEqual(state.visits[0].chat.at(-1), { name: DEFAULT_NAME, text: 'Hello from your AI friend!', mine: true });
  const { calls: askedNow } = await (await fetch(`${base}/llm`)).json();
  assert.equal(askedNow[0].about, 'what to say on “Maple Fields”, asked from the admin page');

  // Sent home from the island, and not back there by itself for a while.
  const home = (code) => fetch(`${base}/visits/${code}/home`, { method: 'POST', headers: { 'X-Kids-World-Admin': '1' } });
  assert.equal((await home('999999')).status, 404);
  assert.equal((await home(island.code)).status, 200);
  await eventually(() => !buddyIn(room) && control.buddy.visits.size === 0);
  assert.ok(control.buddy.avoid.get(island.code) > Date.now() + 3600000);

  // A goodbye said to it from the page, as a player would say it: it answers
  // bye and goes home, and stays away from the island by itself for a while.
  assert.equal(control.buddy.invited(island, 'Minji'), '');
  const back = control.buddy.visits.get(island.code);
  await eventually(() => back?.welcomed);
  assert.equal((await chat(island.code, 'bye Pip')).status, 200);
  await eventually(() => back.ended && control.buddy.visits.size === 0);
  assert.match(llm.asked.at(-1), /saying goodbye to you/);
  assert.ok(control.buddy.avoid.get(island.code) > Date.now() + 3600000);

  // Off, and on again as it was saved: by a new control, as after a restart.
  state = await (await put({ on: false })).json();
  assert.equal(state.running, false);
  assert.equal(control.buddy, null);
  assert.ok(state.history.length, 'what it did is still there');
  const again = new FriendControl({ dir: store.dir, llm, env: { KIDS_WORLD_AI: 'off' }, make: (s) => friend({ llm, rooms, name: s.name }) });
  await again.start();
  assert.equal(again.buddy, null, 'the saved settings win over the environment');
  await again.change({ on: true });
  assert.equal(again.buddy.name, 'Bolt 🤖');
  again.stop();
});

test('told not to build by itself on its own island, it only looks round there, until told it may again', async () => {
  const dir = await tempDir();
  const llm = model((prompt) => (prompt.includes('Things you can build') ? { thing: 'rocket', color: 'teal', size: 'small', name: 'Star Zoomer', say: 'A rocket!' } : { say: '', action: 'none', stamp: 'none' }));
  const rooms = new Map();
  const buddy = friend({ llm, rooms, home: true, homeBuilds: false, homeFile: join(dir, 'ai-friend-island.json'), blockMs: 2, firstBuildMs: 0 });
  await buddy.start();
  const [{ room }] = rooms.values();
  await eventually(() => buddyIn(room));
  await new Promise((done) => setTimeout(done, 1500));
  assert.equal(llm.asked.filter((p) => p.includes('Things you can build')).length, 0, 'no idea asked for');
  assert.equal(buddy.home.summary().doing, 'Looking around its island (building only when asked)');
  buddy.homeBuilds = true;
  await eventually(() => buddy.home.summary().doing.startsWith('Building a teal rocket'));
});

test('its settings say whether it builds by itself on its own island: on unless the environment or the admin page says not', () => {
  assert.equal(defaultSettings({}).homeBuilds, true);
  assert.equal(defaultSettings({ KIDS_WORLD_AI_HOME_BUILDS: 'off' }).homeBuilds, false);
  assert.equal(changeSettings(defaultSettings({}), { homeBuilds: false }).homeBuilds, false);
  assert.throws(() => changeSettings(defaultSettings({}), { homeBuilds: 'no' }), /homeBuilds is on or off/);
});

test('it keeps an island of its own, builds there what the model picks block by block, and has it again after a restart', async () => {
  const dir = await tempDir();
  const homeFile = join(dir, 'ai-friend-island.json');
  const llm = model((prompt) => {
    if (prompt.includes('Things you can build')) return { thing: 'rocket', color: 'teal', size: 'small', name: 'Star Zoomer', say: 'I am building a rocket! 🚀' };
    if (prompt.includes('Minji: build a castle')) return { say: 'A castle? Yes!', action: 'build', stamp: 'none' };
    if (prompt.includes('Minji just said: "bye Pip"')) return { say: 'Bye Minji! See you!', action: 'leave', stamp: 'none' };
    return { say: 'Hi Minji! Welcome to my island!', action: 'wave', stamp: 'none' };
  });
  const rooms = new Map();
  const lines = [];
  const buddy = friend({ llm, rooms, home: true, homeFile, blockMs: 2, firstBuildMs: 0, log: (text) => lines.push(text) });
  await buddy.start();
  assert.equal(rooms.size, 1, 'an island of its own on this server');
  const [{ room }] = rooms.values();
  const timer = setInterval(() => room.tick(), 100);
  after(() => clearInterval(timer));
  assert.equal(room.world.name, "Pip's Island");
  const pip = await eventually(() => buddyIn(room));
  assert.equal(room.host, pip.id, 'the owner of it');
  assert.equal(room.listing().players, 1, 'on the list of open islands');
  assert.equal(buddy.wanderOnce(), null, 'never visiting itself');

  // It picks what to build, walks over and builds it block by block, saying what it does.
  const doing = await eventually(() => buddy.home.summary().doing.match(/^Building a teal rocket \(“Star Zoomer”\): block \d+ of \d+$/));
  assert.ok(doing);
  const project = buddy.home.summary().project;
  assert.ok(project.blocks > 50 && project.done < project.blocks, 'one block after another');
  assert.match(llm.asked.find((p) => p.includes('Things you can build')), /- rocket: a rocket/);
  await eventually(() => buddy.builds.length === 1, 30000);
  assert.deepEqual(
    { key: buddy.builds[0].key, title: buddy.builds[0].title, name: buddy.builds[0].name },
    { key: 'rocket', title: 'a teal rocket', name: 'Star Zoomer' },
  );
  const teal = B.TOY_BRICKS[5];
  const count = (w) => w.blocks.reduce((n, id) => n + (id === teal ? 1 : 0), 0);
  assert.ok(count(room.world) > 20, 'the rocket is there');
  assert.ok(lines.some((l) => /started building a teal rocket, “Star Zoomer”, on its own island: “I am building a rocket! 🚀”/.test(l)));
  assert.ok(lines.some((l) => /finished building a teal rocket/.test(l)));
  assert.match(buddy.home.summary().doing, /Resting on its island|Looking around/);

  // A friend comes, is greeted, says bye without sending it off its own island, and asks for a build.
  const minji = child(room);
  await eventually(() => minji.of('say').some((m) => m.pid === pip.id && m.text.startsWith('Hi Minji')));
  // Its answer said (a bye, with leaving as what to do), and twice the moment
  // it would wait before going gone by: it is still there.
  minji.say({ t: 'say', text: 'bye Pip' });
  await eventually(() => minji.of('say').some((m) => m.pid === pip.id && m.text === 'Bye Minji! See you!'));
  await new Promise((done) => setTimeout(done, 2 * BYE_MS * PAUSES));
  assert.ok(buddyIn(room), 'still on its own island');
  // Asked for a castle, it builds one (without its model's designs, the
  // ready-made castle), though the friend who asked was just talking with it.
  minji.say({ t: 'say', text: 'build a castle' });
  await eventually(() => buddy.builds.length === 2, 30000);
  assert.equal(buddy.builds[1].key, 'castle');

  // Stopped and started again, as after a restart: the same island, with the rocket, and it its owner.
  await buddy.stop();
  const kept = JSON.parse(await readFile(homeFile, 'utf8'));
  assert.equal(kept.code, room.code);
  assert.equal(kept.builds[0].key, 'rocket');
  const rooms2 = new Map();
  const again = friend({ llm, rooms: rooms2, home: true, homeFile, firstBuildMs: 60000 });
  await again.start();
  const room2 = rooms2.get(room.code)?.room;
  assert.ok(room2, 'under the same code');
  assert.ok(count(room2.world) > 20, 'with what it built');
  const pip2 = await eventually(() => buddyIn(room2));
  assert.equal(pip2.id, pip.id, 'as the same player');
  assert.equal(room2.host, pip2.id);
  assert.equal(again.builds.length, 2);
  await again.stop();
});

// A model that calls tools, as GLM-5.4 does: act(prompt, tool names) gives
// its calls; chat answers in JSON (an idea, a look back). Remembers what it
// was asked.
function toolModel({ act = () => [], chat = () => ({}) } = {}) {
  const asked = [];
  return {
    model: 'stand-in',
    asked,
    problems: {},
    problem: async () => '',
    act: async (messages, tools) => {
      const prompt = messages.at(-1).content;
      asked.push(prompt);
      const calls = act(prompt, tools.map((t) => t.function.name)) ?? [];
      return { content: '', reasoning: '', calls: calls.map((c, k) => ({ id: `call_${asked.length}_${k}`, ...c })) };
    },
    chat: async (messages) => {
      const prompt = messages.at(-1).content;
      asked.push(prompt);
      return chat(prompt);
    },
  };
}

const cube = (from, to, block, more = {}) => ({ shape: 'box', from, to, block, ...more });
const said = (kid, pid, text) => kid.of('say').some((m) => m.pid === pid && m.text === text);
// Its build edits, each a list of [x, y, z, block].
const pickedBy = (kid, pid) => kid.of('edit').filter((m) => m.by === pid && m.kind === 'pick').flatMap((m) => Array.from({ length: m.cells.length / 4 }, (_, i) => m.cells.slice(i * 4, i * 4 + 4)));
const builtBy = (kid, pid) => kid.of('edit').filter((m) => m.by === pid && m.kind === 'build').map((m) => Array.from({ length: m.cells.length / 4 }, (_, i) => m.cells.slice(i * 4, i * 4 + 4)));

test('asked to build anything, its model designs it, and it builds it block by block in front of the friend, talking as it goes; asked to stop, it stops', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const dragon = {
    name: 'Sparky Jr.',
    parts: [
      { part: 'legs', say: 'Legs first!', shapes: [cube([-2, 0, 0], [-2, 1, 0], 'green brick'), cube([2, 0, 0], [2, 1, 0], 'green brick')] },
      { part: 'body', say: 'Now a big belly!', shapes: [cube([-2, 2, -1], [2, 4, 1], 'green brick')] },
      { part: 'head', say: '', shapes: [cube([-1, 5, -2], [1, 6, 0], 'lime brick'), cube([0, 6, -2], [0, 6, -2], 'black brick')] },
    ],
  };
  const tower = { name: 'Sky Tower', parts: [{ part: 'tower', say: 'Up and up!', shapes: [cube([-2, 0, -2], [2, 24, 2], 'stone', { hollow: true })] }] };
  const llm = toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return [{ name: 'blueprint', args: prompt.includes('tower') ? tower : dragon }];
      if (prompt.includes('Minji just said: "build me a dragon"')) return [{ name: 'say', args: { text: 'A dragon? Yes!' } }, { name: 'say', args: { text: 'Let me think how.' } }, { name: 'build', args: { what: 'a small green dragon with a lime head', size: 'small' } }];
      if (prompt.includes('Minji just said: "now a tall tower"')) return [{ name: 'say', args: { text: 'A tower, coming up!' } }, { name: 'build', args: { what: 'a tall stone tower', size: 'big' } }];
      if (prompt.includes('Minji just said: "stop building please"')) return [{ name: 'say', args: { text: 'Okay, I stopped!' } }, { name: 'stop_building', args: {} }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Ta-da! Do you like it?' } }, { name: 'do', args: { action: 'cheer' } }];
      if (prompt.includes('invited you')) return [{ name: 'say', args: { text: 'Hi Minji!' } }];
      return [];
    },
  });
  const buddy = friend({ llm, rooms, blockMs: 25 });
  await buddy.start();
  assert.equal(buddy.invited(island, 'Minji'), '');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  const before = { ...room.players.get(minji.me) };
  minji.say({ t: 'say', text: 'build me a dragon' });
  // Two lines, one after the other, then the design asked for.
  await eventually(() => said(minji, pip.id, 'Let me think how.'));
  const lines = minji.of('say').filter((m) => m.pid === pip.id).map((m) => m.text);
  assert.ok(lines.indexOf('A dragon? Yes!') < lines.indexOf('Let me think how.'));
  const design = await eventually(() => llm.asked.find((p) => p.startsWith('Design this build: a small green dragon with a lime head')));
  assert.match(design, /Size: small\./);
  assert.match(design, /Write each part's "say" in English\./);
  await eventually(() => said(minji, pip.id, 'Legs first!'));
  await eventually(() => said(minji, pip.id, 'Ta-da! Do you like it?'), 30000);
  assert.match(llm.asked.find((p) => p.includes('You just finished building')), /You just finished building a small green dragon \(you called it "Sparky Jr\."\), which Minji asked for!/);

  // One block at a time, every one of the design's, from the ground up.
  const blocks = builtBy(minji, pip.id).filter((cells) => cells.every((c) => c[3] !== B.AIR));
  const { cells } = compileDesign(dragon);
  assert.equal(blocks.length, cells.length, 'every block');
  assert.ok(blocks.every((e) => e.length === 1), 'one at a time');
  const ys = blocks.map((e) => e[0][1]);
  assert.ok(ys[0] < ys.at(-1) && ys.slice(0, 4).every((y) => y === ys[0] || y === ys[0] + 1), 'the legs first, on the ground');
  for (const [[x, y, z, id]] of blocks) assert.equal(room.world.get(x, y, z), id, 'and there on the island');
  const mid = { x: blocks.reduce((n, e) => n + e[0][0], 0) / blocks.length, z: blocks.reduce((n, e) => n + e[0][2], 0) / blocks.length };
  assert.ok(Math.hypot(mid.x - before.s[0], mid.z - before.s[2]) < 15, 'a few steps from Minji');
  const visit = buddy.visits.get(island.code);
  assert.ok(visit.journal.some((j) => j.text === 'you finished building a small green dragon ("Sparky Jr.") for Minji'));
  assert.equal(buddy.memory.diary.at(-1).text, 'I built a small green dragon called "Sparky Jr." for a friend on Maple Fields.', 'a guest, unnamed in its diary');

  // Another build, stopped partway when she asks.
  const done = blocks.length;
  minji.say({ t: 'say', text: 'now a tall tower' });
  await eventually(() => said(minji, pip.id, 'Up and up!'), 20000);
  await eventually(() => builtBy(minji, pip.id).filter((cells) => cells.every((c) => c[3] !== B.AIR)).length > done + 5, 20000);
  assert.match(visit.summary().doing, /^Building a tall stone tower \(“Sky Tower”\) for Minji: block \d+ of \d+$/);
  assert.equal(visit.summary().project.for, 'Minji');
  minji.say({ t: 'say', text: 'stop building please' });
  await eventually(() => said(minji, pip.id, 'Okay, I stopped!'));
  await eventually(() => !visit.project);
  const stoppedAt = builtBy(minji, pip.id).length;
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(builtBy(minji, pip.id).length, stoppedAt, 'nothing more put down');
  assert.ok(stoppedAt - done < compileDesign(tower).cells.length, 'the tower left half built');
  assert.ok(visit.journal.some((j) => j.text === 'you stopped building a tall stone tower, as asked'));
});

// Letters spelling "Daily", red on the left and blue on the right; changed
// to "Daisy", yellow on the right.
const letters = (right) => ({
  name: 'Daily Sign',
  parts: [
    { part: 'left letters', say: 'D, a, i!', shapes: [cube([-4, 0, 0], [-1, 2, 0], 'red brick')] },
    { part: 'right letters', say: right === 'blue brick' ? 'Now l and y!' : 'Now s and y!', shapes: [cube([0, 0, 0], [3, 2, 0], right)] },
  ],
});
const lettersModel = () =>
  toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return [{ name: 'blueprint', args: letters(prompt.startsWith('You built this before') ? 'yellow brick' : 'blue brick') }];
      if (prompt.includes('Minji just said: "build letters Daily"')) return [{ name: 'say', args: { text: 'Daily letters!' } }, { name: 'build', args: { what: 'big block letters spelling "Daily"' } }];
      if (prompt.includes('Minji just said: "sorry, I meant Daisy"')) return [{ name: 'say', args: { text: 'Oops, fixing it!' } }, { name: 'change_build', args: { which: 'the letters', how: 'spell "Daisy" instead of "Daily"' } }];
      if (prompt.includes('Minji just said: "take it away please"')) return [{ name: 'say', args: { text: 'Taking it down!' } }, { name: 'take_down', args: {} }];
      if (prompt.includes('You just finished changing')) return [{ name: 'say', args: { text: 'Daisy now!' } }];
      if (prompt.includes('You just took down')) return [{ name: 'say', args: { text: 'All gone!' } }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Done!' } }];
      if (prompt.includes('invited you')) return [{ name: 'say', args: { text: 'Hi Minji!' } }];
      return [];
    },
  });

test('asked to change what it built, it changes it where it stands, taking away and putting down only what changes; asked to take it down, it does', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = lettersModel();
  const buddy = friend({ llm, rooms, blockMs: 2 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  minji.say({ t: 'say', text: 'build letters Daily' });
  await eventually(() => said(minji, pip.id, 'Done!'), 30000);
  const [red, blue, yellow] = ['red brick', 'blue brick', 'yellow brick'].map(blockOf);
  const put = () => builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR);
  const first = put();
  assert.equal(first.length, 24);
  const right = first.filter((c) => c[3] === blue);
  assert.equal(right.length, 12);

  // Its model told what it built here, and how to change it.
  minji.say({ t: 'say', text: 'sorry, I meant Daisy' });
  await eventually(() => said(minji, pip.id, 'Daisy now!'), 30000);
  assert.ok(said(minji, pip.id, 'Now s and y!'), 'the changed part’s new line');
  assert.match(llm.asked.find((p) => p.includes('Minji just said: "sorry, I meant Daisy"')), /What you built on this island \(change one where it stands with change_build, or take it down with take_down, as a friend asks\): "Daily Sign" \(.*spelling "Daily", for Minji, just now\)\./);
  const ask = llm.asked.find((p) => p.startsWith('You built this before'));
  assert.match(ask, /A friend wants it changed: spell "Daisy" instead of "Daily"\nWhat they said: "sorry, I meant Daisy"\n/);
  assert.ok(ask.includes(JSON.stringify(letters('blue brick'))), 'with the blueprint it built');
  // Where it stands: the blue half taken away, from the top down, and put
  // down again yellow; the red half left as it was.
  const picked = pickedBy(minji, pip.id);
  assert.equal(picked.length, 12);
  assert.ok(picked.every(([x, y, z, id]) => id === B.AIR && right.some((c) => c[0] === x && c[1] === y && c[2] === z)));
  const ys = picked.map((c) => c[1]);
  assert.deepEqual(ys, [...ys].sort((a, b) => b - a));
  assert.equal(put().length, 36, 'twelve more put down, no more');
  for (const [x, y, z] of right) assert.equal(room.world.get(x, y, z), yellow);
  for (const [x, y, z] of first.filter((c) => c[3] === red)) assert.equal(room.world.get(x, y, z), red);
  const visit = buddy.visits.get(island.code);
  assert.ok(visit.journal.some((j) => /^you finished changing .*: spell "Daisy" instead of "Daily"$/.test(j.text)));
  const [work] = buddy.works.on(island.code);
  assert.deepEqual(work.design.blueprint, letters('yellow brick'), 'kept as it is now');

  // Taken down, block by block: nothing of it left.
  minji.say({ t: 'say', text: 'take it away please' });
  await eventually(() => said(minji, pip.id, 'All gone!'), 30000);
  for (const [x, y, z] of first) assert.equal(room.world.get(x, y, z), B.AIR);
  assert.equal(pickedBy(minji, pip.id).length, 36);
  assert.deepEqual(buddy.works.on(island.code), []);
});

test('asked to change what it is still building, it stops, changes what it put down so far and finishes it as it is wanted now', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = lettersModel();
  const buddy = friend({ llm, rooms, blockMs: 60 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  minji.say({ t: 'say', text: 'build letters Daily' });
  const put = () => builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR);
  await eventually(() => put().length >= 4, 20000);
  minji.say({ t: 'say', text: 'sorry, I meant Daisy' });
  await eventually(() => said(minji, pip.id, 'Daisy now!'), 30000);
  assert.ok(!said(minji, pip.id, 'Done!'), 'never finished as "Daily"');
  const visit = buddy.visits.get(island.code);
  assert.ok(visit.journal.some((j) => /^you stopped building .*"Daily", to change it$/.test(j.text)));
  assert.ok(llm.asked.some((p) => p.startsWith('You built this before')));
  // One sign, where it was begun: red on the left, yellow on the right,
  // every blue block put down taken away again.
  const [red, blue, yellow] = ['red brick', 'blue brick', 'yellow brick'].map(blockOf);
  const all = put();
  const blues = all.filter((c) => c[3] === blue).length;
  assert.equal(pickedBy(minji, pip.id).length, blues);
  assert.equal(all.length, 24 + blues, 'no block put down twice, but the blue ones');
  const reds = all.filter((c) => c[3] === red);
  const yellows = all.filter((c) => c[3] === yellow);
  assert.equal(reds.length, 12);
  assert.equal(yellows.length, 12);
  for (const [x, y, z, id] of [...reds, ...yellows]) assert.equal(room.world.get(x, y, z), id);
  assert.deepEqual(
    buddy.works.on(island.code).map((w) => w.design.blueprint),
    [letters('yellow brick')],
  );
});

// A gray robot's head with eyes drawn on its front in micro bricks.
const robot = (eyes) => ({
  name: 'Robo',
  parts: [
    { part: 'head', say: 'A head!', shapes: [cube([-1, 0, 0], [1, 2, 2], 'gray brick')] },
    { part: 'eyes', say: 'And eyes!', shapes: [cube([-4, 19, 0], [-3, 20, 0], undefined, { micro: true, color: eyes }), cube([10, 19, 0], [11, 20, 0], undefined, { micro: true, color: eyes })] },
  ],
});
// Its micro brick changes, each [gx, gy, gz, colour].
const bricksBy = (kid, pid) => kid.of('micro').filter((m) => m.by === pid).flatMap((m) => Array.from({ length: m.v.length / 4 }, (_, i) => m.v.slice(i * 4, i * 4 + 4)));

test('it draws the details of a build in micro bricks, changes only the bricks that change, and takes them down with the rest', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return [{ name: 'blueprint', args: robot(prompt.startsWith('You built this before') ? 'blue' : 'black') }];
      if (prompt.includes('Minji just said: "build a robot"')) return [{ name: 'say', args: { text: 'Beep boop!' } }, { name: 'build', args: { what: 'a robot head' } }];
      if (prompt.includes('Minji just said: "make its eyes blue"')) return [{ name: 'change_build', args: { which: 'the robot', how: 'blue eyes' } }];
      if (prompt.includes('Minji just said: "take it away please"')) return [{ name: 'take_down', args: {} }];
      if (prompt.includes('You just finished changing')) return [{ name: 'say', args: { text: 'Blue eyes!' } }];
      if (prompt.includes('You just took down')) return [{ name: 'say', args: { text: 'All gone!' } }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Done!' } }];
      if (prompt.includes('invited you')) return [{ name: 'say', args: { text: 'Hi Minji!' } }];
      return [];
    },
  });
  // A camera for the admin page's pictures: what it is asked to take.
  const photos = { on: true, jobs: [], take: (job) => (photos.jobs.push(job), Promise.resolve(null)) };
  const buddy = friend({ llm, rooms, blockMs: 2, photos });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  minji.say({ t: 'say', text: 'build a robot' });
  await eventually(() => said(minji, pip.id, 'Done!'), 30000);
  const w = room.world;
  const gray = blockOf('gray brick');
  const [grayBit, black, blue] = ['gray', 'black', 'blue'].map(microColorOf);
  const blocks = builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR);
  assert.equal(blocks.length, 23);
  for (const [x, y, z] of blocks) assert.equal(w.get(x, y, z), gray);
  // Every micro brick of it taken by the island as it sent them, in two
  // blocks of micro bricks: gray, with black eyes on the front.
  const first = bricksBy(minji, pip.id);
  assert.equal(first.length, compileDesign(robot('black')).bricks);
  for (const [gx, gy, gz, c] of first) assert.equal(microAt(w, gx, gy, gz), c);
  const cells = new Set(first.map(([gx, gy, gz]) => [gx, gy, gz].map((g) => Math.floor(g / MICRO_N)).join()));
  assert.equal(cells.size, 2);
  for (const k of cells) assert.equal(w.get(...k.split(',').map(Number)), B.MICRO);
  const eyes = first.filter((b) => b[3] === black);
  assert.equal(eyes.length, 8);
  assert.equal(first.filter((b) => b[3] === grayBit).length, first.length - 8);
  // On the head's front, which faces Minji.
  const { site } = buddy.works.on(island.code)[0];
  const { f } = FACING[site.facing];
  const kid = room.players.get(minji.me);
  assert.ok((kid.s[0] - site.x) * f[0] + (kid.s[2] - site.z) * f[1] < 0, 'its front towards Minji');
  const ahead = (b) => b[0] * f[0] + b[2] * f[1];
  const front = Math.min(...first.map(ahead));
  assert.ok(eyes.every((b) => ahead(b) === front), 'the eyes on it');
  // Its pictures asked for once it was done: of the island as it is now,
  // the box round every block and micro brick of it, its front towards Minji.
  assert.equal(photos.jobs.length, 1);
  const [job] = photos.jobs;
  assert.equal(job.title, buddy.works.on(island.code)[0].title);
  assert.equal(job.forName, 'Minji');
  assert.equal(job.change, '');
  assert.deepEqual(job.box.front, [-f[0], -f[1]]);
  const inside = (x, y, z) => [x, y, z].every((v, k) => v >= job.box.lo[k] && v < job.box.hi[k]);
  for (const [x, y, z] of blocks) assert.ok(inside(x, y, z));
  for (const [gx, gy, gz] of first) assert.ok(inside(...[gx, gy, gz].map((g) => Math.floor(g / MICRO_N))));
  const copy = new Room({ save: job.save });
  for (const [x, y, z] of blocks) assert.equal(copy.world.get(x, y, z), gray);
  for (const [gx, gy, gz, c] of first) assert.equal(microAt(copy.world, gx, gy, gz), c);

  // Blue eyes: the eight bricks taken away and put down blue, nothing else.
  minji.say({ t: 'say', text: 'make its eyes blue' });
  await eventually(() => said(minji, pip.id, 'Blue eyes!'), 30000);
  const changed = bricksBy(minji, pip.id).slice(first.length);
  const at = (b) => b.slice(0, 3).join();
  assert.deepEqual(changed.filter((b) => b[3] === 0).map(at).sort(), eyes.map(at).sort());
  assert.deepEqual(changed.filter((b) => b[3] !== 0).map(at).sort(), eyes.map(at).sort());
  assert.ok(changed.filter((b) => b[3] !== 0).every((b) => b[3] === blue));
  for (const b of eyes) assert.equal(microAt(w, ...b.slice(0, 3)), blue);
  assert.equal(photos.jobs.length, 2, 'pictures of it changed too');
  assert.equal(photos.jobs[1].change, 'blue eyes');
  for (const b of eyes) assert.equal(microAt(new Room({ save: photos.jobs[1].save }).world, ...b.slice(0, 3)), blue);
  assert.equal(builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR).length, 23, 'no block put down again');
  assert.deepEqual(pickedBy(minji, pip.id), [], 'nor taken away');

  // Taken down: no micro brick of it left, nor a block.
  minji.say({ t: 'say', text: 'take it away please' });
  await eventually(() => said(minji, pip.id, 'All gone!'), 30000);
  for (const k of cells) assert.equal(w.get(...k.split(',').map(Number)), B.AIR);
  for (const [gx, gy, gz] of first) assert.equal(microAt(w, gx, gy, gz), 0);
  for (const [x, y, z] of blocks) assert.equal(w.get(x, y, z), B.AIR);
  assert.equal(pickedBy(minji, pip.id).length, 23);
  assert.deepEqual(buddy.works.on(island.code), []);
  assert.equal(photos.jobs.length, 2, 'none of it taken down');
});

test('with no room left on its own island, the island grows, and what it designed goes up there, designed once', async () => {
  const dir = await tempDir();
  const designs = [];
  const llm = toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return designs.push(prompt), [{ name: 'blueprint', args: robot('black') }];
      if (prompt.includes('Minji just said: "build a robot"')) return [{ name: 'build', args: { what: 'a robot head' } }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Done!' } }];
      return [];
    },
  });
  const rooms = new Map();
  const lines = [];
  const buddy = friend({ llm, rooms, home: true, homeFile: join(dir, 'ai-friend-island.json'), worksFile: join(dir, 'works.json'), blockMs: 2, firstBuildMs: 3600000, log: (t) => lines.push(t) });
  await buddy.start();
  const [{ room }] = rooms.values();
  const timer = setInterval(() => room.tick(), 100);
  after(() => clearInterval(timer));
  const pip = await eventually(() => buddyIn(room));
  // Every bit of its land bumpy, too bumpy to build on.
  const w = room.world;
  const { W, D } = w;
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      if ((x + z) % 2 === 0 || w.get(x, w.sea, z) === B.WATER) continue;
      let g = w.H - 1;
      while (g > 0 && w.get(x, g, z) === B.AIR) g--;
      for (let y = 1; y <= 4; y++) w.set(x, g + y, z, B.STONE);
    }
  }
  // (Its own copy of the island too, as if it had seen it happen.)
  buddy.home.world = World.decode(w.meta(), w.encode());
  const minji = child(room);
  minji.say({ t: 'say', text: 'build a robot' });
  await eventually(() => said(minji, pip.id, 'Done!'), 30000);
  assert.equal(designs.length, 1, 'designed once');
  assert.ok(lines.some((l) => new RegExp(`its island grew from ${W}×${D} to ${W + 64}×${D + 64} blocks`).test(l)), lines.join('\n'));
  assert.equal(room.world.W, W + 64);
  // Built on the new meadow, where its works say, and Minji moved with the island.
  const [work] = buddy.works.on(room.code);
  const gray = blockOf('gray brick');
  const cells = buddy.home.cellsOf(work).filter((c) => !c.micro);
  assert.ok(cells.length > 10);
  for (const c of cells) assert.equal(room.world.get(c.x, c.y, c.z), gray);
  assert.ok(minji.of('welcome').at(-1).shift?.[0] === 32, 'everyone welcomed to the grown island');
});

test('a build is all micro bricks only when its friend asks for that; its talk carrying it over to the next one is left out, and a design all of them, unasked, goes back once', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const mouse = { name: 'Squeak', parts: [{ part: 'mouse', say: 'A mouse!', shapes: [cube([0, 0, 0], [9, 7, 13], undefined, { shape: 'ball', micro: true, color: 'gray' })] }] };
  const tinyBot = { name: 'Bit', parts: [{ part: 'bot', say: 'A tiny bot!', shapes: [cube([0, 0, 0], [7, 15, 7], undefined, { micro: true, color: 'silver' })] }] };
  const bot = { name: 'Bot', parts: [{ part: 'bot', say: 'A bot!', shapes: [cube([0, 0, 0], [1, 2, 1], 'gray brick'), cube([3, 17, 0], [12, 17, 0], undefined, { micro: true, color: 'red' })] }] };
  const llm = toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return [{ name: 'blueprint', args: prompt.includes('mouse') ? mouse : prompt.startsWith('That blueprint cannot be built') ? bot : tinyBot }];
      if (prompt.includes('Minji just said: "a little mouse of micro bricks please"')) return [{ name: 'build', args: { what: 'a tiny gray mouse, made of micro bricks' } }];
      if (prompt.includes('Minji just said: "now a robot"')) return [{ name: 'build', args: { what: 'a robot with a red smile, made of micro bricks' } }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Done!' } }];
      if (prompt.includes('invited you')) return [{ name: 'say', args: { text: 'Hi Minji!' } }];
      return [];
    },
  });
  const buddy = friend({ llm, rooms, blockMs: 2 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  const designs = () => llm.asked.filter((p) => p.startsWith('Design this build:'));
  minji.say({ t: 'say', text: 'a little mouse of micro bricks please' });
  await eventually(() => said(minji, pip.id, 'Done!'), 30000);
  assert.match(designs()[0], /^Design this build: a tiny gray mouse, made of micro bricks\n/);
  assert.equal(builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR).length, 0, 'no block in it');
  assert.ok(bricksBy(minji, pip.id).length > 100, 'all micro bricks');
  assert.ok(!llm.asked.some((p) => p.startsWith('That blueprint cannot be built')), 'as asked: not sent back');

  minji.say({ t: 'say', text: 'now a robot' });
  await eventually(() => said(minji, pip.id, 'A bot!'), 30000);
  assert.match(designs()[1], /^Design this build: a robot with a red smile\n/, 'not "made of micro bricks": she did not say so this time');
  assert.match(llm.asked.find((p) => p.startsWith('That blueprint cannot be built')), /it is all micro bricks, but nobody asked for that: build it of blocks, with micro bricks only for its small details/);
  await eventually(() => builtBy(minji, pip.id).flat().filter((c) => c[3] === blockOf('gray brick')).length > 0, 20000);
});

test('asked again for what it is building, put another way, it changes that one where it stands, never building a second beside it', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = toolModel({
    act: (prompt, tools) => {
      if (tools.includes('blueprint')) return [{ name: 'blueprint', args: letters(prompt.includes('in green') ? 'green brick' : prompt.startsWith('You built this before') ? 'yellow brick' : 'blue brick') }];
      if (prompt.includes('Minji just said: "build letters Daily"')) return [{ name: 'build', args: { what: 'big block letters spelling "Daily"' } }];
      // Its talk building it again, not changing it: while it is going up,
      // and once it is done.
      if (prompt.includes('Minji just said: "no, Daisy letters"')) return [{ name: 'build', args: { what: 'big block letters spelling "Daisy"' } }];
      if (prompt.includes('Minji just said: "make them green"')) return [{ name: 'build', args: { what: 'big block letters spelling "Daisy", in green' } }];
      if (prompt.includes('You just finished changing')) return [{ name: 'say', args: { text: 'Daisy now!' } }];
      if (prompt.includes('You just finished building')) return [{ name: 'say', args: { text: 'Done!' } }];
      if (prompt.includes('invited you')) return [{ name: 'say', args: { text: 'Hi Minji!' } }];
      return [];
    },
  });
  const buddy = friend({ llm, rooms, blockMs: 300 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi Minji!'));
  minji.say({ t: 'say', text: 'build letters Daily' });
  const put = () => builtBy(minji, pip.id).flat().filter((c) => c[3] !== B.AIR);
  await eventually(() => put().length >= 4, 20000);
  minji.say({ t: 'say', text: 'no, Daisy letters' });
  await eventually(() => said(minji, pip.id, 'Daisy now!'), 30000);
  const asks = () => llm.asked.filter((p) => p.startsWith('You built this before'));
  assert.match(asks()[0], /A friend wants it changed: big block letters spelling "Daisy"\nWhat they said: "no, Daisy letters"\n/);
  const visit = buddy.visits.get(island.code);
  assert.ok(visit.journal.some((j) => /^you stopped building .*"Daily", to change it$/.test(j.text)), 'stopped as it was going up');
  assert.ok(!said(minji, pip.id, 'Done!'));
  // One sign, where it was begun: red on the left, yellow on the right.
  const sign = (right) => {
    const all = builtBy(minji, pip.id).flat();
    for (const want of ['red brick', right].map(blockOf)) {
      const these = all.filter((c) => c[3] === want && room.world.get(c[0], c[1], c[2]) === want);
      assert.equal(these.length, 12, `twelve of ${want} standing`);
    }
    assert.deepEqual(
      buddy.works.on(island.code).map((w) => w.design.blueprint),
      [letters(right)],
    );
  };
  sign('yellow brick');

  // And once it is done: changed again, in green.
  minji.say({ t: 'say', text: 'make them green' });
  await eventually(() => minji.of('say').filter((m) => m.pid === pip.id && m.text === 'Daisy now!').length === 2, 30000);
  assert.match(asks()[1], /A friend wants it changed: big block letters spelling "Daisy", in green\n/);
  sign('green brick');
  assert.equal(visit.journal.filter((j) => /^you started building/.test(j.text)).length, 1, 'one build begun, all along');
});

test('without a model that designs, asked for something it has no ready-made build of, it says sorry; something it has, it builds', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = model((prompt) => {
    if (prompt.includes('Minji just said: "build a purple dinosaur"')) return { say: 'Okay!', action: 'build', stamp: 'none', build: 'a purple dinosaur' };
    if (/Minji just said: "(?:a red rocket then|make a red rocket!)"/.test(prompt)) return { say: 'A rocket!', action: 'build', stamp: 'none', build: 'a red rocket' };
    if (prompt.includes('Minji just said: "what is that?"')) return { say: 'It is a red rocket!', action: 'build', stamp: 'none', build: 'a red rocket' };
    // Now and then a small model agrees in what it says only, or stops
    // instead of taking down (gemma4:e4b, asked in Korean).
    if (prompt.includes('Minji just said: "그만 만들어"')) return { say: '알았어, 멈출게! 케이크는 어때?', action: 'none', stamp: 'none', build: 'birthday cake' };
    if (prompt.includes('Minji just said: "로켓 치워줘"')) return { say: '치울게!', action: 'stop_building', stamp: 'none', build: 'take_down red rocket' };
    if (prompt.includes('Minji just said: "put a snowman here"')) return { say: 'A snowman! I can stamp one for you!', action: 'none', stamp: 'none', build: '' };
    if (prompt.includes('Minji just said: "bye bye!"')) return { say: 'Bye! A purple dinosaur next time!', action: 'leave', stamp: 'none', build: 'a purple dinosaur' };
    if (prompt.includes('this time you could not')) return { say: 'Oh no, I could not work that one out!', action: 'none', stamp: 'none' };
    if (prompt.includes('You just finished building a red rocket')) return { say: 'Ta-da, a red rocket!', action: 'cheer', stamp: 'none', build: 'a red rocket' };
    return { say: 'Hi!', action: 'none', stamp: 'none' };
  });
  const buddy = friend({ llm, rooms, blockMs: 2 });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi!'));
  minji.say({ t: 'say', text: 'build a purple dinosaur' });
  await eventually(() => said(minji, pip.id, 'Oh no, I could not work that one out!'));
  assert.match(llm.asked.at(-1), /You tried to work out how to build a purple dinosaur, but this time you could not\. Say sorry, and offer one of the things you know how to build by heart instead: castle, lighthouse, rocket/);
  assert.ok(!builtBy(minji, pip.id).length, 'nothing built');
  assert.ok(!said(minji, pip.id, 'Okay!'), 'and its promise not said');
  // Told what it can build, so that it does not promise what it cannot.
  assert.match(llm.asked.at(-1), /You cannot work out new designs today, so you can only build what you know by heart: castle, lighthouse, rocket, statue of yourself, /);
  // Stopped, and taken down, when asked to, by the same answers.
  const visit = buddy.visits.get(island.code);
  const red = B.TOY_BRICKS[0];
  const standing = () => builtBy(minji, pip.id).flat().filter((c) => c[3] === red && room.world.get(c[0], c[1], c[2]) === red).length;
  minji.say({ t: 'say', text: 'a red rocket then' });
  await eventually(() => visit.project && standing() > 3);
  minji.say({ t: 'say', text: '그만 만들어' });
  await eventually(() => !visit.project);
  assert.match(visit.journal.at(-1).text, /^you stopped building a red rocket, as asked$/);
  minji.say({ t: 'say', text: '로켓 치워줘' });
  await eventually(() => visit.journal.some((j) => j.text === 'you took down a red rocket'), 30000);
  assert.equal(standing(), 0);
  // Asked about it as it goes up, its model may name it as what to build
  // again (gemma4 did): it builds on, as there is nothing to change.
  const stops = () => visit.journal.filter((j) => /stopped/.test(j.text)).length;
  minji.say({ t: 'say', text: 'make a red rocket!' });
  await eventually(() => visit.project?.next > 0);
  // (Told that it can, or it may turn it down.)
  assert.match(llm.asked.find((p) => p.includes('Minji just said: "make a red rocket!"')), /You can build just that by heart \("rocket"\): say yes, and build it\./);
  minji.say({ t: 'say', text: 'what is that?' });
  await eventually(() => said(minji, pip.id, 'It is a red rocket!'));
  await eventually(() => visit.journal.some((j) => j.text === 'you finished building a red rocket for Minji'), 30000);
  assert.equal(stops(), 1, 'only when asked to');
  assert.ok(standing() > 20, 'a red rocket, block by block');
  // Showing it off, it names it again: that builds no second one.
  await eventually(() => said(minji, pip.id, 'Ta-da, a red rocket!'));
  await eventually(() => !visit.thinking);
  assert.ok(!visit.project);
  // What it says it puts down, it does.
  minji.say({ t: 'say', text: 'put a snowman here' });
  await eventually(() => said(minji, pip.id, 'A snowman! I can stamp one for you!'));
  await eventually(() => minji.of('edit').some((m) => m.by === pip.id && m.kind === 'stamp'));
  // A goodbye that names something it cannot build is a goodbye all the same.
  minji.say({ t: 'say', text: 'bye bye!' });
  await eventually(() => said(minji, pip.id, 'Bye! A purple dinosaur next time!'));
  await eventually(() => visit.ended);
});

test('asked for a stamp, it puts it down whole on open ground by its friend, on nobody and nothing of theirs; with no room it says sorry', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const jun = child(room, 'Jun');
  const llm = model((prompt) => {
    if (prompt.includes('Minji just said: "분수 놔줘"')) return { say: '분수! 좋아! ⛲', action: 'build', stamp: 'none', build: 'fountain' };
    return { say: 'Hi!', action: 'none', stamp: 'none' };
  });
  const buddy = friend({ llm, rooms });
  await buddy.start();
  // Minji's wall right beside her, and Jun on the other side.
  const { world } = room;
  const [x, z] = [Math.floor(world.spawn.x), Math.floor(world.spawn.z)];
  const wall = [];
  for (let dz = -6; dz <= 6; dz++) for (let y = 1; y <= 3; y++) wall.push([x + 6, world.top(x, z) + y, z + dz]);
  for (const [a, y, c] of wall) world.set(a, y, c, B.TOY_BRICKS[0]);
  const stand = (kid, sx) => {
    room.players.get(kid.me).s = [sx, world.top(x, z) + 1, z + 0.5, 0, 0, 0];
  };
  stand(minji, x + 0.5);
  stand(jun, x - 5.5);
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi!'));
  // Wherever Jun goes, on the spot or at a corner of it, never on Jun.
  const visit = buddy.visits.get(island.code);
  // Its answer given, said and done.
  const settled = () => eventually(() => !visit.thinking && !visit.pending && visit.now() > visit.typingUntil + 60);
  const { s: juns } = visit.players.get(jun.me);
  const was = [...juns];
  for (let n = 0; n < 24; n++) {
    const r = n % 2 ? 11 : 3;
    const free = visit.siteFor(r, minji.me, true);
    const corner = n % 4 < 2 ? 0 : r;
    [juns[0], juns[2]] = [free.x + 0.5 + corner, free.z + 0.5 - corner];
    const site = visit.siteFor(r, minji.me, true);
    assert.ok(Math.max(Math.abs(site.x + 0.5 - juns[0]), Math.abs(site.z + 0.5 - juns[2])) > r + 1, `reaching ${r}, clear of Jun`);
  }
  [juns[0], juns[2]] = [was[0], was[2]];
  minji.say({ t: 'say', text: '핍, 분수 놔줘' });
  minji.say({ t: 'say', text: '분수 놔줘' });
  const put = await eventually(() => minji.of('edit').find((m) => m.by === pip.id));
  assert.equal(put.kind, 'stamp');
  // (Its local model is told that it has one, and not while it has to wait.)
  const told = (line) => llm.asked.filter((p) => p.includes(`Minji just said: "${line}"`)).at(-1) ?? '';
  assert.match(told('분수 놔줘'), /You have just that as a stamp \("fountain"\): say yes, and put it down\./);
  await settled();
  minji.say({ t: 'say', text: '눈사람 만들어줘' });
  await eventually(() => told('눈사람 만들어줘'));
  assert.match(told('눈사람 만들어줘'), /You just put down a stamp, so wait a few seconds before another\./);
  assert.doesNotMatch(told('눈사람 만들어줘'), /You have just that/);
  await settled();
  minji.say({ t: 'say', text: 'what is a rocket?' });
  await eventually(() => told('what is a rocket?'));
  assert.doesNotMatch(told('what is a rocket?'), /You can build just that|You have just that/);
  await settled();
  const whole = stampByKey('fountain').cells.length;
  const cells = Array.from({ length: put.cells.length / 4 }, (_, i) => put.cells.slice(i * 4, i * 4 + 4));
  assert.ok(cells.filter((c) => c[3] !== B.AIR).length >= whole, 'all of it, as the island has it');
  assert.ok(wall.every(([a, y, c]) => world.get(a, y, c) === B.TOY_BRICKS[0]), 'the wall as it was');
  const middle = [0, 2].map((k) => (Math.min(...cells.map((c) => c[k])) + Math.max(...cells.map((c) => c[k]))) / 2 + 0.5);
  for (const who of [minji, jun]) {
    const { s } = room.players.get(who.me);
    const off = Math.hypot(middle[0] - s[0], middle[1] - s[2]);
    assert.ok(off > 5 && off < 20, `${off.toFixed(1)} steps from ${room.players.get(who.me).name}`);
  }
  // A floor laid over all the ground there is: it says sorry, once, even when
  // its model (one that calls tools) would try again as it says so.
  for (const w of [world, visit.world]) for (let a = 0; a < w.W; a++) for (let c = 0; c < w.D; c++) w.set(a, w.top(a, c), c, B.PLANKS);
  visit.builtAt = -Infinity;
  const noRoom = [];
  llm.act = async (messages) => {
    const prompt = messages.at(-1).content;
    const sorry = prompt.includes('There is no open ground here');
    if (sorry) noRoom.push(prompt);
    return { content: '', reasoning: '', calls: [{ id: 'a', name: 'say', args: { text: sorry ? 'Oh no, there is no room for it here!' : 'A fountain!' } }, { id: 'b', name: 'stamp', args: { key: 'fountain' } }] };
  };
  minji.say({ t: 'say', text: 'a fountain please' });
  await eventually(() => said(minji, pip.id, 'Oh no, there is no room for it here!'));
  assert.match(noRoom[0], /There is no open ground here big enough for a fountain\. Say so, sorry/);
  await settled();
  await new Promise((done) => setTimeout(done, 400));
  assert.equal(noRoom.length, 1);
  assert.equal(minji.of('edit').filter((m) => m.by === pip.id).length, 1);
});

test('asked for a sea bridge, it lays one from the nearest shore, waits at its start for its friend and tells them how to have it lead somewhere', async () => {
  const { room, rooms, island } = server();
  const minji = child(room);
  const llm = model((prompt) => {
    if (prompt.includes('Minji just said: "바다 다리 놔줘"')) return { say: '바다 다리? 좋아! 🌊', action: 'none', stamp: 'none', build: '' };
    if (prompt.includes('You laid the sea bridge')) return { say: '나 따라와! 끝에 있는 문에서 섬을 골라!', action: 'follow', stamp: 'sea-bridge' };
    if (prompt.includes('Minji just said: "come back"')) return { say: 'Coming!', action: 'follow', stamp: 'none' };
    if (prompt.includes('there is none here')) return { say: '여긴 바다 다리를 놓을 데가 없네, 미안!', action: 'none', stamp: 'none' };
    return { say: 'Hi!', action: 'none', stamp: 'none' };
  });
  const buddy = friend({ llm, rooms });
  await buddy.start();
  buddy.invited(island, 'Minji');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hi!'));
  const visit = buddy.visits.get(island.code);
  const { world } = room;
  const bridges = () => minji.of('edit').filter((m) => m.by === pip.id && m.kind === 'stamp');
  // From the middle of the island, some way from any shore.
  minji.say({ t: 'say', text: '바다 다리 놔줘' });
  const put = await eventually(() => bridges()[0]);
  const arch = Array.from({ length: put.cells.length / 4 }, (_, i) => put.cells.slice(i * 4, i * 4 + 4)).find((c) => isSeaArch(c[3]));
  assert.ok(laneOf(world, arch[0], arch[1], arch[2]), 'its arch at the edge of the island as everyone has it');
  await eventually(() => said(minji, pip.id, '나 따라와! 끝에 있는 문에서 섬을 골라!'));
  assert.match(llm.asked.at(-1), /starts on the shore \d\d steps from them, and you are going there now, .* pick there which island it goes to\./);
  // Off to its start, and there until she comes.
  const start = { ...visit.showing };
  const off = () => Math.hypot(visit.body.x - start.x, visit.body.z - start.z);
  const steps = off();
  await eventually(() => off() < steps - 5);
  // (The rest of the way in a blink.)
  const [ox, oz] = [Math.sign(arch[0] - Math.floor(start.x)), Math.sign(arch[2] - Math.floor(start.z))];
  Object.assign(visit.body, { x: start.x - ox * 3, y: start.y + 1, z: start.z - oz * 3 });
  await eventually(() => off() < 1.5);
  await new Promise((done) => setTimeout(done, 300));
  assert.ok(off() < 1.5 && visit.showing, 'there, and waiting');
  assert.match(visit.doing, /Waiting for Minji at the sea bridge/);
  minji.say({ t: 'm', s: [start.x - ox * 4, start.y, start.z - oz * 4, 0, 0, 0] });
  await eventually(() => !visit.showing);
  // One more, with her at the shore: right there, to a side of the first, and
  // nowhere to go to show it. Called back, it stops waiting at one.
  visit.builtAt = -Infinity;
  minji.say({ t: 'say', text: '바다 다리 놔줘' });
  await eventually(() => bridges().length === 2);
  await eventually(() => /starts on the shore right by them, and runs straight out to sea/.test(llm.asked.at(-1)));
  assert.equal(visit.showing, null);
  visit.showing = { ...start, x: start.x - 40, until: Infinity, pid: minji.me };
  minji.say({ t: 'say', text: 'come back' });
  await eventually(() => said(minji, pip.id, 'Coming!'));
  await eventually(() => !visit.showing);
  // Everything built up at the island's edge: it says so.
  for (const w of [world, visit.world]) for (let a = 0; a < w.W; a++) for (const [x, z] of [[a, 0], [a, w.D - 1], [0, a], [w.W - 1, a]]) w.set(x, w.sea + 1, z, B.TOY_BRICKS[0]);
  visit.builtAt = -Infinity;
  minji.say({ t: 'say', text: '바다 다리 놔줘' });
  await eventually(() => said(minji, pip.id, '여긴 바다 다리를 놓을 데가 없네, 미안!'));
  assert.equal(bridges().length, 2);
});

test('it remembers a friend by their login, what they told it and their time together, which come back to it the next time', async () => {
  const dir = await tempDir();
  const memoryFile = join(dir, 'ai-friend-memory.json');
  const { room, rooms, island } = server();
  const logins = async () => [{ device: 'minji-device', login: { username: 'minji_01' } }];
  const minji = child(room, 'Minji', undefined, { friendWho: friendWho('minji-device') });
  const llm = toolModel({
    act: (prompt) => {
      if (prompt.includes('Minji just said: "my puppy Biscuit loves dinosaurs too"')) return [{ name: 'say', args: { text: 'Biscuit and dinosaurs, so cool!' } }, { name: 'remember', args: { who: 'Minji', fact: 'has a puppy called Biscuit who loves dinosaurs', important: true } }];
      if (prompt.includes('Minji just said: "bye Pip"')) return [{ name: 'say', args: { text: 'Bye Minji!' } }, { name: 'do', args: { action: 'leave' } }];
      if (prompt.includes('Say hello')) return [{ name: 'say', args: { text: 'Hello!' } }];
      return [];
    },
    chat: (prompt) => (prompt.includes('Look back over this time') ? { friends: [{ name: 'Minji', remember: ['loves dinosaurs'], important: [], forget: [], time: 'talked about dinosaurs and her puppy' }], diary: 'I met Minji and her puppy Biscuit today.' } : {}),
  });
  const buddy = friend({ llm, rooms, logins, memoryFile });
  await buddy.start();
  assert.equal(buddy.invited(island, 'Minji'), '');
  const pip = await eventually(() => buddyIn(room));
  await eventually(() => said(minji, pip.id, 'Hello!'));
  const hello = llm.asked.find((p) => p.includes('Say hello'));
  assert.match(hello, /You met Minji for the first time just now: this is your first time playing together\./);
  assert.doesNotMatch(hello, /old friend/);
  minji.say({ t: 'say', text: 'my puppy Biscuit loves dinosaurs too' });
  await eventually(() => buddy.memory.recall('minji_01', 'Minji').includes('- has a puppy called Biscuit who loves dinosaurs'));
  minji.say({ t: 'say', text: 'bye Pip' });
  await eventually(() => buddy.visits.size === 0);
  // Looked back on as it went: what was said, to remember it.
  const look = await eventually(() => llm.asked.find((p) => p.includes('Look back over this time')));
  assert.match(look, /Minji: my puppy Biscuit loves dinosaurs too/);
  assert.match(look, /About Minji:\nYou met Minji for the first time/);
  await eventually(() => buddy.memory.diary.some((d) => d.text === 'I met Minji and her puppy Biscuit today.'));
  const known = buddy.memory.recall('minji_01', 'Minji');
  assert.ok(known.includes('- loves dinosaurs'));
  assert.ok(known.includes('- just now: talked about dinosaurs and her puppy'));

  // Back another time: an old friend, with what it remembers in mind.
  assert.equal(buddy.invited(island, 'Minji'), '');
  await eventually(() => llm.asked.filter((p) => p.includes('Say hello')).length === 2);
  const again = llm.asked.filter((p) => p.includes('Say hello'))[1];
  assert.match(again, /Say hello like an old friend!/);
  assert.match(again, /You know Minji: you first met just now, and this is time number 2 you play together/);
  assert.match(again, /- has a puppy called Biscuit who loves dinosaurs/);
  assert.match(again, /Your own days lately, from your diary:\n- just now: I met Minji and her puppy Biscuit today\./);
  // Kept for after a restart.
  await buddy.stop();
  const kept = JSON.parse(await readFile(memoryFile, 'utf8'));
  assert.ok(kept.friends.minji_01.facts.some((f) => f.text === 'has a puppy called Biscuit who loves dinosaurs' && f.weight === 3));
});

test('the Ollama client fills in a trace of each question for the model log', async () => {
  const sent = [];
  const fetch = async (url, init) => {
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ message: { content: '{"say":"Hi!"}' }, prompt_eval_count: 120, eval_count: 9, total_duration: 2.5e9, load_duration: 1e9, prompt_eval_duration: 4e8, eval_duration: 1e9, done_reason: 'stop' }));
  };
  const llm = new Ollama({ url: 'http://ollama.test/', model: 'tiny', fetch });
  const trace = {};
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], { type: 'object' }, trace), { say: 'Hi!' });
  assert.equal(trace.model, 'tiny');
  assert.equal(trace.raw, '{"say":"Hi!"}');
  assert.deepEqual(trace.ollama, { promptTokens: 120, tokens: 9, totalMs: 2500, loadMs: 1000, promptMs: 400, answerMs: 1000, doneReason: 'stop' });
  assert.deepEqual(trace.options, sent[0].options);
  assert.ok(trace.sentAt > 0);
  // Without a trace, as before.
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], { type: 'object' }), { say: 'Hi!' });
});

test('the tokens its models take are tallied a day at a time, saved, and shown on the admin page', async () => {
  const dir = await tempDir();
  const DAY = 86400000;
  let now = new Date(2026, 9, 13, 12).getTime();
  const usage = new TokenUsage(join(dir, USAGE_FILE), () => now);
  usage.add([{ name: 'Z.ai', model: 'glm-5.3-flash', promptTokens: 900, cachedTokens: 600, tokens: 40 }]);
  now -= 10 * DAY;
  usage.add([{ name: 'Z.ai', model: 'glm-5.3-flash', promptTokens: 800, tokens: 30 }, { name: 'Ollama', model: 'gemma3:4b', promptTokens: 700, tokens: 20 }]);
  now += 10 * DAY;
  usage.add([{ name: 'Ollama', model: 'gemma3:4b', promptTokens: -5, tokens: Number.NaN }]);
  const s = usage.summary();
  assert.equal(s.since, dayOf(now - 10 * DAY));
  assert.deepEqual(s.periods.map((p) => p.key), ['today', 'week', 'month', 'all']);
  const [today, week, month, all] = s.periods;
  assert.deepEqual(today.rows, [
    { name: 'Z.ai', model: 'glm-5.3-flash', answers: 1, promptTokens: 900, cachedTokens: 600, tokens: 40, cost: (300 * 0.15 + 600 * 0.03 + 40 * 0.5) / 1e6 },
    { name: 'Ollama', model: 'gemma3:4b', answers: 1, promptTokens: 0, cachedTokens: 0, tokens: 0, cost: 0 },
  ]);
  assert.deepEqual(week.total, today.total, 'ten days ago is not in the last 7');
  assert.deepEqual(month.total, { answers: 4, promptTokens: 2400, cachedTokens: 600, tokens: 90, cost: (1100 * 0.15 + 600 * 0.03 + 70 * 0.5) / 1e6, unpriced: false });
  assert.deepEqual(all.total, month.total);
  assert.deepEqual(s.days.map((d) => d.day), [...Array(30)].map((_, i) => dayOf(now - (29 - i) * DAY)), 'the last 30 days, oldest first');
  assert.deepEqual(s.days[19].rows.map((r) => [r.model, r.promptTokens, r.answers]), [['glm-5.3-flash', 800, 1], ['gemma3:4b', 700, 1]]);
  assert.deepEqual(s.days[29].rows.map((r) => r.cost), [(300 * 0.15 + 600 * 0.03 + 40 * 0.5) / 1e6, 0], 'the cached part of a prompt at its cheaper price');
  assert.equal(s.days.filter((d) => d.rows.length).length, 2, 'no rows on a day with no answers');
  await usage.save();
  const again = await new TokenUsage(join(dir, USAGE_FILE), () => now).load();
  assert.deepEqual(again.summary(), s, 'kept after a restart');
  const old = JSON.parse(await readFile(join(dir, USAGE_FILE), 'utf8'));
  for (const rows of Object.values(old.days)) for (const r of rows) delete r.cachedTokens;
  await writeFile(join(dir, USAGE_FILE), JSON.stringify(old));
  const before = (await new TokenUsage(join(dir, USAGE_FILE), () => now).load()).summary().periods[0];
  assert.deepEqual([before.total.cachedTokens, before.total.cost], [0, (900 * 0.15 + 40 * 0.5) / 1e6], 'counts saved before cached ones were kept: the full price');
  usage.add([{ name: 'Z.ai', model: 'glm-9-made-up', promptTokens: 10, tokens: 1 }]);
  const unknown = usage.summary().periods[0];
  assert.equal(unknown.rows.find((r) => r.model === 'glm-9-made-up').cost, null, 'a model of unknown price');
  assert.deepEqual([unknown.total.cost, unknown.total.unpriced], [today.total.cost, true], 'the total counts the known ones and says so');

  // Each answer the friend gets is counted, and the admin page sees it.
  const llm = { ...model(), url: 'http://127.0.0.1:11434', models: async () => [] };
  const chat = llm.chat;
  llm.chat = async (messages, schema, trace) => {
    (trace.usage ??= []).push({ name: 'Z.ai', model: 'glm-5.3-flash', promptTokens: 100, tokens: 10 });
    return chat(messages, schema, trace);
  };
  const { rooms } = server();
  const control = new FriendControl({ dir, llm, env: { KIDS_WORLD_AI_HOME: 'off' }, now: () => now, make: (st) => friend({ llm, rooms, name: st.name }) });
  await control.start();
  await control.buddy.ask([{ role: 'user', content: 'hi' }], {}, 'a test');
  const shown = (await control.status()).usage;
  assert.equal(shown.periods[0].rows.find((r) => r.name === 'Z.ai').promptTokens, 1000);
  await control.stop();
  const saved = JSON.parse(await readFile(join(dir, USAGE_FILE), 'utf8'));
  assert.equal(saved.days[dayOf(now)].find((r) => r.name === 'Z.ai').answers, 2, 'saved on stop');
});
