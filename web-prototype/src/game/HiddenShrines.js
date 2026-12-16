// HiddenShrines.js - 24 tiny roadside 土地公 shrines tucked on sidewalks across
// the whole map. They are not on the map or the HUD: riding (or walking) past
// one for the first time gives a toast and a small tip. Progress is saved, and
// the pause menu shows the count.
import * as THREE from 'three';
import { ColorParts } from '../models/ColorMerge.js';

// x, z: shrine position. dx, dz: unit direction towards the road it faces.
const S = (id, x, z, dx, dz) => ({ id, x, z, dx, dz });
export const SHRINES = [
  S('s01', -300.5, -60, -1, 0), S('s02', -319.5, 300, 1, 0), S('s03', -200.5, -290, -1, 0),
  S('s04', -200.5, 410, -1, 0), S('s05', -134.5, -60, 1, 0), S('s06', -115.5, 290, -1, 0),
  S('s07', -74.5, -290, 1, 0), S('s08', -55.5, 385, -1, 0), S('s09', 10.5, -510, -1, 0),
  S('s10', -10.5, 565, 1, 0), S('s11', 74.5, -400, -1, 0), S('s12', 55.5, 290, 1, 0),
  S('s13', 134.5, -175, -1, 0), S('s14', 115.5, 60, 1, 0), S('s15', 219.5, -410, -1, 0),
  S('s16', 200.5, 175, 1, 0), S('s17', 300.5, -330, 1, 0), S('s18', 319.5, 450, -1, 0),
  S('s19', -170, -489.5, 0, 1), S('s20', 170, -549.5, 0, 1), S('s21', 260, -124.5, 0, 1),
  S('s22', -170, 239.5, 0, -1), S('s23', 165, 354.5, 0, -1), S('s24', -40, 489.5, 0, -1)
];

export const SHRINE_TIP = 88;          // per shrine
export const SHRINE_FULL_BONUS = 2400; // all found
const KEY = 'formosa.shrines.v1';
const REACH = 3.2;

export class ShrineHunt {
  // shrines / key: another map's own shrines and save slot (real districts).
  constructor(storage, { shrines = SHRINES, key = KEY } = {}) {
    this.storage = storage;
    this.shrines = shrines;
    this.key = key;
    try {
      const saved = JSON.parse(storage?.getItem(key) || '[]');
      this.found = new Set(Array.isArray(saved) ? saved.filter(id => shrines.some(s => s.id === id)) : []);
    } catch { this.found = new Set(); }
  }
  get total() { return this.shrines.length; }
  get count() { return this.found.size; }
  get complete() { return this.count === this.total; }
  // Only the shrines already discovered: the map must not give the others away.
  foundShrines() { return this.shrines.filter(s => this.found.has(s.id)); }

  // Returns the shrine just discovered at this position, or null.
  visit(position) {
    const s = this.shrines.find(p => !this.found.has(p.id) && Math.hypot(p.x - position.x, p.z - position.z) < REACH);
    if (!s) return null;
    this.found.add(s.id);
    try { this.storage?.setItem(this.key, JSON.stringify([...this.found])); } catch { /* Session progress still works. */ }
    return s;
  }
}

export function shrineToast(hunt) {
  return hunt.complete
    ? `🙏 ${hunt.total} 間土地公廟全部找到！土地公保庇 +$${SHRINE_FULL_BONUS}`
    : `🙏 找到隱藏的土地公廟 ${hunt.count} / ${hunt.total} · 添香油錢，保庇 +$${SHRINE_TIP}`;
}

// One shrine = one vertex-coloured geometry, so all 24 draw as a single instanced
// mesh, plus one more for the incense glow (two draw calls in total).
function shrineGeometry() {
  const p = new ColorParts();
  p.box(1.2, 0.4, 1.0, 0x9a9488, 0, 0.2, 0);            // stone plinth
  p.box(0.9, 0.12, 0.5, 0x8a8478, 0, 0.06, 0.62);        // step
  p.box(0.86, 0.72, 0.7, 0xb3261e, 0, 0.76, 0);          // red hall
  p.box(0.42, 0.5, 0.04, 0x2a1410, 0, 0.67, 0.36);       // dark doorway
  p.box(0.5, 0.08, 0.05, 0xd9a520, 0, 0.98, 0.37);       // gold name board
  for (const x of [-0.36, 0.36]) p.cyl(0.045, 0.045, 0.72, 0x7d1712, x, 0.76, 0.4, 6);
  p.box(1.25, 0.07, 1.1, 0x8c5a14, 0, 1.15, 0.05);       // eave
  p.add(new THREE.ConeGeometry(0.82, 0.38, 4), 0xd9a520, 0, 1.37, 0.05, 0, Math.PI / 4, 0);
  p.add(new THREE.SphereGeometry(0.07, 6, 4), 0xf2c94c, 0, 1.6, 0.05); // roof pearl
  p.cyl(0.1, 0.08, 0.12, 0x8c5a14, 0, 0.46, 0.38, 8);    // incense pot
  return p.geometry();
}

// Returns { markFound(id) }.
export function buildShrines(scene, hunt) {
  const SHRINES = hunt.shrines, n = SHRINES.length;
  const body = new THREE.InstancedMesh(shrineGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 }), n);
  // Unfound shrines burn a small incense glow at the door; it goes out once visited.
  const glow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffc66b, emissive: 0xff9a2e, emissiveIntensity: 2.2 }), n);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3();
  const place = (mesh, i, s, y, forward = 0, scale = one) => {
    q.setFromAxisAngle(up, Math.atan2(s.dx, s.dz));
    p.set(s.x + s.dx * forward, y, s.z + s.dz * forward);
    mesh.setMatrixAt(i, m.compose(p, q, scale));
  };
  SHRINES.forEach((s, i) => {
    place(body, i, s, 0);
    place(glow, i, s, 0.62, 0.38, hunt.found.has(s.id) ? zero : one);
  });
  for (const mesh of [body, glow]) {
    mesh.name = 'hidden-shrines';
    mesh.castShadow = mesh === body;
    mesh.receiveShadow = mesh === body;
    mesh.frustumCulled = false; // instances span the whole map
    scene.add(mesh);
  }
  return {
    meshes: [body, glow],
    markFound(id) {
      const i = SHRINES.findIndex(s => s.id === id);
      if (i < 0) return;
      place(glow, i, SHRINES[i], 0.62, 0.38, zero);
      glow.instanceMatrix.needsUpdate = true;
    }
  };
}
