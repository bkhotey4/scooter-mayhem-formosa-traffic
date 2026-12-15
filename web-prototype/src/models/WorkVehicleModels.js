import * as THREE from 'three';
import { paint, part, rod } from './StreetArt.js';
import { bodyShell, plate } from './VehicleModels.js';
import { box, cached, lightWheel, createBlueTruckModel } from './TrafficModels.js';

// Third batch: the roast-chicken 發財車 stall, the 叭噗 ice-cream tricycle,
// the gas-delivery 野狼 and the Taipower bucket truck. Shared paint()
// materials only; every name and userData entry the game reads is kept.

const FRAME = () => paint(0x1c2224, 0.7);
const GLASS = () => paint(0x22343b, 0.12, 0.55);

// Lathe LPG cylinder, upright, base at y = 0. Shared with the 發財車 cargo look.
function lpgGeometry(h = 0.62, r = 0.12) {
  return cached(`lpg${h}/${r}`, () => {
    const pts = [[0, 0], [r * 0.9, 0], [r, h * 0.05], [r, h * 0.78], [r * 0.82, h * 0.9], [r * 0.35, h * 0.97], [0, h * 0.97]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 12);
  });
}

function seatedWorker(parent, factory, { shirt, pants, helmet, y, z, grip, foot, towel = null }) {
  const g = new THREE.Group(); g.position.set(0, y, z);
  const skin = factory.materials.skin;
  const torso = part(g, cached('wTorso', () => new THREE.CapsuleGeometry(0.16, 0.22, 4, 12)), shirt, 0, 0.27, 0.04);
  torso.scale.set(1.12, 1, 0.88); torso.rotation.x = 0.2;
  part(g, cached('wHip', () => new THREE.SphereGeometry(0.16, 12, 8)), pants, 0, 0.04, -0.02).scale.set(1.05, 0.6, 1.05);
  part(g, cached('wHead', () => new THREE.SphereGeometry(0.105, 14, 12)), skin, 0, 0.61, 0.1);
  const hel = part(g, cached('wHelmet', () => new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), helmet, 0, 0.63, 0.09);
  hel.scale.set(1, 0.95, 1.08);
  if (towel) {
    const t = part(g, cached('wTowel', () => new THREE.TorusGeometry(0.12, 0.035, 6, 14)), towel, 0, 0.5, 0.06);
    t.rotation.x = Math.PI / 2 + 0.2;
  }
  for (const sx of [-1, 1]) {
    const gx = sx * grip[0], gy = grip[1] - y, gz = grip[2] - z;
    rod(g, [sx * 0.16, 0.42, 0.08], [sx * 0.21, 0.22, (gz + 0.08) / 2], 0.045, shirt);
    rod(g, [sx * 0.21, 0.22, (gz + 0.08) / 2], [gx, gy, gz], 0.036, skin);
    const fx = sx * foot[0], fy = foot[1] - y, fz = foot[2] - z;
    rod(g, [sx * 0.1, 0.04, 0.0], [sx * 0.15, 0.08, 0.3], 0.065, pants);
    rod(g, [sx * 0.15, 0.08, 0.3], [fx, fy + 0.04, fz], 0.05, pants);
    box(g, 0.1, 0.06, 0.22, paint(0x2463b8, 0.5), fx, fy, fz + 0.05);   // blue-white slippers
  }
  parent.add(g);
  return g;
}

