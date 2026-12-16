// GameMode.js - Crazy Taxi Style Multi-Cargo Delivery Loop, Streak & Scoring
import { isTrick } from './ComboRules.js';
import * as THREE from 'three';
import { ORDER_TYPES, rollOrderType, rivalEta, RIVAL_TAUNTS, orderClock } from './OrderTypes.js';
import { RIVAL_LINES, RIVAL_TALK, pick, customerReview, crewRival, crewTaunt } from './StoryScript.js';

export const CARGO_TYPES = [
  { id: 'boba', name: '黑糖珍珠鮮奶兩杯', icon: '🧋', prep: '現煮珍珠波濤洶湧，小心封膜！' },
  { id: 'eggs', name: '特選紅殼土雞蛋一箱', icon: '🥚', prep: '易碎物品！小心路面坑洞顛簸！' },
  { id: 'shaved_ice', name: '滿料八寶全糖挫冰', icon: '🍧', prep: '熱氣逼人！趁挫冰山融化前快送！' },
  { id: 'fried_chicken', name: '逢甲大雞排+甜不辣', icon: '🍗', prep: '現炸燙手多汁！別讓外皮受潮軟爛！' },
  { id: 'beef_noodles', name: '永康街紅燒牛肉麵', icon: '🍜', prep: '熱湯滾燙濃郁！小心轉彎顛簸外溢，趁麵條軟爛前送達！' },
  { id: 'sweet_potato_balls', name: '夜市現炸雙色地瓜球', icon: '🍠', prep: '圓滾滾空氣感！小心路面顛簸壓扁，保持金黃酥脆！' }
];

export const CARGO_CHALLENGES = {
  boba: [
    { title: '原味不灑單', instruction: '茶湯保留 90%', bonus: 180, qualifies: (r) => r.liquidLeft >= 90 },
    { title: '完美封膜單', instruction: '封膜保留 85%', bonus: 200, qualifies: (r) => r.sealHp >= 85 }
  ],
  eggs: [
    { title: '完好如初單', instruction: '雞蛋 0 破損 (10/10)', bonus: 250, qualifies: (r) => r.eggsIntact === 10 },
    { title: '平穩巡航單', instruction: '至少保留 8 顆蛋', bonus: 160, qualifies: (r) => r.eggsIntact >= 8 }
  ],
  shaved_ice: [
    { title: '急凍特快單', instruction: '挫冰保留 75%', bonus: 220, qualifies: (r) => r.iceVolume >= 75 },
    { title: '極速消暑單', instruction: '剩餘 35 秒送達', bonus: 200, qualifies: (_r, t) => t >= 35 }
  ],
  fried_chicken: [
    { title: '滾燙酥脆單', instruction: '出爐溫度 > 70°C', bonus: 240, qualifies: (r) => r.chickenTemp >= 70 },
    { title: '喀滋爽脆單', instruction: '溫度保留 60°C 以上', bonus: 190, qualifies: (r) => r.chickenTemp >= 60 }
  ],
  beef_noodles: [
    { title: '熱騰騰濃郁高湯單', instruction: '高湯保留 85%', bonus: 240, qualifies: (r) => (r.soupVolume ?? 100) >= 85 },
    { title: '黃金三分鐘Q彈單', instruction: '麵條Q度保留 75%', bonus: 260, qualifies: (r) => (r.noodleTexture ?? 100) >= 75 }
  ],
  sweet_potato_balls: [
    { title: '完好如初地瓜球單', instruction: '地瓜球 0 壓扁 (12/12)', bonus: 280, qualifies: (r) => (r.ballsIntact ?? 12) === 12 },
    { title: '喀滋爽脆地瓜球單', instruction: '酥脆度保留 75% 以上', bonus: 220, qualifies: (r) => (r.crispiness ?? 100) >= 75 }
  ]
};

