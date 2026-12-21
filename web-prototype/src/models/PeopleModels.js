import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';

// Street people. Proportions follow a ~1.65 m adult: hip 0.86, shoulder 1.38,
// head centre 1.57. Limbs hang from pivot groups so the walk cycle in
// TrafficSystem (userData.leftLeg/rightLeg/leftArm/rightArm) keeps working.

const HIP = 0.86, SHOULDER = 1.36, HEAD = 1.57;

function limb(parent, x, y, len, radius, mat, { endRadius = radius * 0.9, foot = null, hand = null } = {}) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  const upper = part(pivot, new THREE.CapsuleGeometry(radius, len * 0.5 - radius, 3, 10), mat, 0, -len * 0.25);
  upper.name = 'limbUpper';
  part(pivot, new THREE.CapsuleGeometry(endRadius, len * 0.5 - endRadius, 3, 10), foot?.skin || hand?.skin || mat, 0, -len * 0.72);
  if (foot) box(pivot, 0.12, 0.07, 0.25, foot.mat, 0, -len - 0.02, 0.05, 0.03);
  if (hand) part(pivot, new THREE.SphereGeometry(0.045, 10, 8), hand.mat, 0, -len - 0.01, 0);
  parent.add(pivot);
  return pivot;
}

function head(ped, skin, hairMat, style) {
  const h = new THREE.Group();
  h.position.y = HEAD;
  part(ped, new THREE.CylinderGeometry(0.045, 0.05, 0.12, 10), skin, 0, HEAD - 0.14, 0);
  const skull = part(h, new THREE.SphereGeometry(0.115, 18, 14), skin);
  skull.scale.set(0.92, 1.05, 0.98);
  const eye = paint(0x1b1410, 0.4);
  for (const s of [-1, 1]) {
    part(h, new THREE.SphereGeometry(0.014, 8, 6), eye, s * 0.04, 0.015, 0.1);
    part(h, new THREE.SphereGeometry(0.024, 8, 6), skin, s * 0.108, -0.005, 0);   // ears
    box(h, 0.042, 0.008, 0.01, hairMat, s * 0.04, 0.045, 0.104);                   // brows
  }
  part(h, new THREE.SphereGeometry(0.018, 8, 6), skin, 0, -0.015, 0.112);          // nose
  box(h, 0.04, 0.008, 0.01, paint(0xa0524a, 0.6), 0, -0.058, 0.098);               // mouth
  if (style === 'perm') {
    const cap = part(h, new THREE.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 0.01, -0.01);
    cap.scale.set(1.05, 1, 1.05);
    // Tight salon curls round the crown and nape: the classic 阿姨燙.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.15 + i * (Math.PI * 1.7 / 8);
      part(h, new THREE.SphereGeometry(0.05, 8, 6), hairMat, Math.cos(a) * 0.11, 0.03 - Math.abs(Math.sin(a * 0.5)) * 0.06, -Math.sin(a) * 0.1 - 0.01);
    }
  } else if (style === 'short') {
    const cap = part(h, new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, 0, 0.012, -0.008);
    cap.scale.set(1, 0.95, 1.04);
  } else if (style === 'balding') {
    // Grey fringe round the back of the head under a flat cap.
    const fringe = part(h, new THREE.TorusGeometry(0.1, 0.03, 6, 16, Math.PI * 1.3), hairMat, 0, -0.005, -0.01);
    fringe.rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
  }
  ped.add(h);
  return h;
}

