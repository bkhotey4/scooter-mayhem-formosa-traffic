// RoadsideEvents.js - things that just happen by the road while you ride: someone
// waves from the kerb, and it is up to the rider whether to stop. Nothing is lost
// by riding past. One event at a time, a long pause between them, no HUD box:
// a marker in the world, one subtitle line when close, a dot on the radar.
import * as THREE from 'three';
import { ColorParts } from '../models/ColorMerge.js';
import { crowdPersonGeometry } from '../models/PeopleModels.js';

// stop: pull up beside them and wait a moment. chase: the hen bolts down the road.
export const ROADSIDE_KINDS = [
  { id: 'breakdown', who: '拋錨騎士', icon: '🛵', reward: 180, shirt: 0x3f7fbf,
    hail: '「歹勢！我車發不動，可以停一下幫我推嗎？」',
    thanks: '「發動了！感恩啦，這點請你喝飲料。」', toast: '幫忙推車' },
  { id: 'tourist', who: '迷路的觀光客', icon: '🧳', reward: 120, shirt: 0xf2c94c,
    hail: '「不好意思！可以停一下嗎？我找不到路…」',
    thanks: '「原來在那邊！謝謝你，台灣人真的好熱情。」', toast: '幫忙指路' },
  { id: 'chicken', who: '雞販', icon: '🐔', reward: 260, shirt: 0xd9534f, chase: true,
    hail: '「夭壽喔！我的土雞跑了，少年欸幫我追！」',
    thanks: '「抓到了！這隻差點變放山雞，謝啦！」', toast: '追回土雞',
    lost: '「唉，跑掉了…算了，牠自由了。」' },
  // carry: stop to take the bag, then bring it to someone a few streets away.
  { id: 'lunchbox', who: '便當店阿姨', icon: '🍱', reward: 320, shirt: 0x7cb342, carry: true, to: '工地的阿榮',
    hail: '「少年欸！停一下，幫阿姨一個忙好不好？」',
    ask: '「我兒子便當忘了帶，就在前面工地，拜託順路送一下！」',
    thanks: '「便當！我媽叫你送的喔？歹勢啦，這給你。」', toast: '送到便當',
    lost: '「午休都過了…算了，我去買超商。」' },
  { id: 'veggies', who: '賣菜阿嬤', icon: '🥬', reward: 300, shirt: 0x8e6bbf, carry: true, to: '阿嬤的老鄰居',
    hail: '「帥哥！來一下，阿嬤拜託你一件事。」',
    ask: '「這袋菜幫我拿給老鄰居，她腳不方便。不遠啦！」',
    thanks: '「唉唷，還麻煩你跑一趟！這個紅包拿去喝涼的。」', toast: '送到青菜',
    lost: '「等不到菜，我先去市場買了啦。」' }
];

export const FIRST_DELAY = 40;     // seconds of riding before the first one
export const GAP_MIN = 60, GAP_MAX = 120;
export const SPOT_MIN = 60, SPOT_MAX = 130; // metres from the rider when it appears
export const HAIL_RANGE = 38;
export const STOP_RANGE = 5.5, STOP_KMH = 5, STOP_SECONDS = 1;
export const BOLT_RANGE = 24, CATCH_RANGE = 2.6, CHASE_SECONDS = 30;
export const WAIT_SECONDS = 90, GIVE_UP_RANGE = 230;
export const HURRY_SECONDS = 15;
export const CARRY_MIN = 110, CARRY_MAX = 220, DROP_RANGE = 6;
// Time for a carry: a lawful 40 km/h along a route up to twice the straight line, plus slack.
export const carrySeconds = (meters) => Math.round(25 + meters * 2 / 11);
const HEN_FAST = 8.4, HEN_TIRED = 5.2, HEN_TIRES_AFTER = 10; // m/s: a scooter catches it, a walker does not

function roadFrame(r) {
  const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1) || 1;
  const ax = (r.x2 - r.x1) / len, az = (r.z2 - r.z1) / len;
  return { len, ax, az, nx: -az, nz: ax };
}

