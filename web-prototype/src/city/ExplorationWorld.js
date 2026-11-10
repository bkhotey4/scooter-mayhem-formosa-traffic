import * as THREE from 'three';
import { box, paint, sign, createTree, createFoodStall } from '../models/StreetArt.js';

export const WORLD_BOUNDS = { minX: -260, maxX: 260, minZ: -440, maxZ: 440 };
export const ROADS = [
  // --- North-South Main Avenues & Alleys ---
  // Western Outer Waterfront Expressway (大稻埕環河水岸快速道路)
  { x1: -210, z1: -345, x2: -210, z2: 345, width: 14 },

  // Inner West Avenues & Alleys (Extended across expanded city)
  { x1: -125, z1: -420, x2: -125, z2: 420, width: 12 }, // 環河北路
  { x1: -65, z1: -420, x2: -65, z2: 420, width: 12 },   // 延平北路 / 西門老街
  { x1: -32, z1: -230, x2: -32, z2: 230, width: 8 },    // 西側文青老巷
  { x1: 0, z1: -430, x2: 0, z2: 430, width: 16 },       // 忠孝大道中央幹道 (擴大至 16m 寬度)
  { x1: 32, z1: -230, x2: 32, z2: 230, width: 8 },     // 東側美食後巷
  { x1: 65, z1: -420, x2: 65, z2: 420, width: 12 },    // 重慶南路金融街
  { x1: 125, z1: -420, x2: 125, z2: 420, width: 12 },   // 東環夜市大道

  // Eastern Outer Metropolis Avenue (松山信義都會大道)
  { x1: 210, z1: -345, x2: 210, z2: 345, width: 14 },

  // --- East-West Cross Boulevards ---
  // North Yangmingshan Summit Pass (陽明山冷水坑山道觀景大道)
  { x1: -125, z1: -420, x2: 125, z2: -420, width: 12 },

  // North Yangmingshan Foothill Boulevard (陽明山麓景觀大道)
  { x1: -210, z1: -345, x2: 210, z2: -345, width: 14 },

  // Downtown Cross Boulevards (Extended West to -210 and East to 210)
  { x1: -210, z1: -230, x2: 210, z2: -230, width: 14 }, // 北門圓環大道 (北環)
  { x1: -210, z1: -115, x2: 210, z2: -115, width: 12 }, // 南京西路 / 藍色公路
  { x1: -210, z1: 0, x2: 210, z2: 0, width: 16 },       // 中正大道十字路口 / 貨櫃碼頭
  { x1: -210, z1: 115, x2: 210, z2: 115, width: 12 },   // 和平西路 / 慈祐宮
  { x1: -210, z1: 230, x2: 210, z2: 230, width: 14 },   // 南環水岸大道 (南環)

  // South Xinyi Fashion Boulevard (信義商圈101時尚大道)
  { x1: -210, z1: 345, x2: 210, z2: 345, width: 16 },

  // South Metropolis Skyline Boulevard (南山世貿天際線大道)
  { x1: -125, z1: 420, x2: 125, z2: 420, width: 14 }
];

export const LANDMARKS = [
  // 1. Core Historic & Cultural Landmarks
  { id: 'river', name: '榕樹河堤水岸', x: -125, z: -115 },
  { id: 'sunset', name: '夕照觀景道', x: -125, z: 115 },
  { id: 'homes', name: '重慶金融書街', x: 65, z: -115 },
  { id: 'market', name: '東環燈籠夜市', x: 125, z: 115 },
  { id: 'north', name: '北門古蹟圓環', x: 0, z: -230 },
  { id: 'south', name: '南環水岸大道', x: 65, z: 230 },

  // 2. Expanded Metropolis & Mountain Districts (新擴張 4 大特色城區地標)
  { id: 'yangming', name: '陽明山冷水坑觀景台', x: 0, z: -420 },
  { id: 'hotspring', name: '北投溫泉土雞城', x: -125, z: -345 },
  { id: 'taipei101', name: '信義都會101天際線', x: 65, z: 345 },
  { id: 'scctc', name: '世貿展覽中心廣場', x: -65, z: 420 },
  { id: 'dadaocheng', name: '大稻埕碼頭貨櫃市集', x: -210, z: 0 },
  { id: 'ciyou', name: '松山慈祐宮媽祖大廟', x: 210, z: 115 }
];

export function expandWorld(scene, factory, colliders) {
  // Broad green lawn / foundation ground (expanded to 540m x 900m)
  box(scene, 540, 0.1, 900, paint(0x849579), 0, -0.12, 0);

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

  // Western River & Promenade Railing along X = -230 (大稻埕淡水河水岸步道)
  box(scene, 32, 0.06, 880, paint(0x427b88, 0.23), -245, -0.03, 0);
  box(scene, 0.35, 0.9, 870, paint(0xd3cab1), -225, 0.45, 0);
  colliders.push({ minX: -225.3, maxX: -224.7, minZ: -440, maxZ: 440, type: 'wall' });

  // Trees and lights along riverside avenue
  for (let z = -390; z <= 390; z += 28) {
    if ([-420, -345, -230, -115, 0, 115, 230, 345, 420].some(c => Math.abs(c - z) < 14)) continue;
    const tree = createTree(); tree.position.set(-220, 0, z); scene.add(tree);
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
      const tree = createTree(); tree.position.set(x, 0, z); scene.add(tree);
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
    ciyouModel.position.set(210, 0, 115);
    scene.add(ciyouModel);
    // Temple grand hall & entrance arch columns
    colliders.push({ minX: 201.5, maxX: 218.5, minZ: 108.5, maxZ: 121.5, type: 'wall' });
    colliders.push({ minX: 203.0, maxX: 204.0, minZ: 106.0, maxZ: 107.0, type: 'box' });
    colliders.push({ minX: 216.0, maxX: 217.0, minZ: 106.0, maxZ: 107.0, type: 'box' });
  }

  // 12 Exploration Landmark Pillars
  for (const p of LANDMARKS) {
    const marker = new THREE.Group();
    box(marker, 0.2, 3.8, 0.2, paint(0x3f5d54), 0, 1.9, 0);
    const label = sign(marker, factory, p.name, '探索地標・集章打卡', 4.5, 1.2, 0, 3.5, 0);
    const reverseLabel = label.clone(); reverseLabel.position.z = -0.081; reverseLabel.rotation.y = Math.PI; marker.add(reverseLabel);
    marker.position.set(p.x, 0, p.z); scene.add(marker);
    colliders.push({ minX: p.x - 0.3, maxX: p.x + 0.3, minZ: p.z - 0.3, maxZ: p.z + 0.3, type: 'box' });
  }

  // North & South Boundary Walls (expanded to 530m width at Z = ±438)
  for (const z of [-438, 438]) {
    box(scene, 530, 0.8, 0.5, paint(0xc4bba2), 0, 0.4, z);
    colliders.push({ minX: -260, maxX: 260, minZ: z - 0.3, maxZ: z + 0.3, type: 'wall' });
  }

  // East & West Boundary Walls (expanded to 880m length)
  box(scene, 0.5, 0.8, 880, paint(0xc4bba2), 255, 0.4, 0);
  colliders.push({ minX: 254.5, maxX: 255.5, minZ: -440, maxZ: 440, type: 'wall' });

  box(scene, 0.5, 0.8, 880, paint(0xc4bba2), -255, 0.4, 0);
  colliders.push({ minX: -255.5, maxX: -254.5, minZ: -440, maxZ: 440, type: 'wall' });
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
