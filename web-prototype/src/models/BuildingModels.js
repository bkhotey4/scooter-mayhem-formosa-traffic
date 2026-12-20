import * as THREE from 'three';
import { paint, part, box, rod, tileBox } from './StreetArt.js';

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
// A lot is a row of narrow shophouse units sharing party walls, each about 7 m wide.
export function lotUnits(width) {
  const n = Math.max(1, Math.round(width / 7.5)), w = width / n;
  return Array.from({ length: n }, (_, i) => ({ x: -width / 2 + w * (i + 0.5), width: w }));
}
// Party-wall lines between units (lot-local x), where the paired arcade columns stand.
export function unitEdges(width) {
  return lotUnits(width).slice(1).map(u => u.x - u.width / 2);
}
export function windowColumns(width) {
  return Math.max(2, Math.round(width / 5));
}
// Lot-local x positions clear of every unit's window columns: party walls
// and the gaps between a unit's windows.
export function bladeSignSlots(width) {
  const slots = [...unitEdges(width)];
  for (const u of lotUnits(width)) {
    const cols = windowColumns(u.width);
    for (let i = 1; i < cols; i++) slots.push(u.x - u.width / 2 + (i * u.width) / cols);
  }
  return slots;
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
    shedEdge: paint(0xd6d9d6, 0.5, 0.4), roofSlab: paint(0x9c9a94, 0.9),
    pipe: paint(0xb9bcb8, 0.6), crate: paint(0x3f6fa8, 0.7), crateRed: paint(0xc0392b, 0.7), wood: paint(0x9a7650, 0.85),
    couplet: paint(0xc62828, 0.8), gold: paint(0xe0b23a, 0.5, 0.3), white: paint(0xf4f2ec, 0.6), plate: paint(0x1f4f9c, 0.5),
    stool: paint(0xd6332b, 0.6), darkRoom: paint(0x2a2622, 0.9),
    stain: paint(0x8d8a82, 0.95), grime: paint(0x6f6b64, 0.95), rust: paint(0x8a6a52, 0.9),
    tinBlue: paint(0x4d7a9c, 0.5, 0.3), tinGreen: paint(0x4f8468, 0.5, 0.3), gasTank: paint(0x8e9aa0, 0.45, 0.5)
  };
  return shared;
}

// Flush or indoor pieces: their shadows are invisible, so skip the shadow pass.
function flat(mesh) {
  mesh.userData.flat = true;
  return mesh;
}

// A flush, front-facing panel (2 triangles) for things only ever seen from the
// street side: panes, frames, posters. Never casts a shadow.
function slab(g, w, h, material, x, y, z) {
  return flat(part(g, new THREE.PlaneGeometry(w, h), material, x, y, z));
}

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

// Names for the units that are not the lot's headline shop.
const NEIGHBOURS = [
  ['阿嬤滷肉飯', '古早味'], ['金福通訊', '手機維修'], ['仁愛牙醫', '健保特約'], ['回春中藥行', '祖傳秘方'], ['歡樂彩券', '頭獎在這'],
  ['健康藥局', '處方箋調劑'], ['幸福麵包坊', '每日現烤'], ['美而美早餐', '漢堡蛋餅'], ['阿水水果行', '現切水果'], ['永豐五金', '水電材料'],
  ['自助洗衣', '24小時'], ['老王牛肉麵', '半筋半肉'], ['大腸麵線', '臭豆腐'], ['山東水餃', '鍋貼酸辣湯'], ['素食自助餐', '健康蔬食'],
  ['春水茶行', '高山烏龍'], ['快樂文具', '影印傳真'], ['小美髮廊', '洗剪燙染'], ['燒臘便當', '三寶飯'], ['全民眼鏡', '驗光配鏡']
];

