// Choosing a real-street district. The original city stays the default; a
// district is picked with ?map=<id> (the start screen has a button for it),
// and its data file is only downloaded when asked for.
const MAPS = {
  'taipei-east': { title: '台北東區', detail: '忠孝東路四段・敦化南路到光復南路', load: () => import('./taipei-east.json') }
};

export function realMapChoice(search = typeof location !== 'undefined' ? location.search : '') {
  const id = new URLSearchParams(search).get('map');
  return id && MAPS[id] ? id : null;
}

export async function loadRealMap(id) {
  if (!id || !MAPS[id]) return null;
  try {
    const mod = await MAPS[id].load();
    return mod.default || mod;
  } catch (e) {
    console.warn('Real-street map could not be loaded; using the original city.', e);
    return null;
  }
}

// The districts a train can go to: [{ id, title }].
export function realMapList() {
  return Object.entries(MAPS).map(([id, m]) => ({ id, title: m.title }));
}

// Taking the train to another map means loading it. What the traveller should
// find on arrival ({ county, from }) is left in the session for the next page.
const ARRIVAL_KEY = 'formosa.arrival';
export function leaveByTrain(mapId, arrival = {}, { storage = globalThis.sessionStorage, go = url => location.assign(url) } = {}) {
  try { storage?.setItem(ARRIVAL_KEY, JSON.stringify({ ...arrival, map: mapId || null })); } catch { /* arrives without a welcome */ }
  go(mapUrl(mapId));
}

// The arrival note left by leaveByTrain, read once. Null unless it is for this map.
export function takeArrival(currentMap = realMapChoice(), storage = globalThis.sessionStorage) {
  try {
    const raw = storage?.getItem(ARRIVAL_KEY);
    if (!raw) return null;
    storage.removeItem(ARRIVAL_KEY);
    const note = JSON.parse(raw);
    return note && typeof note === 'object' && (note.map || null) === (currentMap || null) ? note : null;
  } catch { return null; }
}

export function mapUrl(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('map', id); else url.searchParams.delete('map');
  return url.pathname + url.search;
}

// Start screen: a button to switch between the original city and the district,
// and the OpenStreetMap credit (kept off the riding HUD: here and in the pause menu).
export function setupRealMapEntry(cityData) {
  if (typeof document === 'undefined') return;
  const pills = document.getElementById('county-pills');
  if (!pills) return;
  const real = !!cityData?.real;
  const entry = document.createElement('a');
  entry.id = 'real-map-entry';
  entry.className = 'real-map-entry';
  if (real) {
    entry.href = mapUrl(null);
    entry.innerHTML = '<b>↩ 回到原本的城市</b><small>8 縣市路況、劇情任務與警察追逐</small>';
    // The district is one fixed place: the county choices do not apply here.
    pills.style.setProperty('display', 'none', 'important');
    const card = document.createElement('div');
    card.className = 'real-map-card';
    card.innerHTML = `<b>🗺️ 實景街區試做：${cityData.name}</b><span>${cityData.subtitle}</span>`
      + '<span>道路、路名與建築輪廓依真實街道配置。目前可自由騎乘、外送與鑽車陣；劇情任務、警察與路上事件之後再搬過來。</span>'
      + `<small>地圖資料 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${cityData.attribution}</a>（ODbL）</small>`;
    pills.insertAdjacentElement('afterend', card);
    card.insertAdjacentElement('afterend', entry);
    const label = document.getElementById('selected-map-label');
    if (label) label.textContent = `已選：${cityData.name}（實景街區）`;
    const hud = document.getElementById('current-county');
    if (hud) hud.textContent = `📍 ${cityData.name}`;
    document.body.classList.add('real-map');
    // Pause menu credit.
    const pause = document.querySelector('#pause-modal .pause-col-main') || document.querySelector('#pause-modal .modal-box');
    if (pause) {
      const credit = document.createElement('p');
      credit.className = 'real-map-credit';
      credit.innerHTML = `地圖資料 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${cityData.attribution}</a>`;
      pause.append(credit);
    }
  } else {
    const first = Object.entries(MAPS)[0];
    entry.href = mapUrl(first[0]);
    entry.innerHTML = `<b>🗺️ 實景街區試做：${first[1].title}</b><small>${first[1].detail}・依真實街道配置</small>`;
    pills.insertAdjacentElement('afterend', entry);
  }
}
