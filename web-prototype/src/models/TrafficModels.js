import * as THREE from 'three';
import { paint, part, box as roundedBox, rod } from './StreetArt.js';
import { bodyShell, plate } from './VehicleModels.js';
import { flattenRigid } from './Flatten.js';

// Street traffic the player rubs shoulders with: the market grandma's 50cc,
// the blue 發財車 and the yellow garbage truck. Every material comes from
// paint() or factory.materials so flattenRigid can merge each vehicle down to
// one mesh per material. Names the game looks up (blinker, grandmaSunVisor,
// garbageHopper, trashTargetRing, garbageBeacon*/garbageStrobe*) are kept.

// Rounded edges cost ~200 triangles a box; small trim stays sharp.
export function box(parent, w, h, d, material, x = 0, y = 0, z = 0, radius = 0) {
  return roundedBox(parent, w, h, d, material, x, y, z, w * h * d > 0.02 ? radius : 0);
}

const geoCache = new Map();
export function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// Light wheel: tyre torus, rim disc and a hub cap. Axle along X.
export function lightWheel(parent, factory, x, y, z, radius, width, rimMat, spokes = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tire = part(g, cached(`tire${radius}/${width}`, () => new THREE.TorusGeometry(radius * 0.74, width * 0.5, 8, 20)), factory.materials.tireRubber);
  tire.rotation.y = Math.PI / 2;
  tire.scale.z = Math.min(1.6, radius * 0.52 / (width * 0.5));
  const rim = part(g, cached(`rim${radius}/${width}`, () => new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.9, 16)), rimMat);
  rim.rotation.z = Math.PI / 2;
  const side = Math.sign(x) || 1;
  const cap = part(g, cached(`cap${radius}`, () => new THREE.CylinderGeometry(radius * 0.2, radius * 0.24, 0.05, 10)), factory.materials.chrome, side * width * 0.47);
  cap.rotation.z = Math.PI / 2;
  for (let i = 0; i < spokes; i++) {
    const nut = part(g, cached('nut', () => new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6)), factory.materials.chrome,
      side * width * 0.47, Math.sin(i / spokes * Math.PI * 2) * radius * 0.32, Math.cos(i / spokes * Math.PI * 2) * radius * 0.32);
    nut.rotation.z = Math.PI / 2;
  }
  // Spinning wheels are kept apart from the body merge; fold the nuts into the cap.
  if (spokes) flattenRigid(g);
  parent.add(g);
  return g;
}