// Crosswalk pedestrians. type 0 = umbrella auntie, 1 = grandpa with shopping cart,
// 2 = uncle in a singlet walking his Shiba.
export function createStreetPedestrian(factory, type = 0) {
  const ped = new THREE.Group();
  ped.name = 'pedestrian';
  const m = factory.materials;
  const skin = paint(type === 1 ? 0xe2b48f : 0xf0c6a0, 0.6);

  const look = [
    { top: paint(0xe24b7a, 0.7), print: paint(0xffd1dc, 0.7), bottom: paint(0x5b2a6e, 0.75), shoe: paint(0xc9a27a, 0.6), hair: paint(0x2a1a14, 0.8), legsBare: true, style: 'perm' },
    { top: paint(0x7d8b8f, 0.85), print: paint(0xf3f0e8, 0.8), bottom: paint(0x4a4f57, 0.85), shoe: paint(0x4e342e, 0.5), hair: paint(0xd4d4d0, 0.9), legsBare: false, style: 'balding' },
    { top: paint(0xf8f8f4, 0.85), print: paint(0xf8f8f4, 0.85), bottom: paint(0x1e5fa8, 0.75), shoe: paint(0x2563eb, 0.45), hair: paint(0x161616, 0.8), legsBare: true, style: 'short' }
  ][type] || null;
  const L = look || { top: paint(0x4b7fb8), print: paint(0xffffff), bottom: paint(0x334155), shoe: paint(0x222222), hair: paint(0x161616), legsBare: false, style: 'short' };

  // Legs: trousers/skirt/shorts on the thigh, skin or cloth below.
  const lowerLeg = L.legsBare ? skin : L.bottom;
  const leftLeg = limb(ped, -0.095, HIP, 0.8, 0.068, L.bottom, { endRadius: 0.055, foot: { mat: L.shoe, skin: lowerLeg } });
  const rightLeg = limb(ped, 0.095, HIP, 0.8, 0.068, L.bottom, { endRadius: 0.055, foot: { mat: L.shoe, skin: lowerLeg } });
  if (type === 2) {
    // Blue-and-white slippers: white strap over the blue sole, bare toes.
    for (const leg of [leftLeg, rightLeg]) {
      box(leg, 0.125, 0.03, 0.08, paint(0xffffff, 0.5), 0, -0.79, 0.07);
      box(leg, 0.1, 0.03, 0.05, skin, 0, -0.79, 0.15, 0.012);
    }
  }

  // Torso: hips → waist → chest, slightly tapered.
  const torso = new THREE.Group();
  torso.position.y = HIP;
  ped.add(torso);
  const chest = part(torso, new THREE.CapsuleGeometry(0.15, 0.3, 4, 12), L.top, 0, 0.3, 0);
  chest.scale.set(1.22, 1, 0.78);
  const hips = part(torso, new THREE.CapsuleGeometry(0.135, 0.06, 3, 12), L.bottom, 0, 0.04, 0);
  hips.scale.set(1.25, 1, 0.82);
  part(torso, new THREE.CylinderGeometry(0.16, 0.165, 0.04, 14), paint(0x2b2b2b, 0.5), 0, 0.12, 0).scale.set(1.18, 1, 0.8); // belt

  if (type === 0) {
    // Floral blouse spots and an A-line knee skirt.
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      part(torso, new THREE.SphereGeometry(0.025, 6, 5), L.print, Math.cos(a) * 0.11, 0.2 + (i % 3) * 0.1, 0.12 + Math.sin(a) * 0.006);
    }
    part(torso, new THREE.CylinderGeometry(0.17, 0.24, 0.42, 14, 1, true), L.bottom, 0, -0.14, 0).scale.set(1, 1, 0.85);
  } else if (type === 1) {
    // Cardigan open over a white shirt, buttons down the placket; slight stoop.
    box(torso, 0.12, 0.34, 0.02, L.print, 0, 0.32, 0.122);
    for (let i = 0; i < 4; i++) part(torso, new THREE.SphereGeometry(0.012, 6, 5), paint(0x3e2723), 0.07, 0.2 + i * 0.075, 0.125);
    torso.rotation.x = 0.12;
  } else if (type === 2) {
    // Singlet (吊嘎): bare shoulders, straps, comfortable belly.
    for (const s of [-1, 1]) part(torso, new THREE.SphereGeometry(0.07, 10, 8), skin, s * 0.16, 0.47, 0);
    const belly = part(torso, new THREE.SphereGeometry(0.15, 14, 10), L.top, 0, 0.2, 0.02);
    belly.scale.set(1.15, 0.95, 0.85);
  }

  head(ped, skin, L.hair, L.style);
  if (type === 1) {
    // Flat cap and thin-rimmed reading glasses.
    const cap = part(ped, new THREE.SphereGeometry(0.125, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), paint(0x6d4c41, 0.8), 0, HEAD + 0.01, -0.005);
    cap.scale.set(1, 0.75, 1.05);
    box(ped, 0.2, 0.015, 0.08, paint(0x5d4037, 0.8), 0, HEAD + 0.03, 0.11);
    for (const s of [-1, 1]) {
      const rim = part(ped, new THREE.TorusGeometry(0.026, 0.004, 4, 12), paint(0x3e2723, 0.3, 0.5), s * 0.042, HEAD + 0.012, 0.112);
      rim.rotation.y = 0;
    }
  }

  // Arms: sleeve, forearm, hand.
  const sleeve = type === 2 ? skin : L.top;
  const leftArm = limb(ped, -0.215, SHOULDER, 0.58, 0.048, sleeve, { endRadius: 0.04, hand: { mat: skin, skin: type === 1 ? L.top : skin } });
  const rightArm = limb(ped, 0.215, SHOULDER, 0.58, 0.048, sleeve, { endRadius: 0.04, hand: { mat: skin, skin: type === 1 ? L.top : skin } });
  leftArm.rotation.z = -0.08;
  rightArm.rotation.z = 0.08;

  if (type === 0) {
    // Floral UV parasol held in the right hand, shopping tote in the left.
    const parasol = new THREE.Group();
    parasol.position.set(0.26, 0, 0.33);
    parasol.rotation.x = -0.12;
    rod(parasol, [0, 0.8, 0], [0, 2.02, 0], 0.012, m.chrome);
    part(parasol, new THREE.SphereGeometry(0.03, 8, 6), paint(0x6a1b9a, 0.5), 0, 0.8, 0);
    const canopyMat = paint(0xb04ac4, 0.55), trim = paint(0xf8e1f4, 0.6);
    const canopy = part(parasol, new THREE.ConeGeometry(0.62, 0.26, 16, 1, true), canopyMat, 0, 1.92, 0);
    canopy.material = canopyMat;
    const lining = part(parasol, new THREE.ConeGeometry(0.6, 0.24, 16, 1, true), trim, 0, 1.91, 0);
    lining.material = trim.clone();
    lining.material.side = THREE.BackSide;
    const scallop = part(parasol, new THREE.TorusGeometry(0.62, 0.018, 4, 32), trim, 0, 1.79, 0);
    scallop.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      part(parasol, new THREE.SphereGeometry(0.06, 8, 6), trim, Math.cos(a) * 0.38, 1.88, Math.sin(a) * 0.38).scale.y = 0.35;
    }
    ped.add(parasol);
    rightArm.rotation.x = -0.6;
    const tote = new THREE.Group();
    tote.position.set(-0.27, 0.74, 0.02);
    box(tote, 0.07, 0.3, 0.3, paint(0xf2c84b, 0.6), 0, 0, 0, 0.02);
    rod(tote, [0, 0.14, -0.1], [0, 0.42, 0], 0.01, paint(0x8d6e63));
    rod(tote, [0, 0.14, 0.1], [0, 0.42, 0], 0.01, paint(0x8d6e63));
    part(tote, new THREE.CylinderGeometry(0.02, 0.025, 0.22, 6), paint(0x7cb342), 0, 0.2, 0.06).rotation.z = 0.3; // green onions
    ped.add(tote);
  } else if (type === 1) {
    // Folding shopping trolley with wheels, plaid bag and a daikon poking out.
    const cart = new THREE.Group();
    cart.position.set(0, 0, 0.5);
    const frame = paint(0x9aa7ae, 0.3, 0.7);
    for (const s of [-1, 1]) {
      rod(cart, [s * 0.17, 0.12, 0.08], [s * 0.17, 0.96, -0.09], 0.014, frame);
      const wheel = part(cart, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), m.tireRubber, s * 0.2, 0.085, 0.1);
      wheel.rotation.z = Math.PI / 2;
      part(cart, new THREE.CylinderGeometry(0.035, 0.035, 0.045, 10), frame, s * 0.2, 0.085, 0.1).rotation.z = Math.PI / 2;
    }
    rod(cart, [-0.25, 0.96, -0.09], [0.25, 0.96, -0.09], 0.02, paint(0x263238, 0.6));
    box(cart, 0.34, 0.42, 0.26, paint(0x2e7d32, 0.75), 0, 0.42, 0.06, 0.04);
    for (const y of [0.3, 0.46]) box(cart, 0.35, 0.025, 0.27, paint(0xc62828, 0.75), 0, y, 0.06);
    const radish = part(cart, new THREE.CapsuleGeometry(0.04, 0.26, 3, 8), paint(0xf4f1ea, 0.5), 0.06, 0.72, 0.06);
    radish.rotation.z = 0.35;
    part(cart, new THREE.ConeGeometry(0.05, 0.12, 6), paint(0x558b2f), 0.12, 0.88, 0.06).rotation.z = 0.35;
    ped.add(cart);
    leftArm.rotation.x = rightArm.rotation.x = -0.8;
  } else if (type === 2) {
    const dog = createShiba();
    dog.position.set(0.7, 0, 0.3);
    ped.add(dog);
    // Leash: hand → collar, drawn once (the dog trots at a fixed offset).
    rod(ped, [0.24, 0.76, 0.05], [0.7, 0.42, 0.52], 0.007, paint(0xd32f2f, 0.5));
  }

  // Arms that grip something keep their pose instead of swinging with the walk.
  const heldArms = type === 0 ? [rightArm] : type === 1 ? [leftArm, rightArm] : [];
  const waveArm = type === 0 ? leftArm : rightArm;
  ped.userData = { type, leftLeg, rightLeg, leftArm, rightArm, heldArms, waveArm, walkPhase: Math.random() * Math.PI * 2 };
  return ped;
}

