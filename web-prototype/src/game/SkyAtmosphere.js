// SkyAtmosphere.js - one-draw-call procedural sky: gradient, sun, moon, stars and two
// drifting cloud layers, plus the palette maths that scene light and fog share with it.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const LATITUDE = 24 * DEG;          // central Taiwan
const SUN_DECLINATION = 10 * DEG;   // late spring: sunrise ~05:40, sunset ~18:20
// World compass. West sits 8 degrees off the main avenue (+Z), so the evening sun
// hangs over the far end of the street when riding out from the tea shop.
const WEST = new THREE.Vector3(Math.sin(8 * DEG), 0, Math.cos(8 * DEG));
const NORTH = new THREE.Vector3(-WEST.z, 0, WEST.x);

const COLOR_KEYS = ['zenith', 'horizon', 'glow', 'sunLight', 'amb', 'fillSky', 'fillGround', 'cloudLit', 'cloudDark', 'disc'];
const NUM_KEYS = ['glowAmt', 'sunInt', 'ambInt', 'fillInt', 'env', 'fogDensity', 'stars', 'coverage', 'cloudOpacity', 'cirrus', 'sunDisc', 'moonDisc', 'wind', 'cityGlow'];

const c = hex => new THREE.Color(hex);

// `cityGlow` is how much street and shop light the reflection map carries (see ArtDirection).
// Clear-sky look by sun elevation (degrees). Hex values are sRGB; they are lerped in linear.
const CLEAR_KEYS = [
  { e: -90, zenith: 0x04091a, horizon: 0x27354b, glow: 0x27354b, glowAmt: 0, sunLight: 0x5d78b4, sunInt: 0.65, amb: 0x223355, ambInt: 0.48, fillSky: 0x9fb6d6, fillGround: 0x5a5048, fillInt: 1.1, env: 1.4, cloudLit: 0x34405c, cloudDark: 0x121a2c, disc: 0xfff2d8, fogDensity: 0.0115, stars: 1, sunDisc: 0, cityGlow: 1, moonDisc: 1 },
  { e: -14, zenith: 0x060d22, horizon: 0x2a3650, glow: 0x3a3a5c, glowAmt: 0.5, sunLight: 0x5d78b4, sunInt: 0.6, amb: 0x25355a, ambInt: 0.48, fillSky: 0x9fb6d6, fillGround: 0x5a5048, fillInt: 1.1, env: 1.4, cloudLit: 0x39425f, cloudDark: 0x141b2e, disc: 0xfff2d8, fogDensity: 0.011, stars: 0.9, sunDisc: 0, cityGlow: 1, moonDisc: 1 },
  { e: -7, zenith: 0x1a2c5a, horizon: 0x54506f, glow: 0xc46a4c, glowAmt: 0.9, sunLight: 0x6f80b4, sunInt: 0.4, amb: 0x3a466c, ambInt: 0.5, fillSky: 0x8fa2d6, fillGround: 0x62564e, fillInt: 1.1, env: 1.5, cloudLit: 0x86586c, cloudDark: 0x242a46, disc: 0xff7a3c, fogDensity: 0.0095, stars: 0.4, sunDisc: 0, cityGlow: 0.8, moonDisc: 0.8 },
  { e: -3.5, zenith: 0x34589a, horizon: 0x9a7f8c, glow: 0xf0824a, glowAmt: 1, sunLight: 0xd08a78, sunInt: 0.12, amb: 0x5b6488, ambInt: 0.54, fillSky: 0x9aaad8, fillGround: 0x6c5c50, fillInt: 1.15, env: 1.4, cloudLit: 0xe28468, cloudDark: 0x3c3c5c, disc: 0xff6a30, fogDensity: 0.008, stars: 0.08, sunDisc: 0, cityGlow: 0.5, moonDisc: 0.5 },
  { e: 0, zenith: 0x4a7abc, horizon: 0xcfa58e, glow: 0xff9040, glowAmt: 1, sunLight: 0xff9a5a, sunInt: 1.5, amb: 0x76809c, ambInt: 0.58, fillSky: 0xa9b8dc, fillGround: 0x74604c, fillInt: 1.3, env: 1.35, cloudLit: 0xffa468, cloudDark: 0x5a4c6a, disc: 0xff7030, fogDensity: 0.007, stars: 0, sunDisc: 1, cityGlow: 0.2, moonDisc: 0.25 },
  { e: 7, zenith: 0x3b72b4, horizon: 0xe4c4a2, glow: 0xffc07a, glowAmt: 0.9, sunLight: 0xffcb94, sunInt: 2.9, amb: 0x8899aa, ambInt: 0.7, fillSky: 0xc1d7e3, fillGround: 0x776047, fillInt: 1.45, env: 1.5, cloudLit: 0xffdcae, cloudDark: 0x8a8094, disc: 0xffb060, fogDensity: 0.0062, stars: 0, sunDisc: 1, cityGlow: 0, moonDisc: 0 },
  { e: 22, zenith: 0x3478c8, horizon: 0xbfd5e6, glow: 0xfff0d6, glowAmt: 0.55, sunLight: 0xfff0dc, sunInt: 3.2, amb: 0x8fa0b4, ambInt: 0.74, fillSky: 0xc4dcee, fillGround: 0x7a6650, fillInt: 1.65, env: 1.5, cloudLit: 0xffffff, cloudDark: 0x8fa0b6, disc: 0xfff4dc, fogDensity: 0.006, stars: 0, sunDisc: 1, cityGlow: 0, moonDisc: 0 },
  { e: 90, zenith: 0x2a69c4, horizon: 0xadcdea, glow: 0xffffff, glowAmt: 0.3, sunLight: 0xfffaf0, sunInt: 3.4, amb: 0x94a6bc, ambInt: 0.74, fillSky: 0xc8e0f2, fillGround: 0x7c6a54, fillInt: 1.6, env: 1.5, cloudLit: 0xffffff, cloudDark: 0x98aabf, disc: 0xfffaf0, fogDensity: 0.006, stars: 0, sunDisc: 1, cityGlow: 0, moonDisc: 0 }
].map(k => {
  const out = { ...k };
  COLOR_KEYS.forEach(key => { out[key] = c(k[key]); });
  return out;
});

