import * as THREE from 'three';

// One texture holds every facade piece of the real-street district, so all
// the buildings of a map tile draw in a single call. 8 x 8 cells of 256 px:
//   rows 0-3  ground-floor shopfronts (32 shops, one 3.6 m bay each)
//   row  4    flats: tiled wall, window, air conditioner
//   row  5    flats: balcony with iron window cage and laundry
//   row  6    offices: 4 banded concrete, 4 curtain wall
//   row  7    white (roofs), 3 plain back walls, 4 cells of 4 hanging signs each
// A second canvas of the same layout is the night glow (signs, lit windows).
export const CELL = 256, COLS = 8, ROWS = 8;
export const ROW = { shops: 0, flats: 4, balcony: 5, office: 6, misc: 7 };
export const SHOP_COUNT = 32, BLADE_COUNT = 16;

// Invented shop names: everyday trades you would find on a Taipei lane.
const SHOPS = [
  ['阿美鹽酥雞', '#c62828', '#fff59d'], ['大眾機車行', '#1565c0', '#ffffff'], ['巷口早餐店', '#ef6c00', '#fffde7'], ['福記牛肉麵', '#6d1b1b', '#ffe082'],
  ['文青咖啡', '#3e2723', '#efebe9'], ['東區滷味', '#ad1457', '#fff9c4'], ['好鄰居超商', '#00695c', '#ffffff'], ['小林髮廊', '#4a148c', '#f8bbd0'],
  ['金好運彩券', '#f9a825', '#b71c1c'], ['珍香茶行', '#33691e', '#fffde7'], ['老王水電行', '#37474f', '#ffeb3b'], ['佳佳洗衣店', '#0277bd', '#e1f5fe'],
  ['永春中醫', '#4e342e', '#ffecb3'], ['三姊妹服飾', '#d81b60', '#ffffff'], ['幸福牙醫', '#00838f', '#ffffff'], ['東區通訊行', '#283593', '#fff176'],
  ['日日鮮水果', '#2e7d32', '#fff59d'], ['阿嬤豆花', '#8d6e63', '#fff8e1'], ['來來鍋貼', '#bf360c', '#ffffff'], ['黑糖珍珠', '#212121', '#ffb300'],
  ['正忠排骨飯', '#b71c1c', '#ffffff'], ['夾娃娃世界', '#e91e63', '#fff59d'], ['明亮眼鏡行', '#1a237e', '#ffffff'], ['安心藥局', '#1b5e20', '#ffffff'],
  ['巷仔內熱炒', '#e65100', '#fff3e0'], ['寵物美容', '#6a1b9a', '#ffffff'], ['鎖匙刻印', '#455a64', '#fff176'], ['手作麵包坊', '#795548', '#fff8e1'],
  ['居酒屋', '#263238', '#ff8a65'], ['房屋仲介', '#f57f17', '#1a237e'], ['銀樓', '#880e4f', '#ffd54f'], ['補習班', '#0d47a1', '#ffeb3b']
];
const BLADES = [
  ['牙醫', '#00838f', '#fff'], ['按摩', '#6a1b9a', '#ffeb3b'], ['當鋪', '#b71c1c', '#fff'], ['美髮', '#ad1457', '#fff'],
  ['藥局', '#1b5e20', '#fff'], ['補習班', '#0d47a1', '#ffeb3b'], ['卡拉OK', '#212121', '#ff4081'], ['素食', '#33691e', '#fff'],
  ['刻印', '#455a64', '#fff'], ['眼鏡', '#1a237e', '#fff'], ['診所', '#00695c', '#fff'], ['旅社', '#4e342e', '#ffe082'],
  ['火鍋', '#c62828', '#fff59d'], ['洗衣', '#0277bd', '#fff'], ['代書', '#37474f', '#fff'], ['咖啡', '#3e2723', '#ffcc80']
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

// Small square tiles with grout: the look of most Taiwanese apartment walls.
// Drawn near white so the per-building vertex colour decides the tile colour.
function tiles(ctx, x, y, w, h, rand, size = 8) {
  ctx.fillStyle = '#e9e7e2';
  ctx.fillRect(x, y, w, h);
  for (let ty = y; ty < y + h; ty += size) {
    for (let tx = x; tx < x + w; tx += size) {
      const v = 228 + Math.floor(rand() * 22);
      ctx.fillStyle = `rgb(${v},${v},${v - 3})`;
      ctx.fillRect(tx + 1, ty + 1, size - 1, size - 1);
    }
  }
  // Rain streaks under ledges.
  ctx.fillStyle = 'rgba(70,70,60,0.08)';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + rand() * w, y, 2 + rand() * 4, h * (0.3 + rand() * 0.6));
}

