// NightLights.js - cheap after-dark street lighting: pools of light under the avenue's
// street lamps, a halo at each lamp head, and the rider's headlight beam on the road.
// Everything is an additive decal or billboard (four draw calls in total), not a real
// light, so no material pays a per-pixel cost for it.
import * as THREE from 'three';

const LAMP_COLOUR = new THREE.Color(0xffe4b8).multiplyScalar(1.05); // warm-white LED street lighting, above 1 so it reads on dark tarmac
const POOL_RADIUS = 11;
const POOL_HEIGHT = 0.27;     // just above the pavement top, so one layer covers road and kerb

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
  constructor(scene, factory, lampHeads = []) {
    this.factory = factory;
    this.level = -1;
    this.group = new THREE.Group();
    this.group.name = 'night-lights';

    const count = Math.max(1, lampHeads.length);
    const m = new THREE.Matrix4();
    const quad = new THREE.PlaneGeometry(POOL_RADIUS * 2, POOL_RADIUS * 2).rotateX(-Math.PI / 2);
    this.pools = new THREE.InstancedMesh(quad, glowMaterial(radialTexture([[0, 255], [0.3, 170], [0.65, 50], [1, 0]])), count);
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

    this.group.add(this.pools, this.halos, this.beam, this.trafficBeams);
    this.group.visible = false;
    scene.add(this.group);
  }

  // `night` is the sky palette's cityGlow: 0 by day, 1 after dark, a little in a storm.
  // `rider` is the scooter controller (position + heading); the beam only shows while riding.
  update(night, rider, riding = true, traffic = null) {
    const on = THREE.MathUtils.clamp(night, 0, 1);
    this.group.visible = on > 0.02;
    if (this.level !== on) {
      this.level = on;
      this.pools.material.opacity = on;
      this.halos.material.opacity = on;
      this.beam.material.opacity = Math.min(1, on * 1.5);
      this.trafficBeams.material.opacity = 0.7 * Math.min(1, on * 1.5);
      // Lit windows and lamp lenses: faint by day, bright at night.
      const warm = this.factory?.materials?.windowWarm;
      if (warm) warm.emissiveIntensity = 0.3 + 0.9 * on;
    }
    if (!this.group.visible) return;
    this.placeTrafficBeams(traffic, rider);
    this.beam.visible = !!(riding && rider);
    if (this.beam.visible) {
      this.beam.position.set(rider.position.x, BEAM_HEIGHT, rider.position.z);
      this.beam.rotation.y = rider.heading || 0;
    }
  }

  // Lay a beam in front of each moving vehicle near the rider (nearest first, capped).
  placeTrafficBeams(traffic, rider) {
    let n = 0;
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
        }
      }
    }
    if (n || this.trafficBeams.count) {
      this.trafficBeams.count = n;
      this.trafficBeams.instanceMatrix.needsUpdate = true;
    }
  }
}
