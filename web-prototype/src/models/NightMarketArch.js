import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';
import { shopCart, shopCyl as cyl, shopBall as ball, shopSign, steel, dark } from './ShopModels.js';
import { performer } from './FestivalModels.js';

// 觀光夜市牌樓: the palace-style gateway that marks the mouth of a tourist night market. Two red
// columns on stone drums stand on the pavements either side of the street; a painted beam carries
// a row of lanterns, a lit name plaque that reads from both directions, and three glazed-tile
// roofs with swallowtail ridges (the middle one a tier higher). The street runs through along z;
// the span is along x. A fried-chicken cart stands on the pavement beside the east column.

export const ARCH_HALF_SPAN = 7.1;   // column centres, either side of a 12 m street
const BEAM_Y = 6.1;                  // underside of the main beam: lorries and buses pass under

// A double-pitch tiled roof centred on (cx, y), ridge along x, with brackets under the eaves.
function roof(g, cx, y, w, look, d = 2.5, rise = 0.62) {
  const half = d / 2, slope = Math.hypot(half, rise), tilt = Math.atan2(rise, half);
  // Bracket band (斗拱) under the eaves: alternating blue and green blocks on a red plate.
  box(g, w - 0.5, 0.3, 0.86, look.red, cx, y - 0.2, 0);
  const n = Math.round((w - 0.6) / 0.5);
  for (let i = 0; i < n; i++) {
    const x = cx - (w - 0.6) / 2 + (i + 0.5) * (w - 0.6) / n;
    for (const s of [-1, 1]) {
      box(g, 0.22, 0.14, 0.3, i % 2 ? look.blue : look.green, x, y - 0.24, s * 0.52);
      box(g, 0.3, 0.1, 0.42, look.gold, x, y - 0.1, s * 0.62);
    }
  }
  for (const s of [-1, 1]) {
    const panel = box(g, w, 0.07, slope, look.tile, cx, y + rise / 2, s * half / 2);
    panel.rotation.x = s * tilt;
    const ribs = Math.round(w / 0.42);
    for (let r = 0; r <= ribs; r++) {
      const rib = part(g, new THREE.CylinderGeometry(0.055, 0.055, slope, 5), look.tileDark, cx - w / 2 + r * w / ribs, y + rise / 2 + 0.05, s * half / 2);
      rib.rotation.x = Math.PI / 2 + s * tilt;
    }
    box(g, w + 0.04, 0.1, 0.07, look.green, cx, y - 0.01, s * (half - 0.02));                       // eave board
    for (let r = 0; r <= ribs; r++) part(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), look.gold, cx - w / 2 + r * w / ribs, y + 0.02, s * (half + 0.02)).rotation.x = Math.PI / 2;
  }
  // Ridge with a glazed band, sweeping up into swallowtails at both ends.
  box(g, w - 0.3, 0.26, 0.2, look.white, cx, y + rise + 0.1, 0);
  box(g, w - 0.9, 0.12, 0.22, look.green, cx, y + rise + 0.1, 0);
  for (const s of [-1, 1]) {
    let x = cx + s * (w / 2 - 0.15), yy = y + rise + 0.1, a = 0;
    for (let k = 0; k < 5; k++) {
      a += 0.24;
      const len = 0.46 - k * 0.05, seg = box(g, len, 0.24 - k * 0.04, 0.18 - k * 0.025, look.white, x + s * Math.cos(a) * len / 2, yy + Math.sin(a) * len / 2, 0);
      seg.rotation.z = s * a;
      x += s * Math.cos(a) * len; yy += Math.sin(a) * len;
    }
    // Gable end closed in red.
    box(g, 0.06, rise * 0.7, d * 0.55, look.red, cx + s * (w / 2 - 0.05), y + rise * 0.4, 0);
  }
}

