// Flyers on every episode of Adventure Isle with an island to fly over (how
// each kind goes is in flyers.test.js): real ones (monsters.js
// REAL_SKY_KINDS) over the camps of the islands drawn as the real thing, the
// Wild Isle and the Lost Kingdom (adventure.js REAL_SKY); the Storm Gang's
// over Toon Isle's battles and with its gangs (isle-battles.js stepSky,
// gangSky); and one keeping watch over each of Jinx's challenges on the
// Golden Bells (adventure.js QUEST_SKY). The Land of Nod and the Storybook
// have flyers of their own, beaten their own way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLYER_BACK_MS, QUEST_SKY, realSkyGuards, skyGuards } from '../public/js/shared/adventure.js';
import { SKY } from '../public/js/shared/isle-battles.js';
import { firstStage } from '../public/js/shared/isle-story.js';
import { highUp, REAL_SKY_KINDS, SKY_KINDS } from '../public/js/shared/monsters.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  return c;
}

// (Someone holding every episode's ticket, with a Star Cannon.)
function join(room, name = 'Brave Fox') {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat', weapon: 'starcannon' }, tickets: [2, 3, 4, 5, 6, 7, 8] });
  c.pid = c.last('welcome').you;
  // Nothing bumps their HP down: a flyer's work is not what is tested here.
  const p = room.players.get(c.pid);
  Object.defineProperty(p, 'hp', { get: () => p.maxHp ?? 100, set: () => {}, configurable: true });
  return c;
}

const isleRoom = (stage, time, seed = 9) => new Room({ code: '818181', adventure: true, shared: true, stage, seed, now: () => time.t });

// Someone standing at (x, z) (on the ground there, or at y) for ms, the
// island going on round them.
function stay(room, time, c, [x, z, y = null], ms = 300) {
  const at = [x, y ?? room.world.top(Math.floor(x), Math.floor(z)) + 1, z];
  for (let t = 0; t < ms; t += 100) {
    time.t += 100;
    room.receive(c, { t: 'm', s: [...at, 0, 0, 0] });
    room.tick();
  }
}

const flyersOf = (room, id) => room.monsters.list.filter((m) => m.camp === id && m.flyer);

// Shot at until popped (and once down, as a Balloon Blob with no balloons
// left comes, bopped). Returns whether it was.
function popFlyer(room, time, c, m) {
  for (let n = 1; n <= 80 && room.monsters.get(m.id); n++) {
    const b = m.body;
    if (highUp(m.kind, m.hearts)) {
      room.receive(c, { t: 'm', s: [b.x - 3, room.world.top(Math.floor(b.x - 3), Math.floor(b.z)) + 1, b.z, 0, 0, 0] });
      room.receive(c, { t: 'swing', n });
      room.receive(c, { t: 'shot', id: m.id, n, x: b.x, y: b.y + 0.3, z: b.z });
    } else {
      room.receive(c, { t: 'm', s: [b.x - 1, b.y, b.z, 0, 0, 0] });
      room.receive(c, { t: 'bop', id: m.id });
    }
    time.t += 300;
    room.tick();
  }
  return !room.monsters.get(m.id);
}

test('the Wild Isle and the Lost Kingdom: a real flyer over each camp, of more kinds the harder the stage, out as someone comes', () => {
  for (const stage of [firstStage(3), firstStage(3) + 4, firstStage(8), firstStage(8) + 4]) {
    const time = { t: 1_000_000 };
    const room = isleRoom(stage, time);
    const adv = room.adventure;
    assert.ok(adv.story.episode.real, `${stage}: drawn as the real thing`);
    const kinds = realSkyGuards(adv.level);
    assert.ok(kinds.length > 0, `${stage}: level ${adv.level}`);
    const camps = adv.camps.filter((c) => c.kind === 'camp');
    for (const c of camps) assert.ok(kinds.includes(adv.flyerOf(c)), `${stage}: ${adv.flyerOf(c)}`);
    assert.equal(adv.flyerOf(adv.castle), null, 'none over the lair');
    if (kinds.length > 1 && camps.length > 1) assert.ok(new Set(camps.map((c) => adv.flyerOf(c))).size > 1, `${stage}: by turns`);
    // Someone comes: out it comes with the camp's own, up out of reach.
    const a = join(room);
    const [c] = camps;
    stay(room, time, a, [c.x + c.r + 3, c.z], 1500);
    const [f] = flyersOf(room, c.id);
    assert.ok(f, `${stage}: a flyer out`);
    assert.equal(f.kind, adv.flyerOf(c));
    assert.ok(REAL_SKY_KINDS.includes(f.kind));
    assert.ok(f.body.y > c.y + 3, `${stage}: up high`);
  }
  assert.deepEqual(realSkyGuards(isleRoom(firstStage(8) + 4, { t: 0 }).adventure.level), REAL_SKY_KINDS, 'every kind by the end');
});

