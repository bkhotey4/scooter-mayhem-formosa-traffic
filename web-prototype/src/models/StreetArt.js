import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// A restrained enamel, cream, terracotta and jade palette shared by the street.
const palette = new Map();
export function paint(color, roughness = 0.65, metalness = 0) {
  const key = `${color}/${roughness}/${metalness}`;
  if (!palette.has(key)) palette.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return palette.get(key);
}
export function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function box(parent, w, h, d, material, x = 0, y = 0, z = 0, radius = 0) {
  return part(parent, radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d), material, x, y, z);
}
// Box for tiled walls: UVs run in metres (one texture repeat per `metres`), so
// tiles keep their real size on every face whatever the box measures.
export function tileBox(parent, w, h, d, material, x = 0, y = 0, z = 0, metres = 2) {
  const geometry = new THREE.BoxGeometry(w, h, d), uv = geometry.attributes.uv;
  // BoxGeometry faces, four vertices each: +x, -x, +y, -y, +z, -z.
  const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = spans[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * su / metres, uv.getY(i) * sv / metres);
  }
  return part(parent, geometry, material, x, y, z);
}
export function rod(parent, a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const mesh = part(parent, new THREE.CylinderGeometry(radius, radius, start.distanceTo(end), 8), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  return mesh;
}
export function sign(parent, factory, text, subtitle, w, h, x, y, z, bg = '#194f50') {
  box(parent, w + 0.12, h + 0.12, 0.15, paint(0xefe2c5), x, y, z);
  const texture = factory.createTextTexture(text, bg, '#fff2d4', 34, subtitle);
  const material = new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.65 });
  return part(parent, new THREE.PlaneGeometry(w, h), material, x, y, z + 0.081);
}

export function detailScooter(scooter, factory) {
  const m = factory.materials;
  // Rubber shoulders and machined brake discs; preserve wheel names and axes.
  for (const name of ['frontWheel', 'rearWheel']) {
    const wheel = scooter.getObjectByName(name);
    for (const side of [-1, 1]) {
      const shoulder = part(wheel, new THREE.TorusGeometry(0.193, 0.047, 8, 24), m.tireRubber, side * 0.045);
      shoulder.rotation.y = Math.PI / 2;
      const disc = part(wheel, new THREE.CylinderGeometry(0.12, 0.12, 0.014, 24), paint(0x8b9a9d, 0.3, 0.8), side * 0.08);
      disc.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5;
        const spoke = box(wheel, 0.018, 0.025, 0.22, m.chrome, side * 0.075);
        spoke.rotation.x = angle;
      }
    }
  }
  for (const side of [-1, 1]) {
    rod(scooter, [side * 0.095, 0.26, 0.7], [side * 0.095, 0.68, 0.53], 0.025, m.chrome);
    rod(scooter, [side * 0.22, 0.25, -0.58], [side * 0.22, 0.62, -0.35], 0.026, m.chrome);
    for (let i = 0; i < 6; i++) {
      const spring = part(scooter, new THREE.TorusGeometry(0.043, 0.012, 5, 10), paint(0xe0ac53, 0.35, 0.5), side * 0.22, 0.34 + i * 0.037, -0.53 + i * 0.023);
      spring.rotation.x = Math.PI / 2 - 0.55;
    }
    box(scooter, 0.015, 0.07, 0.55, paint(0xf1e7cd), side * 0.258, 0.58, -0.25, 0.006);
  }
  const fender = part(scooter, new THREE.SphereGeometry(0.29, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.scooterBodyTeal, 0, 0.28, 0.7);
  fender.scale.set(0.38, 1, 1);
  fender.name = 'scooterFender';
  const visor = part(scooter.getObjectByName('rider'), new THREE.SphereGeometry(0.163, 20, 12, 0, Math.PI, Math.PI * 0.28, Math.PI * 0.34), m.glassTinted, 0, 0.63, 0.11);
  visor.scale.z = 1.08;
  const phone = new THREE.Group();
  phone.position.set(0.16, 1.12, 0.44);
  phone.rotation.x = -0.45;
  box(phone, 0.09, 0.16, 0.025, m.blackPlastic, 0, 0, 0, 0.012);
  box(phone, 0.071, 0.125, 0.004, m.neonCyan, 0, 0, -0.015);
  scooter.add(phone);
  const plate = sign(scooter, factory, 'FMS-125', '', 0.24, 0.12, 0, 0.47, -0.8, '#e9e2cb');
  plate.rotation.y = Math.PI;
  scooter.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

// 攤車: a stainless cart on small wheels with a glass case, a lit signboard,
// a striped awning on four posts, the gas cylinder beside it and stools in front.
export function createFoodStall(factory, title, color = 0xb65240) {
  const g = new THREE.Group(), steel = paint(0xb7bdbd, 0.32, 0.7), dark = paint(0x555c5c, 0.5, 0.5), cream = paint(0xf1e7d0, 0.8);
  const tone = paint(color, 0.8), glass = paint(0xcfe3e6, 0.15, 0.3), rubber = paint(0x222524, 0.9);
  const quiet = (mesh) => { mesh.castShadow = false; return mesh; };
  // Cart body: steel counter over a painted skirt, on a tube frame.
  box(g, 2.4, 0.06, 1.1, steel, 0, 1.0, 0);
  box(g, 2.36, 0.5, 1.06, steel, 0, 0.72, 0);
  quiet(box(g, 2.38, 0.34, 0.02, tone, 0, 0.72, 0.535));
  box(g, 2.3, 0.04, 1.0, dark, 0, 0.3, 0);
  for (const x of [-1.12, 1.12]) for (const z of [-0.46, 0.46]) {
    quiet(box(g, 0.05, 0.36, 0.05, dark, x, 0.34, z));
    const wheel = part(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), rubber, x, 0.1, z);
    wheel.rotation.z = Math.PI / 2;
  }
  // Glass case on the customer's side, trays and a pot behind it.
  quiet(box(g, 1.3, 0.5, 0.02, glass, -0.45, 1.28, 0.5));
  quiet(box(g, 1.3, 0.02, 0.5, glass, -0.45, 1.53, 0.26));
  for (const x of [-1.1, 0.2]) quiet(box(g, 0.02, 0.5, 0.5, glass, x, 1.28, 0.26));
  const foods = [0xc9833c, 0xe3b86a, 0x9a5a34];
  for (let i = 0; i < 3; i++) {
    quiet(box(g, 0.36, 0.05, 0.3, steel, -0.86 + i * 0.41, 1.06, 0.26));
    quiet(box(g, 0.3, 0.07, 0.24, paint(foods[i], 0.8), -0.86 + i * 0.41, 1.1, 0.26));
  }
  part(g, new THREE.CylinderGeometry(0.26, 0.24, 0.34, 12), steel, 0.72, 1.2, 0.05);
  quiet(part(g, new THREE.CylinderGeometry(0.27, 0.27, 0.03, 12), dark, 0.72, 1.385, 0.05));
  quiet(box(g, 0.5, 0.03, 0.34, paint(0xd9c9a3, 0.8), 0.1, 1.045, -0.3));   // chopping board
  // Awning posts, striped canvas sloping to the front, lit signboard under its edge.
  for (const x of [-1.17, 1.17]) for (const z of [-0.52, 0.52]) rod(g, [x, 1.0, z], [x, 2.45 - (z > 0 ? 0.18 : 0), z], 0.02, dark);
  for (let i = 0; i < 8; i++) {
    const strip = quiet(box(g, 0.34, 0.03, 1.7, i % 2 ? cream : tone, -1.19 + i * 0.34, 2.42, 0.1));
    strip.rotation.x = 0.13;
  }
  for (let i = 0; i < 8; i++) quiet(box(g, 0.34, 0.16, 0.02, i % 2 ? cream : tone, -1.19 + i * 0.34, 2.24, 0.94));
  sign(g, factory, title, '現做・在地好味', 2.2, 0.46, 0, 1.98, 0.56, `#${color.toString(16).padStart(6, '0')}`);
  part(g, new THREE.SphereGeometry(0.06, 8, 6), factory.materials.windowWarm, 0.5, 2.1, 0.1);
  // Gas cylinder, bucket and two stools.
  part(g, new THREE.CylinderGeometry(0.16, 0.16, 0.6, 10), paint(0x8a9296, 0.5, 0.4), 1.45, 0.3, -0.3);
  quiet(part(g, new THREE.CylinderGeometry(0.07, 0.1, 0.12, 8), paint(0x8a9296, 0.5, 0.4), 1.45, 0.66, -0.3));
  part(g, new THREE.CylinderGeometry(0.17, 0.14, 0.3, 10), paint(0x3f6fb0, 0.7), -1.45, 0.15, -0.3);
  for (const x of [-0.5, 0.45]) {
    part(g, new THREE.CylinderGeometry(0.15, 0.15, 0.04, 10), paint(0xc8382e, 0.6), x, 0.44, 1.05);
    quiet(part(g, new THREE.CylinderGeometry(0.11, 0.15, 0.42, 6, 1, true), paint(0xc8382e, 0.6), x, 0.21, 1.05));
  }
  return g;
}

