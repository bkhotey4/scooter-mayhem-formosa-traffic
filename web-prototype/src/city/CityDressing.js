import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

// Parked scooter, nose along +z. White body parts are tinted per instance.
function scooterGeometry() {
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
function personGeometry() {
  return {
    shirt: colored(at(new THREE.BoxGeometry(0.42, 0.55, 0.24), 0, 1.18, 0), 0xffffff),
    rest: mergeGeometries([
      colored(at(new THREE.BoxGeometry(0.17, 0.82, 0.2), -0.11, 0.45, 0), 0x2b3440),
      colored(at(new THREE.BoxGeometry(0.17, 0.82, 0.2), 0.11, 0.45, 0), 0x2b3440),
      colored(at(new THREE.SphereGeometry(0.15, 10, 8), 0, 1.62, 0), 0xe0b48c),
      colored(at(new THREE.SphereGeometry(0.155, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.66, -0.01), 0x1c1712)
    ])
  };
}

const SCOOTER_COLORS = [0xf2f2f2, 0x1f1f1f, 0xc8202a, 0x2563eb, 0x9ca3af, 0x0f766e, 0xf59e0b, 0xe5e7eb];
const SHIRT_COLORS = [0xe11d48, 0x2563eb, 0xf8fafc, 0x16a34a, 0xfacc15, 0x7c3aed, 0x0f172a, 0xf97316, 0x94a3b8];

export class CityDressing {
  constructor(scene, factory, { rng = Math.random } = {}) {
    this.scene = scene;
    this.factory = factory;
    this.rng = rng;
    this.signGeos = [];
    this.scooterMatrices = [];
    this.walkers = [];
    this.atlas = typeof document !== 'undefined' ? buildSignAtlas() : null;
  }

  // Call once per shophouse after it has its final position/rotation.
  // Local frame: front facade at +depth/2, arcade between front-1.9 and front.
  addBuilding(building, width, height, depth) {
    building.updateMatrixWorld(true);
    const m = building.matrixWorld;
    const front = depth / 2;
    const r = this.rng;

    // 2–3 blade signs at staggered heights, sticking out of the upper floors.
    const slots = [-width / 2 + 1.3, -width / 6, width / 6, width / 2 - 1.3];
    const count = 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const x = slots[Math.floor(r() * slots.length)] + (r() - 0.5) * 0.6;
      const h = 2.6 + r() * 2.4;
      const y = Math.min(height - h / 2 - 0.6, 5.4 + h / 2 + r() * Math.max(0, height - 11));
      const idx = Math.floor(r() * BLADE_SIGNS.length);
      const col = idx % COLS, row = Math.floor(idx / COLS), rows = this.atlas?.rows || 3;
      const g = new THREE.BoxGeometry(0.22, h, 1.25);
      remapUv(g, col / COLS, 1 - (row + 1) / rows, (col + 1) / COLS, 1 - row / rows);
      g.translate(x, y, front + 0.75);
      g.applyMatrix4(m);
      this.signGeos.push(g);
    }

    // Scooters parked nose-in along the arcade, in clusters with gaps.
    const tmp = new THREE.Object3D();
    // Arcade columns sit at ±(width/2 - 0.6); keep clear of them.
    for (let x = -width / 2 + 1.4; x < width / 2 - 1.3; x += 0.78) {
      if (r() < 0.3) { x += 0.8; continue; }
      tmp.position.set(x + (r() - 0.5) * 0.12, 0, front - 1.25);
      tmp.rotation.set(0, Math.PI + (r() - 0.5) * 0.25, 0);
      tmp.updateMatrix();
      this.scooterMatrices.push(new THREE.Matrix4().multiplyMatrices(m, tmp.matrix));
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
    this.scooters = new THREE.InstancedMesh(scooterGeometry(), scooterMat, this.scooterMatrices.length);
    this.scooterMatrices.forEach((mat, i) => {
      this.scooters.setMatrixAt(i, mat);
      this.scooters.setColorAt(i, new THREE.Color(SCOOTER_COLORS[Math.floor(this.rng() * SCOOTER_COLORS.length)]));
    });
    this.scooters.frustumCulled = false;
    this.scooters.name = 'parkedScooters';
    this.scene.add(this.scooters);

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
