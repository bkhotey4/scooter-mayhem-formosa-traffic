// PoliceRadio.js - dispatcher chatter during a pursuit, as subtitles only.
// One line at a time through the subtitle bar; nothing is added to the HUD.

export const RADIO_SPEAKER = '警用無線電';
const MIN_GAP = 6;        // seconds between any two lines
const UPDATE_EVERY = 9;   // seconds between position reports

const pick = (list, rand) => list[Math.floor(rand() * list.length) % list.length];

export const RADIO_LINES = {
  start: [
    road => `各單位注意，${road}有外送機車拒檢，請求支援。`,
    road => `勤務中心呼叫，${road}一台機車加速逃逸，線上警網攔截。`
  ],
  report: [
    (road, dir) => `嫌疑機車目前在${road}，往${dir}逃逸。`,
    (road, dir) => `目標經過${road}，往${dir}，前方路口準備攔查。`,
    (road, dir) => `${road}發現目標，車速很快，往${dir}去了。`
  ],
  losing: [
    () => '目標鑽進巷子了，看不到車，各單位回報位置。',
    () => '跟丟一下，誰還看得到那台外送車？'
  ],
  escaped: [
    () => '目標脫逃，取消攔截，各單位歸建。',
    () => '人跑了，調路口監視器，收隊。'
  ],
  caught: [
    () => '嫌疑機車已攔停，現場處理中，其餘單位恢復巡邏。'
  ]
};

// Compass word for a movement vector. North is -Z, east is +X on this map.
export function headingWord(dx, dz) {
  if (Math.hypot(dx, dz) < 0.5) return '前方';
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? '東' : '西';
  return dz > 0 ? '南' : '北';
}

export class PoliceRadio {
  constructor({ say, rand = Math.random } = {}) {
    this.say = say;
    this.rand = rand;
    this.wasActive = false;
    this.sinceLine = MIN_GAP;
    this.sinceReport = 0;
    this.saidLosing = false;
    this.lastPos = null;
    this.lastRoad = null;
  }

  line(kind, ...args) {
    this.say?.(RADIO_SPEAKER, pick(RADIO_LINES[kind], this.rand)(...args), 3.6);
    this.sinceLine = 0;
  }

  // state: { active, losing, outcome, road, x, z, muted }
  // muted: a phone call or dialog owns the subtitle bar; stay quiet but keep tracking.
  update(dt, state) {
    this.sinceLine += dt;
    const { active, muted } = state;

    if (active && !this.wasActive) {
      this.sinceReport = 0;
      this.saidLosing = false;
      this.lastPos = { x: state.x, z: state.z };
      this.lastRoad = state.road;
      if (!muted) this.line('start', state.road);
    } else if (!active && this.wasActive) {
      if (!muted && (state.outcome === 'escaped' || state.outcome === 'caught')) this.line(state.outcome);
    } else if (active) {
      this.sinceReport += dt;
      if (!state.losing) this.saidLosing = false;
      if (!muted && this.sinceLine >= MIN_GAP) {
        if (state.losing && !this.saidLosing) {
          this.saidLosing = true;
          this.line('losing');
        } else if (!state.losing && (this.sinceReport >= UPDATE_EVERY || (state.road !== this.lastRoad && this.sinceReport >= MIN_GAP))) {
          const dir = headingWord(state.x - this.lastPos.x, state.z - this.lastPos.z);
          this.line('report', state.road, dir);
          this.sinceReport = 0;
          this.lastPos = { x: state.x, z: state.z };
          this.lastRoad = state.road;
        }
      }
    }
    this.wasActive = !!active;
  }
}
