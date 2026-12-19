import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { cached } from './TrafficModels.js';
import { bakePlain } from './SidewalkModels.js';

// Roadside shops the rider can trigger: barber, scooter repair, herbal tea,
// breakfast shop and fruit stall. Each is a real ground-floor shop unit
// (tiled walls, terrazzo floor, sign fascia, striped awning, shutter box,
// strip lights) with its trade laid out inside, facing +Z. Plain-coloured
// parts are baked into two vertex-coloured meshes, so a shop costs a handful
// of draw calls. Named parts that game code or tests look up stay separate.

const UNIT_W = 4.6, W = UNIT_W, D = 2.8, H = 3.7, OPEN = 2.65;   // unit width, depth, height, height of the open front

const cylGeo = (rt, rb, h, sides = 12) => cached(`shop-cyl${rt}/${rb}/${h}/${sides}`, () => new THREE.CylinderGeometry(rt, rb, h, sides));
const ballGeo = (w = 7, h = 5) => cached(`shop-ball${w}/${h}`, () => new THREE.SphereGeometry(1, w, h));
function cyl(parent, mat, rt, rb, h, x, y, z, sides = 12) { return part(parent, cylGeo(rt, rb, h, sides), mat, x, y, z); }
function ball(parent, mat, x, y, z, rx, ry = rx, rz = rx, w = 7, h = 5) {
  const m = part(parent, ballGeo(w, h), mat, x, y, z);
  m.scale.set(rx, ry, rz);
  return m;
}
function signMaterial(factory, key, ...args) {
  const slot = `_shop_${key}`;
  return factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({ map: factory.createTextTexture(...args), roughness: 0.55 }));
}
function board(parent, material, w, h, x, y, z, ry = 0) {
  const m = part(parent, cached(`shop-plane${w}/${h}`, () => new THREE.PlaneGeometry(w, h)), material, x, y, z);
  m.rotation.y = ry;
  m.castShadow = false;
  return m;
}

const steel = () => paint(0xc9d1d6, 0.28, 0.75);
const chrome = () => paint(0xe8edf0, 0.16, 0.9);
const dark = () => paint(0x23272b, 0.6);
const white = () => paint(0xf3f1ea, 0.6);
const rubber = () => paint(0x18181a, 0.9);
const wood = () => paint(0x8a6548, 0.75);

// The shop unit itself. `look`: wall / trim / floor colours, awning stripe pair, sign material.
function shell(look) {
  const W = look.width ?? UNIT_W;
  const g = new THREE.Group();
  const wall = paint(look.wall, 0.8), trim = paint(look.trim ?? 0x6d7377, 0.6), floor = paint(look.floor ?? 0x9a9c97, 0.85);
  const t = 0.14;
  box(g, W, 0.1, D + 0.5, floor, 0, 0.05, 0.25);                               // floor slab runs out to the arcade edge
  box(g, W, H, t, wall, 0, H / 2, -D / 2 + t / 2);                             // back wall
  for (const s of [-1, 1]) {
    box(g, t, H, D, wall, s * (W / 2 - t / 2), H / 2, 0);                      // party walls
    box(g, 0.24, OPEN, 0.24, paint(look.pillar ?? 0xd9d6cc, 0.7), s * (W / 2 - 0.12), OPEN / 2, D / 2 - 0.12);   // front pillars
    box(g, 0.26, 0.5, 0.26, trim, s * (W / 2 - 0.12), 0.25, D / 2 - 0.12);     // scuffed pillar base
  }
  box(g, W, 0.12, D, white(), 0, OPEN + 0.32, 0);                              // ceiling
  box(g, W, H - OPEN, 0.2, wall, 0, (H + OPEN) / 2, D / 2 - 0.1);              // fascia
  box(g, W - 0.5, 0.26, 0.3, trim, 0, OPEN - 0.02, D / 2 - 0.3);               // roller-shutter box
  for (const s of [-1, 1]) box(g, 0.05, OPEN - 0.2, 0.07, trim, s * (W / 2 - 0.27), (OPEN - 0.2) / 2, D / 2 - 0.3);   // shutter rails
  box(g, W + 0.1, 0.08, 0.3, trim, 0, H + 0.04, D / 2 - 0.1);                  // parapet cap
  // Sign box with the shop name, lit from inside.
  box(g, W - 0.3, 0.86, 0.16, paint(look.signBox ?? 0xe9e6dc, 0.5), 0, (H + OPEN) / 2 + 0.02, D / 2 + 0.06);
  board(g, look.sign, Math.min(W - 0.42, 4.18), 0.74, 0, (H + OPEN) / 2 + 0.02, D / 2 + 0.145);
  // Striped canvas awning on a steel frame.
  if (look.awning) {
    const [a, b] = look.awning.map(c => paint(c, 0.85));
    const n = Math.round(W / 0.46), sw = (W - 0.2) / n, drop = 0.34, reach = 1.05;
    const slope = Math.atan2(drop, reach), len = Math.hypot(drop, reach);
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 0.1 + sw * (i + 0.5), strip = box(g, sw, 0.025, len, i % 2 ? a : b, x, OPEN + 0.22 - drop / 2, D / 2 + reach / 2);
      strip.rotation.x = slope;
      box(g, sw, 0.16, 0.02, i % 2 ? a : b, x, OPEN + 0.22 - drop - 0.07, D / 2 + reach);   // valance
    }
    for (const s of [-1, 1]) rod(g, [s * (W / 2 - 0.15), OPEN - 0.3, D / 2], [s * (W / 2 - 0.15), OPEN + 0.22 - drop, D / 2 + reach], 0.018, steel());
  }
  // Strip lights and an air-conditioner on the roof.
  for (const x of W > 6 ? [-2.7, -0.9, 0.9, 2.7] : [-1.1, 1.1]) {
    box(g, 1.2, 0.05, 0.12, white(), x, OPEN + 0.22, 0.1);
    box(g, 1.16, 0.035, 0.05, paint(0xfffbe8, 0.3), x, OPEN + 0.185, 0.1);
  }
  box(g, 0.8, 0.52, 0.32, paint(0xdedad0, 0.6), W / 2 - 0.75, H + 0.34, -0.2);
  box(g, 0.44, 0.36, 0.02, paint(0x8f9498, 0.7), W / 2 - 0.75, H + 0.34, -0.03);
  box(g, 0.9, 0.06, 0.4, paint(0x6d7377, 0.6), W / 2 - 0.75, H + 0.05, -0.2);
  return g;
}

function stool(g, x, z, colour = 0xc62828) {
  const m = paint(colour, 0.5);
  cyl(g, m, 0.15, 0.15, 0.03, x, 0.52, z, 10);
  cyl(g, m, 0.12, 0.17, 0.42, x, 0.31, z, 8);
}
function crate(g, x, y, z, w, d, colour) {
  const m = paint(colour, 0.7);
  box(g, w, 0.05, d, m, x, y, z);
  for (const s of [-1, 1]) {
    box(g, w, 0.2, 0.03, m, x, y + 0.12, z + s * (d / 2 - 0.015));
    box(g, 0.03, 0.2, d, m, x + s * (w / 2 - 0.015), y + 0.12, z);
  }
}
function bottleRow(g, x0, x1, y, z, colours, step = 0.11) {
  let i = 0;
  for (let x = x0; x <= x1 + 1e-6; x += step, i++) {
    const m = paint(colours[i % colours.length], 0.35);
    cyl(g, m, 0.032, 0.036, 0.16, x, y + 0.08, z, 6);
    cyl(g, white(), 0.015, 0.02, 0.05, x, y + 0.185, z, 6);
  }
}
function finish(g, keep, type, name) {
  bakePlain(g, keep);
  g.name = name;
  g.userData.type = type;
  return g;
}

// 傳統男子理髮: mirrors, two reclining chairs, product shelf, checkered floor, spinning pole outside.
// Covered arcade (騎樓) along the foot of a shophouse row: terrazzo floor, square columns
// with tiled feet, beam and ceiling, a sign fascia facing the road and three shopfronts on
// the inner wall. Runs along Z (18 m), open towards +X; 2.6 m wide so it sits on a pavement.
export function createArcadeCorridorModel(factory) {
  const g = new THREE.Group();
  g.name = 'arcadeCorridor';
  g.userData = { type: 'arcadeCorridor', columns: [] };
  const L = 18, HW = 1.3, CH = 3.45;
  const concrete = paint(0xc9c6bb, 0.85), tile = paint(0x8d9aa0, 0.6), terrazzo = paint(0xb7b3a6, 0.7), band = paint(0x9c3b2e, 0.7);
  const wall = paint(0xd8d3c4, 0.8), shutter = paint(0x8e979c, 0.45, 0.5), rib = paint(0x737c81, 0.5, 0.5), frame = paint(0x4a5257, 0.6);
  const lamp = paint(0xfbf8ea, 0.4), glass = paint(0x26363c, 0.2, 0.4), warm = paint(0xe9c98a, 0.7);
  box(g, HW * 2, 0.06, L, terrazzo, 0, 0.09, 0);
  for (let z = -L / 2 + 1.5; z < L / 2; z += 1.5) box(g, HW * 2 - 0.1, 0.004, 0.02, tile, 0, 0.122, z);   // brass strips of the terrazzo
  box(g, 0.14, 0.12, L, band, HW - 0.07, 0.06, 0);                                                      // red kerb edge
  [-6.75, -2.25, 2.25, 6.75].forEach((z, i) => {
    box(g, 0.44, CH, 0.44, concrete, 1.0, CH / 2 + 0.1, z);
    box(g, 0.48, 1.05, 0.48, tile, 1.0, 0.63, z);
    box(g, 0.5, 0.08, 0.5, band, 1.0, 1.19, z);
    g.userData.columns.push(new THREE.Vector3(1.0, 0, z));
  });
  box(g, 0.5, 0.42, L, concrete, 1.0, CH + 0.31, 0);                 // beam on the columns
  box(g, HW * 2, 0.16, L, concrete, 0, CH + 0.6, 0);                 // ceiling slab
  box(g, 0.14, 1.0, L, wall, HW - 0.07, CH + 1.18, 0);               // sign fascia above the beam
  box(g, HW * 2, 0.08, L, tile, 0, CH + 1.7, 0);                     // parapet cap
  box(g, 0.14, CH + 0.5, L, wall, -HW + 0.07, (CH + 0.5) / 2 + 0.1, 0);   // inner wall
  box(g, 0.16, 0.95, L, tile, -HW + 0.08, 0.58, 0);                       // tiled dado
  const fronts = [
    { z: -5.4, kind: 'shutter' }, { z: 0, kind: 'open' }, { z: 5.4, kind: 'shutter' }
  ];
  for (const f of fronts) {
    const x = -HW + 0.17;
    box(g, 0.06, 2.75, 3.9, frame, x, 1.48, f.z);
    if (f.kind === 'shutter') {
      box(g, 0.05, 2.6, 3.7, shutter, x + 0.03, 1.42, f.z);
      for (let y = 0.3; y < 2.7; y += 0.22) box(g, 0.02, 0.03, 3.7, rib, x + 0.065, y, f.z);
      box(g, 0.2, 0.24, 3.8, frame, x + 0.05, 2.84, f.z);
    } else {
      box(g, 0.04, 2.6, 3.7, glass, x + 0.03, 1.42, f.z);
      box(g, 0.03, 1.9, 1.5, warm, x + 0.06, 1.2, f.z - 0.9);        // lit shop interior through the door
      box(g, 0.05, 2.6, 0.06, frame, x + 0.06, 1.42, f.z);
      box(g, 0.05, 0.06, 3.7, frame, x + 0.06, 2.2, f.z);
    }
  }
  // What lives in every arcade: a row of post boxes, the meter cupboard, tube lights, hanging shop signs.
  for (let i = 0; i < 4; i++) box(g, 0.1, 0.3, 0.24, paint(0x2e7d5b, 0.5, 0.3), -HW + 0.2, 1.55, 2.3 + i * 0.3);
  box(g, 0.14, 0.7, 0.5, paint(0xaeb5b8, 0.5, 0.4), -HW + 0.2, 1.6, -2.75);
  for (const z of [-6.75, -2.25, 2.25, 6.75]) box(g, 0.08, 0.05, 1.2, lamp, 0.1, CH + 0.49, z);
  const hang = [[-4.5, 0xc62828], [0, 0x1565c0], [4.5, 0x2e7d32]];
  for (const [z, colour] of hang) {
    box(g, 0.95, 0.5, 0.09, paint(colour, 0.5), -0.1, 2.95, z);
    box(g, 0.75, 0.3, 0.1, paint(0xf5f1e3, 0.5), -0.1, 2.95, z);
    for (const sx of [-0.35, 0.35]) rod(g, [-0.1 + sx, 3.2, z], [-0.1 + sx, CH + 0.52, z], 0.012, frame);
  }
  bakePlain(g);
  // The columns are baked into the shell; empty markers keep their names findable.
  g.userData.columns.forEach((c, i) => { const mark = new THREE.Object3D(); mark.name = `arcadeCol_${i}`; mark.position.copy(c); g.add(mark); });
  // Shop names on the fascia, facing the road.
  const names = [
    ['arcadeA', '老蔡水煎包', '#d50000', '#ffffff', 30, '正宗老字號 肉包菜包'],
    ['arcadeB', '阿宏排氣管', '#1565c0', '#ffd600', 30, '專業改裝 回壓加速管'],
    ['arcadeC', '大安鎖匙刻印', '#2e7d32', '#ffffff', 30, '遙控器 配鎖開鎖']
  ];
  names.forEach(([key, ...text], i) => board(g, signMaterial(factory, key, ...text), 3.9, 0.82, HW + 0.005, CH + 1.2, (i - 1) * 4.5, Math.PI / 2));
  return g;
}

