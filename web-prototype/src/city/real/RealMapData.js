// Geometry helpers for a real-street district built from OpenStreetMap data
// (see scripts/osm/build_district.mjs). No three.js or DOM in here, so the
// logic runs in the node tests as well as in the game.
//
// Axes: x east, z south, metres. Traffic keeps right: the right-hand side of a
// direction (dx, dz) is (-dz, dx).

const pair = flat => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]); return out; };
const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

export function hash2(x, z, salt = 0) {
  let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(z * 10) | 0, 668265263) ^ Math.imul(salt | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Roads and buildings with their points unpacked and lengths measured.
export function prepare(data) {
  const roads = data.roads.map((r, id) => {
    const pts = pair(r.pts);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { id, name: r.name, kind: r.kind, w: r.w, lanes: r.lanes || 0, oneway: !!r.oneway, elevated: !!r.elevated, pts, cum, len: cum.at(-1) };
  });
  const buildings = data.buildings.map(b => {
    const pts = pair(b.pts);
    let cx = 0, cz = 0;
    for (const [x, z] of pts) { cx += x; cz += z; }
    return { h: b.h, type: b.t || '', pts, cx: cx / pts.length, cz: cz / pts.length };
  });
  return {
    ...data, roads, buildings,
    ground: roads.filter(r => !r.elevated),
    signals: pair(data.signals || []),
    trees: pair(data.trees || []),
    parks: (data.parks || []).map(p => pair(p.pts))
  };
}

// Point and unit direction at distance s along a road.
export function pointAt(road, s) {
  const { pts, cum } = road;
  s = Math.max(0, Math.min(road.len, s));
  let i = 1;
  while (i < pts.length - 1 && cum[i] < s) i++;
  const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
  const seg = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / seg;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / seg, dz: (bz - az) / seg };
}

export class Grid {
  constructor(bounds, cell = 1, margin = 0) {
    this.cell = cell;
    this.minX = bounds.minX - margin; this.minZ = bounds.minZ - margin;
    this.nx = Math.ceil((bounds.maxX - bounds.minX + margin * 2) / cell);
    this.nz = Math.ceil((bounds.maxZ - bounds.minZ + margin * 2) / cell);
  }
  mask() { return new Uint8Array(this.nx * this.nz); }
  col(x) { return Math.floor((x - this.minX) / this.cell); }
  row(z) { return Math.floor((z - this.minZ) / this.cell); }
  at(mask, x, z) {
    const c = this.col(x), r = this.row(z);
    return c < 0 || r < 0 || c >= this.nx || r >= this.nz ? 0 : mask[r * this.nx + c];
  }
}

// Cells whose centre lies on a road surface (half width + grow).
export function rasterRoads(roads, grid, grow = 0) {
  const mask = grid.mask();
  for (const road of roads) {
    const half = road.w / 2 + grow;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
      const c0 = Math.max(0, grid.col(Math.min(ax, bx) - half)), c1 = Math.min(grid.nx - 1, grid.col(Math.max(ax, bx) + half));
      const r0 = Math.max(0, grid.row(Math.min(az, bz) - half)), r1 = Math.min(grid.nz - 1, grid.row(Math.max(az, bz) + half));
      for (let r = r0; r <= r1; r++) {
        const z = grid.minZ + (r + 0.5) * grid.cell;
        for (let c = c0; c <= c1; c++) {
          const x = grid.minX + (c + 0.5) * grid.cell;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
          const ex = x - ax - dx * t, ez = z - az - dz * t;
          if (ex * ex + ez * ez <= half * half) mask[r * grid.nx + c] = 1;
        }
      }
    }
  }
  return mask;
}

// Scanline fill of polygons; cell value is 1 + polygon index (0 = empty) when
// `ids` is asked for, else 1.
export function rasterPolygons(polys, grid, ids = false) {
  const mask = ids ? new Uint16Array(grid.nx * grid.nz) : grid.mask();
  polys.forEach((pts, index) => {
    let minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) { minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    const r0 = Math.max(0, grid.row(minZ)), r1 = Math.min(grid.nz - 1, grid.row(maxZ));
    for (let r = r0; r <= r1; r++) {
      const z = grid.minZ + (r + 0.5) * grid.cell;
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length];
        if ((z1 <= z) !== (z2 <= z)) xs.push(x1 + (x2 - x1) * (z - z1) / (z2 - z1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - grid.minX) / grid.cell - 0.5));
        const c1 = Math.min(grid.nx - 1, Math.floor((xs[k + 1] - grid.minX) / grid.cell - 0.5));
        for (let c = c0; c <= c1; c++) mask[r * grid.nx + c] = ids ? index + 1 : 1;
      }
    }
  });
  return mask;
}

// Greedy merge of solid cells into axis-aligned boxes: runs along x, then
// identical runs on following rows are stacked into one box.
export function mergeRects(mask, grid, maxSize = 48) {
  const rects = [], open = new Map();
  const maxCells = Math.max(1, Math.round(maxSize / grid.cell));
  for (let r = 0; r <= grid.nz; r++) {
    const seen = new Set();
    if (r < grid.nz) {
      let c = 0;
      while (c < grid.nx) {
        if (!mask[r * grid.nx + c]) { c++; continue; }
        let e = c;
        while (e + 1 < grid.nx && mask[r * grid.nx + e + 1] && e + 1 - c < maxCells) e++;
        const k = c * 65536 + e;
        seen.add(k);
        const run = open.get(k);
        if (run && r - run.r0 < maxCells) run.r1 = r; else { if (run) rects.push(run); open.set(k, { c0: c, c1: e, r0: r, r1: r }); }
        c = e + 1;
      }
    }
    for (const [k, run] of open) if (!seen.has(k)) { rects.push(run); open.delete(k); }
  }
  return rects.map(q => ({
    minX: grid.minX + q.c0 * grid.cell, maxX: grid.minX + (q.c1 + 1) * grid.cell,
    minZ: grid.minZ + q.r0 * grid.cell, maxZ: grid.minZ + (q.r1 + 1) * grid.cell
  }));
}

// Places where roads meet: every road vertex shared by two or more road ends
// or by different roads. arms = directions leaving the junction.
export function findJunctions(roads) {
  const nodes = new Map();
  for (const road of roads) {
    road.pts.forEach(([x, z], i) => {
      const k = key(x, z);
      let n = nodes.get(k);
      if (!n) nodes.set(k, n = { x, z, arms: [], roads: new Set() });
      n.roads.add(road);
      for (const j of [i - 1, i + 1]) {
        if (j < 0 || j >= road.pts.length) continue;
        const dx = road.pts[j][0] - x, dz = road.pts[j][1] - z, len = Math.hypot(dx, dz) || 1;
        n.arms.push({ road, index: i, toward: j, dx: dx / len, dz: dz / len });
      }
    });
  }
  const out = [];
  for (const n of nodes.values()) {
    if (n.arms.length < 3) continue;
    n.reach = Math.max(...n.arms.map(a => a.road.w)) / 2;
    n.names = [...new Set(n.arms.map(a => a.road.name).filter(Boolean))];
    out.push(n);
  }
  return out;
}

