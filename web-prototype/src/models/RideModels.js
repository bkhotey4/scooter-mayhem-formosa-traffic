import * as THREE from 'three';

// The player's rides: six scooters, a retro 125 and three heavy motorcycles,
// all our own designs. Bodies are swept superellipse shells (curved panels,
// not stacked boxes) baked into one mesh per finish, so a whole bike is a
// handful of draw calls. +Z is forward, the ground is y = 0, metres.
//
// Each ride comes as: a body kit (fixed to the frame), a stem kit (turns with
// the handlebar), a wheel spec and a layout telling the rest of the scooter
// (rider, cargo, lamps, phone) where things sit on this frame.

const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3 });
const PLASTIC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.75 });
const FINISH = { paint: PAINT, plastic: PLASTIC, metal: METAL };

const UP = new THREE.Vector3(0, 1, 0);
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

// Triangle soup per finish, with a colour per vertex.
class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geometry, colour, matrix = null) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    const pos = g.attributes.position, nor = g.attributes.normal, c = new THREE.Color(colour);
    for (let i = 0; i < pos.count; i++) {
      this.p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.n.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      this.c.push(c.r, c.g, c.b);
    }
    if (g !== geometry) g.dispose();
    geometry.dispose();
  }
  get empty() { return !this.p.length; }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
}

// A shell swept along a path in the side (y, z) plane. Each ring is
// [y, z, halfWidth, halfThickness, x = 0]: a superellipse across the bike,
// standing perpendicular to the path. `exp` near 2 is round, 5+ is boxy.
function sweepGeometry(rings, { segs = 14, exp = 2.8, caps = true } = {}) {
  const pos = [], idx = [], e = 2 / exp, n = rings.length;
  for (let i = 0; i < n; i++) {
    const [y, z, w, h, x = 0] = rings[i];
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)];
    let ty = b[0] - a[0], tz = b[1] - a[1];
    const len = Math.hypot(ty, tz) || 1; ty /= len; tz /= len;
    // Perpendicular to the path in the side plane.
    const vy = tz, vz = -ty;
    for (let j = 0; j <= segs; j++) {
      const t = j / segs * Math.PI * 2, cx = spow(Math.cos(t), e) * w, sv = spow(Math.sin(t), e) * h;
      pos.push(x + cx, y + vy * sv, z + vz * sv);
      if (i && j < segs) {
        const q = i * (segs + 1) + j, p = q - segs - 1;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }
  if (caps) {
    for (const end of [0, n - 1]) {
      const base = pos.length / 3, [y, z, , , x = 0] = rings[end];
      for (let j = 0; j <= segs; j++) { const s = (end * (segs + 1) + j) * 3; pos.push(pos[s], pos[s + 1], pos[s + 2]); }
      pos.push(x, y, z);
      for (let j = 0; j < segs; j++) {
        if (end === 0) idx.push(base + segs + 1, base + j, base + j + 1);
        else idx.push(base + segs + 1, base + j + 1, base + j);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Collects the parts of one kit and bakes them.
class Kit {
  constructor() { this.soups = { paint: new Soup(), plastic: new Soup(), metal: new Soup() }; this.extras = []; }
  sweep(finish, colour, rings, options) { this.soups[finish].add(sweepGeometry(rings, options), colour); }
  // Same shell on both sides: rings carry the x of the right-hand copy.
  pair(finish, colour, rings, options) {
    this.sweep(finish, colour, rings, options);
    this.sweep(finish, colour, rings.map(r => [r[0], r[1], r[2], r[3], -(r[4] || 0)]), options);
  }
  tube(finish, colour, a, b, r0, r1 = r0, sides = 8, capped = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length();
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1));
    this.soups[finish].add(new THREE.CylinderGeometry(r1, r0, len, sides, 1, !capped), colour, m);
  }
  tubes(finish, colour, a, b, r0, r1, sides, capped) {
    this.tube(finish, colour, a, b, r0, r1, sides, capped);
    this.tube(finish, colour, [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], r0, r1, sides, capped);
  }
  // Polyline of tubes through points.
  rail(finish, colour, points, r, sides = 6) {
    for (let i = 0; i < points.length - 1; i++) this.tube(finish, colour, points[i], points[i + 1], r, r, sides);
  }
  ball(finish, colour, c, rx, ry = rx, rz = rx, rot = null, w = 12, h = 8) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(rx, ry, rz));
    this.soups[finish].add(new THREE.SphereGeometry(1, w, h), colour, m);
  }
  box(finish, colour, w, h, d, c, rot = null) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    this.soups[finish].add(new THREE.BoxGeometry(w, h, d), colour, m);
  }
  // Mudguard hugging a wheel: an arc of shell from angle a0 to a1 (degrees, 0 = forward, 90 = up).
  fender(finish, colour, centre, radius, a0, a1, w, h = 0.012, x = 0) {
    const rings = [];
    for (let i = 0; i <= 8; i++) {
      const a = THREE.MathUtils.degToRad(a0 + (a1 - a0) * i / 8), taper = i === 0 || i === 8 ? 0.7 : 1;
      rings.push([centre[0] + Math.sin(a) * radius, centre[1] + Math.cos(a) * radius, w * taper, h, x]);
    }
    this.sweep(finish, colour, rings, { segs: 10, exp: 2.4 });
  }
  // A lit lens: an ellipsoid in one of the factory's lamp materials.
  lens(material, c, rx, ry, rz, rot = null) {
    const mesh = new THREE.Mesh(LENS, material);
    mesh.position.set(...c); mesh.scale.set(rx, ry, rz);
    if (rot) mesh.rotation.set(...rot);
    this.extras.push(mesh);
  }
  build(name) {
    const g = new THREE.Group();
    g.name = name;
    for (const [finish, soup] of Object.entries(this.soups)) if (!soup.empty) g.add(soup.mesh(FINISH[finish]));
    for (const extra of this.extras) g.add(extra);
    if (this.pendingExhaust) { g.add(this.pendingExhaust.stock, this.pendingExhaust.tuned); g.userData.exhaust = this.pendingExhaust; }
    return g;
  }
}
const LENS = new THREE.SphereGeometry(1, 12, 8);

