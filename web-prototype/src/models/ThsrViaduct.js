import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// 台灣高鐵高架: the high-speed line as it crosses the western plain. Tall rectangular piers with
// flared heads, a double-track box girder with parapets, catenary portals with contact and
// messenger wires, and a 700T set: white, the orange and black waist band, small square windows
// and the long duck-bill nose. The line runs along x from -THSR_END to +THSR_END.

export const THSR_END = 400;        // past the edge of the city on both sides, lost in the haze
export const THSR_SPAN = 35;        // pier spacing; the avenue passes between the two middle piers
export const THSR_HALF_WIDTH = 4.1; // deck half-width
const PIER_H = 11.5, GIRDER = 1.5, RAIL_Y = PIER_H + GIRDER + 0.22, TRACK_Z = 1.95;

export function thsrPiers() {
  const xs = [];
  for (let x = THSR_SPAN / 2; x < THSR_END; x += THSR_SPAN) xs.push(-x, x);
  return xs.sort((a, b) => a - b);
}

// The nose: a box whose far end is squeezed in and pressed down into the flat beak.
function noseGeometry(len, W, H) {
  const g = new THREE.BoxGeometry(len, H, W, 10, 4, 4);
  g.translate(len / 2, H / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / len, y = p.getY(i) / H, z = p.getZ(i);
    const top = 1 - 0.74 * Math.pow(t, 0.85) + 0.06 * Math.sin(t * Math.PI);   // roofline falls to the beak
    const side = 1 - 0.55 * Math.pow(t, 2.2);                                  // plan view narrows late
    const round = y > 0.6 ? 1 - 0.3 * (y - 0.6) / 0.4 * (0.4 + 0.6 * t) : 1;   // shoulders roll in
    p.setY(i, y * H * Math.max(0.12, top));
    p.setZ(i, z * side * round);
  }
  g.computeVertexNormals();
  return g;
}

