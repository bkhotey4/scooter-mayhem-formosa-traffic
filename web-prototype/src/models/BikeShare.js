import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// A public bike-share station as it stands on a Taiwanese kerb: a ground rail with a row of
// lock posts, white-and-yellow bikes nosed into them at an angle, a payment kiosk under a
// small solar panel and a station board on a post.
// The row runs along x; the posts stand at the back (-z) and the bikes' tails point to +z.

const DOCKS = 6, PITCH = 1.15, FIRST = -2.3, EMPTY = 3;   // one dock is left free, as if a bike is out

function bike(parent, x, z, turn) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  const white = paint(0xf4f4f0, 0.4, 0.2), yellow = paint(0xffc400, 0.45, 0.1), tyre = paint(0x1b1c1e, 0.9);
  const steel = paint(0x9aa0a4, 0.35, 0.7), dark = paint(0x2c3034, 0.7);
  // Local frame: the bike points along +z, front wheel at +0.52.
  for (const wz of [-0.52, 0.52]) {
    const wheel = part(g, new THREE.TorusGeometry(0.3, 0.028, 5, 14), tyre, 0, 0.33, wz);
    wheel.rotation.y = Math.PI / 2;
    const hub = part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.1, 6), steel, 0, 0.33, wz);
    hub.rotation.z = Math.PI / 2;
    // Mudguard: three flat pieces following the tyre.
    for (const [a, len] of [[-0.75, 0.3], [0, 0.34], [0.75, 0.3]]) {
      const guard = box(g, 0.075, 0.015, len, yellow, 0, 0.33 + Math.cos(a) * 0.36, wz + Math.sin(a) * 0.36);
      guard.rotation.x = a;
    }
  }
  const bb = [0, 0.33, -0.06], head = [0, 0.82, 0.36], seat = [0, 0.86, -0.27], rear = [0, 0.33, -0.52], front = [0, 0.33, 0.52];
  rod(g, bb, head, 0.036, white);                       // low step-through tube
  rod(g, bb, seat, 0.03, white);                        // seat tube
  rod(g, rear, bb, 0.022, white);                       // chain stay
  rod(g, rear, seat, 0.018, white);                     // seat stay
  rod(g, head, front, 0.024, white);                    // fork
  rod(g, head, [0, 1.06, 0.3], 0.02, steel);            // stem
  rod(g, [-0.27, 1.06, 0.28], [0.27, 1.06, 0.28], 0.016, steel);
  for (const sx of [-0.25, 0.25]) box(g, 0.1, 0.035, 0.035, dark, sx, 1.06, 0.28);
  rod(g, seat, [0, 0.98, -0.3], 0.016, steel);          // seat post
  box(g, 0.17, 0.055, 0.27, dark, 0, 1.0, -0.31);
  box(g, 0.1, 0.16, 0.34, yellow, 0, 0.47, -0.3);       // chain case
  box(g, 0.05, 0.03, 0.16, dark, 0.11, 0.2, -0.02);     // pedal
  box(g, 0.05, 0.03, 0.16, dark, -0.11, 0.42, -0.1);
  // Basket with the yellow front panel, and the dock tongue under it.
  box(g, 0.34, 0.2, 0.26, dark, 0, 0.84, 0.56);
  box(g, 0.34, 0.2, 0.015, yellow, 0, 0.84, 0.7);
  box(g, 0.07, 0.07, 0.2, steel, 0, 0.62, 0.74);
  // Rear rack lamp.
  box(g, 0.09, 0.05, 0.03, paint(0xb71c1c, 0.4), 0, 0.72, -0.87);
  return g;
}

