// Ambience.js - procedural street ambience: city bed, rain, wind, night insects,
// distant horns and scooters, plus a voice for the nearest passing vehicle.
// Everything is synthesised from noise and oscillators, so no audio assets are needed.

// Weather presets keyed by TimeWeatherSystem mode id.
export const WEATHER_AMBIENCE = {
  DUSK: { rain: 0, storm: 0, insects: 0.25, city: 1.0, events: 1.0 },
  MIDNIGHT: { rain: 0, storm: 0, insects: 1.0, city: 0.65, events: 0.6 },
  RAIN_NIGHT: { rain: 0.6, storm: 0, insects: 0, city: 0.8, events: 0.7 },
  STORM: { rain: 0.9, storm: 0.45, insects: 0, city: 0.7, events: 0.45 },
  TYPHOON: { rain: 1.0, storm: 1.0, insects: 0, city: 0.55, events: 0.3 }
};

export function weatherAmbience(modeId) {
  return WEATHER_AMBIENCE[modeId] || WEATHER_AMBIENCE.DUSK;
}

// What the hour of the day (0-24) adds to clear-weather ambience: dawn chorus, midday
// cicadas, night insects, and how busy the city sounds. All values are 0..1.
const ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
export function dayAmbience(hour) {
  if (!Number.isFinite(hour)) return null;
  const h = ((hour % 24) + 24) % 24;
  // Birds: loud around sunrise, a thin presence through the day, a small evening roost, silent at night.
  const dawn = ramp(h, 4.8, 5.6) * (1 - ramp(h, 7.5, 10));
  const daytime = 0.18 * ramp(h, 7.5, 10) * (1 - ramp(h, 16.5, 17));
  const roost = 0.4 * ramp(h, 16.5, 17.3) * (1 - ramp(h, 18.2, 18.8));
  // Cicadas build with the heat and stop before sunset.
  const cicadas = ramp(h, 9, 11) * (1 - ramp(h, 15.5, 17.5));
  const insects = h >= 12 ? ramp(h, 18.6, 20) : 1 - ramp(h, 4.5, 5.5);
  // The city is quietest in the small hours.
  const lull = h >= 12 ? ramp(h, 22, 25.5) : h < 5 ? ramp(h + 24, 22, 25.5) : 1 - ramp(h, 5, 7.5);
  return { birds: Math.max(dawn, daytime, roost), cicadas, insects, city: 1 - 0.45 * lull };
}

// Loudness of a passing vehicle by distance (metres): silent beyond 22 m, full at 3 m.
// Raindrop ticks per second on the visor. Capped: past ~14 a second the ear
// hears a texture, not single drops, and the rain bed already supplies that.
export const RAIN_DROP_PANS = [-0.8, -0.3, 0.3, 0.8];
export const RAIN_DROP_MAX_RATE = 14;
export function rainDropRate(rain) {
  if (!(rain > 0)) return 0;
  return Math.min(RAIN_DROP_MAX_RATE, 22 * rain);
}

export function passByGain(dist) {
  if (!Number.isFinite(dist) || dist >= 22) return 0;
  const t = 1 - Math.max(0, dist - 3) / 19;
  return t * t;
}

// Simple Doppler ratio from closing speed (m/s, positive = approaching).
export function dopplerRatio(closingSpeed) {
  const c = 343;
  const v = Math.max(-40, Math.min(40, closingSpeed || 0));
  return c / (c - v);
}

function makeNoiseBuffer(ctx, seconds, color) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'brown') {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else if (color === 'pink') {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    } else {
      d[i] = w;
    }
  }
  // Cross-fade the loop seam so looping is click-free.
  const fade = Math.min(2048, Math.floor(len / 8));
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    d[i] = d[i] * t + d[len - fade + i] * (1 - t);
  }
  return buf;
}

