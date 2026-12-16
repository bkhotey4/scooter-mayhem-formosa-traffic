import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildAtlases } from './TextureAtlas.js';
import { bakeGeometry, isMergeableMesh } from '../models/Flatten.js';
import { outerDistrictAt } from './OuterDistricts.js';
import { box, part, rod, paint, sign, createFoodStall, createLantern, createTempleGate } from '../models/StreetArt.js';
import { createTree, createStreetLamp } from '../models/StreetsceneModels.js';

export const DISTRICTS = [
  { name: '民生早餐街', sub: '豆漿香・騎樓晨光', maxZ: -60 },
  { name: '福安廟埕夜市', sub: '燈籠巷・街邊小吃', maxZ: 65 },
  { name: '榕樹老城區', sub: '老店招牌・慢行生活', maxZ: Infinity }
];

export function enrichStreet(scene, factory, colliders) {
  const steel = paint(0x384c4c, 0.45, 0.5);
  // Lamp posts and street trees share the kerb strip; each block keeps to one species, as planted streets do.
  let n = 0;
  for (let z = -386; z < 400; z += 28) {
    if (CROSS_STREETS.some(c => Math.abs(z - c) < 16) || CROSS_STREETS.some(c => Math.abs(z + 5 - c) < 16)) continue;
    const kind = Math.floor((z + 420) / 115) % 2 ? 'camphor' : 'banyan';
    for (const side of [-1, 1]) {
      const lamp = createStreetLamp(factory, -side);
      lamp.position.set(side * 8.6, 0, z);
      // Lens position, for the night light pools (game/NightLights.js).
      (factory.lampHeads ||= []).push(new THREE.Vector3(side * 8.6 - side * 2.22, 8.34, z));
      scene.add(lamp);
      const tree = createTree({ kind, seed: ++n, lean: [-side * 0.9, 0], detail: 2 });
      tree.position.set(side * 8.8, 0, z + 5);
      scene.add(tree);
      colliders.push({ minX: side * 8.8 - 0.6, maxX: side * 8.8 + 0.6, minZ: z + 4.4, maxZ: z + 5.6, type: 'box' });
    }
  }
  // Cross streets get a lamp on each of their four pavement stretches beside the avenue,
  // reaching over the cross street, so side roads are not black holes at night.
  for (const cz of CROSS_STREETS) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lamp = createStreetLamp(factory, 1);
      lamp.position.set(sx * 20, 0, cz + sz * 6.9);
      lamp.rotation.y = sz * Math.PI / 2;
      (factory.lampHeads ||= []).push(new THREE.Vector3(sx * 20, 8.34, cz + sz * (6.9 - 2.22)));
      scene.add(lamp);
    }
  }
  const stalls = [
    [-8.3, -122, '手作飯糰', 0x3e7772], [8.3, -80, '古早味豆花', 0xb78a4c],
    [-8.3, -8, '炭烤香腸', 0xb65240], [8.3, 32, '現炸鹽酥雞', 0xb78a4c],
    [-8.3, 58, '阿婆地瓜球', 0x3e7772], [8.3, 130, '冰涼愛玉', 0x49657c]
  ];
  stalls.forEach(([x, z, title, color]) => {
    const stall = createFoodStall(factory, title, color);
    stall.position.set(x, 0.25, z);
    stall.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(stall);
    colliders.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 1.4, maxZ: z + 1.4, type: 'box' });
  });
  const gate = createTempleGate(factory);
  gate.position.z = 4;
  gate.rotation.y = Math.PI;
  scene.add(gate);
  for (const x of [-4.5, -2.8, 2.8, 4.5]) (factory.lanternHeads ||= []).push(new THREE.Vector3(x, 5.25, 4));
  for (const x of [-6.5, 6.5]) colliders.push({ minX: x - 0.5, maxX: x + 0.5, minZ: 3.5, maxZ: 4.5, type: 'box' });
  for (const z of [-48, -24, 24, 48]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-10, 7, z), new THREE.Vector3(0, 5.8, z), new THREE.Vector3(10, 7, z)]);
    part(scene, new THREE.TubeGeometry(curve, 20, 0.025, 5, false), steel);
    for (let i = 1; i < 10; i++) {
      const lantern = createLantern();
      lantern.position.copy(curve.getPoint(i / 10));
      lantern.position.y -= 0.4;
      // For the night halos (game/NightLights.js).
      (factory.lanternHeads ||= []).push(lantern.position.clone());
      scene.add(lantern);
    }
  }
  // Utility lines and distant buildings give depth beyond the two street walls.
  utilityPoles(scene, colliders);
  backstreetPoles(scene, colliders);
}

