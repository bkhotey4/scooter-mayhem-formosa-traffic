import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, part, box, rod } from './StreetArt.js';
import { bakePlain } from './SidewalkModels.js';

// A road-works closure as a road crew sets one up: the motorised flag man in vest and helmet,
// a trailer-mounted arrow board, a works sign on an A-frame, water-filled barriers closing the
// end, and a taper of cones. The traffic system swings userData.flaggerArm, chases the three
// userData.arrowLeds groups and topples the six userData.cones (slalomCone_0..5).

function coneTemplate() {
  const g = new THREE.Group();
  const orange = paint(0xff5a00, 0.5), white = paint(0xf2f2ee, 0.35, 0.1), black = paint(0x1c1c1e, 0.85);
  box(g, 0.4, 0.04, 0.4, black, 0, 0.02, 0);
  // Body in bands: orange, white, orange, white, orange tip.
  const bands = [[0.04, 0.24, 0.15, 0.118, orange], [0.24, 0.36, 0.118, 0.098, white], [0.36, 0.48, 0.098, 0.079, orange], [0.48, 0.58, 0.079, 0.063, white], [0.58, 0.72, 0.063, 0.035, orange]];
  for (const [y0, y1, r0, r1, mat] of bands) part(g, new THREE.CylinderGeometry(r1, r0, y1 - y0, 10, 1, true), mat, 0, (y0 + y1) / 2, 0);
  part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10), orange, 0, 0.72, 0);
  bakePlain(g);
  return g;
}

function waterBarrier(parent, x, z, ry, colour) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  const mat = paint(colour, 0.55);
  box(g, 1.5, 0.3, 0.46, mat, 0, 0.15, 0);
  box(g, 1.5, 0.3, 0.3, mat, 0, 0.45, 0);
  box(g, 1.5, 0.22, 0.2, mat, 0, 0.71, 0);
  for (const sx of [-0.45, 0.45]) box(g, 0.34, 0.1, 0.48, paint(0x2a2a2a, 0.8), sx, 0.05, 0);   // fork slots
  box(g, 1.2, 0.07, 0.205, paint(0xf2f2ee, 0.35, 0.1), 0, 0.7, 0);                                // reflective strip
  return g;
}