// Uniform bucket index of road segments for nearest-road queries.
export class RoadIndex {
  constructor(roads, cell = 40) {
    this.cell = cell;
    this.buckets = new Map();
    for (const road of roads) {
      for (let i = 1; i < road.pts.length; i++) {
        const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
        const pad = road.w / 2;
        for (let c = Math.floor((Math.min(ax, bx) - pad) / cell); c <= Math.floor((Math.max(ax, bx) + pad) / cell); c++) {
          for (let r = Math.floor((Math.min(az, bz) - pad) / cell); r <= Math.floor((Math.max(az, bz) + pad) / cell); r++) {
            const k = `${c},${r}`;
            if (!this.buckets.has(k)) this.buckets.set(k, []);
            this.buckets.get(k).push({ road, i });
          }
        }
      }
    }
  }
  // Nearest road centre line to (x, z) within `reach` metres, or null.
  // { road, x, z, dist, dx, dz, s, side } – side > 0 when the point is on the right of the road's direction.
  nearest(x, z, reach = 40, accept = null) {
    let best = null;
    const c0 = Math.floor((x - reach) / this.cell), c1 = Math.floor((x + reach) / this.cell);
    const r0 = Math.floor((z - reach) / this.cell), r1 = Math.floor((z + reach) / this.cell);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      for (const { road, i } of this.buckets.get(`${c},${r}`) || []) {
        if (accept && !accept(road)) continue;
        const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
        const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const px = ax + dx * t, pz = az + dz * t, dist = Math.hypot(x - px, z - pz);
        if (dist > reach || (best && dist >= best.dist)) continue;
        const len = Math.sqrt(len2);
        best = { road, x: px, z: pz, dist, dx: dx / len, dz: dz / len, s: road.cum[i - 1] + len * t, side: (x - px) * (-dz) + (z - pz) * dx };
      }
    }
    return best;
  }
}

// Driving lanes: each is a path along a road with a sideways offset to the
// right of travel. Two-way roads get one lane each way; one-way roads as many
// as they are tagged with (capped), spread over the width.
export function drivingLanes(roads) {
  const lanes = [];
  for (const road of roads) {
    if (road.elevated || road.len < 40 || road.kind === 'link') continue;
    if (road.oneway) {
      const n = Math.max(1, Math.min(3, road.lanes || 1));
      const usable = road.w - 1.2;
      for (let k = 0; k < n; k++) lanes.push({ road, dir: 1, offset: -usable / 2 + usable * (k + 0.5) / n });
    } else if (road.w >= 5.5) {
      const off = Math.min(road.w / 4, 3.4);
      lanes.push({ road, dir: 1, offset: off }, { road, dir: -1, offset: off });
    } else {
      lanes.push({ road, dir: 1, offset: 0 });
    }
  }
  return lanes;
}

// Position and heading on a lane at distance s from its start (in its own
// direction of travel). Heading follows the game's convention: 0 faces +z.
export function lanePoint(lane, s) {
  const p = pointAt(lane.road, lane.dir > 0 ? s : lane.road.len - s);
  const dx = p.dx * lane.dir, dz = p.dz * lane.dir;
  return { x: p.x - dz * lane.offset, z: p.z + dx * lane.offset, dx, dz, heading: Math.atan2(dx, dz) };
}

// The same roads as straight pieces in the shape the radar and map draw.
export function roadSegments(roads) {
  const out = [];
  for (const road of roads) {
    if (road.elevated) continue;
    for (let i = 1; i < road.pts.length; i++) {
      out.push({ x1: road.pts[i - 1][0], z1: road.pts[i - 1][1], x2: road.pts[i][0], z2: road.pts[i][1], width: road.w, name: road.name });
    }
  }
  return out;
}

const CUSTOMERS = [
  '等宵夜的工程師', '剛下班的櫃姐', '頂樓加蓋的大學生', '巷口髮廊的設計師', '加班中的會計小姐', '遛柴犬的阿伯',
  '補習班櫃檯老師', '熬夜剪片的網紅', '樓下管理員伯伯', '居酒屋的二廚', '牙醫診所護理師', '顧店的彩券行老闆',
  '午休的銀行行員', '排隊名店的店長', '搬家中的新住戶', '夜貓族漫畫家', '咖啡廳打工的學生', '剛健身完的教練',
  '修手機的小哥', '開會開不完的主管', '陪孫子的阿嬤', '錄音室的鼓手', '花店的老闆娘', '停車場收費員',
  '準備開店的服飾店員', '看球賽的三個室友', '趕稿的設計師', '剛睡醒的夜班保全'
];

// Drop-off spots spread over the district: a kerb-side point on a named road,
// each as far as possible from the ones already chosen.
export function pickDestinations(roads, count = 28, { avoid = [], spacing = 30, bounds = null, clear = 90, valid = null } = {}) {
  const candidates = [];
  for (const road of roads) {
    if (road.elevated || !road.name || road.kind === 'link' || road.kind === 'trunk' || road.len < 60) continue;
    for (let s = 20; s < road.len - 20; s += spacing) {
      const p = pointAt(road, s);
      const off = Math.max(0, road.w / 2 - 1.6);
      const x = p.x - p.dz * off, z = p.z + p.dx * off;
      if (bounds && (x < bounds.minX + 25 || x > bounds.maxX - 25 || z < bounds.minZ + 25 || z > bounds.maxZ - 25)) continue;
      if (avoid.some(a => Math.hypot(x - a.x, z - a.z) < clear)) continue;
      if (valid && !valid(x, z)) continue;
      candidates.push({ x, z, road });
    }
  }
  const chosen = [];
  const gap = c => Math.min(Infinity, ...[...avoid, ...chosen].map(p => Math.hypot(c.x - p.x, c.z - p.z)));
  while (chosen.length < count && candidates.length) {
    let best = -1, bestGap = -Infinity;
    candidates.forEach((c, i) => {
      // A small pull toward lanes and alleys so the avenues do not take every stop.
      const g = gap(c) * (c.road.kind === 'primary' || c.road.kind === 'secondary' ? 0.8 : 1) + hash2(c.x, c.z) * 6;
      if (g > bestGap) { bestGap = g; best = i; }
    });
    chosen.push(candidates.splice(best, 1)[0]);
  }
  return chosen.map((c, i) => ({ x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10, name: `${c.road.name} ${CUSTOMERS[i % CUSTOMERS.length]}`, road: c.road.name }));
}

