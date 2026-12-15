import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crowdPersonGeometry } from '../models/PeopleModels.js';
import { bladeSignSlots, unitEdges } from '../models/BuildingModels.js';

// Street density pass: stacked vertical blade signs, scooters parked in the
// arcades (騎樓) and strolling pedestrians. Everything is batched — one merged
// mesh for all signs (shared atlas) and instanced meshes for scooters/people —
// so a dense street costs a handful of draw calls.

// Invented shop names (no real brands).
export const BLADE_SIGNS = [
  ['阿嬤滷肉飯', '#c8202a', '#ffe14d'], ['金福通訊', '#1d4ed8', '#ffffff'], ['大發當舖', '#111111', '#ffd21f'],
  ['仁愛牙醫', '#ffffff', '#0e7490'], ['回春中醫', '#7f1d1d', '#fde68a'], ['英數理化', '#facc15', '#b91c1c'],
  ['歡唱KTV', '#7e22ce', '#f5d0fe'], ['平價旅社', '#0f766e', '#ffffff'], ['眼鏡行', '#ffffff', '#c8202a'],
  ['健康藥局', '#16a34a', '#ffffff'], ['麵包坊', '#f59e0b', '#7c2d12'], ['早餐店', '#fde047', '#c2410c'],
  ['水果行', '#15803d', '#fef08a'], ['五金行', '#334155', '#fbbf24'], ['自助洗衣', '#0ea5e9', '#ffffff'],
  ['手機維修', '#111827', '#22d3ee'], ['牛肉麵', '#b91c1c', '#ffffff'], ['臭豆腐', '#1f2937', '#f97316'],
  ['鍋貼水餃', '#ea580c', '#fff7ed'], ['自助餐', '#ffffff', '#15803d'], ['豆花', '#fef3c7', '#92400e'],
  ['茶行', '#14532d', '#fde68a'], ['腳底按摩', '#9d174d', '#ffe4e6'], ['機車行', '#1e3a8a', '#fde047'],
  ['刺青', '#0a0a0a', '#ef4444'], ['冰果室', '#06b6d4', '#ffffff'], ['肉圓', '#c2410c', '#ffffff'],
  ['彩券行', '#dc2626', '#fde047'], ['診所', '#ffffff', '#1d4ed8'], ['補習班', '#f97316', '#ffffff'],
  ['美髮', '#db2777', '#ffffff'], ['網咖', '#020617', '#4ade80'], ['燒臘', '#991b1b', '#fcd34d'],
  ['素食', '#65a30d', '#ffffff'], ['鹹酥雞', '#b45309', '#fff7ed'], ['電器行', '#2563eb', '#fef9c3'],
  ['文具店', '#a21caf', '#ffffff'], ['宮廟', '#b91c1c', '#facc15'], ['寵物美容', '#f472b6', '#ffffff'],
  ['房屋仲介', '#047857', '#ffffff']
];

const CELL_W = 64, CELL_H = 256, COLS = 16;

function buildSignAtlas() {
  const rows = Math.ceil(BLADE_SIGNS.length / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = CELL_W * COLS;
  canvas.height = CELL_H * rows;
  const ctx = canvas.getContext('2d');
  BLADE_SIGNS.forEach(([text, bg, fg], i) => {
    const x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, CELL_W, CELL_H);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Vertical text: one glyph per line; Latin runs (KTV) stay on one line.
    const glyphs = text.match(/[A-Za-z]+|./g);
    const size = Math.min(46, Math.floor((CELL_H - 24) / glyphs.length));
    ctx.font = `900 ${size}px "Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`;
    const top = y + CELL_H / 2 - (glyphs.length * size) / 2 + size / 2;
    glyphs.forEach((g, j) => ctx.fillText(g, x + CELL_W / 2, top + j * size, CELL_W - 12));
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, rows };
}

function remapUv(geometry, u0, v0, u1, v1) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return geometry;
}

function colored(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}