function chickenStall(factory) {
  const { g, top, L } = shopCart({ body: 0xe65100, length: 2.0, canopy: [0xffd21f, 0xd32f2f], sign: shopSign(factory, 'shilinChicken', '豪大大香酥雞排', '#ffffff', '#e65100', 30, '外酥內嫩 特調胡椒鹽 現炸噴香') });
  g.name = 'shilinChickenStall';
  // Deep fryer with a basket, and a glass warming case with the day's cutlets.
  box(g, 0.74, 0.2, 0.56, steel(), -0.5, top + 0.1, 0);
  box(g, 0.64, 0.02, 0.46, paint(0xd58a12, 0.25, 0.3), -0.5, top + 0.195, 0);
  rod(g, [-0.5, top + 0.22, 0.2], [-0.5, top + 0.42, 0.36], 0.012, steel());
  box(g, 0.3, 0.1, 0.24, paint(0x6f757a, 0.5, 0.6), -0.5, top + 0.2, 0.05);
  box(g, 0.8, 0.03, 0.5, steel(), 0.45, top + 0.02, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.02, 0.42, 0.02, steel(), 0.45 + sx * 0.39, top + 0.22, sz * 0.24);
  box(g, 0.8, 0.02, 0.5, steel(), 0.45, top + 0.44, 0);
  const rack = new THREE.Group();
  rack.name = 'cutletRack';
  rack.position.set(0.45, top + 0.1, 0);
  for (let i = 0; i < 6; i++) rod(rack, [-0.34, 0, -0.2 + i * 0.08], [0.34, 0, -0.2 + i * 0.08], 0.006, steel());
  const crisp = [0xd87d27, 0xc96f1f, 0xe08a30];
  for (let i = 0; i < 5; i++) {
    const c = ball(rack, paint(crisp[i % 3], 0.9), -0.24 + i * 0.12, 0.05 + (i % 2) * 0.035, (i % 2 ? 0.07 : -0.06), 0.17, 0.028, 0.12, 8, 4);
    c.rotation.set(0.1, i * 0.7, 0.16);
  }
  bakePlain(rack);
  g.add(rack);
  // Pepper shakers, a stack of paper bags, tongs and the price board on a pole.
  for (let i = 0; i < 2; i++) { cyl(g, steel(), 0.035, 0.035, 0.11, 0.02 + i * 0.1, top + 0.075, 0.26, 8); cyl(g, paint(i ? 0xc62828 : 0x2e7d32, 0.5), 0.037, 0.037, 0.02, 0.02 + i * 0.1, top + 0.14, 0.26, 8); }
  for (let i = 0; i < 5; i++) box(g, 0.2, 0.012, 0.28, paint(i % 2 ? 0xf6f1e4 : 0xfbe9c8, 0.9), 0.82, top + 0.026 + i * 0.012, -0.22).rotation.y = i * 0.05;
  rod(g, [-0.2, top + 0.03, 0.3], [0.0, top + 0.03, 0.34], 0.008, steel());
  // The cook behind the cart, in an apron and a cap.
  performer(g, { x: -0.1, z: -0.78, ry: 0, top: 0xf5f5f5, pants: 0x37474f, hands: [[-0.3, 1.05, 0.3], [0.24, 1.0, 0.32]], sash: 0xd32f2f });
  box(g, 0.24, 0.05, 0.24, paint(0xd32f2f, 0.7), -0.1, 1.76, -0.78);
  // A queue post with the number sign and a waste bin beside the cart.
  cyl(g, paint(0x455a64, 0.6), 0.2, 0.17, 0.55, L / 2 + 0.5, 0.275, 0.1, 10);
  cyl(g, dark(), 0.205, 0.205, 0.03, L / 2 + 0.5, 0.56, 0.1, 10);
  g.userData = { type: 'shilinChickenStall', cutletRack: rack };
  bakePlain(g, [rack]);
  return g;
}