// 發財車 roast-chicken stall: the blue pickup with an awning, steamer and loudspeakers.
export function createFaCaiTruckModel(factory) {
  const truck = createBlueTruckModel(factory, { cargo: false });
  truck.name = 'faCaiTruck';
  truck.userData = { type: 'faCaiTruck' };
  const steel = paint(0xcfd8dc, 0.22, 0.85), wood = paint(0x8d6e63, 0.8), frame = FRAME();
  const orange = paint(0xf57c00, 0.75), cream = paint(0xf6efe0, 0.75), roast = paint(0xb8621b, 0.55, 0.1);

  // Posts and a striped awning over the bed.
  for (const sx of [-1, 1]) for (const z of [-2.05, 0.3]) rod(truck, [sx * 0.85, 1.1, z], [sx * 0.85, 2.15, z], 0.025, steel);
  for (let i = 0; i < 6; i++) {
    const s = box(truck, 2.2 / 6, 0.05, 2.7, i % 2 ? cream : orange, -1.1 + 2.2 / 12 + i * 2.2 / 6, 2.2 - Math.abs(i - 2.5) * 0.025, -0.85);
    s.rotation.z = (i < 3 ? 1 : -1) * 0.05;
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) box(truck, 0.02, 0.12, 0.3, i % 2 ? cream : orange, sx * 1.11, 2.1, -2.05 + i * 0.3);  // valance

  // Steamer drum (animated as a group).
  const steamer = new THREE.Group(); steamer.name = 'steamerPot'; steamer.position.set(-0.45, 1.15, -0.6);
  part(steamer, cached('fcDrum', () => new THREE.CylinderGeometry(0.36, 0.36, 0.66, 16)), steel);
  part(steamer, cached('fcLid', () => new THREE.SphereGeometry(0.37, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.35)), steel, 0, 0.24);
  part(steamer, cached('fcKnob', () => new THREE.SphereGeometry(0.04, 8, 6)), frame, 0, 0.45);
  for (let i = 0; i < 3; i++) part(steamer, cached('fcBand', () => new THREE.TorusGeometry(0.365, 0.012, 4, 20)), paint(0x9aa5a8, 0.3, 0.8), 0, -0.25 + i * 0.25).rotation.x = Math.PI / 2;
  truck.add(steamer);
  truck.userData.steamerPot = steamer;
  // Carving counter with roast chickens and the warm bulb.
  box(truck, 0.6, 0.08, 1.0, wood, 0.4, 0.86, -0.6, 0.02);
  for (const cz of [-0.25, 0.05, 0.3]) {
    const ch = part(truck, cached('chicken', () => new THREE.SphereGeometry(0.12, 10, 8)), roast, 0.4, 0.98, -0.6 + cz);
    ch.scale.set(1, 0.7, 1.3);
    for (const sx of [-1, 1]) {
      const leg = part(truck, cached('drum', () => new THREE.CapsuleGeometry(0.03, 0.08, 3, 6)), roast, 0.4 + sx * 0.06, 0.97, -0.6 + cz + 0.14);
      leg.rotation.x = 1.2;
    }
  }
  rod(truck, [0, 2.15, -0.6], [0, 1.95, -0.6], 0.008, frame);
  part(truck, cached('bulb', () => new THREE.SphereGeometry(0.07, 10, 8)), paint(0xffeb3b, 0.4), 0, 1.9, -0.6).material = factory._warmBulb || (factory._warmBulb = new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xffeb3b, emissiveIntensity: 2.5 }));

  // Twin loudspeakers on the cab roof (animated as a group).
  const megaphone = new THREE.Group(); megaphone.name = 'megaphone'; megaphone.position.set(0, 2.1, 1.2);
  box(megaphone, 0.9, 0.05, 0.06, frame, 0, -0.12);
  for (const hx of [-0.35, 0.35]) {
    const horn = part(megaphone, cached('fcHorn', () => new THREE.CylinderGeometry(0.16, 0.06, 0.34, 12, 1, true)), paint(0xe9ecea, 0.4, 0.3), hx, 0, 0.05);
    horn.rotation.set(Math.PI / 2, 0, hx < 0 ? 0.2 : -0.2);
    part(megaphone, cached('fcHornBack', () => new THREE.CylinderGeometry(0.07, 0.07, 0.14, 10)), frame, hx, 0, -0.16).rotation.x = Math.PI / 2;
  }
  truck.add(megaphone);
  truck.userData.megaphone = megaphone;

  // Signboard on the tailgate plus side banners.
  const signMat = factory._faCaiSign || (factory._faCaiSign = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('古早味 正宗土窯雞', '#ffffff', '#d32f2f', 32, '四物仔雞・燒酒雞・蒜頭雞・香腸米腸')
  }));
  const rear = part(truck, cached('fcSign', () => new THREE.PlaneGeometry(1.9, 0.42)), signMat, 0, 1.75, -2.14);
  rear.rotation.y = Math.PI;
  for (const sx of [-1, 1]) {
    const side = part(truck, cached('fcSide', () => new THREE.PlaneGeometry(2.2, 0.4)), signMat, sx * 0.9, 0.98, -0.85);
    side.rotation.y = sx * Math.PI / 2;
  }
  return truck;
}

