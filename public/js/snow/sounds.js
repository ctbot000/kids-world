// What snow sounds like in your hands (sound.js play): it crunches as it is
// scooped up, squeaks as it is squeezed, thumps where it is patted. at: how
// far away it is heard from, 1 right here, 0 not at all.
const any = (a, b) => a + Math.random() * (b - a);

// Lots of little grains giving way, one after another.
function crunch(s, { secs = 0.16, grains = 9, freq = 2600, gain = 0.1, at = 0 }) {
  for (let i = 0; i < grains; i++) {
    const t = at + (i / grains) * secs * any(0.8, 1.2);
    s.noise(any(0.014, 0.034), { at: t, type: 'bandpass', freq: freq * any(0.6, 1.5), q: 2.2, gain: gain * any(0.35, 1), attack: 0.002 });
  }
  s.noise(secs, { at, type: 'lowpass', freq: 620, gain: gain * 0.55, attack: 0.02 });
}

// Snow squeezed hard: a dry squeak, two grains rubbing.
function squeak(s, { gain = 0.05, pitch = 1, at = 0, secs = 0.12 }) {
  const f = 640 * pitch * any(0.9, 1.15);
  s.tone(f, { type: 'sawtooth', at, attack: 0.02, decay: secs, gain: gain * 0.22, slide: f * any(1.25, 1.5), slideTime: secs });
  s.noise(secs * 1.2, { at, type: 'bandpass', freq: f * 3.1, sweep: f * 4.4, q: 7, gain, attack: 0.025 });
}