export function createBarberShopModel(factory) {
  const g = shell({ wall: 0xb9d4cc, trim: 0x54616b, floor: 0xcfd0c8, awning: [0xc62828, 0xf5f2e8], sign: signMaterial(factory, 'barber', '傳統男子理髮', '#ffffff', '#d32f2f', 32, '專業理容 修面刮鬍 電熱毛巾') });
  // Checkered lino: dark tiles on the pale slab.
  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 5; iz++) if ((ix + iz) % 2) box(g, 0.5, 0.012, 0.5, paint(0x3b4a52, 0.6), -1.75 + ix * 0.5, 0.106, -1.0 + iz * 0.5);
  // Mirror wall with a shelf of tonics, and the two chairs facing it.
  box(g, 3.6, 0.06, 0.34, paint(0x6b4a34, 0.6), 0, 0.92, -D / 2 + 0.31);
  for (const x of [-0.95, 0.95]) {
    box(g, 1.3, 1.35, 0.05, paint(0x5d4030, 0.6), x, 1.72, -D / 2 + 0.17);
    box(g, 1.18, 1.23, 0.02, paint(0xcfe3ea, 0.08, 0.85), x, 1.72, -D / 2 + 0.2);
    bottleRow(g, x - 0.4, x + 0.4, 0.95, -D / 2 + 0.3, [0x2e7d32, 0x1565c0, 0xf9a825, 0xb71c1c], 0.16);
    // Chair: hydraulic base, seat, back, headrest, arms and footrest.
    const c = new THREE.Group();
    c.position.set(x, 0.1, -0.25);
    c.rotation.y = Math.PI + (x > 0 ? 0.35 : -0.2);
    cyl(c, chrome(), 0.3, 0.34, 0.05, 0, 0.025, 0, 16);
    cyl(c, chrome(), 0.07, 0.09, 0.42, 0, 0.26, 0, 10);
    const leather = paint(0x7b1f24, 0.45);
    box(c, 0.56, 0.14, 0.56, leather, 0, 0.55, 0, 0.04);
    const back = box(c, 0.54, 0.7, 0.12, leather, 0, 0.98, -0.3, 0.04); back.rotation.x = -0.14;
    const headrest = box(c, 0.28, 0.16, 0.1, leather, 0, 1.44, -0.37, 0.03); headrest.rotation.x = -0.14;
    for (const s of [-1, 1]) {
      box(c, 0.07, 0.05, 0.46, chrome(), s * 0.31, 0.78, 0.0);
      box(c, 0.05, 0.2, 0.05, chrome(), s * 0.31, 0.68, 0.18);
    }
    box(c, 0.4, 0.03, 0.2, chrome(), 0, 0.3, 0.46);
    rod(c, [0, 0.5, 0.26], [0, 0.31, 0.44], 0.02, chrome());
    g.add(c);
  }
  // Waiting bench with newspapers, towel steamer, wall clock and price list.
  box(g, 0.4, 0.06, 1.3, wood(), W / 2 - 0.4, 0.5, 0.55);
  for (const z of [0.0, 1.1]) box(g, 0.36, 0.4, 0.05, steel(), W / 2 - 0.4, 0.3, z);
  box(g, 0.3, 0.02, 0.4, paint(0xe8e4d6, 0.8), W / 2 - 0.4, 0.545, 0.7);
  box(g, 0.42, 0.5, 0.38, white(), -W / 2 + 0.4, 0.35, 0.7, 0.03);
  box(g, 0.3, 0.2, 0.02, paint(0x2b3238, 0.3), -W / 2 + 0.4, 0.42, 0.9);
  cyl(g, white(), 0.16, 0.16, 0.03, 0, 2.55, -D / 2 + 0.17, 16).rotation.x = Math.PI / 2;
  board(g, signMaterial(factory, 'barberPrice', '洗剪 250', '#fff8e1', '#4e342e', 30, '修面 150 ・ 染髮 600 ・ 學生優待'), 0.02 + 0.9, 0.5, W / 2 - 0.15, 1.9, 0.3, -Math.PI / 2);

  // Barber pole on the right-hand pillar: a striped helix that turns inside its caps.
  const pole = new THREE.Group();
  pole.name = 'barberPole';
  pole.position.set(W / 2 - 0.12, 1.55, D / 2 + 0.14);
  const helixGeo = cached('shop-barber-helix', () => {
    const geo = new THREE.CylinderGeometry(0.085, 0.085, 0.7, 18, 14, true).toNonIndexed();
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const bands = [new THREE.Color(0xd32f2f), new THREE.Color(0xfafafa), new THREE.Color(0x1565c0), new THREE.Color(0xfafafa)];
    for (let i = 0; i < pos.count; i += 3) {
      // Colour whole triangles from their centre so the stripes stay crisp.
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3, cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const turn = (Math.atan2(cz, cx) / (Math.PI * 2) + cy / 0.7 * 1.5 + 4) % 1;
      const c = bands[Math.floor(turn * 4) % 4];
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  });
  const helix = new THREE.Mesh(helixGeo, cached('shop-barber-helix-mat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0x333333 })));
  helix.name = 'barberHelix';
  pole.add(helix);
  const caps = new THREE.Group();
  for (const s of [-1, 1]) {
    cyl(caps, chrome(), 0.1, 0.1, 0.09, 0, s * 0.395, 0, 14);
    ball(caps, chrome(), 0, s * 0.47, 0, 0.075, 0.06, 0.075, 10, 6);
  }
  box(caps, 0.05, 0.05, 0.14, chrome(), 0, 0.395, -0.1);
  box(caps, 0.05, 0.05, 0.14, chrome(), 0, -0.395, -0.1);
  bakePlain(caps);
  pole.add(caps);
  g.add(pole);
  g.userData.barberPole = helix;
  g.userData.barberHelix = helix;
  return finish(g, [pole], 'barberShop', 'barberShop');
}

// A simple scooter up on the lift: enough shape to read as a customer's bike.
function liftScooter(g, x, y, z, colour) {
  const body = paint(colour, 0.35, 0.2), s = new THREE.Group();
  s.position.set(x, y, z);
  s.rotation.y = Math.PI / 2;
  for (const wz of [0.62, -0.6]) {
    const tyre = part(s, cached('shop-tyre', () => new THREE.TorusGeometry(0.2, 0.075, 6, 14)), rubber(), 0, 0.27, wz);
    tyre.rotation.y = Math.PI / 2;
    cyl(s, steel(), 0.13, 0.13, 0.09, 0, 0.27, wz, 10).rotation.z = Math.PI / 2;
  }
  box(s, 0.34, 0.1, 0.62, dark(), 0, 0.34, 0.02);                    // floorboard
  box(s, 0.4, 0.34, 0.74, body, 0, 0.58, -0.5, 0.08);                // tail body
  box(s, 0.34, 0.1, 0.66, dark(), 0, 0.8, -0.46, 0.04);              // seat
  const shield = box(s, 0.42, 0.62, 0.12, body, 0, 0.66, 0.4, 0.05); shield.rotation.x = -0.25;
  box(s, 0.36, 0.2, 0.2, body, 0, 1.02, 0.5, 0.06);                  // headlamp cowl
  box(s, 0.2, 0.09, 0.02, paint(0xfff6d5, 0.2), 0, 1.02, 0.605);
  rod(s, [-0.3, 1.1, 0.42], [0.3, 1.1, 0.42], 0.016, dark());
  for (const sx of [-1, 1]) rod(s, [sx * 0.05, 0.28, 0.62], [sx * 0.05, 0.95, 0.46], 0.022, steel());
  box(s, 0.3, 0.05, 0.3, body, 0, 0.5, 0.62, 0.02);                  // front fender
  cyl(s, dark(), 0.055, 0.06, 0.46, 0.2, 0.36, -0.52, 8).rotation.x = Math.PI / 2;   // exhaust
  g.add(s);
}

// 正大機車行: open garage with a scooter on the lift, tyres, tool chest, compressor and the emission-test sign.
export function createScooterRepairShopModel(factory) {
  const g = shell({ wall: 0xc8c4b6, trim: 0x4b5258, floor: 0x6d6f6c, pillar: 0xbdb9aa, awning: [0x1565c0, 0xf2f2ec], sign: signMaterial(factory, 'repair', '正大機車行', '#ffffff', '#0277bd', 32, '排氣定檢合格站 免費打氣 道路救援 大小保養') });
  // Oil stains and the yellow bay outline.
  for (const [x, z, r] of [[-0.6, 0.5, 0.35], [0.9, -0.2, 0.25], [-1.4, -0.5, 0.2]]) cyl(g, paint(0x3c3d3b, 0.5), r, r, 0.012, x, 0.106, z, 10);
  for (const s of [-1, 1]) box(g, 0.06, 0.012, 1.9, paint(0xf2c230, 0.7), -0.55 + s * 0.6, 0.107, 0.2);

  // Scissor lift with a scooter on it.
  const lift = new THREE.Group();
  lift.name = 'hydraulicLift';
  lift.position.set(-0.55, 0.1, 0.15);
  box(lift, 0.74, 0.06, 2.0, paint(0xc62828, 0.5, 0.3), 0, 0.5, 0);
  box(lift, 0.8, 0.05, 2.1, paint(0x7a1d1d, 0.6, 0.3), 0, 0.025, 0);
  for (const s of [-1, 1]) {
    rod(lift, [s * 0.3, 0.05, -0.8], [s * 0.3, 0.47, 0.7], 0.03, steel());
    rod(lift, [s * 0.3, 0.05, 0.8], [s * 0.3, 0.47, -0.7], 0.03, steel());
  }
  cyl(lift, chrome(), 0.035, 0.035, 0.6, 0, 0.26, 0.1, 8).rotation.x = 1.0;
  const ramp = box(lift, 0.7, 0.04, 0.6, paint(0xc62828, 0.5, 0.3), 0, 0.27, 1.26); ramp.rotation.x = 0.82;
  liftScooter(lift, 0, 0.53, 0, 0xf2f2f2);
  bakePlain(lift);
  g.add(lift);
  g.userData.hydraulicLift = lift;

  // Wall rack of new tyres.
  const tireRack = new THREE.Group();
  tireRack.name = 'tireRack';
  tireRack.position.set(W / 2 - 0.42, 0.1, -0.35);
  for (const y of [0.05, 0.95, 1.85]) box(tireRack, 0.5, 0.04, 1.7, steel(), 0, y, 0);
  for (const z of [-0.83, 0.83]) for (const x of [-0.23, 0.23]) box(tireRack, 0.04, 1.9, 0.04, steel(), x, 0.95, z);
  for (const y of [0.33, 1.23]) for (let i = 0; i < 6; i++) {
    const tyre = part(tireRack, cached('shop-rack-tyre', () => new THREE.TorusGeometry(0.2, 0.07, 6, 14)), rubber(), 0, y, -0.68 + i * 0.27);
    tyre.rotation.x = 0.12;
  }
  bakePlain(tireRack);
  g.add(tireRack);
  g.userData.tireRack = tireRack;

  // Air hose reel under the fascia with a coiled hose hanging down.
  const airReel = new THREE.Group();
  airReel.name = 'airHoseReel';
  airReel.position.set(1.0, OPEN - 0.42, D / 2 - 0.5);
  cyl(airReel, paint(0xe65100, 0.5), 0.2, 0.2, 0.1, 0, 0, 0, 14).rotation.z = Math.PI / 2;
  cyl(airReel, dark(), 0.15, 0.15, 0.13, 0, 0, 0, 12).rotation.z = Math.PI / 2;
  box(airReel, 0.05, 0.3, 0.05, steel(), 0, 0.2, 0);
  for (let i = 0; i < 7; i++) {
    const coil = part(airReel, cached('shop-coil', () => new THREE.TorusGeometry(0.05, 0.012, 5, 10)), paint(0xf2c230, 0.6), 0, -0.24 - i * 0.07, 0);
    coil.rotation.x = Math.PI / 2 - 0.25;
  }
  cyl(airReel, chrome(), 0.02, 0.02, 0.14, 0, -0.8, 0, 6);
  bakePlain(airReel);
  g.add(airReel);
  g.userData.airReel = airReel;

  // Tool chest, compressor, oil drum, oil shelf and a stack of worn tyres out front.
  for (let i = 0; i < 4; i++) {
    box(g, 0.72, 0.2, 0.44, paint(0xb71c1c, 0.4, 0.3), -W / 2 + 0.52, 0.22 + i * 0.21, -0.85);
    box(g, 0.4, 0.025, 0.02, chrome(), -W / 2 + 0.52, 0.27 + i * 0.21, -0.62);
  }
  box(g, 0.76, 0.03, 0.48, dark(), -W / 2 + 0.52, 0.965, -0.85);
  cyl(g, paint(0x1e5fa8, 0.5, 0.3), 0.2, 0.2, 0.7, 1.15, 0.36, -1.0, 12).rotation.z = Math.PI / 2;
  box(g, 0.3, 0.22, 0.26, dark(), 1.15, 0.67, -1.0);
  for (const x of [0.9, 1.4]) box(g, 0.04, 0.16, 0.3, dark(), x, 0.18, -1.0);
  cyl(g, paint(0x2e5d34, 0.6, 0.2), 0.25, 0.25, 0.8, 0.25, 0.5, -1.05, 12);
  cyl(g, paint(0x8f9498, 0.4, 0.6), 0.26, 0.26, 0.03, 0.25, 0.905, -1.05, 12);
  box(g, 1.5, 0.04, 0.22, steel(), -0.4, 1.9, -D / 2 + 0.25);
  bottleRow(g, -1.05, 0.25, 1.92, -D / 2 + 0.25, [0xf2c230, 0x1565c0, 0xc62828, 0x2e7d32], 0.13);
  for (let i = 0; i < 4; i++) {
    const tyre = part(g, cached('shop-rack-tyre', () => new THREE.TorusGeometry(0.2, 0.07, 6, 14)), rubber(), -W / 2 + 0.42, 0.17 + i * 0.14, D / 2 + 0.38);
    tyre.rotation.x = Math.PI / 2;
  }
  // Hanging belts, the emission-test board on the pillar and the green lamp.
  for (let i = 0; i < 5; i++) {
    const belt = part(g, cached('shop-belt', () => new THREE.TorusGeometry(0.16, 0.012, 4, 14)), rubber(), -1.6 + i * 0.16, 2.2, -D / 2 + 0.2);
    belt.scale.set(0.5, 1.6, 1);
  }
  board(g, signMaterial(factory, 'epa', '排氣定檢站', '#ffffff', '#2e7d32', 28, 'EPA QUALIFIED STATION'), 0.9, 0.56, -W / 2 + 0.12, 1.75, D / 2 + 0.03);
  return finish(g, [lift, tireRack, airReel], 'scooterRepairShop', 'scooterRepairShop');
}

// 萬華百年青草茶: steel counter with tea urns, brass cauldron, herb bundles under the eaves, jars and drawers behind.
export function createHerbalTeaShopModel(factory) {
  const g = shell({ wall: 0xd8cfb4, trim: 0x4e3b2a, floor: 0x8f8d84, pillar: 0x5a4632, awning: [0x1b5e20, 0xf3f0e4], sign: signMaterial(factory, 'herbal', '萬華百年青草茶', '#ffffff', '#1b5e20', 32, '退火生津 苦茶仙草 百草茶 生津止渴') });
  // Counter along the front with four tea urns and stacked cups.
  box(g, 3.0, 0.9, 0.7, paint(0x6b4a34, 0.7), -0.55, 0.55, D / 2 - 0.5);
  box(g, 3.06, 0.04, 0.76, steel(), -0.55, 1.02, D / 2 - 0.5);
  [0x5d4037, 0x33691e, 0x3e2723, 0x827717].forEach((tea, i) => {
    const x = -1.7 + i * 0.62;
    cyl(g, steel(), 0.2, 0.2, 0.5, x, 1.3, D / 2 - 0.55, 14);
    cyl(g, steel(), 0.21, 0.21, 0.03, x, 1.56, D / 2 - 0.55, 14);
    ball(g, dark(), x, 1.6, D / 2 - 0.55, 0.04);
    cyl(g, chrome(), 0.02, 0.02, 0.1, x, 1.13, D / 2 - 0.33, 6).rotation.x = Math.PI / 2;
    box(g, 0.26, 0.14, 0.01, paint(tea, 0.6), x, 1.36, D / 2 - 0.345);
  });
  for (let i = 0; i < 3; i++) cyl(g, paint(0xf7f4ea, 0.4), 0.05, 0.04, 0.26, 0.55 + i * 0.13, 1.17, D / 2 - 0.35, 8);
  // Brass cauldron on a gas ring beside the counter.
  const cauldron = new THREE.Group();
  cauldron.name = 'teaCauldron';
  cauldron.position.set(1.5, 0.1, D / 2 - 0.55);
  const brass = paint(0xb8862f, 0.3, 0.8);
  cyl(cauldron, dark(), 0.3, 0.34, 0.4, 0, 0.2, 0, 12);
  ball(cauldron, brass, 0, 0.78, 0, 0.42, 0.38, 0.42, 14, 8);
  cyl(cauldron, brass, 0.36, 0.4, 0.06, 0, 1.08, 0, 14);
  cyl(cauldron, paint(0x3b2a12, 0.4), 0.33, 0.33, 0.02, 0, 1.1, 0, 14);
  for (const s of [-1, 1]) {
    const handle = part(cauldron, cached('shop-handle', () => new THREE.TorusGeometry(0.09, 0.02, 5, 10)), brass, s * 0.44, 0.92, 0);
    handle.rotation.y = Math.PI / 2;
  }
  rod(cauldron, [0.1, 1.1, 0.05], [0.42, 1.5, 0.2], 0.015, wood());     // ladle
  bakePlain(cauldron);
  g.add(cauldron);
  g.userData.teaCauldron = cauldron;
  // Herb drawers and glass jars on the back wall.
  box(g, 3.4, 1.1, 0.4, paint(0x5a3d28, 0.7), -0.4, 0.65, -D / 2 + 0.34);
  for (let ix = 0; ix < 8; ix++) for (let iy = 0; iy < 3; iy++) {
    box(g, 0.36, 0.3, 0.02, paint(0x7a5638, 0.7), -1.87 + ix * 0.42, 0.3 + iy * 0.34, -D / 2 + 0.55);
    ball(g, brass, -1.87 + ix * 0.42, 0.3 + iy * 0.34, -D / 2 + 0.57, 0.022, 0.022, 0.022, 5, 4);
  }
  for (const y of [1.55, 2.05]) {
    box(g, 3.4, 0.04, 0.3, wood(), -0.4, y, -D / 2 + 0.3);
    for (let i = 0; i < 9; i++) {
      const x = -1.95 + i * 0.39, herb = [0x6b7f3a, 0x8a6d3b, 0x4f6b2e, 0xa58a4a, 0x7d4b2a][(i + (y > 2 ? 2 : 0)) % 5];
      cyl(g, paint(herb, 0.7), 0.11, 0.11, 0.26, x, y + 0.15, -D / 2 + 0.3, 8);
      cyl(g, paint(0xb71c1c, 0.5), 0.115, 0.115, 0.04, x, y + 0.3, -D / 2 + 0.3, 8);
    }
  }
  // Dried herb bundles hanging along the front, and sacks by the wall.
  for (let i = 0; i < 9; i++) {
    const x = -1.9 + i * 0.46, len = 0.42 + (i % 3) * 0.08;
    const bundle = part(g, cached(`shop-bundle${len}`, () => new THREE.ConeGeometry(0.11, len, 6)), paint([0x6f7d35, 0x8b7a3c, 0x556b2f][i % 3], 0.9), x, OPEN - 0.3 - len / 2, D / 2 - 0.42);
    bundle.rotation.z = (i % 2 ? 0.08 : -0.06);
    rod(g, [x, OPEN - 0.3, D / 2 - 0.42], [x, OPEN - 0.14, D / 2 - 0.42], 0.006, wood());
  }
  rod(g, [-2.05, OPEN - 0.3, D / 2 - 0.42], [2.05, OPEN - 0.3, D / 2 - 0.42], 0.012, steel());
  for (const [x, z] of [[1.75, -0.6], [1.45, -0.95]]) {
    ball(g, paint(0xb59b6a, 0.95), x, 0.4, z, 0.3, 0.32, 0.26, 8, 6);
    cyl(g, paint(0x6b7f3a, 0.9), 0.2, 0.22, 0.04, x, 0.7, z, 8);
  }
  stool(g, 1.0, D / 2 + 0.25, 0x1565c0);
  return finish(g, [cauldron], 'herbalTeaShop', 'herbalTeaShop');
}

// 永和豆漿大王: griddle cart at the front, soy milk urn, steamer baskets, tables and stools inside.
export function createBreakfastShopModel(factory) {
  const g = shell({ wall: 0xf1e7c6, trim: 0x8a8d8f, floor: 0xb1aea2, awning: [0xf2c230, 0xc62828], sign: signMaterial(factory, 'breakfast', '永和豆漿大王', '#d32f2f', '#ffffff', 32, '傳統早點 燒餅油條 招牌大冰奶') });
  // Steel cooking counter across the left of the front.
  box(g, 2.7, 0.86, 0.75, steel(), -0.8, 0.53, D / 2 - 0.45);
  box(g, 2.76, 0.04, 0.8, steel(), -0.8, 0.98, D / 2 - 0.45);
  box(g, 2.7, 0.5, 0.02, paint(0xb7d7e8, 0.1, 0.3), -0.8, 1.4, D / 2 - 0.08);      // sneeze guard
  for (const x of [-2.1, 0.5]) box(g, 0.03, 0.55, 0.03, steel(), x, 1.3, D / 2 - 0.08);
  // Griddle with egg pancakes and a turnip cake row.
  box(g, 1.1, 0.06, 0.6, dark(), -0.55, 1.03, D / 2 - 0.5);
  for (const dx of [-0.3, 0.05]) cyl(g, paint(0xf2c15a, 0.6), 0.16, 0.16, 0.02, -0.55 + dx, 1.07, D / 2 - 0.5, 12);
  for (let i = 0; i < 3; i++) box(g, 0.1, 0.03, 0.16, paint(0xf3ead2, 0.7), -0.2 + i * 0.12, 1.075, D / 2 - 0.5);
  // Soy milk urn.
  const urn = new THREE.Group();
  urn.name = 'soyMilkCauldron';
  urn.position.set(-1.7, 1.0, D / 2 - 0.5);
  cyl(urn, steel(), 0.3, 0.27, 0.56, 0, 0.28, 0, 16);
  cyl(urn, steel(), 0.31, 0.31, 0.03, 0, 0.575, 0, 16);
  ball(urn, dark(), 0, 0.61, 0, 0.04);
  for (const s of [-1, 1]) box(urn, 0.05, 0.03, 0.12, dark(), s * 0.32, 0.45, 0);
  bakePlain(urn);
  g.add(urn);
  // Bamboo steamers of buns, and the fried dough rack.
  for (let i = 0; i < 3; i++) {
    cyl(g, paint(0xc9a66b, 0.8), 0.27, 0.27, 0.13, 0.2, 1.07 + i * 0.14, D / 2 - 0.5, 14);
    cyl(g, paint(0x9a7a45, 0.8), 0.275, 0.275, 0.02, 0.2, 1.135 + i * 0.14, D / 2 - 0.5, 14);
  }
  ball(g, paint(0xc9a66b, 0.8), 0.2, 1.45, D / 2 - 0.5, 0.27, 0.07, 0.27, 12, 4);
  box(g, 0.5, 0.02, 0.3, steel(), -1.15, 1.05, D / 2 - 0.62);
  for (let i = 0; i < 4; i++) cyl(g, paint(0xd9a441, 0.7), 0.028, 0.028, 0.42, -1.3 + i * 0.1, 1.09, D / 2 - 0.62, 6).rotation.x = Math.PI / 2;
  // The big iced milk tea on the counter.
  const cup = new THREE.Group();
  cup.name = 'icedMilkTeaCup';
  cup.position.set(-0.95, 1.14, D / 2 - 0.22);
  cyl(cup, paint(0xd7b58a, 0.4), 0.075, 0.058, 0.26, 0, 0, 0, 12);
  cyl(cup, white(), 0.078, 0.078, 0.015, 0, 0.135, 0, 12);
  const straw = cyl(cup, paint(0xd32f2f, 0.5), 0.009, 0.009, 0.3, 0.015, 0.17, 0, 5); straw.rotation.z = 0.2;
  bakePlain(cup);
  g.add(cup);
  // Folding tables with red stools, a drinks fridge and the menu board.
  for (const [x, z] of [[1.25, 0.35], [1.25, -0.75]]) {
    box(g, 0.75, 0.03, 0.75, paint(0xe9e6de, 0.4), x, 0.82, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [x + sx * 0.3, 0.1, z + sz * 0.3], [x + sx * 0.3, 0.81, z + sz * 0.3], 0.016, steel());
    stool(g, x - 0.62, z); stool(g, x + 0.1, z + 0.56);
    cyl(g, paint(0xb71c1c, 0.5), 0.035, 0.035, 0.12, x + 0.2, 0.9, z - 0.2, 6);     // chilli sauce
    cyl(g, paint(0x3e2723, 0.4), 0.03, 0.03, 0.13, x + 0.12, 0.9, z - 0.24, 6);      // soy paste
    box(g, 0.12, 0.1, 0.12, steel(), x - 0.2, 0.89, z - 0.2);                         // chopstick holder
  }
  box(g, 0.75, 1.75, 0.6, white(), -1.6, 0.975, -D / 2 + 0.45, 0.03);
  box(g, 0.62, 1.2, 0.02, paint(0x9fc8d8, 0.1, 0.3), -1.6, 1.1, -D / 2 + 0.76);
  for (let i = 0; i < 3; i++) bottleRow(g, -1.83, -1.37, 0.6 + i * 0.38, -D / 2 + 0.66, [0xf5f5f5, 0x8d6e63, 0xfbc02d], 0.115);
  board(g, signMaterial(factory, 'breakfastMenu', '蛋餅 30 豆漿 20', '#fff8e1', '#b71c1c', 26, '燒餅油條 45 ・ 飯糰 40 ・ 大冰奶 25'), 2.2, 0.8, 0.3, 2.0, -D / 2 + 0.16);
  return finish(g, [urn, cup], 'breakfastShop', 'breakfastShop');
}

function pineapple(g, x, y, z) {
  ball(g, paint(0xd9a21f, 0.8), x, y + 0.14, z, 0.1, 0.14, 0.1, 7, 5);
  part(g, cached('shop-pine-top', () => new THREE.ConeGeometry(0.07, 0.2, 5)), paint(0x3f7d2c, 0.8), x, y + 0.36, z);
}

// 台灣產地青果行: stepped crates of fruit spilling onto the arcade, hanging bananas, scale, and the watermelon pile.
export function createFruitStallModel(factory) {
  const g = shell({ wall: 0xe3dcc4, trim: 0x5a5f58, floor: 0x9d9b90, awning: [0x2e7d32, 0xf4f1e6], sign: signMaterial(factory, 'fruit', '台灣產地青果行', '#2e7d32', '#ffffff', 32, '花蓮大西瓜 關廟金鑽鳳梨') });
  // Three-step display running out past the pillars.
  const kinds = [[0xf28c1e, 0.075], [0xc62828, 0.07], [0x9ccc3c, 0.08], [0xf2d13a, 0.065], [0x7b1fa2, 0.055], [0xef9a4a, 0.08]];
  for (let row = 0; row < 3; row++) {
    const y = 0.38 + row * 0.3, z = D / 2 + 0.3 - row * 0.52;
    box(g, 2.5, 0.04, 0.5, wood(), -0.95, y, z);
    for (const x of [-2.1, 0.2]) box(g, 0.06, y - 0.1, 0.46, wood(), x, (y + 0.1) / 2, z);
    for (let c = 0; c < 4; c++) {
      const x = -1.86 + c * 0.61, [colour, r] = kinds[(row * 4 + c) % kinds.length];
      crate(g, x, y + 0.045, z, 0.56, 0.44, [0x1e88e5, 0xe53935, 0xfdd835, 0x43a047][(row + c) % 4]);
      if ((row * 4 + c) % 5 === 3) { for (let i = 0; i < 4; i++) pineapple(g, x - 0.15 + (i % 2) * 0.3, y + 0.08, z - 0.1 + Math.floor(i / 2) * 0.2); continue; }
      const m = paint(colour, 0.55);
      for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 2; iz++) ball(g, m, x - 0.17 + ix * 0.17, y + 0.15, z - 0.09 + iz * 0.18, r, r * 0.95, r, 6, 4);
      for (let ix = 0; ix < 2; ix++) ball(g, m, x - 0.085 + ix * 0.17, y + 0.26, z, r, r * 0.95, r, 6, 4);
    }
  }
  // Bananas and net bags of oranges hanging from a rail.
  rod(g, [-2.0, OPEN - 0.25, D / 2 - 0.25], [2.0, OPEN - 0.25, D / 2 - 0.25], 0.012, steel());
  for (let i = 0; i < 6; i++) {
    const x = -1.8 + i * 0.5;
    rod(g, [x, OPEN - 0.25, D / 2 - 0.25], [x, OPEN - 0.42, D / 2 - 0.25], 0.006, wood());
    if (i % 2) { ball(g, paint(0xf28c1e, 0.7), x, OPEN - 0.62, D / 2 - 0.25, 0.12, 0.2, 0.12, 7, 5); continue; }
    for (let b = 0; b < 5; b++) {
      const banana = part(g, cached('shop-banana', () => new THREE.TorusGeometry(0.14, 0.028, 4, 6, 1.9)), paint(0xf2d13a, 0.6), x - 0.1 + b * 0.05, OPEN - 0.5, D / 2 - 0.25);
      banana.rotation.set(0, Math.PI / 2 + (b - 2) * 0.22, -2.5);
    }
  }
  // Counter with a hanging scale, a cash tin and cut-fruit boxes.
  box(g, 1.2, 0.85, 0.55, paint(0x5d7f6a, 0.6), 1.45, 0.52, -0.3);
  box(g, 1.26, 0.04, 0.6, steel(), 1.45, 0.96, -0.3);
  cyl(g, paint(0xe53935, 0.5), 0.14, 0.14, 0.1, 1.2, 1.8, -0.3, 12).rotation.x = Math.PI / 2;
  cyl(g, white(), 0.12, 0.12, 0.105, 1.2, 1.8, -0.3, 12).rotation.x = Math.PI / 2;
  rod(g, [1.2, 1.94, -0.3], [1.2, OPEN + 0.26, -0.3], 0.008, steel());
  cyl(g, steel(), 0.17, 0.1, 0.07, 1.2, 1.5, -0.3, 10);
  for (const s of [-1, 1]) rod(g, [1.2 + s * 0.1, 1.7, -0.3], [1.2 + s * 0.15, 1.53, -0.3], 0.004, steel());
  box(g, 0.22, 0.12, 0.16, paint(0x2e7d32, 0.5, 0.3), 1.8, 1.04, -0.3);
  for (let i = 0; i < 3; i++) box(g, 0.2, 0.07, 0.14, paint([0xe53935, 0xf2d13a, 0x7cb342][i], 0.4), 1.2 + i * 0.22, 1.015, -0.12);
  // Cardboard boxes stacked at the back.
  for (const [x, y, z] of [[-1.5, 0.3, -0.95], [-0.9, 0.3, -1.0], [-1.2, 0.72, -0.98], [0.0, 0.3, -1.0]]) box(g, 0.56, 0.4, 0.42, paint(0xb08a5a, 0.9), x, y, z);
  // Watermelon pile on a pallet at the kerb side: the cushion riders bounce off.
  const melons = new THREE.Group();
  melons.name = 'watermelonPyramid';
  melons.position.set(0.9, 0.1, D / 2 + 0.2);
  box(melons, 1.3, 0.1, 1.0, wood(), 0, 0.05, 0);
  const rind = paint(0x1f6b2a, 0.45), stripe = paint(0x0f3d18, 0.45);
  const layers = [[[-0.42, -0.26], [0, -0.26], [0.42, -0.26], [-0.42, 0.26], [0, 0.26], [0.42, 0.26]], [[-0.21, 0], [0.21, 0]], [[0, 0]]];
  layers.forEach((layer, li) => layer.forEach(([x, z], i) => {
    const m = ball(melons, (li + i) % 2 ? rind : stripe, x, 0.3 + li * 0.3, z, 0.24, 0.2, 0.2, 10, 6);
    m.rotation.y = i * 0.7;
  }));
  ball(melons, paint(0xe53935, 0.5), 0.5, 0.2, 0.52, 0.2, 0.2, 0.03, 10, 6);        // a cut half shows the red
  bakePlain(melons);
  g.add(melons);
  g.userData.watermelonBumper = melons;
  return finish(g, [melons], 'fruitStall', 'fruitStall');
}

const GLOW = {};
const glow = colour => GLOW[colour] || (GLOW[colour] = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 1.6, roughness: 0.4 }));

