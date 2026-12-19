// Photo mode: the game stands still while the camera circles the rider.
// Pure maths; main.js feeds it input and places the camera from pose().
export const PHOTO_LIMITS = { minDist: 2.2, maxDist: 16, minPitch: 0.03, maxPitch: 1.25, minHeight: 0.35, minFov: 22, maxFov: 85 };
export const PHOTO_FOV = 50;

// What a photographer would call the lens at this field of view.
export function lensName(fov) {
  return fov <= 32 ? '望遠' : fov >= 68 ? '廣角' : '標準';
}
const TURN_RATE = 1.5, TILT_RATE = 0.9, ZOOM_RATE = 5;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// "formosa-20261218-153012.png": sorts by time in any folder.
export function photoFileName(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `formosa-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}.png`;
}

export class PhotoMode {
  constructor() {
    this.active = false;
    this.yaw = 0;
    this.pitch = 0.28;
    this.dist = 6;
    this.fov = PHOTO_FOV;
  }

  // Starts three-quarters in front of the rider, the flattering side.
  start(heading = 0) {
    this.active = true;
    this.yaw = heading + 0.6;
    this.pitch = 0.22;
    this.dist = 5.5;
    this.fov = PHOTO_FOV;
  }

  stop() { this.active = false; }

  // turn/tilt/zoom are -1..1 from held keys; drag adds radians and metres directly.
  update(dt, { turn = 0, tilt = 0, zoom = 0, lens = 0 } = {}) {
    if (!this.active) return;
    const step = clamp(dt, 0, 0.1);
    if (lens) this.lens(lens * 30 * step);
    this.orbit(turn * TURN_RATE * step, tilt * TILT_RATE * step, zoom * ZOOM_RATE * step);
  }

  orbit(dYaw = 0, dPitch = 0, dDist = 0) {
    if (!this.active) return;
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, PHOTO_LIMITS.minPitch, PHOTO_LIMITS.maxPitch);
    this.dist = clamp(this.dist + dDist, PHOTO_LIMITS.minDist, PHOTO_LIMITS.maxDist);
  }

  // Narrower is a longer lens (flatter, closer); wider takes in more street.
  lens(dFov) {
    if (!this.active) return this.fov;
    this.fov = clamp(this.fov + dFov, PHOTO_LIMITS.minFov, PHOTO_LIMITS.maxFov);
    return this.fov;
  }

  // Camera position and look target for a subject standing at {x, y, z} (feet).
  pose(subject) {
    const sy = (subject.y || 0) + 1.0;
    const flat = Math.cos(this.pitch) * this.dist;
    const y = Math.max((subject.y || 0) + PHOTO_LIMITS.minHeight, sy + Math.sin(this.pitch) * this.dist);
    return {
      position: [subject.x + Math.sin(this.yaw) * flat, y, subject.z + Math.cos(this.yaw) * flat],
      target: [subject.x, sy, subject.z]
    };
  }
}

// The see-through, unlit parts of the guidance beacons (rings, light columns,
// progress discs). Solid parts such as the waiting customer stay in the picture.
export function photoMarkerTargets(groups = []) {
  const out = [];
  for (const group of groups) {
    group?.traverse?.((obj) => {
      const m = obj.material;
      if (obj.isMesh && m && !Array.isArray(m) && m.isMeshBasicMaterial && m.transparent) out.push(obj);
    });
  }
  return out;
}
