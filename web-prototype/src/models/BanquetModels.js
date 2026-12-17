import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';
import { performer } from './FestivalModels.js';

// 辦桌: a street banquet under a red-white-blue tarp on a steel frame. Two round tables with pink
// covers, a glass turntable and dishes, red plastic stools, the caterer at his stacked steamers,
// crates of beer and a spare stack of stools. Tables and stools stay separate objects because a
// crash scatters them (userData.scatterProps).

const cyl = (parent, rt, rb, h, mat, x, y, z, seg = 12) => part(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);

function stoolTemplate() {
  const g = new THREE.Group();
  const red = paint(0xd81f26, 0.45);
  cyl(g, 0.15, 0.14, 0.04, red, 0, 0.43, 0, 10);
  for (let l = 0; l < 4; l++) {
    const a = l * Math.PI / 2 + Math.PI / 4;
    rod(g, [Math.cos(a) * 0.1, 0.42, Math.sin(a) * 0.1], [Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15], 0.016, red);
  }
  cyl(g, 0.135, 0.135, 0.015, red, 0, 0.2, 0, 8);          // brace ring
  bakePlain(g);
  return g;
}

function table(cx, cz, lobster) {
  const g = new THREE.Group();
  g.name = 'banquetTable';
  g.position.set(cx, 0, cz);
  const pink = paint(0xf48fb1, 0.7), red = paint(0xc8191f, 0.5), steel = paint(0x9aa0a4, 0.35, 0.7);
  const glass = paint(0xcfe4e6, 0.15, 0.3), white = paint(0xf4f1ea, 0.4), bamboo = paint(0xa98258, 0.8);
  cyl(g, 0.82, 0.82, 0.035, red, 0, 0.74, 0, 20);
  cyl(g, 0.84, 0.86, 0.012, pink, 0, 0.765, 0, 20);                         // plastic cover
  part(g, new THREE.CylinderGeometry(0.86, 0.9, 0.16, 20, 1, true), pink, 0, 0.685, 0);   // its overhang
  for (const [ax, az] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) rod(g, [ax * 0.5, 0.73, az * 0.5], [ax, 0, az], 0.016, steel);
  cyl(g, 0.4, 0.4, 0.012, glass, 0, 0.8, 0, 18);                            // turntable
  // Dishes on the turntable.
  cyl(g, 0.17, 0.1, 0.025, white, 0, 0.82, 0.14, 12);                       // cold platter
  if (lobster) {
    box(g, 0.08, 0.05, 0.22, paint(0xe2421b, 0.5), 0, 0.855, 0.14);
    for (const s of [-1, 1]) box(g, 0.1, 0.025, 0.03, paint(0xe2421b, 0.5), s * 0.07, 0.85, 0.24);
  } else {
    for (let i = 0; i < 5; i++) box(g, 0.05, 0.03, 0.05, paint([0xf0c987, 0x8fb86a, 0xe2421b, 0xf3efe0, 0x6b3f2a][i], 0.6), Math.cos(i * 1.26) * 0.09, 0.845, 0.14 + Math.sin(i * 1.26) * 0.09);
  }
  cyl(g, 0.13, 0.13, 0.07, bamboo, 0.2, 0.84, -0.12, 12);                   // sticky-rice steamer
  cyl(g, 0.11, 0.11, 0.012, paint(0xd4542a, 0.6), 0.2, 0.878, -0.12, 10);
  cyl(g, 0.12, 0.09, 0.1, paint(0x2f3a40, 0.3, 0.2), -0.2, 0.855, -0.1, 12); // soup tureen
  // Place settings round the edge, and bottles in the middle of the cover.
  for (let b = 0; b < 8; b++) {
    const a = b * Math.PI / 4 + 0.2;
    cyl(g, 0.055, 0.035, 0.04, paint(b % 2 ? 0xf4f1ea : 0xd81f26, 0.5), Math.cos(a) * 0.62, 0.79, Math.sin(a) * 0.62, 8);
    box(g, 0.012, 0.008, 0.2, bamboo, Math.cos(a + 0.16) * 0.62, 0.776, Math.sin(a + 0.16) * 0.62).rotation.y = -a;
  }
  for (const [bx, bz, col] of [[0.5, 0.18, 0x6a4a1e], [0.52, 0.02, 0x6a4a1e], [-0.5, 0.2, 0x2e7d32], [-0.48, -0.3, 0xe8641b]]) {
    cyl(g, 0.032, 0.032, 0.16, paint(col, 0.25, 0.2), bx, 0.85, bz, 8);
    cyl(g, 0.012, 0.03, 0.07, paint(col, 0.25, 0.2), bx, 0.965, bz, 8);
  }
  bakePlain(g);
  return g;
}

