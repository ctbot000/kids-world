// A stage of Melody Isle as it is played on this page (the isle's ninth
// episode: shared/gig/): the band heard (synth.js), the notes coming down
// their lanes (lanes.js) over the stage (render/gig/), and every press of a
// key or a pad judged as it comes (shared/gig/judge.js), the grades told to
// the island a few times a second; it adds them up (shared/gig/gig.js).
//
// One clock for everything: the island's, as its news of it comes in (kept
// steady through a song, so nothing jumps while you play). The band's notes
// are put on the audio context's clock to be heard just when that clock
// says (getOutputTimestamp: where the speakers are at), every press is timed
// by its event's own timestamp, and the notes are drawn where that clock
// says they are. Without sound (none yet, or none allowed), it all goes on
// the same, silently.
import { bossSays } from '../boss-voice.js';
import { ANIM } from '../render/avatar.js';
import { CHEST_TAKE_MS } from '../render/chest-model.js';
import { advanceTime } from '../shared/env.js';
import { arrange } from '../shared/gig/band.js';
import { chart } from '../shared/gig/chart.js';
import { BOSS_HEARTS, GIG_CHEST_SPOTS, LEAD_MS } from '../shared/gig/gig.js';
import { MISS, Tally } from '../shared/gig/judge.js';
import { SONGS } from '../shared/gig/songs.js';
import { Lanes } from './lanes.js';
import { GigSynth } from './synth.js';

// The keys for each lane (two for each: D F J K, or the arrows).
export const LANE_OF = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
// How long a note is on its way down the road (ms), by tier: the later the
// chapter, the less time to see it coming.
const LOOK = [0, 1750, 1600, 1450, 1350, 1250];
// The band's notes are put on the audio clock this far ahead (ms).
const AHEAD_MS = 220;
// The grades go to the island this often.
const SEND_MS = 250;
// Avatars' poses move on this many times a second.
const FLIP_FPS = 20;
// What each boss's trick is called, on the road.
const TRICK_WORDS = { shake: '🌋 Shake, rattle and roll!', dark: '🌑 Lights out!', fast: '⚡ Double quick!', mirror: '🔄 Flipped round!' };

export class GigGame {
  // info: how the island says the stage is going (shared/gig/gig.js describe).
  constructor(game, info) {
    this.g = game;
    this.key = info.key;
    this.tier = Math.max(1, Math.min(5, info.tier | 0 || 1));
    this.goal = Number.isFinite(info.goal) ? info.goal : 0.6;
    this.story = game.adventure?.story;
    this.songs = this.story?.songs ?? [];
    this.view = game.renderer.gig ?? null;
    this.off = null;
    this.tick(info.clock ?? 0);
    this.done = new Set((info.done ?? []).filter(Number.isInteger));
    this.state = typeof info.state === 'string' ? info.state : 'idle';
    this.cur = Number.isInteger(info.s) ? info.s : 1;
    this.start = Number.isFinite(info.at) ? info.at : 0;
    this.goAt = Number.isFinite(info.go) ? info.go : 0;
    this.hearts = Number.isInteger(info.hearts) ? info.hearts : null;
    this.live = Array.isArray(info.live) ? info.live : [];
    this.held = [0, 0, 0, 0];
    this.keysDown = new Set();
    this.play = null;
    this.result = null;
    this.synth = null;
    this.aOff = null;
    this.dizzyUntil = 0;
    this.flip = new Map();
    this.downAt = 0;
    this.lanes = new Lanes({ onPad: (lane, down, ts) => (down ? this.press(lane, ts) : this.release(lane, ts)), onGo: () => this.go(), onChest: () => this.chestTry() });
    // Its treasure chests, as the island says they stand: { gold, open } by
    // their spots (shared/gig/gig.js GIG_CHEST_SPOTS); and what the panel's
    // button for them says, as it was last shown.
    this.chests = new Map();
    this.chestSaid = '';
    this.chestRows(info.chests, true);
    // What the rest of the game asks of anyone's body: standing on the stage.
    const at = this.view?.spot(0, 1) ?? { x: 16, y: 2, z: 16, yaw: 0 };
    this.body = { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, flying: false, inWater: false, inLava: false, headInWater: false, onGround: true };
    game.me.body = this.body;
    game.sound.hushMusic(true);
    if (this.state === 'play') this.begin(this.cur, this.start, true);
    this.panel();
  }

