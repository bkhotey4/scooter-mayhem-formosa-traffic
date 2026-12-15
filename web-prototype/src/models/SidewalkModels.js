import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { cached } from './TrafficModels.js';
import { bakeGeometry, isMergeableMesh } from './Flatten.js';

// Sidewalk clutter: temple pigeons, the parking-spot hogs, the red flower
// pots and the Taipower box. Moving ones are baked down to one
// vertex-coloured mesh per rigid piece, so each costs fewer draw calls than
// the block models they replace. The pigeon's userData head / wingL / wingR
// stay separate groups for the bob and the flap.

const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
const GLOSS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.45 });

// Merge every plain-coloured mesh under `root` into at most two meshes (matte
// and glossy), colours baked per vertex. Subtrees in `skip`, hidden meshes and
// textured or unlit materials are left alone.
export function bakePlain(root, skip = []) {
  const skipped = new Set();
  for (const s of skip) s.traverse(o => skipped.add(o));
  root.updateWorldMatrix(true, true);
  const toLocal = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4();
  const sets = { matte: [], gloss: [] };
  root.traverse(o => {
    if (skipped.has(o) || !o.visible || !isMergeableMesh(o)) return;
    const mat = o.material;
    if (mat.type !== 'MeshStandardMaterial' || mat.map || mat.transparent || mat === MATTE || mat === GLOSS) return;
    if (mat.emissiveIntensity > 1 && mat.emissive.getHex()) return;   // neon keeps its own glowing material
    sets[mat.roughness < 0.4 || mat.metalness > 0.3 ? 'gloss' : 'matte'].push(o);
  });
  for (const [kind, meshes] of Object.entries(sets)) {
    if (!meshes.length) continue;
    const geos = meshes.map(o => bakeGeometry(o, m.multiplyMatrices(toLocal, o.matrixWorld), { tint: o.material.color }));
    const merged = mergeGeometries(geos);
    geos.forEach(g => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, kind === 'gloss' ? GLOSS : MATTE);
    mesh.castShadow = true; mesh.receiveShadow = true;
    meshes.forEach(o => o.removeFromParent());
    root.add(mesh);
  }
  const empty = [];
  root.traverse(o => { if (o !== root && !skipped.has(o) && o.type === 'Group' && !o.children.length && !o.name) empty.push(o); });
  empty.forEach(o => o.removeFromParent());
  return root;
}

