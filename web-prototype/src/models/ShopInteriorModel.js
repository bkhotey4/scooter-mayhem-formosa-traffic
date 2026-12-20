// The inside of the convenience store: one unlit vertex-coloured mesh plus one
// small sign, parked far under the map and only shown while the player is inside.
// Original design: generic teal and yellow shop, no real chain's colours or logo.
import * as THREE from 'three';
import { ColorParts } from './ColorMerge.js';
import { SHOP_ROOM, SHOP_SOLIDS, SHOP_CLERK, BREAKFAST_LAYOUT } from '../game/ShopVisit.js';

export const SHOP_ORIGIN = { x: 0, y: -300, z: 0 };

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const GOODS = [0xe2574c, 0xf2b441, 0x4fa3d9, 0x6cc26a, 0xf08a3c, 0xf5f0e6, 0x9b6fd0, 0xe86fa0, 0x3c8f86, 0xd9c36a];

// Unlit materials have no shading, so bake a simple one: tops bright, sides
// dimmer by facing, undersides dark. Glow colours (lights, fridge) are skipped.
function bakeShade(geo) {
  const n = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < c.count; i++) {
    const ny = n.getY(i), nx = n.getX(i);
    const k = ny > 0.5 ? 1 : ny < -0.5 ? 0.62 : 0.78 + 0.1 * Math.abs(nx);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
}

const KINDS = ['bottle', 'can', 'bag', 'box', 'cup', 'carton'];

// One product standing at x,y,z (y = shelf top). `face` is the unit direction
// the label looks at: [1,0] / [-1,0] for the aisles, [0,-1] for the fridge wall.
// Returns nothing; every product is a handful of flat-coloured parts.
export function addProduct(parts, kind, color, x, y, z, face = [0, -1], scale = 1) {
  const [fx, fz] = face;
  const label = 0xf7f4ee;
  const flat = (w, h, off, yy, c) => {
    // A thin plate on the facing side: w along the shelf, h tall.
    const alongX = Math.abs(fz) > 0.5;
    parts.box(alongX ? w : 0.006, h, alongX ? 0.006 : w, c, x + fx * off, yy, z + fz * off);
  };
  if (kind === 'bottle') {
    const r = 0.036 * scale, h = 0.2 * scale;
    parts.cyl(r, r, h, color, x, y + h / 2, z, 6);
    parts.cyl(r * 0.45, r * 0.9, 0.04 * scale, color, x, y + h + 0.02 * scale, z, 6);
    parts.cyl(r * 0.5, r * 0.5, 0.018 * scale, label, x, y + h + 0.049 * scale, z, 6);
    parts.cyl(r * 1.04, r * 1.04, h * 0.36, label, x, y + h * 0.5, z, 6);
  } else if (kind === 'can') {
    const r = 0.034 * scale, h = 0.12 * scale;
    parts.cyl(r, r, h, color, x, y + h / 2, z, 8);
    parts.cyl(r * 0.92, r * 0.92, 0.008, 0xc9cfd3, x, y + h + 0.004, z, 8);
  } else if (kind === 'bag') {
    const w = 0.15 * scale, h = 0.2 * scale, d = 0.06 * scale;
    const alongX = Math.abs(fz) > 0.5;
    parts.box(alongX ? w : d, h, alongX ? d : w, color, x, y + h / 2, z);
    parts.box(alongX ? w : 0.012, 0.025, alongX ? 0.012 : w, 0xd9dde0, x, y + h + 0.0125, z);
    flat(w * 0.55, h * 0.3, d / 2 + 0.003, y + h * 0.55, label);
  } else if (kind === 'box') {
    const w = 0.13 * scale, h = 0.17 * scale, d = 0.07 * scale;
    const alongX = Math.abs(fz) > 0.5;
    parts.box(alongX ? w : d, h, alongX ? d : w, color, x, y + h / 2, z);
    flat(w * 0.9, h * 0.22, d / 2 + 0.003, y + h * 0.7, label);
  } else if (kind === 'cup') {
    const h = 0.11 * scale;
    parts.cyl(0.055 * scale, 0.04 * scale, h, label, x, y + h / 2, z, 8);
    parts.cyl(0.058 * scale, 0.058 * scale, 0.012, color, x, y + h + 0.006, z, 8);
    parts.cyl(0.05 * scale, 0.045 * scale, h * 0.4, color, x, y + h * 0.5, z, 8);
  } else {
    // Milk-style carton with a gable top.
    const w = 0.07 * scale, h = 0.17 * scale;
    parts.box(w, h, w, label, x, y + h / 2, z);
    parts.box(w, h * 0.4, w + 0.004, color, x, y + h * 0.45, z);
    parts.box(w, 0.03 * scale, 0.012, label, x, y + h + 0.015 * scale, z);
  }
}

