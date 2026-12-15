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