function train() {
  const g = new THREE.Group();
  g.name = 'thsrTrain';
  g.position.set(0, RAIL_Y, TRACK_Z);
  const white = paint(0xf6f6f2, 0.3, 0.2), orange = paint(0xf26a10, 0.4, 0.1), black = paint(0x17191c, 0.35, 0.3), roof = paint(0xcfd3d4, 0.5, 0.2), under = paint(0x3a3f44, 0.6, 0.3);
  const W = 2.9, H = 2.75, floor = 0.5, MID = 11.5, END = 8.2, NOSE = 5.2, GAP = 0.3, mids = 4;
  const total = mids * MID + 2 * (END + NOSE) + (mids + 1) * GAP;
  const lit = [];
  let x = -total / 2 + NOSE;
  const body = (x0, len) => {
    const cx = x0 + len / 2;
    box(g, len, H, W, white, cx, floor + H / 2, 0);
    box(g, len - 0.1, 0.16, W - 0.7, roof, cx, floor + H + 0.06, 0);
    box(g, len - 0.3, 0.42, W - 0.24, under, cx, floor - 0.2, 0);
    for (const bx of [x0 + 1.6, x0 + len - 1.6]) box(g, 2.0, 0.34, W - 0.5, black, bx, 0.17, 0);     // bogies
    for (const s of [-1, 1]) {
      const z = s * (W / 2 + 0.012);
      box(g, len, 0.26, 0.02, orange, cx, floor + 1.02, z);
      box(g, len, 0.09, 0.02, black, cx, floor + 0.84, z);
      const n = Math.floor((len - 2.2) / 0.95);
      for (let i = 0; i < n; i++) {
        const w = new THREE.BoxGeometry(0.56, 0.5, 0.02);
        w.translate(x0 + 1.1 + (i + 0.5) * (len - 2.2) / n, floor + 1.72, z + s * 0.004);
        lit.push(w);
      }
      for (const dx of [x0 + 0.52, x0 + len - 0.52]) box(g, 0.74, 1.95, 0.02, paint(0xe6e7e3, 0.4, 0.2), dx, floor + 1.12, z);   // doors
    }
  };
  // Tail driving car, four coaches, lead driving car.
  body(x, END); x += END + GAP;
  for (let c = 0; c < mids; c++) {
    body(x, MID);
    if (c < mids - 1) box(g, GAP + 0.1, H - 0.3, W - 0.3, black, x + MID + GAP / 2, floor + H / 2, 0);   // gangway bellows
    if (c === 1 || c === 2) {
      // Single-arm pantograph on a roof well.
      const px = x + MID / 2, py = floor + H + 0.14;
      box(g, 1.6, 0.08, 1.3, under, px, py, 0);
      rod(g, [px - 0.5, py + 0.05, 0], [px + 0.15, py + 0.75, 0], 0.035, under);
      rod(g, [px + 0.15, py + 0.75, 0], [px - 0.2, py + 1.5, 0], 0.03, under);
      box(g, 0.12, 0.05, 1.5, under, px - 0.2, py + 1.52, 0);
      for (const s of [-1, 1]) part(g, new THREE.CylinderGeometry(0.07, 0.07, 0.22, 6), paint(0x7b4b2a, 0.6), px + 0.6, py + 0.16, s * 0.45);
    }
    x += MID + GAP;
  }
  body(x, END);
  box(g, GAP + 0.1, H - 0.3, W - 0.3, black, x - GAP / 2, floor + H / 2, 0);
  box(g, GAP + 0.1, H - 0.3, W - 0.3, black, -total / 2 + NOSE + END + GAP / 2, floor + H / 2, 0);
  // Noses at both ends, with the windscreen, the orange band running on, and the coupler cover.
  for (const s of [-1, 1]) {
    const nose = part(g, noseGeometry(NOSE, W, H), white, s * (total / 2 - NOSE), floor, 0);
    if (s < 0) nose.rotation.y = Math.PI;
    const ex = s * (total / 2 - NOSE);
    const screen = box(g, 1.5, 0.05, W * 0.52, black, ex + s * 0.95, floor + H * 0.86, 0);
    screen.rotation.z = -s * 0.5;
    for (const sz of [-1, 1]) {
      const band = box(g, 3.4, 0.22, 0.02, orange, ex + s * 1.7, floor + 0.98, sz * (W / 2 - 0.1));
      band.rotation.y = sz * s * 0.13;
      band.rotation.z = -s * 0.07;
    }
    box(g, 0.5, 0.3, 0.9, under, ex + s * (NOSE - 0.5), floor + 0.05, 0);
  }
  bakePlain(g);
  const windows = new THREE.Mesh(mergeGeometries(lit), new THREE.MeshStandardMaterial({ color: 0x1c262e, emissive: 0xbfd4e6, emissiveIntensity: 0.16, roughness: 0.2 }));
  windows.name = 'thsrTrainWindows';
  g.add(windows);
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d8, emissiveIntensity: 2.6 });
  const rear = new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff1f14, emissiveIntensity: 1.8 });
  for (const z of [-0.5, 0.5]) {
    part(g, new THREE.BoxGeometry(0.3, 0.12, 0.3), head, total / 2 - 1.5, floor + 0.62, z * 1.5).name = 'thsrHeadlamp';
    part(g, new THREE.BoxGeometry(0.3, 0.12, 0.3), rear, -total / 2 + 1.5, floor + 0.62, z * 1.5).name = 'thsrTailLamp';
  }
  g.userData.length = total;
  return g;
}

