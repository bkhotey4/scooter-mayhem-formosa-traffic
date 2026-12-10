import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROADS } from '../city/ExplorationWorld.js';
import { scooterGeometry, personGeometry, SCOOTER_COLORS, SHIRT_COLORS } from '../city/CityDressing.js';
import { BLOCK_XS, BLOCK_ZS } from '../city/OuterDistricts.js';
import { bakeGeometry, isMergeableMesh } from '../models/Flatten.js';

// Ambient traffic for the outer ring of the map: cars, taxis, trucks and
// scooters drive on the right along the outer roads, and pedestrians walk the
// block sidewalks. Every kind is one InstancedMesh, so the whole system costs
// a handful of draw calls however many there are.
const CORE = { x: 125, z: 420 };    // the central grid has its own hand-made traffic
const SPAWN_GAP = 120;              // respawn only out of the player's sight
const STOP_DISTANCE = 9;            // vehicles brake for a player standing in their lane
const DRAW_RANGE = 170;             // only instances this close to the player are drawn

// Pieces of each road that lie outside the central grid.
// Split [a, b] wherever a solid collider sits across the lane (some landmarks
// were built over the road), so vehicles never drive through them.
function freeIntervals(a, b, blocks) {
  const out = [];
  let start = a;
  for (const [s0, s1] of blocks.sort((p, q) => p[0] - q[0])) {
    if (s1 < start || s0 > b) continue;
    if (s0 > start) out.push([start, s0]);
    start = Math.max(start, s1);
  }
  if (start < b) out.push([start, b]);
  return out;
}

export function outerLanes(roads = ROADS, colliders = []) {
  const solid = colliders.filter(c => c.type === 'wall' || c.type === 'box');
  const lanes = [];
  roads.forEach((r, road) => {
    const vertical = r.x1 === r.x2;
    const pieces = [];
    if (vertical) {
      if (Math.abs(r.x1) > CORE.x) pieces.push([r.z1, r.z2]);
      else {
        if (r.z1 < -CORE.z) pieces.push([r.z1, Math.min(r.z2, -CORE.z)]);
        if (r.z2 > CORE.z) pieces.push([Math.max(r.z1, CORE.z), r.z2]);
      }
    } else if (Math.abs(r.z1) > CORE.z) pieces.push([r.x1, r.x2]);
    else {
      if (r.x1 < -CORE.x) pieces.push([r.x1, Math.min(r.x2, -CORE.x)]);
      if (r.x2 > CORE.x) pieces.push([Math.max(r.x1, CORE.x), r.x2]);
    }
    const offset = r.width / 4; // centre of the right-hand lane
    for (const [a, b] of pieces) {
      for (const dir of [1, -1]) {
        // Right of travel: heading +z keeps to -x, heading +x keeps to +z.
        const fixed = vertical ? r.x1 - dir * offset : r.z1 + dir * offset;
        const blocks = solid
          .filter(c => vertical ? c.minX < fixed + 1.3 && c.maxX > fixed - 1.3 : c.minZ < fixed + 1.3 && c.maxZ > fixed - 1.3)
          .map(c => vertical ? [c.minZ - 4, c.maxZ + 4] : [c.minX - 4, c.maxX + 4]);
        for (const [from, to] of freeIntervals(a, b, blocks)) {
          if (to - from >= 40) lanes.push({ road, vertical, fixed, from, to, dir, width: r.width });
        }
      }
    }
  });
  return lanes;
}

// Bake a factory model into one vertex-coloured geometry, nose along +z.
export function bakeModel(root, headlight) {
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse(o => {
    if (!isMergeableMesh(o)) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (o.material.transparent && o.material.opacity < 0.3) return;
    parts.push(bakeGeometry(o, o.matrixWorld, { tint: o.material.color || new THREE.Color(1, 1, 1) }));
  });
  const g = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3());
  if (size.x > size.z) g.rotateY(-Math.PI / 2);
  // Point the headlights forward.
  let front = 0, n = 0;
  root.traverse(o => { if (o.isMesh && o.material === headlight) { const p = o.getWorldPosition(new THREE.Vector3()); front += size.x > size.z ? p.x : p.z; n++; } });
  if (n && front / n < 0) g.rotateY(Math.PI);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  g.computeBoundingSphere();
  return g;
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