// 24H 夾娃娃機旗艦店: a double-width unit, white and over-lit, five claw machines along the back, change machine, plush shelf.
export function createClawMachineArcadeModel(factory) {
  const sign = signMaterial(factory, 'claw', '24H 夾娃娃機旗艦店', '#ff007f', '#212121', 36, '保夾大滿貫・巨型珍珠奶茶抱枕・正版公仔');
  const g = shell({ width: 8.2, wall: 0xf4f2ee, trim: 0x2b2b30, floor: 0xe6e3dc, pillar: 0xf4f2ee, signBox: 0xff007f, sign });
  const Wd = 8.2, cabinetColours = [0xff4f9a, 0x29c5e6, 0xffd23f];
  // Neon tubes round the opening instead of an awning.
  box(g, Wd - 0.3, 0.05, 0.05, glow(0xff2d8a), 0, OPEN - 0.2, D / 2 + 0.02);
  for (const s of [-1, 1]) box(g, 0.05, OPEN - 0.3, 0.05, glow(0x21d4fd), s * (Wd / 2 - 0.3), (OPEN - 0.3) / 2 + 0.1, D / 2 + 0.02);
  const machines = [];
  for (let i = -2; i <= 2; i++) {
    const m = new THREE.Group(), colour = cabinetColours[Math.abs(i) % 3], body = paint(colour, 0.45);
    m.position.set(i * 1.42, 0.1, -D / 2 + 0.72);
    box(m, 0.98, 0.82, 0.9, body, 0, 0.41, 0, 0.03);                         // lower cabinet
    box(m, 0.5, 0.2, 0.02, dark(), 0.12, 0.34, 0.455);                       // prize door
    box(m, 0.86, 0.1, 0.24, paint(0x2b2b30, 0.5), 0, 0.87, 0.36).rotation.x = 0.3;   // control deck
    cyl(m, dark(), 0.014, 0.014, 0.13, -0.2, 0.97, 0.36, 6);
    ball(m, paint(0xe53935, 0.3), -0.2, 1.05, 0.36, 0.035);
    cyl(m, paint(0x43a047, 0.3), 0.04, 0.04, 0.03, 0.2, 0.93, 0.38, 10);
    box(m, 0.1, 0.14, 0.02, steel(), 0.36, 0.6, 0.455);                      // coin slot
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, 0.05, 1.05, 0.05, white(), sx * 0.465, 1.345, sz * 0.425);
    box(m, 0.96, 1.03, 0.02, paint(0xcfe9f5, 0.2), 0, 1.345, -0.43);         // mirrored back
    box(m, 0.98, 0.3, 0.9, body, 0, 2.02, 0, 0.03);                          // marquee
    box(m, 0.8, 0.16, 0.02, paint(0xfff6d5, 0.3), 0, 2.02, 0.455);
    // Gantry, claw and a heap of plush.
    box(m, 0.86, 0.03, 0.04, steel(), 0, 1.82, 0.05 * i);
    cyl(m, steel(), 0.008, 0.008, 0.3, 0.1 * i, 1.66, 0.05 * i, 5);
    for (let k = 0; k < 3; k++) rod(m, [0.1 * i, 1.52, 0.05 * i], [0.1 * i + Math.cos(k * 2.1) * 0.07, 1.4, 0.05 * i + Math.sin(k * 2.1) * 0.07], 0.008, steel());
    const plush = [0xffab91, 0xfff176, 0x81d4fa, 0xf48fb1, 0xa5d6a7, 0xce93d8];
    for (let k = 0; k < 6; k++) {
      const px = -0.3 + (k % 4) * 0.2, pz = -0.2 + Math.floor(k / 4) * 0.3 + (k % 2) * 0.06, c = paint(plush[(k + i + 6) % 6], 0.9);
      ball(m, c, px, 0.94, pz, 0.11, 0.1, 0.1);
      ball(m, c, px, 1.07, pz, 0.075);
    }
    bakePlain(m);
    g.add(m);
    machines.push(m);
  }
  // One sheet of glass across the fronts of all five prize boxes.
  const glass = part(g, new THREE.PlaneGeometry(1.42 * 4 + 0.98, 1.05), cached('shop-claw-glass', () => new THREE.MeshStandardMaterial({ color: 0xbfe6f2, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.6 })), 0, 1.445, -D / 2 + 0.72 + 0.43);
  glass.castShadow = false;
  // Change machine, plush wall shelf, a bin of prize bags and floor arrows.
  box(g, 0.6, 1.5, 0.4, paint(0x1565c0, 0.4), Wd / 2 - 0.5, 0.85, 0.5, 0.03);
  box(g, 0.02, 0.3, 0.26, paint(0xfff6d5, 0.3), Wd / 2 - 0.81, 1.25, 0.5);
  box(g, 0.02, 0.08, 0.2, dark(), Wd / 2 - 0.81, 0.85, 0.5);
  for (const y of [1.5, 2.0]) {
    box(g, 0.3, 0.03, 1.6, white(), -Wd / 2 + 0.3, y, 0.2);
    for (let k = 0; k < 5; k++) {
      const c = paint([0xffab91, 0x81d4fa, 0xfff176, 0xf48fb1, 0xa5d6a7][(k + (y > 1.8 ? 2 : 0)) % 5], 0.9);
      ball(g, c, -Wd / 2 + 0.3, y + 0.13, -0.45 + k * 0.33, 0.12, 0.115, 0.12);
      ball(g, c, -Wd / 2 + 0.3, y + 0.28, -0.45 + k * 0.33, 0.08);
    }
  }
  crate(g, -Wd / 2 + 0.5, 0.12, 0.95, 0.5, 0.4, 0xff4f9a);
  for (let k = 0; k < 4; k++) box(g, 0.3, 0.012, 0.12, paint(0xff4f9a, 0.6), -2.2 + k * 1.45, 0.107, 0.7);
  g.userData.machines = machines;
  return finish(g, machines, 'clawMachineArcade', 'clawMachineArcade');
}

