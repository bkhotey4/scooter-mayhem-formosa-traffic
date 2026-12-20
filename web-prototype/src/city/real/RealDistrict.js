// A district of the game city laid out on real streets. Road centre lines,
// road names, building outlines and signal positions come from OpenStreetMap
// (© OpenStreetMap contributors, ODbL) through scripts/osm/build_district.mjs;
// everything you see on top of them is drawn by the game itself.
//
// generateCity() returns the same shape of data as CityGenerator so the rest
// of the game (physics, radar, map, deliveries) runs on it unchanged.
import * as THREE from 'three';
import { realStoryLayout, storySpots, TAIPEI_EAST_CAST } from './RealStory.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  prepare, Grid, rasterRoads, rasterPolygons, mergeRects, findJunctions, RoadIndex,
  drivingLanes, lanePoint, roadSegments, pickDestinations, pointAt, hash2, groupSignals, signalPhase, placeStreetEvents, hookTurnBoxSpots, ringLoop, chainDeliveries, pedestrianCrossings, walkPhase, shrineSpots, pitstopSpot, districtZones, deckSite, stationSpot, streetLampSpots, LAMP_LANE_SCALE, utilityPoleRuns, errandSpots } from './RealMapData.js';
import { createFacadeAtlas, cellUV, bladeUV, ROW, SHOP_COUNT, BLADE_COUNT } from './FacadeAtlas.js';
import { CityGenerator } from '../CityGenerator.js';
import { createTree, createStreetLamp } from '../../models/StreetsceneModels.js';
import { scooterGeometry, SCOOTER_COLORS } from '../CityDressing.js';
import { bakeGeometry, isMergeableMesh } from '../../models/Flatten.js';

const TILE = 128;             // buildings and parked scooters are grouped per map tile for distance culling
const BAY = 3.6;              // width of one shop / window bay
const FLOOR = 3.3;
const DECK_HEIGHT = 7.6;      // elevated expressway
const WALL_COLORS = [0xd8d2c4, 0xc9cfd2, 0xe6d3c3, 0xc3cbb9, 0xd9c8a8, 0xf0eee8, 0xbfae9f, 0xaeb9c4, 0xe2ddc9, 0xcdbfae];
const ROOF_COLORS = [0xb4b6b2, 0xa5a9ac, 0xbdb8ae, 0xa0685e, 0x6f9a80, 0x7f93ad, 0xaeb0a8];
const AWNINGS = [0x2f6b4a, 0x8a2f2a, 0x2c4f7a, 0xd8d0bc, 0x4d4f52, 0xc48a2c, 0x1f5a5e, 0xa34a2a];
const WHITE = new THREE.Color(1, 1, 1);

class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  // Corners as seen from the front: bottom-left, bottom-right, top-right, top-left.
  quad(bl, br, tr, tl, normal, uv, color) {
    const base = this.p.length / 3;
    this.p.push(bl[0], bl[1], bl[2], br[0], br[1], br[2], tr[0], tr[1], tr[2], tl[0], tl[1], tl[2]);
    for (let k = 0; k < 4; k++) { this.n.push(normal[0], normal[1], normal[2]); this.c.push(color.r, color.g, color.b); }
    this.uv.push(uv.u0, uv.v0, uv.u1, uv.v0, uv.u1, uv.v1, uv.u0, uv.v1);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // Flat triangle facing up; uv from position (metres / 4) unless one is given.
  tri(a, b, c, color, uv = null) {
    const base = this.p.length / 3;
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    const order = up ? [a, b, c] : [a, c, b];
    for (const v of order) {
      this.p.push(v[0], v[1], v[2]); this.n.push(0, 1, 0); this.c.push(color.r, color.g, color.b);
      if (uv) this.uv.push((uv.u0 + uv.u1) / 2, (uv.v0 + uv.v1) / 2); else this.uv.push(v[0] / 4, v[2] / 4);
    }
    this.i.push(base, base + 1, base + 2);
  }
  get empty() { return !this.i.length; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// A repeating ground texture drawn on a canvas: `cells` slabs across, each a
// slightly different tone of `base`, with dark joints between them.
function slabTexture(size, cells, base, { jitter = 14, joint = 'rgba(40,40,38,0.55)', accent = null, speckle = 900 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), step = size / cells;
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < cells; i++) for (let k = 0; k < cells; k++) {
    const d = (rand() - 0.5) * jitter, tone = accent && rand() < accent.share ? accent.rgb : base;
    ctx.fillStyle = `rgb(${tone.map(v => Math.round(Math.max(0, Math.min(255, v + d)))).join(',')})`;
    ctx.fillRect(i * step, k * step, step, step);
  }
  for (let n = 0; n < speckle; n++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.strokeStyle = joint; ctx.lineWidth = Math.max(1, size / 256);
  for (let i = 0; i <= cells; i++) { ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// Left and right edge points of a ribbon along a path, with mitred corners.
// height(s) lets the elevated ramps slope; offsets are to the right of travel.
function ribbonEdges(pts, left, right) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dir = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const d0 = i > 0 ? dir(a, pts[i]) : dir(pts[i], b), d1 = i < pts.length - 1 ? dir(pts[i], b) : d0;
    let nx = -(d0[1] + d1[1]), nz = d0[0] + d1[0];
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const k = Math.min(2.2, 1 / Math.max(0.3, nx * -d0[1] + nz * d0[0]));
    out.push([[x + nx * left * k, z + nz * left * k], [x + nx * right * k, z + nz * right * k]]);
  }
  return out;
}

function addRibbon(b, pts, left, right, y, color) {
  const e = ribbonEdges(pts, left, right);
  const yAt = typeof y === 'function' ? y : () => y;
  for (let i = 1; i < e.length; i++) {
    const y0 = yAt(i - 1), y1 = yAt(i);
    const l0 = [e[i - 1][0][0], y0, e[i - 1][0][1]], r0 = [e[i - 1][1][0], y0, e[i - 1][1][1]];
    const l1 = [e[i][0][0], y1, e[i][0][1]], r1 = [e[i][1][0], y1, e[i][1][1]];
    b.tri(l0, r0, r1, color); b.tri(l0, r1, l1, color);
  }
}

function addDisc(b, x, z, radius, y, color, sides = 12) {
  for (let i = 0; i < sides; i++) {
    const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2;
    b.tri([x, y, z], [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius], [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius], color);
  }
}

// The part of a road between distances s0 and s1 as a list of points.
function slice(road, s0, s1) {
  const out = [];
  const a = pointAt(road, s0), b = pointAt(road, s1);
  out.push([a.x, a.z]);
  road.pts.forEach((p, i) => { if (road.cum[i] > s0 + 0.05 && road.cum[i] < s1 - 0.05) out.push(p); });
  out.push([b.x, b.z]);
  return out;
}

// One merged, vertex-coloured geometry from a small model (trees, lamp posts).
function bake(root) {
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse(o => { if (isMergeableMesh(o)) parts.push(bakeGeometry(o, o.matrixWorld, { tint: o.material.color || WHITE })); });
  const g = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  return g;
}

// Which real roads play the story's roles, per district.
const STORY_CAST = { 'taipei-east': TAIPEI_EAST_CAST };

const LAMP_X = [-3.4, -3.0, -2.6];
// Pedestrian head: stop (red), walk (green), and the dark half of the flashing green.
const WALK_COLORS = [new THREE.Color(0xff2a1a), new THREE.Color(0x19e06a), new THREE.Color(0x0a3a1e)];
const LAMP_ON = [new THREE.Color(0xff2a1f), new THREE.Color(0xffc81f), new THREE.Color(0x19e07a)];
const LAMP_OFF = [new THREE.Color(0x3a0d0a), new THREE.Color(0x3a2e08), new THREE.Color(0x08301c)];

function signalModel() {
  const g = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: 0x8a9094 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1f21 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.09, 0.11, 5.6, 8), grey, 0, 2.8, 0);
  const arm = add(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), grey, -1.8, 5.45, 0); arm.rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(1.25, 0.42, 0.3), dark, -3.0, 5.45, 0);
  // Pedestrian light on the post.
  add(new THREE.BoxGeometry(0.3, 0.6, 0.24), dark, 0.2, 2.9, 0);
  return bake(g);
}