test('Toon Isle: a flyer of the Storm Gang’s over a battle under way, counting for nothing, back a while after it is popped, and off with the battle won', () => {
  const time = { t: 1_000_000 };
  const room = isleRoom(firstStage(5), time);
  const adv = room.adventure;
  const a = join(room);
  const b = adv.battles.list.find((o) => o.kind === 'ambush');
  // None before it is sprung.
  assert.equal(b.flyer ?? 0, 0);
  stay(room, time, a, [b.prize[0] + 0.5, b.prize[2] + 0.5, b.prize[1]], 2500);
  assert.equal(b.state, 'on');
  const f = room.monsters.get(b.flyer);
  assert.ok(f?.flyer, 'a flyer over it');
  assert.equal(f.camp, b.camp.id);
  assert.ok(SKY_KINDS.includes(f.kind) && !REAL_SKY_KINDS.includes(f.kind), f.kind);
  // Its first wave is all on the ground: the flyer is not one of it.
  const wave = room.monsters.list.filter((m) => m.camp === b.camp.id && !m.flyer).length;
  assert.ok(wave > 0);
  // Shot down: back SKY.back later, while the battle goes on.
  assert.ok(popFlyer(room, time, a, f), 'popped');
  stay(room, time, a, [b.prize[0] + 0.5, b.prize[2] + 0.5, b.prize[1]], 2000);
  assert.equal(flyersOf(room, b.camp.id).length, 0, 'not at once');
  stay(room, time, a, [b.prize[0] + 0.5, b.prize[2] + 0.5, b.prize[1]], SKY.back);
  assert.equal(flyersOf(room, b.camp.id).length, 1, 'back');
  assert.equal(b.done, false, 'popping it won nothing');
  // Won: off it goes with the rest of the Storm Gang there, for good.
  adv.battles.win(b, [], room.monsters, { fx: [], done: [], credit: new Map() });
  stay(room, time, a, [b.prize[0] + 0.5, b.prize[2] + 0.5, b.prize[1]], SKY.back + 1000);
  assert.equal(flyersOf(room, b.camp.id).length, 0);
});

test('Toon Isle: many a gang of the Storm Gang has a flyer with it, out as the gang wakes, and off with it once the rest are popped', () => {
  const time = { t: 1_000_000 };
  const room = isleRoom(firstStage(5) + 2, time);
  const battles = room.adventure.battles;
  const a = join(room);
  stay(room, time, a, [room.world.spawn.x, room.world.spawn.z], 3000);
  assert.ok(battles.gangs.length > 0, 'gangs about');
  // Some with a flyer, by the chapter, some without.
  const tries = Array.from({ length: 400 }, () => battles.gangSky());
  const share = tries.filter((k) => k !== null).length / tries.length;
  assert.ok(share > SKY.gang[0] - 0.1 && share < SKY.gang[1] + 0.1, `${share}`);
  // A gang with one, woken.
  const g = battles.gangs.find((o) => !o.drop) ?? battles.gangs[0];
  g.sky = 0;
  stay(room, time, a, [g.camp.x + 3, g.camp.z], 600);
  assert.equal(g.awake, true, 'woken');
  const [f] = flyersOf(room, g.camp.id);
  assert.ok(f, 'its flyer out with it');
  assert.ok(SKY_KINDS.includes(f.kind) && !REAL_SKY_KINDS.includes(f.kind), f.kind);
  // The rest popped: the gang gone, and its flyer with it.
  for (const m of room.monsters.list.filter((o) => o.camp === g.camp.id && !o.flyer)) {
    battles.popped.add(m.id);
    room.monsters.remove(m.id);
  }
  stay(room, time, a, [g.camp.x + 3, g.camp.z], 300);
  assert.ok(!battles.gangs.includes(g), 'the gang gone');
  assert.equal(room.monsters.get(f.id), null, 'and its flyer');
});