function at(geometry, x, y, z, rx = 0, rz = 0) {
  geometry.rotateX(rx);
  geometry.rotateZ(rz);
  geometry.translate(x, y, z);
  return geometry;
}

// Box whose top face is scaled (and slid along z) relative to its base.
function taperBox(w, h, d, topX = 1, topZ = 1, slide = 0) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topX, p.getY(i), p.getZ(i) * topZ + slide);
  return g;
}

// Parked 125cc scooter, nose along +z, ~380 triangles. Light parts are tinted
// per instance (instance colour multiplies vertex colour); dark parts stay dark.
export function scooterGeometry() {
  const BODY = 0xffffff, DARK = 0x23272b, SEAT = 0x1b1d20, TYRE = 0x141414, METAL = 0x8d9499;
  const wheel = (z) => [
    colored(at(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 9), 0, 0.22, z, 0, Math.PI / 2), TYRE),
    colored(at(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 6), 0, 0.22, z, 0, Math.PI / 2), METAL)
  ];
  const mirror = (s) => [
    colored(at(new THREE.BoxGeometry(0.018, 0.2, 0.018), s * 0.27, 1.19, 0.25, 0, -s * 0.25), DARK),
    colored(at(new THREE.BoxGeometry(0.1, 0.065, 0.02), s * 0.31, 1.31, 0.25), DARK)
  ];
  return mergeGeometries([
    ...wheel(0.6), ...wheel(-0.6),
    colored(at(taperBox(0.15, 0.07, 0.46, 0.8, 0.6), 0, 0.475, 0.6), BODY),                    // front fender
    colored(at(new THREE.BoxGeometry(0.1, 0.42, 0.06), 0, 0.52, 0.5, -0.36), DARK),             // fork
    colored(at(taperBox(0.46, 0.66, 0.1, 0.7, 1), 0, 0.68, 0.37, -0.3), BODY),                  // leg shield
    colored(at(taperBox(0.32, 0.17, 0.28, 0.75, 0.7, -0.03), 0, 1.03, 0.27), BODY),             // headlight cowl
    colored(at(new THREE.BoxGeometry(0.17, 0.09, 0.03), 0, 1.03, 0.415), 0xd9dde0),
    colored(at(new THREE.BoxGeometry(0.66, 0.045, 0.05), 0, 1.08, 0.23), DARK),                 // handlebar
    ...mirror(-1), ...mirror(1),
    colored(at(taperBox(0.42, 0.07, 0.52, 0.95, 1), 0, 0.33, 0.08), DARK),                      // floorboard
    colored(at(taperBox(0.42, 0.38, 0.86, 0.78, 0.92, -0.04), 0, 0.52, -0.5), BODY),            // rear body
    colored(at(taperBox(0.3, 0.1, 0.26, 0.8, 0.7), 0, 0.74, -0.9, -0.28), BODY),                // tail upsweep
    colored(at(taperBox(0.35, 0.09, 0.74, 0.85, 0.96), 0, 0.755, -0.4), SEAT),
    colored(at(taperBox(0.31, 0.05, 0.3, 0.85, 0.9), 0, 0.82, -0.6), SEAT),                     // pillion step
    colored(at(new THREE.BoxGeometry(0.3, 0.03, 0.12), 0, 0.84, -0.87), DARK),                  // grab rail
    colored(at(new THREE.BoxGeometry(0.2, 0.07, 0.04), 0, 0.7, -1.02, -0.28), 0xc8202a),        // tail lamp
    colored(at(new THREE.BoxGeometry(0.16, 0.3, 0.04), 0, 0.43, -0.87, 0.3), DARK),             // rear fender
    colored(at(new THREE.BoxGeometry(0.22, 0.12, 0.02), 0, 0.5, -0.925, 0.3), 0xe9e5d7),        // plate
    colored(at(new THREE.BoxGeometry(0.12, 0.18, 0.5), -0.17, 0.27, -0.42), DARK),              // CVT case
    colored(at(new THREE.CylinderGeometry(0.055, 0.065, 0.5, 6), 0.19, 0.27, -0.52, Math.PI / 2), METAL)  // exhaust
  ]);
}

