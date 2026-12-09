import * as THREE from 'three';

// Fog makes anything past ~2/density metres the same colour as the fog itself
// (FogExp2 factor exp(-(d*density)^2) drops below 2%), so drawing it is wasted work.
// The culler hides whole top-level objects beyond that distance from the camera.
//
// It switches render layer 0 instead of touching `visible`, because game code
// reads and writes `visible` as gameplay state (collected tokens, active events).
// Layer 0 is what both the main camera and the shadow camera render.
const FOG_CUTOFF = 2.0;     // sqrt(-ln 0.018): fog covers >98% of the colour here
const MIN_RANGE = 90;       // never cull closer than this, even in the thickest storm
const REMEASURE_PER_FRAME = 40;
const _box = new THREE.Box3();
const _sphere = new THREE.Sphere();

export function cullRange(fog, far) {
  const density = fog?.density;
  if (!density) return far;
  return Math.min(far, Math.max(MIN_RANGE, FOG_CUTOFF / density));
}

// Radius of a sphere around obj.position that holds the whole object.
function measureRadius(obj) {
  obj.updateWorldMatrix(true, true);
  _box.setFromObject(obj);
  if (_box.isEmpty()) return 0;
  _box.getBoundingSphere(_sphere);
  return _sphere.radius + _sphere.center.distanceTo(obj.position);
}

function setLayer(obj, on) {
  obj.traverse(o => { if (on) o.layers.enable(0); else o.layers.disable(0); });
}

export class DistanceCuller {
  constructor(scene, camera, { exclude = [] } = {}) {
    this.scene = scene;
    this.camera = camera;
    this.exclude = new Set(exclude);
    this.entries = [];
    this.tracked = new Set();
    this.cursor = 0;
    this.culledCount = 0;
    this.enabled = true;
  }

  // Track every top-level object that holds meshes; skips lights, the sky
  // dome and anything the caller marks as always-on (the player, particles).
  collect() {
    // Forget objects that left the scene, restoring their layer in case they come back.
    this.entries = this.entries.filter(e => {
      if (e.obj.parent === this.scene) return true;
      if (e.culled) setLayer(e.obj, true);
      this.tracked.delete(e.obj);
      return false;
    });
    for (const obj of this.scene.children) {
      if (this.tracked.has(obj) || this.exclude.has(obj) || obj.isLight) continue;
      let hasMesh = false, alwaysOn = false;
      obj.traverse(o => {
        if (o.isMesh || o.isPoints || o.isLine || o.isSprite) hasMesh = true;
        if (o.frustumCulled === false || o.isLight) alwaysOn = true;
      });
      if (!hasMesh || alwaysOn) continue;
      this.tracked.add(obj);
      this.entries.push({ obj, radius: measureRadius(obj), culled: false });
    }
  }

  update() {
    const n = this.entries.length;
    if (!n) return;
    // Objects can grow (animated parts swinging out), so keep re-measuring a few
    // per frame. Radii only grow, which keeps the test conservative.
    for (let i = 0; i < Math.min(REMEASURE_PER_FRAME, n); i++) {
      this.cursor = (this.cursor + 1) % n;
      const e = this.entries[this.cursor];
      if (e.obj.parent !== this.scene) continue;
      e.radius = Math.max(e.radius, measureRadius(e.obj));
    }
    const range = this.enabled ? cullRange(this.scene.fog, this.camera.far) : Infinity;
    const cam = this.camera.position;
    let culled = 0;
    for (const e of this.entries) {
      const p = e.obj.position;
      const reach = range + e.radius;
      const dx = p.x - cam.x, dz = p.z - cam.z;
      const hide = dx * dx + dz * dz > reach * reach;
      if (hide !== e.culled) { e.culled = hide; setLayer(e.obj, !hide); }
      if (hide) culled++;
    }
    this.culledCount = culled;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this.update();
  }
}
