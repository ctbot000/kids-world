// How Melody Isle's bands play a song (songs.js): every note of it, on a
// clock in ms from the first click of the count-in — the tune, the bass, the
// chords and the drums, the way each band plays (STYLES). The same on every
// page and on the island, so the notes to play (chart.js) are where the
// music is. Nothing here makes a sound: the page's synth (gig/synth.js)
// plays it.
import { parseChord, parseChords, parseTune } from './notes.js';
import { SONGS } from './songs.js';

// Each band: what plays the tune, the bass and the chords, and its drums.
// boss: what each boss plays its calls on.
export const STYLES = {
  calypso: { lead: 'steel', bass: 'pluck', comp: 'marimba', kit: 'island' },
  folk: { lead: 'flute', bass: 'upright', comp: 'guitar', kit: 'folk' },
  march: { lead: 'brass', bass: 'tuba', comp: 'horns', kit: 'march' },
  disco: { lead: 'synth', bass: 'synthbass', comp: 'strings', kit: 'disco' },
  organ: { lead: 'organ', bass: 'pedal', comp: 'choir', kit: 'hall' },
};
export const BOSS_VOICE = { bongo: 'bongos', hoot: 'ocarina', oompah: 'tuba', static: 'zap', humdrum: 'organ' };

// The count-in (one bar of clicks) and the bars of band before the tune.
const INTRO_BARS = 2;

const cache = new Map();

// A song played (key: songs.js), cached: { key, song, meter, ms (how long,
// all told), events [{ t, d (ms), part ('lead', 'round', 'bass', 'comp' or
// 'drum'), n (MIDI; a drum's kind for drums), v (how loud, 0-1) }], tune
// (the tune's notes: { t, d, n, at (beats into its part), beats, bar, call,
// part (its place in the form), answer }), beats ([{ t, bar, down }]: every
// beat, for things to bounce on), parts ([{ t, ms, name, call, answer,
// bpm }]: each part of the form as it is played) }.
export function arrange(key) {
  if (cache.has(key)) return cache.get(key);
  const song = SONGS[key];
  if (!song) throw new Error(`no song ${key}`);
  const style = STYLES[song.style];
  const meter = song.meter;
  const key0 = song.key ?? 0;
  const read = {};
  for (const [name, part] of Object.entries(song.parts)) {
    const src = part.like ? song.parts[part.like] : part;
    const tune = parseTune(src.tune, { from: src.from, meter });
    const chords = parseChords(src.chords, { meter });
    if (chords.bars !== tune.bars) throw new Error(`${key}.${name}: ${tune.bars} bars of tune, ${chords.bars} of chords`);
    read[name] = { name, tune, chords, call: Boolean(part.call), answer: Boolean(part.like) };
  }
  const form = (Array.isArray(song.form) ? song.form : song.form.split('')).map((f) => {
    const [name, bpm] = f.split('@');
    if (!read[name]) throw new Error(`${key}: no part ${name}`);
    return { part: read[name], bpm: Number(bpm) || song.bpm };
  });
  const events = [];
  const tune = [];
  const beats = [];
  const parts = [];
  const round = [];
  let t = 0;
  let bar = 0;
  const msOf = (bpm) => 60000 / bpm;
  const push = (e) => events.push({ ...e, n: typeof e.n === 'number' ? e.n + (e.part === 'drum' ? 0 : key0) : e.n });

  // The count-in: a click on every beat.
  {
    const spb = msOf(form[0].bpm);
    for (let b = 0; b < meter; b++) {
      push({ t: t + b * spb, d: 80, part: 'drum', n: b === 0 ? 'stickhi' : 'stick', v: b === 0 ? 1 : 0.8 });
      beats.push({ t: t + b * spb, bar, down: b === 0, count: true });
    }
    t += meter * spb;
    bar++;
  }
  // The band on its own: the first part's first chords.
  {
    const first = form[0];
    const spb = msOf(first.bpm);
    for (let i = 0; i < INTRO_BARS; i++) {
      const chords = first.part.chords.chords.filter((c) => Math.floor(c.at / meter) === i % first.part.chords.bars).map((c) => ({ ...c, at: c.at - (i % first.part.chords.bars) * meter }));
      playBar(push, style, meter, chords, t, spb, { bar, intro: true, fill: i === INTRO_BARS - 1, lastBar: false });
      for (let b = 0; b < meter; b++) beats.push({ t: t + b * spb, bar, down: b === 0 });
      t += meter * spb;
      bar++;
    }
  }
  // The tune, part by part.
  form.forEach(({ part, bpm }, fi) => {
    const spb = msOf(bpm);
    const start = t;
    parts.push({ t: start, ms: part.tune.beats * spb, name: part.name, call: part.call, answer: part.answer, bpm });
    const voice = part.call ? BOSS_VOICE[song.boss] ?? style.lead : style.lead;
    for (const n of part.tune.notes) {
      const note = { t: start + n.at * spb, d: n.beats * spb, n: n.n + key0, at: n.at, beats: n.beats, bar: bar + Math.floor(n.at / meter), call: part.call, answer: part.answer, part: fi };
      // (The page leaves out the notes someone is playing: i is which.)
      events.push({ t: note.t, d: note.d, part: part.call ? 'call' : 'lead', n: note.n, v: n.at % meter === 0 ? 1 : 0.85, voice, i: tune.length });
      tune.push(note);
    }
    // A round: from the second time through, a second voice sings it too,
    // an octave down and a few bars behind, until the band stops.
    if (song.round && fi > 0) {
      for (const n of part.tune.notes) round.push({ t: start + (n.at + song.round * meter) * spb, d: n.beats * spb, part: 'round', n: n.n + key0 - 12, v: 0.7, voice: style.lead });
    }
    for (let i = 0; i < part.tune.bars; i++) {
      const chords = part.chords.chords.filter((c) => Math.floor(c.at / meter) === i).map((c) => ({ ...c, at: c.at - i * meter }));
      const next = form[fi + 1];
      playBar(push, style, meter, chords, t, spb, { bar, first: i === 0, fill: i === part.tune.bars - 1 && Boolean(next) && next.part.name !== part.name, call: part.call });
      for (let b = 0; b < meter; b++) beats.push({ t: t + b * spb, bar, down: b === 0 });
      t += meter * spb;
      bar++;
    }
  });
  events.push(...round.filter((e) => e.t < t));
  // The end: the last chord, held, and a crash.
  {
    const last = form.at(-1);
    const spb = msOf(last.bpm);
    const chord = song.end ? parseChord(song.end) : last.part.chords.chords.at(-1);
    playBar(push, style, meter, [{ ...chord, at: 0, beats: meter }], t, spb, { bar, lastBar: true });
    beats.push({ t, bar, down: true });
    t += meter * spb;
  }
  events.sort((a, b) => a.t - b.t);
  const out = { key, song, meter, ms: Math.round(t), events, tune, beats, parts, bpm: form[0].bpm };
  cache.set(key, out);
  return out;
}

