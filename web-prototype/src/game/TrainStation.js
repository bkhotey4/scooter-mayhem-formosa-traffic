// TrainStation.js - a small station where the rider can change county without
// going back to the start menu. Stop on the yellow boarding tiles (or press E
// there) and a ticket board opens. Nothing is shown on the riding HUD.
import * as THREE from 'three';
import { ColorParts } from '../models/ColorMerge.js';

// Building centre; the forecourt and boarding tiles face the road at x = 125.
export const STATION = { x: 151, z: -85, halfX: 6, halfZ: 13, board: { x: 139.5, z: -85, r: 4.5 } };

export function stationCollider() {
  const s = STATION;
  return { minX: s.x - s.halfX, maxX: s.x + s.halfX, minZ: s.z - s.halfZ, maxZ: s.z + s.halfZ, type: 'wall' };
}

// The whole plot (building + forecourt) for the outer-district occupancy grid.
export function stationPlot() {
  const s = STATION;
  return { minX: s.board.x - s.board.r - 1, maxX: s.x + s.halfX + 1, minZ: s.z - s.halfZ - 1, maxZ: s.z + s.halfZ + 1 };
}

export function stationName(city) { return `${city}車站`; }

// Decides when the ticket board should open. Pure logic so it can be tested.
export class StationGate {
  constructor() { this.dwell = 0; this.armed = true; }
  inZone(pos) {
    return Math.hypot(pos.x - STATION.board.x, pos.z - STATION.board.z) < STATION.board.r;
  }
  // Returns true on the frame the board should open by itself.
  update(dt, pos, speedKmh) {
    if (!this.inZone(pos)) { this.dwell = 0; this.armed = true; return false; }
    if (!this.armed) return false;
    this.dwell = speedKmh < 4 ? this.dwell + dt : 0;
    if (this.dwell < 0.8) return false;
    this.armed = false; // must leave the tiles before it opens by itself again
    this.dwell = 0;
    return true;
  }
}

export function buildStation(scene, factory, city) {
  const s = STATION;
  const group = new THREE.Group();
  group.name = 'train-station';
  group.position.set(s.x, 0, s.z);
  const p = new ColorParts();
  const W = s.halfX * 2, L = s.halfZ * 2;
  p.box(W, 0.3, L, 0x8d8a82, 0, 0.15, 0);                   // floor slab
  p.box(W - 1, 5.2, L - 1, 0xe8dcc3, 0, 2.9, 0);            // hall
  p.box(W + 2.4, 0.5, L + 1.6, 0x4a3b33, 0, 5.75, 0);       // eave
  p.add(new THREE.CylinderGeometry(0.02, 5.4, 3.2, 4, 1), 0x2f5d62, 0, 7.6, 0, 0, Math.PI / 4, 0); // hipped roof
  p.box(3.2, 4.4, 5, 0xd8c9aa, -s.halfX - 0.6, 4.4, 0);     // clock gable, facing the road
  p.box(3.6, 0.4, 5.6, 0x4a3b33, -s.halfX - 0.6, 6.8, 0);
  p.cyl(0.9, 0.9, 0.15, 0xfaf6ea, -s.halfX - 2.25, 5.2, 0, 16, 0, 0, Math.PI / 2); // clock face
  p.box(0.06, 0.6, 0.08, 0x222222, -s.halfX - 2.34, 5.4, 0);
  p.box(0.06, 0.08, 0.45, 0x222222, -s.halfX - 2.34, 5.2, 0.2);
  p.box(0.2, 3, 2.6, 0x2b2420, -s.halfX + 0.45, 1.8, 0);    // doorway
  for (const z of [-8.5, -5.5, 5.5, 8.5]) p.box(0.2, 1.8, 1.8, 0x6fa3b5, -s.halfX + 0.45, 2.9, z); // windows
  p.box(3.4, 0.25, L - 2, 0x2f5d62, -s.halfX - 1.6, 3.9, 0, 0, 0, 0.08); // canopy
  for (const z of [-10, -3.5, 3.5, 10]) p.cyl(0.12, 0.12, 3.9, 0x4a3b33, -s.halfX - 3, 1.95, z, 8);
  // Boarding tiles on the forecourt (yellow tactile paving) and a bench.
  const bx = s.board.x - s.x;
  p.cyl(s.board.r, s.board.r, 0.06, 0x6f6a61, bx, 0.03, 0, 28);
  p.add(new THREE.TorusGeometry(s.board.r - 0.5, 0.28, 4, 36), 0xf2c230, bx, 0.07, 0, Math.PI / 2, 0, 0);
  p.box(0.6, 0.5, 2.4, 0x7a5a3a, -s.halfX - 1.4, 0.45, -7);
  const body = p.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  body.castShadow = true; body.receiveShadow = true;
  group.add(body);

  // Name board above the door, repainted when the county changes.
  const signMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.5), signMat);
  sign.position.set(-s.halfX - 3.35, 4.9, 0);
  sign.rotation.y = -Math.PI / 2;
  group.add(sign);
  scene.add(group);

  const api = {
    group,
    setCity(name) {
      signMat.map?.dispose();
      signMat.map = factory.createTextTexture(stationName(name), '#1d4f8a', '#ffffff', 44, 'TRAIN STATION');
      signMat.needsUpdate = true;
    }
  };
  api.setCity(city);
  return api;
}
