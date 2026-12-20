// PavementWear.js - the look of a Taiwanese pavement laid over the plain grey strips of the outer
// and back streets: a band of red brick pavers along the kerb, slab joints, yellow tactile warning
// tiles where the pavement meets a junction, a grimy edge under the house fronts, slabs relaid in a
// different grey, and the odd utility hatch. pavementWear() is pure and seeded; createPavementWear()
// lays everything into ONE vertex-coloured mesh. Nothing here is solid.
import * as THREE from 'three';
import { roadDressing, DRESSING_LOOK } from './RoadMarkings.js';

const isVertical = r => r.x1 === r.x2;
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const BRICK_BAND = 0.62, SLAB_PITCH = 3;
const BRICK = [0x8c5a4a, 0x93604d, 0x855345], JOINT = 0x6d6963, GRIME = 0x7c7871, TACTILE = 0xc7a12c;
const RELAID = [0x9b978f, 0x858179, 0xa29e95, 0x7f7b74];

// Items: { kind, x, z, w, d, tone } with w along x and d along z, like roadDressing's boxes.
// Kinds: brick, joint, grime, tactile, relaid, hatch.
export function pavementWear(roads, seed = 1220) {
  const strips = roadDressing(roads).filter(b => b.kind === 'pavement'), rand = rng(seed), out = [];
  const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  // Where each strip begins and ends, so a strip can tell whether another one carries on from it.
  const ends = new Set();
  for (const s of strips) {
    const v = s.d > s.w;
    ends.add(key(v ? s.x : s.x - s.w / 2, v ? s.z - s.d / 2 : s.z) + 'a');
    ends.add(key(v ? s.x : s.x + s.w / 2, v ? s.z + s.d / 2 : s.z) + 'b');
  }
  for (const s of strips) {
    const v = s.d > s.w, len = v ? s.d : s.w, wide = v ? s.w : s.d, at = v ? s.z : s.x, c = v ? s.x : s.z;
    // The kerb is on the side of the nearest road running the same way.
    let road = null, best = Infinity;
    for (const r of roads) {
      if (isVertical(r) !== v) continue;
      const gap = Math.abs((v ? r.x1 : r.z1) - c);
      if (gap < best) { best = gap; road = r; }
    }
    const kerb = Math.sign((v ? road.x1 : road.z1) - c) || 1;
    const put = (kind, along, long, across, broad, tone) => out.push(v
      ? { kind, x: c + across, z: along, w: broad, d: long, tone } : { kind, x: along, z: c + across, w: long, d: broad, tone });
    const slabW = wide - BRICK_BAND, slabC = -kerb * BRICK_BAND / 2;      // the grey part, away from the kerb
    put('brick', at, len, kerb * (wide - BRICK_BAND) / 2, BRICK_BAND, BRICK[Math.floor(rand() * BRICK.length)]);
    put('joint', at, len, kerb * (wide / 2 - BRICK_BAND), 0.035, JOINT);
    put('joint', at, len, slabC, 0.03, JOINT);
    put('grime', at, len, -kerb * (wide / 2 - 0.14), 0.28, GRIME);
    const from = at - len / 2;
    for (let p = from + SLAB_PITCH / 2; p < from + len - 0.2; p += SLAB_PITCH) put('joint', p, 0.03, slabC, slabW, JOINT);
    for (let p = from + SLAB_PITCH; p < from + len - SLAB_PITCH; p += SLAB_PITCH) {
      const r = rand();
      if (r < 0.1) put('relaid', p, SLAB_PITCH / 2 - 0.03, slabC + (rand() < 0.5 ? -1 : 1) * slabW / 4, slabW / 2 - 0.03, RELAID[Math.floor(rand() * RELAID.length)]);
      else if (r < 0.14) put('hatch', p + 0.4, 0.5, slabC + (rand() - 0.5) * (slabW - 0.9), 0.5, 0x5b5e60);
    }
    // Tactile warning tiles across the pavement where it stops at a junction mouth.
    const lowOpen = !ends.has(key(v ? s.x : s.x - s.w / 2, v ? s.z - s.d / 2 : s.z) + 'b');
    const highOpen = !ends.has(key(v ? s.x : s.x + s.w / 2, v ? s.z + s.d / 2 : s.z) + 'a');
    if (lowOpen) put('tactile', from + 0.75, 0.6, slabC, slabW - 0.3, TACTILE);
    if (highOpen) put('tactile', from + len - 0.75, 0.6, slabC, slabW - 0.3, TACTILE);
  }
  return out;
}

const LIFT = { brick: 0.004, grime: 0.004, relaid: 0.004, joint: 0.006, tactile: 0.007, hatch: 0.007 };

export function createPavementWear(roads, seed) {
  const items = pavementWear(roads, seed), pos = [], col = [], c = new THREE.Color();
  const top = DRESSING_LOOK.pavement.y + DRESSING_LOOK.pavement.h / 2;
  const quad = (x, z, w, d, hex, y) => {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    pos.push(x0, y, z0, x1, y, z1, x1, y, z0, x0, y, z0, x0, y, z1, x1, y, z1);
    c.setHex(hex);
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
  };
  for (const it of items) {
    const y = top + LIFT[it.kind];
    quad(it.x, it.z, it.w, it.d, it.tone, y);
    if (it.kind === 'hatch') quad(it.x, it.z, it.w - 0.1, it.d - 0.1, 0x6d7072, y + 0.001);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  mesh.name = 'pavementWear';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.items = items.length;
  return mesh;
}
