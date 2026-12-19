// SoundManager.js - Procedural Web Audio API sound engine & voice generator
//
// Mixer layout (all synthesised, no audio files):
//   one-shot sfx ─────────────────────────────┐
//   engine + skid ─┐                          ├─ sfxBus ─┐
//   street ambience┴─ worldBus (ducks in menus)┘          ├─ master ─ limiter ─ speakers / recorder
//   BGM + radio ───── musicDuck (ducks under voice) ─ musicBus ┘
import { loadAudioSettings, saveAudioSettings, normalizeAudioSettings, faderToGain } from './AudioSettings.js';
import { StreetAmbience, ZoneAmbience, buildZones, crossingCue } from './Ambience.js';
import { CityPopBGM, moodForWeather } from './CityPopBGM.js';
import { technoStep, lofiStep, TECHNO_STEP_SEC, LOFI_STEP_SEC } from './RadioStations.js';

// Per-vehicle engine character.
//   am / depth : combustion pulse (4-stroke single thump = 0.5, 2-stroke or multi = 1) and how deep
//   whine      : CVT belt whine level        drive : waveshaper grit
//   idle, span, thr : firing pitch (Hz) at rest, added over the rev range, added on throttle
//   bite       : [Hz, km/h] CVT clutch flare while pulling away
//   gears      : top speed (km/h) of each gear for bikes with a gearbox; pitch sweeps idle..idle+span in every gear
//   top        : km/h at which tone and loudness are fully open
//   harm       : pitch ratio of the second oscillator    bright / level : tone and loudness trims
export const ENGINE_PROFILES = {
  cygnus: { am: 0.5, depth: 0.45, whine: 0.010, drive: 2.2, idle: 42, span: 128, thr: 38, bite: [26, 38] },
  wolf125: { am: 0.5, depth: 0.7, whine: 0.0, drive: 3.2, idle: 36, span: 48, thr: 28, gears: [20, 40, 62, 82, 110] },
  breeze50: { am: 1, depth: 0.35, whine: 0.006, drive: 4.0, idle: 65, span: 155, thr: 48, bite: [35, 32] },
  gas_tank: { am: 0.5, depth: 0.75, whine: 0.004, drive: 2.8, idle: 34, span: 105, thr: 32, slide: 0.7 },
  // Heavy motorcycles.
  sport: { am: 1, depth: 0.12, whine: 0, drive: 3.6, idle: 78, span: 190, thr: 30, gears: [40, 62, 84, 104, 122, 140], top: 125, harm: 2, bright: 1.5, level: 1.1 },
  naked: { am: 0.5, depth: 0.5, whine: 0, drive: 3.0, idle: 52, span: 100, thr: 26, gears: [35, 55, 75, 92, 108, 125], top: 110, harm: 1.5, bright: 1.15, level: 1.1 },
  cruiser: { am: 0.5, depth: 0.9, whine: 0, drive: 2.6, idle: 30, span: 52, thr: 18, gears: [35, 55, 75, 92, 115], top: 100, harm: 1.5, bright: 0.7, level: 1.25 },
  default: { am: 0.5, depth: 0.45, whine: 0.009, drive: 2.2, idle: 42, span: 128, thr: 38, bite: [26, 38] }
};

// Vehicles taken from traffic (the rider can drive a taxi, van or truck).
ENGINE_PROFILES.car = { am: 1, depth: 0.1, whine: 0, drive: 1.8, idle: 38, span: 62, thr: 14, gears: [25, 50, 80, 120], top: 100, harm: 2, bright: 0.6, level: 0.9, cabin: true };
ENGINE_PROFILES.truck = { am: 0.5, depth: 0.5, whine: 0, drive: 2.6, idle: 30, span: 50, thr: 14, gears: [20, 40, 60, 90], top: 80, harm: 1.5, bright: 0.55, level: 1.1, cabin: true };

// Ids used by the heavy bikes in the shop.
ENGINE_PROFILES.bike_sport = ENGINE_PROFILES.sport;     // inline-4 supersport
ENGINE_PROFILES.bike_naked = ENGINE_PROFILES.naked;     // parallel twin
ENGINE_PROFILES.bike_cruiser = ENGINE_PROFILES.cruiser; // big V-twin

// Ids the audio code has not been told about still get a fitting engine by name.
const ENGINE_ALIASES = [
  [/truck|lorry/i, 'truck'],
  [/^car_|taxi|van|sedan/i, 'car'],
  [/sport|racer|supersport|ninja|r1|r6|cbr|gsx/i, 'sport'],
  [/cruiser|chopper|harley|bobber|vtwin/i, 'cruiser'],
  [/naked|street|roadster|heavy|mt0|z900|moto/i, 'naked']
];
export function engineProfile(vehicleType) {
  if (ENGINE_PROFILES[vehicleType]) return ENGINE_PROFILES[vehicleType];
  const id = String(vehicleType ?? '');
  for (const [re, key] of ENGINE_ALIASES) if (re.test(id)) return ENGINE_PROFILES[key];
  return ENGINE_PROFILES.default;
}

const GEAR_HOLD_KMH = 5;
// What the rider is sitting on, for the engine sound: a vehicle taken from traffic
// overrides the equipped scooter.
export function drivenEngineId(drivenVehicleType) {
  return drivenVehicleType && drivenVehicleType !== 'scooter' ? `car_${drivenVehicleType}` : null;
}

// Getting on or off between two frames. Returns 'mount', 'dismount' or null; the first
// frame (no previous state) is never a transition.
export function rideTransition(wasOnFoot, onFoot) {
  if (wasOnFoot === undefined || wasOnFoot === null || !!wasOnFoot === !!onFoot) return null;
  return onFoot ? 'dismount' : 'mount';
}

// Firing pitch and gear for a speed. Geared bikes sweep the rev range once per gear, so
// pitch drops at every upshift; twist-and-go scooters rise steadily with a clutch flare.
export function engineState(profile, speedKmH, throttle = false, sliding = false, boosted = false, prevGear = 0) {
  const p = profile || ENGINE_PROFILES.default;
  const speed = Math.max(0, speedKmH || 0);
  const top = p.top || 90;
  const norm = Math.min(speed / top, 1.35);
  const extra = (sliding ? 32 * (p.slide ?? (p.gears ? 0.8 : 1)) : 0) + (boosted ? 45 : 0);
  let gear = 0;
  let freq;
  if (p.gears) {
    while (gear < p.gears.length - 1 && speed > p.gears[gear]) gear++;
    // Hold the current gear a few km/h below its shift point so it doesn't hunt.
    if (prevGear && gear === prevGear - 2 && speed > p.gears[gear] - GEAR_HOLD_KMH) gear++;
    const lo = gear === 0 ? 0 : p.gears[gear - 1];
    const ratio = Math.max(0, Math.min(1, (speed - lo) / (p.gears[gear] - lo)));
    // Higher gears start a little further up the rev range, as the ratios close up.
    const floor = gear === 0 ? 0 : Math.min(0.45, 0.25 + gear * 0.04);
    freq = p.idle + (floor + ratio * (1 - floor)) * p.span + (throttle ? p.thr : 0) + extra;
  } else {
    const bite = p.bite && throttle && speed > 1 && speed < p.bite[1] ? p.bite[0] * Math.sin((speed / p.bite[1]) * Math.PI) : 0;
    freq = p.idle + norm * p.span + (throttle ? p.thr : 0) + bite + extra;
  }
  return { freq, gear: p.gears ? gear + 1 : 0, norm };
}

// Minimum spacing between repeats of the same one-shot, in seconds.
const SFX_MIN_GAP = {
  default: 0.06,
  playSuspensionThud: 0.12,
  playCrash: 0.25,
  playTrainRide: 2,
  playRadioSquelch: 1.5,
  playShrineFound: 1,
  playStationChime: 2,
  playCrossingChirp: 0.3,
  playTrafficHorn: 0.5,
  playCrashThud: 0.2,
  playWallScrape: 0.18,
  playGutterSparks: 0.1,
  playWaterSplash: 0.25,
  playDogBark: 0.6,
  playBackfire: 0.3,
  playCelebrationChime: 0.4,
  playCameraShutter: 0.3,
  playHorn: 0.12,
  playTone: 0.03
};
// Never re-wrap these: they manage their own state or are continuous voices.
// playAt only routes another play* call (which has its own guard); guarding it too would
// drop one of two different positional sounds that happen in the same instant.
const SFX_UNTHROTTLED = new Set(['playBrakeSqueal', 'playRadioTuningChirp', 'playAt']);
const SFX_BURST_WINDOW = 0.25;
const SFX_BURST_MAX = 14;

// Horn character per kind of vehicle: pitches, tone band, beep lengths (s) and level.
export const TRAFFIC_HORNS = {
  scooter: { hz: [520, 655], wave: 'square', band: 1500, beeps: [0.11, 0.14], level: 0.13 },
  trike: { hz: [470], wave: 'square', band: 1100, beeps: [0.3], level: 0.13 },
  car: { hz: [405, 510], wave: 'sawtooth', band: 1000, beeps: [0.4], level: 0.2 },
  sports: { hz: [440, 554], wave: 'sawtooth', band: 1400, beeps: [0.16, 0.5], level: 0.2 },
  heavy: { hz: [185, 233], wave: 'sawtooth', band: 520, beeps: [0.75], level: 0.3 }
};
export const HONK_BACK_RANGE = 14;
export const HONK_BACK_GAP = 2.5;

// Who answers the rider's horn: the nearest vehicle within range, some of the time,
// and never twice in quick succession. `roll` is a 0..1 random number.
export function pickHonkBack(nearby, sinceLast, roll, chance = 0.4) {
  if (!nearby?.length || sinceLast < HONK_BACK_GAP || roll >= chance) return null;
  const v = nearby.find(n => n.dist <= HONK_BACK_RANGE && Number.isFinite(n.x) && Number.isFinite(n.z));
  return v || null;
}

// When the wheels cross rail joints during a ride of `total` seconds: sparse while the
// train pulls away and brakes, about three a second at full speed.
export function railJointTimes(total) {
  const times = [];
  const start = 0.55, stop = total - 0.5;
  let t = start;
  while (t < stop) {
    times.push(+t.toFixed(3));
    const p = (t - start) / Math.max(0.01, stop - start);       // 0..1 through the ride
    const speed = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI); // slow - fast - slow
    t += 0.62 - 0.3 * speed;
  }
  return times;
}

// Clamp a crash strength to the range the crash sound is tuned for.
export function crashImpact(impact) {
  return Number.isFinite(impact) ? Math.max(0.35, Math.min(1.4, impact)) : 1;
}

// Fridge compressor inside the store: mains hum (60 Hz in Taiwan) and two harmonics.
export const SHOP_ROOM_HUM = [[60, 0.02], [120, 0.014], [180, 0.006]];
// Room tones by kind of place. hum: [Hz, level] partials; air: filtered noise bed;
// event: an occasional small sound of the place (notes: [Hz, delay s]; pick = one at random).
export const ROOM_TONES = {
  store: { hum: SHOP_ROOM_HUM, air: { lp: 1400, hp: 250, level: 0.012 } },
  temple: { hum: [[98, 0.006]], air: { lp: 700, hp: 120, level: 0.006 },
    event: { every: [7, 13], notes: [[430, 0], [1142, 0]], level: 0.03, decay: 2.6, detune: 0.01 } },      // singing bowl
  arcade: { hum: [[60, 0.012], [120, 0.01]], air: { lp: 3200, hp: 500, level: 0.014 },
    event: { every: [1.5, 4], notes: [[1318.5, 0], [1568, 0.07], [2093, 0.14]], level: 0.018, decay: 0.12, type: 'square' } }, // cabinet jingle
  teahouse: { hum: [[120, 0.005]], air: { lp: 1100, hp: 300, level: 0.02 },
    event: { every: [2.5, 6], notes: [[2637, 0], [3136, 0], [2349, 0]], pick: true, level: 0.02, decay: 0.18, detune: 0.04 } }, // cup on saucer
  garage: { hum: [[50, 0.014], [100, 0.016], [200, 0.006]], air: { lp: 2200, hp: 180, level: 0.016 },
    event: { every: [3, 8], notes: [[1800, 0], [1800, 0.06], [1800, 0.12], [1800, 0.18]], level: 0.02, decay: 0.03, type: 'square' } }, // ratchet
  station: { hum: [[60, 0.008]], air: { lp: 900, hp: 150, level: 0.026 } }                                  // big hall murmur
};
export function roomTone(kind) {
  const def = ROOM_TONES[kind] || ROOM_TONES.store;
  return { kind: ROOM_TONES[kind] ? kind : 'store', ...def };
}
export const EVENT_CUES = {
  start: { type: 'triangle', level: 0.08, notes: [[659.25, 0, 0.1], [987.77, 0.12, 0.22]] },
  success: { type: 'triangle', level: 0.09, notes: [[523.25, 0, 0.12], [659.25, 0.1, 0.12], [783.99, 0.2, 0.12], [1046.5, 0.3, 0.4]] },
  fail: { type: 'sawtooth', level: 0.045, notes: [[311.13, 0, 0.18], [233.08, 0.16, 0.4]] }
};
export function footstepBus(indoor, worldBus, sfxBus) {
  return (indoor ? sfxBus : worldBus) || null;
}

// Heads-up cues: a short sound when the guidance line turns into a warning, so the
// rider does not have to read it. The red light already has the crossing chirp.
export const HEADS_UP_CUES = {
  camera: [[1568, 0, 0.05], [1568, 0.09, 0.05], [1568, 0.18, 0.05]], // radar-detector triple beep
  people: [[880, 0, 0.09], [660, 0.13, 0.14]],                        // falling two-tone
  police: [[523.25, 0, 0.09], [783.99, 0.12, 0.16]],                  // rising two-tone
  turn: [[987.77, 0, 0.06], [987.77, 0.16, 0.06]]                     // indicator-like double tick
};
export const HEADS_UP_REARM_SEC = 6;
export function headsUpKind(guidance) {
  const text = String(guidance || '');
  if (text.startsWith('📸')) return 'camera';
  if (text.startsWith('🚸')) return 'people';
  if (text.startsWith('👮')) return 'police';
  if (text.startsWith('↰')) return 'turn'; // two-stage left turn ahead
  return null;
}
// Which cue to sound now, if any: only when a warning appears, and not again for the
// same kind within the re-arm time (lines flicker when the rider hovers at the edge of range).
export function headsUpDue(kind, prevKind, lastAt, now, rearm = HEADS_UP_REARM_SEC) {
  if (!kind || kind === prevKind) return false;
  return !(now - (lastAt ?? -Infinity) < rearm);
}

// Real districts report fines by their notice text only; this gives them the same
// whistle / shutter and spoken line the original city plays for the same offence.
export function fineCue(reason) {
  const text = String(reason || '');
  if (text.includes('衝撞斑馬線行人')) return { say: '哎唷喂呀！撞到路人了！' }; // the crash itself is already heard
  if (text.includes('未停讓行人')) return { play: 'playPoliceWhistle', say: '逼逼！未禮讓行人！開單一千二！' };
  return null;
}

