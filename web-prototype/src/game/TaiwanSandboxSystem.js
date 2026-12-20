// TaiwanSandboxSystem.js - GTA Taipei Sandbox Mechanics:
// 1. On-Foot Mode & Vehicle Hijacking (下車漫步與街頭搶車/換車)
// 2. Taiwanese Story NPC Dialogue Beacons (台味劇情任務與對白)
// 3. Wanted Star Level & Police Evading (通緝星級與警匪追逐)
// 4. Meme Horn & Taiwanese Voice Shoutouts (台味迷因按喇叭與街頭喊話)

import * as THREE from 'three';
import { createPacer, stepPacer } from './RacePacer.js';
import { PROLOGUE, QUEST_SCRIPT, radioAlerts, TAXI_DESTINATIONS, TAXI_PASSENGERS, TAXI_LINES, afterChatLines, REMATCH, REMATCH_REWARD, LEOPARD_REMATCH, LEOPARD_REMATCH_REWARD, XIAOMEI_RUN, STREET_FAVOR_SPOTS, STREET_FAVOR_REWARD, favorRoute, favorClock, streetFavor, XIAOMEI_RUN_REWARD, XIAOMEI_ARC, XIAOMEI_ARC_STEPS, xiaomeiIdentity, compassWord, countySpecial, COUNTY_SPECIAL_REWARD, storeTalk, storeGreeting, runChatterStage, runChatterLine, racePacerPos, questHint, pick } from './StoryScript.js';
import { storyPlaces } from './CountyPlaces.js';
import { pacerOnRoute } from './RoutePlanner.js';
import { createDetailedRider } from '../models/VehicleModels.js';
import { applyWalkingRiderOutfit } from './CharacterOutfits.js';
import { pushOutOfStatic } from '../physics/SolidBodies.js';
import { WORLD_BOUNDS } from '../city/ExplorationWorld.js';
import { taxiClock } from './OrderTypes.js';

const FOOT_RADIUS = 0.42;
const SCOOTER_RADIUS = 0.55;
const CAR_RADIUS = 1.0;


// Radians per second the walker turns while A or D is held.
export const FOOT_TURN_RATE = 2.6;

// On-foot input: turn > 0 turns left (A), move > 0 walks forward (W).
export function footInput(keys) {
  let turn = 0, move = 0;
  if (keys['a'] || keys['arrowleft']) turn += 1;
  if (keys['d'] || keys['arrowright']) turn -= 1;
  if (keys['w'] || keys['arrowup']) move += 1;
  if (keys['s'] || keys['arrowdown']) move -= 1;
  return { turn, move };
}

// Phones have no F/E/WASD keys: point at the on-screen buttons instead.
export function forTouch(text, touch = typeof document !== 'undefined' && document.body?.classList?.contains('touch-enabled')) {
  if (!touch) return text;
  return text
    .replace(/使用 W\/A\/S\/D 步行，Shift 跑步，/, '用左下方向鍵步行，')
    .replace(/按 \[F\] 發動機車/, '按左下「上車」發動機車')
    .replace(/再按 \[F\] 上車/, '再按左下「上車」')
    .replace(/按 \[F\] 上車/, '按左下「上車」')
    .replace(/按 \[F\] /, '按左下「上車」');
}

// Fastest the scooter may be rolling for F / the touch button to get the rider off.
export const DISMOUNT_MAX_KMH = 10;

// Real streets: how much longer than its scripted 75 s one of Xiaomei's story
// runs gets for `meters` of street (25 s to get going, then 5 m/s with lights).
export function arcClockScale(meters, base = 75) {
  return Math.max(1, (25 + Math.max(0, meters) / 5) / base);
}

// How far behind the parked scooter the player stands when the shift opens on foot.
export const PROLOGUE_STAND_BACK = 2;

export class TaiwanSandboxSystem {
  constructor(scene, factory, sound, controller, traffic, gameMode) {
    this.scene = scene;
    this.factory = factory;
    this.sound = sound;
    this.controller = controller;
    this.traffic = traffic;
    this.gameMode = gameMode;

    // 1. Player State: 'driving' | 'on_foot'
    this.playerMode = 'driving';
    this.footPos = new THREE.Vector3(0, 0, 0);
    this.footHeading = 0;
    this.footSpeed = 0;
    this.footY = 0;
    this.footJumpVel = 0;
    this.isFootGrounded = true;
    this.walkAnimPhase = 0;
    this.drivenVehicleType = 'scooter'; // 'scooter' | 'taxi' | 'van' | 'truck'
    this.hijackedMesh = null;
    this.originalScooterVisible = true;
    this.parkedScooterPos = null;

    // Create On-Foot Pedestrian Character with Articulated Limbs
    this.footRider = this.createWalkingPlayerCharacter();
    this.footRider.name = 'playerOnFootRider';
    this.footRider.visible = false;
    this.scene.add(this.footRider);

    // 2. NPC Story Quest Beacons
    this.quests = [
      {
        id: 'ming_tea',
        avatar: '👨‍🦱',
        // ~31 m straight up the start sidewalk, so the prologue walk stays short.
        pos: new THREE.Vector3(-5.5, 0, -104),
        rewardText: '現金 $1200 ＋ 滿格氮氣瓶',
        rewardMoney: 1200,
        timeLimit: 65,
        targetPos: new THREE.Vector3(0, 0, 130),
        color: 0xf59e0b,
        symbol: '明',
        completed: false
      },
      {
        id: 'xiaomei_betelnut',
        avatar: '💃',
        pos: new THREE.Vector3(-6.8, 0, 15),
        rewardText: '現金 $1500 ＋ 結冰水補給',
        rewardMoney: 1500,
        timeLimit: 75,
        // Ming's shop: the betel nut is for his mechanic, 阿國師.
        targetPos: new THREE.Vector3(0, 0, -110),
        color: 0xec4899,
        symbol: '美',
        completed: false
      },
      {
        id: 'strong_race',
        avatar: '🏍️',
        pos: new THREE.Vector3(6.5, 0, 110),
        rewardText: '現金 $2000 ＋ 傳奇白鐵管榮譽',
        rewardMoney: 2000,
        // A real race: ~320 m north up the main road to the roundabout
        // (it used to finish 50 m away). Stops short of the gate's island.
        timeLimit: 50,
        targetPos: new THREE.Vector3(0, 0, -212),
        color: 0x06b6d4,
        symbol: '強',
        race: { tag: '阿強', tagColor: '#06b6d4' },
        completed: false
      },
      // Act 2: both appear only after the race is won (`requires`).
      {
        id: 'guoshi_wolf',
        avatar: '🔧',
        pos: new THREE.Vector3(6.2, 0, -100),
        rewardText: '現金 $1800 ＋ 阿國師的一句稱讚',
        rewardMoney: 1800,
        timeLimit: 70,
        targetPos: new THREE.Vector3(-65, 0, 115),
        color: 0xff7043,
        symbol: '國',
        requires: 'strong_race',
        completed: false
      },
      {
        id: 'crew_convoy',
        avatar: '🍱',
        pos: new THREE.Vector3(50, 0, 5.5),
        rewardText: '現金 $2200 ＋ 阿強車隊群組邀請',
        rewardMoney: 2200,
        timeLimit: 80,
        // Just short of the junction's landmark sign post.
        targetPos: new THREE.Vector3(-117, 0, -115),
        color: 0x7e57c2,
        symbol: '黑',
        requires: 'guoshi_wolf',
        completed: false
      },
      // Act 3: a second race, southbound, against an out-of-town crew boss.
      {
        id: 'leopard_race',
        avatar: '🐆',
        pos: new THREE.Vector3(-6.5, 0, -190),
        rewardText: '現金 $3000 ＋ 外地車隊從此不再踏進來',
        rewardMoney: 3000,
        // ~400 m south down the whole main road: a little faster than Ah-Qiang's pace.
        timeLimit: 60,
        targetPos: new THREE.Vector3(0, 0, 205),
        color: 0xfdd835,
        symbol: '豹',
        requires: 'crew_convoy',
        race: { tag: '阿豹', tagColor: '#f9a825' },
        completed: false
      },
      // One quest that is different in every county (StoryScript COUNTY_SPECIALS):
      // a local person on the old-street corner, a run across town to the market avenue.
      {
        id: 'county_special',
        avatar: '📍',
        pos: new THREE.Vector3(-58.5, 0, -6.5),
        rewardText: `現金 $${COUNTY_SPECIAL_REWARD} ＋ 在地人的交情`,
        rewardMoney: COUNTY_SPECIAL_REWARD,
        timeLimit: 75,
        targetPos: new THREE.Vector3(125, 0, 108),
        color: 0x26a69a,
        symbol: '在',
        requires: 'ming_tea',
        doneIn: {},
        completed: false
      },
      // Neighbours with a small errand; a new one at another corner after each (STREET_FAVORS).
      {
        id: 'street_favor',
        avatar: '🙋',
        pos: new THREE.Vector3(STREET_FAVOR_SPOTS[0].x, 0, STREET_FAVOR_SPOTS[0].z),
        rewardText: `現金 $${STREET_FAVOR_REWARD} ＋ 街坊的人情`,
        rewardMoney: STREET_FAVOR_REWARD,
        timeLimit: 45,
        targetPos: new THREE.Vector3(STREET_FAVOR_SPOTS[3].x, 0, STREET_FAVOR_SPOTS[3].z),
        color: 0xffb74d,
        symbol: '託',
        requires: 'ming_tea',
        favorIdx: 0,
        repeatable: true,
        completed: false
      }
    ];

    // What each quest starts as, before rematches change its clock and reward.
    for (const q of this.quests) q.base = { rewardText: q.rewardText, rewardMoney: q.rewardMoney, timeLimit: q.timeLimit, targetPos: q.targetPos };
    // Where Xiaomei's own story sends the player (XIAOMEI_ARC's `to`).
    this.arcSpots = {
      market: new THREE.Vector3(118, 0, 0),
      finance: new THREE.Vector3(65, 0, -108),
      oldStreet: new THREE.Vector3(-65, 0, -108)
    };
    this.setStoryPlaces(storyPlaces('TAIPEI'));

    this.activeQuest = null;
    this.questTimer = 0;
    this.beaconMeshes = [];
    this.createQuestBeacons();

    // 3. Meme Horn Shoutout List
    this.shoutVoices = [
      '叭三小啦！',
      '阿伯初四了啦！',
      '閃啦閃啦，撞到不賠喔！',
      '借過借過！趕送單啦！',
      '跨蝦小！沒看過壓車喔！',
      '前面的會不會開車啦！',
      '油門催到底啦！'
    ];

    // 4. Crazy Taxi Passenger Side Mission System
    this.initTaxiPassengers();

    // 5. 3D Overhead Navigation Compass Arrow
    this.createNavigationArrow();

    // 6. Prologue Progression State
    this.prologueActive = false;
    this.prologueStage = 'completed';
    this.scooterLocked = false;
    this.bigIceMilkTeaTimer = 0;

    // 7. Walk-In Stores System (7-11, 永和豆漿, 雙子星檳榔攤)
    this.initStores();

    // 8. UI References
    const byId = id => (typeof document !== 'undefined' && typeof document.getElementById === 'function')
      ? document.getElementById(id)
      : null;
    this.dom = {
      prompt: byId('vehicle-interact-prompt'),
      promptText: byId('prompt-text'),
      wantedBadge: byId('wanted-badge'),
      wantedStars: byId('wanted-stars'),
      wantedSub: byId('wanted-sub'),
      questModal: byId('quest-dialog-modal'),
      questAvatar: byId('quest-avatar'),
      questNpcName: byId('quest-npc-name'),
      questNpcTitle: byId('quest-npc-title'),
      questDialogueText: byId('quest-dialogue-text'),
      questRewardVal: byId('quest-reward-val'),
      btnAcceptQuest: byId('btn-accept-quest'),
      btnDeclineQuest: byId('btn-decline-quest'),
      speechBubble: byId('speech-bubble'),
      speechText: byId('speech-text'),
      btnHijack: byId('btn-hijack'),
      // GTA Radio DOM
      radioBanner: byId('radio-banner'),
      radioFreq: byId('radio-banner-freq'),
      radioName: byId('radio-banner-name'),
      btnRadio: byId('btn-radio'),
      // Crazy Taxi Meter DOM
      taxiMeter: byId('taxi-meter-hud'),
      taxiTimer: byId('taxi-timer'),
      taxiFareVal: byId('taxi-fare-val'),
      taxiDestName: byId('taxi-dest-name'),
      taxiNote: byId('taxi-passenger-note'),
      // Prologue DOM
      prologueBanner: byId('prologue-banner'),
      prologueDesc: byId('prologue-desc'),
      // Walk-In Store Modal DOM
      storeModal: byId('store-dialog-modal'),
      storeAvatar: byId('store-avatar'),
      storeName: byId('store-name'),
      storeGreeting: byId('store-greeting'),
      storeItemsList: byId('store-items-list'),
      storeCashVal: byId('store-cash-val'),
      btnCloseStore: byId('btn-close-store')
    };

    this.setupUIHandlers();
    this.setupTrafficRadioBroadcasts();
  }

