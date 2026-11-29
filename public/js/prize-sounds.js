// The sounds of the isle's prizes shown over the whole screen (ui-prizes.js): light
// gathering, the ticket to the next episode (ta-da!), a golden key, a stage's
// trophy, a cheer for whoever helped the most, a twinkle, and coins counted in.
// Made as they are heard (sound.js tone and noise).
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

export const PRIZE_SOUNDS = {
  // Light gathering, rising to the moment it comes: secs long.
  'prize-rise': (s, o) => {
    const d = Math.max(0.4, o.secs ?? 1.3);
    s.noise(d, { type: 'bandpass', freq: 500, sweep: 6500, q: 0.9, gain: 0.14, attack: d * 0.9 });
    s.tone(110, { attack: d * 0.9, decay: 0.12, gain: 0.16, slide: 330, slideTime: d });
    const steps = Math.round(d * 11);
    for (let i = 0; i < steps; i++) s.tone(NOTE(60 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i % 10] + 12 * Math.floor(i / 10)), { at: (i / steps) * d, decay: 0.14, gain: 0.02 + 0.04 * (i / steps), type: 'triangle' });
  },
  // Ta-DA: a cymbal, brass and a run of bells, for the ticket.
  'prize-ticket': (s) => {
    s.noise(1.8, { type: 'highpass', freq: 5200, gain: 0.12 });
    s.noise(0.3, { type: 'lowpass', freq: 2000, sweep: 260, gain: 0.3 });
    s.tone(65, { decay: 0.9, gain: 0.5, slide: 40 });
    for (const n of [67, 71, 74]) s.tone(NOTE(n), { type: 'sawtooth', decay: 0.13, gain: 0.03 });
    for (const n of [60, 64, 67, 72]) s.tone(NOTE(n), { at: 0.17, type: 'sawtooth', attack: 0.02, decay: 1.7, gain: 0.028, vibrato: 3 });
    for (const n of [72, 76, 79, 84]) s.tone(NOTE(n), { at: 0.17, type: 'triangle', attack: 0.01, decay: 1.9, gain: 0.07 });
    [84, 88, 91, 96, 100, 103].forEach((n, i) => s.tone(NOTE(n), { at: 0.32 + i * 0.07, decay: 0.7, gain: 0.05, type: 'triangle' }));
    s.noise(1.4, { at: 0.3, type: 'highpass', freq: 7500, gain: 0.06 });
  },
  // A golden key: a deep bong, a bell-like clink of gold and a sparkling run.
  'prize-key': (s) => {
    s.tone(58, { decay: 1.3, gain: 0.5, slide: 36 });
    s.noise(0.5, { type: 'lowpass', freq: 3000, sweep: 200, gain: 0.25 });
    for (const [k, g, d] of [[1, 0.11, 1.6], [2.76, 0.05, 1.1], [5.4, 0.03, 0.7]]) s.tone(NOTE(79) * k, { at: 0.05, decay: d, gain: g, type: k > 2 ? 'sine' : 'triangle' });
    [79, 83, 86, 91, 95, 98, 103].forEach((n, i) => s.tone(NOTE(n), { at: 0.22 + i * 0.06, decay: 0.55, gain: 0.05, type: 'triangle' }));
    for (const n of [67, 71, 74, 79]) s.tone(NOTE(n), { at: 0.2, attack: 0.25, decay: 1.8, gain: 0.035, type: 'triangle', vibrato: 4 });
    s.noise(1.8, { at: 0.2, type: 'highpass', freq: 7000, gain: 0.07 });
  },
  // A stage won: its trophy up, to a fanfare.
  'prize-trophy': (s) => {
    s.tone(62, { decay: 1, gain: 0.5, slide: 38 });
    s.noise(1.5, { type: 'highpass', freq: 5000, gain: 0.1 });
    [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36]].forEach(([n, at]) => s.tone(NOTE(n), { at, decay: at > 0.3 ? 1.6 : 0.16, gain: 0.12, type: 'triangle' }));
    for (const n of [60, 64, 67, 72]) s.tone(NOTE(n), { at: 0.36, type: 'sawtooth', attack: 0.03, decay: 1.5, gain: 0.024, vibrato: 3 });
    [84, 88, 91, 96].forEach((n, i) => s.tone(NOTE(n), { at: 0.5 + i * 0.08, decay: 0.6, gain: 0.045 }));
  },
  // You helped the most: a stamp, and a cheer of bells.
  'prize-best': (s) => {
    s.tone(90, { decay: 0.3, gain: 0.45, slide: 50 });
    s.noise(0.12, { type: 'lowpass', freq: 1500, gain: 0.3 });
    [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => s.tone(NOTE(n), { at: 0.12 + i * 0.09, decay: i === 6 ? 1 : 0.18, gain: 0.1, type: 'triangle' }));
    s.noise(1, { at: 0.5, type: 'highpass', freq: 6500, gain: 0.06 });
  },
  'prize-twinkle': (s) => {
    [96, 100, 103].forEach((n, i) => s.tone(NOTE(n), { at: i * 0.06, decay: 0.35, gain: 0.03 }));
  },
  // A coin counted in: a step higher each (n), quieter than picking one up.
  'prize-count': (s, o) => {
    const n = Math.min(14, Math.max(0, o.n ?? 0));
    s.tone(NOTE(84 + n), { decay: 0.06, gain: 0.035, type: 'square' });
    s.tone(NOTE(96 + n), { at: 0.03, decay: 0.12, gain: 0.015 });
  },
};
