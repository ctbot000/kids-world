// 🤖 The automatic mode of Adventure Isle (public/js/auto): the way it finds
// over an island's blocks, how it gets along a story of the Storybook, how it
// fights, and how it plays a song.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BookDriver } from '../public/js/auto/book.js';
import { Foot } from '../public/js/auto/foot.js';
import { GigDriver } from '../public/js/auto/gig.js';
import { Paths } from '../public/js/auto/path.js';
import { Pilot } from '../public/js/auto/pilot.js';
import * as B from '../public/js/shared/blocks.js';
import { foeAt, foeBox, FOES, stompable } from '../public/js/shared/book/foes.js';
import { HERO, makeHero, MOVE, overlaps, stepHero } from '../public/js/shared/book/hero.js';
import { bookLevel } from '../public/js/shared/book/stories/index.js';
import { CHAPTERS, stagesOf } from '../public/js/shared/isle-story.js';
import { addProgress, keptProfile, mergeProfiles } from '../public/js/shared/keeper.js';
import { AUTO_TOKEN } from '../public/js/shared/shop.js';
import { World } from '../public/js/shared/world.js';
import { Profile } from '../public/js/profile.js';
import { waysOf } from '../public/js/auto/nod.js';
import { NOD_KEYS, nodWorld } from '../public/js/shared/nod/worlds/index.js';

// Flat ground, its top at y 5 (you stand at 6).
function ground(W = 40, D = 24) {
  const w = new World({ W, H: 20, D, sea: 2, theme: 'sunny', spawn: { x: 5.5, y: 6, z: 5.5 } });
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) for (let y = 0; y <= 5; y++) w.set(x, y, z, y === 5 ? B.GRASS : B.DIRT);
  return w;
}

const wall = (w, x, z0, z1, high = 3) => {
  for (let z = z0; z <= z1; z++) for (let y = 6; y < 6 + high; y++) w.set(x, y, z, B.STONE);
};

test('the way goes round a wall, and up steps, but not through or over what is too high', () => {
  const w = ground();
  wall(w, 15, 0, 18);
  const paths = new Paths(w);
  const goal = { x: 25.5, y: 6, z: 5.5, near: 0.8, tall: 1.5 };
  const way = paths.route({ x: 5.5, y: 6, z: 5.5 }, [goal], { now: 0 });
  assert.ok(way.goal === 0 && way.cells.length, 'found');
  assert.ok(way.cells.some((c) => c.x > 14 && c.x < 17 && c.z > 18), 'round the end of the wall');
  assert.ok(way.cells.every((c) => w.get(Math.floor(c.x), c.y, Math.floor(c.z)) === B.AIR), 'through nothing');
  // Shut right across: no way there.
  wall(w, 15, 19, 23);
  assert.equal(new Paths(w).route({ x: 5.5, y: 6, z: 5.5 }, [goal], { now: 0 }).goal, -1, 'none through a wall');
  // With a step beside a lower one: over it.
  for (let y = 7; y < 9; y++) w.set(15, y, 10, B.AIR);
  assert.equal(new Paths(w).route({ x: 5.5, y: 6, z: 5.5 }, [goal], { now: 0 }).goal, 0, 'over one step up');
});

// A game as far as the feet and arms of it need one.
function onFoot(world, at) {
  const g = { pid: 1, world, me: { body: { ...at, onGround: true, inWater: false, inLava: false }, yaw: 0 }, monsters: new Map(), profile: { data: { gear: {} }, settings: { autoJump: true } }, hp: 100, maxHp: 100, dizzy: false, swings: 0, attackReady: () => true, attackWait: () => 0, attack: () => g.swings++, swapAimed() {} };
  return g;
}

const monster = (kind, x, z, state = 'chase', yaw = 0) => ({ kind, hearts: 2, snaps: [{ t: 0, x, y: 6, z, state, yaw }], model: { group: { visible: true, position: { x, y: 6, z } } } });

