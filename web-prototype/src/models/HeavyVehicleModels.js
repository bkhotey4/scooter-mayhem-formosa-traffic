import * as THREE from 'three';
import { paint, part, rod } from './StreetArt.js';
import { bodyShell, plate } from './VehicleModels.js';
import { box, cached, lightWheel } from './TrafficModels.js';

// Second batch of moving traffic: tour coach, tow truck, concrete mixer,
// wedding car and the Chunghwa Post 野狼. Same rules as TrafficModels.js:
// shared paint() materials only, names and userData the game reads are kept.

const GLASS = () => paint(0x22343b, 0.12, 0.55);
const FRAME = () => paint(0x1c2224, 0.7);

// One canvas texture per livery, shared by every instance.
const textures = new Map();
function livery(key, draw, w = 512, h = 128) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.15, transparent: true });
  textures.set(key, mat);
  return mat;
}

// Simple seated rider: torso, head, helmet, arms to the grips, legs to the pegs.
function seatedRider(parent, factory, { jacket, pants, helmet, y = 0.8, z = -0.15, grip = [0.3, 0.98, 0.42], foot = [0.16, 0.3, 0.12] }) {
  const g = new THREE.Group(); g.position.set(0, y, z);
  const skin = factory.materials.skin;
  const torso = part(g, cached('rTorso', () => new THREE.CapsuleGeometry(0.15, 0.24, 4, 12)), jacket, 0, 0.27, 0.04);
  torso.scale.set(1.12, 1, 0.85); torso.rotation.x = 0.22;
  part(g, cached('rHip', () => new THREE.SphereGeometry(0.16, 12, 8)), pants, 0, 0.04, -0.02).scale.set(1.05, 0.6, 1.05);
  part(g, cached('rHead', () => new THREE.SphereGeometry(0.105, 14, 12)), skin, 0, 0.61, 0.11);
  const hel = part(g, cached('rHelmet', () => new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), helmet, 0, 0.63, 0.1);
  hel.scale.set(1, 1.05, 1.08);
  for (const sx of [-1, 1]) {
    const gx = sx * grip[0], gy = grip[1] - y, gz = grip[2] - z;
    rod(g, [sx * 0.15, 0.42, 0.08], [sx * 0.2, 0.22, (gz + 0.08) / 2], 0.045, jacket);
    rod(g, [sx * 0.2, 0.22, (gz + 0.08) / 2], [gx, gy, gz], 0.038, jacket);
    part(g, cached('rHand', () => new THREE.SphereGeometry(0.04, 8, 6)), factory.materials.blackPlastic, gx, gy, gz);
    const fx = sx * foot[0], fy = foot[1] - y, fz = foot[2] - z;
    rod(g, [sx * 0.1, 0.04, 0.0], [sx * 0.15, 0.08, 0.3], 0.065, pants);
    rod(g, [sx * 0.15, 0.08, 0.3], [fx, fy + 0.04, fz], 0.05, pants);
    box(g, 0.1, 0.07, 0.22, factory.materials.blackPlastic, fx, fy, fz + 0.05);
  }
  parent.add(g);
  return g;
}

