// The bands of Melody Isle, heard (the isle's ninth episode: shared/gig/):
// every instrument and drum a song is played on (shared/gig/band.js), made
// by Web Audio as it goes, no recordings. Through the game's mixer (sound.js
// master), as loud as the louder of its sound and music: a song you play
// along to is no use unheard, whichever of the two someone turned down.
//
// Nothing here knows of time but the audio context's: whoever plays a note
// says when (ctx seconds), and how long, how loud and on what.

// A whole band's loudness, and how much of it goes to the room's echo, by
// style (shared/gig/band.js STYLES).
const LOUD = 0.55;
const ECHO = { calypso: 0.12, folk: 0.16, march: 0.14, disco: 0.1, organ: 0.32 };

const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export class GigSynth {
  // sound: the game's (sound.js), set up already (sound.ctx).
  constructor(sound, style = 'calypso') {
    this.sound = sound;
    const ctx = (this.ctx = sound.ctx);
    this.out = ctx.createGain();
    this.out.connect(sound.master);
    // The room's echo: a burst of noise dying away, made once.
    this.echo = ctx.createConvolver();
    this.echo.buffer = this.impulse(1.6);
    this.wet = ctx.createGain();
    this.wet.gain.value = ECHO[style] ?? 0.15;
    this.echo.connect(this.wet).connect(this.out);
    this.dry = ctx.createGain();
    this.dry.connect(this.out);
    this.dry.connect(this.echo);
    this.noiseBuf = this.noiseBuffer(1);
    this.level();
  }

  dispose() {
    try {
      this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      setTimeout(() => this.out.disconnect(), 400);
    } catch {
      // (Gone already.)
    }
  }

  // As loud as the louder of the game's sound and music.
  level() {
    const s = this.sound;
    const v = Math.max(s.sfxLevel ?? 0, s.musicLevel ?? 0) * LOUD;
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  impulse(seconds) {
    const ctx = this.ctx;
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
    return buf;
  }

  noiseBuffer(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ------------------------------------------------ building blocks

  // A gain that rises over a (s), holds at peak, and falls away: decay is
  // how long (s) it takes to die from the end of hold (exponential).
  env(at, { a = 0.005, peak = 0.3, hold = 0, decay = 0.3, sustain = 0 } = {}) {
    const g = this.ctx.createGain();
    const p = g.gain;
    p.setValueAtTime(0.0001, at);
    p.linearRampToValueAtTime(peak, at + a);
    if (sustain > 0) {
      p.setTargetAtTime(peak * sustain, at + a, decay / 3);
      p.setValueAtTime(peak * sustain, at + a + hold);
      p.setTargetAtTime(0.0001, at + a + hold, 0.06);
    } else {
      if (hold > 0) p.setValueAtTime(peak, at + a + hold);
      p.setTargetAtTime(0.0001, at + a + hold, decay / 4);
    }
    return g;
  }

  osc(type, f, at, end, dest, { detune = 0, slideTo = null, slideTime = 0.05, vibrato = 0 } = {}) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + slideTime);
    if (detune) o.detune.value = detune;
    if (vibrato) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = 5.2;
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(f * vibrato, at + 0.25);
      lfo.connect(depth).connect(o.frequency);
      lfo.start(at);
      lfo.stop(end);
    }
    o.connect(dest);
    o.start(at);
    o.stop(end);
    return o;
  }

  filter(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  noise(at, len, dest) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    s.connect(dest);
    s.start(at, Math.random() * 0.5);
    s.stop(at + len);
    return s;
  }

  // ------------------------------------------------ instruments

  // A note (MIDI n) on an instrument (voice), at ctx time at, d seconds
  // long, v loud (0-1). Returns a function that stops it early (a held note
  // let go), when it can be.
  note(voice, n, at, d, v = 0.8) {
    const f = hz(n);
    const ctx = this.ctx;
    at = Math.max(at, ctx.currentTime);
    const out = this.dry;
    const vol = Math.max(0.05, Math.min(1, v));
    let g = null;
    switch (voice) {
      case 'steel': {
        // A steel pan: a ringing note with an octave and a bit more in it.
        g = this.env(at, { a: 0.003, peak: 0.26 * vol, decay: 0.9 });
        const end = at + 1.2;
        this.osc('sine', f, at, end, g);
        const o2 = this.ctx.createGain();
        o2.gain.value = 0.35;
        o2.connect(g);
        this.osc('sine', f * 2, at, end, o2);
        const o3 = this.ctx.createGain();
        o3.gain.setValueAtTime(0.18, at);
        o3.gain.setTargetAtTime(0.0001, at, 0.08);
        o3.connect(g);
        this.osc('triangle', f * 3.01, at, end, o3);
        g.connect(out);
        return null;
      }
      case 'marimba': {
        g = this.env(at, { a: 0.002, peak: 0.2 * vol, decay: 0.45 });
        this.osc('sine', f, at, at + 0.6, g);
        const k = this.ctx.createGain();
        k.gain.setValueAtTime(0.25, at);
        k.gain.setTargetAtTime(0.0001, at, 0.03);
        k.connect(g);
        this.osc('sine', f * 4, at, at + 0.2, k);
        g.connect(out);
        return null;
      }
      case 'pluck':
      case 'upright': {
        const lp = this.filter('lowpass', voice === 'pluck' ? 900 : 700, 1);
        g = this.env(at, { a: 0.006, peak: 0.42 * vol, decay: voice === 'pluck' ? 0.45 : 0.7 });
        this.osc('triangle', f, at, at + 1, lp);
        this.osc('sine', f, at, at + 1, lp);
        lp.connect(g).connect(out);
        return null;
      }
      case 'guitar': {
        const lp = this.filter('lowpass', 2600, 0.8);
        lp.frequency.setValueAtTime(3200, at);
        lp.frequency.setTargetAtTime(700, at, 0.12);
        g = this.env(at, { a: 0.004, peak: 0.12 * vol, decay: 0.8 });
        this.osc('sawtooth', f, at, at + 1, lp);
        this.osc('triangle', f * 2, at, at + 1, lp, { detune: 4 });
        lp.connect(g).connect(out);
        return null;
      }
      case 'flute':
      case 'ocarina': {
        const len = Math.max(0.12, d * 0.92);
        g = this.env(at, { a: voice === 'flute' ? 0.04 : 0.025, peak: 0.24 * vol, hold: len, decay: 0.3, sustain: 0.85 });
        const end = at + len + 0.4;
        this.osc('sine', f, at, end, g, { vibrato: voice === 'flute' ? 0.008 : 0.004 });
        if (voice === 'flute') {
          const air = this.filter('bandpass', f * 2, 2);
          const ag = this.ctx.createGain();
          ag.gain.setValueAtTime(0.05 * vol, at);
          ag.gain.setTargetAtTime(0.012 * vol, at + 0.05, 0.08);
          this.noise(at, len, air);
          air.connect(ag).connect(g);
        } else this.osc('triangle', f * 2, at, end, this.gainTo(g, 0.08));
        g.connect(out);
        return () => this.release(g);
      }
      case 'brass':
      case 'horns':
      case 'tuba': {
        const len = Math.max(0.1, d * (voice === 'tuba' ? 0.8 : 0.9));
        const lp = this.filter('lowpass', voice === 'tuba' ? 500 : 900, 1.2);
        lp.frequency.setValueAtTime(voice === 'tuba' ? 300 : 500, at);
        lp.frequency.linearRampToValueAtTime(voice === 'tuba' ? 1100 : 2600, at + 0.05);
        lp.frequency.setTargetAtTime(voice === 'tuba' ? 700 : 1500, at + 0.06, 0.15);
        g = this.env(at, { a: 0.03, peak: (voice === 'horns' ? 0.1 : 0.2) * vol, hold: len, decay: 0.25, sustain: 0.75 });
        const end = at + len + 0.4;
        this.osc('sawtooth', f, at, end, lp, { vibrato: voice === 'brass' ? 0.004 : 0 });
        this.osc('sawtooth', f, at, end, lp, { detune: 7 });
        lp.connect(g).connect(out);
        return () => this.release(g);
      }
      case 'synth': {
        const len = Math.max(0.08, d * 0.9);
        const lp = this.filter('lowpass', 3200, 2);
        g = this.env(at, { a: 0.004, peak: 0.13 * vol, hold: len, decay: 0.25, sustain: 0.7 });
        const end = at + len + 0.3;
        this.osc('square', f, at, end, lp);
        this.osc('sawtooth', f, at, end, lp, { detune: 12 });
        lp.connect(g).connect(out);
        return () => this.release(g);
      }
      case 'synthbass': {
        const lp = this.filter('lowpass', 400, 6);
        lp.frequency.setValueAtTime(1800, at);
        lp.frequency.setTargetAtTime(300, at, 0.06);
        g = this.env(at, { a: 0.003, peak: 0.32 * vol, hold: Math.max(0.05, d * 0.7), decay: 0.15 });
        this.osc('sawtooth', f, at, at + d + 0.3, lp);
        this.osc('square', f / 2, at, at + d + 0.3, this.gainTo(lp, 0.5));
        lp.connect(g).connect(out);
        return null;
      }
      case 'strings':
      case 'choir': {
        const len = Math.max(0.2, d);
        const lp = voice === 'choir' ? this.filter('bandpass', 750, 1.4) : this.filter('lowpass', 2200, 0.6);
        g = this.env(at, { a: voice === 'choir' ? 0.18 : 0.12, peak: (voice === 'choir' ? 0.16 : 0.07) * vol, hold: len, decay: 0.4, sustain: 0.9 });
        const end = at + len + 0.6;
        this.osc('sawtooth', f, at, end, lp, { detune: -8, vibrato: 0.003 });
        this.osc('sawtooth', f, at, end, lp, { detune: 9 });
        if (voice === 'choir') {
          const f2 = this.filter('bandpass', 1150, 2);
          this.osc('sawtooth', f, at, end, f2, { detune: 3 });
          f2.connect(g);
        }
        lp.connect(g).connect(out);
        return () => this.release(g);
      }
      case 'organ':
      case 'pedal': {
        // Drawbars: the note, its octaves and twelfth, as an organ's pipes.
        const len = Math.max(0.1, d * 0.95);
        g = this.env(at, { a: 0.012, peak: (voice === 'pedal' ? 0.22 : 0.11) * vol, hold: len, decay: 0.12, sustain: 1 });
        const end = at + len + 0.3;
        const bars = voice === 'pedal' ? [[1, 1], [2, 0.5], [4, 0.2]] : [[1, 1], [2, 0.7], [3, 0.45], [4, 0.35], [8, 0.18]];
        for (const [k, a] of bars) this.osc('sine', f * k, at, end, this.gainTo(g, a));
        g.connect(out);
        return () => this.release(g);
      }
      case 'bongos': {
        // Big Bongo's tune, on tuned drums.
        g = this.env(at, { a: 0.002, peak: 0.42 * vol, decay: 0.28 });
        this.osc('sine', f * 1.12, at, at + 0.5, g, { slideTo: f, slideTime: 0.04 });
        const click = this.filter('bandpass', 2400, 1);
        this.noise(at, 0.02, click);
        click.connect(this.gainTo(g, 0.4));
        g.connect(out);
        return null;
      }
      case 'zap': {
        const len = Math.max(0.08, d * 0.85);
        const lp = this.filter('lowpass', 2600, 4);
        g = this.env(at, { a: 0.004, peak: 0.12 * vol, hold: len, decay: 0.12, sustain: 0.8 });
        const end = at + len + 0.25;
        this.osc('square', f * 1.06, at, end, lp, { slideTo: f, slideTime: 0.05 });
        this.osc('square', f * 2, at, end, this.gainTo(lp, 0.3), { detune: 20 });
        lp.connect(g).connect(out);
        return () => this.release(g);
      }
      default: {
        g = this.env(at, { a: 0.005, peak: 0.2 * vol, hold: d * 0.8, decay: 0.2, sustain: 0.6 });
        this.osc('triangle', f, at, at + d + 0.3, g);
        g.connect(out);
        return () => this.release(g);
      }
    }
  }

  gainTo(dest, v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }

  release(g) {
    try {
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.setTargetAtTime(0.0001, t, 0.05);
    } catch {
      // (Over already.)
    }
  }

  // ------------------------------------------------ drums

  drum(kind, at, v = 0.8) {
    const ctx = this.ctx;
    at = Math.max(at, ctx.currentTime);
    const out = this.dry;
    const vol = Math.max(0.05, Math.min(1, v));
    const hit = (f0, f1, decay, peak, type = 'sine', time = 0.08) => {
      const g = this.env(at, { a: 0.001, peak: peak * vol, decay });
      this.osc(type, f0, at, at + decay * 2 + 0.05, g, { slideTo: f1, slideTime: time });
      g.connect(out);
      return g;
    };
    const hiss = (type, f, decay, peak, q = 0.8, len = decay * 2 + 0.05) => {
      const b = this.filter(type, f, q);
      const g = this.env(at, { a: 0.001, peak: peak * vol, decay });
      this.noise(at, len, b);
      b.connect(g).connect(out);
      return g;
    };
    switch (kind) {
      case 'kick':
        hit(160, 42, 0.35, 0.9, 'sine', 0.11);
        break;
      case 'snare':
        hit(190, 150, 0.12, 0.25, 'triangle');
        hiss('bandpass', 1900, 0.16, 0.42, 0.6);
        break;
      case 'hat':
        hiss('highpass', 7500, 0.04, 0.16);
        break;
      case 'openhat':
        hiss('highpass', 7000, 0.18, 0.12);
        break;
      case 'clap':
        for (let i = 0; i < 3; i++) {
          const b = this.filter('bandpass', 1300, 1.2);
          const g = this.env(at + i * 0.011, { a: 0.001, peak: (i === 2 ? 0.5 : 0.3) * vol, decay: i === 2 ? 0.14 : 0.02 });
          this.noise(at + i * 0.011, 0.25, b);
          b.connect(g).connect(out);
        }
        break;
      case 'crash':
        hiss('highpass', 4200, 1.3, 0.2, 0.5, 2.2);
        break;
      case 'tom':
        hit(150, 95, 0.28, 0.55);
        break;
      case 'timpani':
        hit(98, 86, 0.9, 0.7, 'sine', 0.2);
        hiss('lowpass', 300, 0.1, 0.2);
        break;
      case 'roll':
        hit(98, 92, 0.25, 0.35, 'sine', 0.1);
        break;
      case 'clave':
        hit(2500, 2450, 0.05, 0.3);
        break;
      case 'bongohi':
        hit(470, 410, 0.12, 0.45);
        break;
      case 'bongolo':
        hit(330, 280, 0.16, 0.45);
        break;
      case 'shaker': {
        const b = this.filter('highpass', 5200, 0.7);
        const g = this.env(at, { a: 0.018, peak: 0.13 * vol, decay: 0.05 });
        this.noise(at, 0.12, b);
        b.connect(g).connect(out);
        break;
      }
      case 'tamb':
        hiss('highpass', 6000, 0.1, 0.16);
        hiss('bandpass', 9500, 0.14, 0.12, 3);
        break;
      case 'wood':
        hit(1250, 1200, 0.04, 0.28);
        break;
      case 'tri':
        hit(4100, 4100, 0.9, 0.05);
        hit(6150, 6150, 0.6, 0.03);
        break;
      case 'stick':
        hiss('bandpass', 2800, 0.025, 0.35, 2);
        break;
      case 'stickhi':
        hiss('bandpass', 3600, 0.03, 0.5, 2);
        break;
      default:
        hiss('bandpass', 2000, 0.05, 0.2);
        break;
    }
  }

  // ------------------------------------------------ little sounds of the game

  // A note got right (louder the better) or missed (a dull thud).
  judged(grade, at = this.ctx.currentTime) {
    if (grade === 3) {
      const g = this.env(at, { a: 0.002, peak: 0.12, decay: 0.12 });
      this.osc('triangle', 140, at, at + 0.3, g, { slideTo: 90, slideTime: 0.1 });
      g.connect(this.out);
    }
  }

  // The crowd: a cheer (big for a song got right), or a groan.
  crowd(big = true) {
    const at = this.ctx.currentTime;
    const b = this.filter('bandpass', big ? 1100 : 500, 0.5);
    const g = this.ctx.createGain();
    const p = g.gain;
    p.setValueAtTime(0.0001, at);
    p.linearRampToValueAtTime(big ? 0.35 : 0.18, at + 0.15);
    p.setTargetAtTime(0.0001, at + (big ? 1.2 : 0.5), 0.4);
    this.noise(at, big ? 3 : 1.5, b);
    b.connect(g).connect(this.out);
    if (big) for (let i = 0; i < 6; i++) this.drum('clap', at + 0.1 + i * 0.13 + Math.random() * 0.05, 0.4);
  }
}