export class StreetAmbience {
  constructor(ctx, destination, reverbSend = null) {
    this.ctx = ctx;
    this.reverbSend = reverbSend;
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(destination);

    this.buffers = {
      white: makeNoiseBuffer(ctx, 3, 'white'),
      pink: makeNoiseBuffer(ctx, 4, 'pink'),
      brown: makeNoiseBuffer(ctx, 5, 'brown')
    };

    this.weather = weatherAmbience('DUSK');
    this.eventTimer = 2.5;
    this.speedKmH = 0;
    
    const now = ctx.currentTime;
    // Distant traffic rumble.
    this.bed = this.loop('brown', [{ type: 'lowpass', freq: 320 }], 0.0);
    // City murmur (voices, shops, AC units).
    this.murmur = this.loop('pink', [{ type: 'bandpass', freq: 850, q: 0.6 }], 0.0);
    // Rain: hiss plus a lower patter band.
    this.rain = this.loop('white', [{ type: 'highpass', freq: 1400 }, { type: 'lowpass', freq: 8000 }], 0.0);
    this.rainLow = this.loop('pink', [{ type: 'bandpass', freq: 500, q: 0.8 }], 0.0);
    // Storm wind with a slowly wandering band.
    this.storm = this.loop('pink', [{ type: 'bandpass', freq: 420, q: 1.6 }], 0.0);
    this.stormLfo = ctx.createOscillator();
    this.stormLfo.frequency.value = 0.13;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 220;
    this.stormLfo.connect(lfoDepth);
    lfoDepth.connect(this.storm.filters[0].frequency);
    this.stormLfo.start(now);
    // Wind rush while riding.
    this.rideWind = this.loop('white', [{ type: 'bandpass', freq: 900, q: 0.5 }], 0.0);
    // Tea sloshing in the cup on the rack (driven by the boba physics).
    this.slosh = this.loop('pink', [{ type: 'bandpass', freq: 520, q: 2.2 }], 0.0);
    this.sloshLevel = 0;
    // Tyres hissing through standing water on wet roads.
    this.tyreSpray = this.loop('white', [{ type: 'highpass', freq: 2200 }, { type: 'lowpass', freq: 9000 }], 0.0);

    // Night insects: a high tone chopped by a fast pulse.
    this.insectOsc = ctx.createOscillator();
    this.insectOsc.type = 'sine';
    this.insectOsc.frequency.value = 4300;
    this.insectAm = ctx.createGain();
    this.insectAm.gain.value = 0;
    const pulse = ctx.createOscillator();
    pulse.type = 'square';
    pulse.frequency.value = 23;
    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0.5;
    pulse.connect(pulseDepth);
    pulseDepth.connect(this.insectAm.gain);
    this.insectGain = ctx.createGain();
    this.insectGain.gain.value = 0;
    this.insectOsc.connect(this.insectAm);
    this.insectAm.connect(this.insectGain);
    this.insectGain.connect(this.out);
    this.insectOsc.start(now);
    pulse.start(now);

    // Midday cicadas: a narrow band of hiss, buzzing at the insect's wing rate and swelling slowly.
    this.cicada = this.loop('white', [{ type: 'bandpass', freq: 6100, q: 9 }, { type: 'bandpass', freq: 5600, q: 3 }], 0.0);
    const buzz = ctx.createGain();
    buzz.gain.value = 0.55;
    const buzzOsc = ctx.createOscillator();
    buzzOsc.type = 'square';
    buzzOsc.frequency.value = 92;
    const buzzDepth = ctx.createGain();
    buzzDepth.gain.value = 0.45;
    buzzOsc.connect(buzzDepth);
    buzzDepth.connect(buzz.gain);
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.17;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.25;
    swell.connect(swellDepth);
    swellDepth.connect(buzz.gain);
    this.cicada.gain.disconnect();
    this.cicada.gain.connect(buzz);
    buzz.connect(this.out);
    buzzOsc.start(now);
    swell.start(now);
    this.birdTimer = 1.5;

    // Passing traffic: one voice per nearby vehicle, each with its own engine character.
    this.trafficVoices = new TrafficVoices(ctx, this.out, this.buffers.pink);
  }