test('it walks to where it is going, and bops a monster in reach', () => {
  const g = onFoot(ground(), { x: 5.5, y: 6, z: 5.5 });
  const foot = new Foot(g);
  const b = g.me.body;
  let went = 'going';
  for (let n = 0; n < 600 && went === 'going'; n++) {
    foot.reset();
    went = foot.go({ x: 20.5, y: 6, z: 15.5, near: 0.8, tall: 1.5 }, n * 33);
    foot.finish(n * 33, 0.033);
    b.x += foot.wish.x * 7 * 0.033;
    b.z += foot.wish.z * 7 * 0.033;
  }
  assert.equal(went, 'there');
  g.monsters.set(7, monster('blob', b.x + 1, b.z));
  const foe = foot.nearest(30000);
  assert.equal(foe?.[0], 7);
  foot.reset();
  foot.fight(foe[0], foe[1], 30000);
  assert.equal(g.swings, 1);
});

test('it steps out of the strip a monster is about to pounce along', () => {
  const g = onFoot(ground(), { x: 10.5, y: 6, z: 10.5 });
  // Crouching two steps off, facing this way (yaw 0: along +z).
  g.monsters.set(7, monster('blob', 10.5, 8.3, 'crouch', 0));
  const foot = new Foot(g);
  foot.reset();
  foot.finish(1000, 0.033);
  assert.ok(Math.abs(foot.wish.x) > 0.5, `to the side (${foot.wish.x}, ${foot.wish.z})`);
  g.monsters.get(7).snaps[0].yaw = Math.PI;
  foot.reset();
  foot.finish(1033, 0.033);
  assert.deepEqual([foot.wish.x, foot.wish.z], [0, 0], 'one looking the other way is no worry');
});

// A story run through as book-game.js runs it, as far as its boss's page:
// how long it took (s), or null, and how often it fell.
function read(key, secs = 130) {
  let now = 1000;
  const real = performance.now;
  performance.now = () => now;
  try {
    const level = bookLevel(key);
    const h = makeHero(level.start.x, level.start.y + 0.01);
    const gone = new Map();
    const book = { level, h, fast: 1, gone, broken: new Set(), got: new Set(), mimics: new Map(), boss: null, bossState: 'idle', safeUntil: 0, clock: () => now, about: (id) => !gone.has(id) };
    const driver = new BookDriver({ book, adventure: { won: false }, dizzy: false, attack() {} });
    driver.way.think = () => true;
    for (const step of driver.way.work) void step;
    let back = level.start;
    let falls = 0;
    const dt = 1 / 60;
    for (let n = 0; n < secs * 60; n++) {
      now += dt * 1000;
      const k = driver.step(now, dt);
      const before = { y: h.y, vy: h.vy };
      const ev = stepHero(level, h, { x: k.move?.x ?? 0, jump: k.jump, down: k.down, fast: k.run }, dt, now, { gone: book.broken, movers: level.movers });
      for (const m of level.marks) if (h.x >= m.x && m.x > back.x) back = m;
      if (ev.fell) {
        falls++;
        Object.assign(h, { x: back.x + 1.2, y: back.y + 0.01, vx: 0, vy: 0, ground: false, on: -1 });
      }
      for (const f of level.foes) {
        const pose = foeAt(f, now / 1000);
        const box = foeBox(f, pose);
        if (gone.has(f.id) || !FOES[f.kind].stomp || !box || !overlaps({ x: h.x, y: h.y, w: HERO.w, h: HERO.h }, box, 0.08)) continue;
        if (before.vy < 0 && before.y >= box.y + box.h - 0.4 && stompable(f, pose)) {
          Object.assign(h, { vy: h.held ? MOVE.stompHeld : MOVE.stomp, ground: false, cut: true });
          gone.set(f.id, now);
        }
      }
      if (level.inArena(h.x, h.y)) return { secs: n / 60, falls };
    }
    return { secs: null, falls, x: h.x };
  } finally {
    performance.now = real;
  }
}

for (const key of ['meadow', 'starry']) {
  test(`it gets along the story ${key} to its boss’s page`, () => {
    const r = read(key);
    assert.ok(r.secs !== null, `got as far as ${r.x}, falling ${r.falls} times`);
    assert.ok(r.falls < 8, `fell ${r.falls} times`);
  });
}

