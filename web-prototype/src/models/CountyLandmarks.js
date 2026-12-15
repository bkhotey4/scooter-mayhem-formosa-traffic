// CountyLandmarks.js - one tall, original landmark per county, standing on the
// same plot. Its silhouette (and its lights, which shine through the haze) tells
// the rider where they are without looking at the HUD. Each tower is one
// vertex-coloured mesh plus one glowing mesh: two draw calls.
import * as THREE from 'three';
import { ColorParts } from './ColorMerge.js';

export const LANDMARK_PLOT = { x: 167.5, z: 382.5, half: 13 };
// Where the rider stops to take the lift up (on the road side of the plaza).
export const LIFT_ZONE = { x: LANDMARK_PLOT.x - 18.5, z: LANDMARK_PLOT.z, r: 3.2 };

export const COUNTY_TOWERS = {
  TAIPEI: { deckY: 133.6, name: '旋天塔', line: '一層一層轉上去的六角塔，頂上有一圈光環' },
  HSINCHU: { deckY: 120.5, name: '風城大風車', line: '九降風一來，三片葉子轉個不停' },
  TAICHUNG: { deckY: 63, name: '太陽環', line: '兩隻腳撐起一個大圓環，像剛出爐的太陽餅' },
  TAINAN: { deckY: 96, name: '紅磚望樓', line: '紅磚砌到頂，最上面蓋了一座燕尾屋頂' },
  KAOHSIUNG: { deckY: 120, name: '港都貨櫃塔', line: '彩色貨櫃一格一格疊上天，還伸出一支吊臂' },
  KEELUNG: { deckY: 104.5, name: '雨港燈塔', line: '紅白相間，下雨的晚上最亮' },
  YILAN: { deckY: 84.6, name: '三星蔥塔', line: '蔥白蔥綠，全宜蘭最高的一根蔥' },
  HUALIEN: { deckY: 49.6, name: '洄瀾石門', line: '兩片大理石巨岩夾著一顆藍色的海' }
};

const TAU = Math.PI * 2;

// ---- Shared architectural detail (all vertex-coloured, no extra draw calls) ----

// Paved plaza with steps, planters, bollard lights and an entrance facing -X (the road side).
function plaza(body, glow, r = 12.5, paving = 0x9b968c) {
  body.cyl(r, r + 0.6, 0.5, paving, 0, 0.25, 0, 8, 0, Math.PI / 8, 0);
  body.cyl(r - 1.2, r - 1.2, 0.2, 0xb5afa3, 0, 0.6, 0, 8, 0, Math.PI / 8, 0);
  // Lift tiles: stop here to ride up to the viewing deck.
  const lx = LIFT_ZONE.x - LANDMARK_PLOT.x;
  body.cyl(LIFT_ZONE.r, LIFT_ZONE.r, 0.06, 0x7b766d, lx, 0.03, 0, 28);
  body.add(new THREE.TorusGeometry(LIFT_ZONE.r - 0.4, 0.14, 4, 36), 0x39c6ff, lx, 0.15, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 8; i++) glow.cyl(0.07, 0.07, 0.05, 0x9be7ff, lx + Math.sin(i * TAU / 8) * (LIFT_ZONE.r - 0.4), 0.2, Math.cos(i * TAU / 8) * (LIFT_ZONE.r - 0.4), 6);
  body.box(-lx - r - LIFT_ZONE.r + 0.6, 0.05, 1.4, 0xb5afa3, (lx + LIFT_ZONE.r - r) / 2, 0.04, 0);   // path to the plaza
  for (let k = 0; k < 8; k++) {
    const a = k * TAU / 8 + Math.PI / 8, x = Math.sin(a) * (r - 1.6), z = Math.cos(a) * (r - 1.6);
    if (k % 2) {
      body.box(1.6, 0.7, 1.6, 0x7d776c, x, 1.0, z, 0, a, 0);           // planter
      body.add(new THREE.SphereGeometry(0.95, 7, 5), 0x3f7d46, x, 1.9, z);
    } else {
      body.cyl(0.09, 0.11, 3.4, 0x3a4046, x, 2.3, z, 6);                // lamp post
      glow.add(new THREE.SphereGeometry(0.22, 6, 4), 0xffe2a8, x, 4.1, z);
    }
  }
}