export function createNightMarketArchwayModel(factory) {
  const arch = new THREE.Group();
  arch.name = 'shilinNightMarketArchway';
  const look = {
    red: paint(0xb3201c, 0.55), gold: paint(0xe0a81c, 0.4, 0.45), tile: paint(0xe08a1e, 0.45, 0.1), tileDark: paint(0xc26d12, 0.5, 0.1),
    green: paint(0x1f7a55, 0.4, 0.15), blue: paint(0x1b4f9c, 0.5), white: paint(0xf1ece0, 0.7)
  };
  const stone = paint(0xa5a299, 0.9), stoneDark = paint(0x7f7c74, 0.9);
  const S = ARCH_HALF_SPAN, beamH = 0.75, beamTop = BEAM_Y + beamH;

  for (const s of [-1, 1]) {
    const x = s * S;
    // Stone footing and drum, red shaft with gold rings, a square cap under the beam.
    box(arch, 1.5, 0.22, 1.5, stoneDark, x, 0.11, 0);
    box(arch, 1.2, 0.5, 1.2, stone, x, 0.47, 0);
    part(arch, new THREE.CylinderGeometry(0.5, 0.58, 0.55, 14), stone, x, 0.99, 0);
    part(arch, new THREE.CylinderGeometry(0.4, 0.44, BEAM_Y - 1.26, 14), look.red, x, (BEAM_Y + 1.26) / 2, 0);
    for (const y of [1.36, 4.9, BEAM_Y - 0.28]) part(arch, new THREE.CylinderGeometry(0.455, 0.455, 0.1, 14), look.gold, x, y, 0);
    box(arch, 1.0, 0.22, 1.0, look.gold, x, BEAM_Y - 0.11, 0);
    // Couplet boards on both faces of the shaft: black lacquer, gold characters.
    for (const f of [-1, 1]) {
      box(arch, 0.36, 2.9, 0.04, paint(0x18110f, 0.5), x, 3.1, f * 0.44);
      box(arch, 0.42, 2.96, 0.02, look.gold, x, 3.1, f * 0.43);
      for (let k = 0; k < 7; k++) box(arch, 0.2, 0.24, 0.012, look.gold, x, 1.95 + k * 0.385, f * 0.462);
    }
    // Carved corner brackets (雀替) where the beam meets the column.
    for (let k = 0; k < 4; k++) box(arch, 1.5 - k * 0.36, 0.2, 0.2, k % 2 ? look.green : look.blue, x - s * (0.4 + (1.5 - k * 0.36) / 2), BEAM_Y - 0.1 - k * 0.2, 0);
    // A lower side roof over each column.
    box(arch, 0.7, 0.9, 0.7, look.red, x, beamTop + 0.45, 0);
    roof(arch, x, beamTop + 1.3, 3.6, look);
  }
  // Main beam: red with a painted blue-green band and gold edging, plus a slimmer tie beam above.
  box(arch, S * 2 + 2.2, beamH, 0.8, look.red, 0, BEAM_Y + beamH / 2, 0);
  for (const f of [-1, 1]) {
    box(arch, S * 2 + 2.0, 0.36, 0.02, look.blue, 0, BEAM_Y + beamH / 2, f * 0.405);
    for (let i = 0; i < 24; i++) box(arch, 0.3, 0.2, 0.012, i % 2 ? look.green : look.gold, -S - 0.75 + i * (S * 2 + 1.5) / 23, BEAM_Y + beamH / 2, f * 0.418);
    for (const y of [BEAM_Y + 0.05, beamTop - 0.05]) box(arch, S * 2 + 2.22, 0.07, 0.02, look.gold, 0, y, f * 0.408);
  }
  for (const s of [-1, 1]) box(arch, 0.24, 0.24, 0.84, look.gold, s * (S + 1.1), BEAM_Y + beamH / 2, 0);
  // The plaque frame between the side roofs, and the raised middle roof over it.
  const plaqueY = beamTop + 1.05, PW = 8.6, PH = 1.7;
  box(arch, PW + 0.5, PH + 0.4, 0.5, look.red, 0, plaqueY, 0);
  for (const s of [-1, 1]) box(arch, 0.5, PH + 0.5, 0.7, look.red, s * (PW / 2 + 0.3), plaqueY, 0);
  box(arch, PW + 1.3, 0.4, 0.8, look.red, 0, plaqueY + PH / 2 + 0.4, 0);
  for (const f of [-1, 1]) for (const y of [-1, 1]) box(arch, PW + 0.2, 0.08, 0.02, look.gold, 0, plaqueY + y * (PH / 2 + 0.06), f * 0.26);
  roof(arch, 0, plaqueY + PH / 2 + 0.92, PW + 2.6, look, 2.9, 0.78);
  part(arch, new THREE.SphereGeometry(0.2, 10, 8), look.gold, 0, plaqueY + PH / 2 + 2.1, 0);            // ridge pearl

  bakePlain(arch);

  // Lit name plaque, read from both directions.
  const signMat = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('士林觀光夜市', '#8e1512', '#ffe14a', 42, '臺灣觀光夜市・豪大大雞排・珍珠奶茶・生煎包'),
    emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5
  });
  signMat.emissiveMap = signMat.map;
  const holder = new THREE.Group();
  holder.name = 'archPlaques';
  for (const f of [-1, 1]) {
    const face = part(holder, new THREE.PlaneGeometry(PW, PH), signMat, 0, plaqueY, f * 0.262);
    face.rotation.y = f > 0 ? 0 : Math.PI;
    face.castShadow = false;
  }
  arch.add(holder);

  // A row of red lanterns under the beam: one glowing mesh, with plain caps and tassels.
  const glow = [], trim = new THREE.Group();
  trim.name = 'archLanternTrim';
  const count = 11;
  for (let i = 0; i < count; i++) {
    const x = -S + 1.45 + i * (S * 2 - 2.9) / (count - 1), y = BEAM_Y - 0.62;
    const body = new THREE.SphereGeometry(0.3, 10, 7);
    body.scale(1, 0.88, 1);
    body.translate(x, y, 0);
    glow.push(body);
    part(trim, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), look.gold, x, y + 0.28, 0);
    part(trim, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), look.gold, x, y - 0.28, 0);
    part(trim, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), dark(), x, y + 0.47, 0);
    part(trim, new THREE.CylinderGeometry(0.03, 0.05, 0.3, 6), look.gold, x, y - 0.46, 0);
  }
  bakePlain(trim);
  arch.add(trim);
  const lanterns = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshStandardMaterial({ color: 0xd3131b, emissive: 0xff2a1c, emissiveIntensity: 1.25, roughness: 0.6 }));
  lanterns.name = 'archLanterns';
  arch.add(lanterns);

  // The fried-chicken cart on the pavement beside the east column, facing the street.
  const stall = chickenStall(factory);
  stall.position.set(S + 0.75, 0, 2.9);
  stall.rotation.y = -Math.PI / 2;
  arch.add(stall);
  arch.userData = { type: 'shilinNightMarketArchway', chickenStall: stall, lanterns, clearance: BEAM_Y - 1.0 };
  return arch;
}