test('it plays a song: nearly every note, near enough on time, holding the long ones', () => {
  const notes = Array.from({ length: 60 }, (_, i) => ({ lane: i % 4, hold: i % 10 === 9 ? 400 : 0 }));
  const items = notes.flatMap((n, i) => [{ note: i, tail: false, t: 1000 + i * 250 }, ...(n.hold ? [{ note: i, tail: true, t: 1000 + i * 250 + n.hold }] : [])]).sort((a, b) => a.t - b.t);
  const pressed = [];
  const released = [];
  let goes = 0;
  const gig = { state: 'wait', play: null, held: [0, 0, 0, 0], go: () => goes++, songT: (at) => at - 10000, press: (lane, at) => pressed.push({ lane, t: at - 10000 }), release: (lane, at) => released.push({ lane, t: at - 10000 }) };
  const driver = new GigDriver({ gig });
  for (let now = 1; now < 4000; now += 16) driver.step(now);
  assert.equal(goes, 1, 'calls the song');
  Object.assign(gig, { state: 'play', play: { ended: false, chart: { items, notes } } });
  for (let now = 10000; now < 28000; now += 16) driver.step(now);
  const near = notes.filter((n, i) => pressed.some((p) => p.lane === n.lane && Math.abs(p.t - (1000 + i * 250)) < 75));
  assert.ok(near.length >= 50, `${near.length} of 60 played`);
  assert.equal(released.length, pressed.length, 'every key let go of');
  const held = notes.flatMap((n, i) => (n.hold ? [{ lane: n.lane, from: 1000 + i * 250, to: 1000 + i * 250 + n.hold }] : []));
  assert.ok(held.filter((o) => released.some((r) => r.lane === o.lane && Math.abs(r.t - o.to) < 60)).length >= held.length - 2, 'long ones held to their end');
});

test('your own hands come first, and only on the isle does it play', () => {
  const real = performance.now;
  let now = 50000;
  performance.now = () => now;
  try {
    const g = { shared: true, code: 'AAAA', adventure: { duel: null, journey: 1, stage: 1, story: { key: 'shore' } }, hp: 100, maxHp: 100, dizzy: false, profile: { data: { potions: 1, beaten: ['shore'], autos: 1, autoAt: '' }, useAuto: () => true }, drank: 0, drink: () => g.drank++ };
    const input = { jump: false, run: false, down: false, bop: false, keys: new Set(), way: { x: 0, y: 0 }, readMove: () => input.way };
    const pilot = new Pilot({ ui: { game: g, modalOpen: false }, input, renderer: { view: { yaw: 0 }, camDist: 8 } });
    pilot.pick = () => ({ fits: () => true, step: () => ({ x: 0, z: -1, jump: true, run: true }) });
    assert.equal(pilot.drive(g, input, 0.016), input, 'off: the keys as they are');
    assert.equal(pilot.toggle(), true);
    const keys = pilot.drive(g, input, 0.016);
    assert.deepEqual([Math.round(keys.readMove().x), Math.round(keys.readMove().y), keys.jump, keys.run], [0, 1, true, true], 'on: walking');
    input.way = { x: 1, y: 0 };
    assert.equal(pilot.drive(g, input, 0.016), input, 'hands on: theirs');
    input.way = { x: 0, y: 0 };
    now += 500;
    assert.equal(pilot.drive(g, input, 0.016), input, 'and for a moment after');
    now += 1500;
    assert.notEqual(pilot.drive(g, input, 0.016), input, 'then it goes on');
    assert.equal(g.drank, 0);
    g.hp = 10;
    pilot.drive(g, input, 0.016);
    assert.equal(g.drank, 1, 'a potion when it is low');
    pilot.toggle();
    assert.equal(pilot.drive(g, input, 0.016), input);
    g.shared = false;
    assert.equal(pilot.toggle(), false, 'nowhere but on the isle');
  } finally {
    performance.now = real;
  }
});