// ---- Traffic signals -------------------------------------------------------
// One real intersection is mapped as several signal points (one per approach,
// more on divided avenues). Stop lines within `radius` of each other share one
// controller, and each stop joins the phase its direction belongs to: group 0
// runs along the widest road of the intersection, group 1 across it.
export const SIGNAL_TIMES = { green: [26, 18], yellow: 3, clear: 1.5 };
export const SIGNAL_CYCLE = SIGNAL_TIMES.green[0] + SIGNAL_TIMES.green[1] + 2 * (SIGNAL_TIMES.yellow + SIGNAL_TIMES.clear);

export function groupSignals(stops, radius = 30) {
  // Each stop line points at its intersection, so the point a little ahead of
  // it lies near the middle; lines whose points fall together belong together.
  // (Linking neighbours pairwise would chain a whole avenue into one group.)
  const groups = [];
  for (const s of stops) {
    const ax = s.x + s.dx * (6 + s.half * 0.5), az = s.z + s.dz * (6 + s.half * 0.5);
    let best = null;
    for (const g of groups) { const d = Math.hypot(g.x - ax, g.z - az); if (d < radius && (!best || d < best.d)) best = { g, d }; }
    const g = best ? best.g : groups[groups.push({ x: ax, z: az, n: 0, stops: [] }) - 1];
    g.x = (g.x * g.n + ax) / (g.n + 1); g.z = (g.z * g.n + az) / (g.n + 1); g.n++;
    g.stops.push(s);
  }
  const clusters = [];
  for (const { x, z, stops: members } of groups) {
    const main = members.reduce((a, b) => (b.half > a.half ? b : a));
    const cluster = { x, z, stops: members, offset: Math.floor(hash2(Math.round(x), Math.round(z), 21) * SIGNAL_CYCLE) };
    for (const s of members) { s.group = Math.abs(s.dx * main.dx + s.dz * main.dz) > 0.7 ? 0 : 1; s.cluster = cluster; }
    clusters.push(cluster);
  }
  return clusters;
}