// Is the point on the carriageway of any of these roads?
export function onCarriageway(roads, x, z) {
  return roads.some(r => {
    const f = roadFrame(r), dx = x - r.x1, dz = z - r.z1;
    const s = dx * f.ax + dz * f.az;
    return s > -r.width / 2 && s < f.len + r.width / 2 && Math.abs(dx * f.nx + dz * f.nz) < r.width / 2;
  });
}

// A place at the kerb of a nearby road, preferably ahead of the rider. Junction mouths
// and spots inside something solid (isBlocked) are rejected. Returns null when none fits.
export function pickSpot(roads, pos, heading, rng = Math.random, { isBlocked, min = SPOT_MIN, max = SPOT_MAX, anyDirection = false } = {}) {
  const near = roads.filter(r => (r.width || 0) >= 6
    && Math.min(r.x1, r.x2) - pos.x < max && pos.x - Math.max(r.x1, r.x2) < max
    && Math.min(r.z1, r.z2) - pos.z < max && pos.z - Math.max(r.z1, r.z2) < max);
  if (!near.length) return null;
  const hx = Math.sin(heading), hz = Math.cos(heading);
  for (let i = 0; i < 40; i++) {
    const road = near[Math.floor(rng() * near.length) % near.length];
    const f = roadFrame(road);
    if (f.len < 30) continue;
    // Along the stretch of this road that is within reach, not anywhere on a kilometre of it.
    const at = (pos.x - road.x1) * f.ax + (pos.z - road.z1) * f.az;
    const lo = Math.max(12, at - max), hi = Math.min(f.len - 12, at + max);
    if (hi <= lo) continue;
    const s = lo + rng() * (hi - lo), side = rng() < 0.5 ? -1 : 1;
    const off = road.width / 2 + 0.7;
    const x = road.x1 + f.ax * s + f.nx * off * side, z = road.z1 + f.az * s + f.nz * off * side;
    const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz);
    if (d < min || d > max) continue;
    if (!anyDirection && i < 28 && dx * hx + dz * hz < 0) continue; // behind the rider: only as a last resort
    if (onCarriageway(near, x, z) || isBlocked?.(x, z)) continue;
    return { x, z, road, s, side, off, ax: f.ax, az: f.az, nx: -f.nx * side, nz: -f.nz * side, len: f.len };
  }
  return null;
}

export class RoadsideEvents {
  // on(type, event): 'spawn' | 'hail' | 'bolt' | 'carry' | 'done' | 'lost' | 'gone'
  constructor({ roads, rng = Math.random, isBlocked, on } = {}) {
    this.roads = roads || [];
    this.rng = rng;
    this.isBlocked = isBlocked;
    this.on = on || (() => {});
    this.event = null;
    this.cooldown = FIRST_DELAY;
    this.helped = 0;
    this.lastKind = null;
  }

  // The order clock waits during a chase, like any other side job.
  get holding() { return this.event?.state === 'chase' || this.event?.state === 'carry'; }
  // Where the rider should be heading now, for the radar: the person, the hen or the drop.
  get target() {
    const e = this.event;
    return !e ? null : e.state === 'chase' ? e.hen : e.state === 'carry' ? e.drop : e;
  }

  end(type) {
    const e = this.event;
    this.event = null;
    this.cooldown = GAP_MIN + this.rng() * (GAP_MAX - GAP_MIN);
    if (type === 'done') this.helped += 1;
    this.on(type, e);
  }

  spawn(pos, heading, kindId) {
    const spot = pickSpot(this.roads, pos, heading, this.rng, this);
    if (!spot) return null;
    const pool = ROADSIDE_KINDS.filter(k => (kindId ? k.id === kindId : k.id !== this.lastKind));
    const kind = pool[Math.floor(this.rng() * pool.length) % pool.length];
    this.lastKind = kind.id;
    this.event = { ...spot, kind, state: 'waiting', hailed: false, dwell: 0, wait: WAIT_SECONDS, hen: { x: spot.x, z: spot.z, heading: 0 } };
    this.on('spawn', this.event);
    return this.event;
  }