test('it plays only a stage you have beaten, for one token each, and stops at one you have not', () => {
  const g = (stage) => ({ shared: true, code: `ISLE${stage}`, adventure: { duel: null, journey: 1, stage, story: { key: CHAPTERS[stage - 1].key } }, hp: 100, maxHp: 100, profile: p });
  const p = new Profile('auto-test');
  const input = { jump: false, run: false, down: false, bop: false, keys: new Set(), readMove: () => ({ x: 0, y: 0 }) };
  const ui = { game: g(1), modalOpen: false };
  const pilot = new Pilot({ ui, input, renderer: { view: { yaw: 0 }, camDist: 8 } });
  pilot.pick = () => ({ fits: () => false, step: () => ({ jump: true }) });
  const said = [];
  pilot.refused = (why) => said.push(why);
  pilot.changed = (on, why) => said.push(on ? 'on' : why || 'off');
  const plays = () => pilot.drive(ui.game, input, 0.016) !== input;
  // Never beaten; then beaten, and no token; then one of each.
  assert.deepEqual([pilot.toggle(), pilot.on], [true, false]);
  p.beat('shore');
  pilot.toggle();
  assert.equal(p.buyAutos(), false, 'no coins, no token');
  p.earn(AUTO_TOKEN.price * 2);
  assert.equal(p.buyAutos(2), true);
  assert.deepEqual([p.data.autos, p.data.coins], [2, 0]);
  pilot.toggle();
  assert.deepEqual(said, ['new', 'token', 'on']);
  assert.ok(plays() && plays());
  assert.equal(p.data.autos, 1, 'one for the stage');
  // Off and on again, and the same stage come back to: paid already.
  pilot.toggle();
  pilot.toggle();
  assert.ok(plays());
  assert.equal(p.data.autos, 1);
  // The next one, beaten too; and the one after it, which is not.
  p.beat(CHAPTERS[1].key);
  ui.game = g(2);
  assert.ok(plays());
  assert.equal(p.data.autos, 0);
  ui.game = g(3);
  assert.equal(plays(), false);
  assert.deepEqual([pilot.on, said.at(-1)], [false, 'new']);
  // Beaten, and the tokens all gone.
  p.beat(CHAPTERS[2].key);
  pilot.toggle();
  assert.deepEqual([pilot.on, said.at(-1)], [false, 'token']);
});

test('tokens and the stages beaten are kept at the keeper, and an episode told before they were counts as beaten', () => {
  const first = CHAPTERS.slice(0, stagesOf(1)).map((c) => c.key);
  assert.deepEqual(keptProfile({ stats: { toldstar: 1 } }).beaten, first);
  assert.deepEqual(keptProfile({ stats: { toldstar: 1 }, beaten: ['shore', 'rubbish'] }).beaten, ['shore']);
  assert.deepEqual([keptProfile({}).beaten, keptProfile({ autos: -2 }).autos], [[], 0]);
  const here = { name: 'Keen Owl', autos: 5, beaten: [first[1]], changedAt: 1 };
  const there = { name: 'Keen Owl', autos: 2, beaten: [first[0]], changedAt: 2 };
  for (const both of [mergeProfiles(here, there), mergeProfiles(there, here)]) assert.deepEqual([both.autos, both.beaten], [2, first.slice(0, 2)]);
  const added = addProgress(here, there);
  assert.deepEqual([added.autos, added.beaten], [7, first.slice(0, 2)]);
});

test('there is a way on from every world of a dream of the Land of Nod to each of its nightmares', () => {
  for (const key of NOD_KEYS) {
    const world = nodWorld(key);
    const ways = waysOf(world);
    // (Not from the boss's own: nobody is there before the nightmares are over.)
    for (const { key: start } of world.space.bodies.filter((b) => b.key !== world.boss.body)) {
      const reached = new Set([start]);
      for (const at of reached) for (const w of ways) if (w.from === at) reached.add(w.to);
      if (!ways.some((w) => w.to === start) && start !== world.start.body && start !== world.start.body?.key) continue;
      for (const n of world.nightmares) assert.ok(reached.has(n.body), `${key}: from ${start} to ${n.body}`);
    }
  }
  // (Off the beanstalk, there is only walking.)
  const garden = waysOf(nodWorld('garden'));
  assert.ok(garden.some((w) => !w.spring && w.from === 'stalk' && w.to === 'pot'));
});
