// The short cut-scene between two counties when the rider takes the train.
// Pure timing: the screen closes, the county is swapped while nothing is visible,
// then the screen opens on the new place.
export const TRAIN_RIDE = { close: 0.45, travel: 2.1, open: 0.6 };
export const TRAIN_RIDE_SECONDS = TRAIN_RIDE.close + TRAIN_RIDE.travel + TRAIN_RIDE.open;

export function rideCaption(fromStation, toStation) {
  return `${fromStation} → ${toStation}`;
}

export class TrainRide {
  constructor() {
    this.active = false;
    this.t = 0;
    this.to = null;
    this.swapped = false;
  }

  start(to) {
    if (this.active || !to) return false;
    this.active = true;
    this.t = 0;
    this.to = to;
    this.swapped = false;
    return true;
  }

  // How much of the view the curtain hides, 0 (open) to 1 (closed).
  get cover() {
    if (!this.active) return 0;
    const { close, travel, open } = TRAIN_RIDE;
    if (this.t < close) return this.t / close;
    if (this.t < close + travel) return 1;
    return Math.max(0, 1 - (this.t - close - travel) / open);
  }

  // Returns { swap, done }: `swap` is the destination exactly once, as soon as the
  // screen is fully covered; `done` is true on the frame the ride ends.
  update(dt) {
    if (!this.active) return { swap: null, done: false };
    this.t += Math.max(0, dt);
    let swap = null;
    if (!this.swapped && this.t >= TRAIN_RIDE.close) {
      this.swapped = true;
      swap = this.to;
    }
    const done = this.t >= TRAIN_RIDE_SECONDS;
    if (done) this.active = false;
    return { swap, done };
  }
}
