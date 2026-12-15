import * as THREE from 'three';

// Solid moving things the player cannot pass through: traffic vehicles and
// people. Static buildings and parked cars stay in cityData.colliders (axis
// aligned boxes); these move every frame, so their boxes are rebuilt from the
// live meshes and turn with them.

// TrafficSystem lists whose entries drive around. Hazards meant to be knocked
// over (stalls, cones, bins), flat things (puddles, plates) and ramps the player
// rides onto (the Taipower bucket truck) are left out on purpose. So is the pink
// Mazu palanquin: riders are meant to duck under it (鑽轎底) for a blessing, and it
// marches down the rider's own lane 20 m from where every shift starts.
export const VEHICLE_LISTS = [
  'grandmas', 'commuterScooters', 'postalScooters', 'tricycles', 'bapuTricycles',
  'garbageTrucks', 'towTrucks', 'weddingCars', 'tourBuses', 'cementMixers'
];
const PEOPLE_LISTS = ['pedestrians', 'photographers', 'snitches'];
const PERSON_RADIUS = 0.32;
// Footprints are measured from the mesh once; anything bigger than this is a
// stray light cone or banner, not the body.
const MAX_HALF_WIDTH = 1.6;
const MAX_HALF_LENGTH = 6.5;
const BUMPER_SLIP = 0.08; // metres per frame sideways while pinned on a bumper
const NEAR = 14; // only bodies this close to the player are tested

const box = new THREE.Box3();
const part = new THREE.Box3();

// Half extents of an object's body in its own frame (x = width, z = length),
// skipping glow, beam and transparent parts that would make it look huge.
export function measureFootprint(obj) {
  if (obj.userData.solidFootprint) return obj.userData.solidFootprint;
  const savedPos = obj.position.clone();
  const savedRot = obj.rotation.y;
  obj.position.set(0, 0, 0);
  obj.rotation.y = 0;
  obj.updateMatrixWorld(true);
  box.makeEmpty();
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some(m => m && (m.transparent || m.blending === THREE.AdditiveBlending))) return;
    if (/beam|glow|light|cone|shadow|smoke|halo/i.test(o.name || '')) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (part.max.y < 0.15) return; // decals and ground shadows
    box.union(part);
  });
  obj.position.copy(savedPos);
  obj.rotation.y = savedRot;
  obj.updateMatrixWorld(true);
  const fp = box.isEmpty()
    ? { hx: 0.5, hz: 1, ox: 0, oz: 0 }
    : {
        hx: Math.min(MAX_HALF_WIDTH, (box.max.x - box.min.x) / 2),
        hz: Math.min(MAX_HALF_LENGTH, (box.max.z - box.min.z) / 2),
        ox: (box.max.x + box.min.x) / 2,
        oz: (box.max.z + box.min.z) / 2
      };
  obj.userData.solidFootprint = fp;
  return fp;
}

// The live oriented box of a mesh, from its cached footprint.
function meshBox(mesh, kind) {
  const fp = measureFootprint(mesh);
  const rot = mesh.rotation.y, c = Math.cos(rot), s = Math.sin(rot);
  return {
    x: mesh.position.x + c * fp.ox + s * fp.oz,
    z: mesh.position.z - s * fp.ox + c * fp.oz,
    hx: fp.hx, hz: fp.hz, rot, kind, ref: mesh
  };
}

// Push a circle out of one oriented box. Returns the contact or null.
// Box: { x, z, hx, hz, rot } where rot is the object's rotation.y.
export function circleVsBox(px, pz, r, b) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  // World -> box frame (inverse of three.js rotation about Y).
  const wx = px - b.x, wz = pz - b.z;
  const lx = c * wx - s * wz;
  const lz = s * wx + c * wz;
  const cx = Math.max(-b.hx, Math.min(lx, b.hx));
  const cz = Math.max(-b.hz, Math.min(lz, b.hz));
  let dx = lx - cx, dz = lz - cz;
  let d2 = dx * dx + dz * dz;
  let nlx, nlz, pen;
  if (d2 > 1e-8) {
    if (d2 >= r * r) return null;
    const d = Math.sqrt(d2);
    nlx = dx / d; nlz = dz / d; pen = r - d;
  } else {
    // Centre inside the box: leave through the nearest side.
    const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz);
    if (ex < ez) { nlx = Math.sign(lx) || 1; nlz = 0; pen = ex + r; }
    else { nlx = 0; nlz = Math.sign(lz) || 1; pen = ez + r; }
  }
  // Box frame -> world.
  // endOn: caught on the nose or tail. slipX/slipZ point across the box towards the
  // circle's side, so whatever is pushed along can be eased off the bumper.
  const side = Math.sign(lx) || 1;
  return { nx: c * nlx + s * nlz, nz: -s * nlx + c * nlz, pen, body: b, endOn: Math.abs(nlz) > 0.7, slipX: c * side, slipZ: -s * side };
}