// Concrete utility poles along both kerbs of Main Avenue, staggered, with
// cross-arms, insulators, a pole transformer on every other one, and the
// sagging lines between them plus service drops to the shophouses.
const CROSS_STREETS = [-420, -345, -230, -115, 0, 115, 230, 345, 420];
function utilityPoles(scene, colliders) {
  const concrete = paint(0x9d9a91, 0.9), arm = paint(0x4a4f4c, 0.7), ceramic = paint(0xe8e4da, 0.4), wire = paint(0x161616, 0.8);
  const can = paint(0x7e8f86, 0.5, 0.3), yellow = paint(0xf2c21a, 0.6), black = paint(0x1b1b1b, 0.7), paper = paint(0xf1eee4, 0.8);
  const group = new THREE.Group();
  const quiet = (mesh) => { mesh.castShadow = false; return mesh; };
  // A line hanging between two points: a three-sided tube with `sag` metres of droop.
  const line = (a, b, sag, radius = 0.014) => {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(mid[0], mid[1] - sag, mid[2]), new THREE.Vector3(...b));
    quiet(part(group, new THREE.TubeGeometry(curve, 6, radius, 3, false), wire));
  };
  for (const side of [-1, 1]) {
    const x = side * 6.98;
    let last = null, index = 0;
    for (let z = -404 + (side > 0 ? 0 : 16); z <= 404; z += 32) {
      if (CROSS_STREETS.some(c => Math.abs(z - c) < 13)) continue;
      index++;
      part(group, new THREE.CylinderGeometry(0.11, 0.17, 9.6, 8), concrete, x, 4.8, z);
      for (let k = 0; k < 4; k++) quiet(part(group, new THREE.CylinderGeometry(0.176, 0.18, 0.22, 8, 1, true), k % 2 ? black : yellow, x, 0.9 + k * 0.22, z));
      quiet(box(group, 0.2, 0.28, 0.01, paper, x - side * 0.02, 1.95, z + 0.16));          // pasted flyer
      const arms = [[9.15, 1.9], [8.3, 1.5]];
      for (const [y, w] of arms) {
        box(group, w, 0.1, 0.1, arm, x, y, z);
        for (const dx of [-0.42, 0, 0.42]) quiet(part(group, new THREE.CylinderGeometry(0.045, 0.06, 0.16, 6), ceramic, x + dx * w, y + 0.13, z));
      }
      quiet(box(group, 0.34, 0.24, 0.5, black, x - side * 0.05, 6.1, z));                  // telecom splice case
      if (index % 2) {
        // Pole transformer with its bracket and the fuse cut-outs above it.
        part(group, new THREE.CylinderGeometry(0.34, 0.34, 0.95, 10), can, x + side * 0.5, 7.0, z);
        quiet(part(group, new THREE.CylinderGeometry(0.36, 0.36, 0.05, 10), arm, x + side * 0.5, 7.5, z));
        box(group, 0.5, 0.08, 0.08, arm, x + side * 0.25, 6.7, z);
        for (const dz of [-0.2, 0.2]) quiet(part(group, new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6), ceramic, x + side * 0.5, 7.66, z + dz));
      }
      colliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, type: 'box' });
      // Service drops: two to the near shopfronts, one across the avenue.
      line([x, 8.3, z], [side * 10.4, 6.6 + (index % 3) * 0.5, z + 5.5], 0.25);
      line([x, 8.3, z], [side * 10.4, 7.2 - (index % 2) * 0.6, z - 6.5], 0.25);
      line([x, 8.25, z], [-side * 10.4, 7.4, z + (index % 2 ? 3 : -3)], 0.7);
      if (last !== null) {
        for (const dx of [-0.8, 0, 0.8]) line([x + dx, 9.3, last], [x + dx, 9.3, z], 0.45);
        for (const dx of [-0.63, 0.63]) line([x + dx, 8.45, last], [x + dx, 8.45, z], 0.55);
        line([x - side * 0.05, 6.1, last], [x - side * 0.05, 6.1, z], 0.6, 0.035);          // telecom bundle
        line([x - side * 0.05, 5.75, last], [x - side * 0.05, 5.75, z], 0.75, 0.02);
      }
      last = z;
    }
  }
  scene.add(group);
}