// Rival orders: who leads the race to the customer, with a margin so the cue does
// not flip back and forth while the two are level. Progress values are 0..1.
export const RACE_MARGIN = 0.04;
export const RACE_CUE_GAP_SEC = 3;
export function raceLeader(mine, rival, prev = null, margin = RACE_MARGIN) {
  if (!(mine >= 0) || !(rival >= 0)) return null;
  const diff = mine - rival;
  if (prev === null) return diff >= 0 ? 'you' : 'rival';
  if (prev === 'you') return diff < -margin ? 'rival' : 'you';
  return diff > margin ? 'you' : 'rival';
}

// Notes of the "new neighbourhood" chime: an open fifth that resolves upward; the
// whole-district version adds two more notes on top.
export function districtChime(all = false) {
  const notes = [[392.0, 0], [587.33, 0.11], [783.99, 0.22]];
  return all ? [...notes, [987.77, 0.36], [1174.66, 0.5]] : notes;
}

// World bus level: silent under menus, a little lower while a voice line plays.
export const SPEECH_WORLD_DUCK = 0.65;
export function worldBusLevel(active, speechDucked) {
  if (!active) return 0;
  return speechDucked ? SPEECH_WORLD_DUCK : 1;
}

// Longest a spoken line can plausibly last; the duck is released after this even if
// the browser never fires the utterance's end event.
export function speechMaxSeconds(text) {
  return Math.min(12, 2.5 + String(text || '').length * 0.35);
}