export function circleVsCircle(px, pz, r, b) {
  const dx = px - b.x, dz = pz - b.z;
  const rr = r + b.r;
  const d2 = dx * dx + dz * dz;
  if (d2 >= rr * rr) return null;
  const d = Math.sqrt(d2);
  if (d < 1e-4) return { nx: 1, nz: 0, pen: rr, body: b };
  return { nx: dx / d, nz: dz / d, pen: rr - d, body: b };
}

// Axis-aligned static colliders ({minX,maxX,minZ,maxZ}), circle pushed out in place.
export function pushOutOfStatic(pos, r, colliders) {
  for (const c of colliders) {
    if (pos.x < c.minX - r || pos.x > c.maxX + r || pos.z < c.minZ - r || pos.z > c.maxZ + r) continue;
    const hit = circleVsBox(pos.x, pos.z, r, {
      x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2,
      hx: (c.maxX - c.minX) / 2, hz: (c.maxZ - c.minZ) / 2, rot: 0
    });
    if (hit) { pos.x += hit.nx * hit.pen; pos.z += hit.nz * hit.pen; }
  }
}

export class SolidBodies {
  constructor({ traffic, outerTraffic, sandbox }) {
    this.traffic = traffic;
    this.outerTraffic = outerTraffic;
    this.sandbox = sandbox;
    this.boxes = [];
    this.circles = [];
  }

  // Gather the bodies near (x, z) for this frame.
  collect(x, z, { ignore = null } = {}) {
    const boxes = this.boxes, circles = this.circles;
    boxes.length = 0;
    circles.length = 0;
    const near = (px, pz, reach) => Math.abs(px - x) < NEAR + reach && Math.abs(pz - z) < NEAR + reach;
    const t = this.traffic;
    if (t) {
      const addMesh = (mesh, kind) => {
        if (!mesh || !mesh.visible || mesh === ignore || mesh.position.y < -10) return;
        if (!Number.isFinite(mesh.position.x + mesh.position.z)) return;
        if (!near(mesh.position.x, mesh.position.z, MAX_HALF_LENGTH)) return;
        boxes.push(meshBox(mesh, kind));
      };
      for (const name of VEHICLE_LISTS) for (const v of t[name] || []) if (!v.knockedOver && !v.crashed) addMesh(v.mesh, 'vehicle');
      if (t.pursuitCruiser) addMesh(t.pursuitCruiser, 'vehicle');
      for (const name of PEOPLE_LISTS) {
        for (const p of t[name] || []) {
          const m = p.mesh;
          if (!m || !m.visible || p.knockedOver || p.knocked || p.fallen) continue;
          if (near(m.position.x, m.position.z, 1)) circles.push({ x: m.position.x, z: m.position.z, r: PERSON_RADIUS, kind: 'person', ref: m });
        }
      }
    }
    this.outerTraffic?.collectSolids?.(x, z, NEAR, boxes, circles);
    const sb = this.sandbox;
    if (!sb) return;
    for (const p of sb.taxiPassengers || []) {
      const g = p.group;
      if (g && g.visible && p.active && near(g.position.x, g.position.z, 1)) circles.push({ x: g.position.x, z: g.position.z, r: PERSON_RADIUS, kind: 'person', ref: g });
    }
    // While walking, the scooter or car the player left behind is solid too.
    if (sb.playerMode === 'on_foot') {
      const parked = sb.hijackedMesh || sb.controller?.mesh;
      if (parked && parked.visible && near(parked.position.x, parked.position.z, MAX_HALF_LENGTH)) {
        boxes.push(meshBox(parked, 'vehicle'));
      }
    }
  }

  // Push a circle out of every collected body. Calls onHit for each contact.
  resolve(pos, r, onHit) {
    let any = false;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const b of this.boxes) {
        const hit = circleVsBox(pos.x, pos.z, r, b);
        if (!hit) continue;
        pos.x += hit.nx * hit.pen; pos.z += hit.nz * hit.pen;
        // A vehicle that drives into the rider used to carry them along on its bumper
        // for as long as it kept going. Ease them off to the side instead.
        if (hit.endOn && b.kind === 'vehicle' && pass === 0) { pos.x += hit.slipX * BUMPER_SLIP; pos.z += hit.slipZ * BUMPER_SLIP; }
        moved = any = true;
        onHit?.(hit);
      }
      for (const b of this.circles) {
        const hit = circleVsCircle(pos.x, pos.z, r, b);
        if (!hit) continue;
        pos.x += hit.nx * hit.pen; pos.z += hit.nz * hit.pen;
        moved = any = true;
        onHit?.(hit);
      }
      if (!moved) break;
    }
    return any;
  }
}