// 古早味打彈珠: a night-market stall under a tarp, three sloped pinball tables, prize sausages and stools.
export function createPinballStallModel(factory) {
  const g = new THREE.Group();
  const w = 3.4, d = 2.2, h = 2.5, pole = steel();
  // Frame and striped tarp, higher at the front.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, pole, 0.022, 0.022, sz > 0 ? h : h - 0.3, sx * w / 2, (sz > 0 ? h : h - 0.3) / 2, sz * d / 2, 8);
  for (const sx of [-1, 1]) rod(g, [sx * w / 2, h - 0.3, -d / 2], [sx * w / 2, h, d / 2], 0.018, pole);
  for (const [z, y] of [[-d / 2, h - 0.3], [d / 2, h]]) rod(g, [-w / 2, y, z], [w / 2, y, z], 0.018, pole);
  const n = 8, sw = (w + 0.3) / n, slope = Math.atan2(0.3, d + 0.3), len = Math.hypot(0.3, d + 0.3);
  for (let i = 0; i < n; i++) {
    const tarp = box(g, sw, 0.02, len, paint(i % 2 ? 0xe53935 : 0xf6f1e4, 0.85), -w / 2 - 0.15 + sw * (i + 0.5), h - 0.13, 0);
    tarp.rotation.x = -slope;
    box(g, sw, 0.18, 0.02, paint(i % 2 ? 0xe53935 : 0xf6f1e4, 0.85), -w / 2 - 0.15 + sw * (i + 0.5), h - 0.08, d / 2 + 0.15);
  }
  board(g, signMaterial(factory, 'pinball', '古早味打彈珠', '#e53935', '#ffffff', 32, '連線送烤香腸 冬瓜茶'), 2.6, 0.62, 0, h - 0.5, d / 2 + 0.02);
  box(g, 2.7, 0.7, 0.03, wood(), 0, h - 0.5, d / 2 - 0.005);
  // Three tables: wooden cabinet, sloped playfield under a pane, brass pins, score board.
  const brass = paint(0xc9a227, 0.3, 0.8);
  for (let t = -1; t <= 1; t++) {
    const x = t * 1.05;
    box(g, 0.9, 0.78, 1.25, paint(0x7a5134, 0.75), x, 0.39, -0.05);
    const field = box(g, 0.82, 0.04, 1.2, paint([0x2e7d32, 0x1565c0, 0x6a1b9a][t + 1], 0.6), x, 0.9, -0.05); field.rotation.x = -0.2;
    for (const s of [-1, 1]) { const rail = box(g, 0.04, 0.1, 1.24, wood(), x + s * 0.43, 0.93, -0.05); rail.rotation.x = -0.2; }
    for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) {
      const pz = -0.5 + row * 0.24, px = x - 0.3 + col * 0.15 + (row % 2) * 0.07;
      cyl(g, brass, 0.012, 0.012, 0.06, px, 0.95 - pz * 0.2 - 0.01, pz - 0.05, 5);
    }
    for (let k = 0; k < 5; k++) box(g, 0.13, 0.03, 0.08, paint([0xffd23f, 0xe53935, 0xf6f1e4, 0x29c5e6, 0xff8a3d][k], 0.5), x - 0.3 + k * 0.15, 0.82, 0.5);
    box(g, 0.84, 0.4, 0.04, paint(0x2b2b30, 0.5), x, 1.25, -0.68);
    for (let k = 0; k < 6; k++) ball(g, paint(0xfff6d5, 0.3), x - 0.3 + k * 0.12, 1.36, -0.655, 0.022, 0.022, 0.012, 5, 4);
    stool(g, x, 0.95);
  }
  const plunger = new THREE.Mesh(cylGeo(0.022, 0.022, 0.3, 8), paint(0xe53935, 0.4));
  plunger.rotation.x = Math.PI / 2;
  plunger.position.set(1.05 + 0.38, 0.84, 0.66);
  plunger.name = 'pinballPlunger';
  g.add(plunger);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 1.8 }));
  lightBar.position.set(0, 1.5, -0.68);
  lightBar.name = 'pinballLightBar';
  g.add(lightBar);
  // Prize rail: sausages and bagged toys; bare bulbs on a wire; cash tin on a small table.
  rod(g, [-w / 2, h - 0.75, -d / 2 + 0.1], [w / 2, h - 0.75, -d / 2 + 0.1], 0.012, pole);
  for (let k = 0; k < 9; k++) {
    const x = -1.4 + k * 0.35;
    if (k % 3 === 1) { ball(g, paint([0xffab91, 0x81d4fa, 0xfff176][k % 3 + (k > 4 ? 1 : 0) - 1] ?? 0xf48fb1, 0.9), x, h - 0.95, -d / 2 + 0.1, 0.11, 0.13, 0.09); continue; }
    cyl(g, paint(0xb23b2a, 0.5), 0.03, 0.03, 0.26, x, h - 0.9, -d / 2 + 0.1, 6);
  }
  for (let k = 0; k < 5; k++) {
    const x = -1.4 + k * 0.7;
    cyl(g, dark(), 0.004, 0.004, 0.14, x, h - 0.2, d / 2 - 0.2, 4);
    ball(g, paint(0xfff1b8, 0.3), x, h - 0.3, d / 2 - 0.2, 0.045, 0.055, 0.045, 6, 5);
  }
  box(g, 0.5, 0.03, 0.4, paint(0xe9e6de, 0.4), w / 2 - 0.1, 0.75, 0.75);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, pole, 0.012, 0.012, 0.74, w / 2 - 0.1 + sx * 0.2, 0.37, 0.75 + sz * 0.15, 5);
  box(g, 0.24, 0.1, 0.16, paint(0x2e7d32, 0.5, 0.3), w / 2 - 0.1, 0.82, 0.75);
  g.userData = { type: 'pinballStall' };
  return finish(g, [plunger, lightBar], 'pinballStall', 'pinballStall');
}

// ---- Street carts -------------------------------------------------------
// A hawker's push cart: steel frame on two spoked wheels and a prop leg,
// coloured body panels with the sign on the front, stainless top, push
// handle, and a striped canopy with a bare bulb. Faces +Z, about 1.8 m long.
function cart(look) {
  const g = new THREE.Group(), L = look.length ?? 1.8, Dp = 0.82, top = 0.9;
  const body = paint(look.body, 0.6), frame = steel();
  box(g, L, 0.5, Dp, body, 0, top - 0.29, 0, 0.02);
  box(g, L + 0.06, 0.04, Dp + 0.06, frame, 0, top - 0.02, 0);
  box(g, L - 0.1, 0.03, Dp - 0.1, paint(0x4a4f55, 0.6), 0, 0.3, 0);                 // under-shelf
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.035, top - 0.3, 0.035, frame, sx * (L / 2 - 0.03), (top - 0.3) / 2 + 0.28 - 0.14, sz * (Dp / 2 - 0.03));
  board(g, look.sign, L - 0.16, 0.42, 0, top - 0.29, Dp / 2 + 0.012);
  // Wheels at the back third, prop leg at the front end.
  for (const sz of [-1, 1]) {
    const w = part(g, cached('shop-cart-wheel', () => new THREE.TorusGeometry(0.26, 0.03, 6, 16)), rubber(), -L * 0.22, 0.29, sz * (Dp / 2 + 0.05));
    for (let k = 0; k < 4; k++) { const spoke = box(g, 0.5, 0.012, 0.012, frame, -L * 0.22, 0.29, sz * (Dp / 2 + 0.05)); spoke.rotation.z = k * Math.PI / 4; }
    cyl(g, frame, 0.04, 0.04, 0.05, -L * 0.22, 0.29, sz * (Dp / 2 + 0.05), 8).rotation.x = Math.PI / 2;
    void w;
  }
  box(g, 0.04, 0.3, 0.04, frame, L / 2 - 0.12, 0.15, 0);
  box(g, 0.14, 0.02, 0.14, dark(), L / 2 - 0.12, 0.01, 0);
  // Push handle and a gas bottle on the shelf.
  for (const sz of [-1, 1]) rod(g, [-L / 2, top - 0.1, sz * 0.3], [-L / 2 - 0.3, top + 0.05, sz * 0.3], 0.016, frame);
  rod(g, [-L / 2 - 0.3, top + 0.05, -0.3], [-L / 2 - 0.3, top + 0.05, 0.3], 0.018, dark());
  if (look.gas !== false) {
    cyl(g, paint(0x8a9197, 0.5, 0.4), 0.13, 0.13, 0.36, L / 2 - 0.35, 0.5, -0.1, 10);
    ball(g, paint(0x8a9197, 0.5, 0.4), L / 2 - 0.35, 0.68, -0.1, 0.13, 0.07, 0.13, 8, 4);
    cyl(g, paint(0xb71c1c, 0.5), 0.03, 0.03, 0.06, L / 2 - 0.35, 0.77, -0.1, 6);
  }
  // Canopy on four posts, with a striped valance and a bulb.
  if (look.canopy) {
    const [a, b] = look.canopy.map(c => paint(c, 0.85)), ch = 2.05;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, frame, 0.014, 0.014, ch - top, sx * (L / 2 - 0.03), (ch + top) / 2, sz * (Dp / 2 - 0.03), 6);
    const n = 6, sw = (L + 0.3) / n;
    for (let i = 0; i < n; i++) {
      const x = -L / 2 - 0.15 + sw * (i + 0.5), strip = box(g, sw, 0.02, Dp + 0.5, i % 2 ? a : b, x, ch + 0.04, 0.08);
      strip.rotation.x = 0.1;
      box(g, sw, 0.13, 0.015, i % 2 ? a : b, x, ch - 0.06, Dp / 2 + 0.33);
    }
    cyl(g, dark(), 0.004, 0.004, 0.16, 0, ch - 0.08, 0.2, 4);
    ball(g, paint(0xfff1b8, 0.3), 0, ch - 0.2, 0.2, 0.045, 0.055, 0.045, 6, 5);
  }
  return { g, L, Dp, top };
}

// 黑糖剉冰: hand-cranked ice shaver, block of ice, topping tubs, bowls and the syrup pot.
export function createShavedIceStallModel(factory) {
  const { g, top } = cart({ body: 0x2e6f9e, canopy: [0x1e88e5, 0xf6f1e4], sign: signMaterial(factory, 'ice', '黑糖剉冰', '#d50000', '#ffd600', 32, '手工芋圓 仙草'), gas: false });
  const iron = paint(0x2f4f3a, 0.5, 0.4);
  // The shaver: cast frame, ice block clamped under the screw, blade bed, catch bowl.
  box(g, 0.34, 0.06, 0.3, iron, -0.45, top + 0.03, 0);
  for (const sz of [-1, 1]) box(g, 0.05, 0.62, 0.05, iron, -0.45, top + 0.34, sz * 0.13);
  box(g, 0.3, 0.06, 0.32, iron, -0.45, top + 0.66, 0);
  box(g, 0.24, 0.22, 0.22, paint(0xd8f1f8, 0.1, 0.2), -0.45, top + 0.36, 0, 0.02);
  cyl(g, steel(), 0.02, 0.02, 0.3, -0.45, top + 0.78, 0, 6);
  box(g, 0.3, 0.03, 0.26, steel(), -0.45, top + 0.22, 0);
  cyl(g, white(), 0.14, 0.09, 0.08, -0.45, top + 0.12, 0, 12);
  ball(g, white(), -0.45, top + 0.19, 0, 0.11, 0.08, 0.11, 8, 5);
  const wheel = new THREE.Mesh(cached('shop-ice-wheel', () => new THREE.TorusGeometry(0.15, 0.02, 6, 16)), iron);
  wheel.name = 'shavedIceWheel';
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(-0.66, top + 0.5, 0);
  wheel.castShadow = true;
  for (let k = 0; k < 2; k++) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.016), iron); spoke.rotation.z = k * Math.PI / 2; wheel.add(spoke); }
  g.add(wheel);
  // Topping tubs under a low glass guard, stacked bowls, syrup pot with ladle.
  const toppings = [0x7b3f1d, 0x2b2b2b, 0xc9a0dc, 0xd32f2f, 0x8bc34a, 0xf2d13a];
  toppings.forEach((c, i) => {
    const x = 0.02 + (i % 3) * 0.24, z = -0.16 + Math.floor(i / 3) * 0.26;
    box(g, 0.2, 0.1, 0.2, steel(), x, top + 0.05, z);
    box(g, 0.17, 0.02, 0.17, paint(c, 0.7), x, top + 0.1, z);
  });
  box(g, 0.78, 0.26, 0.015, paint(0xbfe1ee, 0.1, 0.3), 0.26, top + 0.2, 0.3);
  for (let i = 0; i < 4; i++) cyl(g, white(), 0.1, 0.06, 0.035, 0.74, top + 0.02 + i * 0.03, 0.2, 10);
  cyl(g, steel(), 0.11, 0.1, 0.18, 0.74, top + 0.09, -0.2, 12);
  rod(g, [0.74, top + 0.15, -0.2], [0.86, top + 0.36, -0.14], 0.01, steel());
  stool(g, 0.3, 0.95); stool(g, -0.4, 1.0);
  g.userData = { type: 'shavedIce', iceServed: false };
  bakePlain(g, [wheel]);
  g.name = 'shavedIceStall';
  return g;
}

