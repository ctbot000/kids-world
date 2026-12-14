// Melody Isle, Adventure Isle's ninth episode (shared/gig): its tunes written
// down and read (notes.js), every song arranged for its band (band.js) and
// charted for the lanes at each chapter's tier (chart.js) so that every note
// can be played, presses judged (judge.js), a stage played out on the island
// (gig.js) — songs called, got right or played again, the boss's hearts
// knocked off by notes played back and a player's HP by notes missed — and
// all of it as the room runs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, STYLES } from '../public/js/shared/gig/band.js';
import { chart, LANES, TIERS } from '../public/js/shared/gig/chart.js';
import { BOSS_HEARTS, Gig, GIG_CHEST_SPOTS, GIG_CHESTS_OUT, goalOf, LEAD_MS, REST_MS, WAIT_MS } from '../public/js/shared/gig/gig.js';
import { gigKey, gigTheme, isGigKey } from '../public/js/shared/gig/index.js';
import { gradeOf, MISS, Tally, WINDOWS, WORTH } from '../public/js/shared/gig/judge.js';
import { noteName, parseChord, parseChords, parseTune } from '../public/js/shared/gig/notes.js';
import { CHAPTER_SONGS, SONGS } from '../public/js/shared/gig/songs.js';
import { buildIsle } from '../public/js/shared/isle-maps.js';
import { chapterOf, CHAPTERS, EPISODES, firstStage, stagesOf } from '../public/js/shared/isle-story.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { soulOfEpisode } from '../public/js/shared/souls.js';
import { CHEST_AGAIN_MS, CHEST_OPEN_MS } from '../public/js/shared/treasure.js';
import { normalizeMeta } from '../public/js/shared/world.js';

const FIRST = firstStage(9);
// (Each with n, its place in the episode: the tier its charts are played at.)
const gigs = CHAPTERS.filter((c) => c.episode === 9).map((_, i) => chapterOf(FIRST + i));

// ------------------------------------------------ the story

test('the ninth episode is five concerts, four songs each, the last its boss’s, harder each stage', () => {
  const ep = EPISODES[8];
  assert.ok(ep.gig && ep.n === 9 && ep.villain === 'Lord Humdrum' && ep.token.icon === '🎵' && ep.films.ending === 'ending9');
  assert.equal(stagesOf(9), 5);
  assert.deepEqual(gigs.map((c) => c.key), Object.keys(CHAPTER_SONGS));
  for (const [i, ch] of gigs.entries()) {
    assert.equal(ch.theme, gigTheme(ch.key));
    assert.equal(gigKey(ch.theme), ch.key);
    assert.ok(isGigKey(ch.key) && !isGigKey('meadow') && gigKey('sunny') === null && gigKey('gignope') === null);
    assert.equal(normalizeMeta({ theme: ch.theme }).theme, ch.theme, `${ch.key}: a kind of island pages know`);
    assert.deepEqual(ch.songs.map((s) => s.song), CHAPTER_SONGS[ch.key], `${ch.key}: its songs`);
    for (const s of ch.songs) assert.ok(SONGS[s.song] && s.name && s.icon && s.hint.length > 40, `${ch.key}: ${s.name}`);
    assert.equal(ch.songs.at(-1).boss, true);
    assert.equal(SONGS[ch.songs.at(-1).song].boss, ch.boss, `${ch.key}: the boss’s song is ${ch.boss}’s`);
    assert.ok(ch.intro.length > 200 && ch.won, ch.key);
    assert.ok(!ch.camps && !ch.lair && !ch.quests && !ch.battles && !ch.nightmares && !ch.pages, `${ch.key}: nothing of camps`);
    assert.equal(chapterOf(FIRST + i).key, ch.key);
  }
  // The meter's line further on each stage, and on each journey.
  const goals = gigs.map((ch) => goalOf(ch.n));
  assert.ok(goals.every((g, i) => i === 0 || g > goals[i - 1]), JSON.stringify(goals));
  assert.ok(goalOf(1, 2) > goalOf(1) && goalOf(5, 99) <= 0.85);
});

