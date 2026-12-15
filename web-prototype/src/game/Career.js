// Long-term progression: a persistent wallet + owned gear, and a courier level
// (XP from orders, shifts and daily challenges) that unlocks scooters and outfits.
const SAVE_KEY = 'formosa.career';

export const LEVELS = [
  { level: 1, xp: 0, title: '菜鳥外送猴', unlocks: [] },
  { level: 2, xp: 300, title: '巷弄新手', unlocks: [['outfit', 'hypebeast']] },
  { level: 3, xp: 900, title: '鑽縫小將', unlocks: [['outfit', 'taiwan_uncle']] },
  { level: 4, xp: 1800, title: '西門快遞員', unlocks: [['outfit', 'tech_engineer']] },
  { level: 5, xp: 3000, title: '外送平台紅人', unlocks: [['vehicle', 'vespa']] },
  { level: 6, xp: 4500, title: '北宜過彎王', unlocks: [['outfit', 'temple_rider']] },
  { level: 7, xp: 6300, title: '九天玄女車神', unlocks: [['vehicle', 'gas_tank']] },
  { level: 8, xp: 8400, title: '台北傳說外送員', unlocks: [['vehicle', 'breeze50']] },
  { level: 9, xp: 10800, title: '全台外送天王', unlocks: [['vehicle', 'wolf125']] },
  { level: 10, xp: 13500, title: '福爾摩沙車神', unlocks: [] }
];

// What a delivery, a shift and a challenge are worth.
export const XP = {
  order: stars => 40 + stars * 10,
  specialOrder: 20,          // rush / multi-drop / rival on top of the base
  challenge: 200,
  shift: earnings => Math.max(0, Math.floor(earnings / 10))
};

// Starting gear everyone owns; everything else in these categories is level-gated.
// The first entry of each list is what a new save rides and wears. The line-up is
// wide on purpose: three scooters and three heavy bikes to choose from on day one.
const STARTER = {
  vehicle: ['cygnus', 'haomai', 'many', 'bike_naked', 'bike_sport', 'bike_cruiser'],
  outfit: ['courier']
};
const GATED = ['vehicle', 'outfit'];

export function levelFor(xp) {
  let current = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.xp) current = l;
  return current;
}

export function unlockLevel(category, id) {
  if (STARTER[category]?.includes(id)) return 1;
  const l = LEVELS.find(lv => lv.unlocks.some(([c, i]) => c === category && i === id));
  return l ? l.level : null; // null = not level-gated
}

export class Career {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage;
    const saved = this.read();
    this.xp = saved.xp || 0;
    this.money = saved.money || 0;
    this.owned = saved.owned || {};
    this.equipped = saved.equipped || null;
    this.starterCash = !!saved.starterCash;
    this.onLevelUp = null; // (levelDef, unlockedNames) => void
  }

  read() {
    try { return JSON.parse(this.storage?.getItem(SAVE_KEY)) || {}; } catch (_) { return {}; }
  }

  get level() { return levelFor(this.xp); }

  get next() { return LEVELS.find(l => l.level === this.level.level + 1) || null; }

  // 0..1 progress from the current level to the next.
  get progress() {
    const next = this.next;
    if (!next) return 1;
    return (this.xp - this.level.xp) / (next.xp - this.level.xp);
  }

  isUnlocked(category, id) {
    const need = GATED.includes(category) ? unlockLevel(category, id) : null;
    return need === null || this.level.level >= need;
  }

  // Returns the levels gained by this grant (usually none).
  addXp(amount) {
    if (!(amount > 0)) return [];
    const before = this.level.level;
    this.xp += Math.round(amount);
    const gained = LEVELS.filter(l => l.level > before && l.level <= this.level.level);
    gained.forEach(l => this.onLevelUp?.(l));
    return gained;
  }

  // Push saved state into the shop: purchases, level-gated ownership, equipped gear.
  applyTo(shop) {
    for (const [cat, list] of Object.entries(shop.items)) {
      for (const item of list) {
        if (GATED.includes(cat)) item.owned = this.isUnlocked(cat, item.id);
        else if (this.owned[cat]?.includes(item.id)) item.owned = true;
      }
    }
    const eq = this.equipped || {};
    for (const cat of Object.keys(shop.equipped)) {
      const want = eq[cat];
      const item = want && shop.items[cat]?.find(i => i.id === want);
      if (item?.owned) shop.equipped[cat] = want;
      else if (GATED.includes(cat) && !this.isUnlocked(cat, shop.equipped[cat])) shop.equipped[cat] = STARTER[cat][0];
    }
  }

  // Newly reached levels can unlock gear the shop hasn't marked as owned yet.
  refreshUnlocks(shop) {
    for (const cat of GATED) for (const item of shop.items[cat] || []) item.owned = this.isUnlocked(cat, item.id);
  }

  save(shop, money) {
    this.money = Math.max(0, Math.round(money));
    if (shop) {
      this.owned = {};
      for (const [cat, list] of Object.entries(shop.items)) {
        if (!GATED.includes(cat)) this.owned[cat] = list.filter(i => i.owned && i.cost > 0).map(i => i.id);
      }
      this.equipped = { ...shop.equipped };
    }
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify({
        xp: this.xp, money: this.money, owned: this.owned, equipped: this.equipped, starterCash: this.starterCash
      }));
    } catch (_) {}
  }
}
