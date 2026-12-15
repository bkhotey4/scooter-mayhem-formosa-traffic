import * as THREE from 'three';
import { paint, part, rod } from './StreetArt.js';
import { bodyShell } from './VehicleModels.js';
import { box, cached } from './TrafficModels.js';
import { createStreetPedestrian } from './PeopleModels.js';
import { flattenRigid } from './Flatten.js';

// Street characters: the stray 土狗, the box cat, the citizen snitch, the
// trackside photographer and the bus-stop shelter. Shared paint() materials,
// names the game toggles or animates are kept.

// Curved tail as a tube along a few points, pivoting at the origin.
function tailTube(points, radius, key) {
  return cached(key, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 12, radius, 6));
}

// Formosan mountain dog: lean black body, white chest V, sickle tail.
export function createBlackDogModel(factory) {
  const dog = new THREE.Group();
  dog.userData = { type: 'dog', state: 'idle', barkTimer: 0 };
  const fur = paint(0x16181b, 0.78), white = paint(0xf2f2ee, 0.8), nose = paint(0x0b0b0b, 0.4), tongue = paint(0xe57a8a, 0.5);
  const amber = paint(0xc98a1b, 0.3, 0.1);

  // Deep chest, tucked waist.
  part(dog, bodyShell([[-0.3, 0.07, 0.36, 0.5], [-0.22, 0.1, 0.33, 0.55], [0.0, 0.1, 0.36, 0.56], [0.18, 0.12, 0.3, 0.58], [0.3, 0.1, 0.36, 0.6]], 12), fur);
  const blaze = part(dog, bodyShell([[0.22, 0.085, 0.32, 0.5], [0.3, 0.075, 0.36, 0.56], [0.33, 0.04, 0.42, 0.56]], 8), white);
  blaze.name = 'dogChestBlaze';
  // Neck and head.
  rod(dog, [0, 0.52, 0.26], [0, 0.66, 0.36], 0.065, fur);
  part(dog, cached('dogSkull', () => new THREE.SphereGeometry(0.085, 12, 10)), fur, 0, 0.7, 0.39).scale.set(1, 0.95, 1.1);
  part(dog, bodyShell([[0.43, 0.05, 0.63, 0.72], [0.5, 0.04, 0.64, 0.7], [0.56, 0.03, 0.65, 0.69]], 8), fur);
  part(dog, cached('dogNose', () => new THREE.SphereGeometry(0.018, 8, 6)), nose, 0, 0.69, 0.565);
  box(dog, 0.03, 0.006, 0.06, tongue, 0, 0.635, 0.53);
  for (const sx of [-1, 1]) {
    const ear = part(dog, cached('dogEar', () => new THREE.ConeGeometry(0.03, 0.1, 4)), fur, sx * 0.045, 0.8, 0.37);
    ear.rotation.z = -sx * 0.25; ear.scale.z = 0.5;
    part(dog, cached('dogEye', () => new THREE.SphereGeometry(0.012, 6, 5)), amber, sx * 0.036, 0.72, 0.46);
  }
  // Legs: thin rods, a bend at the hock, small paws.
  for (const sx of [-1, 1]) {
    rod(dog, [sx * 0.065, 0.42, 0.22], [sx * 0.065, 0.2, 0.24], 0.032, fur);
    rod(dog, [sx * 0.065, 0.2, 0.24], [sx * 0.065, 0.03, 0.25], 0.022, fur);
    box(dog, 0.045, 0.03, 0.07, fur, sx * 0.065, 0.015, 0.27);
    rod(dog, [sx * 0.06, 0.44, -0.22], [sx * 0.06, 0.26, -0.3], 0.038, fur);
    rod(dog, [sx * 0.06, 0.26, -0.3], [sx * 0.06, 0.03, -0.26], 0.022, fur);
    box(dog, 0.045, 0.03, 0.07, fur, sx * 0.06, 0.015, -0.24);
  }
  // Red collar.
  const collar = part(dog, cached('dogCollar', () => new THREE.TorusGeometry(0.068, 0.012, 4, 14)), paint(0xc62828, 0.5), 0, 0.6, 0.31);
  collar.rotation.x = 1.0;
  // Sickle tail, wagged about its base by TrafficSystem (rotation.z).
  const tail = new THREE.Group(); tail.name = 'tail'; tail.position.set(0, 0.52, -0.3);
  part(tail, tailTube([[0, 0, 0], [0, 0.1, -0.06], [0, 0.2, -0.04], [0, 0.24, 0.04]], 0.022, 'dogTail'), fur);
  dog.add(tail);
  return dog;
}

