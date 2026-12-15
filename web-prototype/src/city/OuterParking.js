// Rows of parked scooters on the pavements of the outer and back streets,
// worked out from the road list alone (no scene) so it can be tested.
// Scooters stand at the kerb edge of the pavement, across it, in clumps with
// gaps between them, the way a Taiwanese street fills up outside any doorway.
import { isOuterRoad, openStretches } from './RoadMarkings.js';

const KERB = 0.22, INNER = 34, PITCH = 0.74;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// parkedRows(roads) -> [{ x, z, yaw }]; yaw turns the scooter's nose (+z) away from the road.
export function parkedRows(roads, { seed = 20261216, density = 1 } = {}) {
  const rnd = mulberry(seed), out = [];
  for (const road of roads) {
    if (!isOuterRoad(road)) continue;
    const vertical = road.x1 === road.x2, c = vertical ? road.x1 : road.z1, half = road.width / 2;
    for (const [from, to] of openStretches(road, roads)) {
      if (to - from < 14) continue;
      for (const side of [-1, 1]) {
        const across = c + side * (half + KERB + 1.02);
        const yaw = vertical ? side * Math.PI / 2 : (side > 0 ? 0 : Math.PI);
        let s = from + 5 + rnd() * 10;
        while (s < to - 6) {
          const count = 2 + Math.floor(rnd() * rnd() * 11);
          for (let k = 0; k < count && s < to - 5; k++, s += PITCH + rnd() * 0.08) {
            if (rnd() < 0.12) continue;                       // an empty slot in the row
            const x = vertical ? across : s, z = vertical ? s : across;
            if (!vertical && Math.abs(x) <= INNER) continue;  // the inner city dresses its own cross streets
            out.push({ x: x + (vertical ? (rnd() - 0.5) * 0.16 : 0), z: z + (vertical ? 0 : (rnd() - 0.5) * 0.16), yaw: yaw + (rnd() - 0.5) * 0.24 });
          }
          s += (9 + rnd() * 26) / density;
        }
      }
    }
  }
  return out;
}

// streetTrees(roads) -> [{ x, z, seed }]: a tree every 17-24 m in the kerb strip of the wide
// (14 m) outer roads, the two sides staggered, clear of junctions.
export function streetTrees(roads, { seed = 1216 } = {}) {
  const rnd = mulberry(seed), out = [];
  for (const road of roads) {
    if (!isOuterRoad(road) || road.width < 14) continue;
    const vertical = road.x1 === road.x2, c = vertical ? road.x1 : road.z1, half = road.width / 2;
    for (const [from, to] of openStretches(road, roads)) {
      for (const side of [-1, 1]) {
        const across = c + side * (half + KERB + 0.6);
        for (let s = from + 9 + (side > 0 ? 10 : 0) + rnd() * 3; s < to - 9; s += 17 + rnd() * 7) {
          const x = vertical ? across : s, z = vertical ? s : across;
          if (!vertical && Math.abs(x) <= INNER) continue;
          out.push({ x, z, seed: 1 + Math.floor(rnd() * 1e6) });
        }
      }
    }
  }
  return out;
}

// pavementPots(roads) -> [{ x, z, yaw }]: clusters of plant pots against the buildings on the
// narrower outer streets, where residents line the arcade edge with them.
export function pavementPots(roads, { seed = 1217 } = {}) {
  const rnd = mulberry(seed), out = [];
  for (const road of roads) {
    if (!isOuterRoad(road) || road.width >= 14) continue;
    const vertical = road.x1 === road.x2, c = vertical ? road.x1 : road.z1, half = road.width / 2;
    for (const [from, to] of openStretches(road, roads)) {
      for (const side of [-1, 1]) {
        const across = c + side * (half + KERB + 2.2);
        for (let s = from + 8 + rnd() * 16; s < to - 8; s += 9 + rnd() * rnd() * 44) {
          const x = vertical ? across : s, z = vertical ? s : across;
          if (!vertical && Math.abs(x) <= INNER) continue;
          // The pot row runs along local x and its plants face local +z: turn that towards the road.
          out.push({ x, z, yaw: vertical ? -side * Math.PI / 2 : (side > 0 ? Math.PI : 0) });
        }
      }
    }
  }
  return out;
}

// pavementPeople(roads) -> [{ x, z, yaw, seed }]: small groups standing on the outer pavements,
// towards the building side, every 30 to 110 m; yaw turns their front (+z) to the road.
export function pavementPeople(roads, { seed = 1218 } = {}) {
  const rnd = mulberry(seed), out = [];
  for (const road of roads) {
    if (!isOuterRoad(road)) continue;
    const vertical = road.x1 === road.x2, c = vertical ? road.x1 : road.z1, half = road.width / 2;
    for (const [from, to] of openStretches(road, roads)) {
      for (const side of [-1, 1]) {
        const across = c + side * (half + KERB + 1.75);
        for (let s = from + 6 + rnd() * 50; s < to - 6; s += 30 + rnd() * 80) {
          const x = vertical ? across : s, z = vertical ? s : across;
          if (!vertical && Math.abs(x) <= INNER) continue;
          out.push({ x, z, yaw: vertical ? -side * Math.PI / 2 : (side > 0 ? Math.PI : 0), seed: 1 + Math.floor(rnd() * 1e6) });
        }
      }
    }
  }
  return out;
}