export function createRoadsideBanquetModel(factory) {
  const banquet = new THREE.Group();
  banquet.name = 'roadsideBanquet';
  const W = 4.6, L = 6.2, eave = 2.5, ridge = 3.25;
  const steel = paint(0x9aa0a4, 0.35, 0.7), dark = paint(0x2b2e31, 0.7);

  // Frame: six legs with weights, eave beams, trusses and a ridge tube.
  for (const x of [-W / 2, W / 2]) {
    for (const z of [-L / 2, 0, L / 2]) {
      rod(banquet, [x, 0, z], [x, eave, z], 0.03, steel);
      box(banquet, 0.3, 0.14, 0.3, paint(0x8a8d86, 0.9), x, 0.07, z);
    }
    rod(banquet, [x, eave, -L / 2], [x, eave, L / 2], 0.025, steel);
  }
  for (const z of [-L / 2, 0, L / 2]) {
    rod(banquet, [-W / 2, eave, z], [W / 2, eave, z], 0.022, steel);
    rod(banquet, [-W / 2, eave, z], [0, ridge, z], 0.022, steel);
    rod(banquet, [W / 2, eave, z], [0, ridge, z], 0.022, steel);
  }
  rod(banquet, [0, ridge, -L / 2], [0, ridge, L / 2], 0.025, steel);

  // Tarp: red, white and blue strips running over the ridge, with a scalloped valance.
  const stripes = [0xd9363e, 0xf4f1ea, 0x2f6fb5, 0xf4f1ea];
  const n = 12, sw = (L + 0.3) / n, slope = Math.hypot(W / 2 + 0.15, ridge - eave + 0.045), tilt = Math.atan2(ridge - eave, W / 2);
  for (let i = 0; i < n; i++) {
    const mat = paint(stripes[i % 4], 0.75), z = -L / 2 - 0.15 + sw * (i + 0.5);
    for (const s of [-1, 1]) {
      const panel = box(banquet, slope, 0.02, sw + 0.004, mat, s * (W / 4 + 0.07), (eave + ridge) / 2 + 0.03, z);
      panel.rotation.z = -s * tilt;
      box(banquet, 0.015, 0.26, sw + 0.004, mat, s * (W / 2 + 0.15), eave - 0.11, z);
    }
  }
  for (const z of [-L / 2 - 0.15, L / 2 + 0.15]) {
    for (let i = 0; i < 8; i++) box(banquet, (W + 0.3) / 8 + 0.004, 0.26, 0.015, paint(stripes[i % 4], 0.75), -W / 2 - 0.15 + (W + 0.3) / 8 * (i + 0.5), eave - 0.11, z);
  }
  // Bare bulbs on a cord under the ridge, and red lanterns at the gable ends.
  box(banquet, 0.012, 0.012, L, dark, 0, ridge - 0.2, 0);
  for (const z of [-L / 2 - 0.05, L / 2 + 0.05]) {
    for (const x of [-1.2, 1.2]) {
      rod(banquet, [x, eave + 0.2, z], [x, eave - 0.25, z], 0.006, dark);
      const lantern = part(banquet, new THREE.SphereGeometry(0.2, 10, 7), paint(0xd3202a, 0.5), x, eave - 0.45, z);
      lantern.scale.y = 0.82;
      for (const dy of [0.16, -0.16]) cyl(banquet, 0.08, 0.08, 0.035, paint(0xd4a017, 0.4, 0.4), x, eave - 0.45 + dy, z, 8);
    }
  }

  // The caterer's corner: gas ring and stacked steamers, gas bottle, prep table, the cook himself.
  const kx = W / 2 - 0.7;
  cyl(banquet, 0.36, 0.4, 0.34, dark, kx, 0.17, 0, 12);
  for (let t = 0; t < 4; t++) {
    cyl(banquet, 0.37, 0.37, 0.24, paint(0xd9dcdc, 0.25, 0.8), kx, 0.48 + t * 0.26, 0, 16);
    cyl(banquet, 0.385, 0.385, 0.025, paint(0x9aa0a4, 0.35, 0.7), kx, 0.6 + t * 0.26, 0, 16);
  }
  part(banquet, new THREE.ConeGeometry(0.39, 0.2, 16), paint(0xd9dcdc, 0.25, 0.8), kx, 1.5, 0);
  cyl(banquet, 0.16, 0.16, 0.62, paint(0x8d9499, 0.5, 0.4), kx + 0.1, 0.31, 0.75, 10);     // gas bottle
  cyl(banquet, 0.06, 0.1, 0.1, paint(0x8d9499, 0.5, 0.4), kx + 0.1, 0.67, 0.75, 8);
  rod(banquet, [kx + 0.1, 0.7, 0.75], [kx, 0.2, 0.36], 0.012, paint(0xe8641b, 0.6));
  box(banquet, 0.6, 0.04, 1.1, steel, kx, 0.8, -1.25);                                      // prep table
  for (const [dx, dz] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) rod(banquet, [kx + dx, 0, -1.25 + dz], [kx + dx, 0.8, -1.25 + dz], 0.015, steel);
  cyl(banquet, 0.22, 0.16, 0.12, paint(0xd9dcdc, 0.25, 0.8), kx, 0.88, -1.0, 12);          // mixing bowl
  box(banquet, 0.34, 0.03, 0.24, paint(0xc8a36a, 0.8), kx, 0.835, -1.5);                    // chopping board
  box(banquet, 0.04, 0.012, 0.2, paint(0xd9dcdc, 0.25, 0.8), kx + 0.05, 0.855, -1.5);
  const cook = performer(banquet, { x: kx - 0.55, z: -0.75, ry: Math.PI / 2, top: 0xf4f1ea, pants: 0x2b2e31, hands: [[-0.2, 1.02, 0.3], [0.22, 1.0, 0.28]] });
  box(cook, 0.3, 0.5, 0.02, paint(0xb3202a, 0.7), 0, 0.98, 0.15);                           // apron
  cyl(cook, 0.11, 0.1, 0.14, paint(0xf4f1ea, 0.6), 0, 1.78, 0, 10);                         // cook's cap
  // Along the far side: beer crates, a stack of spare stools, a bin bag.
  for (const [cz, h] of [[2.0, 3], [2.45, 2]]) {
    for (let i = 0; i < h; i++) box(banquet, 0.4, 0.26, 0.32, paint(i % 2 ? 0xe2b21b : 0x2e7d32, 0.6), kx + 0.1, 0.13 + i * 0.27, cz);
  }
  for (let i = 0; i < 6; i++) cyl(banquet, 0.15, 0.17, 0.06, paint(0xd81f26, 0.45), kx + 0.1, 0.4 + i * 0.075, -2.55, 10);
  for (let l = 0; l < 4; l++) rod(banquet, [kx + 0.1 + Math.cos(l * 1.57 + 0.78) * 0.1, 0.4, -2.55 + Math.sin(l * 1.57 + 0.78) * 0.1], [kx + 0.1 + Math.cos(l * 1.57 + 0.78) * 0.16, 0, -2.55 + Math.sin(l * 1.57 + 0.78) * 0.16], 0.016, paint(0xd81f26, 0.45));
  bakePlain(banquet);

  // Lit bulbs under the ridge: one merged glowing mesh.
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd98a, emissiveIntensity: 2.2, roughness: 0.4 });
  const bulbs = new THREE.Group();
  for (let i = 0; i < 5; i++) part(bulbs, new THREE.SphereGeometry(0.06, 8, 6), bulbMat, 0, ridge - 0.3, -L / 2 + 0.6 + i * (L - 1.2) / 4).castShadow = false;
  banquet.add(bulbs);
  if (factory?.createTextTexture) {
    const slot = '_banquetBanner';
    const face = factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({
      map: factory.createTextTexture('阿發師辦桌', '#b3202a', '#ffe082', 40, '廟口流水席 歡迎入座'), roughness: 0.7, side: THREE.DoubleSide
    }));
    for (const z of [-L / 2 - 0.17, L / 2 + 0.17]) {
      const banner = part(banquet, new THREE.PlaneGeometry(2.6, 0.5), face, 0, eave + 0.32, z);
      banner.rotation.y = z > 0 ? 0 : Math.PI;
      banner.castShadow = false;
    }
  }

  // Tables and stools: each its own object so a crash can send it flying.
  const dynamicProps = [];
  const stool = stoolTemplate();
  [[-0.55, -1.6, true], [-0.55, 1.6, false]].forEach(([cx, cz, lobster]) => {
    const t = table(cx, cz, lobster);
    banquet.add(t);
    dynamicProps.push({ obj: t, initPos: new THREE.Vector3(cx, 0, cz), rot: 0, isTable: true });
    for (let s = 0; s < 5; s++) {
      const a = s * Math.PI * 2 / 5 + (lobster ? 0.3 : 0.9);
      const g = new THREE.Group();
      g.name = 'banquetStool';
      g.position.set(cx + Math.cos(a) * 1.12, 0, cz + Math.sin(a) * 1.12);
      stool.children.forEach(m => g.add(m.clone()));
      banquet.add(g);
      dynamicProps.push({ obj: g, initPos: g.position.clone(), rot: 0 });
    }
  });

  banquet.userData = {
    dynamicProps,
    isFlipped: false,
    dodgeAwarded: false,
    scatterProps: () => {
      dynamicProps.forEach((p) => {
        const a = Math.random() * Math.PI * 2, force = 1.2 + Math.random() * 2.5;
        p.obj.position.x += Math.cos(a) * force;
        p.obj.position.z += Math.sin(a) * force;
        p.obj.position.y = Math.random() * 0.2;
        p.obj.rotation.x = (Math.random() - 0.5) * 1.8;
        p.obj.rotation.z = (Math.random() - 0.5) * 1.8;
        p.obj.rotation.y += Math.random() * 2.0;
      });
    }
  };
  return banquet;
}