export function createConstructionZoneModel(factory) {
  const group = new THREE.Group();
  group.name = 'constructionZone';
  const orange = paint(0xff6d00, 0.55), silver = paint(0xe6e8e8, 0.3, 0.4), black = paint(0x1d1d1f, 0.8);
  const yellow = paint(0xffd21f, 0.5), steel = paint(0x8d9499, 0.4, 0.7), navy = paint(0x25324a, 0.8);
  const skin = paint(0xe0b08e, 0.8), red = paint(0xd50000, 0.6);

  // 1. Motorised flag man: weighted base and post, a mannequin in navy overalls and a hi-vis vest.
  const dummy = new THREE.Group();
  dummy.name = 'flaggerDummy';
  group.add(dummy);
  box(dummy, 0.6, 0.1, 0.6, black, 0, 0.05, 0);
  box(dummy, 0.3, 0.22, 0.24, paint(0x4a5257, 0.6, 0.3), 0, 0.21, -0.14);            // motor box
  for (const sx of [-0.1, 0.1]) box(dummy, 0.15, 0.78, 0.17, navy, sx, 0.49, 0);     // legs
  box(dummy, 0.42, 0.56, 0.24, navy, 0, 1.16, 0);
  box(dummy, 0.44, 0.46, 0.26, orange, 0, 1.17, 0);                                   // vest
  for (const y of [1.05, 1.27]) box(dummy, 0.45, 0.06, 0.27, silver, 0, y, 0);
  for (const sx of [-0.12, 0.12]) box(dummy, 0.06, 0.46, 0.27, silver, sx, 1.17, 0);
  box(dummy, 0.11, 0.1, 0.11, skin, 0, 1.49, 0);
  part(dummy, new THREE.SphereGeometry(0.125, 12, 9), skin, 0, 1.63, 0);
  part(dummy, new THREE.SphereGeometry(0.14, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), yellow, 0, 1.66, 0);
  box(dummy, 0.3, 0.02, 0.36, yellow, 0, 1.665, 0.03);                                // helmet brim
  box(dummy, 0.2, 0.05, 0.02, black, 0, 1.63, 0.118);                                 // safety glasses
  box(dummy, 0.12, 0.5, 0.13, navy, -0.27, 1.15, 0);                                  // resting arm
  box(dummy, 0.1, 0.1, 0.11, skin, -0.27, 0.86, 0);

  const flagArm = new THREE.Group();
  flagArm.name = 'flaggerArm';
  flagArm.position.set(0.27, 1.38, 0);
  dummy.add(flagArm);
  box(flagArm, 0.12, 0.46, 0.13, navy, 0, -0.2, 0);
  box(flagArm, 0.13, 0.1, 0.14, orange, 0, -0.06, 0);
  box(flagArm, 0.1, 0.1, 0.11, skin, 0, -0.46, 0);
  rod(flagArm, [0, -0.46, -0.05], [0, -0.46, 0.85], 0.014, silver);
  box(flagArm, 0.012, 0.36, 0.46, red, 0, -0.63, 0.6);
  bakePlain(flagArm);

  // 2. Arrow board on a two-wheel trailer with stabiliser legs and a battery box.
  const trailer = new THREE.Group();
  trailer.name = 'arrowTrailer';
  trailer.position.set(0, 0, 3.5);
  group.add(trailer);
  box(trailer, 1.5, 0.1, 0.9, yellow, 0, 0.42, -0.25);
  box(trailer, 0.08, 0.08, 1.2, yellow, 0, 0.42, -1.25);                              // drawbar
  box(trailer, 0.12, 0.3, 0.12, steel, 0, 0.24, -1.8);
  for (const sx of [-0.82, 0.82]) {
    const wheel = part(trailer, new THREE.CylinderGeometry(0.26, 0.26, 0.16, 14), black, sx, 0.26, -0.25);
    wheel.rotation.z = Math.PI / 2;
    box(trailer, 0.2, 0.04, 0.62, yellow, sx, 0.56, -0.25);                           // mudguard
    rod(trailer, [sx * 0.8, 0.4, 0.16], [sx * 0.95, 0.02, 0.3], 0.025, steel);
  }
  box(trailer, 0.9, 0.36, 0.5, paint(0x4a5257, 0.6, 0.3), 0, 0.65, -0.3);             // battery box
  const solar = box(trailer, 1.0, 0.03, 0.6, paint(0x14294d, 0.25, 0.6), 0, 0.98, -0.42);
  solar.rotation.x = -0.25;
  for (const sx of [-0.5, 0.5]) box(trailer, 0.07, 1.7, 0.07, steel, sx, 1.3, 0);
  box(trailer, 1.9, 1.25, 0.1, black, 0, 1.75, 0);
  box(trailer, 1.98, 0.05, 0.14, yellow, 0, 2.4, 0);
  box(trailer, 1.98, 0.05, 0.14, yellow, 0, 1.1, 0);

  // 3. Works sign on an A-frame, and water-filled barriers closing the end behind the flag man.
  const frame = new THREE.Group();
  frame.position.set(1.05, 0, 1.6);
  frame.rotation.y = -0.18;
  group.add(frame);
  for (const sx of [-0.42, 0.42]) {
    rod(frame, [sx, 0, 0.3], [sx, 1.35, 0], 0.02, steel);
    rod(frame, [sx, 0, -0.3], [sx, 1.35, 0], 0.02, steel);
  }
  const board = box(frame, 0.95, 0.95, 0.03, yellow, 0, 0.85, 0.13);
  board.rotation.x = -0.21;
  box(frame, 0.6, 0.1, 0.36, paint(0x9b8a6a, 0.9), 0, 0.05, 0);                       // sandbag
  waterBarrier(group, -0.55, -1.5, 0.12, 0xff5a00);
  waterBarrier(group, 0.95, -1.62, -0.1, 0xf2f2ee);
  const beacon = paint(0x4a4a4a, 0.6);
  box(group, 0.1, 0.16, 0.1, beacon, -0.55, 0.9, -1.5);
  box(group, 0.1, 0.16, 0.1, beacon, 0.95, 0.9, -1.62);
  bakePlain(group, [flagArm]);

  // Lit parts: the arrow's amber lamps in three chase groups, barrier beacons, the sign face.
  const amber = new THREE.MeshStandardMaterial({ color: 0xffab00, emissive: 0xff8f00, emissiveIntensity: 2.5, roughness: 0.4 });
  const offsets = [[-0.5, -0.36], [-0.25, -0.18], [0, 0], [0.25, 0.18], [0.5, 0.36], [-0.5, 0.36], [-0.25, 0.18], [0.25, -0.18], [0.5, -0.36]];
  const arrowLeds = [0, 1, 2].map((k) => {
    const lamps = offsets.filter((_, i) => i % 3 === k).map(([ax, ay]) => {
      const lamp = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10);
      lamp.rotateX(Math.PI / 2);
      lamp.translate(ax, 1.75 + ay, 0.07);
      return lamp;
    });
    const mesh = new THREE.Mesh(mergeGeometries(lamps), amber);
    trailer.add(mesh);
    return mesh;
  });
  const beaconGlow = new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xff8f00, emissiveIntensity: 2.0, roughness: 0.4 });
  const tops = [[-0.55, -1.5], [0.95, -1.62]].map(([x, z]) => { const b = new THREE.BoxGeometry(0.12, 0.12, 0.12); b.translate(x, 1.04, z); return b; });
  group.add(new THREE.Mesh(mergeGeometries(tops), beaconGlow));
  if (factory?.createTextTexture) {
    const slot = '_roadWorksSign';
    const face = factory[slot] || (factory[slot] = new THREE.MeshStandardMaterial({
      map: factory.createTextTexture('道路施工', '#ffd21f', '#1b1b1b', 44, '車輛改道 減速慢行'), roughness: 0.6
    }));
    // The printed face sits just proud of the board, in a holder matching the A-frame.
    const holder = new THREE.Group();
    holder.position.copy(frame.position);
    holder.rotation.copy(frame.rotation);
    group.add(holder);
    const plate = part(holder, new THREE.PlaneGeometry(0.88, 0.88), face, 0, 0.855, 0.165);
    plate.rotation.x = -0.21;
    plate.castShadow = false;
  }

  // 4. Six cones in a staggered taper along +z. Each stays its own group so it can be knocked over.
  const template = coneTemplate();
  const cones = [];
  for (let c = 0; c < 6; c++) {
    const cone = new THREE.Group();
    cone.name = `slalomCone_${c}`;
    cone.position.set(c % 2 === 0 ? 0.35 : -0.35, 0, 5.0 + c * 3.8);
    template.children.forEach(m => cone.add(m.clone()));
    cone.userData = { knocked: false, rotX: 0, rotZ: 0 };
    group.add(cone);
    cones.push(cone);
  }
  group.userData = { type: 'construction', flaggerArm: flagArm, arrowLeds, cones };
  return group;
}