// What a stop line shows at `time` seconds: { state, left } with left = seconds until it changes.
export function signalPhase(stop, time) {
  const { green, yellow, clear } = SIGNAL_TIMES;
  let t = (((time + stop.cluster.offset) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  // Seen from group 1 the cycle simply starts at its own green.
  const first = green[0] + yellow + clear;
  if (stop.group === 1) t = (t - first + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  const mine = green[stop.group];
  if (t < mine) return { state: 'GREEN', left: mine - t };
  if (t < mine + yellow) return { state: 'YELLOW', left: mine + yellow - t };
  return { state: 'RED', left: SIGNAL_CYCLE - t };
}

// Did a rider moving from (px, pz) to (x, z) cross this stop line in its direction of travel?
export function crossedStopLine(stop, px, pz, x, z) {
  const before = (px - stop.x) * stop.dx + (pz - stop.z) * stop.dz;
  const after = (x - stop.x) * stop.dx + (z - stop.z) * stop.dz;
  if (!(before < 0 && after >= 0) || after - before > 6) return false;
  const side = (x - stop.x) * -stop.dz + (z - stop.z) * stop.dx; // + = right of the centre line
  return side > (stop.oneway ? -stop.half : -0.6) && side < stop.half + 0.5;
}

// ---- Street events -----------------------------------------------------------
// Where the game's street events (double-parked vans, potholes, stalls, the
// citizen snitch...) go on a real district. Each kind names the roads it suits
// and where across the road it sits:
//   kerb      on the carriageway against the right-hand kerb, facing with traffic
//   pavement  just off the carriageway, facing the road
//   lane      anywhere on the carriageway
export const STREET_EVENTS = [
  { type: 'alphard', count: 8, where: 'kerb', inset: 1.5, kinds: ['primary', 'secondary', 'tertiary'], solid: [1.1, 2.4] },
  { type: 'taxi', count: 8, where: 'kerb', inset: 1.3, kinds: ['primary', 'secondary', 'tertiary'], solid: [0.95, 2.2] },
  { type: 'truck', count: 6, where: 'kerb', inset: 1.3, kinds: ['tertiary', 'residential'], minWidth: 7, solid: [1.0, 2.3] },
  { type: 'busStop', count: 5, where: 'pavement', out: 1.7, kinds: ['primary', 'secondary'], solid: [0.7, 2.0] },
  { type: 'speedCamera', count: 3, where: 'pavement', out: 0.9, kinds: ['primary', 'secondary'] },
  { type: 'transformer', count: 8, where: 'pavement', out: 1.3, kinds: ['primary', 'secondary', 'tertiary'] },
  { type: 'betelNut', count: 2, where: 'pavement', out: 2.0, kinds: ['secondary', 'tertiary'], solid: [1.4, 1.4] },
  { type: 'marketStall', count: 6, where: 'pavement', out: 1.4, kinds: ['tertiary', 'residential'], solid: [0.8, 0.8] },
  { type: 'shavedIce', count: 2, where: 'pavement', out: 1.5, kinds: ['tertiary', 'residential'], solid: [0.8, 0.8] },
  { type: 'clawMachine', count: 3, where: 'pavement', out: 1.5, kinds: ['tertiary', 'residential'], solid: [0.8, 0.8] },
  { type: 'snitch', count: 5, where: 'pavement', out: 1.2, kinds: ['primary', 'secondary', 'tertiary'] },
  { type: 'photographer', count: 2, where: 'pavement', out: 1.2, kinds: ['primary', 'secondary'] },
  { type: 'recycling', count: 6, where: 'pavement', out: 0.9, kinds: ['tertiary', 'residential'] },
  { type: 'dog', count: 6, where: 'kerb', inset: 0.7, kinds: ['residential', 'service', 'living_street'] },
  { type: 'streetHog', count: 10, where: 'kerb', inset: 0.9, kinds: ['residential', 'service', 'living_street'] },
  { type: 'acDrip', count: 10, where: 'kerb', inset: 0.9, kinds: ['residential', 'service', 'living_street', 'tertiary'] },
  { type: 'pothole', count: 10, where: 'lane', kinds: ['secondary', 'tertiary', 'residential'] },
  { type: 'manhole', count: 12, where: 'lane', kinds: ['primary', 'secondary', 'tertiary', 'residential'] },
  // Things lying on or standing in the carriageway, turned to the street they are on.
  { type: 'steelPlate', count: 5, where: 'kerb', inset: 2.7, kinds: ['secondary', 'tertiary'], minWidth: 9 },
  { type: 'firecrackers', count: 2, where: 'centre', kinds: ['tertiary', 'residential'], minWidth: 6 },
  { type: 'templeParade', count: 1, where: 'kerb', inset: 2.6, kinds: ['secondary', 'tertiary'], minWidth: 10 },
  { type: 'checkpoint', count: 1, where: 'kerb', inset: 1.5, kinds: ['secondary'], minWidth: 10, solid: [1.1, 1.1] },
  // The breath-test station stands in the kerb lane of the avenue (see
  // TrafficSystem.placeSobrietyStation).
  { type: 'sobriety', count: 1, where: 'kerb', inset: 1.5, kinds: ['primary'], minWidth: 10, solid: [1.2, 1.2] }
];

// options: isRoad(x, z), isBuilding(x, z), blocked(x, z), avoid [{x, z}] (start, drop-offs, stop lines),
// bounds, spacing (metres between events), clear (metres from avoid points).
// Returns [{ type, x, z, rot, variant, solid? }]; rot is a heading (0 faces +z).
export function placeStreetEvents(roads, { isRoad, isBuilding, avoid = [], blocked = null, bounds = null, spacing = 18, clear = 12, specs = STREET_EVENTS } = {}) {
  const placed = [];
  const free = (x, z, gap) => placed.every(e => Math.hypot(e.x - x, e.z - z) >= gap) && avoid.every(a => Math.hypot(a.x - x, a.z - z) >= clear);
  const inside = (x, z) => !bounds || (x > bounds.minX + 25 && x < bounds.maxX - 25 && z > bounds.minZ + 25 && z < bounds.maxZ - 25);
  specs.forEach((spec, k) => {
    // Every candidate spot for this kind, in a fixed shuffled order.
    const spots = [];
    for (const road of roads) {
      if (road.elevated || !spec.kinds.includes(road.kind) || road.w < (spec.minWidth || 0) || road.len < 40) continue;
      for (let s = 14; s < road.len - 14; s += 11) {
        for (const side of road.oneway && spec.where !== 'pavement' ? [1] : [1, -1]) {
          spots.push({ road, s, side, order: hash2(Math.round(road.pts[0][0] + s * 7), Math.round(road.pts[0][1] - s * 3), 31 + k * 5 + (side > 0 ? 0 : 1)) });
        }
      }
    }
    spots.sort((a, b) => a.order - b.order);
    let made = 0;
    for (const { road, s, side, order } of spots) {
      if (made >= spec.count) break;
      const p = pointAt(road, s), half = road.w / 2;
      // Right of travel is (-dz, dx); side -1 is the opposite direction's right.
      const rx = -p.dz * side, rz = p.dx * side;
      const off = spec.where === 'kerb' ? half - spec.inset : spec.where === 'pavement' ? half + spec.out : spec.where === 'centre' ? 0 : (order * 2 - 1) * Math.max(0, half - 1.2) * side;
      const x = p.x + rx * off, z = p.z + rz * off;
      if (!inside(x, z) || !free(x, z, spacing) || blocked?.(x, z)) continue; // blocked: trees and other street furniture
      if (spec.where === 'pavement') {
        // Needs real pavement: clear of the carriageway and of the building behind.
        if (isRoad(x, z) || isBuilding(x, z) || isBuilding(x + rx * 1.0, z + rz * 1.0) || isRoad(x + rx * 1.0, z + rz * 1.0)) continue;
      } else if (!isRoad(x, z) || isBuilding(x, z)) continue;
      const travel = Math.atan2(p.dx * side, p.dz * side);
      const rot = spec.where === 'pavement' && !['speedCamera', 'transformer'].includes(spec.type) ? Math.atan2(-rx, -rz) : travel;
      const e = { type: spec.type, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, rot, variant: made, roadWidth: road.w };
      if (spec.solid) {
        // Axis-aligned box round the turned footprint (half width, half length).
        const [hw, hl] = spec.solid, c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
        e.solid = { hx: hw * c + hl * sn, hz: hw * sn + hl * c };
      }
      placed.push(e);
      made++;
    }
  });
  return placed;
}

// Neighbourhoods to discover on a real district: the map cut into `cols` x 2
// blocks, each named after the lane that runs longest inside it ("…一帶").
// roads: prepared ground roads. Returns [{ key, name, sub, minX, maxX, minZ, maxZ }].
export function districtZones(roads, bounds, { cols = 3, major = ['primary', 'secondary'] } = {}) {
  const w = (bounds.maxX - bounds.minX) / cols, midZ = (bounds.minZ + bounds.maxZ) / 2;
  const zones = [], used = new Set();
  for (let row = 0; row < 2; row++) for (let c = 0; c < cols; c++) {
    const z = { key: `zone${row}${c}`, minX: bounds.minX + c * w, maxX: bounds.minX + (c + 1) * w, minZ: row ? midZ : bounds.minZ, maxZ: row ? bounds.maxZ : midZ };
    const lanes = new Map(), big = new Map();
    for (const r of roads) {
      if (!r.name || r.elevated) continue;
      let inside = 0;
      for (let s = 0; s <= r.len; s += 6) { const p = pointAt(r, s); if (p.x >= z.minX && p.x < z.maxX && p.z >= z.minZ && p.z < z.maxZ) inside += 6; }
      if (!inside) continue;
      const into = major.includes(r.kind) ? big : lanes;
      into.set(r.name, (into.get(r.name) || 0) + inside);
    }
    const best = m => [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(e => e[0]);
    // A numbered lane says most about a block; then a street, then whatever is left.
    const free = best(lanes).filter(n => !used.has(n));
    const lane = free.find(n => /巷/.test(n)) || free.find(n => /街/.test(n)) || free[0] || best(big).find(n => !used.has(n));
    if (!lane) continue;
    used.add(lane);
    const avenue = best(big)[0];
    zones.push({ ...z, name: `${lane}一帶`, sub: avenue ? `${avenue}旁的巷弄` : '巷弄裡的日常' });
  }
  return zones;
}

export function zoneAt(zones, x, z) {
  return zones.find(q => x >= q.minX && x < q.maxX && z >= q.minZ && z < q.maxZ) || null;
}

// Where the district's viewing deck is: the tallest building well inside the
// map, with the lift ring on the kerb line of the nearest street so a rider
// reaches it without leaving the carriageway. buildings: [{ h, pts: [[x, z], ...] }] (prepared);
// nearestRoad(x, z, max) -> { road, s, dist } (RoadIndex.nearest). Returns
// { x, z, deckY, orbit, lift: { x, z, r }, road } or null.
export function deckSite(buildings, bounds, nearestRoad, { margin = 150, minHeight = 40, avoid = [], clear = 12 } = {}) {
  let best = null;
  for (const b of buildings) {
    if (!(b.h >= minHeight)) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [px, pz] of b.pts) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); minZ = Math.min(minZ, pz); maxZ = Math.max(maxZ, pz); }
    const x = (minX + maxX) / 2, z = (minZ + maxZ) / 2;
    if (x < bounds.minX + margin || x > bounds.maxX - margin || z < bounds.minZ + margin || z > bounds.maxZ - margin) continue;
    const hit = nearestRoad(x, z, 60);
    if (!hit || hit.road.elevated) continue;
    if (!best || b.h > best.h) best = { h: b.h, x, z, hit, radius: Math.hypot(maxX - minX, maxZ - minZ) / 2 };
  }
  if (!best) return null;
  const { road, s } = best.hit, round = v => Math.round(v * 10) / 10;
  // The ring slides along the kerb until it is clear of drop-offs and the like (`avoid`).
  for (const step of [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30, 36, -36]) {
    if (s + step < 4 || s + step > road.len - 4) continue;
    const p = pointAt(road, s + step);
    // Which side of the road the building is on (right of travel is (-dz, dx)).
    const side = (best.x - p.x) * -p.dz + (best.z - p.z) * p.dx >= 0 ? 1 : -1;
    const off = side * (road.w / 2 - 0.4);
    const lift = { x: round(p.x - p.dz * off), z: round(p.z + p.dx * off), r: 2.8 };
    if (avoid.some(a => Math.hypot(a.x - lift.x, a.z - lift.z) < clear)) continue;
    return { x: round(best.x), z: round(best.z), deckY: Math.round(best.h), orbit: Math.round(best.radius + 8), road: road.name || '', lift };
  }
  return null;
}

// Hidden roadside shrines (game/HiddenShrines.js) for a real district: on the
// pavement of the small streets, spread over the whole map, facing the road.
// options as placeStreetEvents. Returns [{ id, x, z, dx, dz }] (dx, dz: towards the road).
export const SHRINE_SPEC = { type: 'shrine', count: 12, where: 'pavement', out: 1.3, kinds: ['tertiary', 'residential', 'service', 'living_street'] };
export function shrineSpots(roads, options = {}) {
  return placeStreetEvents(roads, { ...options, spacing: 110, specs: [SHRINE_SPEC] })
    .map((e, i) => ({ id: `r${String(i + 1).padStart(2, '0')}`, x: e.x, z: e.z, dx: Math.sin(e.rot), dz: Math.cos(e.rot) }));
}

// The tyre pump of the cousin's shop: on the pavement edge of a wide street,
// the candidate nearest `near` that is at least `gap` metres from it (a rider
// leaving the shop should not trip it). Returns { x, z, rot } or null.
export const PITSTOP_SPEC = { type: 'pitstop', count: 40, where: 'pavement', out: 0.8, kinds: ['primary', 'secondary', 'tertiary'] };
export function pitstopSpot(roads, options = {}, near = { x: 0, z: 0 }, gap = 30) {
  const d = e => Math.hypot(e.x - near.x, e.z - near.z);
  // A shop front behind it, so not the median of a divided avenue (which is "pavement" too).
  const frontage = e => !options.isBuilding || [3, 5, 7, 9].some(k => options.isBuilding(e.x - Math.sin(e.rot) * k, e.z - Math.cos(e.rot) * k));
  const spots = placeStreetEvents(roads, { ...options, spacing: 40, specs: [PITSTOP_SPEC] }).filter(e => d(e) >= gap && frontage(e));
  if (!spots.length) return null;
  const e = spots.reduce((a, b) => (d(b) < d(a) ? b : a));
  return { x: e.x, z: e.z, rot: e.rot };
}

// The district's station entrance: on a shop-front pavement of the avenue, the
// candidate nearest `near` that is at least `gap` metres away. `board` is the
// ring on the kerb line where the rider stops to buy a ticket.
// Returns { x, z, rot, board: { x, z, r } } or null.
export const STATION_SPEC = { type: 'station', count: 40, where: 'pavement', out: 2.2, kinds: ['primary'] };
export function stationSpot(roads, options = {}, near = { x: 0, z: 0 }, gap = 60) {
  const d = e => Math.hypot(e.x - near.x, e.z - near.z);
  const frontage = e => !options.isBuilding || [4, 6, 8, 10].some(k => options.isBuilding(e.x - Math.sin(e.rot) * k, e.z - Math.cos(e.rot) * k));
  const spots = placeStreetEvents(roads, { ...options, spacing: 40, specs: [STATION_SPEC] }).filter(e => d(e) >= gap && frontage(e));
  if (!spots.length) return null;
  const e = spots.reduce((a, b) => (d(b) < d(a) ? b : a)), reach = STATION_SPEC.out + 0.4;
  const round = v => Math.round(v * 10) / 10;
  return { x: e.x, z: e.z, rot: e.rot, board: { x: round(e.x + Math.sin(e.rot) * reach), z: round(e.z + Math.cos(e.rot) * reach), r: 2.8 } };
}

// The old city's street-segment record for one placed event, so the same
// spawning code builds it (see TrafficSystem.spawnSegmentEvents).
export function eventSegment(e) {
  const { x, z, rot, variant: v } = e;
  switch (e.type) {
    case 'alphard': return { hasAlphard: true, alphardX: x, alphardZ: z, alphardRot: rot };
    case 'taxi': return { hasTaxi: true, taxiX: x, taxiZ: z, taxiRot: rot };
    case 'truck': return { hasTruck: true, truckX: x, truckZ: z, truckRot: rot };
    case 'busStop': return { hasBusStop: true, busStopX: x, busStopZ: z, face: rot - Math.PI / 2 };
    case 'speedCamera': return { hasSpeedCamera: true, camX: x, camZ: z, camRot: rot };
    case 'transformer': return { hasTransformerBox: true, transformerX: x, transformerZ: z, transformerRot: rot };
    case 'betelNut': return { hasBetelNut: true, kioskX: x, kioskZ: z, face: rot };
    case 'marketStall': return { hasMarketStall: true, stallX: x, stallZ: z, stallType: v % 3, face: rot };
    case 'shavedIce': return { hasShavedIce: true, iceX: x, iceZ: z, face: rot };
    case 'clawMachine': return { hasClawMachine: true, clawX: x, clawZ: z, face: rot };
    case 'snitch': return { hasSnitch: true, snitchX: x, snitchZ: z, face: rot };
    case 'photographer': return { hasPhotographer: true, photographerX: x, photographerZ: z, face: rot };
    case 'recycling': return { hasRecyclingBin: true, recyclingX: x, recyclingZ: z, recyclingColor: [0xffd600, 0x2e7d32, 0x1565c0][v % 3], face: rot };
    case 'dog': return { hasDog: true, dogX: x, dogZ: z };
    case 'streetHog': return { hasStreetHog: true, hogX: x, hogZ: z, hogType: v % 3 };
    case 'acDrip': return { hasAcDrip: true, acX: x, acZ: z };
    case 'pothole': return { hasPothole: true, potholeX: x, potholeZ: z };
    case 'manhole': return { hasManhole: true, manholeX: x, manholeZ: z, manholeType: ['taipower', 'water', 'sewer'][v % 3] };
    case 'steelPlate': return { hasSteelPlate: true, plateX: x, plateZ: z, face: rot };
    case 'firecrackers': return { hasFirecrackers: true, firecrackerX: x, firecrackerZ: z, face: rot };
    // The palanquin takes the kerb lane and sways a little; traffic eases round it.
    case 'templeParade': return { hasTempleParade: true, templeX: x, templeZ: z, face: rot, templeSway: 1.3 };
    case 'checkpoint': return { hasPoliceCheckpoint: true, policeX: x, policeZ: z, face: rot };
    case 'sobriety': return { hasSobrietyStation: true, sobrietyX: x, sobrietyZ: z, sobrietyRot: rot };
    default: return null;
  }
}

// Segment records for the actors that ride the streets rather than stand on
// them. They all start at `at`; TrafficSystem.putOnRails gives each its lane.
export const MOVING_ACTORS = { grandma: 4, garbageTruck: 2, rivalMonkey: 2, gasScooter: 3, tricycle: 3, pinkSupercar: 1, commuter: 5 };

export function movingActorSegments(at, counts = MOVING_ACTORS) {
  const { x, z } = at, out = [];
  const add = (n, seg) => { for (let i = 0; i < n; i++) out.push({ ...seg }); };
  add(counts.grandma, { hasGrandma: true, grandmaX: x, grandmaZ: z });
  add(counts.garbageTruck, { hasGarbageTruck: true, garbageX: x, garbageZ: z });
  add(counts.rivalMonkey, { hasRivalMonkey: true, monkeyX: x, monkeyZ: z });
  add(counts.gasScooter, { hasGasScooter: true, gasX: x, gasZ: z });
  add(counts.tricycle, { hasTricycle: true, tricycleX: x, tricycleZ: z });
  add(counts.pinkSupercar, { hasPinkSupercar: true, mazuX: x, mazuZ: z });
  if (counts.commuter) out.push({ commuters: counts.commuter, commuterX: x, commuterZ: z }); // one pack, riding together
  return out;
}

// Two-stage left turn waiting boxes (待轉區): one in front of each signalled
// approach of a wide street, just past its crossing on the kerb side. A rider
// turning left off the other street pulls in here and leaves with this
// approach's green. stops: [{ x, z, dx, dz, half, road }] (see signal posts).
// Returns [{ x, z, heading, radius }]; heading is the way the rider leaves.
export const HOOK_TURN_KINDS = ['primary', 'secondary', 'tertiary'];

export function hookTurnBoxSpots(stops, { isRoad, bounds = null, minHalf = 4.5, ahead = 6.4, kinds = HOOK_TURN_KINDS } = {}) {
  const out = [];
  for (const stop of stops) {
    if (stop.half < minHalf || !kinds.includes(stop.road?.kind)) continue;
    if (/圓環/.test(stop.road?.name || '')) continue; // nobody waits to turn left on a roundabout
    const lat = stop.half - 1.8; // right of travel is (-dz, dx)
    const x = stop.x + stop.dx * ahead - stop.dz * lat, z = stop.z + stop.dz * ahead + stop.dx * lat;
    // The whole painted box (3.0 m across, 2.4 m deep) has to lie on the carriageway.
    const corners = [[0, 0], [1.4, 1.1], [-1.4, 1.1], [1.4, -1.1], [-1.4, -1.1]];
    if (isRoad && !corners.every(([a, f]) => isRoad(x + stop.dx * f - stop.dz * a, z + stop.dz * f + stop.dx * a))) continue;
    if (bounds && (x < bounds.minX + 8 || x > bounds.maxX - 8 || z < bounds.minZ + 8 || z > bounds.maxZ - 8)) continue; // the rider cannot reach the margin
    if (out.some(b => Math.hypot(b.x - x, b.z - z) < 6)) continue;
    out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, heading: Math.atan2(stop.dx, stop.dz), radius: 2.2 });
  }
  return out;
}

