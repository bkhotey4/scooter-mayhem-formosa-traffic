import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prepare, Grid, rasterRoads, rasterPolygons, mergeRects, findJunctions, RoadIndex,
  drivingLanes, lanePoint, roadSegments, pickDestinations, pointAt,
  groupSignals, signalPhase, crossedStopLine, SIGNAL_CYCLE, SIGNAL_TIMES,
  placeStreetEvents, eventSegment, STREET_EVENTS, movingActorSegments, MOVING_ACTORS, hookTurnBoxSpots, ringLoop, chainDeliveries, pedestrianCrossings, walkPhase, redStopAhead, shrineSpots, pitstopSpot, districtZones, zoneAt, deckSite, stationSpot
} from '../src/city/real/RealMapData.js';
import { realMapChoice } from '../src/city/real/RealMapMode.js';
import { RealChase, ridingWrongWay } from '../src/traffic/RealChase.js';
import { laneBlocks, linkLanes, advanceRail } from '../src/traffic/RealTraffic.js';
import { realStoryLayout, storySpots, TAIPEI_EAST_CAST } from '../src/city/real/RealStory.js';
import { storyPlaces } from '../src/game/CountyPlaces.js';
import { QUEST_SCRIPT, countySpecial } from '../src/game/StoryScript.js';
import { pacerOnRoute } from '../src/game/RoutePlanner.js';
import { buildDistrict, clipLine, simplify, simplifyRing, overpassQuery, DISTRICT } from './osm/build_district.mjs';

// The committed district file: the game loads exactly this, with no map service at runtime.
const data = JSON.parse(fs.readFileSync(new URL('../src/city/real/taipei-east.json', import.meta.url), 'utf8'));
const map = prepare(data);

test('district file carries the OpenStreetMap credit and stays small', () => {
  assert.match(data.attribution, /OpenStreetMap contributors/);
  assert.match(data.licence, /ODbL/);
  assert.ok(fs.statSync(new URL('../src/city/real/taipei-east.json', import.meta.url)).size < 220 * 1024);
});

test('the spine road runs along the x axis between the two cross roads', () => {
  const spine = map.ground.filter(r => r.name === DISTRICT.spine);
  assert.ok(spine.length >= 4);
  for (const r of spine) for (const [, z] of r.pts) assert.ok(Math.abs(z) < 20, `spine strays to z=${z}`);
  const meanX = name => { const p = map.ground.filter(r => r.name === name).flatMap(r => r.pts); return p.reduce((s, q) => s + q[0], 0) / p.length; };
  assert.ok(meanX(DISTRICT.from) < -350 && meanX(DISTRICT.to) > 350);
  assert.ok(Math.abs(meanX(DISTRICT.from) + meanX(DISTRICT.to)) < 12, 'origin sits midway between the cross roads');
});

test('real road names survive into the game data', () => {
  const names = new Set(map.ground.map(r => r.name));
  for (const n of ['忠孝東路四段', '敦化南路一段', '光復南路', '仁愛路四段', '延吉街', '市民大道四段']) assert.ok(names.has(n), n);
  assert.ok(names.size > 100);
  assert.ok(map.roads.some(r => r.elevated), 'the elevated expressway is kept as scenery');
});

