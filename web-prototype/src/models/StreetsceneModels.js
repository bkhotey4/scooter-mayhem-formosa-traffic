import * as THREE from 'three';
import { paint, part, box } from './StreetArt.js';

// Street trees, street lamps and signalised junctions, shaped after what
// stands on a Taiwanese avenue: pruned banyans and camphors in kerbed tree
// pits, royal palms, tapered lamp posts with LED heads, and far-side signal
// masts with horizontal heads, countdown boxes, street-name plates and the
// walking green man. Every tree is one vertex-coloured mesh and a whole
// junction is two or three draw calls.

const FOLIAGE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const HARDWARE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Cheap lumpy noise on a direction, the same for every copy of a shared vertex.
const lump = (x, y, z, k) => Math.sin(x * 3.1 + k) * Math.sin(y * 2.7 + k * 1.7) * Math.sin(z * 3.4 + k * 0.6);

// Collects plain triangles with per-vertex colour, then builds one geometry.
class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // `colour(position, normal, out)` fills an rgb triple for each vertex.
  add(geometry, matrix, colour) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = g.attributes.position, nor = g.attributes.normal;
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), out = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      colour(v, n, out);
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(out[0], out[1], out[2]);
    }
    if (g !== geometry) g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const flat = (hex) => { const c = new THREE.Color(hex); return (v, n, out) => { out[0] = c.r; out[1] = c.g; out[2] = c.b; }; };

// A tapered branch from a to b.
function limb(shape, a, b, r0, r1, sides, colour) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1));
  shape.add(geo, m, colour);
  geo.dispose();
}

const clumpGeos = new Map();
// One mass of leaves: a lumpy ellipsoid, lit top and shaded underside.
function clump(shape, x, y, z, rx, ry, rz, light, dark, k, detail = 1) {
  if (!clumpGeos.has(detail)) clumpGeos.set(detail, new THREE.IcosahedronGeometry(1, detail));
  const src = clumpGeos.get(detail).attributes.position, centre = new THREE.Vector3(x, y, z);
  const d = new THREE.Vector3(), tmp = new THREE.Color();
  for (let i = 0; i < src.count; i++) {
    d.fromBufferAttribute(src, i);
    const bump = 1 + 0.14 * lump(d.x, d.y, d.z, k) + 0.07 * lump(d.x * 2.3, d.y * 2.3, d.z * 2.3, k + 4);
    const px = d.x * rx * bump, py = d.y * ry * bump, pz = d.z * rz * bump;
    shape.p.push(centre.x + px, centre.y + py, centre.z + pz);
    const n = d.set(px / (rx * rx), py / (ry * ry), pz / (rz * rz)).normalize();
    shape.n.push(n.x, n.y, n.z);
    const lit = THREE.MathUtils.clamp(0.5 + n.y * 0.6 + 0.25 * lump(px, py, pz, k + 9), 0, 1);
    tmp.copy(dark).lerp(light, lit);
    shape.c.push(tmp.r, tmp.g, tmp.b);
  }
}

function treePit(shape, ground) {
  const stone = flat(0xb9b4a8), soil = flat(0x4a3c2e), top = ground + 0.07, m = new THREE.Matrix4();
  for (const [w, d, x, z] of [[1.5, 0.14, 0, 0.68], [1.5, 0.14, 0, -0.68], [0.14, 1.22, 0.68, 0], [0.14, 1.22, -0.68, 0]]) {
    const g = new THREE.BoxGeometry(w, top, d);
    shape.add(g, m.makeTranslation(x, top / 2, z), stone); g.dispose();
  }
  const g = new THREE.PlaneGeometry(1.22, 1.22).rotateX(-Math.PI / 2);
  shape.add(g, m.makeTranslation(0, ground + 0.02, 0), soil); g.dispose();
}

