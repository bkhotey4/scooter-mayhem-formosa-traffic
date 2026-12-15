// CityPopBGM.js - original procedural background loop (80s Taiwan city-pop feel).
// Notes are scheduled ahead on the audio clock, so timing stays tight even when
// the main thread stutters (setTimeout drift was audible in the old loop).

// Music reacts to play: 0 = cruising/exploring, 1 = on a delivery,
// 2 = clock running out, 3 = police pursuit. Mood follows time of day / weather.
export const INTENSITY_BPM = [98, 104, 114, 124];
const MOOD = {
  day: { bpmShift: 0, keysCut: 2400, hat: 1, swing: 0.12 },
  night: { bpmShift: -8, keysCut: 1500, hat: 0.7, swing: 0.2 },
  rain: { bpmShift: -4, keysCut: 1200, hat: 0.5, swing: 0.16 }
};
export function moodForWeather(modeId) {
  if (modeId === 'MIDNIGHT') return 'night';
  if (modeId === 'RAIN_NIGHT' || modeId === 'STORM' || modeId === 'TYPHOON') return 'rain';
  return 'day';
}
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
// Bridge: Gm7 - C7 - Am7 - Dm7, then Gm7 - C7 - Fmaj7 - C7sus (two bars each, 16 bars).
const BRIDGE = [
  { root: 43, chord: [50, 53, 55, 58] },
  { root: 36, chord: [48, 52, 55, 58] },
  { root: 45, chord: [48, 52, 55, 57] },
  { root: 38, chord: [50, 53, 57, 60] },
  { root: 43, chord: [50, 53, 55, 58] },
  { root: 36, chord: [48, 52, 55, 58] },
  { root: 41, chord: [53, 57, 60, 64] },
  { root: 36, chord: [48, 53, 55, 58] }
];
// Song form in 16-bar blocks: verse, verse with the hook, bridge, last verse with the
// hook doubled by a bell. 64 bars is about two and a half minutes before it repeats.
export const SONG_FORM = [
  { name: 'A', hook: false },
  { name: 'A', hook: true },
  { name: 'B', hook: true },
  { name: 'A', hook: true, bell: true }
];
export const SONG_BARS = SONG_FORM.length * 16;

// Where a bar sits in the song: which block, which chord, and whether it is the quiet
// first half of the bridge or the last bar of an 8-bar phrase (drum fill).
export function songSection(bar) {
  const b = ((Math.floor(bar) % SONG_BARS) + SONG_BARS) % SONG_BARS;
  const block = Math.floor(b / 16);
  const inBlock = b % 16;
  const form = SONG_FORM[block];
  return {
    ...form,
    block,
    inBlock,
    chordIndex: Math.floor(inBlock / 2),
    breakdown: form.name === 'B' && inBlock < 8,
    fill: inBlock % 8 === 7,
    downbeat: inBlock === 0
  };
}

// Syncopated bass pattern over one bar (8 eighths): semitone offset or null.
const BASS = [0, null, 12, 0, null, 7, 12, 10];
// Driving octave bass for pursuits.
const BASS_CHASE = [0, 12, 0, 12, 0, 12, 10, 12];
// Chord stabs (comping) positions within one bar.
const STABS = [0, 3, 6];
// Simple pentatonic hook, plays on the second half of the loop. [eighth index, midi]
const HOOK = [
  [0, 72], [2, 74], [3, 77], [6, 74], [8, 72], [11, 69], [12, 72],
  [16, 77], [18, 76], [19, 74], [22, 72], [24, 74], [27, 72], [28, 69]
];
// Bridge melody: higher and more sustained, same pentatonic so it sits on every bridge chord.
const HOOK_B = [
  [0, 81], [3, 79], [4, 77], [10, 74], [12, 77], [14, 79],
  [16, 81], [19, 84], [20, 81], [26, 79], [28, 77], [30, 74]
];