// One lot: a row of units, each with its own tile colour, shop, sign and roof.
// The first unit is the headline shop (`title`). `sides`: [left, right] — true
// where no neighbour hides the lot's end wall, so it gets windows and pipes.
export function createShophouse(factory, width = 12, height = 16, depth = 14, title = '五十嵐', subtitle = '正宗奶茶', { sides = [false, false] } = {}) {
  const g = new THREE.Group();
  const hash = [...(title || '')].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const rand = rng(hash * 131 + Math.round(width * 7 + height * 13) + Math.floor(Math.random() * 997));
  const units = lotUnits(width);
  let minHeight = height;
  units.forEach((u, i) => {
    const part = new THREE.Group();
    part.position.x = u.x;
    // Neighbours are often a floor shorter than the headline shop.
    const h = i > 0 && rand() < 0.45 ? height - FLOOR_H : height;
    minHeight = Math.min(minHeight, h);
    const [name, sub] = i === 0 ? [title, subtitle] : NEIGHBOURS[Math.floor(rand() * NEIGHBOURS.length)];
    shophouseUnit(part, factory, rand, u.width, h, depth, name, sub, [sides[0] && i === 0, sides[1] && i === units.length - 1]);
    g.add(part);
  });
  g.userData.minHeight = minHeight;
  g.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.flat; o.receiveShadow = true; } });
  return g;
}

function signBoard(g, factory, text, subtitle, w, h, x, y, z, bg) {
  box(g, w + 0.12, h + 0.12, 0.15, paint(0xefe2c5), x, y, z);
  const cache = factory._shopSigns || (factory._shopSigns = new Map()), key = `${text}/${subtitle}/${bg}`;
  if (!cache.has(key)) {
    const texture = factory.createTextTexture(text, bg, '#fff2d4', 34, subtitle);
    cache.set(key, new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.65 }));
  }
  return part(g, new THREE.PlaneGeometry(w, h), cache.get(key), x, y, z + 0.081);
}

const COLUMN = 0.45;   // half of the shared column at each party wall

