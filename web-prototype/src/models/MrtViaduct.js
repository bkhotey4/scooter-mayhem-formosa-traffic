import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// An elevated metro line the way Taipei's run beside a boulevard: single hammerhead piers every
// thirty-odd metres, a concrete box girder with parapets and a noise wall on the building side,
// two running rails and a power rail, and a four-car driverless train. The line runs along x.
// userData.mrtTrain is the train group the traffic system slides along the deck.

export const MRT_PIERS = [-320, -285, -255, -225, -195, -165, -135, -105, -75, -45, -15, 15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 320];
export const MRT_END = 327;          // the deck runs from -MRT_END to +MRT_END, past the outermost road
const PIER_H = 9.6, GIRDER = 1.25, RAIL_Y = PIER_H + GIRDER + 0.2;

function train() {
  const g = new THREE.Group();
  g.name = 'mrtTrain';
  g.position.set(0, RAIL_Y, 0);
  const white = paint(0xf3f3ef, 0.35, 0.15), blue = paint(0x0b62a8, 0.4, 0.1), dark = paint(0x1b2026, 0.5, 0.3), roof = paint(0xc3c7c9, 0.5, 0.2), steel = paint(0x5a5f64, 0.5, 0.6);
  const CAR = 6.4, GAP = 0.35, W = 2.3, floor = 0.42, H = 2.25, n = 4, total = n * CAR + (n - 1) * GAP;
  const lit = [];
  for (let c = 0; c < n; c++) {
    const cx = -total / 2 + CAR / 2 + c * (CAR + GAP), lead = c === n - 1, tail = c === 0;
    const x0 = cx - CAR / 2 + (tail ? 0.8 : 0), x1 = cx + CAR / 2 - (lead ? 0.8 : 0), len = x1 - x0, mx = (x0 + x1) / 2;
    box(g, len, H, W, white, mx, floor + H / 2, 0);
    box(g, len, 0.34, W + 0.02, blue, mx, floor + 0.5, 0);
    box(g, len - 0.3, 0.18, W - 0.5, roof, mx, floor + H + 0.08, 0);
    box(g, 2.2, 0.22, 1.5, roof, cx, floor + H + 0.25, 0);                 // air-conditioner
    box(g, len - 0.6, 0.3, W - 0.3, dark, mx, floor - 0.14, 0);            // underframe
    for (const bx of [cx - 1.9, cx + 1.9]) {
      box(g, 1.5, 0.22, 1.9, steel, bx, 0.2, 0);
      for (const wx of [-0.5, 0.5]) for (const wz of [-0.72, 0.72]) { const w = part(g, new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), dark, bx + wx, 0.2, wz); w.rotation.x = Math.PI / 2; }
    }
    // Doors and the window band on both sides. Windows are lit from inside.
    for (const s of [-1, 1]) {
      const z = s * (W / 2 + 0.012);
      box(g, len - 0.5, 0.82, 0.02, dark, mx, floor + 1.42, z);
      for (const dx of [cx - 1.6, cx + 1.6]) {
        box(g, 1.2, 1.9, 0.03, white, dx, floor + 1.0, z);
        box(g, 0.025, 1.9, 0.04, dark, dx, floor + 1.0, z);
        for (const h of [-0.3, 0.3]) { const w = new THREE.BoxGeometry(0.4, 0.75, 0.02); w.translate(dx + h, floor + 1.45, z + s * 0.012); lit.push(w); }
      }
      for (const wx of [cx - 2.75, cx, cx + 2.75]) {
        if (wx - 0.6 < x0 || wx + 0.6 > x1) continue;
        const w = new THREE.BoxGeometry(wx === cx ? 1.7 : 0.75, 0.7, 0.02);
        w.translate(wx, floor + 1.44, z + s * 0.012);
        lit.push(w);
      }
    }
    if (c < n - 1) box(g, GAP + 0.1, H - 0.4, W - 0.6, dark, cx + CAR / 2 + GAP / 2, floor + H / 2 - 0.1, 0);   // gangway
    // Cab ends: the body steps in and down to a raked windscreen.
    for (const [end, s] of [[lead, 1], [tail, -1]]) {
      if (!end) continue;
      const ex = s > 0 ? x1 : x0;
      box(g, 0.45, H * 0.94, W * 0.94, white, ex + s * 0.22, floor + H * 0.47, 0);
      box(g, 0.4, H * 0.8, W * 0.82, white, ex + s * 0.6, floor + H * 0.4, 0);
      box(g, 0.85, 0.34, W * 0.9, blue, ex + s * 0.42, floor + 0.5, 0);
      const screen = box(g, 0.06, 1.05, W * 0.7, dark, ex + s * 0.72, floor + 1.45, 0);
      screen.rotation.z = s * 0.32;
      box(g, 0.3, 0.3, 1.0, dark, ex + s * 0.75, 0.3, 0);                  // coupler
    }
  }
  bakePlain(g);
  const windows = new THREE.Mesh(mergeGeometries(lit), new THREE.MeshStandardMaterial({ color: 0x25333d, emissive: 0xcfe9ff, emissiveIntensity: 0.55, roughness: 0.2 }));
  windows.name = 'mrtTrainWindows';
  g.add(windows);
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d8, emissiveIntensity: 2.6 });
  const rear = new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff1f14, emissiveIntensity: 1.8 });
  for (const z of [-0.7, 0.7]) {
    part(g, new THREE.BoxGeometry(0.05, 0.14, 0.3), head, total / 2 + 0.02, floor + 0.62, z).castShadow = false;
    part(g, new THREE.BoxGeometry(0.05, 0.12, 0.26), rear, -total / 2 - 0.02, floor + 0.62, z).castShadow = false;
  }
  g.userData.length = total;
  return g;
}

