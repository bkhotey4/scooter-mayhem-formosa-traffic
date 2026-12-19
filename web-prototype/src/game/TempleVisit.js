// Walking into the Mazu temple's main hall. Pure data and rules; the walking itself is
// ShopVisit with this room layout. Room-local metres: the door is at -Z, the altar at +Z.
export const TEMPLE_ROOM = { halfX: 6, halfZ: 7, height: 5.2 };

export const TEMPLE_SOLIDS = [
  { id: 'altar', x: 0, z: 6.0, halfX: 3.2, halfZ: 1.0 },
  { id: 'offering', x: 0, z: 3.9, halfX: 1.7, halfZ: 0.5 },
  { id: 'burner', x: 0, z: 0.2, halfX: 0.75, halfZ: 0.75 },
  { id: 'guardL', x: -4.6, z: 6.1, halfX: 0.9, halfZ: 0.9 },
  { id: 'guardR', x: 4.6, z: 6.1, halfX: 0.9, halfZ: 0.9 },
  { id: 'fortune', x: 4.4, z: 2.6, halfX: 0.5, halfZ: 0.9 },
  { id: 'lampsL', x: -5.55, z: 1.5, halfX: 0.45, halfZ: 2.4 },
  { id: 'donation', x: -2.9, z: 3.2, halfX: 0.4, halfZ: 0.35 },
  { id: 'drum', x: -4.9, z: -5.6, halfX: 0.8, halfZ: 0.8 },
  { id: 'bell', x: 4.9, z: -5.6, halfX: 0.8, halfZ: 0.8 },
  ...[-1, 1].flatMap(sx => [-2.2, 2.2].map(z => ({ id: 'column', x: sx * 3.4, z, halfX: 0.28, halfZ: 0.28 })))
];
export const TEMPLE_DOOR = { x: 0, z: -6.3, r: 1.3 };
export const TEMPLE_PRAY = { id: 'pray', x: 0, z: 2.5, r: 1.3 };       // kneeling cushions before the offering table
export const TEMPLE_FORTUNE = { id: 'fortune', x: 3.3, z: 2.6, r: 1.1 }; // the fortune-stick stand on the right
export const TEMPLE_START = { x: 0, z: -4.8, heading: 0 };
export const TEMPLE_LAYOUT = {
  kind: 'temple', halfX: TEMPLE_ROOM.halfX, halfZ: TEMPLE_ROOM.halfZ, solids: TEMPLE_SOLIDS, door: TEMPLE_DOOR,
  spots: [TEMPLE_PRAY, TEMPLE_FORTUNE], start: TEMPLE_START
};

// Where on the street the hall is entered from: the forecourt in front of the doors.
export const TEMPLE_GATE = { x: 221.2, z: 96.5, r: 2.2 };
export const FORTUNE_COOLDOWN = 240;   // seconds of play between two draws

// Original verses in the usual four-line shape; the grade decides the red envelope.
export const FORTUNES = [
  { grade: '上上籤', weight: 2, cash: 300, verse: '風平浪靜好行船，一路綠燈到門前。貴人相逢多照應，今朝財喜兩團圓。', read: '大吉。今天接單順、小費多。' },
  { grade: '上吉籤', weight: 4, cash: 150, verse: '雲開月出照街心，車輪轉處有知音。莫嫌路遠多辛苦，一步一步是黃金。', read: '吉。多跑幾趟就有回報。' },
  { grade: '中平籤', weight: 5, cash: 50, verse: '細雨濛濛路未乾，慢行三分保平安。守得本分無煩惱，自有清茶伴晚餐。', read: '平。穩穩騎，不求快。' },
  { grade: '下下籤', weight: 2, cash: 0, verse: '急處爭先易失蹄，紅燈之前莫強馳。且收心火緩緩去，躲過今朝是明師。', read: '小心。今天別搶快，轉彎多看一眼。' }
];

// `roll` in [0, 1). Weighted pick, best grades least likely.
export function drawFortune(roll = Math.random()) {
  const total = FORTUNES.reduce((n, f) => n + f.weight, 0);
  let at = Math.min(Math.max(roll, 0), 0.999999) * total;
  for (const f of FORTUNES) { if (at < f.weight) return f; at -= f.weight; }
  return FORTUNES[FORTUNES.length - 1];
}

// One line of help for the panel.
export function templeHint(zone, touch = false) {
  if (zone === 'door') return touch ? '🚪 點這裡走出廟門' : '🚪 按 E 走出廟門';
  return touch ? '用螢幕按鈕走動 · 正前方拜墊拜拜 · 右手邊籤筒求籤' : 'W/A/S/D 走動 · 正前方拜墊拜拜 · 右手邊籤筒求籤 · Esc 離開';
}

// Seconds until the next draw is allowed (0 = ready). Times are in seconds.
export function fortuneWait(lastAt, now) {
  if (lastAt == null) return 0;
  return Math.max(0, Math.ceil(FORTUNE_COOLDOWN - (now - lastAt)));
}