// Instances grouped per map tile, each tile its own top-level mesh so the
// distance culler can drop the far ones.
function tiledInstances(items, geo, mat, place) {
  const tiles = new Map();
  for (const item of items) {
    const cx = Math.floor(item[0] / TILE), cz = Math.floor(item[1] / TILE), k = `${cx},${cz}`;
    if (!tiles.has(k)) tiles.set(k, { ox: (cx + 0.5) * TILE, oz: (cz + 0.5) * TILE, items: [] });
    tiles.get(k).items.push(item);
  }
  const o = new THREE.Object3D(), tint = new THREE.Color(), out = [];
  for (const tile of tiles.values()) {
    const inst = new THREE.InstancedMesh(geo, mat, tile.items.length);
    inst.position.set(tile.ox, 0, tile.oz);
    tile.items.forEach((item, i) => {
      o.position.set(item[0] - tile.ox, 0, item[1] - tile.oz); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      const hex = place(o, item);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
      if (hex !== undefined) inst.setColorAt(i, tint.setHex(hex));
    });
    inst.computeBoundingSphere();
    inst.castShadow = true;
    out.push(inst);
  }
  return out;
}

export class RealDistrictCity {
  constructor(scene, factory, data, { renderer = null } = {}) {
    this.scene = scene;
    this.factory = factory;
    this.map = prepare(data);
    this.renderer = renderer;
    this.neon = 0;
    // The small interface main.js expects from CityGenerator.dressing.
    this.dressing = {
      setNeon: (m) => { if (this.facade) this.facade.emissiveIntensity = Math.max(0, Math.min(1.1, (m - 1.2) * 0.62)); },
      setRain() {}, update() {}, checkCurbHits() {}, updateCurb() {}, finalize() {}, updateScooterLod() {}, onDominoHit() {}, onDominoEnd() {}
    };
  }

