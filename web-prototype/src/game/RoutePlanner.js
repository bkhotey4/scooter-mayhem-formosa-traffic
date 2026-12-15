// Street-following navigation. Plans a path from the rider to the delivery
// target over a coarse grid built from the city's wall colliders, preferring
// road cells, so the guidance (ground chevrons, HUD line, radar, handlebar
// phone) follows streets instead of pointing through buildings.

const SOLID_TYPES = new Set(['wall', 'building']);
const STEP_C = [1, -1, 0, 0];
const STEP_R = [0, 0, 1, -1];

export class RoutePlanner {
  constructor({ bounds, colliders = [], roads = [], roadOffset = null, cell = 2, clearance = 0.8, offRoadCost = 4, wrongSideCost = 0.8, hazards = [], hazardCost = 8 }) {
    this.cell = cell;
    this.minX = bounds.minX;
    this.minZ = bounds.minZ;
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / cell);
    this.rows = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
    const n = this.cols * this.rows;
    this.blocked = new Uint8Array(n);
    this.cost = new Float32Array(n).fill(offRoadCost);
    // Which half of a two-way street a cell is in (-1 / 0 / +1 across x and across z),
    // so routes keep to the right like the rest of the traffic.
    this.sideX = new Int8Array(n);
    this.sideZ = new Int8Array(n);
    this.wrongSideCost = wrongSideCost;