// Plainer poles for the two back lanes and the outer avenues: one cross-arm,
// three high-voltage lines, a low-voltage pair and the telecom bundle, with a
// transformer on every third pole. `x` is the kerb the run stands on.
const POLE_RUNS = [
  { x: -28.3, from: -214, to: 214, offset: 0 }, { x: 28.3, from: -214, to: 214, offset: 18 },
  { x: -71.6, from: -470, to: 470, offset: 6 }, { x: 71.6, from: -470, to: 470, offset: 24 },
  { x: -131.6, from: -530, to: 530, offset: 12 }, { x: 131.6, from: -530, to: 530, offset: 30 },
  { x: -202.4, from: -530, to: 530, offset: 20 }, { x: 217.6, from: -530, to: 530, offset: 2 }
];
const POLE_CROSSINGS = [-540, -480, -420, -345, -230, -115, 0, 115, 230, 345, 420, 480, 540];
function backstreetPoles(scene, colliders) {
  const concrete = paint(0x9d9a91, 0.9), arm = paint(0x4a4f4c, 0.7), wire = paint(0x161616, 0.8), can = paint(0x7e8f86, 0.5, 0.3);
  const yellow = paint(0xf2c21a, 0.6), group = new THREE.Group();
  const line = (a, b, sag, radius = 0.016) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2), new THREE.Vector3(...b));
    part(group, new THREE.TubeGeometry(curve, 4, radius, 3, false), wire);
  };
  for (const run of POLE_RUNS) {
    const x = run.x, side = Math.sign(x);
    let last = null, index = 0;
    for (let z = run.from + run.offset; z <= run.to; z += 36) {
      if (POLE_CROSSINGS.some(c => Math.abs(z - c) < 12)) continue;
      index++;
      part(group, new THREE.CylinderGeometry(0.11, 0.16, 9, 7), concrete, x, 4.5, z);
      part(group, new THREE.CylinderGeometry(0.168, 0.172, 0.7, 7, 1, true), yellow, x, 1.2, z);
      box(group, 1.7, 0.1, 0.1, arm, x, 8.6, z);
      if (index % 3 === 1) part(group, new THREE.CylinderGeometry(0.33, 0.33, 0.9, 8), can, x - side * 0.48, 6.6, z);
      colliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, type: 'box' });
      if (last !== null && z - last < 80) {
        for (const dx of [-0.75, 0, 0.75]) line([x + dx, 8.72, last], [x + dx, 8.72, z], 0.5);
        line([x, 7.7, last], [x, 7.7, z], 0.6);
        line([x - side * 0.05, 5.9, last], [x - side * 0.05, 5.9, z], 0.7, 0.035);
      }
      last = z;
    }
  }
  scene.add(group);
}


// Material properties that change how a mesh looks. Two materials that agree on all
// of them render identically, so their meshes can share one draw call.
const MATERIAL_KEYS = [
  'emissive', 'emissiveIntensity', 'roughness', 'metalness', 'specular', 'shininess',
  'map', 'emissiveMap', 'normalMap', 'normalScale', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap',
  'lightMap', 'bumpMap', 'envMap', 'envMapIntensity', 'clearcoat', 'transmission', 'sheen', 'ior',
  'transparent', 'opacity', 'side', 'flatShading', 'vertexColors', 'depthWrite', 'depthTest', 'alphaTest',
  'fog', 'toneMapped', 'wireframe', 'blending', 'colorWrite', 'dithering', 'premultipliedAlpha',
  'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'visible'
];
const BATCH_CELL = 160; // metres; small enough that frustum culling still drops most chunks
const TINTABLE = new Set(['MeshStandardMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial']);

