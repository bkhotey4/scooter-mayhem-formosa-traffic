// ObservationDeck.js - ride the lift of the county landmark and look over the
// city. Pure camera maths and state; main.js moves the real camera and freezes
// the ride while the view is up.
import { LANDMARK_PLOT, COUNTY_TOWERS } from '../models/CountyLandmarks.js';

export const DECK_RISE_SECONDS = 3;
export const DECK_TURN_SECONDS = 36;   // one full look around
export const DECK_FOG_DENSITY = 0.003;  // thinner haze so the far districts show from up there
const ORBIT_RADIUS = 20;                // camera circles just outside the tower

const ease = t => t * t * (3 - 2 * t);

export function deckHeight(countyId) {
  return (COUNTY_TOWERS[countyId] || COUNTY_TOWERS.TAIPEI).deckY;
}

// site: a viewing deck somewhere else than the county tower (real districts):
// { x, z, deckY, orbit, name }.
export function deckCaption(countyId, site = null) {
  const t = site || COUNTY_TOWERS[countyId] || COUNTY_TOWERS.TAIPEI;
  return `🏙️ ${t.name}觀景台 · 離地 ${Math.round(t.deckY)} 公尺`;
}

export class ObservationDeck {
  constructor() { this.active = false; this.t = 0; this.countyId = 'TAIPEI'; this.turn = 0; }

  start(countyId, site = null) {
    this.active = true;
    this.t = 0;
    this.turn = 0;
    this.site = site;
    this.countyId = COUNTY_TOWERS[countyId] ? countyId : 'TAIPEI';
  }
  stop() { this.active = false; }

  // steer: -1..1 from the left/right keys, to look around faster or back.
  update(dt, steer = 0) {
    if (!this.active) return;
    this.t += dt;
    if (this.t > DECK_RISE_SECONDS) this.turn += dt * (Math.PI * 2 / DECK_TURN_SECONDS) * (1 + 0) + dt * steer * 0.9;
  }

  // Camera pose: { position: [x,y,z], target: [x,y,z] }.
  // Rising: outside the tower, looking at it. Up top: looking out and slightly down, turning slowly.
  pose() {
    const site = this.site, orbit = site?.orbit || ORBIT_RADIUS;
    const top = (site ? site.deckY : deckHeight(this.countyId)) + 3;
    const rise = ease(Math.min(1, this.t / DECK_RISE_SECONDS));
    const y = 4 + (top - 4) * rise;
    // Start on the road side (-X) of the tower.
    const a = -Math.PI / 2 - this.turn; // turns towards the city centre first
    const cx = site ? site.x : LANDMARK_PLOT.x, cz = site ? site.z : LANDMARK_PLOT.z;
    const px = cx + Math.sin(a) * orbit * (2 - rise), pz = cz + Math.cos(a) * orbit * (2 - rise);
    // Blend from "look at the tower" to "look outward over the city".
    const outX = px + Math.sin(a) * 120, outZ = pz + Math.cos(a) * 120, outY = y - 78;
    const inY = y + 6;
    const k = ease(Math.max(0, Math.min(1, (this.t - DECK_RISE_SECONDS * 0.7) / (DECK_RISE_SECONDS * 0.6))));
    return {
      position: [px, y, pz],
      target: [cx + (outX - cx) * k, inY + (outY - inY) * k, cz + (outZ - cz) * k]
    };
  }
}
