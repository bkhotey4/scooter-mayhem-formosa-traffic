// CountyLandmarks.js - one tall, original landmark per county, standing on the
// same plot. Its silhouette (and its lights, which shine through the haze) tells
// the rider where they are without looking at the HUD. Each tower is one
// vertex-coloured mesh plus one glowing mesh: two draw calls.
import * as THREE from 'three';
import { ColorParts } from './ColorMerge.js';

export const LANDMARK_PLOT = { x: 167.5, z: 382.5, half: 13 };

export const COUNTY_TOWERS = {
  TAIPEI: { name: '旋天塔', line: '一層一層轉上去的六角塔，頂上有一圈光環' },
  HSINCHU: { name: '風城大風車', line: '九降風一來，三片葉子轉個不停' },
  TAICHUNG: { name: '太陽環', line: '兩隻腳撐起一個大圓環，像剛出爐的太陽餅' },
  TAINAN: { name: '紅磚望樓', line: '紅磚砌到頂，最上面蓋了一座燕尾屋頂' },
  KAOHSIUNG: { name: '港都貨櫃塔', line: '彩色貨櫃一格一格疊上天，還伸出一支吊臂' },
  KEELUNG: { name: '雨港燈塔', line: '紅白相間，下雨的晚上最亮' },
  YILAN: { name: '三星蔥塔', line: '蔥白蔥綠，全宜蘭最高的一根蔥' },
  HUALIEN: { name: '洄瀾石門', line: '兩片大理石巨岩夾著一顆藍色的海' }
};

const TAU = Math.PI * 2;

