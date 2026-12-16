import { RoadIndex, pointAt, placeStreetEvents } from './RealMapData.js';

// Where the story lives on a real-street district: quest givers and their
// destinations, the walk-in shops, taxi fares, and the real road names the
// script speaks (the script only knows roles such as "main" or "crossS").
//
// `cast` names the real roads that play each role; it comes with the district.
export const TAIPEI_EAST_CAST = {
  city: '台北', town: '東區', region: '台北市',
  roads: {
    // Roles follow how far things are from the shop, not compass points: the
    // first run goes to the nearer cross street so it stays a short ride.
    main: '忠孝東路四段', crossN: '敦化南路一段', crossC: '光復南路', crossS: '延吉街',
    northGate: '仁愛敦南圓環', oldStreet: '仁愛路四段', riverside: '市民大道四段',
    // These three must really meet the cross streets the script pairs them with
    // (market x crossC and crossS, finance x crossN, oldStreet x crossN and crossS).
    finance: '敦化南路一段187巷', market: '光復南路260巷', northBlvd: '市民大道四段', southBlvd: '仁愛路四段',
    westRing: '敦化南路一段', eastRing: '光復南路'
  },
  // The script calls the race's finish the "south end" of the main road; here it runs east.
  targets: { leopard_race: '忠孝東路四段東段（過延吉街）' }
};

const SHOPS = { type: 'shop', count: 30, where: 'pavement', out: 1.5, kinds: ['primary', 'secondary', 'tertiary'] };
const FARES = { type: 'fare', count: 14, where: 'kerb', inset: 0.9, kinds: ['primary', 'secondary', 'tertiary'] };

