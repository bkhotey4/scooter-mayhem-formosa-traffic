import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';

// 土窯雞廣播發財車: the little blue truck that crawls through the lanes with a loudspeaker on
// loop. The bed carries two clay kilns on a brick hearth with stovepipes, firewood and charcoal,
// a rail of roast chickens and a tray of baked sweet potatoes at the tailgate, all under a
// striped tarp on a welded frame with the red banners along both sides. Twin horn speakers and
// the amplifier sit on the cab roof. Built on the stock blue truck (cab at +z, bed at -z).

const FLOOR = 0.775, HALF = 0.86, BACK = -2.1, FRONT = 0.37;

export function createSoundTruckModel(factory) {
  const truck = new THREE.Group();
  truck.userData = { type: 'soundTruck' };
  truck.add(factory.createBlueTruck({ cargo: false }));
  const steel = paint(0x6d757b, 0.45, 0.6), dark = paint(0x1d2022, 0.7), clay = paint(0xb5613a, 0.85), clayDark = paint(0x8e4a2c, 0.9);
  const brick = paint(0x9c4a35, 0.9), soot = paint(0x2b2623, 0.9), wood = paint(0x8a6238, 0.85), woodEnd = paint(0xc9a36b, 0.8);

  // Welded frame and a red-white-blue tarp roof, a little higher at the front.
  const roofY = 2.34;
  for (const sx of [-1, 1]) {
    for (const z of [BACK + 0.04, FRONT - 0.04]) rod(truck, [sx * HALF, FLOOR, z], [sx * HALF, roofY, z], 0.022, steel);
    rod(truck, [sx * HALF, roofY, BACK + 0.04], [sx * HALF, roofY, FRONT - 0.04], 0.02, steel);
  }
  for (const z of [BACK + 0.04, FRONT - 0.04]) rod(truck, [-HALF, roofY, z], [HALF, roofY, z], 0.02, steel);
  const stripes = [0xc62828, 0xf2f2ee, 0x1f4fa3, 0xf2f2ee], n = 12, sw = (HALF * 2 + 0.3) / n;
  for (let i = 0; i < n; i++) {
    const strip = box(truck, sw, 0.025, FRONT - BACK + 0.3, paint(stripes[i % 4], 0.85), -HALF - 0.15 + sw * (i + 0.5), roofY + 0.05, (FRONT + BACK) / 2);
    strip.rotation.x = 0.03;
    box(truck, sw, 0.12, 0.015, paint(stripes[i % 4], 0.85), -HALF - 0.15 + sw * (i + 0.5), roofY - 0.02, BACK - 0.11);
  }
  // Red banners along both sides and across the back, under the eaves.
  const bannerMat = factory._soundTruckBanner || (factory._soundTruckBanner = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('傳統炭烤土窯雞', '#d50000', '#ffeb3b', 30, '香熱燒地瓜'), roughness: 0.8, side: THREE.DoubleSide
  }));
  for (const sx of [-1, 1]) {
    const b = part(truck, new THREE.PlaneGeometry(2.3, 0.46), bannerMat, sx * (HALF + 0.03), roofY - 0.3, (FRONT + BACK) / 2);
    b.rotation.y = sx * Math.PI / 2;
    b.castShadow = false;
  }
  const rear = part(truck, new THREE.PlaneGeometry(1.6, 0.34), bannerMat, 0, roofY - 0.28, BACK - 0.02);
  rear.rotation.y = Math.PI;
  rear.castShadow = false;

  // Brick hearth with two clay kilns: fat urns with a rim, a domed lid and a soot-black stovepipe.
  box(truck, 1.56, 0.16, 1.1, brick, 0, FLOOR + 0.08, -0.32);
  for (let i = 0; i < 5; i++) box(truck, 1.57, 0.012, 0.012, soot, 0, FLOOR + 0.03 + i * 0.03, 0.235);
  [-0.4, 0.4].forEach((x, i) => {
    const y = FLOOR + 0.16, z = -0.32;
    const urn = part(truck, new THREE.SphereGeometry(0.36, 14, 10), i ? clayDark : clay, x, y + 0.36, z);
    urn.scale.set(1, 1.08, 1);
    part(truck, new THREE.CylinderGeometry(0.3, 0.33, 0.12, 14), i ? clay : clayDark, x, y + 0.03, z);
    part(truck, new THREE.CylinderGeometry(0.26, 0.3, 0.1, 14), i ? clayDark : clay, x, y + 0.72, z);
    const lid = part(truck, new THREE.SphereGeometry(0.25, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), soot, x, y + 0.76, z);
    lid.scale.y = 0.45;
    part(truck, new THREE.CylinderGeometry(0.03, 0.03, 0.07, 6), steel, x, y + 0.9, z);
    box(truck, 0.2, 0.16, 0.02, soot, x, y + 0.2, z - 0.355);                                          // fire door
    rod(truck, [x + (i ? 0.22 : -0.22), y + 0.6, z + 0.2], [x + (i ? 0.22 : -0.22), roofY + 0.5, z + 0.2], 0.04, soot);
    part(truck, new THREE.ConeGeometry(0.09, 0.08, 8), soot, x + (i ? 0.22 : -0.22), roofY + 0.56, z + 0.2);
  });
  // Firewood stacked against the headboard side, a charcoal sack and a bucket.
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) {
    const x = -0.74 + r * 0.035, y = FLOOR + 0.06 + r * 0.1, z = -1.25 - c * 0.11 - r * 0.05;
    const log = part(truck, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), wood, x + 0.25, y, z);
    log.rotation.z = Math.PI / 2;
    part(truck, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 6), woodEnd, x + 0.505, y, z).rotation.z = Math.PI / 2;
  }
  const sack = part(truck, new THREE.SphereGeometry(0.2, 8, 6), paint(0xcbbd9a, 0.95), 0.6, FLOOR + 0.2, -1.2);
  sack.scale.set(1, 1.15, 0.8);
  box(truck, 0.22, 0.03, 0.2, soot, 0.6, FLOOR + 0.42, -1.2);
  part(truck, new THREE.CylinderGeometry(0.13, 0.1, 0.22, 10), paint(0x2c6fb0, 0.5), 0.62, FLOOR + 0.11, -0.95);
  // A rail of roast chickens in bags across the back, and a tray of sweet potatoes on the tailgate.
  rod(truck, [-HALF, roofY - 0.62, BACK + 0.1], [HALF, roofY - 0.62, BACK + 0.1], 0.014, steel);
  const skin = [0xb5651d, 0xa9591a, 0xc2702a];
  for (let i = 0; i < 6; i++) {
    const x = -0.62 + i * 0.25, y = roofY - 0.86;
    rod(truck, [x, roofY - 0.62, BACK + 0.1], [x, y + 0.12, BACK + 0.1], 0.006, dark);
    const bird = part(truck, new THREE.SphereGeometry(0.1, 8, 6), paint(skin[i % 3], 0.6), x, y, BACK + 0.1);
    bird.scale.set(0.9, 1.25, 0.8);
    for (const s of [-1, 1]) part(truck, new THREE.SphereGeometry(0.035, 6, 4), paint(skin[(i + 1) % 3], 0.6), x + s * 0.07, y - 0.1, BACK + 0.1);
  }
  box(truck, 1.3, 0.05, 0.42, steel, 0, FLOOR + 0.42, BACK + 0.3);
  for (const sx of [-1, 1]) box(truck, 0.03, 0.4, 0.4, steel, sx * 0.62, FLOOR + 0.2, BACK + 0.3);
  const potato = [0xc56a3a, 0x8e4b5a, 0xd88a3c];
  for (let i = 0; i < 11; i++) {
    const p = part(truck, new THREE.SphereGeometry(0.06, 7, 5), paint(potato[i % 3], 0.8), -0.52 + (i % 6) * 0.2 + (i > 5 ? 0.1 : 0), FLOOR + 0.5, BACK + 0.22 + (i > 5 ? 0.16 : 0));
    p.scale.set(1.7, 0.9, 1);
    p.rotation.y = i * 0.9;
  }
  box(truck, 0.5, 0.3, 0.02, paint(0xfff3c4, 0.8), 0.5, FLOOR + 0.82, BACK + 0.08);                     // price card
  box(truck, 0.4, 0.04, 0.012, paint(0xc62828, 0.7), 0.5, FLOOR + 0.9, BACK + 0.068);
  box(truck, 0.3, 0.03, 0.012, dark, 0.5, FLOOR + 0.8, BACK + 0.068);
  part(truck, new THREE.SphereGeometry(0.05, 8, 6), paint(0xfff1b8, 0.3), 0, roofY - 0.14, BACK + 0.5);  // work bulb

  // Twin horn speakers on a rack over the cab, with the amplifier box between them.
  const speakers = new THREE.Group();
  speakers.position.set(0, 2.02, 1.0);
  const horn = paint(0xe6e6e2, 0.35, 0.3);
  for (const sx of [-1, 1]) for (const z of [-0.3, 0.3]) rod(speakers, [sx * 0.55, -0.14, z], [sx * 0.55, 0.06, z], 0.015, steel);
  for (const z of [-0.3, 0.3]) rod(speakers, [-0.6, 0.06, z], [0.6, 0.06, z], 0.015, steel);
  for (const sx of [-1, 1]) {
    const cone = new THREE.CylinderGeometry(0.21, 0.05, 0.4, 14);
    cone.rotateX(Math.PI / 2);
    part(speakers, cone, horn, sx * 0.34, 0.26, 0.12);
    part(speakers, new THREE.CylinderGeometry(0.185, 0.185, 0.006, 14), dark, sx * 0.34, 0.26, 0.322).rotation.x = Math.PI / 2;
    part(speakers, new THREE.TorusGeometry(0.21, 0.016, 6, 16), horn, sx * 0.34, 0.26, 0.32);
    part(speakers, new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), dark, sx * 0.34, 0.26, -0.14).rotation.x = Math.PI / 2;
    box(speakers, 0.04, 0.16, 0.04, steel, sx * 0.34, 0.12, 0.0);
  }
  box(speakers, 0.24, 0.14, 0.3, dark, 0, 0.14, -0.05);
  rod(speakers, [0, 0.14, -0.2], [0, -0.1, -0.6], 0.008, dark);
  truck.add(speakers);

  // Pulsing sound-wave ring in front of the horns.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 16), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  ring.name = 'soundWaveRing';
  ring.position.set(0, 2.3, 1.5);
  truck.add(ring);
  return truck;
}