// Ginger cat loafing on a cardboard box.
export function createStreetCatModel(factory) {
  const group = new THREE.Group();
  group.name = 'streetCat';
  group.userData = { type: 'streetCat' };
  const card = paint(0xb08a5a, 0.85), ginger = paint(0xe0812f, 0.75), stripe = paint(0xb85d1a, 0.75), white = paint(0xf6f1e7, 0.8);
  const pinkM = paint(0xf2a0a8, 0.5), eyeM = paint(0x9ccc3a, 0.25, 0.1), dark = paint(0x1a1a1a, 0.4);

  box(group, 0.52, 0.26, 0.42, card, 0, 0.13, 0);
  for (const sx of [-1, 1]) {
    const flap = box(group, 0.26, 0.01, 0.4, card, sx * 0.38, 0.27, 0);
    flap.rotation.z = sx * 0.45;
  }
  box(group, 0.53, 0.02, 0.06, paint(0xc9a46a, 0.5), 0, 0.26, 0);
  const stamp = factory._catStamp || (factory._catStamp = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('愛文芒果', '#b08a5a', '#c62828', 30, '台南玉井') }));
  for (const sx of [-1, 1]) {
    const s = part(group, cached('catStamp', () => new THREE.PlaneGeometry(0.3, 0.15)), stamp, sx * 0.262, 0.13, 0);
    s.rotation.y = sx * Math.PI / 2;
  }

  const cat = new THREE.Group(); cat.name = 'catBody'; cat.position.set(0, 0.26, 0);
  // Loaf body with stripes, white bib and tucked paws.
  part(cat, bodyShell([[-0.16, 0.06, 0.0, 0.12], [-0.12, 0.1, 0.0, 0.16], [0.06, 0.11, 0.0, 0.17], [0.13, 0.08, 0.0, 0.15]], 12), ginger);
  for (let i = 0; i < 3; i++) {
    const st = part(cat, cached('catStripe', () => new THREE.TorusGeometry(0.1, 0.012, 4, 12, Math.PI)), stripe, 0, 0.065, -0.08 + i * 0.07);
    st.scale.set(1.05, 1.0, 1);
  }
  part(cat, cached('catBib', () => new THREE.SphereGeometry(0.06, 10, 8)), white, 0, 0.07, 0.12).scale.set(1.2, 1, 0.6);
  for (const sx of [-1, 1]) part(cat, cached('catPaw', () => new THREE.SphereGeometry(0.03, 8, 6)), white, sx * 0.045, 0.02, 0.15).scale.set(1, 0.7, 1.4);
  // Head: round skull, cheeks, ears, eyes, nose and whiskers.
  const head = part(cat, cached('catHead', () => new THREE.SphereGeometry(0.075, 14, 12)), ginger, 0, 0.19, 0.13);
  head.scale.set(1.15, 0.95, 1);
  part(cat, cached('catMuzzle', () => new THREE.SphereGeometry(0.035, 10, 8)), white, 0, 0.165, 0.19).scale.set(1.3, 0.8, 0.8);
  part(cat, cached('catNose', () => new THREE.SphereGeometry(0.009, 6, 5)), pinkM, 0, 0.18, 0.212);
  for (const sx of [-1, 1]) {
    const ear = part(cat, cached('catEar', () => new THREE.ConeGeometry(0.03, 0.06, 4)), ginger, sx * 0.05, 0.26, 0.12);
    ear.rotation.z = -sx * 0.3;
    const inner = part(cat, cached('catEarIn', () => new THREE.ConeGeometry(0.018, 0.04, 4)), pinkM, sx * 0.05, 0.255, 0.128);
    inner.rotation.z = -sx * 0.3;
    part(cat, cached('catEye', () => new THREE.SphereGeometry(0.014, 8, 6)), eyeM, sx * 0.03, 0.2, 0.198);
    box(cat, 0.004, 0.018, 0.004, dark, sx * 0.03, 0.2, 0.211);
    for (const dy of [-0.004, 0.006]) rod(cat, [sx * 0.025, 0.17 + dy, 0.2], [sx * 0.1, 0.17 + dy * 3, 0.205], 0.0015, white);
  }
  group.add(cat);
  // Tail curls round the side; swished by TrafficSystem (rotation.z).
  const tailGroup = new THREE.Group(); tailGroup.name = 'catTail'; tailGroup.position.set(0, 0.28, -0.15);
  part(tailGroup, tailTube([[0, 0, 0], [0.08, 0.0, -0.04], [0.15, 0.01, 0.04], [0.15, 0.02, 0.14]], 0.018, 'catTailTube'), ginger);
  group.add(tailGroup);
  return group;
}