  loop(color, filters, gain, dest = this.out) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[color];
    src.loop = true;
    // Start each loop at a random offset so layers never phase-lock.
    const nodes = filters.map(f => {
      const n = this.ctx.createBiquadFilter();
      n.type = f.type;
      n.frequency.value = f.freq;
      if (f.q) n.Q.value = f.q;
      return n;
    });
    const g = this.ctx.createGain();
    g.gain.value = gain;
    let head = src;
    for (const n of nodes) { head.connect(n); head = n; }
    head.connect(g);
    g.connect(dest);
    src.start(this.ctx.currentTime, Math.random() * src.buffer.duration);
    return { src, filters: nodes, gain: g };
  }

  setWeather(modeId) {
    this.weather = weatherAmbience(modeId);
  }

  // Per-frame update. `listener` = { speedKmH, onFoot, nearest: {dist, side, closing} }.
  update(dt, listener = {}) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const w = this.weather;
    const speed = Math.max(0, listener.speedKmH || 0);
    const speedN = Math.min(speed / 90, 1.3);
    // The faster you ride, the more wind masks the city.
    const mask = 1 - Math.min(0.6, speedN * 0.5);
    const k = 0.35;

    // In clear weather the hour of day decides birds, cicadas, insects and how busy the city is.
    const day = dayAmbience(listener.hour);
    this.hour = listener.hour;
    const clear = 1 - Math.min(1, w.rain * 2 + w.storm);
    const city = w.city * (day ? day.city : 1);
    const insects = day ? day.insects * clear : w.insects;
    const quiet = Math.max(0, 1 - speedN * 1.3); // small sounds vanish under wind and engine
    this.bed.gain.gain.setTargetAtTime(0.11 * city * mask, now, k);
    this.murmur.gain.gain.setTargetAtTime(0.028 * city * mask * (listener.onFoot ? 1.4 : 1), now, k);
    this.cicada.gain.gain.setTargetAtTime(day ? 0.055 * day.cicadas * clear * quiet : 0, now, 0.8);
    const birds = day ? day.birds * clear * quiet : 0;
    if (birds > 0.02 && listener.active !== false) {
      this.birdTimer -= dt * birds;
      if (this.birdTimer <= 0) {
        this.birdTimer = 0.5 + Math.random() * 1.3;
        this.birdCall(now, 0.4 + 0.6 * birds);
      }
    }
    this.rain.gain.gain.setTargetAtTime(0.05 * w.rain, now, k);
    this.rainLow.gain.gain.setTargetAtTime(0.06 * w.rain, now, k);
    this.storm.gain.gain.setTargetAtTime(0.12 * w.storm, now, k);
    this.insectGain.gain.setTargetAtTime(0.0035 * insects * Math.max(0, 1 - speedN * 1.5), now, k);

    const windGain = 0.06 * speedN * speedN;
    this.rideWind.gain.gain.setTargetAtTime(windGain, now, 0.12);
    this.rideWind.filters[0].frequency.setTargetAtTime(600 + speedN * 900, now, 0.2);

    // Boba slosh: band moves with how hard the tea is swinging; big swings glug.
    const slosh = Math.max(0, Math.min(1, listener.slosh || 0));
    this.sloshLevel += (slosh - this.sloshLevel) * Math.min(1, dt * 10);
    this.slosh.gain.gain.setTargetAtTime(0.12 * this.sloshLevel, now, 0.05);
    this.slosh.filters[0].frequency.setTargetAtTime(380 + this.sloshLevel * 500, now, 0.08);
    if (this.sloshLevel > 0.45 && Math.random() < dt * 6 * this.sloshLevel) this.glug(now);

    // Raindrops ticking on the helmet visor and raincoat.
    if (w.rain > 0 && listener.active !== false) {
      this.dropAcc = (this.dropAcc || 0) + dt * rainDropRate(w.rain);
      while (this.dropAcc >= 1) {
        this.dropAcc -= 1;
        this.drop(now + Math.random() * 0.05);
      }
    }

    const wet = Math.min(1, w.rain * 1.4);
    this.tyreSpray.gain.gain.setTargetAtTime(0.07 * wet * Math.min(1, speedN * 1.6), now, 0.1);

    const nearby = listener.nearby || (listener.nearest ? [{ ref: 'nearest', kind: listener.nearest.heavy ? 'heavy' : 'car', ...listener.nearest }] : []);
    this.trafficVoices.update(dt, listener.active === false ? [] : nearby, now);

    // Occasional distant events.
    this.eventTimer -= dt;
    if (this.eventTimer <= 0 && listener.active !== false) {
      this.eventTimer = (3 + Math.random() * 7) / Math.max(0.25, w.events);
      this.distantEvent();
    }
  }

  // One bird somewhere around the rider: a sparrow's dry chatter, or the rising
  // whistled phrase of a bulbul, the bird you hear on every Taiwanese street.
  birdCall(t, level = 1) {
    const ctx = this.ctx;
    let dest = this.out;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.7 - 0.85;
      p.connect(this.out);
      dest = p;
    }
    const far = 0.35 + Math.random() * 0.65; // some birds are close, most are not
    const note = (at, f0, f1, dur, peak) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, at);
      o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak * level * far, at + Math.min(0.012, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0004, at + dur);
      o.connect(g); g.connect(dest);
      if (this.reverbSend) g.connect(this.reverbSend);
      o.start(at); o.stop(at + dur + 0.02);
    };
    if (Math.random() < 0.6) {
      const n = 2 + Math.floor(Math.random() * 5);
      const f = 3800 + Math.random() * 1500;
      for (let k = 0; k < n; k++) note(t + k * (0.07 + Math.random() * 0.04), f * (1.1 + Math.random() * 0.1), f * 0.82, 0.045, 0.045);
    } else {
      const f = 2100 + Math.random() * 500;
      [[0, 1, 1.15, 0.11], [0.16, 1.25, 1.2, 0.09], [0.3, 1.05, 1.5, 0.13], [0.48, 1.4, 1.1, 0.16]]
        .forEach(([at, a, b, dur]) => note(t + at, f * a, f * b, dur, 0.04));
    }
  }

  glug(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = 220 + Math.random() * 160;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + 0.1);
  }

  drop(t) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffers.white;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 3500 + Math.random() * 4000;
    f.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04 + Math.random() * 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.015);
    // A few fixed pan positions are shared by every drop: a panner per drop
    // was the largest source of node churn in heavy rain.
    if (!this.dropPans) {
      this.dropPans = this.ctx.createStereoPanner
        ? RAIN_DROP_PANS.map((pan) => {
          const p = this.ctx.createStereoPanner();
          p.pan.value = pan;
          p.connect(this.out);
          return p;
        })
        : [this.out];
    }
    const dest = this.dropPans[Math.floor(Math.random() * this.dropPans.length)];
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 2.5);
    s.stop(t + 0.02);
  }

  distantEvent() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500 + Math.random() * 900;
    g.connect(lp);
    if (pan) { lp.connect(pan); pan.connect(this.out); } else lp.connect(this.out);
    // Far-away sounds are mostly reflections: send them heavily to the street reverb.
    if (this.reverbSend) {
      const send = ctx.createGain();
      send.gain.value = 1.6;
      lp.connect(send);
      send.connect(this.reverbSend);
    }

    const kind = pickDistantEvent(Math.random(), this.hour);
    if (TAIWAN_STREET_EVENTS.includes(kind)) { this.taiwanEvent(kind, g, now); return; }
    const roll = kind === 'horn' ? 0 : kind === 'scooter' ? 0.5 : 0.9;
    if (roll < 0.4) {
      // Distant scooter horn: one or two short beeps.
      const f = 380 + Math.random() * 160;
      const beeps = Math.random() < 0.5 ? 1 : 2;
      for (let b = 0; b < beeps; b++) {
        const t = now + b * 0.2;
        [f, f * 1.18].forEach(freq => {
          const o = ctx.createOscillator();
          o.type = 'square';
          o.frequency.value = freq;
          o.connect(g);
          o.start(t);
          o.stop(t + 0.16);
        });
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.01);
        g.gain.setValueAtTime(0.018, t + 0.13);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.16);
      }
    } else if (roll < 0.85) {
      // A scooter buzzing past a block away.
      const dur = 2.2 + Math.random() * 1.5;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      const f = 95 + Math.random() * 50;
      o.frequency.setValueAtTime(f * 1.06, now);
      o.frequency.linearRampToValueAtTime(f * 0.94, now + dur);
      o.connect(g);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.03, now + dur * 0.5);
      g.gain.linearRampToValueAtTime(0.0001, now + dur);
      if (pan) {
        const p0 = Math.random() < 0.5 ? -0.8 : 0.8;
        pan.pan.setValueAtTime(p0, now);
        pan.pan.linearRampToValueAtTime(-p0, now + dur);
      }
      o.start(now);
      o.stop(now + dur + 0.05);
    } else {
      // Far-off dog.
      [0, 0.22].forEach(d => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(480, now + d);
        o.frequency.exponentialRampToValueAtTime(230, now + d + 0.12);
        o.connect(g);
        o.start(now + d);
        o.stop(now + d + 0.14);
      });
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.02);
      g.gain.setValueAtTime(0.012, now + 0.34);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.38);
    }
  }

  // Far-away sounds that place the street in Taiwan. `g` is the event's gain
  // (already filtered, panned and sent to the street reverb by distantEvent).
  taiwanEvent(kind, g, now) {
    const ctx = this.ctx;
    const tone = (type, freq, at, dur, peak) => {
      const o = ctx.createOscillator();
      const eg = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      eg.gain.setValueAtTime(0.0001, now + at);
      eg.gain.linearRampToValueAtTime(peak, now + at + 0.012);
      eg.gain.exponentialRampToValueAtTime(0.0005, now + at + dur);
      o.connect(eg); eg.connect(g);
      o.start(now + at); o.stop(now + at + dur + 0.03);
    };
    const burst = (at, dur, peak, freq, q = 1) => {
      const n = ctx.createBufferSource();
      n.buffer = this.buffers.white;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const eg = ctx.createGain();
      eg.gain.setValueAtTime(0.0001, now + at);
      eg.gain.linearRampToValueAtTime(peak, now + at + 0.004);
      eg.gain.exponentialRampToValueAtTime(0.0005, now + at + dur);
      n.connect(f); f.connect(eg); eg.connect(g);
      n.start(now + at, Math.random() * 2); n.stop(now + at + dur + 0.02);
    };
    g.gain.value = 2.6; // measured: brings these to about half the level of the distant horn
    if (kind === 'garbage') {
      // The garbage truck's music-box tune (Beethoven's "Für Elise") a few streets away.
      garbageTruckPhrase().forEach(([freq, at, dur]) => tone('square', freq, at, dur * 1.6, 0.011));
    } else if (kind === 'ambulance') {
      // Two-tone siren passing far off.
      for (let i = 0; i < 8; i++) tone('sawtooth', i % 2 ? AMBULANCE_TONES[1] : AMBULANCE_TONES[0], i * 0.55, 0.6, 0.012 * (1 - Math.abs(i - 3.5) / 6));
    } else if (kind === 'shutter') {
      // A shop's steel roller shutter rattling up or down.
      for (let i = 0; i < 14; i++) burst(i * 0.085 + Math.random() * 0.02, 0.07, 0.03, 1000 + Math.random() * 800, 2.5);
      tone('sawtooth', 62, 0, 1.3, 0.008);
    } else if (kind === 'bapu') {
      // The ice-cream seller's rubber-bulb horn: "ba-pu".
      tone('square', 392, 0, 0.16, 0.014); tone('square', 294, 0.2, 0.3, 0.014);
      tone('square', 392, 0.9, 0.16, 0.012); tone('square', 294, 1.1, 0.3, 0.012);
    } else if (kind === 'firecrackers') {
      // A string of firecrackers at a temple or a shop opening.
      for (let i = 0; i < 22; i++) burst(i * 0.06 + Math.random() * 0.05, 0.04, 0.035 * (0.5 + Math.random() * 0.5), 1100 + Math.random() * 1300, 0.8);
    } else if (kind === 'airbrake') {
      // A city bus letting its air brakes go at a stop.
      burst(0, 0.7, 0.03, 1700, 0.5); burst(0.75, 0.25, 0.02, 2000, 0.6);
    }
  }
}