// Glass entrance with a canopy on the -X face at distance d from the centre.
function entrance(body, glow, d, w = 5, h = 4) {
  body.box(0.3, h, w, 0x1d2a33, -d, 0.7 + h / 2, 0);
  body.box(0.34, h, 0.14, 0xc9d3d8, -d - 0.02, 0.7 + h / 2, 0);
  for (const z of [-w / 2, w / 2]) body.box(0.4, h + 0.3, 0.3, 0xc9d3d8, -d, 0.85 + h / 2, z);
  body.box(3.2, 0.25, w + 1.6, 0x4b565e, -d - 1.4, 0.9 + h, 0);
  glow.box(0.1, 0.5, w - 1, 0xfff0c4, -d - 0.2, 0.2 + h, 0);
}

// Red aviation lights up a mast.
function aviation(glow, x, y0, y1, z = 0, n = 3) {
  for (let i = 0; i < n; i++) glow.add(new THREE.SphereGeometry(0.45, 6, 4), 0xff3b30, x, y0 + (y1 - y0) * i / Math.max(1, n - 1), z);
}

// Railing ring (posts + two rails) of radius r at height y.
function railing(body, r, y, sides = 16, color = 0xd0d6da) {
  body.add(new THREE.TorusGeometry(r, 0.07, 4, sides), color, 0, y + 1.1, 0, Math.PI / 2, 0, 0);
  body.add(new THREE.TorusGeometry(r, 0.05, 4, sides), color, 0, y + 0.55, 0, Math.PI / 2, 0, 0);
  for (let k = 0; k < sides; k++) body.box(0.08, 1.1, 0.08, color, Math.sin(k * TAU / sides) * r, y + 0.55, Math.cos(k * TAU / sides) * r);
}

