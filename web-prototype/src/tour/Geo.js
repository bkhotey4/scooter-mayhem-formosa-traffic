// Zoom 14 is the highest Shortbread zoom. Coordinates stay in fractional XYZ
// tiles. Only the small, camera-relative neighbourhood goes to the GPU.
export const N = 2 ** 14;
export const DEG = Math.PI / 180;
export const starts = [
  ['台北・東區',25.04165,121.5526], ['台南・中西區',22.9921,120.2026],
  ['高雄・美麗島',22.6314,120.301], ['台中・中區',24.1396,120.6836],
  ['基隆・港邊',25.1308,121.7414], ['新北・板橋',25.0141,121.4638],
  ['桃園・站前',24.9902,121.3129], ['新竹市・東門',24.8037,120.9691],
  ['新竹縣・竹北',24.8275,121.014], ['苗栗・市區',24.5617,120.821],
  ['彰化・站前',24.0805,120.5394], ['南投・市區',23.9099,120.684],
  ['雲林・斗六',23.709,120.541], ['嘉義市・噴水圓環',23.4795,120.4498],
  ['嘉義縣・太保',23.459,120.293], ['屏東・市區',22.67,120.488],
  ['宜蘭・市區',24.755,121.754], ['花蓮・市區',23.977,121.607],
  ['台東・市區',22.754,121.15], ['澎湖・馬公',23.566,119.569],
  ['金門・金城',24.433,118.318], ['連江・南竿',26.159,119.952]
];

export function project(lat, lng) {
  return { x: (lng + 180) / 360 * N, z: (1 - Math.asinh(Math.tan(lat * DEG)) / Math.PI) * N / 2 };
}
export function unproject({ x, z }) {
  return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * z / N))) / DEG, lng: x / N * 360 - 180 };
}
export function metres(p) {
  return 40075016.686 * Math.cos(unproject(p).lat * DEG) / N;
}
export function bearing(heading) {
  return ((180 - heading / DEG) % 360 + 360) % 360;
}
export function inRegion(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 21.7 && lat <= 26.5 && lng >= 118.05 && lng <= 122.15;
}
export function visibleTiles(p, radius) {
  const d = radius / metres(p), result = [];
  for (let x = Math.floor(p.x - d); x <= Math.floor(p.x + d); x++) {
    for (let z = Math.floor(p.z - d); z <= Math.floor(p.z + d); z++) result.push({ x, z, key: x + '/' + z });
  }
  return result;
}

// Nearest point on a street, including the ends of cul-de-sacs.
export function nearest(roads, p, limit = Infinity, corridor = null) {
  let hit = null;
  for (const r of roads) {
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z;
    const t = Math.min(1, Math.max(0, ((p.x-r.a.x)*dx + (p.z-r.a.z)*dz) / (dx*dx + dz*dz || 1)));
    const x = r.a.x + dx*t, z = r.a.z + dz*t;
    const distance = Math.hypot(x-p.x, z-p.z);
    // At a junction a side street can be closer yet too narrow to contain p.
    // Only let a road that actually covers p displace another valid hit.
    if (distance < limit && (!corridor || distance*corridor.scale <= r.width/2 + corridor.margin)) {
      limit = distance;
      hit = { x, z, distance, heading: Math.atan2(dx, dz), road: r };
    }
  }
  return hit;
}
