// Keeps the frame rate up on slow GPUs (phones, laptops on battery) by rendering
// at a lower pixel ratio when frames run long, and stepping back up once there
// is headroom. Fill rate is usually what limits this game on such devices.
const SLOW_FRAME = 1 / 45;   // average above this: drop a step
const FAST_FRAME = 1 / 57;   // average below this: try a step up
const DROP_AFTER = 1.5;      // seconds of sustained slowness before dropping
const RAISE_AFTER = 5;       // seconds of headroom before raising (avoids flip-flopping)
const MIN_RATIO = 0.6;

export function ratioSteps(deviceRatio) {
  const top = Math.min(deviceRatio || 1, 2);
  const steps = [top];
  for (const r of [1.5, 1.25, 1, 0.85, 0.75, MIN_RATIO]) if (r < top - 0.01) steps.push(r);
  return steps;
}

export class AdaptiveResolution {
  constructor(deviceRatio, { enabled = true } = {}) {
    this.steps = ratioSteps(deviceRatio);
    this.index = 0;
    this.enabled = enabled;
    this.avg = 1 / 60;
    this.slowFor = 0;
    this.fastFor = 0;
    this.cooldown = 2; // ignore the first frames: shader compiles and asset uploads
  }

  get ratio() { return this.enabled ? this.steps[this.index] : this.steps[0]; }
  // Share of full resolution, for the settings label.
  get percent() { return Math.round((this.ratio / this.steps[0]) * 100); }

  setEnabled(on) {
    this.enabled = on;
    this.slowFor = this.fastFor = 0;
    this.cooldown = 2;
    return this.ratio;
  }

  // Feed the real (uncapped) frame time. Returns the new pixel ratio when it changes, else null.
  sample(frameSeconds) {
    if (!this.enabled) return null;
    // Seconds-long gaps are tab switches; clamp the rest so one GC pause or
    // shader compile weighs no more than a slow frame.
    if (!(frameSeconds > 0) || frameSeconds > 2) return null;
    frameSeconds = Math.min(frameSeconds, 0.25);
    this.avg += (frameSeconds - this.avg) * 0.08;
    if (this.cooldown > 0) { this.cooldown -= frameSeconds; return null; }
    if (this.avg > SLOW_FRAME) { this.slowFor += frameSeconds; this.fastFor = 0; }
    else if (this.avg < FAST_FRAME) { this.fastFor += frameSeconds; this.slowFor = 0; }
    else { this.slowFor = 0; this.fastFor = 0; }
    let next = this.index;
    if (this.slowFor > DROP_AFTER && this.index < this.steps.length - 1) next++;
    else if (this.fastFor > RAISE_AFTER && this.index > 0) next--;
    if (next === this.index) return null;
    this.index = next;
    this.slowFor = this.fastFor = 0;
    this.cooldown = 1; // let the new resolution settle before judging it
    return this.steps[next];
  }
}