export class OuterTraffic {
  constructor(scene, factory, { vehicles = 56, scooters = 40, walkers = 110, colliders = [] } = {}) {
    this.scene = scene;
    this.rand = rng(20261209);
    this.lanes = outerLanes(ROADS, colliders);
    this.onCombo = null;
    this.tmp = new THREE.Object3D();
    this.color = new THREE.Color();

    const vehicleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 });
    const headlight = factory.materials.headlight;
    const models = [
      { geo: bakeModel(factory.createTaxi(), headlight), speed: [9, 13], radius: 1.1, length: 2.1 },
      { geo: bakeModel(factory.createAlphardVan(), headlight), speed: [8, 12], radius: 1.2, length: 2.4 },
      { geo: bakeModel(factory.createBlueTruck(), headlight), speed: [7, 10], radius: 1.2, length: 2.3 }
    ];
    this.kinds = [];
    const perModel = Math.ceil(vehicles / models.length);
    for (const m of models) this.kinds.push(this.makeKind(m.geo, vehicleMat, perModel, m));
    const scooterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    this.kinds.push(this.makeKind(scooterGeometry(), scooterMat, scooters, { speed: [8, 12], radius: 0.6, length: 1, tinted: SCOOTER_COLORS }));
    for (const kind of this.kinds) for (const v of kind.items) this.spawn(v, kind, null);

    // Pedestrians loop the sidewalk around each outer block.
    const person = personGeometry();
    const personMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    this.shirts = new THREE.InstancedMesh(person.shirt, personMat, walkers);
    this.bodies = new THREE.InstancedMesh(person.rest, personMat, walkers);
    this.loops = this.sidewalkLoops(colliders);
    this.walkers = [];
    this.walkerColors = [];
    for (let i = 0; i < walkers; i++) {
      const loop = this.loops[Math.floor(this.rand() * this.loops.length)];
      this.walkers.push({ loop, t: this.rand() * loop.perimeter, speed: (this.rand() < 0.5 ? -1 : 1) * (1 + this.rand() * 0.6), phase: this.rand() * 6 });
      this.walkerColors.push(new THREE.Color(SHIRT_COLORS[Math.floor(this.rand() * SHIRT_COLORS.length)]));
      this.shirts.setColorAt(i, this.walkerColors[i]);
    }
    for (const mesh of [this.shirts, this.bodies]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.name = 'outerWalkers';
      scene.add(mesh);
    }
    // First frame: draw only what is near the start point.
    this.update(0, { x: 0, z: -140, speed: 0, controller: null });
  }

  makeKind(geo, material, count, spec) {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = 'outerTraffic';
    // Instances are repacked every frame, so each keeps its colour here.
    const colors = spec.tinted ? Array.from({ length: count }, () => new THREE.Color(spec.tinted[Math.floor(this.rand() * spec.tinted.length)])) : null;
    if (colors) colors.forEach((c, i) => mesh.setColorAt(i, c));
    this.scene.add(mesh);
    const items = Array.from({ length: count }, () => ({ lane: null, s: 0, speed: 0, cruise: 0, weave: false }));
    return { mesh, spec, items, colors };
  }

  // Put a vehicle somewhere on a lane, away from the player when there is one.
  spawn(v, kind, player) {
    for (let tries = 0; tries < 12; tries++) {
      const lane = this.lanes[Math.floor(this.rand() * this.lanes.length)];
      const s = lane.from + this.rand() * (lane.to - lane.from);
      const [x, z] = lane.vertical ? [lane.fixed, s] : [s, lane.fixed];
      if (player && Math.hypot(x - player.x, z - player.z) < SPAWN_GAP) continue;
      v.lane = lane; v.s = s;
      v.cruise = kind.spec.speed[0] + this.rand() * (kind.spec.speed[1] - kind.spec.speed[0]);
      v.speed = v.cruise;
      return;
    }
  }

  // Loops that would walk through a solid building or wall are dropped.
  sidewalkLoops(colliders = []) {
    const solid = colliders.filter(c => c.type === 'wall' || c.type === 'box');
    const loops = [];
    for (let i = 0; i < BLOCK_XS.length - 1; i++) {
      for (let j = 0; j < BLOCK_ZS.length - 1; j++) {
        const x0 = BLOCK_XS[i], x1 = BLOCK_XS[i + 1], z0 = BLOCK_ZS[j], z1 = BLOCK_ZS[j + 1];
        if (Math.abs((x0 + x1) / 2) < CORE.x && Math.abs((z0 + z1) / 2) < CORE.z) continue;
        if (i === 0 || j === 0 || i === BLOCK_XS.length - 2 || j === BLOCK_ZS.length - 2) continue; // boundary walls
        // 9.5 m from the road centre: between the kerb and the shopfronts.
        const r = { x0: x0 + 9.5, x1: x1 - 9.5, z0: z0 + 9.5, z1: z1 - 9.5 };
        r.perimeter = 2 * (r.x1 - r.x0 + r.z1 - r.z0);
        let clear = true;
        for (let t = 0; t < r.perimeter && clear; t += 1.5) {
          const [x, z] = this.walkerPoint(r, t);
          clear = !solid.some(c => x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4);
        }
        if (clear) loops.push(r);
      }
    }
    return loops;
  }

  walkerPoint(loop, t) {
    const w = loop.x1 - loop.x0, h = loop.z1 - loop.z0;
    t = ((t % loop.perimeter) + loop.perimeter) % loop.perimeter;
    if (t < w) return [loop.x0 + t, loop.z0, 1, 0];
    if ((t -= w) < h) return [loop.x1, loop.z0 + t, 0, 1];
    if ((t -= h) < w) return [loop.x1 - t, loop.z1, -1, 0];
    t -= w;
    return [loop.x0, loop.z1 - t, 0, -1];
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
        const lane = v.lane;
        if (!lane) continue;
        const [vx, vz] = lane.vertical ? [lane.fixed, v.s] : [v.s, lane.fixed];
        if (Math.abs(vx - x) > range + fp.hz || Math.abs(vz - z) > range + fp.hz) continue;
        const rot = lane.vertical ? (lane.dir > 0 ? 0 : Math.PI) : (lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const c = Math.cos(rot), s = Math.sin(rot);
        boxes.push({ x: vx + c * fp.ox + s * fp.oz, z: vz - s * fp.ox + c * fp.oz, hx: fp.hx, hz: fp.hz, rot, kind: 'vehicle', ref: null });
      }
    }
    for (const w of this.walkers) {
      const [wx, wz] = this.walkerPoint(w.loop, w.t);
      if (Math.abs(wx - x) < range && Math.abs(wz - z) < range) circles.push({ x: wx, z: wz, r: 0.3, kind: 'person', ref: null });
    }
  }

  // player: { x, z, speed (m/s), controller } or null when the ride is paused.
  update(dt, player) {
    const o = this.tmp;
    for (const kind of this.kinds) {
      const { spec, items, mesh } = kind;
      let drawn = 0;
      for (let i = 0; i < items.length; i++) {
        const v = items[i];
        const lane = v.lane;
        if (!lane) continue;
        if (player) {
          // Brake for a player standing in the lane ahead.
          const [x, z] = lane.vertical ? [lane.fixed, v.s] : [v.s, lane.fixed];
          const ahead = lane.vertical ? (player.z - z) * lane.dir : (player.x - x) * lane.dir;
          const side = lane.vertical ? Math.abs(player.x - x) : Math.abs(player.z - z);
          const blocked = ahead > 0 && ahead < STOP_DISTANCE && side < 1.6;
          v.speed = THREE.MathUtils.lerp(v.speed, blocked ? 0 : v.cruise, Math.min(1, dt * (blocked ? 6 : 1.5)));
          const d = Math.hypot(player.x - x, player.z - z);
          if (d < spec.radius + 0.55 && player.speed > 4) {
            player.controller?.triggerCrash?.(8);
          } else if (!v.weave && d < spec.radius + 1.4 && player.speed > 11) {
            v.weave = true;
            this.onCombo?.('外環車陣鑽縫！', spec.length > 2 ? 350 : 200);
          } else if (v.weave && d > 12) v.weave = false;
        }
        v.s += v.speed * lane.dir * dt;
        if (v.s < lane.from || v.s > lane.to) {
          // In view: U-turn into the opposite lane rather than vanish. Out of view: respawn.
          const [ex, ez] = lane.vertical ? [lane.fixed, v.s] : [v.s, lane.fixed];
          const back = player && Math.hypot(ex - player.x, ez - player.z) < SPAWN_GAP &&
            this.lanes.find(l => l.road === lane.road && l.dir === -lane.dir && v.s >= l.from - 1 && v.s <= l.to + 1);
          if (back) { v.lane = back; v.s = THREE.MathUtils.clamp(v.s, back.from, back.to); }
          else this.spawn(v, kind, player);
        }
        const [x, z] = v.lane.vertical ? [v.lane.fixed, v.s] : [v.s, v.lane.fixed];
        o.position.set(x, 0, z);
        o.rotation.set(0, v.lane.vertical ? (v.lane.dir > 0 ? 0 : Math.PI) : (v.lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
        // Pack the nearby ones first; mesh.count stops the GPU drawing the rest.
        if (player && Math.abs(x - player.x) + Math.abs(z - player.z) > DRAW_RANGE * 1.4) continue;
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
      w.t += w.speed * dt;
      w.phase += dt * 7;
      const [x, z, dx, dz] = this.walkerPoint(w.loop, w.t);
      const sign = Math.sign(w.speed);
      o.position.set(x, 0.06 + Math.abs(Math.sin(w.phase)) * 0.05, z);
      o.rotation.set(0, Math.atan2(dx * sign, dz * sign), 0);
      if (player && Math.abs(x - player.x) + Math.abs(z - player.z) > DRAW_RANGE) continue;
      o.updateMatrix();
      this.shirts.setMatrixAt(shown, o.matrix);
      this.bodies.setMatrixAt(shown, o.matrix);
      this.shirts.setColorAt(shown, this.walkerColors[i]);
      shown++;
    }
    this.shirts.count = this.bodies.count = shown;
    this.shirts.instanceColor.needsUpdate = true;
    this.shirts.instanceMatrix.needsUpdate = true;
    this.bodies.instanceMatrix.needsUpdate = true;
  }
}
