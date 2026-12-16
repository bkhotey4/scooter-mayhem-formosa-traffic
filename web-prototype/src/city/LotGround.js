import * as THREE from 'three';

// The land between the outer roads used to be the same asphalt plane as the carriageway, so every
// empty lot read as one enormous road. lotSlabs() cuts that land into one slab per city block,
// set back behind the pavements, and gives each block a paving tone.
const PAVEMENT = 2.82;           // kerb + pavement, as laid by RoadMarkings
const INNER = 32;                // the strip between x = ±32 is CityGenerator's own ground
export const LOT_TONES = [0x70736f, 0x7a7972, 0x696c6a, 0x76736d, 0x6c6f72, 0x7c746d];

const vertical = r => r.x1 === r.x2;
const covers = (r, at) => {
  const [a, b] = vertical(r) ? [r.z1, r.z2] : [r.x1, r.x2];
  return at > Math.min(a, b) && at < Math.max(a, b);
};

export function lotSlabs(roads, { edgeX = 380, edgeZ = 630 } = {}) {
  const lines = (pick, edge) => [...new Set([-edge, edge, ...roads.filter(pick).map(r => (vertical(r) ? r.x1 : r.z1))])].sort((a, b) => a - b);
  const xs = lines(vertical, edgeX), zs = lines(r => !vertical(r), edgeZ);
  // Half width (plus pavement) of the road lying on a grid line where it borders this block, or 0.
  const inset = (isVertical, line, mid) => {
    let most = 0;
    for (const r of roads) {
      if (vertical(r) !== isVertical || (isVertical ? r.x1 : r.z1) !== line || !covers(r, mid)) continue;
      most = Math.max(most, r.width / 2 + PAVEMENT);
    }
    return most;
  };
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const midX = (xs[i] + xs[i + 1]) / 2, midZ = (zs[j] + zs[j + 1]) / 2;
      if (Math.abs(midX) < INNER) continue;
      const slab = {
        minX: xs[i] + inset(true, xs[i], midZ), maxX: xs[i + 1] - inset(true, xs[i + 1], midZ),
        minZ: zs[j] + inset(false, zs[j], midX), maxZ: zs[j + 1] - inset(false, zs[j + 1], midX),
        tone: LOT_TONES[(i * 7 + j * 13 + i * j) % LOT_TONES.length]
      };
      if (slab.maxX - slab.minX > 1 && slab.maxZ - slab.minZ > 1) out.push(slab);
    }
  }
  return out;
}

// One vertex-coloured mesh for every slab: a single draw call.
export function createLotGround(roads) {
  const slabs = lotSlabs(roads), pos = [], col = [], idx = [], c = new THREE.Color();
  slabs.forEach((s, n) => {
    pos.push(s.minX, 0, s.minZ, s.maxX, 0, s.minZ, s.maxX, 0, s.maxZ, s.minX, 0, s.maxZ);
    c.setHex(s.tone);
    for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
    idx.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  }));
  mesh.name = 'lotGround';
  mesh.position.y = 0.012;
  mesh.receiveShadow = true;
  mesh.userData.slabs = slabs.length;
  return mesh;
}
