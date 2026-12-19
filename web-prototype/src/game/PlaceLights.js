// PlaceLights.js - where the classic city's places throw light on the ground after dark:
// the gas station forecourt, the night-market gateway, the roadside banquet, the station
// forecourt, the tower lift and the little red lamps of the hidden shrines.
// NightLights draws all of them as one instanced, tinted pool mesh. A new place only needs
// a line here (or a push to the list it is given) to be lit at night.
import { SHRINES } from './HiddenShrines.js';
import { SHILIN_ARCH } from '../city/ExplorationWorld.js';
import { TEMPLE_GATE } from './TempleVisit.js';

const COOL_WHITE = 0xe8f1ff, WARM = 0xffc070, AMBER = 0xffa040, SHRINE_RED = 0xff5030;

// Each spot: { x, z, radius (m), color (hex), level (0-1.5) }.
export function classicPlaceLights() {
  const spots = [
    // CPC gas station canopy: the brightest, whitest place on its road.
    { x: 138.8, z: -160, radius: 13, color: COOL_WHITE, level: 1.2 },
    // Night-market gateway over the z=-480 street.
    { x: SHILIN_ARCH.x, z: SHILIN_ARCH.z, radius: 11, color: AMBER, level: 1 },
    // Roadside banquet by the temple: strings of bare bulbs over the round tables.
    { x: 3.4, z: 48, radius: 8, color: WARM, level: 1 },
    // Train station forecourt and the tower's lift lobby.
    { x: 137, z: -85, radius: 9, color: COOL_WHITE, level: 0.8 },
    { x: 149, z: 382.5, radius: 7, color: COOL_WHITE, level: 0.8 },
    // Lantern light spilling from the Mazu temple's open doors onto the forecourt.
    { x: TEMPLE_GATE.x, z: TEMPLE_GATE.z, radius: 7, color: AMBER, level: 1 }
  ];
  // Earth-god shrines keep a small red lamp lit; it also helps find them at night.
  for (const s of SHRINES) spots.push({ x: s.x + s.dx * 1.2, z: s.z + s.dz * 1.2, radius: 3.2, color: SHRINE_RED, level: 0.9 });
  return spots;
}
