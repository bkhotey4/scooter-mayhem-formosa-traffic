import { ExplorationProgress } from '../city/ExplorationWorld.js';
import { countyPlaces, worldMapLabels } from './CountyPlaces.js';

export class WorldMap {
  constructor(app) {
    this.app = app;
    let storage;
    try { storage = localStorage; } catch { /* Storage can be unavailable. */ }
    this.progress = new ExplorationProgress(storage);
    this.button = document.createElement('button');
    this.button.id = 'btn-world-map';
    this.button.textContent = '全區地圖 · M';
    this.button.setAttribute('aria-haspopup', 'dialog');
    document.getElementById('btn-pause').insertAdjacentElement('afterend', this.button);
    this.dialog = document.createElement('dialog');
    this.dialog.id = 'world-map';
    this.dialog.setAttribute('aria-labelledby', 'world-map-title');
    this.dialog.innerHTML = `<header><div><h2 id="world-map-title">福爾摩沙・街區散策</h2><p>河堤、老街、住宅街與夜市，沿環道繞回起點</p></div><button id="close-world-map" aria-label="關閉全區地圖">關閉 ×</button></header><div class="world-map-body"><canvas width="640" height="760" aria-label="全區道路、玩家方向、外送目的地與探索地標"></canvas><aside><h3>散策手帳</h3><p id="exploration-count"></p><ul id="exploration-list"></ul><p>靠近地標 5 公尺內，自動獲得紀念章。集滿獲得「全區散策家」稱號。</p><p>藍色箭頭：你的位置<br>粉紅圓點：外送目的地<br>金色圓點：已造訪地標</p><p>地圖開啟時，你的騎乘與送單倒數暫停。M 或 Esc 關閉。</p></aside></div>`;
    document.body.append(this.dialog);
    this.canvas = this.dialog.querySelector('canvas');
    this.button.addEventListener('click', () => this.toggle());
    this.dialog.querySelector('#close-world-map').addEventListener('click', () => this.close());
    this.dialog.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
    this.dialog.addEventListener('close', () => { app.mapOpen = false; app.controller.keys = {}; });
    this.toast = document.createElement('div');
    this.toast.id = 'exploration-toast'; this.toast.setAttribute('role', 'status');
    document.body.append(this.toast);
  }
  toggle() {
    if (this.dialog.open) return this.close();
    if (!this.app.running) return;
    this.app.mapOpen = true;
    this.app.controller.keys = {};
    this.app.sound.updateEngine(0, false);
    this.render(); this.dialog.showModal();
  }
  close() {
    this.dialog.close(); this.app.mapOpen = false; this.app.controller.keys = {};
    this.button.focus();
  }
  update(active) {
    if (!active) return;
    const found = this.progress.visit(this.app.controller.position);
    if (!found) return;
    const count = this.progress.visited.size;
    const total = this.app.cityData?.landmarks?.length || 12;
    this.toast.textContent = count === total
      ? `🎉 全區散策大師！${total} 枚紀念章全數收集完成！`
      : `發現 ${found.name} · 紀念章 ${count}/${total}`;
    this.toast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.classList.remove('visible'), 4500);
  }
  render() {
    const { cityData, controller, gameMode } = this.app;
    const county = this.app.countySystem?.currentCounty;
    this.dialog.querySelector('#world-map-title').textContent = `${county?.name || '福爾摩沙'}・街區散策`;
    const visited = this.progress.visited;
    const totalLandmarks = cityData.landmarks.length;
    this.dialog.querySelector('#exploration-count').textContent = visited.size === totalLandmarks
      ? `全區散策大師 · ${totalLandmarks} 處地標全部完成！`
      : `已收集 ${visited.size} / ${totalLandmarks} 枚紀念章`;
    this.dialog.querySelector('#exploration-list').replaceChildren(...cityData.landmarks.map(p => {
      const li = document.createElement('li');
      li.textContent = `${visited.has(p.id) ? '●' : '○'} ${p.name}`;
      return li;
    }));

    const ctx = this.canvas.getContext('2d');
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Dynamic scale to fit expanded bounds (520m x 880m)
    const bounds = cityData.bounds || { minX: -260, maxX: 260, minZ: -440, maxZ: 440 };
    const cityW = bounds.maxX - bounds.minX;
    const cityL = bounds.maxZ - bounds.minZ;
    const scale = Math.min((w - 70) / cityW, (h - 70) / cityL);
    const originX = w / 2 - ((bounds.minX + bounds.maxX) / 2) * scale;
    const originY = h / 2 - ((bounds.minZ + bounds.maxZ) / 2) * scale;
    const point = (x, z) => [originX + x * scale, originY + z * scale];

    // Background base
    ctx.fillStyle = '#142728';
    ctx.fillRect(0, 0, w, h);

    if (cityData.real) this.dialog.querySelector('#world-map-title').textContent = `${cityData.name}・${cityData.subtitle}`;
    // Western Tamsui River (淡水河水岸藍色公路)
    if (!cityData.real) {
    const [riverX1, riverY1] = point(-261, -440);
    const [riverX2, riverY2] = point(-229, 440);
    ctx.fillStyle = '#1b4b59';
    ctx.fillRect(riverX1, riverY1, riverX2 - riverX1, riverY2 - riverY1);
    ctx.save();
    ctx.fillStyle = 'rgba(128, 222, 234, 0.35)';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText([...`${countyPlaces(this.app.countySystem?.currentCounty?.id).river}藍色公路`].join(' '), (riverX1 + riverX2) / 2, h / 2);
    ctx.restore();
    }

    // Parks and building footprints
    ctx.fillStyle = '#2f5a3a';
    for (const p of cityData.parks || []) {
      const [x1, y1] = point(p.minX, p.minZ), [x2, y2] = point(p.maxX, p.maxZ);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    }
    ctx.fillStyle = '#35514e';
    for (const b of cityData.footprints || []) {
      const [x1, y1] = point(b.minX, b.minZ), [x2, y2] = point(b.maxX, b.maxZ);
      ctx.fillRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
    }

    // Road network
    ctx.strokeStyle = '#52726b';
    ctx.lineCap = 'round';
    for (const r of cityData.roads) {
      ctx.lineWidth = cityData.real ? Math.max(1.2, r.width * scale) : Math.max(3, r.width * scale * 0.85);
      ctx.beginPath();
      ctx.moveTo(...point(r.x1, r.z1));
      ctx.lineTo(...point(r.x2, r.z2));
      ctx.stroke();
    }

    // 4 District Badges & Region Labels (Expanded to 9 Major Districts)
    ctx.font = 'bold 12px sans-serif';
    const countyId = this.app.countySystem?.currentCounty?.id || 'TAIPEI';
    const districtLabels = cityData.real ? [] : worldMapLabels(countyId);
    districtLabels.forEach(dl => {
      const [lx, ly] = point(dl.x, dl.z);
      ctx.fillStyle = dl.color;
      ctx.textAlign = 'center';
      ctx.fillText(dl.text, lx, ly);
    });

    // North Compass
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ede2c2';
    ctx.fillText('北 ↑', 20, 28);
    if (cityData.attribution) {
      ctx.font = '11px sans-serif';
      ctx.fillStyle = 'rgba(237, 226, 194, 0.75)';
      ctx.fillText(`地圖資料 ${cityData.attribution}`, 20, h - 12);
    }

    // Active Delivery Route (Glowing dashed GPS line)
    if (gameMode.state === 'DELIVERING' && gameMode.currentTarget) {
      const p = gameMode.currentTarget.pos;
      const [tx, ty] = point(p.x, p.z);
      const [px, py] = point(controller.position.x, controller.position.z);

      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#ff4081';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();

      // Destination target beacon
      ctx.fillStyle = '#ff4081';
      ctx.beginPath();
      ctx.arc(tx, ty, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 12 Exploration Landmarks
    ctx.font = '11px sans-serif';
    for (const p of cityData.landmarks) {
      const [x, y] = point(p.x, p.z);
      const isVisited = visited.has(p.id);
      ctx.fillStyle = isVisited ? '#ffd54f' : '#cfd8dc';
      ctx.beginPath();
      ctx.arc(x, y, isVisited ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isVisited ? '#ffe082' : '#b0bec5';
      ctx.textAlign = p.x < 0 ? 'right' : 'left';
      ctx.fillText(p.name, x + (p.x < 0 ? -9 : 9), y + 3);
    }

    // Shrines already found: small red marks and a tally, never the undiscovered ones.
    const shrines = this.app.mapShrines?.();
    if (shrines) {
      for (const s of shrines.found) {
        const [x, y] = point(s.x, s.z);
        ctx.fillStyle = '#e2574c';
        ctx.strokeStyle = '#ffd9a8';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd9a8';
      ctx.fillText(`🙏 土地公廟 ${shrines.count} / ${shrines.total}`, 20, 46);
    }

    // Station and county landmark: a labelled badge each.
    for (const poi of this.app.mapPois?.() || []) {
      const [x, y] = point(poi.x, poi.z);
      ctx.fillStyle = '#0d2326';
      ctx.strokeStyle = '#7fd6e0';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(poi.icon, x, y + 4);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#9fe8f0';
      ctx.textAlign = 'right';
      ctx.fillText(poi.label, x - 13, y + 4);
    }

    // 大台北外環挑戰 checkpoints
    const race = this.app.ringRace;
    if (race) {
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      (this.app.ringCheckpoints || []).forEach((cp, i, all) => {
        if (i === all.length - 1) return; // finish = start
        const [x, y] = point(cp.x, cp.z);
        const next = race.active ? i === race.index : i === 0;
        ctx.fillStyle = next ? '#ffb300' : '#8d6e3f';
        ctx.beginPath(); ctx.arc(x, y, next ? 9 : 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1b1300';
        ctx.fillText(i === 0 ? '🏁' : String(i), x, y + 4);
      });
    }

    // Player arrow
    const [px, py] = point(controller.position.x, controller.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI - controller.heading);
    ctx.fillStyle = '#00e5ff';
    ctx.strokeStyle = '#05191c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