  dispose() {
    this.stopAll();
    this.synth?.dispose();
    this.synth = null;
    this.lanes.dispose();
    this.g.sound.hushMusic(false);
    if (this.g.chestAt?.gig !== undefined) this.g.chestAt = null;
  }

  // ------------------------------------------------ the island's clock

  // The island's news of its clock (room.js stepGig, every half second).
  tick(c) {
    if (!Number.isFinite(c)) return;
    const sample = c - performance.now();
    this.off = this.off === null ? sample : Math.max(sample, this.off - 2);
  }

  // Which offset is in force: the song's own, steady, while one plays.
  get offset() {
    return (this.play?.off ?? this.off ?? 0) + 30;
  }

  // The island's clock now (or at a performance time: an event's timeStamp).
  clock(at = performance.now()) {
    return at + this.offset;
  }

  // ms into the song playing (now, or at a performance time).
  songT(at = performance.now()) {
    return this.clock(at) - (this.play?.start ?? this.start);
  }

  // ------------------------------------------------ songs

  // A song called (or playing as you came): s, its id (from 1); at, when it
  // starts on the island's clock.
  begin(s, at, late = false) {
    this.stopAll();
    const spec = this.songs[s - 1];
    const key = spec?.song;
    if (!SONGS[key]) {
      this.play = null;
      return;
    }
    const song = arrange(key);
    const ch = chart(key, this.tier);
    const tally = new Tally(ch);
    const play = { s, start: at, key, spec, song, chart: ch, tally, next: 0, off: this.off ?? 0, sentAt: 0, charted: new Set(ch.notes.filter((n) => !n.ghost && n.tune >= 0).map((n) => n.tune)), sounding: new Map(), boss: Boolean(spec.boss), ended: false };
    this.play = play;
    this.result = null;
    this.lanes.pops = [];
    // Come in half way: the notes gone by already are nobody's.
    if (late) {
      const t = this.songT();
      ch.items.forEach((it, i) => {
        if (it.t < t + 300) tally.grades[i] = -2;
      });
      for (let lane = 0; lane < 4; lane++) tally.advance(lane);
      play.next = song.events.findIndex((e) => e.t >= t);
      if (play.next < 0) play.next = song.events.length;
    }
    if (play.boss) this.hearts = this.hearts ?? BOSS_HEARTS;
    this.view?.song(song, spec);
    this.panel();
  }

  stopAll() {
    for (const stop of this.play?.sounding.values() ?? []) stop?.();
    this.play?.sounding.clear();
  }

  // ▶: the song waiting, now.
  go() {
    this.g.sound.unlock();
    if (this.state !== 'wait' || this.g.watching) return;
    this.g.send({ t: 'gig', op: 'go' });
  }

  // ------------------------------------------------ keys and pads

  // A key (input.js: down, not repeats): one of the lanes', or Space for ▶.
  // Whether it was this game's.
  keyDown(code, e) {
    if (code === 'Space' && this.state === 'wait') {
      this.go();
      return true;
    }
    const lane = LANE_OF[code];
    if (lane === undefined) return false;
    if (this.keysDown.has(code)) return true;
    this.keysDown.add(code);
    this.press(lane, e?.timeStamp ?? performance.now());
    return true;
  }

  keyUp(code, e) {
    const lane = LANE_OF[code];
    if (lane === undefined || !this.keysDown.has(code)) return;
    this.keysDown.delete(code);
    this.release(lane, e?.timeStamp ?? performance.now());
  }

  press(lane, ts) {
    this.held[lane]++;
    this.g.sound.unlock();
    const p = this.play;
    if (!p || this.g.watching || performance.now() < this.dizzyUntil) return;
    for (const j of p.tally.press(lane, this.songT(ts))) this.judged(j, true);
  }

  release(lane, ts) {
    this.held[lane] = Math.max(0, this.held[lane] - 1);
    if (this.held[lane]) return;
    const p = this.play;
    if (!p) return;
    const stop = p.sounding.get(lane);
    for (const j of p.tally.release(lane, this.songT(ts))) {
      this.judged(j, false);
      // (Let go early: the note stops.)
      if (j.grade === MISS) stop?.();
    }
    p.sounding.delete(lane);
  }