test('a stage of the ninth episode is a stage and nothing else: a box of air with the band in it', () => {
  for (const [i, ch] of gigs.entries()) {
    const made = buildIsle({ stage: FIRST + i, seed: 5 });
    const w = made.world;
    assert.equal(w.theme, ch.theme);
    let solid = 0;
    for (let x = 0; x < w.W; x++) for (let y = 0; y < w.H; y++) for (let z = 0; z < w.D; z++) if (w.get(x, y, z)) solid++;
    assert.equal(solid, 0, `${ch.key}: not one block`);
    assert.deepEqual(made.camps, []);
  }
});

// ------------------------------------------------ tunes written down

test('a tune is read the way a musician jots one: lengths that stay, nearest octaves, dots, ties, rests and bar lines that must add up', () => {
  const t = parseTune("c4 c g' g | a a g2 |", { from: 60 });
  assert.deepEqual(t.notes.map((n) => [n.at, n.beats, noteName(n.n)]), [[0, 1, 'C4'], [1, 1, 'C4'], [2, 1, 'G4'], [3, 1, 'G4'], [4, 1, 'A4'], [5, 1, 'A4'], [6, 2, 'G4']]);
  assert.deepEqual([t.beats, t.bars], [8, 2]);
  // Up a fourth goes up, a fifth goes down; ' and , move an octave.
  assert.deepEqual(parseTune('c4 f c g |', { from: 60 }).notes.map((n) => n.n), [60, 65, 60, 55]);
  assert.deepEqual(parseTune("c4 c' c, r |", { from: 60 }).notes.map((n) => n.n), [60, 72, 60]);
  // Sharps and flats, dots, rests and ties.
  assert.deepEqual(parseTune('f#4. g8 bb2 |', { from: 64 }).notes.map((n) => [n.n, n.beats]), [[66, 1.5], [67, 0.5], [70, 2]]);
  assert.deepEqual(parseTune('c2 r4 d4~ | d1 |', { from: 60 }).notes.map((n) => [n.at, n.beats, n.n]), [[0, 2, 60], [3, 5, 62]]);
  // A bar with a beat too many or too few is a mistake, said so.
  assert.throws(() => parseTune('c4 d e f g |'));
  assert.throws(() => parseTune('c4 d e |'));
  assert.throws(() => parseTune('c4 x'));
  // Three beats a bar for a waltz.
  assert.equal(parseTune('c4 e g | c2. |', { meter: 3 }).bars, 2);
  // Chords: a root and its notes, one or more to a bar.
  assert.deepEqual(parseChord('Am'), { name: 'Am', root: 9, tones: [0, 3, 7] });
  assert.deepEqual(parseChord('G7').tones, [0, 4, 7, 10]);
  assert.deepEqual(parseChord('F#m').root, 6);
  const c = parseChords('C | F G |');
  assert.deepEqual(c.chords.map((x) => [x.at, x.beats, x.name]), [[0, 4, 'C'], [4, 2, 'F'], [6, 2, 'G']]);
});

test('every song is written right, and arranged for its band: count-in, intro, tune, bass, chords and drums, a minute or so long', () => {
  const used = new Set(Object.values(CHAPTER_SONGS).flat());
  assert.deepEqual([...used].sort(), Object.keys(SONGS).sort(), 'every song is played somewhere, once');
  for (const key of Object.keys(SONGS)) {
    const s = SONGS[key];
    assert.ok(STYLES[s.style], `${key}: a band for its style`);
    const a = arrange(key);
    assert.ok(a.ms >= 50_000 && a.ms <= 95_000, `${key}: ${Math.round(a.ms / 1000)} s`);
    assert.ok(a.tune.length >= 40, `${key}: a tune to play`);
    for (const part of ['lead', 'bass', 'comp', 'drum']) assert.ok(a.events.some((e) => e.part === part), `${key}: its ${part}`);
    // In time: everything within the song, in order, counted in first.
    assert.ok(a.events.every((e) => e.t >= 0 && e.t <= a.ms && e.d >= 0), key);
    assert.ok(a.beats.slice(0, s.meter ?? 4).every((b) => b.count), `${key}: a bar counted in`);
    assert.ok(a.tune[0].t >= a.beats[(s.meter ?? 4) - 1].t, `${key}: the tune after the count-in`);
    // A boss's song: it calls, and everyone answers.
    if (s.boss) {
      assert.ok(a.tune.some((n) => n.call) && a.tune.some((n) => n.answer), `${key}: calls and answers`);
      assert.ok(a.events.some((e) => e.part === 'call'), `${key}: the boss plays its calls`);
    }
  }
});

