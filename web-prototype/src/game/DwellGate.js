// DwellGate.js - "stop here and something opens": true once after the player
// has stood nearly still inside a circle; re-arms when they leave it.
export class DwellGate {
  constructor(zone, { seconds = 0.8, maxKmh = 4 } = {}) {
    this.zone = zone; // { x, z, r }
    this.seconds = seconds;
    this.maxKmh = maxKmh;
    this.dwell = 0;
    this.armed = true;
  }
  inZone(pos) {
    return Math.hypot(pos.x - this.zone.x, pos.z - this.zone.z) < this.zone.r;
  }
  // Returns true on the frame it should open by itself.
  update(dt, pos, speedKmh) {
    if (!this.inZone(pos)) { this.dwell = 0; this.armed = true; return false; }
    if (!this.armed) return false;
    this.dwell = speedKmh < this.maxKmh ? this.dwell + dt : 0;
    if (this.dwell < this.seconds) return false;
    this.armed = false; // must leave the circle before it opens by itself again
    this.dwell = 0;
    return true;
  }
}