// Kinds of far-away street events and when they are heard. Weights are relative;
// a kind with a window is silent outside it (garbage trucks come in the evening,
// the ice-cream horn in the afternoon, firecrackers and shutters in waking hours).
export const TAIWAN_STREET_EVENTS = ['garbage', 'ambulance', 'shutter', 'bapu', 'firecrackers', 'airbrake'];
export const AMBULANCE_TONES = [660, 880];
export const DISTANT_EVENTS = [
  { kind: 'horn', weight: 30 },
  { kind: 'scooter', weight: 34 },
  { kind: 'dog', weight: 11 },
  { kind: 'airbrake', weight: 7, from: 6, to: 23 },
  { kind: 'shutter', weight: 5, windows: [[6, 10], [20, 23]] },
  { kind: 'garbage', weight: 8, from: 17, to: 21 },
  { kind: 'bapu', weight: 4, from: 13, to: 18 },
  { kind: 'firecrackers', weight: 2, from: 8, to: 21 },
  { kind: 'ambulance', weight: 3 }
];
export function distantEventWeights(hour) {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12;
  const open = (e) => e.windows ? e.windows.some(([a, b]) => h >= a && h < b) : (e.from === undefined || (h >= e.from && h < e.to));
  return DISTANT_EVENTS.filter(open);
}
export function pickDistantEvent(roll, hour) {
  const list = distantEventWeights(hour);
  const total = list.reduce((sum, e) => sum + e.weight, 0);
  let at = Math.max(0, Math.min(0.999999, roll)) * total;
  for (const e of list) { if (at < e.weight) return e.kind; at -= e.weight; }
  return list[list.length - 1].kind;
}
// Opening of "Für Elise" as the trucks play it: [Hz, start s, length s].
export function garbageTruckPhrase() {
  const E5 = 659.25, Ds5 = 622.25, B4 = 493.88, D5 = 587.33, C5 = 523.25, A4 = 440;
  const step = 0.19;
  return [E5, Ds5, E5, Ds5, E5, B4, D5, C5, A4].map((f, i) => [f, i * step, i === 8 ? step * 3 : step]);
}

// Finds the nearest moving traffic vehicle around the rider.
// `lists` = TrafficSystem list names; returns { dist, side, heavy } or null.
const HEAVY = new Set(['garbageTrucks', 'tourBuses', 'cementMixers', 'towTrucks']);
export function nearestVehicle(traffic, pos, heading = 0, lists = [], maxDist = 24) {
  if (!traffic || !pos) return null;
  let best = null;
  let bestD2 = maxDist * maxDist;
  for (const name of lists) {
    const arr = traffic[name];
    if (!arr) continue;
    for (const v of arr) {
      const m = v?.mesh;
      if (!m || m.visible === false || v.knockedOver || v.crashed) continue;
      const dx = m.position.x - pos.x;
      const dz = m.position.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { dx, dz, heavy: HEAVY.has(name) };
      }
    }
  }
  if (!best) return null;
  const dist = Math.sqrt(bestD2);
  // Rider faces +Z at heading 0 and sees world +X on screen LEFT (see controls notes),
  // so a positive local-left value pans left (negative pan).
  const sin = Math.sin(heading), cos = Math.cos(heading);
  const right = -(best.dx * cos - best.dz * sin);
  const side = dist > 0.01 ? right / dist : 0;
  return { dist, side, heavy: best.heavy };
}

