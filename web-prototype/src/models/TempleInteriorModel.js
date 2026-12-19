// The inside of the Mazu temple's main hall: unlit vertex-coloured meshes parked far under the
// map and only shown while the player is inside (same trick as the convenience store).
// Door wall at -Z, the goddess in her shrine at +Z, the great incense burner in the middle.
import * as THREE from 'three';
import { ColorParts } from './ColorMerge.js';
import { TEMPLE_ROOM, TEMPLE_SOLIDS } from '../game/TempleVisit.js';

export const TEMPLE_ORIGIN = { x: 80, y: -300, z: 0 };

const RED = 0xa8261f, RED_DARK = 0x7c1a16, GOLD = 0xe3ad2a, GOLD_DARK = 0xb8871c, WOOD = 0x5a2f1d, STONE = 0xb9b2a4, STONE_DARK = 0x8d877b;
const GREEN = 0x1f7a55, BLUE = 0x1b4f9c, SKIN = 0xf0c9a4, BLACK = 0x1b1512;

function bakeShade(geo) {
  const n = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < c.count; i++) {
    const ny = n.getY(i), nx = n.getX(i);
    const k = ny > 0.5 ? 1 : ny < -0.5 ? 0.6 : 0.76 + 0.12 * Math.abs(nx);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
}

// A seated or standing robed figure, feet at (x, y, z), facing -Z (towards the door).
function figure(p, x, y, z, { robe, trim = GOLD, face = SKIN, scale = 1, crown = GOLD, seated = true }) {
  const s = scale, h = seated ? 0.55 : 0.95;
  p.cyl(0.3 * s, 0.46 * s, h * s, robe, x, y + h * s / 2, z, 10);
  p.cyl(0.24 * s, 0.3 * s, 0.5 * s, robe, x, y + (h + 0.25) * s, z, 10);
  p.box(0.5 * s, 0.07 * s, 0.34 * s, trim, x, y + (h + 0.06) * s, z);
  p.box(0.16 * s, 0.4 * s, 0.03 * s, trim, x, y + (h + 0.25) * s, z - 0.26 * s);
  for (const sx of [-1, 1]) {
    p.box(0.16 * s, 0.4 * s, 0.2 * s, robe, x + sx * 0.33 * s, y + (h + 0.22) * s, z - 0.04 * s, 0, 0, sx * 0.25);
    p.box(0.1 * s, 0.1 * s, 0.1 * s, face, x + sx * 0.16 * s, y + (h + 0.1) * s, z - 0.26 * s);
  }
  p.cyl(0.15 * s, 0.14 * s, 0.28 * s, face, x, y + (h + 0.66) * s, z, 10);
  p.box(0.04 * s, 0.03 * s, 0.02 * s, BLACK, x - 0.06 * s, y + (h + 0.7) * s, z - 0.145 * s);
  p.box(0.04 * s, 0.03 * s, 0.02 * s, BLACK, x + 0.06 * s, y + (h + 0.7) * s, z - 0.145 * s);
  p.cyl(0.18 * s, 0.16 * s, 0.14 * s, crown, x, y + (h + 0.86) * s, z, 10);
  return y + (h + 0.93) * s;
}