test('solid boxes cover the building cells exactly, and never a road', () => {
  const grid = new Grid(map.bounds, 1, map.margin);
  const roads = rasterRoads(map.ground, grid, 0.4);
  const ids = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
  const solid = grid.mask();
  let cells = 0;
  for (let i = 0; i < solid.length; i++) if (ids[i] && !roads[i]) { solid[i] = 1; cells++; }
  const rects = mergeRects(solid, grid);
  const area = rects.reduce((s, r) => s + (r.maxX - r.minX) * (r.maxZ - r.minZ), 0);
  assert.equal(area, cells);
  assert.ok(rects.length < 9000, `${rects.length} boxes`);
  // Every sampled point on every road is free of the boxes.
  for (const r of map.ground) for (let s = 0; s <= r.len; s += 5) {
    const p = pointAt(r, s);
    assert.equal(grid.at(solid, p.x, p.z), 0, `${r.name} blocked at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  }
});

test('junctions are found where named roads cross', () => {
  const junctions = findJunctions(map.ground);
  assert.ok(junctions.length > 150);
  assert.ok(junctions.some(j => j.names.includes('忠孝東路四段') && j.names.includes('延吉街')));
});

test('lanes keep to the right of travel', () => {
  const lanes = drivingLanes(map.ground);
  assert.ok(lanes.length > 250);
  const twoWay = lanes.filter(l => !l.road.oneway && l.offset > 0);
  for (const lane of twoWay.slice(0, 40)) {
    const mid = lanePoint(lane, lane.road.len / 2);
    const c = pointAt(lane.road, lane.dir > 0 ? lane.road.len / 2 : lane.road.len / 2);
    // Right of (dx, dz) is (-dz, dx).
    const side = (mid.x - c.x) * -mid.dz + (mid.z - c.z) * mid.dx;
    assert.ok(side > 0.5, `${lane.road.name} lane is on the left`);
  }
});

test('drop-off points are spread out, on named roads and inside the map', () => {
  const start = { x: -211, z: 12 };
  const spots = pickDestinations(map.ground, 28, { avoid: [start], bounds: map.bounds });
  assert.equal(spots.length, 28);
  assert.equal(new Set(spots.map(s => s.name)).size, 28);
  const index = new RoadIndex(map.ground);
  for (const s of spots) {
    assert.ok(s.x > map.bounds.minX && s.x < map.bounds.maxX && s.z > map.bounds.minZ && s.z < map.bounds.maxZ);
    assert.ok(Math.hypot(s.x - start.x, s.z - start.z) >= 90);
    const near = index.nearest(s.x, s.z, 20);
    assert.ok(near && near.dist <= near.road.w / 2, `${s.name} is off the road`);
  }
  let closest = Infinity;
  for (const a of spots) for (const b of spots) if (a !== b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
  assert.ok(closest > 60, `two stops only ${closest.toFixed(0)} m apart`);
});

test('radar segments match the road pieces', () => {
  const segs = roadSegments(map.ground);
  assert.equal(segs.length, map.ground.reduce((s, r) => s + r.pts.length - 1, 0));
  assert.ok(segs.every(s => Number.isFinite(s.x1 + s.z1 + s.x2 + s.z2) && s.width > 3));
});

test('build script: clipping, simplifying and the Overpass query', () => {
  const r = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
  const pieces = clipLine([[-5, 5], [5, 5], [15, 5], [15, 8], [5, 8]], r);
  assert.equal(pieces.length, 2);
  assert.ok(Math.abs(pieces[0][0][0]) < 0.01 && Math.abs(pieces[0].at(-1)[0] - 10) < 0.01);
  assert.deepEqual(simplify([[0, 0], [1, 0.01], [2, 0]], 0.1), [[0, 0], [2, 0]]);
  const square = simplifyRing([[0, 0], [5, 0.01], [10, 0], [10, 10], [0, 10]], 0.2);
  assert.equal(square.length, 4);
  const q = overpassQuery(DISTRICT.bbox);
  assert.match(q, /way\[highway\]/); assert.match(q, /way\[building\]/);
  assert.ok(!/google/i.test(q));
});

test('build script turns a tiny extract into roads, buildings and signals', () => {
  const node = (lat, lon) => ({ lat, lon });
  const raw = {
    osm3s: { timestamp_osm_base: '2026-01-02T00:00:00Z' },
    elements: [
      { type: 'way', tags: { highway: 'primary', name: 'Main', lanes: '4', oneway: 'yes' }, geometry: [node(25.04, 121.545), node(25.04, 121.555)] },
      { type: 'way', tags: { highway: 'secondary', name: 'West' }, geometry: [node(25.038, 121.547), node(25.042, 121.547)] },
      { type: 'way', tags: { highway: 'secondary', name: 'East' }, geometry: [node(25.038, 121.553), node(25.042, 121.553)] },
      { type: 'way', tags: { highway: 'footway' }, geometry: [node(25.039, 121.548), node(25.039, 121.552)] },
      { type: 'way', tags: { building: 'yes', 'building:levels': '5' }, geometry: [node(25.0405, 121.5495), node(25.0405, 121.5498), node(25.0408, 121.5498), node(25.0408, 121.5495), node(25.0405, 121.5495)] },
      { type: 'way', tags: { building: 'retail', location: 'underground' }, geometry: [node(25.0395, 121.5495), node(25.0395, 121.5498), node(25.0398, 121.5498), node(25.0398, 121.5495), node(25.0395, 121.5495)] },
      { type: 'node', tags: { highway: 'traffic_signals' }, lat: 25.04, lon: 121.547 }
    ]
  };
  const out = buildDistrict(raw, { id: 't', name: 'T', subtitle: '', bbox: [25.038, 121.545, 25.042, 121.555], spine: 'Main', from: 'West', to: 'East', bounds: { minX: -400, maxX: 400, minZ: -250, maxZ: 250 }, margin: 0 });
  assert.equal(out.roads.length, 3, 'footways are left out');
  assert.equal(out.buildings.length, 1, 'underground outlines are left out');
  assert.equal(out.buildings[0].h, 17.1);
  assert.equal(out.signals.length, 2);
  assert.equal(out.dataDate, '2026-01-02');
  const main = out.roads.find(r => r.name === 'Main');
  assert.ok(Math.abs(main.pts[1]) < 0.2 && Math.abs(main.pts[3]) < 0.2, 'spine lies on the x axis');
  assert.equal(main.w, 13.6);
});

test('map choice: only known districts, default is the original city', () => {
  assert.equal(realMapChoice(''), null);
  assert.equal(realMapChoice('?map=taipei-east'), 'taipei-east');
  assert.equal(realMapChoice('?map=nowhere'), null);
  assert.equal(realMapChoice('?foo=1&map=taipei-east'), 'taipei-east');
});

// ---- signals ---------------------------------------------------------------

function stopsOfTheDistrict() {
  // Same rule the district uses: a stop line 3.4 m before each crossing on arms 6 m or wider.
  const junctions = findJunctions(map.ground), stops = [];
  for (const [sx, sz] of data.signals.reduce((a, v, i, all) => (i % 2 ? a : [...a, [v, all[i + 1]]]), [])) {
    const j = junctions.find(q => Math.hypot(q.x - sx, q.z - sz) < 4);
    if (!j) continue;
    for (const arm of j.arms) {
      if (arm.road.w < 6) continue;
      stops.push({ x: j.x + arm.dx * (j.reach + 6.4), z: j.z + arm.dz * (j.reach + 6.4), dx: -arm.dx, dz: -arm.dz, half: arm.road.w / 2, oneway: !!arm.road.oneway });
    }
  }
  return stops;
}

test('signals: stop lines of one intersection share a controller and never conflict', () => {
  const stops = stopsOfTheDistrict();
  const clusters = groupSignals(stops);
  assert.ok(stops.length > 80 && clusters.length >= 12 && clusters.length < stops.length / 2, `${stops.length} stops in ${clusters.length} groups`);
  for (const c of clusters) {
    for (let t = 0; t < SIGNAL_CYCLE; t += 0.5) {
      const open = new Set(c.stops.filter(s => signalPhase(s, t).state !== 'RED').map(s => s.group));
      assert.ok(open.size <= 1, 'both directions open at once');
    }
  }
});

test('signals: every approach gets green, yellow and red in one cycle', () => {
  const cluster = { offset: 7 };
  for (const group of [0, 1]) {
    const stop = { cluster, group }, seen = { GREEN: 0, YELLOW: 0, RED: 0 };
    let last = null, changes = 0;
    for (let t = 0; t < SIGNAL_CYCLE; t += 0.25) {
      const ph = signalPhase(stop, t);
      seen[ph.state] += 0.25;
      assert.ok(ph.left > 0 && ph.left <= SIGNAL_CYCLE);
      if (last && last !== ph.state) changes++;
      last = ph.state;
    }
    assert.ok(Math.abs(seen.GREEN - SIGNAL_TIMES.green[group]) < 0.5);
    assert.ok(Math.abs(seen.YELLOW - SIGNAL_TIMES.yellow) < 0.5);
    assert.ok(seen.RED > 15);
    assert.ok(changes <= 3);
    // The countdown reaches the moment the light really changes.
    const now = signalPhase(stop, 3);
    assert.notEqual(signalPhase(stop, 3 + now.left + 0.01).state, now.state);
  }
});

test('signals: only riding forward over the line on the right side counts as crossing it', () => {
  // A two-way road heading +z (dx 0, dz 1): the rider's right is -x.
  const stop = { x: 0, z: 0, dx: 0, dz: 1, half: 6, oneway: false };
  assert.equal(crossedStopLine(stop, -3, -1, -3, 0.5), true, 'own lane, forwards');
  assert.equal(crossedStopLine(stop, -3, 0.5, -3, -1), false, 'backwards');
  assert.equal(crossedStopLine(stop, 4, -1, 4, 0.5), false, 'the oncoming side has its own line');
  assert.equal(crossedStopLine(stop, -9, -1, -9, 0.5), false, 'on the pavement');
  assert.equal(crossedStopLine(stop, -3, -20, -3, 20), false, 'a teleport is not a crossing');
  assert.equal(crossedStopLine({ ...stop, oneway: true }, 4, -1, 4, 0.5), true, 'one-way streets use the full width');
});

// ---- police on real streets --------------------------------------------------

test('police: the cruiser pulls out behind the rider on the same road and follows the street route', () => {
  const index = new RoadIndex(map.ground);
  const grid = new Grid(map.bounds, 1, map.margin);
  const roadMask = rasterRoads(map.ground, grid, 0.4);
  const isRoad = (x, z) => !!grid.at(roadMask, x, z);
  // An L-shaped street route: east along z = 12, then north up x = 100.
  const corner = { x: 100, z: 12 };
  const plan = (from, to) => (Math.abs(to.z - 12) < 1 || from.x > 99.5 ? [from, to] : [from, corner, to]);
  const chase = new RealChase({ plan, nearestRoad: (x, z) => index.nearest(x, z, 40), isRoad });

  const rider = { x: -100, z: 12, heading: Math.PI / 2 }; // on Zhongxiao East Road, facing east
  const at = chase.begin(rider);
  assert.ok(isRoad(at.x, at.z), 'starts on the road');
  assert.ok(at.x < rider.x - 9 && Math.abs(at.z - rider.z) < 12, `behind the rider, got ${at.x.toFixed(0)},${at.z.toFixed(0)}`);
  assert.ok(Math.abs(chase.heading - Math.PI / 2) < 0.5, 'facing the rider');

  // Rider waits round the corner; the cruiser must go via the corner, not through the block.
  const target = { x: 100, z: -60 };
  let passedCorner = false, last = null;
  for (let i = 0; i < 600; i++) {
    last = chase.update(1 / 30, target, 20);
    if (Math.hypot(last.x - corner.x, last.z - corner.z) < 1.5) passedCorner = true;
    assert.ok(last.z <= 12.5 + Math.abs(at.z - 12) && (last.x <= 100.5), 'stays on the route');
  }
  assert.ok(passedCorner, 'went round the corner');
  assert.ok(last.dist < 1 && last.route < 1, 'reached the rider');
  assert.ok(Math.abs(Math.abs(last.heading) - Math.PI) < 0.3, 'ends up facing north');
});

test('police: with no way through, the cruiser waits and reports no route', () => {
  const chase = new RealChase({ plan: () => null, nearestRoad: () => null, isRoad: () => true });
  chase.begin({ x: 0, z: 0, heading: 0 });
  const r = chase.update(0.1, { x: 50, z: 0 }, 20);
  assert.equal(r.route, Infinity);
  assert.ok(Math.abs(r.x) < 0.01 && Math.abs(r.z + 12) < 0.01, 'stays 12 m behind where it started');
});

test('police: riding against a one-way street is noticed only at speed and on the carriageway', () => {
  const east = { dx: 1, dz: 0, dist: 1, half: 6, oneway: true };
  const facing = (dx, dz) => Math.atan2(dx, dz);
  assert.equal(ridingWrongWay(east, facing(-1, 0), 30), true);
  assert.equal(ridingWrongWay(east, facing(1, 0), 30), false, 'with the flow');
  assert.equal(ridingWrongWay(east, facing(0, 1), 30), false, 'crossing it');
  assert.equal(ridingWrongWay(east, facing(-1, 0), 8), false, 'pushing the scooter round');
  assert.equal(ridingWrongWay({ ...east, oneway: false }, facing(-1, 0), 30), false, 'two-way street');
  assert.equal(ridingWrongWay({ ...east, dist: 9 }, facing(-1, 0), 30), false, 'on the pavement beside it');
  assert.equal(ridingWrongWay(null, 0, 30), false);
});

// ---- street events on real roads ----------------------------------------------

function districtMasks() {
  const grid = new Grid(map.bounds, 1, map.margin);
  const roads = rasterRoads(map.ground, grid, 0.4);
  const ids = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
  return { isRoad: (x, z) => !!grid.at(roads, x, z), isBuilding: (x, z) => !!grid.at(ids, x, z) };
}

test('street events: every kind is placed, spaced out, and where it belongs', () => {
  const { isRoad, isBuilding } = districtMasks();
  const avoid = [{ x: -211, z: 12 }];
  const events = placeStreetEvents(map.ground, { isRoad, isBuilding, avoid, bounds: map.bounds });
  assert.deepEqual(events, placeStreetEvents(map.ground, { isRoad, isBuilding, avoid, bounds: map.bounds }), 'same layout every time');
  for (const spec of STREET_EVENTS) {
    const mine = events.filter(e => e.type === spec.type);
    assert.ok(mine.length >= Math.ceil(spec.count / 2), `${spec.type}: only ${mine.length} of ${spec.count}`);
    for (const e of mine) {
      assert.equal(isBuilding(e.x, e.z), false, `${spec.type} inside a building`);
      assert.equal(isRoad(e.x, e.z), spec.where !== 'pavement', `${spec.type} at ${e.x},${e.z} is on the wrong side of the kerb`);
      assert.ok(Math.hypot(e.x - avoid[0].x, e.z - avoid[0].z) >= 12, 'clear of the start');
      assert.ok(eventSegment(e), `${spec.type} has a segment record`);
    }
  }
  for (const a of events) for (const b of events) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 18);
  assert.ok(events.length > 90 && events.length < 140, `${events.length} events`);
});

test('street events: parked vehicles face with the traffic on their side of the road', () => {
  const { isRoad, isBuilding } = districtMasks();
  const index = new RoadIndex(map.ground);
  const events = placeStreetEvents(map.ground, { isRoad, isBuilding, bounds: map.bounds });
  let checked = 0;
  for (const e of events.filter(v => ['alphard', 'taxi', 'truck'].includes(v.type))) {
    const near = index.nearest(e.x, e.z, 20);
    // Beside a junction the closest centre line can be the other street's: skip those.
    if (Math.abs(near.dist - (near.road.w / 2 - 1.4)) > 0.3) continue;
    checked++;
    const fx = Math.sin(e.rot), fz = Math.cos(e.rot);
    // near.side > 0 means right of the road's own direction: traffic there runs with it.
    const along = (near.dx * fx + near.dz * fz) * (near.road.oneway ? 1 : Math.sign(near.side));
    assert.ok(along > 0.9, `${e.type} at ${e.x},${e.z} faces against the traffic`);
    assert.ok(e.solid.hx >= 0.9 && e.solid.hz >= 0.9);
  }
  assert.ok(checked >= 12, `only ${checked} checked`);
});

test('street events: traffic pulls out round a double-parked van and not for one across the road', () => {
  const road = prepare({ ...data, roads: [{ name: 'T', kind: 'secondary', w: 11, pts: [0, 0, 200, 0] }], buildings: [] }).ground[0];
  const [fwd, back] = drivingLanes([road]);
  // Right of travel heading +x is +z. A van against the right-hand kerb at x = 80.
  const van = { x: 80, z: 4, r: 1.1 };
  const blocks = laneBlocks(fwd, [van]);
  assert.equal(blocks.length, 1);
  assert.ok(Math.abs(blocks[0].s - 80) < 0.1);
  assert.ok(Math.abs(blocks[0].edge - (4 - 1.1 - 0.5)) < 0.01);
  assert.equal(laneBlocks(back, [van]).length, 0, 'the oncoming lane ignores it');
  assert.equal(laneBlocks(fwd, [{ x: 80, z: 30, r: 1.1 }]).length, 0, 'nothing for an obstacle off the road');
});

// ---- the story on real streets -------------------------------------------------

test('story: every quest, shop and fare gets a usable spot with real road names', () => {
  const { isRoad, isBuilding } = districtMasks();
  const start = { x: -211, z: 12.5 };
  const layout = realStoryLayout(map.ground, TAIPEI_EAST_CAST, { isRoad, isBuilding, bounds: map.bounds, start });
  assert.deepEqual(Object.keys(layout.quests).sort(), ['county_special', 'crew_convoy', 'guoshi_wolf', 'leopard_race', 'ming_tea', 'strong_race', 'xiaomei_betelnut']);
  const index = new RoadIndex(map.ground);
  for (const [id, q] of Object.entries(layout.quests)) {
    for (const p of [q.pos, q.target]) {
      assert.ok(isRoad(p.x, p.z) && !isBuilding(p.x, p.z), `${id} is not on the road`);
      assert.ok(p.x > map.bounds.minX + 25 && p.x < map.bounds.maxX - 25 && p.z > map.bounds.minZ + 25 && p.z < map.bounds.maxZ - 25, `${id} is at the map edge`);
    }
    const d = Math.hypot(q.pos.x - q.target.x, q.pos.z - q.target.z);
    assert.ok(d > 150 && d < 700, `${id} is a ${Math.round(d)} m ride`);
    // A giver waits at the kerb, not in the middle of the road.
    const near = index.nearest(q.pos.x, q.pos.z, 20);
    assert.ok(near.dist > 1.5, `${id}'s giver stands in the traffic`);
  }
  // The first run is the short one, straight along the road the shop is on.
  const first = layout.quests.ming_tea;
  assert.ok(Math.hypot(first.pos.x - start.x, first.pos.z - start.z) < 30, 'Ming is at the shop');
  assert.ok(Math.abs(first.target.z - start.z) < 30 && first.target.x > start.x, 'first run stays on the main road');
  assert.equal(layout.shops.length, 5);
  for (const s of layout.shops) assert.ok(!isRoad(s.x, s.z) && !isBuilding(s.x, s.z), 'a shop front is on the pavement');
  assert.equal(layout.taxi.pickups.length, 3);
  assert.equal(layout.taxi.destinations.length, 4);
  // Xiaomei's own story: each stop is where the two roads the script names really meet.
  const idx = name => new RoadIndex(map.ground.filter(r => r.name === name));
  for (const [key, cross] of [['market', 'crossC'], ['finance', 'crossN'], ['oldStreet', 'crossN']]) {
    const p = layout.arc[key], R = layout.places.roads;
    assert.ok(p && isRoad(p.x, p.z), `${key} stop is missing`);
    assert.ok(idx(R[key]).nearest(p.x, p.z, 8) && idx(R[cross]).nearest(p.x, p.z, key === 'oldStreet' ? 80 : 25), `${R[key]} and ${R[cross]} do not meet at the ${key} stop`);
  }
  const names = new Set(map.ground.map(r => r.name));
  for (const name of Object.values(layout.places.roads)) assert.ok(names.has(name), `${name} is not a road of this district`);
  // Nothing shares a spot.
  const spots = storySpots(layout);
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
    const d = Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z);
    // (Xiaomei's run ends at the shop, and a taxi stop is the same crossing as the first run's end.)
    assert.ok(d > 8 || d < 0.01, `two story spots ${d.toFixed(1)} m apart`);
  }
});

