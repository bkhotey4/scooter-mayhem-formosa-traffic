import * as THREE from 'three';
import { box, part, rod, paint, tileBox } from '../models/StreetArt.js';
import { createTree } from '../models/StreetsceneModels.js';
import { WORLD_BOUNDS, LANDMARKS } from './ExplorationWorld.js';

// The Greater Taipei map is 720 x 1200 m, but outside the central grid most of
// it was bare asphalt. This fills every empty block between the outer roads with
// a neighbourhood: shophouse rows, office towers in the east, and pocket parks,
// each block on a raised sidewalk so the roads finally read as roads.

// Road centre lines that bound the blocks (see ROADS in ExplorationWorld.js).
export const BLOCK_XS = [-355, -310, -210, -125, -65, 0, 65, 125, 210, 310, 355];
export const BLOCK_ZS = [-598, -540, -480, -420, -345, -230, -115, 0, 115, 230, 345, 420, 480, 540, 598];
const CORE = { x: 125, z: 420 };     // the hand-built central grid stays as it is
const ROAD_INSET = 11;               // road half width + sidewalk
const WALL_INSET = 4;
const GRID = 2;                      // occupancy grid resolution, metres

export const OUTER_DISTRICTS = [
  { key: 'farWest', name: '三重蘆洲', sub: '河對岸老街屋・機車行與自助餐', test: (x) => x < -262 },
  { key: 'westRiver', name: '大稻埕河岸', sub: '迪化街洋樓・南北貨乾貨行', test: (x) => x < -125 && x >= -262 },
  { key: 'eastPark', name: '南港軟體園區', sub: '玻璃帷幕・工程師宵夜街', test: (x, z) => x > 210 && z < 0 },
  { key: 'southEastCbd', name: '信義計畫區', sub: '摩天辦公樓・百貨天橋', test: (x, z) => x > 125 && z >= 230 },
  { key: 'east', name: '松山民生社區', sub: '綠蔭巷弄・老公寓', test: (x) => x > 125 },
  { key: 'north', name: '士林北投', sub: '陽明山腳・溫泉老社區', test: (x, z) => z < -420 },
  { key: 'south', name: '木柵文山', sub: '茶山腳下・動物園生活圈', test: (x, z) => z > 420 }
];

export function outerDistrictAt(x, z) {
  if (Math.abs(x) <= CORE.x && Math.abs(z) <= CORE.z) return null;
  return OUTER_DISTRICTS.find(d => d.test(x, z)) || null;
}

// Deterministic per-block randomness, so the city is the same every visit.
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

// 2 m grid over the world marking ground that is already taken.
export class Occupancy {
  constructor() {
    this.w = Math.ceil((WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / GRID);
    this.h = Math.ceil((WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / GRID);
    this.cells = new Uint8Array(this.w * this.h);
  }
  _range(minX, maxX, minZ, maxZ) {
    const i0 = Math.max(0, Math.floor((minX - WORLD_BOUNDS.minX) / GRID));
    const i1 = Math.min(this.w - 1, Math.floor((maxX - WORLD_BOUNDS.minX) / GRID));
    const j0 = Math.max(0, Math.floor((minZ - WORLD_BOUNDS.minZ) / GRID));
    const j1 = Math.min(this.h - 1, Math.floor((maxZ - WORLD_BOUNDS.minZ) / GRID));
    return [i0, i1, j0, j1];
  }
  mark(minX, maxX, minZ, maxZ) {
    const [i0, i1, j0, j1] = this._range(minX, maxX, minZ, maxZ);
    if (i0 > i1) return; // wholly outside the map (a negative end would wrap the fill)
    for (let j = j0; j <= j1; j++) this.cells.fill(1, j * this.w + i0, j * this.w + i1 + 1);
  }
  free(minX, maxX, minZ, maxZ) {
    const [i0, i1, j0, j1] = this._range(minX, maxX, minZ, maxZ);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.cells[j * this.w + i]) return false;
    return true;
  }
  // Every triangle that rises above kerb height claims the ground under it.
  markScene(scene, skip) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!o.isMesh || skip.has(o) || o.frustumCulled === false) return;
      for (let p = o; p; p = p.parent) if (skip.has(p)) return;
      const pos = o.geometry.attributes.position, index = o.geometry.index;
      if (!pos) return;
      const tri = index ? index.count / 3 : pos.count / 3;
      for (let t = 0; t < tri; t++) {
        const ia = index ? index.getX(t * 3) : t * 3, ib = index ? index.getX(t * 3 + 1) : t * 3 + 1, ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
        if (Math.max(a.y, b.y, c.y) < 0.3) continue; // road paint, slabs, water
        const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x);
        const minZ = Math.min(a.z, b.z, c.z), maxZ = Math.max(a.z, b.z, c.z);
        // Long thin boundary walls and the river railing are handled as colliders.
        if ((maxX - minX) * (maxZ - minZ) > 4000) continue;
        this.mark(minX, maxX, minZ, maxZ);
      }
    });
  }
}

