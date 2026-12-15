import { RIDE_IDS } from './models/RideModels.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ModelFactory } from './models/ModelFactory.js';
import { ScooterController } from './physics/ScooterController.js';
import { modelLoader } from './models/ModelLoader.js';
import { CHARACTER_OUTFITS, getOutfit } from './game/CharacterOutfits.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x233438);
scene.fog = new THREE.Fog(0x233438, 12, 34);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('showroom-canvas'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04);
scene.environment = environment.texture;
scene.environmentIntensity = 0.85;
room.dispose(); pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xd7e6ea, 0x50442d, 1.4));
const key = new THREE.DirectionalLight(0xffdfb7, 3.3);
key.position.set(3, 7, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -5;
key.shadow.camera.right = key.shadow.camera.top = 5;
key.shadow.normalBias = 0.035;
scene.add(key);

const rim = new THREE.DirectionalLight(0xa4d9db, 2.4); rim.position.set(-4, 4, -3); scene.add(rim);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x485653, roughness: 0.82 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.12, 72), new THREE.MeshStandardMaterial({ color: 0x60706a, roughness: 0.6, metalness: 0.12 }));
plinth.position.y = -0.045; plinth.receiveShadow = true; scene.add(plinth);

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 150);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false;
controls.minPolarAngle = 0.22; controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 1.8; controls.maxDistance = 14; controls.autoRotateSpeed = 0.8;

const factory = new ModelFactory();
const models = new Map();
const SCOOTER_IDS = new Set(RIDE_IDS);
const metadata = {
  cygnus: ['勁戰四代 · 城市外送神車', '雙鷹眼 H4 大燈罩、金色倒叉氣瓶避震、空力側翼與專業外送保溫裝備。'],
  haomai: ['經典豪邁 125 · 耐操買菜車', '復古方型大燈、車頭黑色鐵網買菜籃（內含青蔥）與高扭力傳動。'],
  vespa: ['象牙白偉士牌 · 歐風復古', '寬版前盾鍍鉻邊條、雙圓後視鏡、車尾備胎皮套與象牙白烤漆。'],
  many: ['復古水鑽魅力車 · 時尚鑽縫', '玫瑰金大燈飾圈、施華洛世奇水鑽環、後座鍍鉻小靠背與輕巧車身。'],
  gas_tank: ['瓦斯行鐵架王 · 重裝霸主', '深灰角鋼焊接重型貨架、腳踏板備用 20kg 紅鋼瓶與無敵抗撞底盤。'],
  breeze50: ['經典小五十 · 買菜小綿羊', '白色線條前置買菜籃、新鮮青蔥與報紙捲、經典白鐵護弓與極限鑽縫靈活性。'],
  bike_naked: ['街車 650 · 並列雙缸', '外露鋼管車架、圓燈、倒立前叉與短尾殼，挺直的騎姿。'],
  bike_sport: ['仿賽跑車 600 · 直列四缸', '全整流罩、分離把手、單座尾殼與後移腳踏，趴姿騎乘。'],
  bike_cruiser: ['美式巡航 900 · V 型雙缸', '長軸距、拉高把手、前伸腳踏、寬後輪與雙管排氣。'],
  wolf125: ['野狼傳奇 125 · 經典檔車', '水滴型經典烤漆油箱、復古圓形鍍鉻子彈大燈、雙槍後避震與斜翹白鐵魚雷排氣管。'],
  van: ['都會廂型車 · 街邊日常', '獨立玻璃座艙、鍍鉻水箱罩、LED 燈組、多幅輪圈與可開啟車門。'],
  taxi: ['台灣小黃 · 城市穿梭', '傾斜擋風玻璃、獨立車頂、金黃色車漆與發光 TAXI 頂燈。'],
  truck: ['藍色發財車 · 老城生活', '圓角駕駛室、側窗後視鏡、貨斗護欄與六支瓦斯桶。'],
  police: ['高速巡邏警車 · 科技執法', '流線型黑白烤漆車體、車頭重型防撞牛欄桿與車頂紅藍爆閃警示燈排。'],
  garbage: ['清潔隊垃圾車 · 少女的祈禱', '鮮黃車身、車尾雙側液壓壓縮機械臂、藍白回收籃與綠光神準投籃框。'],
  rival: ['搶單對手外送猴 · 街頭死敵', '螢光綠黑雙色空力車殼、桃紅霓虹底盤燈、惡魔角安全帽與頭頂對決晶體。'],
  grandma: ['買菜阿嬤神車 · 馬路傳奇', '抗 UV 加長遮陽擋風鏡、粉紅碎花防曬手把套與後座鳳梨菜籃。']
};