function windowPane(ctx, glow, x, y, w, h, rand, lit) {
  ctx.fillStyle = '#5b6468';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#2c3b47'); g.addColorStop(1, '#4b6170');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(210,230,240,0.25)';
  ctx.fillRect(x + 3, y + 3, w * 0.3, h - 6);
  if (rand() < 0.5) { ctx.fillStyle = 'rgba(230,220,190,0.55)'; ctx.fillRect(x, y, w * (0.3 + rand() * 0.3), h); } // curtain
  ctx.fillStyle = '#5b6468';
  ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
  if (lit) { glow.fillStyle = rand() < 0.5 ? '#ffd9a0' : '#dfeaff'; glow.fillRect(x, y, w, h); glow.fillStyle = '#000'; glow.fillRect(x + w / 2 - 1.5, y, 3, h); }
}

function airCon(ctx, x, y) {
  ctx.fillStyle = '#d9dcd6'; ctx.fillRect(x, y, 40, 26);
  ctx.fillStyle = '#9aa09a'; ctx.fillRect(x + 3, y + 3, 24, 20);
  ctx.fillStyle = '#6d736d'; for (let i = 0; i < 5; i++) ctx.fillRect(x + 4, y + 5 + i * 4, 22, 1.5);
  ctx.fillStyle = 'rgba(60,60,50,0.25)'; ctx.fillRect(x + 6, y + 26, 3, 30); // drip stain
}

function flatBay(ctx, glow, x, y, rand, variant) {
  tiles(ctx, x, y, CELL, CELL, rand);
  ctx.fillStyle = '#b9b6ad'; ctx.fillRect(x, y + CELL - 10, CELL, 10);                       // floor slab line
  windowPane(ctx, glow, x + 54, y + 62, 148, 118, rand, variant % 3 === 1);
  ctx.fillStyle = '#a7a59c'; ctx.fillRect(x + 46, y + 184, 164, 9);                           // sill
  if (variant % 2 === 0) airCon(ctx, x + 12 + (variant % 4) * 4, y + 150);
  if (variant === 3 || variant === 6) { ctx.fillStyle = '#7b7f78'; ctx.fillRect(x + 232, y, 7, CELL); } // drain pipe
  if (variant === 5) {                                                                        // potted plants on the sill
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#a0522d'; ctx.fillRect(x + 62 + i * 34, y + 170, 16, 14); ctx.fillStyle = '#3f7a3a'; ctx.beginPath(); ctx.arc(x + 70 + i * 34, y + 164, 12, 0, 7); ctx.fill(); }
  }
}

function balconyBay(ctx, glow, x, y, rand, variant) {
  tiles(ctx, x, y, CELL, CELL, rand, 10);
  ctx.fillStyle = '#b9b6ad'; ctx.fillRect(x, y + CELL - 10, CELL, 10);
  // Recessed balcony with a sliding door behind it.
  ctx.fillStyle = '#39424a'; ctx.fillRect(x + 22, y + 40, 212, 176);
  windowPane(ctx, glow, x + 40, y + 52, 176, 150, rand, variant % 3 === 0);
  // Laundry on a pole.
  if (variant % 2 === 1) {
    ctx.fillStyle = '#cfd4d6'; ctx.fillRect(x + 26, y + 58, 204, 3);
    const cloth = ['#e57373', '#fff', '#64b5f6', '#ffd54f', '#81c784', '#f5f5f5'];
    for (let i = 0; i < 5; i++) { ctx.fillStyle = cloth[Math.floor(rand() * cloth.length)]; ctx.fillRect(x + 36 + i * 38, y + 61, 24 + rand() * 8, 44 + rand() * 30); }
  }
  // Iron window cage (鐵窗) or a solid parapet.
  if (variant < 5) {
    ctx.strokeStyle = variant === 2 ? '#d7d9d4' : '#6c7a78'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 20, y + 38, 216, 180);
    for (let i = 1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x + 20 + i * 24, y + 38); ctx.lineTo(x + 20 + i * 24, y + 218); ctx.stroke(); }
    ctx.lineWidth = 2;
    for (let j = 1; j < 4; j++) { ctx.beginPath(); ctx.moveTo(x + 20, y + 38 + j * 45); ctx.lineTo(x + 236, y + 38 + j * 45); ctx.stroke(); }
  } else {
    tiles(ctx, x + 16, y + 150, 224, 70, rand, 10);
    ctx.fillStyle = '#9b9990'; ctx.fillRect(x + 16, y + 146, 224, 6);
  }
  if (variant === 4 || variant === 7) airCon(ctx, x + 196, y + 186);
}