export function createShiba() {
  const dog = new THREE.Group();
  const tan = paint(0xd2802f, 0.8), cream = paint(0xf6ead4, 0.85), dark = paint(0x1a1210, 0.4);
  const body = part(dog, new THREE.CapsuleGeometry(0.11, 0.3, 4, 10), tan, 0, 0.3, 0);
  body.rotation.x = Math.PI / 2;
  const chest = part(dog, new THREE.SphereGeometry(0.1, 10, 8), cream, 0, 0.27, 0.16);
  chest.scale.set(0.9, 1, 0.8);
  const headG = new THREE.Group();
  headG.position.set(0, 0.45, 0.27);
  part(headG, new THREE.SphereGeometry(0.1, 14, 10), tan).scale.set(1, 0.92, 0.95);
  const muzzle = part(headG, new THREE.SphereGeometry(0.055, 10, 8), cream, 0, -0.03, 0.08);
  muzzle.scale.set(1, 0.8, 1.2);
  part(headG, new THREE.SphereGeometry(0.018, 6, 5), dark, 0, -0.01, 0.145);
  for (const s of [-1, 1]) {
    const ear = part(headG, new THREE.ConeGeometry(0.035, 0.08, 4), tan, s * 0.055, 0.1, -0.005);
    ear.rotation.z = -s * 0.25;
    part(headG, new THREE.SphereGeometry(0.012, 6, 5), dark, s * 0.04, 0.025, 0.085);
    part(headG, new THREE.SphereGeometry(0.02, 6, 5), cream, s * 0.05, 0.035, 0.07).scale.set(1, 0.6, 1); // brow dots
  }
  dog.add(headG);
  part(dog, new THREE.TorusGeometry(0.075, 0.012, 5, 14), paint(0xd32f2f, 0.5), 0, 0.38, 0.22).rotation.x = Math.PI / 2 - 0.5; // collar
  const tail = part(dog, new THREE.TorusGeometry(0.055, 0.028, 6, 12, Math.PI * 1.6), tan, 0, 0.44, -0.2);
  tail.rotation.y = Math.PI / 2;
  for (const [x, z] of [[-0.07, 0.15], [0.07, 0.15], [-0.07, -0.15], [0.07, -0.15]]) {
    part(dog, new THREE.CapsuleGeometry(0.028, 0.14, 3, 6), tan, x, 0.11, z);
    part(dog, new THREE.SphereGeometry(0.03, 6, 5), cream, x, 0.025, z + 0.01);
  }
  return dog;
}