  // Move the story onto a real-street district: quest givers, their
  // destinations, the shops and the taxi fares go to the spots in `layout`
  // (city/real/RealStory.js). `routeLength(a, b)` is the distance by street,
  // used to keep every clock as generous per metre as on the original avenue;
  // `routePath(a, b)` gives the racer his street route.
  useRealStreets(layout, { routeLength = null, routePath = null } = {}) {
    this.realStory = layout;
    this.realRoutePath = routePath;
    const move = (group, p) => group?.position.set(p.x, group.position.y, p.z);
    this.quests = this.quests.filter(q => {
      const spot = layout.quests[q.id], beacon = this.beaconMeshes.find(b => b.quest === q);
      if (!spot) { if (beacon) this.scene.remove(beacon.group); return false; }
      const before = q.pos.distanceTo(q.targetPos);
      q.pos.set(spot.pos.x, 0, spot.pos.z);
      q.targetPos.set(spot.target.x, 0, spot.target.z);
      q.realTargetName = spot.targetName || null;
      const now = routeLength?.(spot.pos, spot.target) || q.pos.distanceTo(q.targetPos) * 1.3;
      // Streets with turns and signals ride slower than the open avenue.
      q.timeScale = Math.max(1, (now / Math.max(1, before)) * 1.2);
      q.base.timeLimit = q.timeLimit = Math.round(q.base.timeLimit * q.timeScale);
      move(beacon?.group, spot.pos);
      return true;
    });
    this.beaconMeshes = this.beaconMeshes.filter(b => this.quests.includes(b.quest));
    for (const [key, p] of Object.entries(layout.arc || {})) if (p) this.arcSpots?.[key]?.set(p.x, 0, p.z);
    const mei = layout.quests.xiaomei_betelnut;
    this.arcTimeScale = {};
    for (const [key, p] of Object.entries(layout.arc || {})) {
      if (!p || !mei || !this.arcSpots?.[key]) continue;
      // Her own story runs go to other places than her small runs, so each gets
      // a clock for its own street distance. (The small runs' scale, carried
      // over, gave 315 s for a 324 m ride.)
      const now = routeLength?.(mei.pos, p) || Math.hypot(mei.pos.x - p.x, mei.pos.z - p.z) * 1.3;
      this.arcTimeScale[key] = arcClockScale(now);
    }
    this.stores = this.stores.filter((store, i) => {
      const spot = layout.shops[i], beacon = this.storeBeacons.find(b => b.store === store);
      if (!spot) { if (beacon) this.scene.remove(beacon.group); return false; }
      store.pos.set(spot.x, 0, spot.z);
      store.name = store.name.replace('萬華', layout.places.town).replace('西門町', layout.places.town);
      move(beacon?.group, spot);
      return true;
    });
    this.storeBeacons = this.storeBeacons.filter(b => this.stores.includes(b.store));
    this.taxiPassengers = this.taxiPassengers.filter((p, i) => {
      const spot = layout.taxi.pickups[i];
      if (!spot) { this.scene.remove(p.group); return false; }
      this.taxiPassengerLocations[i].pos.set(spot.x, 0, spot.z);
      move(p.group, spot);
      return true;
    });
    this.taxiPassengerLocations.length = this.taxiPassengers.length;
    this.taxiDestinations = layout.taxi.destinations.map(d => ({ pos: new THREE.Vector3(d.x, 0, d.z), name: d.name }));
    // Which way each run points here and how much longer its clock is, for the script's words.
    const heading = {}, timeScale = {};
    for (const q of this.quests) { heading[q.id] = compassWord(q.pos, q.targetPos); timeScale[q.id] = q.timeScale || 1; }
    this.setStoryPlaces({ ...this.storyPlaces, ...layout.places, roads: { ...this.storyPlaces.roads, ...layout.places.roads }, real: true, heading, timeScale });
  }

  // Remove the quest givers, walk-in shops and taxi fares from the world.
  clearWorldContent() {
    for (const b of this.beaconMeshes || []) this.scene.remove(b.group);
    for (const b of this.storeBeacons || []) this.scene.remove(b.group);
    for (const p of this.taxiPassengers || []) this.scene.remove(p.group);
    this.beaconMeshes = [];
    this.storeBeacons = [];
    this.quests = [];
    this.stores = [];
    this.taxiPassengers = [];
    this.taxiPassengerLocations = [];
  }

  createQuestBeacons() {
    this.quests.forEach(quest => this.createQuestBeacon(quest));
  }

  // A street errand (game/StreetErrands.js): one more quest giver, offered again
  // and again. `onErrandEnd(quest, won)` lets the owner move it to the next one.
  addErrandQuest(fields) {
    const quest = { id: 'street_errand', errand: true, repeatable: true, completed: false, color: 0x22d3ee, symbol: '託', pos: new THREE.Vector3(), targetPos: new THREE.Vector3(), ...fields };
    quest.base = {};
    this.quests.push(quest);
    this.createQuestBeacon(quest);
    return quest;
  }

  // Put a quest giver (and its beacon) somewhere else.
  moveQuest(quest, pos, target) {
    quest.pos.set(pos.x, 0, pos.z);
    if (target) quest.targetPos.set(target.x, 0, target.z);
    const beacon = this.beaconMeshes.find(b => b.quest === quest);
    if (beacon) { beacon.group.position.set(pos.x, beacon.group.position.y, pos.z); beacon.inRange = false; beacon.chatNear = false; }
  }