  // A note judged (judge.js): what it looks and sounds like.
  judged(j, pressed) {
    const p = this.play;
    const item = p.chart.items[j.item];
    const note = p.chart.notes[item.note];
    if (!item.tail) this.lanes.judged(j.grade, note.lane);
    else if (j.grade === MISS) this.lanes.judged(MISS, note.lane);
    if (j.grade !== MISS && !item.tail && pressed) this.keysound(note, p);
    if (j.grade === MISS && pressed) this.synth?.judged(MISS);
    this.view?.hit(j.grade, p.tally.combo);
  }

  // The note played (its instrument's), as the key goes down.
  keysound(note, p) {
    if (!this.synth || !this.g.sound.ready) return;
    const tune = note.tune >= 0 ? p.song.tune[note.tune] : null;
    const voice = styleLead(p.song);
    const d = tune ? tune.d / 1000 : 0.35;
    const stop = this.synth.note(voice, note.n, this.g.sound.ctx.currentTime, d, 0.95);
    if (note.hold) p.sounding.set(note.lane, stop);
  }

  // ------------------------------------------------ the island's news

  // What happened, for everyone (room.js: t 'gx').
  news(msg) {
    switch (msg.k) {
      case 'call':
        if (!Number.isInteger(msg.s) || !Number.isFinite(msg.at)) break;
        this.state = 'play';
        this.cur = msg.s;
        this.start = msg.at;
        if (Number.isInteger(msg.hearts)) this.hearts = msg.hearts;
        this.begin(msg.s, msg.at);
        // (The boss's first words, while its song counts in.)
        if (this.songs[msg.s - 1]?.boss && this.story?.boss) bossSays(this.g, this.story.boss, 'before');
        break;
      case 'wait':
        this.state = 'wait';
        if (Number.isInteger(msg.s)) this.cur = msg.s;
        if (Number.isFinite(msg.go)) this.goAt = msg.go;
        this.panel();
        break;
      case 'idle':
        this.state = 'idle';
        this.stopAll();
        this.play = null;
        this.panel();
        break;
      case 'end':
        this.ended(msg);
        break;
      case 'down':
        this.bossDown(msg);
        break;
      case 'heal':
        if (Number.isInteger(msg.hearts)) this.hearts = msg.hearts;
        this.view?.bossHeal();
        break;
      case 'chests':
        this.chestRows(msg.c);
        break;
      case 'chest':
        this.chestOpened(msg);
        break;
      default:
        break;
    }
  }

  // Twice a second: the clock, how everyone is doing, the boss's hearts.
  ticked(msg) {
    this.tick(msg.c);
    if (Array.isArray(msg.l)) this.live = msg.l;
    if (Number.isInteger(msg.h)) {
      if (this.hearts !== null && msg.h < this.hearts) this.view?.bossHit();
      this.hearts = msg.h;
    }
  }

  // A song over (gig.js finish): got right, or to go again.
  ended(msg) {
    const p = this.play;
    if (p) p.ended = true;
    this.stopAll();
    const row = (msg.board ?? []).find((r) => r?.[0] === this.g.pid);
    const spec = this.songs[(msg.s ?? this.cur) - 1];
    const lines = [];
    if (msg.ok) {
      lines.push(h2(`${spec?.icon ?? '🎵'} ${spec?.name ?? 'The song'}: got it right! ⭐`));
      this.synth?.crowd(true);
      this.view?.cheer(true);
    } else if (msg.encore) {
      lines.push(h2(`🔁 Encore! ${spec?.name ?? 'The boss'} wants to go again — as good as new.`));
      this.synth?.crowd(false);
      if (this.story?.boss) bossSays(this.g, this.story.boss, 'again');
    } else {
      lines.push(h2(`So close! ${spec?.icon ?? '🎵'} ${spec?.name ?? 'The song'} once more — get the meter past the ⭐.`));
      this.synth?.crowd(false);
      this.view?.cheer(false);
    }
    if (row) {
      const [, pct, best, perfect, great, good, miss] = row;
      lines.push(line(`🎵 ${pct}% · best combo ${best} · PERFECT ${perfect} · GREAT ${great} · GOOD ${good} · MISS ${miss}`));
    }
    const others = (msg.board ?? []).filter((r) => r?.[0] !== this.g.pid);
    for (const r of others.slice(0, 5)) {
      const name = this.g.players.get(r[0])?.name ?? 'A friend';
      lines.push(line(`${name}: ${r[1]}% · best combo ${r[2]}`, 'muted'));
    }
    this.result = lines;
    if (msg.ok && Number.isInteger(msg.s)) this.done.add(msg.s);
    this.panel();
  }

