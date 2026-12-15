// Kerbs, pavements and paint for the outer and back streets, worked out from
// the road list alone so it can be tested without a scene. The main avenue
// (x = 0) and the stretch of each cross street between the two inner alleys
// are dressed by CityGenerator and are left alone here.
//
// roadDressing(roads) returns flat boxes: { kind, w, d, x, z } with w along x
// and d along z. Kinds: 'pavement', 'kerb', 'redLine' (no-parking line on the
// narrower streets), 'edge' (white edge line on the 14 m roads), 'lane'
// (white lane dashes on the 14 m roads), 'stop' and 'zebra' at junctions.

const PAVEMENT = 2.6, KERB = 0.22, PIECE = 32;
const INNER = 32;   // CityGenerator owns everything between the x = ±32 alleys

const isVertical = r => r.x1 === r.x2;
const span = r => isVertical(r) ? [Math.min(r.z1, r.z2), Math.max(r.z1, r.z2)] : [Math.min(r.x1, r.x2), Math.max(r.x1, r.x2)];
const centre = r => isVertical(r) ? r.x1 : r.z1;

// Roads this module dresses: the same ones expandWorld gives a centre line.
export function isOuterRoad(r) {
  return isVertical(r) ? Math.abs(r.x1) >= 65 : Math.abs(r.z1) >= 115;
}

// Roads of the other direction that cross `road`, as [position along road, half width], sorted.
export function crossings(road, roads) {
  const v = isVertical(road), [a, b] = span(road), c = centre(road), out = [];
  for (const o of roads) {
    if (isVertical(o) === v) continue;
    const at = centre(o), [oa, ob] = span(o);
    if (at < a - 0.01 || at > b + 0.01 || c < oa - 0.01 || c > ob + 0.01) continue;
    out.push([at, o.width / 2]);
  }
  return out.sort((p, q) => p[0] - q[0]);
}

// Stretches of `road` between junction mouths: [from, to] along the road.
export function openStretches(road, roads) {
  const [a, b] = span(road), out = [];
  let from = a;
  for (const [at, half] of crossings(road, roads)) {
    if (at - half > from + 0.5) out.push([from, at - half]);
    from = Math.max(from, at + half);
  }
  if (b > from + 0.5) out.push([from, b]);
  return out;
}

export function roadDressing(roads) {
  const boxes = [];
  // Place a box given its extent along the road (len at `along`) and across it (wide at `across`).
  // Long strips are cut into pieces of at most PIECE metres: the street is drawn in
  // 160 m batches, and one 100 m strip would stretch its batch's bounds over its neighbours.
  const put = (road, kind, along, len, across, wide) => {
    const n = Math.max(1, Math.ceil(len / PIECE)), piece = len / n;
    for (let i = 0; i < n; i++) {
      const at = along - len / 2 + piece * (i + 0.5);
      boxes.push(isVertical(road) ? { kind, w: wide, d: piece, x: across, z: at } : { kind, w: piece, d: wide, x: at, z: across });
    }
  };

  for (const road of roads) {
    if (!isOuterRoad(road)) continue;
    const c = centre(road), half = road.width / 2, wide = road.width >= 14;
    const vertical = isVertical(road);
    for (let [from, to] of openStretches(road, roads)) {
      if (!vertical) {
        // Leave the inner city's part of a cross street to CityGenerator.
        if (from >= -INNER - 0.01 && to <= INNER + 0.01) continue;
      }
      const len = to - from, mid = (from + to) / 2;
      if (len < 6) continue;
      for (const side of [-1, 1]) {
        put(road, 'pavement', mid, len, c + side * (half + KERB + PAVEMENT / 2), PAVEMENT);
        put(road, 'kerb', mid, len, c + side * (half + KERB / 2), KERB);
        if (wide) put(road, 'edge', mid, len - 9, c + side * (half - 0.45), 0.12);
        else put(road, 'redLine', mid, len - 9, c + side * (half - 0.09), 0.1);
      }
      // Two lanes each way on the 14 m roads: dashed white line between them.
      if (wide) for (const side of [-1, 1]) for (let s = from + 8; s < to - 8; s += 10) put(road, 'lane', s + 2, 4, c + side * half / 2, 0.12);
    }
    // Junction paint on every arm: a zebra crossing just outside the mouth, a stop line before it.
    const [a, b] = span(road);
    for (const [at, crossHalf] of crossings(road, roads)) {
      for (const dir of [-1, 1]) {            // dir -1: the arm on the low side of the junction
        const mouth = at + dir * crossHalf;
        if (dir < 0 ? mouth - 8 < a : mouth + 8 > b) continue;   // no arm on this side
        if (!vertical && Math.abs(mouth + dir * 4) < INNER) continue;
        for (let s = -half + 0.7; s <= half - 0.7 + 1e-6; s += 0.9) put(road, 'zebra', mouth + dir * 2.3, 3, c + s, 0.45);
        // Riders keep right: heading +z their side is -x, heading +x their side is +z.
        const approachSide = vertical ? dir : -dir;
        put(road, 'stop', mouth + dir * 5.0, 0.4, c + approachSide * half / 2, half - 0.3);
      }
    }
  }
  return boxes;
}

export const DRESSING_LOOK = {
  pavement: { y: 0.03, h: 0.06 }, kerb: { y: 0.035, h: 0.07 }, redLine: { y: 0.02, h: 0.015 }, edge: { y: 0.02, h: 0.015 },
  lane: { y: 0.02, h: 0.015 }, stop: { y: 0.02, h: 0.015 }, zebra: { y: 0.02, h: 0.015 }
};