// Bad weather hides the sun, so each rainy mode is one fixed, hand-tuned look.
// Light and fog numbers are the ones the game already shipped with.
const WEATHER_LOOKS = {
  RAIN_NIGHT: { zenith: 0x0b1422, horizon: 0x1b2633, glow: 0x1b2633, glowAmt: 0, sunLight: 0x3d5a80, sunInt: 0.35, amb: 0x22324a, ambInt: 0.42, fillSky: 0xc1d7e3, fillGround: 0x776047, fillInt: 1.1, env: 1.5, cloudLit: 0x2c3a4d, cloudDark: 0x0c1420, disc: 0x000000, fogDensity: 0.014, stars: 0, coverage: 1, cloudOpacity: 1, cirrus: 0, sunDisc: 0, cityGlow: 1, moonDisc: 0, wind: 2.2 },
  STORM: { zenith: 0x4a5c66, horizon: 0x647983, glow: 0x647983, glowAmt: 0, sunLight: 0x667799, sunInt: 0.5, amb: 0x334455, ambInt: 0.4, fillSky: 0xc1d7e3, fillGround: 0x776047, fillInt: 1.15, env: 1.5, cloudLit: 0x7d9096, cloudDark: 0x2c3c46, disc: 0x000000, fogDensity: 0.016, stars: 0, coverage: 1, cloudOpacity: 1, cirrus: 0, sunDisc: 0, cityGlow: 0.15, moonDisc: 0, wind: 3 },
  TYPHOON: { zenith: 0x0a111c, horizon: 0x1f2937, glow: 0x1f2937, glowAmt: 0, sunLight: 0x38bdf8, sunInt: 0.25, amb: 0x1e293b, ambInt: 0.38, fillSky: 0xc1d7e3, fillGround: 0x776047, fillInt: 1.0, env: 1.5, cloudLit: 0x334256, cloudDark: 0x0a101a, disc: 0x000000, fogDensity: 0.022, stars: 0, coverage: 1, cloudOpacity: 1, cirrus: 0, sunDisc: 0, cityGlow: 0.8, moonDisc: 0, wind: 9 }
};
Object.values(WEATHER_LOOKS).forEach(look => COLOR_KEYS.forEach(key => { look[key] = c(look[key]); }));