    // Streets that are not axis-aligned (real-map districts) give roadOffset(x, z):
    // how far across the road a point is, 0 at the centre line to 1 at the edge,
    // or null off the road.
    if (roadOffset) {
      roads = [];
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const off = roadOffset(this.cx(col), this.cz(row));
          if (off !== null && off !== undefined) this.cost[row * this.cols + col] = 1 + 0.5 * Math.min(1, off);
        }
      }
    }

    // Roads are axis-aligned strips; cells near the centre line are cheapest so
    // the route settles in the middle of the street rather than along a wall.
    for (const r of roads) {
      const half = r.width / 2;
      const alongX = r.z1 === r.z2;
      const [c0, c1] = this.span(Math.min(r.x1, r.x2) - (alongX ? 0 : half), Math.max(r.x1, r.x2) + (alongX ? 0 : half), this.minX, this.cols);
      const [r0, r1] = this.span(Math.min(r.z1, r.z2) - (alongX ? half : 0), Math.max(r.z1, r.z2) + (alongX ? half : 0), this.minZ, this.rows);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const off = alongX ? Math.abs(this.cz(row) - r.z1) : Math.abs(this.cx(col) - r.x1);
          const c = 1 + 0.5 * Math.min(1, off / half);
          const i = row * this.cols + col;
          if (c < this.cost[i]) {
            this.cost[i] = c;
            const signed = alongX ? this.cz(row) - r.z1 : this.cx(col) - r.x1;
            const side = r.width >= 8 && Math.abs(signed) >= 0.5 ? Math.sign(signed) : 0;
            this.sideX[i] = alongX ? 0 : side;
            this.sideZ[i] = alongX ? side : 0;
          }
        }
      }
    }

    for (const c of colliders) {
      if (!SOLID_TYPES.has(c.type) || c.minX === undefined) continue;
      const [c0, c1] = this.span(c.minX - clearance, c.maxX + clearance, this.minX, this.cols, true);
      const [r0, r1] = this.span(c.minZ - clearance, c.maxZ + clearance, this.minZ, this.rows, true);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) this.blocked[row * this.cols + col] = 1;
      }
    }

    // Small solid props the grid does not block (pillars, planters, parked cars, kiosks):
    // the rider would be stopped by them, so the cells they touch are made dear and the
    // route steers round instead of straight into them.
    const PROP_MARGIN = 1.1;
    for (const c of colliders) {
      if (SOLID_TYPES.has(c.type) || c.minX === undefined) continue;
      if (c.maxX - c.minX > 6 || c.maxZ - c.minZ > 6) continue;
      const [c0, c1] = this.span(c.minX - PROP_MARGIN, c.maxX + PROP_MARGIN, this.minX, this.cols);
      const [r0, r1] = this.span(c.minZ - PROP_MARGIN, c.maxZ + PROP_MARGIN, this.minZ, this.rows);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const x = this.cx(col), z = this.cz(row);
          if (x >= c.minX - PROP_MARGIN && x <= c.maxX + PROP_MARGIN && z >= c.minZ - PROP_MARGIN && z <= c.maxZ + PROP_MARGIN) this.cost[row * this.cols + col] += hazardCost;
        }
      }
    }

    // Roadside hazards (a banquet tent in the lane): passable, but dear enough that
    // the route swings round them instead of leading the rider straight in.
    for (const hz of hazards) {
      const [c0, c1] = this.span(hz.x - hz.r, hz.x + hz.r, this.minX, this.cols);
      const [r0, r1] = this.span(hz.z - hz.r, hz.z + hz.r, this.minZ, this.rows);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          if (Math.hypot(this.cx(col) - hz.x, this.cz(row) - hz.z) <= hz.r) this.cost[row * this.cols + col] += hazardCost;
        }
      }
    }

    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.run = 0;
  }

  cx(col) { return this.minX + (col + 0.5) * this.cell; }
  cz(row) { return this.minZ + (row + 0.5) * this.cell; }

  // Cell index range covering [lo, hi]; `centres` keeps only cells whose centre is inside.
  span(lo, hi, origin, count, centres = false) {
    const a = (lo - origin) / this.cell;
    const b = (hi - origin) / this.cell;
    const i0 = centres ? Math.ceil(a - 0.5) : Math.floor(a);
    const i1 = centres ? Math.floor(b - 0.5) : Math.floor(b);
    return [Math.max(0, i0), Math.min(count - 1, i1)];
  }

  cellAt(x, z) {
    const col = Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.minX) / this.cell)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.floor((z - this.minZ) / this.cell)));
    return row * this.cols + col;
  }

  // Nearest open cell, searching outward in rings (targets can sit on a kerb or stall).
  openNear(x, z, maxRing = 8) {
    const start = this.cellAt(x, z);
    if (!this.blocked[start]) return start;
    const col0 = start % this.cols;
    const row0 = (start - col0) / this.cols;
    let best = -1;
    let bestD = Infinity;
    for (let ring = 1; ring <= maxRing && best < 0; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          const col = col0 + dc;
          const row = row0 + dr;
          if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) continue;
          const i = row * this.cols + col;
          if (this.blocked[i]) continue;
          const d = Math.hypot(this.cx(col) - x, this.cz(row) - z);
          if (d < bestD) { bestD = d; best = i; }
        }
      }
    }
    return best;
  }

  // A* from `from` to `to` ({x, z}). Returns corner points [{x, z}, ...] starting at
  // `from` and ending at `to`, or null when no street route exists.
  plan(from, to) {
    const start = this.openNear(from.x, from.z);
    const goal = this.openNear(to.x, to.z);
    if (start < 0 || goal < 0) return null;
    const { cols, rows, blocked, cost, g, from: parent, stamp, closed, sideX, sideZ, wrongSideCost } = this;
    const run = ++this.run;
    const goalCol = goal % cols;
    const goalRow = (goal - goalCol) / cols;
    const h = (i) => {
      const dc = Math.abs((i % cols) - goalCol);
      const dr = Math.abs(Math.floor(i / cols) - goalRow);
      return dc + dr;
    };

    // Binary heap of [f, index] pairs kept in two parallel arrays.
    const heapF = [];
    const heapI = [];
    const push = (f, i) => {
      let k = heapF.length;
      heapF.push(f); heapI.push(i);
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heapF[p] <= f) break;
        heapF[k] = heapF[p]; heapI[k] = heapI[p];
        k = p;
      }
      heapF[k] = f; heapI[k] = i;
    };
    const pop = () => {
      const top = heapI[0];
      const f = heapF.pop();
      const i = heapI.pop();
      const len = heapF.length;
      if (len) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= len) break;
          if (c + 1 < len && heapF[c + 1] < heapF[c]) c++;
          if (heapF[c] >= f) break;
          heapF[k] = heapF[c]; heapI[k] = heapI[c];
          k = c;
        }
        heapF[k] = f; heapI[k] = i;
      }
      return top;
    };

    g[start] = 0;
    parent[start] = -1;
    stamp[start] = run;
    push(h(start), start);
    let found = false;
    while (heapF.length) {
      const cur = pop();
      if (closed[cur] === run) continue;
      closed[cur] = run;
      if (cur === goal) { found = true; break; }
      const col = cur % cols;
      const row = (cur - col) / cols;
      // Four-way moves only: streets here are a grid, so routes read as
      // "straight, then turn" instead of cutting corners diagonally.
      for (let k = 0; k < 4; k++) {
        const nc = col + STEP_C[k];
        const nr = row + STEP_R[k];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (blocked[ni] || closed[ni] === run) continue;
        // Carrying straight on is a hair cheaper than turning, which irons out zig-zags.
        const straight = parent[cur] === -1 || cur - parent[cur] === ni - cur;
        // Right-hand traffic: heading +z the rider's lane is on the -x half, heading +x
        // it is on the +z half. The oncoming half costs extra.
        const wrongSide = sideX[ni] * STEP_R[k] > 0 || sideZ[ni] * STEP_C[k] < 0;
        const ng = g[cur] + (cost[cur] + cost[ni]) * 0.5 + (straight ? 0 : 0.6) + (wrongSide ? wrongSideCost : 0);
        if (stamp[ni] === run && ng >= g[ni]) continue;
        g[ni] = ng;
        parent[ni] = cur;
        stamp[ni] = run;
        push(ng + h(ni), ni);
      }
    }
    if (!found) return null;

    const cells = [];
    for (let i = goal; i !== -1; i = parent[i]) cells.push(i);
    cells.reverse();
    const pts = cells.map(i => ({ x: this.cx(i % cols), z: this.cz(Math.floor(i / cols)) }));
    pts[0] = { x: from.x, z: from.z };
    pts[pts.length - 1] = { x: to.x, z: to.z };
    return simplify(pts);
  }
}

