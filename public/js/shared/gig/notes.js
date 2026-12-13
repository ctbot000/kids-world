// Tunes for Melody Isle (the isle's ninth episode, gig.js), written down the
// way a musician jots one: a note's letter (c d e f g a b, with # for sharp
// or b for flat after it: f#, bb, eb), then how long it is — 1 a whole note,
// 2 a half, 4 a quarter, 8 an eighth, 16 a sixteenth, a dot for half as long
// again — which stays the same for the notes after it until another is
// written. Each note is put in whichever octave is nearest the note before
// it (within a fourth, counting by letters: from c, f goes up and g goes
// down), and ' (or ,) moves it an octave up (or down) from there. r is a
// rest, a ~ after a note holds it on into the next (the same note again),
// and | is a bar line, where the bar so far must have just the right number
// of beats in it, or the tune is wrong.
//
// Chords go bar by bar too: | between bars, one or more chords in each (more
// share the bar out evenly): C, Am, G7, F#m, Bb, Cmaj7, Bdim, Dsus4, C6.

const LETTERS = 'cdefgab';
const SEMI = [0, 2, 4, 5, 7, 9, 11];

// How long each written length is, in beats (a quarter note's).
const LENGTHS = { 1: 4, 2: 2, 4: 1, 8: 0.5, 16: 0.25, 32: 0.125 };

// A tune (text) as its notes, from a note before it (from: a MIDI number;
// the first note is put nearest it), in bars of meter beats each:
// [{ at (beats from its start), beats, n (MIDI) }] — no rests — and how
// many beats it all lasts. Throws on anything it cannot read, and on a bar
// that does not add up.
export function parseTune(text, { from = 60, meter = 4 } = {}) {
  const notes = [];
  let at = 0;
  let barStart = 0;
  let bar = 1;
  let length = 1;
  // The note before, as a letter (0-6) and an octave, for the next to go
  // nearest to.
  let prev = { letter: 0, octave: 4 };
  {
    const pc = ((from % 12) + 12) % 12;
    const letter = SEMI.reduce((best, s, i) => (Math.abs(s - pc) < Math.abs(SEMI[best] - pc) ? i : best), 0);
    prev = { letter, octave: Math.floor(from / 12) - 1 };
  }
  let tie = false;
  const fail = (token, why) => {
    throw new Error(`bar ${bar}: ${why} (${token})`);
  };
  for (const token of text.split(/\s+/).filter(Boolean)) {
    if (token === '|') {
      const got = at - barStart;
      if (Math.abs(got - meter) > 1e-6) fail(token, `${got} beats in a bar of ${meter}`);
      barStart = at;
      bar++;
      continue;
    }
    const m = /^([a-gr])(#|b(?=[,'0-9.~]|$))?([',]*)(1|2|4|8|16|32)?(\.{0,2})(~?)$/.exec(token);
    if (!m) fail(token, 'not a note');
    const [, name, acc, marks, len, dots, tied] = m;
    if (len) length = LENGTHS[len];
    const beats = length * (dots.length === 2 ? 1.75 : dots.length === 1 ? 1.5 : 1);
    if (name === 'r') {
      if (tie) fail(token, 'a tie into a rest');
      at += beats;
      continue;
    }
    const letter = LETTERS.indexOf(name);
    // Nearest by letters: up to three steps up, else down.
    const up = (letter - prev.letter + 7) % 7;
    let octave = prev.octave + (up <= 3 ? (prev.letter + up >= 7 ? 1 : 0) : prev.letter - (7 - up) < 0 ? -1 : 0);
    for (const c of marks) octave += c === "'" ? 1 : -1;
    prev = { letter, octave };
    const n = 12 * (octave + 1) + SEMI[letter] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
    if (tie) {
      const last = notes.at(-1);
      if (!last || last.n !== n) fail(token, 'a tie to another note');
      last.beats += beats;
    } else notes.push({ at, beats, n });
    tie = tied === '~';
    at += beats;
  }
  if (Math.abs(at - barStart) > 1e-6) {
    bar = `${bar} (the last)`;
    fail('', `${at - barStart} beats in a bar of ${meter}: end it with |`);
  }
  if (tie) throw new Error('a tie at the very end');
  return { notes, beats: at, bars: Math.round(at / meter) };
}

// Chords: the semitones over the root of each kind.
const QUALITIES = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  7: [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  aug: [0, 4, 8],
  sus4: [0, 5, 7],
  6: [0, 4, 7, 9],
};
const ROOTS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// A chord's name as its root (0-11) and the semitones over it.
export function parseChord(name) {
  const m = /^([A-G])(#|b)?(m7|maj7|m|7|dim7|dim|aug|sus4|6)?$/.exec(name);
  if (!m) throw new Error(`not a chord: ${name}`);
  const root = (ROOTS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  return { name, root, tones: QUALITIES[m[3] ?? ''] };
}

// Chords bar by bar (text), each bar meter beats long: [{ at, beats, root,
// tones, name }], and how many bars there are.
export function parseChords(text, { meter = 4 } = {}) {
  const bars = text
    .split('|')
    .map((b) => b.trim())
    .filter(Boolean);
  const chords = [];
  bars.forEach((bar, i) => {
    const names = bar.split(/\s+/);
    const each = meter / names.length;
    names.forEach((name, k) => chords.push({ at: i * meter + k * each, beats: each, ...parseChord(name) }));
  });
  return { chords, bars: bars.length };
}

// A MIDI number as a name, for anyone reading a tune back: C4 is 60.
export function noteName(n) {
  return `${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}