function shophouseUnit(g, factory, rand, width, height, depth, title, subtitle, sides) {
  const M = materials(), f = factory.materials;
  const hash = [...(title || '')].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const front = depth / 2;
  const wall = [f.tileWallBeige, f.tileWallTeal, f.tileWallBrown][Math.floor(rand() * 3)];
  const accentHex = ACCENTS[hash % ACCENTS.length];
  const accent = paint(accentHex);

  // ---- Massing -------------------------------------------------------------
  const shopBack = front - 3.1;
  tileBox(g, width, height - GROUND_H, depth, wall, 0, GROUND_H + (height - GROUND_H) / 2, 0);
  tileBox(g, width, GROUND_H, shopBack + front, wall, 0, GROUND_H / 2, (shopBack - front) / 2);
  // Half an arcade column at each party wall; the neighbour supplies the other half.
  [-1, 1].forEach((s, i) => {
    const x = s * (width / 2 - COLUMN / 2);
    tileBox(g, COLUMN, GROUND_H, 0.9, wall, x, GROUND_H / 2, front - 0.45);
    tileBox(g, 0.2, GROUND_H, 0.95, wall, s * (width / 2 - 0.1), GROUND_H / 2, shopBack + 0.47);   // shop side walls
    columnClutter(g, M, factory, rand, x, front, i);
  });
  flat(box(g, width, 0.12, 3.1, M.floorTile, 0, 0.06, front - 1.55));                    // arcade floor

  // ---- Shopfront -----------------------------------------------------------
  const inner = width - 0.5;
  const bays = Math.max(2, Math.round(inner / 3.4));
  const bw = inner / bays;
  // What the ground floor is: a glazed shop, a place that is shut, an open-front
  // grocer with crates on a tiered stand, or an eatery with its cooking counter out front.
  const kindRoll = rand();
  const kind = kindRoll < 0.36 ? 'glass' : kindRoll < 0.52 ? 'shut' : kindRoll < 0.78 ? 'grocer' : 'eatery';
  const shutterBay = kind === 'glass' && rand() < 0.45 ? Math.floor(rand() * bays) : -1;
  const openBay = kind === 'shut' && rand() < 0.4 ? Math.floor(rand() * bays) : -1;
  slab(g, inner, 3.0, kind === 'shut' ? M.darkRoom : M.interior, 0, 1.6, shopBack + 0.1);
  for (let i = 0; i < bays; i++) {
    const x = -inner / 2 + bw * (i + 0.5);
    box(g, 0.1, 2.9, 0.1, M.cream, x + bw / 2, 1.55, front - 2.15);
    if (kind === 'shut') {
      // Roll-down steel shutter; one bay may be left half open.
      const drop = i === openBay ? 1.2 + rand() * 0.8 : 2.95;
      box(g, bw - 0.05, drop, 0.08, f.metalShutter, x, 3.15 - drop / 2, front - 2.3);
      box(g, bw - 0.02, 0.1, 0.12, M.steel, x, 3.15 - drop, front - 2.3);
      if (i !== openBay && rand() < 0.35) slab(g, 0.5, 0.7, M.couplet, x + (rand() - 0.5) * (bw - 1.2), 1.7, front - 2.255);  // 出租 poster
      continue;
    }
    if (kind === 'eatery' && i === 0) { cookingCounter(g, M, rand, x, bw, front); continue; }
    if (kind === 'grocer') { produceStand(g, M, rand, x, bw, front); continue; }
    // Shelves of goods behind the glass.
    for (const y of [0.9, 1.75]) {
      flat(box(g, bw - 0.4, 0.06, 0.45, M.dark, x, y, shopBack + 0.32));
      for (let k = 0; k < 3; k++) {
        if (rand() < 0.4) continue;
        const gw = 0.25 + rand() * 0.25, gh = 0.22 + rand() * 0.3;
        flat(box(g, gw, gh, 0.3, paint(GOODS[Math.floor(rand() * GOODS.length)], 0.7), x - bw / 2 + 0.5 + k * (bw - 1.0) / 2, y + 0.03 + gh / 2, shopBack + 0.32));
      }
    }
    if (kind === 'eatery') {
      // Open dining room: a drinks fridge and a table with stools just inside.
      if (i === bays - 1) {
        box(g, 0.75, 1.9, 0.6, M.white, x + bw / 2 - 0.6, 1.05, shopBack + 0.45);
        slab(g, 0.62, 1.3, M.darkGlass, x + bw / 2 - 0.6, 1.2, shopBack + 0.76);
      } else {
        box(g, 1.1, 0.05, 0.6, M.stainless, x, 0.82, shopBack + 0.55);
        for (const sx of [-0.4, 0.4]) box(g, 0.3, 0.45, 0.3, M.stool, x + sx, 0.34, shopBack + 0.75);
      }
      continue;
    }
    if (i === shutterBay) {
      // Half-rolled shutter: closed for lunch, or just opening.
      const drop = 1.1 + rand() * 1.4;
      box(g, bw - 0.05, drop, 0.08, f.metalShutter, x, 3.15 - drop / 2, front - 2.3);
      box(g, bw - 0.02, 0.1, 0.12, M.steel, x, 3.15 - drop, front - 2.3);
    }
    slab(g, bw - 0.12, 2.7, M.shopGlass, x, 1.55, front - 2.2);
  }
  box(g, inner + 0.1, 0.1, 0.1, M.cream, 0, 2.95, front - 2.15);
  box(g, inner, 0.12, 0.12, f.windowWarm, 0, 3.05, front - 2.1);               // transom light
  box(g, 1.3, 0.05, 0.12, f.windowWarm, 0, GROUND_H - 0.04, front - 1.2); // arcade tube

  // Sign board and striped awning.
  signBoard(g, factory, title, subtitle, Math.min(width - 0.5, 7.5), Math.min(1.35, (width - 0.5) * 0.26), 0, 4.1, front + 0.18, `#${accentHex.toString(16).padStart(6, '0')}`);
  // Not every shop bothers with a canvas awning.
  const stripes = rand() < 0.5 ? Math.max(4, Math.round(width / 1.3)) : 0;
  const sw = (width - 0.1) / (stripes || 1);
  for (let i = 0; i < stripes; i++) {
    const x = -width / 2 + 0.05 + (i + 0.5) * sw;
    const awning = box(g, sw, 0.1, 1.6, i % 2 ? M.cream : accent, x, 3.25, front - 0.45);
    awning.rotation.x = 0.16;
    box(g, sw, 0.3, 0.06, i % 2 ? M.cream : accent, x, 2.98, front + 0.34);
  }

  // ---- Upper floors --------------------------------------------------------
  const floors = Math.max(1, Math.floor((height - GROUND_H - 0.6) / FLOOR_H));
  const cols = windowColumns(width);
  const colW = width / cols;
  const ww = Math.min(2.5, colW - 1.1), wh = 1.75;
  for (let fl = 0; fl <= floors; fl++) {
    box(g, width, 0.18, 0.3, M.cream, 0, GROUND_H + fl * FLOOR_H + 0.09, front + 0.08);   // floor band
  }
  const grilleMat = paint(GRILLES[Math.floor(rand() * GRILLES.length)], 0.55, 0.35);
  for (let fl = 0; fl < floors; fl++) {
    const y = GROUND_H + fl * FLOOR_H + 1.85;
    for (let c = 0; c < cols; c++) {
      const x = -width / 2 + colW * (c + 0.5);
      const lit = rand() < 0.5;
      slab(g, ww + 0.22, wh + 0.22, M.cream, x, y, front + 0.08);                        // frame
      slab(g, ww, wh, lit ? f.windowWarm : M.darkGlass, x, y, front + 0.095);             // pane
      slab(g, 0.06, wh, M.steel, x, y, front + 0.12);                                     // sliding-sash mullion
      if (lit && rand() < 0.7) {
        const side = rand() < 0.5 ? -1 : 1;
        slab(g, ww * 0.38, wh - 0.05, paint(CURTAINS[Math.floor(rand() * CURTAINS.length)], 0.9), x + side * ww * 0.3, y, front + 0.115);
      }
      box(g, ww + 0.4, 0.09, 0.28, M.cream, x, y - wh / 2 - 0.12, front + 0.14);  // sill
      const kind = rand();
      if (kind < 0.5) ironCage(g, M, grilleMat, x, y, front, ww, wh, rand);
      else if (kind < 0.68) balcony(g, M, grilleMat, x, y, front, ww, wh);
      if (kind >= 0.5 && rand() < 0.55) acUnit(g, M, x + (rand() < 0.5 ? -1 : 1) * (ww / 2 - 0.4), y - wh / 2 - 0.55, front);
      // Corrugated rain canopy (採光罩) bolted over an open window.
      if (kind >= 0.68 && rand() < 0.5) {
        const canopy = box(g, ww + 0.5, 0.04, 0.75, CANOPIES[Math.floor(rand() * CANOPIES.length)](), x, y + wh / 2 + 0.28, front + 0.4);
        canopy.rotation.x = 0.3;
      }
    }
  }
  // Party-wall pipes: a PVC downpipe at each column line and a thin conduit run.
  for (let c = 1; c < cols; c++) {
    if (rand() < 0.35) continue;
    const px = -width / 2 + colW * c + (rand() - 0.5) * 0.3;
    rod(g, [px, GROUND_H + 0.2, front + 0.07], [px, height - 0.2 - rand() * 2, front + 0.07], 0.045, M.pipe);
  }
  for (let i = 0; i < 2; i++) if (sides[i]) sideWall(g, M, grilleMat, rand, i ? 1 : -1, width, height, depth, floors);
  rearWall(g, M, rand, width, height, depth, floors);
  rearLife(g, M, grilleMat, width, height, depth, floors);

  // Drainpipe and a wall-mounted AC drip line.
  rod(g, [-width / 2 + 0.35, 0.4, front + 0.2], [-width / 2 + 0.35, height + 0.6, front + 0.2], 0.07, M.steel);

  // ---- Roof ----------------------------------------------------------------
  for (const s of [-1, 1]) {
    box(g, width, 0.9, 0.22, M.cream, 0, height + 0.45, s * (depth / 2 - 0.11));
    box(g, 0.22, 0.9, depth, M.cream, s * (width / 2 - 0.11), height + 0.45, 0);
  }
  flat(box(g, width - 0.44, 0.06, depth - 0.44, M.roofSlab, 0, height + 0.03, 0));       // concrete roof deck
  const shed = rand() < 0.7;
  if (shed) rooftopShed(g, M, f, rand, width, height, depth);
  // Stainless water tank: on the shed roof when there is one, else on the deck.
  if (rand() < 0.7) waterTank(g, M, width * 0.2, shed ? height + 3.1 : height, shed ? -depth * 0.2 : -depth * 0.25);
  if (rand() < 0.4) rod(g, [-width * 0.3, height, -1], [-width * 0.3, height + 3.2, -1], 0.03, M.steel);

}

