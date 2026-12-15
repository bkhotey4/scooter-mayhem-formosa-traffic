// TimeWeatherSystem.js - Day clock, weather modes and the sky-driven light and fog
import * as THREE from 'three';
import { createPalette, copyPalette, lerpPalette, weatherPalette, horizonColor } from './SkyAtmosphere.js';

// Clear modes share one running clock: `hour` is where each starts, and the mode
// follows the clock afterwards (dawn -> day -> dusk -> night). Rainy modes hold their hour.
export const TIME_MODES = {
  DAWN: {
    id: 'DAWN',
    name: '🌄 永和清晨',
    hour: 5.35,
    clear: true,
    audioId: 'DUSK',
    neonMultiplier: 1.5
  },
  DAY: {
    id: 'DAY',
    name: '☀️ 正午豔陽',
    hour: 11.2,
    clear: true,
    audioId: 'DUSK',
    neonMultiplier: 0.9
  },
  DUSK: {
    id: 'DUSK',
    name: '🌅 逢甲黃昏',
    hour: 17.0,
    clear: true,
    skyColor: 0xe7b88c,
    fogColor: 0xb9afa0,
    fogDensity: 0.006,
    ambientColor: 0x8899aa,
    ambientIntensity: 0.75,
    sunColor: 0xffd09b,
    sunIntensity: 3.0,
    neonMultiplier: 1.2
  },
  MIDNIGHT: {
    id: 'MIDNIGHT',
    name: '🌃 通化深夜',
    hour: 22.5,
    clear: true,
    skyColor: 0x05070c,
    fogColor: 0x263447,
    fogDensity: 0.012,
    ambientColor: 0x223355,
    ambientIntensity: 0.35,
    sunColor: 0x4466aa,
    sunIntensity: 0.45,
    neonMultiplier: 2.4,
    night: true
  },
  // Wet neon night: rain, slick roads and sign reflections streaking the asphalt.
  RAIN_NIGHT: {
    id: 'RAIN_NIGHT',
    name: '🌧️ 西門雨夜',
    hour: 22,
    skyColor: 0x070b12,
    fogColor: 0x1b2633,
    fogDensity: 0.014,
    ambientColor: 0x22324a,
    ambientIntensity: 0.32,
    sunColor: 0x3d5a80,
    sunIntensity: 0.35,
    neonMultiplier: 2.6,
    night: true,
    rain: true
  },
  STORM: {
    id: 'STORM',
    name: '⛈️ 狂暴雷雨',
    hour: 14.5,
    skyColor: 0x0a1018,
    fogColor: 0x647983,
    fogDensity: 0.016,
    ambientColor: 0x334455,
    ambientIntensity: 0.4,
    sunColor: 0x667799,
    sunIntensity: 0.5,
    neonMultiplier: 1.6,
    rain: true
  },
  TYPHOON: {
    id: 'TYPHOON',
    name: '🌀 強烈颱風',
    hour: 21,
    skyColor: 0x05080f,
    fogColor: 0x1f2937,
    fogDensity: 0.022,
    ambientColor: 0x1e293b,
    ambientIntensity: 0.28,
    sunColor: 0x38bdf8,
    sunIntensity: 0.25,
    neonMultiplier: 2.8,
    night: true,
    rain: true,
    typhoon: true
  }
};

const MODE_ORDER = ['DAWN', 'DAY', 'DUSK', 'MIDNIGHT', 'RAIN_NIGHT', 'STORM', 'TYPHOON'];
// One game hour per 150 s of riding. Golden hour is stretched and the small hours
// are hurried, so a full day is about 45 minutes with most of it in daylight.
export const SECONDS_PER_GAME_HOUR = 150;
export function clockRate(hour) {
  if (hour >= 16.5 && hour < 18.75) return 0.6;
  if (hour >= 20 || hour < 4.5) return 2.5;
  return 1;
}
const BLEND_SECONDS = 3;

// Which clear mode the clock is in. Sunrise is about 05:40 and sunset about 18:20.
export function clearModeForHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 4.9 && h < 7.5) return 'DAWN';
  if (h >= 7.5 && h < 15.8) return 'DAY';
  if (h >= 15.8 && h < 18.75) return 'DUSK';
  return 'MIDNIGHT';
}

const _fog = new THREE.Color();
const _forward = new THREE.Vector3();

export class TimeWeatherSystem {
  constructor(scene, dirLight, ambientLight, soundManager) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.ambientLight = ambientLight;
    this.sound = soundManager;

    this.currentMode = TIME_MODES.DUSK;
    this.hour = TIME_MODES.DUSK.hour;
    this.lightningTimer = 0;
    this.isLightning = false;
    this.flashDuration = 0;

    // `sky` is what is on screen now; it eases from `from` to `target` after a mode change.
    this.sky = createPalette();
    this.target = createPalette();
    this.from = createPalette();
    this.blend = 1;
    weatherPalette(this.currentMode.id, this.hour, this.target);
    copyPalette(this.sky, this.target);

