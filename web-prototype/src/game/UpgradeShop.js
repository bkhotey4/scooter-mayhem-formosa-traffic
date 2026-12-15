// UpgradeShop.js - Scooter & Cargo Equipment Garage System
// Heavy bikes trade speed for delivery comfort. accel / maxSpeed in m/s; crash scales how hard
// a fall throws the rider (lower = sturdier); lean in degrees; agility scales low-speed turning;
// harshness scales how much bumps shake the drink (stiff sport suspension spills more).
export const RIDE_FEEL = {
  bike_naked: { accel: 27, maxSpeed: 31, crash: 1.1, lean: 38, agility: 0.95, harshness: 1.25 },
  bike_sport: { accel: 30, maxSpeed: 36, crash: 1.3, lean: 42, agility: 0.8, harshness: 1.5 },
  bike_cruiser: { accel: 21, maxSpeed: 28, crash: 0.6, lean: 26, agility: 0.78, harshness: 0.75 }
};

export class UpgradeShop {
  constructor(soundManager, bobaPhysics, scooterController) {
    this.sound = soundManager;
    this.boba = bobaPhysics;
    this.scooter = scooterController;

    // Upgrades Catalog
    this.items = {
      vehicle: [
        { id: 'cygnus', name: '勁戰四代 (125cc)', cost: 0, desc: '均衡型運動神車，傾角靈活好操控', icon: '🛵', owned: true },
        { id: 'haomai', name: '豪邁 125 (國民神車)', cost: 0, desc: '前裝經典金屬菜籃，極耐撞！碰撞損耗減半', icon: '🧺', owned: true },
        { id: 'vespa', name: '偉士牌復古白鐵 (150cc)', cost: 0, desc: '文青復古象牙白金屬身，直線極速可達 92 km/h！', icon: '✨', owned: true },
        { id: 'many', name: '光陽 Many 110 (小鋼炮)', cost: 0, desc: '極度輕巧！起步彈射加速 +40%，鑽車縫王者', icon: '⚡', owned: true },
        { id: 'gas_tank', name: '阿公瓦斯車 (20kg雙桶)', cost: 0, desc: '後座雙桶大瓦斯 ｜ 重量級霸主 ｜ 氣閥噴射推進', icon: '🔥', owned: true },
        { id: 'breeze50', name: '金旺/小五十 (菜籃綿羊)', cost: 0, desc: '正宗青蔥買菜籃 ｜ 輕量化極限鑽車 ｜ 文青窄巷霸主', icon: '🛵', owned: true },
        { id: 'wolf125', name: '野狼傳奇 125 (復古檔車)', cost: 0, desc: '水滴電鍍油箱 ｜ 經典打檔引擎 ｜ 極速可破 95 km/h！', icon: '🐺', owned: true },
        { id: 'bike_naked', name: '街車 650 (並列雙缸)', cost: 0, desc: '加速有力又好控 ｜ 極速 112 km/h ｜ 飲料比較會晃', icon: '🏍️', owned: true },
        { id: 'bike_sport', name: '仿賽跑車 600 (直列四缸)', cost: 0, desc: '極速 130 km/h ｜ 低速轉彎笨重 ｜ 摔車最痛、飲料最晃', icon: '🏁', owned: true },
        { id: 'bike_cruiser', name: '美式巡航 900 (V 型雙缸)', cost: 0, desc: '又重又穩、飲料最不晃 ｜ 耐撞 ｜ 起步慢、轉彎半徑大', icon: '🦅', owned: true }
      ],
      box: [
        { id: 'foam', name: '原廠保溫箱', cost: 0, desc: '標準外送箱，顛簸無緩衝', icon: '📦', owned: true },
        { id: 'cushion', name: '氣墊避震箱', cost: 500, desc: '加厚防震氣墊，減少 35% 坑洞顛簸', icon: '🛡️', owned: false },
        { id: 'gyro', name: '航太陀螺儀防震箱', cost: 1200, desc: '自動水平平衡，大幅抵銷壓車晃動！', icon: '🛸', owned: false }
      ],
      seal: [
        { id: 'thin', name: '夜市普通薄膜', cost: 0, desc: '封膜耐久 100 HP', icon: '🥤', owned: true },
        { id: 'double', name: '雙層強化封膜', cost: 400, desc: '封膜耐久 180 HP (+80%)', icon: '✨', owned: false },
        { id: 'titanium', name: '奈米防刺爆封膜', cost: 1000, desc: '封膜耐久 300 HP，幾乎無法刺破！', icon: '💎', owned: false }
      ],
      exhaust: [
        { id: 'stock', name: '原廠黑鐵管', cost: 0, desc: '標準動力', icon: '🛵', owned: true },
        { id: 'white_iron', name: '改裝回壓白鐵管', cost: 600, desc: '起步加速 +25%，極速提升至 85 km/h', icon: '⚡', owned: false }
      ],
      horn: [
        { id: 'stock', name: '原廠逼逼喇叭', cost: 0, desc: '逼逼！叭叭！', icon: '📢', owned: true },
        { id: 'frog', name: '大眼蛙搞笑喇叭', cost: 300, desc: '呱呱！呱呱！路人側目', icon: '🐸', owned: false },
        { id: 'float', name: '電子花車電音喇叭', cost: 700, desc: '台客動感電音，逼退方圓十里惡犬！', icon: '🎉', owned: false }
      ],
      mudguard: [
        { id: 'dream', name: '追夢人', cost: 0, desc: '莫忘初衷經典照片', icon: '🏍️', owned: true },
        { id: 'queen', name: '擋泥板女神', cost: 250, desc: '90年代玉女偶像加持', icon: '👸', owned: false },
        { id: 'try_me', name: '檢舉我試試看', cost: 500, desc: '挑釁字樣，檢舉魔人拍照率 -50%', icon: '😈', owned: false }
      ],
      outfit: [
        { id: 'courier', name: '經典外送騎士', cost: 0, desc: '青空防風夾克 ｜ 復古翡翠安全帽 ｜ 高辨識反光背心', icon: '🛵', owned: true },
        { id: 'hypebeast', name: '西門町山道猴', cost: 0, desc: '螢光粉黑連帽衛衣 ｜ 潮流束口工裝褲 ｜ 消光電鍍鏡片', icon: '🧢', owned: true },
        { id: 'taiwan_uncle', name: '正宗藍白拖阿北', cost: 0, desc: '台味透氣白汗衫 ｜ 經典金黃西瓜皮 ｜ 巷弄無敵藍白拖', icon: '🩴', owned: true },
        { id: 'tech_engineer', name: '竹科/內科工程師', cost: 0, desc: '深藍格紋襯衫 ｜ 識別證掛繩 ｜ 雙肩防潑水筆電包', icon: '💻', owned: true },
        { id: 'temple_rider', name: '宮廟陣頭戰將', cost: 0, desc: '紅金刺繡戰袍 ｜ 黑色武術功夫褲 ｜ 媽祖金符平安帽', icon: '🚩', owned: true }
      ],
      underglow: [
        { id: 'none', name: '原廠無底燈', cost: 0, desc: '低調原廠風格', icon: '🌑', owned: true },
        { id: 'cyan', name: '夜市水藍幽光 (8000K)', cost: 350, desc: '極速冰藍氛圍，夜晚街頭科技感爆表', icon: '💎', owned: false },
        { id: 'magenta', name: '西門炫彩魅紫 (VIP)', cost: 550, desc: '電音俱樂部紫光，夜間回頭率 200%', icon: '🟣', owned: false },
        { id: 'rainbow', name: '七彩孔雀跑馬燈 (頂級)', cost: 990, desc: 'RGB 幻彩流光循環，全場最耀眼的移動光雕！', icon: '🌈', owned: false }
      ]
    };

    let savedOutfit = 'courier';
    try {
      if (typeof localStorage !== 'undefined') {
        savedOutfit = localStorage.getItem('formosa.characterOutfit') || 'courier';
      }
    } catch (_) {}

    // Current equipped IDs
    this.equipped = {
      vehicle: 'cygnus',
      box: 'foam',
      seal: 'thin',
      exhaust: 'stock',
      horn: 'stock',
      mudguard: 'dream',
      outfit: savedOutfit,
      underglow: 'none'
    };
  }

