import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// The level crossing and its express train, the expressway toll gantry and the free-air station.
// Each is built from plain paints and baked into a few vertex-coloured meshes; only the parts the
// traffic system animates (barrier arms, flashing lamps, lit lenses) stay separate.

const cyl = (parent, r, h, mat, x, y, z, seg = 10) => part(parent, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);
const glow = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
function textFace(factory, key, ...args) {
  const slot = `_rail_${key}`;
  return factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({ map: factory.createTextTexture(...args), roughness: 0.55 }));
}
function plate(parent, material, w, h, x, y, z, ry = 0) {
  const m = part(parent, new THREE.PlaneGeometry(w, h), material, x, y, z);
  m.rotation.y = ry;
  m.castShadow = false;
  return m;
}

// ---------------------------------------------------------------------------
// Express train: runs along +x, nose at +x. About 26 m over both ends, 2.9 m wide.
// A two-car electric unit: white body over a dark skirt, a window band broken by doors,
// an orange waist stripe, roof equipment and a raised pantograph.
export function createExpressTrain() {
  const train = new THREE.Group();
  train.name = 'expressTrain';
  const white = paint(0xf2f1ec, 0.35, 0.15), skirt = paint(0x3a3f45, 0.6, 0.2), roof = paint(0xb9bdbf, 0.55, 0.2);
  const glass = paint(0x16202a, 0.15, 0.5), stripe = paint(0xe8641b, 0.4, 0.1), door = paint(0xd9d7cf, 0.4, 0.15);
  const steel = paint(0x55595e, 0.5, 0.6), dark = paint(0x1b1d20, 0.7, 0.2);
  const W = 2.9, floor = 1.05, bodyH = 2.35, top = floor + bodyH;
  const car = (x0, x1, lead) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    box(train, len, bodyH, W, white, cx, floor + bodyH / 2, 0);
    box(train, len - 0.3, 0.55, W - 0.12, skirt, cx, floor - 0.2, 0);
    box(train, len - 0.2, 0.3, W - 0.5, roof, cx, top + 0.13, 0);
    box(train, len, 0.16, W + 0.02, stripe, cx, floor + 0.62, 0);
    // Doors near each end, windows between them.
    const doors = [x0 + 1.5, x1 - (lead ? 3.4 : 1.5)];
    for (const side of [-1, 1]) {
      const z = side * (W / 2 + 0.012);
      for (const dx of doors) {
        box(train, 1.1, 1.95, 0.03, door, dx, floor + 1.05, z);
        box(train, 0.7, 0.8, 0.035, glass, dx, floor + 1.5, z);
        box(train, 0.03, 1.95, 0.04, steel, dx, floor + 1.05, z);
      }
      const from = doors[0] + 1.1, to = doors[1] - 1.1, n = Math.max(1, Math.floor((to - from) / 1.75));
      box(train, to - from, 0.95, 0.03, dark, (from + to) / 2, floor + 1.48, z);
      for (let i = 0; i < n; i++) box(train, (to - from) / n - 0.22, 0.78, 0.04, glass, from + ((to - from) * (i + 0.5)) / n, floor + 1.48, z);
    }
    // Roof: air-conditioning housings.
    for (const ax of [cx - len * 0.22, cx + len * 0.22]) {
      box(train, 2.6, 0.34, 1.7, roof, ax, top + 0.42, 0);
      box(train, 1.8, 0.05, 1.3, steel, ax, top + 0.6, 0);
    }
    // Bogies: frame, four wheels with flanges, a damper each side.
    for (const bx of [x0 + 2.2, x1 - 2.6]) {
      box(train, 2.5, 0.3, 2.1, steel, bx, 0.52, 0);
      for (const wx of [-0.85, 0.85]) {
        for (const wz of [-0.74, 0.74]) {
          const w = cyl(train, 0.43, 0.14, dark, bx + wx, 0.43, wz, 14);
          w.rotation.x = Math.PI / 2;
          const hub = cyl(train, 0.16, 0.18, steel, bx + wx, 0.43, wz, 8);
          hub.rotation.x = Math.PI / 2;
        }
      }
      for (const wz of [-1.08, 1.08]) box(train, 1.3, 0.14, 0.1, dark, bx, 0.62, wz);
    }
    // Underfloor equipment boxes between the bogies.
    box(train, len * 0.32, 0.5, W - 0.5, dark, cx, 0.58, 0);
  };
  car(-12.9, -0.25, false);
  car(0.25, 9.6, true);
  box(train, 0.5, bodyH - 0.3, W - 0.5, dark, 0, floor + bodyH / 2 - 0.05, 0); // gangway bellows

  // Cab: the body narrows and drops towards the nose in four steps, with a raked windscreen.
  const steps = [[9.6, 10.6, 1, 1], [10.6, 11.5, 0.94, 0.9], [11.5, 12.3, 0.84, 0.74], [12.3, 12.9, 0.68, 0.52]];
  for (const [a, b, wk, hk] of steps) {
    box(train, b - a + 0.02, bodyH * hk, W * wk, white, (a + b) / 2, floor + (bodyH * hk) / 2, 0);
    box(train, b - a + 0.02, 0.16, W * wk + 0.02, stripe, (a + b) / 2, floor + 0.62 * Math.min(1, hk + 0.15), 0);
    box(train, b - a, 0.5, W * wk - 0.12, skirt, (a + b) / 2, floor - 0.2, 0);
  }
  const screen = box(train, 1.9, 0.05, W * 0.78, glass, 11.25, floor + bodyH * 0.84, 0);
  screen.rotation.z = -0.62;
  for (const side of [-1, 1]) box(train, 1.2, 0.6, 0.04, glass, 10.35, floor + 1.55, side * (W / 2 + 0.015)); // cab side windows
  box(train, 0.5, 0.34, 1.2, dark, 12.95, 0.72, 0);                                                          // coupler cover
  box(train, 0.3, 0.22, W * 0.6, skirt, 12.85, 0.45, 0);                                                      // snowplough / pilot
  // Pantograph on the rear car, raised to the wire.
  const px = -6.5, base = top + 0.3;
  box(train, 1.6, 0.1, 1.2, steel, px, base, 0);
  for (const z of [-0.45, 0.45]) { rod(train, [px - 0.6, base, z], [px + 0.5, base + 0.85, z * 0.6], 0.035, steel); rod(train, [px + 0.5, base + 0.85, z * 0.6], [px - 0.2, base + 1.62, z * 0.3], 0.03, steel); }
  box(train, 0.12, 0.05, 1.7, dark, px - 0.2, base + 1.64, 0);
  for (const z of [-0.5, 0.5]) { cyl(train, 0.07, 0.3, paint(0x7a4a2a, 0.6), px - 0.6, base + 0.2, z, 8); }
  bakePlain(train);

  // Lamps stay separate so they glow: twin headlights low on the nose, a marker light above the screen.
  const lamp = glow(0xfff3c4, 3), marker = glow(0xff3b2f, 1.6);
  for (const z of [-0.55, 0.55]) box(train, 0.06, 0.16, 0.34, lamp, 12.92, floor + 0.36, z);
  box(train, 0.06, 0.1, 0.5, lamp, 10.62, floor + bodyH - 0.12, 0);
  for (const z of [-0.95, 0.95]) box(train, 0.05, 0.12, 0.16, marker, -12.92, floor + 0.5, z);
  const beam = new THREE.SpotLight(0xfff3c4, 18.0, 55, Math.PI / 6, 0.5);
  beam.position.set(13.0, floor + 0.4, 0);
  beam.target.position.set(36, 0.5, 0);
  train.add(beam, beam.target);
  return train;
}