// What each traffic list sounds like.
const VEHICLE_KIND = {
  grandmas: 'scooter', commuterScooters: 'scooter', postalScooters: 'scooter',
  tricycles: 'trike', bapuTricycles: 'trike',
  pinkSupercars: 'sports', weddingCars: 'car',
  garbageTrucks: 'heavy', tourBuses: 'heavy', cementMixers: 'heavy', towTrucks: 'heavy'
};

// Engine character per kind: firing pitch range (Hz), tone cutoff, how strongly the
// single-cylinder "putt" pulses, tyre-noise share and overall level.
export const TRAFFIC_TIMBRE = {
  scooter: { hz: [104, 150], cut: 1100, putt: 0.45, tyre: 0.18, level: 0.075 },
  trike: { hz: [78, 98], cut: 800, putt: 0.6, tyre: 0.25, level: 0.08 },
  car: { hz: [58, 74], cut: 360, putt: 0.08, tyre: 0.9, level: 0.06 },
  sports: { hz: [118, 142], cut: 1700, putt: 0.15, tyre: 0.5, level: 0.09 },
  heavy: { hz: [40, 50], cut: 300, putt: 0.3, tyre: 0.6, level: 0.11 }
};
export const TRAFFIC_VOICES = 3;
const TRAFFIC_RANGE = 24;

// The closest moving vehicles around the rider, nearest first: city traffic lists plus
// the instanced traffic of the outer districts. Each entry is { ref, x, z, dist, side, kind, heavy }.
export function nearbyVehicles(traffic, pos, heading = 0, lists = [], outer = null, limit = TRAFFIC_VOICES, maxDist = TRAFFIC_RANGE) {
  if (!pos) return [];
  const found = [];
  const max2 = maxDist * maxDist;
  const consider = (ref, x, z, kind) => {
    const dx = x - pos.x;
    const dz = z - pos.z;
    const d2 = dx * dx + dz * dz;
    if (!(d2 < max2)) return; // also drops vehicles without a valid position
    if (found.length >= limit && d2 >= found[found.length - 1].d2) return;
    found.push({ ref, x, z, dx, dz, d2, kind });
    found.sort((a, b) => a.d2 - b.d2);
    if (found.length > limit) found.length = limit;
  };
  if (traffic) {
    for (const name of lists) {
      const arr = traffic[name];
      if (!arr) continue;
      const kind = VEHICLE_KIND[name] || 'car';
      for (const v of arr) {
        const m = v?.mesh;
        if (!m || m.visible === false || v.knockedOver || v.crashed) continue;
        consider(v, m.position.x, m.position.z, kind);
      }
    }
  }
  for (const group of outer?.kinds || []) {
    const spec = group.spec || {};
    const kind = spec.slim || (spec.radius ?? 1) < 0.8 ? 'scooter' : spec.wide ? 'heavy' : 'car';
    for (const v of group.items || []) {
      const lane = v.lane;
      if (!lane) continue;
      // Grid lanes (outer districts) store one fixed coordinate; real-street lanes are
      // polylines, so those vehicles carry their own x/z.
      if (Number.isFinite(lane.fixed)) consider(v, lane.vertical ? lane.fixed : v.s, lane.vertical ? v.s : lane.fixed, kind);
      else consider(v, v.x, v.z, kind);
    }
  }
  // Rider faces +Z at heading 0 and sees world +X on screen LEFT.
  const sin = Math.sin(heading), cos = Math.cos(heading);
  return found.map(f => {
    const dist = Math.sqrt(f.d2);
    const right = -(f.dx * cos - f.dz * sin);
    return { ref: f.ref, x: f.x, z: f.z, dist, side: dist > 0.01 ? right / dist : 0, kind: f.kind, heavy: f.kind === 'heavy' };
  });
}

// Keeps each vehicle on the voice it already has, so a voice never jumps from one
// vehicle to another mid-note. `slots` holds the ref each voice plays (or null).
export function assignVoiceSlots(slots, vehicles) {
  const next = slots.map(() => null);
  const waiting = [];
  for (const v of vehicles) {
    const i = slots.indexOf(v.ref);
    if (i >= 0 && !next[i]) next[i] = v;
    else waiting.push(v);
  }
  for (const v of waiting) {
    const free = next.findIndex((n, i) => !n && slots[i] == null);
    const i = free >= 0 ? free : next.findIndex(n => !n);
    if (i < 0) break;
    next[i] = v;
  }
  return next;
}

// How a vehicle's own road speed (m/s) shapes its voice: `pitch` multiplies the firing
// rate (idling at a red light sits well below cruising revs), `level` the loudness and
// `tyre` the tyre-noise share, which is silent at a standstill.
export function trafficRev(speed) {
  const v = Number.isFinite(speed) ? Math.max(0, speed) : 8;
  const rev = Math.min(1.2, v / 12);
  return { pitch: 0.62 + 0.5 * rev, level: 0.5 + 0.5 * Math.min(1, rev * 1.5), tyre: Math.min(1, v / 8) };
}

