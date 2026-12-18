import * as THREE from 'three';
import { bakeModel } from './OuterTraffic.js';
import { scooterGeometry, personGeometry, SCOOTER_COLORS, SHIRT_COLORS } from '../city/CityDressing.js';
import { lanePoint, pointAt, walkPhase } from '../city/real/RealMapData.js';

// Ambient traffic for a real-street district. Vehicles follow the real road
// centre lines (curves included) on the right-hand side and carry on into a
// connecting road at each end. Every kind is one InstancedMesh, and only the
// ones near the player are drawn. Same interface as OuterTraffic.
const SPAWN_GAP = 110;
const STOP_DISTANCE = 9;
const DRAW_RANGE = 170;
const FOLLOW_GAP = 7.5;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

// For every lane, the lanes a vehicle can carry on into from its end.
export function linkLanes(lanes) {
  lanes.forEach(l => {
    l.len = l.road.len;
    l.start = lanePoint(l, 0);
    l.end = lanePoint(l, l.len);
  });
  for (const a of lanes) {
    // A lane can be joined at its start or part-way along (a side street meeting an avenue).
    a.next = [];
    for (const b of lanes) {
      if (b === a || (b.road === a.road && b.dir !== a.dir)) continue;
      let best = null;
      for (let s = 0; s <= b.len - 12; s += 3) {
        const p = lanePoint(b, s), d = Math.hypot(p.x - a.end.x, p.z - a.end.z);
        if (d < 8 && (!best || d < best.d)) best = { d, s, p };
      }
      if (best && best.p.dx * a.end.dx + best.p.dz * a.end.dz > -0.2) a.next.push({ lane: b, s: best.s });
    }
    a.back = lanes.find(b => b.road === a.road && b.dir === -a.dir) || null;
  }
  return lanes;
}

// Moves a rail { lane, s, minWidth } on by `dist` metres, carrying on into a
// following lane at the end (wide enough for the actor; a U-turn onto the
// opposite lane when the street just ends). Returns the new lanePoint.
export function advanceRail(rail, dist, random = Math.random) {
  rail.s += dist;
  rail.speed = dist; // metres this step: lets traffic behind keep its distance
  for (let guard = 0; rail.s > rail.lane.len && guard < 8; guard++) {
    const over = rail.s - rail.lane.len;
    const options = rail.lane.next.filter(n => n.lane.road.w >= (rail.minWidth || 0));
    const next = options.length ? options[Math.floor(random() * options.length) % options.length] : null;
    rail.lane = next ? next.lane : (rail.lane.back || rail.lane);
    rail.s = (next ? next.s : 0) + over;
  }
  if (rail.s > rail.lane.len) rail.s = 0;
  return lanePoint(rail.lane, rail.s);
}

// Obstacles a lane's traffic has to pass: [{ s, edge }] with s along the lane and
// edge = how far right of the road's centre line (in the lane's direction) is still free.
export function laneBlocks(lane, obstacles, clearance = 0.5) {
  const out = [], road = lane.road;
  for (const o of obstacles) {
    let best = null;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / len2));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(o.x - px, o.z - pz);
      if (d > road.w / 2 + 1 || (best && d >= best.d)) continue;
      const len = Math.sqrt(len2);
      best = { d, s: road.cum[i - 1] + len * t, right: ((o.x - px) * -dz + (o.z - pz) * dx) / len };
    }
    if (!best) continue;
    const lateral = best.right * lane.dir; // right of travel in this lane's direction
    if (lateral < lane.offset - 0.5) continue; // it is on the other side of this lane
    out.push({ s: lane.dir > 0 ? best.s : road.len - best.s, edge: lateral - o.r - clearance });
  }
  return out;
}