// ---------------------------------------------------------------------------
// Level crossing. The road runs along z, the track along x. userData keeps the
// contract the traffic system drives: barrierPivotL/R, redLight L1 L2 R1 R2,
// setBarrierProgress(1 open .. 0 down) and updateFlashers(active, phase).
export function createRailwayCrossing(factory) {
  const crossing = new THREE.Group();
  crossing.name = 'railwayCrossing';
  const rubber = paint(0x2b3135, 0.92), yellow = paint(0xf2c400, 0.6), black = paint(0x17191b, 0.7);
  const rail = paint(0x8c979d, 0.3, 0.85), sleeper = paint(0x6d6a63, 0.9), ballast = paint(0x7d7870, 0.98);
  const steel = paint(0x8a9296, 0.5, 0.5), white = paint(0xf1f1ec, 0.6), red = paint(0xd32f2f, 0.55);
  const bedW = 14, bedL = 4.2, trackLen = bedW + 20;

  // Ballast and sleepers beyond the road, rubber panels across it, rails in a groove.
  for (const side of [-1, 1]) {
    const cx = side * (bedW / 2 + 5);
    box(crossing, 10, 0.06, 3.0, ballast, cx, 0.03, 0).castShadow = false;
    for (let i = 0; i < 15; i++) box(crossing, 0.24, 0.07, 2.4, sleeper, side * (bedW / 2 + 0.4 + i * 0.66), 0.075, 0).castShadow = false;
  }
  box(crossing, bedW, 0.05, bedL, rubber, 0, 0.025, 0).castShadow = false;
  for (let x = -bedW / 2 + 1; x < bedW / 2; x += 2) box(crossing, 0.03, 0.052, bedL, black, x, 0.026, 0).castShadow = false; // panel joints
  for (const z of [-bedL / 2, bedL / 2]) box(crossing, bedW, 0.06, 0.22, yellow, 0, 0.035, z).castShadow = false;
  // Yellow cross-hatching: keep the track clear.
  for (let i = -3; i <= 3; i++) {
    for (const lean of [-1, 1]) {
      const bar = box(crossing, 0.09, 0.056, bedL * 1.2, yellow, i * 2, 0.03, 0);
      bar.rotation.y = lean * 0.5;
      bar.castShadow = false;
    }
  }
  for (const z of [-0.75, 0.75]) {
    box(crossing, trackLen, 0.09, 0.07, rail, 0, 0.085, z);
    box(crossing, trackLen, 0.02, 0.14, rail, 0, 0.035, z);
  }

  const lampMat = () => new THREE.MeshStandardMaterial({ color: 0x5a0d0d, emissive: 0x000000, roughness: 0.4 });
  const lights = [lampMat(), lampMat(), lampMat(), lampMat()];
  const lamps = [];
  const pivots = [new THREE.Group(), new THREE.Group()];
  const signFace = factory?.createTextTexture ? textFace(factory, 'crossing', '停 看 聽', '#f5f5f0', '#c62828', 40, '平交道 小心火車') : white;

  [-6.4, 6.4].forEach((postX, i) => {
    const post = new THREE.Group();
    const facing = i === 0 ? -1 : 1;             // the side of the track this post guards
    post.position.set(postX, 0, facing * (bedL / 2 + 0.4));
    crossing.add(post);
    box(post, 0.7, 0.24, 0.7, paint(0x9a9a94, 0.9), 0, 0.12, 0);
    // Mast in black and yellow bands.
    for (let b = 0; b < 9; b++) cyl(post, 0.085, 0.4, b % 2 ? black : yellow, 0, 0.44 + b * 0.4, 0);
    // Crossbuck: two white boards with red ends, crossed.
    for (const lean of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(0, 3.05, facing * 0.11);
      arm.rotation.z = lean * 0.62;
      post.add(arm);
      box(arm, 1.9, 0.2, 0.04, white, 0, 0, 0);
      for (const ex of [-0.82, 0.82]) box(arm, 0.24, 0.2, 0.045, red, ex, 0, 0);
    }
    // Flasher unit: two hooded red lamps on a black backboard, facing the approaching rider.
    box(post, 1.15, 0.5, 0.08, black, 0, 2.3, facing * 0.1);
    [-0.33, 0.33].forEach((lx, k) => {
      const lamp = part(post, new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14), lights[i * 2 + k], lx, 2.3, facing * 0.17);
      lamp.rotation.x = Math.PI / 2;
      lamp.castShadow = false;
      lamps.push(lamp);
      const hood = box(post, 0.36, 0.04, 0.2, black, lx, 2.5, facing * 0.24);
      hood.rotation.x = facing * -0.2;
    });
    // "Stop, look, listen" board and the bell on top.
    box(post, 0.95, 0.42, 0.05, white, 0, 1.72, facing * 0.1);
    plate(post, signFace, 0.9, 0.38, 0, 1.72, facing * 0.13, facing > 0 ? 0 : Math.PI);
    cyl(post, 0.17, 0.2, steel, 0, 3.75, 0, 12);
    part(post, new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 3.85, 0);
    // Barrier machine and its arm. The arm lies along x when down and reaches the road centre.
    const dir = i === 0 ? 1 : -1;
    box(post, 0.5, 0.85, 0.46, paint(0x4a5257, 0.6, 0.3), dir * 0.1, 0.72, 0);
    box(post, 0.16, 0.2, 0.5, steel, dir * 0.2, 0.95, 0);
    const pivot = pivots[i];
    pivot.position.set(dir * 0.2, 0.95, 0);
    post.add(pivot);
    const armLen = 6.2;
    for (let s = 0; s < 12; s++) box(pivot, armLen / 12 + 0.005, 0.1, 0.07, s % 2 ? black : yellow, dir * (armLen * (s + 0.5)) / 12, 0, facing * 0.27);
    box(pivot, 0.75, 0.24, 0.1, paint(0x4a5257, 0.6, 0.3), dir * -0.42, 0, facing * 0.27); // counterweight
    box(pivot, 0.22, 0.12, 0.6, steel, 0, 0, facing * 0.02);
    // Hanging skirt so nobody ducks under.
    for (let s = 1; s < 6; s++) box(pivot, 0.03, 0.5, 0.03, yellow, dir * s * 1.0, -0.3, facing * 0.27);
    box(pivot, armLen - 1.2, 0.03, 0.03, yellow, dir * (armLen / 2 + 0.1), -0.55, facing * 0.27);
    const tip = box(pivot, 0.12, 0.12, 0.09, glow(0xff1744, 1.8), dir * (armLen - 0.1), 0.02, facing * 0.27);
    tip.castShadow = false;
  });

  // Catenary: a mast each side of the road carrying the contact wire the train's pantograph runs under.
  for (const x of [-9.6, 9.6]) {
    box(crossing, 0.5, 0.3, 0.5, paint(0x9a9a94, 0.9), x, 0.15, -2.6);
    cyl(crossing, 0.11, 6.6, steel, x, 3.3, -2.6, 8);
    rod(crossing, [x, 6.3, -2.6], [x, 6.05, 0], 0.04, steel);
    rod(crossing, [x, 5.2, -2.6], [x, 6.05, -0.6], 0.03, steel);
    cyl(crossing, 0.06, 0.3, paint(0x7a4a2a, 0.6), x, 5.9, 0, 8);
  }
  box(crossing, trackLen, 0.025, 0.025, black, 0, 5.74, 0).castShadow = false;
  box(crossing, trackLen, 0.02, 0.02, black, 0, 6.2, 0).castShadow = false;

  bakePlain(crossing, [...pivots, ...lamps]);
  pivots.forEach(p => bakePlain(p));

  const [l1, l2, r1, r2] = lamps;
  crossing.userData = {
    barrierPivotL: pivots[0], barrierPivotR: pivots[1],
    redLightL1: l1, redLightL2: l2, redLightR1: r1, redLightR2: r2,
    barrierAngle: 1.0, // 1.0 = upright open, 0.0 = lowered horizontal
    setBarrierProgress: (prog) => {
      crossing.userData.barrierAngle = prog;
      pivots[0].rotation.z = prog * (Math.PI / 2);
      pivots[1].rotation.z = -prog * (Math.PI / 2);
    },
    updateFlashers: (active, phase) => {
      const a = phase % 2 === 0;
      [[l1, a], [l2, !a], [r1, a], [r2, !a]].forEach(([lamp, on]) => {
        const lit = active && on;
        lamp.material.emissive.setHex(lit ? 0xff1744 : 0x000000);
        lamp.material.emissiveIntensity = lit ? 2.5 : 0;
      });
    }
  };
  crossing.userData.setBarrierProgress(1.0);
  return crossing;
}

