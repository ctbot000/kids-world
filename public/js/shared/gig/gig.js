// A chapter of Melody Isle as it is played, on the island (room.js): a
// chapter of Adventure Isle's ninth episode (isle-story.js), in place of
// camps or battles. Four songs (songs.js), one after another, played by
// everybody on the island at once, each on their own page (gig/gig-game.js)
// in time with the island's clock: anyone presses ▶ to start the next, or
// it starts by itself a little while after. A song is got right once anybody
// ends it with their music meter past the chapter's line (judge.js: every
// note played counts, the better the more); if nobody does, it is played
// again. The last song is the boss's: it plays a bit, everybody plays it
// back, and each note played back is a knock off its hearts — but each one
// missed is a knock off the player's HP. Its hearts all gone, the stage is
// won; the song over first, it plays it again from the top (an encore), as
// good as new.
//
// The island's clock here: ms since it began, every page keeping in step
// with it (room.js sends it twice a second). A song starts at a time on it;
// pages tell the island how each note went, and it adds them up.
//
// And its treasure chests, as every island of the isle has (treasure.js): a
// few standing about the boards, one of them golden, kept as a dream's are
// (nod/chests.js), each opened with a key from a quiz — the stage won or not.
// Its golden one holds a part of Melody Isle's soul weapon (souls.js).
import { arrange } from './band.js';
import { chart } from './chart.js';
import { MISS, WORTH } from './judge.js';
import { DreamChests } from '../nod/chests.js';

// How far each chapter's music meter has to get (tier: its place in the
// episode), a little further on each journey after the first.
export const GOALS = [0, 0.55, 0.6, 0.65, 0.7, 0.72];
export const goalOf = (tier, journey = 1) => +Math.min(0.85, GOALS[Math.max(1, Math.min(5, tier | 0))] + 0.03 * Math.max(0, (journey | 0) - 1)).toFixed(2);

// A boss's hearts, however many are playing (more players, more notes each
// heart takes).
export const BOSS_HEARTS = 10;
// Waiting for the next song: someone arriving, or after one (time to see how
// it went); a song called, its count-in starts this long after.
export const WAIT_MS = 20000;
export const REST_MS = 12000;
export const LEAD_MS = 5000;
// A song's last notes may be told this long after it ends.
const END_MS = 1500;
// Nobody on the island this long, and the song stops.
const QUIET_MS = 4000;
// The boss's last heart gone, its stage is won this long after.
const BEATEN_MS = 3500;
// How far ahead of the island a page may be about a note (it is a moment
// behind, as a rule: its clock is the island's as it got it).
const AHEAD_MS = 700;

// Where its treasure chests may stand, in the world (isle-maps.js concert: the
// stage's middle at 16, 16, its boards 1 up, as render/gig/view.js builds it):
// at its four corners, clear of the road the notes come down and of where
// everybody plays; each facing the audience. How many stand there at once.
export const GIG_CHEST_SPOTS = [
  [-9, 3.2],
  [9, 3.2],
  [-8.6, -5.4],
  [8.6, -5.4],
].map(([x, z]) => ({ x: 16 + x, y: 1, z: 16 + z, up: { x: 0, y: 1, z: 0 }, dir: { x: 0, y: 0, z: 1 } }));
export const GIG_CHESTS_OUT = 3;

export class Gig {
  // key: the chapter's (isle-story.js, songs.js CHAPTER_SONGS); story: the
  // chapter; tier: its place in the episode (1-5: how hard its charts are);
  // journey: how many times round the story; done: the songs got right
  // before (over a restart), by their ids (from 1; the boss's last); seed:
  // where its chests turn up.
  constructor({ key, story, tier = 1, journey = 1, done = [], seed = 1 }) {
    this.key = key;
    this.story = story;
    this.tier = Math.max(1, Math.min(5, tier | 0));
    this.goal = goalOf(this.tier, journey);
    this.songs = story.songs;
    this.epoch = null;
    this.clock = 0;
    this.done = new Set();
    this.won = false;
    // idle (nobody here), wait (for the next song: ▶, or goAt), play (from
    // its call: the count-in at `start`), beaten (the boss), won.
    this.state = 'idle';
    this.goAt = 0;
    this.start = 0;
    this.quiet = 0;
    // Each player's go at the song playing: { pts, got (which items they told
    // of), counts, combo, best, dealt (hearts off the boss) }, by id.
    this.scores = new Map();
    this.crowd = 1;
    this.dealt = 0;
    this.beatenAt = 0;
    this.chests = new DreamChests(GIG_CHEST_SPOTS, seed, { out: GIG_CHESTS_OUT });
    this.restore(done);
  }

