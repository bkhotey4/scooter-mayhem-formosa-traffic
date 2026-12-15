// RadioStations.js - what the music stations play, as pure pattern functions.
// Each returns the list of sound events for one step; SoundManager turns them into audio.
// Event: { type, f?, notes?, delay? (fraction of a step), dur? (steps), level? }

const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// ---- FM 88.8 Tai-ke techno: 128 BPM, eighth-note steps, 16-bar cycle ----
export const TECHNO_STEP_SEC = 60 / 128 / 2;
export const TECHNO_CYCLE = 16 * 8;
// Bb minor: bass riff (semitones above Bb1) and a lead stab riff over two bars.
const TECHNO_BASS = [0, 0, 3, 5, 0, 0, 7, 5];
const TECHNO_LEAD = [[0, 77], [1, 75], [3, 73], [4, 70], [6, 73], [8, 77], [9, 80], [11, 77], [12, 75], [14, 73]];

// Bars 0-3 intro (drums and bass), 4-11 with the lead (bass up a fourth in 8-11),
// 12-13 breakdown without the kick and a noise riser, 14-15 everything back.
export function technoStep(step) {
  const s = ((step % TECHNO_CYCLE) + TECHNO_CYCLE) % TECHNO_CYCLE;
  const bar = Math.floor(s / 8), barStep = s % 8;
  const breakdown = bar === 12 || bar === 13;
  const ev = [];
  if (barStep % 2 === 0 && !breakdown) ev.push({ type: 'kick', level: 1 });
  if (barStep % 2 === 1) ev.push({ type: 'hat', level: breakdown ? 0.6 : 1 });
  if ((barStep === 2 || barStep === 6) && bar >= 2 && !breakdown) ev.push({ type: 'clap' });
  if (breakdown && bar === 13 && barStep >= 4) ev.push({ type: 'snare', level: 0.5 + (barStep - 4) * 0.15 }, { type: 'snare', delay: 0.5, level: 0.5 + (barStep - 4) * 0.15 });
  if (bar === 12 && barStep === 0) ev.push({ type: 'riser', dur: 16 });
  if (bar === 14 && barStep === 0) ev.push({ type: 'crash' });
  const shift = bar >= 8 && bar < 12 ? 5 : 0;
  ev.push({ type: 'bass', f: midi(46 + shift + TECHNO_BASS[barStep]), dur: 0.85, level: breakdown ? 0.6 : 1 });
  if (bar >= 4) {
    const pos = (bar % 2) * 8 + barStep;
    for (const [at, note] of TECHNO_LEAD) if (at === pos) ev.push({ type: 'lead', f: midi(note + shift), dur: 0.9, level: breakdown ? 0.7 : 1 });
  }
  return ev;
}

// ---- FM 106.9 late-night lo-fi: 82 BPM, swung eighth-note steps, 8-bar cycle ----
export const LOFI_STEP_SEC = 60 / 82 / 2;
export const LOFI_CYCLE = 8 * 8;
const LOFI_CHORDS = [
  { root: 38, notes: [146.83, 220.0, 261.63, 329.63] }, // Dm9
  { root: 43, notes: [196.0, 246.94, 329.63, 392.0] },  // G13
  { root: 36, notes: [130.81, 196.0, 246.94, 293.66] }, // Cmaj9
  { root: 33, notes: [110.0, 174.61, 220.0, 277.18] }   // A7(b13)
];
// Sparse electric-piano melody over the first four bars, answered in the last four.
const LOFI_MELODY = [
  [2, 76], [3, 79], [6, 74], [10, 72], [12, 76], [14, 74], [19, 81], [20, 79], [22, 76], [26, 74], [28, 72],
  [34, 79], [35, 81], [38, 76], [42, 74], [44, 72], [46, 69], [51, 72], [52, 74], [54, 76], [58, 74], [60, 72]
];

export function lofiStep(step) {
  const s = ((step % LOFI_CYCLE) + LOFI_CYCLE) % LOFI_CYCLE;
  const barStep = s % 8;
  const chord = LOFI_CHORDS[Math.floor(s / 4) % LOFI_CHORDS.length]; // two chords a bar
  const swing = barStep % 2 === 1 ? 0.3 : 0; // lazy off-beats
  const ev = [];
  if (s % 4 === 0) ev.push({ type: 'chord', notes: chord.notes, dur: 3.7 });
  if (barStep === 0 || barStep === 5) ev.push({ type: 'kick', level: 0.65, delay: swing });
  if (barStep === 2 || barStep === 6) ev.push({ type: 'snare', level: 0.45 });
  ev.push({ type: 'hat', level: barStep % 2 ? 0.35 : 0.55, delay: swing });
  if (s % 4 === 0) ev.push({ type: 'bass', f: midi(chord.root), dur: 2.4, level: 0.9 });
  else if (s % 4 === 3) ev.push({ type: 'bass', f: midi(chord.root + 7), dur: 0.8, level: 0.6, delay: swing });
  for (const [at, note] of LOFI_MELODY) if (at === s) ev.push({ type: 'keys', f: midi(note), dur: 2.2, delay: swing });
  return ev;
}