// Each builder fills `body` (lit by the scene, fogged) and `glow` (emissive, ignores fog).
const BUILD = {
  TAIPEI(body, glow) {
    body.cyl(13, 14, 6, 0x6f7c85, 0, 3, 0, 6);
    const floors = 14;
    for (let i = 0; i < floors; i++) {
      const r = 10 - i * 0.42;
      body.cyl(r, r, 8.4, i % 2 ? 0x3f6f86 : 0x4f89a3, 0, 10 + i * 8.6, 0, 6, 0, i * 0.19, 0);
      glow.cyl(r + 0.15, r + 0.15, 0.35, 0x9be7ff, 0, 14.3 + i * 8.6, 0, 6, 0, i * 0.19, 0);
    }
    body.cyl(0.5, 2.2, 22, 0xc9d3d8, 0, 141, 0, 6);
    glow.add(new THREE.TorusGeometry(9, 0.7, 8, 32), 0x7df9ff, 0, 137, 0, Math.PI / 2, 0, 0);
  },
  HSINCHU(body, glow, spin) {
    body.cyl(9, 11, 5, 0x7b848a, 0, 2.5, 0, 10);
    body.cyl(2.2, 5, 112, 0xeef2f3, 0, 61, 0, 14);
    body.box(6, 5, 14, 0xdfe5e7, 0, 118, 1);
    body.cyl(2.4, 2.4, 3, 0x9fd13a, 0, 118, 8.5, 12, Math.PI / 2, 0, 0);
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3;
      spin.box(3.2, 44, 0.8, 0xf7f9fa, Math.sin(a) * 23, Math.cos(a) * 23, 0, 0, 0, -a);
      spin.glowParts.box(1.2, 3, 1, 0xb6ff3c, Math.sin(a) * 44, Math.cos(a) * 44, 0, 0, 0, -a);
    }
    spin.pivot = [0, 118, 10.4];
    for (const y of [30, 60, 90]) glow.cyl(3.6 - y * 0.012, 3.7 - y * 0.012, 0.6, 0xb6ff3c, 0, y, 0, 14);
  },
  TAICHUNG(body, glow) {
    body.box(26, 4, 14, 0x8b7b66, 0, 2, 0);
    for (const s of [-1, 1]) body.box(5, 72, 6, 0xe9c46a, s * 13, 38, 0, 0, 0, s * 0.2);
    body.add(new THREE.TorusGeometry(30, 4.2, 10, 40), 0xf4a53a, 0, 98, 0);
    glow.add(new THREE.TorusGeometry(30, 0.9, 6, 40), 0xffd76a, 0, 98, 4.3);
    glow.add(new THREE.TorusGeometry(30, 0.9, 6, 40), 0xffd76a, 0, 98, -4.3);
    body.add(new THREE.SphereGeometry(4, 12, 8), 0xfff1c1, 0, 98, 0);
    glow.add(new THREE.SphereGeometry(2.6, 10, 8), 0xfff1c1, 0, 98, 3);
  },
  TAINAN(body, glow) {
    body.box(24, 8, 24, 0x7a3b2a, 0, 4, 0);
    body.box(18, 78, 18, 0xa5462f, 0, 47, 0);
    for (let i = 0; i < 6; i++) body.box(18.6, 0.8, 18.6, 0xe7d8c0, 0, 16 + i * 12, 0);
    body.box(22, 3, 22, 0x8e3a26, 0, 87.5, 0);
    for (let k = 0; k < 4; k++) for (const o of [-8, 0, 8]) {
      const x = k < 2 ? o : (k === 2 ? -10.4 : 10.4), z = k < 2 ? (k ? 10.4 : -10.4) : o;
      body.box(3, 3, 3, 0x8e3a26, x, 90.5, z);
    }
    body.box(12, 10, 12, 0xd8c7ab, 0, 94, 0);
    body.add(new THREE.ConeGeometry(12, 9, 4), 0xc0392b, 0, 103.5, 0, 0, Math.PI / 4, 0);
    for (const s of [-1, 1]) body.box(1, 1, 5, 0xc0392b, s * 8, 100.5, 0, 0, 0, s * -0.6);
    for (const y of [28, 52, 76]) for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4;
      glow.box(4, 6, 0.3, 0xffb347, Math.sin(a) * 9.1, y, Math.cos(a) * 9.1, 0, a, 0);
    }
    glow.add(new THREE.SphereGeometry(1.6, 8, 6), 0xff7043, 0, 109, 0);
  },
  KAOHSIUNG(body, glow) {
    body.box(20, 4, 20, 0x55606b, 0, 2, 0);
    body.box(5, 118, 5, 0x39434d, 0, 63, 0);
    const colors = [0xd9483b, 0x2f7fc1, 0xf2b134, 0x2e9e6b, 0xe8743b, 0x8e5bb5];
    for (let i = 0; i < 12; i++) {
      const a = i * (Math.PI / 2);
      const x = Math.sin(a) * 6.5, z = Math.cos(a) * 6.5;
      body.box(13, 6, 6, colors[i % colors.length], x, 12 + i * 8.6, z, 0, a + Math.PI / 2, 0);
      glow.box(0.6, 4, 0.3, 0xfff3b0, Math.sin(a) * 9.7, 12 + i * 8.6, Math.cos(a) * 9.7, 0, a, 0);
    }
    body.box(40, 2.4, 2.4, 0xf2b134, 12, 120, 0);
    body.box(2, 14, 2, 0xf2b134, 0, 128, 0);
    body.box(0.4, 22, 0.4, 0x222a31, 30, 109, 0);
    body.box(5, 3, 3, 0x2f7fc1, 30, 97, 0);
    glow.add(new THREE.SphereGeometry(1.4, 8, 6), 0xff4d4d, 0, 136, 0);
    glow.add(new THREE.SphereGeometry(1, 8, 6), 0xff4d4d, 32, 121.6, 0);
  },
  KEELUNG(body, glow) {
    body.cyl(12, 14, 6, 0x707a80, 0, 3, 0, 16);
    for (let i = 0; i < 8; i++) {
      const r0 = 9 - i * 0.6, r1 = 9 - (i + 1) * 0.6;
      body.cyl(r1, r0, 12, i % 2 ? 0xc8322b : 0xf4f1ea, 0, 12 + i * 12, 0, 16);
    }
    body.cyl(7, 7, 1.2, 0x39434d, 0, 102.6, 0, 16);
    glow.cyl(3.4, 3.4, 7, 0xfff6c2, 0, 106.7, 0, 12);
    body.add(new THREE.ConeGeometry(5, 5, 12), 0xc8322b, 0, 112.7, 0);
    // The lamp's two beams.
    for (const s of [-1, 1]) glow.box(46, 0.5, 1.6, 0xfff6c2, s * 26, 106.7, 0);
  },
  YILAN(body, glow) {
    body.cyl(10, 12, 4, 0x6b5a45, 0, 2, 0, 12);
    body.add(new THREE.SphereGeometry(7.5, 14, 10), 0xf7f5ea, 0, 9, 0);
    body.cyl(5, 6.5, 50, 0xf7f5ea, 0, 36, 0, 14);
    body.cyl(4.6, 5, 22, 0xcfe7a8, 0, 72, 0, 14);
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4 + 0.4, lean = 0.16 + k * 0.05, len = 62 - k * 6;
      const x = Math.sin(a) * (2 + Math.sin(lean) * len / 2), z = Math.cos(a) * (2 + Math.sin(lean) * len / 2);
      body.cyl(1.1, 3.1, len, k % 2 ? 0x3f9b4b : 0x57b560, x, 82 + Math.cos(lean) * len / 2, z, 8, Math.cos(a) * lean, 0, -Math.sin(a) * lean);
      glow.add(new THREE.SphereGeometry(1.2, 8, 6), 0xc8ff8a, Math.sin(a) * (2 + Math.sin(lean) * len), 82 + Math.cos(lean) * len, Math.cos(a) * (2 + Math.sin(lean) * len));
    }
    for (const y of [24, 40, 56]) glow.cyl(5.9 - (y - 11) * 0.03, 5.95 - (y - 11) * 0.03, 0.5, 0xe9ffc9, 0, y, 0, 14);
  },
  HUALIEN(body, glow) {
    body.box(30, 4, 18, 0x5d6468, 0, 2, 0);
    const slab = (x, h, lean, w, color) => {
      body.box(w, h, 12, color, x, 4 + h / 2 - 1, 0, 0, 0, lean);
      body.box(w * 0.7, h * 0.35, 9, 0xe8ecee, x + Math.sign(x) * w * 0.3, 4 + h * 0.2, 2.5, 0, 0.2, lean);
    };
    slab(-11, 112, -0.06, 11, 0xd9dee1);
    slab(11, 96, 0.07, 10, 0xc4cbd0);
    for (const [y, c] of [[30, 0xb4bcc2], [58, 0xaab3ba], [84, 0xb4bcc2]]) {
      body.box(11.4, 1.2, 12.3, c, -11 + y * 0.06, y, 0, 0, 0, -0.06);
      body.box(10.4, 1.2, 12.3, c, 11 - y * 0.07, y - 6, 0, 0, 0, 0.07);
    }
    glow.add(new THREE.SphereGeometry(5.2, 16, 12), 0x39c6ff, 0.6, 76, 0);
    glow.add(new THREE.TorusGeometry(7.4, 0.35, 6, 28), 0x9be7ff, 0.6, 76, 0, Math.PI / 2, 0, 0);
  }
};