test('story: the script speaks real road names through the same quest lines', () => {
  const { isRoad, isBuilding } = districtMasks();
  const layout = realStoryLayout(map.ground, TAIPEI_EAST_CAST, { isRoad, isBuilding, bounds: map.bounds, start: { x: -211, z: 12.5 } });
  const places = { ...storyPlaces('TAIPEI'), ...layout.places, roads: { ...storyPlaces('TAIPEI').roads, ...layout.places.roads } };
  const first = QUEST_SCRIPT.ming_tea(places);
  assert.equal(first.target, '忠孝東路四段 / 延吉街路口');
  for (const id of Object.keys(layout.quests)) {
    const t = id === 'county_special' ? countySpecial({ ...places, id: 'TAIPEI' }) : QUEST_SCRIPT[id](places);
    assert.ok(t.npcName && t.dialogue && t.target);
    assert.ok(!/undefined/.test(JSON.stringify(t)), `${id} has a missing place name`);
    assert.ok(!/忠孝大道|南京西路|和平西路|北門圓環/.test(JSON.stringify(t)), `${id} still names the old city's roads`);
  }
});

test('story: the racer keeps to the right of the street route and finishes on time', () => {
  const path = [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 100, z: 100 }];
  const a = pacerOnRoute(path, 0.25); // half-way up the first leg, heading +z: right is -x
  assert.ok(Math.abs(a.z - 50) < 0.01 && Math.abs(a.x + 1.6) < 0.01 && Math.abs(a.angle) < 0.01);
  const b = pacerOnRoute(path, 0.75); // second leg, heading +x: right is +z
  assert.ok(Math.abs(b.x - 50) < 0.01 && Math.abs(b.z - 101.6) < 0.01);
  const end = pacerOnRoute(path, 3);
  assert.ok(Math.abs(end.x - 100) < 0.01, 'stops at the finish');
});