// True when the audio clock is stopped although the page is on screen.
export const RESUME_GESTURES = ['pointerdown', 'touchend', 'keydown'];
export function shouldResumeAudio(state, hidden) {
  if (hidden) return false;
  return state === 'suspended' || state === 'interrupted';
}

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.settings = loadAudioSettings();
    this.muted = this.settings.muted;

    // Engine sound nodes
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.noiseNode = null;
    this.noiseGain = null;

    // Music
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.bgm = null;

    // GTA Taipei Radio Stations System
    this.radioStations = [
      { id: 0, name: '電台關閉 (OFF)', freq: 'OFF', genre: 'MUTE', desc: '安靜享受台北街頭與車流聲' },
      { id: 1, name: '警廣即時路況台', freq: 'FM 94.87', genre: 'TRAFFIC', desc: '警民連線 · 掌握三寶與測速即時路況' },
      { id: 2, name: '金光閃閃台客電音台', freq: 'FM 88.8', genre: 'TECHNO', desc: '台客重低音 · 128 BPM 狂飆重低音節奏' },
      { id: 3, name: '台北深夜 Lo-Fi 金曲台', freq: 'FM 106.9', genre: 'LOFI', desc: '深夜微醺 · 療癒爵士電鋼琴與暖心旋律' }
    ];
    this.currentRadioStationIndex = 0;
    this.radioTimer = null;
    this.radioActiveNode = null;
    this.onTrafficBroadcast = null;

    // Master bus & recording stream destination
    this.masterOut = null;
    this.streamDest = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.worldBus = null;

    this.ambience = null;
    this.weatherId = 'DUSK';
    this.skidUntil = 0;
    this.worldActive = true;
    this.lastSpeech = { text: '', at: -10, priority: 0 };
    this.sfxLast = new Map();
    this.sfxBurst = [];
    this.wrapOneShots();
  }

  // Wrap every play* one-shot with a repeat guard and a burst cap so per-frame
  // callers can't stack dozens of identical voices (which used to clip and smear).
  wrapOneShots() {
    const proto = Object.getPrototypeOf(this);
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (!name.startsWith('play') || SFX_UNTHROTTLED.has(name)) continue;
      const fn = proto[name];
      if (typeof fn !== 'function') continue;
      const gap = SFX_MIN_GAP[name] ?? SFX_MIN_GAP.default;
      this[name] = (...args) => {
        if (!this.ctx) return fn.apply(this, args);
        const now = this.ctx.currentTime;
        // Tones of different pitch are different sounds (combo ladders, UI ticks).
        const key = name === 'playTone' ? `${name}:${args[0]}` : name;
        const last = this.sfxLast.get(key);
        if (last !== undefined && now - last < gap) return undefined;
        while (this.sfxBurst.length && now - this.sfxBurst[0] > SFX_BURST_WINDOW) this.sfxBurst.shift();
        if (this.sfxBurst.length >= SFX_BURST_MAX) return undefined;
        this.sfxLast.set(key, now);
        this.sfxBurst.push(now);
        return fn.apply(this, args);
      };
    }
  }

  get out() {
    if (this._outOverride) return this._outOverride;
    return this.sfxIn || this.sfxBus || this.masterOut || (this.ctx ? this.ctx.destination : null);
  }

  get musicOut() {
    return this.musicDuck || this.out;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      const ctx = this.ctx;

      // Gentle bus compression then a brick-wall-ish limiter keeps stacked effects from clipping.
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.18;
      this.limiter.connect(ctx.destination);

      this.masterOut = ctx.createGain();
      this.masterOut.connect(this.limiter);

      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.masterOut);
      this.worldBus = ctx.createGain();
      this.worldBus.connect(this.sfxBus);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.masterOut);
      this.musicDuck = ctx.createGain();
      // Menus and pause muffle the soundtrack, as if heard from inside a shop.
      this.musicMuffle = ctx.createBiquadFilter();
      this.musicMuffle.type = 'lowpass';
      this.musicMuffle.frequency.value = 18000;
      this.musicDuck.connect(this.musicMuffle);
      this.musicMuffle.connect(this.musicBus);
      this.buildReverb();
      // One-shots go through sfxIn so they also feed the street reverb; the engine does not.
      this.sfxIn = ctx.createGain();
      this.sfxIn.connect(this.sfxBus);
      this.sfxIn.connect(this.reverbSend);
      const musicVerb = ctx.createGain();
      musicVerb.gain.value = 0.25;
      this.musicBus.connect(musicVerb);
      musicVerb.connect(this.reverbSend);

      if (ctx.createMediaStreamDestination) {
        this.streamDest = ctx.createMediaStreamDestination();
        this.limiter.connect(this.streamDest);
      }
      this.applyVolumes(true);
      this.initEngineAudio();
      try {
        this.ambience = new StreetAmbience(ctx, this.worldBus, this.reverbSend);
        this.ambience.setWeather(this.weatherId);
        this.zoneAmbience = new ZoneAmbience(ctx, this.worldBus, this.reverbSend);
        this.zoneAmbience.setZones(this.pendingZones || []);
      } catch (e) {
        console.warn('Ambience unavailable', e);
      }
      this.bgm = new CityPopBGM(ctx, this.musicOut, this.whiteNoiseBuffer());
      this.bgm.setMood(moodForWeather(this.weatherId));
      this.bindResume();
      this.initialized = true;
    } catch (e) {
      console.warn("Web Audio not supported or blocked", e);
    }
  }

  // Phones stop the audio clock on their own: a call or Siri ("interrupted" on iOS),
  // a locked screen, a tab switch, or a page restored from the back/forward cache.
  // Resume whenever the page is visible again and on the next touch or key, because
  // some browsers only allow resume() inside a user gesture.
  resumeContext() {
    const ctx = this.ctx;
    if (!ctx) return false;
    const hidden = typeof document !== 'undefined' && !!document.hidden;
    if (!shouldResumeAudio(ctx.state, hidden)) return false;
    try { ctx.resume?.()?.catch?.(() => {}); } catch (e) { /* retried on the next gesture */ }
    return true;
  }

  bindResume() {
    if (this._resumeBound || typeof document === 'undefined' || !document.addEventListener) return;
    this._resumeBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend?.()?.catch?.(() => {});
      else this.resumeContext();
    });
    const wake = () => this.resumeContext();
    const opts = { capture: true, passive: true };
    for (const type of RESUME_GESTURES) document.addEventListener(type, wake, opts);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pageshow', wake);
      window.addEventListener('focus', wake);
    }
  }

  whiteNoiseBuffer() {
    if (this._whiteNoise || !this.ctx) return this._whiteNoise;
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._whiteNoise = buf;
    return buf;
  }

  // Noise bursts used to be generated sample-by-sample on every trigger. They are now
  // built once (a few random variants per sound, so repeats don't sound identical).
  cachedNoise(key, size, fill) {
    if (!this.noiseCache) this.noiseCache = new Map();
    let variants = this.noiseCache.get(key);
    if (!variants) {
      variants = [];
      this.noiseCache.set(key, variants);
    }
    if (variants.length < 3) {
      const len = Math.max(1, Math.floor(size));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = fill(i, len);
      variants.push(buf);
      return buf;
    }
    return variants[Math.floor(Math.random() * variants.length)];
  }

  // Calls step(time) for each beat, scheduled ahead on the audio clock.
  radioScheduler(stepSec, step) {
    let next = this.ctx.currentTime + 0.05;
    const tick = () => {
      if (!this.ctx) return;
      if (next < this.ctx.currentTime - 0.3) next = this.ctx.currentTime + 0.05;
      while (next < this.ctx.currentTime + 0.6) {
        step(next);
        next += stepSec;
      }
    };
    tick();
    return setInterval(tick, 60);
  }

  // Short procedural "street" impulse response: a few early reflections off
  // shop fronts, then a quick diffuse tail.
  buildReverb() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.4);
    const ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t / 1.4, 2.2) * Math.exp(-t * 3.2) * 0.6;
      }
      [0.011, 0.023, 0.037, 0.052, 0.071].forEach((t, k) => {
        const i = Math.floor((t + c * 0.0035 + Math.random() * 0.002) * sr);
        if (i < len) d[i] += (k % 2 ? -1 : 1) * (0.55 - k * 0.08);
      });
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 4200;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.16;
    this.reverbSend.connect(tone);
    tone.connect(conv);
    conv.connect(this.masterOut);
  }

  // ---- Volume settings -------------------------------------------------
  getVolumes() {
    return { ...this.settings, muted: this.muted };
  }

  setVolume(channel, value) {
    this.settings = normalizeAudioSettings({ ...this.settings, [channel]: value, muted: this.muted });
    this.applyVolumes();
    saveAudioSettings({ ...this.settings, muted: this.muted });
    return this.settings[channel];
  }

  applyVolumes(immediate = false) {
    if (!this.ctx || !this.masterOut) return;
    const now = this.ctx.currentTime;
    const set = (node, v) => {
      if (!node) return;
      if (immediate) node.gain.setValueAtTime(v, now);
      else node.gain.setTargetAtTime(v, now, 0.05);
    };
    // Makeup gain: the limiter catches the rare peaks, so the mix can sit louder.
    set(this.masterOut, this.muted ? 0 : faderToGain(this.settings.master) * 1.5);
    set(this.sfxBus, faderToGain(this.settings.sfx) * 1.1);
    // Measured mix (offline render): at 50 km/h the soundtrack sat 12 dB under the engine and
    // was effectively buried; with these levels it rides about 6 dB under.
    set(this.musicBus, faderToGain(this.settings.music) * 4.2);
    set(this.worldBus, worldBusLevel(this.worldActive, this.speechDucked));
  }

  // Engine, skid and street ambience fade out under pause/shop/map screens.
  setWorldActive(active) {
    if (this.worldActive === !!active) return;
    this.worldActive = !!active;
    if (!this.ctx || !this.worldBus) return;
    const now = this.ctx.currentTime;
    this.worldBus.gain.setTargetAtTime(worldBusLevel(this.worldActive, this.speechDucked), now, this.worldActive ? 0.12 : 0.06);
    this.musicMuffle?.frequency.setTargetAtTime(this.worldActive ? 18000 : 900, now, 0.15);
  }

  // Landmarks ({id, x, z}) that get their own place ambience.
  // `extra` adds places that are not landmarks: [{ id, x, z, kind, radius }].
  setZones(landmarks, extra = []) {
    this.pendingZones = buildZones(landmarks, extra);
    this.zoneAmbience?.setZones(this.pendingZones);
  }

  setWeather(modeId) {
    this.weatherId = modeId || 'DUSK';
    this.ambience?.setWeather(this.weatherId);
    this.bgm?.setMood(moodForWeather(this.weatherId));
  }

  // ---- Positional one-shots ------------------------------------------
  // Pan, distance loss and air absorption for a world position relative to the rider.
  // Rider faces +Z at heading 0 and sees world +X on screen LEFT.
  spatialParams(pos) {
    const L = this.listener;
    if (!pos || !L?.pos) return { gain: 1, pan: 0, cutoff: 18000, dist: 0 };
    const dx = pos.x - L.pos.x;
    const dz = pos.z - L.pos.z;
    const dist = Math.hypot(dx, dz);
    const sin = Math.sin(L.heading || 0), cos = Math.cos(L.heading || 0);
    const right = -(dx * cos - dz * sin);
    const pan = dist > 0.5 ? Math.max(-0.9, Math.min(0.9, right / dist)) : 0;
    const gain = 1 / (1 + Math.max(0, dist - 4) / 10);
    const cutoff = Math.max(900, 16000 / (1 + dist / 12));
    return { gain, pan, cutoff, dist };
  }

  // Runs a play* call with its output routed through a pan/distance chain.
  // Usage: sound.playAt(dog.position, 'playDogBark').
  playAt(pos, method, ...args) {
    const fn = this[method];
    if (typeof fn !== 'function') return undefined;
    if (!this.initialized || !this.ctx || this.muted) return fn.apply(this, args);
    const p = this.spatialParams(pos);
    if (p.dist > 90) return undefined;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = p.gain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = p.cutoff;
    g.connect(lp);
    let tail = lp;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = p.pan;
      lp.connect(pan);
      tail = pan;
    }
    tail.connect(this.sfxIn || this.out);
    // Nodes are wired synchronously inside play*, so a temporary override is enough.
    this._outOverride = g;
    try {
      return fn.apply(this, args);
    } finally {
      this._outOverride = null;
    }
  }

  // ---- Sustained horn (hold H) ---------------------------------------
  hornDown() {
    if (!this.initialized || this.muted || !this.ctx || this.hornVoice) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1300;
    band.Q.value = 0.9;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.2, now + 0.012);
    band.connect(env);
    env.connect(this.out);
    const oscs = [440, 554].map(f => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      o.connect(band);
      o.start(now);
      return o;
    });
    this.hornVoice = { env, oscs, started: now };
    this.sfxLast.set('playHorn', now);
    this.maybeHonkBack();
  }

  // Honk in traffic and now and then somebody close honks back.
  maybeHonkBack(chance = 0.4) {
    const now = this.ctx.currentTime;
    const target = pickHonkBack(this.nearby, now - (this.lastHonkBack ?? -99), Math.random(), chance);
    if (!target) return;
    this.lastHonkBack = now;
    setTimeout(() => {
      // Aim at where the vehicle is now if it is still around.
      const live = (this.nearby || []).find(v => v.ref === target.ref) || target;
      this.playAt({ x: live.x, z: live.z }, 'playTrafficHorn', target.kind);
    }, 350 + Math.random() * 550);
  }

  // Another road user's horn: scooters beep, cars blare, trucks and buses have air horns.
  playTrafficHorn(kind = 'car') {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const h = TRAFFIC_HORNS[kind] || TRAFFIC_HORNS.car;
    const tune = 1 + (Math.random() - 0.5) * 0.08;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = h.band;
    band.Q.value = 0.8;
    const env = ctx.createGain();
    env.gain.value = 0.0001;
    band.connect(env);
    env.connect(this.out);
    let t = now;
    for (const len of h.beeps) {
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(h.level, t + 0.012);
      env.gain.setValueAtTime(h.level, t + len - 0.03);
      env.gain.linearRampToValueAtTime(0.0001, t + len);
      t += len + 0.07;
    }
    for (const f of h.hz) {
      const o = ctx.createOscillator();
      o.type = h.wave;
      o.frequency.value = f * tune;
      o.connect(band);
      o.start(now);
      o.stop(t);
    }
  }

  // ---- Pedestrian crossing chirp --------------------------------------
  updateCrossing(dt, signals) {
    const cue = crossingCue(signals, this.listener?.pos);
    if (!cue) {
      this.crossingTimer = 0.25; // first chirp shortly after a crossing comes into earshot
      return;
    }
    this.crossingTimer = (this.crossingTimer ?? 0.25) - dt;
    if (this.crossingTimer > 0) return;
    this.crossingTimer = cue.interval;
    this.playAt(cue, 'playCrossingChirp', cue.level, cue.interval < 1);
  }

  // Two-note bird call, like the speakers on Taiwanese crossings.
  playCrossingChirp(level = 1, hurry = false) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = hurry ? [[0, 3100]] : [[0, 2700], [0.16, 2250]];
    for (const [at, f] of notes) {
      const t = now + at;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 0.86, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.035);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 * level, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
      o.connect(g);
      g.connect(this.out);
      o.start(t);
      o.stop(t + 0.14);
    }
  }

  hornUp() {
    const v = this.hornVoice;
    if (!v || !this.ctx) return;
    this.hornVoice = null;
    const now = this.ctx.currentTime;
    // A quick tap still gives a full short "叭".
    const end = Math.max(now, v.started + 0.14);
    v.env.gain.setValueAtTime(0.2, end);
    v.env.gain.linearRampToValueAtTime(0.0001, end + 0.03);
    v.oscs.forEach(o => {
      o.frequency.setValueAtTime(o.frequency.value, end - 0.05);
      o.frequency.linearRampToValueAtTime(o.frequency.value * 0.985, end);
      o.stop(end + 0.05);
    });
  }

  // Soft tick for menu buttons.
  playUiClick() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1900, now);
    o.frequency.exponentialRampToValueAtTime(1150, now + 0.03);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g);
    g.connect(this.sfxBus || this.out); // dry: no street reverb on UI
    o.start(now);
    o.stop(now + 0.05);
  }

  // ---- Footsteps -----------------------------------------------------
  playFootstep(sprint = false) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const indoor = !!this.shopRoomVoice;
    const wet = !indoor && ['RAIN_NIGHT', 'STORM', 'TYPHOON'].includes(this.weatherId);
    const loud = sprint ? 1.3 : 1;
    // Indoors the world bus is faded out, so steps go to the effects bus (dry, on tile).
    const stepOut = footstepBus(indoor, this.worldBus, this.sfxBus) || this.out;
    // Heel thud.
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110 + Math.random() * 20, now);
    o.frequency.exponentialRampToValueAtTime(60, now + 0.06);
    og.gain.setValueAtTime(0.09 * loud, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    o.connect(og); og.connect(stepOut);
    o.start(now); o.stop(now + 0.09);
    // Sole scuff on asphalt, or a splash on wet ground.
    const n = ctx.createBufferSource();
    n.buffer = this.whiteNoiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = wet ? 3200 + Math.random() * 800 : (indoor ? 2400 : 1500) + Math.random() * 600;
    f.Q.value = wet ? 1.2 : 0.9;
    const ng = ctx.createGain();
    const dur = wet ? 0.11 : 0.05;
    ng.gain.setValueAtTime((wet ? 0.08 : 0.05) * loud, now + 0.005);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    n.connect(f); f.connect(ng); ng.connect(stepOut);
    n.start(now, Math.random()); n.stop(now + dur + 0.02);
  }

  // Siren follows the pursuing police car's position (set from the game loop).
  updateSirenPosition(pos) {
    if (!this.sirenGain || !this.ctx || this.sirenStopping) return;
    const p = this.spatialParams(pos);
    const now = this.ctx.currentTime;
    this.sirenGain.gain.setTargetAtTime(0.2 * p.gain, now, 0.1);
    this.sirenFilter?.frequency.setTargetAtTime(p.cutoff, now, 0.1);
    this.sirenPan?.pan.setTargetAtTime(p.pan, now, 0.1);
  }

  // Last-10-seconds countdown: a tick each second, a sharper double tick for the final 3.
  updateCountdown(timeLeft, active) {
    if (!active || !Number.isFinite(timeLeft) || timeLeft <= 0 || timeLeft > 10) {
      this.lastCountdown = null;
      return;
    }
    const sec = Math.ceil(timeLeft);
    if (this.lastCountdown === sec) return;
    const first = this.lastCountdown === null;
    this.lastCountdown = sec;
    if (first && timeLeft < sec - 0.2) return; // don't tick mid-second when resuming
    this.playCountdownTick(sec);
  }

  playCountdownTick(sec) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const urgent = sec <= 3;
    const freqs = urgent ? [1568, 1568] : [1175];
    freqs.forEach((f, k) => {
      const t = now + k * 0.09;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = urgent ? 'square' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(urgent ? 0.07 : 0.08, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g);
      g.connect(this.sfxBus || this.out);
      o.start(t);
      o.stop(t + 0.08);
    });
  }

  // Called once per frame from the game loop.
  tick(dt, listener = {}) {
    if (!this.initialized || !this.ctx) return;
    if (listener.pos) this.listener = { pos: { x: listener.pos.x, z: listener.pos.z }, heading: listener.heading || 0 };
    if (listener.sirenPos) this.updateSirenPosition(listener.sirenPos);
    if (Number.isFinite(listener.musicIntensity)) this.bgm?.setIntensity(listener.musicIntensity);
    this.updateRideState(!!listener.onFoot, listener.engineId || null, listener.active !== false);
    this.updateCountdown(listener.timeLeft, listener.active !== false);
    this.updateRoom(dt);
    this.nearby = listener.active !== false ? (listener.nearby || []) : [];
    this.updateCrossing(dt, listener.active !== false ? listener.signals : null);
    this.setWorldActive(listener.active !== false);
    const now = this.ctx.currentTime;
    if (this.skidGain) {
      const skidding = now < this.skidUntil;
      this.skidGain.gain.setTargetAtTime(skidding ? this.skidLevel : 0, now, skidding ? 0.03 : 0.08);
    }
    if (this.ambience && !this.muted) this.ambience.update(dt, listener);
    if (this.zoneAmbience && !this.muted) {
      this.zoneAmbience.update(dt, this.listener?.pos, this.listener?.heading || 0, listener.active !== false);
    }
  }

  getAudioStream() {
    if (!this.initialized) this.init();
    if (!this.streamDest && this.ctx && this.ctx.createMediaStreamDestination) {
      this.streamDest = this.ctx.createMediaStreamDestination();
      if (this.limiter) this.limiter.connect(this.streamDest);
      else if (this.masterOut) this.masterOut.connect(this.streamDest);
    }
    return this.streamDest ? this.streamDest.stream : null;
  }

  initEngineAudio() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const engineOut = this.worldBus || this.out;

    // Firing fundamental + harmonic.
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.setValueAtTime(45, now);

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.setValueAtTime(90, now);

    // Soft-clip for exhaust grit.
    this.engineShaper = ctx.createWaveShaper();
    this.setEngineDrive(ENGINE_PROFILES.default.drive);

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(400, now);
    this.engineFilter.Q.setValueAtTime(1.4, now);

    // Combustion pulse: amplitude modulation at the firing rate gives the
    // "putt-putt" of a single-cylinder engine instead of a flat buzz.
    this.engineAm = ctx.createGain();
    this.engineAm.gain.setValueAtTime(0.6, now);
    this.engineLfo = ctx.createOscillator();
    this.engineLfo.type = 'sine';
    this.engineLfo.frequency.setValueAtTime(22, now);
    this.engineLfoDepth = ctx.createGain();
    this.engineLfoDepth.gain.setValueAtTime(0.4, now);
    this.engineLfo.connect(this.engineLfoDepth);
    this.engineLfoDepth.connect(this.engineAm.gain);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.001, now);

    // CVT belt whine rides above the engine on twist-and-go scooters.
    this.whineOsc = ctx.createOscillator();
    this.whineOsc.type = 'sine';
    this.whineOsc.frequency.setValueAtTime(600, now);
    this.whineGain = ctx.createGain();
    this.whineGain.gain.setValueAtTime(0, now);
    this.whineOsc.connect(this.whineGain);
    this.whineGain.connect(engineOut);

    // Exhaust/intake noise.
    this.noiseNode = ctx.createBufferSource();
    this.noiseNode.buffer = this.whiteNoiseBuffer();
    this.noiseNode.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(800, now);
    noiseFilter.Q.setValueAtTime(1.2, now);
    this.engineNoiseFilter = noiseFilter;

    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.setValueAtTime(0.0005, now);

    this.noiseNode.connect(noiseFilter);
    noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.engineAm);

    this.engineOsc1.connect(this.engineShaper);
    this.engineOsc2.connect(this.engineShaper);
    this.engineShaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineAm);
    this.engineAm.connect(this.engineGain);
    this.engineGain.connect(engineOut);

    // Continuous tyre skid / brake squeal voice, driven by playBrakeSqueal().
    const skidSrc = ctx.createBufferSource();
    skidSrc.buffer = this.whiteNoiseBuffer();
    skidSrc.loop = true;
    const skidBand = ctx.createBiquadFilter();
    skidBand.type = 'bandpass';
    skidBand.frequency.setValueAtTime(2300, now);
    skidBand.Q.setValueAtTime(6, now);
    this.skidSqueal = ctx.createOscillator();
    this.skidSqueal.type = 'triangle';
    this.skidSqueal.frequency.setValueAtTime(2450, now);
    const squealGain = ctx.createGain();
    squealGain.gain.setValueAtTime(0.25, now);
    this.skidGain = ctx.createGain();
    this.skidGain.gain.setValueAtTime(0, now);
    this.skidLevel = 0.05;
    skidSrc.connect(skidBand);
    skidBand.connect(this.skidGain);
    this.skidSqueal.connect(squealGain);
    squealGain.connect(this.skidGain);
    this.skidGain.connect(engineOut);

    this.engineOsc1.start(now);
    this.engineOsc2.start(now);
    this.engineLfo.start(now);
    this.whineOsc.start(now);
    this.noiseNode.start(now);
    skidSrc.start(now);
    this.skidSqueal.start(now);
  }

  // On foot the engine is off; getting back on starts it, getting off kills it.
  updateRideState(onFoot, engineId, active = true) {
    const change = rideTransition(this.wasOnFoot, onFoot);
    this.wasOnFoot = onFoot;
    this.engineOverride = engineId;
    this.engineOff = onFoot;
    if (!change || !active || !this.ctx) return;
    if (change === 'mount') {
      this.engineStartAt = this.ctx.currentTime + 0.42; // the idle comes in as the starter lets go
      this.playMount(engineId || this.lastVehicleType);
    } else {
      this.playDismount(engineId || this.lastVehicleType);
    }
  }

  // Swing a leg over, thumb the starter, engine catches.
  playMount(vehicleType) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = engineProfile(vehicleType);
    const dest = this.worldBus || this.out;
    // Seat thump.
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.frequency.setValueAtTime(95, now);
    thump.frequency.exponentialRampToValueAtTime(55, now + 0.07);
    tg.gain.setValueAtTime(0.12, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thump.connect(tg); tg.connect(dest);
    thump.start(now); thump.stop(now + 0.1);
    // Starter motor: quick even chugs.
    for (let k = 0; k < 5; k++) {
      const t = now + 0.08 + k * 0.065;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p.idle * 3.4, t);
      o.frequency.exponentialRampToValueAtTime(p.idle * 2.2, t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + 0.06);
    }
    // Catch: a short blip of revs that settles to idle.
    const t0 = now + 0.4;
    const rev = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const rg = ctx.createGain();
    rev.type = 'sawtooth';
    rev.frequency.setValueAtTime(p.idle * 1.1, t0);
    rev.frequency.linearRampToValueAtTime(p.idle * 2.1, t0 + 0.16);
    rev.frequency.exponentialRampToValueAtTime(p.idle * 1.05, t0 + 0.6);
    lp.type = 'lowpass';
    lp.frequency.value = 520 * (p.bright || 1);
    rg.gain.setValueAtTime(0.0001, t0);
    rg.gain.linearRampToValueAtTime(0.13 * (p.level || 1), t0 + 0.12);
    rg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
    rev.connect(lp); lp.connect(rg); rg.connect(dest);
    rev.start(t0); rev.stop(t0 + 0.7);
  }

  // Key off: the engine sputters out; a scooter then drops onto its side stand.
  playDismount(vehicleType) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = engineProfile(vehicleType);
    this.playOverrunBurble(p);
    if (p.cabin) return; // cars have a door, played by the game
    const t = now + 0.38;
    [[1900, 0.05, 0.035], [820, 0.07, 0.05], [130, 0.1, 0.09]].forEach(([f, peak, dur]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = f > 500 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.8, t + dur);
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(g); g.connect(this.worldBus || this.out);
      o.start(t); o.stop(t + dur + 0.01);
    });
  }

  setEngineDrive(drive) {
    if (!this.engineShaper || this._engineDrive === drive) return;
    this._engineDrive = drive;
    const n = 1024;
    const curve = new Float32Array(n);
    const norm = Math.tanh(drive);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    this.engineShaper.curve = curve;
  }

  updateEngine(speedKmH, throttle, isSliding = false, isBoosted = false, vehicleType = 'cygnus') {
    if (!this.initialized || this.muted || !this.engineGain) return;
    const now = this.ctx.currentTime;
    this.lastVehicleType = vehicleType;
    if (this.engineOff || now < (this.engineStartAt || 0)) {
      // Parked with the key out (or the starter is still turning): no engine.
      this.engineGain.gain.setTargetAtTime(0, now, 0.07);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.07);
      this.whineGain?.gain.setTargetAtTime(0, now, 0.07);
      this.prevThrottle = false;
      return;
    }
    const profile = engineProfile(this.engineOverride || vehicleType);
    const state = engineState(profile, speedKmH, throttle, isSliding, isBoosted, this.engineGearFor === profile ? this.engineGear : 0);
    this.engineGearFor = profile;
    const normSpeed = state.norm;
    let baseFreq = state.freq;

    // Gear change: the clutch cuts drive for a moment, then the revs land in the new gear.
    if (state.gear && this.engineGear && state.gear !== this.engineGear && speedKmH > 5) {
      this.shiftUntil = now + 0.11;
      if (state.gear < this.engineGear && !throttle) baseFreq *= 1.12; // rev-match blip on the way down
    }
    this.engineGear = state.gear;
    const shifting = now < (this.shiftUntil || 0);

    // Idle wobble so a stopped scooter doesn't sound like a test tone.
    const idle = speedKmH < 3 && !throttle;
    if (idle) baseFreq *= 1 + Math.sin(now * 7.3) * 0.025 + Math.sin(now * 2.1) * 0.015;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * (profile.harm || 2) * (isBoosted ? 1.065 : 1.01), now, 0.06);

    const filterFreq = (320 + normSpeed * 1950 + (throttle ? 580 : 0) + (isBoosted ? 800 : 0)) * (profile.bright || 1);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.06);

    const gain = Math.min(((idle ? 0.06 : 0.08) + normSpeed * 0.07 + (throttle ? 0.04 : 0) + (isBoosted ? 0.04 : 0)) * (profile.level || 1), 0.22);
    this.engineGain.gain.setTargetAtTime(shifting ? gain * 0.4 : gain, now, shifting ? 0.015 : 0.045);
    this.noiseGain.gain.setTargetAtTime(0.02 + normSpeed * 0.035 + (throttle ? 0.02 : 0) + (isBoosted ? 0.02 : 0), now, 0.045);

    this.setEngineDrive(profile.drive + (throttle ? 0.8 : 0));
    if (this.engineLfo) {
      this.engineLfo.frequency.setTargetAtTime(baseFreq * profile.am, now, 0.06);
      // Pulses are most audible at low revs and blur together as revs climb.
      const depth = profile.depth * (1 - Math.min(0.6, normSpeed * 0.5));
      this.engineLfoDepth.gain.setTargetAtTime(depth * 0.5, now, 0.08);
      this.engineAm.gain.setTargetAtTime(1 - depth * 0.5, now, 0.08);
    }
    if (this.whineOsc) {
      this.whineOsc.frequency.setTargetAtTime(380 + normSpeed * 1350, now, 0.1);
      const whine = speedKmH > 4 ? profile.whine * Math.min(1, normSpeed * 1.4) * (throttle ? 1 : 0.55) : 0;
      this.whineGain.gain.setTargetAtTime(whine, now, 0.12);
    }
    if (this.engineNoiseFilter) {
      this.engineNoiseFilter.frequency.setTargetAtTime(600 + normSpeed * 1400, now, 0.08);
    }

    // Letting off the throttle at speed: a few soft exhaust burbles on overrun.
    if (this.prevThrottle && !throttle && speedKmH > 28 && now - (this.lastBurble || -9) > 1.2) {
      this.lastBurble = now;
      this.playOverrunBurble(profile);
    }
    this.prevThrottle = !!throttle;
  }

  playOverrunBurble(profile = ENGINE_PROFILES.default) {
    if (!this.ctx || !this.worldBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pops = 3 + Math.floor(Math.random() * 3);
    const buf = this.cachedNoise('burble', ctx.sampleRate * 0.05, (i, n) => (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.18)));
    let t = now + 0.08;
    for (let k = 0; k < pops; k++) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500 + Math.random() * 500;
      const g = ctx.createGain();
      g.gain.value = (0.16 + Math.random() * 0.1) * (profile.depth + 0.4) * (1 - k / (pops + 1));
      src.connect(lp); lp.connect(g); g.connect(this.worldBus);
      src.start(t);
      t += 0.06 + Math.random() * 0.11;
    }
  }

  playFerryHorn() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep dual-tone maritime foghorn (110 Hz + 165 Hz)
    [110, 165].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.98, now + 1.2);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25 - idx * 0.08, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 1.35);
    });
  }

  playHotSpringBubble() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320 + Math.random() * 220, t);
      osc.frequency.exponentialRampToValueAtTime(800 + Math.random() * 300, t + 0.06);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  playHorn() {
    if (!this.initialized || this.muted) return;
    if (this.hornVoice) return; // already honking (held)
    const now = this.ctx.currentTime;

    // Classic Taiwanese scooter electric horn "叭叭！": a buzzy two-note
    // square pair through a small-speaker band-pass, with a slight pitch sag.
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(1300, now);
    band.Q.setValueAtTime(0.9, now);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    [[0, 0.16, 0.22], [0.22, 0.42, 0.26]].forEach(([t0, t1, peak]) => {
      env.gain.setValueAtTime(0.0001, now + t0);
      env.gain.linearRampToValueAtTime(peak, now + t0 + 0.012);
      env.gain.setValueAtTime(peak * 0.9, now + t1 - 0.03);
      env.gain.linearRampToValueAtTime(0.0001, now + t1);
    });
    band.connect(env);
    env.connect(this.out);
    [440, 554].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.985, now + 0.42);
      osc.connect(band);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  // Continuous: callers fire this every frame while braking hard; the skid voice
  // swells while calls keep coming and releases shortly after they stop.
  playBrakeSqueal(intensity = 1) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.skidUntil = now + 0.09;
    this.skidLevel = 0.035 + 0.03 * Math.max(0, Math.min(1, intensity));
    this.skidSqueal?.frequency.setTargetAtTime(2200 + Math.random() * 500, now, 0.08);
  }

  playDoorOpen() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // Click/Latch + Swing Woosh
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  // `impact` is roughly closing speed / 16 m/s: 0.35 is a walking-pace bump, 1 a proper
  // crash, 1.4 flat out into a wall. Harder hits are louder, deeper, longer and shed more bits.
  playCrash(impact = 1) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const hit = crashImpact(impact);
    const level = 0.45 + hit * 0.55;

    // 1. Body impact thump.
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(130 - hit * 25, now);
    thump.frequency.exponentialRampToValueAtTime(48 - hit * 10, now + 0.18);
    tg.gain.setValueAtTime(0.55 * level, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + hit * 0.1);
    thump.connect(tg); tg.connect(this.out);
    thump.start(now); thump.stop(now + 0.3);

    // 2. Crunch: low-passed noise sweeping down.
    const crunch = 0.25 + hit * 0.3;
    const noise = ctx.createBufferSource();
    noise.buffer = this.cachedNoise('crash', ctx.sampleRate * 0.6, (i) => (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.15)));
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400 + hit * 1300, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + crunch);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42 * level, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + crunch + 0.05);
    noise.connect(filter); filter.connect(gain); gain.connect(this.out);
    noise.start(now); noise.stop(now + 0.6);

    // 3. Glass and plastic: only a real crash breaks something.
    if (hit >= 0.9) {
      const glass = ctx.createBufferSource();
      glass.buffer = this.whiteNoiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5200;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.0001, now + 0.02);
      gg.gain.linearRampToValueAtTime(0.09 * Math.min(1.3, hit), now + 0.03);
      gg.gain.exponentialRampToValueAtTime(0.0005, now + 0.3);
      glass.connect(hp); hp.connect(gg); gg.connect(this.out);
      glass.start(now + 0.02, Math.random()); glass.stop(now + 0.32);
    }

    // 4. Scooter panels and bits clattering on asphalt: inharmonic metal pings.
    const hits = Math.round(1 + hit * 3) + Math.floor(Math.random() * 3);
    for (let k = 0; k < hits; k++) {
      const t = now + 0.06 + k * (0.05 + Math.random() * 0.09);
      const base = 700 + Math.random() * 1600;
      [1, 2.32, 3.91].forEach((ratio, h) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = base * ratio;
        g.gain.setValueAtTime((0.07 / (h + 1)) * (1 - k / (hits + 2)) * level, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12 + Math.random() * 0.12);
        o.connect(g); g.connect(this.out);
        o.start(t); o.stop(t + 0.26);
      });
    }
  }

  playBobaSpill() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // Liquid squelch / splat
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.15);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playGutterSparks() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400 + Math.random() * 600, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.08);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playMetalClang() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Resonant metallic ping & clank for roadwork steel plates
    [880, 1320, 1760].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq + (Math.random() * 50 - 25), now);
      gain.gain.setValueAtTime(0.25 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  playGongDrum() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // 1. Temple Gong Strike (鑼聲響徹)
    [329.63, 659.25, 987.77].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.2 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 0.9);
    });

    // 2. Taiko Temple Drum Thump (咚！低沉大鼓)
    const drumOsc = this.ctx.createOscillator();
    const drumGain = this.ctx.createGain();
    drumOsc.type = 'sine';
    drumOsc.frequency.setValueAtTime(140, now);
    drumOsc.frequency.exponentialRampToValueAtTime(45, now + 0.35);

    drumGain.gain.setValueAtTime(0.4, now);
    drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    drumOsc.connect(drumGain);
    drumGain.connect(this.out);
    drumOsc.start(now);
    drumOsc.stop(now + 0.42);
  }

  playWaterSplash() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const buffer = this.cachedNoise('n2', Math.floor(this.ctx.sampleRate * 0.35), (i, bufferSize) => (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08)));
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.linearRampToValueAtTime(600, now + 0.3);
    filter.Q.setValueAtTime(2.0, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
    noise.stop(now + 0.35);
  }

  playWindHowl() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(520, now + 0.3);
    osc.frequency.linearRampToValueAtTime(240, now + 0.7);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.3);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.7);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  playTyphoonWind() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(320, now + 0.8);
    osc.frequency.linearRampToValueAtTime(110, now + 1.8);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(350, now);
    filter.frequency.linearRampToValueAtTime(750, now + 0.8);
    filter.frequency.linearRampToValueAtTime(250, now + 1.8);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.8);
    gain.gain.linearRampToValueAtTime(0.001, now + 1.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 1.85);
  }

  playThunderRumble(distance = Math.random()) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const far = Math.max(0, Math.min(1, distance));
    // Crack (close strikes only) then a long rolling low-passed rumble with a few swells.
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer();
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(far > 0.5 ? 260 : 900, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 3.2);
    const g = ctx.createGain();
    const peak = 0.5 - far * 0.25;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.05 + far * 0.3);
    for (let i = 1; i <= 3; i++) {
      const t = now + 0.4 + i * (0.45 + Math.random() * 0.35);
      g.gain.linearRampToValueAtTime(peak * (0.35 + Math.random() * 0.35), t);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.out);
    src.start(now, Math.random());
    src.stop(now + 4.3);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(48, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 2.5);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.1);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    sub.connect(sg);
    sg.connect(this.out);
    sub.start(now);
    sub.stop(now + 2.7);
  }

  playDogBark() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach(delay => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now + delay);
      osc.frequency.exponentialRampToValueAtTime(190, now + delay + 0.14);

      gain.gain.setValueAtTime(0.25, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.15);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.16);
    });
  }

  playCatMeow() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(880, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.48);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  playSoupSizzle() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.2);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playGarbageTruckMelody(volumeScale = 1.0) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale)) * 0.16;
    if (vol <= 0.005) return;

    // "A Maiden's Prayer" (少女的祈禱) key phrase notes:
    // E5 (659.25), D#5 (622.25), E5 (659.25), B4 (493.88), D5 (587.33), C5 (523.25), A4 (440.0)
    const notes = [
      { f: 659.25, t: 0.0, d: 0.20 },
      { f: 622.25, t: 0.22, d: 0.20 },
      { f: 659.25, t: 0.44, d: 0.20 },
      { f: 493.88, t: 0.68, d: 0.24 },
      { f: 587.33, t: 0.96, d: 0.24 },
      { f: 523.25, t: 1.24, d: 0.26 },
      { f: 440.00, t: 1.54, d: 0.45 }
    ];

    notes.forEach(note => {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      // Music box bell timbre: triangle fundamental + sine 2nd harmonic
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, now + note.t);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(note.f * 2, now + note.t);

      gain.gain.setValueAtTime(vol, now + note.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.out);

      osc.start(now + note.t);
      osc.stop(now + note.t + note.d + 0.02);
      osc2.start(now + note.t);
      osc2.stop(now + note.t + note.d + 0.02);
    });
  }

  playPigeonFlutter() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Rapid fluttering wing flaps (7 rapid thumps)
    for (let i = 0; i < 7; i++) {
      const delay = i * 0.038;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140 - i * 6, now + delay);
      osc.frequency.exponentialRampToValueAtTime(60, now + delay + 0.035);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, now + delay);

      gain.gain.setValueAtTime(0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.036);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);

      osc.start(now + delay);
      osc.stop(now + delay + 0.04);
    }
  }

  playGasPumpBeep() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.12].forEach(delay => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now + delay);
      gain.gain.setValueAtTime(0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.08);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.09);
    });
  }

  playSqueegeeWipe() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(160, now + 0.28);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.linearRampToValueAtTime(650, now + 0.28);
    filter.Q.setValueAtTime(3.0, now);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.34);
  }


  playPinballJackpot() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // 4 cascading chime bell notes (C6, E6, G6, C7)
    const freqs = [1046.5, 1318.5, 1567.98, 2093.0];
    freqs.forEach((freq, idx) => {
      const delay = idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.2, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.3);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.32);
    });
  }

  playMelonBounce() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.28);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playBarberBuzzer() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(32, now);
    lfoGain.gain.setValueAtTime(45, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.out);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.36);
    osc.stop(now + 0.36);
  }

  playTempleSingingBowl() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Resonant singing bowl harmonics (528 Hz, 1056 Hz)
    [528, 1056].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const initVol = idx === 0 ? 0.22 : 0.08;
      gain.gain.setValueAtTime(initVol, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.2);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 1.25);
    });
  }

  playSausageSizzle() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(380, now + 0.25);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(2.0, now);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  // 42. Pneumatic Impact Wrench / Scooter Shop Air Gun (機車行氣動板手 噠噠噠噠)
  playPneumaticWrench() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.045, 0.09, 0.135, 0.18].forEach(dt => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(820, now + dt);
      osc.frequency.exponentialRampToValueAtTime(260, now + dt + 0.035);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now + dt);
      filter.Q.setValueAtTime(3.0, now + dt);

      gain.gain.setValueAtTime(0.22, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.038);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.04);
    });
  }

  // 43. Traditional Herbal Tea Dispensing Pour (青草茶與苦茶冷飲倒茶聲)
  playHerbalTeaPour() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.linearRampToValueAtTime(720, now + 0.3);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  // 44. Waterproof Raincoat Crisp Fabric Rustle (黃色雙拉鍊雨衣穿套沙沙聲)
  playRaincoatRustle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1800, now);
    osc.frequency.exponentialRampToValueAtTime(650, now + 0.22);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1500, now);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  // 45. Chunghwa Post Postman High-Pitch Whistle (郵差送信雙音哨音 嗶嗶！)
  playPostmanWhistle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.12].forEach(dt => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2600, now + dt);
      osc.frequency.linearRampToValueAtTime(2950, now + dt + 0.04);
      osc.frequency.exponentialRampToValueAtTime(2400, now + dt + 0.09);

      gain.gain.setValueAtTime(0.2, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.1);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.11);
    });
  }

  // 46. Taipower High-Voltage Electric Arc Spark (台電高壓電弧火花滋滋聲)
  playElectricArc() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(2200, now + 0.18);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.Q.setValueAtTime(4.0, now);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  // 47. Taipei Metro MRT Iconic Transit Chime (台北捷運經典進站廣播音樂 四音符和弦)
  playMrtChime() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // F4, A4, C5, F5
    [349.23, 440.0, 523.25, 698.46].forEach((freq, idx) => {
      const delay = idx * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.2, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.45);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.48);
    });
  }

  // 48. Night Market BBQ Corn Sizzle & Brush (石頭炭烤玉米沙茶醬刷烤滋滋聲)
  playBbqCornSizzle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.28);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(2.0, now);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  // 49. Fresh Sugarcane Juice Gear Press Crushing (現榨甘蔗機鋼輪輾壓喀啦甘甜聲)
  playSugarCanePress() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(480, now + 0.22);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playCameraShutter() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Camera click
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(3200, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.1);

    // Beep recharge
    setTimeout(() => {
      this.playTone(1800, 0.12, 'sine', 0.15);
    }, 120);
  }

  playFirecrackers() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Rapid crackle bursts
    for (let i = 0; i < 8; i++) {
      const delay = i * 0.05 + Math.random() * 0.02;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600 + Math.random() * 1200, now + delay);
      osc.frequency.exponentialRampToValueAtTime(100, now + delay + 0.04);

      gain.gain.setValueAtTime(0.35, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.06);
    }
  }

  playTempleGong() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Resonant temple gong & bell
    [220, 440, 660, 880].forEach(f => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 1.25);
    });
  }

  playUpgradeChime() {
    if (!this.initialized || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((f, idx) => {
      setTimeout(() => {
        this.playTone(f, 0.18, 'triangle', 0.25);
      }, idx * 70);
    });
  }

  playTone(freq, duration = 0.2, type = 'sine', vol = 0.2) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playComboSound(comboLevel = 1) {
    const freqs = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    const freq = freqs[Math.min(comboLevel, freqs.length - 1)];
    this.playTone(freq, 0.25, 'triangle', 0.25);
  }

  // Spoken lines via the browser's speech engine. Lines that arrive while another
  // is still playing are dropped unless they are more important, so rapid-fire
  // reactions no longer cut each other off mid-word.
  speak(text, opts = {}) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.muted || !text) return;
    const priority = opts.priority ?? 1;
    const synth = window.speechSynthesis;
    const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const busy = synth.speaking && nowMs - this.lastSpeech.at < 4;
    if (busy) {
      if (text === this.lastSpeech.text) return;
      if (priority <= this.lastSpeech.priority && nowMs - this.lastSpeech.at < 1.6) return;
    }
    const voiceVol = faderToGain(this.settings.voice) * faderToGain(this.settings.master);
    if (voiceVol <= 0.001) return;
    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      const voice = this.pickVoice();
      if (voice) utter.voice = voice;
      utter.rate = opts.rate ?? 1.3;
      utter.pitch = opts.pitch ?? 1.1;
      utter.volume = Math.min(1, Math.sqrt(voiceVol));
      // Only the newest line may release the duck (a cancelled line ends after the next one
      // starts), and a timer releases it if the browser never reports the end.
      this._utter = utter;
      const release = () => {
        if (this._utter !== utter) return;
        this._utter = null;
        clearTimeout(this._duckTimer);
        this.duckMusic(false);
      };
      utter.onstart = () => {
        if (this._utter !== utter) return;
        this.duckMusic(true);
        clearTimeout(this._duckTimer);
        this._duckTimer = setTimeout(release, speechMaxSeconds(text) * 1000);
      };
      utter.onend = utter.onerror = release;
      this.lastSpeech = { text, at: nowMs, priority };
      synth.speak(utter);
    } catch (e) {
      console.warn("Speech synthesis error", e);
    }
  }

  pickVoice() {
    const synth = window.speechSynthesis;
    if (this._voice !== undefined && this._voiceCount === synth.getVoices?.().length) return this._voice;
    const voices = synth.getVoices?.() || [];
    this._voiceCount = voices.length;
    const norm = v => (v.lang || '').toLowerCase().replace('_', '-');
    this._voice = voices.find(v => norm(v) === 'zh-tw')
      || voices.find(v => norm(v).startsWith('zh-hant'))
      || voices.find(v => norm(v) === 'zh-hk')
      || voices.find(v => norm(v).startsWith('zh'))
      || null;
    return this._voice;
  }

  duckMusic(on) {
    if (!this.ctx || !this.musicDuck) return;
    this.musicDuck.gain.setTargetAtTime(on ? 0.45 : 1, this.ctx.currentTime, on ? 0.08 : 0.4);
    // The engine and street bed sit in the same band as a voice: pull them down a little too.
    this.speechDucked = !!on;
    this.worldBus?.gain.setTargetAtTime(worldBusLevel(this.worldActive, on), this.ctx.currentTime, on ? 0.08 : 0.4);
  }

  playEggCrack() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playGasHiss() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const buffer = this.cachedNoise('n3', this.ctx.sampleRate * 0.45, (i, bufferSize) => (Math.random() * 2 - 1) * 0.8);

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
  }

  playSizzle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const buffer = this.cachedNoise('n4', this.ctx.sampleRate * 0.3, (i, bufferSize) => (Math.random() * 2 - 1) * 0.5);

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(3500, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
  }