function makeSpin() {
  const spin = new ColorParts();
  spin.glowParts = new ColorParts();
  spin.pivot = null;
  return spin;
}

// Geometry only (no materials): used by the game and by the tests.
export function towerGeometries(countyId) {
  const id = BUILD[countyId] ? countyId : 'TAIPEI';
  const body = new ColorParts(), glow = new ColorParts(), spin = makeSpin();
  BUILD[id](body, glow, spin);
  return {
    id,
    body: body.geometry(),
    glow: glow.geometry(),
    spin: spin.empty ? null : { body: spin.geometry(), glow: spin.glowParts.geometry(), pivot: spin.pivot }
  };
}

export class CountyLandmark {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'county-landmark';
    this.group.position.set(LANDMARK_PLOT.x, 0, LANDMARK_PLOT.z);
    scene.add(this.group);
    this.bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
    // fog: false lets the lights read as a beacon from across the map.
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
    this.spinner = null;
    this.countyId = null;
    this.seen = new Set();
  }

  get collider() {
    const { x, z, half } = LANDMARK_PLOT;
    return { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half, type: 'wall' };
  }

  setCounty(countyId) {
    const g = towerGeometries(countyId);
    if (g.id === this.countyId) return;
    this.countyId = g.id;
    for (const child of [...this.group.children]) {
      child.traverse(o => o.geometry?.dispose());
      this.group.remove(child);
    }
    const add = (parent, geo, mat, shadow) => {
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false; // always on: this is the skyline (also keeps DistanceCuller away)
      m.castShadow = false;
      m.receiveShadow = shadow;
      parent.add(m);
      return m;
    };
    add(this.group, g.body, this.bodyMat, true);
    add(this.group, g.glow, this.glowMat, false);
    this.spinner = null;
    if (g.spin) {
      this.spinner = new THREE.Group();
      this.spinner.position.set(...g.spin.pivot);
      add(this.spinner, g.spin.body, this.bodyMat, false);
      add(this.spinner, g.spin.glow, this.glowMat, false);
      this.group.add(this.spinner);
    }
  }

  // Returns a one-off greeting the first time the rider comes close in this county.
  update(dt, pos) {
    if (this.spinner) this.spinner.rotation.z -= dt * 0.5;
    if (!this.countyId || this.seen.has(this.countyId)) return null;
    if (Math.hypot(pos.x - LANDMARK_PLOT.x, pos.z - LANDMARK_PLOT.z) > 70) return null;
    this.seen.add(this.countyId);
    const t = COUNTY_TOWERS[this.countyId];
    return `🏙️ ${t.name}：${t.line}`;
  }
}