// Drop points that lie on a straight run so only corners remain.
export function simplify(pts) {
  if (pts.length < 3) return pts.slice();
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
    if (Math.abs(cross) > 1e-6) out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function pathLength(path) {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  return len;
}

// Closest point on the path to `pos`: { dist, s } where s is metres along the path.
export function project(path, pos) {
  let best = { dist: Infinity, s: 0 };
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const len = Math.sqrt(len2);
    const t = len2 ? Math.min(1, Math.max(0, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / len2)) : 0;
    const d = Math.hypot(pos.x - (a.x + dx * t), pos.z - (a.z + dz * t));
    if (d < best.dist) best = { dist: d, s: acc + len * t };
    acc += len;
  }
  return best;
}

// Point and travel direction `s` metres along the path (clamped to its ends).
export function pointAt(path, s) {
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (s <= acc + len || i === path.length - 1) {
      const t = len ? Math.min(1, Math.max(0, (s - acc) / len)) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, angle: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    acc += len;
  }
  const p = path[path.length - 1];
  return { x: p.x, z: p.z, angle: 0 };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The next real turn after `s0` metres along the path: { dist, side } with side
// 'left' | 'right', or null when the rest of the way is straight. Small lane
// shifts are ignored: the direction must swing by more than ~50° over ~10 m.
export function nextTurn(path, s0 = 0) {
  const total = pathLength(path);
  const dirAt = (s) => {
    const a = pointAt(path, s);
    const b = pointAt(path, Math.min(total, s + 10));
    return Math.hypot(b.x - a.x, b.z - a.z) < 4 ? null : Math.atan2(b.x - a.x, b.z - a.z);
  };
  const base = dirAt(s0);
  if (base === null) return null;
  for (let s = s0 + 2; s < total - 4; s += 2) {
    const d = dirAt(s);
    if (d === null) break;
    const swing = wrap(d - base);
    // Heading rises when turning left, so a positive swing is a left turn.
    if (Math.abs(swing) > 0.9) return { dist: s - s0 + 4, side: swing > 0 ? 'left' : 'right' };
  }
  return null;
}

// Keeps a live route to the current target and answers what the HUD needs.
export class RouteGuide {
  constructor(planner) {
    this.planner = planner;
    this.path = null;
    this.target = null;
    this.age = 0;
    this.s = 0;
    this.turn = null;
    this.remaining = 0;
  }

  clear() {
    this.path = null;
    this.target = null;
    this.turn = null;
  }

  update(dt, pos, target) {
    if (!target) { this.clear(); return; }
    this.age += dt;
    let offRoute = false;
    if (this.path && this.target === target) {
      const p = project(this.path, pos);
      this.s = p.s;
      offRoute = p.dist > 9;
    }
    if (!this.path || this.target !== target || offRoute || this.age > 4) {
      // A rider who wandered off keeps the old route for a moment so it does not flicker.
      if (this.target === target && this.path && offRoute && this.age < 0.6) return;
      this.path = this.planner.plan(pos, target) || [{ x: pos.x, z: pos.z }, { x: target.x, z: target.z }];
      this.target = target;
      this.age = 0;
      this.s = 0;
    }
    this.turn = nextTurn(this.path, this.s);
    this.remaining = Math.max(0, pathLength(this.path) - this.s);
  }

  // Direction of the route just ahead of the rider, for "it's behind you" checks.
  startAngle() {
    if (!this.path) return null;
    const a = pointAt(this.path, this.s);
    const b = pointAt(this.path, this.s + 8);
    return Math.hypot(b.x - a.x, b.z - a.z) < 1 ? a.angle : Math.atan2(b.x - a.x, b.z - a.z);
  }
}

// One short line for the order card. `inZone`/`near` come from the delivery radius.
export function guidanceText({ distance, radius, speed, heading, guide }) {
  if (distance <= radius) return Math.abs(speed) > 1 ? '已到交貨區 · 按住煞車停穩' : '正在交貨 · 保持停穩';
  if (distance < 15) return '目的地就在附近 · 減速靠近光柱';
  const start = guide?.startAngle();
  if (start === null || start === undefined) return '跟著地上箭頭前進';
  if (Math.abs(wrap(start - heading)) > Math.PI * 0.72) return '路線在後方 · 找安全路口迴轉';
  const turn = guide.turn;
  if (!turn) return '沿這條路直走 · 光柱旁停穩交貨';
  const side = turn.side === 'left' ? '左轉' : '右轉';
  if (turn.dist < 30) return `前方路口${side}`;
  return `直走 ${Math.round(turn.dist / 10) * 10}m 後${side}`;
}

// A racer riding a street route on a clock: where he is when `frac` (0..1) of
// the time has gone, 1.6 m to the right of the route line. { x, z, angle }.
export function pacerOnRoute(path, frac, right = 1.6) {
  const p = pointAt(path, pathLength(path) * Math.min(1, Math.max(0, frac)));
  // Right of a heading (sin a, cos a) is (-cos a, sin a).
  return { x: p.x - Math.cos(p.angle) * right, z: p.z + Math.sin(p.angle) * right, angle: p.angle };
}