export function createMrtViaductModel() {
  const group = new THREE.Group();
  group.name = 'mrtViaductSystem';
  const concrete = paint(0xb4b3ac, 0.9), shade = paint(0x9c9b94, 0.9), dark = paint(0x2a2c2e, 0.8), rail = paint(0x7d858a, 0.35, 0.8);
  const panel = paint(0xc9d6da, 0.35, 0.2), yellow = paint(0xffd21f, 0.5), steel = paint(0x8d9499, 0.4, 0.7);
  const L = MRT_END * 2, top = PIER_H + GIRDER;

  // Piers: footing, a waisted rectangular column with a recessed face, and a hammerhead cap.
  for (const x of MRT_PIERS) {
    box(group, 2.6, 0.3, 2.6, shade, x, 0.15, 0);
    box(group, 1.5, PIER_H - 1.3, 1.7, concrete, x, (PIER_H - 1.3) / 2 + 0.3, 0);
    box(group, 1.54, PIER_H - 2.6, 0.9, shade, x, (PIER_H - 1.3) / 2 + 0.3, 0);
    box(group, 1.7, 0.5, 2.6, concrete, x, PIER_H - 0.95, 0);
    box(group, 1.9, 0.6, 3.6, concrete, x, PIER_H - 0.4, 0);
    for (const s of [-1, 1]) box(group, 0.6, 0.12, 0.6, dark, x, PIER_H - 0.05, s * 1.0);     // bearings
    box(group, 0.5, 0.36, 0.02, yellow, x, 2.2, 0.86);                                         // pier number plate
    rod(group, [x + 0.76, PIER_H - 1.2, -0.6], [x + 0.76, 0.3, -0.6], 0.05, steel);            // drain pipe
  }
  // Box girder: narrow soffit, sloped webs suggested by a second step, wide top slab.
  box(group, L, 0.55, 2.0, concrete, 0, PIER_H + 0.275, 0);
  box(group, L, 0.45, 3.0, concrete, 0, PIER_H + 0.775, 0);
  box(group, L, 0.25, 4.6, concrete, 0, top - 0.125, 0);
  box(group, L, 0.06, 4.64, shade, 0, top - 0.26, 0);                                          // drip edge shadow
  // Segment joints over every pier.
  for (const x of MRT_PIERS) box(group, 0.06, GIRDER + 0.02, 4.62, dark, x, PIER_H + GIRDER / 2, 0);
  // Track: plinths, two running rails, the covered power rail, a walkway on the road side.
  for (const z of [-0.72, 0.72]) {
    box(group, L, 0.14, 0.5, shade, 0, top + 0.07, z);
    box(group, L, 0.1, 0.07, rail, 0, top + 0.19, z);
  }
  box(group, L, 0.12, 0.16, yellow, 0, top + 0.3, -1.45);
  box(group, L, 0.05, 0.7, steel, 0, top + 0.1, 1.75);
  // Parapets both sides; the building side (-z) carries a noise wall of pale panels between posts.
  for (const z of [-2.2, 2.2]) box(group, L, 0.95, 0.18, concrete, 0, top + 0.475, z);
  box(group, L, 1.5, 0.06, panel, 0, top + 1.7, -2.2);
  box(group, L, 0.08, 0.12, steel, 0, top + 2.47, -2.2);
  for (let x = -MRT_END; x <= MRT_END; x += 3) box(group, 0.1, 1.55, 0.12, steel, x, top + 1.72, -2.2);
  box(group, L, 0.05, 0.05, steel, 0, top + 1.2, 2.2);                                          // handrail on the walkway side
  for (let x = -MRT_END; x <= MRT_END; x += 6) box(group, 0.05, 0.28, 0.05, steel, x, top + 1.08, 2.2);
  // Line-side signals and cable cabinets every few spans; buffer stops at both ends.
  for (let i = 1; i < MRT_PIERS.length; i += 3) {
    const x = MRT_PIERS[i] + 2;
    box(group, 0.08, 1.3, 0.08, steel, x, top + 0.75, 1.95);
    box(group, 0.22, 0.42, 0.16, dark, x, top + 1.5, 1.95);
    box(group, 0.7, 0.6, 0.3, steel, x + 6, top + 0.4, 1.9);
  }
  for (const s of [-1, 1]) {
    box(group, 0.4, 1.1, 4.6, concrete, s * (MRT_END - 0.2), top + 0.55, 0);
    box(group, 0.3, 0.5, 2.0, paint(0xd3202a, 0.5), s * (MRT_END - 1.2), top + 0.6, 0);
  }
  bakePlain(group);

  const cars = train();
  group.add(cars);
  group.userData = { type: 'mrtViaductSystem', mrtTrain: cars, trackEnd: MRT_END - 4 - cars.userData.length / 2 };
  return group;
}