// Base colour is left out on purpose: batches bake it into vertex colours, so a red
// box and a cream box with otherwise equal materials share one draw call.
// `shared` materials are changed at runtime (weather, neon), so they are never
// swapped for a look-alike: the batch keeps the original object.
export function isTintable(material, shared) {
  return TINTABLE.has(material.type) && !shared.has(material) && !Object.keys(material.userData).length &&
    !Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile');
}
// Standard materials without roughness/metalness maps also carry roughness,
// metalness and emission per vertex (see surfaceShader), so those leave the key too.
const PER_VERTEX_SURFACE = new Set(['roughness', 'metalness', 'emissive', 'emissiveIntensity']);
export function usesVertexSurface(material) {
  return material.type === 'MeshStandardMaterial' && !material.roughnessMap && !material.metalnessMap;
}
export function materialSignature(material, shared, atlas = null) {
  if (!isTintable(material, shared)) return `id:${material.uuid}`;
  const surface = usesVertexSurface(material);
  const parts = [material.type, surface ? 'vsurf' : ''];
  for (const key of MATERIAL_KEYS) {
    if (surface && PER_VERTEX_SURFACE.has(key)) continue;
    // Every batch material is vertex-coloured, so a mesh that already was can join the rest.
    if (key === 'vertexColors') continue;
    const v = atlas && (key === 'map' || (key === 'emissiveMap' && material.emissiveMap)) ? atlas : material[key];
    if (v === undefined || v === null) parts.push('-');
    else if (v.isColor) parts.push(v.getHexString());
    else if (v.isTexture) parts.push(v.uuid);
    else if (v.isVector2) parts.push(`${v.x},${v.y}`);
    else parts.push(String(v));
  }
  return parts.join('|');
}

function isStaticCandidate(o) {
  if (o.userData.noBatch || !isMergeableMesh(o)) return false;
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

// Reads roughness, metalness and emissive radiance from vertex attributes, so
// meshes with different finishes still share one draw call.
function applySurfaceShader(material) {
  material.roughness = 1;
  material.metalness = 1;
  material.emissive.setRGB(1, 1, 1);
  material.emissiveIntensity = 1;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 surfaceRM;\nattribute vec3 surfaceEmissive;\nvarying vec2 vSurfaceRM;\nvarying vec3 vSurfaceEmissive;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvSurfaceRM = surfaceRM;\nvSurfaceEmissive = surfaceEmissive;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurfaceRM;\nvarying vec3 vSurfaceEmissive;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vSurfaceEmissive;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurfaceRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurfaceRM.y;');
  };
  material.customProgramCacheKey = () => 'vertex-surface';
}

// The same trick for moving props (see flattenRigid's `look`): opaque, untextured
// materials that differ only in colour and finish collapse into one vertex-coloured
// material, shared by every prop. `sharedMaterials` change at runtime and stay as they are.
export function vertexLook(sharedMaterials = []) {
  const shared = new Set(sharedMaterials), canonical = new Map();
  const plain = (m) => isTintable(m, shared) && !m.transparent && !m.map && !m.emissiveMap && !m.alphaMap && !m.normalMap;
  return {
    key: (material) => plain(material) ? materialSignature(material, shared) : null,
    material(signature, sample) {
      if (!canonical.has(signature)) {
        const material = sample.clone();
        material.color.setRGB(1, 1, 1);
        material.vertexColors = true;
        if (usesVertexSurface(sample)) applySurfaceShader(material);
        canonical.set(signature, material);
      }
      return canonical.get(signature);
    },
    options: (material) => ({ tint: material.color, surface: usesVertexSurface(material) ? material : null })
  };
}