let current;
let currentModelId = 'cygnus';
let currentCargo = 'boba';
let customModelLoaded = null;

async function selectModel(id) {
  if (current) current.visible = false;
  currentModelId = id;
  
  if (!models.has(id)) {
    let model = null;
    
    // Check if a real .glb exists in /models/ or memory for non-scooter vehicles or user uploads
    try {
      if (modelLoader.customModels.has(id) || ['van', 'taxi', 'truck'].includes(id)) {
        model = await modelLoader.loadVehicle(id);
      }
    } catch (_) {}

    if (!model) {
      if (id === 'van') model = factory.createAlphardVan();
      else if (id === 'taxi') model = factory.createTaxi();
      else if (id === 'truck') model = factory.createBlueTruck();
      else if (id === 'police') model = factory.createPolicePatrolCar();
      else if (id === 'garbage') model = factory.createGarbageTruck();
      else if (id === 'rival') model = factory.createRivalDeliveryMonkey();
      else if (id === 'grandma') model = factory.createGrandmaScooter();
      else {
        model = factory.createPlayerScooter({ lights: false });
        ScooterController.prototype.updateVisualUpgrades.call({ mesh: model, currentCargoType: currentCargo }, { vehicle: id, exhaust: 'stock', outfit: currentOutfit }, factory);
      }
    }

    model.position.y = 0.025;
    models.set(id, model); scene.add(model);
  }

  current = models.get(id); current.visible = true;
  if (SCOOTER_IDS.has(id)) {
    factory.updateRiderOutfit(current, currentOutfit);
    current.setCargoVisual?.(currentCargo, id);
    applyUnderglow(currentUnderglow);
  }
  if (metadata[id]) {
    document.getElementById('model-title').textContent = metadata[id][0];
    document.getElementById('model-detail').textContent = metadata[id][1];
  }
  document.querySelectorAll('[data-model]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.model === id)));
  
  const small = SCOOTER_IDS.has(id) || id === 'rival' || id === 'grandma';
  const big = id === 'garbage';
  controls.target.set(0, small ? 0.8 : big ? 1.4 : 0.95, 0);
  if (big) camera.position.set(7, 4.2, 8.5);
  else camera.position.set(small ? 2.2 : 5, small ? 1.65 : 3.0, small ? 2.8 : 6);
  controls.update();
}

document.querySelectorAll('[data-model]').forEach(b => b.addEventListener('click', () => selectModel(b.dataset.model)));

// Cargo Type Switcher & Live 3D Damage Simulator
function applyCargo(cargoId) {
  currentCargo = cargoId;
  document.querySelectorAll('[data-cargo]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.cargo === cargoId));
  });
  if (current && SCOOTER_IDS.has(currentModelId)) {
    current.setCargoVisual?.(currentCargo, currentModelId);
    current.syncCargoCondition?.({
      cargoType: currentCargo,
      brokenEggs: 0,
      integrity: 100,
      meltProgress: 0
    }, 1 / 60, 0, 0, 0);
  }
}

document.querySelectorAll('[data-cargo]').forEach(b => {
  b.addEventListener('click', () => applyCargo(b.dataset.cargo));
});