const CANOPIES = [() => paint(0x6f9aa8, 0.5), () => paint(0x7da06b, 0.5), () => paint(0xe9e6dc, 0.5), () => paint(0x4f7fb0, 0.5)];

// Things people fix to an arcade column: red couplets, the house-number plate,
// a meter box, a mailbox.
function columnClutter(g, M, factory, rand, x, front, index) {
  const z = front + 0.005;
  if (rand() < 0.45) {
    slab(g, 0.22, 1.5, M.couplet, x, 2.2, z);
    slab(g, 0.07, 1.2, M.gold, x, 2.2, z + 0.004);
  }
  if (index === 0) slab(g, 0.3, 0.16, M.plate, x, 3.25, z);                             // door number
  const roll = rand();
  if (roll < 0.3) {
    box(g, 0.34, 0.46, 0.16, M.steel, x, 1.5, front - 0.98);                           // meter box, arcade side
    rod(g, [x, 1.73, front - 0.98], [x, GROUND_H, front - 0.98], 0.02, M.pipe);
  } else if (roll < 0.5) {
    box(g, 0.3, 0.38, 0.12, paint(roll < 0.4 ? 0x2e7d32 : 0xc62828, 0.6), x, 1.35, front - 0.97);  // mailbox
  }
}

// Open-front grocer: three tiers of crates and baskets of produce.
function produceStand(g, M, rand, x, bw, front) {
  const back = front - 3.05;
  const n = Math.max(2, Math.floor((bw - 0.3) / 0.8));
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.42 + tier * 0.32, z = front - 2.42 - tier * 0.24;
    flat(box(g, bw - 0.25, 0.05, 0.3, M.wood, x, y - 0.14, z));
    for (let k = 0; k < n; k++) {
      if (rand() < 0.12) continue;
      const cx = x - (n - 1) * 0.4 + k * 0.8;
      const crate = box(g, 0.7, 0.2, 0.26, rand() < 0.5 ? M.crate : rand() < 0.5 ? M.crateRed : M.wood, cx, y, z);
      crate.rotation.x = 0.2;
      // Heaped produce: one low mound per crate.
      const heap = part(g, PRODUCE_GEO(), paint(GOODS[Math.floor(rand() * 4)], 0.75), cx, y + 0.1, z + 0.01);
      heap.scale.set(0.32, 0.11, 0.11);
      heap.rotation.x = 0.2;
    }
  }
  box(g, bw - 0.3, 0.04, 0.4, M.dark, x, 2.1, back + 0.3);                              // back shelf
  for (let k = 0; k < 3; k++) flat(box(g, 0.3, 0.34, 0.28, paint(GOODS[Math.floor(rand() * GOODS.length)], 0.7), x - bw / 2 + 0.5 + k * (bw - 1) / 2, 2.3, back + 0.3));
  // Bags and bunches hanging from the lintel.
  for (let k = 0; k < 3; k++) if (rand() < 0.5) flat(box(g, 0.22, 0.4, 0.12, paint(GOODS[Math.floor(rand() * GOODS.length)], 0.7), x - bw / 3 + k * bw / 3, 2.62, front - 2.2));
}
let produceGeo = null;
const PRODUCE_GEO = () => produceGeo || (produceGeo = new THREE.IcosahedronGeometry(1, 0));

