// OuterLamps.js - street lamps along the outer north-south avenues and the far ends of
// the main avenue, so the outer districts are lit at night like the centre is.
// Call before buildOuterDistricts(): each post claims its spot in the occupancy grid.
import * as THREE from 'three';
import { ROADS } from './ExplorationWorld.js';
import { BLOCK_ZS } from './OuterDistricts.js';
import { createStreetLamp } from '../models/StreetsceneModels.js';

const SPACING = 30;        // metres between lamps on one road, alternating sides
const KERB_OFFSET = 0.9;   // post stands this far behind the road edge
const JUNCTION_CLEAR = 15;
const AVENUE_LIT = 400;    // the main avenue already has lamps up to here (StreetLife)

// Lamp spots as [x, z, side]; `side` is which side of its road the post stands on.
export function outerLampSpots() {
  const spots = [];
  for (const road of ROADS) {
    if (road.x1 !== road.x2) continue;
    const x = road.x1, main = x === 0;
    if (!main && Math.abs(x) < 125) continue;
    const z0 = Math.min(road.z1, road.z2), z1 = Math.max(road.z1, road.z2);
    let n = 0;
    for (let z = z0 + SPACING / 2; z < z1; z += SPACING) {
      const side = n++ % 2 ? 1 : -1;
      if (main && Math.abs(z) < AVENUE_LIT) continue;
      if (BLOCK_ZS.some(c => Math.abs(z - c) < JUNCTION_CLEAR)) continue;
      spots.push([x + side * (road.width / 2 + KERB_OFFSET), z, side]);
    }
  }
  return spots;
}

// Returns the group holding the posts (for static batching). Lens positions are pushed
// to factory.lampHeads so NightLights gives each one a pool and a halo.
export function placeOuterLamps(scene, factory, occupancy) {
  const group = new THREE.Group();
  group.name = 'outer-lamps';
  for (const [x, z, side] of outerLampSpots()) {
    if (occupancy && !occupancy.free(x - 0.6, x + 0.6, z - 0.6, z + 0.6)) continue;
    occupancy?.mark(x - 0.6, x + 0.6, z - 0.6, z + 0.6);
    const lamp = createStreetLamp(factory, -side);
    lamp.position.set(x, 0, z);
    group.add(lamp);
    (factory.lampHeads ||= []).push(new THREE.Vector3(x - side * 2.22, 8.34, z));
  }
  scene.add(group);
  return group;
}