const SIGNS = [
  ['阿娟自助餐', '#b65240'], ['老牌牛肉麵', '#7a3b2e'], ['機車行', '#1f5f8b'], ['檳榔', '#2e7d32'],
  ['眼鏡行', '#37474f'], ['當舖', '#4a148c'], ['藥局', '#00695c'], ['豆漿店', '#c6954b'],
  ['補習班', '#283593'], ['五金行', '#5d4037'], ['麵線', '#bf360c'], ['手搖飲', '#00838f']
];
const TOWER_SIGNS = [['科技大樓', '#263238'], ['金融中心', '#1a237e'], ['商辦大樓', '#004d40'], ['百貨', '#880e4f']];

class Kit {
  constructor(factory) {
    this.f = factory;
    this.walls = [factory.materials.tileWallBeige, factory.materials.tileWallTeal, factory.materials.tileWallBrown,
      paint(0xd8cfc0), paint(0xc9b7a2), paint(0xe8e2d4)].filter(Boolean);
    this.roofs = [factory.materials.metalRoofGreen, factory.materials.metalRoofBlue].filter(Boolean);
    this.warm = factory.materials.windowWarm;
    this.darkGlass = paint(0x2c3e46, 0.25, 0.4);
    this.arcade = paint(0x3b4442);
    this.shutter = factory.materials.metalShutter || paint(0x9aa3a5, 0.5, 0.6);
    this.cream = paint(0xe6dcc6);
    this.ac = paint(0xdcdcdc, 0.6);
    this.glass = [paint(0x4a6572, 0.18, 0.65), paint(0x5d7f8f, 0.2, 0.6), paint(0x3d5361, 0.15, 0.7)];
    this.coolWindow = new THREE.MeshStandardMaterial({ color: 0xb3e5fc, emissive: 0x81d4fa, emissiveIntensity: 0.55, roughness: 0.3 });
    this.sidewalk = factory.materials.sidewalk || paint(0x908c84, 0.75);
    this.kerb = paint(0xbdb5a6);
    this.lawn = paint(0x5f8a45, 0.9);
    this.path = paint(0xcbbd9c, 0.85);
    this.bench = paint(0x86644c);
    this.signMats = new Map();
    this.frame = paint(0x5a5f5c, 0.5, 0.4);
    this.pipe = paint(0xb9b6ad, 0.7);
    this.tank = paint(0xb4bcbe, 0.3, 0.75);
    this.canopies = [paint(0x3f7d6a, 0.6), paint(0x9c4a3c, 0.6), paint(0xd9d4c6, 0.6), paint(0x3d5f8a, 0.6)];
  }
  signMaterial(text, bg) {
    if (!this.signMats.has(text)) {
      const tex = this.f.createTextTexture(text, bg, '#fff3d6', 34, '');
      this.signMats.set(text, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.6 }));
    }
    return this.signMats.get(text);
  }
}

// Front (+z local) faces the road. Origin at the centre of the footprint, on the ground.
// A terraced walk-up: tiled walls, an arcade behind two columns, a signboard over
// it, a window grid with sills and rain canopies, and the rooftop add-on and tank.
// Extra window dressing draws from its own generator, so adding it never shifts the
// random sequence that lays out the blocks, parks and building heights.
let dressSeed = 0;
function dressRand() {
  let a = (++dressSeed * 0x9e3779b1) >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
}
export function resetOuterDressing() { dressSeed = 0; }