// Stable 0..1 number per vehicle so the same scooter always has the same pitch.
let voiceSeed = 0;
const voiceTint = new WeakMap();
function tintFor(ref) {
  if (!ref || typeof ref !== 'object') return 0.5;
  let t = voiceTint.get(ref);
  if (t === undefined) {
    voiceSeed = (voiceSeed * 0.618034 + 0.381966) % 1;
    t = voiceSeed;
    voiceTint.set(ref, t);
  }
  return t;
}

export class TrafficVoices {
  constructor(ctx, destination, noiseBuffer, count = TRAFFIC_VOICES) {
    this.ctx = ctx;
    this.slots = Array.from({ length: count }, () => null);
    const now = ctx.currentTime;
    this.voices = this.slots.map(() => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 80;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 500;
      // Firing pulse, as on the player's engine.
      const am = ctx.createGain();
      am.gain.value = 1;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 40;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0;
      lfo.connect(lfoDepth);
      lfoDepth.connect(am.gain);
      const tyreSrc = ctx.createBufferSource();
      tyreSrc.buffer = noiseBuffer;
      tyreSrc.loop = true;
      const tyreBand = ctx.createBiquadFilter();
      tyreBand.type = 'bandpass';
      tyreBand.frequency.value = 1100;
      tyreBand.Q.value = 0.8;
      const tyre = ctx.createGain();
      tyre.gain.value = 0;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      // Distance takes the top end off first.
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 6000;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      osc.connect(tone); tone.connect(am); am.connect(gain);
      tyreSrc.connect(tyreBand); tyreBand.connect(tyre); tyre.connect(gain);
      gain.connect(air);
      if (pan) { air.connect(pan); pan.connect(destination); } else air.connect(destination);
      osc.start(now);
      lfo.start(now);
      tyreSrc.start(now, Math.random() * (noiseBuffer?.duration || 1));
      return { osc, tone, am, lfo, lfoDepth, tyre, gain, air, pan, base: 80, dist: Infinity, closing: 0, speed: NaN, x: 0, z: 0 };
    });
  }

  update(dt, vehicles, now = this.ctx.currentTime) {
    // The game rescans traffic every few frames and passes the same list in between,
    // so speeds are measured from one scan to the next.
    this.sinceScan = (this.sinceScan || 0) + dt;
    const fresh = vehicles !== this.lastList;
    const elapsed = this.sinceScan;
    if (fresh) {
      this.lastList = vehicles;
      this.sinceScan = 0;
    }
    const next = assignVoiceSlots(this.slots, (vehicles || []).filter(v => Number.isFinite(v.dist)));
    this.voices.forEach((voice, i) => {
      const v = next[i];
      if (!v) {
        if (this.slots[i] != null) voice.gain.gain.setTargetAtTime(0, now, 0.2);
        this.slots[i] = null;
        voice.dist = Infinity;
        return;
      }
      const timbre = TRAFFIC_TIMBRE[v.kind] || TRAFFIC_TIMBRE.car;
      const tracked = Number.isFinite(v.x) && Number.isFinite(v.z);
      if (this.slots[i] !== v.ref) {
        // New vehicle on this voice: set its character at once (it is still silent or far).
        this.slots[i] = v.ref;
        voice.base = timbre.hz[0] + (timbre.hz[1] - timbre.hz[0]) * tintFor(v.ref);
        voice.dist = v.dist;
        voice.closing = 0;
        voice.speed = NaN; // unknown until the next scan
        voice.tone.frequency.setTargetAtTime(timbre.cut, now, 0.05);
        voice.lfoDepth.gain.setTargetAtTime(timbre.putt * 0.5, now, 0.05);
        voice.am.gain.setTargetAtTime(1 - timbre.putt * 0.5, now, 0.05);
      } else if (fresh && elapsed > 0) {
        const closing = (voice.dist - v.dist) / elapsed;
        if (Number.isFinite(closing)) voice.closing += (closing - voice.closing) * 0.5;
        voice.dist = v.dist;
        if (tracked) {
          const speed = Math.min(40, Math.hypot(v.x - voice.x, v.z - voice.z) / elapsed);
          voice.speed = Number.isFinite(voice.speed) ? voice.speed + (speed - voice.speed) * 0.4 : speed;
        }
      }
      if (tracked) { voice.x = v.x; voice.z = v.z; }
      const rev = trafficRev(voice.speed);
      const hz = voice.base * rev.pitch * dopplerRatio(voice.closing);
      voice.osc.frequency.setTargetAtTime(hz, now, 0.15);
      voice.lfo.frequency.setTargetAtTime(hz * 0.5, now, 0.15);
      voice.tyre.gain.setTargetAtTime(timbre.tyre * rev.tyre, now, 0.15);
      voice.gain.gain.setTargetAtTime(passByGain(v.dist) * timbre.level * rev.level, now, 0.1);
      voice.air.frequency.setTargetAtTime(Math.max(700, 7000 / (1 + v.dist / 7)), now, 0.1);
      voice.pan?.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, v.side || 0)), now, 0.08);
    });
  }
}

// ---------------------------------------------------------------------------
// Pedestrian-crossing bird chirp. It sounds while the rider's light is red (people are
// crossing) and doubles its pace for the last seconds, so a rider waiting at the line
// can hear the green coming without looking at the countdown.
export const CROSSING_RANGE = 45;
export const CROSSING_HURRY = 5;
// Real-street junctions have a stop line per approach. The rider hears the crossing in
// front of them: stops within `range` whose direction of travel (dx, dz) matches the way
// the rider faces. `phaseOf(stop)` returns { state, left }. Output feeds crossingCue().
export function signalsForRider(stops, pos, heading = 0, phaseOf = null, range = CROSSING_RANGE) {
  if (!stops || !pos) return [];
  const fx = Math.sin(heading), fz = Math.cos(heading); // rider faces +Z at heading 0
  const out = [];
  for (const stop of stops) {
    const dx = stop.x - pos.x, dz = stop.z - pos.z;
    if (Math.abs(dx) > range || Math.abs(dz) > range) continue;
    if ((stop.dx || 0) * fx + (stop.dz || 0) * fz < 0.5) continue; // another approach's light
    if (dx * fx + dz * fz < -6) continue;                           // already behind the rider
    const phase = phaseOf ? phaseOf(stop) : null;
    out.push({ x: stop.x, z: stop.z, state: phase?.state || stop.state, timer: phase?.left ?? Infinity });
  }
  return out;
}