// The waiting boxes of the junction around (x, z) that a rider leaves heading
// `leave` (radians; any when omitted): a left turn onto that street is to be
// made in two stages. A junction whose side street is too narrow for a box
// has none, and the left turn into it is free.
export function hookTurnBoxesNear(boxes, x, z, range = 34, leave = null) {
  return boxes.filter(b => Math.hypot(b.x - x, b.z - z) < range
    && (leave === null || Math.abs(Math.atan2(Math.sin(b.heading - leave), Math.cos(b.heading - leave))) < 0.6));
}

// Camera enforcement of the two-stage left turn. `watch` ({}) is kept by the
// caller and stepped every frame with the rider's last and current position.
// A rider who rides over a stop line into a junction that has waiting boxes
// and swings left across it at speed, without having stopped in one of them,
// is caught: returns the entry ({ x, z, heading }) once, else null.
export const HOOK_TURN_SWING = 0.95; // rad: a turn, not a lane change
export const HOOK_TURN_MIN_KMH = 20;
export function stepHookTurnWatch(watch, { stops, boxes, last, pos, heading, kmh, dt }) {
  watch.cooldown = Math.max(0, (watch.cooldown || 0) - dt);
  if (!watch.entry && watch.cooldown <= 0 && last && kmh >= 8) {
    for (const stop of stops) {
      if (Math.abs(stop.x - pos.x) + Math.abs(stop.z - pos.z) > 40) continue;
      if (!crossedStopLine(stop, last.x, last.z, pos.x, pos.z)) continue;
      const heading = Math.atan2(stop.dx, stop.dz); // a left turn raises the heading by a quarter turn
      const near = hookTurnBoxesNear(boxes, stop.x + stop.dx * (6 + stop.half), stop.z + stop.dz * (6 + stop.half), 34, heading + Math.PI / 2);
      if (near.length) watch.entry = { x: stop.x, z: stop.z, dx: stop.dx, dz: stop.dz, heading, boxes: near, age: 0 };
      break;
    }
    return null;
  }
  const e = watch.entry;
  if (!e) return null;
  e.age += dt;
  const rx = pos.x - e.x, rz = pos.z - e.z;
  // Left the junction, took too long, or waited in a box as the law asks.
  if (e.age > 9 || Math.hypot(rx, rz) > 48 || e.boxes.some(b => b.completed)) { watch.entry = null; return null; }
  const swing = Math.atan2(Math.sin(heading - e.heading), Math.cos(heading - e.heading)); // + = left
  const left = rx * e.dz - rz * e.dx; // metres to the left of the line ridden in on
  if (swing > HOOK_TURN_SWING && left > 2.5 && kmh >= HOOK_TURN_MIN_KMH) {
    watch.entry = null;
    watch.cooldown = 8;
    return { x: e.x, z: e.z, heading: e.heading };
  }
  return null;
}