function shophouse(kit, rand, w, d, floors) {
  const g = new THREE.Group();
  const h = 4 + floors * 3.2;
  const wall = kit.walls[Math.floor(rand() * kit.walls.length)];
  const solid = wall.map ? tileBox : box, front = d / 2;
  // Every part keeps the default shadow flags: batches are split by them, and a
  // second flag set would add a draw call to every outer cell.
  const quiet = (mesh) => mesh;
  solid(g, w, h - 4, d, wall, 0, 4 + (h - 4) / 2, 0);
  solid(g, w, 4, d - 3, wall, 0, 2, -1.5);                       // ground floor set back: 騎樓
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) solid(g, 0.6, 4, 0.6, wall, x, 2, front - 0.3);
  // Shopfront: a rolled-down shutter, or a lit window with a door.
  if (rand() < 0.45) quiet(box(g, w - 1.2, 3.2, 0.12, kit.shutter, 0, 1.7, front - 2.9));
  else {
    quiet(box(g, w - 1.4, 2.5, 0.1, kit.warm, 0, 1.55, front - 2.9));
    quiet(box(g, w - 1.2, 0.5, 0.14, kit.frame, 0, 3.05, front - 2.9));
    quiet(box(g, 0.12, 2.6, 0.14, kit.frame, (rand() - 0.5) * (w - 3), 1.5, front - 2.88));
  }
  if (rand() < 0.75) {
    const [text, bg] = SIGNS[Math.floor(rand() * SIGNS.length)];
    quiet(box(g, w - 0.9, 1.0, 0.18, kit.signMaterial(text, bg), 0, 4.15, front + 0.1));
  } else quiet(box(g, w + 0.1, 0.5, 0.5, kit.cream, 0, 4.0, front + 0.05));
  const cols = Math.max(2, Math.round(w / 4)), pitch = w / cols, canopy = kit.canopies[Math.floor(rand() * kit.canopies.length)];
  for (let f = 0; f < floors; f++) {
    const y = 5.7 + f * 3.2;
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + pitch * (c + 0.5);
      quiet(box(g, pitch * 0.58, 1.45, 0.08, rand() < 0.4 ? kit.warm : kit.darkGlass, x, y, front + 0.03));
      quiet(box(g, pitch * 0.66, 0.1, 0.22, kit.cream, x, y - 0.8, front + 0.08));
      if (rand() < 0.35) { const cover = quiet(box(g, pitch * 0.7, 0.05, 0.6, canopy, x, y + 0.92, front + 0.28)); cover.rotation.x = 0.3; }
      if (rand() < 0.3) quiet(box(g, 0.8, 0.55, 0.4, kit.ac, x + pitch * 0.18, y - 1.2, front + 0.26));
    }
    quiet(box(g, 0.07, 3.2, 0.07, kit.pipe, w / 2 - 0.12, y - 0.2, front + 0.05));  // downpipe
  }
  // Side and back walls: a few small windows a floor, some lit, so row ends and back lanes are not blank.
  const dr = dressRand();
  for (let f = 0; f < floors; f++) {
    const y = 5.7 + f * 3.2;
    for (const side of [-1, 1]) {
      for (const z of [-d * 0.25, d * 0.2]) {
        if (dr() < 0.35) continue;
        box(g, 0.08, 1.2, 1.1, dr() < 0.3 ? kit.warm : kit.darkGlass, side * (w / 2 + 0.03), y, z);
      }
    }
    for (let c = 0; c < cols; c++) {
      if (dr() < 0.3) continue;
      box(g, pitch * 0.4, 1.2, 0.08, dr() < 0.3 ? kit.warm : kit.darkGlass, -w / 2 + pitch * (c + 0.5), y, -d / 2 - 0.03);
    }
  }
  // What makes a Taiwanese walk-up read as one: a slab line at every floor, balconies caged in iron
  // grilles (鐵窗) on some houses, a meter box on the pier, an eave on the tin rooftop add-on.
  for (let f = 0; f <= floors; f++) box(g, w + 0.1, 0.16, d + 0.1, kit.cream, 0, 4.05 + f * 3.2, 0);
  const style = dr();
  if (style < 0.4) {
    const bars = Math.max(4, Math.round(w / 1.1));
    for (let f = 0; f < floors; f++) {
      const y0 = 4.15 + f * 3.2;
      box(g, w - 0.3, 0.12, 0.95, kit.cream, 0, y0, front + 0.47);                    // balcony slab
      box(g, w - 0.3, 0.85, 0.08, wall.map ? kit.cream : wall, 0, y0 + 0.48, front + 0.9); // low wall
      if (dr() < 0.7) {                                                                // caged in
        for (const y of [y0 + 1.5, y0 + 2.3]) box(g, w - 0.3, 0.05, 0.05, kit.frame, 0, y, front + 0.9);
        for (let i = 0; i <= bars; i++) box(g, 0.04, 1.5, 0.04, kit.frame, -(w - 0.3) / 2 + ((w - 0.3) * i) / bars, y0 + 1.65, front + 0.9);
        for (const sx of [-1, 1]) box(g, 0.04, 1.5, 0.9, kit.frame, sx * (w - 0.3) / 2, y0 + 1.65, front + 0.47);
      } else box(g, w - 0.3, 0.06, 0.1, kit.frame, 0, y0 + 0.95, front + 0.9);        // open, with a rail
      if (dr() < 0.5) box(g, 1.6 + dr() * 1.2, 0.9, 0.04, kit.canopies[Math.floor(dr() * kit.canopies.length)], (dr() - 0.5) * (w - 3), y0 + 1.5, front + 0.8); // washing
    }
  } else if (style < 0.75) {
    // Flat front: a grille box over about half the windows instead.
    for (let f = 0; f < floors; f++) {
      const y = 5.7 + f * 3.2;
      for (let c = 0; c < cols; c++) {
        if (dr() < 0.5) continue;
        const x = -w / 2 + pitch * (c + 0.5), gw = pitch * 0.62;
        for (const yy of [y - 0.7, y, y + 0.7]) box(g, gw, 0.04, 0.04, kit.frame, x, yy, front + 0.3);
        for (const xx of [-gw / 2, 0, gw / 2]) box(g, 0.04, 1.44, 0.04, kit.frame, x + xx, y, front + 0.3);
        box(g, gw, 0.04, 0.3, kit.frame, x, y - 0.72, front + 0.16);
      }
    }
  }
  box(g, 0.5, 0.7, 0.16, kit.ac, w / 2 - 0.3, 1.6, front + 0.06);                    // meter box on the pier
  box(g, 0.34, 0.26, 0.12, kit.canopies[1], -w / 2 + 0.3, 1.35, front + 0.05);       // letter box
  box(g, w, 0.18, 0.5, kit.kerb, 0, 0.09, front - 0.05);                             // arcade step
  const top = rand();
  if (top < 0.6) {
    const tin = kit.roofs[Math.floor(rand() * kit.roofs.length)];
    box(g, w - 1.2, 2.8, d - 2, tin, 0, h + 1.4, -0.5); // 頂樓加蓋
    box(g, w - 0.5, 0.12, d - 1.2, tin, 0, h + 2.86, -0.5); // eave
    box(g, w - 2.4, 1.2, 0.06, kit.darkGlass, 0, h + 1.5, d / 2 - 1.47);
  }
  else box(g, w, 0.9, 0.2, wall.map ? kit.cream : wall, 0, h + 0.45, front - 0.1);                             // parapet
  if (rand() < 0.55) {
    const ty = h + (top < 0.6 ? 2.8 : 0);
    part(g, new THREE.CylinderGeometry(0.55, 0.55, 1.3, 8), kit.tank, (rand() - 0.5) * (w - 3), ty + 1.15, -d / 4);
  }
  if (rand() < 0.45) {
    const [text, bg] = SIGNS[Math.floor(rand() * SIGNS.length)];
    const side = rand() < 0.5 ? -1 : 1;
    box(g, 0.3, 3.6, 1.3, kit.signMaterial(text, bg), side * (w / 2 - 0.2), 7.4, front + 0.75);
  }
  return { group: g, height: h };
}