// The same scooter as seven blocks (140 triangles): what distant rows are drawn with.
export function scooterFarGeometry() {
  const wheel = () => new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10);
  return mergeGeometries([
    colored(at(new THREE.BoxGeometry(0.42, 0.42, 1.1), 0, 0.5, -0.1), 0xffffff),
    colored(at(new THREE.BoxGeometry(0.46, 0.75, 0.22), 0, 0.68, 0.48), 0xffffff),
    colored(at(new THREE.BoxGeometry(0.36, 0.12, 0.62), 0, 0.78, -0.25), 0x1f2328),
    colored(at(new THREE.BoxGeometry(0.62, 0.05, 0.05), 0, 1.12, 0.52), 0x2a2f33),
    colored(at(new THREE.BoxGeometry(0.4, 0.08, 0.5), 0, 0.3, 0.15), 0x2a2f33),
    colored(at(wheel(), 0, 0.22, 0.55, 0, Math.PI / 2), 0x151515),
    colored(at(wheel(), 0, 0.22, -0.6, 0, Math.PI / 2), 0x151515)
  ]);
}

// Pedestrian facing +z: shirt is tinted per instance, the rest via vertex colors.
export function personGeometry() {
  return crowdPersonGeometry();
}

// Additive ground streak: the cheap stand-in for a wet-asphalt reflection of the
// sign above it. Real reflections stretch toward the viewer, and the camera looks
// down the street, so the streak runs along the facade (local x), brightest under
// the sign and fading out at both ends.
function streakGeometry(x, length, z, width, y, hex, peak) {
  const g = new THREE.PlaneGeometry(length, width, 6, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(x, y, z);
  // Slightly >1 so the brightest smears just touch the bloom threshold; much more
  // and additive blending washes every colour out to white.
  const c = new THREE.Color(hex).multiplyScalar(1.15), pos = g.attributes.position;
  const rgba = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.abs(pos.getX(i) - x) / (length / 2);
    rgba.set([c.r, c.g, c.b, peak * Math.pow(Math.max(0, 1 - t), 1.6)], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  g.deleteAttribute('uv');
  return g;
}

function brighter(a, b) {
  const lum = hex => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
  return lum(a) >= lum(b) ? a : b;
}

const SCOOTER_CELL = 72;   // metres per parked-scooter chunk
const SCOOTER_LOD_NEAR = 45, SCOOTER_LOD_FAR = 55;   // metres from the chunk's edge
const DOMINO_DELAY = 0.09, FALL_TIME = 0.4, FALLEN_ROLL = 1.35, RECOVER_AFTER = 25;

export const SCOOTER_COLORS = [0xf2f2f2, 0x1f1f1f, 0xc8202a, 0x2563eb, 0x9ca3af, 0x0f766e, 0xf59e0b, 0xe5e7eb];
export const SHIRT_COLORS = [0xe11d48, 0x2563eb, 0xf8fafc, 0x16a34a, 0xfacc15, 0x7c3aed, 0x0f172a, 0xf97316, 0x94a3b8];

export class CityDressing {
  constructor(scene, factory, { rng = Math.random } = {}) {
    this.scene = scene;
    this.factory = factory;
    this.rng = rng;
    this.signGeos = [];
    this.scooterMatrices = [];
    this.walkers = [];
    this.streakGeos = [];
    this.curb = [];            // sidewalk-edge parked scooters that can be knocked over
    this.curbBuckets = new Map();
    this.domino = null;        // current knock-over event {count, quiet}
    this.onDominoHit = null;   // (firstHit: boolean) => void — player ran into the row
    this.onDominoEnd = null;   // (count) => void — chain settled
    this.atlas = typeof document?.createElement === 'function' ? buildSignAtlas() : null;
  }

  // Call once per shophouse after it has its final position/rotation.
  // Local frame: front facade at +depth/2, arcade between front-1.9 and front.
  // mainStreet: the facade faces Main Avenue, whose sidewalk spans front+0.8..front+3.6
  // with the road beyond — gets wet-road sign streaks and a curbside scooter row.
  addBuilding(building, width, height, depth, { mainStreet = false } = {}) {
    building.updateMatrixWorld(true);
    const m = building.matrixWorld;
    const front = depth / 2;
    const r = this.rng;

    // 2–3 blade signs at staggered heights, sticking out of the upper floors.
    const slots = bladeSignSlots(width);
    // Signs stay below the shortest unit's parapet and thicken with the lot's width.
    height = building.userData.minHeight ?? height;
    const count = Math.max(2, Math.round(width / 5)) + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const x = slots[Math.floor(r() * slots.length)] + (r() - 0.5) * 0.2;
      const h = 2.6 + r() * 2.4;
      const y = Math.min(height - h / 2 - 0.6, 5.4 + h / 2 + r() * Math.max(0, height - 11));
      const idx = Math.floor(r() * BLADE_SIGNS.length);
      const col = idx % COLS, row = Math.floor(idx / COLS), rows = this.atlas?.rows || 3;
      const g = new THREE.BoxGeometry(0.22, h, 1.25);
      remapUv(g, col / COLS, 1 - (row + 1) / rows, (col + 1) / COLS, 1 - row / rows);
      g.translate(x, y, front + 0.75);
      g.applyMatrix4(m);
      this.signGeos.push(g);
      if (mainStreet) {
        const [, bg, fg] = BLADE_SIGNS[idx];
        const hex = brighter(bg, fg), w = 0.7 + r() * 0.4;
        // Sidewalk sheen just below the sign, and a longer smear on the road past the curb.
        this.streakGeos.push(streakGeometry(x, 2.5 + h * 0.4, front + 2.4, w, 0.27, hex, 0.38).applyMatrix4(m));
        this.streakGeos.push(streakGeometry(x, 5 + h + r() * 3, front + 4.6 + r() * 1.2, w * 1.3, 0.06, hex, 0.34).applyMatrix4(m));
      }
    }
    if (mainStreet) {
      // Warm shop-light spill under the storefront lightbox.
      this.streakGeos.push(streakGeometry(0, width - 1, front + 1.6, 1.6, 0.27, 0xffc46b, 0.18).applyMatrix4(m));
    }

    // Scooters parked nose-in along the arcade, in clusters with gaps.
    const tmp = new THREE.Object3D();
    // Arcade columns sit at ±(width/2 - 0.6); keep clear of them.
    const edges = unitEdges(width);
    for (let x = -width / 2 + 1.4; x < width / 2 - 1.3; x += 0.78) {
      if (edges.some(e => Math.abs(e - x) < 0.85)) continue;     // a column stands here
      if (r() < 0.3) { x += 0.8; continue; }
      tmp.position.set(x + (r() - 0.5) * 0.12, 0, front - 1.25);
      tmp.rotation.set(0, Math.PI + (r() - 0.5) * 0.25, 0);
      tmp.updateMatrix();
      this.scooterMatrices.push(new THREE.Matrix4().multiplyMatrices(m, tmp.matrix));
    }

    // Curbside row on the Main Avenue sidewalk, noses toward the shops.
    if (mainStreet) {
      const row = [];
      for (let x = -width / 2 + 0.8; x < width / 2 - 0.6; x += 0.8) {
        if (r() < 0.22) { x += 0.9; continue; }
        const s = { m, x: x + (r() - 0.5) * 0.1, z: front + 1.4, yaw: Math.PI + (r() - 0.5) * 0.2, roll: 0, state: 'stand', t: 0, dir: 0, row };
        const w = new THREE.Vector3(s.x, 0, s.z).applyMatrix4(m);
        s.wx = w.x; s.wz = w.z;
        s.index = this.curb.length;
        row.push(s);
        this.curb.push(s);
        const key = `${Math.floor(s.wx / 4)},${Math.floor(s.wz / 4)}`;
        if (!this.curbBuckets.has(key)) this.curbBuckets.set(key, []);
        this.curbBuckets.get(key).push(s);
      }
      // Row direction in world space, for deciding which way a hit topples.
      row.axis = new THREE.Vector3(m.elements[0], m.elements[1], m.elements[2]).normalize();
    }

    // 1–3 people walking the arcade edge or browsing a shopfront.
    const people = 1 + Math.floor(r() * 3);
    for (let i = 0; i < people; i++) {
      const idle = r() < 0.3;
      this.walkers.push({
        building: m.clone(),
        halfW: width / 2 - 1.3,
        x: (r() - 0.5) * (width - 2.8),
        z: idle ? front - 0.45 : front - 0.25,
        speed: idle ? 0 : 0.7 + r() * 0.7,
        dir: r() < 0.5 ? 1 : -1,
        phase: r() * 10,
        facing: idle ? Math.PI : 0
      });
    }
  }

  finalize() {
    if (this.signGeos.length) {
      const signMat = new THREE.MeshStandardMaterial({
        map: this.atlas?.tex || null,
        emissiveMap: this.atlas?.tex || null,
        emissive: 0xffffff,
        emissiveIntensity: 0.55,
        roughness: 0.45
      });
      this.factory.materials.bladeSigns = signMat;
      this.signs = new THREE.Mesh(mergeGeometries(this.signGeos), signMat);
      this.signs.name = 'bladeSigns';
      this.scene.add(this.signs);
      this.signGeos.forEach(g => g.dispose());
      this.signGeos = [];
    }

    const scooterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    const scooterGeo = scooterGeometry();
    this.scooterFarGeo = scooterFarGeometry();
    this.scooterLods = [];
    const pickColor = () => new THREE.Color(SCOOTER_COLORS[Math.floor(this.rng() * SCOOTER_COLORS.length)]);
    this.scooterChunks = this.instanceChunks(scooterGeo, scooterMat, 'parkedScooters',
      this.scooterMatrices.map(matrix => ({ x: matrix.elements[12], z: matrix.elements[14] })),
      (mesh, index, i) => {
        const local = this.scooterMatrices[i];
        local.elements[12] -= mesh.position.x; local.elements[14] -= mesh.position.z;
        mesh.setMatrixAt(index, local);
        mesh.setColorAt(index, pickColor());
      });

    if (this.streakGeos.length) {
      this.streaks = new THREE.Mesh(mergeGeometries(this.streakGeos), new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      }));
      this.streaks.name = 'wetSignReflections';
      this.streaks.visible = false;
      this.streaks.renderOrder = 1;
      this.scene.add(this.streaks);
      this.streakGeos.forEach(g => g.dispose());
      this.streakGeos = [];
    }

    if (this.curb.length) {
      this.curbChunks = this.instanceChunks(scooterGeo, scooterMat, 'curbScooters',
        this.curb.map(c => ({ x: c.wx, z: c.wz })),
        (mesh, index, i) => {
          const c = this.curb[i];
          c.mesh = mesh; c.index = index;
          mesh.setColorAt(index, pickColor());
          this.writeCurb(c);
        });
      this.curbChunks.forEach(mesh => mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage));
      this.curbMesh = this.curbChunks[0];
    }

    const person = personGeometry();
    const n = this.walkers.length;
    const personMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    this.shirts = new THREE.InstancedMesh(person.shirt, personMat, n);
    this.bodies = new THREE.InstancedMesh(person.rest, personMat, n);
    for (let i = 0; i < n; i++) this.shirts.setColorAt(i, new THREE.Color(SHIRT_COLORS[Math.floor(this.rng() * SHIRT_COLORS.length)]));
    for (const mesh of [this.shirts, this.bodies]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(mesh);
    }
    this.local = new THREE.Object3D();
    this.world = new THREE.Matrix4();
    this.update(0);
  }

  // Instanced meshes split by map cell and centred on their cell, so the
  // frustum and the distance culler can drop the rows the camera cannot see.
  // `place(mesh, index, i)` writes item i into its slot.
  instanceChunks(geometry, material, name, items, place) {
    const cells = new Map();
    items.forEach((item, i) => {
      const key = `${Math.floor(item.x / SCOOTER_CELL)},${Math.floor(item.z / SCOOTER_CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    });
    const meshes = [];
    for (const [key, ids] of cells) {
      const [cx, cz] = key.split(',').map(Number);
      const mesh = new THREE.InstancedMesh(geometry, material, ids.length);
      mesh.position.set((cx + 0.5) * SCOOTER_CELL, 0, (cz + 0.5) * SCOOTER_CELL);
      mesh.updateMatrixWorld(true);
      mesh.name = name;
      ids.forEach((i, index) => place(mesh, index, i));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 1.5;   // room for a scooter lying on its side
      this.scene.add(mesh);
      meshes.push(mesh);
      // Distant twin: same instances (shared buffers), block geometry.
      const far = new THREE.InstancedMesh(this.scooterFarGeo, material, ids.length);
      far.instanceMatrix = mesh.instanceMatrix;
      far.instanceColor = mesh.instanceColor;
      far.position.copy(mesh.position);
      far.updateMatrixWorld(true);
      far.boundingSphere = mesh.boundingSphere.clone();
      far.name = `${name}Far`;
      far.visible = false;
      this.scene.add(far);
      const c = mesh.boundingSphere.center;
      this.scooterLods.push({ near: mesh, far, x: c.x + mesh.position.x, z: c.z + mesh.position.z, radius: mesh.boundingSphere.radius });
    }
    return meshes;
  }

  // Extra static rows (outer streets) sharing the parked-scooter geometry, material and LOD.
  // items: [{ x, z, yaw }] in world space.
  addParkedRows(items, name = 'outerParkedScooters') {
    const src = this.scooterChunks?.[0];
    if (!src || !items.length) return [];
    const tmp = new THREE.Object3D();
    return this.instanceChunks(src.geometry, src.material, name, items, (mesh, index, i) => {
      const it = items[i];
      tmp.position.set(it.x - mesh.position.x, 0, it.z - mesh.position.z);
      tmp.rotation.set(0, it.yaw, 0);
      tmp.updateMatrix();
      mesh.setMatrixAt(index, tmp.matrix);
      mesh.setColorAt(index, new THREE.Color(SCOOTER_COLORS[Math.floor(this.rng() * SCOOTER_COLORS.length)]));
    });
  }

  // Detailed scooters near the viewer, block scooters beyond; the gap between
  // the two distances stops a row flickering at the boundary.
  updateScooterLod(pos) {
    for (const lod of this.scooterLods || []) {
      const d = Math.hypot(lod.x - pos.x, lod.z - pos.z) - lod.radius;
      const near = lod.near.visible ? d < SCOOTER_LOD_FAR : d < SCOOTER_LOD_NEAR;
      lod.near.visible = near;
      lod.far.visible = !near;
    }
  }

  setRain(on) {
    if (this.streaks) this.streaks.visible = on;
  }

  writeCurb(s) {
    this.curbLocal = this.curbLocal || new THREE.Object3D();
    this.curbWorld = this.curbWorld || new THREE.Matrix4();
    const o = this.curbLocal;
    o.position.set(s.x, 0, s.z);
    // Euler XYZ: roll about the scooter's own nose axis, then yaw.
    o.rotation.set(0, s.yaw, s.roll);
    o.updateMatrix();
    const world = this.curbWorld.multiplyMatrices(s.m, o.matrix);
    world.elements[12] -= s.mesh.position.x; world.elements[14] -= s.mesh.position.z;
    s.mesh.setMatrixAt(s.index, world);
    s.mesh.instanceMatrix.needsUpdate = true;
  }

  topple(s, dir) {
    if (s.state !== 'stand') return;
    s.state = 'fall';
    s.t = 0;
    s.dir = dir;
    if (!this.domino) this.domino = { count: 0, quiet: 0 };
    this.domino.count++;
    this.domino.quiet = 0;
    // Knock the next one in the fall direction if it's close enough.
    const next = s.row[s.row.indexOf(s) + dir];
    if (next && Math.abs(next.x - s.x) < 1.1) s.pending = { target: next, at: DOMINO_DELAY };
  }

  // Player at `pos` moving along `forward` at `kmh`: knock over any curb scooter it touches.
  checkCurbHits(pos, forward, kmh) {
    if (!this.curbMesh || kmh < 5) return;
    const bx = Math.floor(pos.x / 4), bz = Math.floor(pos.z / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const s of this.curbBuckets.get(`${bx + i},${bz + j}`) || []) {
        if (s.state !== 'stand' || Math.hypot(s.wx - pos.x, s.wz - pos.z) > 0.65) continue;
        const along = forward.dot(s.row.axis);
        const dir = Math.abs(along) < 0.3 ? (this.rng() < 0.5 ? -1 : 1) : Math.sign(along);
        const first = !this.domino;
        this.topple(s, dir);
        this.onDominoHit?.(first);
      }
    }
  }

  updateCurb(dt, playerPos) {
    if (!this.curbMesh) return;
    for (const s of this.curb) {
      if (s.pending) {
        s.pending.at -= dt;
        if (s.pending.at <= 0) { this.topple(s.pending.target, s.dir); s.pending = null; }
      }
      if (s.state === 'fall') {
        s.t += dt;
        const k = Math.min(1, s.t / FALL_TIME);
        // Ease-in fall with a small bounce on landing.
        const bounce = k < 1 ? 0 : Math.sin(Math.min(1, (s.t - FALL_TIME) / 0.25) * Math.PI) * 0.06;
        s.roll = s.dir * FALLEN_ROLL * (k * k - bounce);
        if (s.t > FALL_TIME + 0.25) { s.state = 'down'; s.t = 0; s.roll = s.dir * FALLEN_ROLL; }
        this.writeCurb(s);
      } else if (s.state === 'down') {
        s.t += dt;
        // Quietly stood back up once the player is well away.
        if (s.t > RECOVER_AFTER && (!playerPos || Math.hypot(s.wx - playerPos.x, s.wz - playerPos.z) > 25)) {
          s.state = 'stand';
          s.roll = 0;
          this.writeCurb(s);
        }
      }
    }
    if (this.domino) {
      this.domino.quiet += dt;
      if (this.domino.quiet > 1.0 && !this.curb.some(c => c.pending || c.state === 'fall')) {
        this.onDominoEnd?.(this.domino.count);
        this.domino = null;
      }
    }
  }

  // Night markets glow brighter: follow the scene's neon multiplier, toned down
  // because the whole sign face is emissive, not just a tube.
  setNeon(multiplier) {
    if (this.factory.materials.bladeSigns) this.factory.materials.bladeSigns.emissiveIntensity = 0.4 * multiplier;
  }

  update(dt) {
    if (!this.shirts) return;
    const o = this.local;
    this.walkers.forEach((w, i) => {
      w.phase += dt * (w.speed ? 7 : 1.5);
      if (w.speed) {
        w.x += w.dir * w.speed * dt;
        if (Math.abs(w.x) > w.halfW) { w.x = Math.sign(w.x) * w.halfW; w.dir *= -1; }
      }
      o.position.set(w.x, w.speed ? Math.abs(Math.sin(w.phase)) * 0.05 : 0, w.z);
      o.rotation.set(0, w.speed ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : w.facing + Math.sin(w.phase) * 0.15, 0);
      o.updateMatrix();
      this.world.multiplyMatrices(w.building, o.matrix);
      this.shirts.setMatrixAt(i, this.world);
      this.bodies.setMatrixAt(i, this.world);
    });
    this.shirts.instanceMatrix.needsUpdate = true;
    this.bodies.instanceMatrix.needsUpdate = true;
  }
}