// ---------------------------------------------------------------------------
// Wheels: a rounded tyre, a rim with five spokes and a brake disc, as two meshes.
const wheelCache = new Map();
function wheelParts(r, width, rimColour, disc) {
  const key = `${r}/${width}/${rimColour}/${disc}`;
  if (!wheelCache.has(key)) {
    const kit = new Kit(), hw = width / 2, rim = r - Math.max(0.06, r * 0.27);
    const profile = [[rim, -hw * 0.8], [r - 0.03, -hw], [r - 0.006, -hw * 0.55], [r, 0], [r - 0.006, hw * 0.55], [r - 0.03, hw], [rim, hw * 0.8]];
    const tyre = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 24);
    tyre.rotateZ(Math.PI / 2);
    kit.soups.plastic.add(tyre, 0x17181a);
    const barrel = new THREE.CylinderGeometry(rim + 0.004, rim + 0.004, width * 0.78, 20, 1, true);
    barrel.rotateZ(Math.PI / 2);
    kit.soups.metal.add(barrel, rimColour);
    for (const side of [-1, 1]) {
      const lip = new THREE.TorusGeometry(rim, 0.01, 5, 20);
      lip.rotateY(Math.PI / 2); lip.translate(side * width * 0.38, 0, 0);
      kit.soups.metal.add(lip, rimColour);
    }
    kit.tube('metal', rimColour, [-width * 0.42, 0, 0], [width * 0.42, 0, 0], 0.05, 0.05, 10);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      kit.box('metal', rimColour, width * 0.3, rim - 0.03, 0.034, [0, Math.cos(a) * (rim + 0.03) / 2, Math.sin(a) * (rim + 0.03) / 2], [a, 0, 0]);
    }
    for (const side of disc === 2 ? [-1, 1] : disc ? [-1] : []) {
      const rotor = new THREE.RingGeometry(rim * 0.42, rim * 0.86, 20);
      rotor.rotateY(Math.PI / 2);
      const twin = rotor.clone(); twin.rotateY(Math.PI);
      rotor.translate(side * (width * 0.44), 0, 0); twin.translate(side * (width * 0.44 + 0.002), 0, 0);
      kit.soups.metal.add(rotor, 0xb9bfc2); kit.soups.metal.add(twin, 0xb9bfc2);
      // Low-profile rotor vents and mounting bolts, batched with the wheel.
      for (let i = 0; i < 18; i++) {
        const angle = i * Math.PI / 9, bolt = i % 3 === 0;
        const d = rim * (bolt ? 0.52 : 0.735), x = side * (width * 0.44 + 0.003);
        const y = d * Math.cos(angle), z = d * Math.sin(angle);
        const size = rim * (bolt ? 0.054 : 0.031);
        kit.tube('metal', bolt ? 0x9d762f : 0x1b232c, [x, y, z], [x + side * 0.002, y, z], size, size, 6);
      }
    }
    wheelCache.set(key, [kit.soups.plastic.mesh(PLASTIC).geometry, kit.soups.metal.mesh(METAL).geometry]);
  }
  return wheelCache.get(key);
}
function setWheel(group, spec) {
  const [tyre, rim] = wheelParts(spec.r, spec.w, spec.rim, spec.disc);
  if (!group.children.length) {
    for (const material of [PLASTIC, METAL]) { const m = new THREE.Mesh(tyre, material); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  }
  group.children[0].geometry = tyre; group.children[1].geometry = rim;
  group.position.set(0, spec.r, spec.z);
}

// ---------------------------------------------------------------------------
// Shared details.
const RUBBER = 0x1b1c1d, DARK = 0x25282a, STEEL = 0xaab1b4, CHROME = 0xe3e7e8, IRON = 0x3b3f42;

function mirrors(stem, _lamps, { x = 0.25, y = 0.06, z = 0.02, reach = 0.11, rise = 0.24, round = false, colour = DARK }) {
  for (const s of [-1, 1]) {
    stem.rail('metal', round ? CHROME : IRON, [[s * x, y, z], [s * (x + reach * 0.5), y + rise * 0.7, z + 0.01], [s * (x + reach), y + rise, z]], 0.008, 5);
    const c = [s * (x + reach + 0.03), y + rise + 0.03, z];
    stem.ball(round ? 'metal' : 'plastic', round ? CHROME : colour, c, round ? 0.055 : 0.07, round ? 0.055 : 0.042, 0.018, null, 10, 6);
    stem.ball('metal', 0xcfe2ee, [c[0], c[1], c[2] - 0.012], round ? 0.047 : 0.06, round ? 0.047 : 0.034, 0.01, null, 10, 6);
  }
}
function grips(stem, { x0 = 0.2, x1 = 0.34, y = 0.03, z = 0, levers = true, weights = true }) {
  for (const s of [-1, 1]) {
    stem.tube('plastic', RUBBER, [s * x0, y, z], [s * x1, y, z], 0.019, 0.019, 8);
    if (weights) stem.tube('metal', STEEL, [s * x1, y, z], [s * (x1 + 0.025), y, z], 0.017, 0.014, 8);
    stem.box('plastic', DARK, 0.05, 0.035, 0.04, [s * (x0 - 0.035), y + 0.005, z + 0.01]);
    if (levers) stem.tube('metal', STEEL, [s * (x0 - 0.02), y + 0.005, z + 0.05], [s * (x1 - 0.02), y - 0.005, z + 0.065], 0.007, 0.005, 5);
  }
}
function plate(kit, c, tilt = -0.2) {
  kit.box('plastic', DARK, 0.25, 0.15, 0.012, c, [tilt, 0, 0]);
  kit.box('plastic', 0xf3f3ee, 0.23, 0.13, 0.006, [c[0], c[1], c[2] - 0.009], [tilt, 0, 0]);
}
function shocks(kit, colour, bottom, top, x) {
  for (const s of [-1, 1]) {
    kit.tube('metal', STEEL, [s * x, bottom[0], bottom[1]], [s * x, top[0], top[1]], 0.012, 0.012, 6);
    const a = [s * x, bottom[0] + (top[0] - bottom[0]) * 0.25, bottom[1] + (top[1] - bottom[1]) * 0.25];
    kit.tube('metal', colour, a, [s * x, top[0], top[1]], 0.026, 0.026, 8);
  }
}
// Stock and tuned silencer; the kit shows one of them.
function silencers(kit, a, b, r, { chrome = false } = {}) {
  const make = (tuned) => {
    const k = new Kit(), R = tuned ? r * 1.18 : r, body = tuned ? 0xcdd3d6 : chrome ? CHROME : 0x2d3033;
    k.tube('metal', body, a, b, R * 0.9, R, 12);
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const tip = new THREE.Vector3(...b).addScaledVector(dir, 0.05);
    k.tube('metal', tuned ? 0x5a6fa8 : 0x1b1c1d, b, [tip.x, tip.y, tip.z], R * 0.7, R * 0.62, 10);
    if (!tuned && !chrome) {
      const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), 0.5), q = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), 0.85);
      k.tube('plastic', 0x151617, [p.x + Math.sign(a[0]) * 0.012, p.y + 0.01, p.z], [q.x + Math.sign(a[0]) * 0.012, q.y + 0.01, q.z], R * 1.02, R * 1.02, 10);
    }
    const mesh = k.soups.metal.mesh(METAL);
    if (!k.soups.plastic.empty) mesh.add(k.soups.plastic.mesh(PLASTIC));
    return mesh;
  };
  const stock = make(false), tuned = make(true);
  tuned.visible = false;
  kit.pendingExhaust = { stock, tuned };
}

// ---------------------------------------------------------------------------
// Scooters. One parametric step-through; each model changes proportions,
// corner sharpness, lamps and what is bolted on.
const SCOOTERS = {
  // Sport 125: sharp twin-eye apron, stepped seat, gold shocks.
  cygnus: { body: 0x1f8f96, trim: 0x16181a, seat: 0x1b1c1e, exp: 3.4, wheel: 0.25, rim: 0x2a2c2e, lamp: 'twin', shock: 0xd9a531, stepSeat: true, signal: 'flush' },
  // Classic commuter 125: square lamp in the handlebar cover, flat seat, front basket.
  haomai: { body: 0x1d3552, trim: 0x8f989c, seat: 0x23262a, exp: 5, wheel: 0.24, rim: 0xb8bec1, lamp: 'bar', shock: 0xb9bfc2, basket: true, rack: true, signal: 'stalk', wide: 1.04 },
  // Steel-bodied retro 150: round lamp on the bars, broad shield, bulging side cowls.
  vespa: { body: 0xf1ead2, trim: 0xd9dcdc, seat: 0x7a3f1c, exp: 2.3, wheel: 0.235, rim: CHROME, lamp: 'round-bar', shock: CHROME, cowls: true, rack: true, roundMirrors: true, signal: 'flush', wide: 1.08, chromeFender: true },
  // Rounded retro 110: round lamp in the apron with a bright ring, backrest.
  many: { body: 0xd62468, trim: 0xf4efe6, seat: 0x3a2f2c, exp: 2.2, wheel: 0.215, rim: 0xe7e2d8, lamp: 'round', shock: CHROME, backrest: true, roundMirrors: true, signal: 'flush', small: true },
  // Work scooter: plain boxy body, crash guards, front carrier, long bench seat.
  gas_tank: { body: 0x47565e, trim: 0x2b2f31, seat: 0x1f2022, exp: 5.5, wheel: 0.24, rim: 0x55595c, lamp: 'bar', shock: 0x8e9498, frontRack: true, guards: true, bench: true, signal: 'stalk', wide: 1.05 },
  // 50 cc shopper: narrow and light, wire basket with spring onions.
  breeze50: { body: 0x2f8a3f, trim: 0xe9e4d6, seat: 0x2a2a2c, exp: 2.6, wheel: 0.205, rim: 0xb8bec1, lamp: 'round', shock: 0xb9bfc2, basket: true, onions: true, roundMirrors: true, signal: 'stalk', small: true }
};