export function shopInteriorGeometries() {
  const body = new ColorParts(), glow = new ColorParts();
  const { halfX: X, halfZ: Z, height: H } = SHOP_ROOM;
  const rand = rng(711);

  // Floor tiles (checker), walls, ceiling.
  for (let i = 0; i < X * 2; i++) for (let j = 0; j < Z * 2; j++) {
    body.box(1, 0.1, 1, (i + j) % 2 ? 0xe9e6dc : 0xdcd8cc, -X + 0.5 + i, -0.05, -Z + 0.5 + j);
  }
  body.box(X * 2 + 0.4, 0.2, Z * 2 + 0.4, 0xf4f2ec, 0, H + 0.1, 0);
  body.box(0.2, H, Z * 2, 0xf1eee4, -X - 0.1, H / 2, 0);
  body.box(0.2, H, Z * 2, 0xf1eee4, X + 0.1, H / 2, 0);
  body.box(X * 2, H, 0.2, 0xf1eee4, 0, H / 2, Z + 0.1);
  // Door wall: solid to the left of the door, a lintel above it, a pillar on the right.
  body.box(7.2, H, 0.2, 0xf1eee4, -1.4, H / 2, -Z - 0.1);
  body.box(1.6, H - 2.3, 0.2, 0xf1eee4, 3, 2.3 + (H - 2.3) / 2, -Z - 0.1);
  body.box(1.2, H, 0.2, 0xf1eee4, 4.4, H / 2, -Z - 0.1);
  // Teal and yellow band round the room.
  for (const [w, d, x, z] of [[X * 2, 0.04, 0, Z - 0.02], [0.04, Z * 2, -X + 0.02, 0], [0.04, Z * 2, X - 0.02, 0]]) {
    body.box(w, 0.22, d, 0x2f9c95, x, 2.55, z);
    body.box(w, 0.07, d, 0xf2c14e, x, 2.38, z);
  }
  // Glass doors with a daylight glow behind, frame and floor mat.
  glow.box(1.5, 2.2, 0.05, 0xcfe9f2, 3, 1.15, -Z - 0.02);
  body.box(0.06, 2.3, 0.1, 0x55606a, 2.22, 1.15, -Z + 0.02);
  body.box(0.06, 2.3, 0.1, 0x55606a, 3.78, 1.15, -Z + 0.02);
  body.box(0.05, 2.3, 0.1, 0x55606a, 3, 1.15, -Z + 0.02);
  body.box(1.6, 0.06, 0.1, 0x55606a, 3, 2.3, -Z + 0.02);
  body.box(1.5, 0.02, 0.9, 0x3b6f6a, 3, 0.012, -Z + 0.6);

  // Ceiling light panels.
  for (const x of [-3, 0, 3]) for (const z of [-2, 1.2]) glow.box(1.6, 0.04, 0.5, 0xffffff, x, H - 0.03, z);

  // Counter with till, hot-food case and a stand of small goods.
  const counter = SHOP_SOLIDS.find(s => s.id === 'counter');
  body.box(counter.halfX * 2, 0.95, counter.halfZ * 2, 0xf7f4ee, counter.x, 0.475, counter.z);
  body.box(counter.halfX * 2 + 0.06, 0.05, counter.halfZ * 2 + 0.06, 0x2f9c95, counter.x, 0.975, counter.z);
  body.box(counter.halfX * 2, 0.12, 0.02, 0xf2c14e, counter.x, 0.6, counter.z + counter.halfZ + 0.011);
  body.box(0.42, 0.3, 0.36, 0x39424a, counter.x + 0.3, 1.15, counter.z);
  glow.box(0.3, 0.18, 0.02, 0x9fe8d0, counter.x + 0.3, 1.2, counter.z + 0.19);
  body.box(0.7, 0.5, 0.5, 0xd7dde0, counter.x - 0.95, 1.25, counter.z);
  glow.box(0.62, 0.36, 0.02, 0xffd9a0, counter.x - 0.95, 1.27, counter.z + 0.26);
  for (let i = 0; i < 5; i++) addProduct(body, i % 2 ? 'box' : 'can', GOODS[i * 2], counter.x + 0.85 + i * 0.14, 1.0, counter.z + 0.15, [0, 1], 0.8);
  // Tea-egg pot and steamer on the counter, the smell of every Taiwanese corner shop.
  body.cyl(0.17, 0.15, 0.2, 0x2b2f33, counter.x - 0.25, 1.1, counter.z - 0.05, 12);
  body.cyl(0.155, 0.155, 0.01, 0x4a2f1c, counter.x - 0.25, 1.195, counter.z - 0.05, 12);
  for (let i = 0; i < 6; i++) body.cyl(0.03, 0.03, 0.035, 0x7a5236, counter.x - 0.25 + Math.cos(i * 1.05) * 0.085, 1.21, counter.z - 0.05 + Math.sin(i * 1.05) * 0.085, 6);
  body.box(0.26, 0.012, 0.1, 0xf7f4ee, counter.x - 0.25, 1.32, counter.z + 0.16);
  body.box(0.012, 0.13, 0.012, 0x8a8f94, counter.x - 0.25, 1.26, counter.z + 0.16);
  // Back wall behind the clerk: shelf of boxes.
  for (let row = 0; row < 3; row++) {
    body.box(3.0, 0.04, 0.3, 0xcfc9bb, counter.x, 1.3 + row * 0.42, -Z + 0.17);
    for (let g = 0; g < 6; g++) {
      const kind = row === 2 ? 'box' : KINDS[Math.floor(rand() * KINDS.length)], color = GOODS[Math.floor(rand() * GOODS.length)];
      for (let i = 0; i < 3; i++) addProduct(body, kind, color, counter.x - 1.38 + (g * 3 + i) * 0.162, 1.32 + row * 0.42, -Z + 0.17, [0, 1]);
    }
    body.box(3.0, 0.035, 0.008, 0xf7f4ee, counter.x, 1.3 + row * 0.42, -Z + 0.325);
  }

  // Two gondola shelves full of goods on both sides.
  for (const id of ['shelfA', 'shelfB']) {
    const s = SHOP_SOLIDS.find(b => b.id === id);
    body.box(0.08, 1.6, s.halfZ * 2, 0xe6e2d6, s.x, 0.8, s.z);
    body.box(s.halfX * 2, 0.12, s.halfZ * 2, 0xbdb7a8, s.x, 0.06, s.z);
    for (let level = 0; level < 4; level++) {
      const y = 0.18 + level * 0.38;
      body.box(s.halfX * 2, 0.03, s.halfZ * 2, 0xf3f0e8, s.x, y, s.z);
      for (const side of [-1, 1]) {
        body.box(0.008, 0.035, s.halfZ * 2, 0xf7f4ee, s.x + side * (s.halfX + 0.004), y, s.z);
        for (let g = 0; g < 6; g++) {
          const kind = KINDS[Math.floor(rand() * KINDS.length)], color = GOODS[Math.floor(rand() * GOODS.length)];
          const z0 = s.z - s.halfZ + 0.16 + g * 0.56;
          body.box(0.006, 0.028, 0.09, 0xf2c14e, s.x + side * (s.halfX + 0.009), y, z0 + 0.17);
          for (let i = 0; i < 3; i++) for (const depth of [0.3, 0.17]) addProduct(body, kind, color, s.x + side * depth, y + 0.015, z0 + i * 0.17, [side, 0]);
        }
      }
    }
    body.box(s.halfX * 2, 0.16, 0.03, 0xf2c14e, s.x, 1.68, s.z - s.halfZ);
  }

  // Fridge wall: lit cabinets with bottles behind door frames.
  glow.box(X * 2 - 0.4, 2.1, 0.04, 0xdff4fb, 0, 1.1, Z - 0.42);
  body.box(X * 2 - 0.2, 0.25, 0.8, 0x55606a, 0, 2.3, Z - 0.4);
  body.box(X * 2 - 0.2, 0.1, 0.8, 0x55606a, 0, 0.05, Z - 0.4);
  for (let d = 0; d <= 8; d++) body.box(0.07, 2.1, 0.1, 0x6b7780, -X + 0.25 + d * ((X * 2 - 0.5) / 8), 1.15, Z - 0.78);
  for (let level = 0; level < 4; level++) {
    const y = 0.2 + level * 0.5;
    body.box(X * 2 - 0.5, 0.03, 0.06, 0xaab4ba, 0, y, Z - 0.6);
    for (let g = 0; g < 11; g++) {
      const kind = ['bottle', 'can', 'carton', 'bottle'][(g + level) % 4], color = GOODS[(g * 3 + level * 5) % GOODS.length];
      for (let i = 0; i < 4; i++) addProduct(body, kind, color, -X + 0.42 + (g * 4 + i) * 0.21, y + 0.015, Z - 0.6, [0, -1], 1.25);
    }
  }

  // Coffee and hot-water corner on the right wall.
  const cf = SHOP_SOLIDS.find(s => s.id === 'coffee');
  body.box(0.8, 0.9, cf.halfZ * 2, 0xf7f4ee, cf.x, 0.45, cf.z);
  body.box(0.84, 0.05, cf.halfZ * 2 + 0.04, 0x8a6a4a, cf.x, 0.925, cf.z);
  body.box(0.45, 0.6, 0.5, 0x39424a, cf.x + 0.1, 1.25, cf.z - 0.6);
  glow.box(0.02, 0.14, 0.3, 0xffb35a, cf.x - 0.13, 1.42, cf.z - 0.6);
  body.box(0.4, 0.5, 0.4, 0xd7dde0, cf.x + 0.1, 1.2, cf.z + 0.2);
  for (let i = 0; i < 4; i++) body.cyl(0.05, 0.04, 0.12, 0xf5f0e6, cf.x - 0.15, 1.01, cf.z + 0.7 + i * 0.13, 8);
  // Ticket kiosk and cash machine against the front wall, recycling bins by the door.
  const kiosk = SHOP_SOLIDS.find(s => s.id === 'kiosk');
  body.box(0.7, 1.5, 0.5, 0xd7dde0, kiosk.x - 0.5, 0.75, kiosk.z);
  glow.box(0.5, 0.36, 0.02, 0x9fd8f0, kiosk.x - 0.5, 1.2, kiosk.z + 0.26);
  body.box(0.5, 0.05, 0.3, 0x55606a, kiosk.x - 0.5, 0.92, kiosk.z + 0.3);
  body.box(0.72, 0.16, 0.52, 0xe2574c, kiosk.x - 0.5, 1.58, kiosk.z);
  body.box(0.7, 1.7, 0.55, 0x39424a, kiosk.x + 0.45, 0.85, kiosk.z);
  glow.box(0.42, 0.3, 0.02, 0xbfe6c8, kiosk.x + 0.45, 1.3, kiosk.z + 0.285);
  body.box(0.42, 0.1, 0.1, 0x8a8f94, kiosk.x + 0.45, 1.02, kiosk.z + 0.3);
  body.box(0.72, 0.14, 0.57, 0x2f9c95, kiosk.x + 0.45, 1.77, kiosk.z);
  const bins = SHOP_SOLIDS.find(s => s.id === 'bins');
  for (const [i, c] of [0x4fa3d9, 0x6cc26a, 0x8a8f94].entries()) {
    body.box(0.5, 0.75, 0.24, 0xe6e2d6, bins.x, 0.375, bins.z - 0.26 + i * 0.26);
    body.box(0.52, 0.06, 0.25, c, bins.x, 0.78, bins.z - 0.26 + i * 0.26);
    body.box(0.02, 0.1, 0.14, 0x2b2f33, bins.x - 0.25, 0.6, bins.z - 0.26 + i * 0.26);
  }
  // Notice board by the door.
  body.box(0.03, 0.8, 1.1, 0xb98a55, X - 0.02, 1.6, -2.6);
  for (let i = 0; i < 6; i++) body.box(0.02, 0.24, 0.2, GOODS[(i * 3 + 1) % GOODS.length], X - 0.045, 1.42 + (i % 2) * 0.34, -3.0 + Math.floor(i / 2) * 0.36);

  const bodyGeo = body.geometry();
  bakeShade(bodyGeo);
  return { body: bodyGeo, glow: glow.geometry() };
}

