// RoadWear.js - what years of digging and traffic leave on a Taiwanese street: trench patches
// in newer and older asphalt, tar-sealed cracks, cast-iron manhole covers and utility hand-holes,
// kerbside drain grates and oil stains where scooters wait at the lights.
// roadWear(roads) is pure (seeded) so it can be tested; createRoadWear() lays every item into
// ONE vertex-coloured mesh. Nothing here is solid or scored: it is only the look of the surface.
import * as THREE from 'three';

const isVertical = r => r.x1 === r.x2;

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Asphalt tones: fresh black patches, weathered grey ones, and the brownish old seal coat.
export const PATCH_TONES = [0x17181b, 0x1d1e22, 0x34363b, 0x3c3d41, 0x2f2c2a];
const GUTTER = 0.5;   // grates sit this far in from the kerb

// Items: { kind, x, z, w, d, turn, tone } with w across the item and d along it before `turn`
// (radians about y). Kinds: patch, seam, crack, cover, hatch, grate, stain.
export function roadWear(roads, seed = 20261220) {
  const out = [], rand = rng(seed);
  for (const road of roads) {
    const v = isVertical(road), half = road.width / 2;
    const a = v ? Math.min(road.z1, road.z2) : Math.min(road.x1, road.x2), b = v ? Math.max(road.z1, road.z2) : Math.max(road.x1, road.x2);
    const c = v ? road.x1 : road.z1;
    // Inside another road's carriageway? (Kerb furniture stops at junction mouths.)
    const inJunction = (along) => roads.some(o => isVertical(o) !== v && Math.abs((v ? o.z1 : o.x1) - along) < o.width / 2 + 1 &&
      c >= Math.min(v ? o.x1 : o.z1, v ? o.x2 : o.z2) - 0.01 && c <= Math.max(v ? o.x1 : o.z1, v ? o.x2 : o.z2) + 0.01);
    const put = (kind, along, across, w, d, extra = {}) => out.push({ kind, x: v ? c + across : along, z: v ? along : c + across, w, d, turn: v ? 0 : Math.PI / 2, ...extra });
    for (let s = a + 4; s < b - 4; s += 6 + rand() * 7) {
      const r = rand(), across = (rand() * 2 - 1) * (half - 1.4), tone = PATCH_TONES[Math.floor(rand() * PATCH_TONES.length)];
      if (r < 0.34) put('patch', s, across, 0.7 + rand() * 0.6, 5 + rand() * 14, { tone });                  // pipe trench along the lane
      else if (r < 0.5) put('patch', s, 0, road.width - 0.5 - rand() * 3, 0.8 + rand() * 0.7, { tone });      // trench cut across the road
      else if (r < 0.72) put('patch', s, across, 1.6 + rand() * 1.8, 1.6 + rand() * 2.4, { tone });           // square repair
      else if (r < 0.88) put('crack', s, across, 0.05, 3 + rand() * 6, { bend: rand() * 2 - 1, tone: 0x121315 });
      else put('seam', s, (rand() < 0.5 ? -1 : 1) * half * 0.5, 0.07, 14 + rand() * 20, { tone: 0x15161a });
    }
    for (let s = a + 7; s < b - 4; s += 14 + rand() * 16) {
      const across = (rand() * 2 - 1) * (half - 1.2);
      if (rand() < 0.6) put('cover', s, across, 0.72, 0.72, { tone: rand() < 0.5 ? 0x45484c : 0x3a3530 });
      else put('hatch', s, across, 0.6 + (rand() < 0.4 ? 0.5 : 0), 0.9, { tone: 0x4a4d50, twin: rand() < 0.35 });
    }
    for (let s = a + 11; s < b - 6; s += 22 + rand() * 6) {
      if (inJunction(s)) continue;
      for (const side of [-1, 1]) put('grate', s + side * 2.5, side * (half - GUTTER), 0.42, 0.62, { tone: 0x2c2f32 });
    }
    // Oil and tyre grime where traffic queues before each junction, plus the odd drip elsewhere.
    for (let s = a + 5; s < b - 5; s += 6 + rand() * 20) {
      const queue = inJunction(s + 9) || inJunction(s - 9);
      if (!queue && rand() < 0.6) continue;
      put('stain', s, (rand() * 2 - 1) * (half - 1), 0.5 + rand() * (queue ? 1.3 : 0.7), 0.6 + rand() * (queue ? 1.8 : 0.8), { tone: 0x15161a, seed: Math.floor(rand() * 1e6) });
    }
  }
  return out;
}

