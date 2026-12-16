import { RIVAL_LINES } from './StoryScript.js';

// Order variety: each type changes how a delivery plays, not just its payout.
export const ORDER_TYPES = {
  normal: { id: 'normal', badge: '📦', label: '一般單', time: 65, desc: '' },
  rush: { id: 'rush', badge: '⚡', label: '急件', time: 38, desc: '時間只剩一半，品質小費 ×2' },
  multi: { id: 'multi', badge: '📍', label: '多點配送', time: 95, stops: 2, bonus: 300, stopTimeBonus: 15, desc: '一次兩站，全部送達加碼 $300' },
  rival: { id: 'rival', badge: '🏁', label: '搶單', time: 65, bonus: 400, desc: '對手外送員也接了這單，先到先贏 +$400' }
};

// Seconds on the clock for an order whose street route is `meters` long. Short orders keep the
// type's own time; longer ones get what a rider averaging CLOCK_PACE m/s needs (the old fixed
// 65 s could not be met on the 900 m+ orders even flat out in a straight line).
export const CLOCK_PACE = { normal: 7, rush: 9.5, multi: 7, rival: 7 };
export const CLOCK_LEAD = { normal: 20, rush: 12, multi: 25, rival: 20 };
export function orderClock(type, meters = 0) {
  const pace = CLOCK_PACE[type.id] || 7, lead = CLOCK_LEAD[type.id] ?? 20;
  return Math.round(Math.max(type.time, lead + Math.max(0, meters) / pace));
}

const WEIGHTS = [['normal', 50], ['rush', 20], ['multi', 15], ['rival', 15]];

// The first order of a run is always a plain one so new players learn the basics.
export function rollOrderType(orderNumber, rng = Math.random) {
  if (orderNumber < 1) return ORDER_TYPES.normal;
  const total = WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [id, w] of WEIGHTS) {
    if ((roll -= w) < 0) return ORDER_TYPES[id];
  }
  return ORDER_TYPES.normal;
}

// Rival courier: an abstract racer with an ETA. Path factor approximates the
// street grid vs. straight-line distance; the head start keeps it beatable.
export const RIVAL_SPEED = 11; // m/s, a bit under a committed player's average
// `routeMeters` is the street route when the app knows it. The straight-line guess (x1.4) was
// far off on some legs: one 479 m ride is only 141 m as the crow flies, so the rival "arrived"
// in 22 s. The route pace keeps the usual difficulty (most legs are about 1.3x the straight line).
export const RIVAL_ROUTE_SPEED = RIVAL_SPEED * 1.3 / 1.4;
// Seconds the rival gives away. The rider starts from a standstill and has to stop for the handoff;
// with 4 s a steady 40 km/h rider who obeyed every light lost 9 of the 10 short opening legs
// (150-270 m) and 3 of 10 at 50 km/h, and a lost race fails the order. With 10 s that rider wins
// narrowly and crashes or wrong turns still lose.
export const RIVAL_HEAD_START = 10;
export function rivalEta(distance, routeMeters = 0) {
  if (routeMeters > 0) return routeMeters / RIVAL_ROUTE_SPEED + RIVAL_HEAD_START;
  return (distance * 1.4) / RIVAL_SPEED + RIVAL_HEAD_START;
}

// [rival progress, lines to pick one from]. The rival rides for Ah-Qiang's
// crew, the story's antagonist (StoryScript.js).
export const RIVAL_TAUNTS = [
  [0.5, RIVAL_LINES.early],
  [0.8, RIVAL_LINES.late]
];

// Seconds a taxi fare allows for `meters` of street route. The original city's
// fares (31-269 m) keep their 55 s; a real district's run to nearly a kilometre
// with red lights on the way, which 55 s cannot cover.
export const TAXI_BASE_SECONDS = 55;
export const TAXI_PACE = 8; // m/s, waits at lights included
export function taxiClock(meters = 0) {
  return Math.max(TAXI_BASE_SECONDS, Math.round(20 + (meters > 0 ? meters : 0) / TAXI_PACE));
}