// A lap of the district for the ring challenge: a start on a wide street near
// `start`, then one checkpoint towards each corner of the map (clockwise on
// screen: x east, z south), and the start again. Every checkpoint sits on the
// centre line of a wide street, so its 9 m trigger ring is reachable.
// Returns [{ x, z, name }] or [] when the district has too few wide streets.
export function ringLoop(roads, bounds, { start = { x: 0, z: 0 }, clear = 0, isRoad = null, inset = 70, minWidth = 10, kinds = ['primary', 'secondary', 'tertiary'] } = {}) {
  const wide = roads.filter(r => !r.elevated && kinds.includes(r.kind) && r.w >= minWidth && r.len >= 60);
  if (!wide.length) return [];
  const inside = (x, z) => x > bounds.minX + 30 && x < bounds.maxX - 30 && z > bounds.minZ + 30 && z < bounds.maxZ - 30;
  // Nearest point of a wide street to (x, z), sampled every 6 m.
  const nearest = (x, z, away = 0) => {
    let best = null;
    for (const road of wide) {
      for (let s = 10; s <= road.len - 10; s += 6) {
        const p = pointAt(road, s), d = Math.hypot(p.x - x, p.z - z);
        if (d >= away && (!best || d < best.d) && inside(p.x, p.z) && (!isRoad || isRoad(p.x, p.z))) best = { d, x: p.x, z: p.z, road };
      }
    }
    return best;
  };
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  const corners = [
    { x: bounds.maxX - inset, z: bounds.minZ + inset, tag: '東北' }, { x: bounds.maxX - inset, z: bounds.maxZ - inset, tag: '東南' },
    { x: bounds.minX + inset, z: bounds.maxZ - inset, tag: '西南' }, { x: bounds.minX + inset, z: bounds.minZ + inset, tag: '西北' }
  ];
  // `clear`: keep the start line that far from where the rider sets off, so a
  // shift does not begin (or a lap restart) on top of it.
  const first = nearest(start.x, start.z, clear);
  if (!first) return [];
  // Clockwise from the start: sort the corners by angle round the map centre.
  const angle = p => Math.atan2(p.z - cz, p.x - cx);
  const turn = p => (angle(p) - angle(first) + Math.PI * 4) % (Math.PI * 2);
  const loop = [{ x: first.x, z: first.z, name: `${first.road.name || '大路'}起點` }];
  for (const c of [...corners].sort((a, b) => turn(a) - turn(b))) {
    const p = nearest(c.x, c.z);
    if (!p || loop.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 90)) continue;
    loop.push({ x: p.x, z: p.z, name: `${c.tag}角・${p.road.name || '大路'}` });
  }
  if (loop.length < 4) return [];
  loop.push({ x: first.x, z: first.z, name: '終點' });
  return loop.map(p => ({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, name: p.name }));
}

