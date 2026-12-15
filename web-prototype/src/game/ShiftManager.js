// 外送班表: a timed shift with a clear end, an end-of-shift report, personal bests,
// and a daily challenge (same for everyone on a given date).

export const SHIFT_SECONDS = 8 * 60;
const BEST_KEY = 'formosa.shiftBest';
const DAILY_KEY = 'formosa.dailyDone';

// goal(stats) → current progress number; target is what completes it.
export const DAILY_CHALLENGES = [
  { id: 'rain_rush', title: '西門雨夜', desc: '雨夜路滑，完成 5 單', weather: 'RAIN_NIGHT', target: 5, progress: s => s.orders, reward: 600 },
  { id: 'ice_day', title: '挫冰之日', desc: '只送挫冰，3 單拿到 4 星以上', cargo: 'shaved_ice', target: 3, progress: s => s.goodOrders, reward: 700 },
  { id: 'chain_king', title: '炸街狂人', desc: '單次連段達到 8 招', target: 8, progress: s => s.bestChain, reward: 600 },
  { id: 'domino', title: '骨牌大師', desc: '撞倒 20 台違停機車', target: 20, progress: s => s.knocked, reward: 500 },
  { id: 'egg_safe', title: '雞蛋不能破', desc: '只送雞蛋，完成 4 單', cargo: 'eggs', target: 4, progress: s => s.orders, reward: 700 },
  { id: 'midnight_money', title: '通化深夜', desc: '深夜班賺進 $3000', weather: 'MIDNIGHT', target: 3000, money: true, progress: s => s.earnings, reward: 800 },
  { id: 'five_star', title: '五星好評', desc: '拿到 3 次 5 星評價', target: 3, progress: s => s.fiveStars, reward: 700 }
];

// Shift-clock text: what to do, then how far along (money goals read as $).
export function challengeLabel(ch, progress, done) {
  if (done) return `今日挑戰：${ch.desc} · ✅ 已完成`;
  const fmt = n => (ch.money ? `$${n}` : String(n));
  return `今日挑戰：${ch.desc} · ${fmt(progress)} / ${fmt(ch.target)}`;
}

export function dailyChallengeFor(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return DAILY_CHALLENGES[day % DAILY_CHALLENGES.length];
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Title reflects how the shift was played, most distinctive first.
export function shiftTitle(s) {
  if (s.orders === 0) return '🛋️ 帶薪摸魚仔';
  if (s.knocked >= 15) return '💥 人行道破壞王';
  if (s.bestChain >= 8) return '🔥 炸街之王';
  if (s.orders >= 3 && s.avgStars >= 4.5) return '⭐ 五星好評外送員';
  if (s.fails >= 3) return '📞 客訴專線常客';
  if (s.earnings >= 4000) return '💰 月入十萬外送員';
  if (s.orders >= 6) return '⚡ 爆單收割機';
  return '🛵 認真打工仔';
}

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}

export class ShiftManager {
  constructor({ date = new Date() } = {}) {
    this.challenge = dailyChallengeFor(date);
    this.today = dateKey(date);
    this.active = false;
    this.onEnd = null; // (report) => void
  }

  // startEarnings null = take the baseline on the first on-clock frame, so money
  // handed over before the clock starts (e.g. Ming's $500 in the prologue) doesn't count.
  start(startEarnings = null) {
    this.active = true;
    this.remaining = SHIFT_SECONDS;
    this.startEarnings = startEarnings;
    this.stats = { orders: 0, goodOrders: 0, fiveStars: 0, stars: 0, fails: 0, bestChain: 0, knocked: 0, earnings: 0 };
    this.challengeDone = this.isChallengeDoneToday();
  }

  isChallengeDoneToday() {
    return load(DAILY_KEY, {})[this.today] === this.challenge.id;
  }

  get challengeProgress() {
    // A fine early in the shift can push earnings below the starting wallet; never show a negative.
    return Math.max(0, Math.min(this.challenge.target, this.challenge.progress(this.stats)));
  }

  // Returns the reward if this call completed today's challenge, else 0.
  checkChallenge() {
    if (!this.active || this.challengeDone || this.challengeProgress < this.challenge.target) return 0;
    this.challengeDone = true;
    save(DAILY_KEY, { ...load(DAILY_KEY, {}), [this.today]: this.challenge.id });
    return this.challenge.reward;
  }

  recordOrder(stars, totalEarnings) {
    if (!this.active) return 0;
    this.stats.orders++;
    this.stats.stars += stars;
    if (stars >= 4) this.stats.goodOrders++;
    if (stars >= 5) this.stats.fiveStars++;
    this.stats.earnings = totalEarnings - (this.startEarnings ?? totalEarnings);
    return this.checkChallenge();
  }

  recordFail() { if (this.active) this.stats.fails++; }
  recordKnocked(count) { if (this.active) { this.stats.knocked += count; return this.checkChallenge(); } return 0; }

  // Call every frame while the player is on the clock (delivering). Returns a
  // challenge reward if this frame completed today's challenge.
  update(dt, totalEarnings, chainCount = 0) {
    if (!this.active) return 0;
    if (this.startEarnings === null) this.startEarnings = totalEarnings;
    this.stats.earnings = totalEarnings - this.startEarnings;
    this.stats.bestChain = Math.max(this.stats.bestChain, chainCount);
    const reward = this.checkChallenge();
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining === 0) this.end();
    return reward;
  }

  end() {
    if (!this.active) return null;
    this.active = false;
    const s = this.stats;
    const avgStars = s.orders ? s.stars / s.orders : 0;
    const best = load(BEST_KEY, { earnings: 0, orders: 0, bestChain: 0 });
    const records = {
      earnings: s.earnings > best.earnings,
      orders: s.orders > best.orders,
      bestChain: s.bestChain > best.bestChain
    };
    save(BEST_KEY, {
      earnings: Math.max(best.earnings, s.earnings),
      orders: Math.max(best.orders, s.orders),
      bestChain: Math.max(best.bestChain, s.bestChain)
    });
    const report = {
      ...s,
      avgStars,
      title: shiftTitle({ ...s, avgStars }),
      records,
      best,
      challenge: this.challenge,
      challengeProgress: this.challengeProgress,
      challengeDone: this.challengeDone
    };
    this.onEnd?.(report);
    return report;
  }

  clockText() {
    const t = Math.ceil(this.remaining ?? SHIFT_SECONDS);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }
}
