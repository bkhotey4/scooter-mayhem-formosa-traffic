// Sound tests. Kept apart from regression.test.js so audio batches don't collide with
// other work appending to that file. Pure logic only: no browser or audio device.
import test from 'node:test';
import assert from 'node:assert/strict';

test('Audio pass 8: engine profiles, gearbox pitch and heavy bikes', async () => {
  const { ENGINE_PROFILES, engineProfile, engineState } = await import('../src/audio/SoundManager.js');

  // Every shop vehicle resolves; heavy bikes have their own character; unknown ids fall back by name.
  for (const id of ['cygnus', 'haomai', 'vespa', 'many', 'gas_tank', 'breeze50', 'wolf125', 'bike_sport', 'bike_naked', 'bike_cruiser']) {
    const p = engineProfile(id);
    assert.ok(p.idle > 0 && p.span > 0 && p.drive > 0, `${id} has an engine`);
  }
  assert.equal(engineProfile('haomai'), ENGINE_PROFILES.default);
  assert.equal(engineProfile('bike_sport'), ENGINE_PROFILES.sport);
  assert.equal(engineProfile('super_sport_1000'), ENGINE_PROFILES.sport);
  assert.equal(engineProfile('big_cruiser'), ENGINE_PROFILES.cruiser);
  assert.equal(engineProfile(undefined), ENGINE_PROFILES.default);
  const idleHz = id => engineState(engineProfile(id), 0).freq;
  assert.ok(idleHz('bike_cruiser') < idleHz('cygnus') && idleHz('cygnus') < idleHz('bike_naked') && idleHz('bike_naked') < idleHz('bike_sport'),
    'cruiser thumps lowest, the inline-four idles highest');
  assert.ok(ENGINE_PROFILES.cruiser.depth > ENGINE_PROFILES.naked.depth && ENGINE_PROFILES.naked.depth > ENGINE_PROFILES.sport.depth,
    'V-twin pulses hardest, the four is smooth');

  // Scooters (CVT) rise steadily and have no gears; throttle and boost raise the revs.
  const cvt = ENGINE_PROFILES.cygnus;
  assert.equal(engineState(cvt, 50).gear, 0);
  assert.ok(engineState(cvt, 20).freq < engineState(cvt, 50).freq && engineState(cvt, 50).freq < engineState(cvt, 80).freq);
  assert.ok(engineState(cvt, 50, true).freq > engineState(cvt, 50).freq);
  assert.ok(engineState(cvt, 50, true, false, true).freq > engineState(cvt, 50, true).freq);
  assert.ok(engineState(cvt, 20, true).freq - engineState(cvt, 20).freq > cvt.thr, 'clutch flare while pulling away');

  // Geared bikes: revs climb within a gear and drop at each upshift, all the way to top speed.
  for (const id of ['wolf125', 'bike_sport', 'bike_naked', 'bike_cruiser']) {
    const p = engineProfile(id);
    let gear = 0, shifts = 0;
    for (let v = 1; v <= p.gears[p.gears.length - 1]; v += 1) {
      const before = engineState(p, v - 1, true, false, false, gear);
      const st = engineState(p, v, true, false, false, gear);
      if (gear && st.gear > gear) {
        shifts++;
        assert.ok(st.freq < before.freq, `${id}: revs drop on the upshift into gear ${st.gear}`);
      } else if (gear) {
        assert.ok(st.freq >= before.freq, `${id}: revs climb within gear ${st.gear}`);
      }
      gear = st.gear;
    }
    assert.equal(shifts, p.gears.length - 1, `${id} uses every gear`);
    assert.ok(engineState(p, 999, true).freq < 420, 'pitch stays bounded');
  }
  // Slowing to just under a shift point holds the gear; well below it shifts down.
  const sport = ENGINE_PROFILES.sport;
  assert.equal(engineState(sport, sport.gears[1] - 2, false, false, false, 3).gear, 3);
  assert.equal(engineState(sport, sport.gears[1] - 8, false, false, false, 3).gear, 2);
});

test('Audio pass 9: ambience follows the hour of day', async () => {
  const { dayAmbience } = await import('../src/audio/Ambience.js');
  assert.equal(dayAmbience(undefined), null, 'no clock, no change');
  const at = h => dayAmbience(h);
  // Dawn chorus, thin daytime birds, an evening roost, nothing at night.
  assert.ok(at(6.5).birds > 0.9);
  assert.ok(at(12).birds > 0.1 && at(12).birds < 0.3);
  assert.ok(at(17.6).birds > at(12).birds && at(17.6).birds < at(6.5).birds);
  assert.equal(at(22).birds, 0);
  assert.equal(at(3).birds, 0);
  // Cicadas only in the heat of the day.
  assert.equal(at(7).cicadas, 0);
  assert.equal(at(13).cicadas, 1);
  assert.equal(at(18).cicadas, 0);
  // Night insects from dusk to just before dawn.
  assert.equal(at(13).insects, 0);
  assert.equal(at(23).insects, 1);
  assert.equal(at(2).insects, 1);
  assert.equal(at(6).insects, 0);
  // The city is busy by day and quietest in the small hours, with no jumps across midnight.
  assert.equal(at(12).city, 1);
  assert.ok(at(3).city < 0.6);
  for (let h = 0; h < 24; h += 0.1) {
    const a = at(h), b = at((h + 0.1) % 24);
    for (const key of ['birds', 'cicadas', 'insects', 'city']) {
      assert.ok(a[key] >= 0 && a[key] <= 1, `${key} in range at ${h.toFixed(1)}`);
      assert.ok(Math.abs(a[key] - b[key]) < 0.2, `${key} changes smoothly around ${h.toFixed(1)}`);
    }
  }
  assert.deepEqual(at(25), at(1), 'hours wrap');
});

