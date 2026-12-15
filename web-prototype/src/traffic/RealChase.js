import { pathLength, pointAt, project } from '../game/RoutePlanner.js';

// The police cruiser on a real-street district. The old cruiser only knew the
// straight main avenue; here it drives the street route to the rider, planned
// again every moment so it follows turns into side streets and alleys.
//
//   plan(from, to)  -> [{x, z}, ...] street route or null (the game's RoutePlanner)
//   nearestRoad(x, z) -> { x, z, dx, dz } closest point on a road and the road's direction
//   isRoad(x, z)    -> is this point on a carriageway
export class RealChase {
  constructor({ plan, nearestRoad, isRoad, replanEvery = 0.5 }) {
    this.plan = plan;
    this.nearestRoad = nearestRoad;
    this.isRoad = isRoad;
    this.replanEvery = replanEvery;
    this.pos = { x: 0, z: 0 };
    this.heading = 0;
    this.path = null;
    this.s = 0;
    this.timer = 0;
  }

  // Pull out behind the rider: back along the road they are on, as far as
  // `gap` metres where the road allows, never in front of them.
  begin(rider, gap = 32) {
    const near = this.nearestRoad(rider.x, rider.z);
    const fx = Math.sin(rider.heading), fz = Math.cos(rider.heading);
    let spot = { x: rider.x - fx * 12, z: rider.z - fz * 12 };
    if (near) {
      // Road direction pointing away behind the rider.
      const sign = near.dx * fx + near.dz * fz >= 0 ? -1 : 1;
      for (let d = gap; d >= 10; d -= 4) {
        const x = near.x + near.dx * sign * d, z = near.z + near.dz * sign * d;
        if (this.isRoad(x, z)) { spot = { x, z }; break; }
      }
    }
    this.pos = spot;
    this.heading = Math.atan2(rider.x - spot.x, rider.z - spot.z);
    this.path = null;
    this.timer = 0;
    return this.pos;
  }

  // Advance `speed * dt` metres along the route to the rider.
  // Returns { x, z, heading, dist, route } with dist = straight-line metres to
  // the rider and route = metres left by street (Infinity when no way through).
  update(dt, rider, speed) {
    this.timer -= dt;
    if (!this.path || this.timer <= 0) {
      this.timer = this.replanEvery;
      const path = this.plan(this.pos, rider);
      if (path && path.length > 1) { this.path = path; this.s = project(path, this.pos).s; }
      else if (!path) this.path = null;
    }
    if (this.path) {
      this.s = Math.min(pathLength(this.path), this.s + speed * dt);
      const p = pointAt(this.path, this.s);
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
      if (dx * dx + dz * dz > 1e-6) {
        const want = Math.atan2(dx, dz);
        const turn = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
        this.heading += turn * Math.min(1, dt * 8);
      }
      this.pos = { x: p.x, z: p.z };
    }
    const dist = Math.hypot(rider.x - this.pos.x, rider.z - this.pos.z);
    const route = this.path ? Math.max(dist, pathLength(this.path) - this.s) : Infinity;
    return { x: this.pos.x, z: this.pos.z, heading: this.heading, dist, route };
  }
}

// Riding against a one-way street: true when the rider is on a one-way road,
// moving, and pointed more or less against its direction.
export function ridingWrongWay(near, heading, speedKmh) {
  if (!near || !near.oneway || speedKmh < 15 || near.dist > near.half) return false;
  return near.dx * Math.sin(heading) + near.dz * Math.cos(heading) < -0.7;
}
