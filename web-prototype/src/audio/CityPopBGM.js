// CityPopBGM.js - original procedural background loop (80s Taiwan city-pop feel).
// Notes are scheduled ahead on the audio clock, so timing stays tight even when
// the main thread stutters (setTimeout drift was audible in the old loop).

const BPM = 104;
const STEP = 60 / BPM / 2; // eighth notes
const LOOKAHEAD = 0.6; // survives main-thread stalls of a few frames
const TICK_MS = 60;

const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// Fmaj7 - Em7 - Dm7 - Cmaj7, then Bbmaj7 - Am7 - Gm7 - C7sus (two bars each, 16 bars).
const PROGRESSION = [
  { root: 41, chord: [53, 57, 60, 64] },
  { root: 40, chord: [52, 55, 59, 62] },
  { root: 38, chord: [50, 53, 57, 60] },
  { root: 36, chord: [48, 52, 55, 59] },
  { root: 46, chord: [50, 53, 57, 58] },
  { root: 45, chord: [48, 52, 55, 57] },
  { root: 43, chord: [50, 53, 55, 58] },
  { root: 36, chord: [48, 53, 55, 58] }
];
// Syncopated bass pattern over one bar (8 eighths): semitone offset or null.
const BASS = [0, null, 12, 0, null, 7, 12, 10];
// Chord stabs (comping) positions within one bar.
const STABS = [0, 3, 6];
// Simple pentatonic hook, plays on the second half of the loop. [eighth index, midi]
const HOOK = [
  [0, 72], [2, 74], [3, 77], [6, 74], [8, 72], [11, 69], [12, 72],
  [16, 77], [18, 76], [19, 74], [22, 72], [24, 74], [27, 72], [28, 69]
];

export class CityPopBGM {
  constructor(ctx, destination, noiseBuffer) {
    this.ctx = ctx;
    this.dest = destination;
    this.noise = noiseBuffer;
    this.playing = false;
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
  }

  start() {
    if (this.playing || !this.ctx) return;
    this.playing = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop() {
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  schedule() {
    if (!this.playing) return;
    const ctx = this.ctx;
    // If the tab was suspended, don't try to catch up on missed notes.
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += STEP;
      this.step++;
    }
  }

  playStep(step, t) {
    const barStep = step % 8;
    const bar = Math.floor(step / 8);
    const section = PROGRESSION[Math.floor(bar / 2) % PROGRESSION.length];
    const loopBar = bar % 32;
    const swing = barStep % 2 === 1 ? STEP * 0.12 : 0;
    const tt = t + swing;

    // Drums
    if (barStep === 0 || barStep === 4) this.kick(t);
    if (barStep === 2 || barStep === 6) this.snare(t);
    this.hat(tt, barStep % 2 === 0 ? 0.022 : 0.012);
    if (barStep === 7 && bar % 4 === 3) this.hat(tt + STEP * 0.5, 0.012);

    // Bass
    const b = BASS[barStep];
    if (b !== null) this.bass(midi(section.root + b), tt, STEP * (barStep === 0 ? 1.6 : 0.85));

    // Electric-piano stabs
    if (STABS.includes(barStep)) this.keys(section.chord, tt, barStep === 0 ? 0.55 : 0.28);

    // Hook on bars 16-31 of the loop, every other pass through.
    if (loopBar >= 16) {
      const idx = (loopBar - 16) % 4 * 8 + barStep;
      for (const [pos, note] of HOOK) if (pos === idx) this.lead(midi(note), tt, STEP * 1.6);
    }
  }

  env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  kick(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, 0.24, 0.004, 0.2);
    o.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + 0.25);
  }

  noiseHit(t, type, freq, peak, decay, q = 0.8) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    this.env(g, t, peak, 0.002, decay);
    s.connect(f); f.connect(g); g.connect(this.dest);
    s.start(t, Math.random() * 0.5);
    s.stop(t + decay + 0.05);
  }

  snare(t) {
    this.noiseHit(t, 'bandpass', 1900, 0.12, 0.16, 0.7);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    this.env(g, t, 0.07, 0.002, 0.09);
    o.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + 0.12);
  }

  hat(t, peak) {
    this.noiseHit(t, 'highpass', 7500, peak, 0.04, 0.5);
  }

  bass(freq, t, dur) {
    const o = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(260, t + dur);
    f.Q.value = 4;
    this.env(g, t, 0.13, 0.006, dur);
    o.connect(f); f.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  keys(notes, t, dur) {
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2400;
    this.env(g, t, 0.05, 0.008, dur);
    g.connect(f); f.connect(this.dest);
    notes.forEach((n, i) => {
      const hz = midi(n);
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz;
      o.detune.value = (i % 2 ? 5 : -5);
      // Bell-like overtone for the "electric piano" shimmer.
      const o2 = this.ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = hz * 4;
      const g2 = this.ctx.createGain();
      this.env(g2, t, 0.25, 0.002, 0.12);
      o.connect(g); o2.connect(g2); g2.connect(g);
      o.start(t); o.stop(t + dur + 0.05);
      o2.start(t); o2.stop(t + 0.2);
    });
  }

  lead(freq, t, dur) {
    const o = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibG = this.ctx.createGain();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    vib.frequency.value = 5.5;
    vibG.gain.value = freq * 0.006;
    vib.connect(vibG); vibG.connect(o.frequency);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    this.env(g, t, 0.035, 0.02, dur);
    o.connect(f); f.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + dur + 0.05);
    vib.start(t); vib.stop(t + dur + 0.05);
  }
}