// ---- Instanced crowd -------------------------------------------------------
// One low-poly figure baked into two geometries: `shirt` (white, tinted per
// instance) and `rest` (vertex colours). Kept around 500 triangles because
// hundreds are drawn at once.

function colored(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}
function place(geometry, x, y, z, { sx = 1, sy = 1, sz = 1, rx = 0, rz = 0 } = {}) {
  geometry.scale(sx, sy, sz);
  geometry.rotateX(rx);
  geometry.rotateZ(rz);
  geometry.translate(x, y, z);
  return geometry;
}

export function crowdPersonGeometry() {
  const SKIN = 0xe3b58e, PANTS = 0x2b3440, SHOE = 0x1d1d1f, HAIR = 0x1c1712;
  const cap = (r, len, seg = 6) => new THREE.CapsuleGeometry(r, len, 1, seg);
  const shirt = mergeGeometries([
    colored(place(new THREE.CapsuleGeometry(0.15, 0.26, 2, 8), 0, 1.16, 0, { sx: 1.25, sz: 0.75 }), 0xffffff),
    colored(place(cap(0.052, 0.14), -0.215, 1.27, 0, { rz: -0.1 }), 0xffffff),
    colored(place(cap(0.052, 0.14), 0.215, 1.27, 0, { rz: 0.1 }), 0xffffff)
  ]);
  const rest = mergeGeometries([
    // Hips, legs, shoes
    colored(place(cap(0.13, 0.06, 8), 0, 0.88, 0, { sx: 1.25, sz: 0.82 }), PANTS),
    colored(place(cap(0.066, 0.66), -0.095, 0.47, 0), PANTS),
    colored(place(cap(0.066, 0.66), 0.095, 0.47, 0), PANTS),
    colored(place(new THREE.BoxGeometry(0.12, 0.08, 0.25), -0.095, 0.04, 0.04), SHOE),
    colored(place(new THREE.BoxGeometry(0.12, 0.08, 0.25), 0.095, 0.04, 0.04), SHOE),
    // Forearms (the rounded end reads as the hand)
    colored(place(cap(0.042, 0.3, 5), -0.235, 0.98, 0.02, { rz: -0.06 }), SKIN),
    colored(place(cap(0.042, 0.3, 5), 0.235, 0.98, 0.02, { rz: 0.06 }), SKIN),
    // Neck, head, hair
    colored(place(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6, 1, true), 0, 1.43, 0), SKIN),
    colored(place(new THREE.SphereGeometry(0.115, 9, 7), 0, 1.57, 0, { sx: 0.92, sy: 1.05 }), SKIN),
    colored(place(new THREE.SphereGeometry(0.124, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 1.585, -0.01, { sz: 1.05 }), HAIR)
  ]);
  return { shirt, rest };
}
