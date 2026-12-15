// Temple-fair troupes: Guan Jiang Shou generals and the lion dance on high poles.
// Each troupe is baked to a few vertex-coloured meshes; only the parts the
// traffic code moves stay as separate groups.
import * as THREE from 'three';
import { paint, part, box, rod } from './StreetArt.js';
import { cached } from './TrafficModels.js';
import { bakePlain } from './SidewalkModels.js';
import { shopCyl as cyl, shopBall as ball, shopBoard as board, shopSign as signMaterial, steel, dark, white, wood } from './ShopModels.js';

const SKIN = 0xe2b594, GOLD = () => paint(0xe2b53a, 0.3, 0.7);

// A standing person facing +Z. `hands` are the two hand positions in the
// figure's own frame; `face` paints the head (generals wear face paint).
export function performer(parent, { x = 0, z = 0, ry = 0, top, pants, hands = [[-0.26, 0.95, 0.05], [0.26, 0.95, 0.05]], stance = 0.11, face = SKIN, hair = true, sash }) {
  const p = new THREE.Group();
  p.position.set(x, 0, z);
  p.rotation.y = ry;
  const t = paint(top, 0.75), b = paint(pants, 0.75), skin = paint(SKIN, 0.7);
  for (const s of [-1, 1]) { rod(p, [s * 0.09, 0.88, 0], [s * stance, 0.07, 0], 0.07, b); box(p, 0.1, 0.07, 0.24, dark(), s * stance, 0.035, 0.04); }
  ball(p, b, 0, 0.9, 0, 0.19, 0.12, 0.13, 8, 5);
  ball(p, t, 0, 1.2, 0, 0.2, 0.3, 0.14, 8, 6);
  if (sash) cyl(p, paint(sash, 0.7), 0.19, 0.2, 0.09, 0, 0.98, 0, 10).scale.z = 0.72;
  hands.forEach((h, i) => { rod(p, [(i ? 1 : -1) * 0.21, 1.4, 0], h, 0.05, t); ball(p, skin, h[0], h[1], h[2], 0.05, 0.055, 0.05, 6, 4); });
  cyl(p, skin, 0.05, 0.055, 0.08, 0, 1.5, 0, 8);
  ball(p, paint(face, 0.6), 0, 1.63, 0, 0.105, 0.12, 0.11, 10, 7);
  if (hair) ball(p, paint(0x1c1a19, 0.6), 0, 1.66, -0.02, 0.108, 0.1, 0.108, 8, 5);
  parent.add(p);
  return p;
}

// One general: painted face, gilt helmet with pheasant plumes, shoulder
// guards, long robe with an embroidered apron, straw sandals.
function general(parent, x, robe, face, hands) {
  const p = performer(parent, { x, top: robe, pants: 0x2a2118, hands, stance: 0.2, face, hair: false });
  const r = paint(robe, 0.7), gold = GOLD();
  cyl(p, r, 0.2, 0.36, 0.72, 0, 0.56, 0, 10).scale.z = 0.8;                            // robe skirt
  box(p, 0.24, 0.6, 0.02, paint(0x16324f, 0.6), 0, 0.72, 0.2);                         // apron
  box(p, 0.26, 0.04, 0.025, gold, 0, 1.01, 0.2); box(p, 0.26, 0.04, 0.025, gold, 0, 0.44, 0.215);
  box(p, 0.1, 0.1, 0.03, gold, 0, 0.72, 0.21).rotation.z = Math.PI / 4;
  cyl(p, gold, 0.21, 0.21, 0.07, 0, 1.0, 0, 10).scale.z = 0.72;                         // belt
  for (const s of [-1, 1]) { ball(p, gold, s * 0.25, 1.42, 0, 0.11, 0.08, 0.11, 8, 5); ball(p, paint(0xc62828, 0.6), s * 0.33, 1.4, 0, 0.035, 0.035, 0.035, 5, 4); }
  // Face paint: brows, cheek stripes, fangs.
  for (const s of [-1, 1]) {
    box(p, 0.06, 0.015, 0.01, white(), s * 0.045, 1.68, 0.1).rotation.z = s * 0.5;
    box(p, 0.015, 0.05, 0.01, dark(), s * 0.07, 1.61, 0.085);
    box(p, 0.012, 0.03, 0.01, white(), s * 0.03, 1.565, 0.1);
  }
  box(p, 0.05, 0.012, 0.01, dark(), 0, 1.585, 0.105);
  // Helmet: gilt band, crown, red pompoms and two long plumes.
  cyl(p, gold, 0.118, 0.112, 0.06, 0, 1.72, 0, 10);
  cyl(p, gold, 0.02, 0.1, 0.2, 0, 1.85, 0, 8);
  for (const s of [-1, 1]) {
    ball(p, paint(0xc62828, 0.6), s * 0.12, 1.78, 0.04, 0.04, 0.04, 0.04, 5, 4);
    rod(p, [s * 0.06, 1.8, -0.05], [s * 0.42, 2.55, -0.3], 0.012, paint(0x7a4a22, 0.7));
    rod(p, [s * 0.42, 2.55, -0.3], [s * 0.56, 2.7, -0.42], 0.008, paint(0xd9c59a, 0.7));
  }
  for (const s of [-1, 1]) box(p, 0.11, 0.03, 0.26, paint(0xc9a55c, 0.9), s * 0.2, 0.02, 0.04);  // straw sandals
  return p;
}

