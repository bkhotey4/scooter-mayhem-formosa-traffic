import { roadDressing, DRESSING_LOOK } from './RoadMarkings.js';
import * as THREE from 'three';
import { createLotGround } from './LotGround.js';
import { createRoadWear } from './RoadWear.js';
import { createPavementWear } from './PavementWear.js';
import { box, paint, part, sign, createFoodStall } from '../models/StreetArt.js';
import { createTree } from '../models/StreetsceneModels.js';

export const WORLD_BOUNDS = { minX: -360, maxX: 360, minZ: -600, maxZ: 600 };
export const ROADS = [
  // --- North-South Main Avenues & Alleys ---
  // Far West: Sanchong & Luzhou Riverside Motorway (三重二重疏洪道親水外環道路)
  { x1: -310, z1: -540, x2: -310, z2: 540, width: 14 },

  // Western Outer Waterfront Expressway (大稻埕環河水岸快速道路)
  { x1: -210, z1: -540, x2: -210, z2: 540, width: 14 },

  // Inner West Avenues & Alleys (Extended across expanded city)
  { x1: -125, z1: -540, x2: -125, z2: 540, width: 12 }, // 環河北路
  { x1: -65, z1: -480, x2: -65, z2: 480, width: 12 },   // 延平北路 / 西門老街
  { x1: -32, z1: -230, x2: -32, z2: 230, width: 8 },    // 西側文青老巷
  { x1: 0, z1: -590, x2: 0, z2: 590, width: 16 },       // 忠孝大道中央幹道 (貫穿南北全域)
  { x1: 32, z1: -230, x2: 32, z2: 230, width: 8 },     // 東側美食後巷
  { x1: 65, z1: -480, x2: 65, z2: 480, width: 12 },    // 重慶南路金融街
  { x1: 125, z1: -540, x2: 125, z2: 540, width: 12 },   // 東環夜市大道

  // Eastern Outer Metropolis Avenue (松山信義都會大道)
  { x1: 210, z1: -540, x2: 210, z2: 540, width: 14 },

  // Far East: Nangang Software & Pop Music Expressway (南港軟體園區流行音樂大道)
  { x1: 310, z1: -540, x2: 310, z2: 540, width: 14 },

  // --- East-West Cross Boulevards ---
  // Far North: Tamsui Coastline & Fisherman's Wharf Scenic Blvd (北部濱海觀光大道 / 淡水情人橋)
  { x1: -310, z1: -540, x2: 310, z2: -540, width: 14 },

  // North Shilin Night Market Cross Avenue (士林夜市觀光大道)
  { x1: -210, z1: -480, x2: 210, z2: -480, width: 12 },

  // North Yangmingshan Summit Pass (陽明山冷水坑山道觀景大道)
  { x1: -125, z1: -420, x2: 125, z2: -420, width: 12 },

  // North Yangmingshan Foothill Boulevard (陽明山麓景觀大道)
  { x1: -210, z1: -345, x2: 210, z2: -345, width: 14 },

  // Downtown Cross Boulevards (Extended West to -310 and East to 310)
  { x1: -310, z1: -230, x2: 310, z2: -230, width: 14 }, // 北門圓環大道 (北環)
  { x1: -310, z1: -115, x2: 310, z2: -115, width: 12 }, // 南京西路 / 藍色公路
  { x1: -310, z1: 0, x2: 310, z2: 0, width: 16 },       // 中正大道十字路口 / 貨櫃碼頭
  { x1: -310, z1: 115, x2: 310, z2: 115, width: 12 },   // 和平西路 / 慈祐宮
  { x1: -310, z1: 230, x2: 310, z2: 230, width: 14 },   // 南環水岸大道 (南環)

  // South Xinyi Fashion Boulevard (信義商圈101時尚大道)
  { x1: -210, z1: 345, x2: 210, z2: 345, width: 16 },

  // South Metropolis Skyline Boulevard (南山世貿天際線大道)
  { x1: -125, z1: 420, x2: 125, z2: 420, width: 14 },

  // South Taipei Zoo Foothill Avenue (台北市立動物園大道)
  { x1: -210, z1: 480, x2: 210, z2: 480, width: 12 },

  // Far South: Muzha Maokong Scenic Mountain Pass (木柵貓空茶鄉景觀山道)
  { x1: -310, z1: 540, x2: 310, z2: 540, width: 14 }
];