// Each builder fills `body` (lit by the scene, fogged) and `glow` (emissive, ignores fog).
const BUILD = {
  // Twisting hexagonal glass tower with an observation deck and a halo.
  TAIPEI(body, glow) {
    plaza(body, glow, 13);
    body.cyl(11, 12, 6, 0x6f7c85, 0, 3.7, 0, 6);
    entrance(body, glow, 10.6);
    const floors = 14;
    for (let i = 0; i < floors; i++) {
      const r = 10 - i * 0.42, y = 11 + i * 8.6, rot = i * 0.19;
      body.cyl(r, r, 8.4, i % 2 ? 0x3f6f86 : 0x4f89a3, 0, y, 0, 6, 0, rot, 0);
      // Floor slabs and glass bands: three dark window strips per tier.
      for (const dy of [-2.6, 0, 2.6]) body.cyl(r + 0.06, r + 0.06, 1.2, 0x1e3a4a, 0, y + dy, 0, 6, 0, rot, 0);
      // Corner fins.
      for (let k = 0; k < 6; k++) {
        const a = rot + k * TAU / 6 + TAU / 12;
        body.box(0.5, 8.4, 0.5, 0xc9d3d8, Math.sin(a) * (r + 0.1), y, Math.cos(a) * (r + 0.1), 0, a, 0);
      }
      glow.cyl(r + 0.15, r + 0.15, 0.3, 0x9be7ff, 0, y + 4.3, 0, 6, 0, rot, 0);
    }
    // Observation deck.
    body.cyl(6.2, 4.4, 1.2, 0x4b565e, 0, 128.6, 0, 12);
    body.cyl(5.2, 5.2, 3.2, 0x1e3a4a, 0, 130.8, 0, 12);
    glow.cyl(5.25, 5.25, 0.5, 0xfff0c4, 0, 130.4, 0, 12);
    body.cyl(6.0, 6.0, 0.4, 0xc9d3d8, 0, 132.6, 0, 12);
    railing(body, 5.8, 132.8, 12);
    body.cyl(0.4, 1.6, 24, 0xc9d3d8, 0, 145, 0, 6);
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3;
      body.box(8.6, 0.3, 0.3, 0xc9d3d8, Math.sin(a) * 4.3, 143, Math.cos(a) * 4.3, 0, a - Math.PI / 2, 0);
    }
    glow.add(new THREE.TorusGeometry(9, 0.7, 8, 32), 0x7df9ff, 0, 143, 0, Math.PI / 2, 0, 0);
    aviation(glow, 0, 149, 157, 0, 2);
  },
  // Wind turbine with a service door, ladder cage and striped blades.
  HSINCHU(body, glow, spin) {
    plaza(body, glow, 11, 0x8f968f);
    body.cyl(6, 7, 1.6, 0x7b848a, 0, 1.5, 0, 16);
    body.cyl(2.2, 5, 112, 0xeef2f3, 0, 58.3, 0, 18);
    for (let i = 0; i < 5; i++) body.cyl(5.03 - i * 0.56 - 0.25, 5.05 - i * 0.56 - 0.25, 0.25, 0xcfd6d9, 0, 12 + i * 22, 0, 18); // flange joints
    body.box(0.3, 2.6, 1.4, 0x55606b, -5.0, 3.6, 0);                 // service door
    body.box(2.6, 2.4, 3.4, 0x6c7a72, -8, 1.9, 5);                   // transformer
    for (let i = 0; i < 4; i++) body.box(2.7, 0.08, 3.5, 0x4d5952, -8, 1.2 + i * 0.5, 5);
    for (let i = 0; i < 30; i++) body.box(0.5, 0.06, 0.06, 0x9aa3a8, 0, 6 + i * 1.2, -4.95 + (6 + i * 1.2 - 2.3) * 0.0125 + 0.12); // ladder rungs
    body.box(6, 5, 14, 0xdfe5e7, 0, 116.6, 1);                       // nacelle
    body.box(6.1, 1.2, 14.1, 0x9fd13a, 0, 115, 1);
    body.box(2.4, 1.2, 3, 0xbfc7ca, 0, 119.7, -3);                   // cooler
    body.box(0.1, 2.5, 0.1, 0x9aa3a8, 1.5, 120.4, -5);               // anemometer mast
    body.cyl(2.4, 2.4, 3, 0xdfe5e7, 0, 116.6, 8.5, 14, Math.PI / 2, 0, 0);
    body.add(new THREE.SphereGeometry(2.4, 12, 8, 0, TAU, 0, Math.PI / 2), 0xdfe5e7, 0, 116.6, 10, Math.PI / 2, 0, 0);
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3;
      spin.cyl(0.9, 1.5, 6, 0xf7f9fa, Math.sin(a) * 4, Math.cos(a) * 4, 0, 8, 0, 0, -a);            // blade root
      spin.box(3.4, 20, 0.9, 0xf7f9fa, Math.sin(a) * 16, Math.cos(a) * 16, 0, 0, 0.12, -a);
      spin.box(2.4, 14, 0.6, 0xf7f9fa, Math.sin(a) * 32, Math.cos(a) * 32, 0, 0, 0.06, -a);
      spin.box(1.4, 8, 0.4, 0xf7f9fa, Math.sin(a) * 42, Math.cos(a) * 42, 0, 0, 0, -a);
      spin.box(1.5, 3, 0.45, 0xd9483b, Math.sin(a) * 40, Math.cos(a) * 40, 0, 0, 0, -a);            // red tip band
      spin.glowParts.box(0.9, 1.6, 0.6, 0xb6ff3c, Math.sin(a) * 45.6, Math.cos(a) * 45.6, 0, 0, 0, -a);
    }
    spin.pivot = [0, 116.6, 11.2];
    for (const y of [30, 60, 90]) glow.cyl(3.72 - (y - 2.3) * 0.0125 * 2 + 1.4, 3.75 - (y - 2.3) * 0.0125 * 2 + 1.4, 0.5, 0xb6ff3c, 0, y, 0, 18);
    aviation(glow, 0, 120.2, 120.2, 5, 1);
  },
  // A great ring on two raked legs, with a viewing cabin and stay cables.
  TAICHUNG(body, glow) {
    plaza(body, glow, 13, 0xa69a86);
    for (const s of [-1, 1]) {
      body.box(7, 3, 9, 0x8b7b66, s * 19.5, 1.5, 0);                 // footing
      body.box(5, 72, 6, 0xe9c46a, s * 12.4, 37.5, 0, 0, 0, s * 0.2);
      for (let i = 0; i < 6; i++) body.box(5.2, 0.5, 6.2, 0xcfa64e, s * (18.6 - i * 2.33), 8 + i * 11.5, 0, 0, 0, s * 0.2); // leg joints
      for (const z of [-1, 1]) body.box(0.14, 62, 0.14, 0x4b565e, s * 3.4, 36, z * 3.4, z * -0.05, 0, s * -0.1); // stay cables
    }
    body.box(20, 1.2, 4, 0xcfa64e, 0, 40, 0);                         // cross brace
    body.add(new THREE.TorusGeometry(30, 4.2, 10, 48), 0xf4a53a, 0, 98, 0);
    for (let k = 0; k < 24; k++) {                                    // ring segment ribs
      const a = k * TAU / 24;
      body.add(new THREE.TorusGeometry(4.35, 0.22, 4, 12), 0xd1862a, Math.cos(a) * 30, 98 + Math.sin(a) * 30, 0, Math.PI / 2, 0, a);
    }
    glow.add(new THREE.TorusGeometry(30, 0.8, 6, 48), 0xffd76a, 0, 98, 4.3);
    glow.add(new THREE.TorusGeometry(30, 0.8, 6, 48), 0xffd76a, 0, 98, -4.3);
    // Viewing cabin hanging at the bottom of the ring.
    body.box(9, 3.2, 5, 0x1e3a4a, 0, 62.4, 0);
    body.box(9.4, 0.4, 5.4, 0xf4f1ea, 0, 64.2, 0);
    body.box(9.4, 0.4, 5.4, 0xf4f1ea, 0, 60.6, 0);
    glow.box(8.6, 0.5, 5.1, 0xfff0c4, 0, 62.9, 0);
    aviation(glow, 0, 132.6, 132.6, 0, 1);
    for (const s of [-1, 1]) aviation(glow, s * 34.6, 98, 98, 0, 1);
  },
  // Red-brick watchtower: arched windows, stone quoins, balconies and a tiled roof.
  TAINAN(body, glow) {
    plaza(body, glow, 15, 0x9a8f80);
    body.box(24, 8, 24, 0x7a3b2a, 0, 4.6, 0);
    body.box(24.6, 1, 24.6, 0xd8c7ab, 0, 8.9, 0);
    for (let k = 0; k < 4; k++) {                                     // arcade arches on the base
      const a = k * TAU / 4;
      for (const o of [-7, 0, 7]) {
        body.box(3.4, 4.6, 0.4, 0x24150f, Math.sin(a) * 12.05 + Math.cos(a) * o, 3.3, Math.cos(a) * 12.05 - Math.sin(a) * o, 0, a, 0);
        body.cyl(1.7, 1.7, 0.4, 0x24150f, Math.sin(a) * 12.05 + Math.cos(a) * o, 5.6, Math.cos(a) * 12.05 - Math.sin(a) * o, 10, Math.PI / 2, 0, -a);
      }
    }
    body.box(18, 78, 18, 0xa5462f, 0, 48, 0);
    for (let i = 0; i < 6; i++) body.box(18.6, 0.8, 18.6, 0xe7d8c0, 0, 16 + i * 12, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 19; i++) body.box(1.5, 1.8, 1.5, i % 2 ? 0xe7d8c0 : 0xcdbb9f, sx * 8.6, 11 + i * 4, sz * 8.6); // quoins
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4, sx = Math.sin(a), cz = Math.cos(a);
      for (let i = 0; i < 6; i++) for (const o of [-4, 4]) {
        const x = sx * 9.05 + cz * o, z = cz * 9.05 - sx * o, y = 21 + i * 12, lit = (i + k + (o > 0 ? 1 : 0)) % 3 === 0;
        (lit ? glow : body).box(2.4, 4.4, 0.25, lit ? 0xffb347 : 0x24150f, x, y, z, 0, a, 0);
        body.cyl(1.2, 1.2, 0.25, lit ? 0x5a2a1c : 0x24150f, x, y + 2.2, z, 8, Math.PI / 2, 0, -a);
        body.box(3, 0.3, 0.6, 0xe7d8c0, sx * 9.2 + cz * o, y - 2.4, cz * 9.2 - sx * o, 0, a, 0);   // sill
      }
      body.box(10, 0.3, 1.6, 0xd8c7ab, sx * 9.8, 63, cz * 9.8, 0, a, 0);                           // balcony
      body.box(10, 1, 0.15, 0x4a2a20, sx * 10.5, 63.6, cz * 10.5, 0, a, 0);
    }
    body.box(22, 3, 22, 0x8e3a26, 0, 88.5, 0);
    for (let k = 0; k < 4; k++) for (const o of [-9, -4.5, 0, 4.5, 9]) {
      const x = k < 2 ? o : (k === 2 ? -10.2 : 10.2), z = k < 2 ? (k ? 10.2 : -10.2) : o;
      body.box(2.4, 2.6, 2.4, 0x8e3a26, x, 91.3, z);
    }
    body.box(12, 10, 12, 0xd8c7ab, 0, 95, 0);
    for (let k = 0; k < 4; k++) glow.box(5, 5, 0.2, 0xffcf8a, Math.sin(k * TAU / 4) * 6.05, 95, Math.cos(k * TAU / 4) * 6.05, 0, k * TAU / 4, 0);
    body.box(14.5, 0.6, 14.5, 0x7a2a1e, 0, 100.3, 0);
    body.add(new THREE.ConeGeometry(11, 8, 4), 0xc0392b, 0, 104.6, 0, 0, Math.PI / 4, 0);
    for (let k = 0; k < 4; k++) {                                     // swallowtail ridge ends
      const a = k * TAU / 4 + TAU / 8;
      body.box(0.5, 0.5, 4, 0xe7d8c0, Math.sin(a) * 9.6, 101.4, Math.cos(a) * 9.6, -0.5, a, 0);
    }
    body.cyl(0.12, 0.12, 8, 0x4b565e, 0, 112, 0, 6);
    body.box(0.06, 1.8, 2.8, 0xd9483b, 0, 114.8, 1.5);                // flag
    glow.add(new THREE.SphereGeometry(0.8, 8, 6), 0xff7043, 0, 116.2, 0);
  },
  // Harbour tower: shipping containers cantilevered off a lattice core, with a crane jib.
  KAOHSIUNG(body, glow) {
    plaza(body, glow, 13, 0x7f8890);
    body.box(18, 3, 18, 0x55606b, 0, 2.1, 0);
    entrance(body, glow, 9.1, 4, 2.6);
    body.box(5, 118, 5, 0x39434d, 0, 62.6, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.box(0.5, 118, 0.5, 0xf2b134, sx * 2.7, 62.6, sz * 2.7); // corner columns
    for (let i = 0; i < 29; i++) for (let k = 0; k < 4; k++) {                                     // lattice bracing
      const a = k * TAU / 4;
      body.box(5.8, 0.18, 0.18, 0xf2b134, Math.sin(a) * 2.75, 6 + i * 4, Math.cos(a) * 2.75, 0, a, (i % 2 ? 1 : -1) * 0.62);
    }
    const colors = [0xd9483b, 0x2f7fc1, 0xf2b134, 0x2e9e6b, 0xe8743b, 0x8e5bb5];
    for (let i = 0; i < 12; i++) {
      const a = i * (Math.PI / 2), y = 12 + i * 8.6, c = colors[i % colors.length];
      const x = Math.sin(a) * 6.5, z = Math.cos(a) * 6.5;
      body.box(13, 6, 6, c, x, y, z, 0, a + Math.PI / 2, 0);
      const dark = new THREE.Color(c).multiplyScalar(0.72).getHex();
      for (let r = -5; r <= 5; r++) {                                 // corrugation ribs, both long sides
        for (const side of [-1, 1]) body.box(0.22, 5.6, 0.12, dark, x + Math.cos(a) * r * 1.1 + Math.sin(a) * side * 3.02, y, z - Math.sin(a) * r * 1.1 + Math.cos(a) * side * 3.02, 0, a, 0);
      }
      body.box(13.2, 0.3, 6.2, 0x2b3238, x, y + 3.1, z, 0, a + Math.PI / 2, 0);                  // top frame
      body.box(13.2, 0.3, 6.2, 0x2b3238, x, y - 3.1, z, 0, a + Math.PI / 2, 0);
      // Glazed end: a lit room looking out to sea.
      glow.box(5, 4.4, 0.2, i % 3 ? 0xfff3b0 : 0xbfe6ff, Math.sin(a) * 9.56, y, Math.cos(a) * 9.56, 0, a, 0);
      body.box(0.2, 4.6, 0.25, 0x2b3238, Math.sin(a) * 9.6, y, Math.cos(a) * 9.6, 0, a, 0);
    }
    body.box(44, 2.4, 2.4, 0xf2b134, 10, 122, 0);                     // jib
    for (let i = 0; i < 11; i++) body.box(0.2, 3.4, 0.2, 0xb8860b, -10 + i * 4, 123.4, 0, 0, 0, i % 2 ? 0.5 : -0.5);
    body.box(44, 0.3, 0.3, 0xf2b134, 10, 125, 0);
    body.box(6, 3, 4, 0x55606b, -14, 122.4, 0);                       // counterweight
    body.box(3.4, 3, 3.4, 0xf4f1ea, 3.4, 119.4, 2.6);                 // operator cab
    glow.box(3.2, 1.2, 0.15, 0xbfe6ff, 3.4, 119.8, 4.36);
    body.box(2, 14, 2, 0xf2b134, 0, 130, 0);
    body.box(0.25, 24, 0.25, 0x222a31, 30, 109.6, 0);                 // hoist cable
    body.box(6, 2.6, 2.6, 0x2f7fc1, 30, 96.4, 0);                     // hanging container
    aviation(glow, 0, 137.4, 137.4, 0, 1);
    aviation(glow, 32, 123.8, 123.8, 0, 1);
  },
  // Striped lighthouse with a gallery, windows up the shaft and a keeper's house.
  KEELUNG(body, glow) {
    plaza(body, glow, 14, 0x8a9296);
    body.cyl(10.5, 11.5, 5, 0x707a80, 0, 3.2, 0, 20);
    body.box(0.4, 3.2, 2.2, 0x2b4a5c, -10.6, 2.8, 0);                 // door
    body.box(8, 4.5, 6, 0xf4f1ea, 6, 3, -11);                         // keeper's house
    body.box(8.8, 0.5, 6.8, 0xc8322b, 6, 5.5, -11);
    body.add(new THREE.CylinderGeometry(0.1, 4.6, 2.4, 4), 0xc8322b, 6, 6.9, -11, 0, Math.PI / 4, 0);
    glow.box(1.6, 1.4, 0.15, 0xffe2a8, 4.5, 3.2, -7.96);
    for (let i = 0; i < 8; i++) {
      const r0 = 9 - i * 0.6, r1 = 9 - (i + 1) * 0.6, y = 11.7 + i * 12;
      body.cyl(r1, r0, 12, i % 2 ? 0xc8322b : 0xf4f1ea, 0, y, 0, 20);
      const a = i * 1.3, rr = (r0 + r1) / 2 + 0.05, lit = i % 3 === 1;                              // one window per band, spiralling up
      (lit ? glow : body).box(1.4, 2.4, 0.3, lit ? 0xffe2a8 : 0x1d2a33, Math.sin(a) * rr, y, Math.cos(a) * rr, 0, a, 0);
      body.box(1.9, 0.25, 0.6, 0xbfc7ca, Math.sin(a) * rr, y - 1.4, Math.cos(a) * rr, 0, a, 0);
    }
    body.cyl(7.2, 5.4, 1.4, 0x39434d, 0, 102.4, 0, 20);               // gallery
    railing(body, 7, 103.1, 20, 0x2b3238);
    body.cyl(3.6, 3.6, 1.2, 0xf4f1ea, 0, 103.7, 0, 16);
    glow.cyl(3.4, 3.4, 6, 0xfff6c2, 0, 107.3, 0, 12);
    for (let k = 0; k < 12; k++) body.box(0.14, 6, 0.14, 0x2b3238, Math.sin(k * TAU / 12) * 3.45, 107.3, Math.cos(k * TAU / 12) * 3.45); // lantern glazing bars
    body.cyl(4.4, 4.4, 0.4, 0x8a2019, 0, 110.5, 0, 16);
    body.add(new THREE.ConeGeometry(4.6, 4.6, 16), 0xc8322b, 0, 113, 0);
    body.add(new THREE.SphereGeometry(0.6, 8, 6), 0x2b3238, 0, 115.6, 0);
    body.cyl(0.06, 0.06, 4, 0x2b3238, 0, 118, 0, 5);                  // lightning rod
    for (const s of [-1, 1]) glow.box(46, 0.5, 1.6, 0xfff6c2, s * 26.4, 107.3, 0);
  },
  // Observation tower shaped like a Sanxing scallion: pale shaft, green leaf fins, a deck where they part.
  YILAN(body, glow) {
    plaza(body, glow, 13, 0x8f8a78);
    body.cyl(9, 10, 2.4, 0x6b5a45, 0, 1.9, 0, 16);
    body.add(new THREE.SphereGeometry(7.5, 16, 10), 0xf7f5ea, 0, 9, 0);
    for (let k = 0; k < 10; k++) {                                    // roots
      const a = k * TAU / 10;
      body.cyl(0.14, 0.3, 5, 0xe6dfc8, Math.sin(a) * 8.2, 2.4, Math.cos(a) * 8.2, 5, Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
    }
    entrance(body, glow, 7.3, 3.4, 3);
    body.cyl(5, 6.5, 50, 0xf7f5ea, 0, 36, 0, 18);
    for (let k = 0; k < 18; k++) {                                    // fine ribs down the shaft
      const a = k * TAU / 18;
      body.box(0.16, 50, 0.16, 0xe2ddca, Math.sin(a) * 5.8, 36, Math.cos(a) * 5.8, Math.cos(a) * -0.03, a, Math.sin(a) * 0.03);
    }
    for (let i = 0; i < 6; i++) {                                     // slot windows
      const a = i * 1.1, y = 18 + i * 7, r = 6.5 - (y - 11) * 0.03 + 0.04, lit = i % 2 === 0;
      (lit ? glow : body).box(0.9, 3, 0.25, lit ? 0xfff0c4 : 0x2b3a2f, Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0);
    }
    body.cyl(4.6, 5, 22, 0xcfe7a8, 0, 72, 0, 18);
    // Viewing deck where the leaves part.
    body.cyl(8.2, 6, 1.2, 0x55606b, 0, 82.6, 0, 18);
    body.cyl(5.4, 5.4, 3, 0x1e3a2a, 0, 84.7, 0, 18);
    glow.cyl(5.45, 5.45, 0.6, 0xe9ffc9, 0, 84.3, 0, 18);
    railing(body, 8, 83.2, 18);
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4 + 0.4, lean = 0.16 + k * 0.05, len = 62 - k * 6;
      const off = d => 2 + Math.sin(lean) * d;
      body.cyl(1.1, 3.1, len, k % 2 ? 0x3f9b4b : 0x57b560, Math.sin(a) * off(len / 2), 84 + Math.cos(lean) * len / 2, Math.cos(a) * off(len / 2), 8, Math.cos(a) * lean, 0, -Math.sin(a) * lean);
      body.cyl(0.5, 1.1, 7, 0x8fcf6a, Math.sin(a) * off(len + 3.2), 84 + Math.cos(lean) * (len + 3.2), Math.cos(a) * off(len + 3.2), 6, Math.cos(a) * lean, 0, -Math.sin(a) * lean); // leaf tip
      // Leaf midrib highlight.
      body.cyl(0.3, 0.55, len * 0.9, 0x9bdc7c, Math.sin(a) * (off(len / 2) + 2.05), 84 + Math.cos(lean) * len / 2, Math.cos(a) * (off(len / 2) + 2.05), 4, Math.cos(a) * lean, 0, -Math.sin(a) * lean);
      glow.add(new THREE.SphereGeometry(0.9, 8, 6), 0xff3b30, Math.sin(a) * off(len + 7), 84 + Math.cos(lean) * (len + 7), Math.cos(a) * off(len + 7));
    }
    for (const y of [24, 40, 56]) glow.cyl(5.9 - (y - 11) * 0.03, 5.95 - (y - 11) * 0.03, 0.4, 0xe9ffc9, 0, y, 0, 18);
  },
  // Two marble cliffs with strata, a footbridge between them and a glowing sea-blue sphere.
  HUALIEN(body, glow) {
    plaza(body, glow, 15, 0x8d9498);
    body.box(30, 3, 18, 0x5d6468, 0, 2.1, 0);
    const slab = (x, h, lean, w, color, seed) => {
      const dir = Math.sign(x);
      body.box(w, h, 12, color, x, 3 + h / 2, 0, 0, 0, lean);
      // Broken, stepped faces so the cliff is not a plain box.
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9, y = 3 + h * t, wob = Math.sin(seed + i * 2.1);
        const cx = x - lean * (y - 3 - h / 2);
        body.box(w * (0.5 + 0.2 * wob), h / 9 * 0.9, 2.2 + wob, i % 2 ? 0xe8ecee : 0xb9c1c6, cx + dir * w * 0.18, y, 6.4 * (i % 2 ? 1 : -1), 0, 0, lean);
        body.box(2 + wob, h / 9 * 0.8, 9 + wob * 2, i % 3 ? 0xcfd5d9 : 0xa8b1b7, cx + dir * (w / 2 + 0.6), y, wob * 1.5, 0, 0, lean);
        body.box(w + 0.3, 0.5, 12.3, 0x9aa4ab, cx, y + h / 18, 0, 0, 0.02 * wob, lean + 0.03 * wob);   // dark strata line
      }
      body.box(w * 0.7, h * 0.1, 9, 0xd9dee1, x - lean * (h / 2) - dir * 1, 3 + h * 1.03, 1, 0, 0.3, lean - dir * 0.2); // jagged top
      // Scrub clinging to ledges.
      for (let i = 0; i < 4; i++) body.add(new THREE.SphereGeometry(1.3, 6, 4), 0x4f7f4a, x - lean * (h * (0.2 + i * 0.2) - h / 2) + dir * (w / 2 + 1.6), 4 + h * (0.2 + i * 0.2), Math.sin(seed + i) * 4);
    };
    slab(-11.5, 112, -0.06, 11, 0xd9dee1, 1.3);
    slab(11.5, 96, 0.07, 10, 0xc4cbd0, 4.1);
    // Footbridge between the cliffs.
    body.box(14, 0.5, 2.6, 0x6e4b2a, 0, 48, 0);
    for (const z of [-1.2, 1.2]) { body.box(14, 0.1, 0.1, 0x3a2a1c, 0, 49.2, z); for (let i = 0; i <= 7; i++) body.box(0.1, 1.2, 0.1, 0x3a2a1c, -7 + i * 2, 48.8, z); }
    for (const z of [-0.6, 0.6]) glow.box(13, 0.12, 0.12, 0xffe2a8, 0, 48.3, z * 2.3);
    glow.add(new THREE.SphereGeometry(5.2, 18, 12), 0x39c6ff, 0.4, 78, 0);
    glow.add(new THREE.TorusGeometry(7.4, 0.3, 6, 32), 0x9be7ff, 0.4, 78, 0, Math.PI / 2, 0, 0);
    for (const z of [-1, 1]) body.box(0.2, 22, 0.2, 0x4b565e, 0.4, 78, z * 5.4, z * 0.9, 0, 0);       // struts holding the sphere
    aviation(glow, -17.5, 116, 116, 0, 1);
    aviation(glow, 17.6, 100, 100, 0, 1);
  }
};