    // Callbacks
    this.onModeChange = null;
    this.onLightningFlash = null;
  }

  // Asking for the mode that is already on re-applies it without moving the clock.
  setMode(modeKey) {
    if (!TIME_MODES[modeKey]) return;
    const restart = modeKey !== this.currentMode.id;
    if (restart) this.hour = TIME_MODES[modeKey].hour;
    this.enterMode(modeKey, restart);
  }

  enterMode(modeKey, ease) {
    this.isLightning = false;
    this.flashDuration = 0;
    this.currentMode = TIME_MODES[modeKey];
    this.sound?.setWeather?.(this.currentMode.audioId || this.currentMode.id);
    if (ease) {
      copyPalette(this.from, this.sky);
      this.blend = 0;
    }
    this.applySky();
    if (this.onModeChange) {
      this.onModeChange(this.currentMode);
    }
  }

  // Jump the clock (0-24). In clear weather the mode follows the new time.
  setHour(hour) {
    this.hour = ((hour % 24) + 24) % 24;
    if (this.currentMode.clear) {
      const id = clearModeForHour(this.hour);
      if (id !== this.currentMode.id) this.enterMode(id, false);
    }
    this.applySky();
  }

  // Skip the cross-fade (screenshots, tests).
  settle() {
    this.blend = 1;
    this.applySky();
  }

  nextMode() {
    const idx = MODE_ORDER.indexOf(this.currentMode.id);
    this.setMode(MODE_ORDER[(idx + 1) % MODE_ORDER.length]);
  }

  // Recompute the palette and push it to fog and lights. `camera` lets the fog take
  // the sky colour in the direction being looked at (warm into a sunset, blue away from it).
  applySky(camera) {
    weatherPalette(this.currentMode.id, this.hour, this.target);
    if (this.blend >= 1) copyPalette(this.sky, this.target);
    else lerpPalette(this.sky, this.from, this.target, this.blend * this.blend * (3 - 2 * this.blend));
    const sky = this.sky;

    if (camera) camera.getWorldDirection(_forward);
    else _forward.set(sky.sunDir.z, 0, -sky.sunDir.x);
    horizonColor(sky, _forward.x, _forward.z, _fog);
    if (this.scene) {
      this.scene.background?.copy?.(_fog);
      if (this.scene.fog) {
        this.scene.fog.color.copy(_fog);
        this.scene.fog.density = sky.fogDensity;
      }
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(sky.amb);
      this.ambientLight.intensity = this.isLightning ? 2.5 : sky.ambInt;
    }
    if (this.dirLight) {
      this.dirLight.color.copy(sky.sunLight);
      this.dirLight.intensity = this.isLightning ? 4.5 : sky.sunInt;
    }
  }

  // Per-frame visual step; runs even while paused so a cross-fade can finish.
  updateSky(dt, camera, artDirection) {
    if (this.blend < 1) this.blend = Math.min(1, this.blend + dt / BLEND_SECONDS);
    this.applySky(camera);
    artDirection?.applySky?.(this.sky, this.isLightning ? 1 : 0);
  }

  // Keep the shadow-casting light on the sun/moon side of the rider.
  placeLight(position) {
    if (!this.dirLight) return;
    const d = this.sky.lightDir;
    this.dirLight.position.set(position.x + d.x * 56, position.y + d.y * 56, position.z + d.z * 56);
    this.dirLight.target.position.copy(position);
  }

  update(dt) {
    if (this.currentMode.clear) {
      this.hour = (this.hour + dt * clockRate(this.hour) / SECONDS_PER_GAME_HOUR) % 24;
      const id = clearModeForHour(this.hour);
      if (id !== this.currentMode.id) this.enterMode(id, false);
    }

    // Thunderstorm and Typhoon lightning & gust simulation
    const isStormOrTyphoon = this.currentMode.id === 'STORM' || this.currentMode.id === 'TYPHOON';
    if (isStormOrTyphoon) {
      const interval = this.currentMode.id === 'TYPHOON' ? (2.5 + Math.random() * 4.0) : (4.0 + Math.random() * 6.0);
      this.lightningTimer += dt;
      if (!this.isLightning && this.lightningTimer > interval) {
        this.triggerLightning();
      }

      if (this.currentMode.id === 'TYPHOON') {
        this.typhoonTimer = (this.typhoonTimer || 0) + dt;
        if (this.typhoonTimer > 6.0) {
          this.typhoonTimer = 0;
          this.sound?.playTyphoonWind?.();
        }
      }

      if (this.isLightning) {
        this.flashDuration -= dt;
        if (this.flashDuration <= 0) {
          this.isLightning = false;
          // Restore storm lighting
          this.applySky();
        }
      }
    }
  }

  triggerLightning() {
    this.lightningTimer = 0;
    this.isLightning = true;
    this.flashDuration = 0.12;

    // Surge light intensity to bright white flash
    if (this.dirLight) this.dirLight.intensity = 4.5;
    if (this.ambientLight) this.ambientLight.intensity = 2.5;

    if (this.onLightningFlash) {
      this.onLightningFlash();
    }

    // Thunder rumble sound
    setTimeout(() => {
      if (this.sound?.playThunderRumble) this.sound.playThunderRumble(Math.random());
      else this.sound?.playCrash?.();
    }, 180);
  }
}