function buildScooter(id, factory) {
  const sp = SCOOTERS[id], lamps = factory.materials, kit = new Kit(), stem = new Kit();
  const k = sp.small ? 0.93 : 1, W = (sp.wide || 1) * (sp.small ? 0.9 : 1), r = sp.wheel;
  const frontZ = sp.small ? 0.66 : 0.7, rearZ = sp.small ? -0.56 : -0.6, opt = { exp: sp.exp };
  const B = sp.body, T = sp.trim;

  // Front apron, its dark inner face and the nose.
  const apron = [[0.34, frontZ - 0.2, 0.18 * W, 0.045], [0.5, frontZ - 0.1, 0.215 * W, 0.075], [0.7, frontZ - 0.085, 0.21 * W, 0.095], [0.88, frontZ - 0.17, 0.165 * W, 0.085], [0.99 * k + 0.01, frontZ - 0.27, 0.115 * W, 0.055]];
  kit.sweep('paint', B, apron, opt);
  kit.sweep('plastic', DARK, apron.map(([y, z, w]) => [y, z - 0.075, w * 0.93, 0.03]), { exp: 5 });
  kit.box('plastic', 0x1a1c1d, 0.2 * W, 0.12, 0.02, [0, 0.62, frontZ - 0.215], [0.12, 0, 0]);       // glove pocket
  if (sp.lamp === 'twin') {
    kit.sweep('paint', B, [[0.6, frontZ - 0.02, 0.12, 0.05], [0.7, frontZ + 0.035, 0.17, 0.06], [0.8, frontZ - 0.01, 0.13, 0.05]], opt);
    kit.sweep('plastic', 0x101112, [[0.66, frontZ + 0.05, 0.15, 0.03], [0.73, frontZ + 0.06, 0.16, 0.03]], { exp: 4 });
    for (const s of [-1, 1]) kit.lens(lamps.headlight, [s * 0.075, 0.7, frontZ + 0.075], 0.055, 0.032, 0.02, [0, 0, s * 0.35]);
  } else if (sp.lamp === 'round') {
    kit.ball('metal', CHROME, [0, 0.72, frontZ + 0.01], 0.095, 0.095, 0.04);
    kit.lens(lamps.headlight, [0, 0.72, frontZ + 0.03], 0.078, 0.078, 0.035);
  } else {
    // Lamp lives on the handlebar cover; the apron carries a horn grille.
    for (let i = 0; i < 4; i++) kit.box('plastic', 0x16181a, 0.11, 0.012, 0.012, [0, 0.6 + i * 0.03, frontZ + 0.012 - i * 0.002]);
  }
  if (sp.signal === 'flush') for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.165 * W, 0.8, frontZ - 0.07], 0.035, 0.05, 0.03);
  else for (const s of [-1, 1]) {
    kit.tube('plastic', DARK, [s * 0.13, 0.84, frontZ - 0.12], [s * 0.21, 0.85, frontZ - 0.1], 0.012, 0.012, 5);
    kit.lens(lamps.turnSignal, [s * 0.23, 0.85, frontZ - 0.1], 0.04, 0.03, 0.03);
  }

  // Floorboard, side skirts and belly.
  kit.sweep('plastic', 0x2b2e30, [[0.335, frontZ - 0.16, 0.19 * W, 0.022], [0.335, -0.14, 0.19 * W, 0.022]], { exp: 7 });
  for (let i = 0; i < 4; i++) kit.box('plastic', 0x1a1b1c, 0.3 * W, 0.006, 0.02, [0, 0.36, frontZ - 0.26 - i * 0.07]);
  kit.sweep('paint', B, [[0.29, frontZ - 0.14, 0.205 * W, 0.04], [0.285, -0.16, 0.205 * W, 0.045]], opt);
  kit.sweep('plastic', 0x1c1e1f, [[0.25, frontZ - 0.12, 0.13, 0.05], [0.22, -0.1, 0.12, 0.06]], { exp: 4 });

  // Body under the seat, sweeping up into the tail.
  const tail = sp.bench ? 0.7 : 0.75;
  kit.sweep('paint', B, [[0.4, -0.08, 0.19 * W, 0.09], [0.52, -0.2, 0.225 * W, 0.16], [0.58, rearZ + 0.12, 0.225 * W, 0.165], [0.655, rearZ - 0.14, 0.17 * W, 0.11], [tail, rearZ - 0.33, 0.07, 0.04]], opt);
  if (sp.cowls) for (const s of [-1, 1]) kit.ball('paint', B, [s * 0.19, 0.5, rearZ + 0.08], 0.1, 0.17, 0.3, [0.2, 0, 0], 14, 10);
  else kit.pair('plastic', T, [[0.5, -0.16, 0.012, 0.035, 0.228 * W], [0.56, rearZ + 0.1, 0.012, 0.04, 0.232 * W], [0.62, rearZ - 0.1, 0.01, 0.03, 0.19 * W]], { exp: 3, segs: 8 });

  // Seat.
  const S = sp.seat;
  if (sp.stepSeat) kit.sweep('plastic', S, [[0.745, 0.03, 0.09, 0.02], [0.765, -0.1, 0.165, 0.04], [0.775, -0.34, 0.172, 0.045], [0.82, -0.44, 0.165, 0.045], [0.835, rearZ - 0.1, 0.14, 0.04], [0.83, rearZ - 0.24, 0.07, 0.022]], { exp: 3 });
  else kit.sweep('plastic', S, [[0.75, 0.03, 0.09, 0.02], [0.77, -0.1, 0.165 * W, 0.04], [0.785, -0.4, 0.17 * W, 0.045], [0.79, rearZ - 0.08, 0.15 * W, 0.042], [0.78, rearZ - 0.22, 0.08, 0.025]], { exp: 3.2 });
  kit.sweep('plastic', 0x55585a, [[0.74, -0.08, 0.17 * W, 0.006], [0.75, -0.4, 0.176 * W, 0.006], [0.775, rearZ - 0.1, 0.15 * W, 0.006]], { exp: 3, segs: 10 }); // seat piping

  // Tail: grab rail or rack, rear signals, plate.
  const railY = sp.stepSeat ? 0.86 : 0.81;
  if (sp.rack || sp.bench) {
    kit.rail('metal', sp.rack && id === 'vespa' ? CHROME : IRON, [[-0.15, railY - 0.02, rearZ + 0.02], [-0.15, railY, rearZ - 0.36], [0.15, railY, rearZ - 0.36], [0.15, railY - 0.02, rearZ + 0.02]], 0.011);
    for (const z of [rearZ - 0.12, rearZ - 0.24]) kit.tube('metal', IRON, [-0.15, railY, z], [0.15, railY, z], 0.008, 0.008, 5);
  } else {
    for (const s of [-1, 1]) kit.rail('metal', IRON, [[s * 0.16, railY - 0.07, rearZ - 0.02], [s * 0.17, railY, rearZ - 0.2], [s * 0.08, railY + 0.005, rearZ - 0.33]], 0.013);
  }
  if (sp.backrest) {
    kit.tubes('metal', CHROME, [0.1, 0.8, rearZ - 0.2], [0.1, 1.02, rearZ - 0.27], 0.01, 0.01, 6);
    kit.ball('plastic', S, [0, 1.02, rearZ - 0.27], 0.13, 0.07, 0.035);
  }
  for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.115, tail - 0.04, rearZ - 0.31], 0.03, 0.028, 0.035);
  kit.fender('plastic', 0x1d1f20, [r, rearZ], r + 0.035, -75, -165, 0.075);
  plate(kit, [0, 0.47, rearZ - r - 0.09]);

  // Engine and swingarm unit (left), silencer (right), shocks, stands.
  kit.sweep('metal', 0x6f7578, [[0.27, -0.1, 0.05, 0.085, -0.135], [0.255, -0.32, 0.055, 0.11, -0.15], [0.245, rearZ, 0.05, 0.09, -0.15], [0.245, rearZ - 0.1, 0.03, 0.05, -0.15]], { exp: 3 });
  kit.box('plastic', 0x1e2021, 0.07, 0.1, 0.27, [-0.165, 0.41, -0.42], [0.08, 0, 0]);                 // air box
  kit.box('metal', 0x55595c, 0.2, 0.17, 0.24, [0, 0.27, -0.12]);                                     // crankcase
  shocks(kit, sp.shock, [0.3, rearZ - 0.02], [0.6, rearZ + 0.12], 0.165);
  kit.tube('metal', 0x8a8f92, [0.1, 0.21, -0.04], [0.17, 0.235, -0.28], 0.02, 0.02, 6);
  kit.rail('metal', IRON, [[-0.12, 0.2, -0.02], [-0.2, 0.03, 0.05]], 0.012);                        // side stand
  kit.rail('metal', IRON, [[-0.1, 0.2, -0.3], [-0.14, 0.05, -0.38], [0.14, 0.05, -0.38], [0.1, 0.2, -0.3]], 0.012);

  // Fork and front mudguard.
  kit.tubes('metal', STEEL, [0.078, r, frontZ], [0.07, 0.62, frontZ - 0.11], 0.024, 0.02, 8);
  if (sp.chromeFender) kit.fender('metal', CHROME, [r, frontZ], r + 0.03, 35, 150, 0.085, 0.02);
  else kit.fender('paint', B, [r, frontZ], r + 0.03, 30, 150, 0.075, 0.016);

  // Extras.
  if (sp.guards) for (const s of [-1, 1]) kit.rail('metal', 0x8e9498, [[s * 0.16, 0.36, frontZ - 0.22], [s * 0.29, 0.38, frontZ - 0.3], [s * 0.29, 0.38, -0.02], [s * 0.2, 0.36, -0.1]], 0.013);
  if (sp.frontRack) {
    kit.rail('metal', IRON, [[-0.17, 0.74, frontZ + 0.01], [-0.17, 0.74, frontZ + 0.25], [0.17, 0.74, frontZ + 0.25], [0.17, 0.74, frontZ + 0.01]], 0.011);
    for (const s of [-1, 1]) kit.tube('metal', IRON, [s * 0.17, 0.74, frontZ + 0.2], [s * 0.12, 0.56, frontZ + 0.02], 0.009, 0.009, 5);
    kit.tube('metal', IRON, [-0.17, 0.74, frontZ + 0.13], [0.17, 0.74, frontZ + 0.13], 0.008, 0.008, 5);
  }
  if (sp.basket) {
    const z0 = frontZ + 0.02, z1 = frontZ + 0.24, y0 = 0.66, y1 = 0.86, hw = 0.19, wire = 0x8d9396;
    for (const y of [y0, (y0 + y1) / 2, y1]) kit.rail('metal', wire, [[-hw, y, z0], [-hw, y, z1], [hw, y, z1], [hw, y, z0], [-hw, y, z0]], y === y1 ? 0.008 : 0.004, 4);
    for (let i = 0; i <= 4; i++) { const x = -hw + i * hw / 2; kit.rail('metal', wire, [[x, y1, z0], [x, y0, z0], [x, y0, z1], [x, y1, z1]], 0.004, 4); }
    for (const z of [z0 + 0.07, z0 + 0.15]) kit.rail('metal', wire, [[-hw, y1, z], [-hw, y0, z], [hw, y0, z], [hw, y1, z]], 0.004, 4);
    if (sp.onions) {
      kit.ball('plastic', 0xf3ede6, [-0.06, 0.75, z0 + 0.11], 0.1, 0.08, 0.08);
      kit.box('plastic', 0xd84a3e, 0.05, 0.13, 0.15, [-0.06, 0.75, z0 + 0.11]);
      for (const [x, lean] of [[0.07, -0.25], [0.1, -0.12], [0.04, -0.34]]) kit.tube('plastic', 0x3d8f3c, [x, 0.7, z0 + 0.1], [x + lean * 0.3, 0.99, z0 + 0.13], 0.012, 0.007, 5);
    }
  }

  // Handlebar: cover with the dash, grips, levers, mirrors. Local to the stem pivot.
  const barY = 0.985 * k, barZ = frontZ - 0.29, gripX = 0.33 * W;
  if (sp.lamp === 'bar') {
    stem.sweep('paint', B, [[0.0, 0.11, 0.1, 0.055], [0.03, 0.04, 0.21, 0.075], [0.04, -0.05, 0.2, 0.06]], { exp: 5 });
    stem.box('metal', CHROME, 0.19, 0.105, 0.02, [0, 0.02, 0.125]);
    stem.lens(lamps.headlight, [0, 0.02, 0.135], 0.085, 0.045, 0.02);
  } else if (sp.lamp === 'round-bar') {
    stem.sweep('paint', B, [[0.0, 0.09, 0.09, 0.05], [0.03, 0.02, 0.19, 0.06], [0.04, -0.05, 0.17, 0.05]], { exp: 2.4 });
    stem.ball('metal', CHROME, [0, 0.03, 0.1], 0.085, 0.085, 0.05);
    stem.lens(lamps.headlight, [0, 0.03, 0.125], 0.07, 0.07, 0.035);
  } else {
    stem.sweep('paint', B, [[0.01, 0.1, 0.07, 0.04], [0.035, 0.03, 0.2, 0.06], [0.045, -0.05, 0.19, 0.05]], opt);
  }
  stem.box('plastic', 0x111213, 0.17, 0.012, 0.085, [0, 0.095, -0.03], [0.45, 0, 0]);                 // dash glass
  stem.box('plastic', 0x29c7d9, 0.07, 0.006, 0.04, [0, 0.102, -0.03], [0.45, 0, 0]);
  grips(stem, { x0: 0.2 * W, x1: gripX + 0.02, y: 0.03 });
  mirrors(stem, lamps, { x: 0.19 * W, y: 0.07, z: 0.0, round: !!sp.roundMirrors });
  stem.tube('metal', IRON, [0, -0.02, 0.01], [0, -0.3, 0.07], 0.022, 0.022, 8);

  silencers(kit, [0.175, 0.25, -0.3], [0.195, 0.33, rearZ - 0.3], 0.062);
  return {
    kit: kit.build(`vehicleKit_${id}`), stem: stem.build(`stemKit_${id}`),
    layout: {
      wheels: { front: { r, w: sp.small ? 0.09 : 0.105, z: frontZ, rim: sp.rim, disc: 1 }, rear: { r, w: sp.small ? 0.1 : 0.12, z: rearZ, rim: sp.rim, disc: sp.small ? 0 : 1 } },
      stem: [0, barY - 0.03, barZ], headlight: [0, 0.72, frontZ + 0.06],
      tail: { pos: [0, tail, rearZ - 0.345], size: [0.085, 0.035, 0.03] },
      pose: { hip: [0.78, -0.05], grip: [gripX - 0.02, barY, barZ], foot: [0.21, 0.39, frontZ - 0.42], lean: 0.18 },
      cargo: [sp.stepSeat ? 0.02 : -0.02, sp.small ? 0.04 : 0], flap: [0, 0.27, rearZ - r - 0.06], phone: [0.14, 0.13, 0.02]
    }
  };
}