// Where the Ciyou temple hall stands, and the spot on x=210 where riders pass its incense cauldron.
export const CIYOU_TEMPLE = { x: 229.5, z: 96.5, blessX: 213, blessZ: 96.5, forecourt: [217, 223.5, 87.5, 105.5] };

// Night market gateway: spans the z=-480 street just east of the x=65 junction.
export const SHILIN_ARCH = { x: 80, z: -480, rotY: Math.PI / 2, halfSpan: 7.1 };

export const LANDMARKS = [
  // 1. Core Historic & Cultural Landmarks
  { id: 'river', name: '榕樹河堤水岸', x: -125, z: -115 },
  { id: 'sunset', name: '夕照觀景道', x: -125, z: 115 },
  { id: 'homes', name: '重慶金融書街', x: 65, z: -115 },
  { id: 'market', name: '東環燈籠夜市', x: 125, z: 115 },
  { id: 'north', name: '北門古蹟圓環', x: 0, z: -230 },
  { id: 'south', name: '南環水岸大道', x: 65, z: 230 },

  // 2. Metropolis & Mountain Districts (4 大特色城區地標)
  { id: 'yangming', name: '陽明山冷水坑觀景台', x: 0, z: -420 },
  { id: 'hotspring', name: '北投溫泉土雞城', x: -125, z: -345 },
  { id: 'taipei101', name: '信義都會101天際線', x: 65, z: 345 },
  { id: 'scctc', name: '世貿展覽中心廣場', x: -65, z: 420 },
  { id: 'dadaocheng', name: '大稻埕碼頭貨櫃市集', x: -210, z: 0 },
  { id: 'ciyou', name: '松山慈祐宮媽祖大廟', x: 210, z: 115 },

  // 3. Mega Greater Taipei & Outer River Districts (大台北全域擴張 8 大新地標)
  { id: 'tamsui', name: '淡水漁人碼頭情人橋', x: -180, z: -540 },
  { id: 'shilin', name: '士林夜市觀光老街', x: 80, z: -480 },
  { id: 'sanchong', name: '重新橋觀光跳蚤市場', x: -310, z: -120 },
  { id: 'floodway', name: '新北大都會親水公園', x: -310, z: 200 },
  { id: 'maokong', name: '木柵貓空觀光纜車站', x: -120, z: 540 },
  { id: 'zoo', name: '台北市立動物園廣場', x: 120, z: 540 },
  { id: 'tmc', name: '台北流行音樂中心', x: 310, z: 60 },
  { id: 'nangang', name: '南港軟體經貿園區', x: 310, z: -200 }
];

// Landmark id -> { material, name } of its pillar sign, for relabelLandmarkSigns.
const landmarkSigns = new Map();

// Repaint the pillar signs after the landmarks were renamed (county picker).
export function relabelLandmarkSigns(factory, landmarks = LANDMARKS) {
  for (const p of landmarks) {
    const s = landmarkSigns.get(p.id);
    if (!s || s.name === p.name) continue;
    const old = s.material.map;
    const texture = factory.createTextTexture(p.name, '#194f50', '#fff2d4', 34, '探索地標・集章打卡');
    s.material.map = texture;
    s.material.emissiveMap = texture;
    s.material.needsUpdate = true;
    old?.dispose();
    s.name = p.name;
  }
}

