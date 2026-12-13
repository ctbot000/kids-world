// Which notes of a song are for playing (Melody Isle, gig.js): the notes
// that fall down the four lanes, picked from the tune (band.js) for a
// chapter's tier, 1 to 5: the first chapter's are on the beat and far
// apart, the last's quick, with notes to hold and two at once. A note left
// out is still heard: the band plays it. Every page and the island chart a
// song the same way, so a note is known everywhere by its number.
import { arrange } from './band.js';

export const LANES = 4;

// By tier: the shortest note to play (beats: one off that grid is the
// band's), the least time between two notes (ms), whether long notes are
// held, and where two notes come at once (1: as a phrase begins; 2: on every
// first beat of a bar).
export const TIERS = [
  null,
  { grid: 1, gap: 450, holds: false, doubles: 0 },
  { grid: 0.5, gap: 300, holds: true, doubles: 0 },
  { grid: 0.5, gap: 240, holds: true, doubles: 1 },
  { grid: 0.5, gap: 200, holds: true, doubles: 2 },
  { grid: 0.25, gap: 170, holds: true, doubles: 2 },
];

// A note this many beats long (or longer) is held, from tier 2 on, for this
// much of it.
const HOLD_BEATS = 2;
const HOLD_PART = 0.85;

// The tricks each boss plays on the lanes in the second half of its song
// (Lord Humdrum plays them all, in turn): shaking them, the lights out (the
// notes show only near the line), notes twice as quick, the lanes the other
// way round.
const TRICKS = { bongo: ['shake'], hoot: ['dark'], oompah: ['fast'], static: ['mirror'], humdrum: ['shake', 'dark', 'fast', 'mirror'] };

const cache = new Map();

// A song's chart at a tier: { key, tier, ms, notes: [{ t (ms from the
// count-in), lane (0-3), n (MIDI: what it plays), voice, hold (ms, for a
// note held down), ghost (a boss's call: shown, never played), double (the
// second of two at once), tune (the band's note it is, or -1) }], items
// (what is judged: [{ note, tail (a held note's end), t }] — a note's
// number in every message about it), parts ([{ t, ms, ghost, answer,
// trick }]) }.
export function chart(key, tier) {
  const id = `${key}/${tier}`;
  if (cache.has(id)) return cache.get(id);
  const song = arrange(key);
  const T = TIERS[Math.max(1, Math.min(5, tier | 0))];
  const meter = song.meter;
  const notes = [];
  const answers = song.parts.filter((p) => p.answer).length;
  let answered = 0;
  let last = -Infinity;
  const parts = song.parts.map((part, pi) => {
    const tune = song.tune.map((n, i) => ({ ...n, i })).filter((n) => n.part === pi);
    const kept = pick(tune, T, meter, part.call ? -Infinity : last);
    if (!part.call && kept.length) last = kept.at(-1).t;
    let trick = null;
    if (part.answer) {
      const list = TRICKS[song.song.boss] ?? [];
      const k = answered - Math.floor(answers / 2);
      if (k >= 0 && list.length) trick = list[k % list.length];
      answered++;
    }
    const lanes = laneOf(kept, meter);
    for (const n of kept) {
      let lane = lanes.get(n);
      if (trick === 'mirror') lane = LANES - 1 - lane;
      const note = { t: n.t, lane, n: n.n, ghost: part.call, tune: n.i };
      if (T.holds && n.beats >= HOLD_BEATS) note.hold = Math.round(n.d * HOLD_PART);
      notes.push(note);
      const pos = n.at % meter;
      const phraseStart = pos === 0 && Math.floor(n.at / meter) % 2 === 0;
      if ((T.doubles === 1 && phraseStart) || (T.doubles === 2 && pos === 0)) notes.push({ t: n.t, lane: -1, n: n.n - 12, ghost: part.call, tune: -1, double: true, of: note });
    }
    return { t: part.t, ms: part.ms, ghost: part.call, answer: part.answer, trick };
  });
  // The second of two at once goes where nothing else is then.
  notes.sort((a, b) => a.t - b.t || (a.double ? 1 : 0) - (b.double ? 1 : 0));
  const busy = new Array(LANES).fill(-Infinity);
  const out = [];
  for (const n of notes) {
    if (n.double) {
      const want = [(n.of.lane + 2) % LANES, (n.of.lane + 1) % LANES, (n.of.lane + 3) % LANES];
      const lane = want.find((l) => busy[l] < n.t - T.gap);
      if (lane === undefined) continue;
      n.lane = lane;
      delete n.of;
    }
    busy[n.lane] = n.t + (n.hold ?? 0);
    out.push(n);
  }
  out.sort((a, b) => a.t - b.t || a.lane - b.lane);
  const items = [];
  out.forEach((n, note) => {
    if (n.ghost) return;
    items.push({ note, tail: false, t: n.t });
    if (n.hold) items.push({ note, tail: true, t: n.t + n.hold });
  });
  items.sort((a, b) => a.t - b.t || a.note - b.note);
  const result = { key, tier, ms: song.ms, notes: out, items, parts };
  cache.set(id, result);
  return result;
}

// How strong a beat a note is on, by where it is in its bar.
function strength(at, meter) {
  const pos = at % meter;
  if (pos === 0) return 5;
  if (meter === 4 && pos === 2) return 4;
  if (pos % 1 === 0) return 3;
  if (pos % 0.5 === 0) return 2;
  if (pos % 0.25 === 0) return 1;
  return 0;
}

// The notes of a part to play: those on the tier's grid, the strongest
// first, none nearer another (or the last before them, at `after`) than the
// tier's gap.
function pick(tune, T, meter, after) {
  const onGrid = tune.filter((n) => Math.abs(n.at / T.grid - Math.round(n.at / T.grid)) < 1e-6);
  const order = [...onGrid].sort((a, b) => strength(b.at, meter) - strength(a.at, meter) || b.beats - a.beats || a.t - b.t);
  const kept = [];
  for (const n of order) {
    if (n.t - after < T.gap) continue;
    if (kept.some((k) => Math.abs(k.t - n.t) < T.gap)) continue;
    kept.push(n);
  }
  return kept.sort((a, b) => a.t - b.t);
}

// Lanes for a part's notes, two bars at a time: the lowest note to the
// left, the highest to the right, and a step up or down never in the same
// lane. A phrase all on one note goes back and forth across the middle.
function laneOf(kept, meter) {
  const lanes = new Map();
  const phrases = new Map();
  for (const n of kept) {
    const p = Math.floor(n.at / meter / 2);
    if (!phrases.has(p)) phrases.set(p, []);
    phrases.get(p).push(n);
  }
  for (const group of phrases.values()) {
    const pitches = [...new Set(group.map((n) => n.n))].sort((a, b) => a - b);
    const k = pitches.length;
    const of = (n) => {
      const r = pitches.indexOf(n);
      if (k === 2) return r + 1;
      return Math.round((r * (LANES - 1)) / (k - 1));
    };
    group.forEach((n, i) => {
      if (k === 1) return lanes.set(n, 1 + (i % 2));
      let lane = of(n.n);
      const prev = group[i - 1];
      if (prev && prev.n !== n.n && lanes.get(prev) === lane) {
        const step = n.n > prev.n ? 1 : -1;
        lane = lane + step >= 0 && lane + step < LANES ? lane + step : lane - step;
      }
      lanes.set(n, lane);
    });
  }
  return lanes;
}