export function createThsrViaductModel() {
  const group = new THREE.Group();
  group.name = 'thsrViaductSystem';
  const concrete = paint(0xb9b8b0, 0.9), shade = paint(0x9f9e97, 0.9), dark = paint(0x2a2c2e, 0.8), rail = paint(0x7d858a, 0.35, 0.8);
  const ballast = paint(0x8a857c, 0.95), steel = paint(0x6d757b, 0.4, 0.7), wire = paint(0x30363a, 0.5, 0.6), orange = paint(0xf26a10, 0.5);
  const L = THSR_END * 2, top = PIER_H + GIRDER, HW = THSR_HALF_WIDTH, piers = thsrPiers();

  for (const x of piers) {
    // Footing, a broad rectangular shaft with chamfered edges, and a head flaring out to carry the girder.
    box(group, 4.4, 0.35, 5.4, shade, x, 0.175, 0);
    box(group, 2.2, PIER_H - 2.2, 3.4, concrete, x, (PIER_H - 2.2) / 2 + 0.35, 0);
    box(group, 2.5, PIER_H - 2.2, 2.6, concrete, x, (PIER_H - 2.2) / 2 + 0.35, 0);
    box(group, 2.26, PIER_H - 4.4, 1.2, shade, x, (PIER_H - 2.2) / 2 + 0.35, 0);
    for (let k = 0; k < 4; k++) box(group, 2.5 + k * 0.08, 0.5, 3.6 + k * 0.85, concrete, x, PIER_H - 1.85 + k * 0.5, 0);
    for (const s of [-1, 1]) box(group, 0.8, 0.14, 0.8, dark, x, PIER_H + 0.03, s * 1.6);
    box(group, 0.6, 0.42, 0.02, orange, x, 2.4, 1.72);                                        // pier number plate
    rod(group, [x + 1.28, PIER_H - 2.0, -1.0], [x + 1.28, 0.35, -1.0], 0.06, steel);          // drain pipe
  }
  // Box girder: soffit, webs stepping out, and the wide top slab with a drip edge.
  box(group, L, 0.6, 3.4, concrete, 0, PIER_H + 0.4, 0);
  box(group, L, 0.5, 5.0, concrete, 0, PIER_H + 0.9, 0);
  box(group, L, 0.35, HW * 2, concrete, 0, top - 0.175, 0);
  box(group, L, 0.06, HW * 2 + 0.04, shade, 0, top - 0.36, 0);
  for (const x of piers) box(group, 0.07, GIRDER - 0.1, HW * 2 + 0.02, dark, x, PIER_H + GIRDER / 2 + 0.05, 0);
  // Two tracks on slab beds, a cable trough down the middle, parapet walls both sides.
  for (const tz of [-TRACK_Z, TRACK_Z]) {
    box(group, L, 0.1, 2.5, ballast, 0, top + 0.05, tz);
    for (const r of [-0.72, 0.72]) box(group, L, 0.12, 0.07, rail, 0, top + 0.16, tz + r);
  }
  box(group, L, 0.14, 0.5, shade, 0, top + 0.07, 0);
  for (const s of [-1, 1]) {
    box(group, L, 1.25, 0.2, concrete, 0, top + 0.625, s * (HW - 0.1));
    box(group, L, 0.08, 0.26, shade, 0, top + 1.29, s * (HW - 0.1));
  }
  // Catenary: a portal over every pier, a cantilever for each track, contact and messenger wires.
  const wireY = top + 5.5;
  for (const x of piers) {
    for (const s of [-1, 1]) {
      box(group, 0.22, 6.6, 0.22, steel, x, top + 3.3 + 1.2, s * (HW - 0.1));
      rod(group, [x, wireY + 1.1, s * (HW - 0.2)], [x, wireY + 0.75, s * TRACK_Z], 0.04, steel);
      rod(group, [x, wireY - 0.2, s * (HW - 0.2)], [x, wireY + 0.05, s * TRACK_Z], 0.03, steel);
      for (const y of [wireY + 1.1, wireY - 0.2]) part(group, new THREE.CylinderGeometry(0.07, 0.09, 0.26, 6), paint(0x7b4b2a, 0.6), x, y, s * (HW - 0.36)).rotation.x = Math.PI / 2;
    }
    box(group, 0.2, 0.2, HW * 2, steel, x, top + 7.75, 0);
  }
  for (const tz of [-TRACK_Z, TRACK_Z]) {
    box(group, L, 0.025, 0.025, wire, 0, wireY, tz);
    box(group, L, 0.03, 0.03, wire, 0, wireY + 0.75, tz);
  }
  for (const s of [-1, 1]) box(group, L, 0.03, 0.03, wire, 0, top + 7.6, s * (HW - 0.1));      // feeder wires on the mast tops
  bakePlain(group);

  const set = train();
  group.add(set);
  group.userData = { type: 'thsrViaductSystem', thsrTrain: set, wrapX: THSR_END + set.userData.length / 2 + 10 };
  return group;
}
