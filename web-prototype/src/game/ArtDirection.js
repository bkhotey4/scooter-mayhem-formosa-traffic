import * as THREE from 'three';
import { SkyDome } from './SkyAtmosphere.js';

const ENV_SIZE = 64;            // cube face size of the reflection map; soft reflections need no more
const ENV_REBAKE_CHANGE = 0.03; // how far any sky colour must move before a re-bake
const ENV_REBAKE_MIN_MS = 500;
const CITY_LIGHT = new THREE.Color(0xffd9a6); // warm mix of shop lights and sodium lamps
const CITY_LIGHT_LEVEL = 0.14;

export class ArtDirection {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    // Reflections come from the sky itself (see refreshEnvironment), so paint and
    // wet asphalt pick up the sunset, the blue of noon or a dark night.
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.environment = null;
    scene.environmentIntensity = 1;
    this.fill = new THREE.HemisphereLight(0xc1d7e3, 0x776047, 1.7);
    scene.add(this.fill);
    // Procedural dome: gradient, sun, moon, stars and clouds in one draw call.
    this.skyDome = new SkyDome();
    this.sky = this.skyDome.mesh;
    scene.add(this.sky);
    // A second view of the same sky (shared material) over a dark ground, used only
    // when the reflection map is re-baked.
    this.envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(this.sky.geometry, this.sky.material);
    envSky.frustumCulled = false;
    envSky.renderOrder = -1;
    this.envGround = new THREE.Mesh(
      new THREE.SphereGeometry(200, 16, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false })
    );
    // Band around the horizon standing in for lit shopfronts and street lamps after dark.
    // Without it the night reflection map is all black sky and the tarmac goes pitch black.
    this.envCity = new THREE.Mesh(
      new THREE.CylinderGeometry(150, 150, 110, 24, 1, true),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false })
    );
    this.envCity.position.y = 25;
    this.envScene.add(envSky, this.envGround, this.envCity);
    this.envSignature = null;
    this.envBakedAt = -Infinity;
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
    // Dry tarmac is tinted by daylight in applySky().
    this.dryAsphalt = wet ? null : factory.materials.asphalt;
    // Keep sky reflection low on wet night asphalt so neon and lamp streaks stand out.
    factory.materials.asphalt.envMapIntensity = wet && night ? 0.5 : 1;
    if (factory.materials.sidewalk) factory.materials.sidewalk.envMapIntensity = wet && night ? 0.6 : 1;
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
    // Sunlit dry tarmac is a neutral mid grey in photographs. The texture is near black and
    // was lit mostly by sky reflection, which made daytime roads navy blue, so lift it and
    // lean it slightly warm while the sun is up; at night it stays as dark as before.
    if (this.dryAsphalt) {
      const day = THREE.MathUtils.clamp((palette.sunElevation - 4) / 22, 0, 1);
      this.dryAsphalt.color.setRGB(1 + 2.3 * day, 1 + 2.1 * day, 1 + 1.8 * day);
    }
    if (!flash) this.refreshEnvironment(palette);
  }
  // Re-bakes the small reflection map when the sky has visibly changed. The sky drifts
  // slowly, so this runs about once every 20-30 s of riding (and a few times during a
  // weather cross-fade), never every frame.
  refreshEnvironment(palette, now = performance.now()) {
    const sig = [
      palette.zenith.r, palette.zenith.g, palette.zenith.b,
      palette.horizon.r, palette.horizon.g, palette.horizon.b,
      palette.glow.r * palette.glowAmt, palette.glow.b * palette.glowAmt,
      palette.sunDir.x * palette.sunDisc, palette.sunDir.y * palette.sunDisc, palette.coverage, palette.cityGlow
    ];
    if (this.envSignature) {
      let change = 0;
      for (let i = 0; i < sig.length; i++) change = Math.max(change, Math.abs(sig[i] - this.envSignature[i]));
      if (change < ENV_REBAKE_CHANGE || now - this.envBakedAt < ENV_REBAKE_MIN_MS) return false;
    }
    this.envSignature = sig;
    this.envBakedAt = now;
    // Streets below the horizon: dark tarmac lit by the sky, not more sky.
    this.envGround.material.color.copy(palette.horizon).multiplyScalar(0.28);
    this.envCity.visible = palette.cityGlow > 0.01;
    this.envCity.material.color.copy(CITY_LIGHT).multiplyScalar(palette.cityGlow * CITY_LIGHT_LEVEL).add(palette.horizon);
    const spill = palette.cityGlow * CITY_LIGHT_LEVEL * 0.3;
    const ground = this.envGround.material.color;
    ground.setRGB(ground.r + CITY_LIGHT.r * spill, ground.g + CITY_LIGHT.g * spill, ground.b + CITY_LIGHT.b * spill);
    const baked = this.pmrem.fromScene(this.envScene, 0, 1, 400, { size: ENV_SIZE });
    this.scene.environment = baked.texture;
    this.environment?.dispose();
    this.environment = baked;
    return true;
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