  createQuestBeacon(quest) {
    {
      const beaconGroup = new THREE.Group();
      beaconGroup.position.copy(quest.pos);

      // 1. Glowing Light Cylinder
      const lightGeo = new THREE.CylinderGeometry(0.6, 0.6, 12, 16, 1, true);
      const lightMat = new THREE.MeshBasicMaterial({
        color: quest.color,
        transparent: true,
        opacity: 0.22,
        side: THREE.FrontSide,
        depthWrite: false
      });
      const lightMesh = new THREE.Mesh(lightGeo, lightMat);
      lightMesh.position.y = 6;
      beaconGroup.add(lightMesh);

      // 2. Ground Energy Rings
      const ringGeo = new THREE.RingGeometry(0.6, 2.2, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: quest.color,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.05;
      beaconGroup.add(ringMesh);

      // 3. Rotating 3D Glyph / Disc
      const discGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16);
      const discMat = new THREE.MeshStandardMaterial({
        color: quest.color,
        emissive: quest.color,
        emissiveIntensity: 0.6
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = 2.4;
      disc.rotation.x = Math.PI / 2;
      beaconGroup.add(disc);

      this.scene.add(beaconGroup);
      this.beaconMeshes.push({ group: beaconGroup, disc, ring: ringMesh, quest });
    }
  }

  setupUIHandlers() {
    this.dom.btnAcceptQuest?.addEventListener('click', () => {
      if (this.pendingQuest) {
        this.startQuest(this.pendingQuest);
      }
      this.closeQuestModal();
    });

    this.dom.btnDeclineQuest?.addEventListener('click', () => {
      this.closeQuestModal();
    });

    this.dom.btnHijack?.addEventListener('click', () => {
      this.handleHijackOrDismount();
    });

    this.dom.btnRadio?.addEventListener('click', () => {
      this.cycleRadio();
    });

    this.dom.btnCloseStore?.addEventListener('click', () => {
      this.closeStoreModal();
    });
  }

  setupTrafficRadioBroadcasts() {
    if (this.sound) {
      this.sound.onTrafficBroadcast = () => {
        const done = id => !!this.quests.find(q => q.id === id)?.completed;
        const alerts = radioAlerts(this.storyPlaces, { raceDone: done('strong_race'), convoyDone: done('crew_convoy'), leopardDone: done('leopard_race') });
        const alert = alerts[Math.floor(Math.random() * alerts.length)];
        this.speakVoice(alert);
      };
    }
  }

  // ==========================================
  // WALK-IN STREET STORES SYSTEM (7-11, 永和豆漿, 檳榔攤)
  // ==========================================

  initStores() {
    this.stores = [
      {
        id: 'seven_eleven',
        name: '7-11 萬華旗艦門市',
        avatar: '🏪',
        pos: new THREE.Vector3(-8.0, 0, -95),
        greeting: '「叮咚～歡迎光臨！今天想來點什麼補給？」',
        color: 0x10b981,
        symbol: '超',
        items: [
          { id: 'frozen_water', name: '🧊 急凍結冰水', price: 50, buff: '瞬間補滿 100% 氮氣 Boost 噴射！', type: 'nitro' },
          { id: 'onigiri', name: '🍙 特選鮪魚御飯糰', price: 45, buff: '外送茶湯封膜與貨物耐久 100% 回滿！', type: 'durability' },
          { id: 'power_bank', name: '🔋 台電高容量行動電源', price: 30, buff: '外送小費額外加碼 +$200！', type: 'tip_boost' }
        ]
      },
      {
        id: 'yonghe_breakfast',
        name: '永和豆漿大王',
        avatar: '🥤',
        pos: new THREE.Vector3(8.0, 0, -35),
        greeting: '「早喔！今天要吃蛋餅、熱狗還是燒餅油條？」',
        color: 0xf59e0b,
        symbol: '豆',
        items: [
          { id: 'big_ice_milk_tea', name: '🥤 傳奇大冰奶', price: 35, buff: '【極限竄稀暴衝】極速 +40%，甩尾大幅增強 25 秒！', type: 'ice_milk_tea' },
          { id: 'bacon_egg_pancake', name: '🍳 特製培根蛋餅', price: 40, buff: '體力飽滿，徒步疾跑衝刺速度提升！', type: 'stamina' }
        ]
      },
      {
        id: 'betelnut_stand',
        name: '雙子星檳榔旗艦攤',
        avatar: '💃',
        pos: new THREE.Vector3(-8.0, 0, 15),
        greeting: '「欸～又來捧場啦？今天算你便宜一點～」',
        color: 0xec4899,
        symbol: '榔',
        items: [
          { id: 'betelnut_pack', name: '🌿 幼齒雙子星', price: 100, buff: '【江湖人面廣】立即消除 1 顆警網通緝星級 ★！', type: 'clear_wanted' },
          { id: 'red_bull', name: '🐂 結冰紅牛能量飲', price: 65, buff: '狂飆加速持久度 +50%！', type: 'speed_boost' }
        ]
      },
      {
        id: 'ximen_wardrobe',
        name: '西門町潮流選物服飾店',
        avatar: '👕',
        pos: new THREE.Vector3(8.0, 0, 45),
        greeting: '「欸！老闆！我們店新進了今年最頂的街頭行頭與神裝！快來試穿！」',
        color: 0x38bdf8,
        symbol: '潮',
        items: [
          { id: 'try_courier', name: '🛵 換回：經典外送騎士裝', price: 0, buff: '青空防風夾克與翡翠安全帽，標準跑單首選！', type: 'outfit_swap', outfitId: 'courier' },
          { id: 'try_hypebeast', name: '🧢 換裝：西門町山道猴神裝', price: 0, buff: '螢光粉黑拼接衛衣與消光黑全罩帽，過彎壓車必備！', type: 'outfit_swap', outfitId: 'hypebeast' },
          { id: 'try_uncle', name: '🩴 換裝：正宗藍白拖阿北', price: 0, buff: '透氣白汗衫與正港藍白拖，霸氣穿梭巷弄！', type: 'outfit_swap', outfitId: 'taiwan_uncle' },
          { id: 'try_engineer', name: '💻 換裝：竹科/內科工程師', price: 0, buff: '深藍格紋襯衫與識別證掛繩，下班趕單改 code！', type: 'outfit_swap', outfitId: 'tech_engineer' },
          { id: 'try_temple', name: '🚩 換裝：宮廟陣頭戰袍', price: 0, buff: '大紅龍紋刺繡戰袍與媽祖平安紅盔，神明護體！', type: 'outfit_swap', outfitId: 'temple_rider' }
        ]
      },
      {
        id: 'night_market_games',
        name: '廟口香腸十八仔＆夜市氣球攤',
        avatar: '🎲',
        pos: new THREE.Vector3(-8.0, 0, 75),
        greeting: '「來喔來喔！十八啦賭香腸！擲贏香腸伯彩金三倍奉還，還有射氣球神射手挑戰！」',
        color: 0xef4444,
        symbol: '夜',
        items: [
          { id: 'sibala_sausage', name: '🎲 十八仔賭高粱酒香腸', price: 50, buff: '與香腸伯擲四顆骰子比大小！擲贏獨得 $180 彩金＋6秒氮氣噴射！', type: 'sibala_game' },
          { id: 'balloon_darts', name: '🎈 夜市射氣球滿靶挑戰', price: 40, buff: '飛鏢十發全中直接狂飆 +1000 Combo 積分＋25秒輪胎抓地力強化！', type: 'balloon_game' },
          { id: 'sugarcane_combo', name: '🥤 現榨甘蔗汁配碳烤大雞排', price: 60, buff: '100% 完美修復所有外送貨物（破蛋復原、挫冰回滿、雞排回溫、珍奶封膜）！', type: 'full_cargo_restore' }
        ]
      }
    ];

    this.nameStores();
    this.storeBeacons = [];
    this.storeBeacons = [];
    this.stores.forEach(store => {
      const group = new THREE.Group();
      group.position.copy(store.pos);

      // Entrance Mat / Ring
      const matGeo = new THREE.RingGeometry(0.5, 1.8, 24);
      const matMat = new THREE.MeshBasicMaterial({
        color: store.color,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(matGeo, matMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      group.add(ring);

      // Subtle light cylinder
      const lightGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 16, 1, true);
      const lightMat = new THREE.MeshBasicMaterial({
        color: store.color,
        transparent: true,
        opacity: 0.18,
        side: THREE.FrontSide,
        depthWrite: false
      });
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.y = 3;
      group.add(light);

      this.scene.add(group);
      this.storeBeacons.push({ group, ring, store });
    });
  }

  openStoreModal(store) {
    if (!this.dom.storeModal) return;
    this.currentStore = store;
    if (this.dom.storeAvatar) this.dom.storeAvatar.textContent = store.avatar;
    // Who is behind the counter and what they say follows the county, the story and the sky.
    this.nameStores();
    if (this.dom.storeName) this.dom.storeName.textContent = store.name;
    if (this.dom.storeGreeting) this.dom.storeGreeting.textContent = storeGreeting(store.id, this.storyPlaces, this.storeFlags()) || store.greeting;
    if (this.dom.storeCashVal && this.gameMode) {
      this.dom.storeCashVal.textContent = `$${this.gameMode.totalEarnings || 0}`;
    }

    // Render Items
    if (this.dom.storeItemsList) {
      this.dom.storeItemsList.innerHTML = store.items.map(item => `
        <div class="store-item-card">
          <div class="store-item-left">
            <div class="store-item-icon">${item.name.slice(0, 2)}</div>
            <div>
              <div class="store-item-name">${item.name}</div>
              <div class="store-item-buff">${item.buff}</div>
            </div>
          </div>
          <button class="btn-buy-item" data-item-id="${item.id}" data-item-price="${item.price}" data-item-type="${item.type}">
            購買 $${item.price}
          </button>
        </div>
      `).join('');

      // Add buy listeners
      this.dom.storeItemsList.querySelectorAll('.btn-buy-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const price = parseInt(btn.getAttribute('data-item-price'), 10);
          const type = btn.getAttribute('data-item-type');
          const itemId = btn.getAttribute('data-item-id');
          this.buyStoreItem(type, price, itemId, store);
        });
      });
    }

    this.dom.storeModal.classList.remove('hidden');
    if (store.id === 'seven_eleven') {
      this.sound?.playConvenienceDoorbell();
    }
    this.speakVoice(`${store.name}，歡迎光臨！`);
  }

  // Where the story and the weather stand, for the store clerks' lines.
  storeFlags() {
    const done = id => !!this.quests.find(q => q.id === id)?.completed;
    const mode = this.weatherMode?.();
    return {
      raceDone: done('strong_race'), convoyDone: done('crew_convoy'), leopardDone: done('leopard_race'),
      shopOpen: (this.quests.find(q => q.id === 'xiaomei_betelnut')?.arcStep || 0) >= XIAOMEI_ARC_STEPS,
      rain: !!mode?.rain, night: !!mode?.night
    };
  }

  closeStoreModal() {
    this.currentStore = null;
    this.dom.storeModal?.classList.add('hidden');
  }

  buyStoreItem(type, price, itemId, store) {
    const cash = this.gameMode?.totalEarnings || 0;
    if (cash < price) {
      this.showActionToast(`⚠️ 現金不足！需要 $${price}，目前只有 $${cash}！多跑幾張外送賺錢吧！`);
      const short = store && storeTalk(store.id, this.storyPlaces, this.storeFlags());
      if (short) this.onSubtitle?.(short.clerk, short.broke, 3.5);
      return;
    }

    if (this.gameMode) this.gameMode.totalEarnings -= price;
    if (this.dom.storeCashVal && this.gameMode) {
      this.dom.storeCashVal.textContent = `$${this.gameMode.totalEarnings}`;
    }

    this.sound?.playCash?.();

    if (type === 'nitro') {
      this.controller.isNitro = true;
      this.controller.nitroTimer = 10;
      this.showActionToast('🧊 喝下結冰水！滿格氮氣狂飆推進啟動！');
      this.speakVoice('結冰水灌下去，油門催到底！');
    } else if (type === 'durability') {
      if (this.gameMode) this.gameMode.boxHealth = 100;
      this.showActionToast('🍙 吃下特選御飯糰！茶湯封膜耐久度 100% 回滿！');
    } else if (type === 'tip_boost') {
      this.showActionToast('🔋 行動電源充飽！下一筆外送加碼 +$200！');
      if (this.gameMode) this.gameMode.tipBonus = (this.gameMode.tipBonus || 0) + 200;
    } else if (type === 'ice_milk_tea') {
      this.sound?.playDrinkSlurp?.();
      this.bigIceMilkTeaTimer = 25;
      this.controller.maxSpeed = Math.max(28, (this.controller.baseMaxSpeed ?? 20) + 4); // ~100 km/h, or a bit over a fast bike's own top
      this.showActionToast('🥤 喝下傳奇大冰奶！腸胃劇烈翻滾，發動【極限竄稀暴衝】時速突破 100 KM/H！');
      this.speakVoice('大冰奶發作了！快衝啊！');
    } else if (type === 'stamina') {
      this.showActionToast('🍳 吃完培根蛋餅！體力充沛，跑步疾跑速度提升！');
    } else if (type === 'clear_wanted') {
      this.traffic?.addWantedHeat(-1);
      this.showActionToast('🌿 嚼起幼齒雙子星！江湖人面廣，消除 1 顆通緝星級！');
    } else if (type === 'outfit_swap') {
      const itemObj = store?.items?.find(i => i.id === itemId);
      const outfitId = itemObj?.outfitId || 'courier';
      this.updateRiderOutfit(outfitId);
      if (typeof window !== 'undefined' && window.app?.shop) {
        window.app.shop.buyOrEquip('outfit', outfitId, 0);
        window.app.controller?.updateVisualUpgrades(window.app.shop.equipped, window.app.factory);
      }
      this.showActionToast(`👕 換裝完成！已換上【${itemObj?.name || '專屬造型'}】！`);
      this.speakVoice('換裝完成！這套很秋喔！');
    } else if (type === 'sibala_game') {
      const playerPts = 8 + Math.floor(Math.random() * 5); // 8 ~ 12 (generous high rolls!)
      const vendorPts = 5 + Math.floor(Math.random() * 6); // 5 ~ 10
      if (playerPts >= vendorPts) {
        if (this.gameMode) {
          this.gameMode.totalEarnings += 180;
          this.gameMode.addCombo('🎲 十八仔擲出高點通殺香腸伯！', 600);
        }
        this.controller.isNitro = true;
        this.controller.nitroTimer = Math.max(this.controller.nitroTimer || 0, 6);
        this.sound?.playCelebrationChime?.();
        this.showActionToast(`🎲 十八啦！你擲出 ${playerPts} 點贏過香腸伯 ${vendorPts} 點！大賺 $180 彩金＋高粱香腸 6 秒氮氣！`);
        this.speakVoice('十八啦！少年欸手氣有夠旺！香腸免費請你吃再贏一百八！');
      } else {
        if (this.gameMode?.boba) {
          this.gameMode.boba.liquid = 100;
          this.gameMode.boba.eggsIntact = 10;
        }
        this.showActionToast(`🎲 香腸伯擲出 ${vendorPts} 點險勝你的 ${playerPts} 點！阿伯請你吃一根烤香腸補滿體力與貨物耐久！`);
        this.speakVoice('差一點點啦！來，這根烤香腸請你吃，下次再來挑戰！');
      }
    } else if (type === 'balloon_game') {
      this.controller.tireBoostTimer = 25.0;
      this.controller.isTireBoosted = true;
      this.gameMode?.addCombo('🎈 夜市射氣球十發全中神射手！', 1000);
      this.sound?.playCelebrationChime?.();
      this.showActionToast('🎈 啪啪啪十發全中！獲得 +1000 Combo 積分與 25 秒輪胎神級抓地力！');
      this.speakVoice('神射手喔！十顆氣球全破，大獎送給你啦！');
    } else if (type === 'full_cargo_restore') {
      const boba = this.gameMode?.boba;
      if (boba) {
        boba.liquid = 100;
        boba.seal = boba.maxSeal || 100;
        boba.eggsIntact = 10;
        boba.iceVolume = 100;
        boba.chickenTemp = 95;
        boba.crispiness = 100;
      }
      this.sound?.playCelebrationChime?.();
      this.showActionToast('🥤 甘蔗汁配大雞排補給完成！所有外送貨物 100% 完美復原！');
      this.speakVoice('貨物幫你整理到跟剛出爐一樣完美啦！');
    }

    // The clerk sees the player off (subtitle only; the mini-games speak for themselves).
    const talk = store && storeTalk(store.id, this.storyPlaces, this.storeFlags());
    if (talk && type !== 'sibala_game' && type !== 'balloon_game') this.onSubtitle?.(talk.clerk, pick(talk.thanks), 3);
    this.closeStoreModal();
  }

  // ==========================================
  // GTA TAIPEI PROLOGUE (序章：徒步領車與解鎖)
  // ==========================================

  // Quest names, titles and lines follow the picked county (StoryScript.js).
  setStoryPlaces(places) {
    this.storyPlaces = places;
    this.prologueText = PROLOGUE(places);
    this.nameTaxiDestinations();
    for (const q of this.quests) {
      if (q.id === 'county_special') {
        // Its person, words and "done" follow the county; no entry, no quest here.
        const sp = countySpecial(places);
        q.unavailable = !sp;
        q.completed = !!q.doneIn?.[places.id];
        if (sp) Object.assign(q, { avatar: sp.avatar, npcName: sp.npcName, npcTitle: sp.npcTitle, dialogue: sp.dialogue, cargo: sp.cargo, voice: sp.voice, winLine: sp.win, failLine: sp.fail, targetName: q.realTargetName || sp.target, chatter: sp.chatter, afterLines: sp.after, mingLine: sp.ming });
        continue;
      }
      if (q.id === 'street_favor') { this.applyFavor(q); continue; }
      const t = QUEST_SCRIPT[q.id]?.(places);
      if (!t) continue;
      Object.assign(q, { npcName: t.npcName, npcTitle: t.npcTitle, dialogue: t.dialogue, cargo: t.cargo, voice: t.voice, winLine: t.win, failLine: t.fail, targetName: q.realTargetName || t.target });
      if (q.rematchRound) this.applyRematch(q);
    }
    this.nameStores();
  }

  // Put the next neighbour's errand on the favour quest: who, where from, where to.
  applyFavor(q) {
    const n = q.favorIdx || 0, r = favorRoute(n);
    const at = i => STREET_FAVOR_SPOTS[i];
    const meters = Math.abs(at(r.from).x - at(r.to).x) + Math.abs(at(r.from).z - at(r.to).z);
    const secs = favorClock(meters);
    const f = streetFavor(this.storyPlaces, n, secs);
    q.pos.set(at(r.from).x, 0, at(r.from).z);
    q.targetPos.set(at(r.to).x, 0, at(r.to).z);
    Object.assign(q, {
      avatar: f.avatar, npcName: f.npcName, npcTitle: f.npcTitle, dialogue: f.dialogue, cargo: f.cargo, voice: f.voice,
      winLine: f.win, failLine: f.fail, targetName: f.target, chatter: f.chatter, twist: f.twist, altTargetName: f.altTarget,
      altPos: new THREE.Vector3(at(r.alt).x, 0, at(r.alt).z),
      timeLimit: secs, rewardMoney: f.reward, rewardText: `現金 $${f.reward} ＋ ${f.sequel ? '老交情' : '街坊的人情'}`,
      repeatable: true, completed: false
    });
    const beacon = this.beaconMeshes?.find(b => b.quest === q);
    if (beacon) { beacon.group.position.set(q.pos.x, beacon.group.position.y, q.pos.z); beacon.inRange = false; }
  }

  // Partway through a favour the phone rings and something changes.
  favorTwist() {
    const q = this.activeQuest, t = q?.twist;
    if (!t || this.questTwisted || this.questTimer > q.timeLimit * 0.62) return;
    this.questTwisted = true;
    const who = q.chatter?.speaker || q.npcName;
    let note = '';
    if (t.kind === 'time') { this.questTimer += t.seconds; note = `⏱️ 多了 ${t.seconds} 秒`; }
    else if (t.kind === 'rush') { this.questTimer = Math.max(8, this.questTimer - t.seconds); note = `⏱️ 少了 ${t.seconds} 秒，快！`; }
    else if (t.kind === 'bonus') { this.questBonus = t.money; note = `💰 送到再加 $${t.money}`; }
    else if (t.kind === 'reroute') {
      q.targetPos.copy(q.altPos);
      q.targetName = q.altTargetName;
      this.questTimer += t.seconds || 0;
      note = `📍 改送【${q.altTargetName}】`;
      if (this.gameMode?.activeDelivery) this.gameMode.activeDelivery.destination = { x: q.altPos.x, z: q.altPos.z };
    }
    this.sound?.playPhoneRing?.();
    this.onSubtitle?.(who, t.text, 4.5);
    this.showActionToast(`📞 狀況有變！${note}`);
    this.onFavorTwist?.(q, t);
  }

  // Store names follow the county (and Xiaomei's stand becomes her shop).
  nameStores() {
    if (!this.quests) return;
    for (const st of this.stores || []) {
      const talk = storeTalk(st.id, this.storyPlaces, this.storeFlags());
      if (talk) st.name = talk.name;
    }
  }

  // After the story race, Ah-Qiang keeps offering rematches on a shorter clock.
  // Xiaomei keeps sending small runs to Ming's shop the same way.
  applyRematch(quest) {
    if (quest.id === 'xiaomei_betelnut') {
      // Her own story comes first once the street race is won; the small
      // runs to Ming's shop carry on before, between saves and after it.
      const step = quest.arcStep || 0;
      const raceWon = !!this.quests.find(q => q.id === 'strong_race')?.completed;
      const isArc = raceWon && step < XIAOMEI_ARC_STEPS;
      // On real streets the clock follows this run's own distance, and her lines quote it.
      let scale = quest.timeScale || 1;
      if (isArc && this.arcTimeScale) scale = this.arcTimeScale[XIAOMEI_ARC(this.storyPlaces, step).to] || scale;
      if (this.storyPlaces?.timeScale) this.storyPlaces.timeScale[quest.id] = scale;
      const arc = isArc ? XIAOMEI_ARC(this.storyPlaces, step) : null;
      const shopOpen = step >= XIAOMEI_ARC_STEPS;
      const r = arc || XIAOMEI_RUN(this.storyPlaces, quest.rematchRound, shopOpen);
      Object.assign(quest, xiaomeiIdentity(this.storyPlaces, shopOpen), {
        dialogue: r.dialogue, voice: r.voice, winLine: r.win, failLine: r.fail, rewardText: r.rewardText, timeLimit: Math.round(r.timeLimit * scale), cargo: r.cargo, targetName: r.target,
        rewardMoney: arc ? arc.rewardMoney : XIAOMEI_RUN_REWARD,
        targetPos: arc ? this.arcSpots[arc.to] : quest.base.targetPos,
        arcRun: !!arc, repeatable: true
      });
      this.nameStores();
      return;
    }
    const abao = quest.id === 'leopard_race';
    const r = (abao ? LEOPARD_REMATCH : REMATCH)(this.storyPlaces, quest.rematchRound);
    Object.assign(quest, { dialogue: r.dialogue, voice: r.voice, winLine: r.win, failLine: r.fail, rewardText: r.rewardText, timeLimit: Math.round(r.timeLimit * (quest.timeScale || 1)), rewardMoney: abao ? LEOPARD_REMATCH_REWARD : REMATCH_REWARD, repeatable: true });
  }

  // Ah-Qiang on the road during his race: a purple rival scooter that rides
  // the clock (see racePacerPos), so the player can see who is ahead.
  // Everything standing or driving on the main road just ahead of z (north).
  // dir is -1 for a rider heading north (-z), +1 heading south.
  roadBlockers(z, dir = -1) {
    const t = this.traffic;
    if (!t) return [];
    // Every list of things on the road, minus the flat ones he can ride over.
    const flat = /droplet|pothole|manhole|steelPlate|puddle|firecracker|Signal|spike/i;
    this.blockerLists ??= Object.entries(t)
      .filter(([k, v]) => !flat.test(k) && Array.isArray(v) && v.length && (v[0]?.mesh?.isObject3D || v[0]?.pos?.isVector3))
      .map(([, v]) => v);
    const out = [];
    for (const list of this.blockerLists) {
      for (const it of list) {
        const pos = it.pos || it.mesh?.position;
        if (!pos || it.mesh?.visible === false) continue;
        const ahead = (pos.z - z) * dir;
        if (Math.abs(pos.x) < 6.3 && ahead > -3 && ahead < 16) out.push({ x: pos.x, z: pos.z });
      }
    }
    const me = this.controller?.position;
    const meAhead = me ? (me.z - z) * dir : 0;
    if (me && this.playerMode === 'driving' && meAhead > -3 && meAhead < 16) out.push({ x: me.x, z: me.z });
    return out;
  }

  // A quest that waits for an earlier one (act 2) is not in the world yet.
  questLocked(quest) {
    return !!quest.unavailable || (!!quest.requires && !this.quests.find(q => q.id === quest.requires)?.completed);
  }

  // Start the story's quests over (the pause menu's "restart story").
  resetQuests() {
    for (const q of this.quests) {
      if (q.errand) continue; // not part of the story
      Object.assign(q, q.base, { completed: false, rematchRound: 0, arcStep: 0, arcRun: false, repeatable: false, chatIdx: undefined, ...(q.id === 'street_favor' ? { favorIdx: 0 } : {}) });
      if (q.doneIn) q.doneIn = {};
    }
    this.activeQuest = null;
    this.setStoryPlaces(this.storyPlaces);
  }

  updateRacePacer(dt = 0) {
    const q = this.activeQuest?.race ? this.activeQuest : null;
    for (const [id, mesh] of Object.entries(this.racePacers || {})) if (id !== q?.id) mesh.visible = false;
    if (!q) return;
    this.racePacers ??= {};
    let mesh = this.racePacers[q.id];
    if (!mesh) {
      mesh = this.factory?.createRivalDeliveryMonkey?.();
      if (!mesh) return;
      mesh.name = 'racePacer';
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.factory.createTextTexture(q.race.tag, q.race.tagColor, '#ffffff', 44), depthWrite: false }));
      tag.scale.set(1.2, 0.6, 1);
      tag.position.y = 2.3;
      mesh.add(tag);
      this.scene.add(mesh);
      this.racePacers[q.id] = mesh;
    }
    this.racePacer = mesh;
    if (this.realRoutePath) {
      // Real streets: he rides the street route on the same clock, keeping right.
      if (this.pacerQuestRun !== this.questSaid || !this.pacerPath) {
        this.pacerQuestRun = this.questSaid;
        this.pacerPath = this.realRoutePath(q.pos, q.targetPos) || [q.pos, q.targetPos];
      }
      const p = pacerOnRoute(this.pacerPath, 1 - this.questTimer / (q.timeLimit || 1));
      mesh.rotation.set(0, p.angle, 0);
      mesh.position.set(p.x, 0, p.z);
      mesh.visible = true;
      return;
    }
    // RacePacer.js thinks northbound (toward -z, keeping to +x). A southbound
    // race is the same ride mirrored through the origin, so flip in and out.
    const m = q.targetPos.z < q.pos.z ? 1 : -1;
    // New race: back to his corner.
    if (this.pacerQuestRun !== this.questSaid) {
      this.pacerQuestRun = this.questSaid;
      this.pacerState = createPacer({ x: q.pos.x * m, z: q.pos.z * m });
    }
    const frac = 1 - this.questTimer / (q.timeLimit || 1);
    const clock = racePacerPos(q.pos, q.targetPos, frac);
    const st = stepPacer(this.pacerState, dt, {
      clockZ: clock.z * m,
      finishZ: q.targetPos.z * m,
      base: Math.abs(q.targetPos.z - q.pos.z) / (q.timeLimit || 1),
      blockers: this.roadBlockers(this.pacerState.z * m, -m).map(b => ({ x: b.x * m, z: b.z * m })),
      signals: (this.traffic?.trafficSignals || []).map(sig => ({ z: sig.interZ * m, state: sig.state }))
    });
    // Lean into lane changes a little. The model faces +z.
    const lean = Math.max(-0.3, Math.min(0.3, (st.lane - st.x) * 0.25)) * m;
    mesh.rotation.set(0, (m === 1 ? Math.PI : 0) - lean, lean * 0.6);
    mesh.position.set(st.x * m, 0, st.z * m);
    mesh.visible = true;
  }

  // Mid-run lines (subtitle only): halfway, nearly there, or running late.
  questChatter(distToDest) {
    this.questStartDist ??= distToDest;
    this.questSaid ??= new Set();
    const progress = this.questStartDist > 1 ? 1 - distToDest / this.questStartDist : 0;
    const stage = runChatterStage(progress, this.questTimer, this.questSaid);
    if (!stage) return;
    this.questSaid.add(stage);
    const line = runChatterLine(this.activeQuest, this.storyPlaces, stage);
    if (line) this.onSubtitle?.(line.speaker, line.text, 3.5);
  }

  // One line of small talk per pass, cycling so it doesn't repeat right away.
  afterChat(quest) {
    const done = id => !!this.quests.find(q => q.id === id)?.completed;
    const lines = quest.id === 'county_special' ? quest.afterLines || [] : afterChatLines(quest.id, this.storyPlaces, { raceDone: done('strong_race'), convoyDone: done('crew_convoy'), leopardDone: done('leopard_race'), shopOpen: (this.quests.find(q => q.id === 'xiaomei_betelnut')?.arcStep || 0) >= XIAOMEI_ARC_STEPS });
    if (!lines.length) return;
    // News came in since the last pass: start again from the newest line.
    if (quest.chatCount !== lines.length) { quest.chatCount = lines.length; quest.chatIdx = -1; }
    quest.chatIdx = ((quest.chatIdx ?? -1) + 1) % lines.length;
    this.onSubtitle?.(quest.npcName, lines[quest.chatIdx], 3.5);
  }

  nameTaxiDestinations() {
    if (this.realStory) return; // real districts name their own destinations
    const names = TAXI_DESTINATIONS(this.storyPlaces);
    this.taxiDestinations?.forEach((d, i) => { d.name = names[i]; });
  }

  // `start` is where the shift begins ({ x, z, heading }); `blocked(x, z)` says
  // where the walker cannot stand (real districts pass their buildings).
  initPrologue(start = { x: 0, z: -138, heading: 0 }, blocked = null) {
    // The opening is just "hop on and ride": the scooter is already unlocked and
    // parked right beside the player, so there is no key to fetch first.
    this.prologueActive = true;
    this.prologueStage = 'board_scooter';
    this.scooterLocked = false;

    // Park scooter at boba shop
    const scooterPos = new THREE.Vector3(start.x, 0, start.z);
    const h = start.heading || 0, fx = Math.sin(h), fz = Math.cos(h);
    this.controller.reset(scooterPos.x, scooterPos.z, h);

    // Put player on foot on the sidewalk next to the scooter
    this.dismountToOnFoot(true);
    this.parkedScooterPos = scooterPos.clone();
    if (this.controller.mesh) {
      this.controller.mesh.position.copy(this.parkedScooterPos);
      this.controller.mesh.visible = true;
    }
    // Stand right beside the scooter, facing it, so [F] works straight away.
    // A step behind and to the kerb side, so facing the scooter is nearly facing down the road and
    // the camera barely turns on boarding (standing ahead of it meant a 150° swing).
    // If that is inside a wall, the other side, else right behind.
    const spots = [-1.5, 1.5, 0].map(side => ({ x: start.x - fx * PROLOGUE_STAND_BACK + fz * side, z: start.z - fz * PROLOGUE_STAND_BACK - fx * side }));
    const spot = spots.find(sp => !blocked?.(sp.x, sp.z)) || spots[2];
    this.footPos.set(spot.x, 0, spot.z);
    this.footHeading = Math.atan2(scooterPos.x - this.footPos.x, scooterPos.z - this.footPos.z);
    this.footRider.position.copy(this.footPos);
    this.footRider.rotation.y = this.footHeading;
    this.controller.position.copy(this.footPos);
    this.controller.heading = this.footHeading;

    // Ming left the key in the ignition and some pocket money.
    if (this.gameMode) this.gameMode.totalEarnings = (this.gameMode.totalEarnings || 0) + 500;

    // One voice at a time: Ming's call, the tutorial tip and the [F] prompt already say
    // "get on". The banner and the centre toast repeated it twice more, so they stay off
    // (the banner still serves the key-fetching stage).
    this.dom.prologueBanner?.classList.add('hidden');

    this.onSubtitle?.('表哥阿明（電話）', this.prologueText.phone, 4.5);
    this.speakVoice(this.prologueText.phoneVoice);
  }

  static hasCompletedPrologue() {
    try { return localStorage.getItem('formosa.prologueDone') === '1'; } catch (_) { return false; }
  }

  // Returning players skip the on-foot prologue and start on the scooter.
  startOnScooter() {
    this.prologueActive = false;
    this.prologueStage = 'completed';
    this.scooterLocked = false;
    this.dom.prologueBanner?.classList.add('hidden');
    if (this.playerMode === 'on_foot') {
      this.parkedScooterPos = this.controller.position.clone();
      this.mountScooter();
    }
  }

  handleInteractKey() {
    const pPos = this.playerMode === 'on_foot' ? this.footPos : this.controller.position;

    // 1. Check Store entrances (must be on foot)
    if (this.playerMode === 'on_foot' && this.stores) {
      const nearStore = this.stores.find(s => s.pos.distanceTo(pPos) < 4.0);
      if (nearStore) {
        // Walk-in shops take over here; everything else keeps the pop-up.
        if (this.onEnterStore?.(nearStore)) return;
        this.openStoreModal(nearStore);
        return;
      }
    }

    // 2. Check NPC Quest beacons
    const nearQuest = this.quests.find(q => q.pos.distanceTo(pPos) < 4.0 && (!this.prologueActive || (this.prologueStage === 'find_ming' && q.id === 'ming_tea')));
    if (nearQuest) {
      this.openQuestModal(nearQuest);
      return;
    }
  }

  cycleRadio() {
    if (!this.sound) return;
    const station = this.sound.cycleRadioStation();
    this.showRadioBanner(station);
  }

  showRadioBanner(station) {
    if (!this.dom.radioBanner) return;
    if (this.dom.radioFreq) this.dom.radioFreq.textContent = station.freq;
    if (this.dom.radioName) this.dom.radioName.textContent = station.name;
    this.dom.radioBanner.classList.remove('hidden');

    clearTimeout(this.radioBannerTimeout);
    this.radioBannerTimeout = setTimeout(() => {
      this.dom.radioBanner?.classList.add('hidden');
    }, 3200);
  }

  initTaxiPassengers() {
    this.taxiPassengerLocations = [
      { pos: new THREE.Vector3(7.0, 0, -45), ...TAXI_PASSENGERS[0] },
      { pos: new THREE.Vector3(-7.0, 0, 35), ...TAXI_PASSENGERS[1] },
      { pos: new THREE.Vector3(7.0, 0, 115), ...TAXI_PASSENGERS[2] }
    ];
    this.taxiPassengers = [];
    this.activeTaxiFare = null;
    // Names come from the county (setStoryPlaces); only the spots are fixed.
    this.taxiDestinations = [
      { pos: new THREE.Vector3(-14, 0, 150) },
      { pos: new THREE.Vector3(16, 0, -130) },
      { pos: new THREE.Vector3(-18, 0, -50) },
      { pos: new THREE.Vector3(14, 0, 70) }
    ];
    this.nameTaxiDestinations();

    this.taxiPassengerLocations.forEach((loc) => {
      const pGroup = new THREE.Group();
      pGroup.position.copy(loc.pos);

      // Stylized pedestrian mesh
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6 });
      const bodyGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.2, 8);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.9;
      pGroup.add(body);

      // Head
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfde047 });
      const headGeo = new THREE.SphereGeometry(0.24, 12, 12);
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.7;
      pGroup.add(head);

      // Floating Taxi Hail Ground Ring
      const haloGeo = new THREE.RingGeometry(0.3, 0.8, 16);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.05;
      pGroup.add(halo);

      // Floating Overhead 3D Badge (TAXI 招車)
      const badgeGeo = new THREE.BoxGeometry(0.8, 0.4, 0.08);
      const badgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.y = 2.3;
      pGroup.add(badge);

      pGroup.visible = false; // only visible when driving taxi!
      this.scene.add(pGroup);

      this.taxiPassengers.push({
        group: pGroup,
        badge,
        halo,
        pos: loc.pos,
        name: loc.name,
        line: loc.line,
        mid: loc.mid,
        win: loc.win,
        fail: loc.fail,
        active: true
      });
    });
  }

  createNavigationArrow() {
    const arrowGroup = new THREE.Group();

    // 3D Ground GPS Arrow projected onto the road asphalt ahead of vehicle
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.4);
    shape.lineTo(0.8, -0.6);
    shape.lineTo(0.35, -0.3);
    shape.lineTo(0, -0.15);
    shape.lineTo(-0.35, -0.3);
    shape.lineTo(-0.8, -0.6);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2); // Lay flat on the street road

    const mat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.08;
    arrowGroup.add(mesh);

    arrowGroup.visible = false;
    this.scene.add(arrowGroup);
    this.navArrow = arrowGroup;
  }

  // After a fare the hailing spot gets someone new, never the same person twice in a row.
  nextTaxiPassenger(p) {
    const others = TAXI_PASSENGERS.filter(t => t.name !== p.name && !this.taxiPassengers.some(o => o !== p && o.name === t.name));
    const t = pick(others.length ? others : TAXI_PASSENGERS);
    Object.assign(p, { name: t.name, line: t.line, mid: t.mid, win: t.win, fail: t.fail, active: true });
  }

  pickupTaxiPassenger(p) {
    p.active = false;
    p.group.visible = false;
    this.sound?.playDoorOpen?.();

    // Random destination
    const dest = this.taxiDestinations[Math.floor(Math.random() * this.taxiDestinations.length)];
    this.activeTaxiFare = {
      passenger: p,
      destName: dest.name,
      destPos: dest.pos,
      baseFare: 85,
      meter: 85,
      // By street distance where the app knows it (routeMeters is set by the app).
      timer: taxiClock(this.routeMeters?.(dest.pos, p.pos) || 0)
    };
    this.activeTaxiFare.total = this.activeTaxiFare.timer;

    // Show Taxi Meter HUD
    if (this.dom.taxiMeter) this.dom.taxiMeter.classList.remove('hidden');
    if (this.dom.taxiDestName) this.dom.taxiDestName.textContent = dest.name;
    const said = p.line(dest.name);
    if (this.dom.taxiNote) this.dom.taxiNote.textContent = said;

    this.showSpeechBubble(said);
    this.speakVoice(`運將！去${dest.name}！拜託開快一點！`);
    this.showActionToast(`🚕 乘客上車！前往【${dest.name}】，限時跳錶計費中！`);
  }

  completeTaxiFare(fare) {
    const finalMeter = Math.floor(fare.meter);
    const tip = 150 + Math.floor(Math.random() * 100);
    const total = finalMeter + tip;

    this.sound?.playCelebrationChime?.();
    this.sound?.playCash?.();
    this.gameMode?.addCombo(`小黃跳錶載客完成：${fare.destName}`, 1200);
    if (this.gameMode) this.gameMode.totalEarnings += total;

    this.showActionToast(`💰 乘客到達目的地！車資 $${finalMeter} + 小費 $${tip} = 總計 +$${total}！`);
    const bye = fare.passenger?.win || pick(TAXI_LINES.win);
    this.onSubtitle?.(fare.passenger?.name || '乘客', bye, 3.5);
    this.speakVoice(bye);

    if (this.dom.taxiMeter) this.dom.taxiMeter.classList.add('hidden');
    this.activeTaxiFare = null;

    // Respawn passenger after 6s
    setTimeout(() => {
      if (fare.passenger) this.nextTaxiPassenger(fare.passenger);
    }, 6000);
  }

  failTaxiFare(fare) {
    this.showActionToast(`⏱️ 載客逾時！乘客生氣下車，僅獲得基本車資 $85！`);
    const bye = fare.passenger?.fail || pick(TAXI_LINES.fail);
    this.onSubtitle?.(fare.passenger?.name || '乘客', bye, 3.5);
    this.speakVoice(bye);
    if (this.gameMode) this.gameMode.totalEarnings += 85;

    if (this.dom.taxiMeter) this.dom.taxiMeter.classList.add('hidden');
    this.activeTaxiFare = null;

    setTimeout(() => {
      if (fare.passenger) this.nextTaxiPassenger(fare.passenger);
    }, 6000);
  }

  openQuestModal(quest) {
    this.pendingQuest = quest;

    if (this.prologueActive && this.prologueStage === 'find_ming' && quest.id === 'ming_tea') {
      if (this.dom.questAvatar) this.dom.questAvatar.textContent = '👨‍🦱';
      if (this.dom.questNpcName) this.dom.questNpcName.textContent = '表哥阿明';
      if (this.dom.questNpcTitle) this.dom.questNpcTitle.textContent = this.prologueText.keyTitle;
      if (this.dom.questDialogueText) {
        this.dom.questDialogueText.textContent = this.prologueText.keyDialogue;
      }
      if (this.dom.questRewardVal) this.dom.questRewardVal.textContent = '🔑 機車鑰匙 ＋ 現金 $500 零用錢';
      if (this.dom.btnAcceptQuest) this.dom.btnAcceptQuest.textContent = '拿鑰匙出發！';
      if (this.dom.questModal) this.dom.questModal.classList.remove('hidden');
      this.speakVoice('表弟你終於來了！鑰匙給你，去把車騎過來！');
      return;
    }

    if (this.dom.questAvatar) this.dom.questAvatar.textContent = quest.avatar;
    if (this.dom.questNpcName) this.dom.questNpcName.textContent = quest.npcName;
    if (this.dom.questNpcTitle) this.dom.questNpcTitle.textContent = quest.npcTitle;
    if (this.dom.questDialogueText) this.dom.questDialogueText.textContent = quest.dialogue;
    if (this.dom.questRewardVal) this.dom.questRewardVal.textContent = quest.rewardText;
    if (this.dom.btnAcceptQuest) this.dom.btnAcceptQuest.textContent = '接受任務！';
    if (this.dom.questModal) this.dom.questModal.classList.remove('hidden');

    // Trigger voice dialogue via speech synth or chimes
    this.speakVoice(quest.voice || quest.npcName);
  }

  closeQuestModal() {
    this.pendingQuest = null;
    if (this.dom.questModal) this.dom.questModal.classList.add('hidden');
  }

  startQuest(quest) {
    if (this.prologueActive && this.prologueStage === 'find_ming' && quest.id === 'ming_tea') {
      this.scooterLocked = false;
      this.prologueStage = 'board_scooter';
      if (this.gameMode) this.gameMode.totalEarnings = (this.gameMode.totalEarnings || 0) + 500;
      this.sound?.playCash?.();
      this.showActionToast('🔑 拿到機車鑰匙與 $500 零用錢！走回停車處按 [F] 發動機車！');
      this.onSubtitle?.('表哥阿明', '車就停在後面那台勁戰，騎過來我們出發！');
      this.speakVoice('鑰匙拿到了！快去騎車！');
      if (this.dom.prologueDesc) {
        this.dom.prologueDesc.textContent = forTouch('🔑 已拿到鑰匙！走回停車處按 [F] 騎上改裝機車！');
      }
      return;
    }

    this.activeQuest = quest;
    this.questTwisted = false;
    this.questBonus = 0;
    this.questTimer = quest.timeLimit;
    this.questStartDist = null;
    this.questSaid = new Set();
    this.sound?.playCelebrationChime();
    this.gameMode?.addCombo(`接受任務：${quest.npcName}`, 300);

    // Speak acceptance
    this.speakVoice('任務開始！出發！');

    // Set delivery waypoint in game mode
    if (this.gameMode) {
      this.gameMode.activeDelivery = {
        name: quest.npcName,
        customer: `${quest.npcName}的急件託運`,
        cargo: quest.cargo,
        destination: { x: quest.targetPos.x, z: quest.targetPos.z },
        payout: quest.rewardMoney,
        tip: 500,
        timeLimit: quest.timeLimit
      };
    }
  }

  /**
   * Toggle on-foot or hijack nearby vehicle
   */
  scooterRiderMesh() {
    const mesh = this.controller.mesh;
    return mesh?.getObjectByName('scooterRider') || mesh?.getObjectByName('rider') || null;
  }

  // A shop door or quest giver within reach of the walker.
  nearInteractable() {
    if (this.playerMode !== 'on_foot') return false;
    const pos = this.footPos;
    if (this.stores?.some(s => s.pos.distanceTo(pos) < 4.0)) return true;
    return this.quests.some(q => q.pos.distanceTo(pos) < 4.0 && (!this.prologueActive || (this.prologueStage === 'find_ming' && q.id === 'ming_tea')));
  }

  // Touch players get one context button for F (get on/off) and E (talk/shop).
  touchInteract() {
    if (this.nearInteractable()) this.handleInteractKey();
    else this.handleHijackOrDismount();
  }

  touchInteractLabel() {
    if (this.playerMode !== 'on_foot') return '🚶 下車';
    return this.nearInteractable() ? '💬 對話' : '🛵 上車';
  }

  handleHijackOrDismount() {
    if (this.playerMode === 'driving') {
      // Getting off needs the scooter (nearly) stopped: on a phone the button sits next to
      // the brake, and a slip at full speed used to leave the rider standing in traffic.
      const kmh = Math.abs(this.controller.getSpeedKmH?.() ?? 0);
      if (kmh > DISMOUNT_MAX_KMH) {
        this.showActionToast('🛑 先停車再下車！');
        this.sound?.playDeny?.();
        return;
      }
      this.dismountToOnFoot();
    } else {
      // On foot: check if close to any vehicle to enter
      const distToScooter = this.footPos.distanceTo(this.parkedScooterPos || this.controller.position);
      const nearby = this.findNearbyVehicle();
      if (distToScooter < 3.8) {
        this.mountScooter();
      } else if (nearby) {
        this.mountVehicle(nearby);
      } else {
        this.showActionToast('🚶 請走到車輛旁邊再按 [F] 上車！');
      }
    }
  }

  // `quiet` skips the "you got off" toast and door sound (the shift opening starts on foot).
  dismountToOnFoot(quiet = false) {
    this.playerMode = 'on_foot';
    this.footPos.copy(this.controller.position);
    this.footPos.x -= 1.2; // Step off to left
    this.footHeading = this.controller.heading;
    this.footSpeed = 0;
    this.parkedScooterPos = this.controller.position.clone();
    this.parkedScooterHeading = this.controller.heading;

    // Stop vehicle movement
    this.controller.speed = 0;
    this.controller.velocity.set(0, 0, 0);

    // Show on-foot 3D mesh
    this.footRider.position.copy(this.footPos);
    this.footRider.rotation.y = this.footHeading;
    this.footRider.visible = true;

    // Hide rider on scooter (the factory names it 'rider')
    const scooterRider = this.scooterRiderMesh();
    if (scooterRider) scooterRider.visible = false;

    if (this.dom.btnHijack) this.dom.btnHijack.textContent = '🛵 上車 (F)';
    if (this.dom.taxiMeter) this.dom.taxiMeter.classList.add('hidden');
    this.controller.maxSpeed = this.controller.baseMaxSpeed ?? 20; // the equipped ride's own top speed
    if (quiet) return;
    this.showActionToast('🚶 已下車！使用 W/A/S/D 步行，Shift 跑步，靠近車輛按 [F] 上車！');
    this.sound?.playDoorOpen?.();
  }

  mountScooter() {
    if (this.scooterLocked) {
      this.showActionToast('🔒 機車已上鎖！先走路去找表哥阿明 [E] 拿鑰匙！');
      this.sound?.playDoorOpen?.();
      return;
    }

    this.playerMode = 'driving';
    this.footRider.visible = false;

    if (this.parkedScooterPos) {
      this.controller.position.copy(this.parkedScooterPos);
      this.controller.mesh?.position.copy(this.parkedScooterPos);
    }
    // Walking steers the camera through controller.heading, so put the
    // scooter back to the way it was parked.
    if (Number.isFinite(this.parkedScooterHeading)) {
      this.controller.heading = this.parkedScooterHeading;
    }

    // Restore rider on scooter
    const scooterRider = this.scooterRiderMesh();
    if (scooterRider) scooterRider.visible = true;

    // Remove hijacked car if any
    if (this.hijackedMesh) {
      this.scene.remove(this.hijackedMesh);
      this.hijackedMesh = null;
    }
    if (this.controller.mesh) this.controller.mesh.visible = true;

    this.drivenVehicleType = 'scooter';
    this.controller.collisionRadius = SCOOTER_RADIUS;
    this.controller.maxSpeed = this.controller.baseMaxSpeed ?? 20; // the equipped ride's own top speed
    if (this.dom.taxiMeter) this.dom.taxiMeter.classList.add('hidden');
    this.activeTaxiFare = null;

    if (this.dom.btnHijack) this.dom.btnHijack.textContent = '🚶 下車 (F)';

    if (this.prologueActive && this.prologueStage === 'board_scooter') {
      this.prologueActive = false;
      this.prologueStage = 'completed';
      try { localStorage.setItem('formosa.prologueDone', '1'); } catch (_) {}
      if (this.dom.prologueBanner) this.dom.prologueBanner.classList.add('hidden');
      this.sound?.playEngineIgnition?.();
      this.showActionToast(this.prologueText.ignitionToast);
      this.onSubtitle?.('表哥阿明（電話）', this.prologueText.ignitionLine, 4.5);
      this.speakVoice('引擎發動，出發啦！');
      setTimeout(() => {
        this.cycleRadio();
      }, 1200);
    } else {
      this.showActionToast('🛵 已回到神車上！油門催下去！');
      this.sound?.playDoorOpen?.();
    }
  }

  mountVehicle(veh) {
    if (this.prologueActive && this.scooterLocked) {
      this.showActionToast(this.prologueText.lockedToast);
      return;
    }

    this.playerMode = 'driving';
    this.footRider.visible = false;

    // If it's a traffic vehicle, steal it!
    if (veh.isTraffic) {
      this.drivenVehicleType = veh.type;

      // Handling & Max Speed Tuning
      if (veh.type === 'taxi') {
        this.controller.maxSpeed = 25.0; // ~90 km/h
        this.showActionToast(`🚕 劫奪【${veh.name}】！極速升至 90 KM/H，可沿街招攬乘客跳錶載客！`);
      } else if (veh.type === 'truck') {
        this.controller.maxSpeed = 18.0;
        this.showActionToast(`🚚 劫奪【${veh.name}】！發財車厚實耐撞，衝撞防護大幅提升！`);
      } else if (veh.type === 'van') {
        this.controller.maxSpeed = 22.5;
        this.showActionToast(`🚐 劫奪【${veh.name}】！頂級保母車防撞裝甲護體！`);
      }
      
      // Hide scooter mesh and replace with hijacked vehicle model
      if (this.controller.mesh) this.controller.mesh.visible = false;
      if (this.hijackedMesh) this.scene.remove(this.hijackedMesh);

      this.hijackedMesh = veh.group.clone();
      this.hijackedMesh.position.copy(this.controller.position);
      this.scene.add(this.hijackedMesh);

      // Remove stolen vehicle from traffic, along with the parked-car wall it
      // left behind, and give the player a car-sized body.
      this.removeParkedCollider(veh.group.position);
      this.controller.collisionRadius = CAR_RADIUS;
      veh.group.visible = false;
      veh.group.position.set(999, -100, 999);

      // Increase Wanted Level!
      this.traffic?.addWantedHeat(1);
      this.gameMode?.addCombo(`街頭劫車：${veh.name}`, 800);
      this.sound?.playCrash?.();
      this.speakVoice('我的車被搶了啦！');
    } else {
      this.mountScooter();
    }

    if (this.dom.btnHijack) this.dom.btnHijack.textContent = '🚶 下車 (F)';
    this.sound?.playDoorOpen?.();
  }

  removeParkedCollider(pos) {
    const list = this.colliders;
    if (!list) return;
    const i = list.findIndex(c => c.type === 'car' && pos.x > c.minX && pos.x < c.maxX && pos.z > c.minZ && pos.z < c.maxZ);
    if (i >= 0) list.splice(i, 1);
  }

  findNearbyVehicle() {
    const pPos = this.footPos;
    let closest = null;
    let minDist = 4.0;

    // Check traffic cars: taxis, alphards, trucks
    const collections = [
      { list: this.traffic?.taxis || [], name: '🚕 台灣小黃計程車', type: 'taxi' },
      { list: this.traffic?.alphards || [], name: '🚐 豪華保母車 Alphard', type: 'van' },
      { list: this.traffic?.trucks || [], name: '🚚 藍色發財車 (得利卡)', type: 'truck' }
    ];

    collections.forEach(col => {
      col.list.forEach(item => {
        const grp = item.group || item;
        if (grp && grp.visible) {
          const d = pPos.distanceTo(grp.position);
          if (d < minDist) {
            minDist = d;
            closest = { group: grp, name: col.name, type: col.type, isTraffic: true };
          }
        }
      });
    });

    return closest;
  }

  /**
   * Meme Horn Shoutout
   */
  triggerMemeHorn() {
    // 1. Play Horn Sound
    this.sound?.playHorn();

    // 2. Select random Taiwanese shout phrase
    const phrase = this.shoutVoices[Math.floor(Math.random() * this.shoutVoices.length)];

    // 3. Show Comic Speech Bubble
    this.showSpeechBubble(phrase);

    // 4. Speak Voice via Speech Synthesis
    this.speakVoice(phrase);

    // 5. Surrounding Pedestrians dodge in surprise!
    const playerPos = this.playerMode === 'on_foot' ? this.footPos : this.controller.position;
    if (this.traffic?.pedestrians) {
      this.traffic.pedestrians.forEach(ped => {
        const pGrp = ped.group || ped.mesh || ped;
        if (pGrp?.position && pGrp.position.distanceTo(playerPos) < 14) {
          // Panic hop!
          pGrp.position.y += 0.45;
          setTimeout(() => { if (pGrp) pGrp.position.y = 0; }, 350);
        }
      });
    }

    this.gameMode?.addCombo(`街頭狂按喇叭`, 100);
  }

  showSpeechBubble(text) {
    if (!this.dom.speechBubble || !this.dom.speechText) return;
    this.dom.speechText.textContent = `🗯️ ${text}`;
    this.dom.speechBubble.classList.remove('hidden');

    clearTimeout(this.bubbleTimeout);
    this.bubbleTimeout = setTimeout(() => {
      this.dom.speechBubble?.classList.add('hidden');
    }, 2200);
  }

  speakVoice(text) {
    if (this.sound?.speak) {
      this.sound.speak(text, { rate: 1.25, pitch: 1.15 });
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-TW';
        utter.pitch = 1.15;
        utter.rate = 1.25;
        window.speechSynthesis.speak(utter);
      } catch (_) {}
    }
  }

  showActionToast(text) {
    if (this.gameMode?.onComboPopup) {
      this.gameMode.onComboPopup(forTouch(text), 0);
    }
  }

  update(dt, keys, colliders = null) {
    // 1. On-Foot Player Movement
    if (this.playerMode === 'on_foot') {
      // ScooterController records keys by lower-cased e.key ('w', 'arrowup', 'shift').
      const isSprint = keys['shift'];
      const speedMax = isSprint ? 7.6 : 4.2; // Snappier, responsive walking & sprinting
      // Tank-style walking, same as the scooter: A/D turn the body, W walks
      // forward and S backs up along the way the player faces. The camera
      // follows that heading, so screen left is always A.
      const { turn, move } = footInput(keys);
      if (turn !== 0) this.footHeading += turn * FOOT_TURN_RATE * dt;

      // On-Foot Jump (Spacebar)
      if (keys[' '] && this.isFootGrounded) {
        this.footJumpVel = 5.6;
        this.isFootGrounded = false;
        this.sound?.playJump?.();
      }
      if (!this.isFootGrounded) {
        this.footY += this.footJumpVel * dt;
        this.footJumpVel -= 17.5 * dt;
        if (this.footY <= 0) {
          this.footY = 0;
          this.footJumpVel = 0;
          this.isFootGrounded = true;
          this.sound?.playSuspensionThud?.();
        }
      }

      if (move !== 0) {
        const targetSpeed = move > 0 ? speedMax : speedMax * 0.55;
        this.footSpeed = THREE.MathUtils.lerp(this.footSpeed, targetSpeed, dt * 12);
        const step = move * this.footSpeed * dt;
        this.footPos.x += Math.sin(this.footHeading) * step;
        this.footPos.z += Math.cos(this.footHeading) * step;

        // Walk Animation (Swing limbs)
        this.walkAnimPhase += dt * (isSprint ? 16 : 10) * move;
        // One footstep each time a leg passes through (every half swing).
        const stepIdx = Math.floor(this.walkAnimPhase / Math.PI);
        if (stepIdx !== this.lastStepIdx && this.isFootGrounded) this.sound?.playFootstep?.(isSprint);
        this.lastStepIdx = stepIdx;
        this.animateWalkingCharacter(this.footRider, this.walkAnimPhase, true, isSprint, dt);
      } else if (turn !== 0) {
        this.footSpeed = THREE.MathUtils.lerp(this.footSpeed, 0, dt * 14);
        this.walkAnimPhase += dt * 6;
        this.animateWalkingCharacter(this.footRider, this.walkAnimPhase, true, false, dt);
      } else {
        this.footSpeed = THREE.MathUtils.lerp(this.footSpeed, 0, dt * 14);
        this.animateWalkingCharacter(this.footRider, this.walkAnimPhase, false, false, dt);
      }

      // Walls, buildings and parked cars, then moving traffic and people
      // (this.solids, set by main), then walls again in case a car shoved us
      // into one.
      if (colliders) this.colliders = colliders;
      if (colliders && colliders.length > 0) pushOutOfStatic(this.footPos, FOOT_RADIUS, colliders);
      if (this.solids) {
        this.solids.collect(this.footPos.x, this.footPos.z);
        if (this.solids.resolve(this.footPos, FOOT_RADIUS) && colliders) pushOutOfStatic(this.footPos, FOOT_RADIUS, colliders);
      }

      // Same world edge as the scooter.
      this.footPos.x = THREE.MathUtils.clamp(this.footPos.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      this.footPos.z = THREE.MathUtils.clamp(this.footPos.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);

      // Sync 3D Foot Mesh (retains y bounce from walking gait + jump height)
      this.footRider.position.x = this.footPos.x;
      this.footRider.position.z = this.footPos.z;
      this.footRider.rotation.y = this.footHeading;

      // Keep parked scooter mesh at parked position
      if (this.controller.mesh && this.parkedScooterPos) {
        this.controller.mesh.position.copy(this.parkedScooterPos);
      }

      // Sync controller position for minimap & camera without whipping camera 180° when backing up
      this.controller.position.copy(this.footPos);
      this.controller.speed = 0;
      this.controller.heading = this.footHeading;

      // Check nearby vehicle for hijack prompt
      const nearbyVeh = this.findNearbyVehicle();
      const distToScooter = this.footPos.distanceTo(this.parkedScooterPos || this.controller.position);

      let promptShowing = false;
      if (nearbyVeh && this.dom.prompt) {
        this.dom.prompt.classList.remove('hidden');
        if (this.dom.promptText) this.dom.promptText.textContent = `搶奪並駕駛 ${nearbyVeh.name} [F]`;
        promptShowing = true;
      } else if (distToScooter < 3.5 && this.dom.prompt) {
        this.dom.prompt.classList.remove('hidden');
        if (this.dom.promptText) {
          this.dom.promptText.textContent = this.scooterLocked ? `🔒 機車已上鎖 (需向阿明 [E] 拿鑰匙)` : `騎上機車出發 [F]`;
        }
        promptShowing = true;
      }

      // Check walk-in store entrances
      if (this.stores) {
        this.storeBeacons.forEach(sb => {
          sb.ring.rotation.z += dt * 1.5;
          const dist = sb.group.position.distanceTo(this.footPos);
          if (dist < 3.2 && !this.currentStore && !promptShowing) {
            if (this.dom.prompt && this.dom.promptText) {
              this.dom.prompt.classList.remove('hidden');
              this.dom.promptText.textContent = `進入【${sb.store.name}】按 [E] 購物補給`;
              promptShowing = true;
            }
          }
        });
      }

      if (!promptShowing && this.dom.prompt) {
        this.dom.prompt.classList.add('hidden');
      }
    } else {
      // In Driving Mode
      if (this.hijackedMesh) {
        this.hijackedMesh.position.copy(this.controller.position);
        this.hijackedMesh.rotation.y = this.controller.heading;
      }
      this.dom.prompt?.classList.add('hidden');
    }

    // Update Big Ice Milk Tea Buff Timer
    if (this.bigIceMilkTeaTimer > 0) {
      this.bigIceMilkTeaTimer -= dt;
      if (this.bigIceMilkTeaTimer <= 0) {
        this.bigIceMilkTeaTimer = 0;
        this.controller.maxSpeed = this.controller.baseMaxSpeed ?? 20; // the equipped ride's own top speed
        this.showActionToast('💨 傳奇大冰奶【極限竄稀暴衝】Buff 結束！極速恢復正常。');
      }
    }

    // 2. Animate Quest Beacons and Check Distance
    const playerPos = this.playerMode === 'on_foot' ? this.footPos : this.controller.position;
    this.beaconMeshes.forEach(b => {
      b.disc.rotation.z += dt * 2.2;
      b.ring.rotation.z += dt * 1.5;

      const dist = b.group.position.distanceTo(playerPos);
      // Open only on entering range, so declining doesn't instantly reopen it;
      // during the prologue only Ming's beacon is live.
      const wasInRange = b.inRange;
      b.inRange = dist < 3.2;
      const questAllowed = this.prologueActive
        ? this.prologueStage === 'find_ming' && b.quest.id === 'ming_tea'
        : true;
      // A finished quest's pillar goes out; the NPC just chats when you pass.
      const locked = this.questLocked(b.quest);
      b.group.visible = !locked && (!b.quest.completed || !!b.quest.repeatable);
      const wasNear = b.chatNear;
      b.chatNear = dist < 8;
      if (b.chatNear && !wasNear && b.quest.completed && !this.activeQuest) this.afterChat(b.quest);
      if (b.inRange && !wasInRange && !locked && !this.activeQuest && (!b.quest.completed || b.quest.repeatable) && questAllowed) {
        if (!this.dom.questModal || this.dom.questModal.classList.contains('hidden')) {
          this.openQuestModal(b.quest);
        }
      }
    });

    // 3. Update Active Quest Timer & Destination
    if (this.activeQuest) {
      this.questTimer -= dt;
      this.favorTwist();
      const distToDest = playerPos.distanceTo(this.activeQuest.targetPos);

      this.questChatter(distToDest);

      if (distToDest < 6.0) {
        // Quest Completed!
        this.completeQuest(this.activeQuest);
      } else if (this.questTimer <= 0) {
        // Quest Failed Timeout
        const failed = this.activeQuest;
        this.showActionToast(failed.errand ? '⏱️ 委託超時！街上還有別人需要幫忙' : `⏱️ 任務超時！回去找${failed.npcName}可以再挑戰一次`);
        if (failed.failLine) this.onSubtitle?.(failed.npcName, failed.failLine, 4);
        // Stuck on it: Ming texts a route tip once the NPC's line has gone.
        failed.fails = (failed.fails || 0) + 1;
        const hint = questHint(failed.id, this.storyPlaces, failed.fails, failed);
        if (hint) setTimeout(() => { if (!this.activeQuest) this.onSubtitle?.('表哥阿明（訊息）', hint, 5); }, 4300);
        this.activeQuest = null;
        if (failed.errand) this.onErrandEnd?.(failed, false);
        this.questBonus = 0;
        // A changed address goes back to the first one for the next try.
        if (failed.id === 'street_favor') this.applyFavor(failed);
      }
    }

    this.updateRacePacer(dt);

    // 4. Crazy Taxi Passengers & Active Fare Update
    const isDrivingTaxi = (this.playerMode === 'driving' && this.drivenVehicleType === 'taxi');
    this.taxiPassengers.forEach(p => {
      p.group.visible = isDrivingTaxi && p.active && !this.activeTaxiFare;
      if (p.group.visible) {
        p.badge.rotation.y += dt * 3.0;
        p.halo.rotation.z += dt * 2.0;

        // Check distance for pickup
        const dist = playerPos.distanceTo(p.pos);
        const speed = Math.abs(this.controller.speed);
        if (dist < 5.0 && speed < 4.2) {
          this.pickupTaxiPassenger(p);
        }
      }
    });

    if (this.activeTaxiFare) {
      this.activeTaxiFare.timer -= dt;
      this.activeTaxiFare.meter += dt * 4.2; // ~$4.2/sec meter ticking
      // Halfway through the ride the passenger says something (once).
      const fare = this.activeTaxiFare;
      if (!fare.midSaid && fare.timer < (fare.total || 55) * 0.62 && fare.passenger?.mid) {
        fare.midSaid = true;
        this.onSubtitle?.(fare.passenger.name, fare.passenger.mid, 3.5);
      }

      if (this.dom.taxiTimer) {
        this.dom.taxiTimer.textContent = `⏱️ ${Math.max(0, Math.ceil(this.activeTaxiFare.timer))}s`;
      }
      if (this.dom.taxiFareVal) {
        this.dom.taxiFareVal.textContent = `$${Math.floor(this.activeTaxiFare.meter)}`;
      }

      // Check dropoff destination
      const distToDest = playerPos.distanceTo(this.activeTaxiFare.destPos);
      const speed = Math.abs(this.controller.speed);
      if (distToDest < 6.5 && speed < 4.2) {
        this.completeTaxiFare(this.activeTaxiFare);
      } else if (this.activeTaxiFare.timer <= 0) {
        this.failTaxiFare(this.activeTaxiFare);
      }
    }

    // 5. Update 3D Overhead Navigation Compass Arrow
    let activeNavDest = null;
    if (this.prologueActive) {
      if (this.prologueStage === 'find_ming') {
        const mingQuest = this.quests.find(q => q.id === 'ming_tea');
        if (mingQuest) activeNavDest = mingQuest.pos;
      } else if (this.prologueStage === 'board_scooter') {
        activeNavDest = this.parkedScooterPos || new THREE.Vector3(0, 0, -138);
      }
    } else if (this.activeTaxiFare) {
      activeNavDest = this.activeTaxiFare.destPos;
    } else if (this.activeQuest) {
      activeNavDest = this.activeQuest.targetPos;
    } else if (this.gameMode?.currentTarget) {
      activeNavDest = this.gameMode.currentTarget.pos;
    }

    if (activeNavDest && this.navArrow) {
      this.navArrow.visible = true;
      const heading = this.playerMode === 'on_foot' ? this.footHeading : this.controller.heading;
      // Project 2.8m in front of vehicle on the road pavement
      const fx = playerPos.x + Math.sin(heading) * 2.8;
      const fz = playerPos.z + Math.cos(heading) * 2.8;
      this.navArrow.position.set(fx, 0.08, fz);

      const angle = Math.atan2(activeNavDest.x - fx, activeNavDest.z - fz);
      this.navArrow.rotation.y = angle;

      // Gentle pulsing scale
      const s = 1.0 + Math.sin(Date.now() * 0.008) * 0.15;
      this.navArrow.scale.set(s, s, s);
    } else if (this.navArrow) {
      this.navArrow.visible = false;
    }

    // 6. Update Wanted Stars HUD
    this.updateWantedHUD();
  }

  completeQuest(quest) {
    this.sound?.playCelebrationChime();
    this.gameMode?.addCombo(`【${quest.npcName}】委託圓滿達成！`, 2000);
    const paid = quest.rewardMoney + (this.questBonus || 0);
    this.questBonus = 0;
    if (this.gameMode) this.gameMode.totalEarnings += paid;

    this.showActionToast(`🎉 任務完成！獲得小費 +$${paid}！`);
    if (quest.winLine) this.onSubtitle?.(quest.npcName, quest.winLine, 4);
    this.speakVoice('讚啦！任務完成了！');
    quest.completed = true;
    this.activeQuest = null;
    if (quest.errand) { quest.completed = false; this.onErrandEnd?.(quest, true); return; }
    if (quest.id === 'street_favor') {
      // The next neighbour waits at another corner.
      quest.favorIdx = (quest.favorIdx || 0) + 1;
      this.applyFavor(quest);
      this.onStreetFavor?.(quest.favorIdx);
    }
    if (quest.id === 'county_special') {
      // Done in this county only; the next county has its own.
      (quest.doneIn ??= {})[this.storyPlaces.id] = true;
      this.onCountySpecial?.(quest);
    }
    if (quest.id === 'xiaomei_betelnut' && quest.arcRun) {
      // A step of her own story, not one of the small runs.
      quest.arcStep = (quest.arcStep || 0) + 1;
      this.onXiaomeiArc?.(quest.arcStep);
      this.applyRematch(quest);
    } else if (quest.id === 'strong_race' || quest.id === 'xiaomei_betelnut' || quest.id === 'leopard_race') {
      quest.rematchRound = (quest.rematchRound || 0) + 1;
      this.applyRematch(quest);
    }
    // Winning the street race is what opens Xiaomei's story at her stand.
    const mei = this.quests.find(q => q.id === 'xiaomei_betelnut');
    if (quest.id === 'strong_race' && mei?.rematchRound && !mei.arcRun && !(mei.arcStep > 0)) {
      this.applyRematch(mei);
      this.onXiaomeiArc?.(0);
    }
  }

  updateWantedHUD() {
    const heat = this.traffic?.wantedHeat || 0;
    if (!this.dom.wantedBadge) return;

    if (heat > 0) {
      this.dom.wantedBadge.classList.remove('hidden');
      const starText = '★'.repeat(heat) + '☆'.repeat(5 - heat);
      if (this.dom.wantedStars) this.dom.wantedStars.textContent = starText;

      const loseTimer = this.traffic?.pursuitLoseSightTimer || 0;
      if (loseTimer > 0) {
        const remaining = Math.max(0, (4.5 - loseTimer).toFixed(1));
        if (this.dom.wantedSub) this.dom.wantedSub.textContent = `🚨 脫離視線中... 剩餘 ${remaining} 秒！`;
      } else {
        if (this.dom.wantedSub) this.dom.wantedSub.textContent = `🚨 警網高速攔截追逐中！`;
      }
    } else {
      this.dom.wantedBadge.classList.add('hidden');
    }
  }

  createWalkingPlayerCharacter() {
    const root = new THREE.Group();
    root.name = 'walkingPlayerRoot';

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.6 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 }); // Delivery Cyan/Blue
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }); // Dark Denim Jeans
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }); // Black sneakers
    const soleMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc }); // White shoe sole
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3 }); // Retro Emerald 3/4 Helmet
    const reflectiveMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 }); // High-vis reflective stripes
    const backpackMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 }); // Courier Thermal Bag

    // 1. Torso & Upper Body
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'torso';
    torsoGroup.position.set(0, 1.02, 0);

    // Torso Jacket
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.46, 0.24);
    const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
    torsoMesh.castShadow = true;
    torsoMesh.userData.partType = 'jacket';
    torsoGroup.add(torsoMesh);

    // High-visibility safety belt across chest
    const visGeo = new THREE.BoxGeometry(0.37, 0.05, 0.25);
    const visMesh = new THREE.Mesh(visGeo, reflectiveMat);
    visMesh.position.y = 0.05;
    visMesh.userData.partType = 'accent';
    torsoGroup.add(visMesh);

    // Delivery Thermal Backpack
    const bagGeo = new THREE.BoxGeometry(0.34, 0.38, 0.24);
    const bagMesh = new THREE.Mesh(bagGeo, backpackMat);
    bagMesh.position.set(0, 0.02, -0.22);
    bagMesh.castShadow = true;
    bagMesh.userData.partType = 'backpack';
    torsoGroup.add(bagMesh);

    // Backpack reflective patch
    const bagPatch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.01), reflectiveMat);
    bagPatch.position.set(0, 0.02, -0.345);
    bagPatch.userData.partType = 'accent';
    torsoGroup.add(bagPatch);

    // Shoulder Straps
    [-0.11, 0.11].forEach(sx => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.02), reflectiveMat);
      strap.position.set(sx, 0.02, 0.125);
      strap.userData.partType = 'accent';
      torsoGroup.add(strap);
    });

    root.add(torsoGroup);

    // 2. Head & Helmet
    const headGroup = new THREE.Group();
    headGroup.name = 'head';
    headGroup.position.set(0, 1.40, 0);

    // Face / Head
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 14), skinMat);
    face.userData.partType = 'skin';
    headGroup.add(face);

    // Retro Taiwanese 3/4 Motorcycle Helmet
    const helmetGeo = new THREE.SphereGeometry(0.152, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const helmet = new THREE.Mesh(helmetGeo, helmetMat);
    helmet.position.set(0, 0.03, -0.01);
    helmet.userData.partType = 'helmet';
    headGroup.add(helmet);

    // Helmet Edge Trim
    const trimGeo = new THREE.TorusGeometry(0.15, 0.012, 8, 24);
    const trim = new THREE.Mesh(trimGeo, new THREE.MeshBasicMaterial({ color: 0x111827 }));
    trim.rotation.x = Math.PI / 2;
    trim.position.set(0, -0.01, -0.01);
    headGroup.add(trim);

    // Tinted Flip-up Visor
    const visorGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.12, 16, 1, true, -Math.PI / 3, (Math.PI * 2) / 3);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.65,
      roughness: 0.1
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0, 0.04);
    visor.userData.partType = 'visor';
    headGroup.add(visor);

    root.add(headGroup);

    // 3. Left Leg (Hip Joint Pivot at y = 0.75)
    const leftLeg = new THREE.Group();
    leftLeg.name = 'leftLeg';
    leftLeg.position.set(-0.12, 0.75, 0);

    const lThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.36, 10), jeansMat);
    lThigh.position.set(0, -0.18, 0);
    lThigh.castShadow = true;
    lThigh.userData.partType = 'pants';
    leftLeg.add(lThigh);

    const lCalf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.36, 10), jeansMat);
    lCalf.position.set(0, -0.52, 0);
    lCalf.castShadow = true;
    lCalf.userData.partType = 'pants';
    lCalf.userData.isLowerLeg = true;
    leftLeg.add(lCalf);

    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), shoeMat);
    lShoe.position.set(0, -0.68, 0.04);
    lShoe.castShadow = true;
    lShoe.userData.partType = 'shoes';
    lShoe.userData.isStandardShoe = true;
    leftLeg.add(lShoe);

    const lSole = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.02, 0.222), soleMat);
    lSole.position.set(0, -0.71, 0.04);
    lSole.userData.partType = 'sole';
    leftLeg.add(lSole);

    // Left 3D Blue-White Slipper for Taiwan Uncle
    const lSlipper = new THREE.Group();
    lSlipper.userData.outfitOnly = 'taiwan_uncle';
    lSlipper.visible = false;
    const lStrapB = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.028, 0.10), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 }));
    lStrapB.position.set(0, -0.675, 0.04);
    const lStrapW = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    lStrapW.position.set(0, -0.674, 0.04);
    const lToes = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.075), skinMat);
    lToes.position.set(0, -0.688, 0.115);
    lSlipper.add(lStrapB, lStrapW, lToes);
    leftLeg.add(lSlipper);

    root.add(leftLeg);

    // 4. Right Leg (Hip Joint Pivot at y = 0.75)
    const rightLeg = new THREE.Group();
    rightLeg.name = 'rightLeg';
    rightLeg.position.set(0.12, 0.75, 0);

    const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.36, 10), jeansMat);
    rThigh.position.set(0, -0.18, 0);
    rThigh.castShadow = true;
    rThigh.userData.partType = 'pants';
    rightLeg.add(rThigh);

    const rCalf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.36, 10), jeansMat);
    rCalf.position.set(0, -0.52, 0);
    rCalf.castShadow = true;
    rCalf.userData.partType = 'pants';
    rCalf.userData.isLowerLeg = true;
    rightLeg.add(rCalf);

    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), shoeMat);
    rShoe.position.set(0, -0.68, 0.04);
    rShoe.castShadow = true;
    rShoe.userData.partType = 'shoes';
    rShoe.userData.isStandardShoe = true;
    rightLeg.add(rShoe);

    const rSole = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.02, 0.222), soleMat);
    rSole.position.set(0, -0.71, 0.04);
    rSole.userData.partType = 'sole';
    rightLeg.add(rSole);

    // Right 3D Blue-White Slipper for Taiwan Uncle
    const rSlipper = lSlipper.clone();
    rSlipper.userData.outfitOnly = 'taiwan_uncle';
    rightLeg.add(rSlipper);

    root.add(rightLeg);

    // --- Bespoke 3D Outfit Accessories on Head & Torso ---
    const courierHeadProp = new THREE.Group();
    courierHeadProp.userData.outfitOnly = 'courier';
    const camMount = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.032), new THREE.MeshStandardMaterial({ color: 0x111827 }));
    camMount.position.set(0, 0.18, 0.02);
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.05, 0.04), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 }));
    camBox.position.set(0, 0.21, 0.035);
    const recDot = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
    recDot.position.set(-0.02, 0.22, 0.058);
    courierHeadProp.add(camMount, camBox, recDot);
    headGroup.add(courierHeadProp);

    const hypeHeadProp = new THREE.Group();
    hypeHeadProp.userData.outfitOnly = 'hypebeast';
    hypeHeadProp.visible = false;
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.085, 0.15), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25 }));
    chinGuard.position.set(0, -0.06, 0.06);
    const aeroWing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.11), new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.5, roughness: 0.2 }));
    aeroWing.position.set(0, 0.08, -0.14);
    aeroWing.rotation.x = 0.35;
    hypeHeadProp.add(chinGuard, aeroWing);
    [-1, 1].forEach(side => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.082, 10), new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.25 }));
      horn.position.set(side * 0.09, 0.17, 0.01);
      horn.rotation.z = -side * 0.38;
      hypeHeadProp.add(horn);
    });
    headGroup.add(hypeHeadProp);

    const uncleTorsoProp = new THREE.Group();
    uncleTorsoProp.userData.outfitOnly = 'taiwan_uncle';
    uncleTorsoProp.visible = false;
    const neckTowel = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.026, 8, 16, Math.PI * 1.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
    neckTowel.position.set(0, 0.26, 0.02);
    neckTowel.rotation.x = Math.PI / 2;
    neckTowel.rotation.z = -Math.PI * 0.15;
    uncleTorsoProp.add(neckTowel);
    [-1, 1].forEach(side => {
      const towelEnd = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.13, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
      towelEnd.position.set(side * 0.09, 0.18, 0.125);
      uncleTorsoProp.add(towelEnd);
    });
    torsoGroup.add(uncleTorsoProp);

    const engHeadProp = new THREE.Group();
    engHeadProp.userData.outfitOnly = 'tech_engineer';
    engHeadProp.visible = false;
    [-1, 1].forEach(side => {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.036, 0.016), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      rim.position.set(side * 0.044, 0.01, 0.125);
      engHeadProp.add(rim);
    });
    headGroup.add(engHeadProp);

    const engTorsoProp = new THREE.Group();
    engTorsoProp.userData.outfitOnly = 'tech_engineer';
    engTorsoProp.visible = false;
    const badgeCard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.012), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    badgeCard.position.set(0, 0.02, 0.13);
    const badgeHeader = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.024, 0.014), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
    badgeHeader.position.set(0, 0.048, 0.132);
    engTorsoProp.add(badgeCard, badgeHeader);
    torsoGroup.add(engTorsoProp);

    const templeHeadProp = new THREE.Group();
    templeHeadProp.userData.outfitOnly = 'temple_rider';
    templeHeadProp.visible = false;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 });
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.085, 0.024), goldMat);
    crest.position.set(0, 0.09, 0.145);
    templeHeadProp.add(crest);
    headGroup.add(templeHeadProp);

    const templeTorsoProp = new THREE.Group();
    templeTorsoProp.userData.outfitOnly = 'temple_rider';
    templeTorsoProp.visible = false;
    const redFlagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    [-1, 1].forEach(side => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.68, 8), goldMat);
      pole.position.set(side * 0.15, 0.35, -0.32);
      pole.rotation.z = -side * 0.25;
      pole.rotation.x = -0.18;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), redFlagMat);
      pom.position.set(side * 0.23, 0.67, -0.38);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, 0.24), redFlagMat);
      flag.position.set(side * 0.18, 0.48, -0.44);
      flag.rotation.z = -side * 0.25;
      flag.rotation.x = -0.18;
      templeTorsoProp.add(pole, pom, flag);
    });
    torsoGroup.add(templeTorsoProp);

    // 5. Left Arm (Shoulder Pivot at y = 1.22)
    const leftArm = new THREE.Group();
    leftArm.name = 'leftArm';
    leftArm.position.set(-0.24, 1.22, 0);

    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.32, 10), jacketMat);
    lSleeve.position.set(0, -0.16, 0);
    lSleeve.castShadow = true;
    lSleeve.userData.partType = 'jacket';
    leftArm.add(lSleeve);

    const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.26, 10), skinMat);
    lForearm.position.set(0, -0.42, 0);
    lForearm.castShadow = true;
    lForearm.userData.partType = 'skin';
    leftArm.add(lForearm);

    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
    lHand.position.set(0, -0.55, 0);
    lHand.userData.partType = 'skin';
    leftArm.add(lHand);

    root.add(leftArm);

    // 6. Right Arm (Shoulder Pivot at y = 1.22)
    const rightArm = new THREE.Group();
    rightArm.name = 'rightArm';
    rightArm.position.set(0.24, 1.22, 0);

    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.32, 10), jacketMat);
    rSleeve.position.set(0, -0.16, 0);
    rSleeve.castShadow = true;
    rSleeve.userData.partType = 'jacket';
    rightArm.add(rSleeve);

    const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.26, 10), skinMat);
    rForearm.position.set(0, -0.42, 0);
    rForearm.castShadow = true;
    rForearm.userData.partType = 'skin';
    rightArm.add(rForearm);

    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
    rHand.position.set(0, -0.55, 0);
    rHand.userData.partType = 'skin';
    rightArm.add(rHand);

    root.add(rightArm);

    // Cache child references on userData for fast 60fps animation without scene graph traversal
    root.userData = {
      torso: torsoGroup,
      head: headGroup,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm
    };

    return root;
  }

  animateWalkingCharacter(character, phase, isMoving, isSprint, dt) {
    const { torso, leftLeg, rightLeg, leftArm, rightArm } = character.userData || {};
    if (!leftLeg || !rightLeg || !leftArm || !rightArm) return;

    const jumpY = this.footY || 0;

    if (!this.isFootGrounded && jumpY > 0.02) {
      // Mid-air dynamic jump pose
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0.48, dt * 14);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -0.36, dt * 14);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -0.55, dt * 14);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.35, dt * 14);
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.32, dt * 14);
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.32, dt * 14);
      character.position.y = jumpY;
      if (torso) {
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x || 0, 0.12, dt * 12);
      }
      return;
    }

    if (isMoving) {
      const amp = isSprint ? 0.78 : 0.52; // Swing amplitude in radians
      const legPhase = Math.sin(phase);

      // 1. Natural Leg Swing (Left & Right opposite phase)
      leftLeg.rotation.x = legPhase * amp;
      rightLeg.rotation.x = -legPhase * amp;

      // 2. Natural Arm Swing (Opposite to corresponding leg)
      leftArm.rotation.x = -legPhase * amp * 0.85;
      rightArm.rotation.x = legPhase * amp * 0.85;

      // 3. Subtle Arm Splay Outwards (跑步時雙臂自然微張)
      leftArm.rotation.z = isSprint ? -0.15 : -0.06;
      rightArm.rotation.z = isSprint ? 0.15 : 0.06;

      // 4. Vertical Step Bobbing (踩踏步態上下起伏 + 跳躍高度)
      const stepBounce = Math.abs(Math.sin(phase)) * (isSprint ? 0.075 : 0.038);
      character.position.y = jumpY + stepBounce;

      // 5. Torso & Shoulder Counter-Twist + Sprint Forward Lean (骨盆反向扭轉 + 衝刺前傾)
      if (torso) {
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x || 0, isSprint ? 0.14 : 0.04, dt * 10);
        torso.rotation.y = -legPhase * 0.12;
        torso.rotation.z = Math.cos(phase) * 0.03;
      }
    } else {
      // Smoothly blend back to standing neutral stance
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 12);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 12);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, dt * 12);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0, dt * 12);
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0, dt * 12);
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0, dt * 12);

      // Subtle breathing motion while standing still
      const breath = Math.sin(Date.now() * 0.003) * 0.012;
      character.position.y = jumpY + THREE.MathUtils.lerp(character.position.y - jumpY, breath, dt * 8);

      if (torso) {
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x || 0, 0, dt * 10);
        torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, dt * 10);
        torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, 0, dt * 10);
      }
    }
  }

  updateRiderOutfit(outfitId) {
    this.currentOutfit = outfitId;
    if (this.footRider) {
      applyWalkingRiderOutfit(this.footRider, outfitId);
    }
  }
}