// Orders run through the drop-offs in list order, each leg starting where the
// last ended. Picking drop-offs far apart (pickDestinations) left the first
// order a kilometre away, so put them in a chain: short hops first (a new
// rider's first ten orders), longer legs after. `start` is where the shift opens.
export function chainDeliveries(spots, start, { early = 10, shortLeg = 200, longLeg = 520, minLeg = 110 } = {}) {
  const left = [...spots], chain = [];
  let at = start;
  while (left.length) {
    const want = chain.length < early ? shortLeg : longLeg;
    let best = 0, bestScore = Infinity;
    left.forEach((s, i) => {
      const d = Math.hypot(s.x - at.x, s.z - at.z);
      const score = Math.abs(d - want) + (d < minLeg ? 400 : 0);
      if (score < bestScore) { bestScore = score; best = i; }
    });
    at = left.splice(best, 1)[0];
    chain.push(at);
  }
  return chain;
}

// Signalled pedestrian crossings of the wide streets: the zebra painted just
// past each stop line. People cross from kerb a to kerb b while every stop
// line that feeds traffic over it is red. stops: see signal posts.
// Returns [{ x, z, ax, az, bx, bz, width, heading, stops: [stop] }].
export function pedestrianCrossings(stops, { minHalf = 4.5, kinds = HOOK_TURN_KINDS, bounds = null, isRoad = null } = {}) {
  const out = [];
  for (const stop of stops) {
    if (stop.half < minHalf || !kinds.includes(stop.road?.kind)) continue;
    const x = stop.x + stop.dx * 3.4, z = stop.z + stop.dz * 3.4;
    if (bounds && (x < bounds.minX + 8 || x > bounds.maxX - 8 || z < bounds.minZ + 8 || z > bounds.maxZ - 8)) continue;
    const same = out.find(c => c.road === stop.road && Math.hypot(c.x - x, c.z - z) < 6);
    if (same) { same.stops.push(stop); continue; }
    const reach = stop.half + 1.1; // a step back from the kerb; right of travel is (-dz, dx)
    // Both ends must be pavement: at some junctions the "kerb" is another carriageway.
    if (isRoad && (isRoad(x + stop.dz * reach, z - stop.dx * reach) || isRoad(x - stop.dz * reach, z + stop.dx * reach))) continue;
    out.push({
      x, z, road: stop.road, width: reach * 2, heading: Math.atan2(stop.dx, stop.dz),
      ax: x + stop.dz * reach, az: z - stop.dx * reach, bx: x - stop.dz * reach, bz: z + stop.dx * reach,
      stops: [stop]
    });
  }
  return out;
}

// May people start across now? Every feeding stop line is red and stays red
// long enough to finish at `speed` m/s with `margin` seconds to spare.
export function walkPhase(crossing, speed = 1.3, margin = 2.5) {
  const need = crossing.width / speed + margin;
  const red = crossing.stops.every(s => s.state === 'RED');
  return { walk: red, canStart: red && crossing.stops.every(s => s.left > need), left: red ? Math.min(...crossing.stops.map(s => s.left)) : 0 };
}