  // The boss's last heart off: it stops, and the stage is all but won.
  bossDown(msg) {
    this.hearts = 0;
    const p = this.play;
    if (p) p.ended = true;
    this.stopAll();
    this.synth?.crowd(true);
    this.view?.bossDown();
    if (this.story?.boss) bossSays(this.g, this.story.boss, 'after');
    const who = this.g.players.get(msg.pid);
    const spec = this.songs.at(-1);
    this.result = [h2(`${spec?.icon ?? '🎼'} ${spec?.name ?? 'The boss'} gives in! ${who && !who.me ? `${who.name} played the last note.` : 'You played the last note!'}`)];
    this.panel();
  }

  // A song got right (room.js: t 'song'), or with won, the boss's.
  song(msg) {
    if (Number.isInteger(msg.id)) this.done.add(msg.id);
    this.g.emit('adventure');
  }

  // Knocked by a note missed in the boss's song (room.js gigOp): your HP,
  // and out of it, a moment out.
  bumped(msg) {
    const g = this.g;
    if (msg.pid !== g.pid) {
      const p = g.players.get(msg.pid);
      if (p) p.dizzy = msg.dizzy === true;
      return;
    }
    g.setHp(msg);
    if (msg.dizzy) {
      this.dizzyUntil = performance.now() + 4000;
      g.dizzy = true;
      g.sound.play('dizzy');
      g.emit('dizzy', true);
    }
  }

  // Back on your feet (room.js sendHome, with all your HP).
  home() {
    this.dizzyUntil = 0;
    this.g.dizzy = false;
    this.g.emit('dizzy', false);
  }

  // How each song is going (gig.js pack: [id, done]).
  rows(rows) {
    for (const row of Array.isArray(rows) ? rows : []) {
      if (Array.isArray(row) && Number.isInteger(row[0]) && row[1]) this.done.add(row[0]);
    }
  }

  // ------------------------------------------------ treasure chests

  // Where they are, as the island says: [spot, golden, open] each. quiet: as
  // you arrive.
  chestRows(rows, quiet = false) {
    const list = Array.isArray(rows) ? rows.filter((r) => Array.isArray(r) && GIG_CHEST_SPOTS[r[0]]).slice(0, GIG_CHEST_SPOTS.length) : [];
    this.chests = new Map(list.map(([i, gold, open]) => [i, { gold: gold === 1, open: open === 1 }]));
    const fresh = this.view?.chests(list) ?? [];
    if (quiet) return;
    for (const i of fresh) {
      const top = this.view.chestTop(i);
      this.g.renderer.effects.sparkles(top.x, top.y, top.z, 14, ['#ffd84d', '#fff3b0', '#ffffff']);
    }
  }

  // The one the chest button opens: the golden one, with a golden key for it;
  // else a wooden one, with a key; else (no key that fits) the golden one or
  // any, for the window to say how to come by a key. [spot, chest], or null
  // with none shut.
  chestFor() {
    const { keys, gkeys } = this.g.profile.data;
    const shut = [...this.chests].filter(([, c]) => !c.open);
    const gold = shut.find(([, c]) => c.gold);
    const wood = shut.find(([, c]) => !c.gold);
    return (gkeys > 0 && gold) || (keys > 0 && wood) || gold || wood || null;
  }

  // The chest button: that one tried, as Q by a chest on an island is (game.js
  // useChest): opened with the key it takes, or a window saying how to come by
  // one (and offering a key quiz waiting for you).
  chestTry() {
    const g = this.g;
    if (g.watching) return;
    g.sound.unlock();
    const pick = this.chestFor();
    if (!pick) return;
    const [i, c] = pick;
    const spot = GIG_CHEST_SPOTS[i];
    g.chestTarget = { gig: i, x: spot.x, y: spot.y, z: spot.z, open: false, gold: c.gold };
    g.useChest();
    g.chestTarget = null;
  }