// ------------------------------------------------ charts

test('every chart can be played: no two notes in a lane too close, as quick as its tier allows and no quicker, long notes held from the second tier', () => {
  for (const ch of gigs) {
    for (const s of ch.songs) {
      const c = chart(s.song, ch.n);
      const tier = TIERS[ch.n];
      const notes = c.notes.filter((n) => !n.ghost);
      assert.ok(notes.length >= 40, `${s.song}: ${notes.length} notes`);
      assert.ok(notes.every((n) => n.lane >= 0 && n.lane < LANES), s.song);
      // Each lane: a note only once the one before it (held to its end) is done.
      for (let lane = 0; lane < LANES; lane++) {
        const own = notes.filter((n) => n.lane === lane);
        for (let i = 1; i < own.length; i++) {
          const end = own[i - 1].t + (own[i - 1].hold ?? 0);
          assert.ok(own[i].t - end >= 100, `${s.song} lane ${lane}: ${own[i - 1].t}..${end} then ${own[i].t}`);
        }
      }
      // Never quicker than the tier: two at once apart.
      const times = [...new Set(notes.map((n) => n.t))].sort((a, b) => a - b);
      for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= tier.gap - 1, `${s.song}: ${times[i] - times[i - 1]} ms between notes at tier ${ch.n}`);
      assert.equal(notes.some((n) => n.hold), tier.holds && notes.some((n) => n.hold), s.song);
      if (!tier.holds) assert.ok(!notes.some((n) => n.hold), `${s.song}: nothing held at tier 1`);
      if (!tier.doubles) assert.ok(!notes.some((n) => n.double), `${s.song}: one note at a time`);
      // What is judged: each note, and each held note's end.
      assert.equal(c.items.length, notes.length + notes.filter((n) => n.hold).length);
      assert.ok(c.items.every((it, i) => i === 0 || it.t >= c.items[i - 1].t), `${s.song}: items in time`);
      // Every lane is played (as much as the tune's ups and downs take it there).
      const share = [0, 1, 2, 3].map((l) => notes.filter((n) => n.lane === l).length / notes.length);
      assert.ok(share.every((x) => x > 0.05), `${s.song}: ${share.map((x) => x.toFixed(2))}`);
      // A boss's calls are shown and never played; its answers carry its trick.
      if (s.boss) {
        assert.ok(c.notes.some((n) => n.ghost) && c.parts.some((p) => p.ghost) && c.parts.some((p) => p.answer), s.song);
        assert.ok(c.parts.some((p) => p.trick), `${s.song}: a trick in the second half`);
      } else assert.ok(!c.notes.some((n) => n.ghost), s.song);
    }
  }
  // The later the chapter, the busier its busiest four seconds (a held note
  // is a long time with little to press, so not how many in all).
  const busiest = (c) => {
    const t = c.items.map((it) => it.t);
    let most = 0;
    for (let k = 0, j = 0; k < t.length; k++) {
      while (t[k] - t[j] > 4000) j++;
      most = Math.max(most, k - j + 1);
    }
    return most;
  };
  const peaks = gigs.map((ch) => Math.max(...ch.songs.map((s) => busiest(chart(s.song, ch.n)))));
  assert.ok(peaks.every((x, i) => i === 0 || x > peaks[i - 1]), peaks.join(' '));
});

// ------------------------------------------------ presses judged