export function createPalette() {
  const p = { sunDir: new THREE.Vector3(0, 1, 0), moonDir: new THREE.Vector3(0, 1, 0), lightDir: new THREE.Vector3(0.4, 0.8, -0.4), sunElevation: 0 };
  COLOR_KEYS.forEach(key => { p[key] = new THREE.Color(); });
  NUM_KEYS.forEach(key => { p[key] = 0; });
  return p;
}

export function copyPalette(dst, src) {
  COLOR_KEYS.forEach(key => dst[key].copy(src[key]));
  NUM_KEYS.forEach(key => { dst[key] = src[key]; });
  dst.sunDir.copy(src.sunDir); dst.moonDir.copy(src.moonDir); dst.lightDir.copy(src.lightDir);
  dst.sunElevation = src.sunElevation;
  return dst;
}

export function lerpPalette(dst, a, b, t) {
  COLOR_KEYS.forEach(key => dst[key].lerpColors(a[key], b[key], t));
  NUM_KEYS.forEach(key => { dst[key] = a[key] + (b[key] - a[key]) * t; });
  dst.sunDir.lerpVectors(a.sunDir, b.sunDir, t).normalize();
  dst.moonDir.lerpVectors(a.moonDir, b.moonDir, t).normalize();
  dst.lightDir.lerpVectors(a.lightDir, b.lightDir, t).normalize();
  dst.sunElevation = a.sunElevation + (b.sunElevation - a.sunElevation) * t;
  return dst;
}

// Direction to a body on the sun's daily path at `hour` (0-24) for a given declination.
export function celestialDirection(hour, declination, out = new THREE.Vector3()) {
  const h = (hour - 12) * 15 * DEG;
  const up = Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(h);
  const west = Math.cos(declination) * Math.sin(h);
  const north = Math.cos(LATITUDE) * Math.sin(declination) - Math.sin(LATITUDE) * Math.cos(declination) * Math.cos(h);
  return out.set(WEST.x * west + NORTH.x * north, up, WEST.z * west + NORTH.z * north).normalize();
}

export function sunElevationAt(hour) {
  return Math.asin(celestialDirection(hour, SUN_DECLINATION).y) / DEG;
}

const _lift = new THREE.Vector3();
// A low light stretches the shadow map over far more street (more shadow draw calls
// and blurrier shadows), so the lamp direction is lifted to at least 32 degrees while
// the drawn sun or moon stays where it is.
const MIN_LIGHT_ELEVATION = 32 * DEG;
function liftedLight(dir, out) {
  const minY = Math.sin(MIN_LIGHT_ELEVATION);
  if (dir.y >= minY) return out.copy(dir);
  const flat = Math.hypot(dir.x, dir.z) || 1;
  const k = Math.cos(MIN_LIGHT_ELEVATION) / flat;
  return out.set(dir.x * k, minY, dir.z * k);
}