export class RealTraffic {
  constructor(scene, factory, { lanes = [], roads = [], isBlocked = null, signalStops = [], obstacles = [], crossings = [], start = { x: 0, z: 0 }, vehicles = 66, scooters = 54, walkers = 90, crossers = 26 } = {}) {
    this.scene = scene;
    this.rand = rng(20261215);
    this.lanes = linkLanes(lanes.filter(l => l.road.len >= 40));
    // Weight busy roads so the avenues carry most of the traffic.
    this.pool = this.lanes.flatMap(l => Array(l.road.kind === 'primary' || l.road.kind === 'secondary' ? 5 : l.road.kind === 'tertiary' ? 3 : 1).fill(l));
    this.onCombo = null;
    this.onFine = null; // (reason, amount, heat): crossing rules, see updateCrossers
    this.guests = []; // rails of street actors sharing the lanes (TrafficSystem.putOnRails)
    // Things standing in the carriageway (double-parked vans, taxis): each lane
    // notes where they are so its traffic can pull out round them.
    for (const lane of this.lanes) lane.blocks = laneBlocks(lane, obstacles);
    // Stop lines each lane meets, as distances along the lane.
    for (const lane of this.lanes) {
      lane.stops = signalStops.filter(st => st.road === lane.road && st.dir === lane.dir)
        .map(st => ({ s: lane.dir > 0 ? st.s : lane.road.len - st.s, stop: st }));
    }
    this.tmp = new THREE.Object3D();

    const vehicleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 });
    const headlight = factory.materials.headlight;
    const models = [
      { geo: bakeModel(factory.createTaxi(), headlight), speed: [8, 12], radius: 1.1, length: 2.1 },
      { geo: bakeModel(factory.createAlphardVan(), headlight), speed: [7, 11], radius: 1.2, length: 2.4 },
      { geo: bakeModel(factory.createBlueTruck(), headlight), speed: [6, 9], radius: 1.2, length: 2.3, wide: true }
    ];
    this.kinds = [];
    const perModel = Math.ceil(vehicles / models.length);
    for (const m of models) this.kinds.push(this.makeKind(m.geo, vehicleMat, perModel, m));
    const scooterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    this.kinds.push(this.makeKind(scooterGeometry(), scooterMat, scooters, { speed: [7, 11], radius: 0.6, length: 1, tinted: SCOOTER_COLORS, slim: true }));
    for (const kind of this.kinds) for (const v of kind.items) this.spawn(v, kind, null);
    // Headlight carriers for the night lights (game/NightLights.js): every vehicle and scooter.
    this.lit = this.kinds.flatMap(kind => kind.items.map(v => ({ v, width: kind.spec.slim ? 0.65 : 1.2, nose: kind.spec.length || 1 })));

    // Pedestrians walk the pavements of the wider streets, there and back.
    this.paths = [];
    for (const road of roads) {
      if (road.elevated || road.len < 50 || !['primary', 'secondary', 'tertiary'].includes(road.kind)) continue;
      for (const side of [1, -1]) {
        const offset = side * (road.w / 2 + (road.kind === 'tertiary' ? 1.2 : 2.3));
        // Keep only the stretches that are free of buildings and other roads.
        let from = null;
        for (let s = 4; s <= road.len - 4; s += 3) {
          const p = pointAt(road, s), x = p.x - p.dz * offset, z = p.z + p.dx * offset;
          const blocked = isBlocked?.(x, z) || s + 3 > road.len - 4;
          if (!blocked && from === null) from = s;
          if (blocked && from !== null) { if (s - from > 30) this.paths.push({ road, offset, from, to: s - 3 }); from = null; }
        }
      }
    }
    const person = personGeometry();
    const personMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const count = this.paths.length ? walkers : 0;
    // People who use the signalled crossings: they wait at the kerb and cross on the walk phase.
    this.crossers = [];
    for (let i = 0; i < (crossings.length ? crossers : 0); i++) {
      const crossing = crossings[Math.floor(this.rand() * crossings.length)];
      const t = this.rand() < 0.5 ? 0 : 1;
      this.crossers.push({
        crossing, t, dir: t ? -1 : 1, state: 'wait', timer: this.rand() * 12, speed: 1.2 + this.rand() * 0.3, phase: this.rand() * 6,
        side: (this.rand() - 0.5) * 2.2, color: new THREE.Color(SHIRT_COLORS[Math.floor(this.rand() * SHIRT_COLORS.length)]), x: 0, z: 0
      });
    }
    this.shirts = new THREE.InstancedMesh(person.shirt, personMat, Math.max(1, count + this.crossers.length));
    this.bodies = new THREE.InstancedMesh(person.rest, personMat, Math.max(1, count + this.crossers.length));
    this.walkers = [];
    this.walkerColors = [];
    for (let i = 0; i < count; i++) {
      const path = this.paths[Math.floor(this.rand() * this.paths.length)];
      this.walkers.push({ path, s: path.from + this.rand() * (path.to - path.from), speed: (this.rand() < 0.5 ? -1 : 1) * (1 + this.rand() * 0.6), phase: this.rand() * 6 });
      this.walkerColors.push(new THREE.Color(SHIRT_COLORS[Math.floor(this.rand() * SHIRT_COLORS.length)]));
      this.shirts.setColorAt(i, this.walkerColors[i]);
    }
    for (const mesh of [this.shirts, this.bodies]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.name = 'realWalkers';
      scene.add(mesh);
    }
    this.update(0, { x: start.x, z: start.z, speed: 0, controller: null });
  }

  makeKind(geo, material, count, spec) {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = 'realTraffic';
    const colors = spec.tinted ? Array.from({ length: count }, () => new THREE.Color(spec.tinted[Math.floor(this.rand() * spec.tinted.length)])) : null;
    if (colors) colors.forEach((c, i) => mesh.setColorAt(i, c));
    this.scene.add(mesh);
    const items = Array.from({ length: count }, () => ({ lane: null, s: 0, speed: 0, cruise: 0, weave: false, x: 0, z: 0, heading: 0, side: 0 }));
    return { mesh, spec, items, colors };
  }

  place(v) {
    const p = lanePoint(v.lane, v.s);
    // Scooters keep to the right of their lane; everyone eases left round a parked obstacle.
    let side = v.side;
    for (const b of v.lane.blocks) {
      const near = 1 - Math.abs(b.s - v.s) / 16;
      if (near <= 0) continue;
      const over = v.lane.offset + side + (v.half || 0.9) - b.edge;
      if (over > 0) side -= over * near * near * (3 - 2 * near);
    }
    v.x = p.x - p.dz * side; v.z = p.z + p.dx * side; v.heading = p.heading; v.dx = p.dx; v.dz = p.dz;
  }

  spawn(v, kind, player) {
    if (!this.pool.length) return;
    for (let tries = 0; tries < 14; tries++) {
      const lane = this.pool[Math.floor(this.rand() * this.pool.length)];
      if (kind.spec.wide && lane.road.w < 6) continue; // trucks stay out of the narrow lanes
      const s = this.rand() * lane.len;
      v.lane = lane; v.s = s;
      v.half = kind.spec.slim ? 0.45 : kind.spec.radius * 0.85;
      v.side = kind.spec.slim ? Math.min(1.1, lane.road.w / 6) * (0.3 + this.rand() * 0.7) : 0;
      this.place(v);
      if (player && Math.hypot(v.x - player.x, v.z - player.z) < SPAWN_GAP) continue;
      const slow = lane.road.w < 6.5 ? 0.6 : 1;
      v.cruise = (kind.spec.speed[0] + this.rand() * (kind.spec.speed[1] - kind.spec.speed[0])) * slow;
      v.speed = v.cruise;
      return;
    }
  }

  // Solid boxes for the cars and circles for the walkers near (x, z), so the
  // player cannot ride or walk through them (see physics/SolidBodies.js).
  collectSolids(x, z, range, boxes, circles) {
    for (const kind of this.kinds) {
      if (!kind.footprint) {
        const geo = kind.mesh.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        kind.footprint = {
          hx: Math.min(1.6, (bb.max.x - bb.min.x) / 2), hz: Math.min(6.5, (bb.max.z - bb.min.z) / 2),
          ox: (bb.max.x + bb.min.x) / 2, oz: (bb.max.z + bb.min.z) / 2
        };
      }
      const fp = kind.footprint;
      for (const v of kind.items) {
        if (!v.lane || Math.abs(v.x - x) > range + fp.hz || Math.abs(v.z - z) > range + fp.hz) continue;
        const c = Math.cos(v.heading), s = Math.sin(v.heading);
        boxes.push({ x: v.x + c * fp.ox + s * fp.oz, z: v.z - s * fp.ox + c * fp.oz, hx: fp.hx, hz: fp.hz, rot: v.heading, kind: 'vehicle', ref: null });
      }
    }
    for (const w of this.walkers) {
      if (Math.abs(w.x - x) < range && Math.abs(w.z - z) < range) circles.push({ x: w.x, z: w.z, r: 0.3, kind: 'person', ref: null });
    }
    for (const w of this.crossers) {
      if (Math.abs(w.x - x) < range && Math.abs(w.z - z) < range) circles.push({ x: w.x, z: w.z, r: 0.3, kind: 'person', ref: null });
    }
  }

  // Moves the people at the signalled crossings and applies the crossing rules
  // to the rider: hitting someone on the zebra, riding past them at speed, or
  // stopping to let them over (same reasons and amounts as the original city).
  updateCrossers(dt, player) {
    for (const w of this.crossers) {
      const c = w.crossing;
      if (w.state === 'wait') {
        w.timer -= dt;
        if (w.timer <= 0 && walkPhase(c, w.speed).canStart) w.state = 'cross';
      } else {
        w.t += w.dir * w.speed * dt / c.width;
        w.phase += dt * 7;
        if (w.t <= 0 || w.t >= 1) { w.t = w.t <= 0 ? 0 : 1; w.dir = -w.dir; w.state = 'wait'; w.timer = 5 + this.rand() * 25; }
      }
      // Along the zebra from kerb a to kerb b, a little to one side of its centre line.
      const ux = (c.bx - c.ax) / c.width, uz = (c.bz - c.az) / c.width;
      w.x = c.ax + (c.bx - c.ax) * w.t + uz * w.side;
      w.z = c.az + (c.bz - c.az) * w.t - ux * w.side;
      w.heading = Math.atan2(ux * w.dir, uz * w.dir);
      if (w.cooldown > 0) w.cooldown -= dt;
      if (!player || w.state !== 'cross') continue;
      const d = Math.hypot(w.x - player.x, w.z - player.z), kmh = player.speed * 3.6;
      if (d > 12) { w.fined = false; w.thanked = false; w.brushed = null; continue; }
      const crashed = player.controller?.isCrashed;
      if (d < 1.0 && kmh > 8 && !(w.cooldown > 0) && !crashed) {
        w.cooldown = 4; w.fined = true; w.brushed = null;
        player.controller?.triggerCrash?.(10);
        this.onFine?.('【重大交通違規：衝撞斑馬線行人！】', 2000, 2);
      } else if (!w.fined && d < 3.0 && kmh > 18 && !crashed) {
        // Not yielding is fined once the rider is past (so a hit is one fine, not two).
        w.brushed = Math.min(w.brushed ?? d, d);
      } else if (!w.fined && w.brushed != null && d > w.brushed + 0.6 && !crashed) {
        w.fined = true; w.brushed = null;
        this.onFine?.('【科技執法：未停讓行人穿越道行人】', 1200, 1);
      } else if (!w.thanked && !w.fined && d > 1.35 && d < 4.2 && kmh < 4.5 && !crashed) {
        w.thanked = true;
        this.onCombo?.('【禮讓行人楷模】行人親切揮手致意！', 800);
      }
    }
  }

  // The nearest person on a crossing ahead of the rider, for the heads-up cue.
  crosserAhead(player, range = 28) {
    const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    let best = null;
    for (const w of this.crossers) {
      if (w.state !== 'cross') continue;
      const dx = w.x - player.position.x, dz = w.z - player.position.z;
      const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (along > 2 && along < range && side < 4 && (best === null || along < best)) best = along;
    }
    return best;
  }

  // player: { x, z, speed (m/s), controller } or null when the ride is paused.
  update(dt, player) {
    const o = this.tmp;
    for (const kind of this.kinds) {
      const { spec, items, mesh } = kind;
      let drawn = 0;
      for (let i = 0; i < items.length; i++) {
        const v = items[i];
        if (!v.lane) continue;
        let target = v.cruise;
        // Keep a gap behind the vehicle ahead in the same lane.
        for (const k of this.kinds) for (const other of k.items) {
          if (other === v || other.lane !== v.lane) continue;
          const gap = other.s - v.s;
          if (gap > 0 && gap < FOLLOW_GAP + spec.length) target = Math.min(target, Math.max(0, other.speed - 0.5));
        }
        // Street actors riding this lane (garbage truck, grandma...) are followed like any vehicle.
        for (const guest of this.guests) {
          if (guest.lane !== v.lane) continue;
          const gap = guest.s - v.s;
          if (gap > 0 && gap < FOLLOW_GAP + spec.length + 1) target = Math.min(target, Math.max(0, guest.speed / Math.max(dt, 1e-3) - 0.5));
        }
        // Wait at a red light; on yellow, stop only if there is still room to.
        for (const { s, stop } of v.lane.stops) {
          const gap = s - 1.2 - v.s;
          if (gap < -0.5 || gap > 22 || stop.state === 'GREEN' || (stop.state === 'YELLOW' && gap < 6)) continue;
          target = Math.min(target, Math.max(0, gap) * 0.8);
        }
        // Give way to people on a crossing just ahead (turning traffic meets them on its green).
        for (const w of this.crossers) {
          if (w.state !== 'cross') continue;
          const rx = w.x - v.x, rz = w.z - v.z;
          if (Math.abs(rx) > 12 || Math.abs(rz) > 12) continue;
          const ahead = rx * v.dx + rz * v.dz, side = Math.abs(rx * -v.dz + rz * v.dx);
          if (ahead > 0.5 && ahead < 7 + spec.length && side < 2.2) target = 0;
        }
        if (player) {
          const rx = player.x - v.x, rz = player.z - v.z;
          const ahead = rx * v.dx + rz * v.dz, side = Math.abs(rx * -v.dz + rz * v.dx);
          if (ahead > 0 && ahead < STOP_DISTANCE && side < 1.6) target = 0;
          const d = Math.hypot(rx, rz);
          if (d < spec.radius + 0.55 && player.speed > 4) {
            player.controller?.triggerCrash?.(8);
          } else if (!v.weave && d < spec.radius + 1.4 && player.speed > 11) {
            v.weave = true;
            this.onCombo?.('車陣鑽縫！', spec.length > 2 ? 350 : 200);
          } else if (v.weave && d > 12) v.weave = false;
        }
        v.speed = THREE.MathUtils.lerp(v.speed, target, Math.min(1, dt * (target < v.speed ? 5 : 1.5)));
        v.s += v.speed * dt;
        if (v.s > v.lane.len) {
          const lane = v.lane, options = lane.next.filter(n => !(spec.wide && n.lane.road.w < 6));
          const seen = player && Math.hypot(v.x - player.x, v.z - player.z) < SPAWN_GAP;
          const next = options.length ? options[Math.floor(this.rand() * options.length)] : seen && lane.back ? { lane: lane.back, s: 0 } : null;
          if (next) { v.s = next.s; v.lane = next.lane; }
          else { this.spawn(v, kind, player); }
        }
        this.place(v);
        if (player && Math.abs(v.x - player.x) + Math.abs(v.z - player.z) > DRAW_RANGE * 1.4) continue;
        o.position.set(v.x, 0, v.z);
        o.rotation.set(0, v.heading, 0);
        o.updateMatrix();
        mesh.setMatrixAt(drawn, o.matrix);
        if (kind.colors) mesh.setColorAt(drawn, kind.colors[i]);
        drawn++;
      }
      mesh.count = drawn;
      mesh.instanceMatrix.needsUpdate = true;
      if (kind.colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    let shown = 0;
    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i];
      w.s += w.speed * dt;
      if (w.s < w.path.from || w.s > w.path.to) { w.speed = -w.speed; w.s = THREE.MathUtils.clamp(w.s, w.path.from, w.path.to); }
      w.phase += dt * 7;
      const p = pointAt(w.path.road, w.s), sign = Math.sign(w.speed);
      w.x = p.x - p.dz * w.path.offset; w.z = p.z + p.dx * w.path.offset;
      if (player && Math.abs(w.x - player.x) + Math.abs(w.z - player.z) > DRAW_RANGE) continue;
      o.position.set(w.x, 0.06 + Math.abs(Math.sin(w.phase)) * 0.05, w.z);
      o.rotation.set(0, Math.atan2(p.dx * sign, p.dz * sign), 0);
      o.updateMatrix();
      this.shirts.setMatrixAt(shown, o.matrix);
      this.bodies.setMatrixAt(shown, o.matrix);
      this.shirts.setColorAt(shown, this.walkerColors[i]);
      shown++;
    }
    this.updateCrossers(dt, player);
    for (const w of this.crossers) {
      if (player && Math.abs(w.x - player.x) + Math.abs(w.z - player.z) > DRAW_RANGE) continue;
      o.position.set(w.x, 0.06 + (w.state === 'cross' ? Math.abs(Math.sin(w.phase)) * 0.05 : 0), w.z);
      o.rotation.set(0, w.heading, 0);
      o.updateMatrix();
      this.shirts.setMatrixAt(shown, o.matrix);
      this.bodies.setMatrixAt(shown, o.matrix);
      this.shirts.setColorAt(shown, w.color);
      shown++;
    }
    this.shirts.count = this.bodies.count = shown;
    if (this.shirts.instanceColor) this.shirts.instanceColor.needsUpdate = true;
    this.shirts.instanceMatrix.needsUpdate = true;
    this.bodies.instanceMatrix.needsUpdate = true;
  }
}