function officeBay(ctx, glow, x, y, rand, variant) {
  if (variant < 4) {
    // Concrete bands with a ribbon window.
    ctx.fillStyle = '#e4e2dc'; ctx.fillRect(x, y, CELL, CELL);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(90,90,80,${rand() * 0.05})`; ctx.fillRect(x + rand() * CELL, y + rand() * CELL, 30, 3); }
    ctx.fillStyle = '#2f4250'; ctx.fillRect(x, y + 56, CELL, 130);
    const g = ctx.createLinearGradient(x, y + 56, x, y + 186); g.addColorStop(0, 'rgba(160,200,220,0.35)'); g.addColorStop(1, 'rgba(20,40,60,0.2)');
    ctx.fillStyle = g; ctx.fillRect(x, y + 56, CELL, 130);
    ctx.fillStyle = '#c9c7c0'; for (let i = 0; i <= 2; i++) ctx.fillRect(x + i * 127 - 2, y + 56, 5, 130);
    if (variant % 2) { glow.fillStyle = '#8fa3bd'; glow.fillRect(x + 6, y + 60, 118, 122); }
    ctx.fillStyle = '#b5b3ab'; ctx.fillRect(x, y + CELL - 8, CELL, 8);
  } else {
    // Curtain wall.
    const g = ctx.createLinearGradient(x, y, x + CELL, y + CELL); g.addColorStop(0, '#5f8fa8'); g.addColorStop(0.5, '#a9cfe0'); g.addColorStop(1, '#4d7890');
    ctx.fillStyle = g; ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 20 + rand() * 60, y, 40, CELL);
    ctx.fillStyle = '#3c5563';
    for (let i = 0; i <= 2; i++) ctx.fillRect(x + i * 127 - 2, y, 4, CELL);
    ctx.fillRect(x, y + CELL - 6, CELL, 6); ctx.fillRect(x, y + 120, CELL, 3);
    if (variant % 2) { glow.fillStyle = '#6f88a6'; glow.fillRect(x + 4, y + 124, 120, 124); }
  }
}

function shopBay(ctx, glow, x, y, rand, index) {
  const [name, bg, fg] = SHOPS[index % SHOPS.length];
  const kind = index % 4;
  // Arcade (騎樓): a shaded recess behind a tiled column.
  ctx.fillStyle = '#23262a'; ctx.fillRect(x, y, CELL, CELL);
  const depth = ctx.createLinearGradient(x, y + 70, x, y + CELL); depth.addColorStop(0, '#15181b'); depth.addColorStop(1, '#3a3d40');
  ctx.fillStyle = depth; ctx.fillRect(x, y + 70, CELL, CELL - 70);
  // Shop interior behind glass, a rolled-down shutter, or an open front.
  const ix = x + 40, iy = y + 92, iw = 204, ih = 148;
  if (kind === 1) {
    ctx.fillStyle = '#8f979a'; ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#737b7e'; for (let j = 0; j < ih; j += 7) ctx.fillRect(ix, iy + j, iw, 2);
  } else {
    const warm = kind === 0;
    ctx.fillStyle = warm ? '#e8c98f' : '#cfe0e6'; ctx.fillRect(ix, iy, iw, ih);
    glow.fillStyle = warm ? '#ffcf8a' : '#d8ecff'; glow.fillRect(ix, iy, iw, ih);
    // Shelves and goods.
    const goods = ['#d84315', '#f9a825', '#2e7d32', '#1565c0', '#6a1b9a', '#fff', '#5d4037'];
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = 'rgba(60,40,20,0.5)'; ctx.fillRect(ix, iy + 34 + r * 36, iw, 3);
      for (let c = 0; c < 12; c++) { ctx.fillStyle = goods[Math.floor(rand() * goods.length)]; ctx.fillRect(ix + 6 + c * 16.5, iy + 14 + r * 36 + rand() * 6, 11, 20 - rand() * 6); }
    }
    if (kind === 2) { // glass door frames
      ctx.strokeStyle = '#d9dee0'; ctx.lineWidth = 4; ctx.strokeRect(ix + 2, iy + 2, iw - 4, ih - 4);
      ctx.beginPath(); ctx.moveTo(ix + iw / 2, iy); ctx.lineTo(ix + iw / 2, iy + ih); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(ix + 10, iy + 6, 36, ih - 12);
    } else { // a counter or a steaming cart at the front
      ctx.fillStyle = '#b0b4b5'; ctx.fillRect(ix + 20, iy + 92, 120, 56);
      ctx.fillStyle = '#7d8284'; ctx.fillRect(ix + 20, iy + 92, 120, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(ix + 60, iy + 76, 16, 0, 7); ctx.arc(ix + 96, iy + 70, 12, 0, 7); ctx.fill();
    }
  }
  // Floor step.
  ctx.fillStyle = '#8d8a84'; ctx.fillRect(x, y + CELL - 14, CELL, 14);
  ctx.fillStyle = '#a6a39c'; ctx.fillRect(x, y + CELL - 14, CELL, 3);
  // Column.
  tiles(ctx, x, y + 60, 30, CELL - 60, rand, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 30, y + 60, 5, CELL - 60);
  // Sign board across the bay.
  ctx.fillStyle = '#4a4d50'; ctx.fillRect(x, y, CELL, 74);
  ctx.fillStyle = bg; ctx.fillRect(x + 5, y + 7, CELL - 10, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 5, y + 7, CELL - 10, 20);
  glow.fillStyle = bg; glow.fillRect(x + 5, y + 7, CELL - 10, 58);
  const size = Math.min(44, Math.floor(226 / name.length));
  for (const c of [ctx, glow]) {
    c.fillStyle = fg; c.font = `900 ${size}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(name, x + CELL / 2, y + 38);
  }
  // Under-arcade strip light.
  ctx.fillStyle = '#f6f2df'; ctx.fillRect(x + 50, y + 80, 150, 4);
  glow.fillStyle = '#fff6d8'; glow.fillRect(x + 50, y + 80, 150, 4);
}

