import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const POSTFX_LEVELS = ['high', 'medium', 'off'];
export const POSTFX_LABELS = { high: '高（泛光＋陰影深度＋調色）', medium: '中（泛光＋調色）', off: '關（原始畫面）' };

// Film grade applied after tone mapping: contrast, saturation, warm lift, vignette.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    contrast: { value: 1.08 },
    saturation: { value: 1.12 },
    lift: { value: new THREE.Vector3(0.012, 0.004, -0.006) },
    vignette: { value: 0.32 }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float contrast; uniform float saturation; uniform vec3 lift; uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = (c.rgb - 0.5) * contrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, saturation) + lift;
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`
};

// Medium (bloom + grade) is nearly free; high adds GTAO, which costs ~40% frame time,
// so it stays opt-in from the pause menu.
export function defaultPostFxLevel() {
  return 'medium';
}

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.level = 'off';
    this.composer = null;
  }

  setLevel(level) {
    if (!POSTFX_LEVELS.includes(level)) level = defaultPostFxLevel();
    this.level = level;
    this.composer?.dispose();
    this.composer = null;
    this.grade = null;
    if (level === 'off') return;

    const size = this.renderer.getSize(new THREE.Vector2());
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(Math.min(this.renderer.getPixelRatio(), 1.5));
    composer.setSize(size.x, size.y);
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (level === 'high') {
      this.ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
      this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1, scale: 1.1 });
      this.ao.blendIntensity = 0.85;
      composer.addPass(this.ao);
    } else this.ao = null;
    // High threshold: only emissive neon, headlights and beacons bloom.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.3, 1.25);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    composer.addPass(this.grade);
    this.composer = composer;
  }

  // Night scenes get more glow; daytime keeps bloom subtle so white walls don't haze.
  setMood({ night = false, storm = false } = {}) {
    if (!this.bloom) return;
    this.bloom.strength = night ? 0.75 : storm ? 0.4 : 0.22;
    // Unlit road paint sits at ~1.1 in linear HDR; emissive neon/lamps are 1.5+.
    this.bloom.threshold = night ? 1.2 : storm ? 1.2 : 1.25;
    this.bloom.radius = night ? 0.45 : 0.3;
  }

  // Time-of-day grade from the sky palette: warm and rich around sunrise and sunset,
  // cool with deeper contrast at night, flatter and greyer under rain cloud.
  // Costs nothing extra: it only moves the uniforms of the existing grade pass.
  setGradeFromSky(sky) {
    if (!this.grade || !sky) return;
    const clamp01 = v => Math.min(1, Math.max(0, v));
    const overcast = clamp01((sky.coverage - 0.75) / 0.25);
    const night = clamp01(sky.cityGlow) * (1 - overcast * 0.3);
    // Strongest with the sun 0-12 degrees up, gone by 30 degrees or once it is well below.
    const e = sky.sunElevation;
    const warm = clamp01(sky.glowAmt) * clamp01(1 - Math.abs(e - 5) / 25) * (1 - overcast);
    const u = this.grade.uniforms;
    u.contrast.value = 1.06 + 0.07 * night + 0.03 * warm - 0.04 * overcast;
    // Full daylight is graded like a photo: colours a touch under the raw render, not above it.
    const day = clamp01((e - 12) / 20) * (1 - overcast);
    u.saturation.value = 1.1 - 0.12 * day + 0.1 * warm - 0.02 * night - 0.2 * overcast;
    u.lift.value.set(
      0.006 + 0.016 * warm - 0.008 * night - 0.004 * overcast,
      0.004 + 0.003 * warm + 0.001 * night,
      -0.002 - 0.01 * warm + 0.016 * night + 0.008 * overcast
    );
    u.vignette.value = 0.3 + 0.1 * night + 0.06 * overcast;
  }

  // Follows the renderer when adaptive resolution changes it (capped like setLevel).
  setPixelRatio(ratio) {
    this.composer?.setPixelRatio(Math.min(ratio, 1.5));
  }

  setSize(width, height) {
    this.composer?.setSize(width, height);
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