test('a press is judged by how near its note it lands, and pressing all the time gets nobody anywhere', () => {
  assert.deepEqual([0, 30, -45, 60, -90, 120, -140].map(gradeOf), [0, 0, 0, 1, 1, 2, 2]);
  assert.equal(gradeOf(-170), MISS, 'too early spends the note');
  assert.equal(gradeOf(170), -1, 'too late is no press of it');
  assert.equal(gradeOf(-WINDOWS.early - 1), -1, 'far too early is nothing at all');
  const c = chart('twinkle', 1);
  const tally = new Tally(c);
  const [a, b] = c.items;
  const lane = (it) => c.notes[it.note].lane;
  assert.deepEqual(tally.press(lane(a), a.t + 20).map((j) => j.grade), [0]);
  assert.deepEqual(tally.press(lane(a), a.t + 25), [], 'one press, one note');
  // Too early: the note is spent, a miss, and the combo with it.
  assert.deepEqual(tally.press(lane(b), b.t - 170).map((j) => j.grade), [MISS]);
  assert.equal(tally.combo, 0);
  // Notes nobody plays go by as misses.
  const later = tally.tick(c.items[10].t + 200);
  assert.ok(later.length >= 8 && later.every((j) => j.grade === MISS));
  assert.equal(tally.points, WORTH[0]);
  assert.ok(tally.meter > 0 && tally.meter < 0.1);
  assert.deepEqual(tally.take().length, 2 + later.length, 'all of it to tell the island');
  assert.deepEqual(tally.take(), []);
  // Mashing every lane on every beat of a whole song: hardly anything.
  const masher = new Tally(c);
  for (let t = 0; t < c.ms; t += 125) for (let l = 0; l < LANES; l++) masher.press(l, t);
  masher.tick(c.ms + 1000);
  assert.ok(masher.meter < 0.55, `a masher’s meter: ${masher.meter.toFixed(2)}`);
  // Played well, the line is passed with room to spare.
  const good = new Tally(c);
  for (const it of c.items) if (!it.tail) good.press(c.notes[it.note].lane, it.t + (it.note % 3) * 30 - 30);
  good.tick(c.ms + 1000);
  assert.ok(good.meter > 0.9, `${good.meter}`);
});

test('a long note is held to its end: let go early and its tail is missed, near enough the end and it is not', () => {
  const c = chart('jacques', 2);
  const held = c.notes.findIndex((n) => n.hold);
  assert.ok(held >= 0);
  const note = c.notes[held];
  const head = c.items.findIndex((it) => it.note === held && !it.tail);
  const tail = c.items.findIndex((it) => it.note === held && it.tail);
  const end = c.items[tail].t;
  // Let go early.
  const a = new Tally(c);
  a.tick(note.t - 300);
  a.press(note.lane, note.t);
  assert.deepEqual(a.release(note.lane, note.t + 100).map((j) => [j.item, j.grade]), [[tail, MISS]]);
  // Near enough.
  const b = new Tally(c);
  b.tick(note.t - 300);
  b.press(note.lane, note.t);
  assert.deepEqual(b.release(note.lane, end - 80).map((j) => [j.item, j.grade]), [[tail, 0]]);
  // Held right through: done by itself.
  const d = new Tally(c);
  d.tick(note.t - 300);
  d.press(note.lane, note.t);
  assert.ok(d.tick(end + 5).some((j) => j.item === tail && j.grade === 0));
  // Its head missed: the tail with it.
  const e = new Tally(c);
  const out = e.tick(note.t + 200);
  assert.ok(out.some((j) => j.item === head && j.grade === MISS) && out.some((j) => j.item === tail && j.grade === MISS));
});

// ------------------------------------------------ a stage played

const chapter = (i = 0) => gigs[i];
// A player's notes for the song playing, as their page would tell them: up to
// `upTo` ms into it, every one played at `grade` (or missed: a share `miss`,
// spread out evenly).
function notesOf(gig, upTo, grade = 0, miss = 0) {
  const items = gig.chart.items;
  const out = [];
  items.forEach((it, i) => {
    if (it.t > upTo) return;
    out.push([i, Math.floor((i + 1) * miss) > Math.floor(i * miss) ? MISS : grade]);
  });
  return out;
}
function tell(gig, pid, now, notes) {
  let last = null;
  for (let i = 0; i < notes.length; i += 96) last = gig.hits(pid, { s: gig.cur, at: gig.start, n: notes.slice(i, i + 96), c: 3 }, now);
  return last;
}

