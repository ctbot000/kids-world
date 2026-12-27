// Every sound is made on the spot with Web Audio: soft pops and clicks for
// building, boings and splashes, animal voices (birdsong, hoots, buzzing,
// whale song, neighs, moos and an elephant's trumpet among them), hoofbeats, a chime when a friend arrives, little "animal
// talk" babble when someone says something, and gentle music that changes
// with the time of day, unless the island's owner picked a song of their own
// (an MP3, see shared/song.js), which plays round and round instead.
import { dogSize } from './shared/dog-kinds.js';
import { NOD_SOUNDS } from './nod/sounds.js';
import { soulWeapon } from './shared/souls.js';
import { duelBeat, duelTempo, SOUL_SOUNDS, SOUL_WHACKS } from './soul-sounds.js';
import { PRIZE_SOUNDS } from './prize-sounds.js';
import { SNOW_SOUNDS } from './snow/sounds.js';


const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);
// Mixer levels at full volume: effects peak around -10 dB, music sits below them.
const SFX_GAIN = 2.5;
const MUSIC_GAIN = 0.6;
// Words said out loud (say): how loud, with the sound turned up all the way,
// and how far the music goes down under them.
const VOICE_GAIN = 1.5;
const UNDER_VOICE = 0.35;
// C major pentatonic, the notes that always sound nice together.
const PENTA = [0, 2, 4, 7, 9];
// Up a major scale, for blows in a row.
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];