export function templeInteriorGeometries() {
  const X = TEMPLE_ROOM.halfX, Z = TEMPLE_ROOM.halfZ, H = TEMPLE_ROOM.height;
  const p = new ColorParts(), g = new ColorParts();
  const solid = id => TEMPLE_SOLIDS.find(s => s.id === id);

  // Floor: terracotta tiles in a chequer, with a stone path from the door to the altar.
  p.box(X * 2, 0.1, Z * 2, 0x9a4a35, 0, -0.05, 0);
  for (let ix = 0; ix < 12; ix++) for (let iz = 0; iz < 14; iz++) if ((ix + iz) % 2 === 0) p.box(0.98, 0.012, 0.98, 0xa9573f, -X + 0.5 + ix, 0.006, -Z + 0.5 + iz);
  p.box(2.4, 0.016, Z * 2 - 0.2, STONE, 0, 0.008, 0);
  for (let iz = 0; iz < 14; iz++) p.box(2.4, 0.004, 0.03, STONE_DARK, 0, 0.018, -Z + 0.5 + iz);
  // Walls: stone dado, red plaster, a gold fret band; ceiling with painted beams.
  for (const [w, d, x, z] of [[X * 2, 0.2, 0, Z + 0.1], [0.2, Z * 2, -X - 0.1, 0], [0.2, Z * 2, X + 0.1, 0]]) {
    p.box(w, H, d, RED, x, H / 2, z);
    p.box(w + 0.04, 1.0, d + 0.04, STONE, x, 0.5, z);
    p.box(w + 0.05, 0.08, d + 0.05, STONE_DARK, x, 1.02, z);
    p.box(w + 0.03, 0.22, d + 0.03, GOLD_DARK, x, H - 0.9, z);
  }
  // Door wall with the tall doorway standing open to daylight, door leaves folded back.
  for (const sx of [-1, 1]) {
    p.box(X - 1.3, H, 0.2, RED, sx * (X + 1.3) / 2, H / 2, -Z - 0.1);
    p.box(X - 1.3, 1.0, 0.24, STONE, sx * (X + 1.3) / 2, 0.5, -Z - 0.1);
    p.box(0.08, 3.3, 1.2, RED_DARK, sx * 1.34, 1.65, -Z + 0.6, 0, sx * 0.12, 0);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) p.cyl(0.035, 0.035, 0.03, GOLD, sx * (1.29 - j * 0.004), 0.7 + k * 0.6, -Z + 0.25 + j * 0.34, 6, 0, 0, Math.PI / 2);
    // Round lattice windows either side of the door.
    p.cyl(0.62, 0.62, 0.06, STONE, sx * 3.9, 2.3, -Z + 0.02, 16, Math.PI / 2);
    g.add(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 16), 0xf3ead2, sx * 3.9, 2.3, -Z + 0.06, Math.PI / 2);
    for (let k = -2; k <= 2; k++) p.box(0.04, 1.0 - Math.abs(k) * 0.14, 0.03, GREEN, sx * 3.9 + k * 0.18, 2.3, -Z + 0.085);
  }
  p.box(2.8, H - 3.4, 0.2, RED, 0, H - (H - 3.4) / 2, -Z - 0.1);
  p.box(3.0, 0.22, 0.3, GOLD_DARK, 0, 3.42, -Z - 0.05);
  g.box(2.6, 3.3, 0.02, 0xfff4d6, 0, 1.65, -Z - 0.18);                                       // daylight in the doorway
  p.box(2.6, 0.24, 0.3, STONE_DARK, 0, 0.12, -Z + 0.0);                                      // threshold to step over
  p.box(X * 2, 0.1, Z * 2, 0x3d1f17, 0, H + 0.05, 0);
  for (let iz = -3; iz <= 3; iz++) {
    p.box(X * 2, 0.3, 0.26, RED_DARK, 0, H - 0.2, iz * 2.0);
    for (let k = 0; k < 12; k++) p.box(0.5, 0.31, 0.02, k % 2 ? GREEN : BLUE, -X + 0.5 + k, H - 0.2, iz * 2.0 - 0.14);
  }
  for (const sx of [-1, 1]) p.box(0.3, 0.34, Z * 2, RED_DARK, sx * 3.4, H - 0.5, 0);

  // Four round columns on stone drums, a gold dragon coiling up each.
  for (const c of TEMPLE_SOLIDS.filter(s => s.id === 'column')) {
    p.cyl(0.36, 0.42, 0.4, STONE, c.x, 0.2, c.z, 12);
    p.cyl(0.25, 0.27, H - 0.7, RED, c.x, 0.4 + (H - 0.7) / 2, c.z, 12);
    p.box(0.7, 0.2, 0.7, GOLD_DARK, c.x, H - 0.4, c.z);
    for (let k = 0; k < 14; k++) {
      const a = k * 0.9, y = 0.7 + k * 0.27;
      p.box(0.2, 0.16, 0.12, GOLD, c.x + Math.cos(a) * 0.27, y, c.z + Math.sin(a) * 0.27, 0, -a, 0.3);
    }
  }

  // The shrine: a carved gold surround, a red niche, the goddess enthroned with her bead crown.
  const altar = solid('altar');
  p.box(altar.halfX * 2, 1.15, altar.halfZ * 2, WOOD, altar.x, 0.575, altar.z);
  p.box(altar.halfX * 2 + 0.1, 0.08, altar.halfZ * 2 + 0.1, GOLD, altar.x, 1.19, altar.z);
  for (let k = 0; k < 9; k++) p.box(0.5, 0.6, 0.03, k % 2 ? GOLD_DARK : RED, altar.x - 2.6 + k * 0.65, 0.6, altar.z - altar.halfZ - 0.015);
  p.box(4.4, 3.2, 0.12, RED_DARK, 0, 2.85, Z - 0.02);
  for (const sx of [-1, 1]) {
    p.box(0.42, 3.3, 0.5, GOLD, sx * 2.3, 2.85, Z - 0.5);
    for (let k = 0; k < 7; k++) p.box(0.44, 0.1, 0.52, GOLD_DARK, sx * 2.3, 1.45 + k * 0.44, Z - 0.5);
  }
  p.box(5.2, 0.5, 0.6, GOLD, 0, 4.55, Z - 0.5);
  for (let k = 0; k < 11; k++) p.box(0.3, 0.3, 0.62, k % 2 ? RED : GREEN, -2.3 + k * 0.46, 4.2, Z - 0.5);
  g.box(3.6, 0.1, 0.1, 0xffd98a, 0, 4.0, Z - 0.75);                                           // lamp strip in the niche
  p.box(1.5, 0.5, 0.9, GOLD_DARK, 0, 1.45, Z - 0.75);                                         // throne base
  p.box(1.3, 1.5, 0.12, GOLD, 0, 2.4, Z - 0.3);
  const top = figure(p, 0, 1.7, Z - 0.8, { robe: 0xc8251c, scale: 1.5, face: 0xf4d8bd });
  p.box(0.72, 0.06, 0.5, GOLD, 0, top, Z - 0.8);                                              // flat-topped crown board
  for (let k = -3; k <= 3; k++) g.box(0.03, 0.26, 0.03, 0xfff0b8, k * 0.1, top - 0.16, Z - 1.06);   // bead curtain
  // Two smaller side figures in the niche and the attendant generals on their own plinths.
  for (const sx of [-1, 1]) figure(p, sx * 1.2, 1.25, Z - 0.9, { robe: sx < 0 ? 0xd98a1c : 0x2f7d5b, scale: 0.85 });
  for (const [id, robe, face] of [['guardL', 0x2f7d5b, 0x4f9a63], ['guardR', 0xb3261e, 0xc8584a]]) {
    const s = solid(id);
    p.box(1.5, 0.7, 1.5, STONE, s.x, 0.35, s.z);
    p.box(1.6, 0.08, 1.6, STONE_DARK, s.x, 0.74, s.z);
    const t = figure(p, s.x, 0.78, s.z, { robe, face, scale: 1.45, seated: false, crown: GOLD_DARK });
    p.cyl(0.03, 0.03, 2.6, GOLD_DARK, s.x + (s.x < 0 ? 0.6 : -0.6), 2.0, s.z - 0.3, 6);       // halberd
    p.box(0.05, 0.5, 0.3, 0xcfd3d4, s.x + (s.x < 0 ? 0.6 : -0.6), 3.4, s.z - 0.3);
    void t;
  }
  // Offering table: embroidered front, fruit, flowers, cups, a pair of lit candles.
  const off = solid('offering');
  p.box(off.halfX * 2, 0.08, off.halfZ * 2, WOOD, off.x, 1.0, off.z);
  p.box(off.halfX * 2 - 0.1, 0.9, 0.04, 0xb3261e, off.x, 0.52, off.z - off.halfZ + 0.03);
  p.box(1.2, 0.5, 0.045, GOLD, off.x, 0.56, off.z - off.halfZ + 0.03);
  for (const sx of [-1, 1]) {
    p.box(0.1, 0.96, off.halfZ * 2 - 0.1, WOOD, sx * (off.halfX - 0.08), 0.48, off.z);
    p.cyl(0.05, 0.05, 0.34, 0xc8191f, sx * 1.35, 1.21, off.z, 8);
    g.add(new THREE.SphereGeometry(0.045, 6, 5), 0xffd45a, sx * 1.35, 1.42, off.z);
    p.cyl(0.09, 0.06, 0.3, 0x2c6fb0, sx * 0.95, 1.19, off.z + 0.1, 8);                        // vase
    for (let k = 0; k < 5; k++) p.add(new THREE.SphereGeometry(0.06, 6, 5), [0xf2c230, 0xe86fa0, 0xf5f0e6][k % 3], sx * 0.95 + Math.cos(k * 1.3) * 0.09, 1.42 + (k % 2) * 0.06, off.z + 0.1 + Math.sin(k * 1.3) * 0.09);
  }
  for (const [fx, c] of [[-0.45, 0xf08a1c], [0, 0xd9453a], [0.45, 0xe9d24a]]) {
    p.cyl(0.2, 0.12, 0.05, 0xf5f0e6, fx, 1.065, off.z, 12);
    for (let k = 0; k < 4; k++) p.add(new THREE.SphereGeometry(0.075, 7, 5), c, fx + (k < 3 ? Math.cos(k * 2.1) * 0.09 : 0), k < 3 ? 1.16 : 1.27, off.z + (k < 3 ? Math.sin(k * 2.1) * 0.09 : 0));
  }
  for (let k = 0; k < 3; k++) p.cyl(0.035, 0.025, 0.05, 0xf5f0e6, -0.12 + k * 0.12, 1.065, off.z - 0.3, 8);
  // Kneeling cushions in front of the table.
  for (const kx of [-0.8, 0, 0.8]) { p.box(0.6, 0.14, 0.45, 0xb3261e, kx, 0.07, 2.75); p.box(0.5, 0.03, 0.35, GOLD_DARK, kx, 0.15, 2.75); }

  // The great bronze incense burner: three legs, a round bowl with handles, ash and glowing sticks.
  const b = solid('burner');
  p.cyl(0.9, 1.0, 0.25, STONE, b.x, 0.125, b.z, 8);
  for (let k = 0; k < 3; k++) p.cyl(0.09, 0.07, 0.5, 0x6b5a2e, b.x + Math.cos(k * 2.09) * 0.42, 0.5, b.z + Math.sin(k * 2.09) * 0.42, 8);
  p.cyl(0.66, 0.5, 0.55, 0x7a6734, b.x, 1.0, b.z, 14);
  p.cyl(0.7, 0.7, 0.08, 0x9a8444, b.x, 1.3, b.z, 14);
  p.cyl(0.6, 0.6, 0.02, 0xcfc8b8, b.x, 1.34, b.z, 14);
  for (const sx of [-1, 1]) p.box(0.1, 0.4, 0.3, 0x9a8444, b.x + sx * 0.74, 1.4, b.z);
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4, r = 0.12 + (k % 5) * 0.08, sx = b.x + Math.cos(a) * r, sz = b.z + Math.sin(a) * r;
    p.cyl(0.008, 0.008, 0.4, 0xb3261e, sx, 1.54, sz, 4);
    g.add(new THREE.SphereGeometry(0.014, 4, 3), 0xff8a3a, sx, 1.745, sz);
  }
  // Fortune stand on the right: the stick cylinder, moon blocks, and the cabinet of numbered slips.
  const f = solid('fortune');
  p.box(0.7, 0.85, 0.7, WOOD, f.x - 0.1, 0.425, f.z - 0.45);
  p.cyl(0.16, 0.14, 0.42, 0x8a5a2b, f.x - 0.1, 1.06, f.z - 0.45, 10);
  for (let k = 0; k < 16; k++) p.cyl(0.008, 0.008, 0.6, 0xe6cf9a, f.x - 0.1 + Math.cos(k * 1.7) * 0.09, 1.2 + (k % 3) * 0.03, f.z - 0.45 + Math.sin(k * 1.7) * 0.09, 4, (k % 3 - 1) * 0.08, 0, (k % 4 - 1.5) * 0.06);
  for (const s of [-1, 1]) p.add(new THREE.SphereGeometry(0.07, 8, 5, 0, Math.PI), 0xb3261e, f.x - 0.32, 0.88, f.z - 0.45 + s * 0.1, -Math.PI / 2);
  p.box(0.5, 1.9, 1.0, WOOD, f.x + 0.2, 0.95, f.z + 0.35);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) {
    p.box(0.02, 0.17, 0.13, 0x7a4526, f.x - 0.06, 0.28 + r * 0.21, f.z - 0.05 + c * 0.155);
    p.box(0.022, 0.03, 0.03, GOLD, f.x - 0.07, 0.28 + r * 0.21, f.z - 0.05 + c * 0.155);
  }
  // Blessing-lamp wall on the left: hundreds of small lit niches.
  const l = solid('lampsL');
  p.box(0.7, 3.4, l.halfZ * 2, RED_DARK, l.x, 1.7, l.z);
  for (let r = 0; r < 14; r++) for (let c = 0; c < 20; c++) g.box(0.02, 0.12, 0.12, (r + c) % 7 === 0 ? 0xffb347 : 0xffe9a8, l.x + 0.36, 0.5 + r * 0.2, l.z - l.halfZ + 0.2 + c * 0.232);
  p.box(0.74, 0.25, l.halfZ * 2 + 0.1, GOLD, l.x, 3.5, l.z);
  // Donation box, drum on its stand, bronze bell in its frame.
  const d = solid('donation');
  p.box(0.7, 0.8, 0.6, RED, d.x, 0.4, d.z);
  p.box(0.74, 0.06, 0.64, GOLD, d.x, 0.83, d.z);
  p.box(0.3, 0.02, 0.05, BLACK, d.x, 0.865, d.z);
  p.box(0.4, 0.3, 0.02, GOLD, d.x, 0.45, d.z - 0.31);
  const dr = solid('drum');
  for (const sx of [-1, 1]) p.box(0.1, 1.5, 0.9, WOOD, dr.x + sx * 0.55, 0.75, dr.z);
  p.cyl(0.55, 0.55, 0.9, 0xb3261e, dr.x, 1.35, dr.z, 14, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) p.cyl(0.5, 0.5, 0.02, 0xe9dcc0, dr.x + sx * 0.455, 1.35, dr.z, 14, 0, 0, Math.PI / 2);
  const be = solid('bell');
  for (const sx of [-1, 1]) p.box(0.12, 2.3, 0.12, WOOD, be.x + sx * 0.6, 1.15, be.z);
  p.box(1.5, 0.14, 0.16, WOOD, be.x, 2.3, be.z);
  p.cyl(0.3, 0.44, 0.8, 0x7a6734, be.x, 1.75, be.z, 12);
  p.cyl(0.46, 0.46, 0.06, 0x9a8444, be.x, 1.36, be.z, 12);
  // Rows of red lanterns under the beams, and two great ones by the door.
  for (const lz of [-4, -2, 0, 2]) for (let k = -4; k <= 4; k++) {
    if (Math.abs(k) < 1 && lz > 1) continue;
    g.add(new THREE.SphereGeometry(0.2, 8, 6), 0xe5352b, k * 1.2, H - 0.85, lz);
    p.cyl(0.08, 0.08, 0.05, GOLD, k * 1.2, H - 0.64, lz, 6);
    p.cyl(0.03, 0.05, 0.16, GOLD, k * 1.2, H - 1.12, lz, 6);
  }
  for (const sx of [-1, 1]) {
    g.add(new THREE.SphereGeometry(0.42, 10, 8), 0xe5352b, sx * 2.2, 3.4, -Z + 1.0);
    p.cyl(0.16, 0.16, 0.08, GOLD, sx * 2.2, 3.84, -Z + 1.0, 8);
    p.cyl(0.16, 0.16, 0.08, GOLD, sx * 2.2, 2.96, -Z + 1.0, 8);
  }
  const body = p.geometry();
  bakeShade(body);
  return { body, glow: g.geometry() };
}