// Hand-painted 碎花 fabric shared by every grandma (cardigan and arm sleeves).
let floralMaterial = null;
function floral() {
  if (floralMaterial) return floralMaterial;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#6d2a8c'; x.fillRect(0, 0, 128, 128);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const cx = r() * 128, cy = r() * 128, col = ['#f48fb1', '#fff59d', '#f8bbd0', '#ce93d8'][i % 4];
    x.fillStyle = col;
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2;
      x.beginPath(); x.arc(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3.2, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#ffeb3b'; x.beginPath(); x.arc(cx, cy, 2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4caf50'; x.fillRect(cx + 5, cy + 3, 5, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  floralMaterial = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  return floralMaterial;
}

// Market grandma on a mint 50cc: lofted leg shield and tail, wire basket of
// scallions, red crate with a pineapple, floral cardigan and arm sleeves.
export function createGrandmaScooterModel(factory) {
  const m = factory.materials;
  const scooter = new THREE.Group();
  scooter.userData = {
    type: 'grandma', speed: 5.5, blinkerOn: true, blinkerTimer: 0, ghostCutTriggered: false,
    ghostCutProgress: 0, laneX: 4.8, targetX: -3.5, dodgeAwarded: false
  };
  const mint = paint(0x8fd3c4, 0.38, 0.05), cream = paint(0xf3ecd8, 0.5), dark = paint(0x2b3133, 0.6);
  const steel = paint(0x9aa5a8, 0.35, 0.7), wire = dark;

  // Wheels with front fender and a short fork.
  lightWheel(scooter, factory, 0, 0.21, 0.6, 0.21, 0.1, steel);
  lightWheel(scooter, factory, 0, 0.21, -0.5, 0.21, 0.11, steel);
  const fender = part(scooter, new THREE.TorusGeometry(0.22, 0.055, 6, 12, Math.PI * 0.85), mint, 0, 0.22, 0.6);
  fender.rotation.set(0, Math.PI / 2, Math.PI * 0.12);
  fender.scale.z = 1.4;
  for (const sx of [-1, 1]) rod(scooter, [sx * 0.07, 0.21, 0.6], [sx * 0.06, 0.62, 0.5], 0.018, steel);

  // Leg shield, floorboard, tail body and seat are lofted sections.
  part(scooter, bodyShell([[0.3, 0.17, 0.3, 0.98], [0.4, 0.23, 0.28, 1.0], [0.52, 0.21, 0.36, 0.96], [0.6, 0.12, 0.52, 0.86]], 16), mint);
  box(scooter, 0.36, 0.06, 0.62, dark, 0, 0.32, 0.0, 0.02);
  for (let i = 0; i < 4; i++) box(scooter, 0.3, 0.012, 0.03, m.blackPlastic, 0, 0.356, -0.22 + i * 0.13);
  part(scooter, bodyShell([[-0.78, 0.09, 0.42, 0.6], [-0.66, 0.18, 0.32, 0.7], [-0.25, 0.21, 0.3, 0.72], [0.02, 0.18, 0.31, 0.64], [0.12, 0.12, 0.34, 0.5]], 16), mint);
  part(scooter, bodyShell([[-0.66, 0.11, 0.68, 0.75], [-0.56, 0.16, 0.67, 0.8], [-0.08, 0.17, 0.67, 0.8], [0.06, 0.12, 0.68, 0.76]], 14), dark);
  box(scooter, 0.42, 0.02, 0.05, cream, 0, 0.6, -0.24);              // chrome-white side stripe
  box(scooter, 0.14, 0.18, 0.42, dark, 0.11, 0.3, -0.42, 0.04);       // engine & swing arm
  rod(scooter, [-0.12, 0.25, -0.6], [-0.14, 0.32, -0.2], 0.035, steel); // muffler
  box(scooter, 0.18, 0.07, 0.04, m.taillight, 0, 0.6, -0.79, 0.015);
  plate(scooter, factory, 'GMA-520', -0.8, 0.44, true).scale.setScalar(0.6);

  // Steering head, handlebar cover with round headlight, mirrors and grips.
  rod(scooter, [0, 0.62, 0.5], [0, 0.98, 0.46], 0.035, mint);
  box(scooter, 0.5, 0.1, 0.16, mint, 0, 1.0, 0.45, 0.04);
  const lamp = part(scooter, cached('gLamp', () => new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14)), m.headlight, 0, 1.0, 0.535);
  lamp.rotation.x = Math.PI / 2;
  part(scooter, cached('gBezel', () => new THREE.TorusGeometry(0.072, 0.012, 6, 14)), steel, 0, 1.0, 0.555);
  for (const sx of [-1, 1]) {
    rod(scooter, [sx * 0.2, 1.0, 0.44], [sx * 0.29, 1.0, 0.42], 0.016, steel);
    rod(scooter, [sx * 0.17, 1.04, 0.44], [sx * 0.22, 1.28, 0.4], 0.008, steel);
    const mirror = part(scooter, cached('gMirror', () => new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12)), m.mirrorGlass, sx * 0.23, 1.3, 0.4);
    mirror.rotation.x = Math.PI / 2;
  }

  // Wire basket of rods instead of a wireframe box.
  const basket = new THREE.Group();
  basket.position.set(0, 0.86, 0.68);
  const bw = 0.17, bd = 0.11, bh = 0.22;
  for (const y of [-bh / 2, bh / 2]) for (const [ax, az, bx, bz] of [[-bw, -bd, bw, -bd], [-bw, bd, bw, bd], [-bw, -bd, -bw, bd], [bw, -bd, bw, bd]]) rod(basket, [ax, y, az], [bx, y, bz], 0.008, wire);
  for (let i = 0; i <= 4; i++) {
    const t = -bw + i * bw / 2;
    rod(basket, [t, -bh / 2, bd], [t, bh / 2, bd], 0.005, wire);
    rod(basket, [t, -bh / 2, -bd], [t, bh / 2, -bd], 0.005, wire);
  }
  for (const sx of [-1, 1]) for (let i = 0; i <= 2; i++) rod(basket, [sx * bw, -bh / 2, -bd + i * bd], [sx * bw, bh / 2, -bd + i * bd], 0.005, wire);
  box(basket, bw * 2, 0.01, bd * 2, wire, 0, -bh / 2);
  const leekWhite = cream, leekGreen = paint(0x3f8f3a, 0.6);
  [[-0.07, 0.25], [0.0, -0.1], [0.06, 0.18]].forEach(([lx, tilt]) => {
    const stalk = new THREE.Group(); stalk.position.set(lx, -0.04, -0.02); stalk.rotation.z = tilt; stalk.rotation.x = -0.25;
    part(stalk, cached('leekW', () => new THREE.CylinderGeometry(0.016, 0.018, 0.16, 6)), leekWhite, 0, 0.05);
    part(stalk, cached('leekG', () => new THREE.CylinderGeometry(0.008, 0.015, 0.26, 6)), leekGreen, 0, 0.25);
    basket.add(stalk);
  });
  const carrot = part(basket, cached('carrot', () => new THREE.ConeGeometry(0.03, 0.2, 8)), paint(0xef6c00, 0.6), 0.1, 0.03, 0.02);
  carrot.rotation.x = Math.PI - 0.4;
  part(basket, cached('cabbage', () => new THREE.IcosahedronGeometry(0.075, 1)), leekGreen, -0.08, -0.03, 0.02);
  scooter.add(basket);

  // Right turn signal that never switches off.
  const blinkerR = part(scooter, cached('gBlink', () => new THREE.SphereGeometry(0.035, 8, 6)), m.turnSignal, 0.25, 0.99, 0.5);
  blinkerR.name = 'blinker';
  scooter.userData.blinkerR = blinkerR;
  part(scooter, blinkerR.geometry, m.turnSignal, -0.25, 0.99, 0.5).scale.setScalar(0.85);

  // Floral handlebar mitts.
  const mitt = paint(0xe25b8c, 0.75);
  for (const sx of [-1, 1]) {
    const cover = part(scooter, cached('mitt', () => new THREE.CapsuleGeometry(0.065, 0.12, 4, 10)), mitt, sx * 0.3, 1.0, 0.4);
    cover.rotation.x = Math.PI / 2; cover.scale.set(1.15, 1, 1);
  }

  // Rear red crate made of slats, with a pineapple.
  const crate = new THREE.Group(); crate.position.set(0, 0.88, -0.5);
  const red = paint(0xc62828, 0.55);
  box(crate, 0.38, 0.02, 0.32, red, 0, -0.08);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(crate, 0.02, 0.035, 0.32, red, sx * 0.18, -0.06 + i * 0.065);
    box(crate, 0.38, 0.035, 0.02, red, 0, 0.07, sx * 0.15);
    box(crate, 0.38, 0.035, 0.02, red, 0, -0.04, sx * 0.15);
    for (const sz of [-1, 1]) box(crate, 0.025, 0.17, 0.025, red, sx * 0.18, 0, sz * 0.15);
  }
  const fruit = part(crate, cached('pine', () => new THREE.SphereGeometry(0.08, 10, 8)), paint(0xd9a21b, 0.6), 0.04, 0.05, 0);
  fruit.scale.set(1, 1.35, 1);
  for (let i = 0; i < 6; i++) {
    const leaf = part(crate, cached('pineLeaf', () => new THREE.ConeGeometry(0.018, 0.12, 4)), leekGreen, 0.04, 0.2, 0);
    leaf.rotation.set(Math.cos(i) * 0.5, 0, Math.sin(i * 1.7) * 0.5);
  }
  part(crate, cached('bag', () => new THREE.IcosahedronGeometry(0.07, 1)), cream, -0.1, 0.0, 0.05).scale.set(1, 0.8, 1.3);
  scooter.add(crate);

  // Seated grandma: floral cardigan, sleeves, dark pants and plastic slippers.
  const rider = new THREE.Group();
  rider.position.set(0, 0.78, -0.22);
  const cardigan = floral(), pants = paint(0x34384a, 0.85), skin = m.skin;
  const torso = part(rider, cached('gTorso', () => new THREE.CapsuleGeometry(0.15, 0.24, 4, 12)), cardigan, 0, 0.27, 0.02);
  torso.scale.set(1.15, 1, 0.85); torso.rotation.x = 0.12;
  part(rider, cached('gHip', () => new THREE.SphereGeometry(0.17, 12, 8)), pants, 0, 0.04, -0.02).scale.set(1.05, 0.6, 1.05);
  part(rider, cached('gNeck', () => new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8)), skin, 0, 0.5, 0.06);
  const head = part(rider, cached('gHead', () => new THREE.SphereGeometry(0.11, 14, 12)), skin, 0, 0.61, 0.08);
  head.scale.set(0.95, 1.05, 1);
  // Cloth face mask and the grey bun under the helmet.
  const mask = part(rider, cached('gMask', () => new THREE.SphereGeometry(0.113, 12, 6, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.5, Math.PI * 0.25)), paint(0x9fd4e8, 0.8), 0, 0.61, 0.08);
  mask.scale.set(0.97, 1.06, 1.02);
  part(rider, cached('gBun', () => new THREE.SphereGeometry(0.055, 10, 8)), cream, 0, 0.6, -0.05);
  const helmet = part(rider, cached('gHelmet', () => new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), m.helmetGreen, 0, 0.63, 0.07);
  helmet.scale.set(1, 1.05, 1.08);
  const sunVisor = part(rider, new THREE.CylinderGeometry(0.14, 0.15, 0.15, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84), m.glassTinted, 0, 0.58, 0.1);
  sunVisor.name = 'grandmaSunVisor';
  for (const sx of [-1, 1]) {
    rod(rider, [sx * 0.15, 0.4, 0.05], [sx * 0.22, 0.2, 0.32], 0.045, cardigan);
    rod(rider, [sx * 0.22, 0.2, 0.32], [sx * 0.29, 0.22, 0.6], 0.038, cardigan);   // 袖套 arm sleeve
    rod(rider, [sx * 0.11, 0.04, 0.02], [sx * 0.15, 0.06, 0.34], 0.07, pants);
    rod(rider, [sx * 0.15, 0.06, 0.34], [sx * 0.14, -0.36, 0.36], 0.05, pants);
    box(rider, 0.1, 0.03, 0.22, paint(0x1e5fb4, 0.5), sx * 0.14, -0.42, 0.42, 0.012);  // blue slipper
    box(rider, 0.08, 0.05, 0.16, skin, sx * 0.14, -0.385, 0.41, 0.02);
  }
  scooter.add(rider);
  return scooter;
}

