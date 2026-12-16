import * as THREE from 'three';
import { paint, box, part } from '../models/StreetArt.js';
import { isOuterRoad, openStretches } from './RoadMarkings.js';

// What stands on the empty lots behind the outer pavements: pay car parks, fenced-off building
// plots and weedy vacant land, the three things an empty plot in a Taiwanese city usually is.
const PAVEMENT = 2.82;
export const LOT_W = 12.8, LOT_D = 11;
const KINDS = ['parking', 'parking', 'fenced', 'fenced', 'weedy'];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// lotPlots(roads) -> [{ x, z, yaw, kind, seed, minX, maxX, minZ, maxZ }]: candidate plots, LOT_W along
// the road and LOT_D deep, their front edge just behind the pavement. yaw turns local +z to the road.
export function lotPlots(roads, { seed = 1219, w: LOT_W = 12.8, d: LOT_D = 11, kinds = KINDS } = {}) {
  const rnd = mulberry(seed), out = [];
  for (const road of roads) {
    if (!isOuterRoad(road)) continue;
    const vertical = road.x1 === road.x2, c = vertical ? road.x1 : road.z1;
    const front = road.width / 2 + PAVEMENT + 3.2; // clear of the kerbside food stalls
    for (const [from, to] of openStretches(road, roads)) {
      for (const side of [-1, 1]) {
        for (let s = from + LOT_W / 2 + 4 + rnd() * 6; s + LOT_W / 2 < to - 4; s += LOT_W + 1.9 + rnd() * 2.5) {
          const across = c + side * (front + LOT_D / 2);
          const x = vertical ? across : s, z = vertical ? s : across;
          const hx = (vertical ? LOT_D : LOT_W) / 2, hz = (vertical ? LOT_W : LOT_D) / 2;
          out.push({
            x, z, yaw: vertical ? -side * Math.PI / 2 : (side > 0 ? Math.PI : 0),
            kind: kinds[Math.floor(rnd() * kinds.length)], w: LOT_W, d: LOT_D, seed: 1 + Math.floor(rnd() * 1e6),
            minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz
          });
        }
      }
    }
  }
  return out;
}

const CAR_PAINT = [0xe9ebec, 0xd8dadb, 0x2a2d31, 0x8e9499, 0x9b2c2c, 0x2f4a7a, 0xb9a98a, 0x4f6b5a];
const flat = mesh => { mesh.castShadow = false; return mesh; };

function car(parent, rnd, x, z, ry) {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);
  g.rotation.y = ry;
  const body = paint(CAR_PAINT[Math.floor(rnd() * CAR_PAINT.length)], 0.35, 0.3), glass = paint(0x1d2730, 0.2, 0.4), tyre = paint(0x17181a, 0.9);
  const van = rnd() < 0.25;
  box(g, 1.72, van ? 0.95 : 0.62, 4.2, body, 0, van ? 0.78 : 0.62, 0);
  box(g, 1.56, van ? 0.62 : 0.52, van ? 3.3 : 2.1, glass, 0, van ? 1.5 : 1.16, van ? -0.25 : -0.2);
  box(g, 1.6, 0.06, van ? 3.34 : 2.0, body, 0, van ? 1.83 : 1.44, van ? -0.25 : -0.2);
  for (const [wx, wz] of [[-0.8, 1.35], [0.8, 1.35], [-0.8, -1.35], [0.8, -1.35]]) {
    const w = part(g, new THREE.CylinderGeometry(0.31, 0.31, 0.2, 10), tyre, wx, 0.31, wz);
    w.rotation.z = Math.PI / 2;
  }
  parent.add(g);
  return { x, z, hx: Math.abs(Math.sin(ry)) > 0.5 ? 2.1 : 0.9, hz: Math.abs(Math.sin(ry)) > 0.5 ? 0.9 : 2.1 };
}