// ---------------------------------------------------------------------------
// Motorcycles: tank, engine, frame, seat and tail over a swingarm and a fork.
const BIKES = {
  // Retro standard 125: teardrop tank, air-cooled single, flat seat, megaphone pipe.
  wolf125: { style: 'retro', body: 0x16202e, frame: 0x1d1f21, seat: 0x2a211c, rim: CHROME, rf: 0.29, rr: 0.29, wf: 0.085, wr: 0.1, front: 0.68, rear: -0.6 },
  // Supersport: full fairing, clip-ons, raised tail, twin front discs.
  bike_sport: { style: 'sport', body: 0xc81e2b, accent: 0xf1f1ee, frame: 0x1a1b1d, seat: 0x17181a, rim: 0x1c1d1f, rf: 0.305, rr: 0.31, wf: 0.115, wr: 0.17, front: 0.74, rear: -0.68 },
  // Naked street bike: exposed twin, trellis frame, wide flat bar.
  bike_naked: { style: 'naked', body: 0x2d3a8c, accent: 0xe0892c, frame: 0xd2452e, seat: 0x1a1b1d, rim: 0x202224, rf: 0.305, rr: 0.31, wf: 0.115, wr: 0.16, front: 0.73, rear: -0.68 },
  // Cruiser: long and low, raked fork, V-twin, deep mudguards, saddlebags.
  bike_cruiser: { style: 'cruiser', body: 0x0f1113, accent: 0x7a1f24, frame: 0x18191b, seat: 0x3a2618, rim: CHROME, rf: 0.33, rr: 0.305, wf: 0.11, wr: 0.18, front: 0.92, rear: -0.74 }
};

