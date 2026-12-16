// The inside of the convenience store: one unlit vertex-coloured mesh plus one
// small sign, parked far under the map and only shown while the player is inside.
// Original design: generic teal and yellow shop, no real chain's colours or logo.
import * as THREE from 'three';
import { ColorParts } from './ColorMerge.js';
import { SHOP_ROOM, SHOP_SOLIDS, SHOP_CLERK } from '../game/ShopVisit.js';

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
  for (let i = 0; i < 5; i++) body.box(0.1, 0.14, 0.1, GOODS[i * 2], counter.x + 0.9 + i * 0.13, 1.07, counter.z + 0.2);
  // Back wall behind the clerk: shelf of boxes.
  for (let row = 0; row < 3; row++) {
    body.box(3.0, 0.04, 0.3, 0xcfc9bb, counter.x, 1.3 + row * 0.42, -Z + 0.17);
    for (let i = 0; i < 16; i++) body.box(0.15, 0.2 + rand() * 0.1, 0.16, GOODS[Math.floor(rand() * GOODS.length)], counter.x - 1.4 + i * 0.186, 1.44 + row * 0.42, -Z + 0.17);
  }

  // Two gondola shelves full of goods on both sides.
  for (const id of ['shelfA', 'shelfB']) {
    const s = SHOP_SOLIDS.find(b => b.id === id);
    body.box(0.08, 1.6, s.halfZ * 2, 0xe6e2d6, s.x, 0.8, s.z);
    body.box(s.halfX * 2, 0.12, s.halfZ * 2, 0xbdb7a8, s.x, 0.06, s.z);
    for (let level = 0; level < 4; level++) {
      const y = 0.18 + level * 0.38;
      body.box(s.halfX * 2, 0.03, s.halfZ * 2, 0xf3f0e8, s.x, y, s.z);
      for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
        const h = 0.16 + rand() * 0.14;
        body.box(0.2, h, 0.17, GOODS[Math.floor(rand() * GOODS.length)], s.x + side * 0.27, y + 0.015 + h / 2, s.z - s.halfZ + 0.14 + i * 0.24);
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
    for (let i = 0; i < 44; i++) {
      const color = GOODS[(Math.floor(i / 4) + level * 3) % GOODS.length];
      body.cyl(0.045, 0.05, 0.26, color, -X + 0.4 + i * 0.21, y + 0.15, Z - 0.63, 6);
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
  // Notice board by the door.
  body.box(0.03, 0.8, 1.1, 0xb98a55, X - 0.02, 1.6, -2.6);
  for (let i = 0; i < 6; i++) body.box(0.02, 0.24, 0.2, GOODS[(i * 3 + 1) % GOODS.length], X - 0.045, 1.42 + (i % 2) * 0.34, -3.0 + Math.floor(i / 2) * 0.36);

  const bodyGeo = body.geometry();
  bakeShade(bodyGeo);
  return { body: bodyGeo, glow: glow.geometry() };
}

// The clerk is its own small mesh (feet at the origin, facing +Z) so it can
// turn towards the customer and bow at the till.
export function clerkGeometry() {
  const p = new ColorParts();
  p.box(0.42, 0.62, 0.24, 0xf5f0e6, 0, 1.22, 0);
  p.box(0.44, 0.5, 0.02, 0x2f9c95, 0, 1.16, 0.13);
  p.box(0.3, 0.9, 0.2, 0x39424a, 0, 0.46, 0);
  p.cyl(0.13, 0.12, 0.26, 0xe8b990, 0, 1.68, 0, 10);
  p.cyl(0.14, 0.14, 0.07, 0x2f9c95, 0, 1.84, 0, 10);
  p.box(0.2, 0.02, 0.12, 0x2f9c95, 0, 1.81, 0.16);
  p.box(0.03, 0.03, 0.02, 0x2b2b2b, -0.05, 1.71, 0.125);
  p.box(0.03, 0.03, 0.02, 0x2b2b2b, 0.05, 1.71, 0.125);
  p.box(0.08, 0.015, 0.02, 0x9c5a48, 0, 1.63, 0.125);
  p.box(0.1, 0.5, 0.1, 0xf5f0e6, -0.27, 1.25, 0);
  p.box(0.1, 0.5, 0.1, 0xf5f0e6, 0.27, 1.25, 0);
  p.box(0.09, 0.09, 0.09, 0xe8b990, -0.27, 0.96, 0);
  p.box(0.09, 0.09, 0.09, 0xe8b990, 0.27, 0.96, 0);
  const geo = p.geometry();
  bakeShade(geo);
  return geo;
}

function signTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2f9c95'; ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, 84, 512, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 50px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 44);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildShopInterior(scene) {
  const { body, glow } = shopInteriorGeometries();
  const group = new THREE.Group();
  group.name = 'shop-interior';
  const bodyMesh = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const glowMesh = new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), new THREE.MeshBasicMaterial({ map: signTexture('歡迎光臨 · 結帳櫃台'), fog: false }));
  sign.position.set(-2.8, 2.62, -SHOP_ROOM.halfZ + 0.02);
  const clerk = new THREE.Mesh(clerkGeometry(), bodyMesh.material);
  clerk.name = 'shop-clerk';
  clerk.position.set(SHOP_CLERK.x, 0, SHOP_CLERK.z);
  group.add(bodyMesh, glowMesh, sign, clerk);
  group.userData.clerk = clerk;
  // Never distance- or frustum-culled: it is either hidden or all around the camera.
  for (const m of group.children) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; }
  group.position.set(SHOP_ORIGIN.x, SHOP_ORIGIN.y, SHOP_ORIGIN.z);
  group.visible = false;
  scene.add(group);
  return group;
}
