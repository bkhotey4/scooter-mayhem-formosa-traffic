import * as THREE from 'three';
import { box, part, rod, paint } from './StreetArt.js';

// Loft rounded cross sections instead of stacking cubes. Coordinates stay in
// metres, with +Z forward, matching existing traffic and collision envelopes.
export function bodyShell(sections, segments = 24) {
  const positions = [], uvs = [], indices = [];
  for (let ring = 0; ring < sections.length; ring++) {
    const [z, halfWidth, bottom, top] = sections[ring];
    for (let j = 0; j <= segments; j++) {
      const a = j / segments * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      positions.push(Math.sign(c) * Math.pow(Math.abs(c), 0.42) * halfWidth,
        (top + bottom) / 2 + Math.sign(s) * Math.pow(Math.abs(s), 0.42) * (top - bottom) / 2, z);
      uvs.push(j / segments, ring / (sections.length - 1));
      if (ring && j < segments) {
        const b = ring * (segments + 1) + j, a0 = b - segments - 1;
        indices.push(a0, a0 + 1, b, b, a0 + 1, b + 1);
      }
    }
  }
  // Close both ends with winding consistent with the side surfaces.
  for (const ring of [0, sections.length - 1]) {
    const [z, , bottom, top] = sections[ring];
    const center = positions.length / 3;
    positions.push(0, (bottom + top) / 2, z); uvs.push(0.5, 0.5);
    for (let j = 0; j < segments; j++) {
      const a = ring * (segments + 1) + j;
      if (ring === 0) indices.push(center, a + 1, a);
      else indices.push(center, a, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function plate(parent, factory, label, z, y, rear = false) {
  const g = new THREE.Group();
  const texture = factory.createTextTexture(label, '#e9e5d7', '#233234', 27);
  box(g, 0.49, 0.19, 0.025, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55 }));
  g.position.set(0, y, z); g.rotation.y = rear ? Math.PI : 0;
  parent.add(g);
  return g;
}

function wheel(parent, x, z, radius, factory) {
  const g = new THREE.Group(); g.position.set(x, radius, z);
  const tire = part(g, new THREE.TorusGeometry(radius * 0.76, radius * 0.24, 10, 28), factory.materials.tireRubber);
  tire.rotation.y = Math.PI / 2;
  const hub = part(g, new THREE.CylinderGeometry(radius * 0.67, radius * 0.67, 0.18, 24), paint(0x273033, 0.7));
  hub.rotation.z = Math.PI / 2;
  const outerX = Math.sign(x) * 0.115;
  const lip = part(g, new THREE.TorusGeometry(radius * 0.63, 0.018, 6, 24), factory.materials.chrome, outerX);
  lip.rotation.y = Math.PI / 2;
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    rod(g, [outerX, Math.sin(a) * radius * 0.15, Math.cos(a) * radius * 0.15], [outerX, Math.sin(a + 0.12) * radius * 0.59, Math.cos(a + 0.12) * radius * 0.59], 0.022, factory.materials.chrome);
  }
  const cap = part(g, new THREE.CylinderGeometry(0.055, 0.055, 0.026, 12), factory.materials.chrome, outerX * 1.1);
  cap.rotation.z = Math.PI / 2;
  parent.add(g);
}

export function createDetailedCar(factory, kind = 'van') {
  const g = new THREE.Group(), van = kind === 'van', m = factory.materials;
  g.userData = { type: van ? 'alphard' : 'taxi', doorOpened: false, doorAngle: 0, targetDoorAngle: 0 };
  const bodyPaint = van ? m.alphardBlack : m.taxiYellow;
  const length = van ? 2.18 : 1.88, width = van ? 0.93 : 0.85;
  part(g, bodyShell([
    [-length, width * 0.84, 0.4, 0.87], [-length + 0.15, width, 0.33, 1.03],
    [-1.2, width, 0.34, 1.05], [0.7, width, 0.34, 1.03],
    [length - 0.28, width * 0.98, 0.38, 0.96], [length, width * 0.83, 0.46, 0.82]
  ]), bodyPaint);
  const glass = paint(0x294047, 0.16, 0.5);
  const roofHeight = van ? 1.92 : 1.52;
  part(g, bodyShell(van ? [
    [-1.98, 0.8, 0.95, 1.75], [-1.75, 0.84, 0.94, 1.9],
    [0.65, 0.8, 0.94, 1.88], [1.45, 0.8, 0.95, 1.27]
  ] : [
    [-1.34, 0.71, 0.95, 1.04], [-0.8, 0.71, 0.96, 1.48],
    [0.28, 0.68, 0.96, 1.48], [0.98, 0.73, 0.96, 1.03]
  ]), glass);
  box(g, van ? 1.65 : 1.42, 0.1, van ? 2.75 : 1.15, bodyPaint, 0, roofHeight - 0.03, van ? -0.52 : -0.22, 0.045);
  for (const side of [-1, 1]) {
    // Continuous shoulder crease, window frames, door seams, mirrors and sills.
    rod(g, [side * width, 1.035, -length + 0.15], [side * width, 1.015, length - 0.35], 0.018, m.chrome);
    rod(g, [side * width, 0.37, -1.75], [side * width, 0.37, 1.75], 0.035, paint(0x263337));
    for (const z of van ? [-1.55, -0.6, 0.58] : [-0.75, 0.25]) {
      rod(g, [side * (width - 0.02), 0.54, z], [side * (width - 0.02), 1.02, z], 0.009, paint(0x263337));
      box(g, 0.055, 0.045, 0.22, m.chrome, side * (width + 0.015), 0.91, z - 0.18, 0.018);
    }
    rod(g, [side * (width - 0.06), 1.05, 0.5], [side * (width - 0.13), roofHeight - 0.05, 0.4], 0.045, bodyPaint);
    rod(g, [side * (width - 0.13), roofHeight - 0.06, 0.4], [side * (width - 0.04), 1.06, van ? 1.45 : 0.96], 0.045, bodyPaint);
    rod(g, [side * width, 1.14, 0.91], [side * (width + 0.22), 1.14, 0.82], 0.027, paint(0x263337));
    box(g, 0.22, 0.14, 0.22, bodyPaint, side * (width + 0.23), 1.17, 0.8, 0.055);
    wheel(g, side * width, van ? 1.4 : 1.2, van ? 0.36 : 0.32, factory);
    wheel(g, side * width, van ? -1.4 : -1.2, van ? 0.36 : 0.32, factory);
    // LED signatures and rear clusters.
    box(g, 0.39, 0.10, 0.08, m.headlight, side * width * 0.72, 0.93, length - 0.04, 0.035);
    box(g, 0.39, 0.035, 0.09, m.headlight, side * width * 0.72, 0.82, length - 0.015, 0.012);
    box(g, van ? 0.13 : 0.4, van ? 0.54 : 0.12, 0.08, m.taillight, side * width * 0.8, van ? 1.18 : 0.91, -length + 0.015, 0.035);
  }
  box(g, 1.45, van ? 0.45 : 0.22, 0.09, paint(0x182428), 0, 0.65, length, 0.055);
  for (let i = 0; i < (van ? 7 : 3); i++) box(g, 1.3 - Math.abs(i - 3) * 0.06, 0.024, 0.055, m.chrome, 0, (van ? 0.46 : 0.59) + i * 0.055, length + 0.055);
  plate(g, factory, van ? 'FMS-8888' : 'TX-5568', length + 0.09, 0.45);
  plate(g, factory, van ? 'FMS-8888' : 'TX-5568', -length - 0.03, 0.64, true);
  const hazards = new THREE.Group(); hazards.name = 'hazardLights';
  for (const side of [-1, 1]) for (const end of [-1, 1]) box(hazards, 0.12, 0.06, 0.07, m.turnSignal, side * width * 0.84, 0.89, end * length, 0.02);
  g.add(hazards);
  if (van) {
    const door = new THREE.Group(); door.name = 'doorPivot'; door.position.set(-0.95, 0.95, 0.4);
    box(door, 0.055, 0.55, 1.02, bodyPaint, 0, -0.19, -0.52, 0.025);
    box(door, 0.055, 0.51, 0.94, glass, 0, 0.37, -0.52, 0.022);
    rod(door, [0, 0.67, -1.02], [0, 0.67, -0.03], 0.025, m.chrome);
    box(door, 0.07, 0.045, 0.18, m.chrome, -0.05, -0.02, -0.82, 0.018);
    g.add(door);
  } else {
    const taxiTexture = factory.createTextTexture('TAXI', '#f5d566', '#263337', 36);
    box(g, 0.48, 0.18, 0.23, new THREE.MeshStandardMaterial({ map: taxiTexture, emissiveMap: taxiTexture, emissive: 0xffffff, emissiveIntensity: 0.3 }), 0, 1.65, -0.15, 0.04);
  }
  return g;
}

// Rider seated on a scooter. Everything above the hips hangs from `upper`, so a
// ride can lean the torso; userData.setPose({ grip, foot, lean }) then bends the
// arms to the grips and the legs to the footrests (positions in the rider's frame).
export function createDetailedRider(factory) {
  const g = new THREE.Group(), upper = new THREE.Group(), m = factory.materials;
  upper.name = 'riderUpper';
  g.add(upper);
  const jacket = paint(0x0284c7, 0.75), jeans = paint(0x334155, 0.85);
  const torso = part(upper, new THREE.CapsuleGeometry(0.15, 0.24, 5, 12), jacket, 0, 0.25);
  torso.scale.set(1.2, 1, 0.82);
  torso.userData.partType = 'jacket';
  const hips = part(g, new THREE.SphereGeometry(0.15, 12, 8), jeans, 0, 0.0, -0.02);
  hips.scale.set(1.15, 0.7, 0.9);
  hips.userData.partType = 'pants';
  const neck = part(upper, new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), m.skin, 0, 0.5, 0.03);
  neck.userData.partType = 'skin';

  const face = part(upper, new THREE.SphereGeometry(0.118, 16, 12), m.skin, 0, 0.62, 0.065);
  face.userData.partType = 'skin';

  // Three-quarter helmet: shell down to the nape, peak, chin strap and a tinted visor.
  const helmet = part(upper, new THREE.SphereGeometry(0.152, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), paint(0x10b981, 0.3, 0.1), 0, 0.64, 0.05);
  helmet.scale.set(1, 1.04, 1.1);
  helmet.userData.partType = 'helmet';
  const nape = part(upper, new THREE.SphereGeometry(0.15, 16, 10, Math.PI * 0.95, Math.PI * 1.1, Math.PI * 0.45, Math.PI * 0.32), paint(0x10b981, 0.3, 0.1), 0, 0.64, 0.05);
  nape.scale.set(1, 1.04, 1.1);
  nape.userData.partType = 'helmet';
  const brim = part(upper, new THREE.TorusGeometry(0.15, 0.011, 6, 24), m.blackPlastic, 0, 0.6, 0.055); brim.rotation.x = Math.PI / 2 - 0.12;
  brim.scale.set(1, 1.1, 1);
  brim.userData.partType = 'helmet';
  const visor = part(upper, new THREE.SphereGeometry(0.156, 18, 10, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.3, Math.PI * 0.3), m.glassTinted, 0, 0.635, 0.062);
  visor.userData.partType = 'visor';
  for (const side of [-1, 1]) part(upper, new THREE.BoxGeometry(0.012, 0.11, 0.02), m.blackPlastic, side * 0.105, 0.55, 0.09).rotation.x = -0.25;

  // Rider Backpack / Courier Thermal Bag
  const backpack = box(upper, 0.28, 0.32, 0.18, paint(0x0f766e, 0.6), 0, 0.26, -0.19, 0.02);
  backpack.userData.partType = 'backpack';

  const limbs = [];
  for (const side of [-1, 1]) {
    // Bent limbs connect shoulder → elbow → grip and hip → knee → footboard.
    const uArm = rod(upper, [side * 0.15, 0.4, 0.02], [side * 0.25, 0.19, 0.18], 0.058, jacket);
    uArm.userData.partType = 'jacket';
    const shld = part(upper, new THREE.SphereGeometry(0.066, 12, 8), jacket, side * 0.16, 0.4, 0.02);
    shld.userData.partType = 'jacket';
    const elbow = part(upper, new THREE.SphereGeometry(0.052, 12, 8), jacket, side * 0.25, 0.19, 0.18);
    elbow.userData.partType = 'jacket';
    const fArm = rod(upper, [side * 0.25, 0.19, 0.18], [side * 0.32, 0.17, 0.43], 0.042, jacket);
    fArm.userData.partType = 'jacket';
    const hand = box(upper, 0.08, 0.075, 0.1, m.blackPlastic, side * 0.32, 0.17, 0.43, 0.03);
    hand.userData.partType = 'hands';

    const thigh = rod(g, [side * 0.12, 0, 0], [side * 0.23, -0.12, 0.29], 0.078, jeans);
    thigh.userData.partType = 'pants';
    const knee = part(g, new THREE.SphereGeometry(0.07, 12, 8), jeans, side * 0.23, -0.12, 0.29);
    knee.userData.partType = 'pants';
    const calf = rod(g, [side * 0.23, -0.12, 0.29], [side * 0.23, -0.39, 0.24], 0.055, jeans);
    calf.userData.partType = 'pants';
    calf.userData.isLowerLeg = true;

    const shoe = box(g, 0.13, 0.075, 0.25, paint(0x0f172a), side * 0.23, -0.4, 0.3, 0.035);
    shoe.userData.partType = 'shoes';
    shoe.userData.isStandardShoe = true;
    const sole = box(g, 0.13, 0.012, 0.23, paint(0xf8fafc), side * 0.23, -0.43, 0.3);
    sole.userData.partType = 'sole';

    const strap = box(upper, 0.032, 0.32, 0.012, paint(0xfacc15), side * 0.1, 0.25, -0.123);
    strap.userData.partType = 'accent';
    limbs.push({ side, uArm, elbow, fArm, hand, thigh, knee, calf, shoe, sole });
  }
  const waistStrap = box(upper, 0.26, 0.028, 0.012, paint(0xfacc15), 0, 0.25, -0.137);
  waistStrap.userData.partType = 'accent';

  // Hands follow the moving bars in torso space. Reuse the scratch vectors:
  // the arm solve runs every frame, the feet only change with the bike.
  const axis = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const pole = new THREE.Vector3(), joint = new THREE.Vector3();
  const shoulder = new THREE.Vector3(), hold = new THREE.Vector3();
  const inverseUpper = new THREE.Quaternion();
  const place = (mesh, a, b) => {
    dir.subVectors(b, a);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.y = dir.length() / mesh.geometry.parameters.height;
    mesh.quaternion.setFromUnitVectors(axis, dir.normalize());
  };
  // Project the preferred elbow/knee direction onto the plane normal to
  // the reach. Clamp the bend near full extension; the hand stays attached.
  const bend = (a, b, l1, l2, x, y, z) => {
    dir.subVectors(b, a);
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.005);
    dir.normalize();
    pole.set(x, y, z);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    return joint.lerpVectors(a, b, along / d).addScaledVector(pole, out);
  };
  let baseLean = 0;
  const poseArms = (grip, stem) => {
    inverseUpper.copy(upper.quaternion).invert();
    for (const L of limbs) {
      const s = L.side;
      shoulder.set(s * 0.16, 0.4, 0.02);
      hold.set(s * grip[0], grip[1], grip[2]);
      if (stem) {
        // Layout grip is in chassis space at zero lock. The stem and
        // seated rider are siblings, so no scene traversal is needed.
        hold.sub(stem.position).applyQuaternion(stem.quaternion).add(stem.position).sub(g.position);
      }
      hold.sub(upper.position).applyQuaternion(inverseUpper);
      bend(shoulder, hold, 0.28, 0.27, s * 0.42, -1, -0.3);
      place(L.uArm, shoulder, joint);
      L.elbow.position.copy(joint);
      place(L.fArm, joint, hold);
      L.hand.position.copy(hold);
      L.hand.quaternion.copy(inverseUpper);
      if (stem) L.hand.quaternion.multiply(stem.quaternion);
    }
  };
  g.userData.followBars = (stem, grip, pitch, roll, look, bounce) => {
    upper.rotation.set(baseLean + pitch, 0, roll, 'ZXY');
    upper.position.y = bounce;
    head.rotation.set(-Math.max(0, upper.rotation.x - 0.2) * 0.8, look, roll * 0.35);
    poseArms(grip, stem);
  };
  const footSlots = [];
  g.userData.footSlots = footSlots;
  g.userData.setPose = ({ grip = [0.32, 0.17, 0.43], foot = [0.23, -0.39, 0.24], lean = 0.18 } = {}) => {
    baseLean = lean;
    upper.position.y = 0;
    upper.rotation.set(lean, 0, 0);
    head.rotation.set(-Math.max(0, lean - 0.2) * 0.8, 0, 0);
    poseArms(grip);
    for (const L of limbs) {
      const s = L.side;
      const hip = new THREE.Vector3(s * 0.12, 0, 0), ankle = new THREE.Vector3(s * foot[0], foot[1] + 0.06, foot[2]);
      const kneeAt = bend(hip, ankle, 0.34, 0.31, s * 0.2, 0.6, 1);
      kneeAt.x = s * (0.12 + foot[0]) / 2 + s * 0.045;
      place(L.thigh, hip, kneeAt); L.knee.position.copy(kneeAt); place(L.calf, kneeAt, ankle);
      L.shoe.position.set(s * foot[0], foot[1] + 0.045, foot[2] + 0.06);
      L.sole.position.set(s * foot[0], foot[1] + 0.006, foot[2] + 0.06);
    }
    // Footwear that an outfit swaps in follows the feet.
    for (const slot of footSlots) slot.mesh.position.set(slot.side * foot[0] + slot.offset[0], foot[1] + slot.offset[1], foot[2] + slot.offset[2]);
  };

  // --- Bespoke 3D Outfit Accessory Kits (5 大台灣穿搭專屬 3D 立體配件) ---
  // 1. Courier: Helmet GoPro Action Camera + Blinking Red Recording LED
  const courierKit = new THREE.Group();
  courierKit.name = 'outfitProp_courier';
  courierKit.userData.outfitOnly = 'courier';
  box(courierKit, 0.035, 0.04, 0.035, m.blackPlastic, 0, 0.79, 0.12);
  box(courierKit, 0.075, 0.052, 0.042, paint(0x1e293b, 0.3, 0.6), 0, 0.825, 0.135, 0.008);
  const camLens = part(courierKit, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), m.chrome, 0.015, 0.825, 0.16);
  camLens.rotation.x = Math.PI / 2;
  part(courierKit, new THREE.SphereGeometry(0.007, 8, 8), m.taillight, -0.022, 0.838, 0.158);
  upper.add(courierKit);

  // 2. Hypebeast (西門町山道猴): Full-Face Aero Chin Guard + Rear Wing Spoiler + Devil Horns + Hoodie Hood
  const hypeKit = new THREE.Group();
  hypeKit.name = 'outfitProp_hypebeast';
  hypeKit.userData.outfitOnly = 'hypebeast';
  hypeKit.visible = false;
  box(hypeKit, 0.24, 0.09, 0.16, paint(0x18181b, 0.25, 0.2), 0, 0.54, 0.17, 0.025);
  const spoiler = box(hypeKit, 0.27, 0.035, 0.12, paint(0x00f0ff, 0.2, 0.5), 0, 0.68, -0.05, 0.01);
  spoiler.rotation.x = 0.35;
  for (const side of [-1, 1]) {
    const horn = part(hypeKit, new THREE.ConeGeometry(0.028, 0.085, 10), paint(0xec4899, 0.2, 0.3), side * 0.095, 0.78, 0.11);
    horn.rotation.z = -side * 0.38;
    horn.rotation.x = -0.15;
  }
  const hood = part(hypeKit, new THREE.TorusGeometry(0.135, 0.042, 8, 18), paint(0xec4899, 0.7), 0, 0.45, 0.02);
  hood.rotation.x = Math.PI / 2 + 0.25;
  upper.add(hypeKit);

  // 3. Taiwan Uncle (正宗藍白拖阿北): 3D Blue-White Slippers + Exposed Toes + Neck Sweat Towel
  const uncleKit = new THREE.Group();
  uncleKit.name = 'outfitProp_taiwan_uncle';
  uncleKit.userData.outfitOnly = 'taiwan_uncle';
  uncleKit.visible = false;
  const towel = part(uncleKit, new THREE.TorusGeometry(0.13, 0.028, 8, 18, Math.PI * 1.35), paint(0xffffff, 0.85), 0, 0.45, 0.06);
  towel.rotation.x = Math.PI / 2 + 0.15;
  towel.rotation.z = -Math.PI * 0.18;
  for (const side of [-1, 1]) {
    box(uncleKit, 0.028, 0.13, 0.022, paint(0xffffff, 0.85), side * 0.095, 0.38, 0.12);
    // 3D Blue & White Slipper Strap + Exposed Toes
    const slippers = [
      box(uncleKit, 0.135, 0.028, 0.11, paint(0x2563eb, 0.4), side * 0.23, -0.395, 0.31, 0.008),
      box(uncleKit, 0.137, 0.03, 0.032, paint(0xffffff, 0.4), side * 0.23, -0.394, 0.31),
      box(uncleKit, 0.115, 0.036, 0.075, m.skin, side * 0.23, -0.405, 0.385, 0.015)
    ];
    slippers.forEach((mesh, i) => footSlots.push({ mesh, side, offset: [0, [0.055, 0.056, 0.045][i], [0.07, 0.07, 0.145][i]] }));
  }
  g.add(uncleKit);

  // 4. Tech Engineer (竹科工程師): Black-Frame Glasses + Chest ID Badge Lanyard
  const engKit = new THREE.Group();
  engKit.name = 'outfitProp_tech_engineer';
  engKit.userData.outfitOnly = 'tech_engineer';
  engKit.visible = false;
  for (const side of [-1, 1]) {
    box(engKit, 0.062, 0.038, 0.018, paint(0x0f172a, 0.2), side * 0.046, 0.605, 0.232, 0.004);
    rod(engKit, [side * 0.065, 0.43, 0.07], [0, 0.26, 0.145], 0.006, paint(0x38bdf8));
  }
  box(engKit, 0.028, 0.01, 0.015, paint(0x0f172a, 0.2), 0, 0.608, 0.235);
  box(engKit, 0.068, 0.09, 0.01, paint(0xf8fafc, 0.3), 0, 0.22, 0.15);
  box(engKit, 0.052, 0.024, 0.012, paint(0x0284c7, 0.3), 0, 0.248, 0.152);
  upper.add(engKit);

  // 5. Temple Rider (宮廟陣頭戰將): Twin Back Command Flags (雙背後令旗) + Golden Mazu Helmet Crest
  const templeKit = new THREE.Group();
  templeKit.name = 'outfitProp_temple_rider';
  templeKit.userData.outfitOnly = 'temple_rider';
  templeKit.visible = false;
  const goldMat = paint(0xfacc15, 0.25, 0.7), redFlagMat = paint(0xdc2626, 0.5);
  box(templeKit, 0.075, 0.085, 0.025, goldMat, 0, 0.69, 0.245, 0.008);
  for (const side of [-1, 1]) {
    rod(templeKit, [side * 0.08, 0.28, -0.24], [side * 0.24, 0.92, -0.38], 0.01, goldMat);
    part(templeKit, new THREE.SphereGeometry(0.024, 8, 8), redFlagMat, side * 0.24, 0.93, -0.38);
    const flag = box(templeKit, 0.012, 0.28, 0.24, redFlagMat, side * 0.19, 0.72, -0.44);
    flag.rotation.z = -side * 0.24;
    flag.rotation.x = -0.2;
    const border = box(templeKit, 0.014, 0.29, 0.03, goldMat, side * 0.19, 0.72, -0.55);
    border.rotation.z = -side * 0.24;
    border.rotation.x = -0.2;
  }
  upper.add(templeKit);

  // Head, helmet and helmet accessories pivot at the neck so the rider keeps looking
  // down the road when a sport bike tips the torso forward.
  const head = new THREE.Group();
  head.name = 'riderHead';
  head.position.set(0, 0.5, 0.03);
  const toHead = (holder, o) => { o.position.sub(head.position); holder.add(o); };
  for (const o of [...upper.children]) {
    if (o.isMesh && o.position.y >= 0.48) toHead(head, o);
    else if (o.userData.outfitOnly) {
      const worn = new THREE.Group();
      worn.userData.outfitOnly = o.userData.outfitOnly;
      worn.visible = o.visible;
      for (const c of [...o.children]) if (c.position.y >= 0.5) toHead(worn, c);
      if (worn.children.length) head.add(worn);
    }
  }
  upper.add(head);
  g.userData.setPose();
  return g;
}