function buildBike(id, factory) {
  const sp = BIKES[id], lamps = factory.materials, kit = new Kit(), stem = new Kit();
  const { style, rf, rr, front: fz, rear: rz } = sp, B = sp.body, F = sp.frame;
  const sport = style === 'sport', naked = style === 'naked', cruiser = style === 'cruiser', retro = style === 'retro';
  let layout;

  // Swingarm, chain and rear brake.
  const pivot = cruiser ? [0.36, -0.18] : [0.42, -0.2];
  kit.tubes('metal', cruiser || retro ? 0x2a2c2e : 0x9aa0a3, [0.095, pivot[0], pivot[1]], [0.1, rr, rz], 0.03, 0.024, 6);
  kit.tube('metal', 0x8d8f91, [-0.115, pivot[0] - 0.01, pivot[1] + 0.06], [-0.115, rr, rz], 0.009, 0.009, 4);
  kit.tube('metal', 0x77797b, [-0.11, rr, rz], [-0.125, rr, rz], rr * 0.42, rr * 0.42, 14);          // sprocket
  // Fork legs up to the yoke.
  const head = cruiser ? [0.9, 0.44] : retro ? [0.88, 0.4] : sport ? [0.84, 0.47] : [0.88, 0.44];
  const forkX = cruiser ? 0.11 : 0.09;
  kit.tubes('metal', sport || naked ? 0xc9a23a : CHROME, [forkX, head[0] + 0.02, head[1]], [forkX, (head[0] + rf) / 2, (head[1] + fz) / 2], 0.026, 0.026, 8);
  kit.tubes('metal', sport || naked ? 0x2a2c2e : STEEL, [forkX, (head[0] + rf) / 2, (head[1] + fz) / 2], [forkX, rf, fz], 0.021, 0.021, 8);
  kit.box('metal', IRON, forkX * 2 + 0.07, 0.03, 0.06, [0, head[0] + 0.02, head[1]]);
  kit.box('metal', IRON, forkX * 2 + 0.07, 0.03, 0.06, [0, head[0] - 0.16, head[1] + (fz - head[1]) * 0.28]);
  if (cruiser) kit.fender('paint', B, [rf, fz], rf + 0.035, 20, 170, 0.085, 0.02);
  else if (retro) kit.fender('metal', CHROME, [rf, fz], rf + 0.03, 25, 160, 0.06, 0.014);
  else kit.fender('paint', B, [rf, fz], rf + 0.03, 40, 150, 0.07, 0.016);

  if (sport || naked) {
    // Engine, radiator and frame.
    for (const s of [-1, 1]) {
      kit.box('metal', 0xbd4126, 0.053, 0.114, 0.056, [s * 0.079, rf + 0.084, fz - 0.135], [-0.51, 0, 0]);
      kit.tube('metal', 0x545a62, [s * 0.095, rf, fz], [s * 0.112, rf, fz], 0.029, 0.029, 10);
      kit.tube('metal', 0x646970, [s * 0.1, 0.423, 0.035], [s * 0.181, 0.423, 0.035], 0.139, 0.132, 18);
      kit.tube('metal', 0x242a30, [s * 0.182, 0.423, 0.035], [s * 0.193, 0.423, 0.035], 0.112, 0.106, 18);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3, y = 0.423 + 0.118 * Math.cos(a), z = 0.035 + 0.118 * Math.sin(a);
        kit.tube('metal', CHROME, [s * 0.18, y, z], [s * 0.188, y, z], 0.008, 0.008, 6);
      }
    }
    for (let i = 0; i < 6; i++) kit.box('metal', 0x888e92, 0.279, 0.009, 0.16, [0, 0.56 + i * 0.022, 0.18 + i * 0.007]);
    kit.sweep('metal', 0x4b4f52, [[0.46, 0.3, 0.14, 0.15], [0.42, 0.06, 0.165, 0.17], [0.44, -0.16, 0.14, 0.13]], { exp: 4 });
    kit.box('metal', 0x3a3d40, 0.26, 0.14, 0.2, [0, 0.62, 0.2], [0.35, 0, 0]);                       // cylinder head
    kit.box('plastic', 0x151617, 0.3, 0.22, 0.03, [0, 0.52, 0.42], [-0.18, 0, 0]);                   // radiator
    if (naked) {
      for (const s of [-1, 1]) {
        kit.rail('metal', F, [[s * 0.08, head[0] - 0.02, head[1] - 0.03], [s * 0.16, 0.72, 0.18], [s * 0.15, 0.6, -0.08], [s * 0.1, pivot[0], pivot[1]]], 0.018);
        kit.rail('metal', F, [[s * 0.08, head[0] - 0.14, head[1]], [s * 0.15, 0.6, -0.08]], 0.014);
        kit.rail('metal', F, [[s * 0.16, 0.72, 0.18], [s * 0.15, 0.56, 0.3]], 0.014);
        kit.rail('metal', F, [[s * 0.13, 0.74, -0.1], [s * 0.11, 0.86, -0.56]], 0.015);              // subframe
      }
      kit.pair('paint', sp.accent, [[0.6, 0.46, 0.012, 0.09, 0.165], [0.66, 0.36, 0.012, 0.07, 0.175]], { exp: 3, segs: 8 }); // radiator shrouds
    } else {
      kit.pair('metal', 0x8f9497, [[head[0] - 0.05, head[1] - 0.04, 0.02, 0.05, 0.1], [0.7, 0.1, 0.022, 0.06, 0.165], [0.5, -0.16, 0.02, 0.05, 0.13]], { exp: 3, segs: 8 }); // twin-spar frame
    }
    // Tank.
    kit.sweep('paint', B, [[0.86, 0.36, 0.09, 0.06], [0.92, 0.22, 0.17, 0.115], [0.915, 0.04, 0.165, 0.105], [0.84, -0.1, 0.11, 0.06]], { exp: 2.8 });
    kit.ball('metal', IRON, [0, 1.03, 0.22], 0.035, 0.012, 0.035, null, 10, 4);
    // Seat and tail.
    const tailTop = sport ? 0.99 : 0.9;
    kit.sweep('plastic', sp.seat, [[0.815, -0.1, 0.1, 0.025], [0.8, -0.26, 0.145, 0.035], [0.82, -0.4, 0.13, 0.03]], { exp: 3 });
    kit.sweep('paint', B, [[0.8, -0.34, 0.12, 0.05], [0.86, -0.52, 0.115, 0.055], [tailTop - 0.04, -0.74, 0.08, 0.045], [tailTop, -0.9, 0.03, 0.018]], { exp: 3 });
    kit.sweep('plastic', sp.seat, [[0.895, -0.46, 0.085, 0.02], [tailTop - 0.005, -0.68, 0.07, 0.018]], { exp: 3 });
    for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.1, tailTop - 0.09, -0.8], 0.022, 0.016, 0.03);
    kit.rail('plastic', 0x1c1d1f, [[0, tailTop - 0.08, -0.82], [0, 0.62, -1.0]], 0.014);             // plate hanger
    plate(kit, [0, 0.58, -1.02], -0.25);
    kit.fender('plastic', 0x1c1d1f, [rr, rz], rr + 0.03, 20, -40, 0.09);                              // hugger
    // Rearsets and stand.
    for (const s of [-1, 1]) {
      kit.box('metal', 0x8f9497, 0.012, 0.13, 0.07, [s * 0.165, 0.46, -0.24]);
      kit.tube('metal', 0x2a2c2e, [s * 0.165, 0.42, -0.25], [s * 0.24, 0.42, -0.25], 0.012, 0.012, 6);
    }
    kit.rail('metal', IRON, [[-0.13, 0.32, 0.0], [-0.24, 0.03, 0.06]], 0.012);

    if (sport) {
      // Fairing: nose, flanks and belly as one shell, with the screen on top.
      kit.sweep('paint', B, [[0.8, fz + 0.07, 0.05, 0.05], [0.82, fz - 0.07, 0.165, 0.14], [0.76, 0.46, 0.2, 0.22], [0.58, 0.24, 0.185, 0.25], [0.45, 0.0, 0.16, 0.17], [0.4, -0.16, 0.1, 0.09]], { exp: 3 });
      kit.pair('paint', sp.accent, [[0.74, 0.52, 0.008, 0.03, 0.2], [0.6, 0.28, 0.008, 0.035, 0.192], [0.5, 0.06, 0.008, 0.025, 0.166]], { exp: 3, segs: 8 });
      kit.ball('plastic', 0x1a2026, [0, 0.98, fz - 0.16], 0.13, 0.085, 0.15, [-0.75, 0, 0], 12, 8);
      for (const s of [-1, 1]) kit.lens(lamps.headlight, [s * 0.07, 0.83, fz + 0.035], 0.05, 0.022, 0.04, [0, 0, s * 0.3]);
      for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.185, 0.86, fz - 0.14], 0.016, 0.022, 0.03);
      // Clip-on bars below the yoke.
      stem.box('metal', IRON, 0.24, 0.03, 0.07, [0, 0.0, 0.0]);
      grips(stem, { x0: 0.14, x1: 0.28, y: -0.03, z: -0.03, weights: true });
      stem.box('plastic', 0x101112, 0.14, 0.07, 0.02, [0, 0.07, 0.08], [0.5, 0, 0]);
      mirrors(stem, lamps, { x: 0.15, y: 0.06, z: 0.2, reach: 0.16, rise: 0.1 });
      layout = { stem: [0, head[0] + 0.05, head[1]], headlight: [0, 0.83, fz + 0.08], pose: { hip: [0.82, -0.24], grip: [0.26, head[0] + 0.02, head[1] - 0.03], foot: [0.2, 0.45, -0.24], lean: 0.62 }, cargo: [0.14, -0.3], phone: [0.07, 0.1, -0.02] };
      silencers(kit, [0.17, 0.42, -0.26], [0.2, 0.6, -0.66], 0.062);
    } else {
      // Headlamp pod with a fly screen.
      kit.ball('plastic', 0x1c1d1f, [0, 0.86, fz - 0.14], 0.1, 0.09, 0.08);
      kit.lens(lamps.headlight, [0, 0.86, fz - 0.08], 0.08, 0.06, 0.03);
      kit.box('plastic', 0x1a2026, 0.2, 0.1, 0.012, [0, 0.98, fz - 0.15], [-0.55, 0, 0]);
      for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.16, 0.88, fz - 0.2], 0.018, 0.018, 0.03);
      // Wide flat bar on risers.
      stem.tubes('metal', IRON, [0.05, 0, 0], [0.05, 0.09, -0.02], 0.014, 0.014, 6);
      stem.rail('metal', IRON, [[-0.37, 0.12, -0.06], [-0.12, 0.09, -0.02], [0.12, 0.09, -0.02], [0.37, 0.12, -0.06]], 0.013);
      grips(stem, { x0: 0.25, x1: 0.38, y: 0.12, z: -0.06 });
      stem.box('plastic', 0x101112, 0.12, 0.07, 0.02, [0, 0.14, 0.03], [0.6, 0, 0]);
      mirrors(stem, lamps, { x: 0.24, y: 0.13, z: -0.05, reach: 0.1, rise: 0.2 });
      layout = { stem: [0, head[0] + 0.04, head[1]], headlight: [0, 0.86, fz - 0.04], pose: { hip: [0.81, -0.2], grip: [0.35, head[0] + 0.16, head[1] - 0.06], foot: [0.2, 0.45, -0.22], lean: 0.34 }, cargo: [0.16, -0.26], phone: [0.1, 0.2, -0.02] };
      silencers(kit, [0.17, 0.4, -0.24], [0.21, 0.52, -0.6], 0.06);
    }
    layout.tail = { pos: [0, tailTop - 0.03, -0.905], size: [0.05, 0.02, 0.02] };
    layout.flap = [0, 0.3, rz - rr - 0.02];
    // Cargo rack over the tail.
    const rackY = 0.74 + layout.cargo[0] - 0.015, rackZ = -0.55 + layout.cargo[1];
    kit.rail('metal', IRON, [[-0.17, rackY, rackZ + 0.22], [-0.17, rackY, rackZ - 0.22], [0.17, rackY, rackZ - 0.22], [0.17, rackY, rackZ + 0.22], [-0.17, rackY, rackZ + 0.22]], 0.011);
    kit.tubes('metal', IRON, [0.1, rackY, rackZ + 0.1], [0.11, tailTop - 0.14, -0.6], 0.01, 0.01, 5);
  } else {
    // Retro standard and cruiser share a cradle frame and an air-cooled engine.
    const seatY = cruiser ? 0.68 : 0.8, tankY = cruiser ? 0.8 : 0.86;
    kit.rail('metal', F, [[0, head[0] - 0.04, head[1] - 0.03], [0, tankY - 0.1, 0.1], [0, seatY - 0.05, -0.22]], 0.022);
    for (const s of [-1, 1]) kit.rail('metal', F, [[s * 0.03, head[0] - 0.14, head[1]], [s * 0.1, 0.26, 0.26], [s * 0.1, 0.24, -0.1], [s * 0.09, pivot[0], pivot[1]], [s * 0.1, seatY - 0.06, -0.3]], 0.018);
    // Crankcase and cylinder(s) with fins.
    kit.sweep('metal', 0x9a9fa2, [[0.36, 0.24, 0.1, 0.1], [0.35, 0.04, 0.14, 0.12], [0.37, -0.14, 0.11, 0.09]], { exp: 3.2 });
    kit.ball('metal', CHROME, [0.145, 0.35, 0.03], 0.02, 0.09, 0.09, null, 12, 6);
    const barrels = cruiser ? [[0.36, 0.1, 0.63, 0.24], [0.36, 0.02, 0.63, -0.1]] : [[0.4, 0.1, 0.66, 0.17]];
    for (const [y0, z0, y1, z1] of barrels) {
      kit.tube('metal', 0x55595c, [0, y0, z0], [0, y1, z1], 0.075, 0.07, 10);
      for (let i = 1; i <= 5; i++) { const t = i / 6; kit.tube('metal', cruiser ? CHROME : 0xa5aaad, [0, y0 + (y1 - y0) * t - 0.004, z0 + (z1 - z0) * t], [0, y0 + (y1 - y0) * t + 0.004, z0 + (z1 - z0) * t], 0.1, 0.1, 10); }
      kit.ball('metal', cruiser ? CHROME : 0x8f9497, [0, y1 + 0.02, z1 + (z1 - z0) * 0.08], 0.085, 0.05, 0.085, null, 10, 6);
    }
    if (cruiser) kit.ball('metal', CHROME, [0.13, 0.52, 0.07], 0.035, 0.085, 0.085, null, 12, 6);       // air cleaner
    // Teardrop tank.
    if (cruiser) kit.sweep('paint', B, [[0.78, 0.42, 0.08, 0.05], [0.83, 0.28, 0.165, 0.1], [0.8, 0.06, 0.14, 0.085], [0.72, -0.1, 0.08, 0.04]], { exp: 2.3 });
    else kit.sweep('paint', B, [[0.85, 0.36, 0.07, 0.05], [0.89, 0.24, 0.135, 0.095], [0.87, 0.06, 0.125, 0.085], [0.82, -0.08, 0.08, 0.04]], { exp: 2.3 });
    if (sp.accent) kit.pair('paint', sp.accent, [[0.82, 0.3, 0.006, 0.035, 0.163], [0.79, 0.08, 0.006, 0.03, 0.14]], { exp: 3, segs: 8 });
    else kit.pair('metal', CHROME, [[0.88, 0.26, 0.006, 0.03, 0.135], [0.86, 0.1, 0.006, 0.026, 0.126]], { exp: 3, segs: 8 });
    kit.ball('metal', CHROME, [0, tankY + (cruiser ? 0.13 : 0.125), 0.22], 0.035, 0.012, 0.035, null, 10, 4);
    // Round headlamp, instruments, signals.
    const lampY = cruiser ? 0.86 : 0.88, lampZ = head[1] + (cruiser ? 0.2 : 0.17);
    kit.ball('metal', CHROME, [0, lampY, lampZ - 0.03], 0.09, 0.09, 0.08);
    kit.lens(lamps.headlight, [0, lampY, lampZ + 0.02], 0.075, 0.075, 0.035);
    for (const s of [-1, 1]) {
      kit.tube('metal', CHROME, [s * 0.1, lampY, lampZ - 0.06], [s * 0.19, lampY, lampZ - 0.06], 0.008, 0.008, 5);
      kit.lens(lamps.turnSignal, [s * 0.2, lampY, lampZ - 0.06], 0.026, 0.026, 0.03);
    }
    if (cruiser) {
      // Scooped seat, pillion pad, deep rear mudguard, saddlebags, sissy bar.
      kit.sweep('plastic', sp.seat, [[0.7, -0.08, 0.1, 0.03], [0.67, -0.24, 0.17, 0.045], [0.72, -0.4, 0.15, 0.05]], { exp: 2.8 });
      kit.sweep('plastic', sp.seat, [[0.73, -0.42, 0.1, 0.025], [0.72, -0.6, 0.1, 0.025]], { exp: 3 });
      kit.fender('paint', B, [rr, rz], rr + 0.04, 70, -75, 0.11, 0.02);
      for (const s of [-1, 1]) {
        kit.sweep('plastic', 0x33241a, [[0.5, rz + 0.2, 0.05, 0.13, s * 0.19], [0.5, rz - 0.18, 0.05, 0.13, s * 0.19]], { exp: 3.5 });
        kit.box('metal', CHROME, 0.008, 0.03, 0.03, [s * 0.243, 0.5, rz]);
        kit.lens(lamps.turnSignal, [s * 0.13, 0.62, rz - 0.3], 0.024, 0.024, 0.03);
      }
      kit.rail('metal', CHROME, [[-0.12, 0.7, -0.62], [-0.11, 0.98, -0.72], [0.11, 0.98, -0.72], [0.12, 0.7, -0.62]], 0.011);
      plate(kit, [0, 0.42, rz - rr - 0.07], -0.15);
      // Forward controls and floorboards.
      for (const s of [-1, 1]) { kit.tube('metal', CHROME, [s * 0.1, 0.27, 0.3], [s * 0.25, 0.27, 0.34], 0.012, 0.012, 6); kit.box('metal', IRON, 0.09, 0.015, 0.2, [s * 0.25, 0.28, 0.4]); }
      kit.rail('metal', IRON, [[-0.12, 0.26, 0.05], [-0.27, 0.03, 0.1]], 0.012);
      // Pulled-back bar.
      stem.rail('metal', CHROME, [[-0.41, 0.14, -0.24], [-0.3, 0.2, -0.05], [-0.07, 0.04, 0], [0.07, 0.04, 0], [0.3, 0.2, -0.05], [0.41, 0.14, -0.24]], 0.013);
      grips(stem, { x0: 0.39, x1: 0.41, y: 0.14, z: -0.24, levers: false, weights: false });
      for (const s of [-1, 1]) stem.tube('plastic', RUBBER, [s * 0.4, 0.145, -0.2], [s * 0.42, 0.13, -0.34], 0.019, 0.019, 8);
      stem.ball('metal', CHROME, [0, 0.07, 0.03], 0.05, 0.03, 0.05, null, 10, 6);
      mirrors(stem, lamps, { x: 0.34, y: 0.16, z: -0.05, reach: 0.1, rise: 0.1, round: true });
      layout = { stem: [0, head[0] + 0.04, head[1]], headlight: [0, lampY, lampZ + 0.05], pose: { hip: [0.7, -0.24], grip: [0.4, head[0] + 0.18, head[1] - 0.26], foot: [0.25, 0.32, 0.4], lean: -0.06 }, cargo: [0.01, -0.3], phone: [0.1, 0.22, -0.06],
        tail: { pos: [0, 0.62, rz - rr - 0.045], size: [0.05, 0.03, 0.02] }, flap: [0, 0.2, rz - rr - 0.05] };
      silencers(kit, [0.17, 0.25, -0.1], [0.2, 0.26, -0.95], 0.045, { chrome: true });
      kit.tube('metal', CHROME, [0.16, 0.33, -0.05], [0.19, 0.37, -0.82], 0.04, 0.045, 10);
      kit.tube('metal', CHROME, [0.1, 0.5, 0.26], [0.16, 0.3, 0.02], 0.024, 0.024, 6);
      kit.tube('metal', CHROME, [0.1, 0.5, -0.08], [0.16, 0.33, -0.06], 0.024, 0.024, 6);
      const rackY = 0.74 + layout.cargo[0] - 0.015, rackZ = -0.55 + layout.cargo[1];
      kit.rail('metal', CHROME, [[-0.17, rackY, rackZ + 0.2], [-0.17, rackY, rackZ - 0.22], [0.17, rackY, rackZ - 0.22], [0.17, rackY, rackZ + 0.2]], 0.011);
      return finishBike(id, sp, kit.build(`vehicleKit_${id}`), stem, layout);
    }
    // Retro: long flat seat, chrome shocks, short mudguard, rear rack.
    kit.sweep('plastic', sp.seat, [[0.81, -0.06, 0.09, 0.025], [0.8, -0.2, 0.135, 0.04], [0.81, -0.5, 0.135, 0.04], [0.81, -0.66, 0.1, 0.03]], { exp: 3.4 });
    kit.pair('paint', B, [[0.62, -0.06, 0.012, 0.07, 0.13], [0.62, -0.28, 0.012, 0.06, 0.13]], { exp: 3.5, segs: 8 }); // side covers
    kit.fender('metal', CHROME, [rr, rz], rr + 0.035, 60, -70, 0.065, 0.014);
    shocks(kit, CHROME, [rr + 0.02, rz + 0.02], [0.74, -0.36], 0.13);
    kit.rail('metal', CHROME, [[-0.14, 0.8, -0.6], [-0.14, 0.82, -0.9], [0.14, 0.82, -0.9], [0.14, 0.8, -0.6]], 0.011);
    for (const s of [-1, 1]) kit.lens(lamps.turnSignal, [s * 0.15, 0.72, -0.8], 0.026, 0.026, 0.03);
    plate(kit, [0, 0.5, rz - rr - 0.08]);
    for (const s of [-1, 1]) kit.tube('metal', IRON, [s * 0.1, 0.36, -0.04], [s * 0.22, 0.36, -0.04], 0.013, 0.013, 6);
    kit.rail('metal', IRON, [[-0.11, 0.26, 0.02], [-0.22, 0.03, 0.08]], 0.012);
    stem.tubes('metal', CHROME, [0.05, 0, 0], [0.05, 0.07, -0.02], 0.013, 0.013, 6);
    stem.rail('metal', CHROME, [[-0.35, 0.14, -0.1], [-0.18, 0.13, -0.03], [-0.06, 0.07, -0.02], [0.06, 0.07, -0.02], [0.18, 0.13, -0.03], [0.35, 0.14, -0.1]], 0.012);
    grips(stem, { x0: 0.24, x1: 0.36, y: 0.14, z: -0.1 });
    for (const s of [-1, 1]) stem.ball('metal', CHROME, [s * 0.055, 0.11, 0.04], 0.045, 0.03, 0.045, [0.5, 0, 0], 10, 6); // clocks
    mirrors(stem, lamps, { x: 0.22, y: 0.14, z: -0.08, reach: 0.08, rise: 0.2, round: true });
    layout = { stem: [0, head[0] + 0.04, head[1]], headlight: [0, lampY, lampZ + 0.05], pose: { hip: [0.81, -0.2], grip: [0.33, head[0] + 0.18, head[1] - 0.1], foot: [0.2, 0.4, -0.04], lean: 0.2 }, cargo: [0.085, -0.22], phone: [0.1, 0.2, -0.04],
      tail: { pos: [0, 0.66, rz - rr - 0.02], size: [0.045, 0.035, 0.02] }, flap: [0, 0.26, rz - rr - 0.04] };
    silencers(kit, [0.14, 0.3, -0.1], [0.19, 0.42, -0.8], 0.05, { chrome: true });
    kit.tube('metal', CHROME, [0.05, 0.62, 0.2], [0.14, 0.3, -0.08], 0.02, 0.02, 6);
  }
  return finishBike(id, sp, kit.build(`vehicleKit_${id}`), stem, layout);
}