playCelebrationChime() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const out = this.out;
    const now = ctx.currentTime;
    // Bright bell arpeggio (scheduled on the audio clock) landing on a held chord.
    const bell = (f, t, peak, dur) => {
      [[1, peak], [2.76, peak * 0.3], [5.4, peak * 0.1]].forEach(([ratio, p]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * ratio;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur / (ratio > 1 ? ratio : 1));
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + dur + 0.05);
      });
    };
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, now + i * 0.085, 0.12, 0.5));
    [523.25, 783.99, 1318.51].forEach(f => bell(f, now + 0.36, 0.07, 1.1));
  }

playGameOverSound() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // "Wah-wah-wah-waaah": muted-brass descending line, the last note sagging.
    const notes = [[311.13, 0, 0.3], [293.66, 0.33, 0.3], [277.18, 0.66, 0.3], [261.63, 0.99, 0.9]];
    notes.forEach(([f, d, dur], i) => {
      const t = now + d;
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      if (i === 3) o.frequency.linearRampToValueAtTime(f * 0.94, t + dur);
      lp.type = 'lowpass';
      lp.Q.value = 6;
      // Plunger mute "wah": filter opens then closes on each note.
      lp.frequency.setValueAtTime(350, t);
      lp.frequency.linearRampToValueAtTime(1300, t + 0.08);
      lp.frequency.linearRampToValueAtTime(500, t + dur);
      if (i === 3) {
        const vib = ctx.createOscillator();
        const vg = ctx.createGain();
        vib.frequency.value = 6;
        vg.gain.value = 5;
        vib.connect(vg); vg.connect(o.frequency);
        vib.start(t + 0.2); vib.stop(t + dur);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.03);
      g.gain.setValueAtTime(0.14, t + dur - 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(this.out);
      o.start(t); o.stop(t + dur + 0.02);
    });
  }

  startBGM() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.bgmPlaying || this.muted || !this.initialized) return;
    this.bgmPlaying = true;
    // The radio replaces the soundtrack while a station is on.
    if (this.currentRadioStationIndex === 0) this.bgm?.start();
  }

  stopBGM() {
    this.bgmPlaying = false;
    this.bgm?.stop();
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.engineGain && this.ctx) this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);
      if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
      this.stopBGM();
      this.stopRadioStation();
    } else {
      this.startBGM();
      if (this.currentRadioStationIndex !== 0) this.startRadioPlayback(this.radioStations[this.currentRadioStationIndex]);
    }
    this.applyVolumes();
    saveAudioSettings({ ...this.settings, muted: this.muted });
    return this.muted;
  }

  // Coin / UI pickup blip (two bright rising notes).
  playCoinPickup() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [[987.77, 0], [1318.51, 0.07]].forEach(([f, d]) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + d);
      gain.gain.setValueAtTime(0.0001, now + d);
      gain.gain.linearRampToValueAtTime(0.07, now + d + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + d + (d ? 0.22 : 0.08));
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + d);
      osc.stop(now + d + 0.24);
    });
  }

  // Cash register "ka-ching": drawer clack + two bell strikes.
  playCash() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const click = this.ctx.createBufferSource();
    click.buffer = this.whiteNoiseBuffer();
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2500;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.18, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    click.connect(hp);
    hp.connect(cg);
    cg.connect(this.out);
    click.start(now, Math.random());
    click.stop(now + 0.06);
    [[2093, 0.06], [2637, 0.13]].forEach(([f, d]) => {
      [1, 2.76].forEach((ratio, k) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * ratio, now + d);
        gain.gain.setValueAtTime(k ? 0.03 : 0.12, now + d);
        gain.gain.exponentialRampToValueAtTime(0.001, now + d + (k ? 0.15 : 0.5));
        osc.connect(gain);
        gain.connect(this.out);
        osc.start(now + d);
        osc.stop(now + d + 0.52);
      });
    });
  }

  // Soft body/cargo thud (boba cup hitting the rack, pedestrians bumping).
  playCrashThud() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.2);
    const n = this.ctx.createBufferSource();
    n.buffer = this.whiteNoiseBuffer();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.12, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.out);
    n.start(now, Math.random());
    n.stop(now + 0.12);
  }

  // Police whistle for pedestrian enforcement (嗶——！嗶！)
  playPoliceWhistle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach(delay => {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(2850, now + delay);
      osc2.frequency.setValueAtTime(3000, now + delay);

      gain.gain.setValueAtTime(0.28, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.16);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.out);

      osc1.start(now + delay);
      osc2.start(now + delay);
      osc1.stop(now + delay + 0.17);
      osc2.stop(now + delay + 0.17);
    });
  }

  // Modified exhaust backfire pop & bang (碰！啪！碰！)
  playBackfire() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const count = 2 + Math.floor(Math.random() * 2);

    for (let i = 0; i < count; i++) {
      const delay = i * (0.07 + Math.random() * 0.05);

      // Low frequency punch
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now + delay);
      osc.frequency.exponentialRampToValueAtTime(45, now + delay + 0.08);

      gain.gain.setValueAtTime(0.35, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.09);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.1);

      // Crackle noise burst
      const buffer = this.cachedNoise('n5', Math.floor(this.ctx.sampleRate * 0.06), (j, bufferSize) => (Math.random() * 2 - 1) * Math.exp(-j / (this.ctx.sampleRate * 0.015)));
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(1800 + Math.random() * 800, now + delay);
      nFilter.Q.setValueAtTime(3.5, now + delay);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.25, now + delay);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.07);

      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.out);
      noise.start(now + delay);
      noise.stop(now + delay + 0.08);
    }
  }

  // Police cruiser siren wail (喔～咿～喔～咿～)
  playPoliceSiren() {
    if (!this.initialized || this.muted || !this.ctx || this.sirenOsc) return;
    const now = this.ctx.currentTime;
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenGain = this.ctx.createGain();

    this.sirenOsc.type = 'sawtooth';
    this.sirenOsc.frequency.setValueAtTime(650, now);

    // LFO to modulate siren frequency
    this.sirenLFO = this.ctx.createOscillator();
    this.sirenLFOGain = this.ctx.createGain();
    this.sirenLFO.type = 'triangle';
    this.sirenLFO.frequency.setValueAtTime(0.85, now); // ~1.1s cycle
    this.sirenLFOGain.gain.setValueAtTime(350, now); // swing between 650-1000Hz

    // The LFO used to bypass its depth gain, so the siren barely moved (±1 Hz).
    this.sirenOsc.frequency.setValueAtTime(825, now);
    this.sirenLFO.connect(this.sirenLFOGain);
    this.sirenLFOGain.gain.setValueAtTime(175, now); // 650-1000 Hz wail
    this.sirenLFOGain.connect(this.sirenOsc.frequency);
    this.sirenFilter = this.ctx.createBiquadFilter();
    this.sirenFilter.type = 'lowpass';
    this.sirenFilter.frequency.setValueAtTime(6000, now);
    this.sirenOsc.connect(this.sirenFilter);
    this.sirenFilter.connect(this.sirenGain);
    this.sirenGain.gain.setValueAtTime(0.001, now);
    this.sirenGain.gain.linearRampToValueAtTime(0.18, now + 0.3);
    if (this.ctx.createStereoPanner) {
      this.sirenPan = this.ctx.createStereoPanner();
      this.sirenGain.connect(this.sirenPan);
      this.sirenPan.connect(this.out);
    } else {
      this.sirenGain.connect(this.out);
    }

    this.sirenLFO.start(now);
    this.sirenOsc.start(now);
  }

  stopPoliceSiren() {
    if (!this.sirenGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.sirenStopping = true;
    this.sirenGain.gain.cancelScheduledValues(now);
    this.sirenGain.gain.setValueAtTime(this.sirenGain.gain.value, now);
    this.sirenGain.gain.linearRampToValueAtTime(0.001, now + 0.3);
    setTimeout(() => {
      try {
        if (this.sirenOsc) { this.sirenOsc.stop(); this.sirenOsc.disconnect(); this.sirenOsc = null; }
        if (this.sirenLFO) { this.sirenLFO.stop(); this.sirenLFO.disconnect(); this.sirenLFO = null; }
        if (this.sirenGain) { this.sirenGain.disconnect(); this.sirenGain = null; }
        this.sirenPan?.disconnect(); this.sirenPan = null;
        this.sirenFilter = null;
        this.sirenStopping = false;
      } catch (e) {}
    }, 320);
  }

  // Food delivery app chime (叮咚！有新訂單！)
  // ---- Landmark lift and viewing deck ---------------------------------
  // The ride is frozen up there (world sounds are faded out), so these go straight to
  // the effects bus: lift motor on the way up, an arrival ding, then high-altitude wind.
  startDeck(riseSeconds = 3) {
    if (!this.initialized || this.muted || !this.ctx) return;
    this.stopDeck(true);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const rise = Math.max(0.5, riseSeconds);
    const top = now + rise;
    const out = ctx.createGain();
    out.gain.value = 1;
    out.connect(this.sfxBus || this.out);
    const nodes = [];

    // Lift motor: a low hum that climbs, with a faint cable whir.
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(52, now);
    hum.frequency.linearRampToValueAtTime(88, now + rise * 0.5);
    hum.frequency.linearRampToValueAtTime(60, top);
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 420;
    const humG = ctx.createGain();
    humG.gain.setValueAtTime(0.0001, now);
    humG.gain.linearRampToValueAtTime(0.07, now + 0.25);
    humG.gain.setValueAtTime(0.07, top - 0.3);
    humG.gain.linearRampToValueAtTime(0.0001, top);
    hum.connect(humLp); humLp.connect(humG); humG.connect(out);
    hum.start(now); hum.stop(top + 0.05);
    const whir = ctx.createOscillator();
    whir.type = 'triangle';
    whir.frequency.setValueAtTime(620, now);
    whir.frequency.linearRampToValueAtTime(1050, now + rise * 0.5);
    whir.frequency.linearRampToValueAtTime(700, top);
    const whirG = ctx.createGain();
    whirG.gain.setValueAtTime(0.0001, now);
    whirG.gain.linearRampToValueAtTime(0.012, now + 0.3);
    whirG.gain.linearRampToValueAtTime(0.0001, top);
    whir.connect(whirG); whirG.connect(out);
    whir.start(now); whir.stop(top + 0.05);
    nodes.push(hum, whir);

    // Arrival ding.
    [[987.77, 0], [783.99, 0.22]].forEach(([f, at]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, top + at);
      g.gain.linearRampToValueAtTime(0.12, top + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, top + at + 1.1);
      o.connect(g); g.connect(out);
      o.start(top + at); o.stop(top + at + 1.15);
      nodes.push(o);
    });

    // Wind at the top, gusting slowly, and the city as a far-off murmur below.
    const wind = ctx.createBufferSource();
    wind.buffer = this.whiteNoiseBuffer();
    wind.loop = true;
    const windBand = ctx.createBiquadFilter();
    windBand.type = 'bandpass';
    windBand.frequency.value = 480;
    windBand.Q.value = 0.9;
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.11;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 190;
    gust.connect(gustDepth); gustDepth.connect(windBand.frequency);
    const windG = ctx.createGain();
    windG.gain.setValueAtTime(0.0001, now);
    windG.gain.setValueAtTime(0.0001, top - 0.5);
    windG.gain.linearRampToValueAtTime(0.11, top + 1.2);
    wind.connect(windBand); windBand.connect(windG); windG.connect(out);
    const city = ctx.createBufferSource();
    city.buffer = this.whiteNoiseBuffer();
    city.loop = true;
    const cityLp = ctx.createBiquadFilter();
    cityLp.type = 'lowpass';
    cityLp.frequency.value = 170;
    const cityG = ctx.createGain();
    cityG.gain.setValueAtTime(0.0001, now);
    cityG.gain.setValueAtTime(0.0001, top - 0.5);
    cityG.gain.linearRampToValueAtTime(0.16, top + 1.5);
    city.connect(cityLp); cityLp.connect(cityG); cityG.connect(out);
    wind.start(now, Math.random()); city.start(now, Math.random()); gust.start(now);
    nodes.push(wind, city, gust);
    this.deckVoice = { out, nodes };
  }

  // Back down: the wind cuts off behind the closing doors.
  stopDeck(silent = false) {
    const v = this.deckVoice;
    if (!v || !this.ctx) return;
    this.deckVoice = null;
    const now = this.ctx.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setTargetAtTime(0, now, 0.12);
    v.nodes.forEach(n => { try { n.stop(now + 0.7); } catch (_) { /* already ended */ } });
    if (!silent) this.playTone(783.99, 0.35, 'sine', 0.1);
  }

  // A neighbourhood entered for the first time (all = the last one of the district).
  playDistrictFound(all = false) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const [freq, at] of districtChime(all)) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(0.09, now + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + 0.7);
      o.connect(g); g.connect(this.out);
      o.start(now + at); o.stop(now + at + 0.75);
    }
  }

  // Called while a rival order runs with both progress values (null when there is no race).
  // Sounds a cue when the lead changes hands, so the race bars need not be watched.
  updateRace(mine = null, rival = null) {
    const prev = this.raceLead ?? null;
    const lead = mine === null ? null : raceLeader(mine, rival, prev);
    this.raceLead = lead;
    if (!lead || !prev || lead === prev) return null;
    if (!this.initialized || this.muted || !this.ctx) return null;
    const now = this.ctx.currentTime;
    if (now - (this.raceCueAt ?? -Infinity) < RACE_CUE_GAP_SEC) return null;
    this.raceCueAt = now;
    this.raceCue(lead);
    return lead;
  }

  // Rising three notes when the rider takes the lead, falling when the rival does.
  raceCue(lead) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = lead === 'you' ? [523.25, 659.25, 783.99] : [466.16, 392.0, 311.13];
    notes.forEach((freq, i) => {
      const at = now + i * 0.085;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = lead === 'you' ? 'triangle' : 'sawtooth';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(lead === 'you' ? 0.09 : 0.05, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      o.connect(g); g.connect(this.out);
      o.start(at); o.stop(at + 0.18);
    });
  }

  // Whistle and voice for a fine that arrives as text only (name must not start with "play").
  soundFine(reason) {
    const cue = fineCue(reason);
    if (!cue) return false;
    if (cue.play) this[cue.play]?.();
    if (cue.say) this.speak(cue.say, { priority: 2 });
    return true;
  }

  // Called with the guidance line each HUD update (name must not start with "play").
  updateHeadsUp(guidance) {
    const kind = headsUpKind(guidance);
    const prev = this.headsUpPrev ?? null;
    this.headsUpPrev = kind;
    if (!this.initialized || this.muted || !this.ctx) return null;
    this.headsUpAt ||= {};
    const now = this.ctx.currentTime;
    if (!headsUpDue(kind, prev, this.headsUpAt[kind], now)) return null;
    this.headsUpAt[kind] = now;
    this.playHeadsUp(kind);
    return kind;
  }

  playHeadsUp(kind) {
    const cue = HEADS_UP_CUES[kind];
    if (!cue || !this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const [freq, at, dur] of cue) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'camera' ? 'square' : 'triangle';
      o.frequency.value = freq;
      const peak = kind === 'camera' ? 0.045 : 0.09;
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(peak, now + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + dur);
      o.connect(g); g.connect(this.sfxBus || this.out); // dry, like a dashboard beeper
      o.start(now + at); o.stop(now + at + dur + 0.02);
    }
  }

  // A refused action (e.g. getting off while still rolling): two low, short notes.
  playDeny() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const [freq, at] of [[220, 0], [174.61, 0.1]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(0.1, now + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + 0.09);
      o.connect(g); g.connect(this.sfxBus || this.out);
      o.start(now + at); o.stop(now + at + 0.11);
    }
  }

  // Inside the walk-in store: fridge compressor hum and air-conditioning hiss.
  // Goes to the effects bus because the world bus is faded out indoors.
  startShopRoom() { this.startRoom('store'); }
  stopShopRoom() { this.stopRoom(); }

  // Room tone for any place the player walks into (see ROOM_TONES for the kinds).
  // Call startRoom(kind) on entering and stopRoom() on leaving; footsteps switch to
  // the effects bus by themselves while a room is on.
  startRoom(kind = 'store') {
    const def = roomTone(kind);
    if (!this.initialized || this.muted || !this.ctx) return;
    if (this.shopRoomVoice) { if (this.shopRoomVoice.kind === def.kind) return; this.stopRoom(); }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.setTargetAtTime(1, now + 0.25, 0.3); // after the door sound
    out.connect(this.sfxBus || this.out);
    const nodes = [];
    for (const [freq, level] of def.hum) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = level;
      o.connect(g); g.connect(out);
      o.start(now);
      nodes.push(o);
    }
    const air = ctx.createBufferSource();
    air.buffer = this.whiteNoiseBuffer();
    air.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = def.air.lp;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = def.air.hp;
    const ag = ctx.createGain();
    ag.gain.value = def.air.level;
    air.connect(lp); lp.connect(hp); hp.connect(ag); ag.connect(out);
    air.start(now, Math.random());
    nodes.push(air);
    this.shopRoomVoice = { out, nodes, kind: def.kind, def, next: def.event ? def.event.every[0] : Infinity };
  }

  stopRoom() {
    const v = this.shopRoomVoice;
    if (!v) return;
    this.shopRoomVoice = null;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setTargetAtTime(0, now, 0.1);
    v.nodes.forEach(n => { try { n.stop(now + 0.6); } catch (_) { /* already ended */ } });
  }

  // The room's own small sounds (a bowl in the temple, cups in the tea house...),
  // stepped from tick. They go through the room voice, so they fade with it.
  updateRoom(dt) {
    const v = this.shopRoomVoice;
    const ev = v?.def?.event;
    if (!ev || !this.ctx) return false;
    v.next -= dt;
    if (v.next > 0) return false;
    v.next = ev.every[0] + Math.random() * (ev.every[1] - ev.every[0]);
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = ev.pick ? [ev.notes[Math.floor(Math.random() * ev.notes.length)]] : ev.notes;
    notes.forEach(([freq, at]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = ev.type || 'sine';
      o.frequency.value = freq * (1 + (Math.random() - 0.5) * (ev.detune || 0));
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(ev.level, now + at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, now + at + ev.decay);
      o.connect(g); g.connect(v.out);
      o.start(now + at); o.stop(now + at + ev.decay + 0.05);
    });
    return true;
  }

  // Generic stingers for new activities: 'start' (something begins nearby or a job is
  // taken), 'success', 'fail'. Dry, on the effects bus, so they also work indoors.
  playEventCue(kind = 'start') {
    const cue = EVENT_CUES[kind];
    if (!cue || !this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const [freq, at, dur] of cue.notes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = cue.type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(cue.level, now + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + dur);
      o.connect(g); g.connect(this.sfxBus || this.out);
      o.start(now + at); o.stop(now + at + dur + 0.03);
    }
  }

  // Police radio keying up: a click, a burst of static, a click. Dry, like a handset speaker.
  playRadioSquelch() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dest = this.sfxBus || this.out;
    const n = ctx.createBufferSource();
    n.buffer = this.whiteNoiseBuffer();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2100;
    band.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.01);
    g.gain.setValueAtTime(0.06, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
    n.connect(band); band.connect(g); g.connect(dest);
    n.start(now, Math.random()); n.stop(now + 0.26);
    [0, 0.2].forEach((at, k) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'square';
      o.frequency.value = k ? 950 : 1250;
      og.gain.setValueAtTime(0.05, now + at);
      og.gain.exponentialRampToValueAtTime(0.0005, now + at + 0.035);
      o.connect(og); og.connect(dest);
      o.start(now + at); o.stop(now + at + 0.04);
    });
  }

  // Finding a hidden Earth God shrine: a brass bell, then coins dropping in the offering box.
  playShrineFound() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const ping = (f, t, peak, dur, type = 'sine') => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
      o.connect(g); g.connect(this.out);
      o.start(t); o.stop(t + dur + 0.02);
    };
    [[1, 0.16, 2.2], [2.71, 0.07, 1.4], [5.2, 0.03, 0.8]].forEach(([r, p, d]) => ping(1175 * r, now, p, d));
    [0.5, 0.62, 0.71].forEach((at, k) => {
      const f = 3300 + k * 450 + Math.random() * 200;
      ping(f, now + at, 0.06, 0.09, 'triangle');
      ping(f * 1.52, now + at, 0.03, 0.06, 'triangle');
    });
  }

  // The train between two counties, heard from inside the carriage while the screen is
  // covered: door-closing beeps, the motor winding up, wheels over rail joints, then the
  // arrival chime as the view opens. `seconds` is the length of the cut-scene.
  playTrainRide(seconds = 3.15) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const total = Math.max(1.5, seconds);
    const end = now + total;
    const dest = this.sfxBus || this.out; // the street is faded out during the ride
    // Door-closing beeps.
    [0, 0.13, 0.26].forEach(at => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = 2050;
      g.gain.setValueAtTime(0.035, now + at);
      g.gain.setValueAtTime(0.035, now + at + 0.06);
      g.gain.linearRampToValueAtTime(0.0001, now + at + 0.075);
      o.connect(g); g.connect(dest);
      o.start(now + at); o.stop(now + at + 0.08);
    });
    // Traction motor: winds up, holds, winds down.
    const motor = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const mg = ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(70, now + 0.3);
    motor.frequency.exponentialRampToValueAtTime(240, now + total * 0.45);
    motor.frequency.setValueAtTime(240, now + total * 0.7);
    motor.frequency.exponentialRampToValueAtTime(90, end);
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    mg.gain.setValueAtTime(0.0001, now + 0.3);
    mg.gain.linearRampToValueAtTime(0.045, now + 0.7);
    mg.gain.setValueAtTime(0.045, end - 0.5);
    mg.gain.linearRampToValueAtTime(0.0001, end);
    motor.connect(lp); lp.connect(mg); mg.connect(dest);
    motor.start(now + 0.3); motor.stop(end + 0.05);
    // Carriage rumble.
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.whiteNoiseBuffer();
    rumble.loop = true;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 260;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, now + 0.3);
    rg.gain.linearRampToValueAtTime(0.22, now + total * 0.4);
    rg.gain.setValueAtTime(0.22, end - 0.7);
    rg.gain.linearRampToValueAtTime(0.0001, end);
    rumble.connect(rlp); rlp.connect(rg); rg.connect(dest);
    rumble.start(now + 0.3, Math.random()); rumble.stop(end + 0.05);
    // Rail joints: "ka-dunk ... ka-dunk", closer together at speed.
    for (const t of railJointTimes(total)) {
      [0, 0.085].forEach((gap, k) => {
        const at = now + t + gap;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(k ? 105 : 130, at);
        o.frequency.exponentialRampToValueAtTime(55, at + 0.05);
        g.gain.setValueAtTime(k ? 0.16 : 0.12, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
        o.connect(g); g.connect(dest);
        o.start(at); o.stop(at + 0.08);
      });
    }
    // Arrival chime as the view opens.
    [783.99, 1046.5].forEach((f, k) => {
      const at = end - 0.45 + k * 0.2;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.1, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, at + 0.9);
      o.connect(g); g.connect(dest);
      o.start(at); o.stop(at + 0.95);
    });
  }

  // Station concourse chime when the ticket board opens.
  playStationChime() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
      const t = now + k * 0.17;
      [1, 2].forEach(h => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * h;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(h === 1 ? 0.11 : 0.03, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0004, t + 0.9);
        o.connect(g); g.connect(this.out);
        o.start(t); o.stop(t + 0.95);
      });
    });
  }

  playAppNotification() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880.00].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.2, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.3);
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.32);
    });
  }

  // Railway level crossing warning bell (平交道叮咚警報聲)
  playLevelCrossingBell() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [784.0, 659.25].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.22, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.28);
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.3);
    });
  }

  // Taiwan Railway Express Train Air Horn (台鐵自強號柴電氣笛爆鳴 鳴～～～)
  playTrainHorn() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [311.13, 369.99, 466.16]; // Multi-tone heavy horn chord
    freqs.forEach(f => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 1.2); // Doppler drop

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 1.45);
    });
  }

  // Roadside banquet table crash & dishes clattering (流水席翻桌與碗盤碎裂聲)
  playDishesClatter() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Ceramic / melamine clatter clinks
    [1800, 2400, 3100, 1400, 2800].forEach((freq, idx) => {
      const delay = idx * 0.05 + Math.random() * 0.04;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq + Math.random() * 200, now + delay);
      gain.gain.setValueAtTime(0.2, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);
      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.14);
    });

    // Low crash thud
    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(120, now);
    thud.frequency.exponentialRampToValueAtTime(40, now + 0.3);
    tGain.gain.setValueAtTime(0.35, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    thud.connect(tGain);
    tGain.connect(this.out);
    thud.start(now);
    thud.stop(now + 0.36);
  }

  // 31. Cast Iron Manhole Cover Clank (人孔蓋鐵片金屬敲擊喀咚聲)
  playManholeClank() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Dual tire hit (front wheel then rear wheel a fraction later)
    [0, 0.055].forEach((offset, idx) => {
      const t = now + offset;
      // Metallic resonant ring
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 720 : 640, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.08);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(t);
      osc.stop(t + 0.1);

      // Low iron thud
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(110, t);
      thud.frequency.exponentialRampToValueAtTime(45, t + 0.07);

      thudGain.gain.setValueAtTime(0.22, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      thud.connect(thudGain);
      thudGain.connect(this.out);
      thud.start(t);
      thud.stop(t + 0.09);
    });
  }

  // 32. Suspension Shock Thud (避震器重壓觸底沉悶撞擊聲)
  playSuspensionThud() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.12);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // 33. Deceleration Strip / Crosswalk Rumble (減速標線與斑馬線高頻震動音)
  playRumbleStrip() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(88 + Math.random() * 20, now);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // 34. Tire Air Compressor Hiss (機車行打氣高壓氣流噴射聲)
  playAirHose() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const buffer = this.cachedNoise('n6', Math.floor(this.ctx.sampleRate * 0.45), (i, bufferSize) => (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.22)));
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2600, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
    noise.stop(now + 0.46);
  }

  // ==========================================
  // GTA TAIPEI VEHICLE RADIO SYSTEM
  // ==========================================

  playRadioTuningChirp() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    
    // Tuning dial click & static squeak
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  cycleRadioStation() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.playRadioTuningChirp();
    const nextIdx = (this.currentRadioStationIndex + 1) % this.radioStations.length;
    return this.setRadioStation(nextIdx);
  }

  setRadioStation(idx) {
    if (idx < 0 || idx >= this.radioStations.length) idx = 0;
    this.stopRadioStation();
    this.currentRadioStationIndex = idx;
    const station = this.radioStations[idx];

    if (idx !== 0 && !this.muted) {
      this.bgm?.stop();
      this.startRadioPlayback(station);
    } else if (idx === 0 && this.bgmPlaying && !this.muted) {
      this.bgm?.start();
    }
    return station;
  }

  stopRadioStation() {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioNoiseNode) {
      try {
        this.radioNoiseNode.stop();
        this.radioNoiseNode.disconnect();
      } catch (_) {}
      this.radioNoiseNode = null;
    }
    if (this.radioNoiseGain) {
      try { this.radioNoiseGain.disconnect(); } catch (_) {}
      this.radioNoiseGain = null;
    }
  }

  startRadioPlayback(station) {
    if (!this.ctx || this.muted) return;
    if (station.genre === 'TRAFFIC') {
      this.startPoliceTrafficRadio();
    } else if (station.genre === 'TECHNO') {
      this.startTechnoRadio();
    } else if (station.genre === 'LOFI') {
      this.startLofiRadio();
    }
  }

  startPoliceTrafficRadio() {
    // 1. Radio Carrier Static Hiss
    const buffer = this.cachedNoise('n7', Math.floor(this.ctx.sampleRate * 2.0), (i, bufferSize) => (Math.random() * 2 - 1) * 0.4);
    this.radioNoiseNode = this.ctx.createBufferSource();
    this.radioNoiseNode.buffer = buffer;
    this.radioNoiseNode.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
    filter.Q.setValueAtTime(2.2, this.ctx.currentTime);

    this.radioNoiseGain = this.ctx.createGain();
    this.radioNoiseGain.gain.setValueAtTime(0.007, this.ctx.currentTime);

    this.radioNoiseNode.connect(filter);
    filter.connect(this.radioNoiseGain);
    this.radioNoiseGain.connect(this.musicOut);
    this.radioNoiseNode.start();

    // 2. Initial radio alert beeps
    const playRadioBeep = () => {
      if (!this.ctx || this.currentRadioStationIndex !== 1) return;
      const now = this.ctx.currentTime;
      [880, 1174.66].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.12);
        g.gain.setValueAtTime(0.12, now + idx * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.1);
        osc.connect(g);
        g.connect(this.musicOut);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.12);
      });
      // Fire traffic announcement callback
      this.onTrafficBroadcast?.();
    };

    playRadioBeep();
    this.radioTimer = setInterval(playRadioBeep, 14000);
  }

  startTechnoRadio() {
    let step = 0;
    this.radioTimer = this.radioScheduler(TECHNO_STEP_SEC, (t) => {
      if (!this.ctx || this.currentRadioStationIndex !== 2) return;
      for (const ev of technoStep(step)) this.radioEvent(ev, t, TECHNO_STEP_SEC, 'techno');
      step++;
    });
  }

  startLofiRadio() {
    // Vinyl surface noise under the whole station.
    this.radioNoiseNode = this.ctx.createBufferSource();
    this.radioNoiseNode.buffer = this.whiteNoiseBuffer();
    this.radioNoiseNode.loop = true;
    const hiss = this.ctx.createBiquadFilter();
    hiss.type = 'bandpass';
    hiss.frequency.value = 3200;
    hiss.Q.value = 0.4;
    this.radioNoiseGain = this.ctx.createGain();
    this.radioNoiseGain.gain.value = 0.004;
    this.radioNoiseNode.connect(hiss);
    hiss.connect(this.radioNoiseGain);
    this.radioNoiseGain.connect(this.musicOut);
    this.radioNoiseNode.start();

    let step = 0;
    this.radioTimer = this.radioScheduler(LOFI_STEP_SEC, (t) => {
      if (!this.ctx || this.currentRadioStationIndex !== 3) return;
      for (const ev of lofiStep(step)) this.radioEvent(ev, t, LOFI_STEP_SEC, 'lofi');
      // Record crackle: a few random ticks.
      if (Math.random() < 0.35) this.radioEvent({ type: 'tick', delay: Math.random() }, t, LOFI_STEP_SEC, 'lofi');
      step++;
    });
  }

  // One pattern event from RadioStations.js, at audio time t.
  radioEvent(ev, t, stepSec, style = 'techno') {
    const ctx = this.ctx;
    const dest = this.musicOut;
    if (!ctx || !dest) return;
    const at = t + (ev.delay || 0) * stepSec;
    const lvl = ev.level ?? 1;
    const lofi = style === 'lofi';
    const tone = (type, f0, f1, peak, attack, decay, cutoff) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, at);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + decay * 0.6);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0005, at + attack + decay);
      if (cutoff) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = cutoff;
        lp.Q.value = lofi ? 0.7 : 4;
        o.connect(lp); lp.connect(g);
      } else o.connect(g);
      g.connect(dest);
      o.start(at); o.stop(at + attack + decay + 0.03);
    };
    const noise = (type, freq, q, peak, decay, sweepTo) => {
      const n = ctx.createBufferSource();
      n.buffer = this.whiteNoiseBuffer();
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, at);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, at + decay);
      f.Q.value = q;
      const g = ctx.createGain();
      if (sweepTo) {
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(peak, at + decay);
        g.gain.linearRampToValueAtTime(0.0001, at + decay + 0.03);
      } else {
        g.gain.setValueAtTime(peak, at);
        g.gain.exponentialRampToValueAtTime(0.0005, at + decay);
      }
      n.connect(f); f.connect(g); g.connect(dest);
      n.start(at, Math.random() * 0.4); n.stop(at + decay + 0.05);
    };
    const dur = (ev.dur || 1) * stepSec;
    switch (ev.type) {
      case 'kick': lofi ? tone('sine', 95, 34, 0.2 * lvl, 0.004, 0.17) : tone('sine', 140, 38, 0.28 * lvl, 0.003, 0.11); break;
      case 'hat': noise('highpass', lofi ? 6000 : 8500, 0.5, (lofi ? 0.02 : 0.035) * lvl, lofi ? 0.05 : 0.04); break;
      case 'clap': [0, 0.012, 0.026].forEach(d => { const n = { ...ev, type: 'clapHit', delay: (ev.delay || 0) + d / stepSec }; this.radioEvent(n, t, stepSec, style); }); break;
      case 'clapHit': noise('bandpass', 1500, 1.2, 0.09 * lvl, 0.09); break;
      case 'snare': noise('bandpass', lofi ? 1500 : 2200, 0.8, (lofi ? 0.09 : 0.1) * lvl, lofi ? 0.14 : 0.08); break;
      case 'crash': noise('highpass', 5000, 0.5, 0.06, 0.9); break;
      case 'riser': noise('bandpass', 500, 2.5, 0.07, Math.min(1.3, dur), 6000); break;
      case 'tick': noise('highpass', 4000, 0.5, 0.012 + Math.random() * 0.02, 0.006); break;
      case 'bass': lofi ? tone('triangle', ev.f, ev.f, 0.16 * lvl, 0.012, dur, 420) : tone('sawtooth', ev.f, ev.f, 0.09 * lvl, 0.004, Math.max(0.12, dur), 650); break;
      case 'lead': tone('square', ev.f, ev.f, 0.045 * lvl, 0.005, Math.max(0.12, dur), 2600); tone('sawtooth', ev.f * 1.006, ev.f * 1.006, 0.03 * lvl, 0.005, Math.max(0.12, dur), 2600); break;
      case 'keys': tone('triangle', ev.f, ev.f, 0.07 * lvl, 0.01, dur, 1500); tone('sine', ev.f * 2, ev.f * 2, 0.012 * lvl, 0.004, 0.25); break;
      case 'chord': ev.notes.forEach((f, i) => { const n = { type: 'chordNote', f, dur: ev.dur, delay: (ev.delay || 0) + (i * 0.02) / stepSec, level: i === 0 ? 1 : 0.85 }; this.radioEvent(n, t, stepSec, style); }); break;
      case 'chordNote': tone(lvl === 1 ? 'triangle' : 'sine', ev.f, ev.f, 0.055 * lvl, 0.012, dur, 950); break;
      default: break;
    }
  }

  // 35. Taiwanese Convenience Store Doorbell Chime (7-11 / 全家 叮咚～歡迎光臨)
  playConvenienceDoorbell() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [
      { freq: 659.25, time: 0 },
      { freq: 523.25, time: 0.16 },
      { freq: 392.00, time: 0.32 },
      { freq: 523.25, time: 0.48 }
    ];

    notes.forEach(n => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.time);

      gain.gain.setValueAtTime(0.22, now + n.time);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.time + 0.32);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + n.time);
      osc.stop(now + n.time + 0.34);
    });
  }

  // 36. Scooter Starter Motor Ignition & Engine Crank (發動機車電發發動聲 喀喀喀～轟！)
  playEngineIgnition() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    [0, 0.08, 0.16].forEach(delay => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now + delay);
      osc.frequency.exponentialRampToValueAtTime(45, now + delay + 0.06);

      gain.gain.setValueAtTime(0.25, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.07);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.075);
    });

    const revOsc = this.ctx.createOscillator();
    const revFilter = this.ctx.createBiquadFilter();
    const revGain = this.ctx.createGain();

    revOsc.type = 'sawtooth';
    revOsc.frequency.setValueAtTime(65, now + 0.24);
    revOsc.frequency.linearRampToValueAtTime(140, now + 0.45);
    revOsc.frequency.linearRampToValueAtTime(75, now + 0.85);

    revFilter.type = 'lowpass';
    revFilter.frequency.setValueAtTime(450, now + 0.24);

    revGain.gain.setValueAtTime(0.001, now + 0.24);
    revGain.gain.linearRampToValueAtTime(0.35, now + 0.42);
    revGain.gain.exponentialRampToValueAtTime(0.01, now + 0.9);

    revOsc.connect(revFilter);
    revFilter.connect(revGain);
    revGain.connect(this.out);

    revOsc.start(now + 0.24);
    revOsc.stop(now + 0.95);
  }

  // 37. Drink Slurp / Gulp Sound (大口吸珍奶/大冰奶聲 咕嚕～哈！)
  playDrinkSlurp() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.12, 0.24].forEach((delay, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320 + idx * 60, now + delay);
      osc.frequency.exponentialRampToValueAtTime(160, now + delay + 0.09);

      gain.gain.setValueAtTime(0.2, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.1);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.11);
    });
  }

  // 38. High-Speed Lane-Splitting Near-Miss Doppler Whoosh (高速鑽車縫風壓呼嘯音)