// Notes any order can carry.
export const QUIRKY_CUSTOMER_NOTES = [
  '請幫我送上五樓，老舊透天沒電梯，放門口紅地毯上即可！',
  '電鈴壞了千萬別按，家裡吉娃娃會狂吠，到了請在門口學貓叫一聲～',
  '放在一樓警衛室就好，但警衛阿伯很兇，請跟他說通關密碼：天王蓋地虎！',
  '如果巷口那隻小黑狗在追你，請幫我對牠按兩聲喇叭嚇退牠！',
  '請掛在三樓陽台垂下來的紅色塑膠繩上，我會自己拉上去。',
  '請不要敲門！小寶寶剛哄睡，到了請手機響一聲就掛斷！',
  '請從後門防火巷鑽進來，正門房東阿姨在收租我不敢出去！',
  '外送員辛苦了！門口鞋櫃上有放一罐冰麥香紅茶請自取！',
  '請停在白線內，對面二樓檢舉魔人正在架大砲鏡頭！',
  '我在開線上會議，到了請把餐放門口，不要說話！',
  '樓下那台白色機車是我的，可以掛在後照鏡上～',
  '我家阿嬤耳朵不好，按電鈴請按三長一短！',
  '餐點是要給加班的同事，請送到大樓櫃台說是「十二樓的宵夜」。',
  '巷子很窄，請不要騎進來，停巷口我自己出去拿！',
  '今天是我生日，可以的話跟我說聲生日快樂嗎？',
  '如果看到一隻橘貓坐在門口，牠是警衛，請跟牠打招呼。'
];

// Notes that only make sense for one kind of food (a fried-chicken note no
// longer turns up on an egg order).
export const CARGO_NOTES = {
  boba: [
    '請幫我跟店員說珍珠要現煮大波霸，小珍珠退散！',
    '全糖珍奶是我的靈魂之水！拜託別讓封膜破掉！',
    '吸管請幫我拿粗的，細的吸不起來珍珠會生氣。',
    '我的那杯是微糖，另一杯全糖是我老闆的，千萬不要拿錯！'
  ],
  eggs: [
    '土雞蛋一顆都不能少！今天晚上要吃十全大補溫泉蛋！',
    '蛋是要孵小雞的，開玩笑的啦，但還是不要破！',
    '阿嬤說破一顆扣一顆星，我只是轉達。'
  ],
  shaved_ice: [
    '天氣好熱！八寶挫冰如果融成水，我就要拿去冰冷凍庫了！',
    '煉乳請幫我跟老闆多要一圈，謝謝！',
    '我在頂樓加蓋，很熱，冰真的會融很快，拜託了。'
  ],
  fried_chicken: [
    '老闆說雞排要切不要辣，但如果太燙可以先幫我吹涼！',
    '請幫我多拿兩包胡椒鹽，沒有的話我會哭。',
    '袋口請不要綁死，悶到會軟掉！'
  ],
  beef_noodles: [
    '湯汁千萬不能灑出來！昨天的外送員灑出來我給了一星！',
    '湯跟麵有分開裝嗎？沒有的話請騎快一點，麵會爛！',
    '酸菜請幫我多夾一點，辣油放旁邊。',
    '我碗公都準備好了，就等你的湯。'
  ],
  sweet_potato_balls: [
    '地瓜球請不要壓到，我要拍照打卡！',
    '梅子粉另外放，小孩不吃酸的。',
    '上次送來變成地瓜餅，這次拜託放最上面！'
  ]
};

// Half the time a note about the food itself, otherwise a general one.
export function customerNote(cargoId, rng = Math.random) {
  const own = CARGO_NOTES[cargoId] || [];
  const list = own.length && rng() < 0.5 ? own : QUIRKY_CUSTOMER_NOTES;
  return list[Math.floor(rng() * list.length) % list.length];
}

// Lines live in StoryScript.js (several per cargo and tier, picked at random).
export function getCustomerReview(cargoId, stars, rng, why) {
  return customerReview(cargoId, stars, rng, why);
}

export const COMBO_TIME_BONUS = 3;  // seconds per trick
export const COMBO_TIME_CAP = 15;   // most tricks can add to one order