// Crouched figure with a pivoting torso. Positions are in metres from the feet.
function crouchedFigure(g, skin, { vest, pants, shoes, hat }) {
  for (const sx of [-1, 1]) {
    rod(g, [sx * 0.1, 0.58, -0.05], [sx * 0.11, 0.34, 0.16], 0.07, pants);
    rod(g, [sx * 0.11, 0.34, 0.16], [sx * 0.1, 0.06, 0.06], 0.055, pants);
    box(g, 0.11, 0.07, 0.24, shoes, sx * 0.1, 0.035, 0.1, 0.03);
  }
  part(g, cached('cfHip', () => new THREE.SphereGeometry(0.15, 12, 8)), pants, 0, 0.6, -0.05).scale.set(1.15, 0.7, 1);
  const torso = part(g, cached('cfTorso', () => new THREE.CapsuleGeometry(0.15, 0.28, 4, 12)), vest, 0, 0.86, 0.02);
  torso.scale.set(1.15, 1, 0.82); torso.rotation.x = 0.3;
  part(g, cached('cfNeck', () => new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8)), skin, 0, 1.1, 0.1);
  part(g, cached('cfHead', () => new THREE.SphereGeometry(0.105, 14, 12)), skin, 0, 1.2, 0.14);
  if (hat) hat();
}

