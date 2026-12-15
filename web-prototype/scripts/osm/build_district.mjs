// Turns an OpenStreetMap (Overpass) extract into the small data file the game
// loads for a real-street district. Run at authoring time only:
//
//   node scripts/osm/build_district.mjs --input raw.json      (a saved Overpass reply)
//   node scripts/osm/build_district.mjs --fetch               (downloads from Overpass)
//
// The game never calls a map service at runtime. Map data © OpenStreetMap
// contributors, available under the Open Database License (ODbL).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DISTRICT = {
  id: 'taipei-east',
  name: '台北東區',
  subtitle: '忠孝東路四段・敦化南路至光復南路',
  // Overpass bounding box (south, west, north, east).
  bbox: [25.0362, 121.5440, 25.0478, 121.5612],
  // The game's x axis runs along this road; its midpoint between the two
  // cross roads is the origin.
  spine: '忠孝東路四段',
  from: '敦化南路一段',
  to: '光復南路',
  // Playable rectangle in game metres (x east, z south). Roads and buildings
  // are kept for `margin` metres beyond it so the edge of the map is not bare.
  bounds: { minX: -545, maxX: 560, minZ: -395, maxZ: 445 },
  margin: 70
};

const DRIVABLE = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service',
  'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link']);
const CLASS_WIDTH = { trunk: 9, primary: 13, secondary: 11, tertiary: 9, unclassified: 7, residential: 6.5, living_street: 5.5, service: 5, link: 6 };
const LANE_WIDTH = 3.2;
const OFFICE = new Set(['commercial', 'office', 'retail', 'hotel']);
const CIVIC = new Set(['school', 'hospital', 'public', 'stadium', 'temple', 'church', 'transportation', 'university', 'government', 'parking', 'industrial', 'warehouse', 'construction']);

export function overpassQuery([s, w, n, e]) {
  const b = `${s},${w},${n},${e}`;
  return `[out:json][timeout:90];(way[highway](${b});way[building](${b});relation[building](${b});node[highway=traffic_signals](${b});way[leisure=park](${b});node[natural=tree](${b}););out tags geom qt;`;
}

const round1 = v => Math.round(v * 10) / 10;

// Equirectangular projection around the box centre: fine for a 1.5 km area.
export function projector(bbox) {
  const lat0 = (bbox[0] + bbox[2]) / 2, lon0 = (bbox[1] + bbox[3]) / 2;
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110574;
  return p => [(p.lon - lon0) * kx, -(p.lat - lat0) * kz];
}

// Douglas-Peucker on [x, z] points.
export function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / len;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Douglas-Peucker for a closed ring (no repeated end point): split at the two
// points furthest apart so neither half is degenerate.
export function simplifyRing(pts, tol) {
  if (pts.length < 4) return pts.slice();
  let far = 1, best = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > best) { best = d; far = i; } }
  const a = simplify(pts.slice(0, far + 1), tol), b = simplify([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

// Cut a polyline to a rectangle; returns the pieces that lie inside.
export function clipLine(pts, r) {
  // Each piece of the line is cut to the rectangle on its own (Liang-Barsky), so a
  // long piece that starts and ends outside but passes through is kept too.
  const out = []; let cur = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1];
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, a[0] - r.minX], [dx, r.maxX - a[0]], [-dz, a[1] - r.minZ], [dz, r.maxZ - a[1]]]) {
      if (p === 0) { if (q < 0) ok = false; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) ok = false; else if (t > t0) t0 = t; } else if (t < t0) ok = false; else if (t < t1) t1 = t;
    }
    if (!ok || t0 >= t1) { if (cur) { out.push(cur); cur = null; } continue; }
    const from = t0 > 0 ? [a[0] + dx * t0, a[1] + dz * t0] : a;
    const to = t1 < 1 ? [a[0] + dx * t1, a[1] + dz * t1] : b;
    if (!cur || t0 > 0) { if (cur) out.push(cur); cur = [from]; }
    cur.push(to);
    if (t1 < 1) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter(l => l.length > 1);
}

function polygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; a += x1 * z2 - x2 * z1; }
  return a / 2;
}

function hash(x, z) {
  let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(z * 10) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function buildDistrict(raw, cfg = DISTRICT) {
  const project = projector(cfg.bbox);
  const ways = raw.elements.filter(e => e.type === 'way' && e.geometry);
  const named = n => ways.filter(w => w.tags?.highway && w.tags.name === n);

  // Rotate so the spine road is the x axis, and centre between the two cross roads.
  let sx = 0, sz = 0;
  for (const w of named(cfg.spine)) {
    const g = w.geometry.map(project);
    for (let i = 1; i < g.length; i++) {
      let dx = g[i][0] - g[i - 1][0], dz = g[i][1] - g[i - 1][1];
      if (dx < 0) { dx = -dx; dz = -dz; }
      sx += dx; sz += dz;
    }
  }
  const angle = Math.atan2(sz, sx);
  const cos = Math.cos(-angle), sin = Math.sin(-angle);
  const rotate = ([x, z]) => [x * cos - z * sin, x * sin + z * cos];
  const mean = (list, k) => { let s = 0, n = 0; for (const w of list) for (const p of w.geometry) { s += rotate(project(p))[k]; n++; } return s / n; };
  const spineWays = named(cfg.spine);
  const centre = [(mean(named(cfg.from), 0) + mean(named(cfg.to), 0)) / 2, mean(spineWays, 1)];
  const local = p => { const [x, z] = rotate(project(p)); return [x - centre[0], z - centre[1]]; };
  const B = cfg.bounds, m = cfg.margin || 0;
  const R = { minX: B.minX - m, maxX: B.maxX + m, minZ: B.minZ - m, maxZ: B.maxZ + m };
  const flat = pts => pts.flatMap(([x, z]) => [round1(x), round1(z)]);

  const roads = [];
  for (const w of ways) {
    const t = w.tags || {};
    if (!DRIVABLE.has(t.highway) || t.tunnel === 'yes' || t.area === 'yes' || t.access === 'private') continue;
    if (t.service === 'parking_aisle' || t.service === 'driveway' || t.service === 'emergency_access') continue;
    const elevated = t.bridge === 'yes' || t.bridge === 'viaduct' || Number(t.layer) > 0;
    const link = t.highway.endsWith('_link');
    const lanes = Number(t.lanes) || 0;
    const kind = link ? 'link' : t.highway;
    const width = lanes ? Math.max(4.5, lanes * LANE_WIDTH + 0.8) : CLASS_WIDTH[kind];
    for (const piece of clipLine(w.geometry.map(local), R)) {
      const pts = simplify(piece, 0.25);
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (len < 6 || (kind === 'service' && !t.name && len < 35)) continue;
      const road = { name: t.name || '', kind, w: round1(width), pts: flat(pts) };
      if (lanes) road.lanes = lanes;
      if (t.oneway === 'yes') road.oneway = 1;
      if (elevated) road.elevated = 1;
      roads.push(road);
    }
  }

  // Building outlines: plain ways plus the outer rings of multipolygon relations.
  const rings = [];
  for (const e of raw.elements) {
    const t = e.tags || {};
    if (!t.building || t.building === 'roof' || t.location === 'underground' || Number(t.layer) < 0) continue;
    if (e.type === 'way' && e.geometry) rings.push({ t, g: e.geometry });
    if (e.type === 'relation') for (const m of e.members || []) if (m.role === 'outer' && m.geometry) rings.push({ t, g: m.geometry });
  }
  const majors = roads.filter(r => !r.elevated && (r.kind === 'primary' || r.kind === 'secondary'));
  const nearMajor = (x, z) => majors.some(r => {
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], dx = r.pts[i] - ax, dz = r.pts[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 48) return true;
    }
    return false;
  });
  const buildings = [];
  for (const { t, g } of rings) {
    let pts = g.map(local);
    if (pts.length > 3 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.05) pts.pop();
    pts = simplifyRing(pts, 0.3);
    if (pts.length < 3) continue;
    let area = polygonArea(pts);
    if (area < 0) { pts.reverse(); area = -area; }   // keep every ring the same way round
    if (area < 18) continue;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (cx < R.minX || cx > R.maxX || cz < R.minZ || cz > R.maxZ) continue;
    // Height: tagged where the mappers gave it, otherwise a guess from the
    // setting (walk-up flats in the lanes, offices along the avenues).
    let levels = Number(t['building:levels']) || 0;
    const tagged = Number.parseFloat(t.height) || 0;
    if (!levels && !tagged) {
      const r = hash(cx, cz);
      levels = nearMajor(cx, cz) && area > 260 ? 8 + Math.floor(r * 7) : area > 900 ? 5 + Math.floor(r * 4) : 3 + Math.floor(r * 3.4);
    }
    const h = Math.min(120, tagged || levels * 3.3 + 0.6);
    const b = { h: round1(h), pts: flat(pts) };
    // o = offices and shops, c = civic (schools, hospitals, halls); homes are the default.
    if (OFFICE.has(t.building)) b.t = 'o';
    else if (CIVIC.has(t.building)) b.t = 'c';
    buildings.push(b);
  }

  const inside = ([x, z]) => x >= R.minX && x <= R.maxX && z >= R.minZ && z <= R.maxZ;
  const signals = raw.elements.filter(e => e.type === 'node' && e.tags?.highway === 'traffic_signals')
    .map(local).filter(inside).flatMap(([x, z]) => [round1(x), round1(z)]);
  const trees = raw.elements.filter(e => e.type === 'node' && e.tags?.natural === 'tree')
    .map(local).filter(inside).flatMap(([x, z]) => [round1(x), round1(z)]);
  const parks = ways.filter(w => w.tags?.leisure === 'park')
    .map(w => simplifyRing(w.geometry.map(local).slice(0, -1), 0.5))
    .filter(p => p.length > 2 && p.some(inside))
    .map(p => ({ pts: flat(p) }));

  return {
    id: cfg.id, name: cfg.name, subtitle: cfg.subtitle,
    attribution: '© OpenStreetMap contributors',
    licence: 'Open Database License (ODbL) 1.0',
    source: 'https://www.openstreetmap.org/copyright',
    dataDate: (raw.osm3s?.timestamp_osm_base || '').slice(0, 10),
    // Degrees the game's +x axis is turned from true east (clockwise seen from above is positive).
    rotationDeg: Math.round(angle * 180 / Math.PI * 100) / 100,
    bounds: B, margin: m, roads, buildings, signals, trees, parks
  };
}

async function main() {
  const args = process.argv.slice(2);
  const out = fileURLToPath(new URL('../../src/city/real/taipei-east.json', import.meta.url));
  let raw;
  if (args.includes('--fetch')) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'map-extract-script/1.0', Accept: '*/*' },
      body: 'data=' + encodeURIComponent(overpassQuery(DISTRICT.bbox))
    });
    if (!res.ok) throw new Error(`Overpass answered ${res.status}`);
    raw = await res.json();
  } else {
    const i = args.indexOf('--input');
    if (i < 0) throw new Error('Use --input <overpass.json> or --fetch');
    raw = JSON.parse(fs.readFileSync(args[i + 1], 'utf8'));
  }
  const data = buildDistrict(raw);
  fs.writeFileSync(out, JSON.stringify(data));
  console.log(`${data.roads.length} roads, ${data.buildings.length} buildings, ${data.signals.length / 2} signals, ${data.trees.length / 2} trees, ${data.parks.length} parks, rotation ${data.rotationDeg}°, ${(fs.statSync(out).size / 1024).toFixed(0)} KB -> ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exit(1); });