playNearMissWhoosh() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 0.42;
    // Air-pressure whoosh with a Doppler sweep and a quick pan across the rider.
    const noise = ctx.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, now);
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(380, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.32, now + dur * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter); filter.connect(gain);
    // Passing car engine tone, pitch drops as it goes by.
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, now);
    o.frequency.exponentialRampToValueAtTime(105, now + dur);
    const olp = ctx.createBiquadFilter();
    olp.type = 'lowpass';
    olp.frequency.value = 600;
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.08, now + dur * 0.45);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(olp); olp.connect(og);
    let dest = this.out;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      const side = Math.random() < 0.5 ? -1 : 1;
      pan.pan.setValueAtTime(side * 0.2, now);
      pan.pan.linearRampToValueAtTime(side * 0.85, now + dur);
      pan.connect(this.out);
      dest = pan;
    }
    gain.connect(dest); og.connect(dest);
    noise.start(now, Math.random()); noise.stop(now + dur + 0.02);
    o.start(now); o.stop(now + dur + 0.02);
  }

  // 39. Power-Slide Apex Exit Mini-Turbo Boost (壓車甩尾出彎彈射渦輪音)
  playDriftBoost() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    [260, 390, 520].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.65, now + idx * 0.04 + 0.22);

      gain.gain.setValueAtTime(0.16, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.24);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.25);
    });
  }

  // 40. Glancing Wall / Vehicle Scrape Sparks (側面擦撞金屬火花刮擦音)