// Citizen snitch crouched behind a green Taipower box with a telephoto camera.
export function createCitizenSnitchModel(factory) {
  const m = factory.materials;
  const snitch = new THREE.Group();
  snitch.userData = { type: 'snitch', flashTimer: 0 };
  const concrete = paint(0x9e9e9e, 0.9), green = paint(0x2f5d45, 0.55, 0.25), greenDark = paint(0x1f4030, 0.6, 0.2);

  const boxGroup = new THREE.Group(); boxGroup.name = 'taipowerBox'; boxGroup.position.set(-0.48, 0, 0.1);
  box(boxGroup, 0.68, 0.16, 0.58, concrete, 0, 0.08, 0);
  box(boxGroup, 0.58, 0.88, 0.48, green, 0, 0.6, 0, 0.02);
  box(boxGroup, 0.64, 0.05, 0.54, greenDark, 0, 1.06, 0, 0.015);
  for (const sx of [-1, 1]) {
    box(boxGroup, 0.27, 0.8, 0.01, greenDark, sx * 0.14, 0.6, 0.245);   // twin doors
    box(boxGroup, 0.02, 0.06, 0.02, m.chrome, sx * 0.03, 0.62, 0.255);
  }
  for (let i = 0; i < 4; i++) box(boxGroup, 0.01, 0.02, 0.3, greenDark, 0.295, 0.85 - i * 0.05, 0);  // vents
  const hazard = factory._hazardPlate || (factory._hazardPlate = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('⚡ 有電危險', '#fbc02d', '#b71c1c', 28, '小心感電'), roughness: 0.4 }));
  part(boxGroup, cached('hazPlate', () => new THREE.PlaneGeometry(0.22, 0.16)), hazard, 0.14, 0.78, 0.252);
  // Stickers and posters slapped on the box.
  box(boxGroup, 0.12, 0.16, 0.005, paint(0xf2f2ee, 0.6), -0.14, 0.45, 0.252);
  box(boxGroup, 0.08, 0.1, 0.005, paint(0xf06292, 0.6), -0.12, 0.75, 0.252);
  snitch.add(boxGroup);

  const person = new THREE.Group(); person.name = 'snitchPerson'; person.position.set(0.12, 0, 0);
  const vest = paint(0xff6d00, 0.5), reflect = paint(0xd4ff3d, 0.4), skin = m.skin, lensWhite = paint(0xf2f2ee, 0.3);
  crouchedFigure(person, skin, {
    vest, pants: paint(0x37474f, 0.8), shoes: paint(0x263238, 0.6),
    hat: () => {
      part(person, cached('bucketTop', () => new THREE.CylinderGeometry(0.11, 0.12, 0.09, 14)), paint(0x6d5a3e, 0.85), 0, 1.3, 0.14);
      part(person, cached('bucketBrim', () => new THREE.CylinderGeometry(0.2, 0.2, 0.015, 16)), paint(0x6d5a3e, 0.85), 0, 1.26, 0.14);
    }
  });
  const band = part(person, cached('vestBand', () => new THREE.CylinderGeometry(0.175, 0.175, 0.05, 14, 1, true)), reflect, 0, 0.86, 0.02);
  band.scale.set(1.0, 1, 0.82); band.rotation.x = 0.3;
  // Arms raise the camera to the eye.
  for (const sx of [-1, 1]) {
    rod(person, [sx * 0.17, 1.0, 0.06], [sx * 0.12, 0.92, 0.28], 0.045, vest);
    rod(person, [sx * 0.12, 0.92, 0.28], [sx * 0.07, 1.08, 0.36], 0.035, skin);
  }
  box(person, 0.18, 0.13, 0.1, m.blackPlastic, 0, 1.12, 0.33, 0.02);
  const lens = part(person, cached('snLens', () => new THREE.CylinderGeometry(0.06, 0.07, 0.28, 14)), lensWhite, 0, 1.12, 0.5);
  lens.rotation.x = Math.PI / 2;
  const hood = part(person, cached('snHood', () => new THREE.CylinderGeometry(0.082, 0.068, 0.08, 14)), m.blackPlastic, 0, 1.12, 0.67);
  hood.rotation.x = Math.PI / 2;
  const ring = part(person, cached('snRing', () => new THREE.TorusGeometry(0.068, 0.008, 4, 14)), paint(0xc62828, 0.4), 0, 1.12, 0.58);
  ring.castShadow = false;
  const recLed = new THREE.Mesh(cached('snLed', () => new THREE.SphereGeometry(0.02, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
  recLed.name = 'snitchRecLed'; recLed.position.set(0.07, 1.2, 0.33);
  person.add(recLed);
  const flashBulb = new THREE.Mesh(cached('snFlash', () => new THREE.SphereGeometry(0.05, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xffffff, visible: false }));
  flashBulb.position.set(-0.05, 1.22, 0.36); flashBulb.name = 'flashBulb';
  person.add(flashBulb);
  // Yellow citation notepad tucked under the left arm.
  const pad = new THREE.Group(); pad.name = 'snitchNotepad'; pad.position.set(-0.22, 0.8, 0.12); pad.rotation.set(0.2, 0.4, -0.3);
  box(pad, 0.14, 0.2, 0.02, paint(0x5d4037, 0.7));
  box(pad, 0.12, 0.18, 0.022, paint(0xffeb3b, 0.7));
  person.add(pad);
  snitch.add(person);
  return snitch;
}

// 追焦大砲手: seated on a folding chair behind a tripod-mounted white lens.
export function createTracksidePhotographerModel(factory) {
  const m = factory.materials;
  const group = new THREE.Group();
  group.userData = { type: 'photographer' };
  const blue = paint(0x0277bd, 0.8), frame = paint(0x2b3133, 0.4, 0.6), dark = paint(0x263238, 0.75), skin = m.skin;
  const pants = paint(0x5d6b4f, 0.85), lensWhite = paint(0xf2f2ee, 0.3);

  // Folding camp chair: X legs, fabric seat and back, cup holder.
  for (const sx of [-1, 1]) {
    rod(group, [sx * 0.24, 0.02, -0.22], [sx * 0.24, 0.45, 0.2], 0.014, frame);
    rod(group, [sx * 0.24, 0.02, 0.2], [sx * 0.24, 0.45, -0.22], 0.014, frame);
    rod(group, [sx * 0.24, 0.45, -0.22], [sx * 0.24, 0.9, -0.28], 0.014, frame);
  }
  box(group, 0.48, 0.03, 0.44, blue, 0, 0.44, 0, 0.01);
  box(group, 0.48, 0.42, 0.02, blue, 0, 0.68, -0.25);
  // Seated photographer leaning toward the camera.
  part(group, cached('phHip', () => new THREE.SphereGeometry(0.16, 12, 8)), pants, 0, 0.52, -0.02).scale.set(1.1, 0.6, 1.05);
  for (const sx of [-1, 1]) {
    rod(group, [sx * 0.1, 0.5, 0.0], [sx * 0.12, 0.5, 0.3], 0.068, pants);
    rod(group, [sx * 0.12, 0.5, 0.3], [sx * 0.12, 0.08, 0.34], 0.052, pants);
    box(group, 0.11, 0.07, 0.24, dark, sx * 0.12, 0.035, 0.4, 0.03);
  }
  const torso = part(group, cached('phTorso', () => new THREE.CapsuleGeometry(0.16, 0.26, 4, 12)), dark, 0, 0.82, 0.04);
  torso.scale.set(1.15, 1, 0.85); torso.rotation.x = 0.25;
  // Photo vest with pockets.
  for (const sx of [-1, 1]) for (const y of [0.74, 0.88]) box(group, 0.1, 0.08, 0.03, paint(0x7a8a6a, 0.85), sx * 0.09, y, 0.18 + (0.88 - y) * 0.1);
  part(group, cached('phNeck', () => new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8)), skin, 0, 1.06, 0.12);
  part(group, cached('phHead', () => new THREE.SphereGeometry(0.105, 14, 12)), skin, 0, 1.16, 0.15);
  // Backwards red cap.
  part(group, cached('phCap', () => new THREE.SphereGeometry(0.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)), paint(0xc62828, 0.6), 0, 1.19, 0.14);
  box(group, 0.16, 0.015, 0.1, paint(0xc62828, 0.6), 0, 1.2, 0.02);
  for (const sx of [-1, 1]) {
    rod(group, [sx * 0.17, 0.95, 0.08], [sx * 0.15, 0.85, 0.3], 0.045, dark);
    rod(group, [sx * 0.15, 0.85, 0.3], [sx * 0.08, 1.1, 0.36], 0.035, skin);
  }
  // Tripod with three splayed legs and a head.
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 2;
    rod(group, [0, 0.95, 0.55], [Math.cos(a) * 0.3, 0.0, 0.55 + Math.sin(a) * 0.3], 0.014, frame);
  }
  rod(group, [0, 0.95, 0.55], [0, 1.02, 0.55], 0.03, frame);
  // Camera body, speedlite and the white bazooka lens.
  box(group, 0.22, 0.17, 0.13, m.blackPlastic, 0, 1.12, 0.36, 0.02);
  box(group, 0.08, 0.12, 0.08, m.blackPlastic, 0, 1.26, 0.36, 0.01);
  box(group, 0.1, 0.06, 0.04, paint(0xf2f2ee, 0.2), 0, 1.33, 0.39);
  const lens = part(group, cached('phLens', () => new THREE.CylinderGeometry(0.11, 0.13, 0.5, 16)), lensWhite, 0, 1.1, 0.66);
  lens.rotation.x = Math.PI / 2;
  const hood = part(group, cached('phHood', () => new THREE.CylinderGeometry(0.14, 0.125, 0.14, 16)), lensWhite, 0, 1.1, 0.96);
  hood.rotation.x = Math.PI / 2;
  const ring = part(group, cached('phRing', () => new THREE.TorusGeometry(0.13, 0.012, 4, 16)), paint(0xc62828, 0.4), 0, 1.1, 0.82);
  ring.castShadow = false;
  const foot = box(group, 0.06, 0.08, 0.08, m.blackPlastic, 0, 1.0, 0.6);
  foot.castShadow = false;
  const flashBulb = new THREE.Mesh(cached('phFlash', () => new THREE.SphereGeometry(0.08, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xffffff, visible: false }));
  flashBulb.name = 'flashBulb'; flashBulb.position.set(0, 1.3, 0.43);
  group.add(flashBulb);
  // Red cooler with a bubble-tea cup on the lid.
  box(group, 0.35, 0.3, 0.45, paint(0xd32f2f, 0.5), 0.45, 0.15, 0.1, 0.03);
  box(group, 0.37, 0.04, 0.47, paint(0xf2f2ee, 0.5), 0.45, 0.31, 0.1, 0.01);
  part(group, cached('phCup', () => new THREE.CylinderGeometry(0.04, 0.032, 0.13, 10)), paint(0xe8d5b5, 0.3), 0.45, 0.4, 0.15);
  rod(group, [0.45, 0.46, 0.15], [0.46, 0.56, 0.14], 0.007, paint(0x2b2b2b, 0.5));
  return group;
}

