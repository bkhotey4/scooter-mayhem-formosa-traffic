import * as THREE from 'three';
import { OUTER_DISTRICTS, outerDistrictAt } from '../city/OuterDistricts.js';

// 外環挑戰 (named after the picked county): a free-route time trial through the outer districts. The
// player picks their own way between checkpoints, so landmarks that sit across
// some roads never block the run.
export const RING_CHECKPOINTS = [
  { x: 0, z: -540, name: '士林起點' },
  { x: 310, z: -400, name: '南港宵夜街' },
  { x: 210, z: 345, name: '信義商圈' },
  { x: 0, z: 540, name: '木柵山腳' },
  { x: -310, z: 400, name: '三重河岸' },
  { x: -210, z: -300, name: '大稻埕' },
  { x: 0, z: -540, name: '終點' }
];
const TRIGGER_RADIUS = 9;
const BEST_KEY = 'formosa.ringRace.best';
const DISTRICT_KEY = 'formosa.districts.v1';

export function formatLap(seconds) {
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function store() { try { return localStorage; } catch { return null; } }

export class RingRace {
  // checkpoints: start, the stops in order, and the start again as the finish.
  constructor(scene, storage = store(), { checkpoints = RING_CHECKPOINTS, bestKey = BEST_KEY } = {}) {
    this.storage = storage;
    this.checkpoints = checkpoints;
    this.bestKey = bestKey;
    this.active = false;
    this.index = 0;
    this.time = 0;
    this.laps = 0; // laps finished this session; the story's ending waits for one
    this.best = Number(storage?.getItem(bestKey)) || null;
    this.region = '大台北';
    this.onCombo = null;
    this.onMessage = null;

    // One tall light pillar marks the checkpoint to reach; visible over the rooftops.
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: 0.35, depthWrite: false, fog: false });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
    this.beacon = new THREE.Group();
    this.beacon.name = 'ringRaceBeacon';
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 20, 1, true), pillarMat);
    pillar.position.y = 30;
    const ring = new THREE.Mesh(new THREE.RingGeometry(TRIGGER_RADIUS - 1, TRIGGER_RADIUS, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    this.beacon.add(pillar, ring);
    // Drawn even beyond the fog cut-off, so it can always be steered toward.
    this.beacon.traverse(o => { o.frustumCulled = false; });
    this.pillarMat = pillarMat;
    scene.add(this.beacon);
    this.place();

    this.hud = document.createElement('div');
    this.hud.id = 'ring-race-hud';
    this.hud.setAttribute('role', 'status');
    document.body.append(this.hud);
    this.render(null);
  }

  get target() { return this.checkpoints[this.active ? this.index : 0]; }

  place() {
    const t = this.target;
    this.beacon.position.set(t.x, 0, t.z);
    this.pillarMat.color.setHex(this.active ? 0xffb300 : 0x00e676);
  }

  reset() {
    this.active = false;
    this.index = 0;
    this.time = 0;
    this.place();
  }

  // pos: player position, or null while the ride is paused.
  update(dt, pos) {
    if (this.active) this.time += dt;
    if (pos) {
      const t = this.target;
      if (Math.hypot(pos.x - t.x, pos.z - t.z) < TRIGGER_RADIUS) this.reach();
    }
    this.render(pos);
  }

  reach() {
    if (!this.active) {
      this.active = true;
      this.index = 1;
      this.time = 0;
      this.onCheckpoint?.('start', 0, false);
      this.onMessage?.(`${this.region}外環挑戰開始！依序通過 ${this.checkpoints.length - 2} 個檢查點再回到${this.checkpoints[0].name}`);
    } else if (this.index < this.checkpoints.length - 1) {
      const cp = this.checkpoints[this.index];
      this.onCombo?.(`外環檢查點・${cp.name}`, 250);
      this.onCheckpoint?.('checkpoint', this.index, false);
      this.index++;
    } else {
      const lap = this.time;
      this.laps++;
      const record = !this.best || lap < this.best;
      if (record) {
        this.best = lap;
        try { this.storage?.setItem(this.bestKey, String(lap)); } catch { /* best lap stays for this session */ }
      }
      this.onCheckpoint?.('finish', this.index, record);
      this.onCombo?.(record ? '【外環挑戰・新紀錄！】' : '外環挑戰完成', record ? 2500 : 1500);
      this.onMessage?.(`外環挑戰完成：${formatLap(lap)}${record ? '・新紀錄！' : `（最佳 ${formatLap(this.best)}）`}`);
      this.active = false;
      this.index = 0;
    }
    this.place();
  }

  render(pos) {
    const t = this.target;
    const dist = pos ? Math.round(Math.hypot(pos.x - t.x, pos.z - t.z)) : null;
    const best = this.best ? `最佳 ${formatLap(this.best)}` : '尚無紀錄';
    const text = this.active
      ? `🏁 外環挑戰 ${formatLap(this.time)}　下一站 ${t.name}${dist !== null ? ` ${dist} m` : ''}　${best}`
      : `🏁 外環挑戰：到${this.checkpoints[0].name}（綠色光柱）開始${dist !== null ? `　${dist} m` : ''}　${best}`;
    if (text !== this.lastText) { this.hud.textContent = text; this.lastText = text; }
    this.hud.classList.toggle('racing', this.active);
  }
}

// First visit to each outer neighbourhood earns a small stamp, saved locally.
export class DistrictDiscovery {
  // A real district brings its own neighbourhoods: `districts` [{ key, name, sub }],
  // `at(x, z)` -> one of them, its own save `key`, and `home`, the neighbourhood
  // the shift starts in (known from the start, so it is not "discovered").
  constructor(storage = store(), { districts = OUTER_DISTRICTS, at = outerDistrictAt, key = DISTRICT_KEY, home = null, allTitle = '七區全制霸', allText = '外圍七區全部發現' } = {}) {
    this.storage = storage;
    Object.assign(this, { districts, at, key, allTitle, allText });
    try {
      const saved = JSON.parse(storage?.getItem(key) || '[]');
      // Older saves stored the Taipei district names; keep them by key.
      const keys = (Array.isArray(saved) ? saved : []).map(k => districts.find(d => d.key === k || (d.baseName ?? d.name) === k)?.key).filter(Boolean);
      this.found = new Set(keys);
    } catch { this.found = new Set(); }
    if (home) this.found.add(home);
    this.region = '大台北';
    this.onCombo = null;
    this.onMessage = null;
  }
  get total() { return this.districts.length; }
  update(pos) {
    const d = this.at(pos.x, pos.z);
    if (!d || this.found.has(d.key)) return null;
    this.found.add(d.key);
    try { this.storage?.setItem(this.key, JSON.stringify([...this.found])); } catch { /* session only */ }
    const all = this.found.size === this.total;
    this.onCombo?.(all ? `【${this.region}街區通・${this.allTitle}】` : `發現新街區・${d.name}`, all ? 1500 : 300);
    this.onMessage?.(all ? `🎉 ${this.allText}！${this.region}街區通` : `發現新街區：${d.name}（${this.found.size}/${this.total}）・${d.sub}`);
    return d;
  }
}
