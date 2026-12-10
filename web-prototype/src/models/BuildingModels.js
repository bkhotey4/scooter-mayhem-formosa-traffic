import * as THREE from 'three';
import { paint, part, box, rod, sign } from './StreetArt.js';

// Taiwanese shophouse (街屋): arcade (騎樓) shopfront on the ground floor, tiled
// upper floors with iron window cages (鐵窗), split AC units and a corrugated
// rooftop addition (頂樓加蓋). Every piece uses a shared material, so the static
// batcher folds a whole street into a handful of draw calls; detail costs
// triangles, not draw calls.

const FLOOR_H = 3.4, GROUND_H = 4.5;
const ACCENTS = [0x397d79, 0xb65240, 0xc6954b, 0x49657c];
const GRILLES = [0xf1eee6, 0x7b3b2a, 0x2f4a3f, 0xbfc6c4];
const CURTAINS = [0xf4d7b5, 0xcfe3e6, 0xf2c9cf, 0xe8e3c9];
const GOODS = [0xd94f3d, 0xf2b134, 0x3f8f6b, 0x2f6fb0, 0xf5f0e1, 0x9c4f96];

// Façade x positions that stay clear of the window columns (cages, balconies)
// and of the shop's own neon sign on the left edge: where blade signs can hang.
export function bladeSignSlots(width) {
  const cols = width >= 14 ? 3 : 2;
  const gaps = cols === 2 ? [0] : [-width / 6, width / 6];
  return [...gaps, width / 2 - 0.5];
}

let shared = null;
function materials() {
  if (shared) return shared;
  shared = {
    // Warm shop interiors read through the glass day and night.
    interior: new THREE.MeshStandardMaterial({ color: 0xd9c19a, roughness: 0.8, emissive: 0xffc98a, emissiveIntensity: 0.22 }),
    shopGlass: new THREE.MeshStandardMaterial({ color: 0xc8dde0, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false }),
    darkGlass: paint(0x33474f, 0.22, 0.45),
    cream: paint(0xe6dcc6), dark: paint(0x314543), steel: paint(0xa6b6b0, 0.4, 0.6),
    stainless: paint(0xc9d0d2, 0.28, 0.85), floorTile: paint(0xb9ae9c, 0.7),
    ac: paint(0xe3e3de, 0.55), acGrille: paint(0x6b7476, 0.6), pot: paint(0xa4553a, 0.8), leaf: paint(0x4f8a43, 0.85),
    shedEdge: paint(0xd6d9d6, 0.5, 0.4), roofSlab: paint(0x9c9a94, 0.9)
  };
  return shared;
}

// Flush or indoor pieces: their shadows are invisible, so skip the shadow pass.
function flat(mesh) {
  mesh.userData.flat = true;
  return mesh;
}

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