export function createYoubikeStationModel(factory) {
  const station = new THREE.Group();
  station.name = 'youbikeStation';
  const steel = paint(0x8d9499, 0.4, 0.7), dark = paint(0x30363b, 0.5, 0.4), yellow = paint(0xffc400, 0.45, 0.1);
  const white = paint(0xf4f4f0, 0.5, 0.1), concrete = paint(0x9a9a94, 0.9);
  const backZ = -0.42, lean = 0.95;

  // Ground rail the posts bolt to.
  const span = PITCH * (DOCKS - 1);
  box(station, span + 0.8, 0.05, 0.34, steel, FIRST + span / 2, 0.025, backZ);
  const markers = [];
  for (let i = 0; i < DOCKS; i++) {
    const x = FIRST + i * PITCH;
    // Lock post: dark column, yellow cap with the card pad sloping towards the user.
    box(station, 0.16, 0.78, 0.2, dark, x, 0.44, backZ);
    const cap = box(station, 0.2, 0.07, 0.26, yellow, x, 0.86, backZ + 0.01);
    cap.rotation.x = 0.35;
    box(station, 0.09, 0.09, 0.05, steel, x + 0.02, 0.62, backZ + 0.12);          // lock mouth
    box(station, 0.035, 0.035, 0.02, paint(0x2e7d32, 0.4), x - 0.05, 0.79, backZ + 0.11);
    if (i === EMPTY) continue;
    // The bike's tongue sits in the lock mouth; its tail swings out towards +z.
    const bx = x + 0.02 + Math.sin(lean) * 0.74, bz = backZ + 0.14 + Math.cos(lean) * 0.74;
    bike(station, bx, bz, Math.PI + lean);
    const marker = new THREE.Object3D();
    marker.position.set(bx, 0, bz);
    markers.push(marker);
  }

  // Kiosk: slim totem with a hooded screen and card reader, on a small plinth.
  const kx = FIRST - 1.25;
  box(station, 0.6, 0.06, 0.46, concrete, kx, 0.03, backZ);
  box(station, 0.46, 1.5, 0.3, dark, kx, 0.81, backZ);
  box(station, 0.5, 0.16, 0.34, yellow, kx, 1.64, backZ);
  box(station, 0.42, 0.04, 0.12, dark, kx, 1.47, backZ + 0.2);                    // screen hood
  box(station, 0.14, 0.2, 0.03, steel, kx + 0.1, 0.92, backZ + 0.16);             // card reader
  box(station, 0.2, 0.12, 0.03, white, kx - 0.1, 0.94, backZ + 0.16);             // instructions
  // Solar panel on a mast behind the kiosk.
  rod(station, [kx - 0.38, 0, backZ - 0.05], [kx - 0.38, 2.75, backZ - 0.05], 0.045, steel);
  const panel = box(station, 1.05, 0.04, 0.7, paint(0x14294d, 0.25, 0.6), kx - 0.2, 2.82, backZ + 0.05);
  panel.rotation.x = 0.3;
  const frame = box(station, 1.1, 0.025, 0.75, steel, kx - 0.2, 2.8, backZ + 0.05);
  frame.rotation.x = 0.3;
  // Station board on its own post at the far end, readable from both sides.
  const sx = FIRST + span + 0.95;
  box(station, 0.3, 0.05, 0.3, concrete, sx, 0.025, backZ);
  rod(station, [sx, 0, backZ], [sx, 2.5, backZ], 0.04, steel);
  box(station, 0.06, 0.62, 1.3, yellow, sx, 2.15, backZ + 0.55);
  rod(station, [sx, 2.4, backZ], [sx, 2.4, backZ + 1.1], 0.02, steel);
  bakePlain(station);

  // Lit parts stay out of the bake.
  const screen = part(station, new THREE.PlaneGeometry(0.3, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x0b2a33, emissive: 0x00bcd4, emissiveIntensity: 1.3, roughness: 0.3 }), kx, 1.32, backZ + 0.155);
  screen.castShadow = false;
  if (factory?.createTextTexture) {
    const slot = '_bikeShareSign';
    const face = factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({
      map: factory.createTextTexture('YouBike 2.0', '#ffc400', '#1b1b1b', 40, '微笑單車 租賃站'), roughness: 0.55
    }));
    for (const side of [-1, 1]) {
      const p = part(station, new THREE.PlaneGeometry(1.26, 0.58), face, sx + side * 0.032, 2.15, backZ + 0.55);
      p.rotation.y = side * Math.PI / 2;
      p.castShadow = false;
    }
  }
  markers.forEach(m => station.add(m));
  station.userData.bikes = markers;
  return station;
}