  // Somebody opened one: its lid flies up, its treasure bursts out and flies to
  // them, and if it was you, the treasure is yours.
  chestOpened(m) {
    const g = this.g;
    const c = this.chests.get(m.i);
    const spot = GIG_CHEST_SPOTS[m.i];
    if (!c || !spot || c.open) return;
    c.open = true;
    this.view?.openChest(m.i);
    g.treasureBurst(spot.x, spot.y, spot.z, c.gold);
    const gig = this;
    setTimeout(() => {
      if (g.gig === gig) g.treasureTaken(spot.x, spot.y, spot.z, m.pid, c.gold);
    }, CHEST_TAKE_MS);
    if (m.pid === g.pid) g.chestWon(c.gold, this.view?.chestTop(m.i) ?? { x: spot.x, y: spot.y + 1, z: spot.z });
  }

  // What the chest button says while no song is on — whether the key it
  // takes is yours, and how many of each you have — or null with no chest
  // shut on the stage (or a song on).
  chestRow() {
    if (this.state === 'play' && !this.play?.ended) return null;
    const pick = this.chestFor();
    if (!pick) return null;
    const { keys, gkeys } = this.g.profile.data;
    const { gold } = pick[1];
    const fits = gold ? gkeys > 0 : keys > 0;
    return {
      label: fits ? (gold ? '👑 Open the golden chest!' : '🧰 Open a treasure chest') : `🔒 ${gold ? 'The golden chest' : 'A treasure chest'}`,
      have: `🔑 ${keys}  👑 ${gkeys}`,
      can: !this.g.watching,
      gold: fits && gold,
    };
  }

  // The chest button shown as it should be now (each frame: keys come from
  // quizzes whenever they are answered).
  chestPanel() {
    const row = this.chestRow();
    const said = row ? `${row.label}|${row.have}|${row.can}` : '';
    if (said === this.chestSaid) return;
    this.chestSaid = said;
    this.lanes.showChest(row);
  }

  // ▶ and how the last song went.
  panel() {
    if (this.g.adventure?.won) {
      this.lanes.showPanel(null, this.result);
      return;
    }
    const spec = this.songs[this.cur - 1];
    const go = this.state === 'wait' ? { can: !this.g.watching, label: this.goLabel(spec) } : null;
    this.lanes.showPanel(go, this.state === 'play' && !this.play?.ended ? null : this.result);
  }

  goLabel(spec) {
    const left = Math.max(0, Math.ceil((this.goAt - this.clock()) / 1000));
    const n = this.cur;
    const label = spec ? `${spec.boss ? `${spec.icon} The boss: ${spec.name}!` : `Next: ${spec.icon} ${spec.name}`} — song ${n} of ${this.songs.length}` : '';
    return `${label}. Press ▶${this.g.touch ? '' : ' (or Space)'} to start${left > 0 ? `, or it starts by itself in ${left} s` : ''}.`;
  }

  // ------------------------------------------------ each frame

  update(dt, input) {
    const g = this.g;
    g.env.time = advanceTime(g.env.time, dt, g.env.mode);
    g.touch = input.touchMode;
    const p = this.play;
    if (p && !p.ended) {
      this.sound();
      const t = this.songT();
      for (const j of p.tally.tick(t)) this.judged(j, false);
      this.send();
      if (t > p.chart.ms + 1200) p.ended = true;
    }
    if (this.state === 'wait') {
      const label = this.goLabel(this.songs[this.cur - 1]);
      if (this.lanes.goText.textContent !== label) this.lanes.goText.textContent = label;
    }
    this.chestPanel();
    this.pose(dt);
    this.hidePets();
    this.lanes.draw(this.drawState());
    g.loot.update(dt);
    g.updateAdventure(dt);
    g.selfVisible(true);
    g.renderer.frame(dt, { gig: this.viewState(), focus: this.body });
    g.sound.wind(0);
    g.sound.fireLoop(0);
  }