// Solid things are reported in the lot's own frame as { x, z, hx, hz }; lotColliders() turns them.
function parkingLot(factory, rnd, LOT_W, LOT_D) {
  const g = new THREE.Group(), solids = [];
  const tar = paint(0x45484c, 0.92), line = paint(0xe8e8e2, 0.7), steel = paint(0x8d9499, 0.5, 0.4);
  flat(box(g, LOT_W, 0.04, LOT_D, tar, 0, 0.085, 0)); // above the 0.06 m block paving
  // One row of bays along the back wall, noses out, with the aisle between them and the pavement.
  const pitch = 2.6, bays = Math.floor((LOT_W - 1.2) / pitch), x0 = -bays * pitch / 2, rowZ = -LOT_D / 2 + 2.9;
  for (let i = 0; i <= bays; i++) flat(box(g, 0.1, 0.02, 5, line, x0 + i * pitch, 0.115, rowZ));
  flat(box(g, bays * pitch, 0.02, 0.1, line, 0, 0.115, rowZ - 2.5));
  for (let i = 0; i < bays; i++) {
    if (rnd() > 0.68) continue;
    solids.push(car(g, rnd, x0 + (i + 0.5) * pitch + (rnd() - 0.5) * 0.2, rowZ + (rnd() - 0.5) * 0.4, 0));
  }
  // Pay kiosk and the blue P sign by the entrance.
  const kx = -LOT_W / 2 + 1.0, kz = LOT_D / 2 - 1.1;
  box(g, 1.3, 2.1, 1.3, paint(0xf1efe6, 0.6), kx, 1.1, kz);
  box(g, 1.34, 0.5, 0.9, paint(0x1d2730, 0.2, 0.4), kx + 0.02, 1.45, kz + 0.25);
  box(g, 1.7, 0.1, 1.7, paint(0x2f5f9a, 0.5), kx, 2.2, kz);
  solids.push({ x: kx, z: kz, hx: 0.7, hz: 0.7 });
  const px = LOT_W / 2 - 0.6, pz = LOT_D / 2 - 0.5;
  box(g, 0.1, 4.2, 0.1, steel, px, 2.1, pz);
  const face = factory?.createTextTexture
    ? (factory._lotParkingSign || (factory._lotParkingSign = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('P', '#1558b0', '#ffffff', 72, '停車場 每小時40元'), roughness: 0.5 })))
    : paint(0x1558b0, 0.5);
  box(g, 1.3, 1.3, 0.08, paint(0x1558b0, 0.5), px - 0.75, 3.5, pz);
  for (const [dz, ry] of [[0.045, 0], [-0.045, Math.PI]]) {
    const b = flat(part(g, new THREE.PlaneGeometry(1.24, 1.24), face, px - 0.75, 3.5, pz + dz));
    b.rotation.y = ry;
  }
  // Low wall round the back and sides.
  const wall = paint(0xb7b3aa, 0.9);
  box(g, LOT_W, 0.7, 0.18, wall, 0, 0.35, -LOT_D / 2 + 0.09);
  for (const sx of [-1, 1]) box(g, 0.18, 0.7, LOT_D - 2.4, wall, sx * (LOT_W / 2 - 0.09), 0.35, -1.2);
  return { group: g, solids };
}

function tuft(parent, rnd, x, z, tall = 0.5) {
  const leaf = paint([0x5f7f3a, 0x6f8f45, 0x7a8a4a, 0x8a9455][Math.floor(rnd() * 4)], 0.95);
  const m = flat(part(parent, new THREE.ConeGeometry(0.28 + rnd() * 0.3, tall + rnd() * tall, 5), leaf, x, 0, z));
  m.position.y = m.geometry.parameters.height / 2;
  return m;
}