const ball = (w, h) => cached(`sw-ball${w}/${h}`, () => new THREE.SphereGeometry(1, w, h));
// Ellipsoid: unit sphere scaled to the three radii.
function ell(parent, mat, x, y, z, rx, ry = rx, rz = rx, w = 12, h = 8) {
  const mesh = part(parent, ball(w, h), mat, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}
function cyl(parent, mat, rTop, rBottom, h, x, y, z, sides = 12, open = false) {
  return part(parent, cached(`sw-cyl${rTop}/${rBottom}/${h}/${sides}/${open}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, sides, 1, open)), mat, x, y, z);
}
function signMaterial(factory, key, ...args) {
  const slot = `_sidewalk_${key}`;
  return factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({ map: factory.createTextTexture(...args), roughness: 0.6 }));
}
// ---------------------------------------------------------------------------
// Rock pigeon. userData.head / wingL / wingR drive the bob and the flap.
export function createPigeonModel() {
  const pigeon = new THREE.Group();
  pigeon.name = 'pigeon';
  const grey = paint(0x8a97a3, 0.75), dark = paint(0x414a54, 0.75), sheen = paint(0x3d7068, 0.75);
  const leg = paint(0xd9705f, 0.6), beak = paint(0x33302e, 0.6), eye = paint(0xf2622e, 0.5);

  const body = ell(pigeon, grey, 0, 0.097, -0.012, 0.054, 0.05, 0.096, 10, 8);
  body.rotation.x = -0.28;
  ell(pigeon, sheen, 0, 0.13, 0.058, 0.04, 0.05, 0.04, 10, 6);
  ell(pigeon, paint(0x6c5a8a, 0.75), 0, 0.112, 0.07, 0.037, 0.034, 0.034, 8, 6);
  ell(pigeon, grey, 0, 0.08, -0.12, 0.03, 0.008, 0.06, 8, 4).rotation.x = 0.22;
  ell(pigeon, dark, 0, 0.071, -0.16, 0.027, 0.008, 0.022, 8, 4).rotation.x = 0.22;
  for (const s of [-1, 1]) {
    rod(pigeon, [s * 0.02, 0.065, 0], [s * 0.02, 0.006, 0.006], 0.006, leg);
    box(pigeon, 0.02, 0.006, 0.042, leg, s * 0.02, 0.004, 0.016);
  }

  const head = new THREE.Group();
  head.name = 'pigeonHead';
  head.position.set(0, 0.18, 0.086);
  ell(head, paint(0x6f7c89, 0.75), 0, 0, 0, 0.033, 0.034, 0.036, 10, 8);
  const bill = part(head, cached('sw-pigeonBeak', () => new THREE.ConeGeometry(0.011, 0.042, 5).rotateX(Math.PI / 2)), beak, 0, -0.005, 0.05);
  bill.scale.y = 0.75;
  ell(head, paint(0xf3f1ea, 0.7), 0, 0.003, 0.036, 0.01, 0.007, 0.009, 6, 4);     // cere
  for (const s of [-1, 1]) ell(head, eye, s * 0.027, 0.008, 0.016, 0.008, 0.008, 0.006, 6, 4);
  bakePlain(head);
  pigeon.add(head);

  const wings = [-1, 1].map(s => {
    const wing = new THREE.Group();
    wing.name = s < 0 ? 'wingL' : 'wingR';
    wing.position.set(s * 0.045, 0.122, 0);
    const fold = new THREE.Group();
    fold.rotation.z = -s * 1.05;      // folded against the flank at rest
    ell(fold, grey, s * 0.042, 0, -0.035, 0.046, 0.01, 0.085, 10, 6);
    for (const z of [-0.045, -0.078]) box(fold, 0.066, 0.005, 0.011, dark, s * 0.046, 0.008, z);
    ell(fold, dark, s * 0.05, 0, -0.112, 0.026, 0.008, 0.028, 8, 4);
    wing.add(fold);
    bakePlain(wing);
    pigeon.add(wing);
    return wing;
  });
  bakePlain(pigeon, [head, ...wings]);
  pigeon.userData = { head, wingL: wings[0], wingR: wings[1] };
  return pigeon;
}

// ---------------------------------------------------------------------------
// Parking-spot hogs: 0 = broken office chair, 1 = cement paint bucket, 2 = planters.
export function createStreetHogModel(factory, type = 0) {
  const group = new THREE.Group();
  group.name = 'streetHog';
  const chrome = paint(0xc9ced0, 0.25, 0.85), black = paint(0x1d1d1f, 0.7);

  if (type === 0) {
    const cloth = paint(0x40464d, 0.95), clothDark = paint(0x33383e, 0.95);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 + 0.3, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3;
      rod(group, [0, 0.11, 0], [x, 0.07, z], 0.022, black);
      ell(group, black, x, 0.032, z, 0.032, 0.032, 0.032, 8, 6);
    }
    cyl(group, black, 0.045, 0.05, 0.1, 0, 0.14, 0, 10);
    cyl(group, chrome, 0.024, 0.024, 0.3, 0, 0.33, 0, 8);
    box(group, 0.3, 0.03, 0.3, black, 0, 0.475, 0);
    box(group, 0.48, 0.09, 0.47, cloth, 0, 0.535, 0, 0.035);
    ell(group, paint(0xd9b95a, 0.95), 0.13, 0.572, 0.1, 0.07, 0.015, 0.05, 8, 4);    // torn foam
    rod(group, [0, 0.47, -0.2], [0, 0.72, -0.27], 0.022, black);
    const back = box(group, 0.44, 0.42, 0.07, clothDark, 0, 0.9, -0.275, 0.03);
    back.rotation.x = -0.1;
    for (const s of [-1, 1]) {
      rod(group, [s * 0.24, 0.5, -0.05], [s * 0.27, 0.72, -0.05], 0.016, black);
      box(group, 0.05, 0.03, 0.24, black, s * 0.27, 0.735, 0.0, 0.01);
    }
    const brick = paint(0xa5412e, 0.95);
    box(group, 0.23, 0.06, 0.11, brick, -0.04, 0.61, 0.02).rotation.y = 0.25;
    box(group, 0.23, 0.06, 0.11, brick, -0.02, 0.67, 0.0).rotation.y = -0.2;
    const sign = signMaterial(factory, 'hogSign', '請勿停車', '#ffeb3b', '#d50000', 36, '佔位自用');
    const card = part(group, cached('sw-hogSign', () => new THREE.PlaneGeometry(0.36, 0.26)), sign, 0, 0.9, -0.236);
    card.rotation.x = -0.1;
    for (const s of [-1, 1]) box(group, 0.05, 0.02, 0.004, paint(0xcbb893, 0.6), s * 0.15, 1.02, -0.246).rotation.z = s * 0.5;  // tape
  } else if (type === 1) {
    const pail = paint(0xf2f0ea, 0.45), cement = paint(0x878d90, 0.95), rust = paint(0x6b3f2a, 0.9);
    part(group, cached('sw-pail', () => new THREE.LatheGeometry([[0, 0], [0.19, 0], [0.2, 0.02], [0.235, 0.44], [0.245, 0.45], [0.245, 0.48], [0.225, 0.48], [0.22, 0.44]].map(p => new THREE.Vector2(...p)), 16)), pail);
    cyl(group, paint(0x1e56a0, 0.5), 0.226, 0.207, 0.2, 0, 0.22, 0, 16, true);         // paint label
    cyl(group, paint(0xe0a21b, 0.5), 0.218, 0.214, 0.035, 0, 0.3, 0, 16, true).scale.setScalar(1.02);
    cyl(group, cement, 0.222, 0.222, 0.02, 0, 0.445, 0, 16);
    ell(group, cement, 0.05, 0.455, 0.03, 0.09, 0.02, 0.07, 8, 4);
    const handle = part(group, cached('sw-pailHandle', () => new THREE.TorusGeometry(0.24, 0.007, 4, 14, Math.PI)), chrome, 0, 0.44, 0);
    handle.rotation.x = Math.PI * 0.62;
    rod(group, [0, 0.44, 0], [0.02, 1.58, 0], 0.016, rust);
    for (let i = 0; i < 9; i++) cyl(group, rust, 0.02, 0.02, 0.012, 0.004 + i * 0.002, 0.6 + i * 0.11, 0, 6);
    // Red plastic string and two caution ribbons at the tip.
    cyl(group, paint(0xd23a2e, 0.6), 0.022, 0.022, 0.05, 0.02, 1.46, 0, 8);
    const yellow = paint(0xf4d51f, 0.5);
    const r1 = box(group, 0.012, 0.34, 0.07, yellow, 0.1, 1.33, 0.02); r1.rotation.z = 0.5;
    const r2 = box(group, 0.012, 0.26, 0.06, yellow, -0.07, 1.36, -0.02); r2.rotation.z = -0.45;
  } else {
    const foam = paint(0xeeeeea, 0.95), soil = paint(0x3e2a20, 1), leaf = paint(0x3f8f43, 0.8), leafLight = paint(0x77b255, 0.8);
    // Styrofoam fish box turned vegetable patch: scallions and leafy greens.
    box(group, 0.64, 0.3, 0.44, foam, -0.25, 0.15, 0, 0.02);
    box(group, 0.67, 0.06, 0.47, foam, -0.25, 0.31, 0, 0.015);
    box(group, 0.58, 0.02, 0.38, soil, -0.25, 0.335, 0);
    for (let i = 0; i < 6; i++) {
      const x = -0.5 + i * 0.065, lean = (i % 3 - 1) * 0.12;
      rod(group, [x, 0.34, 0.1], [x + lean * 0.3, 0.42, 0.1], 0.011, paint(0xf3f1e2, 0.7));
      rod(group, [x + lean * 0.3, 0.42, 0.1], [x + lean, 0.66 + (i % 2) * 0.05, 0.1 + lean * 0.4], 0.009, leaf);
    }
    for (const [x, z, r, m] of [[-0.42, -0.08, 0.1, leaf], [-0.25, -0.09, 0.115, leafLight], [-0.08, -0.07, 0.1, leaf], [-0.06, 0.1, 0.085, leafLight]]) {
      const clump = part(group, cached('sw-clump', () => new THREE.IcosahedronGeometry(1, 1)), m, x, 0.39, z);
      clump.scale.set(r, r * 0.75, r);
    }
    // Terracotta pot with a snake plant.
    const terracotta = paint(0xc45a2c, 0.8);
    part(group, cached('sw-terracotta', () => new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.2, 0.36], [0.225, 0.37], [0.225, 0.43], [0.19, 0.43], [0.185, 0.38]].map(p => new THREE.Vector2(...p)), 14)), terracotta, 0.35, 0, 0);
    cyl(group, soil, 0.19, 0.19, 0.02, 0.35, 0.39, 0, 14);
    snakePlant(group, 0.35, 0.4, 0, 0.45);
  }
  return bakePlain(group);
}

function snakePlant(parent, x, y, z, height) {
  const green = paint(0x2f6f3e, 0.7), edge = paint(0xd6c84f, 0.7);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, h = height * (0.65 + (i % 3) * 0.17), lean = 0.12 + (i % 2) * 0.12;
    const blade = new THREE.Group();
    blade.position.set(x + Math.cos(a) * 0.05, y, z + Math.sin(a) * 0.05);
    blade.rotation.set(Math.cos(a) * lean, -a, Math.sin(a) * lean * 0.6);
    const b1 = part(blade, cached('sw-blade', () => new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0)), i % 3 ? green : edge);
    b1.scale.set(0.045, h, 0.012);
    if (i % 3 === 0) {
      const b2 = part(blade, cached('sw-blade', () => new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0)), green, 0, 0, 0);
      b2.scale.set(0.03, h * 0.97, 0.016);
    }
    parent.add(blade);
  }
}

// ---------------------------------------------------------------------------
// Three red plastic pots: bushy pothos, snake plant, flowering bougainvillea.
// Static: left unbaked so the street batcher folds them into its chunks.
// A cheap row of 2-4 pot plants for the far pavements (about 200 triangles, no shadows):
// terracotta and blue-glazed pots, a styrofoam box planter now and then.
export function createPotRowModel(seed = 1) {
  const group = new THREE.Group();
  group.userData = { type: 'potRow' };
  let a = seed >>> 0;
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pots = [paint(0xb8391e, 0.7), paint(0xa8502c, 0.8), paint(0x2c5f8e, 0.45), paint(0x6d7376, 0.8)];
  const leaves = [paint(0x2f7d38, 0.8), paint(0x6fae4e, 0.8), paint(0x3f8f52, 0.8), paint(0x1f5f33, 0.8)];
  const soil = paint(0x3e2a20, 1), foam = paint(0xe9ebe6, 0.9), bloom = paint([0xd93a84, 0xe8c531, 0xe2552d][seed % 3], 0.7);
  const n = 2 + Math.floor(rnd() * 3);
  let x = -(n - 1) * 0.26;
  for (let i = 0; i < n; i++, x += 0.46 + rnd() * 0.14) {
    const z = (rnd() - 0.5) * 0.2, r = 0.15 + rnd() * 0.09, h = 0.24 + rnd() * 0.16;
    if (rnd() < 0.2) {
      box(group, 0.56, 0.3, 0.38, foam, x, 0.15, z);
      box(group, 0.5, 0.02, 0.32, soil, x, 0.3, z);
    } else {
      cyl(group, pots[Math.floor(rnd() * pots.length)], r, r * 0.72, h, x, h / 2, z, 8);
    }
    const tall = rnd() < 0.4, top = (tall ? 0.55 : 0.2) + h + rnd() * 0.3;
    if (tall) rod(group, [x, h, z], [x + 0.02, top, z], 0.018, soil);
    for (let k = 0; k < 2 + (tall ? 1 : 0); k++) {
      const s = (tall ? 0.2 : 0.16) + rnd() * 0.1;
      const clump = part(group, cached('sw-clump0', () => new THREE.IcosahedronGeometry(1, 0)), leaves[Math.floor(rnd() * leaves.length)],
        x + (rnd() - 0.5) * 0.24, top - k * 0.12 + (tall ? 0 : 0.05), z + (rnd() - 0.5) * 0.24);
      clump.scale.set(s, s * 0.8, s);
      clump.rotation.y = rnd() * 3;
    }
    if (rnd() < 0.35) for (let k = 0; k < 3; k++) {
      const dot = part(group, cached('sw-clump0', () => new THREE.IcosahedronGeometry(1, 0)), bloom, x + (rnd() - 0.5) * 0.3, top + 0.08 + rnd() * 0.08, z + (rnd() - 0.5) * 0.3);
      dot.scale.setScalar(0.05);
    }
  }
  group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return group;
}

export function createFlowerPotsModel() {
  const group = new THREE.Group();
  group.userData = { type: 'flowerPots' };
  const red = paint(0xb8391e, 0.7), saucer = paint(0x9c2f18, 0.7), soil = paint(0x3e2a20, 1);
  const leaf = paint(0x2f7d38, 0.8), leafLight = paint(0x6fae4e, 0.8), stem = paint(0x6b4a2f, 0.9);
  const potGeo = () => new THREE.LatheGeometry([[0, 0.015], [0.17, 0.015], [0.225, 0.3], [0.25, 0.31], [0.25, 0.35], [0.215, 0.35], [0.21, 0.31]].map(p => new THREE.Vector2(...p)), 14);
  [-0.45, 0, 0.45].forEach((x, i) => {
    const z = (i % 2) * 0.15;
    part(group, cached('sw-redPot', potGeo), red, x, 0, z);
    cyl(group, saucer, 0.21, 0.19, 0.03, x, 0.015, z, 14);
    cyl(group, soil, 0.212, 0.212, 0.02, x, 0.31, z, 14);
    if (i === 0) {
      for (const [dx, dy, dz, r, m] of [[0, 0.5, 0, 0.2, leaf], [-0.13, 0.42, 0.08, 0.13, leafLight], [0.12, 0.44, -0.06, 0.14, leaf], [0.03, 0.66, 0.03, 0.14, leafLight], [0.1, 0.4, 0.13, 0.1, leafLight]]) {
        const clump = part(group, cached('sw-clump', () => new THREE.IcosahedronGeometry(1, 1)), m, x + dx, dy, z + dz);
        clump.scale.set(r, r * 0.85, r);
      }
    } else if (i === 1) {
      snakePlant(group, x, 0.32, z, 0.5);
    } else {
      const pink = paint(0xd93a84, 0.7);
      rod(group, [x, 0.32, z], [x + 0.03, 0.62, z - 0.02], 0.016, stem);
      for (const [dx, dy, dz, r] of [[0.03, 0.66, -0.02, 0.17], [-0.12, 0.56, 0.06, 0.11], [0.15, 0.58, 0.02, 0.11]]) {
        const clump = part(group, cached('sw-clump', () => new THREE.IcosahedronGeometry(1, 1)), leaf, x + dx, dy, z + dz);
        clump.scale.set(r, r * 0.8, r);
      }
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, r = 0.13 + (k % 3) * 0.03;
        const bloom = part(group, cached('sw-bloom', () => new THREE.IcosahedronGeometry(1, 0)), pink, x + 0.03 + Math.cos(a) * r, 0.66 + Math.sin(k * 1.7) * 0.1, z - 0.02 + Math.sin(a) * r);
        bloom.scale.setScalar(0.04);
      }
    }
  });
  return group;
}

// ---------------------------------------------------------------------------
// Pad-mounted Taipower transformer cabinet. Static, batched with the street.
export function createTaipowerBoxModel(factory) {
  const group = new THREE.Group();
  group.userData = { type: 'transformerBox' };
  const green = paint(0x2f6b2a, 0.6), dark = paint(0x224f1f, 0.6), concrete = paint(0x9c9a94, 0.9), steel = paint(0xc9ced0, 0.3, 0.8);
  box(group, 1.35, 0.2, 0.9, concrete, 0, 0.1, 0, 0.03);
  box(group, 1.2, 1.12, 0.75, green, 0, 0.76, 0, 0.03);
  const cap = box(group, 1.27, 0.06, 0.82, dark, 0, 1.35, 0, 0.02);
  cap.userData.cap = true;
  const label = signMaterial(factory, 'taipower', '台電高壓電', '#2e7d32', '#ffeb3b', 26, '危險勿近');
  for (const s of [-1, 1]) {
    // Double doors on the long sides: seam, hinges, handle, vents, warning plate.
    box(group, 0.012, 1.0, 0.008, dark, 0, 0.76, s * 0.377);
    for (const hx of [-0.56, 0.56]) for (const y of [0.42, 1.1]) box(group, 0.03, 0.1, 0.025, dark, hx, y, s * 0.378);
    box(group, 0.03, 0.16, 0.03, steel, s * 0.06, 0.74, s * 0.385);
    for (let i = 0; i < 6; i++) box(group, 0.36, 0.014, 0.012, dark, -s * 0.3, 0.36 + i * 0.04, s * 0.378);
    const plate = part(group, cached('sw-tpPlate', () => new THREE.PlaneGeometry(0.46, 0.23)), label, s * 0.3, 1.08, s * 0.3765);
    plate.rotation.y = s < 0 ? Math.PI : 0;
    // The short ends face the road: a big plate each, plus a lifting eye.
    const end = part(group, cached('sw-tpEnd', () => new THREE.PlaneGeometry(0.56, 0.28)), label, s * 0.6015, 0.92, 0);
    end.rotation.y = s * Math.PI / 2;
    for (let i = 0; i < 4; i++) box(group, 0.012, 0.014, 0.5, dark, s * 0.603, 0.4 + i * 0.045, 0);
    box(group, 0.03, 0.06, 0.1, steel, s * 0.5, 1.4, 0);
  }
  // Yellow-black kerb stripe round the plinth top and a pasted flyer.
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) box(group, 0.15, 0.03, 0.008, i % 2 ? paint(0x1d1d1f, 0.7) : paint(0xf4c91f, 0.6), -0.6 + i * 0.15, 0.215, s * 0.379);
  box(group, 0.16, 0.22, 0.004, paint(0xf2f0ea, 0.8), -0.42, 0.85, 0.3775).rotation.z = 0.06;
  box(group, 0.12, 0.03, 0.005, paint(0xd23a2e, 0.7), -0.42, 0.91, 0.378).rotation.z = 0.06;
  return group;
}