  buyOrEquip(category, itemId, playerEarnings) {
    const list = this.items[category];
    if (!list) return { success: false, reason: '類別不存在' };

    const item = list.find(i => i.id === itemId);
    if (!item) return { success: false, reason: '物品不存在' };

    const costDeducted = item.owned ? 0 : item.cost;
    if (!item.owned) {
      if (playerEarnings < item.cost) {
        return { success: false, reason: '外送小費不足！再多送幾單吧！' };
      }
      item.owned = true;
      this.sound?.playUpgradeChime();
    }

    this.equipped[category] = itemId;
    if (category === 'outfit') {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('formosa.characterOutfit', itemId);
        }
      } catch (_) {}
    }
    this.applyUpgrades();
    return { success: true, item, costDeducted };
  }

  applyUpgrades() {
    // 1. Box upgrade effect on Boba
    if (this.equipped.box === 'cushion') {
      this.boba.springK = 14;
      this.boba.damping = 6.0;
    } else if (this.equipped.box === 'gyro') {
      this.boba.springK = 8;
      this.boba.damping = 9.0;
    } else {
      this.boba.springK = 18;
      this.boba.damping = 4.2;
    }

    // Preserve wear when switching unrelated equipment; re-equipping is not a repair.
    const sealRatio = Math.max(0, Math.min(1, this.boba.sealHp / this.boba.sealMaxHp));
    // 2. Seal upgrade effect
    if (this.equipped.seal === 'double') {
      this.boba.sealMaxHp = 180;
    } else if (this.equipped.seal === 'titanium') {
      this.boba.sealMaxHp = 300;
    } else {
      this.boba.sealMaxHp = 100;
    }
    this.boba.sealHp = this.boba.sealMaxHp * sealRatio;
    this.boba.boxEquipment = this.equipped.box;
    this.boba.rideHarshness = RIDE_FEEL[this.equipped.vehicle]?.harshness ?? 1;
    this.boba.applyHandlingModifiers();

    // 3. Vehicle Model handling & Performance
    let baseAccel = 18;
    let baseMaxSpeed = 20;

    if (this.equipped.vehicle === 'haomai') {
      baseAccel = 16;
      baseMaxSpeed = 19;
      this.scooter.crashResistance = 0.5; // High durability!
    } else if (this.equipped.vehicle === 'vespa') {
      baseAccel = 17;
      baseMaxSpeed = 25.5; // ~92 km/h!
      this.scooter.crashResistance = 0.8;
    } else if (this.equipped.vehicle === 'many') {
      baseAccel = 26; // High launch acceleration!
      baseMaxSpeed = 22;
      this.scooter.crashResistance = 1.0;
    } else if (this.equipped.vehicle === 'gas_tank') {
      baseAccel = 15;
      baseMaxSpeed = 21; // ~76 km/h
      this.scooter.crashResistance = 0.35; // Heavy steel frame and gas tanks absorb shock!
    } else if (this.equipped.vehicle === 'breeze50') {
      baseAccel = 24; // snappy off-the-line launch
      baseMaxSpeed = 18; // ~65 km/h
      this.scooter.crashResistance = 0.9;
    } else if (this.equipped.vehicle === 'wolf125') {
      baseAccel = 22;
      baseMaxSpeed = 26.5; // ~95 km/h high-speed roar!
      this.scooter.crashResistance = 0.7;
    } else if (RIDE_FEEL[this.equipped.vehicle]) {
      const feel = RIDE_FEEL[this.equipped.vehicle];
      baseAccel = feel.accel;
      baseMaxSpeed = feel.maxSpeed;
      this.scooter.crashResistance = feel.crash;
    } else {
      // Cygnus (Standard)
      this.scooter.crashResistance = 1.0;
    }
    // Lean angle and low-speed agility: scooters share one feel, heavy bikes each have their own.
    const feel = RIDE_FEEL[this.equipped.vehicle];
    this.scooter.maxLean = (feel?.lean ?? 32) * Math.PI / 180;
    this.scooter.steerAgility = feel?.agility ?? 1;

    // Exhaust upgrade boost
    if (this.equipped.exhaust === 'white_iron') {
      baseAccel += 5;
      baseMaxSpeed += 4;
    }

    this.scooter.acceleration = baseAccel;
    this.scooter.maxSpeed = baseMaxSpeed;
    // Getting off, getting back on and timed buffs restore the top speed from here.
    this.scooter.baseMaxSpeed = baseMaxSpeed;
    this.scooter.equippedVehicle = this.equipped.vehicle;
    this.scooter.equippedBox = this.equipped.box;
    this.scooter.equippedExhaust = this.equipped.exhaust;
    this.scooter.equippedMudguard = this.equipped.mudguard;
    this.scooter.equippedOutfit = this.equipped.outfit;
    this.scooter.equippedUnderglow = this.equipped.underglow || 'none';
    this.scooter.setMudguard?.(this.equipped.mudguard);
    this.scooter.setUnderglow?.(this.equipped.underglow);
  }

  getVehicleName() {
    const v = this.items.vehicle.find(i => i.id === this.equipped.vehicle);
    return v ? v.name : '125cc 勁戰四代';
  }
}
