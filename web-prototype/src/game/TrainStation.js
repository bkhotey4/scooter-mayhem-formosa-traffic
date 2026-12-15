// TrainStation.js - a small station where the rider can change county without
// going back to the start menu. Stop on the yellow boarding tiles (or press E
// there) and a ticket board opens. Nothing is shown on the riding HUD.
import * as THREE from 'three';
import { ColorParts } from '../models/ColorMerge.js';

const TAU = Math.PI * 2;

// Building centre; the forecourt and boarding tiles face the road at x = 125.
export const STATION = { x: 151, z: -85, halfX: 6, halfZ: 13, board: { x: 137, z: -85, r: 3.5 } };

// Platform, track and the parked train behind the hall.
export const STATION_YARD = { x0: 6, x1: 16, halfZ: 19.5 };

export function stationCollider() {
  const s = STATION;
  return { minX: s.x - s.halfX, maxX: s.x + s.halfX, minZ: s.z - s.halfZ, maxZ: s.z + s.halfZ, type: 'wall' };
}

export function yardCollider() {
  const s = STATION, y = STATION_YARD;
  return { minX: s.x + y.x0, maxX: s.x + y.x1, minZ: s.z - y.halfZ, maxZ: s.z + y.halfZ, type: 'wall' };
}

// The whole plot (forecourt, hall, platform, track) for the outer-district occupancy grid.
export function stationPlot() {
  const s = STATION, y = STATION_YARD;
  return { minX: s.board.x - s.board.r - 1, maxX: s.x + y.x1 + 1, minZ: s.z - y.halfZ - 1, maxZ: s.z + y.halfZ + 1 };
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

// Upright triangle (base 2*halfW on y=0, apex at height h), extruded `depth` along +Z.
function gablePrism(halfW, h, depth) {
  const shape = new THREE.Shape([new THREE.Vector2(-halfW, 0), new THREE.Vector2(halfW, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

// Geometry of the station: `body` is lit by the scene, `glow` is its own light
// (windows, lamps, signals). Exported so the tests can check size and budget.
export function stationGeometries() {
  const s = STATION, yard = STATION_YARD;
  const p = new ColorParts(), g = new ColorParts();
  const HX = s.halfX, HZ = s.halfZ, W = HX * 2, L = HZ * 2;
  const WALL = 0xe9e1cf, DADO = 0x9c6b4a, TRIM = 0x4a3b33, ROOF = 0x2f5d62, GLASS = 0x1d2a33, STEEL = 0x59636b;

  // --- Hall ---
  p.box(W + 1.2, 0.35, L + 1.2, 0x8d8a82, 0, 0.175, 0);              // plinth
  p.box(W, 5.0, L, WALL, 0, 2.85, 0);
  p.box(W + 0.12, 1.1, L + 0.12, DADO, 0, 0.9, 0);                    // tiled dado
  p.box(W + 0.16, 0.12, L + 0.16, 0xd8c9aa, 0, 1.5, 0);
  p.box(W + 0.5, 0.3, L + 0.5, TRIM, 0, 5.5, 0);                      // cornice
  p.box(W + 1.6, 0.14, L + 1.6, 0x6d7a80, 0, 5.72, 0);                // gutter
  // Gable roof: two tiled slopes, ridge cap, tile battens.
  const pitch = 0.42, slope = (HX + 1) / Math.cos(pitch);
  for (const sx of [-1, 1]) {
    p.box(slope, 0.22, L + 1.8, ROOF, sx * (HX + 1) / 2, 5.8 + Math.tan(pitch) * (HX + 1) / 2, 0, 0, 0, -sx * pitch);
    for (let i = 1; i < 7; i++) {
      const t = i / 7, x = sx * (HX + 1) * (1 - t), y = 5.95 + Math.tan(pitch) * (HX + 1) * t;
      p.box(0.12, 0.1, L + 1.8, 0x234a4e, x, y, 0, 0, 0, -sx * pitch);
    }
  }
  p.box(0.5, 0.3, L + 2, 0x234a4e, 0, 5.95 + Math.tan(pitch) * (HX + 1), 0);
  for (const sz of [-1, 1]) {                                          // gable end walls
    p.add(gablePrism(HX, Math.tan(pitch) * HX, 0.3), WALL, 0, 5.35, sz * (HZ - 0.15) - 0.15);
    p.cyl(0.55, 0.55, 0.1, GLASS, 0, 6.5, sz * (HZ + 0.02), 12, Math.PI / 2, 0, 0);   // round attic vent
  }
  // Front (-X) facade: entrance, ticket windows, waiting-room windows.
  const fx = -HX - 0.03;
  p.box(0.2, 3.4, 5.2, GLASS, fx, 2.05, 0);                            // entrance opening
  for (const z of [-2.6, -0.87, 0.87, 2.6]) p.box(0.26, 3.4, 0.12, 0xc9d3d8, fx, 2.05, z); // door frames
  p.box(0.26, 0.14, 5.3, 0xc9d3d8, fx, 2.9, 0);
  g.box(0.1, 0.7, 5.0, 0xfff0c4, fx - 0.02, 3.35, 0);                  // lit transom
  for (const z of [-9.4, -6.6]) {                                      // two ticket windows with counters
    p.box(0.2, 1.5, 1.8, GLASS, fx, 2.4, z);
    g.box(0.1, 1.3, 1.6, 0xffe9b8, fx - 0.03, 2.4, z);
    p.box(0.6, 0.1, 2.0, 0x6e4b2a, fx - 0.2, 1.6, z);
    p.box(0.3, 0.3, 2.0, 0x1d4f8a, fx - 0.05, 3.4, z);                 // blue header
    for (const dz of [-0.9, 0.9]) p.box(0.26, 1.6, 0.1, 0xc9d3d8, fx, 2.4, z + dz);
  }
  for (const z of [6.2, 9.6]) {                                        // waiting-room windows, 2x2 panes
    g.box(0.1, 2.0, 2.4, 0xbfdfe8, fx, 2.9, z);
    p.box(0.22, 2.2, 0.1, 0xf4f1ea, fx - 0.03, 2.9, z);
    p.box(0.22, 0.1, 2.6, 0xf4f1ea, fx - 0.03, 2.9, z);
    for (const dz of [-1.25, 1.25]) p.box(0.24, 2.3, 0.12, 0xf4f1ea, fx - 0.03, 2.9, z + dz);
    for (const dy of [-1.1, 1.1]) p.box(0.24, 0.12, 2.6, 0xf4f1ea, fx - 0.03, 2.9 + dy, z);
    p.box(0.4, 0.1, 2.8, 0xd8c9aa, fx - 0.1, 1.75, z);                 // sill
  }
  // End walls: side door and high windows.
  for (const sz of [-1, 1]) {
    for (const x of [-3, 3]) { g.box(1.8, 1.2, 0.1, 0xbfdfe8, x, 3.9, sz * (HZ + 0.03)); p.box(2, 0.1, 0.2, 0xf4f1ea, x, 3.25, sz * (HZ + 0.05)); }
    p.box(1.1, 2.3, 0.14, 0x355a66, 0, 1.5, sz * (HZ + 0.03));
  }
  // Clock gable over the entrance.
  p.box(1.2, 2.6, 4.2, WALL, -HX - 0.3, 6.3, 0);
  p.add(new THREE.CylinderGeometry(0.01, 2.6, 1.5, 4, 1), ROOF, -HX - 0.3, 8.35, 0, 0, Math.PI / 4, 0);
  p.cyl(0.95, 0.95, 0.12, TRIM, -HX - 0.92, 6.6, 0, 20, 0, 0, Math.PI / 2);
  g.cyl(0.82, 0.82, 0.14, 0xfffbea, -HX - 0.94, 6.6, 0, 20, 0, 0, Math.PI / 2);
  p.box(0.05, 0.55, 0.07, 0x111111, -HX - 1.03, 6.82, 0);
  p.box(0.05, 0.07, 0.4, 0x111111, -HX - 1.03, 6.6, 0.18);
  // Front canopy on steel columns.
  p.box(3.6, 0.16, L - 1, 0x355a66, -HX - 1.8, 4.3, 0, 0, 0, 0.06);
  p.box(0.2, 0.3, L - 1, STEEL, -HX - 3.4, 4.0, 0);
  for (const z of [-11, -5.5, 0, 5.5, 11]) {
    p.cyl(0.1, 0.1, 3.75, STEEL, -HX - 3.4, 2.2, z, 8);
    p.box(0.34, 0.2, 0.34, 0x8d8a82, -HX - 3.4, 0.45, z);
    p.box(3.4, 0.1, 0.1, STEEL, -HX - 1.7, 4.08, z, 0, 0, 0.06);
    g.box(0.9, 0.06, 0.18, 0xfff6d8, -HX - 2, 4.12, z + 2.7);          // tube lights
  }
  // Forecourt furniture.
  // Benches, three in a row.
  for (const z of [3.6, 6.2, 8.8]) {
    p.box(0.55, 0.08, 1.8, 0x7a5a3a, -HX - 0.9, 0.85, z);
    p.box(0.08, 0.6, 1.8, 0x7a5a3a, -HX - 0.6, 1.2, z);
    for (const dz of [-0.8, 0.8]) p.box(0.5, 0.5, 0.06, STEEL, -HX - 0.9, 0.6, z + dz);
  }
  p.box(0.8, 1.9, 1.1, 0xd9483b, -HX - 0.5, 1.3, -11.6);               // vending machines
  p.box(0.8, 1.9, 1.1, 0x2f7fc1, -HX - 0.5, 1.3, -12.9 + 2.5);
  for (const z of [-11.6, -10.4]) g.box(0.06, 1.0, 0.8, 0xeaf6ff, -HX - 0.92, 1.6, z);
  p.cyl(0.28, 0.28, 1.1, 0x2e9e6b, -HX - 3.9, 0.9, -3.6, 12);          // post boxes, green and red
  p.cyl(0.28, 0.28, 1.1, 0xc8322b, -HX - 3.9, 0.9, -4.3, 12);
  for (const z of [-3.6, -4.3]) p.cyl(0.31, 0.31, 0.12, 0x2b2420, -HX - 3.9, 1.5, z, 12);
  p.box(0.12, 2.2, 1.6, 0xf4f1ea, -HX - 0.2, 2.1, -4.2);               // timetable board
  p.box(0.14, 0.3, 1.7, 0x1d4f8a, -HX - 0.2, 3.3, -4.2);
  for (const z of [-12, 12]) {                                         // planters with shrubs
    p.box(1.2, 0.6, 1.2, 0x7d776c, -HX - 3.9, 0.65, z);
    p.add(new THREE.SphereGeometry(0.75, 7, 5), 0x3f7d46, -HX - 3.9, 1.45, z);
  }
  // Bicycle rack with three parked bikes.
  for (let i = 0; i < 5; i++) p.add(new THREE.TorusGeometry(0.42, 0.03, 4, 10, Math.PI), STEEL, -HX - 4.4, 0.36, 7.2 + i * 0.7, 0, Math.PI / 2, 0);
  for (const [i, c] of [[0, 0xd9483b], [2, 0x2f7fc1], [3, 0xf2b134]]) {
    const z = 7.2 + i * 0.7 + 0.12;
    for (const dx of [-0.52, 0.52]) p.add(new THREE.TorusGeometry(0.3, 0.025, 4, 12), 0x222222, -HX - 4.4 + dx, 0.66, z);
    p.box(1.0, 0.05, 0.05, c, -HX - 4.4, 0.86, z, 0, 0, 0.25);
    p.box(0.05, 0.5, 0.05, c, -HX - 4.1, 0.95, z);
    p.box(0.3, 0.05, 0.14, 0x222222, -HX - 4.15, 1.22, z);
  }
  // Boarding tiles (tactile paving) with a guide strip to the door, and bollards along the kerb.
  const bx = s.board.x - s.x;
  p.cyl(s.board.r, s.board.r, 0.06, 0x7b766d, bx, 0.03, 0, 32);
  p.add(new THREE.TorusGeometry(s.board.r - 0.5, 0.28, 4, 40), 0xf2c230, bx, 0.07, 0, Math.PI / 2, 0, 0);
  p.box(-HX - bx - 0.4, 0.05, 0.5, 0xf2c230, (bx - HX) / 2, 0.06, 0);
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9; g.cyl(0.07, 0.07, 0.05, 0xfff0a0, bx + Math.sin(a) * (s.board.r - 0.5), 0.2, Math.cos(a) * (s.board.r - 0.5), 6); }
  for (const z of [-8, -6.5, 6.5, 8]) { p.cyl(0.12, 0.12, 0.9, 0x39434d, bx - s.board.r - 0.3, 0.45, z, 8); g.cyl(0.125, 0.125, 0.08, 0xffd76a, bx - s.board.r - 0.3, 0.8, z, 8); }
  // Station pole sign by the road and two flagpoles.
  p.cyl(0.09, 0.09, 5, STEEL, bx - s.board.r - 0.3, 2.5, -11.5, 8);
  p.box(0.16, 1.0, 1.6, 0x1d4f8a, bx - s.board.r - 0.3, 4.6, -11.5);
  g.box(0.18, 0.5, 0.9, 0xffffff, bx - s.board.r - 0.3, 4.6, -11.5);
  for (const z of [10.6, 11.6]) { p.cyl(0.04, 0.05, 7, 0xc9d3d8, bx - s.board.r - 0.3, 3.5, z, 6); p.box(0.03, 0.7, 1.1, z > 11 ? 0xc8322b : 0x1d4f8a, bx - s.board.r - 0.3, 6.5, z + 0.58); }

  // --- Platform, canopy and track behind the hall ---
  const PZ = yard.halfZ, px = HX + 2.2;
  p.box(4.4, 1.0, PZ * 2, 0xb9b4a8, px, 0.5, 0);
  p.box(0.5, 0.04, PZ * 2, 0xf2c230, px + 1.75, 1.02, 0);              // yellow tactile line
  p.box(0.12, 0.04, PZ * 2, 0xf4f1ea, px + 2.12, 1.02, 0);
  p.box(4.6, 0.14, PZ * 2 - 6, 0x355a66, px, 4.5, 0);                  // canopy
  p.box(4.8, 0.3, 0.2, STEEL, px, 4.35, 0);
  for (let i = -3; i <= 3; i++) {
    const z = i * 5;
    p.cyl(0.11, 0.11, 3.4, STEEL, px, 2.7, z, 8);
    p.box(4.4, 0.12, 0.12, STEEL, px, 4.38, z);
    g.box(0.16, 0.06, 1.2, 0xfff6d8, px + 0.9, 4.38, z + 2.5);
  }
  for (const z of [-12.5, 7.5]) {                                      // platform benches
    p.box(0.5, 0.08, 2.0, 0x2f7fc1, px - 0.9, 1.45, z);
    p.box(0.08, 0.5, 2.0, 0x2f7fc1, px - 1.15, 1.75, z);
    for (const dz of [-0.9, 0.9]) p.box(0.45, 0.45, 0.06, STEEL, px - 0.9, 1.22, z + dz);
  }
  for (const z of [-7.5, 12.5]) {                                      // station name boards (white, blue band)
    for (const dz of [-1.1, 1.1]) p.cyl(0.05, 0.05, 2.2, STEEL, px - 1.5, 2.1, z + dz, 6);
    p.box(0.1, 1.0, 2.6, 0xf7f7f2, px - 1.5, 2.9, z);
    p.box(0.12, 0.18, 2.6, 0x1d4f8a, px - 1.5, 2.72, z);
  }
  p.box(0.5, 1.0, 0.5, 0x39434d, px - 1.4, 1.5, 0);                    // ticket gate posts
  for (const z of [-1.4, 1.4]) { p.box(1.4, 1.0, 0.3, 0xc9d3d8, HX + 0.9, 1.5, z); g.box(0.3, 0.06, 0.2, 0x39ff7a, HX + 0.4, 2.02, z); }
  // Ballast, sleepers, rails.
  const tx = HX + 7.2;
  p.box(5.2, 0.3, PZ * 2, 0x6a625a, tx, 0.15, 0);
  p.box(3.2, 0.16, PZ * 2, 0x7c746b, tx, 0.36, 0);
  for (let i = 0; i < 56; i++) p.box(2.5, 0.12, 0.26, 0x4c3f36, tx, 0.47, -PZ + 0.5 + i * 0.69);
  for (const dx of [-0.53, 0.53]) { p.box(0.08, 0.14, PZ * 2, 0x8f9498, tx + dx, 0.58, 0); p.box(0.05, 0.02, PZ * 2, 0xd7dbde, tx + dx, 0.66, 0); }
  p.box(0.6, 1.0, 2.2, 0xc8322b, tx, 0.8, PZ - 0.4);                   // buffer stop
  p.box(0.7, 0.3, 2.4, 0xf4f1ea, tx, 1.1, PZ - 0.4);
  // Signal mast and overhead line posts.
  p.cyl(0.09, 0.09, 5, STEEL, tx + 2.2, 2.5, -PZ + 1.5, 8);
  p.box(0.35, 1.3, 0.45, 0x1b1f22, tx + 2.2, 4.6, -PZ + 1.5);
  g.add(new THREE.SphereGeometry(0.13, 8, 6), 0x39ff7a, tx + 2.2, 4.95, -PZ + 1.27);
  p.add(new THREE.SphereGeometry(0.13, 8, 6), 0x4a1512, tx + 2.2, 4.3, -PZ + 1.27);
  for (const z of [-14, 0, 14]) { p.cyl(0.12, 0.14, 7.2, STEEL, tx + 2.3, 3.6, z, 8); p.box(2.6, 0.1, 0.1, STEEL, tx + 1.1, 6.6, z); p.box(0.08, 0.5, 0.08, 0x8a5a3a, tx, 6.35, z); }
  p.box(0.04, 0.04, PZ * 2, 0x2b2b2b, tx, 6.08, 0);                    // contact wire

  // --- A two-car local train waiting at the platform (own livery: cream with a teal band) ---
  const car = (zc, front) => {
    const len = 17.2, y0 = 0.95;
    p.box(2.7, 2.5, len, 0xf2ecdc, tx, y0 + 1.5, zc);
    p.box(2.74, 0.55, len + 0.02, 0x1f7a78, tx, y0 + 1.0, zc);         // band
    p.box(2.76, 0.1, len + 0.02, 0xe8a531, tx, y0 + 1.36, zc);
    p.box(2.5, 0.3, len - 0.4, 0xc9cfd2, tx, y0 + 2.85, zc);           // roof
    p.box(2.2, 0.5, len, 0x33383c, tx, y0 + 0.05, zc);                 // underframe
    for (const dz of [-5.6, 5.6]) {                                     // bogies
      p.box(2.3, 0.5, 2.8, 0x22262a, tx, 0.9, zc + dz);
      for (const w of [-0.9, 0.9]) for (const dx of [-0.53, 0.53]) p.cyl(0.4, 0.4, 0.12, 0x15181a, tx + dx, 1.06, zc + dz + w, 12, 0, 0, Math.PI / 2);
    }
    for (const side of [-1, 1]) {
      const xs = tx + side * 1.36;
      for (let i = 0; i < 7; i++) {                                     // windows, some lit
        const z = zc - 6.3 + i * 2.1;
        if (Math.abs(z - (zc - 4.2)) < 0.2 || Math.abs(z - (zc + 4.2)) < 0.2) {            // doors
          p.box(0.06, 2.0, 1.3, 0xd9d2bf, xs, y0 + 1.35, z);
          g.box(0.07, 0.7, 0.9, 0xcfe9f2, xs + side * 0.01, y0 + 1.9, z);
          p.box(0.08, 2.0, 0.04, 0x33383c, xs + side * 0.01, y0 + 1.35, z);
        } else g.box(0.06, 0.85, 1.6, 0xd6eef5, xs, y0 + 1.95, z);
      }
      p.box(0.07, 0.95, 13.2, 0x1c2227, xs - side * 0.012, y0 + 1.95, zc);   // window band surround
    }
    for (const dz of [-3, 3]) p.box(1.4, 0.35, 2.2, 0xaeb5b9, tx, y0 + 3.15, zc + dz); // roof AC units
    const zf = zc + front * (len / 2);
    p.box(2.6, 1.1, 0.12, 0x1c2227, tx, y0 + 2.0, zf + front * 0.02);   // cab windscreen
    p.box(2.74, 0.9, 0.14, 0x1f7a78, tx, y0 + 0.95, zf + front * 0.02);
    for (const dx of [-0.95, 0.95]) g.add(new THREE.SphereGeometry(0.14, 8, 6), front > 0 ? 0xfff6d8 : 0xff3b30, tx + dx, y0 + 0.95, zf + front * 0.1);
    g.box(1.0, 0.26, 0.06, 0xffb347, tx, y0 + 2.75, zf + front * 0.09);  // destination display
    p.box(1.2, 0.35, 0.5, 0x22262a, tx, 0.75, zf + front * 0.3);        // coupler / pilot
  };
  car(-8.9, -1); car(8.9, 1);
  p.box(2.3, 2.3, 0.6, 0x2a2d30, tx, 2.3, 0);                          // gangway between cars
  for (const dz of [-0.6, 0.6]) p.box(1.6, 0.06, 0.06, STEEL, tx, 5.4, -8.9 + dz * 2, 0, 0, 0); // pantograph head
  p.box(0.06, 1.3, 0.06, STEEL, tx, 4.75, -8.9, 0.5, 0, 0);
  p.box(0.06, 1.3, 0.06, STEEL, tx, 4.75, -8.9, -0.5, 0, 0);
  p.box(1.8, 0.05, 0.3, 0x2b2b2b, tx, 6.0, -8.9);
  return { body: p.geometry(), glow: g.geometry() };
}

export function buildStation(scene, factory, city) {
  const s = STATION;
  const group = new THREE.Group();
  group.name = 'train-station';
  group.position.set(s.x, 0, s.z);
  const geo = stationGeometries();
  const body = new THREE.Mesh(geo.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  body.castShadow = true; body.receiveShadow = true;
  const glow = new THREE.Mesh(geo.glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  group.add(body, glow);

  // Name board above the door, repainted when the county changes.
  const signMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.5), signMat);
  sign.position.set(-s.halfX - 3.55, 5.0, 0);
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