export function expandWorld(scene, factory, colliders) {
  scene.add(createLotGround(ROADS));
  // Patches, cracks, manhole covers, drain grates and oil stains on every carriageway.
  scene.add(createRoadWear(ROADS));
  // Brick band, slab joints, tactile tiles and grime on the outer and back-street pavements.
  scene.add(createPavementWear(ROADS));
  // Broad green lawn / foundation ground (expanded to 760m x 1260m)
  box(scene, 760, 0.1, 1260, paint(0x849579), 0, -0.12, 0);

  // Render secondary asphalt roads and lane markings
  for (const r of ROADS) {
    const vertical = r.x1 === r.x2;
    const length = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    box(scene, vertical ? r.width : length + r.width, 0.025, vertical ? length + r.width : r.width,
      factory.materials.asphalt, (r.x1 + r.x2) / 2, -0.015, (r.z1 + r.z2) / 2);

    // Yellow dashed road center lines along outer avenues
    if (vertical && Math.abs(r.x1) >= 65) {
      for (let z = -410; z <= 410; z += 8) {
        if ([-420, -345, -230, -115, 0, 115, 230, 345, 420].some(c => Math.abs(c - z) < 10)) continue;
        box(scene, 0.15, 0.015, 3.5, paint(0xffeb3b), r.x1, 0.02, z);
      }
    }
    if (!vertical && Math.abs(r.z1) >= 115) {
      for (let x = -200; x < 205; x += 8) {
        if ([-210, -125, -65, 0, 65, 125, 210].some(c => Math.abs(c - x) < 10)) continue;
        box(scene, 3.5, 0.015, 0.15, paint(0xffeb3b), x, 0.02, r.z1);
      }
    }
  }

  // Kerbs, pavements, edge and lane lines, stop lines and zebra crossings on the outer and back streets.
  const dressingPaint = {
    pavement: paint(0x908c84, 0.75),   // a plain paint, so it shares the street's vertex-coloured batch
    kerb: paint(0xbdb5a6), redLine: paint(0xc62828, 0.7),
    edge: paint(0xf2f2f2, 0.7), lane: paint(0xf2f2f2, 0.7), stop: paint(0xf2f2f2, 0.7), zebra: paint(0xf2f2f2, 0.7)
  };
  for (const b of roadDressing(ROADS)) {
    const look = DRESSING_LOOK[b.kind];
    // Only the kerb needs sides; paint and pavement tops are single quads (2 triangles, not 12).
    // Default shadow flags, so these join the existing street batches.
    if (b.kind === 'kerb') { box(scene, b.w, look.h, b.d, dressingPaint[b.kind], b.x, look.y, b.z); continue; }
    const quad = part(scene, new THREE.PlaneGeometry(b.w, b.d), dressingPaint[b.kind], b.x, look.y + look.h / 2, b.z);
    quad.rotation.x = -Math.PI / 2;
  }

  // Western River & Promenade Railing along X = -230 (大稻埕淡水河水岸步道)
  box(scene, 32, 0.06, 880, paint(0x427b88, 0.23), -245, -0.03, 0);
  box(scene, 0.35, 0.9, 870, paint(0xd3cab1), -225, 0.45, 0);
  colliders.push({ minX: -225.3, maxX: -224.7, minZ: -440, maxZ: 440, type: 'wall' });

  // Trees and lights along riverside avenue
  for (let z = -390; z <= 390; z += 28) {
    if ([-420, -345, -230, -115, 0, 115, 230, 345, 420].some(c => Math.abs(c - z) < 14)) continue;
    const tree = createTree({ kind: 'palm', ground: 0, seed: z + 500 }); tree.position.set(-220, 0, z); scene.add(tree);
    colliders.push({ minX: -220.7, maxX: -219.3, minZ: z - 0.7, maxZ: z + 0.7, type: 'box' });
  }

  // Eastern night market shophouses and food stalls along X = 225
  for (let z = -390; z <= 390; z += 26) {
    if ([-420, -345, -230, -115, 0, 115, 230, 345, 420].some(c => Math.abs(c - z) < 14)) continue;
    if (z < 0) {
      const home = factory.createTaiwanBuilding(12, 10 + (Math.abs(z) % 4) * 2, 12, '松山商辦', '信義路');
      home.position.set(225, 0, z); home.rotation.y = -Math.PI / 2; scene.add(home);
      colliders.push({ minX: 219, maxX: 231, minZ: z - 6, maxZ: z + 6, type: 'wall' });
    } else {
      const stall = createFoodStall(factory, ['大腸包小腸', '排骨酥麵', '碳烤雞排', '手工愛玉'][(z / 26 | 0) % 4], 0x9c5542);
      stall.position.set(220, 0, z); stall.rotation.y = -Math.PI / 2; scene.add(stall);
      colliders.push({ minX: 218.5, maxX: 221.5, minZ: z - 2, maxZ: z + 2, type: 'box' });
    }
  }

  // North & South Perimeter Pocket Parks
  for (const z of [-430, 430]) {
    box(scene, 420, 0.12, 9, paint(0x98aa79), 0, 0, z);
    for (const x of [-160, -110, -60, -10, 40, 90, 140]) {
      const tree = createTree({ pit: false, seed: x + z + 900 }); tree.position.set(x, 0.1, z); scene.add(tree);
      box(scene, 2.4, 0.16, 0.7, paint(0x86644c), x + 4, 0.6, z);
      box(scene, 2.4, 0.6, 0.12, paint(0x86644c), x + 4, 0.95, z + 0.3);
      colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7, type: 'box' });
      colliders.push({ minX: x + 2.8, maxX: x + 5.2, minZ: z - 0.4, maxZ: z + 0.4, type: 'box' });
    }
  }

  // 12 Exploration Landmark Pillars & Bespoke 3D District Architectures
  if (factory.createYangmingHotSpringPavilion) {
    const yangmingModel = factory.createYangmingHotSpringPavilion();
    yangmingModel.position.set(0, 0, -420);
    scene.add(yangmingModel);
    colliders.push({ minX: -4.3, maxX: 4.3, minZ: -424.3, maxZ: -415.7, type: 'wall' });
    colliders.push({ minX: 4.0, maxX: 9.0, minZ: -422.5, maxZ: -417.5, type: 'box' });
  }

  if (factory.createTaipei101Skybridge) {
    const taipei101Model = factory.createTaipei101Skybridge();
    taipei101Model.position.set(65, 0, 345);
    scene.add(taipei101Model);
    // Tower podium & skybridge support pillars colliders
    colliders.push({ minX: 74.0, maxX: 84.0, minZ: 340.5, maxZ: 349.5, type: 'wall' });
    colliders.push({ minX: 55.2, maxX: 56.4, minZ: 344.4, maxZ: 345.6, type: 'box' });
    colliders.push({ minX: 73.6, maxX: 74.8, minZ: 344.4, maxZ: 345.6, type: 'box' });
    colliders.push({ minX: 57.5, maxX: 59.5, minZ: 348.0, maxZ: 349.0, type: 'box' });
  }

  if (factory.createDadaochengWharfMarket) {
    const dadaochengModel = factory.createDadaochengWharfMarket();
    dadaochengModel.position.set(-210, 0, 0);
    scene.add(dadaochengModel);
    // Shipping container clusters & pier colliders
    colliders.push({ minX: -212.0, maxX: -207.5, minZ: -3.5, maxZ: 8.5, type: 'wall' });
    colliders.push({ minX: -217.5, maxX: -213.5, minZ: -0.5, maxZ: 5.5, type: 'wall' });
    colliders.push({ minX: -231.5, maxX: -225.5, minZ: -4.5, maxZ: 9.5, type: 'wall' });
  }

  if (factory.createCiyouTemplePalace) {
    const ciyouModel = factory.createCiyouTemplePalace();
    // The hall used to fill the whole x=210 / z=115 junction. It now stands in the north-east corner
    // lot, facing west onto x=210: local (lx, lz) lands at world (229.5 - lz, 96.5 + lx). The Raohe
    // gate moves from behind the hall to the pavement edge in front of it.
    ciyouModel.position.set(CIYOU_TEMPLE.x, 0, CIYOU_TEMPLE.z);
    ciyouModel.rotation.y = -Math.PI / 2;
    const pailou = ciyouModel.getObjectByName('raohePailou');
    if (pailou) { pailou.position.set(0, 0, 10.6); pailou.rotation.y = Math.PI; }
    scene.add(ciyouModel);
    // Temple grand hall & gate columns
    colliders.push({ minX: 223.5, maxX: 235.5, minZ: 88.25, maxZ: 104.75, type: 'wall' });
    colliders.push({ minX: 218.4, maxX: 219.4, minZ: 89.5, maxZ: 90.5, type: 'box' });
    colliders.push({ minX: 218.4, maxX: 219.4, minZ: 102.5, maxZ: 103.5, type: 'box' });
  }

  // 3. Mega Greater Taipei Bespoke 3D Landmark Architectures
  if (factory.createTamsuiLoversBridge) {
    const tamsuiModel = factory.createTamsuiLoversBridge();
    tamsuiModel.position.set(-180, 0, -540);
    scene.add(tamsuiModel);
    // Mast pylon & bridge pier colliders
    colliders.push({ minX: -188.0, maxX: -183.5, minZ: -542.5, maxZ: -537.5, type: 'wall' });
  }

  if (factory.createShilinNightMarketArchway) {
    // The gateway spans the z=-480 street: a column on each pavement, traffic passes underneath.
    // (It used to stand lengthwise on the centre line.)
    const shilinModel = factory.createShilinNightMarketArchway();
    shilinModel.position.set(SHILIN_ARCH.x, 0, SHILIN_ARCH.z);
    shilinModel.rotation.y = SHILIN_ARCH.rotY;
    scene.add(shilinModel);
    for (const s of [-1, 1]) {
      const z = SHILIN_ARCH.z + s * SHILIN_ARCH.halfSpan;
      colliders.push({ minX: SHILIN_ARCH.x - 0.6, maxX: SHILIN_ARCH.x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, type: 'box' });
    }
    // The fried-chicken cart on the north pavement.
    colliders.push({ minX: SHILIN_ARCH.x + 1.8, maxX: SHILIN_ARCH.x + 4.0, minZ: SHILIN_ARCH.z - 8.6, maxZ: SHILIN_ARCH.z - 7.3, type: 'box' });
  }

  if (factory.createMaokongGondolaTeaHouse) {
    const maokongModel = factory.createMaokongGondolaTeaHouse();
    // South of the z=540 road, tea house facing it. The landmark point stays on the road at
    // (-120, 540); the pavilion used to stand on the carriageway.
    maokongModel.position.set(-120, 0, 556);
    maokongModel.rotation.y = Math.PI;
    scene.add(maokongModel);
    // Teahouse wooden pavilion & cableway pylon
    colliders.push({ minX: -123.5, maxX: -116.5, minZ: 553.5, maxZ: 558.5, type: 'wall' });
    colliders.push({ minX: -114.0, maxX: -113.0, minZ: 555.5, maxZ: 556.5, type: 'box' });
  }

  if (factory.createSanchongFloodwayBridgeMarket) {
    const sanchongModel = factory.createSanchongFloodwayBridgeMarket();
    // West of the x=-310 road, stalls facing it. The landmark point stays on the road at
    // (-310, -120); the pier and stalls used to stand across its lanes.
    sanchongModel.position.set(-324, 0, -120);
    sanchongModel.rotation.y = Math.PI / 2;
    scene.add(sanchongModel);
    // Concrete bridge pier & bazaar stall colliders
    colliders.push({ minX: -326.0, maxX: -322.0, minZ: -122.0, maxZ: -118.0, type: 'wall' });
  }

  if (factory.createTaipeiMusicCenter) {
    const tmcModel = factory.createTaipeiMusicCenter();
    // East of the x=310 road with its stage facing the road. The landmark point stays on the
    // road at (310, 60); the hall used to stand on it and wall off the whole carriageway.
    tmcModel.position.set(336, 0, 60);
    tmcModel.rotation.y = -Math.PI / 2;
    scene.add(tmcModel);
    // Crystalline shell base colliders
    colliders.push({ minX: 328.0, maxX: 344.0, minZ: 52.0, maxZ: 68.0, type: 'wall' });
  }

  if (factory.createTaipeiZooPlaza) {
    const zooModel = factory.createTaipeiZooPlaza();
    // South of the z=540 road, bear and gate facing it. The landmark point stays on the road at
    // (120, 540); the bear's pedestal used to stand on the centre line.
    zooModel.position.set(120, 0, 553.5);
    zooModel.rotation.y = Math.PI;
    scene.add(zooModel);
    // Formosan black bear monument pedestal & ticket gate
    colliders.push({ minX: 118.0, maxX: 122.0, minZ: 551.5, maxZ: 555.5, type: 'box' });
    colliders.push({ minX: 115.0, maxX: 125.0, minZ: 558.0, maxZ: 559.5, type: 'wall' });
  }

  if (factory.createErchongFloodwayPark) {
    const parkModel = factory.createErchongFloodwayPark();
    parkModel.position.set(-310, 0, 200);
    scene.add(parkModel);
    // Levee embankment & lagoon colliders
    colliders.push({ minX: -318.0, maxX: -302.0, minZ: 196.0, maxZ: 204.0, type: 'wall' });
  }

  if (factory.createNangangSoftwarePark) {
    const nangangModel = factory.createNangangSoftwarePark();
    // East of the x=310 road, front towards it. The landmark point stays on the road at
    // (310, -200); the twin towers used to stand in its lanes with a 3 m gap between them.
    nangangModel.position.set(326.5, 0, -200);
    nangangModel.rotation.y = -Math.PI / 2;
    scene.add(nangangModel);
    // High-tech twin glass towers colliders
    colliders.push({ minX: 321.0, maxX: 332.0, minZ: -206.5, maxZ: -201.5, type: 'wall' });
    colliders.push({ minX: 321.0, maxX: 332.0, minZ: -198.5, maxZ: -193.5, type: 'wall' });
  }

  // 12 Exploration Landmark Pillars
  for (const p of LANDMARKS) {
    const marker = new THREE.Group();
    box(marker, 0.2, 3.8, 0.2, paint(0x3f5d54), 0, 1.9, 0);
    const label = sign(marker, factory, p.name, '探索地標・集章打卡', 4.5, 1.2, 0, 3.5, 0);
    // Kept out of static batching so the county picker can repaint the name.
    label.userData.noBatch = true;
    landmarkSigns.set(p.id, { material: label.material, name: p.name });
    const reverseLabel = label.clone(); reverseLabel.position.z = -0.081; reverseLabel.rotation.y = Math.PI; marker.add(reverseLabel);
    marker.position.set(p.x, 0, p.z); scene.add(marker);
    // No collider: these thin posts stand on the stamp point itself, often the middle of a road
    // (65,230 is on the centre line of an avenue the delivery route follows). A solid post there
    // stopped riders dead; you collect the stamp by riding past, so it must be ridable.
  }

  // North & South Boundary Walls (expanded to 740m width at Z = ±598)
  for (const z of [-598, 598]) {
    box(scene, 740, 0.8, 0.5, paint(0xc4bba2), 0, 0.4, z);
    colliders.push({ minX: -360, maxX: 360, minZ: z - 0.3, maxZ: z + 0.3, type: 'wall' });
  }

  // East & West Boundary Walls (expanded to 1200m length at X = ±355)
  box(scene, 0.5, 0.8, 1200, paint(0xc4bba2), 355, 0.4, 0);
  colliders.push({ minX: 354.5, maxX: 355.5, minZ: -600, maxZ: 600, type: 'wall' });

  box(scene, 0.5, 0.8, 1200, paint(0xc4bba2), -355, 0.4, 0);
  colliders.push({ minX: -355.5, maxX: -354.5, minZ: -600, maxZ: 600, type: 'wall' });
}

export class ExplorationProgress {
  constructor(storage) {
    this.storage = storage;
    try {
      const saved = JSON.parse(storage?.getItem('formosa.landmarks.v1') || '[]');
      this.visited = new Set(Array.isArray(saved) ? saved.filter(id => LANDMARKS.some(p => p.id === id)) : []);
    } catch { this.visited = new Set(); }
  }
  visit(position) {
    const found = LANDMARKS.find(p => !this.visited.has(p.id) && Math.hypot(p.x - position.x, p.z - position.z) < 5);
    if (!found) return null;
    this.visited.add(found.id);
    try { this.storage?.setItem('formosa.landmarks.v1', JSON.stringify([...this.visited])); } catch { /* Session progress still works. */ }
    return found;
  }
}