test('the Golden Bells: a flyer keeping watch over each challenge but by the landing, out as someone comes, back a while after it is popped, off once the challenge is beaten', () => {
  const time = { t: 1_000_000 };
  const room = isleRoom(firstStage(4), time);
  const adv = room.adventure;
  const w = room.world;
  const a = join(room);
  stay(room, time, a, [w.spawn.x, w.spawn.z], 1000);
  // A patch of sky over each challenge away from where everyone arrives,
  // none of them out yet.
  assert.ok(adv.skies.length > 0);
  for (const s of adv.skies) {
    assert.ok(Math.hypot(s.x - w.spawn.x, s.z - w.spawn.z) >= QUEST_SKY.landing);
    assert.equal(room.monsters.list.filter((m) => m.camp === s.id).length, 0, 'none out yet');
  }
  for (const q of adv.quests.list) if (Math.hypot(q.x - w.spawn.x, q.z - w.spawn.z) >= QUEST_SKY.landing) assert.ok(adv.skies.some((s) => s.quest === q.id), `${q.kind}: one over it`);
  const climb = adv.quests.list.find((q) => q.kind === 'climb');
  const sky = adv.skies.find((s) => s.quest === climb.id);
  assert.ok(sky, 'one over the climb');
  // Somebody near: out it comes, after them.
  stay(room, time, a, [climb.x + 6, climb.z], 1500);
  const [f] = flyersOf(room, sky.id);
  assert.ok(f, 'out');
  assert.ok(skyGuards(adv.level).includes(f.kind), f.kind);
  assert.equal(f.target, a.pid, 'after them');
  // Popped: back FLYER_BACK_MS later.
  assert.ok(popFlyer(room, time, a, f), 'popped');
  assert.ok(sky.flyerBack > time.t);
  stay(room, time, a, [climb.x + 6, climb.z], 2000);
  assert.equal(flyersOf(room, sky.id).length, 0, 'not at once');
  stay(room, time, a, [climb.x + 6, climb.z], FLYER_BACK_MS);
  assert.equal(flyersOf(room, sky.id).length, 1, 'back');
  // The key reached: the challenge beaten, and its flyer off, for good.
  stay(room, time, a, [climb.at[0] + 0.5, climb.at[2] + 0.5, climb.at[1]]);
  assert.equal(climb.done, true);
  assert.equal(flyersOf(room, sky.id).length, 0, 'off');
  stay(room, time, a, [climb.x + 6, climb.z], FLYER_BACK_MS + 1000);
  assert.equal(flyersOf(room, sky.id).length, 0, 'never back');
});

test('the Golden Bells: none over Jinx’s own challenge till it is open', () => {
  const time = { t: 1_000_000 };
  const room = isleRoom(firstStage(4) + 4, time);
  const adv = room.adventure;
  const a = join(room);
  stay(room, time, a, [room.world.spawn.x, room.world.spawn.z], 300);
  const jinx = adv.quests.list.find((q) => q.kind === 'jinx');
  const sky = adv.skies.find((s) => s.quest === jinx.id);
  assert.ok(sky, 'a patch of sky over it');
  stay(room, time, a, [jinx.x + 6, jinx.z], 2000);
  assert.equal(adv.quests.open(jinx), false);
  assert.equal(flyersOf(room, sky.id).length, 0, 'not yet');
  // Every other one beaten: out it comes.
  for (const q of adv.quests.list) if (q !== jinx) q.done = true;
  stay(room, time, a, [jinx.x + 6, jinx.z], 1000);
  assert.equal(flyersOf(room, sky.id).length, 1, 'out');
});
