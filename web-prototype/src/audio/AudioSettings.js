// AudioSettings.js - persisted volume levels for the mixer (master / music / sfx / voice).
export const AUDIO_SETTINGS_KEY = 'smft.audio.v1';

export const DEFAULT_AUDIO_SETTINGS = Object.freeze({
  master: 0.85,
  music: 0.55,
  sfx: 0.8,
  voice: 0.85,
  muted: false
});

export const VOLUME_CHANNELS = [
  { key: 'master', label: '主音量' },
  { key: 'music', label: '音樂／電台' },
  { key: 'sfx', label: '引擎與音效' },
  { key: 'voice', label: '語音' }
];

const clamp01 = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
};

export function normalizeAudioSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const { key } of VOLUME_CHANNELS) out[key] = clamp01(src[key], DEFAULT_AUDIO_SETTINGS[key]);
  out.muted = !!src.muted;
  return out;
}

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (_) {
    return null;
  }
}

export function loadAudioSettings() {
  const s = storage();
  if (!s) return normalizeAudioSettings(null);
  try {
    return normalizeAudioSettings(JSON.parse(s.getItem(AUDIO_SETTINGS_KEY) || 'null'));
  } catch (_) {
    return normalizeAudioSettings(null);
  }
}

export function saveAudioSettings(settings) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(normalizeAudioSettings(settings)));
  } catch (_) {}
}

// Perceptual fader curve: slider 0..1 -> gain 0..1 (roughly -40 dB at 10%).
export function faderToGain(v) {
  const x = clamp01(v, 0);
  return x * x;
}