document.getElementById('btn-sim-damage')?.addEventListener('click', () => {
  if (current && SCOOTER_IDS.has(currentModelId)) {
    current.syncCargoCondition?.({
      cargoType: currentCargo,
      brokenEggs: 4,
      integrity: 35,
      meltProgress: 65
    }, 1 / 60, 0.35, 0.8, 5.0);
  }
});

document.getElementById('btn-sim-heal')?.addEventListener('click', () => {
  if (current && SCOOTER_IDS.has(currentModelId)) {
    current.syncCargoCondition?.({
      cargoType: currentCargo,
      brokenEggs: 0,
      integrity: 100,
      meltProgress: 0
    }, 1 / 60, 0, 0, 0);
  }
});

let currentOutfit = 'courier';
try {
  currentOutfit = localStorage.getItem('formosa.characterOutfit') || 'courier';
} catch (_) {}

function updateOutfitUI() {
  document.querySelectorAll('[data-outfit]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.outfit === currentOutfit));
  });
  const outfit = getOutfit(currentOutfit);
  const detailEl = document.getElementById('outfit-detail');
  if (detailEl && outfit) {
    detailEl.textContent = outfit.desc;
  }
}

function applyOutfit(outfitId) {
  currentOutfit = outfitId;
  try {
    localStorage.setItem('formosa.characterOutfit', outfitId);
  } catch (_) {}
  updateOutfitUI();
  if (current) {
    factory.updateRiderOutfit(current, currentOutfit);
  }
}

let currentUnderglow = 'none';
let showroomRainbowHue = 0;

function applyUnderglow(glowId) {
  currentUnderglow = glowId;
  document.querySelectorAll('[data-underglow]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.underglow === currentUnderglow));
  });
  if (current) {
    const underglow = current.getObjectByName('scooterUnderglow');
    if (underglow) {
      if (currentUnderglow === 'none') {
        underglow.visible = false;
      } else {
        underglow.visible = true;
        const plane = underglow.getObjectByName('underglowPlane');
        const strip = underglow.getObjectByName('underglowStrip');
        let hex = 0x00e5ff;
        if (currentUnderglow === 'magenta') hex = 0xd500f9;
        else if (currentUnderglow === 'cyan') hex = 0x00e5ff;
        else if (currentUnderglow === 'rainbow') hex = 0xff007f;
        if (plane) {
          plane.material.color.setHex(hex);
          plane.material.opacity = 0.85;
        }
        if (strip) {
          strip.material.color.setHex(hex);
          strip.material.emissive.setHex(hex);
          strip.material.emissiveIntensity = 2.0;
        }
      }
    }
  }
}

window.__showroom = { scene, factory, models, getCurrent: () => current, selectModel, applyOutfit, applyUnderglow };

document.querySelectorAll('[data-outfit]').forEach(b => {
  b.addEventListener('click', () => applyOutfit(b.dataset.outfit));
});
updateOutfitUI();

document.querySelectorAll('[data-underglow]').forEach(b => {
  b.addEventListener('click', () => applyUnderglow(b.dataset.underglow));
});

document.getElementById('toggle-rotation').addEventListener('click', e => {
  controls.autoRotate = !controls.autoRotate;
  e.currentTarget.textContent = `自動旋轉：${controls.autoRotate ? '開' : '關'}`;
  e.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate));
});