test('Audio pass 10: station and shrine zones, loudest zone wins', async () => {
  const { buildZones, loudestZone, zoneLevel, ZONE_RADIUS } = await import('../src/audio/Ambience.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const zones = buildZones(
    [{ id: 'market', x: 0, z: 0 }, { id: 'unknown', x: 5, z: 5 }],
    [{ id: 'station', x: 151, z: -85, kind: 'station', radius: 60 }, { id: 's01', x: 30, z: 0, kind: 'shrine', radius: 26 },
      { id: 'bad', x: NaN, z: 0, kind: 'shrine' }, { id: 'odd', x: 1, z: 1, kind: 'volcano' }]
  );
  assert.deepEqual(zones.map(z => z.kind), ['market', 'station', 'shrine']);
  assert.equal(zones[0].radius, undefined);
  assert.equal(zones[2].radius, 26);
  assert.deepEqual(buildZones([{ id: 'market', x: 1, z: 2 }]).length, 1, 'extra zones are optional');

  // Right beside the shrine you hear the shrine, even though the market centre is in range too.
  assert.equal(loudestZone(zones, { x: 28, z: 0 }).zone.id, 's01');
  assert.equal(loudestZone(zones, { x: 5, z: 0 }).zone.id, 'market');
  assert.equal(loudestZone(zones, { x: 150, z: -80 }).zone.kind, 'station');
  assert.equal(loudestZone(zones, { x: 400, z: 400 }), null);
  assert.equal(loudestZone(zones, null), null);
  // A shrine is only audible close by: nothing at 30 m, clear at 5 m.
  assert.equal(zoneLevel(30, 26), 0);
  assert.ok(zoneLevel(5, 26) > 0.8);
  assert.ok(ZONE_RADIUS > 26);

  const sound = new SoundManager();
  for (const m of ['playRadioSquelch', 'playShrineFound', 'playStationChime']) {
    assert.equal(typeof sound[m], 'function');
    sound[m](); // safe before audio starts
  }
  sound.setZones([{ id: 'market', x: 0, z: 0 }], [{ id: 'station', x: 9, z: 9, kind: 'station' }]);
  assert.equal(sound.pendingZones.length, 2);
});

test('Audio pass 11: real-street traffic and signals are heard', async () => {
  const { nearbyVehicles, signalsForRider, crossingCue } = await import('../src/audio/Ambience.js');
  // Real-street vehicles carry x/z (polyline lanes); grid-lane vehicles use lane.fixed + s.
  const real = { kinds: [
    { spec: { radius: 0.6, slim: true }, items: [{ lane: { len: 80 }, s: 40, x: 3, z: 4 }, { lane: null, x: 1, z: 1 }] },
    { spec: { radius: 1.2, wide: true }, items: [{ lane: { len: 50 }, s: 10, x: 0, z: 9 }] },
    { spec: { radius: 1.1 }, items: [{ lane: { len: 50 }, s: 10, x: -12, z: 0 }, { lane: { len: 9 }, s: 1 }] },
    { spec: { radius: 1.1 }, items: [{ lane: { vertical: true, fixed: 2, dir: 1 }, s: 15 }] }
  ] };
  const near = nearbyVehicles(null, { x: 0, z: 0 }, 0, [], real, 5);
  assert.deepEqual(near.map(v => [v.kind, Math.round(v.dist)]), [['scooter', 5], ['heavy', 9], ['car', 12], ['car', 15]]);

  // Only the light the rider is facing counts: same direction of travel, not behind.
  const stops = [
    { x: 0, z: 30, dx: 0, dz: 1, state: 'RED' },     // ahead, my approach
    { x: 4, z: 34, dx: -1, dz: 0, state: 'GREEN' },  // cross street
    { x: 0, z: 38, dx: 0, dz: -1, state: 'RED' },    // oncoming approach
    { x: 0, z: -20, dx: 0, dz: 1, state: 'RED' },    // behind me
    { x: 0, z: 300, dx: 0, dz: 1, state: 'RED' }     // far away
  ];
  const mine = signalsForRider(stops, { x: 0, z: 0 }, 0, s => ({ state: s.state, left: 4 }));
  assert.deepEqual(mine, [{ x: 0, z: 30, state: 'RED', timer: 4 }]);
  assert.ok(crossingCue(mine, { x: 0, z: 0 }).interval < 0.5, 'hurried chirp with 4 s of red left');
  // Facing the other way picks the oncoming approach's stop instead.
  const back = signalsForRider(stops, { x: 0, z: 60 }, Math.PI, null);
  assert.deepEqual(back.map(s => s.z), [38]);
  assert.equal(back[0].timer, Infinity);
  assert.deepEqual(signalsForRider(null, { x: 0, z: 0 }), []);
});

