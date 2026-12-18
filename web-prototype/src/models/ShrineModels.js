import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// 土地公廟: the small Earth God shrine found on Taiwanese street corners. A stone platform with
// steps, red walls open to the front with the seated god in the niche, an offering table, couplet
// boards, a tiled swallowtail roof with hanging lanterns, a bronze incense urn in front and a
// brick paper-money furnace beside it. Faces +z; about 3.4 m wide with the furnace.

const cyl = (parent, rt, rb, h, mat, x, y, z, seg = 10) => part(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);

export function createEarthGodShrineModel(factory) {
  const shrine = new THREE.Group();
  shrine.name = 'earthGodShrine';
  const stone = paint(0x9c9a92, 0.9), wall = paint(0xa8322a, 0.75), trim = paint(0xd4a017, 0.4, 0.5), dark = paint(0x2a1512, 0.9);
  const tile = paint(0xc9652b, 0.6), tileDark = paint(0xa94f20, 0.65), white = paint(0xf1ece0, 0.7), red = paint(0xc8191f, 0.55);
  const W = 2.1, D = 1.35, base = 0.34, wallH = 1.35, eave = base + wallH;

  // Platform and a step.
  box(shrine, W + 0.5, base, D + 0.5, stone, 0, base / 2, 0);
  box(shrine, 1.0, base * 0.5, 0.28, stone, 0.25, base * 0.25, D / 2 + 0.39);
  // Walls: back, sides, front piers and lintel round the open niche.
  box(shrine, W, wallH, 0.12, wall, 0, base + wallH / 2, -D / 2 + 0.06);
  for (const s of [-1, 1]) {
    box(shrine, 0.12, wallH, D, wall, s * (W / 2 - 0.06), base + wallH / 2, 0);
    box(shrine, 0.42, wallH, 0.12, wall, s * (W / 2 - 0.21), base + wallH / 2, D / 2 - 0.06);
    box(shrine, 0.2, wallH - 0.3, 0.02, red, s * (W / 2 - 0.22), base + wallH / 2 - 0.1, D / 2 + 0.01);   // couplet board
    for (let k = 0; k < 5; k++) box(shrine, 0.09, 0.09, 0.022, trim, s * (W / 2 - 0.22), base + 0.22 + k * 0.2, D / 2 + 0.012);
    box(shrine, 0.46, 0.14, 0.16, stone, s * (W / 2 - 0.21), base + 0.07, D / 2 - 0.06);                 // pier foot
    // Round window with a green glazed grille on each side wall.
    const win = cyl(shrine, 0.2, 0.2, 0.13, paint(0x2f7d5b, 0.4, 0.2), s * (W / 2 - 0.06), base + 0.85, 0, 12);
    win.rotation.z = Math.PI / 2;
  }
  box(shrine, W, 0.3, 0.12, wall, 0, eave - 0.15, D / 2 - 0.06);
  box(shrine, W - 0.84, wallH - 0.3, 0.04, dark, 0, base + (wallH - 0.3) / 2, -D / 2 + 0.14);            // niche shadow
  box(shrine, W - 0.24, 0.04, D - 0.24, paint(0x6e2a24, 0.8), 0, base + 0.02, 0);                        // floor tiles
  // The altar and the god: seated figure in a gold robe with a white beard and an official's cap.
  box(shrine, 1.0, 0.5, 0.42, paint(0x7a1d18, 0.6), 0, base + 0.25, -D / 2 + 0.36);
  box(shrine, 1.04, 0.04, 0.46, trim, 0, base + 0.52, -D / 2 + 0.36);
  const gz = -D / 2 + 0.34, gy = base + 0.54;
  cyl(shrine, 0.13, 0.19, 0.3, paint(0xe0a81c, 0.45, 0.3), 0, gy + 0.15, gz, 10);
  part(shrine, new THREE.SphereGeometry(0.09, 10, 8), paint(0xe8b796, 0.7), 0, gy + 0.39, gz);
  box(shrine, 0.1, 0.11, 0.03, white, 0, gy + 0.32, gz + 0.085);                                          // beard
  box(shrine, 0.2, 0.07, 0.16, paint(0x1f1a17, 0.6), 0, gy + 0.49, gz);
  for (const s of [-1, 1]) box(shrine, 0.1, 0.03, 0.04, paint(0x1f1a17, 0.6), s * 0.15, gy + 0.49, gz - 0.03);
  box(shrine, 0.05, 0.05, 0.05, trim, 0.13, gy + 0.2, gz + 0.14);                                          // gold ingot in hand
  // Offering table at the front of the niche: fruit, cups, a pair of red candles.
  box(shrine, 0.9, 0.04, 0.3, paint(0x7a1d18, 0.6), 0, base + 0.42, D / 2 - 0.32);
  for (const s of [-1, 1]) {
    box(shrine, 0.04, 0.4, 0.26, paint(0x7a1d18, 0.6), s * 0.4, base + 0.2, D / 2 - 0.32);
    cyl(shrine, 0.022, 0.022, 0.16, red, s * 0.36, base + 0.52, D / 2 - 0.32, 6);
  }
  cyl(shrine, 0.1, 0.07, 0.025, white, -0.14, base + 0.455, D / 2 - 0.32, 10);
  for (const [ox, oz] of [[-0.17, 0], [-0.11, 0.02], [-0.14, -0.04]]) part(shrine, new THREE.SphereGeometry(0.04, 7, 5), paint(0xf08a1c, 0.6), ox, base + 0.5, D / 2 - 0.32 + oz);
  for (let c = 0; c < 3; c++) cyl(shrine, 0.022, 0.016, 0.03, white, 0.08 + c * 0.07, base + 0.455, D / 2 - 0.3, 6);

  // Roof: two tiled slopes with ribs, a ridge that sweeps up into swallowtails, eave boards.
  const over = 0.32, rise = 0.5, half = D / 2 + over, slope = Math.hypot(half, rise), tilt = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const panel = box(shrine, W + 0.7, 0.05, slope, tile, 0, eave + rise / 2 + 0.03, s * half / 2);
    panel.rotation.x = s * tilt;
    for (let r = 0; r < 12; r++) {
      const rib = box(shrine, 0.06, 0.05, slope, tileDark, -W / 2 - 0.3 + r * (W + 0.6) / 11, eave + rise / 2 + 0.07, s * half / 2);
      rib.rotation.x = s * tilt;
    }
    box(shrine, W + 0.72, 0.07, 0.05, trim, 0, eave + 0.01, s * (half - 0.01));                           // eave board
  }
  box(shrine, W + 0.2, 0.14, 0.12, white, 0, eave + rise + 0.08, 0);
  box(shrine, W - 0.3, 0.06, 0.13, paint(0x2f7d5b, 0.4, 0.2), 0, eave + rise + 0.08, 0);                  // glazed band on the ridge
  for (const s of [-1, 1]) {
    let x = s * (W / 2 + 0.1), y = eave + rise + 0.08, a = 0;
    for (let k = 0; k < 4; k++) {
      a += 0.3;
      const len = 0.24 - k * 0.03, seg = box(shrine, len, 0.12 - k * 0.025, 0.11 - k * 0.02, white, x + s * Math.cos(a) * len / 2, y + Math.sin(a) * len / 2, 0);
      seg.rotation.z = s * a;
      x += s * Math.cos(a) * len; y += Math.sin(a) * len;
    }
  }
  part(shrine, new THREE.SphereGeometry(0.09, 8, 6), red, 0, eave + rise + 0.22, 0);                     // ridge pearl
  // Gable ends closed with white plaster.
  for (const s of [-1, 1]) {
    const gable = part(shrine, new THREE.CylinderGeometry(0.01, D / 2 + 0.02, rise, 3, 1), white, s * (W / 2 - 0.05), eave + rise / 2, 0);
    gable.scale.x = 0.08;
    gable.rotation.y = Math.PI / 2;
  }
  // Lanterns under the front eave.
  for (const s of [-1, 1]) {
    rod(shrine, [s * 0.62, eave, half - 0.08], [s * 0.62, eave - 0.14, half - 0.08], 0.006, dark);
    const lantern = part(shrine, new THREE.SphereGeometry(0.13, 10, 7), red, s * 0.62, eave - 0.28, half - 0.08);
    lantern.scale.y = 0.85;
    for (const dy of [0.11, -0.11]) cyl(shrine, 0.05, 0.05, 0.03, trim, s * 0.62, eave - 0.28 + dy, half - 0.08, 8);
  }

  // Bronze incense urn on three legs, with ash and incense sticks.
  const urn = new THREE.Group();
  urn.name = 'shrineIncenseUrn';
  urn.position.set(-0.95, 0, D / 2 + 0.5);                 // beside the step, clear of the kerb
  shrine.add(urn);
  const bronze = paint(0x8a6a2c, 0.45, 0.6);
  for (let l = 0; l < 3; l++) cyl(urn, 0.03, 0.04, 0.3, bronze, Math.cos(l * 2.09) * 0.17, 0.15, Math.sin(l * 2.09) * 0.17, 6);
  cyl(urn, 0.27, 0.19, 0.3, bronze, 0, 0.44, 0, 14);
  cyl(urn, 0.3, 0.3, 0.04, bronze, 0, 0.6, 0, 14);
  cyl(urn, 0.24, 0.24, 0.02, paint(0xb9b2a4, 0.95), 0, 0.615, 0, 12);
  for (const s of [-1, 1]) box(urn, 0.05, 0.16, 0.05, bronze, s * 0.31, 0.62, 0);
  for (const [jx, jz] of [[-0.06, 0], [0, 0.04], [0.06, -0.02], [0.02, -0.07], [-0.03, 0.07]]) rod(urn, [jx, 0.62, jz], [jx * 1.6, 0.92, jz * 1.6], 0.006, paint(0x8a2a1c, 0.8));
  bakePlain(urn);

  // Paper-money furnace: hexagonal brick tower, fire door, tiered roof with a gourd finial.
  const furnace = new THREE.Group();
  furnace.name = 'goldFurnace';
  furnace.position.set(1.72, 0, 0.3);
  shrine.add(furnace);
  const brick = paint(0x9b3a2c, 0.8), soot = paint(0x1c1412, 0.95);
  cyl(furnace, 0.44, 0.46, 0.14, stone, 0, 0.07, 0, 6);
  cyl(furnace, 0.36, 0.38, 0.95, brick, 0, 0.61, 0, 6);
  for (const y of [0.4, 0.66, 0.92]) cyl(furnace, 0.385, 0.385, 0.02, paint(0x7c2d22, 0.85), 0, y, 0, 6);  // brick courses
  box(furnace, 0.3, 0.3, 0.05, soot, 0, 0.5, 0.315);
  box(furnace, 0.36, 0.04, 0.07, trim, 0, 0.67, 0.32);
  box(furnace, 0.18, 0.1, 0.05, soot, 0, 0.9, 0.315);                                                      // upper vent
  cyl(furnace, 0.26, 0.5, 0.2, tile, 0, 1.18, 0, 6);
  cyl(furnace, 0.3, 0.3, 0.16, brick, 0, 1.36, 0, 6);
  cyl(furnace, 0.1, 0.4, 0.22, tile, 0, 1.55, 0, 6);
  part(furnace, new THREE.SphereGeometry(0.07, 8, 6), trim, 0, 1.7, 0);
  part(furnace, new THREE.SphereGeometry(0.045, 8, 6), trim, 0, 1.8, 0);
  bakePlain(furnace);
  const ember = part(furnace, new THREE.BoxGeometry(0.22, 0.12, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 2.4, roughness: 0.6 }), 0, 0.43, 0.345);
  ember.castShadow = false;

  bakePlain(shrine, [urn, furnace]);

  // Lit parts and the name board.
  const glow = new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffa040, emissiveIntensity: 1.8, roughness: 0.5 });
  const lamp = part(shrine, new THREE.BoxGeometry(0.5, 0.03, 0.2), glow, 0, eave - 0.32, D / 2 - 0.3);     // niche light
  lamp.castShadow = false;
  if (factory?.createTextTexture) {
    const slot = '_earthGodPlaque';
    const face = factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({
      map: factory.createTextTexture('福德正神', '#7a1512', '#ffd54f', 44, '保佑平安・一路發財'), roughness: 0.5
    }));
    const plaque = part(shrine, new THREE.PlaneGeometry(1.1, 0.26), face, 0, eave - 0.15, D / 2 + 0.005);
    plaque.castShadow = false;
  }
  shrine.userData = { type: 'earthGodShrine', shrineIncenseUrn: urn, goldFurnace: furnace };
  return shrine;
}