function tower(kit, rand, w, d) {
  const g = new THREE.Group();
  const h = 26 + Math.floor(rand() * 7) * 6;
  const glass = kit.glass[Math.floor(rand() * kit.glass.length)];
  box(g, w, 5, d, kit.cream, 0, 2.5, 0);                         // podium lobby
  box(g, w - 2, 1.8, 0.1, kit.warm, 0, 2.6, d / 2 + 0.03);
  box(g, w - 1.5, h - 5, d - 1.5, glass, 0, 5 + (h - 5) / 2, 0);
  const lit = rand() < 0.5 ? kit.coolWindow : kit.warm;
  for (let y = 8; y < h - 1; y += 4) {
    box(g, w - 1.3, 0.35, d - 1.3, kit.cream, 0, y, 0);          // floor slab bands
    if (rand() < 0.5) box(g, (w - 2) * (0.3 + rand() * 0.6), 1.4, 0.06, lit, (rand() - 0.5) * 2, y + 1.6, (d - 1.5) / 2 + 0.03);
  }
  // Offices working late on the other three faces too, in shorter runs of the same light.
  const dr = dressRand(), fw = w - 1.5, fd = d - 1.5;
  for (let y = 8; y < h - 1; y += 4) {
    if (dr() < 0.45) box(g, (fw - 1) * (0.2 + dr() * 0.5), 1.4, 0.06, lit, (dr() - 0.5) * fw * 0.3, y + 1.6, -fd / 2 - 0.03);
    for (const side of [-1, 1]) {
      if (dr() < 0.45) box(g, 0.06, 1.4, (fd - 1) * (0.2 + dr() * 0.5), lit, side * (fw / 2 + 0.03), y + 1.6, (dr() - 0.5) * fd * 0.3);
    }
    if (dr() < 0.3) box(g, (fw - 1) * 0.22, 1.4, 0.06, lit, (dr() < 0.5 ? -1 : 1) * fw * 0.3, y + 1.6, fd / 2 + 0.035);
  }
  box(g, w - 3, 2.4, d - 3, kit.cream, 0, h + 1.2, 0);           // roof crown
  // Street level: a glazed ground floor between piers instead of a blank plinth, a cornice over it,
  // an entrance canopy with steps, and mullions up the curtain wall so it reads as storeys of offices.
  const piers = (span, put) => {
    const n = Math.max(2, Math.round(span / 4.2));
    for (let i = 0; i <= n; i++) put(-span / 2 + (span * i) / n);
  };
  for (const side of [-1, 1]) {
    box(g, 0.05, 3, d - 1.2, kit.darkGlass, side * (w / 2 + 0.03), 2, 0);
    piers(d - 0.5, z => box(g, 0.22, 5, 0.5, kit.cream, side * (w / 2 + 0.06), 2.5, z));
    piers(fd, z => box(g, 0.14, h - 5.4, 0.14, kit.cream, side * (fw / 2 + 0.05), 5.2 + (h - 5.4) / 2, z));
  }
  box(g, w - 1.2, 3, 0.05, kit.darkGlass, 0, 2, -d / 2 - 0.03);
  for (const face of [-1, 1]) {
    piers(w - 0.5, x => box(g, 0.5, 5, 0.22, kit.cream, x, 2.5, face * (d / 2 + 0.06)));
    piers(fw, x => box(g, 0.14, h - 5.4, 0.14, kit.cream, x, 5.2 + (h - 5.4) / 2, face * (fd / 2 + 0.05)));
  }
  box(g, w + 0.5, 0.4, d + 0.5, kit.cream, 0, 5.0, 0);
  box(g, 5.2, 0.22, 2.2, kit.frame, 0, 3.75, d / 2 + 1.1);
  for (const sx of [-1, 1]) box(g, 0.16, 3.7, 0.16, kit.frame, sx * 2.4, 1.85, d / 2 + 2.0);
  box(g, 3.2, 2.7, 0.08, kit.darkGlass, 0, 1.55, d / 2 + 0.09);
  box(g, 0.08, 2.7, 0.1, kit.frame, 0, 1.55, d / 2 + 0.12);
  box(g, 5.6, 0.2, 1.4, kit.kerb, 0, 0.1, d / 2 + 0.7);
  // Roof plant behind the crown: cooling units and a water tank.
  for (let i = 0; i < 3; i++) box(g, 1.6, 1.1, 1.2, kit.ac, (i - 1) * 2.1, h + 2.95, -(d - 3) / 4);
  box(g, 2.2, 1.6, 2.2, kit.tank, (dr() - 0.5) * (w - 8), h + 3.2, (d - 3) / 4);
  if (rand() < 0.5) rod(g, [0, h + 2.4, 0], [0, h + 8, 0], 0.12, kit.cream);
  if (rand() < 0.6) {
    const [text, bg] = TOWER_SIGNS[Math.floor(rand() * TOWER_SIGNS.length)];
    box(g, Math.min(6, w - 3), 1.6, 0.25, kit.signMaterial(text, bg), 0, h - 2, (d - 1.5) / 2 + 0.15);
  }
  return { group: g, height: h };
}