function finishBike(id, sp, group, stem, layout) {
  layout.wheels = {
    front: { r: sp.rf, w: sp.wf, z: sp.front, rim: sp.rim, disc: sp.style === 'sport' || sp.style === 'naked' ? 2 : 1 },
    rear: { r: sp.rr, w: sp.wr, z: sp.rear, rim: sp.rim, disc: 1 }
  };
  return { kit: group, stem: stem.build(`stemKit_${id}`), layout };
}

export const RIDE_IDS = [...Object.keys(SCOOTERS), ...Object.keys(BIKES)];
export const isHeavyBike = (id) => id.startsWith('bike_');

export function buildRide(id, factory) {
  return SCOOTERS[id] ? buildScooter(id, factory) : buildBike(BIKES[id] ? id : 'bike_naked', factory);
}

// Fits the rides onto a player scooter group. `parts` are the pieces the rest
// of the game already knows by name; a ride moves them to where its frame
// wants them. Bodies are built the first time they are shown.
export function installRides(scooter, factory, parts) {
  const rides = new Map();
  const kits = new Map();
  for (const id of RIDE_IDS) {
    const holder = new THREE.Group();
    holder.name = `vehicleKit_${id}`;
    holder.visible = false;
    scooter.add(holder);
    kits.set(id, holder);
  }
  const stemHolder = new THREE.Group();
  stemHolder.name = 'stemKit';
  parts.stem.add(stemHolder);

  const setVehicle = (id, exhaust = 'stock') => {
    if (!kits.has(id)) id = 'cygnus';
    if (!rides.has(id)) {
      const ride = buildRide(id, factory), holder = kits.get(id);
      holder.add(...ride.kit.children.slice());
      holder.userData.exhaust = ride.kit.userData.exhaust;
      ride.stem.visible = false;
      stemHolder.add(ride.stem);
      rides.set(id, { ...ride, kit: holder });
    }
    const ride = rides.get(id), L = ride.layout;
    for (const [other, holder] of kits) holder.visible = other === id;
    for (const [other, r] of rides) r.stem.visible = other === id;
    const pipes = ride.kit.userData.exhaust;
    if (pipes) { pipes.stock.visible = exhaust !== 'white_iron'; pipes.tuned.visible = exhaust === 'white_iron'; }
    setWheel(parts.frontWheel, L.wheels.front);
    setWheel(parts.rearWheel, L.wheels.rear);
    parts.stem.position.set(...L.stem);
    parts.phone?.position.set(...L.phone);
    parts.headSpot?.position.set(L.headlight[0], L.headlight[1], L.headlight[2] + 0.05);
    if (parts.brakeLamp) { parts.brakeLamp.position.set(...L.tail.pos); parts.brakeLamp.scale.set(...L.tail.size); }
    parts.brakeGlow?.position.set(L.tail.pos[0], L.tail.pos[1], L.tail.pos[2] - 0.06);
    parts.flap?.position.set(...L.flap);
    parts.cargo?.position.set(0, L.cargo[0], L.cargo[1]);
    if (parts.rider) {
      parts.rider.position.set(0, L.pose.hip[0], L.pose.hip[1]);
      parts.rider.userData.setPose?.({
        grip: [L.pose.grip[0], L.pose.grip[1] - L.pose.hip[0], L.pose.grip[2] - L.pose.hip[1]],
        foot: [L.pose.foot[0], L.pose.foot[1] - L.pose.hip[0], L.pose.foot[2] - L.pose.hip[1]],
        lean: L.pose.lean
      });
    }
    scooter.userData.vehicleId = id;
    scooter.userData.rideLayout = L;
    return ride;
  };
  scooter.userData.setVehicle = setVehicle;
  setVehicle('cygnus');
  return setVehicle;
}