// Fills `out` with the clear-weather look for a time of day.
export function clearPalette(hour, out = createPalette()) {
  celestialDirection(hour, SUN_DECLINATION, out.sunDir);
  // The moon rides roughly opposite the sun so clear nights always have one.
  celestialDirection(hour + 12.6, -6 * DEG, out.moonDir);
  const e = Math.asin(out.sunDir.y) / DEG;
  out.sunElevation = e;
  let i = 0;
  while (i < CLEAR_KEYS.length - 2 && CLEAR_KEYS[i + 1].e < e) i++;
  const a = CLEAR_KEYS[i], b = CLEAR_KEYS[i + 1];
  const t = THREE.MathUtils.clamp((e - a.e) / (b.e - a.e), 0, 1);
  COLOR_KEYS.forEach(key => out[key].lerpColors(a[key], b[key], t));
  ['glowAmt', 'sunInt', 'ambInt', 'fillInt', 'env', 'fogDensity', 'stars', 'sunDisc', 'moonDisc', 'cityGlow'].forEach(key => { out[key] = a[key] + (b[key] - a[key]) * t; });
  // Fair-weather cumulus that thickens and thins slowly through the day.
  out.coverage = 0.46 + 0.14 * Math.sin(hour * 0.9 + 1.3) + 0.06 * Math.sin(hour * 2.3);
  out.cloudOpacity = 1;
  out.cirrus = 0.55 + 0.25 * Math.sin(hour * 0.55 + 4);
  out.wind = 1;
  if (out.moonDir.y < 0.05) out.moonDisc = 0;
  // Sunlight until the sun is a few degrees under, then moonlight (both are dim at the swap).
  liftedLight(e > -3.5 ? out.sunDir : out.moonDir, _lift);
  out.lightDir.copy(_lift);
  return out;
}

export function weatherPalette(modeId, hour, out = createPalette()) {
  const look = WEATHER_LOOKS[modeId];
  if (!look) return clearPalette(hour, out);
  clearPalette(hour, out);
  COLOR_KEYS.forEach(key => out[key].copy(look[key]));
  NUM_KEYS.forEach(key => { out[key] = look[key]; });
  return out;
}

// Sky colour at the horizon in a compass direction. The dome shader uses the same
// formula, and fog takes this colour, so far buildings fade into the sky behind them.
export function horizonColor(palette, dirX, dirZ, out = new THREE.Color()) {
  const sx = palette.sunDir.x, sz = palette.sunDir.z;
  const sl = Math.hypot(sx, sz) || 1, dl = Math.hypot(dirX, dirZ) || 1;
  const side = ((dirX * sx + dirZ * sz) / (sl * dl)) * 0.5 + 0.5;
  return out.lerpColors(palette.horizon, palette.glow, palette.glowAmt * side * side * side);
}