export function buildOuterDistricts(scene, factory, colliders, occupancy) {
  resetOuterDressing();
  const kit = new Kit(factory);
  const roots = [];
  let buildings = 0;
  const parks = [];
  const add = (obj) => { scene.add(obj); roots.push(obj); return obj; };
  // What stood here before this pass is checked on the 2 m grid with a margin. What this pass builds
  // is checked exactly, rectangle against rectangle: on the grid a house claimed the cell its
  // neighbour starts in, so every second slot of a terrace was refused and rows stood half empty.
  const before = new Occupancy();
  before.cells.set(occupancy.cells);
  const claimed = [];
  const blocked = (minX, maxX, minZ, maxZ, margin = 0.6) => !before.free(minX - margin, maxX + margin, minZ - margin, maxZ + margin)
    || claimed.some(c => minX < c.maxX - 0.01 && maxX > c.minX + 0.01 && minZ < c.maxZ - 0.01 && maxZ > c.minZ + 0.01);
  const claim = (minX, maxX, minZ, maxZ, type = 'wall') => {
    occupancy.mark(minX, maxX, minZ, maxZ);
    claimed.push({ minX, maxX, minZ, maxZ });
    colliders.push({ minX, maxX, minZ, maxZ, type });
  };

  for (let i = 0; i < BLOCK_XS.length - 1; i++) {
    for (let j = 0; j < BLOCK_ZS.length - 1; j++) {
      const bx0 = BLOCK_XS[i], bx1 = BLOCK_XS[i + 1], bz0 = BLOCK_ZS[j], bz1 = BLOCK_ZS[j + 1];
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
      if (Math.abs(cx) < CORE.x && Math.abs(cz) < CORE.z) continue;
      const x0 = bx0 + (i === 0 ? WALL_INSET : ROAD_INSET), x1 = bx1 - (i === BLOCK_XS.length - 2 ? WALL_INSET : ROAD_INSET);
      const z0 = bz0 + (j === 0 ? WALL_INSET : ROAD_INSET), z1 = bz1 - (j === BLOCK_ZS.length - 2 ? WALL_INSET : ROAD_INSET);
      if (x1 - x0 < 16 || z1 - z0 < 16) continue;
      const rand = rng(i * 101 + j * 7919 + 17);
      // Raised sidewalk only on fully open blocks, so it never cuts through a landmark.
      const open = occupancy.free(x0, x1, z0, z1);
      if (open) {
        box(add(new THREE.Group()), x1 - x0, 0.06, z1 - z0, kit.sidewalk, (x0 + x1) / 2, 0.03, (z0 + z1) / 2);
      }
      const east = cx > CORE.x + 60;
      const kind = open && rand() < 0.22 ? 'park' : east ? 'tower' : 'shophouse';

      if (kind === 'park') {
        parks.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
        const g = add(new THREE.Group());
        box(g, x1 - x0 - 3, 0.05, z1 - z0 - 3, kit.lawn, (x0 + x1) / 2, 0.08, (z0 + z1) / 2);
        box(g, x1 - x0 - 3, 0.04, 3, kit.path, (x0 + x1) / 2, 0.1, (z0 + z1) / 2);
        box(g, 3, 0.04, z1 - z0 - 3, kit.path, (x0 + x1) / 2, 0.1, (z0 + z1) / 2);
        for (let x = x0 + 6; x < x1 - 4; x += 11) {
          for (let z = z0 + 6; z < z1 - 4; z += 11) {
            if (Math.abs(x - (x0 + x1) / 2) < 4 || Math.abs(z - (z0 + z1) / 2) < 4) continue;
            if (rand() < 0.3) continue;
            const tree = createTree({ pit: false, seed: Math.floor(rand() * 1e6) });
            const s = 0.85 + rand() * 0.35;
            tree.scale.setScalar(s);
            tree.position.set(x + (rand() - 0.5) * 3, 0.05, z + (rand() - 0.5) * 3);
            add(tree);
            claim(tree.position.x - 0.6, tree.position.x + 0.6, tree.position.z - 0.6, tree.position.z + 0.6, 'box');
          }
        }
        for (const [bx, bz] of [[(x0 + x1) / 2 + 3, (z0 + z1) / 2 + 6], [(x0 + x1) / 2 - 3, (z0 + z1) / 2 - 6]]) {
          box(g, 0.7, 0.16, 2.4, kit.bench, bx, 0.55, bz);
          box(g, 0.12, 0.6, 2.4, kit.bench, bx + 0.3, 0.9, bz);
          claim(bx - 0.4, bx + 0.4, bz - 1.3, bz + 1.3, 'box');
        }
        continue;
      }

      // Rows of buildings facing the road on every side of the block, with a
      // 7 m alley after every few so the block can be ridden through.
      const sides = [
        { axis: 'x', from: x0, to: x1, at: z1, face: 0 },            // south edge, front faces +z
        { axis: 'x', from: x0, to: x1, at: z0, face: Math.PI },      // north edge, front faces -z
        { axis: 'z', from: z0, to: z1, at: x1, face: Math.PI / 2 },  // east edge, front faces +x
        { axis: 'z', from: z0, to: z1, at: x0, face: -Math.PI / 2 }  // west edge, front faces -x
      ];
      for (const side of sides) {
        let t = side.from + 1;
        let run = 0;
        while (t < side.to - 6) {
          const w = kind === 'tower' ? 14 + Math.floor(rand() * 3) * 3 : 8 + Math.floor(rand() * 5);
          const d = kind === 'tower' ? 14 + Math.floor(rand() * 2) * 3 : 11 + Math.floor(rand() * 3);
          if (t + w > side.to - 1) break;
          const along = t + w / 2;
          // Footprint centre sits d/2 inside the block edge.
          const inward = side.face === 0 || side.face === Math.PI / 2 ? -1 : 1;
          const px = side.axis === 'x' ? along : side.at + inward * d / 2;
          const pz = side.axis === 'x' ? side.at + inward * d / 2 : along;
          const hx = side.axis === 'x' ? w / 2 : d / 2, hz = side.axis === 'x' ? d / 2 : w / 2;
          // Leave the opposite row room; skip anything that would touch existing content.
          const fits = (side.axis === 'x' ? (z1 - z0) : (x1 - x0)) > d * 2 + 8 || side.face === 0 || side.face === Math.PI / 2;
          if (fits && !blocked(px - hx, px + hx, pz - hz, pz + hz)) {
            const floors = 2 + Math.floor(rand() * 4);
            const { group } = kind === 'tower' ? tower(kit, rand, w, d) : shophouse(kit, rand, w, d, floors);
            group.position.set(px, 0, pz);
            group.rotation.y = side.face;
            add(group);
            claim(px - hx, px + hx, pz - hz, pz + hz);
            buildings++;
          }
          t += w + (kind === 'tower' ? 6 : 0);
          run++;
          if (kind !== 'tower' && run % 4 === 0) t += 7;
        }
      }
    }
  }
  return { roots, buildings, parks };
}

export function reserveGameplaySpots(occupancy, cityData) {
  const ring = (x, z, r) => occupancy.mark(x - r, x + r, z - r, z + r);
  for (const p of LANDMARKS) ring(p.x, p.z, 18);
  for (const d of cityData.destinations || []) ring(d.x ?? d.pos?.x, d.z ?? d.pos?.z, 12);
  if (cityData.bobaShop) ring(cityData.bobaShop.x, cityData.bobaShop.z, 12);
  for (const c of cityData.colliders) occupancy.mark(c.minX, c.maxX, c.minZ, c.maxZ);
  occupancy.mark(-263, -223, -442, 442); // 淡水河 water and promenade
}