// Each ride owns its baked body geometry, but the material and wheel meshes
// are shared. Cache only the original body vertices, never tint the material.
const paintedPanels = new WeakMap();
export function bodyColor(id) {
  return (SCOOTERS[id] || BIKES[id]).body;
}
export function repaintRide(scooter, colour = null) {
  const id = scooter.userData.vehicleId;
  const base = bodyColor(id), finish = colour ?? base;
  const holder = scooter.getObjectByName('vehicleKit_' + id);
  if ((holder.userData.finish ?? base) === finish) return;
  const source = new THREE.Color(base), target = new THREE.Color(finish);
  for (const group of [holder, scooter.getObjectByName('stemKit_' + id)]) {
    for (const mesh of group.children) {
      if (mesh.material !== PAINT) continue;
      const c = mesh.geometry.getAttribute('color');
      let indices = paintedPanels.get(c);
      if (!indices) {
        indices = [];
        for (let i = 0; i < c.count; i++) {
          if (Math.abs(c.getX(i) - source.r) + Math.abs(c.getY(i) - source.g)
              + Math.abs(c.getZ(i) - source.b) < 1e-6) indices.push(i);
        }
        paintedPanels.set(c, indices);
      }
      for (const i of indices) c.setXYZ(i, target.r, target.g, target.b);
      c.needsUpdate = true;
    }
  }
  holder.userData.finish = finish;
}

export const LAMP_LENS = LENS;