// Second tune, "night market": A minor, busier off-beat comping and a walking bass.
// Am7 - Am7 - Fmaj7 - G6, then Am7 - Am7 - Dm7 - E7sus.
const VERSE_2 = [
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 41, chord: [52, 53, 57, 60] },
  { root: 43, chord: [50, 52, 55, 59] },
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 38, chord: [50, 53, 57, 60] },
  { root: 40, chord: [50, 52, 57, 59] }
];
// Fmaj7 - G6 - Em7 - Am7, then Fmaj7 - G6 - Am7 - E7sus.
const BRIDGE_2 = [
  { root: 41, chord: [52, 53, 57, 60] },
  { root: 43, chord: [50, 52, 55, 59] },
  { root: 40, chord: [50, 52, 55, 59] },
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 41, chord: [52, 53, 57, 60] },
  { root: 43, chord: [50, 52, 55, 59] },
  { root: 45, chord: [52, 55, 57, 60] },
  { root: 40, chord: [50, 52, 57, 59] }
];
const HOOK_2 = [
  [0, 69], [2, 72], [3, 74], [5, 76], [8, 74], [10, 72], [12, 69],
  [16, 76], [18, 79], [19, 76], [22, 74], [24, 72], [26, 74], [28, 69]
];
const HOOK_2B = [
  [0, 76], [4, 79], [6, 81], [8, 79], [12, 76], [14, 74],
  [16, 72], [20, 74], [22, 76], [24, 81], [28, 79]
];

// The soundtrack alternates between these, one full 64-bar form each.
// `chase` = the two verse chords a pursuit vamps on.
export const SONGS = [
  { name: 'city pop', verse: PROGRESSION, bridge: BRIDGE, hook: HOOK, hookB: HOOK_B, bass: BASS, stabs: STABS, chase: [2, 3] },
  { name: 'night market', verse: VERSE_2, bridge: BRIDGE_2, hook: HOOK_2, hookB: HOOK_2B, bass: [0, null, 0, 7, null, 12, 10, 7], stabs: [1, 4, 7], chase: [0, 3] }
];
export function songIndex(bar) {
  const n = Math.floor(Math.floor(bar) / SONG_BARS);
  return ((n % SONGS.length) + SONGS.length) % SONGS.length;
}

export class CityPopBGM {
  constructor(ctx, destination, noiseBuffer) {
    this.ctx = ctx;
    this.dest = destination;
    this.noise = noiseBuffer;
    this.playing = false;
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
    this.intensity = 1;
    this.mood = 'day';
    this.bpm = INTENSITY_BPM[1];
  }

  setIntensity(level) {
    const next = Math.max(0, Math.min(3, level | 0));
    // Stepping up (order accepted, clock running out, police) lands on a cymbal at the next bar.
    if (next > this.intensity && this.playing) this.accent = true;
    this.intensity = next;
  }

  setMood(mood) {
    this.mood = MOOD[mood] ? mood : 'day';
  }