export const SNOW_SOUNDS = {
  'snow-scoop': (s, { at = 1, big = 0 }) => crunch(s, { secs: 0.17 + big * 0.08, grains: 10 + big * 5, freq: 2300 - big * 500, gain: 0.13 * at }),
  'snow-press': (s, { at = 1 }) => {
    crunch(s, { secs: 0.07, grains: 5, freq: 1900, gain: 0.1 * at });
    if (Math.random() < 0.4) squeak(s, { gain: 0.026 * at, pitch: any(0.8, 1.2), secs: 0.07 });
  },
  'snow-squeeze': (s, { at = 1, tight = 0.5 }) => {
    squeak(s, { gain: 0.07 * at, pitch: 0.8 + tight * 0.6, secs: 0.16 });
    crunch(s, { secs: 0.14, grains: 7, freq: 2600, gain: 0.08 * at });
  },
  'snow-shovel': (s, { at = 1 }) => {
    s.noise(0.24, { type: 'bandpass', freq: 1500, sweep: 3400, q: 1.4, gain: 0.11 * at, attack: 0.05 });
    s.tone(1900, { type: 'triangle', at: 0.02, decay: 0.05, gain: 0.012 * at });
    crunch(s, { secs: 0.24, grains: 14, freq: 2100, gain: 0.12 * at });
  },
  'snow-heap': (s, { at = 1, big = 0.5 }) => {
    s.noise(0.3 + big * 0.12, { type: 'lowpass', freq: 520 - big * 150, gain: 0.3 * at, attack: 0.012 });
    crunch(s, { secs: 0.3, grains: 10, freq: 1700, gain: 0.05 * at, at: 0.05 });
  },
  'snow-dig': (s, { at = 1 }) => crunch(s, { secs: 0.13, grains: 9, freq: 1900, gain: 0.13 * at }),
  'snow-rub': (s, { at = 1 }) => s.noise(0.16, { type: 'bandpass', freq: any(1700, 2600), sweep: any(2000, 3000), q: 0.8, gain: 0.045 * at, attack: 0.06 }),
  'snow-pat': (s, { at = 1 }) => {
    s.tone(any(96, 118), { decay: 0.1, gain: 0.16 * at, slide: 62, slideTime: 0.08 });
    s.noise(0.07, { type: 'lowpass', freq: 1300, gain: 0.17 * at, attack: 0.002 });
    if (Math.random() < 0.3) squeak(s, { gain: 0.02 * at, pitch: 0.8, at: 0.02, secs: 0.06 });
  },
  'snow-carve': (s, { at = 1 }) => {
    s.noise(0.12, { type: 'bandpass', freq: any(2800, 3600), sweep: any(2200, 4200), q: 2.6, gain: 0.05 * at, attack: 0.03 });
    crunch(s, { secs: 0.1, grains: 3, freq: 3200, gain: 0.04 * at });
  },
  'snow-mold': (s, { at = 1 }) => {
    s.tone(180, { decay: 0.08, gain: 0.12 * at, slide: 130 });
    s.tone(420, { type: 'triangle', decay: 0.05, gain: 0.05 * at });
    squeak(s, { gain: 0.05 * at, pitch: 0.7, at: 0.07, secs: 0.16 });
    crunch(s, { secs: 0.14, grains: 5, freq: 1800, gain: 0.07 * at, at: 0.05 });
  },
  'snow-spray': (s, { at = 1 }) => s.noise(0.16, { type: 'highpass', freq: 4200, gain: 0.05 * at, attack: 0.03 }),
  'snow-pour': (s, { at = 1 }) => {
    s.noise(0.18, { type: 'bandpass', freq: any(700, 1300), q: 1.1, gain: 0.06 * at, attack: 0.05 });
    if (Math.random() < 0.6) s.tone(any(700, 1500), { at: any(0, 0.1), decay: 0.05, gain: 0.02 * at, slide: any(1500, 2300) });
  },
  'snow-stick': (s, { at = 1 }) => {
    crunch(s, { secs: 0.09, grains: 5, freq: 2400, gain: 0.12 * at });
    s.tone(240, { decay: 0.05, gain: 0.06 * at });
  },
  'snow-throw': (s, { at = 1 }) => s.noise(0.2, { type: 'bandpass', freq: 700, sweep: 1900, q: 1.3, gain: 0.12 * at, attack: 0.07 }),
  'snow-splat': (s, { at = 1 }) => {
    s.noise(0.13, { type: 'lowpass', freq: 1500, sweep: 420, gain: 0.34 * at, attack: 0.002 });
    crunch(s, { secs: 0.2, grains: 11, freq: 2500, gain: 0.1 * at });
  },
  'snow-roll': (s, { at = 1, big = 0.5 }) => crunch(s, { secs: 0.17, grains: 8, freq: 1700 - big * 700, gain: (0.05 + big * 0.05) * at }),
  'snow-fall': (s, { at = 1, big = 0.5 }) => {
    s.noise(0.7, { type: 'lowpass', freq: 420 - big * 160, gain: 0.45 * at, attack: 0.05 });
    crunch(s, { secs: 0.6, grains: 20, freq: 1500, gain: 0.09 * at, at: 0.05 });
  },
  'snow-step': (s, { at = 1 }) => {
    crunch(s, { secs: 0.11, grains: 7, freq: 2100, gain: 0.07 * at });
    if (Math.random() < 0.5) squeak(s, { gain: 0.012 * at, pitch: any(0.7, 1), at: 0.03, secs: 0.07 });
  },
};

// How loud each is beside everything else there is to hear.
const LOUD = { 'snow-scoop': 2.1, 'snow-press': 2.8, 'snow-squeeze': 2.5, 'snow-shovel': 2, 'snow-heap': 2.6, 'snow-dig': 2.1, 'snow-rub': 1.7, 'snow-pat': 1.7, 'snow-carve': 3, 'snow-mold': 2, 'snow-spray': 1.2, 'snow-pour': 2, 'snow-stick': 1.8, 'snow-throw': 1.7, 'snow-splat': 2, 'snow-roll': 2.2, 'snow-fall': 1.3, 'snow-step': 2 };
for (const [name, k] of Object.entries(LOUD)) {
  const play = SNOW_SOUNDS[name];
  SNOW_SOUNDS[name] = (s, { at = 1, ...how } = {}) => play(s, { ...how, at: at * k });
}
