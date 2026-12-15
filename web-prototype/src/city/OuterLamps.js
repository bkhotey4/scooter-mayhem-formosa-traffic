// OuterLamps.js - street lamps along the outer avenues, the cross boulevards and the far
// ends of the main avenue, so the outer districts are lit at night like the centre is.
// Call before buildOuterDistricts(): each post claims its spot in the occupancy grid.
import * as THREE from 'three';
import { ROADS } from './ExplorationWorld.js';
import { BLOCK_XS, BLOCK_ZS } from './OuterDistricts.js';
import { createStreetLamp } from '../models/StreetsceneModels.js';

const SPACING = 30;        // metres between lamps on one road, alternating sides
const KERB_OFFSET = 0.9;   // post stands this far behind the road edge
const JUNCTION_CLEAR = 15;
const AVENUE_LIT = 400;    // the main avenue already has lamps up to here (StreetLife)

const CROSS_LIT = 30;      // cross streets already have lamps this close to the main avenue

// Lamp spots as [x, z, side, axis]; `side` is which side of its road the post stands on,
// `axis` is 'z' for a north-south road and 'x' for an east-west one.
export function outerLampSpots() {
  const spots = [];
  for (const road of ROADS) {
    if (road.x1 !== road.x2) {
      // East-west boulevard: posts on the north and south kerbs.
      const z = road.z1, x0 = Math.min(road.x1, road.x2), x1 = Math.max(road.x1, road.x2);
      let n = 0;
      for (let x = x0 + SPACING / 2; x < x1; x += SPACING) {
        const side = n++ % 2 ? 1 : -1;
        if (Math.abs(x) < CROSS_LIT && Math.abs(z) <= 420) continue;
        if (BLOCK_XS.some(c => Math.abs(x - c) < JUNCTION_CLEAR) || [-32, 32].some(c => Math.abs(x - c) < 9)) continue;
        spots.push([x, z + side * (road.width / 2 + KERB_OFFSET), side, 'x']);
      }
      continue;
    }
    const x = road.x1, main = x === 0;
    if (!main && Math.abs(x) < 125) continue;
    const z0 = Math.min(road.z1, road.z2), z1 = Math.max(road.z1, road.z2);
    let n = 0;
    for (let z = z0 + SPACING / 2; z < z1; z += SPACING) {
      const side = n++ % 2 ? 1 : -1;
      if (main && Math.abs(z) < AVENUE_LIT) continue;
      if (BLOCK_ZS.some(c => Math.abs(z - c) < JUNCTION_CLEAR)) continue;
      spots.push([x + side * (road.width / 2 + KERB_OFFSET), z, side, 'z']);
    }
  }
  return spots;
}

// Returns the group holding the posts (for static batching). Lens positions are pushed
// to factory.lampHeads so NightLights gives each one a pool and a halo.
export function placeOuterLamps(scene, factory, occupancy) {
  const group = new THREE.Group();
  group.name = 'outer-lamps';
  for (const [x, z, side, axis] of outerLampSpots()) {
    if (occupancy && !occupancy.free(x - 0.6, x + 0.6, z - 0.6, z + 0.6)) continue;
    occupancy?.mark(x - 0.6, x + 0.6, z - 0.6, z + 0.6);
    // The arm reaches back over the road. A lamp built with its arm along +x and turned
    // by +90 degrees about y points its arm along -z.
    const lamp = createStreetLamp(factory, axis === 'z' ? -side : 1);
    lamp.position.set(x, 0, z);
    if (axis === 'x') lamp.rotation.y = side * Math.PI / 2;
    group.add(lamp);
    (factory.lampHeads ||= []).push(axis === 'z' ? new THREE.Vector3(x - side * 2.22, 8.34, z) : new THREE.Vector3(x, 8.34, z - side * 2.22));
  }
  scene.add(group);
  return group;
}