export function createShophouse(factory, width = 12, height = 16, depth = 14, title = '五十嵐', subtitle = '正宗奶茶') {
  const g = new THREE.Group();
  const M = materials(), f = factory.materials;
  const hash = [...(title || '')].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const rand = rng(hash * 131 + Math.round(width * 7 + height * 13) + Math.floor(Math.random() * 997));
  const front = depth / 2;
  const wall = [f.tileWallBeige, f.tileWallTeal, f.tileWallBrown][Math.floor(rand() * 3)];
  const accentHex = ACCENTS[hash % ACCENTS.length];
  const accent = paint(accentHex);

  // ---- Massing -------------------------------------------------------------
  const shopBack = front - 3.1;
  box(g, width, height - GROUND_H, depth, wall, 0, GROUND_H + (height - GROUND_H) / 2, 0);
  box(g, width, GROUND_H, shopBack + front, wall, 0, GROUND_H / 2, (shopBack - front) / 2);
  for (const x of [-width / 2 + 0.45, width / 2 - 0.45]) {
    box(g, 0.9, GROUND_H, 0.9, wall, x, GROUND_H / 2, front - 0.45);                 // arcade columns
    box(g, 0.2, GROUND_H, 0.95, wall, x * 1.0 + Math.sign(x) * 0.33, GROUND_H / 2, shopBack + 0.47); // shop side walls
  }
  flat(box(g, width, 0.12, 3.1, M.floorTile, 0, 0.06, front - 1.55));                    // arcade floor

  // ---- Shopfront -----------------------------------------------------------
  const inner = width - 1.8;
  const bays = Math.max(2, Math.round(inner / 3.4));
  const bw = inner / bays;
  const shutterBay = rand() < 0.45 ? Math.floor(rand() * bays) : -1;
  flat(box(g, inner, 3.0, 0.1, M.interior, 0, 1.6, shopBack + 0.05));
  for (let i = 0; i < bays; i++) {
    const x = -inner / 2 + bw * (i + 0.5);
    // Shelves of goods behind the glass.
    for (const y of [0.9, 1.75]) {
      flat(box(g, bw - 0.4, 0.06, 0.45, M.dark, x, y, shopBack + 0.32));
      for (let k = 0; k < 3; k++) {
        if (rand() < 0.2) continue;
        const gw = 0.25 + rand() * 0.25, gh = 0.22 + rand() * 0.3;
        flat(box(g, gw, gh, 0.3, paint(GOODS[Math.floor(rand() * GOODS.length)], 0.7), x - bw / 2 + 0.5 + k * (bw - 1.0) / 2, y + 0.03 + gh / 2, shopBack + 0.32));
      }
    }
    if (i === shutterBay) {
      // Half-rolled shutter: closed for lunch, or just opening.
      const drop = 1.1 + rand() * 1.4;
      box(g, bw - 0.05, drop, 0.08, f.metalShutter, x, 3.15 - drop / 2, front - 2.3);
      box(g, bw - 0.02, 0.1, 0.12, M.steel, x, 3.15 - drop, front - 2.3);
    }
    flat(box(g, bw - 0.12, 2.7, 0.03, M.shopGlass, x, 1.55, front - 2.2));
    box(g, 0.1, 2.9, 0.1, M.cream, x + bw / 2, 1.55, front - 2.15);
  }
  box(g, inner + 0.1, 0.1, 0.1, M.cream, 0, 2.95, front - 2.15);
  box(g, inner, 0.12, 0.12, f.windowWarm, 0, 3.05, front - 2.1);               // transom light
  for (const x of [-width / 4, width / 4]) box(g, 1.3, 0.05, 0.12, f.windowWarm, x, GROUND_H - 0.04, front - 1.2); // arcade tubes

  // Sign board and striped awning.
  sign(g, factory, title, subtitle, width - 1.8, 1.35, 0, 4.1, front + 0.18, `#${accentHex.toString(16).padStart(6, '0')}`);
  const stripes = Math.max(8, Math.round(width / 1.2));
  const sw = (width - 1) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -width / 2 + 0.5 + (i + 0.5) * sw;
    const awning = box(g, sw, 0.1, 1.6, i % 2 ? M.cream : accent, x, 3.25, front - 0.45);
    awning.rotation.x = 0.16;
    box(g, sw, 0.3, 0.06, i % 2 ? M.cream : accent, x, 2.98, front + 0.34);
  }

  // ---- Upper floors --------------------------------------------------------
  const floors = Math.max(1, Math.floor((height - GROUND_H - 0.6) / FLOOR_H));
  const cols = width >= 14 ? 3 : 2;
  const colW = width / cols;
  const ww = Math.min(2.5, colW - 1.1), wh = 1.75;
  for (let fl = 0; fl <= floors; fl++) {
    box(g, width + 0.14, 0.18, 0.3, M.cream, 0, GROUND_H + fl * FLOOR_H + 0.09, front + 0.08);   // floor band
  }
  const grilleMat = paint(GRILLES[Math.floor(rand() * GRILLES.length)], 0.55, 0.35);
  for (let fl = 0; fl < floors; fl++) {
    const y = GROUND_H + fl * FLOOR_H + 1.85;
    for (let c = 0; c < cols; c++) {
      const x = -width / 2 + colW * (c + 0.5);
      const lit = rand() < 0.5;
      flat(box(g, ww + 0.22, wh + 0.22, 0.08, M.cream, x, y, front + 0.04));            // frame
      flat(box(g, ww, wh, 0.03, lit ? f.windowWarm : M.darkGlass, x, y, front + 0.095)); // pane
      flat(box(g, 0.06, wh, 0.05, M.steel, x, y, front + 0.12));                        // sliding-sash mullion
      if (lit && rand() < 0.7) {
        const side = rand() < 0.5 ? -1 : 1;
        flat(box(g, ww * 0.38, wh - 0.05, 0.02, paint(CURTAINS[Math.floor(rand() * CURTAINS.length)], 0.9), x + side * ww * 0.3, y, front + 0.115));
      }
      box(g, ww + 0.4, 0.09, 0.28, M.cream, x, y - wh / 2 - 0.12, front + 0.14);  // sill
      const kind = rand();
      if (kind < 0.5) ironCage(g, M, grilleMat, x, y, front, ww, wh, rand);
      else if (kind < 0.68) balcony(g, M, grilleMat, x, y, front, ww, wh);
      if (kind >= 0.5 && rand() < 0.55) acUnit(g, M, x + (rand() < 0.5 ? -1 : 1) * (ww / 2 - 0.4), y - wh / 2 - 0.55, front);
    }
  }

  // Drainpipe and a wall-mounted AC drip line.
  rod(g, [-width / 2 + 0.35, 0.4, front + 0.2], [-width / 2 + 0.35, height + 0.6, front + 0.2], 0.07, M.steel);

  // ---- Roof ----------------------------------------------------------------
  for (const s of [-1, 1]) {
    box(g, width, 0.9, 0.22, M.cream, 0, height + 0.45, s * (depth / 2 - 0.11));
    box(g, 0.22, 0.9, depth, M.cream, s * (width / 2 - 0.11), height + 0.45, 0);
  }
  flat(box(g, width - 0.44, 0.06, depth - 0.44, M.roofSlab, 0, height + 0.03, 0));       // concrete roof deck
  const shed = rand() < 0.85;
  if (shed) rooftopShed(g, M, f, rand, width, height, depth);
  // Stainless water tank: on the shed roof when there is one, else on the deck.
  waterTank(g, M, width * 0.24, shed ? height + 3.1 : height, shed ? -depth * 0.2 : -depth * 0.25);
  if (rand() < 0.4) rod(g, [-width * 0.3, height, -1], [-width * 0.3, height + 3.2, -1], 0.03, M.steel);

  g.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.flat; o.receiveShadow = true; } });
  return g;
}