  // Seconds per eighth note; tempo glides toward the target so changes don't jolt.
  stepSeconds() {
    const target = INTENSITY_BPM[this.intensity] + MOOD[this.mood].bpmShift;
    this.bpm += (target - this.bpm) * 0.08;
    return 60 / this.bpm / 2;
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
      const step = this.stepSeconds();
      this.playStep(this.step, this.nextTime, step);
      this.nextTime += step;
      this.step++;
    }
  }

  playStep(step, t, STEP = 60 / this.bpm / 2) {
    const barStep = step % 8;
    const bar = Math.floor(step / 8);
    const lvl = this.intensity;
    const mood = MOOD[this.mood];
    const song = songSection(bar);
    const tune = SONGS[songIndex(bar)];
    // Pursuits stay on a tense two-chord vamp instead of the full progression.
    const section = lvl === 3
      ? tune.verse[tune.chase[Math.floor(bar / 2) % 2]]
      : (song.name === 'B' ? tune.bridge : tune.verse)[song.chordIndex];
    const swing = barStep % 2 === 1 ? STEP * (lvl >= 2 ? 0.04 : mood.swing) : 0;
    const tt = t + swing;
    // The first half of the bridge thins out so the last verse lands harder.
    const quiet = song.breakdown && lvl === 1;
    const fill = song.fill && lvl >= 1 && lvl < 3 && barStep >= 6;

    if (barStep === 0 && ((song.downbeat && lvl >= 1 && step > 0) || this.accent)) {
      this.crash(t);
      this.accent = false;
    }

    // Drums: cruising drops the snare to a rim-light backbeat on 2 only.
    if (barStep === 0 || (barStep === 4 && !quiet) || (lvl === 3 && barStep % 2 === 0)) this.kick(t);
    if (fill) {
      // Phrase-end fill: four sixteenths walking down the toms.
      const k = (barStep - 6) * 2;
      this.tom(t, 190 - k * 22, 0.11);
      this.tom(t + STEP * 0.5, 190 - (k + 1) * 22, 0.09);
    } else if ((barStep === 2 && lvl > 0 && !quiet) || barStep === 6) {
      this.snare(t, lvl === 0 || quiet ? 0.6 : 1);
    }
    this.hat(tt, (barStep % 2 === 0 ? 0.022 : 0.012) * mood.hat);
    if (lvl >= 2) this.hat(tt + STEP * 0.5, 0.01 * mood.hat); // sixteenth hats when the clock is short
    else if (barStep === 7 && bar % 4 === 3 && !fill) this.hat(tt + STEP * 0.5, 0.012 * mood.hat);

    // Bass
    const b = (lvl === 3 ? BASS_CHASE : tune.bass)[barStep];
    if (b !== null && !(quiet && barStep % 4 !== 0)) {
      this.bass(midi(section.root + b), tt, STEP * (quiet ? 3 : barStep === 0 && lvl < 3 ? 1.6 : 0.85));
    }

    // Electric-piano stabs (sustained pads while cruising and in the quiet half of the bridge)
    if (lvl === 0 || quiet) {
      if (barStep === 0) this.keys(section.chord, tt, STEP * 7, mood.keysCut);
    } else if (tune.stabs.includes(barStep)) {
      this.keys(section.chord, tt, barStep === tune.stabs[0] ? 0.55 : 0.28, mood.keysCut + (lvl >= 2 ? 800 : 0));
    }

    // Hook: on the blocks that carry it, or every bar when time is short; none in pursuits.
    if (lvl !== 3 && (song.hook || lvl === 2)) {
      const idx = (song.inBlock % 4) * 8 + barStep;
      for (const [pos, note] of (song.name === 'B' ? tune.hookB : tune.hook)) {
        if (pos !== idx) continue;
        this.lead(midi(note), tt, STEP * (song.name === 'B' ? 2.4 : 1.6));
        if (song.bell) this.bell(midi(note + 12), tt, STEP * 2);
      }
    }
    // Pursuit: a pulsing high alarm stab on the off-beats.
    if (lvl === 3 && (barStep === 3 || barStep === 7)) this.lead(midi(section.root + 36), tt, STEP * 0.6);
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

  snare(t, amt = 1) {
    this.noiseHit(t, 'bandpass', 1900, 0.12 * amt, 0.16, 0.7);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    this.env(g, t, 0.07, 0.002, 0.09);
    o.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + 0.12);
  }

  tom(t, freq, peak) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    this.env(g, t, peak, 0.003, 0.16);
    o.connect(g); g.connect(this.dest);
    o.start(t); o.stop(t + 0.2);
    this.noiseHit(t, 'bandpass', 1200, peak * 0.25, 0.05, 0.7);
  }

  crash(t) {
    this.noiseHit(t, 'highpass', 5200, 0.045, 0.9, 0.5);
    this.noiseHit(t, 'bandpass', 3400, 0.03, 0.35, 0.6);
  }

  // Soft glassy double of the melody for the last verse.
  bell(freq, t, dur) {
    const g = this.ctx.createGain();
    this.env(g, t, 0.022, 0.004, dur);
    g.connect(this.dest);
    [1, 3.01].forEach((r, k) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * r;
      const og = this.ctx.createGain();
      og.gain.value = k ? 0.3 : 1;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    });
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

  keys(notes, t, dur, cutoff = 2400) {
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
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
