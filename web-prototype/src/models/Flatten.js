import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A copy of a mesh's geometry with exactly position / normal / uv (+ colour),
// transformed by `matrix`, so any set of them can be merged.
// `tint` bakes a material colour into vertex colours; `atlas` remaps UVs into an atlas tile.
export function bakeGeometry(o, matrix, { tint = null, atlas = null, withColor = false, surface = null } = {}) {
  const src = o.geometry;
  const g = new THREE.BufferGeometry();
  const count = src.attributes.position.count;
  g.setAttribute('position', src.attributes.position.clone());
  if (src.index) g.setIndex(src.index.clone());
  if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal.clone());
  else g.computeVertexNormals();
  g.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  if (atlas) {
    const uv = g.attributes.uv;
    for (let i = 0; i < count; i++) uv.setXY(i, atlas.u0 + uv.getX(i) * atlas.su, atlas.v0 + uv.getY(i) * atlas.sv);
  }
  if (tint || withColor) {
    // Material colour (linear) times any vertex colours the mesh already had.
    const c = o.material.vertexColors && src.attributes.color?.itemSize >= 3 ? src.attributes.color : null;
    const r = tint ? tint.r : 1, gr = tint ? tint.g : 1, b = tint ? tint.b : 1;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = r * (c ? c.getX(i) : 1);
      colors[i * 3 + 1] = gr * (c ? c.getY(i) : 1);
      colors[i * 3 + 2] = b * (c ? c.getZ(i) : 1);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  if (surface) {
    // Roughness / metalness / emissive radiance (linear) of the source material.
    const rm = new Float32Array(count * 2), em = new Float32Array(count * 3);
    const e = surface.emissive, k = surface.emissiveIntensity ?? 1;
    for (let i = 0; i < count; i++) {
      rm[i * 2] = surface.roughness; rm[i * 2 + 1] = surface.metalness;
      em[i * 3] = e.r * k; em[i * 3 + 1] = e.g * k; em[i * 3 + 2] = e.b * k;
    }
    g.setAttribute('surfaceRM', new THREE.Float32BufferAttribute(rm, 2));
    g.setAttribute('surfaceEmissive', new THREE.Float32BufferAttribute(em, 3));
  }
  if (!g.index) {
    const index = new Uint32Array(count);
    for (let i = 0; i < count; i++) index[i] = i;
    g.setIndex(new THREE.BufferAttribute(index, 1));
  }
  g.applyMatrix4(matrix);
  return g;
}

export function isMergeableMesh(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return false;
  if (o.frustumCulled === false || o.renderOrder !== 0 || Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return false;
  const g = o.geometry;
  if (!g.attributes.position || Object.keys(g.morphAttributes).length) return false;
  // A second UV set (light / AO maps) is not carried into the merge.
  return !o.material.lightMap && !o.material.aoMap;
}

const hasOwnFunction = (obj) => Object.keys(obj).some(k => typeof obj[k] === 'function');

function collectRefs(value, out, depth = 0) {
  if (!value || depth > 2) return;
  if (value.isObject3D) { out.add(value); return; }
  if (Array.isArray(value)) value.forEach(v => collectRefs(v, out, depth + 1));
  else if (typeof value === 'object' && value.constructor === Object) Object.values(value).forEach(v => collectRefs(v, out, depth + 1));
}

// Merge the rigid, unreferenced meshes of a moving object (a parked van, a taxi)
// into one mesh per material, parented to the same root so moving the root still
// moves everything. Kept apart: named parts (code finds them with getObjectByName),
// anything referenced from userData or from `keep`, hidden parts, and their subtrees.
// Objects that carry their own animation functions are left untouched, because a
// closure may hold any of their children.
// With `wholeBody`, the caller vouches that only the root ever moves, so named
// parts and own functions don't block the merge (hidden parts still stay apart).
// With `look` (see StreetLife.vertexLook), meshes whose materials differ only in
// colour, roughness, metalness or glow also share a mesh: those are baked per vertex.
export function flattenRigid(root, keep = [], { wholeBody = false, look = null } = {}) {
  let animated = false;
  const refs = new Set(keep);
  root.traverse(o => {
    if (hasOwnFunction(o) || Object.values(o.userData).some(v => typeof v === 'function')) animated = true;
    collectRefs(o.userData, refs);
  });
  if (animated && !wholeBody) return 0;

  const kept = new Set();
  root.traverse(o => {
    if (o === root) return;
    if ((o.name && !wholeBody) || refs.has(o) || !o.visible) o.traverse(d => kept.add(d));
  });

  root.updateWorldMatrix(true, true);
  const toLocal = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse(o => {
    if (o === root || kept.has(o) || !isMergeableMesh(o)) return;
    const shared = look?.key(o.material) || null;
    const key = `${shared || o.material.uuid}:${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!groups.has(key)) groups.set(key, Object.assign([], { shared }));
    groups.get(key).push(o);
  });

  let removed = 0;
  const matrix = new THREE.Matrix4();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    // One material already: plain merge. Several look-alikes: bake what differs.
    const mixed = meshes.shared && meshes.some(o => o.material !== meshes[0].material);
    const material = mixed ? look.material(meshes.shared, meshes[0].material) : meshes[0].material;
    const withColor = !!meshes[0].material.vertexColors;
    const geometries = meshes.map(o => bakeGeometry(o, matrix.multiplyMatrices(toLocal, o.matrixWorld),
      mixed ? look.options(o.material) : { withColor }));
    const merged = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = meshes[0].receiveShadow;
    root.add(mesh);
    meshes.forEach(o => o.removeFromParent());
    removed += meshes.length - 1;
  }
  // Drop the plain groups that are now empty.
  const empty = [];
  root.traverse(o => { if (o !== root && !kept.has(o) && !o.isMesh && !o.isLight && o.children.length === 0 && o.type === 'Group') empty.push(o); });
  empty.forEach(o => o.removeFromParent());
  return removed;
}