// The chord's notes from low to high, nearest round `around` (MIDI), at most
// `count` of them.
export function voicing({ root, tones }, around = 60, count = 3) {
  const notes = tones.slice(0, count).map((s) => {
    let n = root + s;
    while (n < around - 6) n += 12;
    while (n >= around + 6) n -= 12;
    return n;
  });
  return [...new Set(notes)].sort((a, b) => a - b);
}

// The bass's root of a chord, low down (E2 to D#3).
const bassOf = (c, lo = 40) => {
  let n = c.root + lo - (lo % 12);
  while (n < lo) n += 12;
  return n;
};

// One bar of band (but the tune) at t (ms): its chords ([{ at (beats into
// the bar), beats, root, tones }]), spb ms a beat. how: { bar, intro, first
// (a part's first bar), fill (into a new part), lastBar, call (a boss is
// playing: the band holds back) }.
function playBar(push, style, meter, chords, t, spb, how) {
  const chordAt = (beat) => chords.filter((c) => c.at <= beat + 1e-6).at(-1) ?? chords[0];
  const three = meter === 3;
  const quiet = how.call ? 0.6 : 1;
  // Drums.
  const drum = (beat, kind, v = 1, d = 120) => push({ t: t + beat * spb, d, part: 'drum', n: kind, v: v * quiet });
  if (how.lastBar) {
    drum(0, style.kit === 'hall' ? 'timpani' : 'kick', 1);
    drum(0, 'crash', 1, 1800);
  } else if (three) {
    // A waltz: one on the first beat, two lighter after it.
    const light = { island: 'shaker', folk: 'tamb', march: 'snare', disco: 'clap', hall: 'tri' }[style.kit];
    drum(0, style.kit === 'hall' ? 'timpani' : 'kick', 1, style.kit === 'hall' ? 600 : 120);
    drum(1, light, 0.55);
    drum(2, light, 0.55);
    if (style.kit === 'disco') for (let b = 0; b < 3; b++) drum(b + 0.5, 'openhat', 0.5);
    if (how.first || how.intro) drum(0, 'crash', 0.5, 1400);
  } else {
    switch (style.kit) {
      case 'island':
        drum(0, 'kick', 1);
        drum(2, 'kick', 0.8);
        drum(0, 'clave', 0.7);
        drum(1.5, 'clave', 0.7);
        drum(3, 'clave', 0.7);
        for (const b of [0.5, 2.5]) drum(b, 'bongohi', 0.7);
        for (const b of [1, 3, 3.5]) drum(b, 'bongolo', 0.75);
        for (let b = 0; b < 4; b += 0.5) drum(b, 'shaker', b % 1 ? 0.45 : 0.3);
        break;
      case 'folk':
        drum(0, 'kick', 0.8);
        drum(2, 'kick', 0.6);
        drum(1, 'tamb', 0.6);
        drum(3, 'tamb', 0.6);
        for (const b of [0.5, 1.5, 2.5, 3.5]) drum(b, 'wood', 0.35);
        break;
      case 'march':
        drum(0, 'kick', 1);
        drum(2, 'kick', 0.85);
        drum(1, 'snare', 0.8);
        drum(3, 'snare', 0.8);
        if (how.first || how.intro) drum(0, 'crash', 0.7, 1400);
        if (how.fill) for (const b of [2, 2.5, 3, 3.25, 3.5, 3.75]) drum(b, 'snare', 0.55 + (b - 2) * 0.2);
        else drum(3.5, 'snare', 0.4);
        break;
      case 'disco':
        for (let b = 0; b < 4; b++) drum(b, 'kick', 1);
        drum(1, 'clap', 0.85);
        drum(3, 'clap', 0.85);
        for (let b = 0; b < 4; b += 0.5) drum(b, b % 1 ? 'openhat' : 'hat', b % 1 ? 0.55 : 0.35);
        if (how.first) drum(0, 'crash', 0.6, 1400);
        if (how.fill) for (const b of [3, 3.25, 3.5, 3.75]) drum(b, 'tom', 0.6 + (b - 3));
        break;
      default:
        // The hall: timpani, and the cymbals as a part begins.
        drum(0, 'timpani', 1, 600);
        drum(2, 'timpani', 0.7, 500);
        if (how.first || how.intro) drum(0, 'crash', 0.6, 1600);
        if (how.fill) for (let b = 2; b < 4; b += 0.25) drum(b, 'roll', 0.3 + (b - 2) * 0.25);
        break;
    }
  }
  if (how.lastBar) {
    const c = chords[0];
    push({ t, d: meter * spb, part: 'bass', n: bassOf(c), v: 1, voice: style.bass });
    for (const n of voicing(c, 62, 4)) push({ t, d: meter * spb, part: 'comp', n, v: 0.8, voice: style.comp, hold: true });
    return;
  }
  // Bass.
  const bass = (beat, len, which = 'root', v = 1) => {
    const c = chordAt(beat);
    const root = bassOf(c);
    const n = which === 'fifth' ? root + c.tones[2] - (c.tones[2] >= 7 ? 12 : 0) : which === 'octave' ? root + 12 : root;
    push({ t: t + beat * spb, d: len * spb, part: 'bass', n, v: v * quiet, voice: style.bass });
  };
  if (three) {
    bass(0, 1, 'root');
    if (style.bass === 'synthbass') {
      bass(1, 1, 'octave', 0.7);
      bass(2, 1, 'fifth', 0.7);
    }
  } else {
    switch (style.bass) {
      case 'pluck':
        bass(0, 1.4, 'root');
        bass(1.5, 0.5, 'root', 0.7);
        bass(2, 1, 'fifth', 0.85);
        bass(3, 1, 'octave', 0.7);
        break;
      case 'upright':
        bass(0, 1, 'root');
        bass(2, 1, 'fifth', 0.85);
        break;
      case 'tuba':
        bass(0, 0.8, 'root');
        bass(2, 0.8, 'fifth');
        break;
      case 'synthbass':
        for (let b = 0; b < 4; b += 0.5) bass(b, 0.4, b % 1 ? 'octave' : 'root', b % 1 ? 0.7 : 0.95);
        break;
      default:
        bass(0, 2, 'root');
        bass(2, 2, chordAt(2) === chordAt(0) ? 'fifth' : 'root', 0.85);
        break;
    }
  }
  // Chords.
  const comp = (beat, len, v = 0.7, around = 62) => {
    for (const n of voicing(chordAt(beat), around)) push({ t: t + beat * spb, d: len * spb, part: 'comp', n, v: v * quiet, voice: style.comp });
  };
  const changes = chords.map((c) => c.at);
  if (three) {
    if (style.comp === 'strings' || style.comp === 'choir') for (const at of changes) comp(at, chords.find((c) => c.at === at).beats, 0.5);
    else for (const b of [1, 2]) comp(b, 0.5, 0.55);
    if (style.comp === 'strings') for (const b of [1, 2]) comp(b, 0.25, 0.35, 67);
    return;
  }
  switch (style.comp) {
    case 'marimba':
      for (const b of [0.5, 1.5, 2.5, 3.5]) comp(b, 0.35, 0.55, 67);
      break;
    case 'guitar':
      for (let b = 0; b < 4; b++) comp(b, 0.9, b % 2 ? 0.45 : 0.6, 57);
      break;
    case 'horns':
      for (const b of [1, 3]) comp(b, 0.4, 0.6);
      break;
    case 'strings':
      for (const at of changes) comp(at, chords.find((c) => c.at === at).beats, 0.45, 64);
      for (const b of [0.5, 1.5, 2.5, 3.5]) comp(b, 0.2, 0.3, 69);
      break;
    default:
      for (const at of changes) comp(at, chords.find((c) => c.at === at).beats, 0.5, 60);
      break;
  }
}