// 萬丹紅豆餅 / 車輪餅: two round cast griddles of moulds that the vendor turns over the burners,
// batter jug and filling tubs, and a glass warmer of finished cakes under a heat lamp.
export function createWheelCakeCartModel(factory) {
  const { g, top } = cart({ body: 0x9c3b2e, canopy: [0xc62828, 0xf6f1e4], sign: signMaterial(factory, 'wheelcake', '萬丹紅豆餅', '#fff3e0', '#b71c1c', 34, '紅豆・奶油・芋頭・菜脯 現烤') });
  const iron = paint(0x2b2623, 0.55, 0.5), cake = paint(0xd9a25a, 0.75), batter = paint(0xf2dfa8, 0.6);
  const fillings = [0x6b1f1f, 0xf3e3a1, 0xb79ad1, 0x6b1f1f, 0xf3e3a1];
  const griddle = (x, name, spin) => {
    box(g, 0.56, 0.07, 0.56, steel(), x, top + 0.035, -0.02);                       // burner housing
    const plate = new THREE.Group();
    plate.name = name;
    plate.position.set(x, top + 0.07, -0.02);
    plate.rotation.y = spin;
    cyl(plate, iron, 0.27, 0.27, 0.05, 0, 0.025, 0, 16);
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7, r = i ? 0.17 : 0, mx = Math.cos(a) * r, mz = Math.sin(a) * r;
      cyl(plate, paint(0x1a1614, 0.6, 0.4), 0.062, 0.062, 0.012, mx, 0.052, mz, 10);            // mould
      if (i % 3 !== 1) cyl(plate, i % 2 ? cake : batter, 0.052, 0.052, 0.026, mx, 0.064, mz, 10);
      if (i % 3 === 2) cyl(plate, paint(fillings[i % 5], 0.7), 0.03, 0.03, 0.012, mx, 0.08, mz, 8);
    }
    g.add(plate);
    bakePlain(plate);
    return plate;
  };
  const griddleLeft = griddle(-0.52, 'wheelCakeGriddleLeft', 0), griddleRight = griddle(0.08, 'wheelCakeGriddleRight', 0.4);
  // Glass warmer with rows of finished cakes.
  const wx = 0.62;
  box(g, 0.42, 0.03, 0.5, steel(), wx, top + 0.015, -0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.015, 0.34, 0.015, steel(), wx + sx * 0.2, top + 0.2, -0.02 + sz * 0.24);
  box(g, 0.42, 0.02, 0.5, steel(), wx, top + 0.37, -0.02);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) for (let h = 0; h < 2 - r; h++) cyl(g, cake, 0.052, 0.052, 0.045, wx - 0.1 + r * 0.2, top + 0.055 + h * 0.047, -0.2 + c * 0.12, 10);
  // Batter jug, filling tubs with spoons, paper bags, oil brush.
  cyl(g, steel(), 0.07, 0.06, 0.2, -0.22, top + 0.1, 0.3, 10);
  rod(g, [-0.22, top + 0.18, 0.3], [-0.1, top + 0.26, 0.34], 0.012, steel());
  fillings.slice(0, 3).forEach((c, i) => {
    box(g, 0.16, 0.09, 0.14, steel(), -0.7 + i * 0.18, top + 0.045, 0.31);
    box(g, 0.13, 0.02, 0.11, paint(c, 0.7), -0.7 + i * 0.18, top + 0.09, 0.31);
  });
  for (let i = 0; i < 3; i++) box(g, 0.16, 0.006, 0.22, paint(0xf2ede0, 0.8), 0.2 + i * 0.01, top + 0.008 + i * 0.007, 0.3);
  stool(g, -1.3, -0.5);
  bakePlain(g, [griddleLeft, griddleRight]);
  // Warm lamp inside the case, and the price card on the glass.
  const heatLamp = part(g, new THREE.SphereGeometry(0.05, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffd180, emissive: 0xffa040, emissiveIntensity: 2.4, roughness: 0.4 }), wx, top + 0.31, -0.02);
  heatLamp.name = 'wheelCakeHeatLamp';
  heatLamp.castShadow = false;
  const pane = part(g, new THREE.BoxGeometry(0.42, 0.34, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xd9f0f4, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }), wx, top + 0.2, -0.02);
  pane.castShadow = false;
  g.userData = { type: 'wheelCake', griddleLeft, griddleRight, heatLamp };
  g.name = 'wheelCakeCart';
  return g;
}

// 石頭炭烤玉米: charcoal trough with turning corn, sauce tins and brush, raw cobs in a basket.
export function createBbqCornStallModel(factory) {
  const { g, top } = cart({ body: 0xb23b2a, canopy: [0xc62828, 0xf6f1e4], sign: signMaterial(factory, 'corn', '石頭炭烤玉米', '#ffffff', '#b71c1c', 32, '現烤珍珠玉米 獨門沙茶醬 素食可') });
  box(g, 0.95, 0.16, 0.42, dark(), -0.3, top + 0.08, 0);
  box(g, 0.87, 0.02, 0.34, paint(0xd84a1b, 0.6), -0.3, top + 0.15, 0);              // embers
  for (let i = 0; i < 7; i++) ball(g, paint(i % 2 ? 0x3a3a3a : 0x1f1f1f, 0.9), -0.68 + i * 0.125, top + 0.165, (i % 3 - 1) * 0.09, 0.045, 0.03, 0.045, 5, 4);
  const rotisserie = new THREE.Group();
  rotisserie.name = 'cornRotisserie';
  rotisserie.position.set(-0.3, top + 0.27, 0);
  for (let i = 0; i < 4; i++) {
    const x = -0.33 + i * 0.22, cob = cyl(rotisserie, paint(i % 2 ? 0xe0a526 : 0xc98a1a, 0.7), 0.035, 0.03, 0.2, x, 0, (i % 2 ? 0.07 : -0.07), 8);
    cob.rotation.z = Math.PI / 2;
    cyl(rotisserie, wood(), 0.006, 0.006, 0.34, x, 0, (i % 2 ? 0.07 : -0.07), 4).rotation.z = Math.PI / 2;
  }
  bakePlain(rotisserie);
  g.add(rotisserie);
  for (const sz of [-1, 1]) box(g, 0.95, 0.02, 0.02, steel(), -0.3, top + 0.27, sz * 0.2);
  // Sauce tins, brush, bagged corn and a basket of raw cobs.
  [0x5a2d0c, 0x8a1c1c, 0x3a2a12].forEach((c, i) => {
    cyl(g, steel(), 0.07, 0.07, 0.12, 0.4 + i * 0.17, top + 0.06, -0.2, 10);
    cyl(g, paint(c, 0.5), 0.062, 0.062, 0.01, 0.4 + i * 0.17, top + 0.122, -0.2, 10);
  });
  const brush = new THREE.Group();
  brush.name = 'bbqBrush';
  brush.position.set(0.4, top + 0.2, -0.2);
  rod(brush, [0, 0, 0], [0.1, 0.2, 0.05], 0.012, wood());
  box(brush, 0.04, 0.05, 0.03, paint(0xd9c59a, 0.9), 0, -0.02, 0);
  bakePlain(brush);
  g.add(brush);
  crate(g, 0.55, top + 0.01, 0.15, 0.5, 0.36, 0x8a6548);
  for (let i = 0; i < 5; i++) { const cob = cyl(g, paint(0xa8c256, 0.8), 0.045, 0.03, 0.26, 0.37 + i * 0.09, top + 0.12, 0.15, 6); cob.rotation.x = Math.PI / 2 - 0.2; }
  box(g, 0.02, 0.3, 0.2, paint(0xfff6d5, 0.5), 0.86, top + 0.15, 0.15);            // price card
  g.userData = { type: 'bbqCornStall', cornRotisserie: rotisserie, bbqBrush: brush };
  bakePlain(g, [rotisserie, brush]);
  g.name = 'bbqCornStall';
  return g;
}

// 白玉甘蔗原汁: roller press with a hand wheel, cane bundle, juice bottles on ice.
export function createSugarCaneCartModel(factory) {
  const { g, top } = cart({ body: 0x3f7d4e, canopy: [0x2e7d32, 0xf6f1e4], sign: signMaterial(factory, 'cane', '白玉甘蔗原汁', '#ffffff', '#1b5e20', 32, '現點現榨 產地直送 天然甘甜 生津解渴'), gas: false });
  // Press housing with the two rollers showing at the front.
  box(g, 0.5, 0.5, 0.4, paint(0x7c8790, 0.4, 0.5), -0.4, top + 0.25, -0.05, 0.02);
  box(g, 0.34, 0.2, 0.02, dark(), -0.4, top + 0.24, 0.155);
  for (const sy of [-1, 1]) cyl(g, steel(), 0.045, 0.045, 0.3, -0.4, top + 0.24 + sy * 0.05, 0.17, 10).rotation.z = Math.PI / 2;
  // The drive gear on the face of the press turns (TrafficSystem spins it about z).
  const gears = new THREE.Group();
  gears.name = 'caneGears';
  gears.position.set(-0.4, top + 0.42, 0.165);
  cyl(gears, paint(0x3b4046, 0.5, 0.5), 0.07, 0.07, 0.03, 0, 0, 0, 12).rotation.x = Math.PI / 2;
  for (let k = 0; k < 8; k++) { const tooth = box(gears, 0.03, 0.025, 0.03, paint(0x3b4046, 0.5, 0.5), Math.cos(k * Math.PI / 4) * 0.078, Math.sin(k * Math.PI / 4) * 0.078, 0); tooth.rotation.z = k * Math.PI / 4 + Math.PI / 2; }
  box(gears, 0.1, 0.02, 0.034, steel(), 0, 0, 0);
  bakePlain(gears);
  g.add(gears);
  const crank = part(g, cached('shop-cane-wheel', () => new THREE.TorusGeometry(0.17, 0.018, 6, 16)), paint(0xb71c1c, 0.4, 0.3), -0.68, top + 0.3, -0.05);
  crank.rotation.y = Math.PI / 2;
  box(g, 0.22, 0.03, 0.16, steel(), -0.4, top + 0.1, 0.24).rotation.x = 0.3;       // juice chute
  cyl(g, steel(), 0.1, 0.09, 0.16, -0.4, top + 0.08, 0.36, 10);                     // catch pail
  // Cane bundle leaning at the end, cut lengths on the top.
  const bundle = new THREE.Group();
  bundle.name = 'caneBundle';
  bundle.position.set(0.98, 0, -0.1);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07, cane = cyl(bundle, paint(i % 2 ? 0x8fae4a : 0xa9b85a, 0.7), 0.025, 0.028, 2.0, x, 1.0, z, 6);
    cane.rotation.z = -0.1;
    for (let k = 1; k < 5; k++) cyl(bundle, paint(0x5f7a2c, 0.7), 0.03, 0.03, 0.02, x + (0.4 * k - 1.0) * 0.1, 0.4 * k, z, 6);
  }
  for (const y of [0.5, 1.5]) cyl(bundle, paint(0xc62828, 0.6), 0.11, 0.11, 0.03, 0, y, 0, 8);
  bakePlain(bundle);
  g.add(bundle);
  for (let i = 0; i < 4; i++) cyl(g, paint(0xa9b85a, 0.7), 0.026, 0.026, 0.42, 0.0, top + 0.03 + (i > 1 ? 0.05 : 0), -0.2 + (i % 2) * 0.06, 6).rotation.z = Math.PI / 2;
  // Ice chest of bottled juice and paper cups.
  box(g, 0.5, 0.2, 0.36, paint(0xe8f1f4, 0.4), 0.5, top + 0.1, 0.1);
  for (let i = 0; i < 6; i++) {
    cyl(g, paint(0xcdd88a, 0.3), 0.035, 0.035, 0.18, 0.33 + (i % 3) * 0.16, top + 0.25, 0.02 + Math.floor(i / 3) * 0.16, 6);
    cyl(g, paint(0x2e7d32, 0.5), 0.02, 0.02, 0.03, 0.33 + (i % 3) * 0.16, top + 0.355, 0.02 + Math.floor(i / 3) * 0.16, 6);
  }
  for (let i = 0; i < 3; i++) cyl(g, white(), 0.045, 0.035, 0.22, 0.1, top + 0.11, 0.26, 8);
  g.userData = { type: 'sugarCaneCart', caneGears: gears, caneBundle: bundle };
  bakePlain(g, [gears, bundle]);
  g.name = 'sugarCaneCart';
  return g;
}

// 香腸伯炭烤香腸: charcoal grill of sausages, strings of garlic, and the dice bowl for 十八仔.
export function createSausageCartModel(factory) {
  const { g, top, L } = cart({ body: 0xc62828, canopy: [0xf2c230, 0xc62828], sign: signMaterial(factory, 'sausage', '香腸伯炭烤香腸', '#d32f2f', '#ffd600', 32, '黑豬肉古早味 免費附大蒜 十八仔打香腸') });
  box(g, 0.9, 0.14, 0.4, dark(), -0.32, top + 0.07, 0);
  box(g, 0.82, 0.02, 0.32, paint(0xd84a1b, 0.6), -0.32, top + 0.13, 0);
  for (let i = 0; i < 9; i++) cyl(g, steel(), 0.005, 0.005, 0.4, -0.7 + i * 0.095, top + 0.16, 0, 4).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const s = cyl(g, paint(i % 2 ? 0x9c2f22 : 0xb23b2a, 0.5), 0.028, 0.028, 0.24, -0.64 + i * 0.13, top + 0.19, (i % 2 ? 0.04 : -0.04), 6);
    s.rotation.x = Math.PI / 2;
  }
  // Raw sausages hanging from the canopy rail.
  rod(g, [-L / 2 + 0.1, 1.9, -0.3], [L / 2 - 0.1, 1.9, -0.3], 0.01, steel());
  for (let i = 0; i < 8; i++) cyl(g, paint(0xc65a4a, 0.5), 0.026, 0.026, 0.22, -0.7 + i * 0.2, 1.77, -0.3, 6);
  const garlic = new THREE.Group();
  garlic.name = 'rawGarlicBunch';
  garlic.position.set(0.72, 1.9, 0.25);
  for (let i = 0; i < 7; i++) ball(garlic, paint(0xf3efe2, 0.7), (i % 2 ? 0.04 : -0.04), -0.08 - i * 0.07, (i % 3 - 1) * 0.02, 0.045, 0.04, 0.045, 6, 4);
  cyl(garlic, paint(0xb9a878, 0.8), 0.008, 0.008, 0.56, 0, -0.28, 0, 4);
  bakePlain(garlic);
  g.add(garlic);
  const diceBowl = new THREE.Group();
  diceBowl.name = 'diceBowl';
  diceBowl.position.set(0.45, top, 0.12);
  cyl(diceBowl, white(), 0.13, 0.07, 0.07, 0, 0.035, 0, 12);
  cyl(diceBowl, paint(0x1565c0, 0.5), 0.132, 0.132, 0.012, 0, 0.07, 0, 12);
  for (let i = 0; i < 3; i++) box(diceBowl, 0.03, 0.03, 0.03, white(), -0.03 + i * 0.03, 0.055, (i % 2) * 0.03 - 0.015).rotation.y = i * 0.6;
  bakePlain(diceBowl);
  g.add(diceBowl);
  // Peeled garlic dish, sauce bottles, bag hook.
  cyl(g, white(), 0.08, 0.05, 0.03, 0.72, top + 0.015, 0.2, 10);
  for (let i = 0; i < 5; i++) ball(g, paint(0xf3efe2, 0.7), 0.7 + (i % 3) * 0.02, top + 0.045, 0.19 + (i % 2) * 0.025, 0.018, 0.014, 0.018, 5, 4);
  bottleRow(g, 0.3, 0.74, top, -0.25, [0x3e2723, 0xb71c1c, 0xf2c230], 0.11);
  g.userData = { type: 'sausageCart', garlic, rawGarlicBunch: garlic, diceBowl };
  bakePlain(g, [garlic, diceBowl]);
  g.name = 'sausageCart';
  return g;
}