// The breakfast shop: pale green tiles, a griddle counter by the door, steel
// tables with red stools. Original design, no real shop's name or look.
export function breakfastGeometries() {
  const body = new ColorParts(), glow = new ColorParts();
  const L = BREAKFAST_LAYOUT;
  const { halfX: X, halfZ: Z, height: H } = L.room;
  const solid = id => L.solids.find(s => s.id === id);
  const STEEL = 0xc3c9cd, STEEL_DARK = 0x8f979c, RED = 0xd9433a, CREAM = 0xf3ecd9, TILE = 0xbfdccb;

  // Terrazzo floor in two greys, ceiling, walls: green tiles below, cream above.
  for (let i = 0; i < X * 2; i++) for (let j = 0; j < Z * 2; j++) {
    body.box(1, 0.1, 1, (i + j) % 2 ? 0xb9b6ad : 0xaeaba2, -X + 0.5 + i, -0.05, -Z + 0.5 + j);
  }
  body.box(X * 2 + 0.4, 0.2, Z * 2 + 0.4, 0xf2efe6, 0, H + 0.1, 0);
  const wall = (w, d, x, z) => {
    body.box(w, 1.2, d, TILE, x, 0.6, z);
    body.box(w * (d > w ? 1 : 1), 0.05, d, 0x8fb8a2, x, 1.22, z);
    body.box(w, H - 1.25, d, CREAM, x, 1.25 + (H - 1.25) / 2, z);
  };
  wall(0.2, Z * 2, -X - 0.1, 0);
  wall(0.2, Z * 2, X + 0.1, 0);
  wall(X * 2, 0.2, 0, Z + 0.1);
  // Door wall: solid left of the door, lintel over it, a pillar on the right.
  const dx = L.door.x;
  wall(dx - 0.8 + X, 0.2, (-X + dx - 0.8) / 2, -Z - 0.1);
  body.box(1.6, H - 2.25, 0.2, CREAM, dx, 2.25 + (H - 2.25) / 2, -Z - 0.1);
  wall(X - dx - 0.8, 0.2, (X + dx + 0.8) / 2, -Z - 0.1);
  // Open shop front: daylight, door frame, a rolled-up shutter box above.
  glow.box(1.5, 2.2, 0.05, 0xd9ecf2, dx, 1.1, -Z - 0.02);
  body.box(0.06, 2.25, 0.1, STEEL_DARK, dx - 0.78, 1.125, -Z + 0.02);
  body.box(0.06, 2.25, 0.1, STEEL_DARK, dx + 0.78, 1.125, -Z + 0.02);
  body.box(1.7, 0.22, 0.2, STEEL_DARK, dx, 2.36, -Z + 0.08);
  body.box(1.3, 0.02, 0.7, 0x7a4b3a, dx, 0.011, -Z + 0.5);

  // Ceiling tube lights and a wall fan.
  for (const z of [-1.6, 1.4]) for (const x of [-2, 1.6]) {
    body.box(1.5, 0.06, 0.16, 0xdfe3e6, x, H - 0.04, z);
    glow.box(1.4, 0.04, 0.07, 0xffffff, x, H - 0.09, z);
  }
  body.cyl(0.26, 0.26, 0.08, 0x5d6a72, X - 0.12, 2.3, 1.9, 12, 0, 0, Math.PI / 2);
  body.cyl(0.05, 0.05, 0.16, 0x39424a, X - 0.05, 2.3, 1.9, 8, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) body.box(0.02, 0.2, 0.07, 0xaab7bf, X - 0.17, 2.3 + Math.cos(i * 2.094) * 0.12, 1.9 + Math.sin(i * 2.094) * 0.12, i * 2.094, 0, 0);

  // Counter: steel front, worktop, then griddle, steamers, soy-milk urns, glass case.
  const c = solid('counter');
  const cz = c.z, top = 0.92;
  body.box(c.halfX * 2, 0.86, c.halfZ * 2, STEEL, c.x, 0.43, cz);
  body.box(c.halfX * 2 + 0.06, 0.06, c.halfZ * 2 + 0.06, 0xdde2e5, c.x, 0.89, cz);
  body.box(c.halfX * 2, 0.1, 0.02, RED, c.x, 0.7, cz + c.halfZ + 0.011);
  // Griddle with eggs, pancakes rolled and flat, burger patties.
  const gx = c.x - 1.15;
  body.box(1.3, 0.07, 0.6, 0x2c2f33, gx, top + 0.035, cz);
  body.box(1.34, 0.12, 0.03, STEEL_DARK, gx, top + 0.06, cz - 0.31);
  for (const [ex, ez] of [[-0.45, 0.1], [-0.2, -0.12]]) {
    body.cyl(0.085, 0.085, 0.012, 0xfaf6ea, gx + ex, top + 0.076, cz + ez, 10);
    body.cyl(0.035, 0.035, 0.02, 0xf2a922, gx + ex + 0.01, top + 0.085, cz + ez, 8);
  }
  body.cyl(0.13, 0.13, 0.012, 0xf0dca0, gx + 0.12, top + 0.076, cz + 0.08, 12);
  body.cyl(0.04, 0.04, 0.24, 0xeccf86, gx + 0.42, top + 0.11, cz + 0.12, 8, 0, 0, Math.PI / 2);
  body.cyl(0.04, 0.04, 0.24, 0xeccf86, gx + 0.42, top + 0.11, cz + 0.02, 8, 0, 0, Math.PI / 2);
  for (const ex of [0.05, 0.22]) body.cyl(0.055, 0.055, 0.02, 0x7a4630, gx + ex, top + 0.08, cz - 0.16, 8);
  body.box(0.05, 0.012, 0.3, STEEL, gx + 0.52, top + 0.09, cz - 0.1, 0, 0.5, 0);
  // Bamboo steamers stacked, the top one open with buns.
  const sx = c.x - 0.1;
  for (let i = 0; i < 3; i++) {
    body.cyl(0.24, 0.24, 0.11, 0xc9a264, sx, top + 0.055 + i * 0.115, cz - 0.02, 14);
    body.cyl(0.245, 0.245, 0.02, 0x8f6b3a, sx, top + 0.11 + i * 0.115, cz - 0.02, 14);
  }
  for (const [bx, bz] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.1]]) body.cyl(0.04, 0.075, 0.07, 0xfbf8f0, sx + bx, top + 0.38, cz - 0.02 + bz, 8);
  // Two soy-milk urns with taps, and a stack of paper cups.
  for (const [i, lid] of [0xf4f1e6, 0x6b4a34].entries()) {
    const ux = c.x + 0.55 + i * 0.42;
    body.cyl(0.17, 0.17, 0.42, STEEL, ux, top + 0.21, cz - 0.05, 12);
    body.cyl(0.175, 0.175, 0.03, STEEL_DARK, ux, top + 0.435, cz - 0.05, 12);
    body.cyl(0.03, 0.03, 0.04, 0x2b2f33, ux, top + 0.47, cz - 0.05, 6);
    body.box(0.03, 0.03, 0.09, 0x2b2f33, ux, top + 0.08, cz + 0.16);
    body.box(0.14, 0.09, 0.012, lid, ux, top + 0.28, cz + 0.125);
  }
  for (let i = 0; i < 5; i++) body.cyl(0.04, 0.03, 0.025 + i * 0.001, 0xfaf6ea, c.x + 1.3, top + 0.02 + i * 0.03, cz + 0.2, 8);
  // Glass warming case with fried dough sticks and sesame flatbreads.
  const wx = c.x + 1.5;
  body.box(0.66, 0.03, 0.44, STEEL, wx, top + 0.015, cz - 0.12);
  body.box(0.66, 0.03, 0.44, STEEL, wx, top + 0.4, cz - 0.12);
  for (const [px, pz] of [[-0.32, -0.33], [0.32, -0.33], [-0.32, 0.09], [0.32, 0.09]]) body.box(0.02, 0.38, 0.02, STEEL_DARK, wx + px, top + 0.2, cz - 0.12 + pz);
  glow.box(0.6, 0.02, 0.4, 0xffd89a, wx, top + 0.38, cz - 0.12);
  for (let i = 0; i < 5; i++) body.box(0.05, 0.045, 0.34, 0xd99a3c, wx - 0.22 + i * 0.07, top + 0.06, cz - 0.12, 0, (i % 2 ? 0.08 : -0.06), 0);
  for (let i = 0; i < 3; i++) body.box(0.1, 0.025, 0.17, 0xcfa15c, wx + 0.2, top + 0.045 + i * 0.027, cz - 0.12, 0, i * 0.2, 0);
  // Back bench behind the cook: toaster, tea bucket, egg trays, bread bags.
  const bz = -Z + 0.3;
  body.box(3.6, 0.85, 0.5, STEEL, c.x, 0.425, bz);
  body.box(0.34, 0.2, 0.22, 0xe7e3d8, c.x - 1.4, 0.95, bz);
  body.box(0.26, 0.012, 0.05, 0x2b2f33, c.x - 1.4, 1.052, bz);
  body.cyl(0.2, 0.17, 0.4, 0xd9433a, c.x - 0.7, 1.05, bz, 12);
  body.cyl(0.21, 0.21, 0.03, 0xf4f1e6, c.x - 0.7, 1.265, bz, 12);
  for (let i = 0; i < 3; i++) {
    body.box(0.3, 0.035, 0.3, 0xcbb894, c.x + 0.1, 0.87 + i * 0.06, bz);
    for (let e = 0; e < 4; e++) body.cyl(0.03, 0.03, 0.04, 0xf2dcc0, c.x + 0.01 + (e % 2) * 0.17, 0.9 + i * 0.06, bz - 0.08 + Math.floor(e / 2) * 0.16, 6);
  }
  for (let i = 0; i < 3; i++) body.box(0.34, 0.14, 0.16, [0xf3e3b5, 0xe9d49a, 0xf6ecd0][i], c.x + 0.75 + i * 0.37, 0.92, bz);
  // Menu boards above: red strips with white price tags.
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
    const mx = c.x - 1.6 + i * 0.4, my = 1.86 + r * 0.26;
    body.box(0.36, 0.22, 0.02, r ? 0xf7e9c8 : RED, mx, my, -Z + 0.02);
    body.box(0.24, 0.05, 0.012, r ? 0x7a2c22 : 0xfbf8f0, mx, my + 0.04, -Z + 0.035);
    body.box(0.12, 0.04, 0.012, r ? RED : 0xf2c14e, mx + 0.06, my - 0.05, -Z + 0.035);
  }

  // Steel tables with red round stools, each with a tray of sauces and chopsticks.
  const table = (t, along) => {
    const w = along ? 1.1 : 0.62, d = along ? 0.62 : 1.1;
    body.box(w, 0.035, d, 0xd6dbde, t.x, 0.745, t.z);
    body.box(w - 0.06, 0.07, d - 0.06, STEEL_DARK, t.x, 0.69, t.z);
    for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) body.box(0.04, 0.72, 0.04, STEEL, t.x + sx2 * (w / 2 - 0.06), 0.36, t.z + sz2 * (d / 2 - 0.06));
    for (const k of [-1, 1]) for (const side of [-1, 1]) {
      const qx = along ? t.x + k * 0.3 : t.x + side * 0.56, qz = along ? t.z + side * 0.56 : t.z + k * 0.3;
      if (Math.abs(qx) > X - 0.2 || Math.abs(qz) > Z - 0.2) continue;
      body.cyl(0.15, 0.13, 0.05, RED, qx, 0.43, qz, 10);
      body.cyl(0.11, 0.15, 0.4, 0xc23a32, qx, 0.2, qz, 10);
    }
    body.cyl(0.035, 0.035, 0.11, 0x4a2a1c, t.x - 0.08, 0.82, t.z, 6);
    body.cyl(0.02, 0.035, 0.03, RED, t.x - 0.08, 0.89, t.z, 6);
    body.cyl(0.035, 0.035, 0.1, 0xd94a2f, t.x + 0.02, 0.815, t.z, 6);
    body.cyl(0.045, 0.045, 0.12, STEEL, t.x + 0.13, 0.825, t.z, 8);
    for (let i = 0; i < 4; i++) body.box(0.008, 0.2, 0.008, 0xd9c08a, t.x + 0.115 + (i % 2) * 0.03, 0.9, t.z - 0.012 + Math.floor(i / 2) * 0.025, 0.1 * (i - 1.5), 0, 0);
    body.box(0.12, 0.07, 0.1, 0xfaf6ea, t.x - 0.2, 0.8, t.z);
  };
  for (const id of ['table1', 'table2', 'table3']) table(solid(id), true);
  table(solid('table4'), false);
  // Someone's breakfast left on the first table.
  const t1 = solid('table1');
  body.cyl(0.11, 0.09, 0.015, 0xfbf8f0, t1.x + 0.32, 0.77, t1.z + 0.12, 12);
  body.box(0.14, 0.03, 0.06, 0xeccf86, t1.x + 0.32, 0.79, t1.z + 0.12);
  body.cyl(0.045, 0.035, 0.12, 0xfaf6ea, t1.x + 0.36, 0.82, t1.z - 0.14, 8);

  // Drinks fridge on the back wall.
  const f = solid('fridge');
  body.box(f.halfX * 2, 1.95, 0.2, 0xe9ecee, f.x, 0.975, f.z + 0.25);
  for (const side of [-1, 1]) body.box(0.07, 1.95, 0.5, 0xe9ecee, f.x + side * (f.halfX - 0.035), 0.975, f.z - 0.1);
  body.box(f.halfX * 2, 0.3, 0.5, 0xe9ecee, f.x, 0.15, f.z - 0.1);
  body.box(f.halfX * 2, 0.24, 0.5, 0xe9ecee, f.x, 1.83, f.z - 0.1);
  glow.box(f.halfX * 2 - 0.14, 1.42, 0.02, 0xdff3fb, f.x, 1.0, f.z + 0.14);
  body.box(f.halfX * 2, 0.22, 0.02, RED, f.x, 1.83, f.z - f.halfZ - 0.011);
  body.box(0.04, 1.6, 0.04, STEEL_DARK, f.x, 1.0, f.z - f.halfZ - 0.02);
  for (let r = 0; r < 4; r++) {
    body.box(f.halfX * 2 - 0.14, 0.02, 0.36, 0xcfd6da, f.x, 0.36 + r * 0.36, f.z - 0.08);
    for (let i = 0; i < 9; i++) addProduct(body, r % 2 ? 'carton' : 'bottle', GOODS[(i + r * 3) % GOODS.length], f.x - 0.52 + i * 0.13, 0.37 + r * 0.36, f.z - 0.2, [0, -1]);
  }
  // Self-serve shelf by the door: sauces, napkins, takeaway bags, a bin below.
  const s = solid('sauces');
  body.box(0.6, 0.04, 1.1, STEEL, s.x, 0.9, s.z);
  body.box(0.6, 0.04, 1.1, STEEL, s.x, 0.45, s.z);
  for (const pz of [-0.52, 0.52]) for (const px of [-0.27, 0.27]) body.box(0.03, 0.9, 0.03, STEEL_DARK, s.x + px, 0.45, s.z + pz);
  for (let i = 0; i < 4; i++) body.cyl(0.04, 0.04, 0.16, [0x4a2a1c, 0xd94a2f, 0xf2c14e, 0xf4f1e6][i], s.x - 0.05, 1.0, s.z - 0.36 + i * 0.16, 8);
  body.box(0.2, 0.1, 0.2, 0xfaf6ea, s.x + 0.05, 0.97, s.z + 0.36);
  body.cyl(0.17, 0.14, 0.36, 0x5d7fa8, s.x, 0.65, s.z, 10);
  // Calendar and a hand-written specials sheet on the left wall.
  body.box(0.02, 0.55, 0.4, 0xfbf8f0, -X + 0.02, 1.75, -0.2);
  body.box(0.022, 0.14, 0.4, RED, -X + 0.022, 1.96, -0.2);
  body.box(0.02, 0.4, 0.6, 0xf6e7b4, -X + 0.02, 1.75, 1.6);
  for (let i = 0; i < 4; i++) body.box(0.022, 0.03, 0.44, 0x7a2c22, -X + 0.022, 1.88 - i * 0.08, 1.6);

  const bodyGeo = body.geometry();
  bakeShade(bodyGeo);
  return { body: bodyGeo, glow: glow.geometry() };
}