// `signals` = [{ x, z, state, timer }]. Returns the nearest red crossing in range as
// { x, z, dist, level (0..1), interval (s between chirps) }, or null.
export function crossingCue(signals, pos, range = CROSSING_RANGE) {
  if (!pos || !signals) return null;
  let best = null;
  for (const s of signals) {
    if (!s || s.state !== 'RED' || !Number.isFinite(s.x) || !Number.isFinite(s.z)) continue;
    const dist = Math.hypot(s.x - pos.x, s.z - pos.z);
    if (dist < range && (!best || dist < best.dist)) best = { x: s.x, z: s.z, dist, timer: s.timer };
  }
  if (!best) return null;
  const t = 1 - best.dist / range;
  return { x: best.x, z: best.z, dist: best.dist, level: t * (2 - t), interval: best.timer <= CROSSING_HURRY ? 0.42 : 1.1 };
}

// ---------------------------------------------------------------------------
// Place ambience: when you ride near a landmark you hear what it sounds like.
export const ZONE_KIND_BY_LANDMARK = {
  market: 'market', shilin: 'market', sanchong: 'market', dadaocheng: 'market',
  ciyou: 'temple', north: 'temple',
  river: 'water', tamsui: 'water', south: 'water', hotspring: 'water', sunset: 'water',
  floodway: 'park', zoo: 'park', maokong: 'park', yangming: 'park',
  taipei101: 'plaza', scctc: 'plaza', nangang: 'plaza', homes: 'plaza',
  tmc: 'concert'
};
export const ZONE_RADIUS = 55;

// 0 outside the radius, rising smoothly to 1 at the centre.
export function zoneLevel(dist, radius = ZONE_RADIUS) {
  if (!Number.isFinite(dist) || dist >= radius) return 0;
  const t = 1 - dist / radius;
  return t * t * (3 - 2 * t);
}

// `extra` = places that are not landmarks: [{ id, x, z, kind, radius? }]
// (the train station, hidden shrines not yet found).
export const ZONE_KINDS = ['market', 'temple', 'water', 'park', 'plaza', 'concert', 'station', 'shrine'];
export function buildZones(landmarks = [], extra = []) {
  const ok = l => l && Number.isFinite(l.x) && Number.isFinite(l.z);
  return landmarks
    .filter(l => ZONE_KIND_BY_LANDMARK[l.id] && ok(l))
    .map(l => ({ id: l.id, x: l.x, z: l.z, kind: ZONE_KIND_BY_LANDMARK[l.id] }))
    .concat(extra.filter(z => ok(z) && ZONE_KINDS.includes(z.kind))
      .map(z => ({ id: z.id, x: z.x, z: z.z, kind: z.kind, radius: z.radius > 0 ? z.radius : ZONE_RADIUS })));
}

// The zone heard at a position: the one with the highest level (each fades over its own
// radius), so a small shrine right beside you wins over a big market further away.
export function loudestZone(zones, pos) {
  let best = null;
  if (!pos) return null;
  for (const z of zones || []) {
    const dist = Math.hypot(z.x - pos.x, z.z - pos.z);
    const level = zoneLevel(dist, z.radius || ZONE_RADIUS);
    if (level > 0 && (!best || level > best.level)) best = { zone: z, dist, level };
  }
  return best;
}

export class ZoneAmbience {
  constructor(ctx, destination, reverbSend = null) {
    this.ctx = ctx;
    this.zones = [];
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (this.pan) { this.out.connect(this.pan); this.pan.connect(destination); } else this.out.connect(destination);
    if (reverbSend) {
      const send = ctx.createGain();
      send.gain.value = 0.5;
      this.out.connect(send);
      send.connect(reverbSend);
    }
    this.noise = makeNoiseBuffer(ctx, 3, 'pink');
    this.white = makeNoiseBuffer(ctx, 2, 'white');
    this.beds = {};
    this.current = null;
    this.eventTimer = 1;
    this.beatTimer = 0;
  }

  setZones(zones) {
    this.zones = zones || [];
  }

  bed(kind) {
    if (this.beds[kind]) return this.beds[kind];
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(this.out);
    const loop = (buf, type, freq, q, level) => {
      const s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
      const lg = ctx.createGain(); lg.gain.value = level;
      s.connect(f); f.connect(lg); lg.connect(g);
      s.start(ctx.currentTime, Math.random() * buf.duration);
      return { f, lg };
    };
    // Slow swell on a layer (crowd breathing, waves).
    const swell = (param, rate, depth) => {
      const o = ctx.createOscillator(); o.frequency.value = rate;
      const d = ctx.createGain(); d.gain.value = depth;
      o.connect(d); d.connect(param); o.start();
    };
    if (kind === 'market') {
      const crowd = loop(this.noise, 'bandpass', 900, 0.8, 0.5);
      swell(crowd.lg.gain, 0.23, 0.18);
      loop(this.white, 'highpass', 4500, 0, 0.05); // hot plates sizzling
    } else if (kind === 'temple') {
      const crowd = loop(this.noise, 'bandpass', 700, 0.9, 0.22);
      swell(crowd.lg.gain, 0.15, 0.08);
    } else if (kind === 'water') {
      const waves = loop(this.noise, 'lowpass', 650, 0, 0.55);
      swell(waves.lg.gain, 0.12, 0.35);
      swell(waves.f.frequency, 0.12, 250);
    } else if (kind === 'park') {
      const leaves = loop(this.white, 'bandpass', 3000, 0.4, 0.06);
      swell(leaves.lg.gain, 0.09, 0.04);
    } else if (kind === 'plaza') {
      loop(this.white, 'bandpass', 1800, 0.5, 0.12); // fountain
      loop(this.noise, 'bandpass', 900, 0.8, 0.18);
    } else if (kind === 'concert') {
      loop(this.noise, 'bandpass', 1000, 0.8, 0.15);
    } else if (kind === 'station') {
      // Concourse crowd under a hard roof, plus the idling train behind the hall.
      const crowd = loop(this.noise, 'bandpass', 800, 0.7, 0.4);
      swell(crowd.lg.gain, 0.19, 0.12);
      loop(this.noise, 'lowpass', 140, 0, 0.9);
    } else if (kind === 'shrine') {
      loop(this.white, 'bandpass', 2400, 0.5, 0.03); // incense burner and leaves
    }
    this.beds[kind] = g;
    return g;
  }