// 鐵窗: a protruding steel cage with vertical bars, a planter shelf and,
// often, laundry or a potted plant.
function ironCage(g, M, mat, x, y, front, ww, wh, rand) {
  const d = 0.5, cw = ww + 0.36, ch = wh + 0.34, z = front + d;
  box(g, cw, 0.06, d, mat, x, y + ch / 2, front + d / 2);
  box(g, cw, 0.08, d, mat, x, y - ch / 2, front + d / 2);
  box(g, cw, 0.05, 0.05, mat, x, y + 0.15, z);
  const bars = Math.max(4, Math.round(cw / 0.42));
  for (let i = 0; i <= bars; i++) box(g, 0.035, ch, 0.035, mat, x - cw / 2 + (i * cw) / bars, y, z);
  for (const s of [-1, 1]) box(g, 0.035, ch, d, mat, x + s * cw / 2, y, front + d / 2);
  const extra = rand();
  if (extra < 0.35) {
    // Potted plants on the cage shelf.
    for (let i = 0; i < 2; i++) {
      const px = x - cw / 4 + i * cw / 2;
      box(g, 0.28, 0.24, 0.26, M.pot, px, y - ch / 2 + 0.16, front + d / 2);
      part(g, new THREE.IcosahedronGeometry(0.22, 0), M.leaf, px, y - ch / 2 + 0.42, front + d / 2);
    }
  } else if (extra < 0.6) {
    // Laundry hung on a pole across the cage.
    box(g, cw, 0.03, 0.03, M.steel, x, y + ch / 2 - 0.12, z - 0.12);
    for (let i = 0; i < 3; i++) {
      const cx = x - cw / 3 + i * cw / 3;
      box(g, 0.42, 0.5, 0.02, paint(CURTAINS[(i + Math.floor(extra * 10)) % CURTAINS.length] - 0x101010 * i, 0.9), cx, y + ch / 2 - 0.4, z - 0.12);
    }
  }
}

