// NightLights.js - cheap after-dark street lighting: pools of light under the avenue's
// street lamps, a halo at each lamp head, and the rider's headlight beam on the road.
// Everything is an additive decal or billboard (eight draw calls in total), not a real
// light, so no material pays a per-pixel cost for it.
import * as THREE from 'three';

const LAMP_COLOUR = new THREE.Color(0xffe4b8).multiplyScalar(1.05); // warm-white LED street lighting, above 1 so it reads on dark tarmac
const POOL_RADIUS = 11;
const POOL_HEIGHT = 0.27;     // just above the pavement top, so one layer covers road and kerb

const SPILL_CROSS = [-420, -345, -230, -115, 0, 115, 230, 345, 420];
const SPILL_FRONT = 9.7;       // building line of the avenue's shop fronts (|x|)
const SPILL_REACH = 3.6;       // metres the shop light carries towards the road

const BEAM_HEIGHT = 0.14;       // above junction plates and road paint, below the kerb top
const MAX_TRAFFIC_BEAMS = 24;
const TRAFFIC_BEAM_RANGE = 75;
// Traffic lists that carry headlights: [list name, beam width scale, metres from origin to the nose].
const BEAM_LISTS = [
  ['commuterScooters', 0.7, 0.4], ['grandmas', 0.6, 0.4], ['postalScooters', 0.7, 0.4], ['tricycles', 0.8, 0.6], ['bapuTricycles', 0.8, 0.6],
  ['pinkSupercars', 1.2, 1.8], ['weddingCars', 1.2, 1.8], ['towTrucks', 1.3, 2.4], ['garbageTrucks', 1.3, 2.6], ['tourBuses', 1.4, 4.5], ['cementMixers', 1.3, 3]
];
const _pos = new THREE.Vector3(), _scale = new THREE.Vector3(), _quat = new THREE.Quaternion(), _mat = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function radialTexture(stops) {
  return canvasTexture(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    stops.forEach(([at, v]) => g.addColorStop(at, `rgba(${v},${v},${v},1)`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

// Beam seen from above: bright and narrow at the lamp, wide and faint 18 m out.
function beamTexture() {
  return canvasTexture(128, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const along = 1 - y / (s - 1);                 // 0 at the scooter, 1 at the far end
      const across = Math.abs(x / (s - 1) - 0.5) * 2;
      const width = 0.16 + 0.84 * along;
      const side = Math.max(0, 1 - (across / width) ** 2);
      const reach = Math.min(1, along / 0.06) * (1 - along) ** 1.6;
      const v = Math.round(255 * side * side * reach);
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

// Light falling out of the shop fronts onto the arcade pavement: brightest at the
// building line, gone by the kerb, and uneven from shop to shop along the street.
function spillTexture() {
  const tex = canvasTexture(128, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    let seed = 31;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const shops = Array.from({ length: 8 }, () => 0.35 + 0.65 * rand());
    for (let y = 0; y < s; y++) {
      const t = y / s * shops.length, i = Math.floor(t), f = t - i;
      const k = f * f * (3 - 2 * f);
      const level = shops[i] * (1 - k) + shops[(i + 1) % shops.length] * k;
      for (let x = 0; x < s; x++) {
        const across = x / (s - 1);            // 0 at the building line, 1 towards the road
        const v = Math.round(255 * level * (1 - across) ** 1.8);
        const o = (y * s + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

// Additive glow must fade to nothing in fog, not towards the fog colour.
// With `billboard`, each instance is a camera-facing quad at the instance position
// (point sprites would do, but phones cap their size).
export function glowMaterial(map, { billboard = false, color = LAMP_COLOUR } = {}) {
  const material = new THREE.MeshBasicMaterial({
    map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      '#ifdef USE_FOG\n  gl_FragColor.rgb *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );\n#endif'
    );
    if (billboard) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );\n  mvPosition.xy += position.xy;\n  gl_Position = projectionMatrix * mvPosition;'
      );
    }
  };
  material.customProgramCacheKey = () => (billboard ? 'glow-billboard' : 'glow-flat');
  return material;
}

export class NightLights {
  // lampHeads: world positions of the street-lamp lenses (factory.lampHeads).
  // spillStrips: shop-front walls as [{ x, z, nx, nz, len }] (midpoint, outward normal) for a
  // district without the original avenue; shopSpill false leaves the avenue's own strips out.
  // placeLights: spots from game/PlaceLights.js ([] where those places do not exist).
  constructor(scene, factory, lampHeads = [], { shopSpill = true, spillStrips = [], placeLights = [] } = {}) {
    this.factory = factory;
    this.level = -1;
    this.group = new THREE.Group();
    this.group.name = 'night-lights';

    const count = Math.max(1, lampHeads.length);
    const m = new THREE.Matrix4();
    const quad = new THREE.PlaneGeometry(POOL_RADIUS * 2, POOL_RADIUS * 2).rotateX(-Math.PI / 2);
    this.pools = new THREE.InstancedMesh(quad, glowMaterial(radialTexture([[0, 255], [0.22, 120], [0.5, 30], [1, 0]])), count);
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), glowMaterial(radialTexture([[0, 255], [0.12, 150], [0.45, 26], [1, 0]]), { billboard: true }), count);
    lampHeads.forEach((p, i) => {
      this.pools.setMatrixAt(i, m.makeTranslation(p.x, POOL_HEIGHT, p.z));
      this.halos.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.12, p.z));
    });
    for (const mesh of [this.pools, this.halos]) {
      mesh.count = lampHeads.length;
      mesh.frustumCulled = false;
    }
    this.pools.renderOrder = 2;
    this.halos.renderOrder = 3;

    const beam = new THREE.PlaneGeometry(7, 18).rotateX(-Math.PI / 2).translate(0, 0, 9.6);
    this.beam = new THREE.Mesh(beam, glowMaterial(beamTexture(), { color: 0xfff6e0 }));
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 2;

    // Beams for nearby traffic share the rider's beam shape; one instanced draw call.
    this.trafficBeams = new THREE.InstancedMesh(beam, glowMaterial(beamTexture(), { color: 0xfff6e0 }), MAX_TRAFFIC_BEAMS);
    this.trafficBeams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficBeams.count = 0;
    this.trafficBeams.frustumCulled = false;
    this.trafficBeams.renderOrder = 2;

    // Red glow on the road behind each of those vehicles and the rider; one more instanced draw call.
    const tail = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.tailGlows = new THREE.InstancedMesh(tail, glowMaterial(radialTexture([[0, 255], [0.35, 120], [1, 0]]), { color: 0xff2414 }), MAX_TRAFFIC_BEAMS + 1);
    this.tailGlows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tailGlows.count = 0;
    this.tailGlows.frustumCulled = false;
    this.tailGlows.renderOrder = 2;

    // Shop-front light on the avenue's arcade pavements: one strip per block and side.
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    const blocks = [];
    if (shopSpill) for (let i = 0; i < SPILL_CROSS.length - 1; i++) blocks.push([SPILL_CROSS[i] + 9, SPILL_CROSS[i + 1] - 9]);
    this.spill = new THREE.InstancedMesh(strip, glowMaterial(spillTexture(), { color: new THREE.Color(0xffc27a).multiplyScalar(1.6) }), Math.max(1, blocks.length * 2 + spillStrips.length));
    this.spill.count = blocks.length * 2 + spillStrips.length;
    const q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    blocks.forEach(([z0, z1], i) => {
      for (const side of [-1, 1]) {
        // Local +x runs from the building line towards the road.
        q.setFromAxisAngle(up, side > 0 ? Math.PI : 0);
        p.set(side * SPILL_FRONT, POOL_HEIGHT - 0.01, (z0 + z1) / 2);
        sc.set(SPILL_REACH, 1, z1 - z0);
        this.spill.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m.compose(p, q, sc));
      }
    });
    spillStrips.forEach((w, i) => {
      // Local +x from the wall towards the street, local z along the wall.
      q.setFromAxisAngle(up, Math.atan2(-w.nz, w.nx));
      p.set(w.x, POOL_HEIGHT - 0.01, w.z);
      sc.set(SPILL_REACH, 1, w.len);
      this.spill.setMatrixAt(blocks.length * 2 + i, m.compose(p, q, sc));
    });
    this.spill.frustumCulled = false;
    this.spill.renderOrder = 2;

    // Light around the city's places (game/PlaceLights.js): one tinted pool each.
    this.placePools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      glowMaterial(radialTexture([[0, 255], [0.3, 150], [0.65, 40], [1, 0]]), { color: 0xffffff }), Math.max(1, placeLights.length));
    const tint = new THREE.Color(), unit = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3();
    placeLights.forEach((s, i) => {
      at.set(s.x, POOL_HEIGHT + 0.01, s.z);
      size.set(s.radius, 1, s.radius);
      this.placePools.setMatrixAt(i, m.compose(at, unit, size));
      this.placePools.setColorAt(i, tint.setHex(s.color).multiplyScalar(s.level ?? 1));
    });
    this.placePools.count = placeLights.length;
    this.placePools.frustumCulled = false;
    this.placePools.renderOrder = 2;

    // Red paper lanterns over the avenue and on the temple gate glow after dark.
    const lanterns = factory?.lanternHeads || [];
    this.lanternHalos = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 3.6),
      glowMaterial(radialTexture([[0, 255], [0.14, 170], [0.45, 45], [1, 0]]), { billboard: true, color: new THREE.Color(0xff4a22).multiplyScalar(1.7) }), Math.max(1, lanterns.length));
    lanterns.forEach((p, i) => this.lanternHalos.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    this.lanternHalos.count = lanterns.length;
    this.lanternHalos.frustumCulled = false;
    this.lanternHalos.renderOrder = 3;

    this.group.add(this.pools, this.halos, this.beam, this.trafficBeams, this.tailGlows, this.spill, this.lanternHalos, this.placePools);
    this.group.visible = false;
    scene.add(this.group);
  }

  // `night` is the sky palette's cityGlow: 0 by day, 1 after dark, a little in a storm.
  // `rider` is the scooter controller (position + heading); the beam only shows while riding.
  // `ambient`: more headlight carriers as [{ v: { x, z, heading }, width, nose }] (real-district traffic).
  // `wet` (0-1) is how wet the road is: wet tarmac already shines, so the pools ease off.
  update(night, rider, riding = true, traffic = null, ambient = null, wet = 0) {
    const on = THREE.MathUtils.clamp(night, 0, 1);
    this.group.visible = on > 0.02;
    // A tight pool under each lamp. Broad or strong pools add up across the avenue and
    // turn the whole road beige, worst of all in the rain.
    this.pools.material.opacity = on * (0.6 - 0.25 * THREE.MathUtils.clamp(wet, 0, 1));
    if (this.level !== on) {
      this.level = on;
      this.halos.material.opacity = on;
      this.placePools.material.opacity = 0.8 * on;
      this.lanternHalos.material.opacity = on;
      this.spill.material.opacity = 1.0 * on;
      this.beam.material.opacity = Math.min(1, on * 1.5);
      this.trafficBeams.material.opacity = 0.7 * Math.min(1, on * 1.5);
      this.tailGlows.material.opacity = 0.6 * Math.min(1, on * 1.5);
      // Lit windows and lamp lenses: faint by day, bright at night.
      const warm = this.factory?.materials?.windowWarm;
      if (warm) warm.emissiveIntensity = 0.3 + 0.9 * on;
    }
    if (!this.group.visible) return;
    this.placeTrafficBeams(traffic, riding ? rider : null, rider, ambient);
    this.beam.visible = !!(riding && rider);
    if (this.beam.visible) {
      this.beam.position.set(rider.position.x, BEAM_HEIGHT, rider.position.z);
      this.beam.rotation.y = rider.heading || 0;
    }
  }

  // Lay a beam in front of each moving vehicle near the rider (nearest first, capped).
  // `ridden` is the rider when on the scooter (it gets a tail glow too), `rider` the range centre.
  placeTrafficBeams(traffic, ridden, rider = ridden, ambient = null) {
    let n = 0, t = 0;
    const tailAt = (x, z, yaw, width, back) => {
      _pos.set(x - Math.sin(yaw) * back, BEAM_HEIGHT + 0.02, z - Math.cos(yaw) * back);
      _quat.setFromAxisAngle(_up, yaw);
      _scale.set(1.6 + width * 1.4, 1, 3.2);
      this.tailGlows.setMatrixAt(t++, _mat.compose(_pos, _quat, _scale));
    };
    if (ridden) tailAt(ridden.position.x, ridden.position.z, ridden.heading || 0, 0.6, 1.5);
    if (traffic && rider) {
      const px = rider.position.x, pz = rider.position.z;
      for (const [name, width, nose] of BEAM_LISTS) {
        for (const v of traffic[name] || []) {
          const mesh = v.mesh;
          if (n >= MAX_TRAFFIC_BEAMS || !mesh || !mesh.visible || v.knockedOver || v.crashed) continue;
          const dx = mesh.position.x - px, dz = mesh.position.z - pz;
          if (dx * dx + dz * dz > TRAFFIC_BEAM_RANGE * TRAFFIC_BEAM_RANGE) continue;
          const yaw = mesh.rotation.y;
          _pos.set(mesh.position.x + Math.sin(yaw) * nose, BEAM_HEIGHT + 0.01, mesh.position.z + Math.cos(yaw) * nose);
          _quat.setFromAxisAngle(_up, yaw);
          _scale.set(width, 1, 0.8);
          this.trafficBeams.setMatrixAt(n++, _mat.compose(_pos, _quat, _scale));
          tailAt(mesh.position.x, mesh.position.z, yaw, width, nose + 1.2);
        }
      }
    }
    if (ambient && rider) {
      const px = rider.position.x, pz = rider.position.z;
      for (const { v, width, nose } of ambient) {
        if (n >= MAX_TRAFFIC_BEAMS) break;
        const dx = v.x - px, dz = v.z - pz;
        if (dx * dx + dz * dz > TRAFFIC_BEAM_RANGE * TRAFFIC_BEAM_RANGE) continue;
        const yaw = v.heading;
        _pos.set(v.x + Math.sin(yaw) * nose, BEAM_HEIGHT + 0.01, v.z + Math.cos(yaw) * nose);
        _quat.setFromAxisAngle(_up, yaw);
        _scale.set(width, 1, 0.8);
        this.trafficBeams.setMatrixAt(n++, _mat.compose(_pos, _quat, _scale));
        tailAt(v.x, v.z, yaw, width, nose + 1.2);
      }
    }
    if (t || this.tailGlows.count) {
      this.tailGlows.count = t;
      this.tailGlows.instanceMatrix.needsUpdate = true;
    }
    if (n || this.trafficBeams.count) {
      this.trafficBeams.count = n;
      this.trafficBeams.instanceMatrix.needsUpdate = true;
    }
  }
}