// Eatery front: stainless cooking counter with a stock pot, a glass case and the menu board.
function cookingCounter(g, M, rand, x, bw, front) {
  const z = front - 2.55, w = Math.min(bw - 0.3, 2.6);
  box(g, w, 0.95, 0.62, M.stainless, x, 0.5, z);
  box(g, w + 0.06, 0.04, 0.68, M.steel, x, 0.99, z);
  part(g, POT_GEO(), M.stainless, x - w / 2 + 0.38, 1.2, z);
  part(g, LID_GEO(), M.steel, x - w / 2 + 0.38, 1.4, z);
  flat(box(g, w * 0.5, 0.42, 0.4, M.darkGlass, x + w * 0.2, 1.24, z + 0.05));          // glass case
  for (let k = 0; k < 3; k++) flat(box(g, 0.22, 0.12, 0.3, paint([0xc9833c, 0xe8d9b0, 0x7a4a2a][k], 0.7), x + w * 0.2 - 0.3 + k * 0.3, 1.12, z + 0.05));
  // Menu board over the counter and a gas ring's blue bottle beside it.
  slab(g, w, 0.5, M.couplet, x, 2.55, front - 2.22);
  for (let k = 0; k < 4; k++) slab(g, 0.06, 0.36, M.gold, x - w / 2 + 0.3 + k * (w - 0.6) / 3, 2.55, front - 2.215);
  part(g, POT_GEO(), M.crate, x + w / 2 - 0.25, 0.3, z + 0.52).scale.set(0.6, 1.5, 0.6);
}
let potGeo = null, lidGeo = null;
const POT_GEO = () => potGeo || (potGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.38, 12));
const LID_GEO = () => lidGeo || (lidGeo = new THREE.CylinderGeometry(0.05, 0.27, 0.06, 12));