// Smart bus-stop shelter: glass canopy, ad panel, perforated bench, LED board
// and an auntie waiting with her umbrella.
export function createBusStopShelterModel(factory) {
  const group = new THREE.Group();
  group.name = 'busStopShelter';
  group.userData = { type: 'busStop', approached: false };
  const steel = paint(0x2f3b40, 0.35, 0.7), glass = paint(0x6fa6a8, 0.1, 0.3), silver = paint(0xb0bec5, 0.25, 0.75);

  for (const px of [-1.8, 1.8]) {
    rod(group, [px, 0, -0.6], [px, 2.62, -0.6], 0.06, steel);
    rod(group, [px, 2.55, -0.6], [px, 2.62, 0.75], 0.05, steel);
  }
  rod(group, [-1.85, 2.62, 0.75], [1.85, 2.62, 0.75], 0.04, steel);
  rod(group, [-1.85, 2.62, -0.6], [1.85, 2.62, -0.6], 0.06, steel);
  const canopy = box(group, 4.2, 0.04, 1.6, glass, 0, 2.66, 0);
  canopy.castShadow = false;
  box(group, 4.2, 0.18, 0.06, steel, 0, 2.6, 0.78);                          // fascia
  // Back glass with route map panel.
  const back = box(group, 3.6, 1.7, 0.03, glass, 0, 1.15, -0.62);
  back.castShadow = false;
  const ad = factory._busAd || (factory._busAd = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('公車路線圖', '#0d47a1', '#ffffff', 30, '307・299・262・藍2'), emissive: 0xffffff, emissiveIntensity: 0.2
  }));
  box(group, 1.0, 1.4, 0.06, steel, -1.3, 1.1, -0.62);
  part(group, cached('busAdPanel', () => new THREE.PlaneGeometry(0.9, 1.3)), ad, -1.3, 1.1, -0.585);
  // Perforated steel bench on two legs.
  box(group, 2.4, 0.05, 0.42, silver, 0, 0.45, -0.4, 0.01);
  for (let i = 0; i < 8; i++) box(group, 0.08, 0.052, 0.3, steel, -1.05 + i * 0.3, 0.45, -0.4);
  for (const x of [-1.0, 1.0]) box(group, 0.06, 0.45, 0.32, steel, x, 0.22, -0.42);

  const ledTex = factory._busLedMaterial || (factory._busLedMaterial = new THREE.MeshStandardMaterial({
    map: factory.createTextTexture('307 往板橋 即將進站', '#000000', '#ffd600', 28, '299 往輔大 3分'), emissive: 0xffd600, emissiveIntensity: 0.6
  }));
  const ledScreen = new THREE.Mesh(cached('busLed', () => new THREE.BoxGeometry(1.4, 0.38, 0.08)), ledTex);
  ledScreen.name = 'busDynamicLed'; ledScreen.position.set(0, 2.2, -0.55);
  group.add(ledScreen);
  box(group, 1.5, 0.46, 0.06, steel, 0, 2.2, -0.6);
  // Bus stop pole sign at the kerb.
  rod(group, [1.6, 0, 0.7], [1.6, 2.3, 0.7], 0.03, steel);
  const stopSign = factory._busStopSign || (factory._busStopSign = new THREE.MeshStandardMaterial({ map: factory.createTextTexture('公車站', '#1565c0', '#ffffff', 34, 'BUS STOP') }));
  box(group, 0.5, 0.32, 0.03, paint(0x1565c0, 0.4), 1.6, 2.15, 0.7);
  part(group, cached('busStopFace', () => new THREE.PlaneGeometry(0.46, 0.28)), stopSign, 1.6, 2.15, 0.717);

  // Waiting auntie with umbrella, merged into a few meshes (she never walks).
  const passenger = createStreetPedestrian(factory, 0);
  passenger.name = 'shelterPassenger';
  passenger.userData = {};
  passenger.position.set(0.8, 0, -0.1);
  passenger.rotation.y = 0.3;
  flattenRigid(passenger);
  group.add(passenger);
  return group;
}