  // The boss's song's id (its place, from 1: the last).
  get bossId() {
    return this.songs.length;
  }

  // Every song, in order: { id, done, boss }.
  get all() {
    return this.songs.map((s, i) => ({ id: i + 1, done: this.done.has(i + 1), boss: Boolean(s.boss) }));
  }

  // The song to play next (or playing): the first not got right yet.
  get cur() {
    return this.all.find((n) => !n.done)?.id ?? this.bossId;
  }

  get song() {
    return this.songs[this.cur - 1];
  }

  get isBoss() {
    return this.cur === this.bossId && !this.won;
  }

  // The song to play's chart (chart.js), and how long it is.
  get chart() {
    return chart(this.song.song, this.tier);
  }

  get hearts() {
    return Math.max(0, BOSS_HEARTS - Math.floor(this.dealt + 1e-9));
  }

  restore(ids) {
    for (const id of ids) if (Number.isInteger(id) && id >= 1 && id <= this.songs.length) this.done.add(id);
    if (this.done.has(this.bossId)) {
      for (let id = 1; id <= this.songs.length; id++) this.done.add(id);
      this.won = true;
      this.state = 'won';
    }
  }

  doneIds() {
    return [...this.done].sort((a, b) => a - b);
  }

  // ------------------------------------------------ as it goes

  // Moves it on to now (the island's clock). people: those on the island,
  // { id }. What happened: { fx (for everyone to see), cleared ({ id, by:
  // who got it right, played: everyone who played }, a song got right), won,
  // board (each player's go, as a song ends) }.
  step(now, people) {
    this.epoch ??= now;
    const clock = (this.clock = now - this.epoch);
    const out = { fx: [], cleared: null, won: false, over: null };
    // (Its chests come and go whatever else is going on, the stage won too.)
    if (this.chests.step(now)) out.fx.push({ k: 'chests', c: this.chests.pack() });
    if (this.won) return out;
    const here = people.length;
    switch (this.state) {
      case 'idle':
        if (here) this.wait(clock, WAIT_MS, out);
        break;
      case 'wait':
        if (!here) {
          this.state = 'idle';
          out.fx.push({ k: 'idle' });
        } else if (clock >= this.goAt) this.call(clock, here, out);
        break;
      case 'play':
        this.crowd = Math.max(this.crowd, here);
        if (here) this.quiet = 0;
        else if (!this.quiet) this.quiet = clock;
        if (this.quiet && clock - this.quiet >= QUIET_MS) {
          this.state = 'idle';
          this.quiet = 0;
          this.scores.clear();
          this.dealt = 0;
          out.fx.push({ k: 'idle' });
        } else if (clock >= this.start + this.chart.ms + END_MS) this.finish(clock, out);
        break;
      case 'beaten':
        if (clock >= this.beatenAt + BEATEN_MS) {
          this.done.add(this.bossId);
          this.won = true;
          this.state = 'won';
          out.won = true;
        }
        break;
      default:
        break;
    }
    return out;
  }

  wait(clock, ms, out) {
    this.state = 'wait';
    this.goAt = clock + ms;
    out.fx.push({ k: 'wait', s: this.cur, go: Math.round(this.goAt) });
  }

  // Someone pressed ▶: the song now (if one is waiting).
  go(now) {
    if (this.state !== 'wait' || this.epoch === null) return null;
    const out = { fx: [] };
    this.call(now - this.epoch, 1, out);
    return out;
  }

  call(clock, here, out) {
    this.state = 'play';
    this.start = Math.round(clock + LEAD_MS);
    this.scores.clear();
    this.crowd = Math.max(1, here);
    this.dealt = 0;
    this.quiet = 0;
    out.fx.push({ k: 'call', s: this.cur, at: this.start, ...(this.isBoss ? { hearts: BOSS_HEARTS } : {}) });
  }

  // The song over: got right (by anyone past the line), or played again.
  finish(clock, out) {
    const board = this.board();
    const by = board.filter((r) => r.meter >= this.goal).map((r) => r.id);
    const id = this.cur;
    const boss = this.isBoss;
    const ok = !boss && by.length > 0;
    out.over = { id, ok, boss, board };
    out.fx.push({ k: 'end', s: id, ok, ...(boss ? { encore: true } : {}), board: board.map((r) => [r.id, Math.round(r.meter * 100), r.best, ...r.counts]) });
    if (ok) {
      this.done.add(id);
      out.cleared = { id, by, played: board.map((r) => r.id) };
    }
    this.scores.clear();
    this.dealt = 0;
    this.wait(clock, REST_MS, out);
  }