const SPECIES = {
  // 榕樹: short stout trunk, wide dark crown, hanging aerial roots.
  banyan: { bark: 0x5b5048, trunk: [2.1, 0.36], spread: 2.5, crown: [3.0, 5.8], clumps: 11, size: [1.1, 1.6], squash: 0.72, light: 0x4f8040, dark: 0x1f4226, roots: 6 },
  // 樟樹: taller furrowed trunk, rounder and lighter crown.
  camphor: { bark: 0x4a3b30, trunk: [2.9, 0.27], spread: 1.9, crown: [3.7, 7.4], clumps: 10, size: [1.05, 1.5], squash: 0.85, light: 0x86a94c, dark: 0x35592b, roots: 0 }
};

let treeCount = 0;
// kind: 'banyan' | 'camphor' | 'palm' (picked in turn when omitted).
// lean: [x, z] pushes the crown that way, e.g. away from a facade.
// ground: height of the pavement around the trunk; pit: kerbed tree pit.
// detail: 2 rounds the crown for trees the rider passes close to (four times the leaf triangles).
export function createTree({ kind, seed, lean = [0, 0], ground = 0.25, pit = true, detail = 1 } = {}) {
  const id = seed ?? ++treeCount, rand = seeded(id * 7919 + 13);
  kind ||= ['banyan', 'camphor', 'banyan', 'camphor', 'palm'][id % 5];
  const shape = new Shape(), group = new THREE.Group();
  if (pit) treePit(shape, ground);
  if (kind === 'palm') royalPalm(shape, rand);
  else broadleaf(shape, SPECIES[kind] || SPECIES.banyan, rand, lean, detail);
  const mesh = new THREE.Mesh(shape.build(), FOLIAGE);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.tree = kind;
  return group;
}

function broadleaf(shape, sp, rand, lean, detail) {
  const bark = new THREE.Color(sp.bark), barkDark = bark.clone().multiplyScalar(0.72);
  const barkColour = (v, n, out) => { const k = 0.5 + 0.5 * lump(v.x * 4, v.y * 1.5, v.z * 4, 2); out[0] = THREE.MathUtils.lerp(barkDark.r, bark.r, k); out[1] = THREE.MathUtils.lerp(barkDark.g, bark.g, k); out[2] = THREE.MathUtils.lerp(barkDark.b, bark.b, k); };
  const [trunkH, trunkR] = sp.trunk;
  const fork = new THREE.Vector3((rand() - 0.5) * 0.3 + lean[0] * 0.15, trunkH, (rand() - 0.5) * 0.3 + lean[1] * 0.15);
  const mid = new THREE.Vector3(fork.x * 0.4 + (rand() - 0.5) * 0.12, trunkH * 0.5, fork.z * 0.4 + (rand() - 0.5) * 0.12);
  limb(shape, new THREE.Vector3(0, 0, 0), mid, trunkR * 1.25, trunkR, 7, barkColour);
  limb(shape, mid, fork, trunkR, trunkR * 0.85, 7, barkColour);
  const light = new THREE.Color(sp.light), dark = new THREE.Color(sp.dark), l = new THREE.Color(), d = new THREE.Color();
  const [low, high] = sp.crown, start = rand() * 6.28, tips = [];
  // Rounder masses can be fewer: the smooth outline no longer needs overlap to hide facets.
  const count = detail > 1 ? sp.clumps - 3 : sp.clumps;
  for (let i = 0; i < count; i++) {
    // Outer ring of masses plus a couple on top, so the outline is uneven.
    const top = i >= count - 2, a = start + i * 2.4 + (rand() - 0.5) * 0.6;
    const reach = top ? sp.spread * 0.4 * rand() : sp.spread * (0.55 + rand() * 0.45);
    const r = sp.size[0] + rand() * (sp.size[1] - sp.size[0]);
    const x = fork.x + Math.cos(a) * reach + lean[0], z = fork.z + Math.sin(a) * reach + lean[1];
    const y = top ? high - r * 0.5 : low + r * sp.squash * 0.6 + rand() * (high - low - r) * 0.55;
    const shade = 0.88 + rand() * 0.24;
    l.copy(light).multiplyScalar(shade); d.copy(dark).multiplyScalar(shade);
    clump(shape, x, y, z, r * (0.9 + rand() * 0.3), r * sp.squash, r * (0.9 + rand() * 0.3), l, d, rand() * 20, detail);
    if (!top && i % 2 === 0) tips.push(new THREE.Vector3(x * 0.8 + fork.x * 0.2, y - r * 0.25, z * 0.8 + fork.z * 0.2));
  }
  for (const tip of tips) limb(shape, fork, tip, trunkR * 0.6, trunkR * 0.22, 5, barkColour);
  for (let i = 0; i < sp.roots; i++) {
    const tip = tips[i % tips.length], t = 0.45 + rand() * 0.4;
    const from = new THREE.Vector3().lerpVectors(fork, tip, t);
    limb(shape, from, new THREE.Vector3(from.x + (rand() - 0.5) * 0.1, from.y - 0.7 - rand() * 1.0, from.z + (rand() - 0.5) * 0.1), 0.022, 0.012, 3, flat(0x7b6a58));
  }
}