test('movers: every moving actor gets a spawn record at the start', () => {
  const segs = movingActorSegments({ x: 12, z: -7 });
  // One record each, except the commuter pack, which is a single record with a head count.
  assert.equal(segs.length, Object.values(MOVING_ACTORS).reduce((a, b) => a + b, 0) - MOVING_ACTORS.commuter + 1);
  assert.equal(segs.filter(s => s.commuters).length, 1);
  assert.equal(segs.find(s => s.commuters).commuters, MOVING_ACTORS.commuter);
  assert.equal(segs.filter(s => s.hasGrandma).length, MOVING_ACTORS.grandma);
  assert.ok(segs.filter(s => s.hasGarbageTruck).every(s => s.garbageX === 12 && s.garbageZ === -7));
  assert.equal(new Set(segs).size, segs.length, 'records are separate objects');
});

test('movers: a rail follows the real lanes round corners and stays on the carriageway', () => {
  const lanes = linkLanes(drivingLanes(map.ground).filter(l => l.road.len >= 40));
  const grid = new Grid(map.bounds, 1);
  const roadMask = rasterRoads(map.ground, grid);
  const inMap = p => p.x > map.bounds.minX + 4 && p.x < map.bounds.maxX - 4 && p.z > map.bounds.minZ + 4 && p.z < map.bounds.maxZ - 4;
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const kind of ['primary', 'tertiary', 'residential']) {
    const lane = lanes.find(l => l.road.kind === kind && l.len > 80);
    assert.ok(lane, kind + ' lane to start on');
    const rail = { lane, s: 10, minWidth: 5 }, roads = new Set();
    let off = 0, steps = 0, jumps = 0, last = lanePoint(lane, 10);
    for (let i = 0; i < 4000; i++) {
      const p = advanceRail(rail, 0.5, random);
      assert.ok(rail.s >= 0 && rail.s <= rail.lane.len, 'stays within its lane');
      assert.ok(rail.lane.road.w >= 5 || rail.lane === lane, 'keeps to streets wide enough');
      if (Math.hypot(p.x - last.x, p.z - last.z) > 14) jumps++;
      last = p; roads.add(rail.lane);
      if (!inMap(p)) continue;
      steps++; if (!grid.at(roadMask, p.x, p.z)) off++;
    }
    assert.ok(off <= steps * 0.01, `${kind}: ${off} of ${steps} steps off the road`);
    if (kind !== 'primary') assert.ok(roads.size >= 2, kind + ': carries on into another lane'); // the avenue's one-way carriageways just loop
    assert.ok(jumps <= 40, `${kind}: ${jumps} jumps`);
  }
});

test('street events: plates, firecrackers and the parade are turned to their street', () => {
  for (const type of ['steelPlate', 'firecrackers', 'templeParade']) {
    assert.ok(STREET_EVENTS.some(s => s.type === type), type + ' is placed on real streets');
    const seg = eventSegment({ type, x: 3, z: 4, rot: 1.2, variant: 0, roadWidth: 11 });
    assert.equal(seg.face, 1.2, type + ' faces along its street');
  }
  const parade = eventSegment({ type: 'templeParade', x: 3, z: 4, rot: 0.4, variant: 0 });
  assert.ok(parade.hasTempleParade && parade.templeX === 3 && parade.templeZ === 4 && parade.templeSway < 2, 'sways within its lane');
});

test('hook turn boxes: past the stop line, on the kerb side, only on wide streets', () => {
  const road = { kind: 'secondary', w: 12 };
  // Approach heading +z along x = 0: right of travel is -x.
  const stop = { x: 0, z: 0, dx: 0, dz: 1, half: 6, road };
  const [box] = hookTurnBoxSpots([stop], { isRoad: () => true });
  assert.ok(box.z > 5 && box.z < 8, 'ahead of the stop line and its crossing');
  assert.ok(Math.abs(box.x + 4.2) < 0.01, 'by the right-hand kerb');
  assert.ok(Math.abs(box.heading) < 1e-9, 'the rider leaves the way this approach travels');
  assert.equal(hookTurnBoxSpots([{ ...stop, half: 3 }], { isRoad: () => true }).length, 0, 'narrow street: no box');
  assert.equal(hookTurnBoxSpots([{ ...stop, road: { kind: 'service', w: 12 } }], { isRoad: () => true }).length, 0, 'service road: no box');
  assert.equal(hookTurnBoxSpots([stop], { isRoad: (x, z) => z < 6 }).length, 0, 'box would leave the carriageway: none');
  assert.equal(hookTurnBoxSpots([{ ...stop, road: { ...road, name: '仁愛敦南圓環' } }], { isRoad: () => true }).length, 0, 'roundabout: no box');
  assert.equal(hookTurnBoxSpots([stop], { isRoad: () => true, bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 10 } }).length, 0, 'in the map margin: no box');
  assert.equal(hookTurnBoxSpots([stop, { ...stop, x: 1 }], { isRoad: () => true }).length, 1, 'no two boxes on top of each other');
});