playWallScrape() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 0.22 + Math.random() * 0.08;
    // Grinding: band-passed noise with a jittery metallic resonance.
    const noise = ctx.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(3200, now);
    band.frequency.linearRampToValueAtTime(1800, now + dur);
    band.Q.value = 2.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(band); band.connect(g); g.connect(this.out);
    noise.start(now, Math.random()); noise.stop(now + dur + 0.02);
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1450, now);
    for (let t = 0.03; t < dur; t += 0.03) osc.frequency.setValueAtTime(900 + Math.random() * 900, now + t);
    og.gain.setValueAtTime(0.05, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(og); og.connect(this.out);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  // 41. On-Foot Jump Hop (徒步跳躍音效)
  playJump() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // 50. Tamsui Lover's Bridge Coastal Sea Breeze & Harbor Bell (淡水情人橋浪濤海風與港灣鐘聲)
  playTamsuiSeaBreeze() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Ocean Breeze Swell (Pink/White noise wind)
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(450, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.65);
      filter.Q.setValueAtTime(1.8, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      src.start(now);
      src.stop(now + 0.7);
    }

    // Distant Coastal Bell Chime (港灣浮標清脆鐘聲)
    const bellOsc = this.ctx.createOscillator();
    const bellGain = this.ctx.createGain();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(880, now + 0.08);
    bellOsc.frequency.exponentialRampToValueAtTime(860, now + 0.45);

    bellGain.gain.setValueAtTime(0.15, now + 0.08);
    bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    bellOsc.connect(bellGain);
    bellGain.connect(this.out);
    bellOsc.start(now + 0.08);
    bellOsc.stop(now + 0.46);
  }

  // 51. Shilin Giant Fried Chicken Oil Fry Sizzle (士林豪大大香酥雞排油鍋滋滋噴香)
  playCrispyChickenSizzle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Rapid Hot Oil Sizzle Droplets
    for (let i = 0; i < 7; i++) {
      const dt = i * 0.045 + Math.random() * 0.02;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1600 + Math.random() * 800, now + dt);
      osc.frequency.linearRampToValueAtTime(750, now + dt + 0.04);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now + dt);
      filter.Q.setValueAtTime(4.0, now + dt);

      gain.gain.setValueAtTime(0.22, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.042);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.045);
    }
  }

  // 52. Maokong Mountain Tieguanyin Porcelain Tea Pour & Wind Chime (貓空鐵觀音瓷杯倒茶與山間風鈴)
  playMaokongTeaPour() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Mountain Bamboo Wind Chime (叮鈴清音)
    [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      gain.gain.setValueAtTime(0.14, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.35);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.36);
    });

    // Warm Tea Liquid Pour Tone
    const pourOsc = this.ctx.createOscillator();
    const pourGain = this.ctx.createGain();
    pourOsc.type = 'triangle';
    pourOsc.frequency.setValueAtTime(480, now + 0.12);
    pourOsc.frequency.linearRampToValueAtTime(620, now + 0.38);

    pourGain.gain.setValueAtTime(0.16, now + 0.12);
    pourGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    pourOsc.connect(pourGain);
    pourGain.connect(this.out);
    pourOsc.start(now + 0.12);
    pourOsc.stop(now + 0.42);
  }

  // 53. Sanchong Vintage Flea Market Bicycle Brass Bell (重新橋跳蚤市場古董雙音銅鈴 叮鈴～叮鈴～)
  playFleaMarketBicycleBell() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Dual-Ring Brass Bell (叮鈴～叮鈴～)
    [0, 0.14].forEach((dt, ringIdx) => {
      [2093.0, 2637.0].forEach(freq => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq + (ringIdx === 1 ? 50 : 0), now + dt);

        gain.gain.setValueAtTime(0.24, now + dt);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.18);

        osc.connect(gain);
        gain.connect(this.out);
        osc.start(now + dt);
        osc.stop(now + dt + 0.2);
      });
    });
  }

  // 54. Taipei Music Center Live Electric Guitar Power Chord (北流搖滾電吉他狂飆破音和弦)
  playTmcGuitarRiff() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Rock Power Chord Triad (D3 - A3 - D4)
    [146.83, 220.0, 293.66].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.55);

      // Overdriven distortion feel with resonant lowpass
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400 + idx * 300, now);
      filter.Q.setValueAtTime(4.5, now);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      osc.start(now);
      osc.stop(now + 0.62);
    });
  }

  // 55. Taipei Zoo Formosan Black Bear Triumphant Fanfare (動物園台灣黑熊凱旋銅管小號)
  playZooBearFanfare() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Cheerful Brass Fanfare (G4 - C5 - E5)
    [392.0, 523.25, 659.25].forEach((freq, idx) => {
      const dt = idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + dt);

      gain.gain.setValueAtTime(0.22, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.32);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.35);
    });
  }

  // 56. Erchong Floodway Rainbow Stunt Jump Airtime Whoosh (二重疏洪道彩虹跳台極限騰空破風聲)
  playRainbowJumpWhoosh() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Upward Sweeping Wind Whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1800, now + 0.45);
      filter.Q.setValueAtTime(3.2, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      src.start(now);
      src.stop(now + 0.58);
    }

    // Ascending Harmonic Glissando
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1050, now + 0.4);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  // 57. Nangang Software Park Cyber AI Radar Ping (南港軟體園區晶圓AI數據掃描音)
  playCyberScanPing() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Dual Cyber Blips
    [1760.0, 2637.0].forEach((freq, idx) => {
      const dt = idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + dt);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.4, now + dt + 0.12);

      gain.gain.setValueAtTime(0.2, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.15);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.16);
    });
  }

  // 58. Taiwanese Tour Bus Heavy Air Brake Release (遊覽車氣壓煞車排氣嘶～嗤！)
  playTourBusAirBrake() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // High Pressure Air Hiss
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(350, now + 0.35);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      src.start(now);
      src.stop(now + 0.4);
    }

    // Heavy Valve Plop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.18);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  // 59. Fa-Cai Food Truck Lo-Fi Megaphone Melodic Broadcast (行動發財車大聲公廣播 土窯雞～)
  playFaCaiMegaphone() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Tinny Melodic Horn Sequence (E5 - C5 - D5 - A4)
    [659.25, 523.25, 587.33, 440.0].forEach((freq, idx) => {
      const dt = idx * 0.11;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + dt);

      // Lo-fi megaphone bandpass filter
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now + dt);
      filter.Q.setValueAtTime(3.8, now + dt);

      gain.gain.setValueAtTime(0.18, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.24);
    });
  }

  // 60. Guan Jiang Shou Ceremonial Brass Cymbals & Deep Bronze Gong (官將首九龍銅鈸巨響與伏魔銅鑼)
  playGeneralsGongCrash() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Sharp Metallic Cymbal Crash
    const cymbalOsc = this.ctx.createOscillator();
    const cymbalFilter = this.ctx.createBiquadFilter();
    const cymbalGain = this.ctx.createGain();

    cymbalOsc.type = 'sawtooth';
    cymbalOsc.frequency.setValueAtTime(2400, now);
    cymbalOsc.frequency.exponentialRampToValueAtTime(650, now + 0.45);

    cymbalFilter.type = 'bandpass';
    cymbalFilter.frequency.setValueAtTime(1800, now);
    cymbalFilter.Q.setValueAtTime(5.0, now);

    cymbalGain.gain.setValueAtTime(0.32, now);
    cymbalGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    cymbalOsc.connect(cymbalFilter);
    cymbalFilter.connect(cymbalGain);
    cymbalGain.connect(this.out);
    cymbalOsc.start(now);
    cymbalOsc.stop(now + 0.52);

    // Deep Resonant Bronze Gong
    const gongOsc = this.ctx.createOscillator();
    const gongGain = this.ctx.createGain();
    gongOsc.type = 'sine';
    gongOsc.frequency.setValueAtTime(110, now);
    gongOsc.frequency.exponentialRampToValueAtTime(95, now + 1.5);

    gongGain.gain.setValueAtTime(0.28, now);
    gongGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

    gongOsc.connect(gongGain);
    gongGain.connect(this.out);
    gongOsc.start(now);
    gongOsc.stop(now + 1.65);
  }

  // 61. Taiwan High-Speed Rail 700T Supersonic Doppler Flyby & Track Rumble (台灣高鐵700T列車多普勒音速呼嘯)
  playThsrDopplerRumble() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // High Speed Doppler Tone (Approaching 540 Hz -> Receding 180 Hz)
    const dopOsc = this.ctx.createOscillator();
    const dopFilter = this.ctx.createBiquadFilter();
    const dopGain = this.ctx.createGain();

    dopOsc.type = 'sawtooth';
    dopOsc.frequency.setValueAtTime(540, now);
    dopOsc.frequency.exponentialRampToValueAtTime(180, now + 0.65);

    dopFilter.type = 'lowpass';
    dopFilter.frequency.setValueAtTime(1800, now);
    dopFilter.frequency.exponentialRampToValueAtTime(450, now + 0.7);

    dopGain.gain.setValueAtTime(0.3, now);
    dopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    dopOsc.connect(dopFilter);
    dopFilter.connect(dopGain);
    dopGain.connect(this.out);
    dopOsc.start(now);
    dopOsc.stop(now + 0.75);

    // Deep Sub-Bass Track Rumble
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(55, now);
    subOsc.frequency.linearRampToValueAtTime(40, now + 0.8);

    subGain.gain.setValueAtTime(0.35, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    subOsc.connect(subGain);
    subGain.connect(this.out);
    subOsc.start(now);
    subOsc.stop(now + 0.88);
  }

  // 62. YouBike 2.0 Smart Card Beep & Dual Ping Bell (YouBike 2.0 感應逼逼與清脆車鈴)
  playYoubikeBell() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Smart Card Tap Beep (逼～)
    const cardOsc = this.ctx.createOscillator();
    const cardGain = this.ctx.createGain();
    cardOsc.type = 'sine';
    cardOsc.frequency.setValueAtTime(1760, now);

    cardGain.gain.setValueAtTime(0.18, now);
    cardGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    cardOsc.connect(cardGain);
    cardGain.connect(this.out);
    cardOsc.start(now);
    cardOsc.stop(now + 0.09);

    // Dual-Chime Brass Bell (叮鈴～)
    [0.1, 0.22].forEach((dt, idx) => {
      const bellOsc = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(idx === 0 ? 2489.0 : 2793.8, now + dt);

      bellGain.gain.setValueAtTime(0.22, now + dt);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.15);

      bellOsc.connect(bellGain);
      bellGain.connect(this.out);
      bellOsc.start(now + dt);
      bellOsc.stop(now + dt + 0.16);
    });
  }

  // 63. 24hr Claw Machine Arcade 8-Bit Chiptune Jackpot (夾娃娃機保夾大滿貫電子音效)
  playClawJackpot() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 8-Bit Chiptune Arpeggio (C5 - E5 - G5 - C6)
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const dt = idx * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + dt);

      gain.gain.setValueAtTime(0.16, now + dt);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.12);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.14);
    });
  }

  // 64. Freeway / Expressway eTag RFID Toll Chime (eTag 快速通關電子逼逼聲)
  playEtagBeep() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Dual-tone high-tech RFID confirmation ping (C7 -> D7)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2093.0, now);
    osc.frequency.setValueAtTime(2349.3, now + 0.04);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.setValueAtTime(0.26, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // 65. Traditional Southern Lion Dance War Drum & Brass Gong (祥獅獻瑞大堂鼓與銅鑼)
  playLionDanceDrums() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Deep Ceremonial Drum Punch (大堂鼓重擊)
    const drumOsc = this.ctx.createOscillator();
    const drumGain = this.ctx.createGain();
    drumOsc.type = 'triangle';
    drumOsc.frequency.setValueAtTime(95, now);
    drumOsc.frequency.exponentialRampToValueAtTime(42, now + 0.18);

    drumGain.gain.setValueAtTime(0.42, now);
    drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    drumOsc.connect(drumGain);
    drumGain.connect(this.out);
    drumOsc.start(now);
    drumOsc.stop(now + 0.24);

    // 2. Snappy Wooden Rim Strike (鼓框脆擊)
    const rimOsc = this.ctx.createOscillator();
    const rimGain = this.ctx.createGain();
    rimOsc.type = 'square';
    rimOsc.frequency.setValueAtTime(280, now + 0.02);

    rimGain.gain.setValueAtTime(0.2, now + 0.02);
    rimGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    rimOsc.connect(rimGain);
    rimGain.connect(this.out);
    rimOsc.start(now + 0.02);
    rimOsc.stop(now + 0.09);

    // 3. Resonant Temple Copper Gong Crash (大銅鑼長鳴)
    [853.0, 1280.0].forEach((freq, idx) => {
      const gongOsc = this.ctx.createOscillator();
      const gongGain = this.ctx.createGain();

      gongOsc.type = 'sine';
      gongOsc.frequency.setValueAtTime(freq, now + 0.06);

      gongGain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.14, now + 0.06);
      gongGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      gongOsc.connect(gongGain);
      gongGain.connect(this.out);
      gongOsc.start(now + 0.06);
      gongOsc.stop(now + 0.58);
    });
  }

  // 66. Night Market Ring Toss Glass Bottle Clink & Victory Chime (夜市套圈圈玻璃瓶撞擊與勝利號角)
  playRingTossClink() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Glass bottle rim clink (清脆玻璃撞擊)
    [1480.0, 2960.0].forEach((freq, idx) => {
      const glassOsc = this.ctx.createOscillator();
      const glassGain = this.ctx.createGain();

      glassOsc.type = 'sine';
      glassOsc.frequency.setValueAtTime(freq, now);

      glassGain.gain.setValueAtTime(idx === 0 ? 0.28 : 0.18, now);
      glassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      glassOsc.connect(glassGain);
      glassGain.connect(this.out);
      glassOsc.start(now);
      glassOsc.stop(now + 0.16);
    });

    // 2-Note Carnival Fanfare (G5 -> C6)
    [783.99, 1046.5].forEach((freq, idx) => {
      const dt = 0.09 + idx * 0.1;
      const fanOsc = this.ctx.createOscillator();
      const fanGain = this.ctx.createGain();

      fanOsc.type = 'triangle';
      fanOsc.frequency.setValueAtTime(freq, now + dt);

      fanGain.gain.setValueAtTime(0.18, now + dt);
      fanGain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.16);

      fanOsc.connect(fanGain);
      fanGain.connect(this.out);
      fanOsc.start(now + dt);
      fanOsc.stop(now + dt + 0.18);
    });
  }

  // 67. Nostalgic Ba-Pu Rubber Squeeze Horn (古早味叭噗手捏橡膠喇叭・雙響叭噗～叭噗～)
  playBapuHorn() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Dual-Pulse Rubber Bulb Squeeze ("叭～噗～ 叭～噗～")
    [0.0, 0.18].forEach((dt, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      // Squeeze compression chirp (upward attack then downward release)
      osc.frequency.setValueAtTime(520, now + dt);
      osc.frequency.exponentialRampToValueAtTime(820, now + dt + 0.05);
      osc.frequency.exponentialRampToValueAtTime(580, now + dt + 0.12);

      gain.gain.setValueAtTime(0.01, now + dt);
      gain.gain.linearRampToValueAtTime(0.24, now + dt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.14);

      // Lowpass filter to soften sawtooth bite into realistic brass reed tone
      const filter = this.ctx.createBiquadFilter ? this.ctx.createBiquadFilter() : null;
      if (filter) {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, now + dt);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.out);
      osc.start(now + dt);
      osc.stop(now + dt + 0.15);
    });
  }

  // 68. Heavy Concrete Mixer Truck Diesel Rumble & Drum Tumbler (水泥預拌車重柴油轟鳴與滾筒攪拌)
  playCementMixerRumble() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Heavy Low-Frequency Diesel Piston Chug (58 Hz - 64 Hz)
    const dieselOsc = this.ctx.createOscillator();
    const dieselGain = this.ctx.createGain();
    dieselOsc.type = 'triangle';
    dieselOsc.frequency.setValueAtTime(58, now);
    dieselOsc.frequency.linearRampToValueAtTime(66, now + 0.3);
    dieselOsc.frequency.linearRampToValueAtTime(54, now + 0.6);

    dieselGain.gain.setValueAtTime(0.35, now);
    dieselGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    dieselOsc.connect(dieselGain);
    dieselGain.connect(this.out);
    dieselOsc.start(now);
    dieselOsc.stop(now + 0.72);

    // Tumbling Gravel & Sand Aggregate Noise Burst
    if (this.ctx.createBuffer && this.ctx.createBufferSource) {
      try {
        const buf = this.cachedNoise('n8', Math.floor(this.ctx.sampleRate * 0.45), (i, bufLen) => (Math.random() * 2 - 1) * 0.25);

        const noise = this.ctx.createBufferSource();
        noise.buffer = buf;
        const bFilter = this.ctx.createBiquadFilter();
        bFilter.type = 'bandpass';
        bFilter.frequency.setValueAtTime(480, now);
        bFilter.Q.setValueAtTime(2.2, now);

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.2, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        noise.connect(bFilter);
        bFilter.connect(nGain);
        nGain.connect(this.out);
        noise.start(now);
        noise.stop(now + 0.46);
      } catch (e) {}
    }
  }

  // 69. Wheel Cake Hot Griddle Batter Sizzle & Bell Ding (萬丹紅豆餅銅盤滋滋作響與出爐鈴聲)
  playWheelCakeSizzle() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Hot Brass Griddle Sizzle (3200 Hz Bandpass Noise)
    if (this.ctx.createBuffer && this.ctx.createBufferSource) {
      try {
        const buf = this.cachedNoise('n9', Math.floor(this.ctx.sampleRate * 0.28), (i, bufLen) => (Math.random() * 2 - 1) * 0.22);

        const noise = this.ctx.createBufferSource();
        noise.buffer = buf;
        const sFilter = this.ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(3200, now);
        sFilter.Q.setValueAtTime(1.8, now);

        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.22, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        noise.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(this.out);
        noise.start(now);
        noise.stop(now + 0.29);
      } catch (e) {}
    }

    // 2. Oven Ready High Ding (3136 Hz - G7)
    const dingOsc = this.ctx.createOscillator();
    const dingGain = this.ctx.createGain();
    dingOsc.type = 'sine';
    dingOsc.frequency.setValueAtTime(3136, now + 0.08);

    dingGain.gain.setValueAtTime(0.22, now + 0.08);
    dingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    dingOsc.connect(dingGain);
    dingGain.connect(this.out);
    dingOsc.start(now + 0.08);
    dingOsc.stop(now + 0.26);
  }
}