function backWall(ctx, x, y, rand, variant) {
  ctx.fillStyle = '#dedbd3'; ctx.fillRect(x, y, CELL, CELL);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(80,75,60,${rand() * 0.07})`; ctx.fillRect(x + rand() * CELL, y + rand() * CELL, 4 + rand() * 30, 2 + rand() * 60); }
  ctx.fillStyle = 'rgba(60,60,50,0.18)'; ctx.fillRect(x, y + CELL - 26, CELL, 26);
  if (variant === 1) { ctx.fillStyle = '#7a4b3a'; ctx.fillRect(x + 90, y + 70, 76, 186); ctx.fillStyle = '#5e392c'; ctx.fillRect(x + 96, y + 78, 64, 80); }           // back door
  if (variant === 2) { ctx.fillStyle = '#7b7f78'; ctx.fillRect(x + 60, y, 8, CELL); ctx.fillRect(x + 78, y, 5, CELL); ctx.fillStyle = '#39424a'; ctx.fillRect(x + 130, y + 60, 70, 50); } // pipes, small window
}

function bladeStrip(ctx, glow, x, y, index) {
  const [text, bg, fg] = BLADES[index % BLADES.length];
  ctx.fillStyle = '#2b2d2f'; ctx.fillRect(x, y, 64, CELL);
  ctx.fillStyle = bg; ctx.fillRect(x + 4, y + 4, 56, CELL - 8);
  glow.fillStyle = bg; glow.fillRect(x + 4, y + 4, 56, CELL - 8);
  const chars = [...text];
  const step = Math.min(72, (CELL - 24) / chars.length);
  for (const c of [ctx, glow]) {
    c.fillStyle = fg; c.font = `900 ${Math.min(46, step - 6)}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    chars.forEach((ch, i) => c.fillText(ch, x + 32, y + CELL / 2 + (i - (chars.length - 1) / 2) * step));
  }
}

// uv rectangle of a cell, inset so neighbours do not bleed in at a distance.
export function cellUV(col, row, inset = 2.5) {
  const size = CELL * COLS;
  return {
    u0: (col * CELL + inset) / size, u1: ((col + 1) * CELL - inset) / size,
    v0: 1 - ((row + 1) * CELL - inset) / size, v1: 1 - (row * CELL + inset) / size
  };
}

export function bladeUV(index, inset = 2) {
  const size = CELL * COLS, px = (4 + Math.floor(index / 4)) * CELL + (index % 4) * 64;
  return { u0: (px + inset) / size, u1: (px + 64 - inset) / size, v0: 1 - ((ROW.misc + 1) * CELL - inset) / size, v1: 1 - (ROW.misc * CELL + inset) / size };
}

export function createFacadeAtlas(renderer = null) {
  const size = CELL * COLS;
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const day = make(), night = make();
  const ctx = day.getContext('2d'), glow = night.getContext('2d');
  glow.fillStyle = '#000'; glow.fillRect(0, 0, size, size);
  const rand = rng(20261215);
  for (let i = 0; i < SHOP_COUNT; i++) shopBay(ctx, glow, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, rand, i);
  for (let v = 0; v < COLS; v++) {
    flatBay(ctx, glow, v * CELL, ROW.flats * CELL, rand, v);
    balconyBay(ctx, glow, v * CELL, ROW.balcony * CELL, rand, v);
    officeBay(ctx, glow, v * CELL, ROW.office * CELL, rand, v);
  }
  ctx.fillStyle = '#fff'; ctx.fillRect(0, ROW.misc * CELL, CELL, CELL);
  for (let v = 1; v < 4; v++) backWall(ctx, v * CELL, ROW.misc * CELL, rand, v);
  for (let i = 0; i < BLADE_COUNT; i++) bladeStrip(ctx, glow, (4 + Math.floor(i / 4)) * CELL + (i % 4) * 64, ROW.misc * CELL, i);

  const texture = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  return { map: texture(day, true), emissiveMap: texture(night, true) };
}