test('ring challenge: a lap of wide streets round the district, back to its start', () => {
  const { isRoad } = districtMasks();
  const start = { x: -211, z: 12 };
  const loop = ringLoop(map.ground, map.bounds, { start, clear: 170, isRoad }); // beyond the 150 m at which the HUD hint appears
  assert.ok(loop.length >= 5 && loop.length <= 6, `${loop.length} checkpoints`);
  assert.deepEqual([loop.at(-1).x, loop.at(-1).z], [loop[0].x, loop[0].z], 'finishes where it starts');
  const fromRider = Math.hypot(loop[0].x - start.x, loop[0].z - start.z);
  assert.ok(fromRider >= 170 && fromRider < 260, `starts near the rider but not on top of them (${Math.round(fromRider)} m)`);
  const cx = (map.bounds.minX + map.bounds.maxX) / 2, cz = (map.bounds.minZ + map.bounds.maxZ) / 2;
  let swept = 0;
  for (let i = 0; i < loop.length - 1; i++) {
    const a = loop[i], b = loop[i + 1];
    assert.ok(isRoad(a.x, a.z), `${a.name} is on the road`);
    assert.ok(a.x > map.bounds.minX + 25 && a.x < map.bounds.maxX - 25 && a.z > map.bounds.minZ + 25 && a.z < map.bounds.maxZ - 25, `${a.name} is reachable`);
    assert.ok(a.name && Math.hypot(a.x - b.x, a.z - b.z) >= 90, `${a.name} to ${b.name} is a real leg`);
    let d = Math.atan2(b.z - cz, b.x - cx) - Math.atan2(a.z - cz, a.x - cx);
    while (d <= -Math.PI) d += Math.PI * 2; while (d > Math.PI) d -= Math.PI * 2;
    swept += d;
  }
  assert.ok(Math.abs(Math.abs(swept) - Math.PI * 2) < 0.01, 'goes once round the district');
  assert.deepEqual(ringLoop([], map.bounds, { start }), [], 'no wide streets: no lap');
});

test('deliveries: the order chain opens with short hops and keeps every drop-off', () => {
  const start = { x: -211, z: 12 };
  const spots = pickDestinations(map.ground, 28, { avoid: [start], bounds: map.bounds });
  const chain = chainDeliveries(spots, start);
  assert.equal(chain.length, spots.length);
  assert.equal(new Set(chain).size, spots.length, 'every drop-off once');
  const legs = chain.map((s, i) => { const from = i ? chain[i - 1] : start; return Math.hypot(s.x - from.x, s.z - from.z); });
  assert.ok(Math.max(...legs.slice(0, 10)) < 330, `first ten legs are short (longest ${Math.round(Math.max(...legs.slice(0, 10)))} m)`);
  assert.ok(Math.min(...legs.slice(0, 10)) >= 90, 'but not next door');
  const early = legs.slice(0, 10).reduce((a, b) => a + b, 0) / 10, late = legs.slice(10, 22).reduce((a, b) => a + b, 0) / 12;
  assert.ok(late > early * 1.5, `later legs are longer (${Math.round(early)} m then ${Math.round(late)} m)`);
  assert.deepEqual(chainDeliveries(spots, start), chain, 'same chain every time');
});

test('pedestrian signals: one crossing per approach of a wide street, walk only while its traffic is held', () => {
  const road = { kind: 'secondary', w: 12 };
  const stop = { x: 0, z: 0, dx: 0, dz: 1, half: 6, road, state: 'RED', left: 30 };
  const [c] = pedestrianCrossings([stop, { ...stop, x: 0.5 }, { ...stop, half: 3 }, { ...stop, z: 80, road: { kind: 'service', w: 12 } }]);
  assert.equal(pedestrianCrossings([stop, { ...stop, x: 0.5 }, { ...stop, half: 3 }]).length, 1, 'narrow streets get none, doubles are merged');
  assert.equal(c.stops.length, 2);
  assert.ok(Math.abs(c.z - 3.4) < 1e-9 && Math.abs(c.width - 14.2) < 1e-9, 'on the zebra, kerb to kerb and a step beyond');
  assert.ok(Math.abs(c.az - c.bz) < 1e-9 && Math.abs(Math.abs(c.ax - c.bx) - c.width) < 1e-9, 'straight across the street');
  assert.equal(walkPhase(c).canStart, true);
  assert.equal(pedestrianCrossings([stop], { isRoad: (x, z) => x > 6.5 }).length, 0, 'an end standing on another carriageway: no crossing');
  c.stops[1].left = 6; // not enough red left to get over at walking pace
  assert.deepEqual([walkPhase(c).walk, walkPhase(c).canStart], [true, false]);
  c.stops[0].state = 'GREEN';
  assert.deepEqual([walkPhase(c).walk, walkPhase(c).canStart], [false, false]);
});

test('story: chapter 5 sends the rider to the district lap, in the district\'s words', async () => {
  const { StoryDirector, STORY_CHAPTERS } = await import('../src/game/StoryDirector.js');
  const { STORY_CALLS } = await import('../src/game/StoryScript.js');
  const chapter = STORY_CHAPTERS.find(c => c.id === 'ch5_ring');
  const story = new StoryDirector({ sandbox: { quests: [], prologueActive: false }, gameMode: { ordersCompleted: 0, state: 'IDLE' }, tutorial: null, sound: null });
  assert.equal(story.placed(chapter), chapter, 'original city: the chapter as written');
  story.goals = { ch5_ring: { x: -340, z: 5, radius: 40 } };
  assert.deepEqual(story.placed(chapter).goal, { x: -340, z: 5, radius: 40 });
  assert.deepEqual(chapter.goal, { x: 0, z: -540, radius: 40 }, 'the shared chapter list is not changed');
  const other = STORY_CHAPTERS.find(c => !c.goal);
  assert.equal(story.placed(other), other);
  const taipei = storyPlaces('TAIPEI');
  const real = JSON.stringify(STORY_CALLS.ch5_ring({ ...taipei, real: true, district: '台北東區', ring: '忠孝東路四段' }));
  assert.match(real, /台北東區有一圈計時賽/);
  assert.match(real, /起點在忠孝東路四段/);
  assert.doesNotMatch(real, /外環有一圈/);
  assert.match(JSON.stringify(STORY_CALLS.ch5_ring(taipei)), /外環有一圈計時賽/);
});

test('red light cue: only the stop line of the approach the rider is in', () => {
  // Approach heading +z along x = 0, two-way, 12 m wide: the rider's half is x < 0 (right of travel is -x).
  const stop = { x: 0, z: 100, dx: 0, dz: 1, half: 6, oneway: false, state: 'RED', left: 20 };
  const at = (x, z) => ({ x, z });
  const hit = redStopAhead([stop], at(-3, 60), 0);
  assert.ok(hit && Math.abs(hit.dist - 40) < 1e-9 && hit.seconds === 20);
  assert.equal(redStopAhead([stop], at(-3, 60), 0, 30), null, 'beyond the range');
  assert.equal(redStopAhead([stop], at(-3, 104), 0), null, 'already past the line');
  assert.equal(redStopAhead([stop], at(-3, 60), Math.PI), null, 'riding away from it');
  assert.equal(redStopAhead([stop], at(-3, 60), Math.PI / 2), null, 'riding across it');
  assert.equal(redStopAhead([stop], at(3, 60), 0), null, 'the oncoming half belongs to the other approach');
  assert.equal(redStopAhead([stop], at(-30, 60), 0), null, 'a parallel street');
  assert.ok(redStopAhead([{ ...stop, oneway: true }], at(3, 60), 0), 'a one-way street is all one approach');
  assert.equal(redStopAhead([{ ...stop, state: 'GREEN' }], at(-3, 60), 0), null);
  assert.equal(redStopAhead([{ ...stop, left: 3 }], at(-3, 60), 0), null, 'about to turn green: no cue');
  const near = redStopAhead([stop, { ...stop, z: 80, left: 9 }], at(-3, 60), 0);
  assert.equal(near.seconds, 9, 'the nearer of two');
});