// ---------------------------------------------------------------------------
// Electronic toll gantry over an expressway: a steel truss on two columns with crash
// cushions, the toll sign, four roof-mounted readers with cameras, and a walkway.
// userData.transceivers (4) and userData.laserScanner are kept for the traffic system.
export function createEtagGantry(factory) {
  const gantry = new THREE.Group();
  gantry.name = 'etagGantry';
  const steel = paint(0x8f9aa0, 0.4, 0.7), concrete = paint(0x8d9092, 0.9), yellow = paint(0xf2c400, 0.6), black = paint(0x1d1f21, 0.7);
  const grey = paint(0x4d555a, 0.6, 0.3), white = paint(0xeeeeea, 0.6);
  const half = 7.2, low = 6.1, high = 7.3;
  for (const x of [-half, half]) {
    // Crash cushion: concrete block with chevron bands, then the column.
    box(gantry, 1.5, 1.2, 2.4, concrete, x, 0.6, 0);
    for (let b = 0; b < 4; b++) box(gantry, 1.52, 0.2, 2.42, b % 2 ? black : yellow, x, 0.25 + b * 0.25, 0);
    box(gantry, 0.46, high - 1.2, 0.46, steel, x, 1.2 + (high - 1.2) / 2, 0);
    box(gantry, 0.8, 0.12, 0.8, steel, x, 1.26, 0);
    // Access ladder up the outer face.
    const out = Math.sign(x) * 0.33;
    for (const z of [-0.2, 0.2]) box(gantry, 0.04, high - 2.2, 0.04, grey, x + out, 2.2 + (high - 2.2) / 2, z);
    for (let y = 2.4; y < high; y += 0.4) box(gantry, 0.04, 0.03, 0.42, grey, x + out, y, 0);
  }
  // Truss: four chords, verticals and diagonals on both faces.
  for (const z of [-0.5, 0.5]) {
    for (const y of [low, high]) box(gantry, half * 2 + 0.46, 0.14, 0.14, steel, 0, y, z);
    const bays = 12;
    for (let i = 0; i <= bays; i++) {
      const x = -half + (half * 2 * i) / bays;
      box(gantry, 0.08, high - low, 0.08, steel, x, (low + high) / 2, z);
      if (i < bays) rod(gantry, [x, i % 2 ? high : low, z], [x + (half * 2) / bays, i % 2 ? low : high, z], 0.035, steel);
    }
  }
  for (let i = 0; i <= 12; i++) box(gantry, 0.07, 0.07, 1.0, steel, -half + (half * 2 * i) / 12, low, 0);
  // Maintenance walkway behind the truss with a handrail.
  box(gantry, half * 2, 0.05, 0.7, grey, 0, low + 0.02, -0.95);
  box(gantry, half * 2, 0.04, 0.04, yellow, 0, low + 1.05, -1.28);
  box(gantry, half * 2, 0.03, 0.03, yellow, 0, low + 0.55, -1.28);
  for (let x = -half; x <= half + 0.01; x += 1.8) box(gantry, 0.04, 1.05, 0.04, yellow, x, low + 0.53, -1.28);

  // Toll sign on the approach face.
  box(gantry, 6.6, 1.15, 0.08, white, 0, (low + high) / 2, 0.6);
  box(gantry, 6.6, 1.15, 0.04, white, 0, (low + high) / 2, -0.56);
  if (factory?.createTextTexture) {
    const face = textFace(factory, 'etc', 'ETC 電子收費系統', '#ffffff', '#0d47a1', 34, '小型車・大型車・機車專用車道');
    plate(gantry, face, 6.5, 1.05, 0, (low + high) / 2, 0.645);
    plate(gantry, face, 6.5, 1.05, 0, (low + high) / 2, -0.585, Math.PI);
  }
  // Lane readers: an antenna panel tilted down at the lane, a camera and a status lamp each.
  const transceivers = [];
  const led = glow(0x00e676, 2.5), camLens = glow(0xff1744, 1.6);
  for (const x of [-4.8, -1.6, 1.6, 4.8]) {
    const unit = new THREE.Group();
    unit.position.set(x, low - 0.12, 0.25);
    gantry.add(unit);
    box(unit, 0.1, 0.3, 0.1, grey, 0, 0, 0);
    const panel = box(unit, 0.62, 0.62, 0.09, white, 0, -0.36, 0.12);
    panel.rotation.x = 0.55;
    box(unit, 0.2, 0.16, 0.42, grey, -0.5, -0.2, 0.1);                   // camera body
    box(unit, 0.24, 0.02, 0.5, black, -0.5, -0.11, 0.12);                // sun shield
    box(unit, 0.34, 0.12, 0.3, grey, 0.52, -0.16, 0.05);                 // flash unit
    box(unit, 0.1, 0.1, 0.02, camLens, -0.5, -0.2, 0.32).castShadow = false;
    box(unit, 0.07, 0.07, 0.02, led, 0.24, -0.1, 0.19).castShadow = false;
    transceivers.push(unit);
  }
  // Control cabinet by the left column.
  box(gantry, 0.9, 1.5, 0.6, paint(0xb9bdbb, 0.6, 0.2), -half - 1.3, 0.85, -0.4);
  box(gantry, 1.0, 0.1, 0.7, concrete, -half - 1.3, 0.05, -0.4);
  bakePlain(gantry);

  // The scanning line the readers draw across the lanes: a thin green strip on the road.
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 1.6, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  laser.rotation.x = -Math.PI / 2;
  laser.position.set(0, 0.03, 0.9);
  gantry.add(laser);
  gantry.userData = { transceivers, laserScanner: laser };
  return gantry;
}