test('a stage: waiting for someone, a song called, its notes told and added up, got right past the line or played again', () => {
  const ch = chapter(0);
  const gig = new Gig({ key: ch.key, story: ch, tier: 1 });
  let now = 1000;
  assert.deepEqual(gig.step(now, []).fx, [], 'nobody here: nothing');
  assert.equal(gig.state, 'idle');
  // Someone comes: the first song waits for them a little.
  let out = gig.step((now += 100), [{ id: 1 }]);
  assert.deepEqual(out.fx, [{ k: 'wait', s: 1, go: 100 + WAIT_MS }]);
  // ▶ starts it now: counted in a moment later.
  const go = gig.go(now);
  assert.deepEqual(go.fx, [{ k: 'call', s: 1, at: 100 + LEAD_MS }]);
  assert.equal(gig.state, 'play');
  assert.equal(gig.go(now), null, 'once');
  // A word about a note not yet due, or of another song, or before it starts, is not taken.
  assert.equal(gig.hits(1, { s: 1, at: gig.start, n: [[0, 0]], c: 1 }, now), null, 'before it starts');
  now = 1000 + gig.start + 2000;
  assert.equal(gig.hits(1, { s: 2, at: gig.start, n: [[0, 0]], c: 1 }, now), null, 'another song');
  assert.equal(gig.hits(1, { s: 1, at: gig.start + 1, n: [[0, 0]], c: 1 }, now), null, 'another go at it');
  const ahead = gig.chart.items.findIndex((it) => it.t > 2000 + 800);
  assert.deepEqual(gig.hits(1, { s: 1, at: gig.start, n: [[ahead, 0]], c: 1 }, now), { misses: 0, worth: 0, down: false });
  // Played half well: under the line, and played again.
  now = 1000 + gig.start + gig.chart.ms;
  tell(gig, 1, now, notesOf(gig, gig.chart.ms, 0, 0.5));
  // (Told twice, counted once.)
  tell(gig, 1, now, notesOf(gig, gig.chart.ms, 0, 0));
  assert.ok(Math.abs(gig.board()[0].meter - 0.5) < 0.02, `${gig.board()[0].meter}`);
  out = gig.step((now += 1600), [{ id: 1 }]);
  assert.equal(out.cleared, null);
  const end = out.fx.find((f) => f.k === 'end');
  assert.equal(end.ok, false);
  assert.deepEqual(end.board[0].slice(0, 2), [1, 50]);
  assert.deepEqual(out.fx.at(-1), { k: 'wait', s: 1, go: Math.round(now - 1000 + REST_MS) }, 'the same song again, after a rest');
  // Two play it: one past the line is enough for everyone.
  gig.go(now);
  now = 1000 + gig.start + gig.chart.ms;
  tell(gig, 1, now, notesOf(gig, gig.chart.ms, 2, 0));
  tell(gig, 2, now, notesOf(gig, gig.chart.ms, 0, 0.1));
  out = gig.step((now += 1600), [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(out.cleared, { id: 1, by: [2], played: [2, 1] });
  assert.deepEqual(gig.doneIds(), [1]);
  assert.equal(gig.cur, 2, 'on to the next');
  // Everybody gone mid-song: it stops, and waits for them again.
  gig.go(now);
  gig.step((now += 1000), []);
  out = gig.step((now += 4000), []);
  assert.deepEqual(out.fx, [{ k: 'idle' }]);
  assert.equal(gig.state, 'idle');
  out = gig.step((now += 100), [{ id: 3 }]);
  assert.equal(out.fx[0].k, 'wait');
  // Kept over a restart: the songs got right.
  const again = new Gig({ key: ch.key, story: ch, tier: 1, done: gig.doneIds() });
  assert.equal(again.cur, 2);
  assert.deepEqual(again.pack(), [[1, 1], [2, 0], [3, 0], [4, 0]]);
});

test('the boss’s song: notes played back knock off its hearts (more players, more each), its song over first and it plays again, its last heart off and the stage is won', () => {
  const ch = chapter(1);
  const gig = new Gig({ key: ch.key, story: ch, tier: 2, done: [1, 2, 3] });
  assert.equal(gig.isBoss, true);
  let now = 0;
  gig.step(now, [{ id: 1 }]);
  assert.deepEqual(gig.go(now).fx, [{ k: 'call', s: 4, at: LEAD_MS, hearts: BOSS_HEARTS }]);
  assert.deepEqual(gig.kingPack(), [BOSS_HEARTS, BOSS_HEARTS]);
  const items = gig.chart.items.length;
  // Half the notes, perfectly: hearts off by how much of the line that is.
  now = gig.start + gig.chart.ms * 0.5;
  tell(gig, 1, now, notesOf(gig, gig.chart.ms * 0.5));
  const half = gig.chart.items.filter((it) => it.t <= gig.chart.ms * 0.5).length;
  assert.equal(gig.hearts, BOSS_HEARTS - Math.floor((half / (items * gig.goal)) * BOSS_HEARTS + 1e-9));
  // Someone out of HP: a heart back on it.
  const before = gig.hearts;
  assert.equal(gig.heal(1), true);
  assert.equal(gig.hearts, before + 1);
  // Its song over with hearts left: an encore, as good as new.
  now = gig.start + gig.chart.ms + 1600;
  const out = gig.step(now, [{ id: 1 }]);
  const end = out.fx.find((f) => f.k === 'end');
  assert.deepEqual([end.ok, end.encore], [false, true]);
  assert.equal(gig.hearts, BOSS_HEARTS);
  assert.equal(gig.cur, 4);
  // Again, everything: its last heart goes, and a moment later the stage is won.
  gig.go(now);
  now = gig.start + gig.chart.ms;
  const got = tell(gig, 1, now, notesOf(gig, gig.chart.ms));
  assert.equal(got.down, true);
  assert.equal(gig.state, 'beaten');
  assert.equal(gig.hits(1, { s: 4, at: gig.start, n: [[0, 0]], c: 1 }, now), null, 'nothing more taken');
  assert.equal(gig.step(now + 1000, [{ id: 1 }]).won, false);
  assert.equal(gig.step(now + 4000, [{ id: 1 }]).won, true);
  assert.equal(gig.won, true);
  // More players: more notes to a heart.
  const two = new Gig({ key: ch.key, story: ch, tier: 2, done: [1, 2, 3] });
  two.step(0, [{ id: 1 }, { id: 2 }]);
  two.step(two.goAt, [{ id: 1 }, { id: 2 }]);
  tell(two, 1, two.start + 30_000, notesOf(two, 30_000));
  const solo = new Gig({ key: ch.key, story: ch, tier: 2, done: [1, 2, 3] });
  solo.step(0, [{ id: 1 }]);
  solo.go(0);
  tell(solo, 1, solo.start + 30_000, notesOf(solo, 30_000));
  assert.ok(two.dealt < solo.dealt, `${two.dealt} < ${solo.dealt}`);
});

// ------------------------------------------------ in the room

function conn() {
  const c = { inbox: [] };
  c.send = (text) => c.inbox.push(JSON.parse(text));
  c.close = () => {};
  c.last = (t) => [...c.inbox].reverse().find((m) => m.t === t);
  c.all = (t) => c.inbox.filter((m) => m.t === t);
  c.fx = (k) => c.inbox.filter((m) => m.t === 'gx' && m.k === k);
  return c;
}

function join(room, name = 'Brave Fox') {
  const c = conn();
  room.attach(c);
  room.receive(c, { t: 'join', protocol: PROTOCOL, name, look: { animal: 'cat' }, tickets: [2, 3, 4, 5, 6, 7, 8, 9] });
  c.pid = c.last('welcome')?.you;
  return c;
}

const gigRoom = (stage, time) => new Room({ code: '929292', adventure: true, shared: true, stage, seed: 9, theme: chapterOf(stage).theme, now: () => time.t });

function run(room, time, ms) {
  for (let t = 0; t < ms; t += 100) {
    time.t += 100;
    room.tick();
  }
}

test('a stage on the island: everyone told as songs are called, its clock twice a second, a song got right for all, the stage won', () => {
  const time = { t: 1_000_000 };
  const room = gigRoom(FIRST, time);
  const { gig } = room.adventure;
  assert.ok(gig && room.adventure.active);
  assert.equal(room.adventure.fakesHere, false, 'no fake chests on a stage');
  const a = join(room);
  assert.ok(a.pid, 'in, with the Concert Ticket');
  const info = a.last('welcome').adventure.gig;
  assert.deepEqual([info.key, info.tier, info.state, info.s, info.done], ['bongo', 1, 'idle', 1, []]);
  assert.deepEqual(room.adventure.tally(), { camps: 4, freed: 0, won: false, stage: FIRST, gig: true });
  run(room, time, 600);
  assert.equal(a.fx('wait').length, 1);
  assert.ok(a.all('gt').length >= 1 && Number.isFinite(a.last('gt').c));
  // ▶, from anyone: called for everyone.
  room.receive(a, { t: 'gig', op: 'go' });
  const call = a.last('gx');
  assert.deepEqual([call.k, call.s, call.by], ['call', 1, a.pid]);
  // Walking about the stage goes nowhere off it.
  room.receive(a, { t: 'm', s: [1e6, 50, -40, 0, 0, 0] });
  const p = room.players.get(a.pid).s;
  assert.ok(p[0] <= room.world.W && p[2] >= 0 && p[1] <= room.world.H);
  // Played through, right.
  run(room, time, LEAD_MS + gig.chart.ms);
  room.receive(a, { t: 'gig', op: 'hit', s: 1, at: gig.start, n: notesOf(gig, gig.chart.ms).slice(0, 96), c: 96 });
  room.receive(a, { t: 'gig', op: 'hit', s: 1, at: gig.start, n: notesOf(gig, gig.chart.ms).slice(96), c: 99 });
  run(room, time, 2000);
  assert.deepEqual(a.last('sung'), { t: 'sung', id: 1, by: [a.pid] });
  assert.equal(a.fx('end').at(-1).ok, true);
  assert.deepEqual(room.adventure.doneIds(), [1]);
  assert.deepEqual(room.adventure.pack().gg, [[1, 1], [2, 0], [3, 0], [4, 0]]);
  // On to the boss, and its last heart knocked off: the stage won.
  gig.restore([2, 3]);
  room.receive(a, { t: 'gig', op: 'go' });
  run(room, time, LEAD_MS + gig.chart.ms * 0.98);
  const all = notesOf(gig, gig.chart.ms);
  for (let i = 0; i < all.length; i += 96) room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: all.slice(i, i + 96), c: 9 });
  assert.equal(a.fx('down').length, 1);
  run(room, time, 4000);
  assert.equal(room.adventure.won, true);
  assert.equal(a.last('won')?.t, 'won');
  assert.deepEqual(a.last('sung'), { t: 'sung', id: 4, by: [a.pid], won: true });
});

