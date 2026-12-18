import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';
import { performer } from './FestivalModels.js';

// A Taiwanese filling station. The road side is -z: the price pylon stands there, riders pull in
// between the two pump islands under the canopy, and the pay booth sits behind at +z.
// Kept for the traffic system and tests: gasStation, canopyLights, cpcLogo, priceTotem,
// pumpUnit_0/1, pumpLight_0/1, squeegeeBucket_0/1, cashierBooth.

const cyl = (parent, rt, rb, h, mat, x, y, z, seg = 12) => part(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
const named = (parent, name, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; };

function dispenser(parent, z, side) {
  const white = paint(0xf2f2ee, 0.4, 0.1), blue = paint(0x0b3a82, 0.4, 0.1), dark = paint(0x1d2226, 0.5, 0.2), steel = paint(0x8d9499, 0.4, 0.7);
  box(parent, 0.62, 0.12, 0.95, steel, 0, 0.28, z);
  box(parent, 0.58, 1.25, 0.9, white, 0, 0.96, z);
  box(parent, 0.64, 0.3, 0.96, blue, 0, 1.73, z);                    // header
  box(parent, 0.66, 0.06, 0.98, paint(0xd3202a, 0.45), 0, 1.55, z);
  for (const s of [-1, 1]) {
    box(parent, 0.02, 0.3, 0.6, dark, s * 0.3, 1.28, z);             // display
    box(parent, 0.02, 0.16, 0.26, steel, s * 0.3, 0.98, z + 0.14);   // keypad
    [0x2e9b4f, 0x1f5fbf, 0xd3202a].forEach((c, i) => {
      const nz = z - 0.3 + i * 0.3;
      box(parent, 0.07, 0.3, 0.09, paint(c, 0.5), s * 0.33, 0.72, nz);
      box(parent, 0.05, 0.05, 0.16, dark, s * 0.36, 0.86, nz + 0.05);
      rod(parent, [s * 0.34, 0.58, nz], [s * 0.42, 0.34, nz + 0.1], 0.018, dark);
      rod(parent, [s * 0.42, 0.34, nz + 0.1], [s * 0.3, 1.5, nz], 0.018, dark);
    });
  }
  void side;
}

export function createGasStationModel(factory) {
  const station = new THREE.Group();
  station.name = 'gasStation';
  const white = paint(0xf2f2ee, 0.45, 0.1), blue = paint(0x0b3a82, 0.4, 0.1), red = paint(0xd3202a, 0.45), yellow = paint(0xffd21f, 0.5);
  const concrete = paint(0xa9aaa4, 0.9), steel = paint(0x8d9499, 0.4, 0.7), dark = paint(0x1d2226, 0.6), glass = paint(0x1b2a33, 0.15, 0.5);
  const CW = 11.2, CD = 8.8, deck = 4.55;

  // Forecourt: a pale concrete pad with a drain channel and the stains every forecourt has.
  box(station, 13.2, 0.1, 10.4, concrete, 0, 0.035, 1.1).castShadow = false;
  box(station, 13.2, 0.012, 0.3, dark, 0, 0.09, -3.9).castShadow = false;
  for (const [sx, sz, r] of [[0.3, -0.6, 0.7], [-0.5, 1.4, 0.5], [0.2, 2.6, 0.4]]) cyl(station, r, r, 0.004, paint(0x777872, 0.95), sx, 0.088, sz, 10).castShadow = false;
  // Lane arrows painted on the pad.
  for (const ax of [0, -5.0, 5.0]) {
    box(station, 0.16, 0.006, 1.2, white, ax, 0.089, -2.6).castShadow = false;
    for (const s of [-1, 1]) { const head = box(station, 0.16, 0.006, 0.55, white, ax + s * 0.17, 0.089, -1.9); head.rotation.y = -s * 0.7; head.castShadow = false; }
  }

  // Canopy: a slim white deck with a blue fascia and red pinstripe, on four clad columns.
  box(station, CW, 0.3, CD, white, 0, deck + 0.4, 0);
  box(station, CW + 0.1, 0.62, CD + 0.1, blue, 0, deck + 0.36, 0);
  box(station, CW + 0.14, 0.09, CD + 0.14, red, 0, deck + 0.12, 0);
  box(station, CW + 0.14, 0.05, CD + 0.14, white, 0, deck + 0.66, 0);
  box(station, CW - 0.2, 0.05, CD - 0.2, paint(0xe2e3de, 0.6), 0, deck + 0.02, 0);       // soffit
  for (const cx of [-3.8, 3.8]) {
    for (const cz of [-2.6, 2.6]) {
      box(station, 0.42, deck, 0.42, white, cx, deck / 2, cz);
      box(station, 0.46, 1.1, 0.46, blue, cx, 0.75, cz);
      box(station, 0.5, 0.12, 0.5, red, cx, 1.36, cz);
      box(station, 0.3, 0.42, 0.04, white, cx, 2.3, cz - 0.23);                           // lane number plate
    }
  }
  box(station, 0.12, 0.12, CD - 1, steel, CW / 2 - 0.2, deck - 0.05, 0);                  // gutter and downpipe
  rod(station, [CW / 2 - 0.2, deck, 3.9], [CW / 2 - 0.2, 0.1, 3.9], 0.045, steel);

  // Pump islands with two dispensers each, hoop guards, bin, extinguisher, squeegee bucket.
  [-2.8, 2.8].forEach((ix, i) => {
    box(station, 1.3, 0.2, 4.4, concrete, ix, 0.16, 0);
    box(station, 1.34, 0.07, 4.44, yellow, ix, 0.2, 0);
    box(station, 1.2, 0.03, 4.3, concrete, ix, 0.25, 0);
    const pump = named(station, `pumpUnit_${i}`, ix, 0, 0);
    dispenser(pump, -0.95, i);
    dispenser(pump, 0.95, i);
    for (const ez of [-2.0, 2.0]) {                                                       // hoop guards
      for (const s of [-1, 1]) rod(station, [ix + s * 0.42, 0.25, ez], [ix + s * 0.42, 0.95, ez], 0.035, yellow);
      rod(station, [ix - 0.42, 0.95, ez], [ix + 0.42, 0.95, ez], 0.035, yellow);
      box(station, 0.9, 0.1, 0.075, dark, ix, 0.6, ez);
    }
    cyl(station, 0.17, 0.15, 0.55, paint(0x3b6f4a, 0.6), ix, 0.52, 0, 10);                // bin
    cyl(station, 0.07, 0.07, 0.4, red, ix + 0.3, 0.46, 1.62, 8);                          // extinguisher
    const bucket = named(station, `squeegeeBucket_${i}`, ix - 0.25, 0, 1.6);
    cyl(bucket, 0.15, 0.12, 0.3, paint(0x1f5fbf, 0.6), 0, 0.41, 0, 10);
    rod(bucket, [0, 0.45, 0], [0.12, 0.92, 0.05], 0.014, yellow);
    box(bucket, 0.24, 0.04, 0.04, dark, 0.12, 0.93, 0.05);
    named(station, `pumpLight_${i}`, ix, 1.9, 0);
  });
  // The attendant, in the blue uniform and cap, waiting by the first island.
  const attendant = performer(station, { x: -1.95, z: 0.5, ry: Math.PI / 2, top: 0x1f4fa3, pants: 0x1c2733, hands: [[-0.24, 0.98, 0.08], [0.22, 1.25, 0.26]] });
  cyl(attendant, 0.115, 0.115, 0.07, blue, 0, 1.74, 0, 10);
  box(attendant, 0.2, 0.02, 0.12, blue, 0, 1.71, 0.12);
  box(attendant, 0.3, 0.05, 0.02, yellow, 0, 1.22, 0.14);

  // Price pylon at the roadside corner.
  const totem = named(station, 'priceTotem', 6.0, 0, -4.7);
  box(totem, 1.9, 0.3, 0.7, concrete, 0, 0.15, 0);
  for (const s of [-1, 1]) box(totem, 0.16, 5.6, 0.3, blue, s * 0.72, 3.1, 0);
  box(totem, 1.6, 3.5, 0.36, blue, 0, 3.6, 0);
  box(totem, 1.6, 0.9, 0.4, white, 0, 5.75, 0);
  box(totem, 1.64, 0.1, 0.42, red, 0, 5.25, 0);
  // Pay booth behind the canopy: glazed front, door, flat roof with fascia, air-conditioner, and the
  // free-tissue boxes and oil cans stacked outside.
  const booth = named(station, 'cashierBooth', 0, 0, 5.0);
  box(booth, 3.0, 2.5, 2.0, white, 0, 1.3, 0);
  box(booth, 3.2, 0.3, 2.2, blue, 0, 2.7, 0);
  box(booth, 3.24, 0.06, 2.24, red, 0, 2.52, 0);
  box(booth, 1.7, 1.1, 0.04, glass, -0.5, 1.55, -1.01);
  for (const mx of [-1.35, -0.5, 0.35]) box(booth, 0.05, 1.14, 0.06, steel, mx, 1.55, -1.02);
  box(booth, 1.8, 0.06, 0.2, steel, -0.5, 0.97, -1.08);                                    // pay shelf
  box(booth, 0.8, 2.0, 0.04, glass, 0.95, 1.1, -1.01);
  box(booth, 0.86, 2.06, 0.03, steel, 0.95, 1.1, -1.0);
  box(booth, 0.7, 0.45, 0.4, paint(0xd9dcdc, 0.5, 0.3), -1.0, 3.05, 0.3);                  // air-conditioner
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) box(booth, 0.4, 0.22, 0.3, paint(r % 2 ? 0xf0e3c0 : 0xdfeaf2, 0.8), -1.75 + c * 0.42, 0.2 + r * 0.23, -1.25);
  for (let c = 0; c < 4; c++) cyl(booth, 0.08, 0.08, 0.26, paint(c % 2 ? 0xd3202a : 0xe2b21b, 0.4, 0.3), 1.7 + (c % 2) * 0.2, 0.2, -1.2 - Math.floor(c / 2) * 0.2, 8);
  // Air and water post on the far side of the pad.
  box(station, 0.3, 1.2, 0.25, paint(0xd9dcdc, 0.5, 0.3), -5.9, 0.68, 3.6);
  rod(station, [-5.9, 1.1, 3.48], [-5.75, 0.3, 3.3], 0.015, dark);
  box(station, 0.34, 0.24, 0.02, blue, -5.9, 1.42, 3.47);

  bakePlain(station);

  // Lit parts. Recessed light panels under the canopy: one glowing mesh, the brightest thing on the street at night.
  const panels = [];
  for (const px of [-3.8, -1.3, 1.3, 3.8]) for (const pz of [-2.6, 0, 2.6]) { const p = new THREE.BoxGeometry(1.5, 0.04, 0.5); p.translate(px, 0, pz); panels.push(p); }
  const canopyLights = new THREE.Mesh(mergeGeometries(panels), new THREE.MeshStandardMaterial({ color: 0xf6f4ec, emissive: 0xfff1cf, emissiveIntensity: 1.6, roughness: 0.6 }));
  canopyLights.name = 'canopyLights';
  canopyLights.position.set(0, deck - 0.02, 0);
  station.add(canopyLights);
  // Roundel on both long fascias: a flame on a white disc ringed in blue.
  const logo = named(station, 'cpcLogo');
  const flame = new THREE.MeshStandardMaterial({ color: 0xd3202a, emissive: 0xb71c1c, emissiveIntensity: 1.2, roughness: 0.5 });
  const disc = new THREE.MeshStandardMaterial({ color: 0xf6f4ec, emissive: 0xf6f4ec, emissiveIntensity: 0.35, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const d = part(logo, new THREE.CylinderGeometry(0.62, 0.62, 0.06, 24), disc, 0, deck + 0.4, s * (CD / 2 + 0.08));
    d.rotation.x = Math.PI / 2;
    const f = part(logo, new THREE.ConeGeometry(0.26, 0.62, 12), flame, 0, deck + 0.44, s * (CD / 2 + 0.12));
    f.scale.z = 0.2;
    d.castShadow = f.castShadow = false;
  }
  const pumpGlow = new THREE.MeshStandardMaterial({ color: 0x9be7a0, emissive: 0x39d353, emissiveIntensity: 1.8, roughness: 0.5 });
  for (const i of [0, 1]) part(station.getObjectByName(`pumpLight_${i}`), new THREE.BoxGeometry(0.5, 0.06, 0.6), pumpGlow, 0, 0, 0).castShadow = false;
  if (factory?.createTextTexture) {
    const slot = '_gasPrices';
    const face = factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({
      map: factory.createTextTexture('台灣中油 CPC', '#002868', '#ffffff', 32, '92:29.8  95:31.3\n98:33.3  柴:27.5'), roughness: 0.5,
      emissive: 0xffffff, emissiveIntensity: 0.25
    }));
    face.emissiveMap = face.map;
    for (const s of [-1, 1]) {
      const board = part(station.getObjectByName('priceTotem'), new THREE.PlaneGeometry(1.5, 3.3), face, 0, 3.6, s * 0.185);
      board.rotation.y = s > 0 ? 0 : Math.PI;
      board.castShadow = false;
    }
  }
  station.userData = { type: 'gasStation' };
  return station;
}
