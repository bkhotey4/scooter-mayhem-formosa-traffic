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
    // A landscape phone shows the canvas about 230 px wide, where the whole-city view
    // and its labels are unreadable. Zoom in on the rider and the current drop instead.
    const zoom = mapZoom(typeof window !== 'undefined' ? window.innerHeight : 1000);
    // On a desktop the 760 px canvas is shown at about three quarters of its size, which
    // shrinks the 11 px labels. Draw the text a little larger to make up for it.
    const textScale = zoom > 1 ? 1 : mapTextScale(h, typeof window !== 'undefined' ? window.innerHeight : 1200);
    const F = spec => spec.replace(/(\d+)px/, (_, n) => `${Math.round(n * textScale)}px`);
    // Slice of the canvas that is on screen (all of it unless zoomed); labels are nudged to stay inside it.
    // A name that would land on one already drawn is left out (the dots and the list beside the map remain).
    let viewX0 = 0, viewX1 = w, viewY0 = 0;
    const placed = [];
    const label = (text, x, y) => {
      const width = ctx.measureText?.(text)?.width ?? String(text).length * 11, size = parseInt(String(ctx.font ?? '').match(/(\d+)px/)?.[1] || 12, 10);
      const lx = labelX(x, width, ctx.textAlign, viewX0, viewX1);
      const left = lx - (ctx.textAlign === 'center' ? width / 2 : ctx.textAlign === 'right' ? width : 0);
      const box = { x0: left, x1: left + width, y0: y - size, y1: y + size * 0.25 };
      if (reserved.has(text)) { ctx.fillText(text, lx, y); return; }
      if (!labelFits(box, placed)) return;
      placed.push(box);
      if (!reserving) ctx.fillText(text, lx, y);
    };
    // Station and deck names are drawn last but matter most: their room is booked first.
    const reserved = new Set();
    let reserving = false;
    ctx.save();
    if (zoom > 1) {
      const target = gameMode.state === 'DELIVERING' ? gameMode.currentTarget?.pos : null;
      const [fx, fy] = mapFocus(point(controller.position.x, controller.position.z), target ? point(target.x, target.z) : null, w, h, zoom);
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-fx, -fy);
      viewX0 = fx - w / (2 * zoom); viewX1 = fx + w / (2 * zoom); viewY0 = fy - h / (2 * zoom);
    }
    placed.push({ x0: viewX0, x1: viewX0 + 150 / zoom, y0: viewY0, y1: viewY0 + 56 / zoom }); // the "北 ↑" corner
    // Western Tamsui River (淡水河水岸藍色公路)
    if (!cityData.real) {
    const [riverX1, riverY1] = point(-261, -440);
    const [riverX2, riverY2] = point(-229, 440);
    ctx.fillStyle = '#1b4b59';
    ctx.fillRect(riverX1, riverY1, riverX2 - riverX1, riverY2 - riverY1);
    ctx.save();
    ctx.fillStyle = 'rgba(128, 222, 234, 0.35)';
    ctx.font = F('13px sans-serif');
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

    reserving = true;
    ctx.font = F('bold 11px sans-serif');
    ctx.textAlign = 'right';
    for (const poi of this.app.mapPois?.() || []) {
      const [x, y] = point(poi.x, poi.z);
      const before = placed.length;
      label(poi.label, x - 13, y + 4);
      if (placed.length > before) reserved.add(poi.label);
    }
    reserving = false;
    // 4 District Badges & Region Labels (Expanded to 9 Major Districts)
    ctx.font = F('bold 12px sans-serif');
    const countyId = this.app.countySystem?.currentCounty?.id || 'TAIPEI';
    const districtLabels = cityData.real ? [] : worldMapLabels(countyId);
    districtLabels.forEach(dl => {
      const [lx, ly] = point(dl.x, dl.z);
      ctx.fillStyle = dl.color;
      ctx.textAlign = 'center';
      label(dl.text, lx, ly);
    });

    // North Compass
    ctx.font = F('16px sans-serif');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ede2c2';
    ctx.fillText('北 ↑', 20, 28);
    if (cityData.attribution) {
      ctx.font = F('11px sans-serif');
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
    ctx.font = F('11px sans-serif');
    for (const p of cityData.landmarks) {
      const [x, y] = point(p.x, p.z);
      const isVisited = visited.has(p.id);
      ctx.fillStyle = isVisited ? '#ffd54f' : '#cfd8dc';
      ctx.beginPath();
      ctx.arc(x, y, isVisited ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isVisited ? '#ffe082' : '#b0bec5';
      ctx.textAlign = p.x < 0 ? 'right' : 'left';
      label(p.name, x + (p.x < 0 ? -9 : 9), y + 3);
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
      ctx.font = F('bold 12px sans-serif');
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
      ctx.font = F('12px sans-serif');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(poi.icon, x, y + 4);
      ctx.font = F('bold 11px sans-serif');
      ctx.fillStyle = '#9fe8f0';
      ctx.textAlign = 'right';
      label(poi.label, x - 13, y + 4);
    }

    // 大台北外環挑戰 checkpoints
    const race = this.app.ringRace;
    if (race) {
      ctx.font = F('bold 11px sans-serif');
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
    ctx.restore(); // zoom
    if (zoom > 1) {
      ctx.font = `${Math.round(16 * zoom)}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ede2c2';
      ctx.fillText('北 ↑', 20, 16 * zoom + 12);
    }
  }
}

// How much larger map text is drawn so it reads at its intended size: the canvas is
// `canvasHeight` px tall but CSS shows it no taller than 74% of the viewport.
export function mapTextScale(canvasHeight, viewportHeight) {
  return Math.min(1.25, Math.max(1, canvasHeight / (viewportHeight * 0.74)));
}

// Screens this short (landscape phones) get a close-up instead of the whole city.
export function mapZoom(viewportHeight) {
  return viewportHeight <= 500 ? 2.4 : 1;
}

// Canvas point the close-up is centred on: between the rider and the drop when both
// fit, otherwise the rider with the view shifted towards the drop. Kept inside the map.
export function mapFocus(player, target, w, h, zoom) {
  let [fx, fy] = player;
  if (target) {
    const dx = target[0] - player[0], dy = target[1] - player[1];
    const d = Math.hypot(dx, dy);
    const reach = Math.min(w, h) / zoom * 0.4; // half-view minus a margin
    const t = d <= reach * 2 ? 0.5 : (reach * 0.7) / d;
    fx += dx * t; fy += dy * t;
  }
  const hw = w / (2 * zoom), hh = h / (2 * zoom);
  return [Math.min(w - hw, Math.max(hw, fx)), Math.min(h - hh, Math.max(hh, fy))];
}

// Where to anchor a label so text that straddles the edge of the visible slice [x0, x1]
// is pulled fully inside it. Text that is wholly off screen is left where it is.
export function labelX(x, width, align, x0, x1, pad = 4) {
  const lead = align === 'center' ? width / 2 : align === 'right' ? width : 0;
  const left = x - lead, right = left + width;
  if (right <= x0 || left >= x1 || width + pad * 2 >= x1 - x0) return x;
  if (left < x0 + pad) return x0 + pad + lead;
  if (right > x1 - pad) return x1 - pad - width + lead;
  return x;
}

// True when `box` ({x0,x1,y0,y1}) overlaps none of the boxes already placed.
export function labelFits(box, placed, gap = 2) {
  return !placed.some(o => box.x0 < o.x1 + gap && o.x0 < box.x1 + gap && box.y0 < o.y1 + gap && o.y0 < box.y1 + gap);
}