// Taiwanese tour coach: rounded body, deep tinted window band, swoosh livery.
export function createTourBusModel(factory) {
  const m = factory.materials;
  const bus = new THREE.Group();
  bus.name = 'tourBus';
  const white = paint(0xf4f4f0, 0.3, 0.25), glass = GLASS(), frame = FRAME(), silver = paint(0xb9c2c6, 0.3, 0.7);

  part(bus, bodyShell([[-5.6, 1.24, 0.38, 3.45], [-5.45, 1.3, 0.34, 3.6], [4.9, 1.3, 0.34, 3.62], [5.45, 1.27, 0.36, 3.42], [5.6, 1.2, 0.42, 2.9]], 20), white);
  // Window band sits just proud of the body; thin pillars break it into panes.
  part(bus, bodyShell([[-5.3, 1.315, 2.05, 3.2], [5.0, 1.315, 2.05, 3.2]], 16), glass);
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) box(bus, 0.03, 1.16, 0.12, frame, sx * 1.322, 2.62, -4.8 + i * 1.2);
  // Raked windscreen with a centre pillar and the destination board above.
  const ws = box(bus, 2.35, 1.55, 0.05, glass, 0, 2.3, 5.52, 0.04);
  ws.rotation.x = -0.12;
  box(bus, 0.06, 1.5, 0.06, frame, 0, 2.3, 5.57);
  const dest = factory._busDestMaterial || (factory._busDestMaterial = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('台北 ⇌ 日月潭 豪華特快', '#ffeb3b', '#000000', 30, '尊榮頭等艙・氣壓懸吊'), emissive: 0xffeb3b, emissiveIntensity: 0.3
  }));
  part(bus, cached('busDest', () => new THREE.PlaneGeometry(2.0, 0.3)), dest, 0, 3.27, 5.6);
  // Swoosh livery on both flanks, drawn once on a canvas.
  const swoosh = livery('busSwoosh', (x, w, h) => {
    const bands = [['#e91e63', 0.55, 30], ['#00bcd4', 0.7, 20], ['#ffc107', 0.83, 13]];
    for (const [col, yy, th] of bands) {
      x.fillStyle = col; x.beginPath();
      x.moveTo(0, h * yy); x.bezierCurveTo(w * 0.35, h * yy - 60, w * 0.6, h * yy + 25, w, h * yy - 70);
      x.lineTo(w, h * yy - 70 + th); x.bezierCurveTo(w * 0.6, h * yy + 25 + th, w * 0.35, h * yy - 60 + th, 0, h * yy + th);
      x.fill();
    }
  });
  for (const sx of [-1, 1]) {
    const s = part(bus, cached('busSwoosh', () => new THREE.PlaneGeometry(10.4, 1.5)), swoosh, sx * 1.312, 1.15, -0.1);
    s.rotation.y = sx * Math.PI / 2;
    s.castShadow = false;
    // Luggage bay doors, door handles and side marker lamps.
    for (let i = 0; i < 3; i++) {
      box(bus, 0.02, 0.62, 1.6, silver, sx * 1.305, 0.82, -2.6 + i * 1.9);
      box(bus, 0.03, 0.03, 0.18, m.chrome, sx * 1.31, 0.9, -2.0 + i * 1.9);
    }
    for (let i = 0; i < 5; i++) box(bus, 0.04, 0.06, 0.1, m.turnSignal, sx * 1.31, 0.5, -4.6 + i * 2.2);
    // Mirrors on long arms, the Taiwanese coach signature.
    rod(bus, [sx * 1.1, 3.1, 5.35], [sx * 1.45, 3.15, 5.85], 0.03, frame);
    rod(bus, [sx * 1.45, 3.15, 5.85], [sx * 1.4, 2.7, 5.95], 0.025, frame);
    box(bus, 0.06, 0.45, 0.18, m.blackPlastic, sx * 1.4, 2.55, 5.95, 0.02);
    box(bus, 0.42, 0.18, 0.06, m.headlight, sx * 0.85, 0.78, 5.6, 0.03);
    box(bus, 0.14, 0.12, 0.06, m.turnSignal, sx * 1.12, 0.78, 5.58, 0.02);
    box(bus, 0.3, 0.42, 0.06, m.taillight, sx * 1.0, 1.25, -5.62, 0.02);
    const pipe = part(bus, cached('busPipe', () => new THREE.CylinderGeometry(0.08, 0.08, 0.3, 10)), m.chrome, sx * 0.85, 0.35, -5.6);
    pipe.rotation.x = Math.PI / 2;
  }
  box(bus, 1.5, 0.34, 0.05, frame, 0, 0.72, 5.6, 0.02);                    // grille
  for (let i = 0; i < 3; i++) box(bus, 1.42, 0.02, 0.04, m.chrome, 0, 0.62 + i * 0.1, 5.63);
  box(bus, 2.5, 0.22, 0.14, silver, 0, 0.42, 5.6, 0.05);                   // bumper
  box(bus, 2.2, 1.0, 0.04, glass, 0, 2.55, -5.6, 0.03);                    // rear window
  box(bus, 2.45, 0.22, 0.14, silver, 0, 0.42, -5.6, 0.05);
  plate(bus, factory, 'KAA-3388', 5.68, 0.42);
  plate(bus, factory, 'KAA-3388', -5.68, 0.62, true);
  box(bus, 1.7, 0.3, 3.4, silver, 0, 3.72, -0.6, 0.1);                    // roof AC pod
  for (let i = 0; i < 4; i++) box(bus, 1.5, 0.04, 0.3, frame, 0, 3.88, -1.9 + i * 0.85);

  const wheels = [];
  for (const wz of [3.8, -2.8, -4.2]) for (const sx of [-1, 1]) wheels.push(lightWheel(bus, factory, sx * 1.12, 0.48, wz, 0.48, 0.32, silver, 8));
  bus.userData.wheels = wheels;
  return bus;
}

