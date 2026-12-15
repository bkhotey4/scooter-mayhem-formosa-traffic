// Minimal HUD: while riding, only destination, timer, speed and radar stay up.
// Everything else appears when it changes or matters, then fades out again.

export const FOCUS_SECONDS = {
  money: 4,        // after earnings change
  cargo: 5,        // after the cargo takes damage
  shiftStart: 6,   // when a shift begins
  shiftChange: 4,  // when the daily challenge moves
  keyHint: 10      // keyboard hint at the start of a ride
};
export const CARGO_ALWAYS_BELOW = 50;  // % — badly damaged cargo stays visible
export const SHIFT_ALWAYS_BELOW = 60;  // seconds left on the shift
export const RING_NEAR_METRES = 150;   // distance to the ring-race start

export class HudFocus {
  constructor() {
    this.timers = {};
    this.last = {};
    this.rideTime = 0;
  }

  bump(key, seconds) {
    this.timers[key] = Math.max(this.timers[key] || 0, seconds);
  }

  // s: { riding, earnings, cargoPct, shiftActive, shiftRemaining, shiftGoal, ringActive, ringDist }
  // Returns which optional panels should be visible this frame.
  update(dt, s) {
    for (const k of Object.keys(this.timers)) this.timers[k] = Math.max(0, this.timers[k] - dt);
    const last = this.last;

    if (last.earnings !== undefined && s.earnings !== last.earnings) this.bump('money', FOCUS_SECONDS.money);
    if (last.cargoPct !== undefined && s.cargoPct < last.cargoPct - 0.5) this.bump('cargo', FOCUS_SECONDS.cargo);
    if (s.shiftActive && !last.shiftActive) this.bump('shift', FOCUS_SECONDS.shiftStart);
    if (s.shiftActive && last.shiftGoal !== undefined && s.shiftGoal !== last.shiftGoal) this.bump('shift', FOCUS_SECONDS.shiftChange);

    this.rideTime = s.riding ? this.rideTime + dt : 0;
    this.last = { earnings: s.earnings, cargoPct: s.cargoPct, shiftActive: s.shiftActive, shiftGoal: s.shiftGoal };

    return {
      money: this.timers.money > 0,
      cargo: this.timers.cargo > 0 || s.cargoPct < CARGO_ALWAYS_BELOW,
      shift: !!s.shiftActive && (this.timers.shift > 0 || s.shiftRemaining <= SHIFT_ALWAYS_BELOW),
      ring: !!s.ringActive || s.ringDist < RING_NEAR_METRES,
      keyHint: s.riding && this.rideTime < FOCUS_SECONDS.keyHint
    };
  }
}

// One centre-screen notice at a time; the rest wait their turn.
export class NoticeLane {
  constructor({ maxQueue = 3, gap = 0.15, schedule = (fn, ms) => setTimeout(fn, ms) } = {}) {
    this.queue = [];
    this.busy = false;
    this.maxQueue = maxQueue;
    this.gap = gap;
    this.schedule = schedule;
  }

  // show(): put the notice up; hide(): take it down; seconds: how long it stays.
  push({ show, hide, seconds }) {
    this.queue.push({ show, hide, seconds });
    // Oldest waiting notices go first when the lane is backed up.
    while (this.queue.length > this.maxQueue) this.queue.shift();
    if (!this.busy) this.next();
  }

  next() {
    const n = this.queue.shift();
    if (!n) { this.busy = false; return; }
    this.busy = true;
    n.show();
    this.schedule(() => {
      n.hide?.();
      this.schedule(() => this.next(), this.gap * 1000);
    }, n.seconds * 1000);
  }
}