test('Audio pass 12: viewing-deck sound starts and stops cleanly', async () => {
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  // Safe before audio has started (menus, tests, muted players).
  const idle = new SoundManager();
  idle.startDeck(3);
  idle.stopDeck();
  assert.equal(idle.deckVoice, undefined);

  // With a (fake) audio context: one voice at a time, everything is told to stop on the way down.
  const stopped = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = kind => ({ kind, gain: param(), frequency: param(), Q: param(), connect() {}, start() {}, stop(t) { stopped.push(kind); } });
  const s = new SoundManager();
  s.initialized = true;
  s.muted = false;
  s.ctx = { currentTime: 10, sampleRate: 8000, createGain: () => node('gain'), createOscillator: () => node('osc'), createBiquadFilter: () => node('filter'),
    createBufferSource: () => node('noise'), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  s.sfxBus = node('bus');
  s.playTone = () => {};
  s.startDeck(3);
  const first = s.deckVoice;
  assert.ok(first && first.nodes.length >= 6, 'motor, ding, wind and city voices');
  s.startDeck(3);
  assert.notEqual(s.deckVoice, first, 'restarting replaces the old voice');
  assert.ok(stopped.length >= first.nodes.length, 'old voice was stopped');
  stopped.length = 0;
  s.stopDeck();
  assert.equal(s.deckVoice, null);
  assert.ok(stopped.includes('noise') && stopped.includes('osc'));
  s.stopDeck(); // second call is a no-op
});

test('Audio pass 13: the soundtrack alternates between two tunes', async () => {
  const { SONGS, SONG_BARS, songIndex, CityPopBGM } = await import('../src/audio/CityPopBGM.js');
  assert.equal(SONGS.length, 2);
  assert.deepEqual([0, SONG_BARS - 1, SONG_BARS, 2 * SONG_BARS, 3 * SONG_BARS + 5].map(songIndex), [0, 0, 1, 0, 1]);
  for (const song of SONGS) {
    for (const part of [song.verse, song.bridge]) {
      assert.equal(part.length, 8, `${song.name}: eight two-bar chords per 16-bar block`);
      for (const c of part) {
        assert.ok(c.root >= 33 && c.root <= 48, 'bass roots stay in the bass register');
        assert.equal(c.chord.length, 4);
        for (const n of c.chord) assert.ok(n >= 48 && n <= 66, 'chord voicing stays in the middle');
      }
    }
    for (const hook of [song.hook, song.hookB]) {
      assert.ok(hook.length >= 8);
      for (const [pos, note] of hook) assert.ok(pos >= 0 && pos < 32 && note >= 67 && note <= 86, `${song.name} hook note in range`);
    }
    assert.equal(song.bass.length, 8);
    assert.ok(song.stabs.every(p => p >= 0 && p < 8));
    assert.ok(song.chase.every(i => song.verse[i]));
  }
  assert.notDeepEqual(SONGS[0].verse.map(c => c.root), SONGS[1].verse.map(c => c.root), 'the tunes really differ');

  // Every step of both tunes at every intensity schedules without touching a missing chord.
  const played = { bass: 0, keys: 0, lead: 0 };
  const bgm = new CityPopBGM(null, null, null);
  for (const m of ['kick', 'snare', 'hat', 'tom', 'crash', 'bell']) bgm[m] = () => {};
  bgm.bass = f => { assert.ok(Number.isFinite(f) && f > 20); played.bass++; };
  bgm.keys = notes => { assert.equal(notes.length, 4); played.keys++; };
  bgm.lead = f => { assert.ok(Number.isFinite(f) && f > 100); played.lead++; };
  for (let lvl = 0; lvl <= 3; lvl++) {
    bgm.intensity = lvl;
    for (let step = 0; step < 2 * SONG_BARS * 8; step++) bgm.playStep(step, step * 0.3, 0.3);
  }
  assert.ok(played.bass > 1000 && played.keys > 500 && played.lead > 200);
});

test('Audio pass 14: engine off on foot, start and stop sounds, car engines when driving one', async () => {
  const { SoundManager, rideTransition, drivenEngineId, engineProfile, engineState, ENGINE_PROFILES } = await import('../src/audio/SoundManager.js');
  assert.equal(rideTransition(undefined, true), null, 'no sound on the first frame');
  assert.equal(rideTransition(true, false), 'mount');
  assert.equal(rideTransition(false, true), 'dismount');
  assert.equal(rideTransition(false, false), null);
  assert.equal(drivenEngineId('scooter'), null);
  assert.equal(drivenEngineId(undefined), null);
  assert.equal(engineProfile(drivenEngineId('taxi')), ENGINE_PROFILES.car);
  assert.equal(engineProfile(drivenEngineId('van')), ENGINE_PROFILES.car);
  assert.equal(engineProfile(drivenEngineId('truck')), ENGINE_PROFILES.truck);
  assert.ok(engineState(ENGINE_PROFILES.truck, 0).freq < engineState(ENGINE_PROFILES.car, 0).freq);
  assert.ok(ENGINE_PROFILES.car.depth < ENGINE_PROFILES.cygnus.depth, 'a car engine is smoother than a single');

  const calls = [];
  const s = new SoundManager();
  s.ctx = { currentTime: 5 };
  s.playMount = id => calls.push(['mount', id]);
  s.playDismount = id => calls.push(['dismount', id]);
  s.lastVehicleType = 'wolf125';
  s.updateRideState(true, null);            // game starts on foot (prologue): silent, engine off
  assert.equal(s.engineOff, true);
  s.updateRideState(false, null);           // get on the scooter
  assert.equal(s.engineOff, false);
  assert.ok(s.engineStartAt > 5, 'idle waits for the starter');
  s.updateRideState(false, null);
  s.updateRideState(true, null);            // get off
  s.updateRideState(false, 'car_taxi');     // take a taxi
  assert.equal(s.engineOverride, 'car_taxi');
  s.updateRideState(true, 'car_taxi', false); // paused: state tracked, no sound
  assert.deepEqual(calls, [['mount', 'wolf125'], ['dismount', 'wolf125'], ['mount', 'car_taxi']]);

  // With the engine off updateEngine silences the engine instead of idling.
  const set = [];
  const param = name => ({ setTargetAtTime: v => set.push([name, v]) });
  const e = new SoundManager();
  e.initialized = true; e.muted = false; e.ctx = { currentTime: 1 };
  e.engineGain = { gain: param('engine') }; e.noiseGain = { gain: param('noise') }; e.whineGain = { gain: param('whine') };
  e.engineOff = true;
  e.updateEngine(0, false, false, false, 'cygnus');
  assert.deepEqual(set, [['engine', 0], ['noise', 0], ['whine', 0]]);
});

test('Audio pass 16: radio stations play arranged patterns', async () => {
  const { technoStep, lofiStep, TECHNO_CYCLE, LOFI_CYCLE } = await import('../src/audio/RadioStations.js');
  const { SoundManager } = await import('../src/audio/SoundManager.js');
  const count = (fn, from, to, type) => { let n = 0; for (let s = from; s < to; s++) n += fn(s).filter(e => e.type === type).length; return n; };
  const bar = b => b * 8;

  // Techno: four-on-the-floor, lead enters at bar 4, breakdown drops the kick, then everything returns.
  assert.equal(count(technoStep, bar(0), bar(1), 'kick'), 4);
  assert.equal(count(technoStep, bar(0), bar(4), 'lead'), 0);
  assert.ok(count(technoStep, bar(4), bar(6), 'lead') >= 8);
  assert.equal(count(technoStep, bar(12), bar(14), 'kick'), 0);
  assert.equal(count(technoStep, bar(12), bar(14), 'riser'), 1);
  assert.equal(count(technoStep, bar(14), bar(16), 'kick'), 8);
  assert.equal(count(technoStep, bar(14), bar(15), 'crash'), 1);
  assert.equal(count(technoStep, 0, TECHNO_CYCLE, 'bass'), TECHNO_CYCLE, 'bass on every step');
  const low = technoStep(bar(4)).find(e => e.type === 'bass').f, high = technoStep(bar(8)).find(e => e.type === 'bass').f;
  assert.ok(Math.abs(high / low - Math.pow(2, 5 / 12)) < 1e-9, 'bass moves up a fourth in the middle section');
  assert.deepEqual(technoStep(TECHNO_CYCLE + 3), technoStep(3), 'cycle repeats');

  // Lo-fi: two chords a bar, lazy backbeat, swung off-beats, a melody that answers itself.
  assert.equal(count(lofiStep, bar(0), bar(1), 'chord'), 2);
  assert.equal(count(lofiStep, bar(0), bar(1), 'kick'), 2);
  assert.equal(count(lofiStep, bar(0), bar(1), 'snare'), 2);
  assert.equal(count(lofiStep, bar(0), bar(1), 'hat'), 8);
  assert.ok(lofiStep(1).find(e => e.type === 'hat').delay > 0 && !lofiStep(2).find(e => e.type === 'hat').delay, 'off-beats are late');
  assert.ok(count(lofiStep, bar(0), bar(4), 'keys') >= 8 && count(lofiStep, bar(4), bar(8), 'keys') >= 8);
  assert.deepEqual(lofiStep(LOFI_CYCLE + 5), lofiStep(5));
  for (let s = 0; s < 128; s++) for (const e of [...technoStep(s), ...lofiStep(s)]) {
    if (e.f !== undefined) assert.ok(e.f > 25 && e.f < 2000, `pitch in range (${e.type})`);
    if (e.notes) assert.equal(e.notes.length, 4);
  }

  // Pattern events must not go through the one-shot repeat guard (which wraps every play* method
  // and would drop all but the first note of each step).
  assert.equal(Object.prototype.hasOwnProperty.call(new SoundManager(), 'radioEvent'), false);
  // Unknown event types and a missing audio context are ignored.
  const s = new SoundManager();
  s.radioEvent({ type: 'kick' }, 0, 0.2);
  s.radioEvent({ type: 'nope' }, 0, 0.2);
});

test('Audio pass 17: train ride sound and positional sounds that coincide', async () => {
  const { SoundManager, railJointTimes } = await import('../src/audio/SoundManager.js');
  const { TRAIN_RIDE_SECONDS } = await import('../src/game/TrainRide.js');
  // Rail joints fit inside the ride, in order, closest together in the middle.
  const joints = railJointTimes(TRAIN_RIDE_SECONDS);
  assert.ok(joints.length >= 4 && joints.length <= 9, `joints in a ${TRAIN_RIDE_SECONDS}s ride: ${joints.length}`);
  assert.ok(joints[0] >= 0.5 && joints[joints.length - 1] < TRAIN_RIDE_SECONDS - 0.4);
  const gaps = joints.slice(1).map((t, i) => t - joints[i]);
  assert.ok(gaps.every(g => g > 0.25 && g < 0.7));
  assert.ok(Math.min(...gaps) < gaps[0], 'faster in the middle than pulling away');
  assert.ok(railJointTimes(10).length > joints.length);
  assert.deepEqual(railJointTimes(0.5), []);

  const s = new SoundManager();
  s.playTrainRide(3); // safe before audio starts
  // Two different positional sounds in the same instant both play; the same one twice does not.
  const played = [];
  const proto = Object.getPrototypeOf(s);
  const bark = proto.playDogBark, meow = proto.playCatMeow;
  proto.playDogBark = function () { played.push('bark'); };
  proto.playCatMeow = function () { played.push('meow'); };
  const fresh = new SoundManager();
  fresh.ctx = { currentTime: 3 };
  fresh.playAt({ x: 1, z: 1 }, 'playDogBark');
  fresh.playAt({ x: 2, z: 2 }, 'playCatMeow');
  fresh.playAt({ x: 3, z: 3 }, 'playDogBark');
  proto.playDogBark = bark; proto.playCatMeow = meow;
  assert.deepEqual(played, ['bark', 'meow']);
});

test('Audio pass 18: resume after interruptions, speech duck, capped raindrops', async () => {
  const { SoundManager, shouldResumeAudio, worldBusLevel, SPEECH_WORLD_DUCK, speechMaxSeconds, RESUME_GESTURES } = await import('../src/audio/SoundManager.js');
  const { rainDropRate, RAIN_DROP_MAX_RATE, RAIN_DROP_PANS, WEATHER_AMBIENCE } = await import('../src/audio/Ambience.js');

  // A stopped clock is restarted only while the page is on screen.
  assert.equal(shouldResumeAudio('suspended', false), true);
  assert.equal(shouldResumeAudio('interrupted', false), true); // iOS after a call or Siri
  assert.equal(shouldResumeAudio('running', false), false);
  assert.equal(shouldResumeAudio('closed', false), false);
  assert.equal(shouldResumeAudio('suspended', true), false);
  assert.ok(RESUME_GESTURES.includes('touchend') && RESUME_GESTURES.includes('pointerdown'));

  const s = new SoundManager();
  assert.equal(s.resumeContext(), false); // safe before audio starts
  let resumed = 0;
  s.ctx = { state: 'interrupted', resume() { resumed++; return Promise.reject(new Error('needs a gesture')); } };
  assert.equal(s.resumeContext(), true); // a refused resume must not throw
  s.ctx.state = 'running';
  assert.equal(s.resumeContext(), false);
  assert.equal(resumed, 1);

  // Voice lines pull the engine and street bed down a little; menus still silence them.
  assert.equal(worldBusLevel(true, false), 1);
  assert.equal(worldBusLevel(true, true), SPEECH_WORLD_DUCK);
  assert.equal(worldBusLevel(false, true), 0);
  assert.ok(SPEECH_WORLD_DUCK >= 0.5 && SPEECH_WORLD_DUCK < 0.9);
  const sets = [];
  const param = (name) => ({ setTargetAtTime(v) { sets.push([name, v]); } });
  const d = new SoundManager();
  d.ctx = { currentTime: 1 };
  d.musicDuck = { gain: param('music') };
  d.worldBus = { gain: param('world') };
  d.duckMusic(true);
  d.duckMusic(false);
  assert.deepEqual(sets, [['music', 0.45], ['world', SPEECH_WORLD_DUCK], ['music', 1], ['world', 1]]);
  assert.ok(speechMaxSeconds('前方路口右轉') > 3 && speechMaxSeconds('x'.repeat(500)) <= 12);

  // Raindrop ticks: light rain is unchanged, a typhoon is capped, and pans are shared.
  assert.equal(rainDropRate(0), 0);
  assert.ok(Math.abs(rainDropRate(WEATHER_AMBIENCE.RAIN_NIGHT.rain) - 13.2) < 1e-9);
  assert.equal(rainDropRate(WEATHER_AMBIENCE.TYPHOON.rain), RAIN_DROP_MAX_RATE);
  assert.ok(RAIN_DROP_PANS.length <= 6 && RAIN_DROP_PANS.some(p => p < 0) && RAIN_DROP_PANS.some(p => p > 0));
});

test('Audio pass 19: the walk-in store has a room tone and audible footsteps', async () => {
  const { SoundManager, footstepBus, SHOP_ROOM_HUM } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  // Indoors the world bus is silent, so steps must use the effects bus.
  assert.equal(footstepBus(true, 'world', 'sfx'), 'sfx');
  assert.equal(footstepBus(false, 'world', 'sfx'), 'world');
  assert.equal(footstepBus(false, null, 'sfx'), null);
  assert.equal(SHOP_ROOM_HUM[0][0], 60); // Taiwan mains
  assert.ok(SHOP_ROOM_HUM.every(([, level]) => level > 0 && level <= 0.03), 'a quiet bed, not a drone');

  const s = new SoundManager();
  s.startShopRoom(); // safe before audio starts
  s.stopShopRoom();
  assert.equal(s.shopRoomVoice ?? null, null);
  // Start and stop cleanly with a stub context; a second start does not stack voices.
  let started = 0, stopped = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ gain: param(), frequency: param(), connect() {}, start() { started++; }, stop() { stopped++; } });
  s.ctx = { currentTime: 0, sampleRate: 44100, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(8) }) };
  s.initialized = true; s.muted = false;
  s.startShopRoom();
  s.startShopRoom();
  assert.equal(started, SHOP_ROOM_HUM.length + 1);
  s.stopShopRoom();
  assert.equal(stopped, started);
  assert.equal(s.shopRoomVoice, null);

  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /startShopRoom/);
  assert.match(main, /stopShopRoom/);
});