  generateCity() {
    const map = this.map, B = map.bounds;
    const grid = this.grid = new Grid(B, 1, map.margin || 0);
    this.roadMask = rasterRoads(map.ground, grid, 0.4);
    this.buildingIds = rasterPolygons(map.buildings.map(b => b.pts), grid, true);
    this.index = new RoadIndex(map.ground);
    this.junctions = findJunctions(map.ground);
    this.colliders = [];

    // Solid ground-floor cells: inside a building outline and not on a road
    // (a few outlines overhang the carriageway; the road wins).
    const solid = grid.mask();
    for (let i = 0; i < solid.length; i++) solid[i] = this.buildingIds[i] && !this.roadMask[i] ? 1 : 0;
    const footprints = mergeRects(solid, grid).map(r => ({ ...r, type: 'wall' }));
    this.colliders.push(...footprints);

    this.buildGround();
    this.buildRoads();
    this.buildElevated();
    this.buildBuildings();
    this.buildStreetFurniture();
    const start = this.pickStart();
    const destinations = this.buildDeliveries(start);
    this.keepClear = [start, ...destinations.map(d => d.pos)];
    // The story's people and places take their spots first, then the street events.
    this.story = realStoryLayout(this.map.ground, STORY_CAST[this.map.id] || TAIPEI_EAST_CAST, {
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z),
      isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z),
      blocked: (x, z) => this.treeSpots.some(t => Math.abs(t[0] - x) < 3 && Math.abs(t[1] - z) < 3),
      bounds: this.map.bounds, start, avoid: destinations.map(d => d.pos)
    });
    const storyPoints = storySpots(this.story);
    this.keepClear.push(...storyPoints);
    // Street events get their spots before the parked scooters, which keep clear of them.
    this.streetEvents = placeStreetEvents(this.map.ground, {
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z),
      isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z),
      avoid: [start, ...destinations.map(d => d.pos), ...this.signalStops, ...storyPoints],
      blocked: (x, z) => this.treeSpots.some(t => Math.abs(t[0] - x) < 3 && Math.abs(t[1] - z) < 3),
      bounds: this.map.bounds
    });
    for (const e of this.streetEvents) {
      this.keepClear.push({ x: e.x, z: e.z });
      if (e.solid) this.colliders.push({ minX: e.x - e.solid.hx, maxX: e.x + e.solid.hx, minZ: e.z - e.solid.hz, maxZ: e.z + e.solid.hz, type: 'box' });
    }
    // Hidden shrines and the shop's tyre pump stand on the pavement; parked scooters keep clear.
    const pavement = {
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z), isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z),
      blocked: (x, z) => this.treeSpots.some(t => Math.abs(t[0] - x) < 3 && Math.abs(t[1] - z) < 3), bounds: this.map.bounds
    };
    const busy = [start, ...destinations.map(d => d.pos), ...storyPoints, ...this.streetEvents];
    this.pitstop = pitstopSpot(this.map.ground, { ...pavement, avoid: busy }, start);
    this.shrines = shrineSpots(this.map.ground, { ...pavement, avoid: this.pitstop ? [...busy, this.pitstop] : busy });
    // The station entrance, where the train to the original city's counties leaves
    // (placed after the shrines so theirs, which players have saved, stay put).
    this.station = stationSpot(this.map.ground, { ...pavement, avoid: [...busy, ...this.shrines, ...(this.pitstop ? [this.pitstop] : [])] }, start);
    if (this.station) busy.push(this.station, this.station.board);
    for (const s of [...this.shrines, ...(this.pitstop ? [this.pitstop] : [])]) this.keepClear.push({ x: s.x, z: s.z });
    if (this.station) for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) this.keepClear.push({ x: this.station.board.x + dx, z: this.station.board.z + dz }, { x: this.station.x + dx, z: this.station.z + dz });
    // The viewing deck's lift ring on the kerb: clear of all of the above, and no scooters parked in it.
    const site = deckSite(this.map.buildings, this.map.bounds, (x, z, max) => this.index.nearest(x, z, max), { avoid: [...busy, ...this.shrines, ...(this.pitstop ? [this.pitstop] : [])] });
    this.deckSite = site && { ...site, name: `${site.road || this.map.name}高樓` };
    if (site) for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) this.keepClear.push({ x: site.lift.x + dx, z: site.lift.z + dz });
    // Where street errands start and end: kerb spots clear of everything placed so far.
    this.errandSpots = errandSpots(this.map.ground, {
      isRoad: pavement.isRoad, isBuilding: pavement.isBuilding, bounds: this.map.bounds,
      avoid: [...busy, ...this.shrines, ...this.signalStops, ...(this.pitstop ? [this.pitstop] : []), ...(site ? [site.lift] : [])], clear: 14
    }).map(s => ({ ...s, name: this.index.nearest(s.x, s.z, 30, r => !!r.name)?.road.name || '' }));
    this.keepClear.push(...this.errandSpots);
    this.buildStreetLamps([...busy, ...this.shrines, ...(this.pitstop ? [this.pitstop] : []), ...(site ? [site.lift] : [])]);
    this.buildUtilityPoles([...busy, ...this.shrines, ...(this.pitstop ? [this.pitstop] : []), ...(site ? [site.lift] : []), ...(this.lamps || [])]);
    this.buildParkedScooters();
    const landmarks = this.pickLandmarks();

    return {
      real: true,
      id: map.id, name: map.name, subtitle: map.subtitle, attribution: map.attribution,
      bounds: { ...B },
      roads: roadSegments(map.ground),
      landmarks,
      mapLabels: landmarks.map(l => ({ text: l.name, x: l.x, z: l.z, color: '#ffe082' })),
      gutters: [], segments: [], streetEvents: this.streetEvents, story: this.story, hookTurnBoxes: this.hookTurnBoxes || [],
      ringCheckpoints: ringLoop(map.ground, B, { start, clear: 170, isRoad: (x, z) => !!grid.at(this.roadMask, x, z) }), roadPatches: [], speedBumps: [],
      bobaShop: new THREE.Vector3(start.x, 0, start.z),
      startHeading: start.heading,
      destinations,
      colliders: this.colliders,
      footprints: footprints.map(c => ({ ...c, x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2 })),
      parks: map.parks.map(p => ({
        minX: Math.min(...p.map(q => q[0])), maxX: Math.max(...p.map(q => q[0])),
        minZ: Math.min(...p.map(q => q[1])), maxZ: Math.max(...p.map(q => q[1]))
      })),
      shrines: this.shrines, pitstop: this.pitstop,
      errandSpots: this.errandSpots,
      zones: districtZones(map.ground, B),
      deckSite: this.deckSite, station: this.station,
      airCompressor: new THREE.Vector3(this.pitstop ? this.pitstop.x : 1e6, 0, this.pitstop ? this.pitstop.z : 1e6),
      sobrietyCheckpoint: (e => new THREE.Vector3(e ? e.x : 1e6, 0, e ? e.z : 1e6))(this.streetEvents.find(e => e.type === 'sobriety')),
      lanes: drivingLanes(map.ground),
      roadIndex: this.index,
      roadNameAt: (x, z) => this.index.nearest(x, z, 30, r => !!r.name)?.road.name || '',
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z),
      // For the route planner: 0 at a road's centre line to 1 at its edge, null off the road.
      signalStops: this.signalStops,
      crossings: this.crossings || [],
      roadOffset: (x, z) => {
        if (!grid.at(this.roadMask, x, z)) return null;
        const near = this.index.nearest(x, z, 20);
        return near ? Math.min(1, near.dist / (near.road.w / 2)) : 1;
      },
      isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z)
    };
  }

  add(mesh, name) {
    mesh.name = name;
    this.scene.add(mesh);
    return mesh;
  }

  buildGround() {
    const B = this.map.bounds, pad = 420;
    const geo = new THREE.PlaneGeometry(B.maxX - B.minX + pad * 2, B.maxZ - B.minZ + pad * 2);
    geo.rotateX(-Math.PI / 2);
    // Off the streets the ground is worn concrete in 2 m slabs (yards, forecourts, car parks),
    // darker than the paved pavements so the two read apart.
    const concrete = slabTexture(512, 4, [116, 114, 108], { jitter: 16, speckle: 2600 });
    concrete.repeat.set((B.maxX - B.minX + pad * 2) / 8, (B.maxZ - B.minZ + pad * 2) / 8);
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, map: concrete, roughness: 0.95 }));
    ground.position.set((B.minX + B.maxX) / 2, 0, (B.minZ + B.maxZ) / 2);
    ground.receiveShadow = true;
    this.add(ground, 'realGround');

    if (this.map.parks.length) {
      const b = new Builder(), green = new THREE.Color(0x5f8a52);
      for (const park of this.map.parks) {
        const tris = THREE.ShapeUtils.triangulateShape(park.map(p => new THREE.Vector2(p[0], p[1])), []);
        for (const [i, j, k] of tris) b.tri([park[i][0], 0.03, park[i][1]], [park[j][0], 0.03, park[j][1]], [park[k][0], 0.03, park[k][1]], green);
      }
      const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      mesh.receiveShadow = true;
      this.add(mesh, 'realParks');
    }
  }

  buildRoads() {
    const roads = this.map.ground;
    const walk = new Builder(), road = new Builder(), paint = new Builder();
    const sidewalkOf = r => (r.kind === 'primary' || r.kind === 'secondary' ? 3.2 : r.kind === 'tertiary' ? 2 : r.kind === 'link' ? 1 : 0.35);
    for (const r of roads) {
      const half = r.w / 2, sw = half + sidewalkOf(r);
      addRibbon(walk, r.pts, -sw, sw, 0.02, WHITE);
      addRibbon(road, r.pts, -half, half, 0.04, WHITE);
      for (const p of [r.pts[0], r.pts.at(-1)]) { addDisc(walk, p[0], p[1], sw, 0.02, WHITE); addDisc(road, p[0], p[1], half, 0.04, WHITE); }
    }
    // Corners inside junctions, where two ribbons meet at an angle.
    for (const j of this.junctions) addDisc(road, j.x, j.z, j.reach, 0.04, WHITE, 16);

    const asphalt = this.factory.materials.asphalt;
    asphalt.polygonOffset = true; asphalt.polygonOffsetFactor = -2; asphalt.polygonOffsetUnits = -2;
    const kerb = this.factory.materials.sidewalk.clone();
    // Pavements: pale granite-look pavers, 50 cm, with the odd darker one (uv is metres / 4).
    kerb.map = slabTexture(512, 8, [176, 172, 164], { jitter: 18, accent: { share: 0.12, rgb: [142, 138, 132] }, speckle: 1800 });
    kerb.color.set(0xffffff);
    kerb.polygonOffset = true; kerb.polygonOffsetFactor = -1; kerb.polygonOffsetUnits = -1;
    const walkMesh = new THREE.Mesh(walk.geometry(), kerb); walkMesh.receiveShadow = true; this.add(walkMesh, 'realSidewalks');
    const roadMesh = new THREE.Mesh(road.geometry(), asphalt); roadMesh.receiveShadow = true; this.add(roadMesh, 'realRoads');

    // Lane markings, kept clear of the junctions.
    const yellow = new THREE.Color(0xf2c200), white = new THREE.Color(0xf4f4f0);
    const byRoad = new Map(roads.map(r => [r, []]));
    for (const j of this.junctions) for (const arm of j.arms) byRoad.get(arm.road)?.push([arm.road.cum[arm.index], j.reach + 2.2]);
    const Y = 0.058;
    const line = (r, s0, s1, off, width, color, dash = 0) => {
      if (s1 - s0 < 1.5) return;
      if (!dash) return addRibbon(paint, slice(r, s0, s1), off - width / 2, off + width / 2, Y, color);
      for (let s = s0; s + dash <= s1; s += dash * 2.5) addRibbon(paint, slice(r, s, s + dash), off - width / 2, off + width / 2, Y, color);
    };
    for (const r of roads) {
      if (r.kind === 'link' || r.w < 5.5) continue;
      const cuts = byRoad.get(r).sort((a, b) => a[0] - b[0]);
      let s = 0;
      const spans = [];
      for (const [at, reach] of cuts) { if (at - reach > s) spans.push([s, at - reach]); s = Math.max(s, at + reach); }
      if (s < r.len) spans.push([s, r.len]);
      const half = r.w / 2;
      for (const [s0, s1] of spans) {
        if (r.oneway) {
          const n = Math.max(1, Math.min(4, r.lanes || 1)), usable = r.w - 1.2;
          for (let k = 1; k < n; k++) line(r, s0, s1, -usable / 2 + usable * k / n, 0.12, white, 4);
          if (r.w >= 7) { line(r, s0, s1, -(half - 0.3), 0.14, yellow); line(r, s0, s1, half - 0.3, 0.14, white); }
        } else if (r.w >= 7.5) {
          line(r, s0, s1, -0.14, 0.11, yellow); line(r, s0, s1, 0.14, 0.11, yellow);
          line(r, s0, s1, -(half - 0.3), 0.12, white); line(r, s0, s1, half - 0.3, 0.12, white);
        } else {
          line(r, s0, s1, 0, 0.11, yellow, 3);
        }
      }
    }

    // Zebra crossings and stop lines at the signals, with a signal head for
    // each approach.
    this.signalPosts = [];
    const crossings = [];
    const crossing = (r, s, towardEnd) => {
      const p = pointAt(r, s);
      if (crossings.some(c => Math.hypot(c[0] - p.x, c[1] - p.z) < 5)) return;
      crossings.push([p.x, p.z]);
      const half = r.w / 2 - 0.4;
      for (let t = -half; t <= half - 0.5; t += 1.05) {
        const a = [p.x - p.dz * t - p.dx * 1.6, p.z + p.dx * t - p.dz * 1.6], b2 = [p.x - p.dz * t + p.dx * 1.6, p.z + p.dx * t + p.dz * 1.6];
        addRibbon(paint, [a, b2], 0, 0.55, Y, white);
      }
      // Approach side: traffic heading for the junction waits before the crossing.
      for (const dir of r.oneway ? [1] : [1, -1]) {
        if (towardEnd !== null && dir !== (towardEnd ? 1 : -1)) continue;
        const back = pointAt(r, s - dir * 3.4);
        const dx = back.dx * dir, dz = back.dz * dir;
        const from = r.oneway ? -half : 0.2, to = half;
        addRibbon(paint, [[back.x - dz * from, back.z + dx * from], [back.x - dz * to, back.z + dx * to]], -0.2, 0.2, Y, white);
        this.signalPosts.push({
          x: back.x - dz * (r.w / 2 + 1), z: back.z + dx * (r.w / 2 + 1), heading: Math.atan2(-dx, -dz),
          // The stop line itself, for traffic and the red-light check.
          stop: { x: back.x, z: back.z, dx, dz, half: r.w / 2, oneway: !!r.oneway, road: r, dir, s: s - dir * 3.4 }
        });
      }
    };
    for (const [sx, sz] of this.map.signals) {
      const j = this.junctions.find(q => Math.hypot(q.x - sx, q.z - sz) < 4);
      if (j) {
        for (const arm of j.arms) {
          if (arm.road.w < 6) continue;
          const at = arm.road.cum[arm.index], out = arm.toward > arm.index ? 1 : -1, d = j.reach + 3;
          const s = at + out * d;
          if (s < 4 || s > arm.road.len - 4) continue;
          crossing(arm.road, s, out < 0);
        }
      } else {
        const near = this.index.nearest(sx, sz, 3);
        if (near && near.road.w >= 6) crossing(near.road, near.s, null);
      }
    }
    this.add(new THREE.Mesh(paint.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 'realRoadMarkings');
    // Stop lines that share an intersection share its controller.
    this.signalStops = this.signalPosts.map(p => p.stop);
    this.signalClusters = groupSignals(this.signalStops);
    this.buildHookTurnBoxes();
    this.buildPedestrianSignals();
    this.updateSignals(0);
  }

  buildElevated() {
    const raised = this.map.roads.filter(r => r.elevated);
    if (!raised.length) return;
    const trunks = raised.filter(r => r.kind !== 'link');
    const deck = new Builder(), concrete = new THREE.Color(0xa9aaa5), under = new THREE.Color(0x777873);
    const pillarGeo = new THREE.BoxGeometry(1.7, DECK_HEIGHT - 0.9, 1.7);
    const pillars = [];
    for (const r of raised) {
      let yAt = () => DECK_HEIGHT;
      if (r.kind === 'link' && trunks.length) {
        // Ramps: high at the end nearer the expressway, down to the street at the other.
        const near = p => Math.min(...trunks.flatMap(t => t.pts.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))));
        const highAtStart = near(r.pts[0]) < near(r.pts.at(-1));
        yAt = i => { const t = r.cum[i] / r.len, k = highAtStart ? 1 - t : t; return 0.1 + (DECK_HEIGHT - 0.1) * k * k * (3 - 2 * k); };
      }
      const half = r.w / 2 + 0.5;
      addRibbon(deck, r.pts, -half, half, i => yAt(i), concrete);
      addRibbon(deck, r.pts, -half, half, i => yAt(i) - 0.9, under);
      // Parapet and deck edge on both sides.
      const e = ribbonEdges(r.pts, -half, half);
      for (let i = 1; i < e.length; i++) for (const side of [0, 1]) {
        const a = e[i - 1][side], b = e[i][side], y0 = yAt(i - 1), y1 = yAt(i);
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, s = side ? 1 : -1;
        const normal = [-dz / l * s, 0, dx / l * s];
        const corners = side ? [[b[0], y1 - 0.9, b[1]], [a[0], y0 - 0.9, a[1]], [a[0], y0 + 1, a[1]], [b[0], y1 + 1, b[1]]]
          : [[a[0], y0 - 0.9, a[1]], [b[0], y1 - 0.9, b[1]], [b[0], y1 + 1, b[1]], [a[0], y0 + 1, a[1]]];
        deck.quad(...corners, normal, { u0: 0, u1: l / 4, v0: 0, v1: 0.5 }, concrete);
      }
      if (r.kind === 'link') continue;
      for (let s = 12; s < r.len - 6; s += 30) {
        const p = pointAt(r, s);
        if (this.grid.at(this.roadMask, p.x, p.z) || this.grid.at(this.buildingIds, p.x, p.z)) continue;
        pillars.push(p);
        this.colliders.push({ minX: p.x - 0.9, maxX: p.x + 0.9, minZ: p.z - 0.9, maxZ: p.z + 0.9, type: 'wall' });
      }
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(deck.geometry(), mat); mesh.castShadow = true; mesh.receiveShadow = true;
    this.add(mesh, 'realExpressway');
    if (pillars.length) {
      const inst = new THREE.InstancedMesh(pillarGeo, new THREE.MeshStandardMaterial({ color: 0x9b9c97, roughness: 0.9 }), pillars.length);
      const o = new THREE.Object3D();
      pillars.forEach((p, i) => { o.position.set(p.x, (DECK_HEIGHT - 0.9) / 2, p.z); o.rotation.y = Math.atan2(p.dx, p.dz); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
      inst.castShadow = true; inst.frustumCulled = false;
      this.add(inst, 'realExpresswayPillars');
    }
  }

  buildBuildings() {
    const { buildings } = this.map, grid = this.grid;
    const atlas = createFacadeAtlas(this.renderer);
    this.facade = new THREE.MeshStandardMaterial({
      map: atlas.map, emissiveMap: atlas.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
      vertexColors: true, roughness: 0.82, metalness: 0.02
    });
    const tiles = new Map();
    const tileOf = (x, z) => {
      const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE), k = `${cx},${cz}`;
      if (!tiles.has(k)) tiles.set(k, { b: new Builder(), ox: (cx + 0.5) * TILE, oz: (cz + 0.5) * TILE });
      return tiles.get(k);
    };
    const plain = cellUV(0, ROW.misc, 24);
    const color = new THREE.Color(), shade = new THREE.Color();
    const towers = [], sheds = [];
    this.shopFronts = [];

    buildings.forEach((bld, bi) => {
      const tile = tileOf(bld.cx, bld.cz), b = tile.b, ox = tile.ox, oz = tile.oz;
      const r0 = hash2(bld.cx, bld.cz, 1), r1 = hash2(bld.cx, bld.cz, 2);
      const h = bld.h, ground = h < 6.5 ? Math.min(h, 3.3) : 3.9;
      const floors = Math.max(0, Math.round((h - ground) / FLOOR)), fh = floors ? (h - ground) / floors : 0;
      const civic = bld.type === 'c';
      const office = civic || bld.type === 'o' || h > 34 || (h > 22 && r1 < 0.35);
      const row = office ? ROW.office : r1 < 0.6 ? ROW.flats : ROW.balcony;
      const glass = office && !civic && r0 < 0.45;
      color.setHex(office ? (glass ? 0xf2f6f8 : [0xe8e6e0, 0xd9d4c8, 0xcfd6da][Math.floor(r0 * 3)]) : WALL_COLORS[Math.floor(r0 * WALL_COLORS.length)]);
      const pts = bld.pts, n = pts.length;
      for (let i = 0; i < n; i++) {
        const p1 = pts[i], p2 = pts[(i + 1) % n];
        const ex = p2[0] - p1[0], ez = p2[1] - p1[1], len = Math.hypot(ex, ez);
        if (len < 0.4) continue;
        const dx = ex / len, dz = ez / len, nx = dz, nz = -dx; // outward normal
        const mx = (p1[0] + p2[0]) / 2, mz = (p1[1] + p2[1]) / 2;
        const normal = [nx, 0, nz];
        const at = (t, y) => [p1[0] + dx * t - ox, y, p1[1] + dz * t - oz];
        const wall = (t0, t1, y0, y1, uv, tint) => b.quad(at(t1, y0), at(t0, y0), at(t0, y1), at(t1, y1), normal, uv, tint);

        // A wall hidden against the neighbouring building only shows above it.
        const other = grid.at(this.buildingIds, mx + nx * 1.3, mz + nz * 1.3);
        if (other && other - 1 !== bi) {
          const oh = buildings[other - 1].h;
          if (h > oh + 0.8) wall(0, len, oh, h, plain, shade.copy(color).multiplyScalar(0.9));
          continue;
        }
        const near = this.index.nearest(mx + nx * 2, mz + nz * 2, 28);
        const street = !!near && near.dist < near.road.w / 2 + 11 && (near.x - mx) * nx + (near.z - mz) * nz > 0;
        if (len < 1.7) { wall(0, len, 0, h, plain, color); continue; }
        const bays = Math.max(1, Math.round(len / BAY)), bw = len / bays;
        // Room between this wall and the carriageway, for the awnings.
        const reach = street ? Math.min(1.7, near.dist + 2 - near.road.w / 2 - 0.5) : 0;
        // Lit shop fronts throw light on the pavement at night (game/NightLights.js).
        if (street && !civic && len >= 3) this.shopFronts.push({ x: mx, z: mz, nx, nz, len });
        for (let k = 0; k < bays; k++) {
          const t0 = k * bw, t1 = t0 + bw;
          const seed = hash2(mx + k * 7.3, mz - k * 3.1, i);
          if (street && !civic) wall(t0, t1, 0, ground, cellUV(...shopCell(Math.floor(seed * SHOP_COUNT))), WHITE);
          else wall(t0, t1, 0, ground, cellUV(1 + Math.floor(seed * 3), ROW.misc), color);
          for (let f = 0; f < floors; f++) {
            const v = Math.floor(hash2(mx + k * 1.7, mz + f * 5.9, i + 11) * 8);
            const col = office ? (glass ? 4 + (v % 4) : v % 4) : v;
            wall(t0, t1, ground + f * fh, ground + (f + 1) * fh, cellUV(col, row), color);
          }
          // Awning over the shop door, below its signboard: a sloping canopy of its own colour and depth, the way every
          // Taiwanese shop front reaches over the pavement. It stops short of the carriageway.
          const aw = hash2(mx - k * 2.9, mz + k * 4.3, i + 5);
          if (street && !civic && reach > 0.6 && aw < (office ? 0.5 : 0.78)) {
            const out = Math.min(reach, office ? 1.5 : 0.8 + aw * 0.9), yb = office ? ground - 0.05 : ground - 0.98, yf = yb - (office ? 0 : 0.22); // shops: under the signboard
            const tint = shade.setHex(office ? 0x6f7477 : AWNINGS[Math.floor(aw * 97) % AWNINGS.length]);
            const a0 = at(t0 + 0.12, yb), a1 = at(t1 - 0.12, yb);
            const f0 = [a0[0] + nx * out, yf, a0[2] + nz * out], f1 = [a1[0] + nx * out, yf, a1[2] + nz * out];
            b.quad(f1, f0, a0, a1, [0, 1, 0], plain, tint);                       // top
            b.quad(f0, f1, a1, a0, [0, -1, 0], plain, tint);                      // underside
            const g0 = [f0[0], yf - 0.2, f0[2]], g1 = [f1[0], yf - 0.2, f1[2]];
            b.quad(g1, g0, f0, f1, normal, plain, tint);                          // valance
          }
          // Hanging sign at the party line of every other shop.
          if (street && !office && floors >= 2 && seed > 0.42) {
            const uv = bladeUV(Math.floor(seed * 977) % BLADE_COUNT);
            const y0 = ground + 0.35, y1 = Math.min(h - 0.4, y0 + 3.3);
            const inner = [p1[0] + dx * t0 + nx * 0.25 - ox, 0, p1[1] + dz * t0 + nz * 0.25 - oz];
            const outer = [inner[0] + nx * 0.85, 0, inner[2] + nz * 0.85];
            const P = (q, y) => [q[0], y, q[2]];
            b.quad(P(inner, y0), P(outer, y0), P(outer, y1), P(inner, y1), [dx, 0, dz], uv, WHITE);
            b.quad(P(outer, y0), P(inner, y0), P(inner, y1), P(outer, y1), [-dx, 0, -dz], uv, WHITE);
          }
        }
      }
      // Roof.
      shade.setHex(ROOF_COLORS[Math.floor(r1 * ROOF_COLORS.length)]);
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), [])) {
        b.tri([pts[i][0] - ox, h, pts[i][1] - oz], [pts[j][0] - ox, h, pts[j][1] - oz], [pts[k][0] - ox, h, pts[k][1] - oz], shade, plain);
      }
      // Rooftop water tower or a tin-roofed extra storey, where there is room.
      if (h < 45 && grid.at(this.buildingIds, bld.cx, bld.cz) === bi + 1) {
        if (r0 < 0.55) towers.push([bld.cx, h, bld.cz, r1]);
        else if (r1 < 0.6) sheds.push([bld.cx, h, bld.cz, r0]);
      }
    });

    for (const tile of tiles.values()) {
      if (tile.b.empty) continue;
      const mesh = new THREE.Mesh(tile.b.geometry(), this.facade);
      mesh.position.set(tile.ox, 0, tile.oz);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.add(mesh, 'realBuildings');
    }
    this.buildingTiles = tiles.size;

    const o = new THREE.Object3D(), tint = new THREE.Color();
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9ced1, roughness: 0.35, metalness: 0.7 });
    const tank = mergeGeometries([
      new THREE.CylinderGeometry(0.75, 0.75, 1.5, 12).translate(0, 1.55, 0),
      new THREE.ConeGeometry(0.78, 0.3, 12).translate(0, 2.45, 0),
      new THREE.BoxGeometry(1.3, 0.8, 1.3).translate(0, 0.4, 0)
    ]);
    const tanks = new THREE.InstancedMesh(tank, steel, Math.max(1, towers.length));
    towers.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r * 6; o.scale.setScalar(1); o.updateMatrix(); tanks.setMatrixAt(i, o.matrix); });
    tanks.count = towers.length; tanks.frustumCulled = false;
    this.add(tanks, 'realWaterTowers');
    const shed = mergeGeometries([new THREE.BoxGeometry(5, 2.3, 4).translate(0, 1.15, 0), new THREE.BoxGeometry(5.6, 0.14, 4.6).translate(0, 2.42, 0).rotateZ(0.05)]);
    const shedMesh = new THREE.InstancedMesh(shed, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 }), Math.max(1, sheds.length));
    sheds.forEach(([x, y, z, r], i) => {
      o.position.set(x, y, z); o.rotation.y = Math.floor(r * 4) * Math.PI / 2; o.scale.set(0.8 + r * 0.5, 1, 0.8 + r * 0.4); o.updateMatrix();
      shedMesh.setMatrixAt(i, o.matrix); shedMesh.setColorAt(i, tint.setHex([0xa64b3c, 0x4f7f63, 0x4f6f96, 0x9a9d98][Math.floor(r * 97) % 4]));
    });
    shedMesh.count = sheds.length; shedMesh.frustumCulled = false;
    this.add(shedMesh, 'realRoofSheds');
  }

  // Signal heads, street-name plates and trees.
  // Signals run on one clock; a lamp is only rewritten when its head changes.
  updateSignals(dt) {
    this.signalTime = (this.signalTime || 0) + dt;
    const lamps = this.signalLamps;
    let changed = false;
    this.signalStops.forEach((stop, i) => {
      const ph = signalPhase(stop, this.signalTime);
      stop.state = ph.state; stop.left = ph.left;
      const lit = ph.state === 'RED' ? 0 : ph.state === 'YELLOW' ? 1 : 2;
      if (!lamps || this.signalShown[i] === lit) return;
      this.signalShown[i] = lit; changed = true;
      for (let k = 0; k < 3; k++) lamps.setColorAt(i * 3 + k, k === lit ? LAMP_ON[k] : LAMP_OFF[k]);
    });
    if (changed) lamps.instanceColor.needsUpdate = true;
    // Pedestrian heads: green man while the traffic over the crossing is held, flashing for its last seconds.
    const heads = this.walkLamps;
    if (!heads) return;
    let turned = false;
    this.crossings.forEach((c, i) => {
      const ph = walkPhase(c);
      const lit = !ph.walk ? 0 : ph.left > 5 || Math.floor(this.signalTime * 3) % 2 === 0 ? 1 : 2;
      if (this.walkShown[i] === lit) return;
      this.walkShown[i] = lit; turned = true;
      for (const k of [0, 1]) heads.setColorAt(i * 2 + k, WALK_COLORS[lit]);
    });
    if (turned) heads.instanceColor.needsUpdate = true;
  }

  // 行人號誌: a short post with a lit head at each end of every signalled
  // crossing of the wide streets. Two instanced meshes for the whole district.
  buildPedestrianSignals() {
    this.crossings = pedestrianCrossings(this.signalStops, { bounds: this.map.bounds, isRoad: (x, z) => !!this.grid.at(this.roadMask, x, z) });
    if (!this.crossings.length) return;
    const n = this.crossings.length * 2, o = new THREE.Object3D();
    const post = mergeGeometries([
      new THREE.CylinderGeometry(0.05, 0.06, 2.6, 6).translate(0, 1.3, 0),
      new THREE.BoxGeometry(0.34, 0.42, 0.2).translate(0, 2.5, 0)
    ]);
    const posts = new THREE.InstancedMesh(post, new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.6 }), n);
    const heads = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.34), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.crossings.forEach((c, i) => {
      // Each head stands 0.9 m beyond its kerb end, beside the zebra, and faces the people coming over.
      const ux = (c.bx - c.ax) / c.width, uz = (c.bz - c.az) / c.width;
      [[c.ax - ux * 0.9, c.az - uz * 0.9, Math.atan2(ux, uz)], [c.bx + ux * 0.9, c.bz + uz * 0.9, Math.atan2(-ux, -uz)]].forEach(([x, z, face], k) => {
        const sx = x + uz * 1.9, sz = z - ux * 1.9;
        o.position.set(sx, 0, sz); o.rotation.set(0, face, 0); o.updateMatrix(); posts.setMatrixAt(i * 2 + k, o.matrix);
        o.position.set(sx + Math.sin(face) * 0.105, 2.5, sz + Math.cos(face) * 0.105); o.updateMatrix(); heads.setMatrixAt(i * 2 + k, o.matrix);
        heads.setColorAt(i * 2 + k, WALK_COLORS[0]);
      });
    });
    posts.frustumCulled = heads.frustumCulled = false;
    this.add(posts, 'realWalkPosts');
    this.add(heads, 'realWalkLamps');
    this.walkLamps = heads;
    this.walkShown = this.crossings.map(() => -1);
  }

  // 待轉區: painted in front of the signalled approaches of the wide streets.
  // TrafficSystem rewards stopping in (or sliding into) one; the records are
  // the same shape as the original city's.
  buildHookTurnBoxes() {
    const spots = hookTurnBoxSpots(this.signalStops, { isRoad: (x, z) => !!this.grid.at(this.roadMask, x, z), bounds: this.map.bounds });
    this.hookTurnBoxes = spots.map((b, i) => ({ ...b, id: `real_box_${i}`, completed: false }));
    if (!spots.length) return;
    const model = this.factory.createScooterWaitingBox();
    const face = model.children.find(c => c.isMesh);
    const o = new THREE.Object3D();
    const inst = new THREE.InstancedMesh(face.geometry, face.material, spots.length);
    face.material.polygonOffset = true; face.material.polygonOffsetFactor = -4; face.material.polygonOffsetUnits = -4; face.material.depthWrite = false;
    // The pictogram's top is the model's -z: turn that to the way the rider leaves.
    spots.forEach((b, i) => { o.position.set(b.x, 0.05, b.z); o.rotation.y = b.heading + Math.PI; o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.frustumCulled = false;
    this.add(inst, 'realHookTurnBoxes');
  }

  buildStreetFurniture() {
    const o = new THREE.Object3D();
    const posts = this.signalPosts || [];
    if (posts.length) {
      const inst = new THREE.InstancedMesh(signalModel(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x222222 }), posts.length);
      posts.forEach((p, i) => { o.position.set(p.x, 0, p.z); o.rotation.y = p.heading; o.scale.setScalar(1); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
      inst.frustumCulled = false; inst.castShadow = true;
      this.add(inst, 'realSignals');
      // The three lamps of every head are one instanced mesh; only their colours change.
      const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.19, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), posts.length * 3);
      posts.forEach((p, i) => LAMP_X.forEach((lx, k) => {
        o.position.set(p.x + Math.cos(p.heading) * lx + Math.sin(p.heading) * 0.16, 5.45, p.z - Math.sin(p.heading) * lx + Math.cos(p.heading) * 0.16);
        o.rotation.y = p.heading; o.updateMatrix(); lamps.setMatrixAt(i * 3 + k, o.matrix);
        lamps.setColorAt(i * 3 + k, LAMP_OFF[k]);
      }));
      lamps.frustumCulled = false;
      this.signalLamps = lamps;
      this.signalShown = new Int8Array(posts.length).fill(-1);
      this.add(lamps, 'realSignalLamps');
      this.updateSignals(0);
    }

    // Street-name plates: green with white characters, like the real ones.
    const names = [...new Set(this.map.ground.map(r => r.name).filter(Boolean))];
    const cols = 8, cw = 256, ch = 48, rows = Math.ceil(names.length / cols);
    const canvas = document.createElement('canvas');
    canvas.width = cols * cw; canvas.height = Math.max(64, 2 ** Math.ceil(Math.log2(rows * ch)));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b6b3a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cell = new Map();
    names.forEach((name, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.min(30, Math.floor(236 / [...name].length))}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
      ctx.fillText(name, x + cw / 2, y + ch / 2 + 1);
      cell.set(name, { u0: (x + 1) / canvas.width, u1: (x + cw - 1) / canvas.width, v0: 1 - (y + ch - 1) / canvas.height, v1: 1 - (y + 1) / canvas.height });
    });
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const plates = new Builder(), poleSpots = [];
    for (const j of this.junctions) {
      const done = new Set();
      for (const arm of j.arms) {
        const name = arm.road.name;
        if (!name || done.has(name) || j.reach < 2.6) continue;
        done.add(name);
        // On the right-hand kerb of the arm, a little way out of the junction.
        const d = j.reach + 1.6, side = arm.road.w / 2 + 0.7;
        const x = j.x + arm.dx * d - arm.dz * side, z = j.z + arm.dz * d + arm.dx * side;
        if (this.grid.at(this.roadMask, x, z)) continue;
        poleSpots.push([x, z]);
        const a = [x - arm.dx * 0.8, 0, z - arm.dz * 0.8], b = [x + arm.dx * 0.8, 0, z + arm.dz * 0.8];
        const P = (q, y) => [q[0], y, q[2]], y0 = 2.75, y1 = 3.11, uv = cell.get(name);
        plates.quad(P(b, y0), P(a, y0), P(a, y1), P(b, y1), [arm.dz, 0, -arm.dx], uv, WHITE);
        plates.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), [-arm.dz, 0, arm.dx], uv, WHITE);
      }
    }
    if (!plates.empty) {
      const mesh = new THREE.Mesh(plates.geometry(), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.6 }));
      mesh.frustumCulled = false;
      this.add(mesh, 'realStreetNames');
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 3.15, 6).translate(0, 1.575, 0), new THREE.MeshStandardMaterial({ color: 0x8f9598, metalness: 0.5, roughness: 0.5 }), poleSpots.length);
      poleSpots.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.y = 0; o.updateMatrix(); poles.setMatrixAt(i, o.matrix); });
      poles.frustumCulled = false;
      this.add(poles, 'realStreetNamePoles');
    }
    this.streetNameCount = names.length;

    // Trees: the mapped ones, plus rows along the avenues wherever a spot
    // beside the carriageway is neither road nor building (kerbs and medians).
    const spots = this.map.trees.filter(([x, z]) => !this.grid.at(this.roadMask, x, z) && !this.grid.at(this.buildingIds, x, z));
    const free = (x, z) => !this.grid.at(this.roadMask, x, z) && !this.grid.at(this.buildingIds, x, z) && spots.every(s => Math.hypot(s[0] - x, s[1] - z) > 6);
    for (const r of this.map.ground) {
      if (r.kind !== 'primary' && r.kind !== 'secondary') continue;
      for (let s = 9; s < r.len - 6; s += 17) {
        const p = pointAt(r, s);
        for (const side of [1, -1]) {
          const off = side * (r.w / 2 + 1.5), x = p.x - p.dz * off, z = p.z + p.dx * off;
          if (free(x, z) && free(x - p.dz * side, z + p.dx * side)) spots.push([x, z]);
        }
      }
    }
    for (const park of this.map.parks) {
      const xs = park.map(p => p[0]), zs = park.map(p => p[1]);
      const ids = rasterPolygons([park], this.grid);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 11) for (let z = Math.min(...zs); z < Math.max(...zs); z += 11) {
        const px = x + hash2(x, z, 3) * 6, pz = z + hash2(x, z, 4) * 6;
        if (this.grid.at(ids, px, pz) && free(px, pz)) spots.push([px, pz]);
      }
    }
    this.treeSpots = spots;
    for (const [x, z] of spots) this.colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, type: 'box' });
    // The shared street-tree models (one vertex-coloured mesh each), instanced per tile.
    ['camphor', 'banyan', 'camphor'].forEach((kind, k) => {
      const mesh = createTree({ kind, seed: 11 + k * 7 }).children[0];
      const mine = spots.filter(([x, z]) => Math.floor(hash2(x, z, 9) * 3) % 3 === k);
      for (const inst of tiledInstances(mine, mesh.geometry, mesh.material, (obj, [x, z]) => {
        const r = hash2(x, z, 5);
        obj.rotation.y = r * 6.28; obj.scale.setScalar(0.9 + r * 0.35);
      })) this.add(inst, 'realTrees');
    });
    this.treeCount = spots.length;
  }

  // Street lamps: tall posts along the wide streets, short ones down the lanes. Two
  // instanced meshes (posts, lenses); the lens positions go to factory.lampHeads so
  // NightLights gives each a pool of light and a halo after dark.
  buildStreetLamps(avoid = []) {
    const grid = this.grid;
    const lamps = this.lamps = streetLampSpots(this.map.ground, {
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z), isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z),
      blocked: (x, z) => this.treeSpots.some(t => Math.abs(t[0] - x) < 1.6 && Math.abs(t[1] - z) < 1.6), avoid
    });
    if (!lamps.length) return;
    const model = createStreetLamp(this.factory, 1);
    const lens = this.factory.materials.windowWarm;
    const parts = { post: [], lens: [] };
    model.updateMatrixWorld(true);
    model.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
      parts[m.material === lens ? 'lens' : 'post'].push(g.index ? g.toNonIndexed() : g);
    });
    const o = new THREE.Object3D();
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d9698, metalness: 0.5, roughness: 0.55 });
    for (const [name, mat] of [['post', steel], ['lens', lens]]) {
      const inst = new THREE.InstancedMesh(mergeGeometries(parts[name]), mat, lamps.length);
      lamps.forEach((l, i) => {
        o.position.set(l.x, 0, l.z); o.rotation.set(0, Math.atan2(-l.az, l.ax), 0); o.scale.setScalar(l.tall ? 1 : LAMP_LANE_SCALE);
        o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
      });
      inst.frustumCulled = false; inst.castShadow = name === 'post';
      this.add(inst, name === 'post' ? 'realLampPosts' : 'realLampLenses');
    }
    const heads = (this.factory.lampHeads ||= []);
    for (const l of lamps) {
      heads.push(new THREE.Vector3(l.head.x, l.head.y, l.head.z));
      // Only the tall posts on the pavement are solid; lane posts hug the wall line.
      if (l.tall) this.colliders.push({ minX: l.x - 0.2, maxX: l.x + 0.2, minZ: l.z - 0.2, maxZ: l.z + 0.2, type: 'box' });
    }
    this.lampCount = lamps.length;
  }

  // Concrete utility poles along the lanes with a cross-arm, a transformer on every
  // third one and sagging lines between neighbours: two instanced meshes and one
  // merged mesh of wires. They stand on the lane's edge and are not solid.
  buildUtilityPoles(avoid = []) {
    const grid = this.grid;
    const runs = utilityPoleRuns(this.map.ground, {
      isRoad: (x, z) => !!grid.at(this.roadMask, x, z),
      isBuilding: (x, z) => !!grid.at(this.buildingIds, x, z),
      blocked: (x, z) => this.treeSpots.some(t => Math.abs(t[0] - x) < 1.4 && Math.abs(t[1] - z) < 1.4), avoid
    });
    const poles = this.poles = runs.flat();
    if (!poles.length) return;
    const tinted = (geo, hex) => {
      const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
      return g;
    };
    // Local frame: the lane runs along z, the cross-arm along x.
    const poleGeo = mergeGeometries([
      tinted(new THREE.CylinderGeometry(0.11, 0.16, 9, 7).translate(0, 4.5, 0), 0x9d9a91),
      tinted(new THREE.CylinderGeometry(0.168, 0.172, 0.7, 7, 1, true).translate(0, 1.2, 0), 0xf2c21a),
      tinted(new THREE.BoxGeometry(1.7, 0.1, 0.1).translate(0, 8.6, 0), 0x4a4f4c),
      tinted(new THREE.BoxGeometry(0.3, 0.22, 0.44).translate(0.05, 5.9, 0), 0x1b1b1b)
    ]);
    const canGeo = mergeGeometries([
      tinted(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 8).translate(0.48, 6.6, 0), 0x7e8f86),
      tinted(new THREE.BoxGeometry(0.5, 0.08, 0.08).translate(0.25, 6.3, 0), 0x4a4f4c)
    ]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const o = new THREE.Object3D(), cans = poles.filter(p => p.transformer);
    const place = (inst, list) => list.forEach((p, i) => {
      o.position.set(p.x, 0, p.z); o.rotation.set(0, Math.atan2(p.dx, p.dz), 0); o.scale.setScalar(1); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    });
    const posts = new THREE.InstancedMesh(poleGeo, mat, poles.length);
    place(posts, poles); posts.frustumCulled = false; posts.castShadow = true;
    this.add(posts, 'realUtilityPoles');
    if (cans.length) {
      const inst = new THREE.InstancedMesh(canGeo, mat, cans.length);
      place(inst, cans); inst.frustumCulled = false;
      this.add(inst, 'realPoleTransformers');
    }
    // Lines between neighbours: three on the cross-arm, a low-voltage one and the telecom bundle.
    const wires = [];
    const at = (p, across, y) => new THREE.Vector3(p.x + p.dz * across, y, p.z - p.dx * across);
    const line = (a, b, across, y, sag, radius) => {
      const A = at(a, across, y), B = at(b, across, y);
      const mid = A.clone().add(B).multiplyScalar(0.5); mid.y -= sag * 2;
      const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, mid, B), 4, radius, 3, false).toNonIndexed();
      g.deleteAttribute('uv'); wires.push(g);
    };
    for (const run of runs) for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 48 || a.dx * b.dx + a.dz * b.dz < 0.5) continue;
      for (const across of [-0.75, 0, 0.75]) line(a, b, across, 8.72, 0.5, 0.016);
      line(a, b, 0, 7.7, 0.6, 0.016);
      line(a, b, 0.05, 5.9, 0.7, 0.035);
    }
    if (wires.length) {
      const mesh = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.8 }));
      mesh.frustumCulled = false;
      this.add(mesh, 'realPoleWires');
    }
    this.poleCount = poles.length;
  }

  // Scooters parked nose-in along the lanes, the way every Taipei alley looks.
  // They are solid, so they narrow the lane a little.
  buildParkedScooters() {
    const items = [];
    const push = (x, z, rot) => {
      items.push([x, z, rot]);
      const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
      const hx = 0.3 * c + 0.85 * s, hz = 0.3 * s + 0.85 * c;
      this.colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, type: 'box' });
    };
    const nearJunction = (x, z) => this.junctions.some(j => Math.hypot(j.x - x, j.z - z) < j.reach + 4)
      || this.keepClear.some(p => Math.hypot(p.x - x, p.z - z) < 5)
      || [...(this.lamps || []), ...(this.poles || [])].some(l => Math.abs(l.x - x) < 0.8 && Math.abs(l.z - z) < 0.8); // a lamp post or pole takes one scooter's space
    for (const r of this.map.ground) {
      const avenue = r.kind === 'primary' || r.kind === 'secondary';
      if (r.kind === 'link' || r.kind === 'trunk' || r.w < 5 || r.len < 30) continue;
      // Avenues: on the pavement beside the kerb. Lanes: along the right-hand edge of the road.
      const off = avenue ? r.w / 2 + 1.1 : r.w / 2 - 0.75;
      let s = 8 + hash2(r.pts[0][0], r.pts[0][1], 1) * 14;
      while (s < r.len - 8) {
        const run = 3 + Math.floor(hash2(r.id, s, 6) * 6);
        for (let k = 0; k < run && s < r.len - 8; k++, s += 0.72) {
          const p = pointAt(r, s), x = p.x - p.dz * off, z = p.z + p.dx * off;
          if (this.grid.at(this.buildingIds, x, z) || nearJunction(x, z)) continue;
          if (avenue && this.grid.at(this.roadMask, x, z)) continue;
          push(x, z, Math.atan2(p.dz, -p.dx) + (hash2(x, z, 7) - 0.5) * 0.25);
        }
        s += (avenue ? 26 : 14) + hash2(r.id, s, 8) * (avenue ? 50 : 30);
      }
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    for (const inst of tiledInstances(items, scooterGeometry(), mat, (obj, [x, z, rot]) => {
      obj.rotation.set(0, rot, (hash2(x, z, 9) - 0.5) * 0.12);
      return SCOOTER_COLORS[Math.floor(hash2(x, z, 10) * SCOOTER_COLORS.length)];
    })) this.add(inst, 'realParkedScooters');
    this.parkedScooterCount = items.length;
  }

  // The shift starts on the spine road's right-hand lane, a block in from the western cross road.
  pickStart() {
    const B = this.map.bounds;
    const lanes = drivingLanes(this.map.ground).filter(l => l.road.kind === 'primary' && l.road.len > 120);
    let best = null;
    for (const lane of lanes) {
      for (let s = 20; s < lane.road.len - 60; s += 10) {
        const p = lanePoint(lane, s);
        if (p.dx < 0.9) continue; // heading east
        const score = Math.abs(p.x - (B.minX + (B.maxX - B.minX) * 0.3)) - lane.offset * 4;
        if (!best || score < best.score) best = { score, x: p.x, z: p.z, heading: p.heading };
      }
    }
    return best || { x: 0, z: 0, heading: Math.PI / 2 };
  }

  buildDeliveries(start) {
    const beacon = (x, z, color, idx) => CityGenerator.prototype.createBeacon.call({ factory: this.factory }, x, z, color, idx);
    this.scene.add(beacon(start.x, start.z, 0x00e676));
    // A stop must be on the carriageway and clear of walls, trees and pillars.
    const clearOf = (x, z) => !this.colliders.some(c => x > c.minX - 1.2 && x < c.maxX + 1.2 && z > c.minZ - 1.2 && z < c.maxZ + 1.2);
    const valid = (x, z) => this.grid.at(this.roadMask, x, z) && !this.grid.at(this.buildingIds, x, z) && clearOf(x, z);
    // Spread over the district, then put in an order that starts with short hops.
    const spots = chainDeliveries(pickDestinations(this.map.ground, 28, { avoid: [start], bounds: this.map.bounds, valid }), start);
    return spots.map((spot, id) => {
      const mesh = beacon(spot.x, spot.z, 0xff1744, id);
      this.scene.add(mesh);
      return { id, name: spot.name, pos: new THREE.Vector3(spot.x, 0, spot.z), beaconMesh: mesh, delivered: false };
    });
  }

  // Named corners of the district, used for the map labels and area stamps.
  pickLandmarks() {
    const wanted = [
      ['dunhua', '忠孝敦化路口', '忠孝東路四段', '敦化南路一段'],
      ['guangfu', '忠孝光復路口', '忠孝東路四段', '光復南路'],
      ['yanji', '延吉街口', '忠孝東路四段', '延吉街'],
      ['renai', '仁愛敦南圓環', '仁愛路四段', '仁愛敦南圓環'],
      ['civic', '市民大道高架下', '市民大道四段', '延吉街'],
      ['anhe', '安和路口', '仁愛路四段', '安和路一段'],
      ['renaiGuangfu', '仁愛光復路口', '仁愛路四段', '光復南路'],
      ['daan', '大安路巷弄', '大安路一段', null]
    ];
    const out = [];
    for (const [id, name, a, b] of wanted) {
      const hits = this.junctions.filter(j => j.names.includes(a) && (!b || j.names.includes(b)));
      if (!hits.length) continue;
      const x = hits.reduce((s, j) => s + j.x, 0) / hits.length, z = hits.reduce((s, j) => s + j.z, 0) / hits.length;
      out.push({ id: `real_${id}`, name, x: Math.round(x), z: Math.round(z) });
    }
    return out;
  }
}

function shopCell(index) { return [index % 8, Math.floor(index / 8)]; }