// Police-contracted tow truck with a wheel-lift and the unlucky scooter.
export function createTowTruckModel(factory) {
  const m = factory.materials;
  const truck = new THREE.Group();
  truck.name = 'towTruck';
  truck.userData = { type: 'towTruck' };
  const yellow = paint(0xf7cf1a, 0.38, 0.15), glass = GLASS(), frame = FRAME(), steel = paint(0x4c5a60, 0.4, 0.7);

  part(truck, bodyShell([[0.85, 1.12, 0.62, 2.6], [1.0, 1.15, 0.58, 2.72], [2.75, 1.15, 0.58, 2.7], [3.1, 1.12, 0.62, 2.55], [3.24, 1.06, 0.72, 2.25]], 20), yellow);
  const ws = box(truck, 1.98, 0.9, 0.05, glass, 0, 2.05, 3.2, 0.03);
  ws.rotation.x = -0.12;
  box(truck, 2.34, 0.08, 0.06, paint(0xd32f2f, 0.5), 0, 1.4, 3.26);       // red belt stripe front
  for (const sx of [-1, 1]) {
    box(truck, 0.04, 0.66, 1.0, glass, sx * 1.15, 2.08, 2.35, 0.02);
    box(truck, 0.04, 0.08, 2.3, paint(0xd32f2f, 0.5), sx * 1.155, 1.4, 1.95);
    rod(truck, [sx * 1.12, 2.3, 3.1], [sx * 1.36, 2.25, 3.1], 0.02, frame);
    box(truck, 0.05, 0.38, 0.18, m.blackPlastic, sx * 1.4, 2.08, 3.1, 0.02);
    box(truck, 0.38, 0.18, 0.06, m.headlight, sx * 0.75, 0.95, 3.25, 0.03);
    box(truck, 0.12, 0.12, 0.06, m.turnSignal, sx * 1.0, 0.95, 3.24, 0.02);
    box(truck, 0.34, 0.04, 0.2, steel, sx * 1.0, 0.5, 2.0, 0.01);         // cab step
  }
  box(truck, 2.36, 0.28, 0.2, frame, 0, 0.56, 3.26, 0.04);
  box(truck, 1.2, 0.34, 0.04, frame, 0, 1.3, 3.24, 0.02);
  for (let i = 0; i < 3; i++) box(truck, 1.1, 0.02, 0.03, m.chrome, 0, 1.2 + i * 0.1, 3.27);
  plate(truck, factory, 'KEA-1800', 3.38, 0.56);
  const doorMat = factory._towDoorMaterial || (factory._towDoorMaterial = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('交通大隊', '#ffd600', '#d50000', 32, '違規車輛拖吊'), roughness: 0.45
  }));
  for (const sx of [-1, 1]) {
    const sign = part(truck, cached('towDoor', () => new THREE.PlaneGeometry(1.0, 0.5)), doorMat, sx * 1.16, 1.0, 1.9);
    sign.rotation.y = sx * Math.PI / 2;
  }

  // Strobe bar (lamps toggled by name).
  const bar = new THREE.Group(); bar.name = 'towStrobeBar'; bar.position.set(0, 2.75, 1.9);
  box(bar, 1.6, 0.1, 0.3, frame, 0, 0, 0, 0.03);
  const amber = new THREE.MeshStandardMaterial({ color: 0xffab00, emissive: 0xff8f00, emissiveIntensity: 2.2 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00b0ff, emissiveIntensity: 2.2 });
  const strobeL = new THREE.Mesh(cached('towLamp', () => new THREE.CylinderGeometry(0.11, 0.12, 0.18, 12)), amber);
  strobeL.name = 'towStrobeL'; strobeL.position.set(-0.55, 0.13, 0);
  const strobeR = new THREE.Mesh(strobeL.geometry, blue);
  strobeR.name = 'towStrobeR'; strobeR.position.set(0.55, 0.13, 0);
  bar.add(strobeL, strobeR);
  truck.add(bar);

  // Chassis, steel deck with tool boxes, A-frame boom and wheel-lift.
  for (const sx of [-1, 1]) box(truck, 0.14, 0.22, 6.6, frame, sx * 0.5, 0.62, -0.4);
  box(truck, 2.3, 0.12, 3.6, steel, 0, 0.86, -1.1);
  for (let i = 0; i < 8; i++) box(truck, 2.26, 0.02, 0.05, paint(0x8e9799, 0.5, 0.5), 0, 0.93, -2.6 + i * 0.42);
  for (const sx of [-1, 1]) {
    box(truck, 0.5, 0.5, 1.1, yellow, sx * 0.88, 1.18, 0.2, 0.03);        // tool lockers
    box(truck, 0.02, 0.03, 0.3, m.chrome, sx * 1.135, 1.25, 0.2);
    rod(truck, [sx * 0.75, 0.95, -1.6], [sx * 0.35, 2.65, -1.0], 0.07, yellow);
    rod(truck, [sx * 0.75, 0.95, -0.6], [sx * 0.35, 2.65, -1.0], 0.06, yellow);
    box(truck, 0.06, 0.28, 0.08, m.taillight, sx * 1.05, 0.88, -2.95, 0.02);
    box(truck, 0.06, 0.12, 0.08, m.turnSignal, sx * 1.05, 1.1, -2.95, 0.02);
  }
  rod(truck, [0, 2.65, -1.0], [0, 2.15, -3.2], 0.09, yellow);                // boom
  rod(truck, [0, 2.15, -3.2], [0, 1.1, -3.45], 0.012, paint(0x333333, 0.6, 0.6)); // cable
  box(truck, 0.36, 0.28, 0.22, frame, 0, 2.55, -1.05, 0.03);               // winch
  box(truck, 0.3, 0.2, 1.5, steel, 0, 0.45, -3.3, 0.03);                   // lift arm
  box(truck, 1.6, 0.12, 0.3, steel, 0, 0.42, -4.0, 0.03);                  // cross bar
  for (const sx of [-1, 1]) box(truck, 0.12, 0.25, 0.32, steel, sx * 0.25, 0.55, -4.0);

  // Towed scooter, nose up in the cradle.
  const towed = new THREE.Group(); towed.name = 'towedScooter';
  towed.position.set(0, 0.5, -4.05); towed.rotation.x = -0.42; towed.rotation.y = Math.PI;
  const pink = paint(0xb0245e, 0.35, 0.15);
  part(towed, bodyShell([[0.25, 0.16, 0.25, 0.86], [0.4, 0.2, 0.24, 0.92], [0.55, 0.12, 0.38, 0.82]], 12), pink);
  part(towed, bodyShell([[-0.7, 0.08, 0.36, 0.58], [-0.55, 0.19, 0.28, 0.66], [0.15, 0.17, 0.28, 0.62], [0.25, 0.1, 0.3, 0.48]], 12), pink);
  box(towed, 0.3, 0.05, 0.55, frame, 0, 0.29, -0.02);
  part(towed, bodyShell([[-0.6, 0.1, 0.64, 0.7], [-0.45, 0.15, 0.62, 0.74], [0.05, 0.15, 0.62, 0.74]], 10), m.blackPlastic);
  rod(towed, [0, 0.82, 0.42], [0, 0.95, 0.4], 0.03, pink);
  rod(towed, [-0.28, 0.98, 0.4], [0.28, 0.98, 0.4], 0.015, steel);
  lightWheel(towed, factory, 0, 0.2, 0.55, 0.2, 0.1, steel);
  lightWheel(towed, factory, 0, 0.2, -0.5, 0.2, 0.1, steel);
  // Yellow ratchet straps hold the front wheel.
  for (const sx of [-1, 1]) rod(truck, [sx * 0.5, 0.48, -4.0], [sx * 0.08, 0.85, -4.45], 0.02, paint(0xf9a825, 0.7));
  truck.add(towed);

  for (const wz of [2.2, -0.9, -1.95]) for (const sx of [-1, 1]) lightWheel(truck, factory, sx * 1.0, 0.44, wz, 0.44, 0.3, steel, 6);
  return truck;
}