test('Audio pass 20: heads-up cues for warnings on the guidance line, refusal sound', async () => {
  const { SoundManager, headsUpKind, headsUpDue, HEADS_UP_CUES, HEADS_UP_REARM_SEC } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  assert.equal(headsUpKind('📸 前方測速照相 · 限速 60'), 'camera');
  assert.equal(headsUpKind('🚸 前方有行人過馬路 · 減速禮讓'), 'people');
  assert.equal(headsUpKind('👮 前方臨檢 · 減速通過，停車受檢有獎金'), 'police');
  assert.equal(headsUpKind('🔴 前方 40m 紅燈 · 停等線前停車'), null); // the crossing chirp covers red lights
  assert.equal(headsUpKind('前方 120m 右轉'), null);
  assert.equal(headsUpKind(''), null);
  // Every warning the game shows has a cue; cues are short.
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const line of main.match(/return '(📸|🚸|👮)[^']*'/gu) || []) assert.ok(headsUpKind(line.slice(8)), line);
  assert.match(main, /updateHeadsUp/);
  for (const cue of Object.values(HEADS_UP_CUES)) assert.ok(cue.every(([f, at, dur]) => f > 200 && at + dur < 0.4));
  // Sounds when a warning appears, not while it stays, not again within the re-arm time.
  assert.equal(headsUpDue('camera', null, undefined, 10), true);
  assert.equal(headsUpDue('camera', 'camera', 10, 11), false);
  assert.equal(headsUpDue('camera', null, 10, 10 + HEADS_UP_REARM_SEC - 1), false);
  assert.equal(headsUpDue('camera', null, 10, 10 + HEADS_UP_REARM_SEC + 1), true);
  assert.equal(headsUpDue('people', 'camera', undefined, 11), true);
  assert.equal(headsUpDue(null, 'camera', 10, 30), false);

  const s = new SoundManager();
  assert.equal(s.updateHeadsUp('📸 前方測速照相'), null); // safe before audio starts
  s.playDeny(); s.playHeadsUp('camera');
  const played = [];
  s.initialized = true; s.muted = false; s.ctx = { currentTime: 5 };
  s.playHeadsUp = (kind) => played.push(kind);
  s.headsUpPrev = null;
  s.updateHeadsUp('📸 前方測速照相');
  s.updateHeadsUp('📸 前方測速照相');
  s.updateHeadsUp('前方 80m 直走');
  s.ctx.currentTime = 6;
  s.updateHeadsUp('📸 前方測速照相'); // flicker inside the re-arm time
  s.updateHeadsUp('🚸 前方有行人過馬路');
  assert.deepEqual(played, ['camera', 'people']);
  const sandbox = fs.readFileSync(new URL('../src/game/TaiwanSandboxSystem.js', import.meta.url), 'utf8');
  assert.match(sandbox, /playDeny/);
});