// The clerk is its own small mesh (feet at the origin, facing +Z) so it can
// turn towards the customer and bow at the till.
export function clerkGeometry(apron = 0x2f9c95, shirt = 0xf5f0e6) {
  const p = new ColorParts();
  p.box(0.42, 0.62, 0.24, shirt, 0, 1.22, 0);
  p.box(0.44, 0.5, 0.02, apron, 0, 1.16, 0.13);
  p.box(0.3, 0.9, 0.2, 0x39424a, 0, 0.46, 0);
  p.cyl(0.13, 0.12, 0.26, 0xe8b990, 0, 1.68, 0, 10);
  p.cyl(0.14, 0.14, 0.07, apron, 0, 1.84, 0, 10);
  p.box(0.2, 0.02, 0.12, apron, 0, 1.81, 0.16);
  p.box(0.03, 0.03, 0.02, 0x2b2b2b, -0.05, 1.71, 0.125);
  p.box(0.03, 0.03, 0.02, 0x2b2b2b, 0.05, 1.71, 0.125);
  p.box(0.08, 0.015, 0.02, 0x9c5a48, 0, 1.63, 0.125);
  p.box(0.1, 0.5, 0.1, shirt, -0.27, 1.25, 0);
  p.box(0.1, 0.5, 0.1, shirt, 0.27, 1.25, 0);
  p.box(0.09, 0.09, 0.09, 0xe8b990, -0.27, 0.96, 0);
  p.box(0.09, 0.09, 0.09, 0xe8b990, 0.27, 0.96, 0);
  const geo = p.geometry();
  bakeShade(geo);
  return geo;
}