export function createLantern() {
  const g = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({ color: 0xdf5941, emissive: 0xe85222, emissiveIntensity: 0.45, roughness: 0.65 });
  part(g, new THREE.SphereGeometry(0.29, 12, 10), glow).scale.y = 1.18;
  for (const y of [-0.32, 0.32]) part(g, new THREE.CylinderGeometry(0.12, 0.12, 0.07, 12), paint(0xd7ae55), 0, y);
  rod(g, [0, -0.35, 0], [0, -0.65, 0], 0.025, paint(0xd7ae55));
  return g;
}

export function createTempleGate(factory) {
  const g = new THREE.Group(), red = paint(0xa94536), roof = paint(0x375e5b), gold = paint(0xd5ac57, 0.4, 0.3);
  for (const x of [-6.5, 6.5]) {
    part(g, new THREE.CylinderGeometry(0.35, 0.42, 6.5, 12), red, x, 3.25);
    box(g, 1, 0.5, 1, paint(0xb8b5a5), x, 0.3, 0);
  }
  box(g, 14, 0.65, 1.1, red, 0, 6.15);
  for (let tier = 0; tier < 2; tier++) {
    const width = 16 - tier * 2;
    box(g, width, 0.27, 2.1 - tier * 0.35, roof, 0, 6.65 + tier * 0.75);
    for (const side of [-1, 1]) {
      const tip = box(g, 1.5, 0.22, 2.1 - tier * 0.35, roof, side * (width / 2 - 0.35), 6.92 + tier * 0.75);
      tip.rotation.z = side * 0.38;
    }
    rod(g, [-width / 2, 6.8 + tier * 0.75, 1], [width / 2, 6.8 + tier * 0.75, 1], 0.04, gold);
  }
  sign(g, factory, '福爾摩沙夜市', '廟埕好食・平安慢行', 4.6, 1.2, 0, 5.7, 0.62, '#793d32');
  for (const x of [-4.5, -2.8, 2.8, 4.5]) { const l = createLantern(); l.position.set(x, 5.25, 0); g.add(l); }
  return g;
}