  update(dt, listenerPos, heading, active = true) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const heard = loudestZone(this.zones, listenerPos);
    const best = heard?.zone || null;
    const bestD = heard ? heard.dist : Infinity;
    const level = heard ? heard.level : 0;
    const kind = level > 0 ? best.kind : null;
    if (kind !== this.current) {
      if (this.current && this.beds[this.current]) this.beds[this.current].gain.setTargetAtTime(0, now, 0.6);
      if (kind) this.bed(kind).gain.setTargetAtTime(1, now, 0.6);
      this.current = kind;
    }
    this.out.gain.setTargetAtTime(level * 0.09, now, 0.3);
    if (this.pan && best && level > 0) {
      const dx = best.x - listenerPos.x, dz = best.z - listenerPos.z;
      const right = -(dx * Math.cos(heading) - dz * Math.sin(heading));
      // Close to the centre the place surrounds you, so pan less.
      const p = bestD > 1 ? (right / bestD) * Math.min(1, bestD / 25) * 0.8 : 0;
      this.pan.pan.setTargetAtTime(p, now, 0.2);
    }
    if (!kind || !active) return;

    if (kind === 'concert') {
      // Muffled kick through the venue walls, 120 BPM.
      this.beatTimer -= dt;
      if (this.beatTimer <= 0) { this.beatTimer += 0.5; if (this.beatTimer < 0) this.beatTimer = 0.5; this.thump(now); }
    }
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      this.eventTimer = 1.2 + Math.random() * 3;
      this.event(kind, now);
    }
  }

  tone(f, t, peak, dur, type = 'sine') {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }

  thump(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + 0.2);
  }

  chirp(t) {
    const o = this.tone(2600 + Math.random() * 1600, t, 0.25, 0.09);
    o.frequency.setValueAtTime(o.frequency.value, t);
    o.frequency.exponentialRampToValueAtTime(o.frequency.value * 1.35, t + 0.07);
  }

  event(kind, now) {
    if (kind === 'market') {
      if (Math.random() < 0.5) {
        // Wok / ladle clang.
        [1, 2.7, 4.1].forEach((r, k) => this.tone(620 * r, now, 0.3 / (k + 1), 0.25, 'triangle'));
      } else {
        // Vendor hand bell.
        for (let k = 0; k < 4; k++) [1, 2.76].forEach((r, h) => this.tone(1850 * r, now + k * 0.11, h ? 0.06 : 0.18, 0.2));
      }
    } else if (kind === 'temple') {
      if (Math.random() < 0.6) {
        // Wooden fish: a run of hollow "toks".
        const n = 4 + Math.floor(Math.random() * 4);
        for (let k = 0; k < n; k++) this.tone(720, now + k * 0.42, 0.45, 0.07, 'sine');
        this.eventTimer = Math.max(this.eventTimer, n * 0.42 + 0.5);
      } else {
        // Temple bell, long and inharmonic.
        [[1, 0.35], [2.4, 0.15], [3.9, 0.08], [5.6, 0.04]].forEach(([r, p]) => this.tone(260 * r, now, p, 3.5 / Math.sqrt(r)));
        this.eventTimer = Math.max(this.eventTimer, 3);
      }
    } else if (kind === 'water') {
      if (Math.random() < 0.6) this.chirp(now);
      else this.tone(180 + Math.random() * 120, now, 0.15, 0.12); // water plop
    } else if (kind === 'station') {
      const r = Math.random();
      if (r < 0.4) {
        // Platform announcement chime: four rising notes.
        [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => this.tone(f, now + k * 0.32, 0.3, 0.9));
        this.eventTimer = Math.max(this.eventTimer, 5);
      } else if (r < 0.65) {
        // Departure whistle from the platform.
        const o = this.tone(2350, now, 0.12, 0.7);
        o.frequency.setValueAtTime(2350, now + 0.45);
        o.frequency.linearRampToValueAtTime(2100, now + 0.7);
      } else {
        // Ticket gate beep.
        this.tone(1800, now, 0.1, 0.08, 'square');
      }
    } else if (kind === 'shrine') {
      if (Math.random() < 0.5) {
        // Small brass bell at the door.
        [[1, 0.5], [2.71, 0.2], [5.2, 0.08]].forEach(([r, p]) => this.tone(1320 * r, now, p, 1.4 / Math.sqrt(r)));
      } else {
        // A few knocks on the wooden fish.
        const n = 3 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) this.tone(840, now + k * 0.5, 0.5, 0.06);
        this.eventTimer = Math.max(this.eventTimer, n * 0.5 + 1);
      }
    } else if (kind === 'park' || kind === 'plaza') {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) this.chirp(now + k * 0.13);
    }
  }
}