// The back-lane face (後巷): barred windows, AC units, a water heater, the
// kitchen door under a tin canopy and the pipes that run down to the gutter.
function rearWall(g, M, rand, width, height, depth, floors) {
  const z = -depth / 2, back = (w, h, mat, x, y, dz = 0.02) => { const p = slab(g, w, h, mat, x, y, z - dz); p.rotation.y = Math.PI; return p; };
  const cols = windowColumns(width), colW = width / cols;
  for (let fl = 0; fl < floors; fl++) {
    const y = GROUND_H + fl * FLOOR_H + 1.8;
    for (let c = 0; c < cols; c++) {
      const x = -width / 2 + colW * (c + 0.5);
      if (rand() < 0.2) continue;
      back(1.5, 1.3, M.cream, x, y);
      back(1.3, 1.1, rand() < 0.3 ? M.interior : M.darkGlass, x, y, 0.03);
      const roll = rand();
      if (roll < 0.4) box(g, 0.85, 0.58, 0.32, M.ac, x + 0.2, y - 1.15, z - 0.2);
      else if (roll < 0.55) box(g, 0.4, 0.7, 0.25, M.white, x - 1.1, y - 0.2, z - 0.15);                // water heater
    }
  }
  back(0.95, 2.1, M.dark, -width / 4, 1.1);                                            // kitchen door
  const canopy = box(g, 1.6, 0.04, 0.8, M.shedEdge, -width / 4, 2.5, z - 0.38);
  canopy.rotation.x = -0.25;
  back(1.2, 0.9, M.darkGlass, width / 4, 2.2);
  for (const px of [-width / 2 + 0.4, width / 2 - 0.5 - rand()]) box(g, 0.09, height - 0.4, 0.09, M.pipe, px, height / 2, z - 0.06);
  if (rand() < 0.5) box(g, 0.5, 0.75, 0.5, M.crate, width / 4 + 1.2, 0.38, z - 0.35);  // bin by the back door
}

// What the years add to a back wall (後巷): rain streaks under the sills, a grimy plinth, a rear
// balcony (後陽台) caged in iron under a tin awning with the washing out, the stainless kitchen flue
// climbing to the roof, gas cylinders by the back door and a conduit run. Draws from its own
// generator so it never shifts the sequence that lays out the rest of the house.
let rearSeed = 0;
export function resetRearLife() { rearSeed = 0; }
function rearLife(g, M, grilleMat, width, height, depth, floors) {
  const r = rng(++rearSeed * 7919), z = -depth / 2;
  const back = (w, h, mat, x, y, dz) => { const p = slab(g, w, h, mat, x, y, z - dz); p.rotation.y = Math.PI; return p; };
  back(width, 0.55, M.grime, 0, 0.275, 0.012);
  const cols = windowColumns(width), colW = width / cols;
  for (let fl = 0; fl < floors; fl++) {
    const y = GROUND_H + fl * FLOOR_H + 1.8;
    for (let c = 0; c < cols; c++) {
      if (r() < 0.45) continue;
      const x = -width / 2 + colW * (c + 0.5) + (r() - 0.5) * 1.0, len = 0.7 + r() * 1.6;
      back(0.1 + r() * 0.16, len, r() < 0.3 ? M.rust : M.stain, x, y - 0.7 - len / 2, 0.012);
    }
  }
  back(width, 0.3, M.stain, 0, height - 0.15, 0.012);                                  // damp line under the parapet
  // Rear balconies on one half of the house.
  if (r() < 0.6 && width > 5) {
    const bw = width / 2 - 0.5, bx = (r() < 0.5 ? -1 : 1) * (width / 4), tin = [M.shedEdge, M.tinBlue, M.tinGreen][Math.floor(r() * 3)];
    const bars = Math.max(3, Math.round(bw / 0.85));
    for (let fl = 0; fl < floors; fl++) {
      const y0 = GROUND_H + fl * FLOOR_H + 0.75;
      box(g, bw, 0.14, 0.9, M.cream, bx, y0, z - 0.45);
      box(g, bw, 0.85, 0.08, M.cream, bx, y0 + 0.5, z - 0.86);
      if (r() < 0.75) {
        for (let i = 0; i <= bars; i++) box(g, 0.03, 1.35, 0.03, grilleMat, bx - bw / 2 + (bw * i) / bars, y0 + 1.6, z - 0.86);
        box(g, bw, 0.04, 0.04, grilleMat, bx, y0 + 2.28, z - 0.86);
      }
      const awning = box(g, bw + 0.2, 0.04, 1.15, tin, bx, y0 + 2.55, z - 0.5);
      awning.rotation.x = -0.22;
      if (r() < 0.7) {
        const n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          box(g, 0.42, 0.5 + r() * 0.25, 0.02, paint(CURTAINS[Math.floor(r() * CURTAINS.length)], 0.9), bx - bw / 2 + 0.5 + i * ((bw - 1) / Math.max(1, n - 1)), y0 + 1.75, z - 0.6);
        }
      }
    }
  }
  if (r() < 0.4) {                                                                     // kitchen flue
    const fx = (r() - 0.5) * (width - 1.5), top = height + 1.1;
    box(g, 0.32, top - 2.4, 0.32, M.stainless, fx, (top + 2.4) / 2, z - 0.2);
    box(g, 0.5, 0.1, 0.5, M.stainless, fx, top + 0.12, z - 0.2);
  }
  if (r() < 0.45) {
    for (let i = 0; i < 2; i++) part(g, new THREE.CylinderGeometry(0.16, 0.16, 0.78, 8), M.gasTank, -width / 4 + 0.95 + i * 0.38, 0.39, z - 0.26);
  }
  box(g, width - 0.6, 0.05, 0.05, M.pipe, 0, GROUND_H - 0.35, z - 0.04);
}

