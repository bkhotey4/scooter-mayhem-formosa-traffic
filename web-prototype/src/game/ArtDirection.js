import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SkyDome } from './SkyAtmosphere.js';

export class ArtDirection {
  constructor(scene, renderer) {
    this.scene = scene;
    // Local procedural reflection studio, no external asset downloads.
    const generator = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.environment = generator.fromScene(room, 0.04);
    scene.environment = this.environment.texture;
    scene.environmentIntensity = 0.55;
    room.dispose();
    generator.dispose();
    this.fill = new THREE.HemisphereLight(0xc1d7e3, 0x776047, 1.7);
    scene.add(this.fill);
    // Procedural dome: gradient, sun, moon, stars and clouds in one draw call.
    this.skyDome = new SkyDome();
    this.sky = this.skyDome.mesh;
    scene.add(this.sky);
    const rainCount = 900;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const j = i * 6;
      this.rainPositions[j] = Math.random() * 60 - 30;
      this.rainPositions[j + 1] = Math.random() * 28;
      this.rainPositions[j + 2] = Math.random() * 90 - 45;
      this.copyRainEnd(j);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb9d6dd, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
  }
  copyRainEnd(j) {
    this.rainPositions[j + 3] = this.rainPositions[j] - 0.07;
    this.rainPositions[j + 4] = this.rainPositions[j + 1] + 0.75;
    this.rainPositions[j + 5] = this.rainPositions[j + 2];
  }
  setMode(mode, factory) {
    const night = !!mode.night, wet = !!mode.rain;
    this.rain.visible = wet;
    this.rain.material.opacity = night ? 0.6 : 0.45;
    // Wet asphalt: lower roughness gives headlight/lamp sheen. Much below ~0.4 the
    // highlights concentrate enough to blow out under bloom.
    factory.materials.asphalt.roughness = wet ? 0.45 : 0.88;
    factory.materials.asphalt.metalness = wet ? 0.05 : 0.04;
    // Water darkens asphalt; without this the glossy grazing-angle sheen reads pale grey.
    factory.materials.asphalt.color.setHex(wet ? (night ? 0x5a5a5a : 0x8a8a8a) : 0xffffff);
    // The studio environment map is white; on wet night asphalt it reads as grey haze
    // and drowns the neon reflections, so damp it.
    factory.materials.asphalt.envMapIntensity = wet && night ? 0.12 : 1;
    if (factory.materials.sidewalk) factory.materials.sidewalk.envMapIntensity = wet && night ? 0.35 : 1;
    ['neonYellow', 'neonRed', 'neonCyan', 'neonGreen'].forEach(key => {
      factory.materials[key].emissiveIntensity = mode.neonMultiplier;
    });
  }
  // Called every frame with the blended sky palette from TimeWeatherSystem.
  applySky(palette, flash = 0) {
    this.skyDome.apply(palette, flash);
    this.fill.color.copy(palette.fillSky);
    this.fill.groundColor.copy(palette.fillGround);
    this.fill.intensity = palette.fillInt;
    this.scene.environmentIntensity = palette.env;
  }
  update(dt, position) {
    this.skyDome.update(dt, position);
    if (!this.rain.visible) return;
    this.rain.position.set(position.x, 0, position.z);
    for (let j = 0; j < this.rainPositions.length; j += 6) {
      this.rainPositions[j + 1] -= dt * 21;
      if (this.rainPositions[j + 1] < 0) this.rainPositions[j + 1] += 28;
      this.copyRainEnd(j);
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }
}