test('two-stage left turn: cutting left across a box junction is caught, the lawful ways are not', async () => {
  const { stepHookTurnWatch, hookTurnBoxesNear } = await import('../src/city/real/RealMapData.js');
  // Riding +z (heading 0) over a stop line at z = 0; left of travel is +x.
  const stops = [{ x: 0, z: 0, dx: 0, dz: 1, half: 6, oneway: false }];
  const box = (heading = Math.PI / 2) => ({ x: -4, z: 20, heading, radius: 2.2, completed: false });
  const ride = (points, boxes, kmh = 35) => {
    const watch = {}; let last = null, caught = 0;
    for (const [x, z, heading, done] of points) {
      if (done) boxes[0].completed = true;
      if (stepHookTurnWatch(watch, { stops, boxes, last, pos: { x: -3 + x, z }, heading, kmh, dt: 0.1 })) caught++;
      last = { x: -3 + x, z };
    }
    return caught;
  };
  const approach = [[0, -4, 0], [0, -1, 0], [0, 2, 0], [0, 6, 0]];
  const cut = [...approach, [1, 10, 0.5], [4, 13, 1.1], [8, 14, 1.5], [12, 14, 1.57]];
  assert.equal(ride(cut, [box()]), 1, 'a left turn in one go is caught once');
  assert.equal(ride(cut, []), 0, 'no waiting box at the junction, no rule');
  assert.equal(ride(cut, [box(0)]), 0, 'only a box for the street ridden on: the side street is narrow, the left turn is free');
  assert.equal(ride(cut, [box()], 12), 0, 'creeping round is let off');
  const straight = [...approach, [0.8, 10, 0.3], [1.2, 16, 0], [1.2, 24, 0], [1.2, 40, 0]];
  assert.equal(ride(straight, [box()]), 0, 'a lane change on the way straight through is not a turn');
  const right = [...approach, [-2, 9, -0.8], [-6, 11, -1.5], [-12, 11, -1.57]];
  assert.equal(ride(right, [box()]), 0, 'right turns are free');
  const twoStage = [...approach, [0, 12, 0], [-1, 19, 0.6], [-1, 20, 1.3, true], [3, 20, 1.57], [10, 20, 1.57]];
  assert.equal(ride(twoStage, [box()]), 0, 'waiting in the box first makes the left turn lawful');
  assert.equal(hookTurnBoxesNear([box()], 0, 10).length, 1);
  assert.equal(hookTurnBoxesNear([box()], 0, 80).length, 0);
  assert.equal(hookTurnBoxesNear([box()], 0, 10, 34, Math.PI / 2 + 0.2).length, 1);
  assert.equal(hookTurnBoxesNear([box()], 0, 10, 34, 0).length, 0);
});

test('breath-test station: one, in the kerb lane of the avenue, clear of the police checkpoint', () => {
  const { isRoad, isBuilding } = districtMasks();
  const events = placeStreetEvents(map.ground, { isRoad, isBuilding, avoid: [{ x: -211, z: 12 }], bounds: map.bounds });
  const stations = events.filter(e => e.type === 'sobriety');
  assert.equal(stations.length, 1);
  const s = stations[0], rec = eventSegment(s);
  assert.ok(s.solid && isRoad(s.x, s.z), 'solid and on the carriageway');
  assert.deepEqual([rec.hasSobrietyStation, rec.sobrietyX, rec.sobrietyZ], [true, s.x, s.z]);
  const cp = events.find(e => e.type === 'checkpoint');
  assert.ok(Math.hypot(cp.x - s.x, cp.z - s.z) > 60, 'not next to the police checkpoint');
  assert.ok(Math.hypot(s.x + 211, s.z - 12) > 60, 'not at the shift start');
});

test('taxi fare clock: the original city keeps 55 s, a long real-street fare gets time for the distance', async () => {
  const { taxiClock, TAXI_BASE_SECONDS } = await import('../src/game/OrderTypes.js');
  for (const m of [0, 31, 133, 269]) assert.equal(taxiClock(m), TAXI_BASE_SECONDS, `${m} m`);
  assert.equal(taxiClock(), 55);
  assert.ok(taxiClock(545) > 80 && taxiClock(545) < 100);
  assert.ok(taxiClock(964) >= 964 / 9 + 20, 'the longest Taipei East fare is ridable below 35 km/h average');
  assert.ok(taxiClock(964) > taxiClock(676));
});

test('story: the county quest runs between two real junctions the script can name', () => {
  const { isRoad, isBuilding } = districtMasks();
  const layout = realStoryLayout(map.ground, TAIPEI_EAST_CAST, { isRoad, isBuilding, bounds: map.bounds, start: { x: -211, z: 12.5 } });
  const q = layout.quests.county_special, R = TAIPEI_EAST_CAST.roads;
  // The lines say "where the market street meets the cross street": both roads pass the target.
  for (const name of [R.market, R.crossS]) {
    const index = new RoadIndex(map.ground.filter(r => r.name === name));
    assert.ok(index.nearest(q.target.x, q.target.z, 8), `${name} does not pass the quest's target`);
  }
  // Xiaomei's arc pairs the market street with the other cross street: they meet too.
  const crossC = new RoadIndex(map.ground.filter(r => r.name === R.crossC));
  assert.ok(crossC.nearest(layout.arc.market.x, layout.arc.market.z, 8));
  const d = Math.hypot(q.pos.x - q.target.x, q.pos.z - q.target.z);
  assert.ok(d > 150 && d < 450, `a ride of ${Math.round(d)} m`);
  assert.ok(isRoad(q.pos.x, q.pos.z) && isRoad(q.target.x, q.target.z));
});

test("Xiaomei's story runs: the clock fits the run's own street distance", async () => {
  const { arcClockScale } = await import('../src/game/TaiwanSandboxSystem.js');
  assert.equal(arcClockScale(0), 1);
  assert.equal(arcClockScale(200), 1, 'a short run keeps the scripted 75 s');
  const s = Math.round(75 * arcClockScale(324));
  assert.ok(s >= 85 && s <= 100, `324 m gets ${s} s`);
  assert.ok(75 * arcClockScale(900) >= 900 / 8.3 + 60, 'a long run leaves room for two red lights at 30 km/h');
});

test('hidden shrines: a dozen on the pavements of small streets, spread out, saved apart from the original city', async () => {
  const { ShrineHunt, SHRINES } = await import('../src/game/HiddenShrines.js');
  const { isRoad, isBuilding } = districtMasks();
  const shrines = shrineSpots(map.ground, { isRoad, isBuilding, bounds: map.bounds, avoid: [{ x: -211, z: 12 }] });
  assert.equal(shrines.length, 12);
  assert.deepEqual(shrines, shrineSpots(map.ground, { isRoad, isBuilding, bounds: map.bounds, avoid: [{ x: -211, z: 12 }] }), 'same spots every time');
  for (const s of shrines) {
    assert.ok(!isRoad(s.x, s.z) && !isBuilding(s.x, s.z), `${s.id} stands on the pavement`);
    assert.ok(isRoad(s.x + s.dx * 2.5, s.z + s.dz * 2.5), `${s.id} faces its street`);
    assert.ok(Math.abs(Math.hypot(s.dx, s.dz) - 1) < 1e-6);
  }
  for (let i = 0; i < shrines.length; i++) for (let j = i + 1; j < shrines.length; j++) assert.ok(Math.hypot(shrines[i].x - shrines[j].x, shrines[i].z - shrines[j].z) >= 110);
  // Both halves of the map have some.
  assert.ok(shrines.some(s => s.x < 0) && shrines.some(s => s.x > 0) && shrines.some(s => s.z < 0) && shrines.some(s => s.z > 0));
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const hunt = new ShrineHunt(storage, { shrines, key: 'formosa.shrines.v1.taipei-east' });
  assert.equal(hunt.total, 12);
  assert.equal(hunt.visit({ x: shrines[0].x + 2, z: shrines[0].z }).id, shrines[0].id);
  assert.equal(hunt.visit({ x: shrines[0].x + 2, z: shrines[0].z }), null, 'once only');
  assert.equal(new ShrineHunt(storage, { shrines, key: 'formosa.shrines.v1.taipei-east' }).count, 1, 'saved');
  const classic = new ShrineHunt(storage);
  assert.deepEqual([classic.total, classic.count], [SHRINES.length, 0], "the original city's hunt is untouched");
});

