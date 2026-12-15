// WetRoad.js - puddles on the main avenue while it rains: flat glossy patches that
// mirror the sky and the street light already baked into the scene's reflection map.
// On rainy nights the wet road also carries long coloured smears below the shop signs,
// the way neon runs across wet tarmac. Two instanced draw calls, drawn only in wet weather.
import * as THREE from 'three';
import { glowMaterial } from './NightLights.js';

const PUDDLES = 70;
const HALF_ROAD = 6.4;       // puddles keep off the kerb
const AVENUE = [-395, 395];  // z extent of the main avenue
const HEIGHT = 0.1;          // above road paint and junction plates
const CROSS_STREETS = [-420, -345, -230, -115, 0, 115, 230, 345, 420];
// Sign colours seen along the avenue: red, amber, cyan, green, pink, cool white.
const NEON = [0xff3b30, 0xffb020, 0x22e0ff, 0x35e06a, 0xff4fa8, 0xdfe8ff];
const SMEAR_SPACING = 7;     // metres between smears along each kerb

// Soft blob, stretched into a smear by the instance scale.
function smearTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgb(255,255,255)');
  g.addColorStop(0.35, 'rgb(120,120,120)');
  g.addColorStop(1, 'rgb(0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

    // Neon smears: one per stretch of shop front on each side, reaching from the kerb
    // towards the middle of the road. Skipped at junctions, where there are no signs.
    const spots = [];
    for (let z = AVENUE[0]; z < AVENUE[1]; z += SMEAR_SPACING) {
      for (const side of [-1, 1]) {
        const sz = z + (rand() - 0.5) * 6;
        if (CROSS_STREETS.some(c => Math.abs(sz - c) < 12)) continue;
        spots.push([side, sz, 4.5 + 3.5 * rand(), 1.6 + 1.8 * rand(), NEON[Math.floor(rand() * NEON.length)], 0.7 + 0.5 * rand()]);
      }
    }
    this.neon = new THREE.InstancedMesh(quad, glowMaterial(smearTexture(), { color: 0xffffff }), spots.length);
    this.neon.name = 'wet-neon';
    const colour = new THREE.Color();
    quat.identity();
    spots.forEach(([side, sz, reach, width, hex, level], i) => {
      pos.set(side * (6.9 - reach * 0.5), HEIGHT + 0.02, sz);
      scale.set(reach, 1, width);
      this.neon.setMatrixAt(i, m.compose(pos, quat, scale));
      this.neon.setColorAt(i, colour.setHex(hex).multiplyScalar(level));
    });
    this.neon.frustumCulled = false;
    this.neon.renderOrder = 2;
    this.neon.visible = false;
    scene.add(this.neon);
  }

  // Puddles fill over a few seconds once rain starts and drain when it stops.
  // `night` is the sky palette's cityGlow; the neon smears need both rain and dark.
  update(dt, raining, night = 0) {
    const target = raining ? 1 : 0;
    const glow = 0.95 * this.wetness * THREE.MathUtils.clamp(night, 0, 1);
    this.neon.visible = glow > 0.01;
    this.neon.material.opacity = glow;
    if (this.wetness === target) return;
    const rate = raining ? 0.25 : 0.12;
    this.wetness = THREE.MathUtils.clamp(this.wetness + Math.sign(target - this.wetness) * rate * dt, 0, 1);
    this.mesh.visible = this.wetness > 0.01;
    this.mesh.material.opacity = 0.92 * this.wetness;
  }
}