export class GameMode {
  constructor(soundManager, bobaPhysics) {
    this.sound = soundManager;
    this.boba = bobaPhysics;

    this.state = 'START'; // START, DELIVERING, SUMMARY, GAME_OVER
    this.score = 0;
    this.combos = [];
    this.comboMultiplier = 1;

    // Stunt chain (炸街連段): stunts inside the window raise the multiplier; the
    // bonus portion is banked and only paid out if the chain ends without a crash.
    this.chainWindow = 4.5;
    this.chainCount = 0;
    this.chainTimer = 0;
    this.chainBank = 0;
    this.bestChain = 0;
    this.orderStuntCash = 0;
    this.onChainEvent = null; // (type: 'cashout' | 'broken', data)

    // Mission specs
    this.currentOrderIdx = 0;
    this.orders = [];
    this.currentTarget = null;
    this.timeRemaining = 65; // seconds
    this.totalEarnings = 0;
    this.streak = 0; // Consecutive delivery streak
    this.ordersCompleted = 0; // Lifetime (this session), unlike streak which resets on failure
    this.ordersIssued = 0;
    this.orderType = ORDER_TYPES.normal;
    this.stops = [];
    this.stopIdx = 0;
    this.rival = null;
    this.rng = Math.random;
    this.onStopReached = null; // (stopNumber, totalStops) => void
    this.onRivalTaunt = null;  // (text) => void
    this.arrivalProgress = 0;
    this.deliveryRadius = 3.5;
    this.deliveryHoldSeconds = 0.75;

    // Current Cargo & Quirky Note
    this.currentCargo = CARGO_TYPES[0];
    this.currentNote = QUIRKY_CUSTOMER_NOTES[0];

    // 3D Navigation Arrow
    this.navArrow = this.createNavArrow();

    // Callbacks for UI updates
    this.onStateChange = null;
    this.onComboPopup = null;
    this.onCargoChange = null;
    this.onOrderReceived = null;
  }