// Ready-mix concrete truck; the drum spins about its own axis (rotation.z).
export function createConcreteMixerModel(factory) {
  const m = factory.materials;
  const truck = new THREE.Group();
  truck.name = 'concreteMixerTruck';
  const cab = paint(0x1e6fc2, 0.38, 0.25), white = paint(0xf1f1ec, 0.4, 0.1), green = paint(0x1faa59, 0.45);
  const glass = GLASS(), frame = FRAME(), steel = paint(0x7f8f97, 0.35, 0.8);

  for (const sx of [-1, 1]) box(truck, 0.16, 0.3, 7.4, frame, sx * 0.55, 0.72, -0.2);
  part(truck, bodyShell([[1.9, 1.14, 0.72, 2.6], [2.05, 1.17, 0.68, 2.72], [3.35, 1.17, 0.68, 2.7], [3.65, 1.13, 0.72, 2.55], [3.78, 1.07, 0.8, 2.25]], 20), cab);
  const ws = box(truck, 2.0, 0.9, 0.05, glass, 0, 2.08, 3.74, 0.03);
  ws.rotation.x = -0.12;
  for (const sx of [-1, 1]) {
    box(truck, 0.04, 0.66, 0.95, glass, sx * 1.17, 2.1, 2.9, 0.02);
    rod(truck, [sx * 1.14, 2.3, 3.6], [sx * 1.38, 2.25, 3.6], 0.02, frame);
    box(truck, 0.05, 0.38, 0.18, m.blackPlastic, sx * 1.42, 2.08, 3.6, 0.02);
    box(truck, 0.38, 0.18, 0.06, m.headlight, sx * 0.76, 1.0, 3.8, 0.03);
    box(truck, 0.12, 0.12, 0.06, m.turnSignal, sx * 1.0, 1.0, 3.79, 0.02);
    box(truck, 0.34, 0.04, 0.2, steel, sx * 1.0, 0.55, 2.6, 0.01);
    box(truck, 0.06, 0.28, 0.08, m.taillight, sx * 1.0, 0.9, -3.95, 0.02);
    box(truck, 0.5, 0.45, 0.04, frame, sx * 0.95, 0.45, -3.6);              // mud flap
    // Water tank and ladder behind the cab.
    for (let i = 0; i < 6; i++) box(truck, 0.36, 0.025, 0.04, steel, 0.6, 1.0 + i * 0.28, 1.72);
    rod(truck, [sx * 0.18 + 0.6, 0.95, 1.72], [sx * 0.18 + 0.6, 2.6, 1.72], 0.02, steel);
  }
  box(truck, 2.38, 0.3, 0.22, steel, 0, 0.62, 3.8, 0.04);
  box(truck, 1.3, 0.4, 0.04, frame, 0, 1.4, 3.78, 0.02);
  for (let i = 0; i < 3; i++) box(truck, 1.2, 0.02, 0.03, m.chrome, 0, 1.28 + i * 0.12, 3.81);
  plate(truck, factory, 'KLB-7788', 3.92, 0.62);
  const tank = part(truck, cached('mixTank', () => new THREE.CylinderGeometry(0.3, 0.3, 1.2, 14)), white, -0.5, 1.3, 1.65);
  tank.rotation.z = Math.PI / 2;
  const beacon = part(truck, cached('mixBeacon', () => new THREE.CylinderGeometry(0.1, 0.12, 0.15, 10)), m.turnSignal, 0, 2.8, 2.7);
  beacon.castShadow = false;
  const horn = part(truck, cached('mixHorn', () => new THREE.CylinderGeometry(0.04, 0.08, 0.5, 8)), m.chrome, 0.65, 2.78, 2.6);
  horn.rotation.x = Math.PI / 2;

  // Drum: lathe body along its own z axis, with a helical blade stripe that shows the spin.
  const drum = new THREE.Group(); drum.position.set(0, 2.0, -0.9); drum.rotation.x = -0.22;
  const lathe = cached('mixDrum', () => {
    const pts = [[0, 2.55], [0.5, 2.5], [0.95, 1.6], [1.25, 0.4], [1.25, -0.3], [1.05, -1.4], [0.7, -2.4], [0.55, -2.6], [0, -2.6]].reverse().map(([r, zz]) => new THREE.Vector2(r, zz));
    const g = new THREE.LatheGeometry(pts, 22);
    g.rotateX(Math.PI / 2);
    return g;
  });
  part(drum, lathe, white);
  const helix = cached('mixHelix', () => {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, zz = -2.2 + t * 4.2, r = zz > 0.4 ? 1.27 - (zz - 0.4) * 0.17 : 1.27 - Math.max(0, -0.3 - zz) * 0.27;
      pts.push(new THREE.Vector3(Math.cos(t * Math.PI * 5) * r, Math.sin(t * Math.PI * 5) * r, zz));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.07, 5);
  });
  part(drum, helix, green);
  part(drum, cached('mixRing', () => new THREE.TorusGeometry(1.22, 0.06, 6, 22)), steel, 0, 0, 0.6);
  truck.add(drum);
  // Cradle legs carry the drum.
  for (const sx of [-1, 1]) {
    rod(truck, [sx * 0.7, 0.85, 0.9], [sx * 0.55, 2.6, 0.75], 0.08, frame);
    rod(truck, [sx * 0.65, 0.85, -2.7], [sx * 0.55, 1.9, -2.95], 0.08, frame);
  }
  // Rear charge hopper and folding chute.
  const hopper = part(truck, cached('mixHopper', () => new THREE.CylinderGeometry(0.55, 0.22, 0.6, 10)), steel, 0, 2.55, -3.45);
  hopper.rotation.x = 0.2;
  const chute = box(truck, 0.42, 0.14, 1.3, steel, 0, 1.4, -3.75);
  chute.rotation.x = -0.45;
  for (const sx of [-1, 1]) box(chute, 0.03, 0.16, 1.3, steel, sx * 0.21, 0.08, 0);

  const wheels = [];
  for (const wz of [2.75, -1.6, -2.85]) for (const sx of [-1, 1]) wheels.push(lightWheel(truck, factory, sx * 1.02, 0.48, wz, 0.48, 0.3, steel, 6));
  truck.userData = { mixerDrum: drum, wheels, chute };
  return truck;
}