// Happy Birthday, in C: [its MIDI note, how many beats], and each bar's low
// note and chord, in three time from the two notes before the first bar.
const BIRTHDAY_TUNE = [
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1],
  [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3],
];
const BIRTHDAY_BARS = [
  [48, [52, 55, 60]],
  [43, [53, 55, 59]],
  [43, [53, 55, 59]],
  [48, [52, 55, 60]],
  [48, [52, 55, 60]],
  [41, [53, 57, 60]],
  [48, [52, 55, 60]],
  [48, [52, 55, 60]],
];
// Jingle Bells (James Lord Pierpont, 1857), its chorus: each note and its beats;
// and each bar's chord: its low note, and what goes with it.
const JINGLE_TUNE = [
  [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
  [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
  [79, 1], [79, 1], [77, 1], [74, 1], [72, 4],
];
const [JINGLE_C, JINGLE_F, JINGLE_G, JINGLE_D] = [[48, [55, 60, 64]], [41, [57, 60, 65]], [43, [55, 59, 65]], [50, [54, 60, 62]]];
const JINGLE_BARS = [JINGLE_C, JINGLE_C, JINGLE_C, JINGLE_C, JINGLE_F, JINGLE_C, JINGLE_D, JINGLE_G, JINGLE_C, JINGLE_C, JINGLE_C, JINGLE_C, JINGLE_F, JINGLE_C, JINGLE_G, JINGLE_C];

export class Sound {
  constructor() {
    this.ctx = null;
    this.sfxLevel = 0.8;
    this.musicLevel = 0.5;
    this.musicOn = false;
    this.mood = 'day';
    this.weather = 'clear';
    this.nextBeat = 0;
    this.beat = 0;
    this.melodyNote = 7;
    this.ambienceAt = 0;
    // The island's song: { url, el, source } while there is one.
    this.song = null;
    // Where the tunes going just now play to (tune).
    this.tunes = new Set();
  }

  // Browsers only allow sound after the player has touched or clicked.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.setup(new Ctx());
      this.timer = setInterval(() => this.schedule(), 50);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  // Builds the mixer on a context (an OfflineAudioContext works too, for tests).
  setup(ctx) {
    this.ctx = ctx;
    this.offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    this.master = ctx.createDynamicsCompressor();
    this.master.threshold.value = -12;
    this.master.ratio.value = 4;
    this.master.connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxLevel * SFX_GAIN;
    this.sfx.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = this.musicLevel * MUSIC_GAIN;
    this.music.connect(this.master);
    this.rain = null;
  }

  get ready() {
    return this.offline || this.ctx?.state === 'running';
  }

  setLevels({ sound, music }) {
    if (sound !== undefined) this.sfxLevel = sound;
    if (music !== undefined) this.musicLevel = music;
    if (this.ctx) {
      this.sfx.gain.setTargetAtTime(this.sfxLevel * SFX_GAIN, this.ctx.currentTime, 0.05);
      for (const bus of this.tunes) bus.gain.setTargetAtTime(this.talking ? UNDER_VOICE : 1, this.ctx.currentTime, 0.05);
      this.music.gain.setTargetAtTime(this.hushed || this.tunes.size ? 0 : this.musicLevel * MUSIC_GAIN * (this.talking ? UNDER_VOICE : 1), this.ctx.currentTime, 0.05);
    }
  }

  // Words said out loud: a recording (a boss's line, boss-voice.js), over
  // everything else, as loud as the sound is set, the music quieter while it
  // lasts. Resolves to how long it is, in seconds: 0 when it cannot be heard
  // (no sound yet, the sound off, or the file not to be had).
  async say(url) {
    if (!this.ready || this.offline || this.sfxLevel <= 0) return 0;
    this.said ??= new Map();
    if (!this.said.has(url)) {
      this.said.set(
        url,
        fetch(url)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => this.ctx.decodeAudioData(b))
          .catch(() => null),
      );
    }
    const buf = await this.said.get(url);
    if (!buf) {
      this.said.delete(url);
      return 0;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = this.sfxLevel * VOICE_GAIN;
    src.connect(g).connect(this.master);
    // (Listened to, for how loud it is just now: voiceLevel.)
    if (!this.meter) {
      this.meter = Object.assign(this.ctx.createAnalyser(), { fftSize: 512 });
      // (Kept running by leading somewhere, at no loudness at all.)
      const none = this.ctx.createGain();
      none.gain.value = 0;
      this.meter.connect(none).connect(this.ctx.destination);
    }
    src.connect(this.meter);
    this.talking = (this.talking ?? 0) + 1;
    this.setLevels({});
    src.onended = () => {
      this.talking = Math.max(0, this.talking - 1);
      this.setLevels({});
    };
    src.start();
    return buf.duration;
  }

  // How loud the words being said are just now (say), about 0 to 1.
  voiceLevel() {
    if (!this.meter || !this.talking) return 0;
    const a = (this.meterBuf ??= new Float32Array(this.meter.fftSize));
    this.meter.getFloatTimeDomainData(a);
    let sum = 0;
    for (const v of a) sum += v * v;
    return Math.min(1, Math.sqrt(sum / a.length) * 5);
  }

  // The music quiet while something else plays (a live show on a TV), or
  // back again.
  hushMusic(on) {
    if (this.hushed === on) return;
    this.hushed = on;
    this.setLevels({});
  }

  // ------------------------------------------------ building blocks

  // Neigh-eh-eh-eh, high for a unicorn (pitch).
  neigh(pitch = 1) {
    const r = () => 0.95 + Math.random() * 0.1;
    this.tone(950 * pitch * r(), { type: 'sawtooth', attack: 0.04, decay: 0.75, gain: 0.035, slide: 520 * pitch, slideTime: 0.7, vibrato: 90 });
    this.tone(1900 * pitch * r(), { type: 'triangle', attack: 0.04, decay: 0.6, gain: 0.015, slide: 1000 * pitch, slideTime: 0.6, vibrato: 120 });
    this.noise(0.15, { at: 0.75, type: 'lowpass', freq: 800, gain: 0.08 });
  }

  tone(freq, { type = 'sine', at = 0, attack = 0.005, decay = 0.2, gain = 0.3, slide = null, slideTime = null, dest = null, vibrato = 0 } = {}) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + (slideTime ?? decay));
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 7;
      depth.gain.value = vibrato;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + attack + decay + 0.05);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(dest ?? this.sfx);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  noise(duration, { at = 0, type = 'lowpass', freq = 1200, q = 0.8, gain = 0.2, sweep = null, dest = null, attack = 0.005 } = {}) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    this.noiseBuffer ??= (() => {
      const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    })();
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + duration);
    f.Q.value = q;
    const g = ctx.createGain();
    // (Shut before that too: where t falls just on a sample, Chrome now and then
    // starts the noise one sample before the gain, and it comes through at full
    // blast, a click.)
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(dest ?? this.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration + 0.05);
  }

  // ------------------------------------------------ effects

  // A dog's bark, as deep as the dog is big: a little one yaps, and a big one
  // goes woof.
  woof(size) {
    const r = () => 0.94 + Math.random() * 0.12;
    const pitch = 150 / Math.max(0.2, size) ** 0.95;
    const small = size < 0.4;
    const barks = small ? 3 : 2;
    const gap = small ? 0.15 : 0.26;
    for (let i = 0; i < barks; i++) {
      this.tone(pitch * r(), { at: i * gap, type: 'sawtooth', attack: 0.008, decay: small ? 0.07 : 0.13, gain: small ? 0.045 : 0.075, slide: pitch * 0.62, slideTime: small ? 0.07 : 0.11 });
      this.noise(small ? 0.05 : 0.09, { at: i * gap, type: small ? 'bandpass' : 'lowpass', freq: small ? 1500 : 900, q: 1.5, gain: 0.07 });
    }
  }

  play(name, opts = {}) {
    if (!this.ready) return;
    const r = () => 0.94 + Math.random() * 0.12;
    const dogSized = dogSize(name);
    if (dogSized) {
      this.woof(dogSized);
      return;
    }
    // The Land of Nod's own (nod/sounds.js), the soul weapons' (soul-sounds.js),
    // the isle's prizes' (prize-sounds.js) and snow's (snow/sounds.js).
    const nod = NOD_SOUNDS[name] ?? SOUL_SOUNDS[name] ?? PRIZE_SOUNDS[name] ?? SNOW_SOUNDS[name];
    if (nod) {
      nod(this, opts);
      return;
    }
    switch (name) {
      case 'place': {
        const base = { brick: 760, wood: 430, stone: 320, glass: 1250, soft: 380, cloth: 330, grass: 300, dirt: 260, sand: 340, snow: 420, leaves: 520, candy: 880, water: 300, plant: 900, gold: 540, jewel: 1500 }[opts.kind] ?? 600;
        this.tone(base * r(), { decay: 0.09, gain: 0.35, slide: base * 0.8 });
        this.tone(base * 2 * r(), { decay: 0.05, gain: 0.08 });
        this.noise(0.04, { type: 'highpass', freq: 2500, gain: 0.08 });
        // Cloth flaps as it goes down.
        if (opts.kind === 'cloth') this.noise(0.16, { type: 'bandpass', freq: 900, sweep: 300, q: 0.9, gain: 0.12 });
        // Gold rings as heavy metal does, and a jewel as fine crystal.
        const rings = { gold: [[1.62, 0.09, 0.9], [2.71, 0.05, 0.6], [4.13, 0.03, 0.35]], jewel: [[2.0, 0.07, 0.8], [2.99, 0.05, 0.6], [5.3, 0.025, 0.4]] }[opts.kind] ?? [];
        for (const [k, gain, decay] of rings) this.tone(base * k, { at: 0.01, decay, gain });
        break;
      }
      case 'lift': {
        // Whirr up (or down) to the next floor.
        const up = opts.up !== false;
        this.tone(up ? 180 : 330, { type: 'triangle', decay: 0.6, gain: 0.06, slide: up ? 330 : 180 });
        this.noise(0.5, { freq: 500, gain: 0.04 });
        break;
      }
      case 'escalator': {
        // Onto the moving steps: a soft clack, and a little hum going up
        // (or down) with them.
        const up = opts.up !== false;
        this.noise(0.05, { type: 'bandpass', freq: 1800, q: 1.2, gain: 0.08 });
        this.tone(up ? 200 : 250, { type: 'triangle', attack: 0.05, decay: 0.5, gain: 0.05, slide: up ? 250 : 200 });
        break;
      }
      case 'ding':
        this.tone(1320, { decay: 0.5, gain: 0.12 });
        this.tone(1760, { at: 0.12, decay: 0.6, gain: 0.1 });
        break;
      case 'boing': {
        // Off a trampoline: a springy boing, higher the higher you go.
        const k = Math.min(1, (opts.speed ?? 12) / 21);
        const f = (140 + 120 * k) * r();
        this.tone(f, { type: 'triangle', decay: 0.34, gain: 0.18, slide: f * 2.6, slideTime: 0.2, vibrato: 14 + 10 * k });
        this.tone(f * 0.5, { decay: 0.1, gain: 0.12, slide: f * 0.8 });
        break;
      }
      case 'pop':
        this.tone(320 * r(), { decay: 0.12, gain: 0.3, slide: 760, slideTime: 0.09 });
        this.tone(900 * r(), { at: 0.04, decay: 0.06, gain: 0.08 });
        break;
      case 'paint':
        this.noise(0.22, { type: 'bandpass', freq: 700, sweep: 3200, q: 2, gain: 0.18 });
        this.tone(1400 * r(), { at: 0.08, decay: 0.12, gain: 0.08, type: 'triangle' });
        break;
      case 'hills':
        this.tone(140, { decay: 0.3, gain: 0.3, slide: 70 });
        this.noise(0.25, { type: 'lowpass', freq: 400, gain: 0.18 });
        break;
      case 'stamp':
        [72, 76, 79, 84, 88].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.06, decay: 0.25, gain: 0.14, type: 'triangle' }));
        this.noise(0.3, { type: 'highpass', freq: 5000, gain: 0.05, at: 0.1 });
        break;
      case 'bridge':
        // Over a bridge to another island: a soft rush of sea air, and a
        // rising chime as you come out of the gate's mist.
        this.noise(0.9, { type: 'bandpass', freq: 600, sweep: 1600, q: 0.9, gain: 0.12, attack: 0.12 });
        [67, 71, 74, 79, 83].forEach((n, i) => this.tone(NOTE(n), { at: 0.15 + i * 0.07, decay: 0.45, gain: 0.07, type: 'sine' }));
        break;
      case 'whirl':
        // A rising whoosh as the wind snatches you up.
        this.noise(1.6, { type: 'bandpass', freq: 300, sweep: 1800, q: 1.4, gain: 0.22, attack: 0.15 });
        this.tone(220, { type: 'triangle', decay: 1.2, gain: 0.06, slide: 660, slideTime: 1.1, vibrato: 12 });
        break;
      case 'hoop':
        // A soft whoosh for each pass of the hoop round the waist, fading as
        // it wobbles down and drops.
        this.noise(0.4, { type: 'bandpass', freq: 520, sweep: 340, q: 1.2, gain: 0.07 * (opts.soft ? 0.5 : 1), attack: 0.08 });
        if (opts.drop) this.tone(190, { decay: 0.24, gain: 0.14, slide: 110, type: 'triangle' });
        break;
      case 'rope':
        // A jump rope: a little hop over it, a thud when it drops, and
        // otherwise the slap of it on the ground as it comes round.
        if (opts.hop) this.tone(330 * r(), { decay: 0.09, gain: 0.08, slide: 520, slideTime: 0.07 });
        else if (opts.drop) this.tone(170, { decay: 0.22, gain: 0.14, slide: 90, type: 'triangle' });
        else {
          this.noise(0.05, { type: 'highpass', freq: 2200, gain: 0.14 * (opts.soft ? 0.4 : 1) });
          this.noise(0.16, { type: 'bandpass', freq: 800, sweep: 300, q: 1.2, gain: 0.05 * (opts.soft ? 0.4 : 1) });
        }
        break;
      case 'jump':
        this.tone(260 * r(), { decay: 0.16, gain: 0.16, slide: 560, slideTime: 0.12 });
        break;
      case 'land':
        this.tone(95, { decay: 0.08, gain: 0.18, slide: 55 });
        break;
      case 'step': {
        const kind = opts.kind ?? 'grass';
        if (['wood', 'brick', 'stone', 'glass', 'candy', 'gold', 'jewel'].includes(kind)) {
          this.tone((kind === 'wood' ? 260 : kind === 'stone' ? 200 : 360) * r(), { decay: 0.035, gain: 0.07 });
        } else {
          this.noise(0.06, { type: 'lowpass', freq: kind === 'sand' ? 2400 : kind === 'snow' ? 1600 : 1100, gain: 0.07 });
        }
        break;
      }
      case 'splash':
        this.noise(0.4, { type: 'bandpass', freq: 900, q: 0.7, gain: 0.3 });
        for (let i = 0; i < 4; i++) this.tone(600 + Math.random() * 600, { at: 0.05 + i * 0.05, decay: 0.05, gain: 0.05, slide: 1400 });
        break;
      // Fishing (shared/fishing.js): the rod swished out and the reel
      // ticking as the line runs; the bobber plopping onto the water; a
      // quick plink-plink as a fish takes it; and the reel wound in fast.
      case 'cast':
        this.noise(0.18, { type: 'bandpass', freq: 1800, q: 1.2, gain: 0.12, attack: 0.05 });
        for (let i = 0; i < 6; i++) this.noise(0.02, { at: 0.12 + i * 0.045, type: 'bandpass', freq: 3200, q: 5, gain: 0.07 });
        break;
      case 'plop':
        this.tone(520, { decay: 0.12, gain: 0.14, slide: 900, slideTime: 0.08 });
        this.noise(0.08, { type: 'lowpass', freq: 1400, gain: 0.08 });
        break;
      case 'bite':
        this.tone(NOTE(84), { decay: 0.08, gain: 0.12, type: 'triangle' });
        this.tone(NOTE(84), { at: 0.12, decay: 0.08, gain: 0.12, type: 'triangle' });
        this.noise(0.15, { at: 0.02, type: 'bandpass', freq: 900, q: 0.8, gain: 0.12 });
        break;
      // The reel wound in: a run of clicks (a few soft ones, held in a fight).
      case 'reel':
        for (let i = 0; i < (opts.soft ? 4 : 10); i++) this.noise(0.018, { at: i * 0.03 + Math.random() * 0.01, type: 'bandpass', freq: 3600 * r(), q: 6, gain: opts.soft ? 0.05 : 0.08 });
        break;
      // A nibble at the bobber: one small plink.
      case 'nibble':
        this.tone(NOTE(91) * r(), { decay: 0.06, gain: 0.07, type: 'triangle' });
        break;
      // The line pulled too tight: a thin creak, rising.
      case 'strain':
        this.tone(700 * r(), { type: 'sawtooth', attack: 0.02, decay: 0.22, gain: 0.03, slide: 1100, slideTime: 0.2 });
        break;
      // The watering can: a soft shower, and drops pattering on the soil.
      case 'water':
        this.noise(0.5, { type: 'highpass', freq: 2600, gain: 0.05, attack: 0.06 });
        for (let i = 0; i < 7; i++) this.noise(0.04, { at: 0.04 + i * 0.055 + Math.random() * 0.02, type: 'bandpass', freq: 1600 + Math.random() * 1600, q: 4, gain: 0.08 });
        break;
      case 'pet':
        this.tone(NOTE(88), { decay: 0.3, gain: 0.12 });
        this.tone(NOTE(91), { at: 0.1, decay: 0.35, gain: 0.12 });
        break;
      case 'yum':
        for (let i = 0; i < 3; i++) this.noise(0.05, { at: i * 0.1, type: 'bandpass', freq: 1800, q: 3, gain: 0.12 });
        this.tone(NOTE(84), { at: 0.35, decay: 0.3, gain: 0.1 });
        break;
      // A marshmallow left too long over the flames: a sad little slide down
      // and a hiss of smoke (game.js burnMallow).
      case 'oops':
        this.tone(400, { type: 'sawtooth', attack: 0.02, decay: 0.3, gain: 0.06, slide: 180, slideTime: 0.25 });
        this.noise(0.4, { at: 0.05, type: 'highpass', freq: 1800, gain: 0.05, attack: 0.08 });
        break;
      // Drinking an HP potion (shop.js): two little glugs and a sparkle.
      case 'sip':
        for (let i = 0; i < 2; i++) {
          this.tone(320 + i * 90, { at: i * 0.13, decay: 0.07, gain: 0.12, type: 'triangle', slide: 170, slideTime: 0.1 });
          this.noise(0.05, { at: i * 0.13, type: 'bandpass', freq: 1500, q: 2, gain: 0.05 });
        }
        this.tone(NOTE(91), { at: 0.34, decay: 0.3, gain: 0.09, type: 'triangle' });
        break;
      case 'dig':
        this.noise(0.07, { type: 'bandpass', freq: 2600, q: 4, gain: 0.22 });
        this.tone(NOTE(96), { decay: 0.1, gain: 0.07, type: 'triangle' });
        this.noise(0.12, { at: 0.04, type: 'lowpass', freq: 700, gain: 0.12 });
        break;
      case 'collect':
        this.tone(NOTE(88), { decay: 0.12, gain: 0.14, type: 'triangle' });
        this.tone(NOTE(93), { at: 0.07, decay: 0.3, gain: 0.14, type: 'triangle' });
        break;
      // Shares bought: a coin dropping in and a little climb, hopeful. Sold for
      // more than they cost: a till's bell and coins pouring out. Sold for less:
      // a soft low note, coins all the same.
      case 'stock-buy':
        this.tone(1900, { decay: 0.07, gain: 0.08, slide: 1600 });
        [72, 76, 79].forEach((n, i) => this.tone(NOTE(n), { at: 0.1 + i * 0.07, decay: 0.16, gain: 0.08, type: 'triangle' }));
        break;
      case 'stock-win':
        this.tone(NOTE(88), { decay: 0.5, gain: 0.1 });
        this.tone(NOTE(84), { at: 0.1, decay: 0.6, gain: 0.08 });
        for (let i = 0; i < 6; i++) this.tone((1700 + i * 130) * r(), { at: 0.16 + i * 0.05, decay: 0.07, gain: 0.05, slide: 1300 });
        break;
      case 'stock-loss':
        this.tone(NOTE(62), { decay: 0.32, gain: 0.1, type: 'triangle', slide: NOTE(57) });
        for (let i = 0; i < 3; i++) this.tone((1500 + i * 90) * r(), { at: 0.12 + i * 0.06, decay: 0.06, gain: 0.04, slide: 1200 });
        break;
      // A gashapon's handle turned: a coin dropping in, the handle's
      // ratchet clicking round, and a capsule thunking down the chute.
      case 'gasha':
        this.tone(1800, { decay: 0.08, gain: 0.08, slide: 1500 });
        for (let i = 0; i < 5; i++) this.noise(0.03, { at: 0.18 + i * 0.11, type: 'bandpass', freq: 2400 * r(), q: 3, gain: 0.16 });
        this.tone(170, { at: 0.8, decay: 0.16, gain: 0.25, slide: 110 });
        this.tone(240, { at: 0.95, decay: 0.08, gain: 0.12, slide: 180 });
        break;
      case 'ui':
        this.tone(900, { decay: 0.04, gain: 0.08 });
        break;
      case 'photo':
        this.noise(0.05, { type: 'highpass', freq: 3000, gain: 0.25 });
        this.noise(0.08, { at: 0.07, type: 'bandpass', freq: 1800, q: 2, gain: 0.18 });
        break;
      case 'open':
        this.tone(500, { decay: 0.12, gain: 0.1, slide: 900 });
        break;
      case 'close':
        this.tone(900, { decay: 0.12, gain: 0.08, slide: 500 });
        break;
      case 'join':
        this.tone(NOTE(76), { decay: 0.6, gain: 0.16 });
        this.tone(NOTE(88), { decay: 0.4, gain: 0.04 });
        this.tone(NOTE(72), { at: 0.35, decay: 0.8, gain: 0.16 });
        this.tone(NOTE(84), { at: 0.35, decay: 0.5, gain: 0.04 });
        break;
      case 'leave':
        this.tone(NOTE(79), { decay: 0.3, gain: 0.1 });
        this.tone(NOTE(72), { at: 0.18, decay: 0.45, gain: 0.1 });
        break;
      case 'sticker':
        [72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.1, decay: i === 3 ? 0.7 : 0.18, gain: 0.15, type: 'triangle' }));
        this.noise(0.6, { at: 0.35, type: 'highpass', freq: 6000, gain: 0.06 });
        break;
      // What a popped monster drops (shared/loot.js): a sparkling spill of it
      // out of the monster (a boss's, a long shower and a chord), a tink as
      // each piece lands (a plop on the water), and as each comes to you: a
      // coin's bright two-note ding, a step higher for each in a run of them;
      // a heart's warm rising chime; a potion's cork and gurgle; a jewel's
      // glassy sparkle up the scale.
      case 'loot': {
        const n = Math.min(opts.big ? 16 : 6, Math.max(1, opts.n ?? 3));
        for (let i = 0; i < n; i++) {
          const at = i * (opts.big ? 0.05 : 0.04) + Math.random() * 0.02;
          this.tone((2200 + Math.random() * 1600) * r(), { at, decay: 0.07, gain: 0.035, type: 'square' });
          this.tone((3300 + Math.random() * 1200) * r(), { at: at + 0.01, decay: 0.05, gain: 0.02 });
        }
        this.noise(0.25, { type: 'highpass', freq: 5200, gain: 0.05, attack: 0.02 });
        if (opts.big) [72, 76, 79, 84].forEach((m, i) => this.tone(NOTE(m), { at: 0.15 + i * 0.07, decay: i === 3 ? 0.9 : 0.25, gain: 0.1, type: 'triangle' }));
        break;
      }
      case 'tink':
        if (opts.wet) this.tone(520 * r(), { decay: 0.1, gain: 0.07, slide: 880, slideTime: 0.07 });
        else if (opts.k === 'coin' || opts.k === 'bag') this.tone((opts.k === 'bag' ? 1400 : 2600) * r(), { decay: 0.06, gain: 0.05, type: 'square' });
        else if (opts.k === 'heart') this.tone(420 * r(), { decay: 0.08, gain: 0.08, type: 'triangle', slide: 300 });
        else this.tone(3400 * r(), { decay: 0.08, gain: 0.05, type: 'triangle' });
        break;
      case 'coin': {
        const step = MAJOR[Math.min(Math.max(0, opts.n ?? 0), MAJOR.length - 1)];
        this.tone(NOTE(83 + step), { decay: 0.07, gain: 0.07, type: 'square' });
        this.tone(NOTE(88 + step), { at: 0.07, decay: 0.32, gain: 0.07, type: 'square' });
        this.tone(NOTE(100 + step), { at: 0.07, decay: 0.2, gain: 0.02 });
        break;
      }
      case 'heart':
        [76, 81, 88].forEach((m, i) => this.tone(NOTE(m), { at: i * 0.07, decay: i === 2 ? 0.5 : 0.18, gain: 0.11, type: 'triangle' }));
        this.tone(NOTE(64), { decay: 0.4, gain: 0.06, slide: NOTE(69), slideTime: 0.3 });
        break;
      case 'potion':
        this.tone(900 * r(), { decay: 0.05, gain: 0.12, slide: 400, slideTime: 0.04 });
        for (let i = 0; i < 3; i++) this.tone((420 + i * 120) * r(), { at: 0.08 + i * 0.07, decay: 0.07, gain: 0.08, type: 'triangle', slide: 700 });
        this.tone(NOTE(91), { at: 0.32, decay: 0.35, gain: 0.08, type: 'triangle' });
        break;
      case 'jewel':
        [84, 88, 91, 96, 100].forEach((m, i) => this.tone(NOTE(m), { at: i * 0.045, decay: i === 4 ? 0.6 : 0.12, gain: 0.07, type: 'triangle' }));
        this.noise(0.4, { at: 0.05, type: 'highpass', freq: 7000, gain: 0.05 });
        break;
      // A first of a kind of fish: its page fills in in the 🐟 Fish
      // Dictionary — a little splash of a cheer.
      case 'newfish':
        [72, 79, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.08, decay: 0.2, gain: 0.12, type: 'triangle' }));
        this.tone(NOTE(88), { at: 0.28, decay: 0.5, gain: 0.1, type: 'triangle', slide: NOTE(93), slideTime: 0.4 });
        this.noise(0.25, { at: 0.05, type: 'bandpass', freq: 3000, q: 1, gain: 0.12 });
        break;
      // Up a level: a rising fanfare and a shimmer.
      case 'levelup':
        [67, 72, 76, 79].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.09, decay: 0.16, gain: 0.14, type: 'triangle' }));
        this.tone(NOTE(84), { at: 0.4, decay: 0.9, gain: 0.16, type: 'triangle' });
        this.tone(NOTE(88), { at: 0.4, decay: 0.9, gain: 0.08, type: 'triangle' });
        this.tone(NOTE(91), { at: 0.4, decay: 0.9, gain: 0.06 });
        this.noise(0.8, { at: 0.4, type: 'highpass', freq: 6000, gain: 0.06 });
        break;
      case 'grow':
        for (let i = 0; i < 6; i++) this.tone(NOTE(72 + PENTA[i % 5] + 12 * Math.floor(i / 5)), { at: i * 0.07, decay: 0.2, gain: 0.08, type: 'triangle' });
        break;
      case 'star':
        for (let i = 0; i < 5; i++) this.tone(NOTE(96 - i * 3), { at: i * 0.08, decay: 0.3, gain: 0.06 });
        break;
      case 'no':
        this.tone(220, { decay: 0.08, gain: 0.12, type: 'triangle' });
        this.tone(185, { at: 0.1, decay: 0.12, gain: 0.12, type: 'triangle' });
        break;
      // Monsters: bumped (a soft boing), popped (a squelch and a sparkle),
      // and a grumble now and then.
      case 'bump':
        this.tone(180 * r(), { decay: 0.3, gain: 0.25, type: 'triangle', slide: 90, slideTime: 0.25, vibrato: 18 });
        this.noise(0.08, { type: 'lowpass', freq: 600, gain: 0.15 });
        break;
      case 'splat':
        this.noise(0.012, { type: 'highpass', freq: 2400, gain: 0.3, attack: 0.001 });
        this.noise(0.12, { type: 'bandpass', freq: 700, sweep: 2400, q: 1.5, gain: 0.34 });
        this.tone(170 * r(), { decay: 0.1, gain: 0.3, slide: 70, slideTime: 0.09, attack: 0.002 });
        this.tone(420 * r(), { decay: 0.1, gain: 0.26, slide: 1100, slideTime: 0.08 });
        this.tone(NOTE(91), { at: 0.1, decay: 0.3, gain: 0.09, type: 'triangle' });
        break;
      case 'grumble':
        // King Grumble's is a deeper one.
        this.tone((opts.big ? 62 : 110) * r(), { decay: opts.big ? 0.6 : 0.35, gain: opts.big ? 0.16 : 0.12, type: 'sawtooth', slide: opts.big ? 48 : 85, vibrato: 12 });
        break;
      // Adventure Isle: a camp freed (a fanfare), a whole stage won (a
      // longer one), the boss's bubble popping, a stomp landing, a bop on
      // the boss, sitting dizzy, and a friend helping you up.
      case 'fanfare':
        [67, 72, 76, 79].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.12, decay: i === 3 ? 0.9 : 0.16, gain: 0.14, type: 'triangle' }));
        this.tone(NOTE(84), { at: 0.48, decay: 0.9, gain: 0.06 });
        this.noise(0.7, { at: 0.36, type: 'highpass', freq: 6500, gain: 0.05 });
        break;
      // A treasure chest opening (game.js treasureBurst): three wooden
      // rattles, the lid's creak as it swings up, then a shower of coins
      // jingling and a bright rising chord (a golden chest: a longer, higher
      // shower and a sparkle on top).
      case 'treasure': {
        const gold = !!opts.gold;
        for (let i = 0; i < 3; i++) {
          this.tone(150 * r(), { at: i * 0.13, decay: 0.07, gain: 0.22, type: 'triangle', slide: 110 });
          this.noise(0.05, { at: i * 0.13, type: 'bandpass', freq: 700, q: 2, gain: 0.12 });
        }
        this.noise(0.32, { at: 0.42, type: 'bandpass', freq: 380, sweep: 1100, q: 7, gain: 0.07 });
        const coins = gold ? 18 : 11;
        for (let i = 0; i < coins; i++) {
          const at = 0.58 + i * 0.045 + Math.random() * 0.03;
          const f = (2400 + Math.random() * 1800) * (gold ? 1.15 : 1);
          this.tone(f, { at, decay: 0.09, gain: 0.05, type: 'square' });
          this.tone(f * 1.5, { at: at + 0.01, decay: 0.06, gain: 0.025 });
        }
        const root = gold ? 74 : 72;
        [0, 4, 7, 12].forEach((n, i) => this.tone(NOTE(root + n), { at: 0.6 + i * 0.09, decay: i === 3 ? 1.1 : 0.25, gain: 0.12, type: 'triangle' }));
        [0, 4, 7].forEach((n) => this.tone(NOTE(root + 12 + n), { at: 0.98, decay: 1.2, gain: 0.045 }));
        this.noise(0.8, { at: 0.6, type: 'highpass', freq: 7000, gain: gold ? 0.07 : 0.045 });
        if (gold) [88, 91, 96].forEach((n, i) => this.tone(NOTE(n), { at: 1.25 + i * 0.08, decay: 0.5, gain: 0.04 }));
        break;
      }
      case 'victory':
        [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.13 + (i > 4 ? 0.15 : 0), decay: i === 8 ? 1.4 : 0.2, gain: 0.13, type: 'triangle' }));
        [72, 76, 79].forEach((n) => this.tone(NOTE(n), { at: 1.35, decay: 1.6, gain: 0.05 }));
        this.noise(1.2, { at: 1.2, type: 'highpass', freq: 6000, gain: 0.06 });
        break;
      case 'bubble':
        this.tone(320 * r(), { decay: 0.18, gain: 0.12, slide: 900, slideTime: 0.12 });
        this.tone(NOTE(88), { at: 0.08, decay: 0.25, gain: 0.05, type: 'triangle' });
        break;
      // A giant clam: a wet bloop from under its shells.
      case 'clam':
        this.tone(240 * r(), { decay: 0.22, gain: 0.14, slide: 620, slideTime: 0.14 });
        this.noise(0.12, { type: 'lowpass', freq: 900, gain: 0.05 });
        break;
      // A swing of the arm (the 👊 button): a whoosh rising into the moment it
      // lands (opts.lands, seconds on), longer and lower the slower the swing.
      case 'swish': {
        const lands = opts.lands ?? 0.14;
        const secs = Math.min(0.22, Math.max(0.12, lands * 0.7));
        this.noise(secs, { at: Math.max(0, lands - secs), type: 'bandpass', freq: lands > 0.25 ? 380 : 700, sweep: lands > 0.25 ? 1500 : 2400, q: 1.2, gain: lands > 0.25 ? 0.16 : 0.13, attack: secs * 0.75 });
        break;
      }
      // A swing landing (opts.kind, what swung): first a crack too short to have
      // a pitch, the edge of the blow; under it a fist's thump, a toy sword's
      // crisp thwack, the Star Hammer's great boom (the Diamond Hammer's too,
      // with a ring of crystal over it) and the Lava Blade's thwack
      // with a hiss after; then what it landed on (opts.on): a clang off armor,
      // a crunch off stone, or a squelch out of jelly. opts.near: how close, 1
      // right there. opts.chain: how many blows in a row, each a note higher
      // than the last. opts.final: the blow that pops it, with a boom under it.
      case 'whack': {
        const kind = SOUL_WHACKS[soulWeapon(opts.kind)?.souls[0]] ?? opts.kind;
        const near = opts.near ?? 1;
        const chain = Math.max(0, (opts.chain ?? 1) - 1);
        const up = 2 ** (MAJOR[Math.min(chain, MAJOR.length - 1)] / 12);
        this.noise(0.014, { type: 'highpass', freq: 2800, gain: 0.5 * near, attack: 0.001 });
        if (kind === 'hammer' || kind === 'diamondhammer' || kind === 'king') {
          this.tone(170 * r(), { decay: 0.34, gain: 0.7 * near, slide: 44, slideTime: 0.26, attack: 0.002 });
          this.noise(0.17, { type: 'lowpass', freq: 1500, sweep: 220, gain: 0.5 * near });
          this.tone(NOTE(84) * r(), { at: 0.01, decay: 0.32, gain: 0.05 * near, type: 'triangle' });
          if (kind === 'diamondhammer') this.tone(NOTE(96) * r(), { at: 0.02, decay: 0.4, gain: 0.07 * near, type: 'sine' });
        } else if (kind === 'sword' || kind === 'lavablade') {
          this.noise(0.08, { type: 'bandpass', freq: 3000, sweep: 1000, q: 1.2, gain: 0.42 * near });
          this.tone(300 * r(), { decay: 0.12, gain: 0.36 * near, type: 'triangle', slide: 110, slideTime: 0.1 });
          this.tone(130 * r(), { decay: 0.1, gain: 0.42 * near, slide: 60, slideTime: 0.09, attack: 0.002 });
          if (kind === 'lavablade') this.noise(0.5, { at: 0.04, type: 'highpass', freq: 3500, sweep: 7500, gain: 0.1 * near });
        } else if (kind === 'blaster') {
          this.tone(300 * r(), { decay: 0.1, gain: 0.3 * near, slide: 900, slideTime: 0.08 });
          this.noise(0.05, { type: 'lowpass', freq: 1600, gain: 0.25 * near });
        } else if (kind === 'bow' || kind === 'slingshot') {
          this.tone(170 * r(), { decay: 0.1, gain: 0.34 * near, slide: 420, slideTime: 0.06 });
          this.noise(0.05, { type: 'lowpass', freq: 1400, gain: 0.25 * near });
        } else if (kind === 'thunderspear') {
          // A crack of thunder close to, with a fizz of sparks after it.
          this.noise(0.05, { type: 'highpass', freq: 3000, gain: 0.5 * near, attack: 0.001 });
          this.tone(160 * r(), { decay: 0.2, gain: 0.6 * near, type: 'triangle', slide: 48, slideTime: 0.18, attack: 0.002 });
          this.noise(0.28, { at: 0.03, type: 'bandpass', freq: 5200, sweep: 2600, q: 2, gain: 0.16 * near });
        } else if (kind === 'galaxyblade') {
          // A heavy thwack, with stars ringing out over it.
          this.noise(0.09, { type: 'bandpass', freq: 2600, sweep: 900, q: 1.2, gain: 0.5 * near });
          this.tone(150 * r(), { decay: 0.18, gain: 0.72 * near, slide: 52, slideTime: 0.16, attack: 0.002 });
          for (const [i, n] of [84, 88, 91].entries()) this.tone(NOTE(n) * r(), { at: 0.02 + i * 0.03, decay: 0.24, gain: 0.05 * near, type: 'triangle' });
        } else if (kind === 'rainbowray' || kind === 'starcannon') {
          // A bright zing, and a thump under it.
          this.tone(1500 * r(), { decay: 0.12, gain: 0.14 * near, type: 'triangle', slide: 500, slideTime: 0.1 });
          this.tone(150 * r(), { decay: 0.15, gain: 0.62 * near, slide: 58, slideTime: 0.13, attack: 0.002 });
          this.noise(0.06, { type: 'bandpass', freq: 2400, q: 1, gain: 0.32 * near });
        } else if (kind === 'meteorstaff') {
          this.tone(120 * r(), { decay: 0.3, gain: 0.65 * near, slide: 40, slideTime: 0.26, attack: 0.002 });
          this.noise(0.18, { type: 'lowpass', freq: 1300, sweep: 240, gain: 0.48 * near });
        } else if (kind === 'punchglove') {
          // A great padded thud, with a boom under it.
          this.tone(110 * r(), { decay: 0.26, gain: 0.68 * near, slide: 36, slideTime: 0.22, attack: 0.002 });
          this.noise(0.12, { type: 'lowpass', freq: 900, sweep: 200, gain: 0.5 * near });
        } else {
          this.tone(140 * r(), { decay: 0.15, gain: 0.55 * near, slide: 52, slideTime: 0.12, attack: 0.002 });
          this.noise(0.08, { type: 'lowpass', freq: 1700, sweep: 320, gain: 0.42 * near });
        }
        if (opts.on === 'metal') {
          for (const f of [2300, 3410, 4870]) this.tone(f * r(), { decay: 0.2, gain: 0.05 * near, type: 'triangle' });
        } else if (opts.on === 'stone') {
          this.noise(0.09, { type: 'bandpass', freq: 520, sweep: 240, q: 1.5, gain: 0.4 * near });
        } else {
          this.tone(300 * up * r(), { at: 0.012, decay: 0.09, gain: 0.17 * near, slide: 720 * up, slideTime: 0.07 });
        }
        if (chain) this.tone(NOTE(72) * up, { at: 0.012, decay: 0.16, gain: 0.07 * near, type: 'triangle' });
        if (opts.final) {
          this.tone(110 * r(), { decay: 0.42, gain: 0.55 * near, slide: 34, slideTime: 0.34, attack: 0.003 });
          this.noise(0.26, { type: 'lowpass', freq: 900, sweep: 150, gain: 0.34 * near });
        }
        break;
      }
      // A critical hit (game.js CRIT), over its whack: a deep thump under it, as
      // heavy as two blows, and a bright ka-ching ringing up over it with a
      // shimmer, the sound of good luck. opts.near: how close, 1 right there.
      case 'crit': {
        const near = opts.near ?? 1;
        this.tone(95 * r(), { decay: 0.32, gain: 0.5 * near, slide: 38, slideTime: 0.26, attack: 0.002 });
        for (const [i, n] of [91, 98, 103].entries()) {
          this.tone(NOTE(n), { at: 0.02 + i * 0.035, decay: 0.34 - i * 0.04, gain: 0.08 * near, type: 'triangle' });
          this.tone(NOTE(n) * 2.76, { at: 0.02 + i * 0.035, decay: 0.12, gain: 0.018 * near });
        }
        this.noise(0.3, { at: 0.03, type: 'highpass', freq: 6000, sweep: 10000, gain: 0.07 * near, attack: 0.05 });
        break;
      }
      // The Toy Bow drawn: the string creaking back.
      case 'creak':
        this.noise(0.18, { type: 'bandpass', freq: 500, sweep: 900, q: 6, gain: 0.05 });
        break;
      // The Toy Bow let go: the string's twang, and the arrow's whoosh off.
      case 'twang':
        this.tone(196 * r(), { decay: 0.28, gain: 0.16, type: 'triangle', slide: 150, slideTime: 0.25 });
        this.tone(392 * r(), { decay: 0.12, gain: 0.05, type: 'triangle' });
        this.noise(0.12, { at: 0.02, type: 'bandpass', freq: 1500, sweep: 3200, q: 1.2, gain: 0.08 });
        break;
      // Its suction-cup arrow sticking: a rubbery thwop.
      case 'thwop':
        this.tone(170 * r(), { decay: 0.12, gain: 0.3, slide: 420, slideTime: 0.07 });
        this.noise(0.05, { type: 'lowpass', freq: 1200, gain: 0.15 });
        break;
      // The Thunder Spear's bolt: the snap of it, a buzz falling away, and the
      // crackle after.
      case 'zap': {
        const near = opts.near ?? 1;
        this.noise(0.04, { type: 'highpass', freq: 4200, gain: 0.3 * near, attack: 0.001 });
        this.tone(1700 * r(), { decay: 0.14, gain: 0.05 * near, type: 'sawtooth', slide: 180, slideTime: 0.12 });
        this.tone(95 * r(), { decay: 0.3, gain: 0.09 * near, type: 'sawtooth', slide: 60, slideTime: 0.26 });
        for (let i = 0; i < 4; i++) this.noise(0.03, { at: 0.05 + i * 0.05 + Math.random() * 0.02, type: 'bandpass', freq: 3000 + Math.random() * 3000, q: 3, gain: 0.16 * near, attack: 0.001 });
        break;
      }
      // The Galaxy Blade going round: stars ringing up the scale into the moment
      // it lands (opts.lands, seconds on).
      case 'starspin': {
        const lands = opts.lands ?? 0.3;
        for (const [i, n] of [72, 76, 79, 84, 88].entries()) this.tone(NOTE(n) * r(), { at: Math.max(0, lands - 0.3) + i * 0.055, decay: 0.2, gain: 0.05, type: 'triangle' });
        this.noise(lands, { type: 'bandpass', freq: 500, sweep: 1900, q: 1, gain: 0.12, attack: lands * 0.7 });
        break;
      }
      // The Rainbow Ray charging up, to the moment it fires (opts.lands, seconds on).
      case 'raycharge': {
        const lands = opts.lands ?? 0.2;
        this.tone(320 * r(), { attack: lands * 0.8, decay: lands * 0.25, gain: 0.05, type: 'triangle', slide: 1500, slideTime: lands });
        break;
      }
      // The Rainbow Ray firing: a rising chord of a zing, and the rush of it.
      case 'ray': {
        const near = opts.near ?? 1;
        for (const [i, n] of [76, 83, 88, 95].entries()) this.tone(NOTE(n) * r(), { at: i * 0.012, decay: 0.3, gain: 0.07 * near, type: 'triangle', slide: NOTE(n) * 0.5, slideTime: 0.3 });
        this.tone(1400 * r(), { decay: 0.2, gain: 0.05 * near, type: 'sawtooth', slide: 420, slideTime: 0.18 });
        this.noise(0.24, { type: 'bandpass', freq: 2800, sweep: 1100, q: 0.9, gain: 0.14 * near });
        break;
      }
      // The Meteor Staff raised: a shimmer rising as the sky answers.
      case 'summon': {
        const lands = opts.lands ?? 0.3;
        this.tone(180 * r(), { attack: lands * 0.8, decay: 0.35, gain: 0.05, type: 'triangle', slide: 700, slideTime: lands + 0.1, vibrato: 12 });
        this.noise(lands + 0.15, { type: 'highpass', freq: 1800, sweep: 6000, gain: 0.03, attack: lands * 0.8 });
        break;
      }
      // A meteor coming down: a whistle falling all the way (opts.secs) and the
      // roar of the air round it.
      case 'whistle': {
        const secs = opts.secs ?? 0.65;
        this.tone(1500 * r(), { attack: 0.03, decay: secs, gain: 0.07, slide: 170, slideTime: secs });
        this.noise(secs, { type: 'bandpass', freq: 2400, sweep: 320, q: 0.9, gain: 0.16, attack: secs * 0.8 });
        break;
      }
      // A firework's fuse catching (shared/room.js lightFirework): a short dry
      // fizz of sparks before the whistle of it going up (game.js fireworkLit).
      case 'fw-fizz':
        this.noise(0.9, { type: 'highpass', freq: 3400, gain: 0.14, attack: 0.02 });
        this.noise(0.3, { type: 'bandpass', freq: 5000, sweep: 2600, q: 1.4, gain: 0.1, attack: 0.15 });
        break;
      // A firework going up (blocks.js FIREWORK): a whistle rising the whole of
      // its flight (opts.secs), thin and shrill and ever so slightly warbly,
      // with a hiss of the sparks under it (game.js fireworkUp).
      case 'fw-whistle': {
        const secs = opts.secs ?? 1.4;
        this.tone(1400 * r(), { attack: 0.06, decay: secs, gain: 0.07, slide: 2600, slideTime: secs * 0.95, type: 'sine', vibrato: 9 });
        this.noise(secs, { type: 'bandpass', freq: 900, sweep: 3600, q: 1.1, gain: 0.1, attack: secs * 0.7 });
        break;
      }
      // A firework bursting high over the island: a soft, round bang, a little
      // crackle in it, softer the further off it was (game.js fireworkUp), and
      // a shower of the sparks it threw out crackling away after.
      case 'fw-bang': {
        const near = opts.near ?? 1;
        this.tone(160 * r(), { decay: 0.3, gain: 0.24 * near, slide: 60, slideTime: 0.26, attack: 0.004 });
        this.noise(0.28, { type: 'lowpass', freq: 2200, sweep: 300, gain: 0.2 * near });
        this.noise(0.04, { type: 'highpass', freq: 2600, gain: 0.14 * near, attack: 0.001 });
        for (let i = 0; i < 5; i++) this.noise(0.04, { at: 0.18 + i * 0.09 + Math.random() * 0.04, type: 'highpass', freq: 3000 + Math.random() * 2000, gain: 0.05 * near });
        break;
      }
      // A meteor landing: the deepest boom there is, with rocks raining down
      // after it. opts.near: how close, 1 right there.
      case 'kaboom': {
        const near = opts.near ?? 1;
        this.noise(0.03, { type: 'highpass', freq: 2200, gain: 0.5 * near, attack: 0.001 });
        this.tone(105 * r(), { decay: 0.9, gain: 0.5 * near, slide: 28, slideTime: 0.8, attack: 0.003 });
        this.tone(58 * r(), { decay: 1.1, gain: 0.32 * near, slide: 30, slideTime: 0.9 });
        this.noise(0.8, { type: 'lowpass', freq: 1400, sweep: 120, gain: 0.34 * near });
        for (let i = 0; i < 6; i++) this.noise(0.05, { at: 0.2 + i * 0.09 + Math.random() * 0.05, type: 'bandpass', freq: 700 + Math.random() * 900, q: 1.5, gain: 0.12 * near });
        break;
      }
      // A volcano's crater waking before it erupts: a long low rumble
      // rising out of the island's rock (game.js volcanoNews), softer the
      // further off it is (opts.near, 1 right there).
      case 'rumble': {
        const near = opts.near ?? 1;
        this.tone(34 * r(), { attack: 1.6, decay: 2.6, gain: 0.3 * near, slide: 66, slideTime: 4, vibrato: 6 });
        this.tone(52 * r(), { attack: 1.8, decay: 2.2, gain: 0.14 * near, slide: 90, slideTime: 3.6, type: 'triangle', vibrato: 9 });
        this.noise(4, { type: 'lowpass', freq: 90, sweep: 300, gain: 0.24 * near, attack: 1.9 });
        for (let i = 0; i < 5; i++) this.noise(0.08, { at: 0.7 + i * 0.6 + Math.random() * 0.15, type: 'bandpass', freq: 60 + Math.random() * 50, q: 4, gain: 0.16 * near });
        break;
      }
      // The crater blowing: a deep boom with the roar of lava out of it and
      // the rattle of the rocks it throws (game.js volcanoNews), softer the
      // further off it is (opts.near, 1 right there).
      case 'eruption': {
        const near = opts.near ?? 1;
        this.tone(88 * r(), { decay: 1.4, gain: 0.5 * near, slide: 26, slideTime: 1.1, attack: 0.004 });
        this.tone(48 * r(), { decay: 1.8, gain: 0.34 * near, slide: 24, slideTime: 1.5 });
        this.noise(0.05, { type: 'highpass', freq: 1800, gain: 0.3 * near, attack: 0.001 });
        this.noise(1.6, { type: 'lowpass', freq: 1600, sweep: 90, gain: 0.36 * near });
        this.noise(2.6, { type: 'bandpass', freq: 500, sweep: 180, q: 0.7, gain: 0.2 * near, attack: 0.7 });
        break;
      }
      // A tower blowing a bubble: a soft little bloop.
      case 'blow':
        this.tone(520 * r(), { decay: 0.1, gain: 0.05, slide: 1100, slideTime: 0.07 });
        break;
      // Blowing out birthday candles: a long breath, and hooray! A party horn
      // and a run of chimes over the paper of the confetti going up.
      case 'wish':
        this.noise(0.45, { type: 'bandpass', freq: 1500, sweep: 700, q: 0.5, gain: 0.16, attack: 0.08 });
        this.noise(0.08, { at: 0.42, type: 'highpass', freq: 2200, gain: 0.2 });
        for (const at of [0.45, 0.72]) this.tone(NOTE(74), { at, type: 'sawtooth', attack: 0.02, decay: 0.2, gain: 0.05, slide: NOTE(79), slideTime: 0.14 });
        [72, 76, 79, 84, 88].forEach((n, i) => this.tone(NOTE(n), { at: 0.5 + i * 0.08, decay: 0.5, gain: 0.08, type: 'triangle' }));
        break;
      // A slip of paper and a little chime: a present opening.
      case 'present':
        this.noise(0.22, { type: 'bandpass', freq: 3200, sweep: 1400, q: 0.7, gain: 0.12 });
        [79, 84, 88].forEach((n, i) => this.tone(NOTE(n), { at: 0.12 + i * 0.09, decay: 0.45, gain: 0.09, type: 'triangle' }));
        break;
      // Santa's sleigh (santa-view.js): a shake of its bells, or n of them, as
      // loud as it is near; a present let go of; and one shaking, something in it
      // knocking to get out.
      case 'sleighbells':
        for (let i = 0; i < (opts.n ?? 1); i++) this.sleighBells({ at: i * 0.21, gain: (opts.near ?? 1) * 3.4 * (i % 2 ? 0.6 : 1) });
        break;
      case 'gift-drop':
        this.noise(0.5, { type: 'bandpass', freq: 900, sweep: 2400, q: 0.8, gain: 0.07, attack: 0.12 });
        [88, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.1, decay: 0.3, gain: 0.05, type: 'triangle' }));
        break;
      case 'gift-shake':
        this.tone(190 * r(), { decay: 0.09, gain: 0.16, type: 'triangle', slide: 120 });
        for (let i = 0; i < 5; i++) this.noise(0.04, { at: 0.14 + i * 0.085, type: 'bandpass', freq: 850 + (i % 2) * 260, q: 2.5, gain: 0.13 });
        break;
      // His very special one (santa-special.js): its lid creaking up, with a small
      // curious "mm?" from inside; clapping shut; and bursting, a harp and
      // sleigh bells running up out of it.
      case 'gift-creak':
        for (let i = 0; i < 6; i++) this.noise(0.035, { at: i * 0.055, type: 'bandpass', freq: 620 + i * 130, q: 6, gain: 0.16 });
        this.tone(210, { type: 'triangle', attack: 0.05, decay: 0.32, gain: 0.05, slide: 330 });
        [[620, 760, 0.62], [760, 1010, 0.8]].forEach(([from, to, at]) => this.tone(from * r(), { at, type: 'triangle', attack: 0.02, decay: 0.16, gain: 0.09, slide: to }));
        break;
      case 'gift-clap':
        this.noise(0.06, { type: 'bandpass', freq: 780, q: 1.1, gain: 0.36 });
        this.tone(205, { decay: 0.12, gain: 0.26, type: 'triangle', slide: 92 });
        break;
      case 'gift-burst':
        this.noise(0.04, { type: 'highpass', freq: 1800, gain: 0.3 });
        this.noise(0.35, { type: 'lowpass', freq: 1500, sweep: 240, gain: 0.2 });
        this.tone(150, { decay: 0.4, gain: 0.3, slide: 48, slideTime: 0.3 });
        [60, 64, 67, 72, 74, 76, 79, 84, 86, 88, 91, 96].forEach((n, i) => this.tone(NOTE(n), { at: 0.05 + i * 0.042, attack: 0.003, decay: 0.55, gain: 0.075, type: 'triangle' }));
        [84, 88, 91, 96].forEach((n) => this.tone(NOTE(n), { at: 0.62, attack: 0.004, decay: 1.5, gain: 0.05, type: 'triangle' }));
        for (let i = 0; i < 6; i++) this.sleighBells({ at: 0.14 + i * 0.12, gain: 2.6 });
        break;
      case 'balloon-pop':
        this.noise(0.05, { type: 'highpass', freq: 1500, gain: 0.32 });
        this.tone(1000 * r(), { decay: 0.05, gain: 0.16, slide: 220 });
        break;
      case 'shield':
        this.noise(0.25, { type: 'bandpass', freq: 2500, sweep: 6000, gain: 0.18 });
        this.tone(500, { decay: 0.15, gain: 0.15, slide: 1600, slideTime: 0.1 });
        [79, 84, 88, 91].forEach((n, i) => this.tone(NOTE(n), { at: 0.2 + i * 0.07, decay: 0.3, gain: 0.06, type: 'triangle' }));
        break;
      case 'stomp':
        this.tone(78 * r(), { decay: 0.5, gain: (opts.near ?? 1) * 0.35, slide: 38, slideTime: 0.4 });
        this.noise(0.35, { type: 'lowpass', freq: 380, gain: (opts.near ?? 1) * 0.3 });
        break;
      // A mining bomb popping: a big soft boom with rubble rattling down,
      // softer the further off it was (game.js blast).
      case 'boom':
        this.tone(95 * r(), { decay: 0.55, gain: (opts.near ?? 1) * 0.3, slide: 40, slideTime: 0.45 });
        this.noise(0.5, { type: 'lowpass', freq: 700, sweep: 150, gain: (opts.near ?? 1) * 0.28 });
        this.noise(0.3, { at: 0.12, type: 'bandpass', freq: 1800, sweep: 500, q: 0.8, gain: (opts.near ?? 1) * 0.08 });
        break;
      case 'ouch':
        this.tone(150 * r(), { decay: 0.35, gain: 0.25, type: 'triangle', slide: 70, slideTime: 0.3, vibrato: 25 });
        this.noise(0.12, { type: 'bandpass', freq: 600, sweep: 1500, gain: 0.18 });
        break;
      case 'dizzy':
        [76, 74, 72, 71, 69].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.11, decay: 0.2, gain: 0.09, type: 'sine', vibrato: 15 }));
        break;
      case 'helpup':
        [72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.08, decay: 0.25, gain: 0.12, type: 'triangle' }));
        break;
      case 'bye':
        this.noise(0.3, { type: 'bandpass', freq: 1500, sweep: 400, gain: 0.15 });
        this.tone(NOTE(84), { at: 0.1, decay: 0.3, gain: 0.08 });
        break;
      case 'bunny':
        this.tone(1300 * r(), { decay: 0.07, gain: 0.08, slide: 1700 });
        this.tone(1500 * r(), { at: 0.1, decay: 0.06, gain: 0.06, slide: 1900 });
        break;
      case 'chick':
        for (let i = 0; i < 2; i++) this.tone(2100 * r(), { at: i * 0.13, decay: 0.07, gain: 0.07, slide: 2700 });
        break;
      case 'sheep':
        this.baa();
        break;
      // Pets (see pets.js); a bunny says what the island's bunnies do.
      case 'puppy':
        // Woof! Woof!
        for (let i = 0; i < 2; i++) {
          this.tone(520 * r(), { at: i * 0.2, type: 'sawtooth', attack: 0.01, decay: 0.11, gain: 0.05, slide: 330, slideTime: 0.1 });
          this.noise(0.08, { at: i * 0.2, type: 'bandpass', freq: 900, q: 1.5, gain: 0.08 });
        }
        break;
      case 'kitten':
        // Mew-ow.
        this.tone(780 * r(), { type: 'triangle', attack: 0.06, decay: 0.42, gain: 0.07, slide: 1150, slideTime: 0.18, vibrato: 25 });
        this.tone(1150 * r(), { at: 0.2, type: 'sine', attack: 0.02, decay: 0.25, gain: 0.04, slide: 700, slideTime: 0.25 });
        break;
      case 'hamster':
        // Squeak, squeak, squeak.
        for (let i = 0; i < 3; i++) this.tone(2700 * r(), { at: i * 0.09, decay: 0.05, gain: 0.05, slide: 3300, slideTime: 0.04 });
        break;
      case 'piglet':
        // Oink, oink.
        for (let i = 0; i < 2; i++) {
          this.tone(210 * r(), { at: i * 0.24, type: 'sawtooth', attack: 0.02, decay: 0.14, gain: 0.05, slide: 150, vibrato: 30 });
          this.noise(0.12, { at: i * 0.24, type: 'lowpass', freq: 600, gain: 0.07 });
        }
        break;
      case 'duckling':
        // Peep-peep, high and small.
        for (let i = 0; i < 2; i++) this.tone(2600 * r(), { at: i * 0.12, decay: 0.06, gain: 0.06, slide: 3100, slideTime: 0.05 });
        break;
      case 'parrot':
        // Hel-lo! (a squawk that goes up and down)
        this.tone(900 * r(), { type: 'square', attack: 0.02, decay: 0.16, gain: 0.03, slide: 1400, slideTime: 0.12, vibrato: 40 });
        this.tone(1300 * r(), { at: 0.18, type: 'square', attack: 0.02, decay: 0.2, gain: 0.03, slide: 800, slideTime: 0.18, vibrato: 40 });
        this.noise(0.08, { type: 'bandpass', freq: 2200, q: 2, gain: 0.05 });
        break;
      case 'tit':
        // Tsee-tsee-tsee, and a little trill.
        for (let i = 0; i < 3; i++) this.tone(6200 * r(), { at: i * 0.07, decay: 0.04, gain: 0.03, slide: 7000, slideTime: 0.03 });
        for (let i = 0; i < 4; i++) this.tone(4200 * r(), { at: 0.24 + i * 0.03, decay: 0.025, gain: 0.025 });
        break;
      case 'dragon':
        // A tiny roar, and a puff of sparkles.
        this.tone(260 * r(), { type: 'sawtooth', attack: 0.05, decay: 0.4, gain: 0.05, slide: 520, slideTime: 0.25, vibrato: 35 });
        this.noise(0.35, { type: 'bandpass', freq: 700, sweep: 1600, q: 0.8, gain: 0.08, attack: 0.03 });
        for (let i = 0; i < 3; i++) this.tone(NOTE(86 + PENTA[i]), { at: 0.32 + i * 0.06, decay: 0.2, gain: 0.03 });
        break;
      // The racing dragons (shared/skyrace.js): a Pufflewing's gruff croak, a
      // Lampwing's soft trill, a Kelpmane's long bubbling call, a Cragram's bleat.
      case 'pufflewing':
        for (const at of [0, 0.16]) this.tone(210 * r(), { at, type: 'sawtooth', attack: 0.02, decay: 0.16, gain: 0.05, slide: 150, slideTime: 0.13, vibrato: 28 });
        this.noise(0.22, { type: 'bandpass', freq: 620, q: 1.6, gain: 0.05, attack: 0.02 });
        break;
      case 'lampwing':
        for (let i = 0; i < 6; i++) this.tone((620 + 90 * Math.sin(i * 1.4)) * r(), { at: i * 0.055, type: 'triangle', attack: 0.012, decay: 0.09, gain: 0.05 });
        this.tone(NOTE(88), { at: 0.36, decay: 0.5, gain: 0.02 });
        break;
      case 'kelpmane':
        this.tone(170 * r(), { type: 'triangle', attack: 0.07, decay: 0.75, gain: 0.08, slide: 330, slideTime: 0.4, vibrato: 9 });
        for (let i = 0; i < 4; i++) this.tone((420 + Math.random() * 260), { at: 0.1 + i * 0.09, attack: 0.008, decay: 0.07, gain: 0.03, slide: 820, slideTime: 0.06 });
        break;
      case 'cragram':
        this.tone(165 * r(), { type: 'sawtooth', attack: 0.04, decay: 0.55, gain: 0.055, slide: 135, slideTime: 0.45, vibrato: 13 });
        this.noise(0.45, { type: 'bandpass', freq: 480, q: 1.1, gain: 0.05, attack: 0.05 });
        break;
      // One beat of a dragon's wings, and through a gate on a gust of wind: a
      // rush of air and its lanterns ringing, a note higher each gate.
      case 'flap':
        this.noise(0.26, { type: 'lowpass', freq: 240 + (opts.speed ?? 10) * 12, sweep: 110, gain: 0.09, attack: 0.05 });
        break;
      case 'gate':
        this.noise(0.55, { type: 'bandpass', freq: 500, sweep: 2100, q: 0.7, gain: 0.13, attack: 0.05 });
        [0, 2, 4].forEach((k, i) => this.tone(NOTE(72 + PENTA[((opts.n ?? 0) + k) % PENTA.length] + 12 * (Math.floor((opts.n ?? 0) / PENTA.length) % 2)), { at: i * 0.07, type: 'triangle', decay: 0.45, gain: 0.045 }));
        break;
      case 'roar':
        // The volcano island's great dragon: a deep, rumbling roar.
        this.tone(95 * r(), { type: 'sawtooth', attack: 0.08, decay: 0.9, gain: 0.07, slide: 150, slideTime: 0.35, vibrato: 18 });
        this.tone(140 * r(), { type: 'square', attack: 0.1, decay: 0.7, gain: 0.025, slide: 90, slideTime: 0.6 });
        this.noise(0.9, { type: 'bandpass', freq: 350, sweep: 900, q: 0.7, gain: 0.12, attack: 0.06 });
        break;
      case 'fire':
        // Its fire: a long roaring whoosh of flames.
        this.noise(1.2, { type: 'lowpass', freq: 500, sweep: 2600, gain: 0.22, attack: 0.08 });
        this.noise(1.1, { at: 0.05, type: 'bandpass', freq: 1400, sweep: 700, q: 0.6, gain: 0.08 });
        break;
      case 'duck':
        for (let i = 0; i < 2; i++) this.quack(i * 0.18);
        break;
      case 'butterfly':
        for (let i = 0; i < 3; i++) this.tone(NOTE(96 + PENTA[i]), { at: i * 0.05, decay: 0.12, gain: 0.04 });
        break;
      case 'bird': {
        // A little song of quick whistles, never quite the same twice.
        const notes = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < notes; i++) {
          const f = 2300 + Math.random() * 1500;
          this.tone(f, { at: i * 0.11, decay: 0.07, gain: 0.05, slide: f * (Math.random() < 0.5 ? 1.35 : 0.75), slideTime: 0.06 });
        }
        break;
      }
      case 'owl':
        // Hoo... hoo-hoo.
        [0, 0.45, 0.62].forEach((at, i) => this.tone(i ? 390 : 420, { at, attack: 0.04, decay: i === 2 ? 0.45 : 0.25, gain: 0.09, slide: i ? 360 : 400, vibrato: 4 }));
        break;
      case 'bee':
        this.tone(190 * r(), { type: 'sawtooth', attack: 0.06, decay: 0.55, gain: 0.025, vibrato: 14, slide: 215 * r() });
        this.tone(380 * r(), { type: 'triangle', attack: 0.06, decay: 0.5, gain: 0.015, vibrato: 20 });
        break;
      case 'mosquito':
        // Neeee-e-e-e: a giant mosquito's thin whine, higher than a bee's,
        // rising and falling as it drones about — the monster's, as it darts
        // at you.
        this.tone(560 * r(), { type: 'sawtooth', attack: 0.1, decay: 0.8, gain: 0.014, vibrato: 7, slide: 700 * r(), slideTime: 0.6 });
        this.tone(1120 * r(), { type: 'triangle', attack: 0.1, decay: 0.7, gain: 0.005, vibrato: 11 });
        break;
      case 'queen':
        // The Queen Mosquito's whine: the same thin drone, but much deeper
        // and bigger — she is half as big again — and it goes on longer.
        this.tone(210 * r(), { type: 'sawtooth', attack: 0.15, decay: 1.6, gain: 0.03, vibrato: 5, slide: 260 * r(), slideTime: 1.2 });
        this.tone(420 * r(), { type: 'triangle', attack: 0.15, decay: 1.5, gain: 0.012, vibrato: 8 });
        this.tone(105 * r(), { type: 'sawtooth', attack: 0.2, decay: 1.8, gain: 0.02, vibrato: 3 });
        break;
      case 'spider':
        // Tk-tk-tk-tk: a giant spider's legs skittering over the bricks as
        // it scuttles at you, quicker and quicker away.
        for (let i = 0; i < 6; i++) {
          const at = i * (0.05 - i * 0.004);
          this.noise(0.014, { at, type: 'highpass', freq: 2800, gain: 0.06 });
          this.tone(1300 - i * 80, { at, decay: 0.028, gain: 0.026, slide: 700, slideTime: 0.028 });
        }
        break;
      case 'rattle':
        // Clack-a-clack-a-clack: Rattlebones' bones, falling apart or coming at you.
        for (let i = 0; i < 7; i++) {
          const at = i * 0.055 + Math.random() * 0.015;
          this.noise(0.012, { at, type: 'bandpass', freq: 1500 + Math.random() * 1500, q: 4, gain: 0.2 });
          this.tone((640 + Math.random() * 500) * r(), { at, decay: 0.03, gain: 0.04, type: 'square' });
        }
        break;
      case 'growl':
        // Grrrr: a Shadow Wolf closing in.
        this.tone(88 * r(), { type: 'sawtooth', attack: 0.06, decay: 0.6, gain: 0.06, slide: 76, vibrato: 26 });
        this.tone(176 * r(), { type: 'square', attack: 0.08, decay: 0.45, gain: 0.014, vibrato: 26 });
        break;
      case 'howl':
        // Aroooo: up, held, and away.
        this.tone(300 * r(), { type: 'sawtooth', attack: 0.25, decay: 1.7, gain: 0.03, slide: 620, slideTime: 0.55, vibrato: 5 });
        this.tone(600 * r(), { type: 'sine', attack: 0.25, decay: 1.6, gain: 0.05, slide: 1200, slideTime: 0.55, vibrato: 5 });
        break;
      case 'caw':
        // A Thunderhawk's screech, from high up, and a crackle under it.
        this.tone(1500 * r(), { type: 'sawtooth', attack: 0.02, decay: 0.42, gain: 0.03, slide: 720, slideTime: 0.36, vibrato: 30 });
        this.noise(0.2, { type: 'bandpass', freq: 3200, q: 2, gain: 0.05 });
        break;
      case 'magpie':
        // Jinx the Magpie's chatter: a rattle of quick harsh chaks, laughing.
        for (let i = 0; i < 5; i++) {
          const f = (1100 + (i % 2) * 260) * r();
          this.tone(f, { type: 'sawtooth', at: i * 0.075, attack: 0.004, decay: 0.06, gain: 0.04, slide: f * 0.7, slideTime: 0.05 });
          this.noise(0.04, { at: i * 0.075, type: 'bandpass', freq: 2600, q: 2.5, gain: 0.05 });
        }
        break;
      case 'bell':
        // A Golden Bell ringing out, or a Singing Stone's note (opts.n: the
        // MIDI note; a stone's is softer and shorter, a bell's long and deep).
        this.bell(opts.n ?? 67, opts);
        break;
      case 'buzz':
        // A wrong Singing Stone: a low, sorry buzz.
        this.tone(140, { type: 'square', decay: 0.42, gain: 0.05, slide: 110, slideTime: 0.4 });
        this.tone(147, { type: 'square', decay: 0.42, gain: 0.04, slide: 116, slideTime: 0.4 });
        break;
      case 'hiss':
        // Ssss: a Stingtail's tail, or three heads of a Swamp Hydra.
        this.noise(0.5, { type: 'highpass', freq: 4200, sweep: 6400, gain: 0.08, attack: 0.05 });
        this.tone(170 * r(), { type: 'sawtooth', attack: 0.04, decay: 0.3, gain: 0.018, vibrato: 18 });
        break;
      case 'chomp':
        // Clop-clop: a Mimic's lid coming down on its teeth.
        for (let i = 0; i < 2; i++) {
          this.noise(0.03, { at: i * 0.14, type: 'bandpass', freq: 900, q: 2, gain: 0.3 });
          this.tone(150 * r(), { at: i * 0.14, decay: 0.08, gain: 0.14, slide: 80, slideTime: 0.06, attack: 0.002 });
        }
        break;
      case 'gotcha':
        // A fake golden chest found out (a Golden Mimic): its lid bursting
        // up with a whoop, a jingle of fool's gold, then a big clop-clop.
        this.noise(0.14, { type: 'bandpass', freq: 500, sweep: 2600, q: 1.5, gain: 0.16 });
        this.tone(NOTE(62), { decay: 0.24, gain: 0.09, slide: NOTE(86), slideTime: 0.18, type: 'square' });
        [88, 93, 91, 96, 100].forEach((n, i) => this.tone(NOTE(n), { at: 0.1 + i * 0.05, decay: 0.14, gain: 0.05, type: 'triangle' }));
        for (let i = 0; i < 2; i++) {
          this.noise(0.035, { at: 0.36 + i * 0.13, type: 'bandpass', freq: 800, q: 2, gain: 0.34 });
          this.tone(120, { at: 0.36 + i * 0.13, decay: 0.09, gain: 0.16, slide: 65, slideTime: 0.07, attack: 0.002 });
        }
        break;
      case 'chant':
        // A Grumble Wizard muttering his magic: strange little notes going up.
        [71, 75, 78, 83, 87].forEach((n, i) => this.tone(NOTE(n) * r(), { at: i * 0.08, decay: 0.3, gain: 0.05, type: 'triangle', vibrato: 12 }));
        this.noise(0.5, { type: 'highpass', freq: 6000, sweep: 9000, gain: 0.03 });
        break;
      case 'blink':
        // Pwip: gone, and back somewhere else.
        this.tone(320 * r(), { decay: 0.16, gain: 0.08, slide: 2200, slideTime: 0.14, type: 'triangle' });
        this.noise(0.1, { type: 'highpass', freq: 5000, gain: 0.05 });
        break;
      case 'bellow':
        // A great slow grumble: a Cyclops or a Grumble Oak, deep down.
        this.tone(52 * r(), { type: 'sawtooth', attack: 0.12, decay: 0.9, gain: 0.09, slide: 42, vibrato: 7 });
        this.tone(104 * r(), { type: 'triangle', attack: 0.12, decay: 0.8, gain: 0.05, slide: 84, vibrato: 7 });
        break;
      case 'mole':
        // Shff-shff-pop! Mr. Mole coming up out of his burrow: earth
        // shifting under the ground, then the burst of dirt as he breaks
        // the surface, with a cross little grunt.
        for (let i = 0; i < 3; i++) this.noise(0.1, { at: i * 0.09, type: 'lowpass', freq: 420, gain: 0.12 });
        this.noise(0.4, { at: 0.28, type: 'bandpass', freq: 900, sweep: 320, q: 0.7, gain: 0.2 });
        this.tone(240 * r(), { at: 0.3, type: 'sawtooth', attack: 0.03, decay: 0.16, gain: 0.05, slide: 170, vibrato: 16 });
        break;
      case 'fish':
        // Blub, blub.
        for (let i = 0; i < 2; i++) this.tone(500 * r(), { at: i * 0.12, decay: 0.08, gain: 0.06, slide: 900, slideTime: 0.06 });
        break;
      case 'dolphin':
        // Clicks, and a whistle.
        for (let i = 0; i < 4; i++) this.noise(0.012, { at: i * 0.045, type: 'highpass', freq: 3500, gain: 0.12 });
        this.tone(1800 * r(), { at: 0.22, decay: 0.3, gain: 0.05, slide: 2900, slideTime: 0.25, vibrato: 60 });
        break;
      case 'whale':
        // A long, low song.
        this.tone(170 * r(), { attack: 0.3, decay: 1.4, gain: 0.12, slide: 120, slideTime: 1.2, vibrato: 3 });
        this.tone(250 * r(), { at: 0.9, attack: 0.3, decay: 1.2, gain: 0.08, slide: 330, slideTime: 1, vibrato: 4 });
        break;
      case 'turtle':
        this.tone(220 * r(), { decay: 0.18, gain: 0.07, type: 'triangle', slide: 180 });
        break;
      case 'crab':
        // Snip, snip.
        for (let i = 0; i < 2; i++) this.noise(0.03, { at: i * 0.14, type: 'bandpass', freq: 2600, q: 4, gain: 0.18 });
        break;
      case 'octopus':
        this.tone(650 * r(), { decay: 0.16, gain: 0.08, slide: 220, slideTime: 0.14 });
        break;
      case 'penguin':
        // Aah, aah! (a baby penguin pet says it too, as the island's penguins do)
        for (let i = 0; i < 2; i++) this.tone(620 * r(), { at: i * 0.2, type: 'sawtooth', decay: 0.13, gain: 0.05, slide: 480, vibrato: 25 });
        break;
      case 'seal':
        // Arf! Arf!
        for (let i = 0; i < 2 + (Math.random() < 0.5 ? 1 : 0); i++) this.tone(360 * r(), { at: i * 0.22, type: 'sawtooth', decay: 0.12, gain: 0.07, slide: 230 });
        break;
      case 'spout':
        // Pfoosh!
        this.noise(0.9, { type: 'bandpass', freq: 1200, sweep: 500, q: 0.6, gain: 0.22, attack: 0.05 });
        break;
      case 'pony':
        this.neigh(1);
        break;
      case 'unicorn':
        this.neigh(1.25);
        // ...and a sparkle.
        for (let i = 0; i < 4; i++) this.tone(NOTE(88 + PENTA[(i * 2) % 5]), { at: 0.5 + i * 0.07, decay: 0.25, gain: 0.04 });
        break;
      case 'reindeer':
        // A snort, and the bell on its collar.
        this.noise(0.18, { type: 'lowpass', freq: 700, gain: 0.12 });
        for (let i = 0; i < 3; i++) this.tone(2350 * r(), { at: 0.15 + i * 0.09, decay: 0.3, gain: 0.03 });
        break;
      case 'dog':
        // Woof! Woof! — big and glad to see you.
        for (let i = 0; i < 2; i++) {
          this.tone(180 * r(), { at: i * 0.28, type: 'sawtooth', decay: 0.14, gain: 0.09, slide: 120, slideTime: 0.12 });
          this.noise(0.1, { at: i * 0.28, type: 'lowpass', freq: 900, gain: 0.06 });
        }
        break;
      case 'cow':
        // Moooo.
        this.tone(150 * r(), { type: 'sawtooth', attack: 0.12, decay: 0.85, gain: 0.05, slide: 118, slideTime: 0.8, vibrato: 2 });
        this.tone(300 * r(), { type: 'triangle', attack: 0.12, decay: 0.7, gain: 0.03, slide: 236, slideTime: 0.7 });
        break;
      case 'elephant':
      case 'trumpet':
        // A trumpet, high and wobbly.
        this.tone(520 * r(), { type: 'sawtooth', attack: 0.05, decay: 0.7, gain: 0.06, slide: 760, slideTime: 0.25, vibrato: 30 });
        this.tone(1040 * r(), { type: 'square', attack: 0.05, decay: 0.55, gain: 0.015, slide: 1500, slideTime: 0.25, vibrato: 30 });
        break;
      case 'giraffe':
        // A soft hum.
        this.tone(105 * r(), { type: 'triangle', attack: 0.2, decay: 0.7, gain: 0.08, vibrato: 3 });
        break;
      case 'lion':
      case 'tiger':
        // A big friendly roar, rolling down.
        this.tone((name === 'tiger' ? 150 : 130) * r(), { type: 'sawtooth', attack: 0.06, decay: 0.9, gain: 0.06, slide: 80, slideTime: 0.85, vibrato: 25 });
        this.noise(0.8, { type: 'lowpass', freq: 600, gain: 0.1, attack: 0.05 });
        break;
      case 'zebra':
        // A bark and a bray: hee-haw, quick.
        for (let i = 0; i < 2; i++) this.tone((i ? 420 : 640) * r(), { at: i * 0.18, type: 'sawtooth', decay: 0.16, gain: 0.05, slide: i ? 300 : 520, vibrato: 12 });
        break;
      case 'hippo':
      case 'rhino':
        // A deep grunt.
        this.tone(70 * r(), { type: 'sawtooth', attack: 0.03, decay: 0.4, gain: 0.08, slide: 55, vibrato: 8 });
        this.noise(0.3, { type: 'lowpass', freq: 300, gain: 0.1 });
        break;
      case 'panda':
        // A little bleat.
        this.tone(330 * r(), { type: 'triangle', attack: 0.03, decay: 0.3, gain: 0.07, slide: 280, vibrato: 10 });
        break;
      case 'flamingo':
        // Honk-honk, nasal.
        for (let i = 0; i < 2; i++) this.tone(480 * r(), { at: i * 0.2, type: 'square', decay: 0.14, gain: 0.03, slide: 440 });
        break;
      case 'monkey':
        // Ooh-ooh-aah-aah!
        for (let i = 0; i < 4; i++) this.tone((i < 2 ? 520 : 880) * r(), { at: i * 0.14, type: 'triangle', decay: 0.12, gain: 0.07, slide: i < 2 ? 700 : 1100, slideTime: 0.1 });
        break;
      case 'kangaroo':
        // A soft cough of a chuff.
        for (let i = 0; i < 3; i++) this.noise(0.06, { at: i * 0.12, type: 'bandpass', freq: 700 * r(), q: 2, gain: 0.08 });
        break;
      case 'camel':
        // A grumble and a grumble: hmm-hmm, low and chewy.
        for (let i = 0; i < 2; i++) this.tone(240 * r(), { at: i * 0.26, type: 'sawtooth', attack: 0.05, decay: 0.24, gain: 0.05, slide: 180, slideTime: 0.2, vibrato: 16 });
        break;
      case 'polarbear':
        // A gentle rumble.
        this.tone(170 * r(), { type: 'sawtooth', attack: 0.08, decay: 0.55, gain: 0.04, slide: 120, vibrato: 18 });
        this.noise(0.4, { type: 'lowpass', freq: 400, gain: 0.08, attack: 0.05 });
        break;
      case 'hoof':
        // Clip-clop, or big soft paws (big).
        this.noise(0.05, { type: 'bandpass', freq: opts.big ? 300 : 1400 * r(), q: opts.big ? 1 : 3, gain: opts.big ? 0.14 : 0.1 });
        this.tone(opts.big ? 70 : 220 * r(), { decay: 0.06, gain: opts.big ? 0.1 : 0.04 });
        break;
      case 'seagull':
        // Kee-ow, kee-ow!
        for (let i = 0, n = Math.random() < 0.5 ? 2 : 3; i < n; i++) {
          this.tone(1500 * r(), { at: i * 0.32, type: 'triangle', decay: 0.22, gain: 0.07, slide: 900, slideTime: 0.2, vibrato: 30 });
          this.tone(3000 * r(), { at: i * 0.32, decay: 0.12, gain: 0.015, slide: 1800 });
        }
        break;
      // Vehicles: each starts up with its own sound, and honks its own way
      // (type): the car beep-beeps, the boat toots, the mine cart rings its
      // bell, the digger goes vrrrm, the bus goes honk-honk, the ferry
      // gives one long, low toot, the helicopter goes beep-boop, the
      // balloon's burner roars, the kick scooter's bell goes ring-ring, and
      // the paint van beeps its horn;
      // the sled gives a whistle as it sets off.
      case 'helicopter':
      case 'balloon':
      case 'bus':
      case 'ferry':
      case 'car':
      case 'boat':
      case 'digger':
      case 'minecart':
      case 'scooter':
      case 'paintvan':
      case 'kart':
        this.tone(70 * r(), { type: 'sawtooth', attack: 0.05, decay: 0.45, gain: 0.05, slide: 110, slideTime: 0.3, vibrato: 14 });
        this.play('honk', { type: name });
        break;
      // A sled has no engine to start: just its whistle.
      case 'sled':
        this.play('honk', { type: name });
        break;
      case 'honk':
        if (opts.type === 'balloon') {
          this.play('burner');
        } else if (opts.type === 'helicopter') {
          this.tone(NOTE(76), { type: 'square', attack: 0.01, decay: 0.14, gain: 0.04 });
          this.tone(NOTE(69), { at: 0.16, type: 'square', attack: 0.01, decay: 0.2, gain: 0.04 });
          this.tone(NOTE(81), { type: 'triangle', attack: 0.01, decay: 0.3, gain: 0.04, at: 0.08 });
        } else if (opts.type === 'ferry') {
          this.tone(NOTE(43), { type: 'square', attack: 0.06, decay: 1.1, gain: 0.05, vibrato: 2 });
          this.tone(NOTE(50), { type: 'triangle', attack: 0.06, decay: 1.1, gain: 0.07 });
        } else if (opts.type === 'bus') {
          for (let i = 0; i < 2; i++) {
            this.tone(NOTE(60), { at: i * 0.24, type: 'square', attack: 0.015, decay: 0.2, gain: 0.045 });
            this.tone(NOTE(64), { at: i * 0.24, type: 'triangle', attack: 0.015, decay: 0.2, gain: 0.06 });
          }
        } else if (opts.type === 'boat') {
          this.tone(NOTE(55), { type: 'square', attack: 0.04, decay: 0.7, gain: 0.05, vibrato: 3 });
          this.tone(NOTE(62), { type: 'triangle', attack: 0.04, decay: 0.7, gain: 0.06 });
        } else if (opts.type === 'minecart') {
          for (let i = 0; i < 2; i++) this.tone(2100 * r(), { at: i * 0.16, decay: 0.45, gain: 0.05 });
        } else if (opts.type === 'scooter') {
          // Ring-ring! A bright little bell, twice over.
          for (let i = 0; i < 2; i++) {
            this.tone(2350 * r(), { at: i * 0.13, type: 'square', attack: 0.002, decay: 0.16, gain: 0.03 });
            this.tone(3520 * r(), { at: i * 0.13, type: 'triangle', attack: 0.002, decay: 0.1, gain: 0.018 });
          }
        } else if (opts.type === 'sled') {
          // A cheerful whistle: whee-ee, as you set off down the hill.
          for (let i = 0; i < 2; i++) {
            this.tone(NOTE(76 - i * 5), { at: i * 0.18, type: 'triangle', attack: 0.01, decay: 0.22, gain: 0.05, slide: -250, slideTime: 0.18 });
          }
        } else if (opts.type === 'digger') {
          this.noise(0.5, { type: 'bandpass', freq: 900, sweep: 1600, q: 2, gain: 0.12, attack: 0.03 });
          this.tone(90 * r(), { type: 'sawtooth', attack: 0.04, decay: 0.5, gain: 0.05, slide: 130, vibrato: 25 });
        } else {
          for (let i = 0; i < 2; i++) {
            this.tone(NOTE(71), { at: i * 0.17, type: 'square', attack: 0.01, decay: 0.12, gain: 0.04 });
            this.tone(NOTE(75), { at: i * 0.17, type: 'triangle', attack: 0.01, decay: 0.12, gain: 0.06 });
          }
        }
        break;
      case 'burner':
        // The balloon's burner: a whoosh of flame.
        this.noise(0.7, { type: 'bandpass', freq: 500, sweep: 900, q: 0.7, gain: 0.16, attack: 0.06 });
        this.noise(0.5, { type: 'lowpass', freq: 220, gain: 0.12, attack: 0.05 });
        break;
      case 'liftoff':
        // Up into the air: the rotor winding up, or the burner roaring.
        if (opts.type === 'balloon') this.play('burner');
        else {
          this.tone(60, { type: 'sawtooth', attack: 0.05, decay: 0.7, gain: 0.05, slide: 180, slideTime: 0.6, vibrato: 30 });
          for (let i = 0; i < 5; i++) this.noise(0.06, { at: i * 0.12, type: 'lowpass', freq: 300 + i * 80, gain: 0.12 });
        }
        break;
      case 'motor':
        // A puttering engine, higher the faster it goes; the digger grinds;
        // the helicopter's rotor goes whup-whup, and the balloon is quiet but
        // for its burner now and then.
        if (opts.type === 'helicopter') {
          for (let i = 0; i < 3; i++) this.noise(0.05, { at: i * 0.11, type: 'lowpass', freq: 380, gain: 0.1 });
          break;
        }
        if (opts.type === 'balloon') {
          if (Math.random() < 0.3) this.play('burner');
          break;
        }
        if (opts.type === 'scooter') {
          // No engine at all: little wheels whirring along the ground.
          this.noise(0.16, { type: 'lowpass', freq: 500 + (opts.speed ?? 0) * 60, gain: 0.035 });
          this.tone(120 + (opts.speed ?? 0) * 10, { type: 'sine', attack: 0.02, decay: 0.14, gain: 0.012 });
          break;
        }
        if (opts.type === 'sled') {
          // No engine either: runners hissing over the snow, higher the faster.
          this.noise(0.2, { type: 'bandpass', freq: 900 + (opts.speed ?? 0) * 90, q: 0.8, gain: 0.03 });
          break;
        }
        this.tone((opts.type === 'digger' ? 55 : 80) + (opts.speed ?? 0) * 6, { type: 'sawtooth', attack: 0.02, decay: 0.18, gain: 0.025, vibrato: 20 });
        this.noise(0.12, { type: 'lowpass', freq: opts.type === 'boat' || opts.type === 'ferry' ? 900 : 400, gain: 0.05 });
        break;
      case 'clack':
        // Clickety-clack over the joins of the rails.
        this.noise(0.04, { type: 'bandpass', freq: 2000 * r(), q: 5, gain: 0.12 });
        this.noise(0.04, { at: 0.07, type: 'bandpass', freq: 1700 * r(), q: 5, gain: 0.1 });
        break;
      case 'emote':
        this.emote(opts.emote);
        break;
      default:
        break;
    }
  }

  baa() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t);
    o.frequency.linearRampToValueAtTime(260, t + 0.5);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 18;
    depth.gain.value = 18;
    lfo.connect(depth).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(f).connect(g).connect(this.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.6);
    lfo.stop(t + 0.6);
  }

  quack(at) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(380, t);
    o.frequency.exponentialRampToValueAtTime(250, t + 0.12);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1000;
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(f).connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  emote(key) {
    switch (key) {
      case 'wave':
        this.tone(NOTE(79), { decay: 0.2, gain: 0.1 });
        this.tone(NOTE(84), { at: 0.12, decay: 0.3, gain: 0.1 });
        break;
      case 'dance':
        [72, 76, 79, 76, 72, 79, 84].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.14, decay: 0.12, gain: 0.08, type: 'triangle' }));
        break;
      case 'cheer':
        this.tone(NOTE(76), { decay: 0.4, gain: 0.1, slide: NOTE(88), slideTime: 0.3, type: 'triangle' });
        break;
      case 'hearts':
        [84, 88, 91].forEach((n, i) => this.tone(NOTE(n), { at: i * 0.09, decay: 0.3, gain: 0.07 }));
        break;
      case 'clap':
        for (let i = 0; i < 3; i++) this.noise(0.06, { at: i * 0.18, type: 'bandpass', freq: 2200, q: 1, gain: 0.25 });
        break;
      case 'sleepy':
        this.tone(NOTE(67), { decay: 0.8, gain: 0.07, slide: NOTE(60), slideTime: 0.8, type: 'triangle' });
        break;
      case 'laugh':
        for (let i = 0; i < 4; i++) this.tone(NOTE(81 - i), { at: i * 0.1, decay: 0.07, gain: 0.08, type: 'triangle', vibrato: 20 });
        break;
      case 'surprise':
        this.tone(NOTE(76), { decay: 0.18, gain: 0.1, slide: NOTE(91), slideTime: 0.12, type: 'triangle' });
        break;
      default:
        break;
    }
  }

  // "Animal talk": a little burst of pitched syllables for a phrase.
  babble(text, voice = 0) {
    if (!this.ready) return;
    // Letters of any alphabet: a Hangul syllable, a kana or an A each count once.
    const letters = [...text].filter((ch) => /[\p{L}\p{N}]/u.test(ch));
    const count = Math.min(14, Math.max(2, Math.round(letters.length / 2)));
    const base = 380 + (voice % 7) * 38;
    for (let i = 0; i < count; i++) {
      const c = letters[(i * 2) % Math.max(1, letters.length)]?.codePointAt(0) ?? 97;
      const f = base * (1 + ((c % 7) - 3) * 0.06) * (text.endsWith('?') && i === count - 1 ? 1.3 : 1);
      this.tone(f, { at: i * 0.075, decay: 0.06, gain: 0.07, type: 'triangle' });
      this.tone(f * 2.01, { at: i * 0.075, decay: 0.04, gain: 0.02 });
    }
  }

  // A piano key (MIDI note n), softer from further away (gain): a quick
  // hammer strike that rings on, the high notes dying away sooner, with a
  // little of the octave and the twelfth over it and a soft thump of the
  // hammer; a grand rings a little longer.
  piano(n, { gain = 1, grand = false, at = 0, dest = null } = {}) {
    if (!this.ready) return;
    const f = NOTE(n);
    const ring = (grand ? 1.8 : 1.4) * 2 ** ((60 - n) / 24);
    this.tone(f, { type: 'triangle', at, dest, attack: 0.004, decay: ring, gain: 0.2 * gain });
    this.tone(f * 2, { at, dest, attack: 0.004, decay: ring * 0.5, gain: 0.07 * gain });
    this.tone(f * 3, { at, dest, attack: 0.004, decay: ring * 0.2, gain: 0.03 * gain });
    this.noise(0.03, { at, dest, type: 'bandpass', freq: f * 4, q: 1.5, gain: 0.04 * gain });
  }

  // Happy Birthday on the piano round a cake (shared/party.js SONG_MS), an
  // oom-pah-pah under the tune, the island's music quiet until it is over. Says
  // how to stop it (faded away) before it is.
  birthday() {
    if (!this.ready) return () => {};
    const BEAT = 0.4;
    const { bus, stop } = this.tune(BIRTHDAY_TUNE.reduce((n, [, beats]) => n + beats, 0) * BEAT + 1);
    // Each note of the tune and its beats, on from the two notes before the
    // first bar; and each bar's chord: its low note and the two beats after it.
    let at = 0;
    for (const [n, beats] of BIRTHDAY_TUNE) {
      this.piano(n, { at: at * BEAT, dest: bus });
      at += beats;
    }
    BIRTHDAY_BARS.forEach(([bass, chord], i) => {
      const bar = 1 + i * 3;
      this.piano(bass, { at: bar * BEAT, dest: bus, gain: 0.3 });
      const last = i === BIRTHDAY_BARS.length - 1;
      for (const beat of last ? [0] : [1, 2]) for (const n of chord) this.piano(n, { at: (bar + beat) * BEAT, dest: bus, gain: last ? 0.2 : 0.1 });
    });
    return stop;
  }

  // Somewhere for a tune `secs` long to play to, the island's music quiet until it
  // is over (and the tune quieter under words said out loud): { bus, stop (how to
  // stop it, faded away, before it is) }.
  tune(secs) {
    const bus = this.ctx.createGain();
    bus.connect(this.sfx);
    this.tunes.add(bus);
    this.setLevels({});
    const stop = (fade = true) => {
      if (!this.tunes.delete(bus)) return;
      clearTimeout(timer);
      this.setLevels({});
      if (fade) bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      setTimeout(() => bus.disconnect(), 1500);
    };
    const timer = setTimeout(() => stop(false), secs * 1000);
    return { bus, stop };
  }

  // Jingle Bells as Santa Claus flies in (santa-view.js), on a music box, soft
  // chords under it and sleigh bells on every beat: { stop, going (whether it
  // still is) }.
  jingleBells() {
    if (!this.ready || this.sfxLevel <= 0) return { stop: () => {}, going: false };
    const BEAT = 0.27;
    const { bus, stop } = this.tune(JINGLE_BARS.length * 4 * BEAT + 1.2);
    let at = 0;
    for (const [n, beats] of JINGLE_TUNE) {
      const t = at * BEAT;
      this.tone(NOTE(n + 12), { at: t, dest: bus, attack: 0.005, decay: 0.55 + beats * 0.25, gain: 0.14, type: 'triangle' });
      this.tone(NOTE(n + 24), { at: t, dest: bus, attack: 0.004, decay: 0.32, gain: 0.05 });
      this.tone(NOTE(n + 12) * 5.4, { at: t, dest: bus, attack: 0.002, decay: 0.08, gain: 0.015 });
      at += beats;
    }
    JINGLE_BARS.forEach(([bass, chord], i) => {
      const last = i === JINGLE_BARS.length - 1;
      for (const beat of last ? [0] : [0, 2]) this.tone(NOTE(bass + (beat ? 7 : 0)), { at: (i * 4 + beat) * BEAT, dest: bus, attack: 0.01, decay: last ? 1 : 0.4, gain: 0.15, type: 'triangle' });
      for (const beat of last ? [0] : [1, 3]) for (const n of chord) this.tone(NOTE(n), { at: (i * 4 + beat) * BEAT, dest: bus, attack: 0.01, decay: last ? 1 : 0.22, gain: 0.04, type: 'triangle' });
      for (let beat = 0; beat < (last ? 1 : 4); beat++) this.sleighBells({ at: (i * 4 + beat) * BEAT, dest: bus, gain: beat % 2 ? 0.5 : 0.9 });
    });
    const { tunes } = this;
    return {
      stop,
      get going() {
        return tunes.has(bus);
      },
    };
  }

  // One shake of a strap of sleigh bells: a dozen little round bells, none quite
  // in tune with another, all at once.
  sleighBells({ at = 0, dest = null, gain = 1 } = {}) {
    if (!this.ready) return;
    this.noise(0.1, { at, dest, type: 'highpass', freq: 7200, gain: 0.05 * gain });
    this.noise(0.07, { at: at + 0.03, dest, type: 'bandpass', freq: 5600, q: 3, gain: 0.06 * gain });
    for (const f of [3380, 4210, 5090, 6230]) this.tone(f * (0.985 + Math.random() * 0.03), { at: at + Math.random() * 0.025, dest, attack: 0.002, decay: 0.11 + Math.random() * 0.1, gain: 0.018 * gain });
  }

  // A bell (MIDI note n): a strike, then the hum and the shimmer of a bell's
  // own overtones, which are not a string's (2.0, 2.4, 3.0, 4.2 and 5.4 times
  // its note), dying away slowly; `big` for a great bell, deeper and longer,
  // `gain` softer from further away.
  bell(n, { gain = 1, big = false, at = 0 } = {}) {
    if (!this.ready) return;
    const f = NOTE(n);
    const ring = big ? 3.2 : 1.3;
    this.tone(f * 0.5, { at, attack: 0.003, decay: ring * 1.3, gain: 0.07 * gain });
    this.tone(f, { at, attack: 0.002, decay: ring, gain: 0.16 * gain });
    for (const [k, g] of [[2, 0.09], [2.4, 0.07], [3, 0.05], [4.2, 0.035], [5.4, 0.02]]) this.tone(f * k, { at, attack: 0.002, decay: ring / k ** 0.7, gain: g * gain });
    this.noise(0.03, { at, type: 'bandpass', freq: f * 6, q: 2, gain: 0.05 * gain });
  }

  // A robot hub's speaker beeping MIDI note n for sec seconds: a little
  // square wave, buzzy as a small speaker is, with a soft edge.
  // `gain` softer from further away.
  beep(n, sec = 0.5, gain = 1) {
    if (!this.ready) return;
    const f = NOTE(n);
    this.tone(f, { type: 'square', attack: 0.005, decay: Math.max(0.08, sec), gain: 0.06 * gain });
    this.tone(f * 2, { type: 'sine', attack: 0.005, decay: Math.max(0.06, sec * 0.6), gain: 0.03 * gain });
  }

  // A clap of thunder after lightning `distance` away: a crack when it is
  // close, then a long low rumble, later and softer the further off it is.
  thunder(distance = 80) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const far = Math.min(1, distance / 150);
    const at = ctx.currentTime + 0.25 + far * 1.4;
    const gain = 0.32 - 0.18 * far;
    if (far < 0.5) this.noise(0.25, { at: at - ctx.currentTime, type: 'highpass', freq: 1800, gain: gain * 0.4 });
    this.noise(0.01, { gain: 0.0001 }); // makes sure the noise buffer exists
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = 0.6;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(400 - 150 * far, at);
    low.frequency.exponentialRampToValueAtTime(90, at + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.06 + far * 0.3);
    // It rolls: a second swell, then dies away.
    g.gain.exponentialRampToValueAtTime(gain * 0.4, at + 0.9);
    g.gain.exponentialRampToValueAtTime(gain * 0.7, at + 1.3);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 3.5);
    src.connect(low).connect(g).connect(this.sfx);
    src.start(at, Math.random() * 0.5);
    src.stop(at + 3.6);
  }

  // ------------------------------------------------ music and ambience

  setMood(mood, weather) {
    this.mood = mood;
    this.weather = weather;
  }

  startMusic() {
    this.musicOn = true;
  }

  stopMusic() {
    this.musicOn = false;
    this.duel = null;
    this.song?.el.pause();
  }

  // The music of a duel with a weapon's soul, { soul, rage (how cross it is) }, in
  // place of the island's; null for that again.
  setDuel(duel) {
    if (Boolean(duel) !== Boolean(this.duel)) this.beat = 0;
    this.duel = duel;
  }

  // The island's song (a Blob), played instead of the island music while
  // the music is on, at the music's volume; null for the island music again.
  setSong(blob) {
    if (this.song) {
      this.song.el.pause();
      this.song.source?.disconnect();
      URL.revokeObjectURL(this.song.url);
      this.song = null;
    }
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const el = new Audio(url);
    el.loop = true;
    this.song = { url, el, source: null };
  }

  // Through the mixer once there is one (see unlock), and playing while the
  // music is on. A browser that refuses to play it yet is asked again later.
  songLoop() {
    const song = this.song;
    if (!song) return;
    if (!song.source) {
      song.source = this.ctx.createMediaElementSource(song.el);
      song.source.connect(this.music);
    }
    if (this.musicOn && song.el.paused && !song.asking) {
      song.asking = true;
      song.el
        .play()
        .catch(() => {})
        .finally(() => (song.asking = false));
    }
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.rainLoop(this.musicOn ? { rain: 0.016, storm: 0.024, sprinkles: 0.008 }[this.weather] ?? 0 : 0);
    this.fireSound(now);
    this.songLoop();
    if (!this.musicOn || this.song) {
      this.nextBeat = 0;
      return;
    }
    const night = this.mood === 'night';
    const spb = 60 / (this.duel ? duelTempo(this.duel.soul) : night ? 66 : 88) / 2; // eighth notes
    if (this.nextBeat < now) this.nextBeat = now + 0.1;
    while (this.nextBeat < now + 0.2) {
      if (this.duel) duelBeat(this, this.beat, this.nextBeat - now, this.duel);
      else this.playBeat(this.beat, this.nextBeat - now, night, spb);
      this.nextBeat += spb;
      this.beat++;
    }
    // Birds in the day, crickets at night, now and then.
    if (now > this.ambienceAt && !this.duel) {
      this.ambienceAt = now + 4 + Math.random() * 7;
      if (this.weather === 'clear' || this.weather === 'rainbow') {
        if (night) for (let i = 0; i < 3; i++) this.tone(4200, { at: i * 0.09, decay: 0.03, gain: 0.012, dest: this.music });
        else {
          const f = 2600 + Math.random() * 900;
          for (let i = 0; i < 3; i++) this.tone(f * (1 + i * 0.08), { at: i * 0.1, decay: 0.07, gain: 0.02, slide: f * 1.25, dest: this.music });
        }
      }
    }
  }

  playBeat(beat, at, night, spb) {
    // Two bars per chord: C, Am, F, G (daytime) or Am, F, C, G (night).
    const chords = night
      ? [
          [57, 60, 64],
          [53, 57, 60],
          [48, 52, 55],
          [55, 59, 62],
        ]
      : [
          [48, 52, 55],
          [57, 60, 64],
          [53, 57, 60],
          [55, 59, 62],
        ];
    const bar = Math.floor(beat / 8);
    const chord = chords[Math.floor(bar / 2) % 4];
    const inBar = beat % 8;
    const quiet = this.weather === 'storm' ? 0.45 : this.weather === 'rain' || this.weather === 'snow' ? 0.6 : 1;
    if (inBar === 0 && bar % 2 === 0) {
      for (const n of chord) this.tone(NOTE(n), { at, attack: 0.4, decay: spb * 15, gain: 0.05 * quiet, type: 'triangle', dest: this.music });
    }
    if (inBar === 0 || inBar === 4) this.tone(NOTE(chord[0] - 12), { at, decay: spb * 3, gain: 0.12 * quiet, dest: this.music });
    // The melody wanders over the pentatonic scale, with rests.
    const play = night ? inBar % 2 === 0 && Math.random() < 0.7 : Math.random() < (inBar % 2 === 0 ? 0.75 : 0.35);
    if (play) {
      this.melodyNote = Math.max(0, Math.min(11, this.melodyNote + Math.round((Math.random() - 0.5) * 4)));
      const n = 72 + PENTA[this.melodyNote % 5] + 12 * Math.floor(this.melodyNote / 5) - (night ? 0 : 12);
      const f = NOTE(n);
      this.tone(f, { at, decay: night ? 0.7 : 0.35, gain: (night ? 0.07 : 0.09) * quiet, dest: this.music });
      this.tone(f * 3, { at, decay: 0.08, gain: 0.015 * quiet, dest: this.music });
    }
  }

  // How loud a fire nearby is, 0 (none) to 1 (right beside it): set each
  // frame, heard as schedule() goes (fireSound).
  fireLoop(level) {
    this.fireLevel = level;
  }

  // A fire's low roar, and the snaps and pops of what is burning in it.
  fireSound(now) {
    const ctx = this.ctx;
    const level = this.fireLevel ?? 0;
    if (level && !this.roar) {
      this.noise(0.01, { gain: 0.0001 }); // makes sure the noise buffer exists
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      src.playbackRate.value = 0.5;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 520;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(f).connect(g).connect(this.sfx);
      src.start();
      this.roar = { src, g };
    }
    if (this.roar) {
      this.roar.g.gain.setTargetAtTime(Math.max(0.0001, level * 0.1), now, 0.4);
      if (!level) {
        this.roar.src.stop(now + 2);
        this.roar = null;
      }
    }
    if (!level) return;
    // Crackles now and then (this runs every 50 ms), more the closer it is.
    if (Math.random() < level * 0.45) this.noise(0.012 + Math.random() * 0.03, { at: Math.random() * 0.05, type: 'highpass', freq: 1800 + Math.random() * 2500, gain: (0.05 + Math.random() * 0.12) * level, attack: 0.001 });
  }

  // A soft hush under the music: dark filtered noise, quieter for sprinkles.
  rainLoop(level) {
    const ctx = this.ctx;
    if (level && !this.rain) {
      const src = ctx.createBufferSource();
      this.noise(0.01, { gain: 0.0001 }); // makes sure the noise buffer exists
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 700;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 150;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(high).connect(low).connect(g).connect(this.sfx);
      src.start();
      this.rain = { src, g, level: 0 };
    }
    if (level && this.rain.level !== level) {
      this.rain.g.gain.setTargetAtTime(level, ctx.currentTime, 1.5);
      this.rain.level = level;
    } else if (!level && this.rain) {
      const { src, g } = this.rain;
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8);
      src.stop(ctx.currentTime + 3);
      this.rain = null;
    }
  }

  // The roar of a tornado: low rumbling noise whose pitch wanders, from 0
  // (none, or far away) to 1 (right beside it).
  wind(level) {
    const ctx = this.ctx;
    if (!this.ready || !ctx) return;
    if (level > 0.01 && !this.gust) {
      const src = ctx.createBufferSource();
      this.noise(0.01, { gain: 0.0001 }); // makes sure the noise buffer exists
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 260;
      band.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(band).connect(g).connect(this.sfx);
      src.start();
      this.gust = { src, g, band, level: 0 };
    }
    const gust = this.gust;
    if (!gust) return;
    if (level > 0.01) {
      // Only when it changes enough to hear, not every frame.
      if (Math.abs(gust.level - level) > 0.03) {
        gust.g.gain.setTargetAtTime(0.0001 + 0.2 * level * level, ctx.currentTime, 0.4);
        gust.level = level;
      }
      gust.band.frequency.setTargetAtTime(200 + 160 * level + 90 * Math.sin(ctx.currentTime * 1.3), ctx.currentTime, 0.3);
    } else {
      gust.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.6);
      gust.src.stop(ctx.currentTime + 3);
      this.gust = null;
    }
  }
}