  // Each player's go at the song so far, best first: { id, meter (0-1),
  // best (combo), counts ([perfect, great, good, miss]), dealt }.
  board() {
    const items = this.chart.items.length || 1;
    return [...this.scores]
      .map(([id, r]) => ({ id, meter: r.pts / items, best: r.best, counts: [...r.counts], dealt: r.dealt }))
      .sort((a, b) => b.meter - a.meter || a.id - b.id);
  }

  // How each player is doing, twice a second: [id, meter (percent), combo].
  live() {
    const items = this.chart.items.length || 1;
    return [...this.scores].map(([id, r]) => [id, Math.floor((r.pts / items) * 100), r.combo]);
  }

  // How a player's notes went, as their page says (pid): s, the song's id;
  // at, when it started (so a word about a song before is never taken for
  // this one); n, [[item, grade]...] (chart.js items, judge.js grades); c,
  // their combo now. now: the island's clock. Returns { misses, worth, down
  // (the boss's last heart gone) } or null, for nothing taken.
  hits(pid, msg, now) {
    if (this.state !== 'play' || this.epoch === null || msg?.s !== this.cur || msg.at !== this.start || !Array.isArray(msg.n)) return null;
    const t = now - this.epoch - this.start;
    if (t < 0) return null;
    const { items } = this.chart;
    let r = this.scores.get(pid);
    if (!r) this.scores.set(pid, (r = { pts: 0, got: new Uint8Array(items.length), counts: [0, 0, 0, 0], combo: 0, best: 0, dealt: 0 }));
    let misses = 0;
    let worth = 0;
    for (const row of msg.n.slice(0, 96)) {
      if (!Array.isArray(row)) continue;
      const [item, grade] = row;
      if (!Number.isInteger(item) || item < 0 || item >= items.length || r.got[item]) continue;
      if (!Number.isInteger(grade) || grade < 0 || grade > MISS) continue;
      if (items[item].t > t + AHEAD_MS) continue;
      r.got[item] = 1;
      r.counts[grade]++;
      r.pts += WORTH[grade];
      worth += WORTH[grade];
      if (grade === MISS) misses++;
    }
    r.combo = Math.max(0, Math.min(9999, msg.c | 0));
    r.best = Math.max(r.best, r.combo);
    let down = false;
    if (this.isBoss && worth > 0) {
      const before = this.hearts;
      const per = (items.length * this.goal * (1 + 0.5 * (this.crowd - 1))) / BOSS_HEARTS;
      this.dealt += worth / per;
      r.dealt += worth / per;
      if (before > 0 && this.hearts === 0) {
        down = true;
        this.state = 'beaten';
        this.beatenAt = now - this.epoch;
      }
    }
    return { misses, worth, down };
  }

  // A treasure chest (by its spot, i) opened with a key, at now (the room's
  // time, as step has it): it, or null when there is none there to open.
  // (Everybody on the stage can reach every one of them.)
  openChest(i, now) {
    const spot = Number.isInteger(i) ? this.chests.spots[i] : null;
    return spot ? this.chests.open(spot, i, now) : null;
  }

  // Someone out of HP in the boss's song: a heart back on it.
  heal(n = 1) {
    if (!this.isBoss || this.state !== 'play') return false;
    const before = this.hearts;
    this.dealt = Math.max(0, this.dealt - n);
    return this.hearts !== before;
  }

  // ------------------------------------------------ the wire

  // How it is all going, for someone arriving.
  describe() {
    return {
      key: this.key,
      tier: this.tier,
      goal: this.goal,
      clock: Math.round(this.clock),
      state: this.state,
      s: this.cur,
      at: this.start,
      go: Math.round(this.goAt),
      done: this.doneIds(),
      ...(this.isBoss ? { hearts: this.hearts } : {}),
      live: this.live(),
      chests: this.chests.pack(),
    };
  }

  // Each song got right or not: [id, done].
  pack() {
    return this.all.map((n) => [n.id, n.done ? 1 : 0]);
  }

  // The boss's hearts while its song is on.
  kingPack() {
    return this.isBoss && (this.state === 'play' || this.state === 'beaten') ? [this.hearts, BOSS_HEARTS] : null;
  }

  // How long the song playing is, all told (band.js), for anyone asking.
  get songMs() {
    return arrange(this.song.song).ms;
  }
}