function fencedLot(rnd, LOT_W, LOT_D) {
  const g = new THREE.Group();
  const sheet = paint([0x8fa9a3, 0xb9c0c2, 0x7f97b0, 0xa3a89a][Math.floor(rnd() * 4)], 0.55, 0.35), post = paint(0x5d646a, 0.6, 0.4);
  const h = 2.0;
  // Corrugated sheet hoarding on all four sides, a post every three metres on the street side.
  box(g, LOT_W, h, 0.08, sheet, 0, h / 2, LOT_D / 2 - 0.04);
  box(g, LOT_W, h, 0.08, sheet, 0, h / 2, -LOT_D / 2 + 0.04);
  for (const sx of [-1, 1]) box(g, 0.08, h, LOT_D, sheet, sx * (LOT_W / 2 - 0.04), h / 2, 0);
  for (let x = -LOT_W / 2; x <= LOT_W / 2 + 0.01; x += 3) flat(box(g, 0.1, h + 0.12, 0.1, post, x, (h + 0.12) / 2, LOT_D / 2 + 0.05));
  flat(box(g, LOT_W, 0.08, 0.1, post, 0, h - 0.25, LOT_D / 2 + 0.05));
  flat(box(g, LOT_W, 0.08, 0.1, post, 0, 0.45, LOT_D / 2 + 0.05));
  // Padlocked gate and a red "for sale" banner.
  flat(box(g, 3.2, h - 0.1, 0.06, paint(0x6b7278, 0.5, 0.5), LOT_W / 2 - 2.2, (h - 0.1) / 2, LOT_D / 2 + 0.03));
  flat(box(g, 2.6, 0.9, 0.04, paint(0xc62828, 0.6), -LOT_W / 2 + 1.8 + rnd() * Math.max(0.5, LOT_W - 8.5), 1.35, LOT_D / 2 + 0.07));
  // What shows over the top: a few scrubby trees and banana-like clumps.
  for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) {
    const x = (rnd() - 0.5) * (LOT_W - 3), z = (rnd() - 0.5) * (LOT_D - 3);
    flat(box(g, 0.14, 2.2, 0.14, paint(0x5b4a3a, 0.9), x, 1.1, z));
    const crown = flat(part(g, new THREE.IcosahedronGeometry(0.9 + rnd() * 0.7, 0), paint(rnd() < 0.5 ? 0x4f7a3a : 0x66883f, 0.95), x, 2.6 + rnd() * 0.5, z));
    crown.scale.y = 0.8;
  }
  flat(box(g, LOT_W - 0.3, 0.03, LOT_D - 0.3, paint(0x77705f, 0.98), 0, 0.08, 0));
  return { group: g, solids: [{ x: 0, z: 0, hx: LOT_W / 2, hz: LOT_D / 2, wall: true }] };
}

function weedyLot(rnd, LOT_W, LOT_D) {
  const g = new THREE.Group(), solids = [];
  flat(box(g, LOT_W, 0.03, LOT_D, paint(0x7d7a5e, 0.98), 0, 0.08, 0));
  for (let i = 0; i < 4; i++) {
    flat(box(g, 2 + rnd() * 4, 0.035, 2 + rnd() * 3, paint(rnd() < 0.5 ? 0x6f8a48 : 0x86905a, 0.98), (rnd() - 0.5) * Math.max(1, LOT_W - 6), 0.095 + i * 0.004, (rnd() - 0.5) * Math.max(1, LOT_D - 5)));
  }
  for (let i = 0; i < 16; i++) tuft(g, rnd, (rnd() - 0.5) * (LOT_W - 1), (rnd() - 0.5) * (LOT_D - 1), 0.35);
  // A rubble heap, a dumped sofa-sized crate and a row of concrete blocks keeping cars out.
  const rubble = flat(part(g, new THREE.IcosahedronGeometry(1.1, 0), paint(0x9a958a, 0.95), (rnd() - 0.5) * Math.max(1, LOT_W - 5), 0.25, -2 + rnd() * 2));
  rubble.scale.set(1.4, 0.45, 1);
  // Narrow plots fill gaps that may be the way through a block, so they stay open to ride across.
  for (let x = -LOT_W / 2 + 1; LOT_W >= 10 && x < LOT_W / 2; x += 2.4) {
    box(g, 1.1, 0.5, 0.5, paint(0xb5b1a8, 0.9), x, 0.25, LOT_D / 2 - 0.4);
    solids.push({ x, z: LOT_D / 2 - 0.4, hx: 0.55, hz: 0.25 });
  }
  return { group: g, solids };
}

export function createLotModel(factory, kind, seed = 1, w = LOT_W, d = LOT_D) {
  const rnd = mulberry(seed);
  const built = kind === 'parking' ? parkingLot(factory, rnd, w, d) : kind === 'fenced' ? fencedLot(rnd, w, d) : weedyLot(rnd, w, d);
  built.group.userData = { type: 'lot', kind, solids: built.solids };
  return built.group;
}

// World-space colliders for a lot's solid things, given the plot it stands on.
export function lotColliders(plot, solids) {
  const s = Math.sin(plot.yaw), c = Math.cos(plot.yaw), turned = Math.abs(s) > 0.5;
  return solids.map(o => {
    const x = plot.x + o.x * c + o.z * s, z = plot.z - o.x * s + o.z * c;
    const hx = turned ? o.hz : o.hx, hz = turned ? o.hx : o.hz;
    return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, type: o.wall ? 'wall' : 'box' };
  });
}