export function batchStaticStreet(scene, roots, sharedMaterials = []) {
  scene.updateMatrixWorld(true);
  const shared = new Set(sharedMaterials);
  const canonical = new Map(); // signature -> material used by every batch with that look
  const batches = new Map(), sourceMeshes = [];
  const sphere = new THREE.Sphere();
  const candidates = [];
  for (const root of roots) root.traverse(o => { if (isStaticCandidate(o)) candidates.push(o); });
  const atlases = buildAtlases(candidates.filter(o => isTintable(o.material, shared)));
  for (const o of candidates) {
    const atlas = atlases.get(o);
    const sig = materialSignature(o.material, shared, atlas?.texture);
    if (!canonical.has(sig)) {
      let material = o.material;
      if (!sig.startsWith('id:')) {
        material = o.material.clone();
        material.color.setRGB(1, 1, 1);
        material.vertexColors = true;
        if (usesVertexSurface(o.material)) applySurfaceShader(material);
        if (atlas) {
          material.map = atlas.texture;
          if (o.material.emissiveMap) material.emissiveMap = atlas.texture;
        }
      }
      canonical.set(sig, material);
    }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    // Huge pieces (ground, river, boundary walls) would stretch a chunk's bounds
    // across the map and defeat culling, so they batch by look alone.
    const cell = sphere.radius > BATCH_CELL ? 'big'
      : `${Math.floor(sphere.center.x / BATCH_CELL)},${Math.floor(sphere.center.z / BATCH_CELL)}`;
    const key = `${sig}#${cell}#${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!batches.has(key)) batches.set(key, { material: canonical.get(sig), cast: o.castShadow, receive: o.receiveShadow, meshes: [] });
    batches.get(key).meshes.push(o);
    sourceMeshes.push(o);
  }
  for (const batch of batches.values()) {
    const tinted = batch.material !== batch.meshes[0].material || !batch.meshes.every(o => o.material === batch.material);
    const geometries = batch.meshes.map(o => bakeGeometry(o, o.matrixWorld, tinted
      ? { tint: o.material.color, atlas: atlases.get(o), surface: usesVertexSurface(batch.material) ? o.material : null }
      : { withColor: !!batch.material.vertexColors }));
    const merged = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    if (!merged) continue;
    batch.meshes.forEach(o => { o.userData.batched = true; });
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, batch.material);
    mesh.castShadow = batch.cast;
    mesh.receiveShadow = batch.receive;
    mesh.matrixAutoUpdate = false;
    mesh.name = 'static-street-batch';
    scene.add(mesh);
  }
  const merged = sourceMeshes.filter(o => o.userData.batched);
  merged.forEach(o => o.removeFromParent());
  // Drop groups the batch emptied; they would only cost a matrix update each frame.
  const hasContent = (obj) => obj.isMesh || obj.isLight || obj.isPoints || obj.isLine || obj.isSprite || obj.children.some(hasContent);
  for (const root of roots) if (root.parent === scene && !hasContent(root)) root.removeFromParent();
  // Geometry and materials may be shared by clones; release each only after every copy merged.
  const retainedGeo = new Set(), retainedMat = new Set();
  scene.traverse(o => { if (o.isMesh) { retainedGeo.add(o.geometry); [].concat(o.material).forEach(m => retainedMat.add(m)); } });
  new Set(merged.map(o => o.geometry)).forEach(g => { if (!retainedGeo.has(g)) g.dispose(); });
  const retainedTex = new Set();
  retainedMat.forEach(m => { if (m.map) retainedTex.add(m.map); if (m.emissiveMap) retainedTex.add(m.emissiveMap); });
  new Set(merged.map(o => o.material)).forEach(m => { if (!retainedMat.has(m) && !shared.has(m)) m.dispose(); });
  // Sign textures now live in an atlas; free the originals nobody else draws with.
  new Set(merged.map(o => atlases.get(o)?.source).filter(Boolean)).forEach(t => { if (!retainedTex.has(t)) t.dispose(); });
}

export class StreetLife {
  constructor(scene, factory, gameMode) {
    this.gameMode = gameMode;
    this.elapsed = 0;
    this.collected = 0;
    this.hud = document.getElementById('street-progress');
    this.districtHud = document.getElementById('district-name');
    this.detailHud = document.getElementById('district-detail');
    this.tokens = [];
    const places = [[2.4, -118], [-2.4, -72], [2.4, -38], [-2.4, 12], [2.4, 64], [-2.4, 122]];
    const names = ['飯糰', '豆花', '香腸', '雞排', '地瓜球', '愛玉'];
    const tokenGeo = new THREE.TorusGeometry(0.48, 0.055, 8, 24);
    places.forEach(([x, z], i) => {
      const mesh = new THREE.Group();
      part(mesh, tokenGeo, factory.materials.neonYellow);
      const cup = part(mesh, new THREE.CylinderGeometry(0.17, 0.12, 0.38, 12), paint(0xe4bd78));
      box(mesh, 0.32, 0.025, 0.32, paint(0xf6e5c5), 0, 0.2, 0, 0.01);
      rod(mesh, [0.04, 0.15, 0], [0.1, 0.44, 0], 0.018, paint(0x984b43));
      for (let p = 0; p < 5; p++) part(mesh, new THREE.SphereGeometry(0.03, 6, 4), paint(0x493329), (p - 2) * 0.045, -0.11, 0.11);
      mesh.position.set(x, 1.05, z);
      scene.add(mesh);
      this.tokens.push({ mesh, x, z, name: names[i], collected: false });
    });
    this.renderProgress();
  }
  // Real-street district: the district line shows the road you are on, and the
  // snack tokens move onto its streets.
  useRealStreets(cityData) {
    this.roadNameAt = cityData.roadNameAt;
    this.areaName = cityData.name;
    const start = cityData.bobaShop, h = cityData.startHeading || 0;
    this.tokens.forEach((t, i) => {
      // Along the first ride from the start, then scattered over the drop-off streets.
      const d = cityData.destinations[(i * 5) % cityData.destinations.length]?.pos;
      const x = i < 2 ? start.x + Math.sin(h) * (45 + i * 60) : d.x, z = i < 2 ? start.z + Math.cos(h) * (45 + i * 60) : d.z + 4;
      t.x = x; t.z = z;
      t.mesh.position.set(x, 1.05, z);
    });
  }
  reset() {
    this.collected = 0;
    this.tokens.forEach(t => { t.collected = false; t.mesh.visible = true; });
    this.renderProgress();
  }
  renderProgress() {
    if (this.hud) this.hud.textContent = this.collected === 6 ? `在地美食家！全套集章完成${this.gameMode.state === 'EXPLORING' ? '（練習）' : ' +$300'}` : `美食集章 ${this.collected} / 6 · 沿路收集金色珍奶`;
  }
  update(dt, controller, active) {
    this.elapsed += dt;
    let district = this.roadNameAt ? null : outerDistrictAt(controller.position.x, controller.position.z);
    if (this.roadNameAt) {
      // Looked up a few times a second, not every frame.
      this.roadTimer = (this.roadTimer || 0) - dt;
      if (this.roadTimer <= 0 || !this.roadDistrict) {
        this.roadTimer = 0.4;
        const name = this.roadNameAt(controller.position.x, controller.position.z);
        if (name || !this.roadDistrict) this.roadDistrict = { name: name || this.areaName, sub: `${this.areaName}・實景街區` };
      }
      district = this.roadDistrict;
    } else if (district) {
      // Outer neighbourhoods built by OuterDistricts.js.
    } else if (Math.abs(controller.position.z) > 174) {
      district = { name: controller.position.z < 0 ? '北門公園環道' : '南環休息站', sub: '環線串接・自由探索' };
    } else if (controller.position.x < -54) {
      district = { name: '榕樹河堤', sub: '河岸綠蔭・夕照慢行' };
    } else if (controller.position.x > 54) {
      district = { name: controller.position.z < -10 ? '花磚住宅街' : '燈籠夜市支路', sub: '巷弄生活・探索集章' };
    } else if (controller.position.x < -20) {
      district = { name: '西巷老街捷徑', sub: '防火窄弄・文青老宅' };
    } else if (controller.position.x > 20) {
      district = { name: '東側夜市後巷', sub: '飄香攤販・紅燈籠・鑽縫避車潮' };
    } else {
      district = DISTRICTS.find(d => controller.position.z < d.maxZ);
    }
    if (!this.currentDistrict || this.currentDistrict.name !== district.name) {
      this.currentDistrict = district;
      if (this.districtHud) this.districtHud.textContent = district.name;
      if (this.detailHud) this.detailHud.textContent = district.sub;
    }
    for (const t of this.tokens) {
      if (t.collected) continue;
      t.mesh.rotation.y = this.elapsed * 1.3;
      t.mesh.position.y = 1.05 + Math.sin(this.elapsed * 2 + t.z) * 0.12;
      if (active && Math.hypot(controller.position.x - t.x, controller.position.z - t.z) < 1.25) {
        t.collected = true;
        t.mesh.visible = false;
        this.collected++;
        this.gameMode.addCombo(`${t.name}集章`, 150);
        if (this.collected === 6) {
          this.gameMode.addCombo('在地美食家・全套完成', 1200);
          if (this.gameMode.state === 'DELIVERING') this.gameMode.totalEarnings += 300;
        }
        this.renderProgress();
      }
    }
  }
}
