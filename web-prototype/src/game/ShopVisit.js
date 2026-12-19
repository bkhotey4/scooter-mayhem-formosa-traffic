// Walking around inside the convenience store. Pure logic in room-local metres:
// +Z runs from the door wall to the fridge wall, heading 0 faces +Z, and a
// positive turn swings left exactly like walking outside.
export const SHOP_ROOM = { halfX: 5, halfZ: 4, height: 3 };
export const SHOP_EYE = 1.62;
export const SHOP_WALK_SPEED = 2.6;
export const SHOP_TURN_RATE = 2.4;
const BODY = 0.32;

// Solid furniture as boxes: { x, z, halfX, halfZ }.
export const SHOP_SOLIDS = [
  { id: 'counter', x: -2.8, z: -2.2, halfX: 1.6, halfZ: 0.4 },
  { id: 'clerk', x: -2.8, z: -3.3, halfX: 1.6, halfZ: 0.7 },
  { id: 'shelfA', x: -1.4, z: 1.1, halfX: 0.45, halfZ: 1.7 },
  { id: 'shelfB', x: 1.4, z: 1.1, halfX: 0.45, halfZ: 1.7 },
  { id: 'fridge', x: 0, z: 3.6, halfX: 5, halfZ: 0.4 },
  { id: 'coffee', x: 4.55, z: 0.6, halfX: 0.45, halfZ: 1.3 },
  { id: 'kiosk', x: 0.4, z: -3.65, halfX: 0.95, halfZ: 0.35 },
  { id: 'bins', x: 4.65, z: -1.5, halfX: 0.3, halfZ: 0.42 }
];
export const SHOP_DOOR = { x: 3, z: -3.3, r: 1.0 };
export const SHOP_COUNTER = { x: -2.8, z: -1.2, r: 1.25 };
export const SHOP_START = { x: 3, z: -3.1, heading: 0 };
export const SHOP_CLERK = { x: -3.0, z: -3.2 };
export const CLERK_BOW_SECONDS = 0.9;
// The convenience store as a room layout. Other walk-in places pass their own to start():
// { halfX, halfZ, solids, door: {x,z,r}, spots: [{id,x,z,r}], start: {x,z,heading} }.
export const SHOP_LAYOUT = { kind: 'shop', halfX: SHOP_ROOM.halfX, halfZ: SHOP_ROOM.halfZ, solids: SHOP_SOLIDS, door: SHOP_DOOR, spots: [{ id: 'counter', ...SHOP_COUNTER }], start: SHOP_START };

function pushOut(p, box) {
  const dx = p.x - box.x, dz = p.z - box.z;
  const ox = box.halfX + BODY - Math.abs(dx), oz = box.halfZ + BODY - Math.abs(dz);
  if (ox <= 0 || oz <= 0) return;
  if (ox < oz) p.x += dx >= 0 ? ox : -ox;
  else p.z += dz >= 0 ? oz : -oz;
}

// "1 急凍結冰水 $50" rows for the counter: the same goods the pop-up sold.
export function counterMenu(items = []) {
  return items.slice(0, 9).map((item, i) => ({ key: String(i + 1), id: item.id, label: item.name, price: item.price, note: item.buff, type: item.type }));
}

export class ShopVisit {
  constructor() {
    this.active = false;
    this.store = null;
    this.room = SHOP_LAYOUT;
    this.x = SHOP_START.x;
    this.z = SHOP_START.z;
    this.heading = SHOP_START.heading;
    this.walked = 0;
  }

  start(store, room = SHOP_LAYOUT) {
    if (this.active || !store) return false;
    this.active = true;
    this.store = store;
    this.room = room;
    this.x = room.start.x;
    this.z = room.start.z;
    this.heading = room.start.heading;
    this.walked = 0;
    return true;
  }

  stop() {
    this.active = false;
    this.store = null;
  }

  // Returns true on the frames a footstep lands (every 0.7 m).
  update(dt, { turn = 0, move = 0 } = {}) {
    if (!this.active) return false;
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.heading += turn * SHOP_TURN_RATE * step;
    const dist = move * SHOP_WALK_SPEED * (move < 0 ? 0.6 : 1) * step;
    const before = { x: this.x, z: this.z };
    this.x += Math.sin(this.heading) * dist;
    this.z += Math.cos(this.heading) * dist;
    for (const box of this.room.solids) pushOut(this, box);
    const limX = this.room.halfX - BODY, limZ = this.room.halfZ - BODY;
    this.x = Math.min(limX, Math.max(-limX, this.x));
    this.z = Math.min(limZ, Math.max(-limZ, this.z));
    const stepsBefore = Math.floor(this.walked / 0.7);
    this.walked += Math.hypot(this.x - before.x, this.z - before.z);
    return Math.floor(this.walked / 0.7) !== stepsBefore;
  }

  // A spot's id ('counter' in the shop), 'door' or null. Leaving needs a step away from the door first,
  // so the player is not asked to leave the moment they come in.
  get zone() {
    if (!this.active) return null;
    for (const spot of this.room.spots) if (Math.hypot(this.x - spot.x, this.z - spot.z) < spot.r) return spot.id;
    const door = this.room.door;
    if (Math.hypot(this.x - door.x, this.z - door.z) < door.r) return 'door';
    return null;
  }

  // Eye position and look target in room-local coordinates.
  pose() {
    return {
      position: [this.x, SHOP_EYE, this.z],
      target: [this.x + Math.sin(this.heading), SHOP_EYE - 0.06, this.z + Math.cos(this.heading)]
    };
  }
}

// How the clerk stands: turned towards the customer (never past the shoulder),
// with a short bow after a sale. `bowLeft` counts down from CLERK_BOW_SECONDS.
export function clerkPose(customer, bowLeft = 0) {
  const want = Math.atan2(customer.x - SHOP_CLERK.x, customer.z - SHOP_CLERK.z);
  const yaw = Math.max(-1.25, Math.min(1.25, want));
  const k = Math.max(0, Math.min(1, bowLeft / CLERK_BOW_SECONDS));
  return { yaw, bow: Math.sin(k * Math.PI) * 0.38 };
}

// The one line of help in the shop panel, worded for keys or for the on-screen buttons.
export function shopHint(where, touch = false) {
  if (where === 'door') return touch ? '🚪 點這裡走出店門' : '🚪 按 E 走出店門';
  return touch ? '用螢幕按鈕走動 · 左手邊櫃台結帳 · 左下「離開店裡」' : 'W/A/S/D 走動 · 左手邊櫃台結帳 · Esc 離開';
}