test('Audio pass 21: two-stage left turn has a heads-up cue and the camera is heard', async () => {
  const { headsUpKind, HEADS_UP_CUES } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  assert.equal(headsUpKind('↰ 前方 40m 要兩段式左轉 · 直走進待轉區停一下'), 'turn');
  assert.ok(HEADS_UP_CUES.turn.length === 2);
  // The four cues differ in pitch or rhythm so they can be told apart.
  const shapes = Object.values(HEADS_UP_CUES).map(c => c.map(([f, at]) => `${Math.round(f)}@${at}`).join(','));
  assert.equal(new Set(shapes).size, shapes.length);
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  // Every warning line that starts with a cue emoji is known to the sound manager.
  for (const m of main.matchAll(/return [`'](📸|🚸|👮|↰)/gu)) assert.ok(headsUpKind(m[1]), m[1]);
  const hook = main.slice(main.indexOf('checkHookTurn(dt, last) {'), main.indexOf('hookTurnAhead(range'));
  assert.match(hook, /playCameraShutter/);
});

test('Audio pass 22: real-district pedestrian fines are heard', async () => {
  const { SoundManager, fineCue } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  // Every fine the real-district traffic can report has a cue.
  const real = fs.readFileSync(new URL('../src/traffic/RealTraffic.js', import.meta.url), 'utf8');
  const reasons = [...real.matchAll(/onFine\?\.\('([^']+)'/g)].map(m => m[1]);
  assert.ok(reasons.length >= 2);
  for (const r of reasons) assert.ok(fineCue(r), r);
  assert.equal(fineCue('【科技執法：未停讓行人穿越道行人】').play, 'playPoliceWhistle');
  assert.equal(fineCue('【重大交通違規：衝撞斑馬線行人！】').play, undefined); // triggerCrash already plays the crash
  assert.equal(fineCue('【科技執法】超速拍照罰單'), null); // sounded where it is issued
  const calls = [];
  const s = new SoundManager();
  s.playPoliceWhistle = () => calls.push('whistle');
  s.speak = (text) => calls.push(text);
  assert.equal(s.soundFine('【科技執法：未停讓行人穿越道行人】'), true);
  assert.equal(s.soundFine('別的'), false);
  assert.deepEqual(calls, ['whistle', '逼逼！未禮讓行人！開單一千二！']);
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /outerTraffic\.onFine = [^\n]*soundFine/);
});

test('Audio pass 23: rival orders sound a cue when the lead changes hands', async () => {
  const { SoundManager, raceLeader, RACE_MARGIN, RACE_CUE_GAP_SEC } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  assert.equal(raceLeader(0.2, 0.1), 'you');
  assert.equal(raceLeader(0.1, 0.2), 'rival');
  assert.equal(raceLeader(0, 0), 'you');
  // Level pegging does not flip the lead: it takes more than the margin.
  assert.equal(raceLeader(0.5, 0.5 + RACE_MARGIN / 2, 'you'), 'you');
  assert.equal(raceLeader(0.5, 0.5 + RACE_MARGIN * 2, 'you'), 'rival');
  assert.equal(raceLeader(0.5 + RACE_MARGIN / 2, 0.5, 'rival'), 'rival');
  assert.equal(raceLeader(0.5 + RACE_MARGIN * 2, 0.5, 'rival'), 'you');
  assert.equal(raceLeader(NaN, 0.2), null);

  const s = new SoundManager();
  assert.equal(s.updateRace(0.1, 0.3), null); // safe before audio starts, still tracks the lead
  assert.equal(s.raceLead, 'rival');
  const cues = [];
  s.initialized = true; s.muted = false; s.ctx = { currentTime: 10 };
  s.raceCue = (lead) => cues.push(lead);
  s.updateRace(null);
  s.updateRace(0.0, 0.0);              // race starts: no cue
  s.updateRace(0.1, 0.3);              // rival pulls ahead
  s.ctx.currentTime = 10.5;
  s.updateRace(0.5, 0.3);              // back in front, but too soon after the last cue
  s.ctx.currentTime = 10.5 + RACE_CUE_GAP_SEC + 1;
  s.updateRace(0.5, 0.9);
  s.ctx.currentTime += RACE_CUE_GAP_SEC + 1;
  s.updateRace(0.95, 0.9);
  s.updateRace(null);                  // order over
  assert.deepEqual(cues, ['rival', 'rival', 'you']);
  assert.equal(s.raceLead, null);

  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /updateRace\?\.\(mine, gm\.rivalProgress\)/);
  assert.match(main, /updateRace\?\.\(null\)/);
  assert.match(main, /raceLead === 'rival'/);
});

test('Audio pass 24: photo mode clicks, a new neighbourhood chimes', async () => {
  const { SoundManager, districtChime } = await import('../src/audio/SoundManager.js');
  const fs = await import('node:fs');
  const one = districtChime(false), all = districtChime(true);
  assert.ok(one.length === 3 && all.length > one.length);
  assert.ok(one.every(([f], i) => i === 0 || f > one[i - 1][0]), 'rises');
  assert.ok(all[all.length - 1][1] < 0.8, 'short enough not to cover the next line');
  new SoundManager().playDistrictFound(true); // safe before audio starts
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const save = main.slice(main.indexOf('  savePhoto() {'), main.indexOf('  savePhoto() {') + 300);
  assert.match(save, /playCameraShutter/);
  assert.match(main, /districtDiscovery\.onMessage = [^\n]*playDistrictFound/);
  // The discovery message that marks the whole district starts with the party emoji the chime keys on.
  const outer = fs.readFileSync(new URL('../src/game/OuterChallenges.js', import.meta.url), 'utf8');
  assert.match(outer, /onMessage\?\.\(all \? `🎉/u);
});

test('Audio pass 25: room tones for places to walk into, stingers for new activities', async () => {
  const { SoundManager, ROOM_TONES, roomTone, EVENT_CUES } = await import('../src/audio/SoundManager.js');
  for (const kind of ['store', 'temple', 'arcade', 'teahouse', 'garage', 'station']) assert.ok(ROOM_TONES[kind], kind);
  // Quiet beds: every level stays low, and small sounds are sparse.
  for (const [kind, def] of Object.entries(ROOM_TONES)) {
    assert.ok(def.hum.every(([f, level]) => f >= 40 && level <= 0.03), kind);
    assert.ok(def.air.level <= 0.03 && def.air.lp > def.air.hp, kind);
    if (def.event) assert.ok(def.event.level <= 0.04 && def.event.every[0] >= 1 && def.event.every[1] > def.event.every[0], kind);
  }
  assert.equal(roomTone('nowhere').kind, 'store'); // unknown places fall back
  assert.equal(roomTone('temple').kind, 'temple');
  for (const kind of ['start', 'success', 'fail']) assert.ok(EVENT_CUES[kind].notes.length >= 2);
  assert.ok(EVENT_CUES.success.notes.at(-1)[0] > EVENT_CUES.success.notes[0][0], 'success rises');
  assert.ok(EVENT_CUES.fail.notes.at(-1)[0] < EVENT_CUES.fail.notes[0][0], 'fail falls');

  const s = new SoundManager();
  s.startRoom('temple'); s.updateRoom(1); s.stopRoom(); s.playEventCue('success'); // safe before audio starts
  let started = 0, stopped = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ gain: param(), frequency: param(), connect() {}, start() { started++; }, stop() { stopped++; } });
  s.ctx = { currentTime: 0, sampleRate: 44100, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(8) }) };
  s.initialized = true; s.muted = false;
  s.startRoom('temple');
  assert.equal(s.shopRoomVoice.kind, 'temple');
  const bed = started;
  s.startRoom('temple');                 // same room again: nothing new
  assert.equal(started, bed);
  assert.equal(s.updateRoom(1), false);  // not yet time for the bowl
  assert.equal(s.updateRoom(20), true);
  assert.equal(started, bed + ROOM_TONES.temple.event.notes.length);
  s.startRoom('arcade');                 // walking into another kind replaces the first
  assert.equal(s.shopRoomVoice.kind, 'arcade');
  s.stopRoom();
  assert.equal(s.shopRoomVoice, null);
  assert.equal(s.updateRoom(60), false);
  s.startShopRoom();                     // the store keeps working through the old name
  assert.equal(s.shopRoomVoice.kind, 'store');
  s.stopShopRoom();
});