// Tileable 256 px noise: R = soft cloud shapes, G = finer breakup.
function makeNoiseTexture() {
  const size = 256;
  let seed = 20261215;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const lattices = {};
  const lattice = period => {
    if (!lattices[period]) { const l = new Float32Array(period * period); for (let i = 0; i < l.length; i++) l[i] = rand(); lattices[period] = l; }
    return lattices[period];
  };
  const smooth = t => t * t * (3 - 2 * t);
  const value = (x, y, period) => {
    const l = lattice(period);
    const fx = x * period / size, fy = y * period / size;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = smooth(fx - x0), ty = smooth(fy - y0);
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = l[y0 * period + x0], b = l[y0 * period + x1], cc = l[y1 * period + x0], d = l[y1 * period + x1];
    return a + (b - a) * tx + (cc - a) * ty + (a - b - cc + d) * tx * ty;
  };
  const fbm = (x, y, periods) => {
    let sum = 0, amp = 1, total = 0;
    for (const p of periods) { sum += value(x, y, p) * amp; total += amp; amp *= 0.5; }
    return sum / total;
  };
  const r = new Float32Array(size * size), g = new Float32Array(size * size);
  let rMin = 1, rMax = 0, gMin = 1, gMax = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    r[i] = fbm(x, y, [4, 8, 16, 32, 64]);
    g[i] = fbm(x, y, [16, 32, 64, 128]);
    rMin = Math.min(rMin, r[i]); rMax = Math.max(rMax, r[i]);
    gMin = Math.min(gMin, g[i]); gMax = Math.max(gMax, g[i]);
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = Math.round((r[i] - rMin) / (rMax - rMin) * 255);
    data[i * 4 + 1] = Math.round((g[i] - gMin) / (gMax - gMin) * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 disc;
uniform vec3 cloudLit; uniform vec3 cloudDark;
uniform vec3 sunDir; uniform vec3 moonDir;
uniform float glowAmt; uniform float sunDisc; uniform float moonDisc; uniform float stars;
uniform float coverage; uniform float cloudOpacity; uniform float cirrus; uniform float flash; uniform float time;
uniform vec2 drift; uniform vec2 driftHigh;
uniform sampler2D noise;
varying vec3 vDir;

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec2 sxz = normalize(sunDir.xz + vec2(1e-4));
  float side = dot(normalize(d.xz + vec2(1e-5)), sxz) * 0.5 + 0.5;
  // Same formula as horizonColor() in JS: this is the colour fog fades to.
  vec3 hz = mix(horizon, glow, glowAmt * side * side * side);
  float haze = pow(1.0 - up, 3.6);
  vec3 col = mix(zenith, hz, haze);

  // Light scattered around the sun: wide warm wash plus a tight aureole.
  float sd = max(dot(d, sunDir), 0.0);
  float sunUp = smoothstep(-0.14, 0.02, sunDir.y);
  col += glow * glowAmt * sunUp * (pow(sd, 5.0) * 0.16 + pow(sd, 40.0) * 0.35);

  if (stars > 0.01 && d.y > 0.0) {
    vec3 p = d * 85.0;
    vec3 cell = floor(p);
    float h = hash3(cell);
    float h2 = fract(h * 91.7);
    float dist = length(fract(p) - 0.5 - (vec3(h2, fract(h * 37.3), fract(h * 53.1)) - 0.5) * 0.5);
    float s = step(0.93, h) * smoothstep(0.2, 0.02, dist);
    s *= 0.65 + 0.35 * sin(time * (1.5 + h2 * 3.0) + h * 80.0);
    vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.74, 0.86, 1.0), h2);
    col += tint * s * stars * (0.15 + 1.6 * h2 * h2) * smoothstep(0.02, 0.3, d.y);
  }

  if (moonDisc > 0.01) {
    float md = dot(d, moonDir);
    col += vec3(0.5, 0.62, 0.9) * moonDisc * (pow(max(md, 0.0), 900.0) * 0.12 + pow(max(md, 0.0), 60.0) * 0.02);
    if (md > 0.9993) {
      vec3 mu = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
      vec3 mv = cross(moonDir, mu);
      vec2 q = vec2(dot(d, mu), dot(d, mv)) / 0.03;
      float r2 = dot(q, q);
      if (r2 < 1.0) {
        vec3 n = vec3(q, sqrt(1.0 - r2));
        float lit = smoothstep(-0.08, 0.22, dot(n, normalize(vec3(-0.55, 0.3, 0.62))));
        float seas = smoothstep(0.42, 0.62, texture2D(noise, q * 0.16 + 0.37).r);
        vec3 face = vec3(1.9, 1.85, 1.7) * mix(0.62, 1.0, seas) * (0.55 + 0.45 * n.z);
        float edge = smoothstep(1.0, 0.86, r2);
        col = mix(col, mix(col + vec3(0.012, 0.016, 0.03), face, lit), edge * moonDisc);
      }
    }
  }

  if (sunDisc > 0.01) {
    float core = smoothstep(0.99972, 0.99986, dot(d, sunDir));
    col += disc * core * sunDisc * 22.0 * smoothstep(-0.03, 0.03, d.y);
  }

  if (cloudOpacity > 0.01 && d.y > -0.01) {
    vec2 uv = d.xz / (up + 0.12);
    float far = smoothstep(0.0, 0.16, d.y);

    // High, thin wisps: fine streaks, gathered into patches so they never read as one long band.
    if (cirrus > 0.01) {
      vec2 hu = vec2(uv.x * 0.83 + uv.y * 0.56, uv.y * 0.83 - uv.x * 0.56) * vec2(0.05, 0.21) + driftHigh;
      float hn = texture2D(noise, hu).g * 0.6 + texture2D(noise, hu * vec2(2.3, 3.1)).r * 0.4;
      float patches = smoothstep(0.38, 0.7, texture2D(noise, uv * 0.021 + driftHigh * 0.5 + 0.37).r);
      float ha = smoothstep(0.5, 0.82, hn) * patches * cirrus * far;
      col = mix(col, mix(cloudDark, cloudLit, 0.8) + glow * glowAmt * pow(sd, 6.0) * 0.3, ha * 0.42);
    }

    // Low cumulus deck.
    vec2 cu = uv * 0.075 + drift;
    float n = texture2D(noise, cu).r * 0.7 + texture2D(noise, cu * 3.7 + drift * 1.7).g * 0.3;
    float thr = mix(0.8, 0.14, coverage);
    float dens = smoothstep(thr, thr + 0.24, n);
    if (dens > 0.001) {
      // One extra tap towards the sun: thick cloud in the way means this spot is shaded.
      vec2 toward = cu + sxz * 0.02;
      float n2 = texture2D(noise, toward).r * 0.7 + texture2D(noise, toward * 3.7 + drift * 1.7).g * 0.3;
      float light = 1.0 - smoothstep(thr - 0.05, thr + 0.4, n2) * 0.85;
      light *= 1.0 - 0.4 * smoothstep(0.35, 1.0, dens);
      vec3 cc = mix(cloudDark, cloudLit, light);
      // Under a full overcast the tap trick goes flat, so paint the lumps from the noise itself.
      float overcast = smoothstep(0.75, 1.0, coverage);
      cc = mix(cc, mix(cloudDark, cloudLit, smoothstep(0.2, 0.85, n)), overcast);
      // Thin edges in front of the sun glow.
      cc += glow * glowAmt * sunUp * pow(sd, 10.0) * (1.0 - dens) * 1.4;
      cc += vec3(0.75, 0.85, 1.0) * flash * (0.25 + 0.75 * n);
      cc = mix(hz, cc, smoothstep(0.0, 0.34, d.y) * 0.85 + 0.15 * far);
      col = mix(col, cc, dens * cloudOpacity * far);
    }
  }
  col += vec3(0.55, 0.65, 0.85) * flash * 0.12;
  // Break up 8-bit banding in the smooth gradient.
  col *= 1.0 + (hash3(vec3(gl_FragCoord.xy, time)) - 0.5) * 0.025;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class SkyDome {
  constructor() {
    this.noise = makeNoiseTexture();
    this.uniforms = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, glow: { value: new THREE.Color() },
      disc: { value: new THREE.Color() }, cloudLit: { value: new THREE.Color() }, cloudDark: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) },
      glowAmt: { value: 0 }, sunDisc: { value: 0 }, moonDisc: { value: 0 }, stars: { value: 0 },
      coverage: { value: 0.4 }, cloudOpacity: { value: 1 }, cirrus: { value: 0.5 }, flash: { value: 0 }, time: { value: 0 },
      drift: { value: new THREE.Vector2() }, driftHigh: { value: new THREE.Vector2() },
      noise: { value: this.noise }
    };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT
    }));
    this.mesh.name = 'sky-dome';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    this.wind = 1;
  }

  apply(palette, flash = 0) {
    const u = this.uniforms;
    ['zenith', 'horizon', 'glow', 'disc', 'cloudLit', 'cloudDark'].forEach(key => u[key].value.copy(palette[key]));
    u.sunDir.value.copy(palette.sunDir);
    u.moonDir.value.copy(palette.moonDir);
    ['glowAmt', 'sunDisc', 'moonDisc', 'stars', 'coverage', 'cloudOpacity', 'cirrus'].forEach(key => { u[key].value = palette[key]; });
    u.flash.value = flash;
    this.wind = palette.wind;
  }

  update(dt, position) {
    this.mesh.position.copy(position);
    const u = this.uniforms;
    u.time.value = (u.time.value + dt) % 600;
    // Offsets wrap at 1 because the noise tiles; keeps precision on phones.
    const step = dt * this.wind;
    u.drift.value.x = (u.drift.value.x + step * 0.0016) % 1;
    u.drift.value.y = (u.drift.value.y + step * 0.0006) % 1;
    u.driftHigh.value.x = (u.driftHigh.value.x + step * 0.0005) % 1;
    u.driftHigh.value.y = (u.driftHigh.value.y + step * 0.0002) % 1;
  }
}