export function polishScooter(scooter, factory) {
  const cowl = scooter.getObjectByName('scooterCowl');
  cowl.geometry.dispose();
  cowl.geometry = bodyShell([[-0.2, 0.16, -0.29, 0.28], [-0.12, 0.23, -0.34, 0.33], [0.08, 0.26, -0.31, 0.3], [0.22, 0.16, -0.22, 0.14]], 24);
  const seat = scooter.getObjectByName('scooterSeatBody');
  seat.geometry.dispose();
  seat.geometry = bodyShell([[-0.45, 0.17, -0.1, 0.1], [-0.32, 0.25, -0.16, 0.18], [0.1, 0.26, -0.16, 0.17], [0.45, 0.14, -0.1, 0.14]], 24);
  const m = factory.materials;
  for (const side of [-1, 1]) {
    // Engine cooling louvres, rubber foot pads and fasteners add scale cues.
    for (let i = 0; i < 4; i++) {
      const vent = box(scooter, 0.012, 0.018, 0.12, m.blackPlastic, side * 0.255, 0.48 + i * 0.025, -0.35);
      vent.rotation.x = -0.2;
    }
    for (let i = 0; i < 5; i++) box(scooter, 0.13, 0.014, 0.025, paint(0x414e4d), side * 0.17, 0.417, -0.05 + i * 0.08);
    rod(scooter, [side * 0.25, 0.38, -0.4], [side * 0.25, 0.38, 0.22], 0.018, m.chrome);
  }
  // Seat piping reads clearly even in the close-follow camera.
  const piping = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 0.82, 0.03), new THREE.Vector3(-0.19, 0.82, -0.57),
    new THREE.Vector3(0.19, 0.82, -0.57), new THREE.Vector3(0.2, 0.82, 0.03)
  ], true);
  part(scooter, new THREE.TubeGeometry(piping, 24, 0.007, 4, true), paint(0x80928a));
}