function plaque(text, w, h, bg, fg, size) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.round(512 * h / w);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = fg;
  ctx.font = `bold ${size}px "Noto Serif TC", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
}

export function buildTempleInterior(scene) {
  const { body, glow } = templeInteriorGeometries();
  const group = new THREE.Group();
  group.name = 'temple-interior';
  const bodyMesh = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const glowMesh = new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  const Z = TEMPLE_ROOM.halfZ;
  // Signs face the door (-Z): a plane's front is +Z, so turn them round.
  const main = plaque('護國庇民', 3.4, 0.9, '#1b1512', '#e3ad2a', 96);
  main.position.set(0, 4.55, Z - 0.82); main.rotation.y = Math.PI;
  const fortune = plaque('求籤處', 0.9, 0.34, '#7c1a16', '#f2d27a', 96);
  fortune.position.set(4.13, 2.15, 2.95); fortune.rotation.y = -Math.PI / 2;
  const lamps = plaque('光明燈', 0.9, 0.34, '#7c1a16', '#f2d27a', 96);
  lamps.position.set(-5.17, 3.5, 1.5); lamps.rotation.y = Math.PI / 2;
  group.add(bodyMesh, glowMesh, main, fortune, lamps);
  for (const m of group.children) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; }
  group.position.set(TEMPLE_ORIGIN.x, TEMPLE_ORIGIN.y, TEMPLE_ORIGIN.z);
  group.visible = false;
  scene.add(group);
  return group;
}
