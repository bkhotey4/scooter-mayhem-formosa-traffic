// Ah-Qiang's riding during the race. He still rides the clock (he is where
// the countdown says he should be), but like a real rider: he swerves around
// whatever is in his lane, brakes for a red light, looks, then runs it
// (his crew's own line is 「紅燈我都不用等的啦！」; a full red would cost him
// the race), and speeds up afterwards to get back on the clock.
// North is -z; the race runs from a larger z to a smaller one.

// His lane, toward the centre line, the kerb, then (last resort) the oncoming side.
const LANES = [3, 1.1, 4.9, -1.2, -3.2];
const GIVE_UP_LAG = 30;           // this far behind the clock he squeezes through anything
const LOOK_AHEAD = 14;            // metres he watches for something in the way
const CLEAR_WIDTH = 1.7;          // closer than this sideways counts as in the way
const STOP_BEFORE = 9;            // the stop line sits this far south of a signal
const RED_PAUSE = 0.8;            // seconds he stops to look before running a red

export function createPacer(start) {
  return { x: start.x, z: start.z, speed: 0, lane: LANES[0], redWait: 0, ran: new Set(), stopped: false };
}

function laneClear(laneX, z, blockers) {
  return !blockers.some(b => z - b.z > -2 && z - b.z < LOOK_AHEAD && Math.abs(b.x - laneX) < CLEAR_WIDTH);
}

// Nothing beside him between where he is and the lane he wants.
function pathClear(p, laneX, blockers) {
  const lo = Math.min(p.x, laneX) - 1.2, hi = Math.max(p.x, laneX) + 1.2;
  return !blockers.some(b => Math.abs(p.z - b.z) < 3 && b.x > lo && b.x < hi && Math.abs(b.x - p.x) > 0.01);
}

// One frame. `clockZ` is where the countdown puts him, `base` the speed that
// exactly rides the clock, blockers are { x, z }, signals { z, state }.
export function stepPacer(p, dt, { clockZ, finishZ, base, blockers = [], signals = [] }) {
  const lag = p.z - clockZ; // metres behind the clock
  let v = Math.min(base * 2.4, Math.max(0, base + lag * 0.9));

  // Something ahead in this lane: move over; if every lane is shut, slow down
  // behind it. Far behind the clock he squeezes through rather than lose on a jam.
  if (!laneClear(p.lane, p.z, blockers)) {
    const free = LANES.find(l => laneClear(l, p.z, blockers) && pathClear(p, l, blockers));
    if (free !== undefined) p.lane = free;
    else if (lag < GIVE_UP_LAG) {
      const gap = Math.min(...blockers.filter(b => p.z - b.z > 0 && Math.abs(b.x - p.x) < CLEAR_WIDTH).map(b => p.z - b.z), LOOK_AHEAD);
      v = Math.min(v, Math.max(0, (gap - 3) * 1.4));
    }
  } else if (p.lane !== LANES[0] && laneClear(LANES[0], p.z, blockers) && pathClear(p, LANES[0], blockers)) {
    p.lane = LANES[0];
  }

  // Whatever is right in front of the wheel (a pedestrian crossing, a car he
  // is still pulling out from behind): brake instead of riding into it.
  if (lag < GIVE_UP_LAG) {
    for (const b of blockers) {
      const dz = p.z - b.z;
      if (dz > 0 && dz < 5 && Math.abs(b.x - p.x) < 1.25) v = Math.min(v, Math.max(0, (dz - 2.2) * 2));
    }
  }

  // Red or yellow ahead: brake to the stop line, look, then go.
  p.stopped = false;
  for (const s of signals) {
    if (s.state === 'GREEN' || p.ran.has(s.z)) continue;
    const toLine = p.z - (s.z + STOP_BEFORE);
    if (toLine < -1 || toLine > 16) continue;
    if (toLine > 0.6) { v = Math.min(v, toLine * 1.6 + 0.4); continue; }
    p.redWait += dt;
    p.stopped = true;
    v = 0;
    if (p.redWait >= RED_PAUSE) { p.ran.add(s.z); p.redWait = 0; }
  }

  // Speed changes are eased so he doesn't teleport between paces.
  p.speed += Math.max(-base * 6 * dt, Math.min(base * 4 * dt, v - p.speed));
  if (v === 0 && p.stopped) p.speed = 0;
  p.z = Math.max(finishZ, p.z - p.speed * dt);
  const side = p.lane - p.x;
  p.x += Math.sign(side) * Math.min(Math.abs(side), 4.5 * dt);
  return p;
}