function balcony(g, M, mat, x, y, front, ww, wh) {
  const bw = ww + 0.8, by = y - wh / 2 - 0.15;
  box(g, bw, 0.18, 1.0, M.cream, x, by, front + 0.5);
  box(g, bw, 0.06, 0.06, mat, x, by + 0.95, front + 0.98);
  for (let i = 0; i <= 5; i++) box(g, 0.04, 0.85, 0.04, mat, x - bw / 2 + (i * bw) / 5, by + 0.5, front + 0.98);
  for (const s of [-1, 1]) box(g, 0.04, 0.85, 1.0, mat, x + s * bw / 2, by + 0.5, front + 0.5);
}

function acUnit(g, M, x, y, front) {
  box(g, 0.85, 0.58, 0.32, M.ac, x, y, front + 0.2, 0);
  const fan = part(g, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 10), M.acGrille, x - 0.12, y, front + 0.37);
  fan.rotation.x = Math.PI / 2;
  box(g, 0.9, 0.04, 0.38, M.steel, x, y - 0.32, front + 0.2);                    // bracket
}

// 頂樓加蓋: corrugated steel shed with a shallow gable and a door.
function rooftopShed(g, M, f, rand, width, height, depth) {
  const sw = width - 1.6, sd = depth - 3.5, sh = 2.7, z = -0.8;
  const roofMat = rand() < 0.5 ? f.metalRoofGreen : f.metalRoofBlue;
  box(g, sw, sh, sd, roofMat, 0, height + sh / 2, z);
  // Corrugation ribs on the street face.
  const ribs = Math.round(sw / 0.9);
  for (let i = 0; i <= ribs; i++) box(g, 0.06, sh, 0.06, M.shedEdge, -sw / 2 + (i * sw) / ribs, height + sh / 2, z + sd / 2 + 0.03);
  // Shallow gable, slightly overhanging.
  for (const s of [-1, 1]) {
    const panel = box(g, sw / 2 + 0.5, 0.08, sd + 0.8, roofMat, s * (sw / 4 + 0.15), height + sh + 0.28, z);
    panel.rotation.z = -s * 0.22;
  }
  box(g, 0.95, 2.0, 0.06, M.dark, sw / 2 - 1.1, height + 1.0, z + sd / 2 + 0.05);   // door
  box(g, 1.4, 0.8, 0.06, f.windowWarm, -sw / 4, height + 1.7, z + sd / 2 + 0.05);   // small lit window
}

function waterTank(g, M, x, height, z) {
  for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) box(g, 0.1, 1.2, 0.1, M.steel, x + lx, height + 0.6, z + lz);
  box(g, 1.6, 0.1, 1.6, M.steel, x, height + 1.2, z);
  part(g, new THREE.CylinderGeometry(0.85, 0.85, 1.8, 12), M.stainless, x, height + 2.15, z);
  part(g, new THREE.ConeGeometry(0.85, 0.28, 12), M.stainless, x, height + 3.19, z);
  for (const y of [1.65, 2.65]) part(g, new THREE.CylinderGeometry(0.87, 0.87, 0.06, 12, 1, true), M.steel, x, height + y, z);
}