// 叭噗 ice-cream tricycle: bicycle front, wooden cart with steel tubs and a horn.
export function createBapuTricycleModel(factory) {
  const m = factory.materials;
  const trike = new THREE.Group();
  trike.name = 'bapuTricycle';
  const steel = paint(0x37474f, 0.45, 0.8), wood = paint(0x9a6b4f, 0.75), woodDark = paint(0x6d4c41, 0.8);
  const red = paint(0xd32f2f, 0.4), brass = paint(0xd9b24c, 0.3, 0.85), cream = paint(0xf6efe0, 0.7);

  const spokeWheel = (x, z) => {
    const w = new THREE.Group(); w.position.set(x, 0.3, z);
    const t = part(w, cached('bTire', () => new THREE.TorusGeometry(0.28, 0.025, 6, 20)), m.tireRubber); t.rotation.y = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; rod(w, [0, Math.sin(a) * 0.27, Math.cos(a) * 0.27], [0, -Math.sin(a) * 0.27, -Math.cos(a) * 0.27], 0.004, m.chrome); }
    const hub = part(w, cached('bHub', () => new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8)), m.chrome); hub.rotation.z = Math.PI / 2;
    trike.add(w);
    return w;
  };
  const front = spokeWheel(0, 1.05);
  // Diamond frame, fork, saddle and bars.
  rod(trike, [0, 0.3, 1.05], [0, 0.95, 0.85], 0.02, steel);
  rod(trike, [0, 0.95, 0.85], [0, 0.85, 0.3], 0.022, steel);
  rod(trike, [0, 0.42, 0.55], [0, 0.95, 0.85], 0.022, steel);
  rod(trike, [0, 0.42, 0.55], [0, 0.85, 0.3], 0.022, steel);
  rod(trike, [0, 0.42, 0.55], [0, 0.4, 0.3], 0.022, steel);
  box(trike, 0.16, 0.06, 0.24, m.blackPlastic, 0, 0.9, 0.3, 0.02);
  rod(trike, [-0.3, 1.05, 0.78], [0.3, 1.05, 0.78], 0.016, m.chrome);
  rod(trike, [0, 0.95, 0.85], [0, 1.05, 0.8], 0.02, steel);
  const crank = part(trike, cached('bCrank', () => new THREE.TorusGeometry(0.09, 0.012, 4, 14)), m.chrome, 0.05, 0.42, 0.55); crank.rotation.y = Math.PI / 2;

  // Squeeze horn on the bar.
  const hornGroup = new THREE.Group(); hornGroup.position.set(0.24, 1.08, 0.78);
  part(hornGroup, cached('bBulb', () => new THREE.SphereGeometry(0.06, 10, 8)), red, 0, 0, -0.07);
  const trumpet = part(hornGroup, cached('bTrumpet', () => new THREE.CylinderGeometry(0.07, 0.015, 0.2, 10, 1, true)), brass, 0, 0, 0.06);
  trumpet.rotation.x = Math.PI / 2;
  trike.add(hornGroup);

  // Wooden cart on two wheels: plank sides, corner posts and a little roof.
  const rearL = spokeWheel(-0.5, -0.3), rearR = spokeWheel(0.5, -0.3);
  rod(trike, [-0.5, 0.3, -0.3], [0.5, 0.3, -0.3], 0.02, steel);
  rod(trike, [0, 0.4, 0.3], [0, 0.32, -0.3], 0.022, steel);
  box(trike, 0.9, 0.05, 1.3, woodDark, 0, 0.36, -0.3);
  for (let i = 0; i < 4; i++) {
    const y = 0.44 + i * 0.14;
    for (const sx of [-1, 1]) box(trike, 0.03, 0.12, 1.3, i % 2 ? wood : woodDark, sx * 0.44, y, -0.3);
    box(trike, 0.9, 0.12, 0.03, i % 2 ? wood : woodDark, 0, y, 0.34);
    box(trike, 0.9, 0.12, 0.03, i % 2 ? wood : woodDark, 0, y, -0.94);
  }
  box(trike, 0.94, 0.05, 1.34, woodDark, 0, 0.86, -0.3);
  for (const sx of [-1, 1]) for (const sz of [0.32, -0.92]) rod(trike, [sx * 0.43, 0.86, sz], [sx * 0.43, 1.5, sz], 0.018, steel);
  box(trike, 1.05, 0.04, 1.45, red, 0, 1.52, -0.3, 0.015);
  for (const sx of [-1, 1]) box(trike, 0.02, 0.1, 1.45, cream, sx * 0.525, 1.46, -0.3);
  const brand = factory._bapuSign || (factory._bapuSign = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('叭噗 古早味冰淇淋', '#fff3e0', '#c62828', 30, '芋頭・花生・鳳梨') }));
  for (const sx of [-1, 1]) {
    const s = part(trike, cached('bSign', () => new THREE.PlaneGeometry(1.1, 0.3)), brand, sx * 0.462, 0.65, -0.3);
    s.rotation.y = sx * Math.PI / 2;
  }

  // Two steel tubs with lids, the scoop display and the 十八啦 dice box.
  for (const tx of [-0.2, 0.2]) {
    part(trike, cached('bTub', () => new THREE.CylinderGeometry(0.17, 0.17, 0.3, 16)), m.chrome, tx, 1.03, -0.25);
    part(trike, cached('bLid', () => new THREE.SphereGeometry(0.175, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.3)), m.chrome, tx, 1.12, -0.25);
    part(trike, cached('bKnob', () => new THREE.SphereGeometry(0.025, 8, 6)), brass, tx, 1.22, -0.25);
  }
  const conePost = new THREE.Group(); conePost.position.set(-0.32, 0.88, -0.78);
  rod(conePost, [0, 0, 0], [0, 0.42, 0], 0.015, m.chrome);
  const cone = part(conePost, cached('bCone', () => new THREE.ConeGeometry(0.08, 0.22, 10)), paint(0xd7a86e, 0.8), 0, 0.52); cone.rotation.x = Math.PI;
  [0xb58ad6, 0xf48fb1, 0xffe082].forEach((c, i) => part(conePost, cached('bScoop', () => new THREE.SphereGeometry(0.075, 10, 8)), paint(c, 0.75), Math.cos(i * 2.1) * 0.04, 0.66 + i * 0.07, Math.sin(i * 2.1) * 0.04));
  trike.add(conePost);
  const diceBox = new THREE.Group(); diceBox.position.set(0.32, 0.9, -0.78);
  box(diceBox, 0.26, 0.08, 0.26, wood, 0, 0, 0);
  const bowl = part(diceBox, cached('bBowl', () => new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), paint(0xf2f2ee, 0.3), 0, 0.12);
  bowl.rotation.x = Math.PI;
  for (let i = 0; i < 3; i++) box(diceBox, 0.03, 0.03, 0.03, paint(0xf2f2ee, 0.3), -0.04 + i * 0.04, 0.06, (i % 2) * 0.03);
  trike.add(diceBox);

  // The 叭噗 uncle pedalling.
  seatedWorker(trike, factory, { shirt: paint(0xf5f5f0, 0.85), pants: paint(0x37474f, 0.85), helmet: paint(0xd7b98a, 0.9), y: 0.94, z: 0.28, grip: [0.26, 1.05, 0.76], foot: [0.12, 0.38, 0.55] });

  trike.userData = { horn: hornGroup, diceBox, wheels: [front, rearL, rearR] };
  return trike;
}