test('tyre pump: on the pavement edge of a wide street near the shop, reachable from the kerb', () => {
  const { isRoad, isBuilding } = districtMasks();
  const start = { x: -211, z: 12 };
  const pump = pitstopSpot(map.ground, { isRoad, isBuilding, bounds: map.bounds, avoid: [start] }, start);
  assert.ok(pump);
  const d = Math.hypot(pump.x - start.x, pump.z - start.z);
  assert.ok(d >= 30 && d < 160, `${Math.round(d)} m from the shop`);
  assert.ok(!isRoad(pump.x, pump.z) && !isBuilding(pump.x, pump.z));
  assert.ok([3, 5, 7, 9].some(k => isBuilding(pump.x - Math.sin(pump.rot) * k, pump.z - Math.cos(pump.rot) * k)), 'a shop front behind it, not a median');
  // The trigger is 2.6 m: some carriageway lies within 2.2 m of it.
  let reach = false;
  for (let a = 0; a < 6.28; a += 0.2) if (isRoad(pump.x + Math.sin(a) * 2.2, pump.z + Math.cos(a) * 2.2)) reach = true;
  assert.ok(reach);
});

test('neighbourhoods: the map is cut into blocks named after their own lanes, each found once', async () => {
  const { DistrictDiscovery } = await import('../src/game/OuterChallenges.js');
  const zones = districtZones(map.ground, map.bounds);
  assert.equal(zones.length, 6);
  assert.equal(new Set(zones.map(z => z.name)).size, 6, 'no two share a name');
  const names = new Set(map.ground.map(r => r.name));
  for (const z of zones) {
    assert.match(z.name, /一帶$/);
    assert.ok(names.has(z.name.replace(/一帶$/, '')), `${z.name} is named after a real road`);
    assert.ok(z.sub);
  }
  // Every point of the map is in exactly one.
  for (let x = map.bounds.minX + 5; x < map.bounds.maxX; x += 97) for (let z = map.bounds.minZ + 5; z < map.bounds.maxZ; z += 83) assert.ok(zoneAt(zones, x, z));
  assert.equal(zoneAt(zones, map.bounds.maxX + 50, 0), null);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const home = zoneAt(zones, -211, 12);
  const make = () => new DistrictDiscovery(storage, { districts: zones, at: (x, z) => zoneAt(zones, x, z), key: 'formosa.districts.v1.taipei-east', home: home.key, allTitle: '巷弄全制霸', allText: '街區全部走過' });
  const d = make(); const said = []; d.onMessage = t => said.push(t); d.region = '台北東區';
  assert.equal(d.update({ x: -211, z: 12 }), null, 'the neighbourhood the shift starts in is known');
  const other = zones.find(z => z !== home);
  assert.equal(d.update({ x: (other.minX + other.maxX) / 2, z: (other.minZ + other.maxZ) / 2 }), other);
  assert.match(said[0], /發現新街區：.*（2\/6）/);
  for (const z of zones) d.update({ x: (z.minX + z.maxX) / 2, z: (z.minZ + z.maxZ) / 2 });
  assert.match(said.at(-1), /街區全部走過！台北東區街區通/);
  assert.equal(make().found.size, 6, 'saved under the district key');
  const classic = new DistrictDiscovery(storage);
  assert.deepEqual([classic.total, classic.found.size], [7, 0], "the original city's seven are untouched");
});

test('viewing deck: the tallest building inside the map, with the lift ring on the kerb of its street', async () => {
  const { ObservationDeck, deckCaption } = await import('../src/game/ObservationDeck.js');
  const { isRoad } = districtMasks();
  const index = new RoadIndex(map.ground);
  const site = deckSite(map.buildings, map.bounds, (x, z, max) => index.nearest(x, z, max));
  assert.ok(site && site.deckY >= 40);
  const B = map.bounds;
  assert.ok(site.x > B.minX + 150 && site.x < B.maxX - 150 && site.z > B.minZ + 150 && site.z < B.maxZ - 150);
  // Reachable from the carriageway: road within the ring.
  let reach = false;
  for (let a = 0; a < 6.28; a += 0.3) if (isRoad(site.lift.x + Math.sin(a) * 1.5, site.lift.z + Math.cos(a) * 1.5)) reach = true;
  assert.ok(reach, 'carriageway inside the lift ring');
  assert.ok(Math.hypot(site.lift.x - site.x, site.lift.z - site.z) < 90);
  const deck = new ObservationDeck();
  deck.start('TAIPEI', { ...site, name: '安和路一段高樓' });
  deck.update(5);
  const pose = deck.pose();
  assert.ok(Math.abs(pose.position[1] - (site.deckY + 3)) < 0.5, 'the camera is at the roof');
  assert.ok(Math.abs(Math.hypot(pose.position[0] - site.x, pose.position[2] - site.z) - site.orbit) < 1, 'circling this building');
  assert.match(deckCaption('TAIPEI', { ...site, name: '安和路一段高樓' }), /安和路一段高樓觀景台 · 離地 \d+ 公尺/);
  const classic = new ObservationDeck(); classic.start('TAIPEI'); classic.update(5);
  assert.ok(Math.abs(classic.pose().position[0] - 167.5) < 25, "the county tower's deck is where it was");
});

test('viewing deck: the lift ring keeps clear of what it is told to avoid', () => {
  const index = new RoadIndex(map.ground), near = (x, z, max) => index.nearest(x, z, max);
  const free = deckSite(map.buildings, map.bounds, near);
  const moved = deckSite(map.buildings, map.bounds, near, { avoid: [{ x: free.lift.x + 2, z: free.lift.z }] });
  assert.ok(moved && Math.hypot(moved.lift.x - free.lift.x - 2, moved.lift.z - free.lift.z) >= 12);
  assert.deepEqual([moved.x, moved.z, moved.deckY], [free.x, free.z, free.deckY], 'same building');
});

test('station: an entrance on a shop-front pavement of the avenue with its boarding ring on the kerb', () => {
  const { isRoad, isBuilding } = districtMasks();
  const start = { x: -211, z: 12 };
  const st = stationSpot(map.ground, { isRoad, isBuilding, bounds: map.bounds, avoid: [start] }, start);
  assert.ok(st);
  assert.ok(!isRoad(st.x, st.z) && !isBuilding(st.x, st.z), 'the entrance stands on the pavement');
  assert.ok([4, 6, 8, 10].some(k => isBuilding(st.x - Math.sin(st.rot) * k, st.z - Math.cos(st.rot) * k)), 'a building behind it, not a median');
  const d = Math.hypot(st.x - start.x, st.z - start.z);
  assert.ok(d >= 60 && d < 320, `${Math.round(d)} m from the shop`);
  assert.equal(new RoadIndex(map.ground).nearest(st.board.x, st.board.z, 20).road.kind, 'primary');
  let reach = false;
  for (let a = 0; a < 6.28; a += 0.3) if (isRoad(st.board.x + Math.sin(a) * 1.5, st.board.z + Math.cos(a) * 1.5)) reach = true;
  assert.ok(reach, 'carriageway inside the boarding ring');
});