// A pitch under a steel-pole tent: four posts, a striped roof sloping to the
// back, a valance and a string of bulbs along the front. Faces +Z.
function tent(g, w, d, h, colours) {
  const [a, b] = colours.map(c => paint(c, 0.85)), frame = steel();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, frame, 0.022, 0.022, h + (sz > 0 ? 0.12 : -0.12), sx * (w / 2 - 0.05), (h + (sz > 0 ? 0.12 : -0.12)) / 2, sz * (d / 2 - 0.05), 6);
  const n = 8, sw = (w + 0.3) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 - 0.15 + sw * (i + 0.5), strip = box(g, sw, 0.025, d + 0.4, i % 2 ? a : b, x, h + 0.02, 0);
    strip.rotation.x = -0.1;
    box(g, sw, 0.16, 0.015, i % 2 ? a : b, x, h + 0.05, d / 2 + 0.2);
  }
  rod(g, [-w / 2, h - 0.12, d / 2 - 0.05], [w / 2, h - 0.12, d / 2 - 0.05], 0.004, dark());
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.55) ball(g, paint(0xfff1b8, 0.3), x, h - 0.19, d / 2 - 0.05, 0.045, 0.055, 0.045, 6, 4);
}

// 夜市套圈圈: stepped stand of beer bottles with the golden cat on top, prizes,
// a low rail with ring buckets, under a striped tent.
export function createRingTossStallModel(factory) {
  const g = new THREE.Group(), W = 4.2, D = 2.4;
  tent(g, W, D, 2.45, [0xc62828, 0xf2c230]);
  board(g, signMaterial(factory, 'ringtoss', '夜市傳統套圈圈', '#ffd600', '#c62828', 34, '一桶五十・神準套中特獎金貓！'), 3.6, 0.6, 0, 2.95, D / 2 + 0.16);
  box(g, 3.7, 0.68, 0.05, paint(0x7a1414, 0.7), 0, 2.95, D / 2 + 0.13);
  box(g, W - 0.2, 0.02, D - 0.2, paint(0xa32222, 0.9), 0, 0.01, 0);                 // ground sheet
  const cloth = paint(0xb23b2a, 0.85), glass = paint(0x2e7d32, 0.18, 0.25), gold = paint(0xe2b53a, 0.25, 0.7);
  const tiers = 4, bottles = [];
  for (let t = 0; t < tiers; t++) {
    const z = 0.35 - t * 0.42, y = 0.16 + t * 0.2;
    box(g, W - 0.5, y, 0.42, cloth, 0, y / 2, z);
    box(g, W - 0.5, 0.02, 0.42, wood(), 0, y + 0.01, z);
    for (let col = -3; col <= 3; col++) {
      if (t === tiers - 1 && Math.abs(col) <= 1) continue;
      const x = col * 0.52, marker = new THREE.Object3D();
      marker.position.set(x, y + 0.02, z);
      g.add(marker);
      bottles.push(marker);
      cyl(g, glass, 0.045, 0.045, 0.2, x, y + 0.12, z, 6);
      cyl(g, glass, 0.017, 0.04, 0.1, x, y + 0.27, z, 6);
      cyl(g, gold, 0.02, 0.02, 0.02, x, y + 0.33, z, 6);
    }
  }
  // The grand prize: a golden beckoning cat on the top step.
  const grandPrize = new THREE.Group();
  grandPrize.name = 'ringTossGrandPrize';
  grandPrize.position.set(0, 0.16 + (tiers - 1) * 0.2 + 0.02, 0.35 - (tiers - 1) * 0.42);
  ball(grandPrize, gold, 0, 0.2, 0, 0.2, 0.2, 0.17, 10, 7);
  ball(grandPrize, gold, 0, 0.48, 0.02, 0.16, 0.14, 0.14, 10, 7);
  for (const sx of [-1, 1]) cyl(grandPrize, gold, 0.001, 0.05, 0.1, sx * 0.09, 0.63, 0.02, 4);
  rod(grandPrize, [0.16, 0.3, 0.06], [0.2, 0.56, 0.1], 0.04, gold);
  box(grandPrize, 0.14, 0.1, 0.02, paint(0xc62828, 0.6), 0, 0.2, 0.165);
  bakePlain(grandPrize);
  g.add(grandPrize);
  // Boxed prizes and soft toys on the lower steps.
  [[-1.85, 0, 0x1e88e5], [1.85, 0, 0xf2c230], [-1.85, 2, 0xe91e63], [1.85, 2, 0x43a047]].forEach(([x, t, c]) => {
    box(g, 0.26, 0.3, 0.2, paint(c, 0.6), x, 0.16 + t * 0.2 + 0.17, 0.35 - t * 0.42, 0.01);
  });
  // Front rail with ring buckets, the stall keeper's stool and cash tin.
  for (const y of [0.45, 0.8]) rod(g, [-W / 2 + 0.05, y, D / 2 - 0.05], [W / 2 - 0.05, y, D / 2 - 0.05], 0.016, steel());
  for (const x of [-1.05, 0, 1.05]) cyl(g, steel(), 0.016, 0.016, 0.8, x, 0.4, D / 2 - 0.05, 6);
  const plastic = paint(0xe53935, 0.55);
  for (const x of [-1.5, -0.5, 0.6, 1.5]) {
    cyl(g, plastic, 0.15, 0.12, 0.22, x, 0.92, D / 2 - 0.05, 10);
    for (let k = 0; k < 3; k++) part(g, cached('shop-toss-ring', () => new THREE.TorusGeometry(0.1, 0.012, 5, 12)), paint([0xfdd835, 0x1e88e5, 0xf3f1ea][k], 0.5), x, 1.04 + k * 0.022, D / 2 - 0.05).rotation.x = Math.PI / 2;
  }
  for (let k = 0; k < 4; k++) part(g, cached('shop-toss-ring', () => new THREE.TorusGeometry(0.1, 0.012, 5, 12)), paint(0xfdd835, 0.5), -1.2 + k * 0.75, 0.035, 0.75 + (k % 2) * 0.12).rotation.x = Math.PI / 2;
  stool(g, W / 2 - 0.4, 0.8, 0x1e63b5);
  g.userData = { bottles, grandPrize };
  bakePlain(g, [grandPrize]);
  g.name = 'ringTossStall';
  return g;
}

// 雨衣阿姨: folding table of bagged raincoats under a market umbrella, with
// one-piece raincoats on a hanging rail and boxes of stock.
export function createRaincoatVendorModel(factory) {
  const g = new THREE.Group(), frame = steel();
  // Folding table with a plastic cover and the sign hung on its front.
  box(g, 1.8, 0.04, 0.8, paint(0xe9e2d2, 0.6), 0, 0.74, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [sx * 0.8, 0.72, sz * 0.32], [sx * 0.62, 0, -sz * 0.32], 0.014, frame);
  box(g, 1.72, 0.5, 0.012, paint(0xbf360c, 0.7), 0, 0.46, 0.405);
  board(g, signMaterial(factory, 'raincoat', '雨衣阿姨專賣', '#ffffff', '#e65100', 32, '雙拉鍊一件式雨衣 防暴雨鞋套 機車專用'), 1.6, 0.45, 0, 0.47, 0.413);
  const cloth = [0xfdd835, 0x0288d1, 0xe91e63, 0x43a047, 0xf3f1ea];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2 + ((i + j) % 2); k++) {
    box(g, 0.36, 0.05, 0.26, paint(cloth[(i + j * 2 + k) % 5], 0.35), -0.63 + i * 0.42, 0.79 + k * 0.052, -0.17 + j * 0.34);
  }
  // Market umbrella: weighted base, pole, eight alternating panels, ribs.
  cyl(g, paint(0x8a8f94, 0.8), 0.24, 0.26, 0.1, -0.2, 0.05, -0.62, 10);
  cyl(g, frame, 0.022, 0.022, 2.5, -0.2, 1.3, -0.62, 6);
  const panelGeo = cached('shop-umbrella-panel', () => {
    const r = 1.55, a = Math.PI / 8, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.42, 0, Math.sin(-a) * r, 0, Math.cos(-a) * r, Math.sin(a) * r, 0, Math.cos(a) * r,
      Math.sin(-a) * r, 0, Math.cos(-a) * r, Math.sin(-a) * r, -0.1, Math.cos(-a) * r, Math.sin(a) * r, -0.1, Math.cos(a) * r,
      Math.sin(-a) * r, 0, Math.cos(-a) * r, Math.sin(a) * r, -0.1, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r], 3));
    geo.computeVertexNormals();
    return geo;
  });
  for (let i = 0; i < 8; i++) {
    const m = paint(i % 2 ? 0x0277bd : 0xf3f1ea, 0.8);
    m.side = THREE.DoubleSide;
    part(g, panelGeo, m, -0.2, 2.2, -0.62).rotation.y = i * Math.PI / 4;
    const a = i * Math.PI / 4 + Math.PI / 8;
    rod(g, [-0.2, 2.6, -0.62], [-0.2 + Math.sin(a) * 1.55, 2.19, -0.62 + Math.cos(a) * 1.55], 0.008, frame);
  }
  // Hanging rail of one-piece raincoats (the yellow one is the famous one).
  const display = new THREE.Group();
  display.name = 'yellowRaincoatDisplay';
  display.position.set(1.7, 0, -0.15);
  for (const sx of [-1, 1]) { cyl(display, frame, 0.016, 0.016, 1.85, sx * 0.62, 0.925, 0, 6); box(display, 0.04, 0.03, 0.4, frame, sx * 0.62, 0.015, 0); }
  rod(display, [-0.62, 1.83, 0], [0.62, 1.83, 0], 0.014, frame);
  [0xfdd835, 0x0288d1, 0xe91e63].forEach((c, i) => {
    const x = -0.38 + i * 0.38, m = paint(c, 0.3);
    const coat = cyl(display, m, 0.15, 0.27, 1.05, x, 1.1, 0, 8);
    coat.scale.z = 0.28;
    for (const s of [-1, 1]) rod(display, [x + s * 0.12, 1.58, 0], [x + s * 0.2, 1.05, 0.02], 0.045, m);
    ball(display, m, x, 1.7, 0, 0.1, 0.12, 0.08, 7, 5);
    box(display, 0.012, 0.9, 0.01, paint(0xf3f1ea, 0.5), x, 1.12, 0.078);              // zip
    rod(display, [x, 1.83, 0], [x, 1.78, 0], 0.006, dark());
  });
  bakePlain(display);
  g.add(display);
  // Stock boxes, shoe covers in a basket and the auntie's stool.
  box(g, 0.5, 0.36, 0.4, paint(0xb08a5a, 0.85), -1.25, 0.18, -0.1, 0.01);
  box(g, 0.44, 0.3, 0.36, paint(0xb08a5a, 0.85), -1.22, 0.51, -0.12, 0.01);
  crate(g, -1.25, 0, 0.45, 0.46, 0.34, 0x1e63b5);
  for (let i = 0; i < 4; i++) box(g, 0.18, 0.05, 0.24, paint(cloth[i], 0.35), -1.34 + (i % 2) * 0.2, 0.2 + Math.floor(i / 2) * 0.05, 0.45);
  stool(g, 0.3, -0.75, 0xc62828);
  g.userData = { type: 'raincoatVendor', raincoatDisplay: display };
  bakePlain(g, [display]);
  g.name = 'raincoatVendor';
  return g;
}

// ---- Betel-nut booths ---------------------------------------------------
const NEON = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
// Neon tubing: the plain-painted pieces of `build` merged into one unlit mesh.
function neon(parent, build, name) {
  const tubes = new THREE.Group();
  build(tubes);
  bakePlain(tubes);
  tubes.traverse(o => { if (o.isMesh) { o.material = NEON; o.castShadow = false; } });
  if (name) tubes.name = name;
  parent.add(tubes);
  return tubes;
}
const tube = (g, a, b, colour, r = 0.022) => rod(g, a, b, r, paint(colour, 0.8));

// The glass booth every provincial road has: plinth, aluminium frame with a
// kick panel, one glass envelope, flat roof with an AC unit, a serving shelf
// at the front window, a lit sign box on the roof edge and neon round the
// eaves. Faces +Z. Returns the inner floor height.
function betelBooth(g, factory, look) {
  const { W, D, H, plinth = 0.12 } = look, alu = paint(look.frame ?? 0xd9dee2, 0.3, 0.7), y0 = plinth;
  box(g, W + 0.2, plinth, D + 0.2, paint(0xb9b6ae, 0.85), 0, plinth / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.08, H, 0.08, alu, sx * (W / 2 - 0.04), y0 + H / 2, sz * (D / 2 - 0.04));
  for (const [w, d, x, z] of [[W, 0.06, 0, D / 2 - 0.03], [W, 0.06, 0, -D / 2 + 0.03], [0.06, D, W / 2 - 0.03, 0], [0.06, D, -W / 2 + 0.03, 0]]) {
    box(g, w, 0.08, d, alu, x, y0 + H - 0.04, z);
    box(g, w, 0.06, d, alu, x, y0 + 0.5, z);
    box(g, Math.max(w - 0.04, 0.02), 0.5, Math.max(d - 0.04, 0.02), paint(look.panel ?? 0xeef1f2, 0.5), x, y0 + 0.25, z);
  }
  box(g, W - 0.12, 0.02, D - 0.12, paint(0x8f9aa0, 0.6), 0, y0 + 0.01, 0);           // floor
  // Front mullions either side of the serving window, and the back wall poster panel.
  for (const sx of [-1, 1]) box(g, 0.05, H - 0.5, 0.05, alu, sx * W * 0.22, y0 + 0.5 + (H - 0.5) / 2, D / 2 - 0.03);
  box(g, W - 0.2, H - 0.7, 0.03, paint(look.back ?? 0xf6f1e4, 0.7), 0, y0 + 0.5 + (H - 0.6) / 2, -D / 2 + 0.07);
  part(g, new THREE.BoxGeometry(W - 0.1, H - 0.62, D - 0.1), cached('shop-betel-glass', () => new THREE.MeshStandardMaterial({ color: 0xbfe6f2, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.6, depthWrite: false })), 0, y0 + 0.56 + (H - 0.62) / 2, 0);
  box(g, W * 0.44, 0.03, 0.34, alu, 0, y0 + 1.02, D / 2 + 0.12);                      // serving shelf
  // Roof slab, AC unit and water tank.
  box(g, W + 0.3, 0.1, D + 0.3, paint(0xe8e6e0, 0.7), 0, y0 + H + 0.05, 0);
  box(g, 0.7, 0.32, 0.36, paint(0xdfe3e6, 0.5), -W / 2 + 0.55, y0 + H + 0.26, -D / 2 + 0.4, 0.02);
  box(g, 0.02, 0.24, 0.28, dark(), -W / 2 + 0.91, y0 + H + 0.26, -D / 2 + 0.4);
  // Sign box on the front roof edge.
  const sw = W - 0.2, sy = y0 + H + 0.1 + look.signH / 2;
  box(g, sw + 0.08, look.signH + 0.08, 0.16, paint(look.signBox, 0.5), 0, sy, D / 2 + 0.05);
  board(g, look.sign, sw, look.signH, 0, sy, D / 2 + 0.135);
  const [c1, c2] = look.neon;
  neon(g, t => {
    const e = y0 + H + 0.02, x = W / 2 + 0.16, z = D / 2 + 0.16;
    tube(t, [-x, e, z], [x, e, z], c1); tube(t, [-x, e, -z], [-x, e, z], c1); tube(t, [x, e, -z], [x, e, z], c1);
    for (const sx of [-1, 1]) tube(t, [sx * (W / 2 - 0.04), y0 + 0.56, D / 2 + 0.02], [sx * (W / 2 - 0.04), y0 + H - 0.1, D / 2 + 0.02], c2);
    const a = sw / 2 + 0.06, b = look.signH / 2 + 0.06, zz = D / 2 + 0.15;
    tube(t, [-a, sy - b, zz], [a, sy - b, zz], c2, 0.016); tube(t, [-a, sy + b, zz], [a, sy + b, zz], c2, 0.016);
    tube(t, [-a, sy - b, zz], [-a, sy + b, zz], c2, 0.016); tube(t, [a, sy - b, zz], [a, sy + b, zz], c2, 0.016);
  });
  return y0;
}

