// Street album: a collection filled by photographing places in photo mode.
// A place counts when it is in front of the lens, well inside the frame and
// close enough to read. Pure logic; main.js projects the points and pays out.
export const ALBUM_REWARD = 150;       // per new place
export const ALBUM_FULL_BONUS = 1500;  // every place photographed
export const ALBUM_RANGE = 70;         // metres from the camera
const KEY = 'formosa.album.v1';

// Places worth a photo: the named landmarks plus the map's badges (station, tower).
export function albumSpots(landmarks = [], pois = []) {
  const spots = landmarks.map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z, y: 3 }));
  pois.forEach((p, i) => spots.push({ id: `poi${i}`, name: p.label, x: p.x, z: p.z, y: p.icon === '🏙️' ? 30 : 5 }));
  return spots.filter(s => s.id && s.name);
}

// ndc: the spot projected by the camera (x, y in -1..1 on screen, z < 1 in front).
export function spotFramed(ndc, distance) {
  return ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 0.7 && Math.abs(ndc.y) < 0.85 && distance <= ALBUM_RANGE;
}

// Of several places in frame, the caption names the one nearest the middle.
export function bestFramed(candidates) {
  return candidates.slice().sort((a, b) => Math.hypot(a.ndc.x, a.ndc.y) - Math.hypot(b.ndc.x, b.ndc.y))[0] || null;
}

export class PhotoAlbum {
  constructor(storage, { key = KEY } = {}) {
    this.storage = storage;
    this.key = key;
    try {
      const saved = JSON.parse(storage?.getItem(key) || '[]');
      this.taken = new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
    } catch { this.taken = new Set(); }
  }

  has(id) { return this.taken.has(id); }
  count(spots) { return spots.filter(s => this.taken.has(s.id)).length; }
  complete(spots) { return spots.length > 0 && this.count(spots) === spots.length; }

  // Adds the places in this shot; returns only the new ones.
  capture(spots) {
    const fresh = spots.filter(s => !this.taken.has(s.id));
    if (!fresh.length) return [];
    for (const s of fresh) this.taken.add(s.id);
    try { this.storage?.setItem(this.key, JSON.stringify([...this.taken])); } catch { /* Session progress still works. */ }
    return fresh;
  }
}

// The caption above the photo bar.
export function albumCaption(spot, taken, count, total) {
  if (!spot) return '';
  return taken ? `📖 ${spot.name}（已收進相簿）` : `✨ 取景中：${spot.name} · 按存圖收進相簿 ${count} / ${total}`;
}

export function albumToast(fresh, count, total, complete) {
  const names = fresh.map(s => s.name).join('、');
  const cash = fresh.length * ALBUM_REWARD + (complete ? ALBUM_FULL_BONUS : 0);
  return complete ? `📸 街頭相簿 ${total} 張全部收齊！+$${cash}` : `📸 收進街頭相簿：${names}（${count} / ${total}）+$${cash}`;
}
