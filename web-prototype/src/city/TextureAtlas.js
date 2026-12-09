import * as THREE from 'three';

// Hundreds of shop signs each carry their own small canvas texture, and a
// unique texture means a unique draw call. Packing them into a few shared
// atlases lets the static batcher merge the signs like any other geometry.
const ATLAS_SIZE = 2048;
const PAD = 4;           // edge bleed so mipmaps don't sample the neighbour tile
const MAX_TILE = 512;

function packable(mesh) {
  const m = mesh.material;
  const t = m.map;
  if (!t || !t.image || t.isCompressedTexture || t.isDataTexture || t.isVideoTexture) return false;
  if (m.emissiveMap && m.emissiveMap !== t) return false;
  if (m.normalMap || m.roughnessMap || m.metalnessMap || m.alphaMap || m.bumpMap) return false;
  const { width, height } = t.image;
  if (!width || !height || width > MAX_TILE || height > MAX_TILE) return false;
  if (t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping) return false;
  if (t.repeat.x !== 1 || t.repeat.y !== 1 || t.offset.x !== 0 || t.offset.y !== 0 || t.rotation !== 0 || !t.flipY) return false;
  const uv = mesh.geometry.attributes.uv;
  if (!uv) return false;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (u < -1e-4 || u > 1.0001 || v < -1e-4 || v > 1.0001) return false;
  }
  return true;
}

// Returns Map<mesh, { texture, u0, v0, su, sv }>: uv' = (u0 + u*su, v0 + v*sv).
export function buildAtlases(meshes) {
  const byTexture = new Map();
  for (const mesh of meshes) {
    if (!packable(mesh)) continue;
    const t = mesh.material.map;
    if (!byTexture.has(t)) byTexture.set(t, []);
    byTexture.get(t).push(mesh);
  }
  const result = new Map();
  if (byTexture.size < 2) return result;

  // Tallest first keeps the shelves tight.
  const textures = [...byTexture.keys()].sort((a, b) => b.image.height - a.image.height);
  let atlas = null;
  const atlases = [];
  const open = (colorSpace) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_SIZE;
    atlas = { canvas, ctx: canvas.getContext('2d'), x: 0, y: 0, shelf: 0, colorSpace, texture: null, sources: [] };
    atlases.push(atlas);
  };
  for (const colorSpace of new Set(textures.map(t => t.colorSpace))) {
    open(colorSpace);
    for (const t of textures.filter(tex => tex.colorSpace === colorSpace)) {
      const w = t.image.width + PAD * 2, h = t.image.height + PAD * 2;
      if (atlas.x + w > ATLAS_SIZE) { atlas.x = 0; atlas.y += atlas.shelf; atlas.shelf = 0; }
      if (atlas.y + h > ATLAS_SIZE) open(colorSpace);
      const px = atlas.x, py = atlas.y;
      // Stretched copy fills the padding with edge colour, then the exact copy on top.
      atlas.ctx.drawImage(t.image, px, py, w, h);
      atlas.ctx.drawImage(t.image, px + PAD, py + PAD);
      atlas.sources.push({ t, px: px + PAD, py: py + PAD });
      atlas.x += w;
      atlas.shelf = Math.max(atlas.shelf, h);
    }
  }
  for (const a of atlases) {
    if (!a.sources.length) continue;
    const texture = new THREE.CanvasTexture(a.canvas);
    texture.colorSpace = a.colorSpace;
    texture.anisotropy = 4;
    for (const { t, px, py } of a.sources) {
      const su = t.image.width / ATLAS_SIZE, sv = t.image.height / ATLAS_SIZE;
      // flipY: v = 1 is the top row of the canvas.
      const entry = { texture, u0: px / ATLAS_SIZE, v0: 1 - (py + t.image.height) / ATLAS_SIZE, su, sv, source: t };
      for (const mesh of byTexture.get(t)) result.set(mesh, entry);
    }
  }
  return result;
}