// Gas cylinder: lathe body with shoulder, neck ring and valve.
function gasCylinderGeometry() {
  return cached('gasCyl', () => {
    const pts = [[0, 0], [0.16, 0], [0.18, 0.03], [0.18, 0.48], [0.15, 0.56], [0.07, 0.6], [0.06, 0.62], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 14);
  });
}

// 發財車: cab-forward pickup with drop-side aluminium bed and a headboard rack.
export function createBlueTruckModel(factory, { cargo = true } = {}) {
  const m = factory.materials;
  const truck = new THREE.Group();
  truck.userData = { type: 'truck' };
  const glass = paint(0x294047, 0.16, 0.5), white = paint(0xe9ecea, 0.5), dark = paint(0x263337, 0.7);
  const alu = paint(0xc3cacc, 0.4, 0.6), frame = paint(0x1c2224, 0.7);

  // Cab shell with a raked nose; glass is a slightly inset shell on top.
  part(truck, bodyShell([[0.34, 0.86, 0.45, 1.84], [0.48, 0.88, 0.42, 1.92], [1.45, 0.88, 0.42, 1.9], [1.78, 0.86, 0.44, 1.45], [1.92, 0.82, 0.48, 1.0]], 20), m.blueTruck);
  const ws = box(truck, 1.48, 0.6, 0.04, glass, 0, 1.52, 1.66, 0.02);
  ws.rotation.x = -0.42;
  for (const sx of [-1, 1]) {
    box(truck, 0.03, 0.46, 0.78, glass, sx * 0.885, 1.5, 1.0, 0.02);
    box(truck, 0.03, 0.04, 0.82, white, sx * 0.89, 1.24, 1.0);           // belt line
    rod(truck, [sx * 0.88, 0.47, 0.42], [sx * 0.88, 1.9, 0.42], 0.025, dark); // door seam
    box(truck, 0.04, 0.03, 0.14, m.chrome, sx * 0.9, 1.12, 0.62);         // handle
    rod(truck, [sx * 0.86, 1.45, 1.42], [sx * 1.05, 1.42, 1.45], 0.015, dark);
    box(truck, 0.04, 0.22, 0.13, m.blackPlastic, sx * 1.08, 1.36, 1.45, 0.02);
    box(truck, 0.26, 0.16, 0.06, m.headlight, sx * 0.6, 0.86, 1.9, 0.03);
    box(truck, 0.1, 0.1, 0.05, m.turnSignal, sx * 0.79, 0.86, 1.88, 0.02);
    rod(truck, [sx * 0.6, 1.24, 1.74], [sx * 0.15, 1.36, 1.69], 0.01, m.blackPlastic); // wipers
    // Wheel arches and wheels.
    const arch = part(truck, cached('archT', () => new THREE.TorusGeometry(0.38, 0.05, 6, 12, Math.PI)), m.blackPlastic, sx * 0.86, 0.35, 1.1);
    arch.rotation.y = Math.PI / 2;
    lightWheel(truck, factory, sx * 0.82, 0.33, 1.1, 0.33, 0.2, white, 4);
    lightWheel(truck, factory, sx * 0.82, 0.33, -1.0, 0.33, 0.22, white, 4);
    box(truck, 0.06, 0.5, 0.04, frame, sx * 0.86, 0.45, -1.48);          // mud flap
  }
  box(truck, 1.66, 0.14, 0.12, white, 0, 0.56, 1.92, 0.04);              // bumper
  box(truck, 0.9, 0.16, 0.04, dark, 0, 0.86, 1.93, 0.02);                // grille
  for (let i = 0; i < 3; i++) box(truck, 0.84, 0.015, 0.02, m.chrome, 0, 0.81 + i * 0.05, 1.95);
  box(truck, 0.06, 0.04, 0.02, m.chrome, 0, 1.0, 1.93);                  // badge
  plate(truck, factory, 'FMS-168', 1.99, 0.44);

  // Ladder chassis and the drop-side bed.
  for (const sx of [-1, 1]) box(truck, 0.1, 0.14, 3.4, frame, sx * 0.45, 0.52, -0.3);
  box(truck, 1.76, 0.07, 2.5, alu, 0, 0.74, -0.85);
  for (let i = 0; i < 6; i++) box(truck, 1.72, 0.012, 0.04, paint(0x8e9799, 0.5, 0.5), 0, 0.78, -1.95 + i * 0.44);
  const sideH = 0.36, sideY = 0.96;
  for (const sx of [-1, 1]) {
    box(truck, 0.04, sideH, 2.5, alu, sx * 0.87, sideY, -0.85);
    for (let i = 0; i < 3; i++) box(truck, 0.05, 0.02, 2.5, paint(0x8e9799, 0.5, 0.5), sx * 0.875, sideY - 0.12 + i * 0.12, -0.85);
    for (const z of [-2.08, -0.85, 0.38]) box(truck, 0.06, sideH + 0.04, 0.05, alu, sx * 0.88, sideY, z);
    box(truck, 0.04, 0.1, 0.16, m.taillight, sx * 0.72, 0.62, -2.12, 0.015);
    box(truck, 0.04, 0.06, 0.16, m.turnSignal, sx * 0.72, 0.52, -2.12, 0.015);
  }
  box(truck, 1.76, sideH, 0.04, alu, 0, sideY, -2.1);                    // tailgate
  plate(truck, factory, 'FMS-168', -2.14, 0.66, true);
  // Headboard guard rack over the rear window.
  box(truck, 1.76, 0.5, 0.04, alu, 0, 1.03, 0.37);
  for (let i = 0; i < 5; i++) rod(truck, [-0.8 + i * 0.4, 1.25, 0.37], [-0.8 + i * 0.4, 2.0, 0.37], 0.018, alu);
  rod(truck, [-0.86, 2.0, 0.37], [0.86, 2.0, 0.37], 0.025, alu);

  if (cargo) {
    const geo = gasCylinderGeometry();
    const grey = paint(0x90a4ae, 0.45, 0.3), red = paint(0xc62828, 0.45, 0.2), brass = paint(0xc8a24a, 0.3, 0.8);
    [-0.45, 0.45].forEach((x, i) => [-1.6, -0.95, -0.3].forEach((z, j) => {
      part(truck, geo, (i + j) % 2 === 0 ? grey : red, x, 0.78, z);
      box(truck, 0.14, 0.04, 0.14, frame, x, 1.42, z, 0.01);               // collar
      part(truck, cached('valve', () => new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6)), brass, x, 1.43, z);
    }));
    rod(truck, [-0.8, 1.15, -1.95], [0.8, 1.15, -0.1], 0.012, paint(0xf2b134, 0.7)); // tie-down rope
    rod(truck, [0.8, 1.15, -1.95], [-0.8, 1.15, -0.1], 0.012, paint(0xf2b134, 0.7));
  }
  return truck;
}

