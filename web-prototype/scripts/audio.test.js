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