// Black wedding sedan with red ribbons running to a big hood rosette.
export function createWeddingCarModel(factory) {
  const m = factory.materials;
  const group = new THREE.Group();
  group.name = 'weddingCar';
  group.userData = { type: 'weddingCar' };
  const black = paint(0x15171a, 0.25, 0.55), glass = GLASS(), red = paint(0xd50000, 0.45), pink = paint(0xf48fb1, 0.5), silver = paint(0xc7ced2, 0.25, 0.8);
  const L = 2.3, W = 0.92;

  part(group, bodyShell([[-L, W * 0.85, 0.36, 0.86], [-L + 0.18, W, 0.3, 0.98], [-1.0, W, 0.3, 1.0], [1.0, W, 0.3, 0.98], [L - 0.3, W * 0.97, 0.34, 0.9], [L, W * 0.84, 0.4, 0.76]], 22), black);
  part(group, bodyShell([[-1.45, 0.72, 0.9, 1.0], [-0.95, 0.76, 0.92, 1.42], [0.35, 0.76, 0.92, 1.44], [0.95, 0.76, 0.9, 1.0]], 18), glass);
  box(group, 1.36, 0.06, 1.15, black, 0, 1.43, -0.3, 0.025);
  for (const sx of [-1, 1]) {
    rod(group, [sx * W, 0.98, -L + 0.2], [sx * W, 0.98, L - 0.4], 0.012, m.chrome);
    for (const z of [-0.95, 0.15]) box(group, 0.04, 0.035, 0.18, m.chrome, sx * (W + 0.01), 0.88, z);
    rod(group, [sx * 0.8, 1.04, 0.85], [sx * 1.0, 1.05, 0.78], 0.022, black);
    box(group, 0.16, 0.12, 0.18, black, sx * 1.04, 1.07, 0.76, 0.04);
    lightWheel(group, factory, sx * (W - 0.04), 0.34, 1.35, 0.34, 0.22, silver, 5);
    lightWheel(group, factory, sx * (W - 0.04), 0.34, -1.35, 0.34, 0.22, silver, 5);
    box(group, 0.38, 0.08, 0.06, m.headlight, sx * 0.62, 0.78, L - 0.02, 0.025);
    box(group, 0.42, 0.08, 0.06, m.taillight, sx * 0.6, 0.82, -L + 0.02, 0.025);
  }
  box(group, 0.9, 0.2, 0.05, silver, 0, 0.6, L + 0.02, 0.02);              // grille
  for (let i = 0; i < 4; i++) box(group, 0.03, 0.18, 0.06, black, -0.33 + i * 0.22, 0.6, L + 0.03);
  plate(group, factory, 'BMW-520', L + 0.05, 0.42);
  plate(group, factory, 'BMW-520', -L - 0.03, 0.55, true);
  const xi = factory._xiMaterial || (factory._xiMaterial = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('囍', '#d50000', '#ffd54f', 60), roughness: 0.5
  }));
  const rearXi = part(group, cached('xi', () => new THREE.PlaneGeometry(0.34, 0.34)), xi, 0, 1.2, -1.36);
  rearXi.rotation.set(-0.6, Math.PI, 0);

  // Ribbons from the mirrors and grille corners meet at the rosette.
  const ribbonGroup = new THREE.Group(); ribbonGroup.name = 'weddingRibbon';
  const hub = [0, 1.0, 1.55];
  for (const [a, b] of [[[-0.85, 1.0, 0.8], hub], [[0.85, 1.0, 0.8], hub], [[-0.7, 0.85, 2.2], hub], [[0.7, 0.85, 2.2], hub]]) {
    rod(ribbonGroup, a, b, 0.035, red);
  }
  const rosette = new THREE.Group(); rosette.name = 'weddingRosette'; rosette.position.set(...hub);
  part(rosette, cached('roseCore', () => new THREE.SphereGeometry(0.11, 10, 8)), red);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const petal = part(rosette, cached('rosePetal', () => new THREE.TorusGeometry(0.1, 0.03, 5, 10)), i % 2 ? pink : red, Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15);
    petal.rotation.set(Math.PI / 2, 0, -a);
    petal.scale.set(1, 1.6, 1);
  }
  for (const sx of [-1, 1]) {
    rod(rosette, [sx * 0.08, -0.02, 0.1], [sx * 0.22, -0.12, 0.45], 0.03, red);
  }
  ribbonGroup.add(rosette);
  group.add(ribbonGroup);
  group.userData.weddingRibbon = ribbonGroup;
  group.userData.rosette = rosette;
  for (const [dx, dz] of [[-1, 0.15], [1, 0.15], [-1, -0.95], [1, -0.95]]) part(group, cached('doorBall', () => new THREE.SphereGeometry(0.06, 8, 6)), pink, dx * (W + 0.05), 0.88, dz);

  const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xff9800, emissive: 0xff6d00, emissiveIntensity: 2.0 });
  [[-0.8, 0.66, L], [0.8, 0.66, L], [-0.8, 0.7, -L], [0.8, 0.7, -L]].forEach(([bx, by, bz], idx) => {
    const blinker = new THREE.Mesh(cached('wBlink', () => new THREE.BoxGeometry(0.14, 0.07, 0.04)), blinkerMat);
    blinker.position.set(bx, by, bz);
    blinker.name = `blinker_${idx}`;
    group.add(blinker);
  });
  return group;
}