function makeSpin() {
  const spin = new ColorParts();
  spin.glowParts = new ColorParts();
  spin.pivot = null;
  return spin;
}

// Geometry only (no materials): used by the game and by the tests.
export function towerGeometries(countyId) {
  const id = BUILD[countyId] ? countyId : 'TAIPEI';
  const body = new ColorParts(), glow = new ColorParts(), spin = makeSpin();
  BUILD[id](body, glow, spin);
  return {
    id,
    body: body.geometry(),
    glow: glow.geometry(),
    spin: spin.empty ? null : { body: spin.geometry(), glow: spin.glowParts.geometry(), pivot: spin.pivot }
  };
}

export class CountyLandmark {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'county-landmark';
    this.group.position.set(LANDMARK_PLOT.x, 0, LANDMARK_PLOT.z);
    scene.add(this.group);
    this.bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
    // fog: false lets the lights read as a beacon from across the map.
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
    this.spinner = null;
    this.countyId = null;
    this.seen = new Set();
  }

  get collider() {
    const { x, z, half } = LANDMARK_PLOT;
    return { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half, type: 'wall' };
  }

  setCounty(countyId) {
    const g = towerGeometries(countyId);
    if (g.id === this.countyId) return;
    this.countyId = g.id;
    for (const child of [...this.group.children]) {
      child.traverse(o => o.geometry?.dispose());
      this.group.remove(child);
    }
    const add = (parent, geo, mat, shadow) => {
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false; // always on: this is the skyline (also keeps DistanceCuller away)
      m.castShadow = false;
      m.receiveShadow = shadow;
      parent.add(m);
      return m;
    };
    add(this.group, g.body, this.bodyMat, true);
    add(this.group, g.glow, this.glowMat, false);
    this.spinner = null;
    if (g.spin) {
      this.spinner = new THREE.Group();
      this.spinner.position.set(...g.spin.pivot);
      add(this.spinner, g.spin.body, this.bodyMat, false);
      add(this.spinner, g.spin.glow, this.glowMat, false);
      this.group.add(this.spinner);
    }
  }

  // Returns a one-off greeting the first time the rider comes close in this county.
  update(dt, pos) {
    if (this.spinner) this.spinner.rotation.z -= dt * 0.5;
    if (!this.countyId || this.seen.has(this.countyId)) return null;
    if (Math.hypot(pos.x - LANDMARK_PLOT.x, pos.z - LANDMARK_PLOT.z) > 70) return null;
    this.seen.add(this.countyId);
    const t = COUNTY_TOWERS[this.countyId];
    return `🏙️ ${t.name}：${t.line}`;
  }
}