// Heights: patches lie under the road paint (lines stay crisp), ironwork and stains on top of it.
const Y = { patch: 0.008, seam: 0.009, crack: 0.01, stain: 0.011, cover: 0.03, hatch: 0.03, grate: 0.03 };

export function createRoadWear(roads, seed) {
  const items = roadWear(roads, seed), pos = [], col = [], c = new THREE.Color();
  const tri = (x1, z1, x2, z2, x3, z3, y) => pos.push(x1, y, z1, x2, y, z2, x3, y, z3);
  const paint = (hex, n) => { c.setHex(hex); for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b); };
  // A w x d rectangle centred on (ox, oz) in the item's own frame, turned and moved into place.
  const rect = (it, ox, oz, w, d, hex, lift = 0) => {
    const cs = Math.cos(it.turn), sn = Math.sin(it.turn), y = Y[it.kind] + lift;
    const p = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([px, pz]) => {
      const lx = ox + px, lz = oz + pz;
      return [it.x + lx * cs + lz * sn, it.z - lx * sn + lz * cs];
    });
    tri(p[0][0], p[0][1], p[2][0], p[2][1], p[1][0], p[1][1], y);
    tri(p[0][0], p[0][1], p[3][0], p[3][1], p[2][0], p[2][1], y);
    paint(hex, 6);
  };
  const disc = (it, r, hex, lift = 0, wobble = null) => {
    const n = 10, y = Y[it.kind] + lift;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      const r0 = r * (wobble ? wobble(i) : 1), r1 = r * (wobble ? wobble((i + 1) % n) : 1);
      tri(it.x, it.z, it.x + Math.sin(a0) * r0 * (it.sx || 1), it.z + Math.cos(a0) * r0 * (it.sz || 1), it.x + Math.sin(a1) * r1 * (it.sx || 1), it.z + Math.cos(a1) * r1 * (it.sz || 1), y);
    }
    paint(hex, n * 3);
  };
  for (const it of items) {
    if (it.kind === 'patch' || it.kind === 'seam') rect(it, 0, 0, it.w, it.d, it.tone);
    else if (it.kind === 'crack') {
      // Three short legs that wander sideways: a sealed crack.
      const leg = it.d / 3;
      for (let k = 0; k < 3; k++) rect({ ...it, turn: it.turn + (k - 1) * 0.22 * it.bend }, (k - 1) * 0.12 * it.bend, (k - 1) * leg * 0.96, 0.06, leg * 1.05, it.tone);
    } else if (it.kind === 'cover') {
      disc(it, 0.42, 0x202225);                       // tar collar round the frame
      disc(it, 0.36, 0x5a5d61, 0.001);                // cast-iron frame
      disc(it, 0.31, it.tone, 0.002);
      for (let k = -2; k <= 2; k++) rect(it, k * 0.11, 0, 0.035, 0.5 - Math.abs(k) * 0.09, 0x2b2d30, 0.003);   // anti-slip ribs
      rect(it, 0, 0, 0.46, 0.035, 0x2b2d30, 0.003);
    } else if (it.kind === 'hatch') {
      const n = it.twin ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const oz = (k - (n - 1) / 2) * (it.d + 0.08);
        rect(it, 0, oz, it.w + 0.12, it.d + 0.12, 0x202225);
        rect(it, 0, oz, it.w, it.d, it.tone, 0.001);
        for (let r = -1; r <= 1; r++) rect(it, 0, oz + r * it.d * 0.28, it.w - 0.14, 0.03, 0x33363a, 0.002);
        rect(it, 0, oz, 0.1, 0.05, 0x1a1c1e, 0.003);    // lifting slot
      }
    } else if (it.kind === 'grate') {
      rect(it, 0, 0, it.w + 0.1, it.d + 0.1, 0x55585c);
      rect(it, 0, 0, it.w, it.d, 0x0d0e10, 0.001);
      for (let k = -2; k <= 2; k++) rect(it, 0, k * it.d * 0.19, it.w, 0.045, 0x4a4d51, 0.002);
    } else if (it.kind === 'stain') {
      const jag = rng(it.seed), w = Array.from({ length: 10 }, () => 0.8 + jag() * 0.2);
      disc({ ...it, sx: it.w, sz: it.d }, 1, it.tone, 0, i => w[i]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  }));
  mesh.name = 'roadWear';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.items = items.length;
  return mesh;
}
