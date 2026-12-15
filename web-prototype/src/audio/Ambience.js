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

    // Boba slosh: band moves with how hard the tea is swinging; big swings glug.
    const slosh = Math.max(0, Math.min(1, listener.slosh || 0));
    this.sloshLevel += (slosh - this.sloshLevel) * Math.min(1, dt * 10);
    this.slosh.gain.gain.setTargetAtTime(0.12 * this.sloshLevel, now, 0.05);
    this.slosh.filters[0].frequency.setTargetAtTime(380 + this.sloshLevel * 500, now, 0.08);
    if (this.sloshLevel > 0.45 && Math.random() < dt * 6 * this.sloshLevel) this.glug(now);

    // Raindrops ticking on the helmet visor and raincoat.
    if (w.rain > 0 && listener.active !== false) {
      this.dropAcc = (this.dropAcc || 0) + dt * 22 * w.rain;
      while (this.dropAcc >= 1) {
        this.dropAcc -= 1;
        this.drop(now + Math.random() * 0.05);
      }
    }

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
    let dest = this.out;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      p.connect(this.out);
      dest = p;
    }
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 2.5);
    s.stop(t + 0.02);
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

export function buildZones(landmarks = []) {
  return landmarks
    .filter(l => ZONE_KIND_BY_LANDMARK[l.id] && Number.isFinite(l.x) && Number.isFinite(l.z))
    .map(l => ({ id: l.id, x: l.x, z: l.z, kind: ZONE_KIND_BY_LANDMARK[l.id] }));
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
    }
    this.beds[kind] = g;
    return g;
  }

  update(dt, listenerPos, heading, active = true) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    let best = null, bestD = Infinity;
    if (listenerPos) {
      for (const z of this.zones) {
        const d = Math.hypot(z.x - listenerPos.x, z.z - listenerPos.z);
        if (d < bestD) { bestD = d; best = z; }
      }
    }
    const level = best ? zoneLevel(bestD) : 0;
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
    } else if (kind === 'park' || kind === 'plaza') {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) this.chirp(now + k * 0.13);
    }
  }
}