// 大王椰子: pale ringed trunk swelling at the base, green crownshaft, arching fronds.
function royalPalm(shape, rand) {
  const h = 7.2 + rand() * 1.6, pale = new THREE.Color(0xb7b1a2), ring = new THREE.Color(0x8f897b);
  const trunkColour = (v, n, out) => { const k = Math.abs(Math.sin(v.y * 9)) > 0.93 ? 0 : 1; out[0] = k ? pale.r : ring.r; out[1] = k ? pale.g : ring.g; out[2] = k ? pale.b : ring.b; };
  const radii = [0.3, 0.27, 0.21, 0.19, 0.17], steps = radii.length - 1;
  for (let i = 0; i < steps; i++) {
    limb(shape, new THREE.Vector3(0, h * i / steps, 0), new THREE.Vector3(0, h * (i + 1) / steps, 0), radii[i], radii[i + 1], 8, trunkColour);
  }
  limb(shape, new THREE.Vector3(0, h, 0), new THREE.Vector3(0, h + 1.2, 0), 0.19, 0.11, 8, flat(0x6f9a4a));
  const top = new THREE.Vector3(0, h + 1.15, 0), green = new THREE.Color(0x3f7a35), tipGreen = new THREE.Color(0x6a9b3f);
  const fronds = 11, m = new THREE.Matrix4();
  for (let i = 0; i < fronds; i++) {
    const a = i / fronds * Math.PI * 2 + rand() * 0.3, lift = 0.75 - (i % 3) * 0.32 + rand() * 0.15, len = 2.7 + rand() * 0.6;
    // A frond is a folded strip bent in four steps from rising to drooping.
    const strip = new THREE.PlaneGeometry(0.95, len, 2, 4), pos = strip.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const t = pos.getY(j) / len + 0.5, x = pos.getX(j);
      const out = t * len * (0.55 + 0.4 * Math.cos(lift * t));
      const y = Math.sin(lift) * t * len * 0.75 - t * t * len * 0.62 - Math.abs(x) * 0.5;
      pos.setXYZ(j, x * (1 - t * 0.55), y, out);
    }
    strip.computeVertexNormals();
    const colour = (v, n, o) => { const t = THREE.MathUtils.clamp(Math.hypot(v.x, v.z) / len, 0, 1); o[0] = THREE.MathUtils.lerp(green.r, tipGreen.r, t); o[1] = THREE.MathUtils.lerp(green.g, tipGreen.g, t); o[2] = THREE.MathUtils.lerp(green.b, tipGreen.b, t); if (n.y < 0) n.negate(); };
    shape.add(strip, m.makeRotationY(a).setPosition(top), colour);
    // Second copy wound the other way, so the frond shows from below without a double-sided material.
    strip.scale(-1, 1, 1);
    strip.computeVertexNormals();
    shape.add(strip, m, colour);
    strip.dispose();
  }
}