// An exposed side wall (block end or taller than the neighbour): small windows,
// AC units and a downpipe instead of blank tiles.
function sideWall(g, M, grilleMat, rand, side, width, height, depth, floors) {
  const x = side * (width / 2);
  const n = Math.max(2, Math.round(depth / 5));
  for (let fl = 0; fl < floors; fl++) {
    const y = GROUND_H + fl * FLOOR_H + 1.85;
    for (let k = 0; k < n; k++) {
      if (rand() < 0.25) continue;
      const z = -depth / 2 + (depth / n) * (k + 0.5);
      flat(box(g, 0.08, 1.5, 1.5, M.cream, x + side * 0.04, y, z));
      flat(box(g, 0.03, 1.3, 1.3, rand() < 0.4 ? M.steel : M.darkGlass, x + side * 0.09, y, z));
      if (rand() < 0.4) {
        box(g, 0.32, 0.58, 0.85, M.ac, x + side * 0.2, y - 1.3, z);
        box(g, 0.38, 0.04, 0.9, M.steel, x + side * 0.2, y - 1.62, z);
      } else if (rand() < 0.4) {
        for (let b = 0; b <= 4; b++) box(g, 0.03, 1.6, 0.03, grilleMat, x + side * 0.3, y, z - 0.8 + b * 0.4);
        for (const dy of [-0.8, 0.8]) box(g, 0.3, 0.04, 1.66, grilleMat, x + side * 0.16, y + dy, z);
      }
    }
  }
  rod(g, [x + side * 0.08, 0.3, depth / 2 - 3.6], [x + side * 0.08, height, depth / 2 - 3.6], 0.06, M.pipe);
  rod(g, [x + side * 0.06, GROUND_H, -depth / 4], [x + side * 0.06, height - 1, -depth / 4], 0.035, M.pipe);
}

// 鐵窗: a protruding steel cage with vertical bars, a planter shelf and,
// often, laundry or a potted plant.
function ironCage(g, M, mat, x, y, front, ww, wh, rand) {
  const d = 0.5, cw = ww + 0.36, ch = wh + 0.34, z = front + d;
  box(g, cw, 0.06, d, mat, x, y + ch / 2, front + d / 2);
  box(g, cw, 0.08, d, mat, x, y - ch / 2, front + d / 2);
  box(g, cw, 0.05, 0.05, mat, x, y + 0.15, z);
  const bars = Math.max(3, Math.round(cw / 0.62));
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
  const ribs = Math.round(sw / 1.6);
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
  part(g, new THREE.CylinderGeometry(0.85, 0.85, 1.8, 10, 1, true), M.stainless, x, height + 2.15, z);
  part(g, new THREE.ConeGeometry(0.85, 0.28, 10, 1, true), M.stainless, x, height + 3.19, z);
  part(g, new THREE.CylinderGeometry(0.87, 0.87, 0.06, 10, 1, true), M.steel, x, height + 2.15, z);
}
