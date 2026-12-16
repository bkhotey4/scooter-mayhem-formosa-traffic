import * as THREE from 'three';
import { createSignalJunction } from '../models/StreetsceneModels.js';

// Traffic signals for the outer junctions. They are scenery: only the three avenue junctions that
// TrafficSystem runs enforce a red light. To keep them cheap, every junction of the same two road
// widths shares one set of lamp faces (one canvas, one material) and so shows the same phase.
const vertical = r => r.x1 === r.x2;
const MIN_X = 65;                // inside this the streets belong to the avenue's own signals
export const SIGNAL_CYCLE = [['GREEN', 22], ['YELLOW', 3.5], ['RED', 35]];

// outerJunctions(roads) -> [{ x, z, halfMain, halfCross }]: crossings of a north-south road at
// |x| >= 65 with any east-west road. halfMain / halfCross are where the masts stand (on the pavement).
export function outerJunctions(roads) {
  const out = [];
  for (const v of roads) {
    if (!vertical(v) || Math.abs(v.x1) < MIN_X) continue;
    for (const h of roads) {
      if (vertical(h)) continue;
      const x = v.x1, z = h.z1;
      if (z < Math.min(v.z1, v.z2) - 0.01 || z > Math.max(v.z1, v.z2) + 0.01) continue;
      if (x < Math.min(h.x1, h.x2) - 0.01 || x > Math.max(h.x1, h.x2) + 0.01) continue;
      out.push({ x, z, halfMain: v.width / 2 + 0.7, halfCross: h.width / 2 + 0.7 });
    }
  }
  return out;
}

// Phase of the cycle at `t` seconds: { state, left }.
export function signalPhase(t) {
  const total = SIGNAL_CYCLE.reduce((sum, [, len]) => sum + len, 0);
  let at = ((t % total) + total) % total;
  for (const [state, len] of SIGNAL_CYCLE) {
    if (at < len) return { state, left: len - at };
    at -= len;
  }
  return { state: 'RED', left: 0 };
}

export class OuterSignals {
  // free(junction) may veto a junction (a landmark standing on it).
  // groups: the steel of each junction, meant for the static street batches.
  // faces: one live mesh per pair of road widths holding the lamp faces of all its junctions.
  constructor(factory, roads, free = () => true) {
    this.groups = [];
    this.faces = [];
    this.protos = new Map();
    this.clock = 0;
    this.count = 0;
    for (const j of outerJunctions(roads)) {
      if (!free(j)) continue;
      const key = `${j.halfMain}/${j.halfCross}`;
      if (!this.protos.has(key)) {
        const proto = createSignalJunction(factory, { halfMain: j.halfMain, halfCross: j.halfCross, plates: false });
        this.protos.set(key, { proto, offset: this.protos.size * 17, spots: [] });
      }
      const entry = this.protos.get(key);
      entry.spots.push(j);
      const steel = entry.proto.children.find(m => !m.userData.noBatch);
      const group = new THREE.Group();
      group.name = 'outerSignal';
      const mesh = new THREE.Mesh(steel.geometry, steel.material);
      // Same shadow flags as the rest of the street furniture, so the steel joins its batch.
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      group.position.set(j.x, 0, j.z);
      this.groups.push(group);
      this.count++;
    }
    for (const { proto, spots } of this.protos.values()) {
      const lit = proto.userData.faces, pos = lit.geometry.attributes.position, uv = lit.geometry.attributes.uv, index = lit.geometry.index;
      const P = [], UV = [], IDX = [];
      spots.forEach((j, n) => {
        for (let v = 0; v < pos.count; v++) {
          P.push(pos.getX(v) + j.x, pos.getY(v), pos.getZ(v) + j.z);
          UV.push(uv.getX(v), uv.getY(v));
        }
        for (let k = 0; k < index.count; k++) IDX.push(index.getX(k) + n * pos.count);
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      geometry.setIndex(IDX);
      const mesh = new THREE.Mesh(geometry, lit.material);
      mesh.name = 'outerSignalFaces';
      mesh.userData.noBatch = true;
      mesh.frustumCulled = false; // spans the map; a few hundred quads
      this.faces.push(mesh);
    }
  }
  update(dt) {
    this.clock += dt;
    for (const { proto, offset } of this.protos.values()) {
      const { state, left } = signalPhase(this.clock + offset);
      proto.userData.updateSignal(left, state);
    }
  }
}