  // busy: something else owns the rider's attention (side job, chase, race, call...).
  update(dt, { pos, heading = 0, speedKmh = 0, busy = false }) {
    const e = this.event;
    if (!e) {
      if (busy) return;
      this.cooldown -= dt;
      if (this.cooldown <= 0 && !this.spawn(pos, heading)) this.cooldown = 5;
      return;
    }
    const dist = Math.hypot(e.x - pos.x, e.z - pos.z);
    if (e.state === 'waiting') {
      if (dist > HAIL_RANGE) e.wait -= dt;
      if (e.wait <= 0 || dist > GIVE_UP_RANGE) return this.end('gone');
      if (busy) return;
      if (!e.hailed && dist < HAIL_RANGE) { e.hailed = true; this.on('hail', e); }
      if (e.kind.chase) {
        if (dist < BOLT_RANGE) this.bolt(e, pos);
      } else {
        e.dwell = dist < STOP_RANGE && speedKmh < STOP_KMH ? e.dwell + dt : 0;
        if (e.dwell >= STOP_SECONDS) {
          if (e.kind.carry && this.startCarry(e)) return;
          this.end('done');
        }
      }
      return;
    }
    if (e.state === 'carry') {
      const before = e.left;
      e.left -= dt;
      if (before > HURRY_SECONDS && e.left <= HURRY_SECONDS) this.on('hurry', e);
      if (Math.hypot(e.drop.x - pos.x, e.drop.z - pos.z) < DROP_RANGE) return this.end('done');
      if (e.left <= 0) return this.end('lost');
      return;
    }
    // chase
    e.chase += dt;
    const speed = e.chase > HEN_TIRES_AFTER ? HEN_TIRED : HEN_FAST;
    e.hs = Math.max(4, Math.min(e.len - 4, e.hs + e.dir * speed * dt));
    // It swerves across the carriageway, never onto the pavement.
    const reach = Math.max(0.5, e.road.width / 2 - 1.4);
    const want = Math.sin(e.chase * 1.7) * reach;
    e.lat += (want - e.lat) * Math.min(1, dt * 1.5);
    const px = e.hen.x, pz = e.hen.z;
    e.hen.x = e.road.x1 + e.ax * e.hs - e.nx * e.lat;
    e.hen.z = e.road.z1 + e.az * e.hs - e.nz * e.lat;
    if (Math.hypot(e.hen.x - px, e.hen.z - pz) > 1e-4) e.hen.heading = Math.atan2(e.hen.x - px, e.hen.z - pz);
    if (Math.hypot(e.hen.x - pos.x, e.hen.z - pos.z) < CATCH_RANGE) return this.end('done');
    if (e.chase >= CHASE_SECONDS) return this.end('lost');
  }

  // The second half of a carry: someone waiting at another kerb. False when no place fits
  // (the favour then simply counts as done on the spot).
  startCarry(e) {
    const drop = pickSpot(this.roads, e, 0, this.rng, { isBlocked: this.isBlocked, min: CARRY_MIN, max: CARRY_MAX, anyDirection: true });
    if (!drop) return false;
    e.state = 'carry';
    e.drop = drop;
    e.meters = Math.hypot(drop.x - e.x, drop.z - e.z);
    e.left = e.limit = carrySeconds(e.meters);
    this.on('carry', e);
    return true;
  }

  bolt(e, pos) {
    e.state = 'chase';
    e.chase = 0;
    e.hs = e.s;
    e.lat = -e.off; // starts at the kerb where the seller stands (nx points to the road centre)
    // Away from the rider along the road.
    e.dir = (e.x - pos.x) * e.ax + (e.z - pos.z) * e.az >= 0 ? 1 : -1;
    this.on('bolt', e);
  }
}

export function roadsideToast(kind, helped) {
  return `${kind.icon} ${kind.toast} +$${kind.reward}${helped > 1 ? `（今天第 ${helped} 件好事）` : ''}`;
}

function henGeometry() {
  const p = new ColorParts();
  p.add(new THREE.SphereGeometry(0.2, 8, 6), 0x8a4b22, 0, 0.3, 0);
  p.add(new THREE.SphereGeometry(0.1, 7, 5), 0x9a5628, 0, 0.5, 0.17);
  p.add(new THREE.ConeGeometry(0.035, 0.1, 5), 0xf2a81d, 0, 0.49, 0.29, Math.PI / 2);
  p.box(0.03, 0.07, 0.1, 0xc62828, 0, 0.61, 0.17);
  p.box(0.05, 0.2, 0.16, 0x5c2f14, 0, 0.42, -0.2, 0.6);
  for (const x of [-0.07, 0.07]) p.cyl(0.015, 0.015, 0.16, 0xf2a81d, x, 0.08, 0, 5);
  return p.geometry();
}