function signTexture(text, bg = '#2f9c95', stripe = '#f2c14e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = stripe; ctx.fillRect(0, 84, 512, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 50px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 44);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildShopInterior(scene, kind = 'seven_eleven') {
  const breakfast = kind === 'yonghe_breakfast';
  const { body, glow } = breakfast ? breakfastGeometries() : shopInteriorGeometries();
  const group = new THREE.Group();
  group.name = breakfast ? 'breakfast-interior' : 'shop-interior';
  const bodyMesh = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const glowMesh = new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), new THREE.MeshBasicMaterial({ map: breakfast ? signTexture('早餐 · 現點現做', '#c8402f', '#f6e7b4') : signTexture('歡迎光臨 · 結帳櫃台'), fog: false }));
  if (breakfast) sign.position.set(-1.6, 2.55, -BREAKFAST_LAYOUT.halfZ + 0.02);
  else sign.position.set(-2.8, 2.62, -SHOP_ROOM.halfZ + 0.02);
  const clerk = new THREE.Mesh(breakfast ? clerkGeometry(0xd9534a, 0xf7e9c8) : clerkGeometry(), bodyMesh.material);
  clerk.name = 'shop-clerk';
  const at = breakfast ? BREAKFAST_LAYOUT.clerk : SHOP_CLERK;
  clerk.position.set(at.x, 0, at.z);
  group.add(bodyMesh, glowMesh, sign, clerk);
  group.userData.clerk = clerk;
  // Never distance- or frustum-culled: it is either hidden or all around the camera.
  for (const m of group.children) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; }
  group.position.set(SHOP_ORIGIN.x, SHOP_ORIGIN.y, SHOP_ORIGIN.z);
  group.visible = false;
  scene.add(group);
  return group;
}