// Tapered galvanised post with a curved arm and an LED head. `side` is the
// direction (+1 / -1 along x) the arm reaches; the lens uses the factory's
// window-light material, so it comes on with the rest of the street at night.
export function createStreetLamp(factory, side = 1) {
  const g = new THREE.Group(), steel = paint(0x8d9698, 0.5, 0.55), shape = new Shape(), colour = flat(0xffffff);
  const pts = [[0, 0.2], [0, 7.2], [0.25, 7.9], [0.9, 8.3], [1.9, 8.4]];
  const radii = [0.11, 0.075, 0.065, 0.055, 0.05];
  for (let i = 0; i < pts.length - 1; i++) {
    limb(shape, new THREE.Vector3(pts[i][0] * side, pts[i][1], 0), new THREE.Vector3(pts[i + 1][0] * side, pts[i + 1][1], 0), radii[i], radii[i + 1], 8, colour);
  }
  const post = new THREE.Mesh(shape.build(), steel);
  // Same shadow flags as the rest of the street furniture, so it joins their batch.
  post.castShadow = true; post.receiveShadow = true;
  g.add(post);
  box(g, 0.3, 0.5, 0.3, steel, 0, 0.5, 0);
  box(g, 0.85, 0.1, 0.34, paint(0x5d6668, 0.5, 0.4), side * 2.2, 8.4, 0);
  box(g, 0.7, 0.03, 0.26, factory.materials.windowWarm, side * 2.22, 8.34, 0);
  return g;
}

// ---------------------------------------------------------------------------
// Signalised junction. The main avenue runs along z, the cross street along x.

const CELL = {
  mainLamps: [0, 0, 240, 80], crossLamps: [0, 80, 240, 80], mainCount: [240, 0, 80, 80], crossCount: [240, 80, 80, 80],
  pedXTop: [320, 0, 64, 64], pedXMan: [384, 0, 64, 64], pedZTop: [320, 64, 64, 64], pedZMan: [384, 64, 64, 64],
  mainPlate: [0, 160, 256, 64], crossPlate: [256, 160, 256, 64]
};
const ATLAS_W = 512, ATLAS_H = 256;