function strandedScooterGeometry() {
  const p = new ColorParts();
  for (const z of [-0.62, 0.62]) p.cyl(0.24, 0.24, 0.12, 0x1b1b1d, 0, 0.24, z, 14, 0, 0, Math.PI / 2);
  p.box(0.34, 0.16, 1.0, 0x2f6f8f, 0, 0.36, 0);
  p.box(0.36, 0.36, 0.62, 0x2f6f8f, 0, 0.6, -0.32);
  p.box(0.3, 0.1, 0.6, 0x1f1f22, 0, 0.82, -0.3);
  p.box(0.3, 0.62, 0.1, 0x2f6f8f, 0, 0.72, 0.5, -0.25);
  p.box(0.56, 0.05, 0.05, 0x333336, 0, 1.06, 0.42);
  p.box(0.14, 0.1, 0.05, 0xffb300, 0, 0.7, -0.66); // hazard lamp
  return p.geometry();
}

// The world side: one waving figure, its prop and a bobbing marker. A few draw calls,
// and only while an event exists.
export class RoadsideView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'roadside-event';
    this.group.visible = false;
    const lit = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const g = crowdPersonGeometry();
    this.shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8 });
    this.person = new THREE.Group();
    this.person.add(new THREE.Mesh(g.shirt, this.shirtMat), new THREE.Mesh(g.rest, lit()));
    this.scooter = new THREE.Mesh(strandedScooterGeometry(), lit());
    this.scooter.position.set(0.9, 0, 0.5);
    this.scooter.rotation.y = Math.PI / 2;
    this.hen = new THREE.Mesh(henGeometry(), lit());
    // The marker says "something is here" from down the street.
    this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.4),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, fog: false }));
    this.marker.name = 'roadside-marker';
    this.group.add(this.person, this.scooter, this.marker);
    for (const m of [...this.person.children, this.scooter, this.hen]) m.castShadow = true;
    scene.add(this.group, this.hen);
    this.hen.visible = false;
    this.t = 0;
  }

  show(e) {
    this.group.position.set(e.x, 0, e.z);
    this.group.rotation.y = Math.atan2(e.nx, e.nz); // facing the road
    this.shirtMat.color.setHex(e.kind.shirt);
    this.scooter.visible = e.kind.id === 'breakdown';
    this.group.visible = true;
    this.hen.visible = !!e.kind.chase;
    this.hen.position.set(e.x + e.nx * 0.8, 0, e.z + e.nz * 0.8);
    this.marker.visible = true;
    this.marker.scale.setScalar(1);
    this.markerHost = e.kind.chase ? null : this.group;
  }

  // The carry's second half: the same figure now stands for whoever waits at the drop.
  showDrop(e) {
    this.group.position.set(e.drop.x, 0, e.drop.z);
    this.group.rotation.y = Math.atan2(e.drop.nx, e.drop.nz);
    this.shirtMat.color.setHex(0xf5f5f0);
    this.scooter.visible = false;
  }

  hide() { this.group.visible = false; this.hen.visible = false; }

  update(dt, e) {
    if (!e) return;
    this.t += dt;
    this.person.rotation.z = Math.sin(this.t * 6) * 0.06; // waving sway
    const chase = e.state === 'chase';
    if (chase) {
      this.hen.position.set(e.hen.x, Math.abs(Math.sin(this.t * 14)) * 0.12, e.hen.z);
      this.hen.rotation.y = e.hen.heading;
      // The marker follows the hen once it runs.
      this.marker.position.set(e.hen.x - e.x, 1.4 + Math.sin(this.t * 3) * 0.12, e.hen.z - e.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.group.rotation.y);
    } else {
      const far = e.state === 'carry'; // bigger and higher, to be picked out from down the street
      this.marker.scale.setScalar(far ? 2 : 1);
      this.marker.position.set(0, (far ? 3.4 : 2.35) + Math.sin(this.t * 3) * 0.12, 0);
    }
    this.marker.rotation.y += dt * 2;
  }
}
