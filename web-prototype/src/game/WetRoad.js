// WetRoad.js - puddles on the main avenue while it rains: flat glossy patches that
// mirror the sky and the street light already baked into the scene's reflection map.
// One instanced draw call, drawn only in wet weather.
import * as THREE from 'three';

const PUDDLES = 70;
const HALF_ROAD = 6.4;       // puddles keep off the kerb
const AVENUE = [-395, 395];  // z extent of the main avenue
const HEIGHT = 0.1;          // above road paint and junction plates

// Irregular puddle outline: a few overlapping soft blobs.
function puddleTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 9; i++) {
    const x = size * (0.3 + 0.4 * rand()), y = size * (0.3 + 0.4 * rand()), r = size * (0.14 + 0.16 * rand());
    const g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

export class WetRoad {
  constructor(scene) {
    this.wetness = 0;
    const material = new THREE.MeshStandardMaterial({
      color: 0x06080b, roughness: 0.03, metalness: 0, envMapIntensity: 4,
      alphaMap: puddleTexture(), transparent: true, opacity: 0, depthWrite: false
    });
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(quad, material, PUDDLES);
    this.mesh.name = 'puddles';
    let seed = 20261216;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const pos = new THREE.Vector3(), scale = new THREE.Vector3(), quat = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < PUDDLES; i++) {
      // Water collects by the kerb more often than on the crown of the road.
      const side = rand() < 0.5 ? -1 : 1;
      const x = side * HALF_ROAD * (rand() < 0.65 ? 0.6 + 0.4 * rand() : rand() * 0.6);
      pos.set(x, HEIGHT, AVENUE[0] + (AVENUE[1] - AVENUE[0]) * rand());
      const length = 2.5 + 5 * rand();
      scale.set(1.4 + 2.2 * rand(), 1, length);
      quat.setFromAxisAngle(up, (rand() - 0.5) * 0.5);
      this.mesh.setMatrixAt(i, m.compose(pos, quat, scale));
    }
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  // Puddles fill over a few seconds once rain starts and drain when it stops.
  update(dt, raining) {
    const target = raining ? 1 : 0;
    if (this.wetness === target) return;
    const rate = raining ? 0.25 : 0.12;
    this.wetness = THREE.MathUtils.clamp(this.wetness + Math.sign(target - this.wetness) * rate * dt, 0, 1);
    this.mesh.visible = this.wetness > 0.01;
    this.mesh.material.opacity = 0.92 * this.wetness;
  }
}