test('train between maps: the ticket is left for the next page and read once, by the right map only', async () => {
  const { leaveByTrain, takeArrival, realMapList, mapUrl } = await import('../src/city/real/RealMapMode.js');
  assert.deepEqual(realMapList().map(m => m.id), ['taipei-east']);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  globalThis.location = { href: 'https://example.test/game/?map=taipei-east&x=1', search: '?map=taipei-east&x=1' };
  try {
    let went = null;
    leaveByTrain(null, { county: 'TAINAN', from: '台北東區' }, { storage, go: u => { went = u; } });
    assert.equal(went, '/game/?x=1', 'back to the original city, other parameters kept');
    assert.equal(takeArrival('taipei-east', storage), null, 'not for a district');
    assert.equal(store.size, 0, 'a note for another map is dropped, not kept for later');
    leaveByTrain(null, { county: 'TAINAN', from: '台北東區' }, { storage, go: () => {} });
    assert.deepEqual(takeArrival(null, storage), { county: 'TAINAN', from: '台北東區', map: null });
    assert.equal(takeArrival(null, storage), null, 'once only');
    leaveByTrain('taipei-east', { from: '台北' }, { storage, go: u => { went = u; } });
    assert.match(went, /map=taipei-east/);
    assert.equal(takeArrival('taipei-east', storage).from, '台北');
    assert.match(mapUrl('taipei-east'), /^\/game\/\?/);
  } finally { delete globalThis.location; }
});

test('street lamps line the wide streets and the lanes without crowding', async () => {
  const { streetLampSpots, LAMP_ARM } = await import('../src/city/real/RealMapData.js');
  const grid = new Grid(map.bounds, 1, map.margin || 0);
  const roadMask = rasterRoads(map.ground, grid, 0.4), ids = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
  const isRoad = (x, z) => !!grid.at(roadMask, x, z), isBuilding = (x, z) => !!grid.at(ids, x, z);
  const lamps = streetLampSpots(map.ground, { isRoad, isBuilding, avoid: [{ x: -211, z: 12 }] });
  assert.deepEqual(lamps, streetLampSpots(map.ground, { isRoad, isBuilding, avoid: [{ x: -211, z: 12 }] }), 'same spots every time');
  const tall = lamps.filter(l => l.tall), short = lamps.filter(l => !l.tall);
  assert.ok(tall.length >= 60 && short.length >= 60, `${tall.length} tall, ${short.length} short`);
  assert.ok(lamps.length <= 720, `${lamps.length} lamps keeps the night pools cheap`);
  for (const l of tall) {
    assert.ok(!isRoad(l.x, l.z) && !isBuilding(l.x, l.z), 'a tall post stands on the pavement');
    assert.ok(isRoad(l.x + l.ax * 2.6, l.z + l.az * 2.6), 'its arm hangs over the road');
    assert.ok(Math.abs(Math.hypot(l.head.x - l.x, l.head.z - l.z) - LAMP_ARM) < 1e-6);
  }
  for (const l of short) assert.ok(!isBuilding(l.x, l.z) && l.head.y < 6);
  for (let i = 0; i < lamps.length; i++) for (let k = i + 1; k < lamps.length; k++) {
    assert.ok(Math.hypot(lamps[i].x - lamps[k].x, lamps[i].z - lamps[k].z) >= 20, 'no two lamps side by side');
  }
  assert.ok(lamps.every(l => Math.hypot(l.x + 211, l.z - 12) >= 2.5));
  // The avenue itself is lit along its length.
  const spine = lamps.filter(l => l.tall && Math.abs(l.z) < 30);
  assert.ok(spine.length >= 12, `${spine.length} lamps along the avenue`);
});

test('utility poles run down the named lanes, clear of buildings and lamps', async () => {
  const { utilityPoleRuns, streetLampSpots } = await import('../src/city/real/RealMapData.js');
  const grid = new Grid(map.bounds, 1, map.margin || 0);
  const roadMask = rasterRoads(map.ground, grid, 0.4), ids = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
  const isRoad = (x, z) => !!grid.at(roadMask, x, z), isBuilding = (x, z) => !!grid.at(ids, x, z);
  const lamps = streetLampSpots(map.ground, { isRoad, isBuilding });
  const runs = utilityPoleRuns(map.ground, { isRoad, isBuilding, avoid: lamps });
  assert.deepEqual(runs, utilityPoleRuns(map.ground, { isRoad, isBuilding, avoid: lamps }), 'same poles every time');
  const poles = runs.flat();
  assert.ok(poles.length >= 80 && poles.length <= 500, `${poles.length} poles`);
  assert.ok(runs.every(r => r.length >= 2), 'every run can carry a wire');
  for (const p of poles) {
    assert.ok(!isBuilding(p.x, p.z), 'not inside a building');
    assert.ok(lamps.every(l => Math.hypot(l.x - p.x, l.z - p.z) >= 3), 'not on top of a lamp');
    assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-6);
  }
  // None on the avenue: its cables are underground.
  const spine = map.ground.filter(r => r.name === DISTRICT.spine);
  for (const p of poles) for (const r of spine) for (let s = 0; s < r.len; s += 10) { const q = pointAt(r, s); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > r.w / 2); }
  const share = poles.filter(p => p.transformer).length / poles.length;
  assert.ok(share > 0.25 && share < 0.42, 'a transformer on about every third pole');
});

test('street errands: kerb spots across the district, a new errand each time, fair clocks', async () => {
  const { errandSpots } = await import('../src/city/real/RealMapData.js');
  const { ERRANDS, pickErrand, errandClock, errandPay, errandQuestFields } = await import('../src/game/StreetErrands.js');
  const grid = new Grid(map.bounds, 1, map.margin || 0);
  const roadMask = rasterRoads(map.ground, grid, 0.4), ids = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
  const isRoad = (x, z) => !!grid.at(roadMask, x, z), isBuilding = (x, z) => !!grid.at(ids, x, z);
  const index = new RoadIndex(map.ground);
  const spots = errandSpots(map.ground, { isRoad, isBuilding, bounds: map.bounds, avoid: [{ x: -211, z: 12 }] })
    .map(s => ({ ...s, name: index.nearest(s.x, s.z, 30, r => !!r.name)?.road.name || '' }));
  assert.ok(spots.length >= 12, `${spots.length} spots`);
  for (const s of spots) { assert.ok(isRoad(s.x, s.z) && !isBuilding(s.x, s.z), 'reachable on the scooter'); assert.ok(s.name, 'on a named street'); }
  for (let i = 0; i < spots.length; i++) for (let k = i + 1; k < spots.length; k++) assert.ok(Math.hypot(spots[i].x - spots[k].x, spots[i].z - spots[k].z) >= 95);
  assert.ok(new Set(spots.map(s => s.name)).size >= 8, 'spread over many streets');

  const from = { x: -211, z: 12 };
  let last = null;
  const kinds = new Set();
  for (let n = 0; n < 40; n++) {
    const e = pickErrand(spots, from, n);
    assert.deepEqual(e, pickErrand(spots, from, n), 'the same errand for the same turn');
    assert.notEqual(e.giver, e.target);
    assert.ok(Math.hypot(e.giver.x - e.target.x, e.giver.z - e.target.z) >= 150, 'a real ride, not next door');
    assert.ok(Math.hypot(e.giver.x - from.x, e.giver.z - from.z) >= 40, 'not on top of the rider');
    if (last) assert.notEqual(e.kind.key, last.kind.key, 'never the same job twice running');
    assert.ok(e.timeLimit >= 45 && e.meters / e.timeLimit <= 5.6, `${e.meters} m in ${e.timeLimit} s is rideable at 20 km/h`);
    assert.ok(e.reward >= 300 && e.reward % 50 === 0);
    const q = errandQuestFields(e);
    assert.ok(q.dialogue.includes(e.target.name) && q.dialogue.includes(String(e.timeLimit)), 'the person says where to and how long');
    kinds.add(e.kind.key); last = e;
  }
  assert.equal(kinds.size, ERRANDS.length, 'every kind of errand turns up');
  assert.equal(errandClock(100), 45);
  assert.equal(errandClock(500), 125);
  assert.ok(errandPay(600) > errandPay(250));
  assert.equal(pickErrand(spots.slice(0, 2), from, 0), null);
  // A street-route length, when given, sets the clock.
  assert.equal(pickErrand(spots, from, 5, () => 800).timeLimit, errandClock(800));
});