// Counter with a glass top, the seller on a stool, shelves of cartons.
function betelInterior(g, y0, W, D, shirt) {
  box(g, W * 0.5, 0.86, 0.5, white(), -W * 0.05, y0 + 0.43, D / 2 - 0.42, 0.01);
  box(g, W * 0.5 + 0.04, 0.03, 0.54, paint(0xc7dfe6, 0.15, 0.3), -W * 0.05, y0 + 0.875, D / 2 - 0.42);
  // Seller: seated behind the counter.
  const skin = paint(0xe2b594, 0.7), x = -W * 0.12, z = D / 2 - 0.95;
  cyl(g, steel(), 0.15, 0.15, 0.04, x, y0 + 0.62, z, 10);
  cyl(g, steel(), 0.02, 0.02, 0.6, x, y0 + 0.3, z, 6);
  ball(g, paint(shirt, 0.7), x, y0 + 1.0, z, 0.19, 0.3, 0.14, 8, 6);
  ball(g, paint(0x2f3542, 0.7), x, y0 + 0.7, z + 0.08, 0.2, 0.1, 0.22, 8, 5);
  for (const s of [-1, 1]) rod(g, [x + s * 0.2, y0 + 1.2, z], [x + s * 0.24, y0 + 0.93, z + 0.3], 0.045, paint(shirt, 0.7));
  ball(g, skin, x, y0 + 1.42, z, 0.11, 0.125, 0.115, 9, 7);
  ball(g, paint(0x1c1a19, 0.6), x, y0 + 1.46, z - 0.025, 0.118, 0.12, 0.115, 9, 6);
  box(g, 0.05, 0.3, 0.05, paint(0x1c1a19, 0.6), x, y0 + 1.25, z - 0.1);               // ponytail
  // Shelves of cigarette cartons and tins on the back wall.
  const packs = [0xc62828, 0xf3f1ea, 0x1e63b5, 0xf2c230, 0x2e7d32, 0x212121];
  for (let r = 0; r < 3; r++) {
    box(g, W * 0.6, 0.025, 0.2, white(), -W * 0.1, y0 + 1.25 + r * 0.32, -D / 2 + 0.2);
    for (let i = 0; i < Math.floor(W * 0.6 / 0.17); i++) box(g, 0.14, 0.2 + ((i + r) % 3) * 0.03, 0.12, paint(packs[(i * 2 + r) % 6], 0.5), -W * 0.1 - W * 0.3 + 0.1 + i * 0.17, y0 + 1.37 + r * 0.32 + ((i + r) % 3) * 0.015, -D / 2 + 0.2);
  }
}

function betelBoxes(g, x, y, z) {
  const boxes = new THREE.Group();
  boxes.name = 'betelNutBoxes';
  boxes.position.set(x, y, z);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) box(boxes, 0.1, 0.045, 0.14, paint((i + k) % 2 ? 0x2e7d32 : 0xd32f2f, 0.4), -0.18 + i * 0.12, 0.023 + k * 0.047, 0);
  box(boxes, 0.24, 0.02, 0.2, steel(), 0.42, 0.01, 0);
  for (let i = 0; i < 6; i++) ball(boxes, paint(0x4c8a2a, 0.5), 0.35 + (i % 3) * 0.07, 0.04, -0.04 + Math.floor(i / 3) * 0.08, 0.028, 0.02, 0.035, 6, 4);
  bakePlain(boxes);
  g.add(boxes);
  return boxes;
}

function drinkFridge(g, x, y, z, name = 'drinkFridge') {
  const fridge = new THREE.Group();
  fridge.name = name;
  fridge.position.set(x, y, z);
  box(fridge, 0.6, 1.7, 0.55, white(), 0, 0, 0, 0.015);
  box(fridge, 0.5, 1.3, 0.02, paint(0x18262c, 0.3), 0, -0.05, 0.27);
  box(fridge, 0.6, 0.22, 0.02, paint(0x0288d1, 0.5), 0, 0.73, 0.28);
  box(fridge, 0.02, 0.5, 0.03, steel(), 0.22, -0.05, 0.3);
  const cans = [0x5d4037, 0xfdd835, 0x26c6da, 0xd32f2f, 0x2e7d32];
  for (let r = 0; r < 4; r++) {
    box(fridge, 0.48, 0.015, 0.02, steel(), 0, -0.62 + r * 0.31, 0.285);
    for (let i = 0; i < 5; i++) cyl(fridge, paint(cans[(i + r) % 5], 0.3, 0.3), 0.035, 0.035, 0.17, -0.19 + i * 0.095, -0.52 + r * 0.31, 0.285, 6);
  }
  bakePlain(fridge);
  g.add(fridge);
  return fridge;
}

// Spinning neon wheel: lies in the XY plane and turns about z.
function neonWheel(g, name, x, y, z, colours, r = 0.62) {
  const wheel = neon(g, t => {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      tube(t, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], colours[i % colours.length], 0.02);
      ball(t, paint(colours[(i + 1) % colours.length], 0.8), Math.cos(a) * r, Math.sin(a) * r, 0, 0.05, 0.05, 0.03, 6, 4);
    }
    cyl(t, paint(colours[0], 0.8), 0.1, 0.1, 0.05, 0, 0, 0, 10).rotation.x = Math.PI / 2;
  }, name);
  wheel.position.set(x, y, z);
  rod(g, [x, y, z - 0.06], [x, y - r - 0.3, z - 0.06], 0.025, steel());
  return wheel;
}

// 雙子星檳榔攤: roadside booth with the 結冰水 nitro bottle floating beside it.
export function createBetelNutKioskModel(factory) {
  const g = new THREE.Group(), W = 2.8, D = 2.2, H = 2.5;
  const y0 = betelBooth(g, factory, { W, D, H, frame: 0x2faa6a, signH: 0.72, signBox: 0x8e1111, neon: [0x39ff88, 0xff3b6b], sign: signMaterial(factory, 'betel', '雙子星檳榔', '#d50000', '#00e5ff', 32, '幼齒包葉 結冰水') });
  betelInterior(g, y0, W, D, 0xe8527a);
  const boxes = betelBoxes(g, -0.45, y0 + 0.89, D / 2 - 0.42);
  const fridge = drinkFridge(g, 0.95, y0 + 0.85, -0.2);
  const wheel = neonWheel(g, 'peacockNeon', 0, y0 + H + 1.58, D / 2 - 0.1, [0xff1744, 0x00e5ff, 0x76ff03, 0xffd600, 0xd500f9]);
  // Crates of bottled drinks stacked outside.
  crate(g, -W / 2 - 0.4, 0, 0.5, 0.46, 0.34, 0xc62828);
  crate(g, -W / 2 - 0.4, 0.3, 0.5, 0.46, 0.34, 0xf2c230);
  // Floating pickup: a frosted bottle of iced water (TrafficSystem bobs and spins it).
  const bottle = new THREE.Group();
  bottle.name = 'nitroBottle';
  bottle.position.set(2.4, 1.1, 1.6);   // out over the kerb lane, where a passing rider can take it
  const ice = cached('shop-betel-ice', () => new THREE.MeshStandardMaterial({ color: 0x40c4ff, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.85, emissive: 0x00e5ff, emissiveIntensity: 0.6 }));
  part(bottle, cached('shop-betel-bottle', () => new THREE.LatheGeometry([[0, -0.4], [0.2, -0.4], [0.21, 0.12], [0.16, 0.26], [0.08, 0.34], [0.08, 0.42], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 12)), ice, 0, 0, 0);
  cyl(bottle, paint(0x0288d1, 0.5), 0.095, 0.095, 0.1, 0, 0.46, 0, 10);
  const ring = part(bottle, cached('shop-betel-ring', () => new THREE.RingGeometry(0.35, 0.5, 16)), cached('shop-betel-ringmat', () => new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide })), 0, -0.4, 0);
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = false;
  g.add(bottle);
  g.userData = { type: 'betelNutKiosk' };
  bakePlain(g, [boxes, fridge, wheel, bottle]);
  return g;
}

// 雙子星檳榔旗艦玻璃屋: the big corner booth with the chest freezer of iced water out front.
export function createBetelNutGlassKioskModel(factory) {
  const g = new THREE.Group(), W = 4.2, D = 3.0, H = 2.5;
  const y0 = betelBooth(g, factory, { W, D, H, plinth: 0.22, signH: 0.78, signBox: 0x7a0f4a, neon: [0x21d4fd, 0xff2d8a], sign: signMaterial(factory, 'betelGlass', '雙子星檳榔', '#ff1493', '#00e5ff', 32, '特級包葉・結冰水・蠻牛保力達') });
  betelInterior(g, y0, W, D, 0x7e57c2);
  const boxes = betelBoxes(g, -0.6, y0 + 0.89, D / 2 - 0.42);
  const fridge = drinkFridge(g, 1.55, y0 + 0.85, -0.5);
  const fridge2 = drinkFridge(g, 0.9, y0 + 0.85, -0.5, 'drinkFridge2');
  const fan = neonWheel(g, 'betelNutNeonFan', 0, y0 + H + 1.72, D / 2 + 0.05, [0xff2d8a, 0x21d4fd], 0.7);
  // Chest freezer of iced water on the plinth edge, with a few bottles on its lid.
  const cooler = new THREE.Group();
  cooler.name = 'frozenWaterCooler';
  cooler.position.set(W / 2 + 0.55, 0.45, D / 2 - 0.5);
  box(cooler, 0.7, 0.9, 1.1, paint(0xeef3f5, 0.4), 0, 0, 0, 0.03);
  box(cooler, 0.72, 0.05, 1.12, paint(0x0288d1, 0.4), 0, 0.47, 0);
  box(cooler, 0.02, 0.4, 0.8, paint(0x0288d1, 0.5), 0.36, 0.05, 0);
  for (let i = 0; i < 3; i++) { cyl(cooler, paint(0x7fd6f5, 0.15, 0.2), 0.045, 0.045, 0.2, -0.1 + (i % 2) * 0.2, 0.6, -0.3 + i * 0.25, 8); cyl(cooler, paint(0x0288d1, 0.5), 0.025, 0.025, 0.04, -0.1 + (i % 2) * 0.2, 0.72, -0.3 + i * 0.25, 6); }
  bakePlain(cooler);
  g.add(cooler);
  // Step up to the window, stacked crates, a parasol-less stool for waiting customers.
  box(g, 1.2, 0.11, 0.4, paint(0xb9b6ae, 0.85), 0, 0.055, D / 2 + 0.3);
  crate(g, -W / 2 - 0.45, 0, 0.6, 0.46, 0.34, 0x1e63b5);
  crate(g, -W / 2 - 0.45, 0.3, 0.6, 0.46, 0.34, 0xc62828);
  crate(g, -W / 2 - 0.45, 0, 0.1, 0.46, 0.34, 0xf2c230);
  bakePlain(g, [boxes, fridge, fridge2, fan, cooler]);
  g.name = 'betelNutKiosk';
  return g;
}

// ---- Night-market food carts -------------------------------------------
const STALLS = [
  { key: 'nmSausage', body: 0xc62828, canopy: [0xc62828, 0xf2c230], sign: ['炭烤香腸', '#d50000', '#ffeb3b', 36, '純手工 高粱酒'] },
  { key: 'nmSweetPotato', body: 0xef8f1c, canopy: [0xef8f1c, 0xf6f1e4], sign: ['現炸地瓜球', '#ff8f00', '#ffffff', 34, '大包50 小包30'] },
  { key: 'nmTofu', body: 0x8e2c5a, canopy: [0xc2185b, 0xf6f1e4], sign: ['深坑臭豆腐', '#c2185b', '#ffffff', 32, '現炸鹽酥雞 九層塔'] },
  { key: 'nmNoodle', body: 0x6d4c33, canopy: [0xb71c1c, 0xf2c230], sign: ['老牌擔仔麵', '#d50000', '#ffeb3b', 34, '度小月高湯 切仔麵'] }
];
// Deep fryer: square oil tank with a draining rack beside it.
function fryer(g, x, top, food, n) {
  box(g, 0.56, 0.2, 0.46, steel(), x, top + 0.1, 0);
  box(g, 0.5, 0.01, 0.4, paint(0xb8791c, 0.25, 0.3), x, top + 0.19, 0);
  for (let i = 0; i < n; i++) food(x - 0.18 + (i % 4) * 0.12, top + 0.2, -0.12 + Math.floor(i / 4) * 0.12, i);
  rod(g, [x + 0.1, top + 0.24, 0.1], [x + 0.36, top + 0.4, 0.3], 0.01, steel());              // skimmer handle
  cyl(g, steel(), 0.08, 0.06, 0.03, x + 0.08, top + 0.23, 0.08, 8);
}