// The red light the rider is riding up to: the nearest stop line ahead in
// their own approach that is red for more than `minLeft` more seconds.
// stops carry state/left (RealDistrict.updateSignals). Returns { dist, seconds, stop } or null.
export function redStopAhead(stops, pos, heading, range = 60, minLeft = 5) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  let best = null;
  for (const stop of stops) {
    if (stop.state !== 'RED' || !(stop.left > minLeft)) continue;
    if (fx * stop.dx + fz * stop.dz < 0.7) continue; // not travelling this approach's way
    const rx = stop.x - pos.x, rz = stop.z - pos.z;
    const dist = rx * stop.dx + rz * stop.dz;
    if (dist <= 0 || dist >= range || (best && dist >= best.dist)) continue;
    const side = -rx * -stop.dz + -rz * stop.dx; // rider's offset right of the centre line
    if (side <= (stop.oneway ? -stop.half : -0.6) || side >= stop.half + 0.5) continue;
    best = { dist, seconds: Math.ceil(stop.left), stop };
  }
  return best;
}

// Street lamps. Wide streets get tall posts on the pavement, alternating sides
// (the median of a divided avenue counts as a side, as in Taipei); named lanes
// get a short post on the right-hand edge. No two lamps stand within `gap`
// metres, so parallel carriageways and split road pieces do not double up.
// options: { isRoad, isBuilding, blocked, avoid }. Returns
// [{ x, z, ax, az, tall, head: { x, y, z } }]; (ax, az) is the way the arm reaches.
export const LAMP_ARM = 2.22, LAMP_HEAD_Y = 8.34, LAMP_LANE_SCALE = 0.62;
const LAMP_WIDE = ['trunk', 'primary', 'secondary', 'tertiary'];
export function streetLampSpots(roads, { isRoad = () => false, isBuilding = () => false, blocked = null, avoid = [], gap = 26 } = {}) {
  const out = [], cells = new Map(), cellOf = v => Math.floor(v / gap);
  const crowded = (x, z) => {
    for (let i = cellOf(x) - 1; i <= cellOf(x) + 1; i++) for (let k = cellOf(z) - 1; k <= cellOf(z) + 1; k++) {
      for (const l of cells.get(`${i},${k}`) || []) if (Math.hypot(l.x - x, l.z - z) < gap) return true;
    }
    return avoid.some(a => Math.hypot(a.x - x, a.z - z) < 2.5);
  };
  const add = (x, z, ax, az, tall) => {
    const scale = tall ? 1 : LAMP_LANE_SCALE;
    const lamp = { x, z, ax, az, tall, head: { x: x + ax * LAMP_ARM * scale, y: LAMP_HEAD_Y * scale, z: z + az * LAMP_ARM * scale } };
    out.push(lamp);
    const k = `${cellOf(x)},${cellOf(z)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(lamp);
  };
  const wide = roads.filter(r => LAMP_WIDE.includes(r.kind)).sort((a, b) => b.w - a.w || a.id - b.id);
  for (const r of wide) {
    let n = 0;
    for (let s = Math.min(15, r.len / 2); s < r.len - 4; s += 30) {
      const p = pointAt(r, s), first = n++ % 2 ? 1 : -1;
      for (const side of [first, -first]) {
        const off = side * (r.w / 2 + 0.9), x = p.x - p.dz * off, z = p.z + p.dx * off;
        const ax = p.dz * side, az = -p.dx * side;
        if (isRoad(x, z) || isBuilding(x, z) || blocked?.(x, z) || crowded(x, z)) continue;
        if (!isRoad(x + ax * 2.6, z + az * 2.6)) continue; // the arm has to hang over a carriageway
        add(x, z, ax, az, true);
        break;
      }
    }
  }
  for (const r of roads) {
    if (LAMP_WIDE.includes(r.kind) || r.kind === 'link' || !r.name || r.len < 24) continue;
    for (let s = 14; s < r.len - 8; s += 38) {
      const p = pointAt(r, s);
      for (const side of [1, -1]) {
        const off = side * (r.w / 2 + 0.15), x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (isBuilding(x, z) || blocked?.(x, z) || crowded(x, z)) continue;
        add(x, z, p.dz * side, -p.dx * side, false);
        break;
      }
    }
  }
  return out;
}

// Utility poles down the named lanes, the way Taipei's back streets are wired:
// a run of poles along the left-hand edge of each lane (the lamps take the
// right), every `step` metres, clear of buildings and of the spots in `avoid`.
// Returns runs, one per road: [[{ x, z, dx, dz, transformer }]] with (dx, dz)
// the road's direction at the pole; neighbours in a run are joined by wires.
export function utilityPoleRuns(roads, { isRoad = () => false, isBuilding = () => false, blocked = null, avoid = [], step = 40 } = {}) {
  const runs = [];
  const taken = (x, z) => avoid.some(a => Math.hypot(a.x - x, a.z - z) < 3);
  let count = 0;
  for (const r of roads) {
    if (LAMP_WIDE.includes(r.kind) || r.kind === 'link' || !r.name || r.len < 60 || r.w > 9) continue;
    const run = [];
    for (let s = 20; s < r.len - 10; s += step) {
      for (const shift of [0, 4, -4, 8]) {
        const p = pointAt(r, s + shift), off = -(r.w / 2 + 0.2), x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (isBuilding(x, z) || blocked?.(x, z) || taken(x, z)) continue;
        // Tarmac beyond the lane's own edge means a junction or a joining street: no pole there.
        if (isRoad(x + p.dz * 1.5, z - p.dx * 1.5) || isRoad(x + p.dz * 2.5, z - p.dx * 2.5)) continue;
        run.push({ x, z, dx: p.dx, dz: p.dz, transformer: count++ % 3 === 0 });
        break;
      }
    }
    if (run.length >= 2) runs.push(run);
  }
  return runs;
}

// Kerb spots where a street errand can start or end (game/StreetErrands.js):
// spread over the whole district and mostly down the smaller streets, so
// errands take the rider off the avenues. options as placeStreetEvents.
// Returns [{ x, z }].
export const ERRAND_SPEC = { type: 'errand', count: 18, where: 'kerb', inset: 0.9, kinds: ['secondary', 'tertiary', 'residential', 'service', 'living_street'], minWidth: 5 };
export function errandSpots(roads, options = {}) {
  return placeStreetEvents(roads.filter(r => r.name), { ...options, spacing: 95, specs: [ERRAND_SPEC] }).map(e => ({ x: e.x, z: e.z }));
}