// Gas-delivery 野狼: blue tank, welded rack, four 20 kg cylinders and the uncle.
export function createGasCylinderScooterModel(factory) {
  const m = factory.materials;
  const group = new THREE.Group();
  group.name = 'gasCylinderScooter';
  group.userData = { type: 'gasScooter', speed: 6.8, draftAwarded: false, honkGreeted: false, leaking: false };
  const blue = paint(0x1f3f9a, 0.3, 0.45), steel = paint(0x9aa5a8, 0.3, 0.75), rackMat = paint(0x3c474c, 0.5, 0.7);
  const cyl = paint(0x5f7480, 0.45, 0.5), brass = paint(0xd4ac0d, 0.25, 0.8), frame = FRAME();

  for (const wz of [0.72, -0.68]) {
    const w = new THREE.Group(); w.position.set(0, 0.26, wz);
    const t = part(w, cached('gTire', () => new THREE.TorusGeometry(0.22, 0.05, 8, 20)), m.tireRubber); t.rotation.y = Math.PI / 2;
    const rim = part(w, cached('gRim', () => new THREE.TorusGeometry(0.18, 0.012, 4, 18)), steel); rim.rotation.y = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; rod(w, [0, Math.sin(a) * 0.18, Math.cos(a) * 0.18], [0, -Math.sin(a) * 0.18, -Math.cos(a) * 0.18], 0.004, steel); }
    group.add(w);
  }
  for (const sx of [-1, 1]) rod(group, [sx * 0.06, 0.26, 0.72], [sx * 0.06, 0.95, 0.5], 0.025, steel);
  part(group, bodyShell([[0.0, 0.1, 0.72, 0.84], [0.1, 0.16, 0.7, 0.92], [0.42, 0.14, 0.72, 0.92], [0.52, 0.08, 0.76, 0.86]], 14), blue);
  box(group, 0.26, 0.3, 0.38, frame, 0, 0.45, 0.1, 0.04);
  for (let i = 0; i < 4; i++) box(group, 0.28, 0.015, 0.32, steel, 0, 0.37 + i * 0.06, 0.1);
  rod(group, [0.14, 0.32, 0.25], [0.2, 0.3, -0.75], 0.035, m.chrome);
  part(group, bodyShell([[-0.4, 0.1, 0.76, 0.82], [-0.3, 0.15, 0.74, 0.86], [0.0, 0.15, 0.74, 0.86], [0.05, 0.1, 0.76, 0.82]], 12), m.blackPlastic);
  const lamp = part(group, cached('gwLamp', () => new THREE.CylinderGeometry(0.08, 0.065, 0.1, 14)), m.chrome, 0, 0.95, 0.56); lamp.rotation.x = Math.PI / 2;
  part(group, cached('gwLens', () => new THREE.CircleGeometry(0.07, 14)), m.headlight, 0, 0.95, 0.612);
  rod(group, [-0.34, 1.05, 0.42], [0.34, 1.05, 0.42], 0.014, steel);
  for (const sx of [-1, 1]) rod(group, [sx * 0.08, 0.85, -0.3], [sx * 0.08, 0.3, -0.62], 0.02, steel);

  // Welded rack: frame rails and uprights rather than a slab.
  const rack = new THREE.Group(); rack.name = 'gasRack'; rack.position.set(0, 0.75, -0.85);
  for (const sx of [-1, 1]) {
    rod(rack, [sx * 0.39, 0, -0.41], [sx * 0.39, 0, 0.41], 0.02, rackMat);
    rod(rack, [sx * 0.39, 0, 0.41], [sx * 0.39, -0.45, 0.41], 0.018, rackMat);
    rod(rack, [sx * 0.39, 0, -0.41], [sx * 0.39, -0.45, -0.41], 0.018, rackMat);
    rod(rack, [sx * 0.39, -0.45, 0.41], [sx * 0.39, -0.45, -0.41], 0.018, rackMat);
  }
  for (const z of [-0.41, 0, 0.41]) rod(rack, [-0.39, 0, z], [0.39, 0, z], 0.018, rackMat);
  group.add(rack);

  const sideCyl = (name, x) => {
    const c = new THREE.Group(); c.name = name; c.position.set(x, 0.3, -0.75);
    part(c, lpgGeometry(0.62, 0.12), cyl);
    box(c, 0.12, 0.04, 0.12, frame, 0, 0.62, 0, 0.01);
    part(c, cached('gValve', () => new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8)), brass, 0, 0.65);
    rod(c, [-0.12, 0.35, 0], [0.12, 0.35, 0], 0.008, paint(0xf9a825, 0.7));
    group.add(c);
  };
  sideCyl('sideCylinder_0', -0.32); sideCyl('sideCylinder_1', 0.32);
  [-0.14, 0.14].forEach((cx, idx) => {
    const c = new THREE.Group(); c.name = `topCylinder_${idx}`; c.position.set(cx, 0.9, -0.85);
    const body = part(c, lpgGeometry(0.65, 0.12), cyl, 0, 0, -0.31); body.rotation.x = Math.PI / 2;
    part(c, cached('gValve', () => null), brass, 0, 0, 0.36).rotation.x = Math.PI / 2;
    group.add(c);
  });
  // Rubber straps over the top pair.
  for (const z of [-1.05, -0.65]) rod(group, [-0.3, 0.75, z], [0.3, 0.75, z], 0.02, m.blackPlastic).position.y = 1.03;

  const vapor = new THREE.Mesh(cached('gVapor', () => new THREE.SphereGeometry(0.25, 8, 8)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 }));
  vapor.name = 'gasVaporEmitter'; vapor.position.set(0, 1.05, -0.6);
  group.add(vapor);

  const uncle = seatedWorker(group, factory, { shirt: paint(0x1565c0, 0.8), pants: paint(0x3e4a52, 0.85), helmet: paint(0xf2f2ee, 0.4), towel: paint(0xf2f2ee, 0.85), y: 0.86, z: -0.15, grip: [0.3, 1.05, 0.42], foot: [0.15, 0.36, 0.15] });
  uncle.name = 'gasUncle';
  return group;
}