// 夜市攤車: 0 grilled sausage, 1 sweet-potato balls, 2 stinky tofu, 3 danzai noodles.
export function createNightMarketStallModel(factory, type = 0) {
  const look = STALLS[((type % 4) + 4) % 4], kind = STALLS.indexOf(look);
  const { g, top } = cart({ body: look.body, canopy: look.canopy, sign: signMaterial(factory, look.key, ...look.sign), gas: kind !== 0 });
  const keep = [];
  if (kind === 0) {
    box(g, 0.9, 0.14, 0.4, dark(), -0.32, top + 0.07, 0);
    box(g, 0.82, 0.02, 0.32, paint(0xd84a1b, 0.6), -0.32, top + 0.13, 0);
    for (let i = 0; i < 9; i++) cyl(g, steel(), 0.005, 0.005, 0.4, -0.7 + i * 0.095, top + 0.16, 0, 4).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) cyl(g, paint(i % 2 ? 0x9c2f22 : 0xb23b2a, 0.5), 0.028, 0.028, 0.24, -0.64 + i * 0.13, top + 0.19, i % 2 ? 0.04 : -0.04, 6).rotation.x = Math.PI / 2;
    // 十八啦: four dice in a porcelain bowl.
    const dice = new THREE.Group();
    dice.name = 'sibalaDiceGroup';
    dice.position.set(0.5, top, 0.12);
    cyl(dice, white(), 0.14, 0.07, 0.08, 0, 0.04, 0, 12);
    cyl(dice, paint(0x1565c0, 0.5), 0.142, 0.142, 0.012, 0, 0.08, 0, 12);
    for (let i = 0; i < 4; i++) { const d = box(dice, 0.035, 0.035, 0.035, white(), -0.04 + (i % 2) * 0.08, 0.07, -0.04 + Math.floor(i / 2) * 0.08); d.rotation.set(i * 0.4, i * 0.7, 0); box(dice, 0.012, 0.004, 0.012, paint(0xd50000, 0.5), d.position.x, 0.09, d.position.z); }
    bakePlain(dice);
    g.add(dice);
    keep.push(dice);
    bottleRow(g, 0.3, 0.74, top, -0.25, [0x3e2723, 0xb71c1c, 0xf2c230], 0.11);
  } else if (kind === 1) {
    fryer(g, -0.4, top, (x, y, z, i) => ball(g, paint(i % 3 ? 0xe8a72c : 0xd8901a, 0.6), x, y + 0.01, z, 0.045, 0.045, 0.045, 6, 4), 11);
    // Draining tray heaped with balls, paper bags, sugar shaker.
    box(g, 0.5, 0.06, 0.4, steel(), 0.3, top + 0.03, -0.05);
    for (let i = 0; i < 14; i++) ball(g, paint(i % 2 ? 0xe8a72c : 0xf0b94a, 0.6), 0.12 + (i % 5) * 0.09, top + 0.09 + (i > 9 ? 0.07 : 0), -0.18 + (Math.floor(i / 5) % 2) * 0.13 + (i > 9 ? 0.06 : 0), 0.045, 0.045, 0.045, 6, 4);
    for (let i = 0; i < 3; i++) box(g, 0.11, 0.2, 0.07, paint(0xd9c39a, 0.9), 0.68, top + 0.1, -0.22 + i * 0.13);
    cyl(g, steel(), 0.035, 0.04, 0.12, 0.68, top + 0.06, 0.22, 8);
  } else if (kind === 2) {
    fryer(g, -0.4, top, (x, y, z, i) => box(g, 0.07, 0.04, 0.07, paint(i % 2 ? 0xc99a3c : 0xb98428, 0.7), x, y + 0.01, z), 10);
    // Fried tofu on a tray, pickled cabbage tub, sauce pots.
    box(g, 0.44, 0.03, 0.34, steel(), 0.25, top + 0.015, 0.12);
    for (let i = 0; i < 9; i++) box(g, 0.08, 0.05, 0.08, paint(i % 2 ? 0xc99a3c : 0xd4a94a, 0.7), 0.1 + (i % 3) * 0.13, top + 0.055, 0.02 + Math.floor(i / 3) * 0.1);
    cyl(g, paint(0xd8dde0, 0.2, 0.3), 0.13, 0.11, 0.2, 0.3, top + 0.1, -0.24, 10);
    cyl(g, paint(0xd9d6a2, 0.8), 0.12, 0.12, 0.01, 0.3, top + 0.2, -0.24, 10);
    for (let i = 0; i < 2; i++) { cyl(g, steel(), 0.06, 0.06, 0.1, 0.62 + i * 0.14, top + 0.05, -0.24, 8); cyl(g, paint(i ? 0x8a1c1c : 0x3a2412, 0.5), 0.052, 0.052, 0.01, 0.62 + i * 0.14, top + 0.102, -0.24, 8); }
    for (let i = 0; i < 4; i++) cyl(g, white(), 0.085, 0.05, 0.03, 0.7, top + 0.015 + i * 0.025, 0.2, 8);
  } else {
    // Stock pot on the burner, noodle baskets on its rim, bowls and toppings.
    cyl(g, steel(), 0.2, 0.2, 0.34, -0.42, top + 0.17, 0, 12);
    cyl(g, paint(0xb98b4a, 0.4), 0.185, 0.185, 0.01, -0.42, top + 0.335, 0, 12);
    for (const s of [-1, 1]) { cyl(g, steel(), 0.055, 0.04, 0.09, -0.42 + s * 0.1, top + 0.36, 0.08, 8); rod(g, [-0.42 + s * 0.1, top + 0.4, 0.08], [-0.42 + s * 0.2, top + 0.52, 0.3], 0.008, wood()); }
    for (let i = 0; i < 6; i++) { cyl(g, white(), 0.075, 0.04, 0.05, 0.02 + (i % 3) * 0.17, top + 0.025 + Math.floor(i / 3) * 0.04, 0.2, 8); }
    [0x3a2412, 0x7cae3f, 0xe9dfc4, 0xb23b2a].forEach((c, i) => { box(g, 0.16, 0.08, 0.16, steel(), 0.02 + i * 0.18, top + 0.04, -0.2); box(g, 0.13, 0.01, 0.13, paint(c, 0.7), 0.02 + i * 0.18, top + 0.082, -0.2); });
    stool(g, 0.2, 0.95); stool(g, 0.75, 1.0);
    // The red paper lantern every danzai stall hangs out.
    const lantern = new THREE.Group();
    lantern.name = 'danzaiLantern';
    lantern.position.set(0.75, 1.72, 0.38);
    ball(lantern, paint(0xc62828, 0.6), 0, 0, 0, 0.14, 0.17, 0.14, 10, 6);
    for (const s of [-1, 1]) cyl(lantern, paint(0x2a2118, 0.6), 0.06, 0.06, 0.03, 0, s * 0.17, 0, 8);
    box(lantern, 0.012, 0.2, 0.09, paint(0xf2c230, 0.6), 0, 0, 0.14);
    cyl(lantern, dark(), 0.004, 0.004, 0.16, 0, 0.26, 0, 4);
    bakePlain(lantern);
    g.add(lantern);
    keep.push(lantern);
  }
  // Rising steam over the cooking end (TrafficSystem lifts, fades and recycles each puff).
  const steam = new THREE.Group();
  steam.name = 'stallSteamGroup';
  steam.position.set(-0.4, 1.25, 0);
  const steamPuffs = [];
  for (let p = 0; p < 4; p++) {
    const puff = new THREE.Mesh(cached('shop-steam-puff', () => new THREE.SphereGeometry(0.14, 7, 5)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    puff.position.set((Math.random() - 0.5) * 0.35, p * 0.28, (Math.random() - 0.5) * 0.3);
    puff.userData = { baseY: 0, speed: 0.35 + Math.random() * 0.25 };
    steam.add(puff);
    steamPuffs.push(puff);
  }
  g.add(steam);
  g.userData = { type: 'marketStall', stallType: kind, steamPuffs };
  bakePlain(g, [...keep, steam]);
  g.name = 'marketStall';
  return g;
}

// ---- Roadside enforcement ----------------------------------------------
// 測速照相: galvanised pole with a hazard band, the stainless camera cabinet
// with its lens and flash windows, and the warning plate below. Faces +Z.
export function createSpeedCameraModel(factory) {
  const g = new THREE.Group(), galv = paint(0x9aa3a8, 0.45, 0.6), cabinet = paint(0xd5dadd, 0.3, 0.7);
  cyl(g, paint(0xb9b6ae, 0.85), 0.32, 0.36, 0.14, 0, 0.07, 0, 10);                    // concrete footing
  cyl(g, galv, 0.085, 0.1, 3.7, 0, 1.99, 0, 10);
  for (let i = 0; i < 4; i++) cyl(g, paint(i % 2 ? 0x1c1c1c : 0xf2c230, 0.6), 0.104, 0.106, 0.18, 0, 0.3 + i * 0.18, 0, 10);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; cyl(g, dark(), 0.02, 0.02, 0.03, Math.cos(a) * 0.24, 0.155, Math.sin(a) * 0.24, 6); }
  // Cabinet on a bracket, with a rain hood.
  box(g, 0.3, 0.06, 0.3, galv, 0, 3.86, 0);
  box(g, 0.52, 0.62, 0.42, cabinet, 0, 4.2, 0, 0.02);
  box(g, 0.58, 0.03, 0.56, cabinet, 0, 4.53, 0.06);
  box(g, 0.4, 0.26, 0.012, paint(0x10161a, 0.15, 0.3), 0, 4.3, 0.212);                // lens window
  cyl(g, paint(0x05080a, 0.1, 0.5), 0.07, 0.07, 0.03, -0.08, 4.3, 0.222, 12).rotation.x = Math.PI / 2;
  cyl(g, paint(0x27343c, 0.1, 0.5), 0.035, 0.035, 0.034, -0.08, 4.3, 0.224, 10).rotation.x = Math.PI / 2;
  box(g, 0.4, 0.14, 0.012, paint(0xe9edf0, 0.2, 0.2), 0, 4.02, 0.212);                // flash window
  box(g, 0.012, 0.3, 0.2, dark(), 0.262, 4.2, 0);                                     // door hinge side
  cyl(g, dark(), 0.015, 0.015, 0.5, 0.18, 4.75, -0.12, 5);                            // antenna
  box(g, 0.14, 0.1, 0.02, paint(0x263238, 0.4), 0.14, 4.3, 0.215);                    // radar patch
  // Warning plate facing oncoming riders.
  box(g, 0.74, 0.58, 0.02, galv, 0, 3.2, 0.1);
  board(g, signMaterial(factory, 'speedcam', '前有測速', '#ffeb3b', '#d50000', 36, '限速 60'), 0.7, 0.54, 0, 3.2, 0.112);
  for (const y of [3.05, 3.35]) box(g, 0.05, 0.04, 0.12, galv, 0, y, 0.05);
  const flash = part(g, cached('shop-cam-flash', () => new THREE.PlaneGeometry(0.4, 0.14)), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 0, 4.02, 0.222);
  flash.name = 'flashMesh';
  flash.castShadow = false;
  flash.visible = false;
  g.userData = { type: 'speedCamera', flashed: false };
  bakePlain(g, [flash]);
  return g;
}

function cone(g, x, z) {
  box(g, 0.3, 0.03, 0.3, paint(0x1c1c1c, 0.8), x, 0.015, z);
  cyl(g, paint(0xf4511e, 0.6), 0.03, 0.12, 0.56, x, 0.31, z, 8);
  cyl(g, white(), 0.062, 0.082, 0.1, x, 0.36, z, 8);
}

// Traffic officer: navy uniform, fluorescent vest with reflective bands, white-topped cap.
// The baton arm is its own group (`batonArmPivot`) so it can be waved.
function policeOfficer(g, x, z, ry = 0) {
  const officer = new THREE.Group();
  officer.name = 'policeOfficer';
  officer.position.set(x, 0, z);
  officer.rotation.y = ry;
  const navy = paint(0x1c2550, 0.7), vest = paint(0xd8f032, 0.6), skin = paint(0xe2b594, 0.7), band = paint(0xf3f3ee, 0.3);
  for (const s of [-1, 1]) { rod(officer, [s * 0.09, 0.86, 0], [s * 0.1, 0.08, 0], 0.07, navy); box(officer, 0.11, 0.08, 0.26, dark(), s * 0.1, 0.04, 0.04); }
  ball(officer, navy, 0, 0.9, 0, 0.19, 0.13, 0.13, 8, 5);
  ball(officer, vest, 0, 1.2, 0, 0.21, 0.3, 0.145, 10, 7);
  for (const y of [1.08, 1.27]) cyl(officer, band, 0.205 - (y > 1.2 ? 0.012 : 0), 0.207, 0.04, 0, y, 0, 10).scale.z = 0.7;
  box(officer, 0.3, 0.05, 0.02, navy, 0, 0.93, 0.125);
  rod(officer, [-0.22, 1.4, 0], [-0.27, 1.0, 0.03], 0.05, navy);                       // left arm at rest
  ball(officer, skin, -0.275, 0.95, 0.035, 0.045, 0.055, 0.045, 6, 4);
  cyl(officer, skin, 0.05, 0.055, 0.08, 0, 1.5, 0, 8);
  ball(officer, skin, 0, 1.63, 0, 0.105, 0.12, 0.11, 10, 7);
  ball(officer, paint(0x1c1a19, 0.6), 0, 1.65, -0.02, 0.108, 0.1, 0.108, 8, 5);
  cyl(officer, navy, 0.118, 0.112, 0.05, 0, 1.72, 0, 12);
  cyl(officer, white(), 0.15, 0.125, 0.05, 0, 1.765, 0, 12);
  box(officer, 0.16, 0.012, 0.09, dark(), 0, 1.7, 0.13);
  box(officer, 0.035, 0.04, 0.01, paint(0xe2b53a, 0.3, 0.7), 0, 1.75, 0.135);
  box(officer, 0.1, 0.14, 0.05, dark(), 0.2, 0.95, 0.06);                              // radio / ticket pouch
  // Baton arm: TrafficSystem swings this pivot about z.
  const arm = new THREE.Group();
  arm.name = 'batonArmPivot';
  arm.position.set(0.26, 1.38, 0);
  rod(arm, [0, 0, 0], [0.02, -0.42, 0.06], 0.05, navy);
  ball(arm, skin, 0.02, -0.46, 0.07, 0.045, 0.055, 0.045, 6, 4);
  bakePlain(arm);
  const baton = part(arm, cached('shop-baton', () => new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8)), cached('shop-baton-mat', () => new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 2.2 })), 0.02, -0.6, 0.3);
  baton.name = 'trafficBaton';
  baton.rotation.x = Math.PI / 3;
  officer.add(arm);
  bakePlain(officer, [arm]);
  g.add(officer);
  return officer;
}

// 酒測臨檢站: the patrol car with its lightbar running, an officer in a
// reflective vest waving a baton, the checkpoint board and a line of cones.
export function createPoliceCheckpointModel(factory) {
  const g = new THREE.Group();
  const cruiser = factory.createPolicePatrolCar();
  g.add(cruiser);
  const officer = policeOfficer(g, -2.5, 1.0);
  // Checkpoint board on a folding stand, with a flashing-lamp housing on top.
  const post = steel();
  for (const s of [-1, 1]) { rod(g, [-2.5 + s * 0.55, 1.25, -1.0], [-2.5 + s * 0.6, 0, -0.78], 0.018, post); rod(g, [-2.5 + s * 0.55, 1.25, -1.0], [-2.5 + s * 0.6, 0, -1.22], 0.018, post); }
  box(g, 1.3, 0.72, 0.03, paint(0xb71c1c, 0.6), -2.5, 0.9, -1.0);
  board(g, signMaterial(factory, 'checkpoint', '酒測臨檢', '#d50000', '#ffffff', 32, '停車受檢 違者重罰'), 1.22, 0.64, -2.5, 0.9, -0.983);
  box(g, 0.16, 0.12, 0.1, paint(0xf2c230, 0.5), -2.5, 1.33, -1.0);
  // Cones tapering the lane toward the officer, and a breathalyser table.
  for (let i = 0; i < 5; i++) cone(g, -1.5 - i * 0.28, 4.2 - i * 0.9);
  box(g, 0.8, 0.03, 0.5, white(), -3.3, 0.74, 0.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [-3.3 + sx * 0.36, 0.73, 0.2 + sz * 0.2], [-3.3 + sx * 0.3, 0, 0.2 - sz * 0.2], 0.012, post);
  box(g, 0.16, 0.06, 0.1, dark(), -3.4, 0.785, 0.2);
  box(g, 0.22, 0.02, 0.3, paint(0x1e63b5, 0.6), -3.1, 0.765, 0.2);
  g.userData = { type: 'policeCheckpoint' };
  bakePlain(g, [cruiser, officer]);
  return g;
}

export { cart as shopCart, cyl as shopCyl, ball as shopBall, board as shopBoard, signMaterial as shopSign, steel, dark, white, wood };

// 路口酒測站: a small roadside breath-test point. Board on a folding stand
// with two beacon lamps, an officer, a table with the tester and cones.
export function createSobrietyCheckpointModel(factory) {
  const g = new THREE.Group(), post = steel();
  for (const s of [-1, 1]) { rod(g, [s * 0.62, 1.2, 0], [s * 0.66, 0, 0.2], 0.018, post); rod(g, [s * 0.62, 1.2, 0], [s * 0.66, 0, -0.2], 0.018, post); }
  box(g, 1.44, 0.74, 0.03, paint(0x0d3c78, 0.6), 0, 0.85, 0);
  board(g, signMaterial(factory, 'sobriety', '酒測臨檢', '#1565c0', '#ffffff', 34, '停車受檢 POLICE'), 1.36, 0.66, 0, 0.85, 0.017);
  box(g, 0.7, 0.07, 0.12, dark(), 0, 1.25, 0);
  const lamp = cached('shop-sobriety-lamp', () => new THREE.SphereGeometry(0.07, 8, 6));
  const redLed = part(g, lamp, new THREE.MeshBasicMaterial({ color: 0xff1744, toneMapped: false }), -0.25, 1.33, 0);
  const blueLed = part(g, lamp, new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false }), 0.25, 1.33, 0);
  redLed.castShadow = blueLed.castShadow = false;
  const beaconLight = new THREE.PointLight(0x00e5ff, 2.5, 12);
  beaconLight.position.set(0, 1.35, 0);
  g.add(beaconLight);
  const officer = policeOfficer(g, 1.35, 0.25, -0.3);
  box(g, 0.7, 0.03, 0.45, white(), -1.35, 0.74, -0.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [-1.35 + sx * 0.3, 0.73, -0.1 + sz * 0.18], [-1.35 + sx * 0.26, 0, -0.1 - sz * 0.18], 0.012, post);
  box(g, 0.16, 0.06, 0.1, dark(), -1.45, 0.785, -0.1);
  box(g, 0.2, 0.02, 0.28, paint(0x1e63b5, 0.6), -1.2, 0.765, -0.1);
  for (const x of [-1.8, -0.9, 0.9, 1.8]) cone(g, x, 0.75);
  g.userData = { beaconLight, redLed, blueLed, timer: 0 };
  bakePlain(g, [officer, redLed, blueLed]);
  g.name = 'sobrietyCheckpoint';
  return g;
}