// roads: the district's ground-level roads (prepared). options: isRoad, isBuilding,
// bounds, start {x, z}, avoid [{x, z}], blocked(x, z).
export function realStoryLayout(roads, cast, { isRoad, isBuilding, bounds, start, avoid = [], blocked = null }) {
  const named = name => roads.filter(r => r.name === name && !r.elevated);
  const inside = (x, z, m = 30) => x > bounds.minX + m && x < bounds.maxX - m && z > bounds.minZ + m && z < bounds.maxZ - m;
  const R = cast.roads;

  // Where two named roads meet, nearest to `near` when they meet more than once
  // (divided avenues do). Falls back to the first road's point closest to `near`.
  const meet = (a, b, near = { x: 0, z: 0 }) => {
    const other = new RoadIndex(named(b));
    let best = null;
    for (const r of named(a)) for (let s = 0; s <= r.len; s += 4) {
      const p = pointAt(r, s);
      if (!inside(p.x, p.z)) continue;
      const hit = other.nearest(p.x, p.z, 6);
      const d = Math.hypot(p.x - near.x, p.z - near.z) + (hit ? 0 : 1e4);
      if (!best || d < best.d) best = { d, x: p.x, z: p.z };
    }
    return best ? { x: best.x, z: best.z } : null;
  };

  // A point on a named road chosen by `score` (highest wins), inside the map.
  const along = (name, score) => {
    let best = null;
    for (const r of named(name)) for (let s = 6; s <= r.len - 6; s += 4) {
      const p = pointAt(r, s);
      if (!inside(p.x, p.z) || !isRoad(p.x, p.z)) continue;
      const v = score(p);
      if (!best || v > best.v) best = { v, road: r, s, x: p.x, z: p.z };
    }
    return best;
  };

  // A quest giver waits at the right-hand kerb of a road, close to `spot`.
  const taken = [...avoid];
  const kerb = (name, spot) => {
    let best = null;
    for (const r of named(name)) for (let s = 10; s <= r.len - 10; s += 3) {
      const p = pointAt(r, s);
      for (const side of r.oneway ? [1] : [1, -1]) {
        const off = side * (r.w / 2 - 0.9), x = p.x - p.dz * off, z = p.z + p.dx * off;
        if (!inside(x, z) || !isRoad(x, z) || isBuilding(x, z)) continue;
        // A real kerb behind them, not the mouth of a side street.
        const out = side * (r.w / 2 + 1.5);
        if (isRoad(p.x - p.dz * out, p.z + p.dx * out)) continue;
        if (taken.some(t => Math.hypot(t.x - x, t.z - z) < 14)) continue;
        const d = Math.hypot(x - spot.x, z - spot.z);
        if (!best || d < best.d) best = { d, x, z };
      }
    }
    if (!best) return null;
    taken.push(best);
    return { x: Math.round(best.x * 10) / 10, z: Math.round(best.z * 10) / 10 };
  };
  const road = pt => (pt ? { x: Math.round(pt.x * 10) / 10, z: Math.round(pt.z * 10) / 10 } : null);

  // The cousin's shop is where every shift starts.
  const shop = { x: start.x, z: start.z };
  const eastEnd = along(R.main, p => p.x);
  const gate = along(R.northGate, p => -Math.hypot(p.x - shop.x, p.z - shop.z)) || along(R.crossN, p => p.z);
  const centre = meet(R.main, R.crossS, shop) || shop;
  const quests = {
    // Ming at the shop sends the first run along the main road to the next big cross street.
    ming_tea: { pos: kerb(R.main, { x: shop.x - 16, z: shop.z }), target: road(centre) },
    // Xiaomei's stand is down that cross street; her runs come back to the shop.
    xiaomei_betelnut: { pos: kerb(R.crossS, { x: centre.x, z: centre.z + 110 }), target: road({ x: shop.x + 10, z: shop.z }) },
    // Ah-Qiang races down the avenue to the roundabout.
    strong_race: { pos: kerb(R.crossN, { x: gate?.x ?? shop.x, z: shop.z - 70 }), target: road(gate) },
    guoshi_wolf: { pos: kerb(R.main, { x: shop.x - 40, z: shop.z }), target: road(meet(R.oldStreet, R.crossS, { x: centre.x, z: bounds.maxZ })) },
    crew_convoy: { pos: kerb(R.crossS, { x: centre.x, z: centre.z - 90 }), target: road(meet(R.riverside, R.crossN, { x: bounds.minX, z: bounds.minZ })) },
    // The out-of-town crew's race runs the main road, west to east past the cross street.
    leopard_race: { pos: kerb(R.main, { x: shop.x - 90, z: shop.z }), target: road(along(R.main, p => -Math.abs(p.x - (centre.x + 110)))), targetName: cast.targets?.leopard_race },
    // The county's own quest (StoryScript COUNTY_SPECIALS): a local person on the
    // old street, a run to where the market street meets the cross street.
    county_special: (to => ({ pos: to && kerb(R.oldStreet, { x: to.x - 60, z: bounds.maxZ }), target: road(to) }))(meet(R.market, R.crossS, shop))
  };
  for (const [id, q] of Object.entries(quests)) if (!q.pos || !q.target) delete quests[id];
  // Where Xiaomei's own story sends the rider (StoryScript's XIAOMEI_ARC `to`).
  const arc = {
    market: road(meet(R.market, R.crossC, { x: bounds.maxX, z: bounds.minZ })),
    finance: road(meet(R.finance, R.crossN, shop)),
    // These two meet at the roundabout, which has its own name: take the nearest point to it.
    oldStreet: road(meet(R.oldStreet, R.crossN, gate || { x: bounds.minX, z: bounds.maxZ }))
  };

  const occupied = [...taken, ...Object.values(quests).map(q => q.target), ...Object.values(arc).filter(Boolean)];
  const spots = placeStreetEvents(roads, { isRoad, isBuilding, bounds, blocked, avoid: occupied, spacing: 30, clear: 14, specs: [SHOPS, FARES] });
  // Of the candidate spots keep the ones nearest the heart of the district,
  // spread out, so shops and fares are met on ordinary rides.
  const heart = { x: (shop.x + centre.x) / 2, z: (shop.z + centre.z) / 2 };
  const nearest = (type, count, gap) => {
    const out = [];
    for (const e of spots.filter(q => q.type === type).sort((a, b) => Math.hypot(a.x - heart.x, a.z - heart.z) - Math.hypot(b.x - heart.x, b.z - heart.z))) {
      if (out.length < count && out.every(o => Math.hypot(o.x - e.x, o.z - e.z) >= gap)) out.push({ x: e.x, z: e.z });
    }
    return out;
  };
  const shops = nearest('shop', 5, 70);
  const pickups = nearest('fare', 3, 150);
  const dest = (name, pt) => (pt ? { name, x: Math.round(pt.x * 10) / 10, z: Math.round(pt.z * 10) / 10 } : null);
  const destinations = [
    dest(`${R.riverside}口`, meet(R.crossS, R.riverside, { x: centre.x, z: bounds.minZ })),
    dest(`${cast.town}商圈`, centre),
    dest(R.oldStreet, meet(R.oldStreet, R.crossC, { x: bounds.maxX, z: bounds.maxZ }) || along(R.oldStreet, p => -Math.abs(p.x))),
    dest('安和路一段', along('安和路一段', p => -Math.hypot(p.x - shop.x, p.z - (shop.z + 200))))
  ].filter(Boolean);

  const places = { id: 'TAIPEI', city: cast.city, town: cast.town, region: cast.region, roads: { ...R } };
  return { places, quests, arc, shops, taxi: { pickups, destinations } };
}

// Every spot the story uses, for keeping parked scooters and street events clear of it.
export function storySpots(layout) {
  return [
    ...Object.values(layout.quests).flatMap(q => [q.pos, q.target]), ...Object.values(layout.arc || {}).filter(Boolean),
    ...layout.shops, ...layout.taxi.pickups, ...layout.taxi.destinations
  ];
}