// Chunghwa Post green 野狼 motorbike with a postman, panniers and rear mailbox.
export function createPostScooterModel(factory) {
  const m = factory.materials;
  const group = new THREE.Group();
  group.name = 'chunghwaPostScooter';
  group.userData = { type: 'chunghwaPostScooter' };
  const green = paint(0x1f6b33, 0.35, 0.2), canvas = paint(0x2f6b3a, 0.85), white = paint(0xf2f2ee, 0.45), steel = paint(0x9aa5a8, 0.3, 0.75), frame = FRAME();

  // Spoked wheels: thin tyre, rim ring and spokes as a cached cone of rods.
  for (const wz of [0.62, -0.55]) {
    const wg = new THREE.Group(); wg.position.set(0, 0.3, wz);
    const tire = part(wg, cached('pTire', () => new THREE.TorusGeometry(0.27, 0.05, 8, 20)), m.tireRubber);
    tire.rotation.y = Math.PI / 2;
    const rim = part(wg, cached('pRim', () => new THREE.TorusGeometry(0.23, 0.012, 4, 20)), steel);
    rim.rotation.y = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      rod(wg, [0, 0, 0], [0, Math.sin(a) * 0.23, Math.cos(a) * 0.23], 0.004, steel);
    }
    const hub = part(wg, cached('pHub', () => new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10)), steel);
    hub.rotation.z = Math.PI / 2;
    group.add(wg);
  }
  // Frame, tank, engine, exhaust.
  rod(group, [0, 0.3, 0.62], [0, 0.95, 0.42], 0.025, steel);
  rod(group, [0.06, 0.3, 0.62], [0.06, 0.95, 0.42], 0.025, steel);
  part(group, bodyShell([[0.05, 0.1, 0.72, 0.86], [0.15, 0.15, 0.7, 0.92], [0.38, 0.13, 0.72, 0.92], [0.46, 0.08, 0.76, 0.88]], 14), green);
  box(group, 0.24, 0.3, 0.36, frame, 0, 0.5, 0.0, 0.04);
  for (let i = 0; i < 4; i++) box(group, 0.26, 0.015, 0.3, steel, 0, 0.42 + i * 0.06, 0.0);
  rod(group, [0.12, 0.38, 0.18], [0.16, 0.3, -0.7], 0.035, m.chrome);
  rod(group, [0, 0.62, 0.0], [0, 0.4, -0.55], 0.03, frame);                   // swing arm
  part(group, bodyShell([[-0.42, 0.1, 0.8, 0.86], [-0.3, 0.14, 0.78, 0.9], [0.05, 0.14, 0.78, 0.9], [0.1, 0.1, 0.8, 0.86]], 12), m.blackPlastic);
  part(group, bodyShell([[0.56, 0.05, 0.4, 0.44], [0.64, 0.09, 0.32, 0.46], [0.74, 0.08, 0.36, 0.44]], 10), green);  // front fender
  for (const sx of [-1, 1]) rod(group, [sx * 0.08, 0.9, -0.3], [sx * 0.08, 0.35, -0.5], 0.02, steel);
  // Headlamp, bars, mirrors, logo.
  const lamp = part(group, cached('pLamp', () => new THREE.CylinderGeometry(0.085, 0.07, 0.1, 14)), m.chrome, 0, 0.95, 0.5);
  lamp.rotation.x = Math.PI / 2;
  const lens = part(group, cached('pLens', () => new THREE.CircleGeometry(0.075, 14)), m.headlight, 0, 0.95, 0.552);
  lens.castShadow = false;
  rod(group, [-0.34, 1.05, 0.36], [0.34, 1.05, 0.36], 0.014, steel);
  for (const sx of [-1, 1]) {
    rod(group, [sx * 0.24, 1.05, 0.36], [sx * 0.27, 1.28, 0.34], 0.007, steel);
    const mir = part(group, cached('pMirror', () => new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12)), m.mirrorGlass, sx * 0.27, 1.3, 0.34);
    mir.rotation.x = Math.PI / 2;
    box(group, 0.07, 0.05, 0.05, m.turnSignal, sx * 0.12, 0.95, 0.5, 0.01);
  }
  const logoMat = factory._postLogoMaterial || (factory._postLogoMaterial = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('郵', '#1b5e20', '#ffffff', 40, 'POST') }));
  const logo = part(group, cached('pLogo', () => new THREE.CircleGeometry(0.08, 16)), logoMat, 0, 0.8, 0.46);
  logo.position.x = 0.135; logo.rotation.y = Math.PI / 2;
  group.userData.postLogo = logo;

  // Canvas panniers with reflective bands and the rear mailbox.
  const bags = new THREE.Group(); bags.name = 'postMailBags';
  for (const sx of [-1, 1]) {
    box(bags, 0.16, 0.36, 0.48, canvas, sx * 0.24, 0.62, -0.45, 0.04);
    box(bags, 0.165, 0.05, 0.485, white, sx * 0.24, 0.66, -0.45);
    box(bags, 0.02, 0.1, 0.3, frame, sx * 0.325, 0.75, -0.45);
  }
  group.add(bags);
  group.userData.postMailBags = bags;
  box(group, 0.4, 0.03, 0.36, steel, 0, 0.9, -0.6);
  box(group, 0.38, 0.28, 0.34, green, 0, 1.06, -0.6, 0.03);
  box(group, 0.39, 0.04, 0.35, white, 0, 1.1, -0.6);
  box(group, 0.14, 0.06, 0.04, m.taillight, 0, 0.88, -0.8, 0.01);
  plate(group, factory, 'POST-01', -0.82, 0.72, true).scale.setScalar(0.6);

  // Postman in green uniform.
  seatedRider(group, factory, { jacket: paint(0x2e7d32, 0.8), pants: paint(0x283238, 0.85), helmet: white, y: 0.88, z: -0.22, grip: [0.3, 1.05, 0.36], foot: [0.15, 0.36, 0.1] });
  return group;
}