// Taipower bucket truck. The stunt ramp stays at (-1.8, 0.2, 0) because the
// jump trigger in TrafficSystem uses that local point.
export function createTaipowerBucketTruckModel(factory) {
  const m = factory.materials;
  const truck = new THREE.Group();
  truck.name = 'taipowerBucketTruck';
  truck.userData = { type: 'taipowerBucketTruck' };
  const orange = paint(0xf36f12, 0.45, 0.1), white = paint(0xf2f1ea, 0.45), steel = paint(0x90a4ae, 0.3, 0.7);
  const frame = FRAME(), glass = GLASS(), yellow = paint(0xfbc02d, 0.6), black = paint(0x22262a, 0.6);

  for (const sx of [-1, 1]) box(truck, 0.14, 0.24, 5.4, frame, sx * 0.5, 0.62, -0.3);
  part(truck, bodyShell([[1.15, 1.12, 0.62, 2.5], [1.3, 1.15, 0.58, 2.62], [2.55, 1.15, 0.58, 2.6], [2.85, 1.12, 0.62, 2.45], [2.98, 1.06, 0.72, 2.15]], 20), white);
  box(truck, 2.26, 0.5, 1.9, orange, 0, 0.88, 2.05, 0.06);
  const ws = box(truck, 1.98, 0.82, 0.05, glass, 0, 1.98, 2.96, 0.03);
  ws.rotation.x = -0.12;
  for (const sx of [-1, 1]) {
    box(truck, 0.04, 0.62, 0.9, glass, sx * 1.15, 2.0, 2.2, 0.02);
    rod(truck, [sx * 1.12, 2.2, 2.85], [sx * 1.36, 2.15, 2.85], 0.02, frame);
    box(truck, 0.05, 0.36, 0.18, m.blackPlastic, sx * 1.4, 2.0, 2.85, 0.02);
    box(truck, 0.36, 0.17, 0.06, m.headlight, sx * 0.75, 0.9, 3.0, 0.03);
    box(truck, 0.12, 0.12, 0.06, m.turnSignal, sx * 1.0, 0.9, 2.99, 0.02);
    box(truck, 0.06, 0.26, 0.08, m.taillight, sx * 1.05, 0.88, -3.05, 0.02);
  }
  box(truck, 2.34, 0.26, 0.2, frame, 0, 0.52, 3.0, 0.04);
  const tpMat = factory._taipowerSign || (factory._taipowerSign = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('台電工程', '#ffffff', '#e65100', 32, 'TAIPOWER MAINTENANCE') }));
  part(truck, cached('tpFront', () => new THREE.PlaneGeometry(1.3, 0.36)), tpMat, 0, 1.38, 3.02);
  for (const sx of [-1, 1]) {
    const s = part(truck, cached('tpDoor', () => new THREE.PlaneGeometry(1.1, 0.34)), tpMat, sx * 1.16, 1.55, 1.95);
    s.rotation.y = sx * Math.PI / 2;
  }
  plate(truck, factory, 'TPC-1100', 3.13, 0.52);

  // Utility body: side lockers with roll-up shutters, outrigger legs.
  for (const sx of [-1, 1]) {
    box(truck, 0.6, 0.95, 3.2, orange, sx * 0.85, 1.15, -1.35, 0.04);
    for (let i = 0; i < 3; i++) {
      box(truck, 0.02, 0.78, 0.95, steel, sx * 1.155, 1.15, -2.4 + i * 1.05);
      for (let k = 0; k < 6; k++) box(truck, 0.025, 0.01, 0.92, paint(0x6f7c80, 0.4, 0.6), sx * 1.16, 0.82 + k * 0.13, -2.4 + i * 1.05);
    }
    box(truck, 0.03, 0.08, 3.2, white, sx * 1.16, 1.65, -1.35);
    for (const z of [0.2, -2.85]) { box(truck, 0.12, 0.6, 0.12, black, sx * 1.2, 0.55, z); box(truck, 0.3, 0.04, 0.3, black, sx * 1.2, 0.24, z); }
  }
  box(truck, 1.1, 0.1, 3.2, steel, 0, 0.95, -1.35);

  // Boom on a turntable; the insulated bucket stays a single named mesh.
  const boomGroup = new THREE.Group(); boomGroup.name = 'cherryPickerArm'; boomGroup.position.set(0, 1.2, -1.4);
  part(boomGroup, cached('tpTurn', () => new THREE.CylinderGeometry(0.5, 0.55, 0.3, 18)), steel, 0, 0.15);
  box(boomGroup, 0.5, 0.5, 0.6, orange, 0, 0.5, 0, 0.04);
  // Knuckle boom: lower arm folds back to the elbow, upper arm reaches the bucket.
  const elbow = [0, 2.5, -0.7], tip = [0, 3.05, 2.45];
  rod(boomGroup, [0, 0.6, 0.1], elbow, 0.14, white);
  rod(boomGroup, elbow, tip, 0.11, white);
  part(boomGroup, cached('tpKnuckle', () => new THREE.CylinderGeometry(0.18, 0.18, 0.34, 14)), steel, ...elbow).rotation.z = Math.PI / 2;
  rod(boomGroup, [0.2, 0.7, 0.3], [0.2, 1.9, -0.45], 0.05, steel);                  // lift ram
  rod(boomGroup, [0.2, 0.7, 0.3], [0.2, 1.3, -0.05], 0.08, black);
  rod(boomGroup, [0, 1.3, -0.35], [0, 1.75, -0.48], 0.145, paint(0xd32f2f, 0.5));     // hazard bands
  rod(boomGroup, [0, 2.75, 0.35], [0, 2.85, 0.8], 0.115, paint(0xd32f2f, 0.5));
  const bucketMat = paint(0xf6f6f0, 0.35);
  const bucket = new THREE.Mesh(cached('tpBucket', () => new THREE.BoxGeometry(0.85, 1.05, 0.85)), bucketMat);
  bucket.position.set(0, 3.6, 2.8); bucket.name = 'cherryPickerBucket'; bucket.castShadow = true;
  boomGroup.add(bucket);
  box(boomGroup, 0.88, 0.08, 0.88, yellow, 0, 4.1, 2.8);
  box(boomGroup, 0.88, 0.05, 0.88, paint(0xd32f2f, 0.5), 0, 3.4, 2.8);
  truck.add(boomGroup);
  truck.userData.cherryPickerArm = boomGroup;
  truck.userData.cherryPickerBucket = bucket;

  const rampGroup = new THREE.Group(); rampGroup.name = 'stuntRamp'; rampGroup.position.set(-1.8, 0.2, 0);
  const ramp = box(rampGroup, 1.2, 0.12, 2.8, yellow);
  ramp.rotation.x = 0.22;
  for (let i = 0; i < 5; i++) {
    const stripe = box(rampGroup, 0.22, 0.01, 0.5, black, -0.45 + i * 0.22, 0.07 - (i % 2) * 0.0, -0.6 + (i % 2) * 0.6);
    stripe.rotation.x = 0.22; stripe.rotation.y = 0.6;
  }
  truck.add(rampGroup);
  truck.userData.stuntRamp = rampGroup;

  const strobe = new THREE.Mesh(cached('tpStrobe', () => new THREE.CylinderGeometry(0.12, 0.13, 0.14, 12)), new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff6f00, emissiveIntensity: 2.5 }));
  strobe.position.set(0, 2.7, 1.9); strobe.name = 'strobeBeacon';
  truck.add(strobe);
  truck.userData.strobe = strobe;

  for (const wz of [2.0, -1.2, -2.1]) for (const sx of [-1, 1]) lightWheel(truck, factory, sx * 1.02, 0.44, wz, 0.44, 0.3, steel, 6);
  return truck;
}