test('Audio pass 26: far-away street sounds that place the street in Taiwan', async () => {
  const { DISTANT_EVENTS, TAIWAN_STREET_EVENTS, distantEventWeights, pickDistantEvent, garbageTruckPhrase, AMBULANCE_TONES } = await import('../src/audio/Ambience.js');
  const kindsAt = (h) => distantEventWeights(h).map(e => e.kind);
  // Garbage trucks come in the evening, the ice-cream horn in the afternoon, shutters at opening and closing.
  assert.ok(kindsAt(19).includes('garbage') && !kindsAt(10).includes('garbage') && !kindsAt(2).includes('garbage'));
  assert.ok(kindsAt(15).includes('bapu') && !kindsAt(21).includes('bapu'));
  assert.ok(kindsAt(8).includes('shutter') && kindsAt(21).includes('shutter') && !kindsAt(14).includes('shutter'));
  assert.ok(!kindsAt(3).includes('firecrackers') && !kindsAt(3).includes('airbrake'));
  for (const h of [0, 3, 8, 13, 19, 23.5, undefined]) for (const k of ['horn', 'scooter', 'dog', 'ambulance']) assert.ok(kindsAt(h).includes(k), `${k} at ${h}`);
  for (const k of TAIWAN_STREET_EVENTS) assert.ok(DISTANT_EVENTS.some(e => e.kind === k), k);
  // The pick covers the whole 0..1 range and every open kind can come up.
  for (const h of [3, 9, 15, 19]) {
    const seen = new Set();
    for (let i = 0; i <= 1000; i++) seen.add(pickDistantEvent(i / 1000, h));
    assert.deepEqual([...seen].sort(), kindsAt(h).sort(), `hour ${h}`);
  }
  assert.equal(pickDistantEvent(0, 12), 'horn');
  assert.ok(pickDistantEvent(1, 12));
  // Ordinary traffic still dominates: the special sounds are occasional.
  for (const h of [9, 15, 19]) {
    const list = distantEventWeights(h), total = list.reduce((a, e) => a + e.weight, 0);
    const special = list.filter(e => TAIWAN_STREET_EVENTS.includes(e.kind)).reduce((a, e) => a + e.weight, 0);
    assert.ok(special / total > 0.1 && special / total < 0.4, `hour ${h}: ${special}/${total}`);
  }
  const phrase = garbageTruckPhrase();
  assert.equal(phrase.length, 9);
  assert.ok(Math.abs(phrase[0][0] - 659.25) < 0.01 && Math.abs(phrase[8][0] - 440) < 0.01);
  assert.ok(phrase.every(([, at], i) => i === 0 || at > phrase[i - 1][1]));
  assert.ok(AMBULANCE_TONES[1] > AMBULANCE_TONES[0]);
});