function drawLamps(ctx, [x, y], state) {
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y, 240, 80);
  const lamps = [['RED', '#ff2a1f', '#3a0c0a'], ['YELLOW', '#ffc81f', '#3a2e08'], ['GREEN', '#19e07a', '#07301c']];
  lamps.forEach(([name, on, off], i) => {
    ctx.fillStyle = state === name ? on : off;
    ctx.beginPath(); ctx.arc(x + 40 + i * 80, y + 40, 31, 0, Math.PI * 2); ctx.fill();
  });
}
function drawCount(ctx, [x, y, w, h], seconds, colour) {
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y, w, h);
  if (seconds === null) return;
  ctx.fillStyle = colour; ctx.font = `bold ${Math.round(h * 0.7)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.min(99, Math.max(0, seconds))), x + w / 2, y + h / 2 + 2);
}
// The standing red man or the walking green man (小綠人), two stride frames.
function drawMan(ctx, [x, y, w, h], pose, frame) {
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y, w, h);
  if (!pose) return;
  const cx = x + w / 2, c = pose === 'stand' ? '#ff2a1f' : '#19e07a';
  ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, y + 12, 6, 0, Math.PI * 2); ctx.fill();
  const line = (...p) => { ctx.beginPath(); ctx.moveTo(cx + p[0], y + p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(cx + p[i], y + p[i + 1]); ctx.stroke(); };
  line(0, 21, 0, 38);
  if (pose === 'stand') { line(-8, 24, -8, 38); line(8, 24, 8, 38); line(-4, 38, -4, 58); line(4, 38, 4, 58); return; }
  const s = frame ? 1 : -1;
  line(0, 24, -9 * s, 31, -11 * s, 38); line(0, 24, 9 * s, 30, 13 * s, 25);
  line(0, 38, 9 * s, 47, 6 * s, 58); line(0, 38, -7 * s, 47, -14 * s, 55);
}
function drawPlate(ctx, [x, y, w, h], name) {
  ctx.fillStyle = '#0d6b45'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#e9f3ea'; ctx.lineWidth = 3; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.fillStyle = '#f2f7f1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(name, x + w / 2, y + h / 2 + 1, w - 20);
}

// What each face of the junction shows for the main avenue's phase.
// `seconds` is the time left in that phase. Exported for the tests.
export function junctionPhases(state, seconds) {
  const s = Math.max(0, Math.ceil(seconds)), clear = 4;
  if (state === 'RED') {
    const crossGo = seconds > clear;
    return {
      main: 'RED', mainCount: s, cross: crossGo ? 'GREEN' : 'YELLOW', crossCount: crossGo ? s - clear : null,
      pedX: crossGo ? s - clear : null, pedZ: null
    };
  }
  if (state === 'GREEN') return { main: 'GREEN', mainCount: s, cross: 'RED', crossCount: s + clear, pedX: null, pedZ: s };
  return { main: 'YELLOW', mainCount: null, cross: 'RED', crossCount: s, pedX: null, pedZ: null };
}

// options: mainName / crossName (street names on the plates), halfMain / halfCross
// (kerb distance from the centre line of the avenue / the cross street).
// plates: false leaves the street-name plates off (junctions that share one set of faces).
export function createSignalJunction(factory, { mainName = '中正路', crossName = '民生路', halfMain = 7.5, halfCross = 5.9, plates = true } = {}) {
  const junction = new THREE.Group();
  junction.name = 'trafficSignalPole';
  const steel = paint(0x9aa3a5, 0.5, 0.5), black = paint(0x17191a, 0.6, 0.1), build = new THREE.Group();
  const P = [], UV = [], IDX = [];
  // A lit panel: centre, the viewer's right, size and the atlas cell it shows.
  const panel = (c, right, w, h, cell) => {
    const [x, y, cw, ch] = CELL[cell], base = P.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.push(c.x + right.x * sx * w / 2, c.y + sy * h / 2, c.z + right.z * sx * w / 2);
      UV.push((x + (sx > 0 ? cw : 0)) / ATLAS_W, 1 - (y + (sy > 0 ? 0 : ch)) / ATLAS_H);
    }
    IDX.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // One mast per approach, on the far right corner as the rider sees it, its arm reaching left over the lanes.
  for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const main = Math.abs(Math.sin(yaw)) < 0.5;
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));      // travel direction
    const left = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));    // rider's left
    const side = main ? halfMain : halfCross, far = main ? halfCross : halfMain, armLen = side - 0.8;
    const mast = new THREE.Group();
    // Mast frame: +x reaches over the road, -z faces the oncoming rider.
    mast.position.copy(left).multiplyScalar(-side).addScaledVector(dir, far);
    mast.rotation.y = yaw;
    build.add(mast);
    const armY = 6.1;
    part(mast, new THREE.CylinderGeometry(0.1, 0.15, 6.5, 10), steel, 0, 3.25, 0);
    box(mast, 0.42, 0.9, 0.3, paint(0x8a9294, 0.6, 0.3), 0, 1.25, 0.24);
    const arm = part(mast, new THREE.CylinderGeometry(0.06, 0.09, armLen, 8), steel, armLen / 2, armY, 0);
    arm.rotation.z = -Math.PI / 2;
    const stay = part(mast, new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), steel, 0.62, armY - 0.5, 0);
    stay.rotation.z = -Math.PI / 4.2;
    // Horizontal head: red on the rider's left (the far end), green by the mast.
    const headX = armLen - 0.95, countX = headX - 1.25, plateX = Math.max(1.5, countX - 1.75);
    box(mast, 1.56, 0.56, 0.3, black, headX, armY, -0.02);
    for (let i = -1; i <= 1; i++) box(mast, 0.46, 0.04, 0.3, black, headX + i * 0.5, armY + 0.25, -0.26);
    box(mast, 0.6, 0.56, 0.26, black, countX, armY, -0.02);
    if (plates) box(mast, 1.66, 0.46, 0.05, steel, plateX, armY - 0.52, 0);
    for (const x of [headX, countX]) box(mast, 0.08, 0.3, 0.08, steel, x, armY, 0.12);
    const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, mast.rotation.y).add(mast.position);
    const faceRight = left.clone().negate();
    panel(toWorld(headX, armY, -0.18), faceRight, 1.5, 0.5, main ? 'mainLamps' : 'crossLamps');
    panel(toWorld(countX, armY, -0.16), faceRight, 0.5, 0.5, main ? 'mainCount' : 'crossCount');
    if (plates) panel(toWorld(plateX, armY - 0.52, -0.03), faceRight, 1.6, 0.4, main ? 'mainPlate' : 'crossPlate');
    // Pedestrian heads: one faces walkers crossing this approach's road, one
    // faces walkers coming along it over the other road.
    const acrossThis = main ? 'pedX' : 'pedZ', alongThis = main ? 'pedZ' : 'pedX';
    for (const [normal, cell, off] of [[left, acrossThis, [0.2, 0, 0]], [dir.clone().negate(), alongThis, [0, 0, -0.2]]]) {
      const c = toWorld(off[0], 2.75, off[2]), right = new THREE.Vector3().crossVectors(UP, normal);
      const housing = box(build, 0.4, 0.78, 0.2, black, c.x, c.y, c.z);
      housing.rotation.y = Math.atan2(normal.x, normal.z);
      const face = c.clone().addScaledVector(normal, 0.105);
      panel(new THREE.Vector3(face.x, face.y + 0.18, face.z), right, 0.32, 0.32, `${cell}Top`);
      panel(new THREE.Vector3(face.x, face.y - 0.18, face.z), right, 0.32, 0.32, `${cell}Man`);
    }
  }

  // Steel and housings: one mesh per finish.
  build.updateMatrixWorld(true);
  const frame = new Shape();
  build.traverse(o => { if (o.isMesh) frame.add(o.geometry, o.matrixWorld, flat(o.material.color.getHex())); });
  const body = new THREE.Mesh(frame.build(), HARDWARE);
  body.castShadow = true;
  junction.add(body);
  build.traverse(o => { if (o.isMesh) o.geometry.dispose(); });

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W; canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  // The plate over the avenue names the street being crossed, and the other way round.
  drawPlate(ctx, CELL.mainPlate, crossName);
  drawPlate(ctx, CELL.crossPlate, mainName);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geometry.setIndex(IDX);
  const faces = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
  faces.userData.noBatch = true;
  junction.add(faces);

  const setNames = (main, cross) => {
    if (cross) drawPlate(ctx, CELL.mainPlate, cross);
    if (main) drawPlate(ctx, CELL.crossPlate, main);
    texture.needsUpdate = true;
  };
  let shown = '';
  const updateSignal = (seconds, state) => {
    const ph = junctionPhases(state, seconds), frame = Math.floor(seconds * 2) % 2;
    const key = `${state}/${Math.ceil(seconds)}/${frame}`;
    if (key === shown) return;
    shown = key;
    drawLamps(ctx, CELL.mainLamps, ph.main);
    drawLamps(ctx, CELL.crossLamps, ph.cross);
    const tint = { RED: '#ff2a1f', GREEN: '#19e07a', YELLOW: '#ffc81f' };
    drawCount(ctx, CELL.mainCount, ph.mainCount, tint[ph.main]);
    drawCount(ctx, CELL.crossCount, ph.crossCount, tint[ph.cross]);
    for (const [name, walk] of [['pedX', ph.pedX], ['pedZ', ph.pedZ]]) {
      const go = walk !== null;
      // Last seconds: the green man blinks, as the real one does.
      const blink = go && walk <= 5 && frame;
      if (go) drawCount(ctx, CELL[`${name}Top`], walk, '#19e07a'); else drawMan(ctx, CELL[`${name}Top`], 'stand', 0);
      drawMan(ctx, CELL[`${name}Man`], go && !blink ? 'walk' : null, frame);
    }
    texture.needsUpdate = true;
  };
  junction.userData = { updateSignal, setNames, faces };
  updateSignal(35, 'RED');
  return junction;
}