// 官將首: three generals on a red mat, banners behind, the plaque in front.
// People standing about on a pavement: 1 to 3 plain-clothed figures chatting, waiting or on the
// phone. Static and shadowless so the whole group merges into the street batches.
const SHIRTS = [0xf2efe6, 0x2f4f7a, 0xc0392b, 0x3f7d5a, 0xe2a33b, 0x7d6aa8, 0x4a4f55, 0xd98aa5, 0x8fb6d6];
const TROUSERS = [0x2b2f36, 0x3b4a63, 0x6b6257, 0x1f2428, 0x7a8791];
export function createBystandersModel(seed = 1) {
  const g = new THREE.Group();
  g.userData = { type: 'bystanders' };
  let a = (seed * 2654435761) >>> 0;
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pick = list => list[Math.floor(rnd() * list.length)];
  const n = 1 + Math.floor(rnd() * rnd() * 3.2);
  for (let i = 0; i < n; i++) {
    // Alone: face the road (+z). In a group: stand in a loose ring facing each other.
    const ang = n === 1 ? 0 : i * Math.PI * 2 / n + rnd() * 0.5, r = n === 1 ? 0 : 0.42 + rnd() * 0.12;
    const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
    const pose = rnd();
    const hands = pose < 0.35 ? [[-0.25, 0.93, 0.04], [0.14, 1.32, 0.2]]            // looking at a phone
      : pose < 0.55 ? [[-0.12, 1.12, 0.17], [0.12, 1.1, 0.19]]                      // arms folded
      : pose < 0.7 ? [[-0.25, 0.93, 0.04], [0.3, 1.02, 0.16]]                       // carrying a bag
      : [[-0.25, 0.93, 0.04], [0.25, 0.93, 0.04]];
    const p = performer(g, { x, z, ry: n === 1 ? (rnd() - 0.5) * 0.9 : Math.atan2(-x, -z) + (rnd() - 0.5) * 0.4, top: pick(SHIRTS), pants: pick(TROUSERS), hands });
    if (pose < 0.35) box(p, 0.07, 0.13, 0.012, dark(), 0.14, 1.36, 0.23);
    else if (pose >= 0.55 && pose < 0.7) box(p, 0.3, 0.26, 0.1, paint(pick([0xf4f1e8, 0xe46a5e, 0x5fa3c7]), 0.7), 0.31, 0.84, 0.16);
    p.scale.setScalar(0.94 + rnd() * 0.1);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return g;
}

export function createGuanJiangShouModel(factory) {
  const g = new THREE.Group(), gold = GOLD();
  box(g, 5.8, 0.02, 3.0, paint(0x9c1c1c, 0.9), 0, 0.01, 0);
  const left = general(g, -1.35, 0x1f5a34, 0x2f8f4a, [[-0.42, 1.15, 0.22], [0.3, 1.0, 0.2]]);
  const mid = general(g, 0, 0x9c1c1c, 0xc62828, [[-0.3, 1.0, 0.2], [0.44, 1.2, 0.22]]);
  const right = general(g, 1.35, 0x1c3f86, 0x2a5fc4, [[-0.3, 1.05, 0.25], [0.3, 1.05, 0.25]]);
  // Trident in the red general's right hand (swayed about z by TrafficSystem).
  const trident = new THREE.Group();
  trident.name = 'trident';
  trident.position.set(0.44, 0.02, 0.22);
  cyl(trident, paint(0x5a2d16, 0.7), 0.02, 0.02, 2.2, 0, 1.1, 0, 6);
  box(trident, 0.34, 0.03, 0.03, gold, 0, 2.2, 0);
  for (const px of [-0.16, 0, 0.16]) cyl(trident, gold, 0.001, 0.022, px ? 0.3 : 0.42, px, px ? 2.36 : 2.42, 0, 5);
  ball(trident, paint(0xc62828, 0.6), 0, 2.12, 0, 0.06, 0.08, 0.06, 6, 4);
  bakePlain(trident);
  mid.add(trident);
  // Feather fan in the green general's left hand.
  const fan = new THREE.Group();
  fan.name = 'featherFan';
  fan.position.set(-0.42, 1.15, 0.22);
  rod(fan, [0, -0.12, 0], [0, 0.1, 0], 0.014, gold);
  for (let i = -3; i <= 3; i++) { const f = box(fan, 0.07, 0.34, 0.012, paint(i % 2 ? 0xf3f1ea : 0x2a2118, 0.8), Math.sin(i * 0.3) * 0.2, 0.1 + Math.cos(i * 0.3) * 0.2, 0); f.rotation.z = -i * 0.3; }
  bakePlain(fan);
  left.add(fan);
  // The blue general carries the tiger tally board.
  box(right, 0.2, 0.46, 0.03, paint(0xb71c1c, 0.6), 0, 1.25, 0.3);
  box(right, 0.14, 0.14, 0.035, gold, 0, 1.3, 0.3);
  rod(right, [0, 1.02, 0.3], [0, 0.82, 0.3], 0.016, wood());
  // Banner poles with fringed flags, and an incense burner on a stand.
  for (const s of [-1, 1]) {
    cyl(g, wood(), 0.03, 0.035, 3.4, s * 2.5, 1.7, -1.1, 6);
    cyl(g, gold, 0.001, 0.045, 0.16, s * 2.5, 3.48, -1.1, 6);
    box(g, 0.8, 1.1, 0.015, paint(0x8e1111, 0.8), s * 2.5 + s * 0.42, 2.75, -1.1);
    box(g, 0.8, 0.06, 0.02, gold, s * 2.5 + s * 0.42, 2.17, -1.1);
    box(g, 0.3, 0.3, 0.02, gold, s * 2.5 + s * 0.42, 2.8, -1.09).rotation.z = Math.PI / 4;
    cyl(g, paint(0x4a4f55, 0.8), 0.16, 0.2, 0.08, s * 2.5, 0.04, -1.1, 8);
  }
  box(g, 0.5, 0.7, 0.4, paint(0x7a1414, 0.7), 0, 0.37, -1.15);
  cyl(g, gold, 0.16, 0.1, 0.16, 0, 0.8, -1.15, 10);
  for (let i = 0; i < 3; i++) cyl(g, paint(0xb23b2a, 0.8), 0.006, 0.006, 0.3, -0.05 + i * 0.05, 1.0, -1.15, 4);
  box(g, 3.36, 0.56, 0.04, paint(0x12401a, 0.7), 0, 0.42, 1.38);
  board(g, signMaterial(factory, 'guanjiang', '敕封 官將首出巡', '#ffd700', '#1b5e20', 32, '護國佑民・威震八方・辟邪除煞・保境平安'), 3.3, 0.5, 0, 0.42, 1.402);
  for (const s of [-1, 1]) rod(g, [s * 1.5, 0.7, 1.36], [s * 1.5, 0, 1.15], 0.02, wood());
  g.userData = { type: 'guanJiangShou', trident, featherFan: fan };
  bakePlain(g, [trident, fan]);
  g.name = 'guanJiangShouEnsemble';
  return g;
}

const POLES = [[-2.4, 0.5, 0.9], [-1.6, -0.6, 1.3], [-1.0, 0.4, 1.7], [-0.45, -0.4, 2.3], [0.45, -0.4, 2.3], [1.2, 0.5, 1.8], [1.9, -0.5, 1.4], [2.6, 0.4, 1.0]];

// 醒獅團: a southern lion on the plum-blossom poles, drum, gong and cymbals.
export function createLionDanceTroupeModel(factory) {
  const g = new THREE.Group(), gold = GOLD(), red = paint(0xc62828, 0.6), fur = paint(0xf6f1e4, 0.9);
  box(g, 6.8, 0.02, 3.6, paint(0x9c1c1c, 0.9), 0, 0.01, 0);
  // Steel poles with padded tops, tied together by a low frame.
  POLES.forEach(([x, z, h]) => {
    box(g, 0.34, 0.03, 0.34, dark(), x, 0.035, z);
    cyl(g, paint(0x8e1111, 0.5, 0.3), 0.055, 0.065, h, x, h / 2 + 0.05, z, 8);
    cyl(g, steel(), 0.2, 0.2, 0.03, x, h + 0.065, z, 12);
    cyl(g, red, 0.19, 0.19, 0.07, x, h + 0.115, z, 12);
  });
  for (let i = 0; i < POLES.length - 1; i++) { const [a, b] = [POLES[i], POLES[i + 1]]; rod(g, [a[0], 0.3, a[1]], [b[0], 0.3, b[1]], 0.02, steel()); rod(g, [a[0], 0.3, a[1]], [b[0], Math.min(a[2], b[2]) * 0.8, b[1]], 0.014, steel()); }
  // The lion: two dancers' legs on the twin top poles, body cloth, big head facing +X.
  const lion = new THREE.Group();
  lion.name = 'lionDancer';
  lion.position.set(0, 2.45, -0.4);
  const coat = paint(0xf2b322, 0.7);
  for (const lx of [-0.45, 0.45]) for (const s of [-1, 1]) {
    rod(lion, [lx, 0.85, s * 0.09], [lx + (s > 0 ? 0.05 : -0.05), 0.08, s * 0.08], 0.075, coat);
    cyl(lion, fur, 0.1, 0.1, 0.08, lx + (s > 0 ? 0.045 : -0.045), 0.2, s * 0.08, 8);
    box(lion, 0.24, 0.07, 0.1, dark(), lx + 0.04 + (s > 0 ? 0.05 : -0.05), 0.035, s * 0.08);
  }
  ball(lion, coat, -0.1, 1.05, 0, 0.72, 0.3, 0.32, 12, 7);                              // body cloth
  ball(lion, coat, 0.5, 1.15, 0, 0.3, 0.34, 0.3, 10, 6);
  for (let i = 0; i < 6; i++) { ball(lion, fur, -0.7 + i * 0.22, 1.36 - Math.abs(i - 2.5) * 0.015, 0, 0.09, 0.06, 0.07, 6, 4); for (const s of [-1, 1]) box(lion, 0.16, 0.05, 0.02, red, -0.7 + i * 0.22, 0.86, s * 0.3); }
  ball(lion, fur, -0.86, 1.12, 0, 0.1, 0.14, 0.1, 6, 4);                                // tail tuft
  // Head.
  ball(lion, coat, 0.92, 1.42, 0, 0.36, 0.36, 0.38, 12, 8);
  ball(lion, fur, 0.86, 1.72, 0, 0.3, 0.1, 0.34, 10, 5);                                // brow fur
  box(lion, 0.34, 0.1, 0.52, red, 1.12, 1.2, 0, 0.03);                                  // upper lip
  box(lion, 0.3, 0.06, 0.46, coat, 1.1, 1.04, 0, 0.02);                                 // jaw
  box(lion, 0.26, 0.1, 0.4, paint(0x7a1414, 0.8), 1.08, 1.12, 0);
  ball(lion, fur, 1.12, 0.94, 0, 0.12, 0.16, 0.22, 8, 5);                               // beard
  for (const s of [-1, 1]) {
    ball(lion, white(), 1.16, 1.52, s * 0.19, 0.1, 0.1, 0.1, 8, 6);
    ball(lion, dark(), 1.24, 1.52, s * 0.2, 0.05, 0.055, 0.055, 6, 5);
    ball(lion, fur, 1.14, 1.63, s * 0.19, 0.12, 0.04, 0.12, 6, 4);
    ball(lion, coat, 0.78, 1.74, s * 0.3, 0.08, 0.13, 0.05, 6, 4);                      // ears
    ball(lion, red, 1.27, 1.3, s * 0.1, 0.04, 0.04, 0.04, 5, 4);
  }
  ball(lion, paint(0x3fae5a, 0.5), 1.3, 1.34, 0, 0.07, 0.06, 0.09, 6, 4);               // nose
  cyl(lion, gold, 0.001, 0.07, 0.22, 0.95, 1.86, 0, 8);                                 // horn
  cyl(lion, steel(), 0.07, 0.07, 0.02, 1.22, 1.68, 0, 10).rotation.z = Math.PI / 2;     // forehead mirror
  bakePlain(lion);
  const scroll = board(lion, signMaterial(factory, 'lionScroll', '風調雨順', '#ffd700', '#b71c1c', 28, '國泰民安・出入平安'), 0.5, 0.26, 1.05, 0.72, 0.01);
  scroll.material.side = THREE.DoubleSide;
  box(lion, 0.02, 0.2, 0.02, wood(), 1.05, 0.93, 0);
  g.add(lion);
  // Drum on a wheeled stand with the drummer, sticks raised.
  const uniform = { top: 0xf2c230, pants: 0x1c1c1c, sash: 0xc62828 };
  const drum = new THREE.Group();
  drum.name = 'lionDrum';
  drum.position.set(-2.2, 0, -1.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(drum, [sx * 0.3, 0.62, sz * 0.3], [sx * 0.38, 0.08, sz * 0.38], 0.025, wood());
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(drum, dark(), 0.07, 0.07, 0.04, sx * 0.38, 0.07, sz * 0.38, 8).rotation.x = Math.PI / 2;
  cyl(drum, paint(0xa31515, 0.5), 0.44, 0.38, 0.52, 0, 0.88, 0, 14);
  cyl(drum, paint(0xe6d5b0, 0.8), 0.43, 0.43, 0.02, 0, 1.15, 0, 14);
  for (let i = 0; i < 12; i++) ball(drum, gold, Math.cos(i * Math.PI / 6) * 0.44, 1.1, Math.sin(i * Math.PI / 6) * 0.44, 0.018, 0.018, 0.018, 4, 3);
  bakePlain(drum);
  g.add(drum);
  const drummer = performer(g, { ...uniform, x: -2.2, z: -1.85, hands: [[-0.25, 1.5, 0.3], [0.22, 1.25, 0.36]] });
  rod(drummer, [-0.25, 1.5, 0.3], [-0.2, 1.62, 0.6], 0.012, wood()); rod(drummer, [0.22, 1.25, 0.36], [0.16, 1.2, 0.66], 0.012, wood());
  // Gong on its frame with a player, and a cymbal player beside.
  const gong = new THREE.Group();
  gong.name = 'lionGong';
  gong.position.set(2.2, 0, -1.2);
  for (const s of [-1, 1]) { cyl(gong, wood(), 0.03, 0.03, 1.5, s * 0.5, 0.75, 0, 6); box(gong, 0.08, 0.04, 0.5, wood(), s * 0.5, 0.02, 0); }
  box(gong, 1.1, 0.06, 0.06, wood(), 0, 1.5, 0);
  cyl(gong, paint(0xb8892a, 0.3, 0.8), 0.36, 0.36, 0.03, 0, 0.98, 0, 16).rotation.x = Math.PI / 2;
  cyl(gong, paint(0xd9a93a, 0.3, 0.8), 0.1, 0.1, 0.04, 0, 0.98, 0, 10).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) rod(gong, [s * 0.2, 1.28, 0], [s * 0.25, 1.48, 0], 0.006, dark());
  bakePlain(gong);
  g.add(gong);
  const gonger = performer(g, { ...uniform, x: 2.95, z: -0.95, ry: -1.2, hands: [[-0.24, 0.95, 0.05], [0.2, 1.15, 0.34]] });
  rod(gonger, [0.2, 1.15, 0.34], [0.14, 1.12, 0.6], 0.014, wood()); ball(gonger, red, 0.13, 1.12, 0.62, 0.045, 0.045, 0.045, 5, 4);
  const cymbals = performer(g, { ...uniform, x: 1.3, z: -1.5, hands: [[-0.14, 1.2, 0.32], [0.14, 1.2, 0.32]] });
  for (const s of [-1, 1]) cyl(cymbals, paint(0xd9a93a, 0.3, 0.8), 0.13, 0.13, 0.012, s * 0.1, 1.2, 0.34, 10).rotation.z = Math.PI / 2 - s * 0.25;
  g.userData = { type: 'lionDance', lionDancer: lion, drum, gong };
  bakePlain(g, [lion, drum, gong]);
  g.name = 'lionDanceTroupe';
  return g;
}

// 神轎: a lacquered shrine with a swallowtail roof on two carrying poles,
// shouldered by four bearers. Travels along Z; TrafficSystem sways the whole group.
export function createTempleSedanChairModel(factory) {
  const g = new THREE.Group(), gold = GOLD(), lacquer = paint(0xa31515, 0.45), py = 1.42;
  for (const s of [-1, 1]) { const pole = cyl(g, paint(0x6b3a1e, 0.6), 0.045, 0.045, 4.6, s * 0.46, py, 0, 8); pole.rotation.x = Math.PI / 2; }
  for (const z of [-1.0, 1.0]) cyl(g, paint(0x6b3a1e, 0.6), 0.035, 0.035, 1.0, 0, py, z, 6).rotation.z = Math.PI / 2;
  // Shrine: stepped base with gilt panels, four pillars, curtains and the seated deity.
  box(g, 1.04, 0.14, 1.04, gold, 0, py + 0.12, 0);
  box(g, 0.96, 0.42, 0.96, lacquer, 0, py + 0.4, 0, 0.02);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, p = box(g, 0.6, 0.24, 0.02, gold, Math.sin(a) * 0.485, py + 0.4, Math.cos(a) * 0.485); p.rotation.y = a; }
  box(g, 1.0, 0.06, 1.0, gold, 0, py + 0.64, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cyl(g, gold, 0.04, 0.045, 0.9, sx * 0.42, py + 1.12, sz * 0.42, 8);
    cyl(g, paint(0xc62828, 0.7), 0.015, 0.05, 0.4, sx * 0.58, py + 1.42, sz * 0.58, 6);           // corner tassels
    ball(g, gold, sx * 0.58, py + 1.64, sz * 0.58, 0.04, 0.04, 0.04, 5, 4);
  }
  for (const s of [-1, 1]) { box(g, 0.02, 0.8, 0.7, paint(0x8e1111, 0.8), s * 0.42, py + 1.12, 0); box(g, 0.24, 0.8, 0.02, paint(0x8e1111, 0.8), s * 0.3, py + 1.12, 0.42); }
  box(g, 0.8, 0.8, 0.02, paint(0x5c0d0d, 0.8), 0, py + 1.12, -0.42);
  box(g, 0.84, 0.14, 0.02, gold, 0, py + 1.5, 0.43);
  ball(g, paint(0xc62828, 0.6), 0, py + 0.95, 0, 0.17, 0.24, 0.15, 8, 6);                          // deity robe
  ball(g, paint(0x2a2118, 0.6), 0, py + 1.26, 0, 0.09, 0.1, 0.09, 8, 6);
  box(g, 0.24, 0.07, 0.16, gold, 0, py + 1.38, 0);
  for (const s of [-1, 1]) cyl(g, gold, 0.004, 0.004, 0.16, s * 0.1, py + 1.32, 0.1, 4);
  // Swallowtail roof: two tiers of glazed tile, upturned ridge ends, gourd finial.
  const tile = paint(0xe07a1f, 0.4), ridge = paint(0x1f7a4a, 0.4);
  box(g, 1.3, 0.06, 1.3, gold, 0, py + 1.6, 0);
  cyl(g, tile, 0.5, 0.98, 0.3, 0, py + 1.78, 0, 4).rotation.y = Math.PI / 4;
  cyl(g, tile, 0.12, 0.58, 0.26, 0, py + 2.06, 0, 4).rotation.y = Math.PI / 4;
  box(g, 0.9, 0.07, 0.08, ridge, 0, py + 2.2, 0);
  for (const s of [-1, 1]) {
    const tip = box(g, 0.34, 0.05, 0.07, ridge, s * 0.58, py + 2.29, 0); tip.rotation.z = s * 0.6;
    for (const sz of [-1, 1]) { const eave = box(g, 0.3, 0.04, 0.06, ridge, s * 0.7, py + 1.7, sz * 0.7); eave.rotation.y = -s * sz * Math.PI / 4; eave.rotation.z = s * 0.45; }
  }
  ball(g, gold, 0, py + 2.32, 0, 0.09, 0.09, 0.09, 8, 6); ball(g, gold, 0, py + 2.45, 0, 0.055, 0.06, 0.055, 6, 5);
  // Four bearers with the poles on their shoulders.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    performer(g, { x: sx * 0.46 + sx * 0.02, z: sz * 1.85, top: 0xf2c230, pants: 0x1c1c1c, sash: 0xc62828, hands: sx > 0 ? [[-0.12, 1.42, 0.16], [0.2, 1.0, 0.05]] : [[-0.2, 1.0, 0.05], [0.12, 1.42, 0.16]] });
  }
  const leds = part(g, cached('festival-sedan-leds', () => new THREE.TorusGeometry(0.78, 0.022, 5, 20)), cached('festival-sedan-ledmat', () => new THREE.MeshBasicMaterial({ color: 0xffd54a, toneMapped: false })), 0, py + 1.58, 0);
  leds.rotation.x = Math.PI / 2;
  leds.name = 'sedanLeds';
  leds.castShadow = false;
  g.userData = { type: 'templeParade' };
  bakePlain(g, [leds]);
  g.name = 'templeParade';
  return g;
}