  createNavArrow() {
    const arrow = new THREE.Group();
    // A flat chevron reads as direction from the chase camera, unlike a cone base.
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.75); shape.lineTo(0.5, 0.25);
    shape.lineTo(0.18, 0.13); shape.lineTo(0.18, 0.6);
    shape.lineTo(-0.18, 0.6); shape.lineTo(-0.18, 0.13);
    shape.lineTo(-0.5, 0.25); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    arrow.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x8edbc3, side: THREE.DoubleSide })));
    return arrow;
  }

  // A daily challenge can pin the cargo (e.g. 挫冰之日); otherwise use the default.
  pickCargo(fallback) {
    return CARGO_TYPES.find(c => c.id === this.forcedCargoId) || fallback;
  }

  // `from` ({ x, z, heading }) makes the first order one that lies straight up the road, so a new
  // shift doesn't open with a U-turn. Without it, the first order is destinations[0].
  initMissions(destinations, from = null) {
    this.orders = destinations;
    this.currentOrderIdx = from ? firstOrderAhead(destinations, from) : 0;
    this.streak = 0;
    this.currentTarget = this.orders[this.currentOrderIdx];
    this.timeRemaining = 65;
    this.currentCargo = this.pickCargo(CARGO_TYPES[0]);
    this.boba.setCargoType(this.currentCargo.id);
    this.updateBeacons();
  }

  get challenge() {
    const list = CARGO_CHALLENGES[this.currentCargo.id] || CARGO_CHALLENGES.boba;
    return list[this.currentOrderIdx % list.length];
  }

  getChallengeLabel() {
    return `${this.challenge.title} · ${this.challenge.instruction} · 額外 $${this.challenge.bonus}`;
  }

  getCourierRank() {
    if (this.streak >= 4) return '👑 九天玄女車神 · 4大委託大滿貫通關！';
    if (this.totalEarnings > 3500) return '👑 九天玄女車神';
    if (this.totalEarnings > 1800) return '🏆 北宜公路傳奇';
    if (this.totalEarnings > 600) return '⚡ 巷弄鑽縫俠';
    return '🛵 菜鳥外送猴';
  }

  updateBeacons() {
    this.orders.forEach(order => {
      if (order.beaconMesh) order.beaconMesh.visible = this.state !== 'EXPLORING' && (order === this.currentTarget);
      // Later stops of a multi-drop order glow too, so the route is readable.
      if (order.beaconMesh && this.stops?.includes(order) && this.state === 'DELIVERING') order.beaconMesh.visible = true;
    });
  }

  startDelivery(mode = 'delivery') {
    this.arrivalProgress = 0;
    this.resetOrderStunts();
    this.state = mode === 'practice' ? 'EXPLORING' : 'DELIVERING';
    this.timeRemaining = 65;
    this.ordersIssued = 0;
    if (mode !== 'practice') this.setupOrderType();
    else if (this.boba) this.boba.decayScale = 1; // free riding has no stretched clock
    this.currentNote = customerNote(this.currentCargo?.id);
    this.navArrow.visible = this.state === 'DELIVERING';
    this.updateBeacons();
    if (mode !== 'practice') {
      this.sound?.playAppNotification();
      this.sound?.speak(`新訂單！${this.currentCargo.name}，送往 ${this.currentTarget.name}！`);
      if (this.onOrderReceived) {
        this.onOrderReceived({
          cargo: this.currentCargo,
          customer: this.currentTarget.name,
          note: this.currentNote,
          bonus: this.challenge.bonus,
          challenge: this.challenge.title,
          orderType: this.orderType,
          stops: this.stops.length
        });
      }
    } else {
      this.sound?.speak('自由練車，沒有倒數。先熟悉油門和煞車，再慢慢逛街吧！');
    }
    if (this.onCargoChange) this.onCargoChange(this.currentCargo);
    if (this.onStateChange) this.onStateChange(this.state);
  }

  addCombo(title, points) {
    if (this.state !== 'DELIVERING') return;
    // Street encounters (riding past a stall, a temple, a shop) score their points
    // but do not build the chain or buy time: the chain is for tricks.
    if (!isTrick(title)) {
      this.score += points;
      this.onComboPopup?.(title, points);
      return;
    }
    this.chainCount++;
    this.chainTimer = this.chainWindow;
    this.bestChain = Math.max(this.bestChain, this.chainCount);
    this.comboMultiplier = Math.min(5, 1 + (this.chainCount - 1) * 0.5);

    // Base points are safe immediately; the multiplier bonus rides on the chain.
    const bonus = Math.round(points * (this.comboMultiplier - 1));
    this.score += points;
    this.chainBank += bonus;
    // Tricks buy a little time, but only so much per order, so the clock still matters.
    const gain = Math.min(COMBO_TIME_BONUS, Math.max(0, COMBO_TIME_CAP - (this.orderTimeBonus || 0)), (this.clockCap || 99) - this.timeRemaining);
    if (gain > 0) {
      this.timeRemaining += gain;
      this.orderTimeBonus = (this.orderTimeBonus || 0) + gain;
      this.onTimeBonus?.(gain);
    }
    if (this.chainCount > 1) this.sound?.playComboSound(Math.min(this.chainCount - 1, 4));

    if (this.onComboPopup) {
      this.onComboPopup(title, points + bonus, this.comboMultiplier);
    }
  }

  cashOutChain() {
    const bank = this.chainBank;
    const count = this.chainCount;
    this.resetChain();
    if (count < 2 || bank <= 0) return;
    this.score += bank;
    const cash = Math.floor(bank / 20);
    this.orderStuntCash += cash;
    this.sound?.playCelebrationChime?.();
    if (this.onChainEvent) this.onChainEvent('cashout', { count, bank, cash });
  }

  breakChain() {
    const bank = this.chainBank;
    const count = this.chainCount;
    this.resetChain();
    if (count < 2 || bank <= 0) return;
    if (this.onChainEvent) this.onChainEvent('broken', { count, bank });
  }

  resetChain() {
    this.chainCount = 0;
    this.chainTimer = 0;
    this.chainBank = 0;
    this.comboMultiplier = 1;
  }

  update(dt, playerPos, speed = 0) {
    if (this.state !== 'DELIVERING') return;

    // 1. Countdown timer (held while the rider is on a side job: a taxi fare or an NPC errand)
    if (!this.clockHeld) this.timeRemaining -= dt;

    if (this.chainCount > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) this.cashOutChain();
    }

    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.streak = 0;
      this.gameOver('時間到！外送逾時，顧客取消訂單！');
      return;
    }

    // Critical cargo failure checks
    if (this.currentCargo.id === 'boba' && (this.boba.liquid <= 1 || Math.round(this.boba.liquid) <= 0)) {
      this.streak = 0;
      this.gameOver('珍奶全灑光了！顧客憤怒退單！');
      return;
    } else if (this.currentCargo.id === 'eggs' && this.boba.eggsIntact <= 0) {
      this.streak = 0;
      this.gameOver('整箱雞蛋全破成蛋花湯！顧客拒收退單！');
      return;
    } else if (this.currentCargo.id === 'shaved_ice' && this.boba.iceVolume <= 5) {
      this.streak = 0;
      this.gameOver('挫冰化成洗碗水！顧客拒收退單！');
      return;
    } else if (this.currentCargo.id === 'fried_chicken' && (this.boba.chickenTemp <= 30 || this.boba.crispiness <= 10)) {
      this.streak = 0;
      this.gameOver('雞排徹底冷掉軟爛！顧客憤怒退單！');
      return;
    }

    // 1.5 Rival courier racing to the same customer
    if (this.rival) {
      if (this.rival.eta === null) {
        this.rival.eta = rivalEta(Math.hypot(playerPos.x - this.currentTarget.pos.x, playerPos.z - this.currentTarget.pos.z), this.orderMeters || 0);
      }
      if (!this.clockHeld) this.rival.elapsed += dt;
      const taunt = RIVAL_TAUNTS[this.rival.taunted];
      if (taunt && this.rivalProgress >= taunt[0]) {
        this.rival.taunted++;
        // The crew's tone follows the story (main.js sets rivalStage).
        const stage = RIVAL_TALK[this.rivalStage?.()] ? this.rivalStage() : 'rival';
        this.onRivalTaunt?.(crewTaunt(this.rival.who, stage, this.rival.taunted === 1 ? 'early' : 'late'), this.rival.who?.name);
      }
      if (this.rivalProgress >= 1) {
        this.streak = 0;
        this.settleRival(false);
        this.gameOver(RIVAL_LINES.lost);
        return;
      }
    }

    // 2. Check Arrival at Destination Beacon
    if (this.currentTarget) {
      const dist = Math.hypot(playerPos.x - this.currentTarget.pos.x, playerPos.z - this.currentTarget.pos.z);
      // Require a brief slow stop; a high-speed drive-through is not a handoff.
      if (dist <= this.deliveryRadius && Math.abs(speed) <= 1) {
        this.arrivalProgress = Math.min(1, this.arrivalProgress + dt / this.deliveryHoldSeconds);
        if (this.arrivalProgress >= 1) {
          if (this.stopIdx < this.stops.length - 1) this.advanceStop();
          else this.completeOrder();
        }
      } else this.arrivalProgress = 0;

      // Animate 3D Customer NPC & Ground Handoff Progress Ring at Beacon
      const beacon = this.currentTarget.beaconMesh;
      if (beacon) {
        this.beaconAnimTimer = (this.beaconAnimTimer || 0) + dt;
        const progRing = beacon.getObjectByName('handoffProgressRing');
        if (progRing) {
          progRing.visible = this.arrivalProgress > 0;
          const s = Math.max(0.08, this.arrivalProgress);
          progRing.scale.set(s, 1, s);
        }
        const npc = beacon.getObjectByName('customerNpc');
        if (npc) {
          const dx = playerPos.x - (this.currentTarget.pos.x + npc.position.x);
          const dz = playerPos.z - (this.currentTarget.pos.z + npc.position.z);
          npc.rotation.y = Math.atan2(dx, dz);
          const crystal = npc.getObjectByName('customerOrderCrystal');
          if (crystal) {
            crystal.rotation.y += dt * 3.2;
            crystal.position.y = 1.78 + Math.sin(this.beaconAnimTimer * 4.5) * 0.08;
          }
          const rArm = npc.getObjectByName('customerRightArm');
          if (rArm) {
            if (this.arrivalProgress > 0) {
              rArm.rotation.x = -1.25;
              rArm.rotation.z = Math.sin(this.beaconAnimTimer * 14.0) * 0.35;
              npc.position.y = Math.abs(Math.sin(this.beaconAnimTimer * 10.0)) * 0.14;
            } else if (dist < 28) {
              rArm.rotation.x = -2.4;
              rArm.rotation.z = 0.25 + Math.sin(this.beaconAnimTimer * 9.0) * 0.38;
              npc.position.y = 0;
            } else {
              rArm.rotation.x = 0;
              rArm.rotation.z = 0;
              npc.position.y = 0;
            }
          }
        }
      }

      // Update Nav Arrow
      if (this.navArrow) {
        this.navArrow.position.set(playerPos.x, playerPos.y + 2.4, playerPos.z);
        this.navArrow.lookAt(this.currentTarget.pos.x, this.navArrow.position.y, this.currentTarget.pos.z);
      }
    }
  }

  advanceStop() {
    this.stopIdx++;
    this.currentTarget = this.stops[this.stopIdx];
    this.arrivalProgress = 0;
    this.timeRemaining = Math.min(this.timeRemaining + (this.orderType.stopTimeBonus || 0), this.clockCap || 99);
    this.updateBeacons();
    this.sound?.playAppNotification?.();
    this.onStopReached?.(this.stopIdx, this.stops.length);
  }

  completeOrder() {
    if (this.state !== 'DELIVERING') return;
    this.cashOutChain();
    this.state = 'SUMMARY';
    this.streak++;
    this.ordersCompleted++;
    const result = this.boba.getDeliveryResult();

    // Generate personalized customer feedback review
    result.comment = getCustomerReview(this.currentCargo.id, result.stars, undefined, result.why);
    this.lastOrder = { stars: result.stars, orderType: this.orderType.id, at: this.ordersCompleted };
    if (this.rival) this.settleRival(true);

    // Calculate delivery earnings
    const baseTip = result.stars * 85;
    const speedBonus = Math.floor(this.timeRemaining * 12);
    const streakBonus = (this.streak - 1) * 60;
    const challengeBonus = this.challenge.qualifies(result, this.timeRemaining) ? this.challenge.bonus : 0;
    const stuntBonus = this.orderStuntCash;
    // Rush doubles the quality tip; multi-stop and a won race pay a flat bonus.
    const typeBonus = this.orderType.id === 'rush' ? baseTip : this.orderType.bonus || 0;
    const orderTotal = baseTip + speedBonus + streakBonus + challengeBonus + stuntBonus + typeBonus;

    result.comment += challengeBonus
      ? ` 【${this.challenge.title}】達成加碼 $${challengeBonus}！`
      : ` 下次挑戰：${this.challenge.instruction}。`;

    this.totalEarnings += orderTotal;
    this.score += orderTotal * 2;

    this.sound?.playCelebrationChime();
    this.sound?.speak(`訂單完成！獲得 ${result.stars} 顆星！${result.comment}`);

    if (this.onStateChange) {
      this.onStateChange(this.state, {
        result,
        orderTotal,
        // payout holds money only, so its values always sum to orderTotal.
        payout: { baseTip, speedBonus, streakBonus, challengeBonus, stuntBonus, typeBonus },
        bestChain: this.bestChain,
        orderTypeLabel: this.orderType.label,
        totalEarnings: this.totalEarnings,
        streak: this.streak,
        courierRank: this.getCourierRank(),
        cargo: this.currentCargo,
        customer: this.currentTarget.name,
        note: this.currentNote
      });
    }
  }

  nextOrder() {
    this.arrivalProgress = 0;
    this.resetOrderStunts();
    // Skip past every stop the last order already visited (multi-drop uses two).
    this.currentOrderIdx = (this.currentOrderIdx + Math.max(1, this.stops.length)) % this.orders.length;

    // Randomly select next cargo type
    this.currentCargo = this.pickCargo(CARGO_TYPES[Math.floor(Math.random() * CARGO_TYPES.length)]);
    this.boba.setCargoType(this.currentCargo.id);

    this.currentTarget = this.orders[this.currentOrderIdx];
    this.currentNote = customerNote(this.currentCargo?.id);
    this.setupOrderType();
    this.updateBeacons();

    this.state = 'DELIVERING';
    this.sound?.playAppNotification();
    this.sound?.speak(`接獲新單！${this.currentCargo.name}，送往 ${this.currentTarget.name}！`);

    if (this.onOrderReceived) {
      this.onOrderReceived({
        cargo: this.currentCargo,
        customer: this.currentTarget.name,
        note: this.currentNote,
        bonus: this.challenge.bonus,
        challenge: this.challenge.title,
        orderType: this.orderType,
        stops: this.stops.length
      });
    }

    if (this.onCargoChange) this.onCargoChange(this.currentCargo);
    if (this.onStateChange) this.onStateChange(this.state);
  }

  // Roll this order's type and apply its rules (time, stops, rival).
  setupOrderType() {
    const type = rollOrderType(this.ordersIssued++, this.rng);
    this.orderType = type;
    // A 搶單 order is against one named member of the crew.
    this.rival = type.id === 'rival' ? { elapsed: 0, eta: null, taunted: 0, delaysUsed: 0, who: crewRival(this.rng || Math.random) } : null;
    this.stops = [this.currentTarget];
    if (type.stops > 1 && this.orders.length > 1) {
      const next = this.orders[(this.currentOrderIdx + 1) % this.orders.length];
      if (next !== this.currentTarget) this.stops.push(next);
    }
    this.stopIdx = 0;
    // The clock follows the street distance (routeMeters is set by the app; without it, the type's time).
    let meters = 0;
    if (this.routeMeters) {
      meters = this.routeMeters(this.stops[0].pos, null) || 0;
      for (let i = 1; i < this.stops.length; i++) meters += this.routeMeters(this.stops[i].pos, this.stops[i - 1].pos) || 0;
    }
    this.orderMeters = meters;
    this.timeRemaining = orderClock(type, meters);
    this.clockCap = Math.max(99, this.timeRemaining + 15);
    // Food that spoils with time gets the same stretch, so a long trip is not doomed from the start.
    if (this.boba) this.boba.decayScale = Math.min(1, ORDER_TYPES.normal.time / this.timeRemaining);
  }

  delayRival(seconds = 3.0) {
    if (!this.rival || (this.rival.delaysUsed || 0) >= 3) return false;
    this.rival.delaysUsed = (this.rival.delaysUsed || 0) + 1;
    if (this.rival.eta !== null) {
      this.rival.eta += seconds;
    } else {
      this.rival.elapsed = Math.max(0, this.rival.elapsed - seconds);
    }
    return true;
  }

  // Keep the score against this crew member and note the result for the story.
  settleRival(playerWon) {
    const who = this.rival?.who;
    if (!who) return;
    this.rivalTally ??= {};
    const t = this.rivalTally[who.id] ??= { won: 0, lost: 0 };
    if (playerWon) t.won++; else t.lost++;
    this.lastRival = { who, playerWon, tally: { ...t } };
  }

  get rivalProgress() {
    return this.rival?.eta ? Math.min(1, this.rival.elapsed / this.rival.eta) : 0;
  }

  resetOrderStunts() {
    this.orderTimeBonus = 0;
    this.resetChain();
    this.bestChain = 0;
    this.orderStuntCash = 0;
  }

  gameOver(reason) {
    this.lastFail = { reason, count: (this.lastFail?.count || 0) + 1 };
    this.resetChain();
    this.state = 'GAME_OVER';
    this.sound?.playGameOverSound?.();
    this.sound?.speak('外送失敗！');
    if (this.onStateChange) {
      this.onStateChange(this.state, {
        reason,
        score: this.score,
        earnings: this.totalEarnings,
        streak: this.streak,
        courierRank: this.getCourierRank()
      });
    }
  }

  getDistanceToTarget(playerPos) {
    if (!this.currentTarget) return 0;
    return Math.round(playerPos.distanceTo(this.currentTarget.pos));
  }

  getDeliveryGuidance(playerPos, heading, speed) {
    if (this.state !== 'DELIVERING' || !this.currentTarget) return '';
    const dx = this.currentTarget.pos.x - playerPos.x;
    const dz = this.currentTarget.pos.z - playerPos.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= this.deliveryRadius) {
      return Math.abs(speed) > 1 ? '已到交貨區 · 按住煞車停穩' : '正在交貨 · 保持停穩';
    }
    if (distance < 15) return '目的地就在附近 · 減速靠近光柱';
    const angle = Math.atan2(Math.sin(Math.atan2(dx, dz) - heading), Math.cos(Math.atan2(dx, dz) - heading));
    if (Math.abs(angle) > Math.PI * 0.72) return '目的地在後方 · 找安全路口迴轉';
    // Heading rises when turning left (A), so a positive angle is on the rider's left.
    if (angle > 0.35) return '目的地在左前方 · 留意可通行路口';
    if (angle < -0.35) return '目的地在右前方 · 留意可通行路口';
    return '朝前方目的地前進 · 光柱旁停穩交貨';
  }
}

// First order of a shift: the nearest destination 60–300 m ahead that sits on the
// rider's own road (no turn needed, so a new player can just ride to it). Failing
// that, the nearest within ~11° of straight ahead, else 0.
export function firstOrderAhead(destinations, { x, z, heading }) {
  let best = 0;
  let bestScore = Infinity;
  destinations.forEach((d, i) => {
    const dx = d.pos.x - x;
    const dz = d.pos.z - z;
    const dist = Math.hypot(dx, dz);
    const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - heading), Math.cos(Math.atan2(dx, dz) - heading));
    if (dist < 60 || dist > 300 || Math.abs(off) >= 0.2) return;
    const sameRoad = Math.abs(dist * Math.sin(off)) < 4;
    const score = dist + (sameRoad ? 0 : 1000);
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}