  // The band's notes coming up, put on the audio clock to be heard on time.
  sound() {
    const sound = this.g.sound;
    if (!sound.ready || !sound.ctx || sound.offline) return;
    if (!this.synth) this.synth = new GigSynth(sound, SONGS[this.play.key]?.style);
    this.synth.level();
    const ctx = sound.ctx;
    const perf = performance.now();
    const ts = ctx.getOutputTimestamp?.();
    const sample = ts && ts.contextTime > 0 && ts.performanceTime > 0 ? ts.contextTime - ts.performanceTime / 1000 : ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - perf / 1000;
    if (this.aOff === null || Math.abs(sample - this.aOff) > 0.05) this.aOff = sample;
    else this.aOff += (sample - this.aOff) * 0.05;
    const p = this.play;
    const t = this.songT(perf);
    const events = p.song.events;
    const playing = !this.g.watching && perf >= this.dizzyUntil;
    while (p.next < events.length && events[p.next].t <= t + AHEAD_MS) {
      const e = events[p.next++];
      if (e.t < t - 40) continue;
      // (The notes someone plays are theirs to play.)
      if (e.part === 'lead' && playing && p.charted.has(e.i)) continue;
      const at = this.aOff + (e.t + p.start - this.offset) / 1000;
      if (e.part === 'drum') this.synth.drum(e.n, at, e.v);
      else this.synth.note(e.voice, e.n, at, e.d / 1000, e.v);
    }
  }

  // The grades so far, to the island.
  send() {
    const p = this.play;
    const now = performance.now();
    if (now - p.sentAt < SEND_MS || this.g.watching) return;
    const n = p.tally.take();
    if (!n.length) return;
    p.sentAt = now;
    this.g.send({ t: 'gig', op: 'hit', s: p.s, at: p.start, n, c: p.tally.combo });
  }

  // What the lanes are to show (lanes.js draw).
  drawState() {
    const p = this.play;
    const on = p && !p.ended ? p : null;
    const t = on ? this.songT() : null;
    let count = null;
    let banner = null;
    let trick = null;
    let beatPhase = 0;
    if (on) {
      const beats = on.song.beats;
      const i = lastAt(beats, t);
      const b = beats[i];
      if (b) {
        const next = beats[i + 1]?.t ?? b.t + 500;
        beatPhase = Math.max(0, Math.min(1, (t - b.t) / Math.max(1, next - b.t)));
        if (b.count) {
          const k = beats.filter((x) => x.count).indexOf(b);
          const of = beats.filter((x) => x.count).length;
          count = k === of - 1 ? 'Go!' : String(of - 1 - k);
        }
      } else if (t < 0 && t > -LEAD_MS) count = 'Ready…';
      const part = on.chart.parts.find((x) => t >= x.t && t < x.t + x.ms);
      if (part?.ghost) banner = { text: `${on.spec.icon} Listen…`, color: '#e2d4ff' };
      else if (part?.answer) {
        trick = part.trick;
        banner = t - part.t < 1400 ? { text: trick ? TRICK_WORDS[trick] : 'Your turn! Play it back!', color: '#ffe45e' } : null;
      }
      if (performance.now() < this.dizzyUntil) banner = { text: '💫 Out of HP! Back in a moment…', color: '#ff9db0' };
    }
    const friends = this.live
      .filter((r) => Array.isArray(r) && r[0] !== this.g.pid)
      .map((r) => [this.g.players.get(r[0])?.name ?? 'Friend', r[1] | 0]);
    const lanes = this.held.map((n) => n > 0);
    return {
      t,
      chart: on?.chart ?? null,
      noteState: on ? (i) => this.noteState(on, i) : null,
      look: (LOOK[this.tier] ?? 1500) / (trick === 'fast' ? 2 : 1),
      lanes,
      beats: on?.song.beats ?? null,
      beatPhase,
      count,
      banner,
      trick,
      meter: on ? on.tally.meter : null,
      goal: this.goal,
      progress: on ? t / on.song.ms : null,
      title: on ? `${on.spec.icon} ${on.spec.name}` : null,
      combo: on ? on.tally.combo : 0,
      hearts: on?.boss && this.hearts !== null ? [this.hearts, BOSS_HEARTS] : null,
      boss: on?.boss ? on.spec.icon : '',
      touch: this.g.touch,
      friends,
    };
  }

