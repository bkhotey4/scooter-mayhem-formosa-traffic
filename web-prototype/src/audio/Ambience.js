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

// Loudness of a passing vehicle by distance (metres): silent beyond 22 m, full at 3 m.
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
    this.lastPass = { dist: Infinity, t: 0 };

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

    // Nearest passing vehicle: low engine drone + tyre noise, panned to its side.
    this.passPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.passGain = ctx.createGain();
    this.passGain.gain.value = 0;
    this.passOsc = ctx.createOscillator();
    this.passOsc.type = 'sawtooth';
    this.passOsc.frequency.value = 70;
    const passFilter = ctx.createBiquadFilter();
    passFilter.type = 'lowpass';
    passFilter.frequency.value = 520;
    this.passOsc.connect(passFilter);
    passFilter.connect(this.passGain);
    this.passTyre = this.loop('pink', [{ type: 'bandpass', freq: 1100, q: 0.9 }], 0.0, this.passGain);
    this.passTyre.gain.gain.value = 0.5;
    if (this.passPan) {
      this.passGain.connect(this.passPan);
      this.passPan.connect(this.out);
    } else {
      this.passGain.connect(this.out);
    }
    this.passOsc.start(now);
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

    this.bed.gain.gain.setTargetAtTime(0.11 * w.city * mask, now, k);
    this.murmur.gain.gain.setTargetAtTime(0.028 * w.city * mask * (listener.onFoot ? 1.4 : 1), now, k);
    this.rain.gain.gain.setTargetAtTime(0.05 * w.rain, now, k);
    this.rainLow.gain.gain.setTargetAtTime(0.06 * w.rain, now, k);
    this.storm.gain.gain.setTargetAtTime(0.12 * w.storm, now, k);
    this.insectGain.gain.setTargetAtTime(0.0035 * w.insects * Math.max(0, 1 - speedN * 1.5), now, k);

    const windGain = 0.06 * speedN * speedN;
    this.rideWind.gain.gain.setTargetAtTime(windGain, now, 0.12);
    this.rideWind.filters[0].frequency.setTargetAtTime(600 + speedN * 900, now, 0.2);

    const wet = Math.min(1, w.rain * 1.4);
    this.tyreSpray.gain.gain.setTargetAtTime(0.07 * wet * Math.min(1, speedN * 1.6), now, 0.1);

    this.updatePassBy(dt, listener.nearest, now);

    // Occasional distant events.
    this.eventTimer -= dt;
    if (this.eventTimer <= 0 && listener.active !== false) {
      this.eventTimer = (3 + Math.random() * 7) / Math.max(0.25, w.events);
      this.distantEvent();
    }
  }

  updatePassBy(dt, nearest, now) {
    if (!nearest || !Number.isFinite(nearest.dist)) {
      this.passGain.gain.setTargetAtTime(0, now, 0.25);
      this.lastPass.dist = Infinity;
      return;
    }
    let closing = nearest.closing;
    if (!Number.isFinite(closing)) {
      closing = Number.isFinite(this.lastPass.dist) && dt > 0 ? (this.lastPass.dist - nearest.dist) / dt : 0;
    }
    this.lastPass.dist = nearest.dist;
    const g = passByGain(nearest.dist) * 0.09;
    const base = nearest.heavy ? 48 : 78;
    this.passGain.gain.setTargetAtTime(g, now, 0.12);
    this.passOsc.frequency.setTargetAtTime(base * dopplerRatio(closing), now, 0.15);
    if (this.passPan) {
      this.passPan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, nearest.side || 0)), now, 0.1);
    }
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

    const roll = Math.random();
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