// ==========================================
// Drag & Drop / File Input for External GLB
// ==========================================
async function handleGlbFile(file) {
  if (!file || (!file.name.endsWith('.glb') && !file.name.endsWith('.gltf'))) {
    alert('請提供 .glb 或 .gltf 格式的 3D 模型檔案！');
    return;
  }

  try {
    document.getElementById('model-title').textContent = `載入中：${file.name}...`;
    const buffer = await file.arrayBuffer();
    const { model, stats } = await modelLoader.parse(buffer, {
      targetLength: 1.85,
      name: file.name
    });

    if (current) current.visible = false;
    
    // Remove old custom model if any
    if (models.has('custom')) {
      scene.remove(models.get('custom'));
      models.delete('custom');
    }

    model.position.y = 0.025;
    models.set('custom', model);
    scene.add(model);
    current = model;
    current.visible = true;
    customModelLoaded = model;

    // Deselect other buttons
    document.querySelectorAll('[data-model]').forEach(b => b.setAttribute('aria-pressed', 'false'));

    // Update UI Stats
    document.getElementById('model-title').textContent = file.name;
    document.getElementById('model-detail').textContent = `外部匯入 3D 模型 · ${stats.triangles.toLocaleString()} 面 · 長 ${stats.dimensions.length}m`;

    const statsCard = document.getElementById('model-stats-card');
    if (statsCard) {
      statsCard.style.display = 'block';
      document.getElementById('stat-filename').textContent = file.name;
      document.getElementById('stat-tris').textContent = stats.triangles.toLocaleString();
      document.getElementById('stat-verts').textContent = stats.vertices.toLocaleString();
      document.getElementById('stat-size').textContent = `${stats.dimensions.width} × ${stats.dimensions.height} × ${stats.dimensions.length}`;
      document.getElementById('stat-mats').textContent = stats.materials;
    }

    // Adjust camera to focus on new model
    controls.target.set(0, stats.dimensions.height * 0.5, 0);
    camera.position.set(2.4, stats.dimensions.height * 1.2, 2.8);
    controls.update();

  } catch (err) {
    alert(`模型載入失敗：${err.message || '檔案格式損毀或不支援'}`);
    document.getElementById('model-title').textContent = '載入失敗';
  }
}

// File Input listener
const fileInput = document.getElementById('glb-file-input');
if (fileInput) {
  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleGlbFile(e.target.files[0]);
    }
  });
}

// Apply custom model to game
const btnApply = document.getElementById('btn-apply-custom');
if (btnApply) {
  btnApply.addEventListener('click', () => {
    if (customModelLoaded) {
      modelLoader.registerCustomVehicle('cygnus', customModelLoaded);
      btnApply.textContent = '✅ 已成功套用至遊戲！';
      btnApply.style.background = '#10b981';
      setTimeout(() => {
        btnApply.textContent = '🛵 套用至本局遊戲神車！';
        btnApply.style.background = 'linear-gradient(135deg, #0284c7, #2563eb)';
      }, 3000);
    }
  });
}

// Drag & Drop Window Listeners
const dropOverlay = document.getElementById('drop-overlay');
let dragCounter = 0;

window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  if (dropOverlay) dropOverlay.style.display = 'flex';
});

window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    if (dropOverlay) dropOverlay.style.display = 'none';
  }
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
});

window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragCounter = 0;
  if (dropOverlay) dropOverlay.style.display = 'none';
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleGlbFile(e.dataTransfer.files[0]);
  }
});

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();
selectModel('cygnus');

renderer.setAnimationLoop(() => {
  controls.update();
  if (currentUnderglow === 'rainbow' && current) {
    showroomRainbowHue = (showroomRainbowHue + 0.012) % 1.0;
    const underglow = current.getObjectByName('scooterUnderglow');
    if (underglow && underglow.visible) {
      const plane = underglow.getObjectByName('underglowPlane');
      const strip = underglow.getObjectByName('underglowStrip');
      if (plane && strip) {
        plane.material.color.setHSL(showroomRainbowHue, 1.0, 0.5);
        plane.material.opacity = 0.9;
        strip.material.color.setHSL(showroomRainbowHue, 1.0, 0.5);
        strip.material.emissive.setHSL(showroomRainbowHue, 1.0, 0.5);
        strip.material.emissiveIntensity = 2.5;
      }
    }
  }
  renderer.render(scene, camera);
});
