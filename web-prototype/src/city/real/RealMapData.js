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