  // How a note of the chart is going for you: 0 still to come, 1 played (and
  // held, for a long one), 2 missed.
  noteState(p, i) {
    const cache = (p.state ??= { at: -1, map: null });
    if (cache.at !== p.tally.points + p.tally.counts[MISS] * 1000) {
      cache.at = p.tally.points + p.tally.counts[MISS] * 1000;
      const map = new Int8Array(p.chart.notes.length);
      p.chart.items.forEach((it, k) => {
        if (it.tail) return;
        const gr = p.tally.grades[k];
        map[it.note] = gr === -1 ? 0 : gr === MISS || gr === -2 ? 2 : 1;
      });
      cache.map = map;
    }
    return cache.map[i];
  }

  // What the stage is to show (render/gig/view.js frame).
  viewState() {
    const p = this.play && !this.play.ended ? this.play : null;
    const t = p ? this.songT() : null;
    let phase = 0;
    let bpm = 100;
    let calling = false;
    if (p) {
      const beats = p.song.beats;
      const i = lastAt(beats, t);
      const b = beats[i];
      const next = beats[i + 1];
      if (b && next) {
        phase = Math.max(0, Math.min(1, (t - b.t) / (next.t - b.t)));
        bpm = 60000 / (next.t - b.t);
      }
      calling = Boolean(p.chart.parts.find((x) => x.ghost && t >= x.t && t < x.t + x.ms));
    }
    return { t, phase, bpm, playing: Boolean(p), calling, energy: p ? Math.min(1, p.tally.combo / 30) : 0, hearts: this.hearts, boss: p?.boss ?? false };
  }

  // Everyone on the stage, in a row facing out, bouncing to the beat.
  pose(dt) {
    const g = this.g;
    const all = [...g.players.values()].filter((p) => p.avatar).sort((a, b) => (a.me ? -1 : b.me ? 1 : a.id - b.id));
    const n = all.length;
    const v = this.viewState();
    all.forEach((p, i) => {
      const a = p.avatar;
      const at = this.view?.spot(i, n) ?? { x: 16 + (i - (n - 1) / 2) * 1.6, y: 2, z: 18, yaw: 0 };
      const dizzy = p.me ? performance.now() < this.dizzyUntil : p.dizzy;
      const bounce = v.playing && !dizzy ? Math.abs(Math.sin(v.phase * Math.PI)) * 0.1 : 0;
      a.root.position.set(at.x, at.y + bounce, at.z);
      a.root.rotation.set(0, at.yaw, 0);
      a.root.visible = true;
      if (a.shadow) a.shadow.visible = false;
      this.flipUpdate(p.id, a, dt, dizzy ? ANIM.dizzy : ANIM.idle);
      p.seated = false;
      if (p.me) Object.assign(this.body, { x: at.x, y: at.y, z: at.z });
    });
    for (const p of g.players.values()) if (p.bubble && (p.bubble.left -= dt) <= 0) p.bubble = null;
  }

  flipUpdate(id, a, dt, anim) {
    const acc = (this.flip.get(id) ?? 0) + dt;
    if (acc < 1 / FLIP_FPS) {
      this.flip.set(id, acc);
      return;
    }
    this.flip.set(id, 0);
    a.update(acc, anim, 0);
  }

  // Pets wait at home: there is no room for them on the stage.
  hidePets() {
    for (const pet of this.g.pets.values()) {
      if (!pet.model) continue;
      pet.model.group.visible = false;
      if (pet.model.shadow) pet.model.shadow.visible = false;
    }
  }

  // Where something h over someone's head is.
  over(p, hgt) {
    const a = p.avatar.root.position;
    return { x: a.x, y: a.y + hgt, z: a.z };
  }

  // The songs got right so far, and all of them.
  get songsDone() {
    return this.g.adventure?.won ? this.songs.length : this.done.size;
  }

  get songsAll() {
    return this.songs.length;
  }

  // Nothing to bop on a stage.
  attack() {}
}

// What plays the tune of a song (its band's lead: band.js STYLES), for the
// notes someone plays.
function styleLead(song) {
  const lead = { calypso: 'steel', folk: 'flute', march: 'brass', disco: 'synth', organ: 'organ' };
  return lead[song.song.style] ?? 'steel';
}

// The last of a list sorted by t at or before t (or -1).
function lastAt(list, t) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

function h2(text) {
  const el = document.createElement('div');
  el.className = 'gig-result-title';
  el.textContent = text;
  return el;
}

function line(text, cls = '') {
  const el = document.createElement('div');
  el.className = `gig-result-line ${cls}`.trim();
  el.textContent = text;
  return el;
}
