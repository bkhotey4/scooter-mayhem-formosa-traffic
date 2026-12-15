// TimeWeatherSystem.js - Day, Midnight Cyberpunk & Thunderstorm Weather Engine
import * as THREE from 'three';

export const TIME_MODES = {
  DUSK: {
    id: 'DUSK',
    name: '🌅 逢甲黃昏',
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

export class TimeWeatherSystem {
  constructor(scene, dirLight, ambientLight, soundManager) {
    this.scene = scene;
    this.dirLight = dirLight;
    this.ambientLight = ambientLight;
    this.sound = soundManager;

    this.currentMode = TIME_MODES.DUSK;
    this.lightningTimer = 0;
    this.isLightning = false;
    this.flashDuration = 0;

    // Callbacks
    this.onModeChange = null;
    this.onLightningFlash = null;
  }

  setMode(modeKey) {
    if (!TIME_MODES[modeKey]) return;
    this.isLightning = false;
    this.flashDuration = 0;
    this.currentMode = TIME_MODES[modeKey];
    this.sound?.setWeather?.(this.currentMode.id);

    const m = this.currentMode;
    // Apply Scene Fog & Background
    if (this.scene) {
      this.scene.background.setHex(m.skyColor);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(m.fogColor);
        this.scene.fog.density = m.fogDensity;
      }
    }

    // Apply Lighting
    if (this.ambientLight) {
      this.ambientLight.color.setHex(m.ambientColor);
      this.ambientLight.intensity = m.ambientIntensity;
    }

    if (this.dirLight) {
      this.dirLight.color.setHex(m.sunColor);
      this.dirLight.intensity = m.sunIntensity;
    }

    if (this.onModeChange) {
      this.onModeChange(this.currentMode);
    }
  }

  nextMode() {
    const keys = ['DUSK', 'MIDNIGHT', 'RAIN_NIGHT', 'STORM', 'TYPHOON'];
    const idx = keys.indexOf(this.currentMode.id);
    const nextKey = keys[(idx + 1) % keys.length];
    this.setMode(nextKey);
  }

  update(dt) {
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
          if (this.dirLight) this.dirLight.intensity = this.currentMode.sunIntensity;
          if (this.ambientLight) this.ambientLight.intensity = this.currentMode.ambientIntensity;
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