// ---------------------------------------------------------------------------
// Free air station, the kind a scooter shop leaves by the kerb: a compressor on a tank,
// a hose reel with the chuck hung up, a tyre-pressure board. userData.auraRing is kept.
export function createAirCompressor(factory) {
  const group = new THREE.Group();
  group.name = 'airPitstop';
  const tank = paint(0xc62828, 0.35, 0.4), steel = paint(0x8d9499, 0.4, 0.7), dark = paint(0x1c1e20, 0.7), rubber = paint(0x16171a, 0.9);
  const cream = paint(0xf0ece0, 0.6), orange = paint(0xf57f17, 0.55);
  // Horizontal receiver tank on wheels and a front foot.
  const body = cyl(group, 0.3, 1.0, tank, 0, 0.52, 0, 16);
  body.rotation.z = Math.PI / 2;
  for (const x of [-0.5, 0.5]) {
    const cap = part(group, new THREE.SphereGeometry(0.3, 14, 8), tank, x, 0.52, 0);
    cap.scale.x = 0.45;
  }
  for (const z of [-0.3, 0.3]) {
    const wheel = cyl(group, 0.16, 0.08, rubber, -0.38, 0.16, z, 12);
    wheel.rotation.x = Math.PI / 2;
  }
  box(group, 0.06, 0.24, 0.5, steel, 0.42, 0.12, 0);
  rod(group, [-0.62, 0.72, -0.2], [-0.9, 1.0, -0.2], 0.025, steel);
  rod(group, [-0.62, 0.72, 0.2], [-0.9, 1.0, 0.2], 0.025, steel);
  rod(group, [-0.9, 1.0, -0.2], [-0.9, 1.0, 0.2], 0.03, rubber);
  // Pump and motor on the tank saddle, belt guard between them.
  box(group, 0.9, 0.05, 0.4, steel, 0, 0.83, 0);
  const motor = cyl(group, 0.15, 0.36, paint(0x3f5f8a, 0.5, 0.4), 0.26, 1.0, 0, 12);
  motor.rotation.z = Math.PI / 2;
  box(group, 0.22, 0.34, 0.22, dark, -0.24, 1.03, 0);
  for (let f = 0; f < 4; f++) box(group, 0.26, 0.02, 0.26, steel, -0.24, 0.94 + f * 0.07, 0); // cooling fins
  box(group, 0.5, 0.3, 0.06, orange, 0, 1.02, 0.2);                                            // belt guard
  // Pressure gauge and regulator.
  const gauge = cyl(group, 0.085, 0.04, cream, 0.44, 0.92, 0.16, 14);
  gauge.rotation.x = Math.PI / 2;
  box(group, 0.01, 0.06, 0.012, dark, 0.44, 0.94, 0.185).rotation.z = 0.6;
  rod(group, [0.44, 0.82, 0.14], [0.44, 0.6, 0.14], 0.015, steel);
  // Post with the hose reel, the chuck on its hook, and the board.
  const px = 0.95;
  box(group, 0.3, 0.06, 0.3, steel, px, 0.03, 0);
  box(group, 0.07, 1.9, 0.07, steel, px, 0.98, 0);
  const reel = part(group, new THREE.TorusGeometry(0.2, 0.055, 8, 18), rubber, px, 0.95, 0.09);
  const reel2 = part(group, new THREE.TorusGeometry(0.15, 0.05, 8, 16), rubber, px, 0.95, 0.12);
  reel.castShadow = reel2.castShadow = false;
  rod(group, [0.5, 0.6, 0.14], [px - 0.1, 0.78, 0.1], 0.022, rubber);
  rod(group, [px + 0.14, 0.82, 0.1], [px + 0.2, 1.3, 0.06], 0.02, rubber);
  box(group, 0.05, 0.14, 0.04, steel, px + 0.2, 1.36, 0.06);
  box(group, 0.16, 0.03, 0.03, steel, px + 0.12, 1.42, 0.04);
  box(group, 0.82, 0.5, 0.04, orange, px, 1.72, 0);
  if (factory?.createTextTexture) {
    const face = textFace(factory, 'air', '自助打氣', '#f57f17', '#ffffff', 32, 'FREE AIR');
    plate(group, face, 0.78, 0.46, px, 1.72, 0.025);
    plate(group, face, 0.78, 0.46, px, 1.72, -0.025, Math.PI);
  }
  bakePlain(group);

  // Ground ring marking where to stop.
  const ring = new THREE.RingGeometry(0.9, 1.35, 32);
  ring.rotateX(-Math.PI / 2);
  const aura = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0x00e676, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }));
  aura.position.y = 0.02;
  group.add(aura);
  group.userData = { auraRing: aura };
  return group;
}