test('in the boss’s song each note missed is a knock off your HP: out of it, you sit out a moment, the boss gets a heart back, and you are back with all your HP', () => {
  const time = { t: 2_000_000 };
  const room = gigRoom(FIRST + 4, time);
  const { gig } = room.adventure;
  gig.restore([1, 2, 3]);
  const a = join(room);
  const me = room.players.get(a.pid);
  run(room, time, 300);
  room.receive(a, { t: 'gig', op: 'go' });
  run(room, time, LEAD_MS + 45_000);
  const songT = time.t - gig.epoch - gig.start;
  const due = gig.chart.items.map((it, i) => i).filter((i) => gig.chart.items[i].t < songT);
  assert.ok(due.length > 60, `${due.length} notes due`);
  // A few played, to take a heart or two off.
  room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: due.slice(0, 30).map((i) => [i, 0]), c: 30 });
  const left = gig.hearts;
  assert.ok(left < BOSS_HEARTS);
  // Then one missed: a knock.
  room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: [[due[30], MISS]], c: 0 });
  const bump = a.last('bump');
  assert.ok(bump && bump.gig === 1 && bump.pid === a.pid && !bump.dizzy);
  assert.ok(me.hp < 100);
  // Missed until out of HP: dizzy, and a heart back on the boss.
  let next = 31;
  while (me.hp > 0 && next < due.length) room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: [[due[next++], MISS]], c: 0 });
  assert.equal(me.hp, 0, `after ${next - 30} misses`);
  assert.ok(next - 30 >= 8, `not too quickly: ${next - 30} misses`);
  assert.equal(a.last('bump').dizzy, true);
  assert.equal(a.fx('heal').length, 1);
  assert.equal(gig.hearts, left + 1);
  // Sitting out: nothing they tell is taken.
  const dealt = gig.dealt;
  room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: due.slice(next).map((i) => [i, 0]), c: 1 });
  assert.equal(gig.dealt, dealt);
  // A moment later, back on their feet with their HP.
  run(room, time, 4500);
  assert.ok(me.hp > 0, `${me.hp}`);
});

