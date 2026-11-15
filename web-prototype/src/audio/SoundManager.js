// SoundManager.js - Procedural Web Audio API sound engine & voice generator
export class SoundManager {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.muted = false;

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
  }

  get out() {
    return this.masterOut || (this.ctx ? this.ctx.destination : null);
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
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.masterOut = this.ctx.createGain();
      this.masterOut.gain.value = 1.0;
      this.masterOut.connect(this.ctx.destination);
      if (this.ctx.createMediaStreamDestination) {
        this.streamDest = this.ctx.createMediaStreamDestination();
        this.masterOut.connect(this.streamDest);
      }
      this.initEngineAudio();
      this.initialized = true;
    } catch (e) {
      console.warn("Web Audio not supported or blocked", e);
    }
  }

  getAudioStream() {
    if (!this.initialized) this.init();
    if (!this.streamDest && this.ctx && this.ctx.createMediaStreamDestination) {
      this.streamDest = this.ctx.createMediaStreamDestination();
      if (this.masterOut) this.masterOut.connect(this.streamDest);
    }
    return this.streamDest ? this.streamDest.stream : null;
  }

  initEngineAudio() {
    if (!this.ctx) return;
    // 2-Stroke Scooter Engine Synthesizer
    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.setValueAtTime(45, this.ctx.currentTime);

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.setValueAtTime(90, this.ctx.currentTime);

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(400, this.ctx.currentTime);

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.001, this.ctx.currentTime);

    // Subtle exhaust noise
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = noiseBuffer;
    this.noiseNode.loop = true;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(800, this.ctx.currentTime);
    noiseFilter.Q.setValueAtTime(3, this.ctx.currentTime);

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.setValueAtTime(0.0005, this.ctx.currentTime);

    this.noiseNode.connect(noiseFilter);
    noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.out);

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.out);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.noiseNode.start();
  }

  updateEngine(speedKmH, throttle, isSliding = false, isBoosted = false, vehicleType = 'cygnus') {
    if (!this.initialized || this.muted || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const normSpeed = Math.min(speedKmH / 90, 1.35);

    const slideRev = isSliding ? 32 : 0;
    const boostRev = isBoosted ? 45 : 0;
    let baseFreq = 42;

    if (vehicleType === 'wolf125') {
      // 4-Stroke 5-Speed Manual Clutch Motorcycle Simulation (野狼 125 五檔循環檔聲浪)
      // Gear thresholds: 0-20, 20-40, 40-62, 62-82, 82+
      const gearRanges = [[0, 20], [20, 40], [40, 62], [62, 82], [82, 110]];
      let gear = 0;
      for (let g = 0; g < gearRanges.length; g++) {
        if (speedKmH <= gearRanges[g][1] || g === gearRanges.length - 1) {
          gear = g;
          break;
        }
      }
      const [gMin, gMax] = gearRanges[gear];
      const gearRatio = Math.max(0, Math.min(1, (speedKmH - gMin) / (gMax - gMin)));
      const rpmPitch = 36 + gearRatio * 48 + (throttle ? 28 : 0);
      baseFreq = rpmPitch + slideRev * 0.8 + boostRev;
    } else if (vehicleType === 'breeze50') {
      // 2-Stroke Moped High-Pitched Buzz (經典買菜小五十 / 二行程高轉嗡鳴)
      const cvtBite = (throttle && speedKmH > 1 && speedKmH < 32) ? 35 * Math.sin((speedKmH / 32) * Math.PI) : 0;
      baseFreq = 65 + normSpeed * 155 + (throttle ? 48 : 0) + cvtBite + slideRev + boostRev;
    } else if (vehicleType === 'gas_tank') {
      // Heavy Industrial 4-Stroke Commercial Low-End Chug (阿公瓦斯車重裝低鳴)
      baseFreq = 34 + normSpeed * 105 + (throttle ? 32 : 0) + slideRev * 0.7 + boostRev;
    } else {
      // Standard CVT Scooters (Cygnus / Haomai / Many / Vespa)
      const cvtBite = (throttle && speedKmH > 1 && speedKmH < 38) ? 26 * Math.sin((speedKmH / 38) * Math.PI) : 0;
      baseFreq = 42 + normSpeed * 128 + (throttle ? 38 : 0) + cvtBite + slideRev + boostRev;
    }

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * (isBoosted ? 2.15 : 2.02), now, 0.06);

    const filterFreq = 320 + normSpeed * 1950 + (throttle ? 580 : 0) + (isBoosted ? 800 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.06);

    const gain = Math.min(0.08 + normSpeed * 0.12 + (throttle ? 0.055 : 0) + (isBoosted ? 0.04 : 0), 0.27);
    this.engineGain.gain.setTargetAtTime(gain, now, 0.045);
    this.noiseGain.gain.setTargetAtTime(0.01 + normSpeed * 0.035 + (isBoosted ? 0.015 : 0), now, 0.045);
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
    const now = this.ctx.currentTime;

    // Classic Taiwanese Scooter dual-tone beep "叭叭！"
    [440, 520].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

      // Second beep
      gain.gain.setValueAtTime(0.25, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.connect(gain);
      gain.connect(this.out);

      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  playBrakeSqueal() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2600 + Math.random() * 400, now);
    osc.frequency.linearRampToValueAtTime(2100, now + 0.25);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.26);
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

  playCrash() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // Metal crunch + explosion
    const bufferSize = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.15));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 0.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
    noise.stop(now + 0.6);

    // Also play funny groan or metal bounce
    this.playTone(85, 0.3, 'square', 0.2);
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
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
    }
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

  playThunderRumble() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [42, 54].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      osc.frequency.exponentialRampToValueAtTime(28, now + 1.4);

      gain.gain.setValueAtTime(0.25, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      osc.connect(gain);
      gain.connect(this.out);
      osc.start(now + idx * 0.05);
      osc.stop(now + 1.52);
    });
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

  playDrinkSlurp() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.linearRampToValueAtTime(780, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.38);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, now);
    filter.Q.setValueAtTime(4.0, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.42);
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

  speak(text) {
    if (!('speechSynthesis' in window) || this.muted) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      utter.rate = 1.35;
      utter.pitch = 1.15;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      console.warn("Speech synthesis error", e);
    }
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
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.8;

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
    const bufferSize = this.ctx.sampleRate * 0.3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5;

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
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(this.out);
        osc.start(now);
        osc.stop(now + 0.36);
      }, idx * 100);
    });
  }

  playGameOverSound() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const notes = [293.66, 277.18, 261.63, 220.00]; // D4, C#4, C4, A3 (melancholy descending)
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain);
        gain.connect(this.out);
        osc.start(now);
        osc.stop(now + 0.39);
      }, idx * 140);
    });
  }

  startBGM() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.bgmPlaying || this.muted || !this.initialized) return;
    this.bgmPlaying = true;

    // Retro Taiwanese 80s City-Pop / Arcade Funky Bass loop
    const chords = [
      [261.63, 329.63, 392.00], // C
      [220.00, 261.63, 329.63], // Am
      [174.61, 220.00, 261.63], // F
      [196.00, 246.94, 293.66], // G
    ];

    const bassNotes = [130.81, 110.00, 87.31, 98.00];
    let step = 0;

    const playBeat = () => {
      if (!this.bgmPlaying || this.muted) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(step / 4) % chords.length;
      const beatInChord = step % 4;

      // Bass note on each beat
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(bassNotes[chordIdx] * (beatInChord === 2 ? 1.5 : 1), now);
      bassGain.gain.setValueAtTime(0.09, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      bassOsc.connect(bassGain);
      bassGain.connect(this.out);
      bassOsc.start(now);
      bassOsc.stop(now + 0.26);

      // Hi-hat noise on every 8th
      if (step % 2 === 1) {
        const hhOsc = this.ctx.createOscillator();
        const hhGain = this.ctx.createGain();
        hhOsc.type = 'square';
        hhOsc.frequency.setValueAtTime(8000, now);
        hhGain.gain.setValueAtTime(0.02, now);
        hhGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        hhOsc.connect(hhGain);
        hhGain.connect(this.out);
        hhOsc.start(now);
        hhOsc.stop(now + 0.06);
      }

      step++;
      this.bgmTimer = setTimeout(playBeat, 260); // ~115 BPM
    };

    playBeat();
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.engineGain) this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.stopBGM();
    } else {
      this.startBGM();
    }
    return this.muted;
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
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < bufferSize; j++) {
        data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (this.ctx.sampleRate * 0.015));
      }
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

    this.sirenLFO.connect(this.sirenOsc.frequency);
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.gain.setValueAtTime(0.001, now);
    this.sirenGain.gain.linearRampToValueAtTime(0.18, now + 0.3);
    this.sirenGain.connect(this.out);

    this.sirenLFO.start(now);
    this.sirenOsc.start(now);
  }

  stopPoliceSiren() {
    if (!this.sirenGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.sirenGain.gain.linearRampToValueAtTime(0.001, now + 0.3);
    setTimeout(() => {
      try {
        if (this.sirenOsc) { this.sirenOsc.stop(); this.sirenOsc.disconnect(); this.sirenOsc = null; }
        if (this.sirenLFO) { this.sirenLFO.stop(); this.sirenLFO.disconnect(); this.sirenLFO = null; }
        if (this.sirenGain) { this.sirenGain.disconnect(); this.sirenGain = null; }
      } catch (e) {}
    }, 320);
  }

  // Food delivery app chime (叮咚！有新訂單！)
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
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.22));
    }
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
      this.startRadioPlayback(station);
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
    const bufferSize = Math.floor(this.ctx.sampleRate * 2.0);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }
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
    this.radioNoiseGain.connect(this.out);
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
        g.connect(this.out);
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
    // 128 BPM Tai-Ke Techno Synth Rhythm (~234ms per step)
    const bassNotes = [58.27, 58.27, 69.30, 77.78, 58.27, 58.27, 87.31, 77.78]; // Bb0, Bb0, Db1, Eb1...
    let step = 0;

    const playTechnoStep = () => {
      if (!this.ctx || this.currentRadioStationIndex !== 2) return;
      const now = this.ctx.currentTime;

      // Punchy Bass Kick on steps 0, 2, 4, 6
      if (step % 2 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(140, now);
        kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
        kickGain.gain.setValueAtTime(0.28, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        kickOsc.connect(kickGain);
        kickGain.connect(this.out);
        kickOsc.start(now);
        kickOsc.stop(now + 0.11);
      } else {
        // Offbeat Hi-hat
        const hhOsc = this.ctx.createOscillator();
        const hhGain = this.ctx.createGain();
        hhOsc.type = 'square';
        hhOsc.frequency.setValueAtTime(9500, now);
        hhGain.gain.setValueAtTime(0.03, now);
        hhGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        hhOsc.connect(hhGain);
        hhGain.connect(this.out);
        hhOsc.start(now);
        hhOsc.stop(now + 0.06);
      }

      // Synth Bassline on every 8th note
      const noteFreq = bassNotes[step % bassNotes.length] * 2.0;
      const bOsc = this.ctx.createOscillator();
      const bFilter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();

      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(noteFreq, now);

      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(650, now);
      bFilter.Q.setValueAtTime(5.0, now);

      bGain.gain.setValueAtTime(0.09, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.out);
      bOsc.start(now);
      bOsc.stop(now + 0.21);

      step++;
    };

    playTechnoStep();
    this.radioTimer = setInterval(playTechnoStep, 234);
  }

  startLofiRadio() {
    // 82 BPM Taipei Midnight Lo-Fi Jazz Chords (~365ms per beat)
    const chords = [
      [146.83, 220.00, 261.63, 329.63], // Dm9
      [196.00, 246.94, 329.63, 392.00], // G13
      [130.81, 196.00, 246.94, 293.66], // Cmaj9
      [110.00, 174.61, 220.00, 277.18]  // A7(b13)
    ];
    let chordIdx = 0;

    const playLofiChord = () => {
      if (!this.ctx || this.currentRadioStationIndex !== 3) return;
      const now = this.ctx.currentTime;
      const notes = chords[chordIdx % chords.length];

      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.02);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, now);

        gain.gain.setValueAtTime(0.06, now + i * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.out);
        osc.start(now + i * 0.02);
        osc.stop(now + 1.4);
      });

      // Soft lofi kick on beat
      const kick = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(95, now);
      kick.frequency.exponentialRampToValueAtTime(32, now + 0.15);
      kGain.gain.setValueAtTime(0.18, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      kick.connect(kGain);
      kGain.connect(this.out);
      kick.start(now);
      kick.stop(now + 0.17);

      chordIdx++;
    };

    playLofiChord();
    this.radioTimer = setInterval(playLofiChord, 1460); // 4 beats per chord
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
    const now = this.ctx.currentTime;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.5, now);
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.26);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.27);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    noise.start(now);
    noise.stop(now + 0.28);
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
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.16);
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
        const bufLen = Math.floor(this.ctx.sampleRate * 0.45);
        const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1) * 0.25;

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
        const bufLen = Math.floor(this.ctx.sampleRate * 0.28);
        const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1) * 0.22;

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