// Yellow compactor garbage truck playing 少女的祈禱.
export function createGarbageTruckModel(factory) {
  const m = factory.materials;
  const truck = new THREE.Group();
  truck.name = 'garbageTruck';
  truck.userData = { type: 'garbageTruck' };
  const yellow = paint(0xf6c615, 0.42, 0.1), cabWhite = paint(0xf2f1ea, 0.45), green = paint(0x2e7d32, 0.5);
  const glass = paint(0x294047, 0.16, 0.5), frame = paint(0x1c2224, 0.7), steel = paint(0x6f7c80, 0.45, 0.6);

  // Cab-over cab: white upper, yellow skirt, raked windscreen.
  part(truck, bodyShell([[1.45, 1.12, 0.7, 2.7], [1.6, 1.15, 0.66, 2.82], [3.4, 1.15, 0.66, 2.8], [3.62, 1.12, 0.7, 2.74], [3.72, 1.07, 0.76, 2.66]], 20), cabWhite);
  box(truck, 2.26, 0.6, 2.2, yellow, 0, 1.0, 2.62, 0.08);
  const ws = box(truck, 1.96, 0.86, 0.05, glass, 0, 2.08, 3.73, 0.03);
  ws.rotation.x = -0.05;
  box(truck, 0.06, 0.86, 0.06, paint(0x1c2224, 0.7), 0, 2.08, 3.76);   // centre pillar
  for (const sx of [-1, 1]) {
    box(truck, 0.04, 0.7, 1.1, glass, sx * 1.15, 2.1, 2.85, 0.02);
    rod(truck, [sx * 1.15, 1.25, 2.2], [sx * 1.15, 2.75, 2.2], 0.025, frame);
    rod(truck, [sx * 1.12, 2.3, 3.55], [sx * 1.38, 2.25, 3.55], 0.02, frame);
    box(truck, 0.05, 0.42, 0.2, m.blackPlastic, sx * 1.42, 2.1, 3.55, 0.02);
    box(truck, 0.4, 0.2, 0.06, m.headlight, sx * 0.78, 0.95, 3.75, 0.03);
    box(truck, 0.14, 0.12, 0.06, m.turnSignal, sx * 1.02, 0.95, 3.74, 0.02);
    for (let i = 0; i < 2; i++) box(truck, 0.36, 0.04, 0.22, steel, sx * 1.0, 0.45 + i * 0.32, 2.3, 0.01);  // cab steps
    rod(truck, [sx * 0.85, 1.75, 3.7], [sx * 0.2, 1.92, 3.67], 0.012, m.blackPlastic);                   // wipers
  }
  box(truck, 2.36, 0.32, 0.22, green, 0, 0.56, 3.72, 0.05);                  // bumper
  for (let i = 0; i < 5; i++) {
    const stripe = box(truck, 0.12, 0.33, 0.02, cabWhite, -0.9 + i * 0.45, 0.56, 3.84);
    stripe.rotation.z = 0.6;
  }
  box(truck, 1.2, 0.36, 0.04, frame, 0, 1.36, 3.72, 0.02);                   // grille
  for (let i = 0; i < 4; i++) box(truck, 1.1, 0.02, 0.03, m.chrome, 0, 1.24 + i * 0.08, 3.75);
  plate(truck, factory, 'KEA-0168', 3.85, 0.56);

  // Chassis, fuel tank and the compactor body with vertical ribs.
  for (const sx of [-1, 1]) box(truck, 0.14, 0.24, 7.0, frame, sx * 0.55, 0.62, -0.2);
  const tank = part(truck, cached('fuel', () => new THREE.CylinderGeometry(0.24, 0.24, 0.8, 12)), steel, -0.95, 0.72, 0.9);
  tank.rotation.x = Math.PI / 2;
  part(truck, bodyShell([[-3.05, 1.12, 0.86, 2.75], [-2.9, 1.18, 0.82, 2.92], [1.1, 1.18, 0.82, 2.95], [1.3, 1.12, 0.86, 2.8]], 20), yellow);
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) box(truck, 0.06, 1.9, 0.1, yellow, sx * 1.18, 1.87, -2.6 + i * 0.6, 0.02);
  box(truck, 2.3, 0.1, 4.3, yellow, 0, 2.95, -0.9, 0.04);                    // roof rib
  for (const sx of [-1, 1]) box(truck, 0.04, 0.06, 4.2, green, sx * 1.2, 0.98, -0.9);  // green waist stripe
  const epa = factory._epaMaterial || (factory._epaMaterial = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('環境保護局', '#ffd600', '#1b5e20', 36, '資源回收 清潔隊'), roughness: 0.45
  }));
  for (const sx of [-1, 1]) {
    const sign = part(truck, cached('epaPanel', () => new THREE.PlaneGeometry(3.0, 0.8)), epa, sx * 1.255, 1.85, -0.9);
    sign.rotation.y = sx * Math.PI / 2;
    for (const z of [-2.5, -1.2, 0.1]) box(truck, 0.05, 0.12, 0.14, m.turnSignal, sx * 1.22, 1.0, z, 0.02);   // side markers
  }

  // Rear hopper: sloped tailgate, hydraulic rams, recycling basket and bags.
  const hopper = part(truck, bodyShell([[-4.0, 1.0, 0.55, 1.6], [-3.85, 1.08, 0.5, 2.2], [-3.3, 1.12, 0.6, 2.75], [-3.05, 1.12, 0.7, 2.8]], 16), steel);
  hopper.name = 'garbageHopper';
  box(truck, 1.7, 0.6, 0.05, frame, 0, 1.25, -4.02, 0.03);                   // loading mouth
  const piston = paint(0xcfd8dc, 0.2, 0.85);
  for (const sx of [-1, 1]) {
    rod(truck, [sx * 1.18, 2.7, -3.15], [sx * 1.18, 1.05, -3.85], 0.07, frame);
    rod(truck, [sx * 1.18, 2.3, -3.32], [sx * 1.18, 1.05, -3.85], 0.045, piston);
    box(truck, 0.06, 0.3, 0.06, m.taillight, sx * 1.0, 0.75, -4.02, 0.02);
    box(truck, 0.06, 0.12, 0.06, m.turnSignal, sx * 1.0, 0.98, -4.02, 0.02);
    box(truck, 0.5, 0.45, 0.04, frame, sx * 0.9, 0.42, -2.35);               // mud flap
  }
  const basket = new THREE.Group(); basket.position.set(0, 0.55, -4.28);
  box(basket, 1.8, 0.04, 0.42, green);
  for (const y of [0.0, 0.48]) {
    rod(basket, [-0.9, y, 0.21], [0.9, y, 0.21], 0.018, green);
    rod(basket, [-0.9, y, -0.21], [0.9, y, -0.21], 0.018, green);
  }
  for (let i = 0; i <= 6; i++) rod(basket, [-0.9 + i * 0.3, 0, 0.21], [-0.9 + i * 0.3, 0.48, 0.21], 0.012, green);
  for (const sx of [-1, 1]) rod(basket, [sx * 0.9, 0, -0.21], [sx * 0.9, 0.48, -0.21], 0.018, green);
  // Paper, plastic and bottles waiting to be sorted.
  box(basket, 0.4, 0.3, 0.3, paint(0xb08a5a, 0.8), -0.55, 0.17, 0, 0.02);
  for (let i = 0; i < 4; i++) part(basket, cached('bottle', () => new THREE.CylinderGeometry(0.045, 0.05, 0.26, 8)), paint(0x9fd8e8, 0.15, 0.1), 0.15 + i * 0.12, 0.15, (i % 2) * 0.1 - 0.05);
  truck.add(basket);

  const targetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.045, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.8 })
  );
  targetRing.rotation.x = Math.PI / 2.4;
  targetRing.position.set(0, 1.95, -3.85);
  targetRing.name = 'trashTargetRing';
  truck.add(targetRing);
  const bagMat = paint(0x1f6fc4, 0.3);
  [-0.5, 0, 0.5].forEach((bx, i) => {
    const bag = part(truck, cached('trashBag', () => new THREE.DodecahedronGeometry(0.3, 1)), bagMat, bx, 1.3, -3.7 - (i % 2) * 0.1);
    bag.scale.set(1, 0.85 + i * 0.08, 1);
  });

  // Roof beacons (animated by name) and the loudspeaker for 少女的祈禱.
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9100, emissive: 0xff9100, emissiveIntensity: 2.0 });
  const beaconL = new THREE.Mesh(cached('beacon', () => new THREE.CylinderGeometry(0.13, 0.15, 0.2, 12)), beaconMat);
  beaconL.position.set(-0.75, 2.92, 2.6);
  beaconL.name = 'garbageBeaconL';
  const beaconR = beaconL.clone(); beaconR.position.x = 0.75; beaconR.name = 'garbageBeaconR';
  const strobeL = beaconL.clone(); strobeL.name = 'garbageStrobeL';
  const strobeR = beaconR.clone(); strobeR.name = 'garbageStrobeR';
  truck.add(beaconL, beaconR, strobeL, strobeR);
  for (const sx of [-0.75, 0.75]) box(truck, 0.34, 0.06, 0.34, frame, sx, 2.83, 2.6, 0.02);
  const horn = part(truck, cached('horn', () => new THREE.CylinderGeometry(0.2, 0.08, 0.36, 12, 1, true)), cabWhite, 0, 2.98, 2.0);
  horn.rotation.x = Math.PI / 2;

  // Six wheels: steer axle up front, tandem drive axle at the rear.
  for (const wz of [2.4, -1.35, -2.25]) for (const sx of [-1, 1]) lightWheel(truck, factory, sx * 1.0, 0.46, wz, 0.46, 0.3, steel, 6);
  return truck;
}