test('treasure chests stand about each stage, as on every island of the isle: three at once, one golden, opened by anyone with a key, the stage won or not — and the golden one has a part of Encore in it', () => {
  assert.equal(soulOfEpisode(9).name, 'Encore');
  // At the stage's corners, clear of the road the notes come down and of
  // where everyone plays (render/gig/view.js), and of each other.
  for (const s of GIG_CHEST_SPOTS) assert.ok(Math.abs(s.x - 16) > 7 && s.y === 1, `${s.x}, ${s.z}`);
  const time = { t: 3_000_000 };
  const room = gigRoom(FIRST + 1, time);
  const { gig } = room.adventure;
  const a = join(room);
  const b = join(room, 'Keen Owl');
  const rows = a.last('welcome').adventure.gig.chests;
  assert.equal(rows.length, GIG_CHESTS_OUT);
  assert.equal(new Set(rows.map(([i]) => i)).size, GIG_CHESTS_OUT, 'each at a spot of its own');
  assert.deepEqual(rows.map(([, gold]) => gold).sort(), [0, 0, 1], 'one of them golden');
  assert.ok(rows.every(([, , open]) => open === 0));
  // Laid out the same for the same game, and not for another.
  assert.deepEqual(gigRoom(FIRST + 1, { t: 1 }).adventure.gig.chests.pack(), gig.chests.pack());
  // Opened with a key: everyone sees it, and who opened it.
  const [gold] = rows.find(([, g]) => g === 1);
  room.receive(a, { t: 'gig', op: 'chest', i: gold });
  for (const c of [a, b]) assert.deepEqual(c.fx('chest'), [{ t: 'gx', k: 'chest', i: gold, pid: a.pid }]);
  // Never twice, nor one not there.
  const none = GIG_CHEST_SPOTS.map((_, i) => i).find((i) => !rows.some(([j]) => j === i));
  for (const i of [gold, none, 7, -1, 'x', null]) room.receive(b, { t: 'gig', op: 'chest', i });
  assert.equal(a.fx('chest').length, 1);
  // A part of Encore rising out of it, for everyone to see — and while its
  // opener looks at it, no note missed in the boss's song knocks them.
  room.receive(a, { t: 'soul', op: 'part', w: 'melody', i: 3 });
  assert.deepEqual([a.last('soul').op, a.last('soul').w, a.last('soul').i, a.last('soul').pid], ['part', 'melody', 3, a.pid]);
  room.receive(b, { t: 'soul', op: 'part', w: 'melody', i: 1 });
  assert.equal(a.all('soul').length, 1, 'not out of a chest they did not open');
  // Shown open a while, then gone; another turns up at another spot later,
  // golden as there is no other.
  run(room, time, CHEST_OPEN_MS + 500);
  assert.deepEqual(a.fx('chests').at(-1).c.length, GIG_CHESTS_OUT - 1);
  run(room, time, CHEST_AGAIN_MS[1] + 1000);
  const again = a.fx('chests').at(-1).c;
  assert.equal(again.length, GIG_CHESTS_OUT);
  assert.equal(again.filter(([, g]) => g === 1).length, 1);
  // The stage won: its chests are still there to open.
  gig.restore([1, 2, 3, 4]);
  room.adventure.win(room.monsters);
  assert.ok(room.adventure.won);
  const [left] = again.find(([, , open]) => !open);
  room.receive(b, { t: 'gig', op: 'chest', i: left });
  assert.deepEqual(a.fx('chest').at(-1), { t: 'gx', k: 'chest', i: left, pid: b.pid });
});

test('nothing knocks anyone in the boss’s song while they look at a part of a soul weapon out of a chest there', () => {
  const time = { t: 4_000_000 };
  const room = gigRoom(FIRST + 4, time);
  const { gig } = room.adventure;
  gig.restore([1, 2, 3]);
  const a = join(room);
  const me = room.players.get(a.pid);
  run(room, time, 300);
  room.receive(a, { t: 'gig', op: 'go' });
  const due = () => gig.chart.items.map((_, k) => k).filter((k) => gig.chart.items[k].t < time.t - gig.epoch - gig.start);
  while (due().length < 2) run(room, time, 500);
  // (A chest opened between songs, say, and its part still being looked at.)
  const [i] = gig.chests.pack()[0];
  room.receive(a, { t: 'gig', op: 'chest', i });
  room.receive(a, { t: 'soul', op: 'part', w: 'melody', i: 0 });
  room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: [[due()[0], MISS]], c: 0 });
  assert.equal(me.hp, 100, 'looking at their part');
  run(room, time, 10_000);
  room.receive(a, { t: 'gig', op: 'hit', s: 4, at: gig.start, n: [[due().at(-1), MISS]], c: 0 });
  assert.ok(me.hp < 100, 'and after it, as ever');
});
